// SAO LƯU Firestore → tệp (miễn phí, chạy trên MÁY CÔNG TY bằng Admin SDK + ADC; Emulator khi diễn tập). KHÔNG chạy trên trình duyệt. GĐ 2.3.4.1.
//   node sao-luu.mjs --project <id> --kieu incr  [--thu-muc sao-luu] [--ngan-sach-ngay 20000]
//   node sao-luu.mjs --project <id> --kieu full  [--thu-muc sao-luu] [--ngan-sach <lượt/lần>] [--ngan-sach-ngay 20000] [--moi-phan 5000] [--lo 500] [--rules …] [--indexes …]
//   node sao-luu.mjs --project <id> --trang-thai [--thu-muc sao-luu]           → in trạng thái (không đọc Firestore)
// GIA TĂNG: theo dấu thay đổi máy chủ _u (cần cổng system/theo_doi – bat-theo-doi.mjs – và chuỗi dựa trên chu kỳ toàn bộ lập sau khi bật).
// TOÀN BỘ = CHU KỲ: lần đầu lập KẾ HOẠCH CỐ ĐỊNH trong <thu-muc>/<mã chu kỳ>/; mỗi lần chạy đọc tiếp tới hết ngân sách (thoát 7 = TẠM DỪNG, chưa hoàn tất),
//   gián đoạn bất kỳ lúc nào → chạy lại cùng lệnh để tiếp tục. Đọc xong → BẮT KỊP thay đổi trong lúc chạy → XÁC MINH → manifest (hoàn tất).
//   lastFullAt chỉ cập nhật khi chu kỳ đã xác minh xong.
// Ngân sách đọc / NGÀY tính theo ngày hạn mức Firestore (nửa đêm giờ Thái Bình Dương ≈ 14:00–15:00 giờ Việt Nam), sổ ghi tại <thu-muc>/so-luot-doc.json.
// Mã hóa: SAO_LUU_KHOA (cụm mật khẩu do chủ doanh nghiệp giữ, KHÔNG lưu cùng bản sao, KHÔNG in ra nhật ký).
// Mã thoát: 0 xong · 1 tham số sai · 3 chưa có nền / cổng theo dõi chưa bật / trùng ID / đang có tiến trình khác · 4 lỗi đọc ghi · 6 có dữ liệu ngoài sơ đồ (đã sao lưu / kiểm kê) / chu kỳ INCOMPLETE
//   · 7 tạm dừng PAUSED (hết ngân sách lần này – chạy lại để tiếp tục) · 8 xác minh chu kỳ thất bại · 9 kiểm kê phát hiện điểm INCOMPLETE · 11 PAUSED không tiến triển (ngân sách < thao tác tối thiểu) · 12 vượt ngân sách (đo độc lập).
// GĐ 2.3.4.3: --kieu quet-cau-truc = KIỂM KÊ CÂY độc lập (cha ảo, mọi cấp, phân trang theo ngân sách) + xác minh từng điểm theo đường dẫn. --du-phong <lượt> giữ lại cho nghiệp vụ.
//   --so-ngan-sach <tệp>: dùng chung 1 sổ ngày cho nhiều thư mục / tiến trình (đặt chỗ, không tiêu trùng).
import { initializeApp, applicationDefault } from 'firebase-admin/app'; import { getFirestore, FieldValue, Timestamp, FieldPath } from 'firebase-admin/firestore';
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync, renameSync, statSync, unlinkSync, statfsSync } from 'node:fs'; import { join, resolve } from 'node:path'; import { spawnSync } from 'node:child_process';
import { incrRun, cycleStart, cycleStep, quetCauTruc, kiemNhom, napKiemNhom, chonChungNhan, danhGiaCauTruc, xacMinhPhamVi, xacMinhDiem, napKiemKe, loadSet, buildState, restoreChain, ns, nsIso, PART_DOCS, LO_DOC, datDemLuotTho, KIEM_KE_PHIEN_BAN } from './sao-luu-lib.mjs';
import { taoNganSach, tinhTrang } from './ngan-sach.mjs';
import { batDemLuot, CHUA_DO_DUOC, ghiLuotTho } from './dem-luot-doc.mjs'; import { dirStore } from './kho-tep.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const P = arg('--project'), KIND = arg('--kieu') || 'incr', DIR = resolve(arg('--thu-muc') || 'sao-luu'), KEY = process.env.SAO_LUU_KHOA || '';
if (!P) { console.error('Thiếu --project'); process.exit(1); } if (!['full', 'incr', 'quet-cau-truc', 'kiem-nhom', 'xac-minh-gia-tang'].includes(KIND)) { console.error('--kieu full | incr | quet-cau-truc | kiem-nhom | xac-minh-gia-tang'); process.exit(1); }
if (arg('--phan')) { console.error('--phan đã bỏ (lỗi P0-02 GĐ 2.3.4). Dùng --kieu full với --ngan-sach: chu kỳ tự chia theo ngân sách và tiếp tục ở lần chạy sau.'); process.exit(1); }
mkdirSync(DIR, { recursive: true });
const sets = () => readdirSync(DIR).filter(f => !f.includes('.') && existsSync(join(DIR, f, 'manifest.json'))).map(f => ({ id: f, M: JSON.parse(readFileSync(join(DIR, f, 'manifest.json'), 'utf8')) }))
  .filter(x => x.M.complete === true && x.M.project === P && x.M.id === x.id);
const dangChay = () => readdirSync(DIR).filter(f => !f.includes('.') && existsSync(join(DIR, f, 'ke-hoach.json')) && !existsSync(join(DIR, f, 'manifest.json')))
  .map(f => ({ id: f, plan: JSON.parse(readFileSync(join(DIR, f, 'ke-hoach.json'), 'utf8')) })).filter(x => x.plan.project === P);
// chứng nhận QUÉT CẤU TRÚC (P0-05): <thu-muc>/quet-cau-truc/chung-nhan-cau-truc.json – quét khi nâng cấp / đổi schema và ≤ 30 ngày / lần
const QDIR = join(DIR, 'quet-cau-truc'), QF = join(QDIR, 'chung-nhan-cau-truc.json'), cauTruc = () => existsSync(QF) ? napKiemKe(dirStore(QDIR)) : null;   // GĐ 2.3.4.3: kèm danh sách đường dẫn kiểm kê (kiểm SHA)
const TT = join(DIR, 'trang-thai.json'), tt = () => existsSync(TT) ? JSON.parse(readFileSync(TT, 'utf8')) : {}, luuTT = o => writeFileSync(TT, JSON.stringify({ ...tt(), ...o, capNhat: new Date().toISOString() }, null, 1));
if (process.argv.includes('--trang-thai')) { const c = danhGiaCauTruc(cauTruc()); console.log(JSON.stringify({ ...tt(), chuKyDangChay: dangChay().map(x => x.id), soBanHoanTat: sets().length, cauTruc: { hopLe: c.hopLe, lyDo: c.lyDo, ketThuc: c.ketThuc || null, nhomNgoai: c.nhomNgoai, gocNgoai: c.gocNgoai } }, null, 1)); process.exit(process.exitCode || 0); }
// ---- khóa tiến trình: không chạy 2 lệnh sao lưu cùng lúc trên cùng thư mục (tránh lẫn chuỗi) ----
const LOCK = join(DIR, '.khoa-sao-luu');
if (existsSync(LOCK)) { const age = Date.now() - statSync(LOCK).mtimeMs; if (age < 6 * 3600e3) { console.error('Đang có tiến trình sao lưu khác (' + readFileSync(LOCK, 'utf8') + '). Đợi xong hoặc xóa ' + LOCK + ' nếu chắc chắn tiến trình đó đã dừng.'); process.exit(3); }
  console.warn('Khóa cũ hơn 6 giờ – coi như tiến trình trước đã dừng.'); }
writeFileSync(LOCK, `pid ${process.pid} lúc ${new Date().toISOString()}`); const unlock = () => { try { unlinkSync(LOCK); } catch {} };
process.on('exit', unlock);
// ---- NGÂN SÁCH ĐỌC TẬP TRUNG (GĐ 2.3.4.3 – ngan-sach.mjs): theo LẦN + theo NGÀY HẠN MỨC (giờ Thái Bình Dương) + DỰ PHÒNG; đặt chỗ trong sổ để nhiều tiến trình không tiêu trùng ----
const SO = arg('--so-ngan-sach') || join(DIR, 'so-luot-doc.json');
let dem = () => 0, daGhiSo = false;
const NS_NGAY = +(arg('--ngan-sach-ngay') || 20000), DU_PHONG = +(arg('--du-phong') || 0);
const NSach = taoNganSach({ lanChay: +(arg('--ngan-sach') || Infinity), ngay: NS_NGAY, duPhong: DU_PHONG, so: SO, viec: KIND + ' ' + P });
const NS = NSach.dat, conLaiNgay = () => { const t = tinhTrang(SO); return Math.max(0, NS_NGAY - DU_PHONG - t.daDung - t.dangDat); };
// Sửa lỗi QA 2.3.4.2 #4 (giữ): sổ ghi TỔNG lượt đọc CỦA TỪNG LỆNH (gồm lập kế hoạch, đếm, xác minh, lần lỗi / gián đoạn) + số ĐO ĐỘC LẬP (dem-luot-doc.mjs).
const ghiSo = (n, viec, them = {}) => { const d = dem(); NSach.tong = Math.max(NSach.tong, n);
  NSach.ketToan({ viec, luot: Math.max(n, d), doDocLap: d, ngânSáchLần: NS === Infinity ? null : NS, chuaDoDuoc: CHUA_DO_DUOC, ...(n !== d ? { lech: d - n } : {}), ...them }); daGhiSo = true;
  if (d > NS) { console.error(`VƯỢT NGÂN SÁCH (đo độc lập): ${d} > ${NS} lượt ở lệnh này.`); process.exitCode = 12; } };
const thoatLoi = (ma, viec) => { if (!daGhiSo) ghiSo(dem(), 'loi ' + viec, { maThoat: ma }); process.exit(ma); };
const so = () => tinhTrang(SO);
initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: P } : { projectId: P, credential: applicationDefault() });
const db = getFirestore(); dem = batDemLuot(db); datDemLuotTho(ghiLuotTho);
{ const tk = setInterval(() => NSach.capNhat(dem()), 1000); tk.unref(); }   // cập nhật chỗ đặt mỗi giây (mất điện → sổ biết đã tiêu tới đâu)
process.on('exit', () => { if (!NSach.xong) { NSach.tong = Math.max(NSach.tong, dem()); NSach.ketToan({ viec: 'thoat ' + KIND, luot: NSach.tong, doDocLap: dem() }); } });
const ngatThu = process.env.GIA_LAP_TEP && process.env.SAO_LUU_GIA_LAP_NGAT_SAU_LO ? +process.env.SAO_LUU_GIA_LAP_NGAT_SAU_LO : Infinity;   // CHỈ firebase-admin giả lập (bộ thử)
const commit = (() => { const r = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : process.env.GIT_COMMIT || null; })();
const extraFiles = {}; for (const [k, f] of [['rules', arg('--rules')], ['indexes', arg('--indexes')]]) if (f && existsSync(f)) extraFiles[k + '-' + f.split(/[\\/]/).pop()] = readFileSync(f);
const dungLuong = () => { let n = 0; const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f), st = statSync(p); if (st.isDirectory()) walk(p); else n += st.size; } }; try { walk(DIR); } catch {} return n; };
const oDia = () => { try { const f = statfsSync(DIR); return { free: f.bavail * f.bsize, total: f.blocks * f.bsize }; } catch { return null; } };
const trangThaiMay = async o => { let nsg = null; try { const t = tinhTrang(SO); nsg = { ngay: t.ngay, daDung: t.daDung, gioiHan: NS_NGAY, duPhong: DU_PHONG, chuaXacDinh: t.chuaXacDinh || 0, nguon: 'so-may-sao-luu (bộ đếm phía máy khách, không phải hóa đơn)' }; } catch {}
  o = { dungLuong: dungLuong(), oDia: oDia(), maHoa: !!KEY, nganSachSaoLuu: nsg, ...o }; try { await db.doc('system/sao_luu').set({ ...o, by: 'script', byTs: FieldValue.serverTimestamp(), _u: FieldValue.serverTimestamp() }, { merge: true }); } catch (e) { console.warn('Không ghi được system/sao_luu: ' + e.message); } };
// ghi kết quả DIỄN TẬP KHÔI PHỤC (báo cáo JSON của khoi-phuc.mjs chạy trên Staging / Emulator) để màn "Sao lưu và khôi phục" theo dõi hạn diễn tập
if (arg('--ghi-dien-tap')) { const rep = JSON.parse(readFileSync(arg('--ghi-dien-tap'), 'utf8'));
  await trangThaiMay({ lastRestoreTestAt: Date.now(), lastRestoreTest: { exit: rep.exit, moc: rep.moc, che_do: rep.mode, saiLech: (rep.doiSoat || []).length, daGhi: rep.daGhi ?? null } });
  console.log(`Đã ghi kết quả diễn tập khôi phục: mã ${rep.exit}, mốc ${rep.moc}, ${(rep.doiSoat || []).length} sai lệch.`); process.exit(process.exitCode || 0); }
// ---- XÁC MINH TỪNG ĐIỂM KHÔI PHỤC (0 lượt đọc Firestore) – dùng chung cho kiểm kê cây (đầy đủ) và kiểm theo nhóm (hằng ngày) ----
// Mỗi điểm dùng chứng nhận bắt đầu SAU mốc của nó: ưu tiên kiểm kê cây (VERIFIED đầy đủ), không có thì kiểm theo nhóm (VERIFIED_NHOM). Kết luận mạnh hơn không bị mức yếu hơn ghi đè.
function xacMinhCacDiem(ctMoi) {
  const ds = sets(), kq = { VERIFIED: 0, VERIFIED_NHOM: 0, INCOMPLETE: 0, UNVERIFIED: 0 }; let totCuoi = null, totNhom = null; const day = napKiemKe(dirStore(QDIR)), nhom = napKiemNhom(dirStore(QDIR));
  const napSet = id => { const x = ds.find(y => y.id === id), files = {}; for (const n of [...x.M.parts.map(p => p.name), ...Object.keys(x.M.sha256)]) { const f = join(DIR, id, n); if (existsSync(f)) files[n] = readFileSync(f); } return loadSet(x.M, files, KEY); };
  const hang = { INCOMPLETE: 4, VERIFIED: 3, VERIFIED_NHOM: 2, UNVERIFIED: 1 };
  for (const x of ds) { const cu = join(DIR, x.id, 'xac-minh-pham-vi.json'); let o = null; try { o = existsSync(cu) ? JSON.parse(readFileSync(cu, 'utf8')) : null; } catch {}
    if (o && o.phienBan !== KIEM_KE_PHIEN_BAN) o = null;
    let v = o && (o.trangThai === 'VERIFIED' || o.trangThai === 'INCOMPLETE') ? o : null;   // kết luận đã chốt bằng kiểm kê cây sau mốc: giữ
    if (!v) { const P = ns(x.M.markStart), cert = chonChungNhan(P, day, nhom);
      try { const ids = restoreChain(ds, x.id), ch = ids.map(id => ds.find(y => y.id === id).M); let B = null, loiNap = null; try { B = buildState(ids.map(napSet)); } catch (e) { loiNap = e.message; }
        v = xacMinhDiem(ch, cert, B); if (loiNap && v.trangThai === 'UNVERIFIED') v.lyDo += ' (' + loiNap + ')'; }
      catch (e) { v = { trangThai: 'UNVERIFIED', thieu: [], lyDo: 'không dựng được chuỗi: ' + e.message, phienBan: KIEM_KE_PHIEN_BAN }; }
      if (o && hang[o.trangThai] > hang[v.trangThai] && v.trangThai === 'UNVERIFIED') v = o;   // không hạ VERIFIED_NHOM xuống UNVERIFIED
      else writeFileSync(cu, JSON.stringify({ ...v, quet: cert ? { mark: cert.mark, at: cert.at, ketThuc: cert.ketThuc, phienBan: cert.phienBan, cachKiem: cert.cachKiem || 'cay' } : null, luc: new Date().toISOString() }, null, 1)); }
    kq[v.trangThai] = (kq[v.trangThai] || 0) + 1;
    if (v.trangThai === 'VERIFIED' && (!totCuoi || ns(x.M.markStart) > ns(totCuoi.M.markStart))) totCuoi = x;
    if ((v.trangThai === 'VERIFIED' || v.trangThai === 'VERIFIED_NHOM') && (!totNhom || ns(x.M.markStart) > ns(totNhom.M.markStart))) totNhom = x; }
  const tuoi = x => x ? +((Date.now() - Number(ns(x.M.markStart) / 1000000n)) / 3600e3).toFixed(1) : null;
  luuTT({ xacMinhDiem: { ...kq, totCuoi: totCuoi ? totCuoi.id : null, mocTotCuoi: totCuoi ? nsIso(ns(totCuoi.M.markStart)) : null, treGio: tuoi(totCuoi), totNhom: totNhom ? totNhom.id : null, treGioNhom: tuoi(totNhom), mocTotCuoiMs: totCuoi ? Number(ns(totCuoi.M.markStart) / 1000000n) : null, mocTotNhomMs: totNhom ? Number(ns(totNhom.M.markStart) / 1000000n) : null, phienBan: KIEM_KE_PHIEN_BAN } });
  console.log(`XÁC MINH PHẠM VI TẠI MỐC: ${kq.VERIFIED} đã xác minh, ${kq.INCOMPLETE} THIẾU phạm vi, ${kq.UNVERIFIED} chưa xác minh, ${kq.VERIFIED_NHOM} xác minh theo nhóm (GĐ 2.3.5: đầy đủ = kiểm kê cây gồm cha ảo; theo nhóm = mọi collection ID đã biết).`);
  console.log(`Điểm tốt cuối ĐẦY ĐỦ: ${totCuoi ? totCuoi.id + ' (cách ' + tuoi(totCuoi) + ' giờ)' : 'KHÔNG CÓ'} · theo nhóm trở lên: ${totNhom ? totNhom.id + ' (cách ' + tuoi(totNhom) + ' giờ)' : 'KHÔNG CÓ'}.`);
  return { kq, totCuoi, totNhom, ds }; }
if (KIND === 'quet-cau-truc') { mkdirSync(QDIR, { recursive: true });
  // GĐ 2.3.4.3: KIỂM KÊ CÂY ĐỘC LẬP (cha ảo, mọi cấp, phân trang theo ngân sách). Chứng nhận cũ giữ nguyên cho tới khi kiểm kê mới HOÀN TẤT (ghi nguyên tử).
  let r; try { r = await quetCauTruc(db, { store: dirStore(QDIR), budget: NS, FieldPath }); } catch (e) { console.error('KIỂM KÊ GIÁN ĐOẠN: ' + e.message + ' – chạy lại để tiếp tục.'); thoatLoi(4, 'quet-cau-truc gian-doan'); }
  ghiSo(r.reads, 'quet-cau-truc ' + r.trangThai);
  if (r.trangThai === 'tam-dung') { luuTT({ kiemKe: { trangThai: 'PAUSED', lyDo: r.lyDo, soTaiLieu: r.soTaiLieu, luc: new Date().toISOString() } });
    if (r.khongTienTrien) { console.error(`PAUSED – KHÔNG TIẾN TRIỂN: ngân sách còn lại (${NS}) nhỏ hơn thao tác tối thiểu. ${r.huongDan} Chờ ngày hạn mức mới hoặc tăng --ngan-sach.`); process.exit(process.exitCode || 11); }
    console.log(`TẠM DỪNG (PAUSED) kiểm kê (${r.lyDo}): ${r.reads} lượt lần này (ngân sách ${NS}), đã kiểm kê ${r.soTaiLieu} mục, ${r.daQuet}/${r.tong} collection. ${r.huongDan}`); process.exit(process.exitCode || 7); }
  const ct = r.chungNhan, ngoai = Object.entries(ct.nhomNgoai).map(([t, m]) => t + ' (' + m.join(', ') + ')');
  luuTT({ cauTruc: { ketThuc: ct.ketThuc, nhomNgoai: ct.nhomNgoai, gocNgoai: ct.gocNgoai, soChaKhongTonTai: ct.soChaKhongTonTai, soTaiLieu: ct.soTaiLieu, luot: ct.luot, phienBan: ct.phienBan }, kiemKe: { trangThai: 'COMPLETE', luc: new Date().toISOString() } });
  await trangThaiMay({ cauTruc: { at: ct.ketThuc, ngoaiSoDo: ngoai.length + ct.gocNgoai.length, chaKhongTonTai: ct.soChaKhongTonTai, soTaiLieu: ct.soTaiLieu, phienBan: ct.phienBan } });
  const { kq, totCuoi, totNhom, ds } = xacMinhCacDiem(ct);
  { const moiNhat = [...ds].sort((a, b) => ns(b.M.markStart) > ns(a.M.markStart) ? 1 : -1)[0], vm = moiNhat ? (() => { try { return JSON.parse(readFileSync(join(DIR, moiNhat.id, 'xac-minh-pham-vi.json'), 'utf8')); } catch { return null; } })() : null;
    await trangThaiMay({ xacMinhDiem: { ...kq, totCuoi: totCuoi ? totCuoi.id : null, mocTotCuoiMs: totCuoi ? Number(ns(totCuoi.M.markStart) / 1000000n) : null, totNhom: totNhom ? totNhom.id : null, mocTotNhomMs: totNhom ? Number(ns(totNhom.M.markStart) / 1000000n) : null, phienBan: KIEM_KE_PHIEN_BAN, at: Date.now() },
      chuaBaoVe: vm && vm.trangThai === 'INCOMPLETE' ? ((vm.theoDuongDan && vm.theoDuongDan.thieu) || (vm.thieu || []).length || 1) : 0, soBan: ds.length }); }
  console.log(`KIỂM KÊ XONG: ${ct.soTaiLieu} tài liệu, ${ct.soCollection} collection, ${Object.keys(ct.mau).length} mẫu, cha ảo ${ct.soChaKhongTonTai}, ${ct.luot} lượt đọc (${ct.lanTamDung} lần tạm dừng). Ngoài sơ đồ: ${[...ct.gocNgoai.map(x => 'gốc ' + x), ...ngoai].join('; ') || 'không có'}.`);
  for (const c of ct.canhBao) console.warn('CẢNH BÁO: ' + c);
  process.exit(process.exitCode || (kq.INCOMPLETE ? 9 : ngoai.length || ct.gocNgoai.length ? 6 : 0)); }
if (KIND === 'xac-minh-gia-tang') {   // GĐ 2.3.5.3 – LẬP LỊCH THẬT (Backup Manager hằng ngày): phần đổi (_u) + count() + lát xoay, con trỏ bền, theo ngân sách ngày
  const { buocXacMinh } = await import('./xac-minh-gia-tang.mjs'), { dec } = await import('./sao-luu-lib.mjs'), { GeoPoint } = await import('firebase-admin/firestore');
  const xong = sets().filter(x => !x.M.phan && x.M.complete !== false), ch = restoreChain(xong), B = buildState(ch.map(id => loadSet(xong.find(y => y.id === id).M, dirStore(join(DIR, id)).files(), KEY)));
  const T = { Timestamp, GeoPoint, ref: p => db.doc(p) }, banSao = new Map([...B.state].filter(([, v]) => v.st === 'co').map(([p, v]) => [p, dec(v.v.d, T)])), moc = new Timestamp(Number(B.P / 1000000000n), Number(B.P % 1000000000n));
  const XD = join(DIR, 'xac-minh-gia-tang'); mkdirSync(XD, { recursive: true }); const lat = +(arg('--lat') || Math.ceil(banSao.size / +(arg('--so-dem') || 14)) + 5);
  let r; try { r = await buocXacMinh(db, { banSao, moc, store: dirStore(XD), TS: Timestamp, FP: FieldPath, nganSach: NS, lat }); } catch (e) { console.error('XÁC MINH GIA TĂNG GIÁN ĐOẠN: ' + e.message + ' – chạy lại để tiếp tục (con trỏ bền).'); thoatLoi(4, 'xac-minh-gia-tang'); }
  ghiSo(r.doc, 'xac-minh-gia-tang ' + r.trangThai); const ms = a => a ? a[0] * 1000 + Math.floor(a[1] / 1e6) : null;
  luuTT({ xacMinhGiaTang: { luc: new Date().toISOString(), saoLuu: ms(r.S.moc.saoLuu), thayDoi: ms(r.S.moc.thayDoi), toanBo: ms(r.S.moc.toanBo), phatHien: r.phatHien.length, trangThai: r.trangThai, luot: r.doc } });
  console.log(`XÁC MINH GIA TĂNG: ${r.trangThai} · ${r.doc} lượt đọc · phát hiện ${r.phatHien.length}${r.phatHien.length ? ' – vd ' + r.phatHien.slice(0, 3).map(x => x.loai + ' ' + (x.path || x.nhom)).join('; ') : ''} · mốc bản sao ${nsIso(B.P)} · vòng xoay toàn bộ ${r.S.moc.toanBo ? 'đã hoàn tất' : 'đang chạy'}`);
  process.exit(process.exitCode || (r.phatHien.length ? 9 : r.trangThai === 'tam-dung' ? 7 : 0)); }
if (KIND === 'kiem-nhom') { mkdirSync(QDIR, { recursive: true });
  // GĐ 2.3.5 – XÁC MINH HẰNG NGÀY theo nhóm (≈ 1 lượt / tài liệu); kiểm kê cây đầy đủ vẫn chạy hằng tuần (--kieu quet-cau-truc)
  let r; try { r = await kiemNhom(db, { store: dirStore(QDIR), budget: NS, FieldPath, certDayDu: napKiemKe(dirStore(QDIR)) }); } catch (e) { console.error('KIỂM THEO NHÓM GIÁN ĐOẠN: ' + e.message + ' – chạy lại để tiếp tục.'); thoatLoi(4, 'kiem-nhom gian-doan'); }
  ghiSo(r.reads, 'kiem-nhom ' + r.trangThai);
  if (r.trangThai === 'tam-dung') { if (r.khongTienTrien) { console.error(`PAUSED – KHÔNG TIẾN TRIỂN: ngân sách còn lại (${NS}) nhỏ hơn thao tác tối thiểu. ${r.huongDan}`); process.exit(process.exitCode || 11); }
    console.log(`TẠM DỪNG (PAUSED) kiểm theo nhóm (${r.lyDo}): ${r.reads} lượt lần này. ${r.huongDan}`); process.exit(process.exitCode || 7); }
  const ct = r.chungNhan; luuTT({ kiemNhom: { ketThuc: ct.ketThuc, soTaiLieu: ct.soTaiLieu, soNhom: ct.nhom.length, gocMoi: ct.gocNgoai, luot: ct.luot } });
  const { kq, totCuoi, totNhom, ds } = xacMinhCacDiem(ct);
  await trangThaiMay({ kiemNhom: { at: ct.ketThuc, soTaiLieu: ct.soTaiLieu, soNhom: ct.nhom.length }, xacMinhDiem: { ...kq, totCuoi: totCuoi ? totCuoi.id : null, mocTotCuoiMs: totCuoi ? Number(ns(totCuoi.M.markStart) / 1000000n) : null, totNhom: totNhom ? totNhom.id : null, mocTotNhomMs: totNhom ? Number(ns(totNhom.M.markStart) / 1000000n) : null, phienBan: KIEM_KE_PHIEN_BAN, at: Date.now() }, soBan: ds.length });
  console.log(`KIỂM THEO NHÓM XONG: ${ct.soTaiLieu} tài liệu, ${ct.nhom.length} collection ID, ${ct.luot} lượt đọc.`); for (const c of ct.canhBao) console.warn('CẢNH BÁO: ' + c);
  process.exit(process.exitCode || (kq.INCOMPLETE ? 9 : ct.gocNgoai.length ? 6 : 0)); }
if (KIND === 'incr') {
  let out; try { out = await incrRun(db, { project: P, prevList: sets(), key: KEY, commit, Timestamp, FieldPath, budget: NS, extraFiles, cauTruc: cauTruc() }); }
  catch (e) { console.error('SAO LƯU GIA TĂNG THẤT BẠI: ' + e.message); luuTT({ loiGanNhat: { luc: new Date().toISOString(), viec: 'incr', loi: e.message } });
    await trangThaiMay({ status: 'LỖI', loi: e.message.split(':')[0], loiAt: Date.now() }); thoatLoi(/chua-co-ban|trung-id|chua-bat-theo-doi|nen-truoc|thieu-/.test(e.message) ? 3 : /het-ngan-sach/.test(e.message) ? 7 : 4, 'incr ' + e.message.split(':')[0]); }
  const { id, M, files } = out; if (existsSync(join(DIR, id))) { console.error('Trùng ID ' + id); process.exit(3); }
  const tmp = join(DIR, id + '.dang-ghi'); mkdirSync(tmp, { recursive: true }); for (const [n, b] of Object.entries(files)) writeFileSync(join(tmp, n), b);
  writeFileSync(join(tmp, 'SHA256SUMS'), Object.entries(M.sha256).map(([n, h]) => `${h}  ${n}`).join('\n') + '\n'); writeFileSync(join(tmp, 'manifest.json'), JSON.stringify(M, null, 1)); renameSync(tmp, join(DIR, id));
  ghiSo(M.reads, 'incr ' + id); luuTT({ lastIncrAt: M.startedAt, lastIncrId: id, moc: nsIso(ns(M.markStart)), loiGanNhat: null });
  await trangThaiMay({ lastAt: M.startedAt, lastIncrAt: M.startedAt, moc: nsIso(ns(M.markStart)), loi: null, id, kind: 'incr', docs: M.docs, reads: M.reads, status: 'ĐẠT', canhBao: M.canhBao.length });
  console.log(`Gia tăng ${id}: ${M.docs} tài liệu, ${M.reads} lượt đọc (tài liệu ${M.docLuot.doc}, truy vấn rỗng ${M.docLuot.rong}, đếm ${M.docLuot.count}, liệt kê ${M.docLuot.list}, mốc ${M.docLuot.moc}), nối tiếp ${M.prev}${M.encrypted ? ', đã mã hóa' : ''}.`);
  for (const c of M.canhBao) console.warn('CẢNH BÁO: ' + c); process.exit(process.exitCode || 0);
}
// ---- CHU KỲ TOÀN BỘ ----
let cur = dangChay(); if (cur.length > 1) { console.error('Có ' + cur.length + ' chu kỳ dở dang: ' + cur.map(x => x.id).join(', ') + ' – giữ 1, chuyển các chu kỳ khác ra ngoài thư mục rồi chạy lại.'); process.exit(3); }
let cdir, plan, docKeHoach = 0;
if (!cur.length) { const tmpd = join(DIR, '_lap-ke-hoach'); rmSync(tmpd, { recursive: true, force: true }); mkdirSync(tmpd);
  try { plan = await cycleStart(db, { project: P, store: dirStore(tmpd), perPart: +(arg('--moi-phan') || PART_DOCS), batch: +(arg('--lo') || LO_DOC), commit, cauTruc: cauTruc(), budget: NS }); }
  catch (e) { rmSync(tmpd, { recursive: true, force: true }); console.error('KHÔNG LẬP ĐƯỢC KẾ HOẠCH: ' + e.message); thoatLoi(/chua-bat-theo-doi/.test(e.message) ? 3 : 4, 'lap-ke-hoach'); }
  docKeHoach = plan.docLuotLapKeHoach.total;
  for (const [n, b] of Object.entries(extraFiles)) writeFileSync(join(tmpd, n), b);
  cdir = join(DIR, plan.cycleId); renameSync(tmpd, cdir); console.log(`Lập kế hoạch chu kỳ ${plan.cycleId}: ${plan.units.length} đơn vị, ${plan.uocTinh ? 'ước ' + Object.values(plan.uocTinh).reduce((s, x) => s + x, 0) + ' tài liệu, ~' + plan.soPhanDuKien + ' phần' : 'chưa ước tính số phần (ngân sách lần này không đủ để đếm)'}; phạm vi: ${plan.cauTruc.hopLe ? 'đã chứng minh bằng quét cấu trúc' : 'CHƯA chứng minh – ' + plan.cauTruc.lyDo}.`); }
else { cdir = join(DIR, cur[0].id); plan = cur[0].plan; console.log('Tiếp tục chu kỳ ' + plan.cycleId); }
await trangThaiMay({ chuKy: { id: plan.cycleId, trangThai: 'đang chạy', phanDuKien: plan.soPhanDuKien } });
// ngân sách của lệnh này đã bị phần LẬP KẾ HOẠCH tiêu một phần → trừ trước khi đọc tiếp
let r; try { r = await cycleStep(db, { store: dirStore(cdir), key: KEY, budget: NS - docKeHoach, Timestamp, FieldPath, cauTrucHienTai: cauTruc(), ngatSauLo: ngatThu }); }
catch (e) { console.error('CHU KỲ GIÁN ĐOẠN: ' + e.message + ' – chạy lại cùng lệnh để tiếp tục từ phần cuối đã xong.'); luuTT({ loiGanNhat: { luc: new Date().toISOString(), viec: 'full', loi: e.message } }); thoatLoi(4, 'chu-ky gian-doan ' + plan.cycleId); }
ghiSo(r.reads + docKeHoach, 'chu-ky ' + plan.cycleId + ' ' + r.trangThai, docKeHoach ? { keHoach: docKeHoach } : {});
const phanXong = readdirSync(cdir).filter(n => /^phan-\d{4}\.json$/.test(n)).length;
if (r.trangThai === 'tam-dung') { const tdg = { id: plan.cycleId, phanXong, phanDuKien: plan.soPhanDuKien, donVi: r.donVi, giaiDoan: r.giaiDoan || 'phan', vong: r.vong || null, khongTienTrien: !!r.khongTienTrien, lanTamDung: ((tt().chuKy || {}).lanTamDung || 0) + 1, docLanNay: r.reads,
    lichSu: [...(((tt().chuKy || {}).id === plan.cycleId && (tt().chuKy || {}).lichSu) || []).slice(-29), { luc: new Date().toISOString(), phanXong, giaiDoan: r.giaiDoan || 'phan', vong: r.vong || null, doc: r.reads }] };
  luuTT({ chuKy: tdg }); await trangThaiMay({ chuKy: { id: plan.cycleId, trangThai: 'PAUSED', trangThaiVi: 'tạm dừng – hết ngân sách', giaiDoan: tdg.giaiDoan, phanXong, phanDuKien: plan.soPhanDuKien, khongTienTrien: tdg.khongTienTrien } });
  if (r.khongTienTrien) { console.error(`KHÔNG TIẾN TRIỂN: ngân sách lần này (${NS}) nhỏ hơn chi phí tối thiểu của 1 bước (${r.lyDo}). Tăng --ngan-sach hoặc chờ ngày hạn mức mới.`); process.exit(11); }
  console.log(`TẠM DỪNG (PAUSED) chu kỳ ${plan.cycleId} (hết ngân sách đọc: ${r.reads} lượt lần này, còn ${conLaiNgay()} lượt hôm nay): ${phanXong} phần đã xong / ~${plan.soPhanDuKien}. CHƯA HOÀN TẤT – chạy lại để tiếp tục.`); process.exit(process.exitCode || 7); }
if (r.trangThai === 'loi-xac-minh') { luuTT({ loiGanNhat: { luc: new Date().toISOString(), viec: 'xac-minh', loi: r.loi } }); await trangThaiMay({ status: 'LỖI XÁC MINH', chuKy: { id: plan.cycleId, trangThai: 'lỗi xác minh' } });
  console.error('XÁC MINH CHU KỲ THẤT BẠI – KHÔNG hoàn tất:\n  ' + r.loi.join('\n  ')); process.exit(8); }
if (r.trangThai === 'da-xong') { console.log('Chu kỳ đã hoàn tất trước đó.'); process.exit(process.exitCode || 0); }
if (r.trangThai === 'chua-day-du') { writeFileSync(join(cdir, 'SHA256SUMS'), Object.entries(r.M.sha256).map(([n, h]) => `${h}  ${n}`).join('\n') + '\n');
  luuTT({ chuKy: null, loiGanNhat: { luc: new Date().toISOString(), viec: 'pham-vi', loi: r.M.canhBao } }); await trangThaiMay({ status: 'INCOMPLETE', chuKy: { id: r.M.id, trangThai: 'INCOMPLETE' } });
  console.error('CHU KỲ CHƯA ĐẦY ĐỦ (INCOMPLETE) – KHÔNG dùng làm nền khôi phục:\n  ' + r.M.canhBao.join('\n  ') + '\nChạy lại chu kỳ mới (--kieu full) để bao gồm dữ liệu mới phát hiện.'); process.exit(6); }
const M = r.M; writeFileSync(join(cdir, 'SHA256SUMS'), Object.entries(M.sha256).map(([n, h]) => `${h}  ${n}`).join('\n') + '\n');
luuTT({ lastFullAt: M.endedAt, lastFullId: M.id, chuKy: null, loiGanNhat: null });
await trangThaiMay({ lastAt: M.endedAt, lastFullAt: M.endedAt, moc: nsIso(ns(M.markStart)), loi: null, id: M.id, kind: 'full', docs: M.docTaiMoc, reads: M.reads, status: M.trangThai === 'COMPLETE_VERIFIED' ? 'ĐẠT' : 'ĐẠT – CÓ CẢNH BÁO', trangThaiChuan: M.trangThai, chuKy: { id: M.id, trangThai: M.trangThai, phanXong: M.soPhan, phanDuKien: M.soPhanDuKien } });
console.log(`CHU KỲ ${M.trangThai} ${M.id}: ${M.soPhan} phần + bắt kịp, ${M.docTaiMoc} tài liệu tại mốc ${nsIso(ns(M.markStart))}, tổng ${M.reads} lượt đọc, đã xác minh.`);
for (const c of M.canhBao || []) console.warn('CẢNH BÁO: ' + c);
process.exit(process.exitCode || 0);
