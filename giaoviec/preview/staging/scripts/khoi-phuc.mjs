// KHÔI PHỤC từ bản sao lưu – GĐ 2.3.4.1 (nạp được chu kỳ toàn bộ có kế hoạch cố định; bản chia phần kiểu 2.3.4 bị từ chối). MẶC ĐỊNH CHẠY THỬ (không ghi). Chỉ Emulator hoặc project Staging (từ chối production).
//   node khoi-phuc.mjs --project <id> --thu-muc sao-luu --che-do A|B [--den <id bản>] [--phe-duyet phe-duyet.json] [--ghi] [--khac-project] [--tu-ban-dau]
//   --che-do A : khôi phục ĐÚNG THỜI ĐIỂM vào CSDL TRỐNG (tái tạo chính xác trạng thái tại mốc bản cuối chuỗi). CSDL không trống → từ chối.
//   --che-do B : khôi phục BỔ SUNG vào CSDL ĐANG CHẠY: không xóa gì, không ghi đè thay đổi sau sao lưu, không hồi sinh tài liệu đã xóa hợp lệ.
//   Thiếu căn cứ → danh sách XUNG ĐỘT có lý do (xung-dot-*.json), KHÔNG ghi. Lập tệp phê duyệt (chỉ rõ bản + updateTime cho từng đường dẫn) rồi chạy lại.
//   --tu-ban-dau: dựng chuỗi từ bản toàn bộ SỚM NHẤT (đối soát lịch sử, phát hiện xóa không có nhật ký xóa).
// Kiểm trước khi dùng: chuỗi liên tục (prev), đủ phần, SHA-256 từng tệp, dấu hoàn tất, giải mã (SAO_LUU_KHOA), số tài liệu từng phần.
// Sau khi ghi: ĐỐI SOÁT từng đường dẫn + nội dung (giữ kiểu Firestore). Mã thoát: 0 đạt · 2 từ chối production · 3 chuỗi / bản / CSDL đích không hợp lệ
//   · 4 gián đoạn · 5 còn xung đột chưa phê duyệt · 6 đối soát sai · 7 xung đột ghi đồng thời (dừng, giữ dữ liệu, có checkpoint) · 10 đích đang bị khóa.
// Sửa lỗi QA 2.3.4.2: (1) điểm phải ĐÃ XÁC MINH phạm vi tại mốc (xac-minh-pham-vi.json do quét cấu trúc sau mốc ghi; hoặc xác minh ngay với chứng nhận hiện có);
//   INCOMPLETE luôn từ chối; chưa xác minh → từ chối trừ khi --chap-nhan-chua-xac-minh (kết quả ghi rõ KHÔNG phải bằng chứng).
//   (2) A: đích phải là project KHÁC nguồn, trống theo DUYỆT CÂY thật; ghi bằng create() + khóa đích; tiếp tục bỏ qua tài liệu trùng khớp, có khác biệt → chặn.
//   (3) B ghi đè sau phê duyệt: tiền điều kiện updateTime ở chính lệnh ghi. Checkpoint: khoi-phuc-<project>-<chế độ>-tien-do.json.
//   GĐ 2.3.4.3: kiểm theo đường dẫn từ kiểm kê cây (cha ảo) trước khi ghi; lớp 3 đích ↔ kiểm kê nguồn sau khi ghi; --ngan-sach-dich <lượt> giới hạn lượt đọc ở đích (PAUSED mã 11).
//   GĐ 2.3.5.4: ngân sách GHI thật trước mỗi lô + sổ ngày bền + tiếp tục nhiều ngày từ khóa đích + đối soát theo lô (mã 11 PAUSED, đích giữ khóa – chưa mở lại).
//   --go-khoa : tiếp quản khóa đích của tiến trình đã chết (chỉ khi chắc chắn không còn tiến trình nào ghi vào đích).
import { initializeApp, applicationDefault } from 'firebase-admin/app'; import { getFirestore, Timestamp, GeoPoint, FieldPath, FieldValue } from 'firebase-admin/firestore';
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs'; import { join, resolve } from 'node:path';
import { dec, loadSet, restoreChain, restoreRun, xacMinhPhamVi, napKiemKe, napKiemNhom, chonChungNhan, ns, KIEM_KE_PHIEN_BAN } from './sao-luu-lib.mjs'; import { dirStore } from './kho-tep.mjs'; import { taoNganSach, ghiNhanNgoai, ngayHanMuc, tinhTrang } from './ngan-sach.mjs'; import { mkdirSync } from 'node:fs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const P = arg('--project'), DIR = resolve(arg('--thu-muc') || 'sao-luu'), WRITE = process.argv.includes('--ghi'), MODE = (arg('--che-do') || '').toUpperCase();
if (!P) { console.error('Thiếu --project'); process.exit(1); }
if (!['A', 'B'].includes(MODE)) { console.error('Bắt buộc chọn --che-do A (CSDL trống, đúng thời điểm) hoặc B (bổ sung vào CSDL đang chạy)'); process.exit(1); }
if (P === 'arcotek-giaoviec' && !process.env.FIRESTORE_EMULATOR_HOST) { console.error('TỪ CHỐI: không khôi phục trực tiếp vào production bằng script này – khôi phục vào Staging, đối soát, rồi quyết định.'); process.exit(2); }
initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: P } : { projectId: P, credential: applicationDefault() }); const db = getFirestore();
const all = readdirSync(DIR).filter(f => !f.includes('.') && existsSync(join(DIR, f, 'manifest.json'))).map(f => ({ id: f, M: JSON.parse(readFileSync(join(DIR, f, 'manifest.json'), 'utf8')) }))
  .filter(x => x.M.complete === true && x.M.id === x.id && (x.M.project === P || process.argv.includes('--khac-project')));
let sets;
try { const ids = restoreChain(all, arg('--den'), { tuBanDau: process.argv.includes('--tu-ban-dau') });
  sets = ids.map(id => { const x = all.find(y => y.id === id), files = {}; for (const n of [...x.M.parts.map(p => p.name), ...Object.keys(x.M.sha256)]) { const f = join(DIR, id, n); if (existsSync(f)) files[n] = readFileSync(f); }
    return loadSet(x.M, files, process.env.SAO_LUU_KHOA || ''); }); }
catch (e) { console.error('KHÔNG DÙNG ĐƯỢC BẢN SAO LƯU: ' + e.message); process.exit(3); }
// GĐ 2.3.5.1 P0: bản sao cũ có thể chứa tiền trong tài liệu CHUNG (projects.contract, items.avg/value, catalog.price …). Quét TRƯỚC khi chạm đích:
//   có rò rỉ → chỉ cho ghi vào đích CÔ LẬP (demo-* / staging-*) với --dich-co-lap; mã thoát 9 (CHƯA SẠCH); auth-cli tự quét lại đích và chặn khôi phục tài khoản
//   cho tới khi chạy tai-chinh/tach-tai-chinh.mjs tach --ghi và đối soát sạch. Bản sao gốc KHÔNG bị sửa. Không có đường ghi thẳng dữ liệu rò rỉ vào production.
{ const { finLeaks } = await import('../../security/model/perm-model.js'); const { CHO_PHEP_GHI } = await import('./tai-chinh/tach-tai-chinh.mjs');
  const cuoi = new Map(); for (const S of sets) for (const x of S.docs) cuoi.set(x.p, x);
  const roRi = []; for (const [p, x] of cuoi) { if (!x.d) continue; let d; try { d = dec(x.d, { Timestamp, GeoPoint, ref: q => q }); } catch { continue; } const k = finLeaks(p, d); if (k.length) roRi.push(p + '#' + k.join('/')); }
  globalThis.__roRiTaiChinh = roRi;
  if (roRi.length) { console.log(`CẢNH BÁO P0: bản sao có ${roRi.length} tài liệu chung chứa trường tài chính (vd ${roRi.slice(0, 3).join(', ')}).`);
    if (WRITE && !(process.argv.includes('--dich-co-lap') && CHO_PHEP_GHI.test(P))) { console.error('TỪ CHỐI GHI: bản sao chứa dữ liệu tài chính sai chỗ. Khôi phục vào đích CÔ LẬP (demo-*/staging-*) với --dich-co-lap, rồi chạy tai-chinh/tach-tai-chinh.mjs tach --ghi và đối soát trước khi mở lại.'); process.exit(13); } } }
const approval = arg('--phe-duyet') ? JSON.parse(readFileSync(arg('--phe-duyet'), 'utf8')) : {};
// GĐ 2.3.4.3: phạm vi tại mốc LUÔN tính lại từ KIỂM KÊ CÂY mới nhất (quet-cau-truc/: chứng nhận + danh sách đường dẫn, kiểm SHA) – restoreRun kiểm THEO ĐƯỜNG DẪN
// trước khi chạm vào đích (cha ảo, mọi cấp) và LỚP 3 sau khi ghi (đích ↔ kiểm kê nguồn). Tệp xac-minh-pham-vi.json chỉ để hiển thị; kết quả kiểu cũ (≤ 2.3.4.2) bị bỏ qua.
const diem = sets[sets.length - 1].id, tepXM = join(DIR, diem, 'xac-minh-pham-vi.json'), QD = join(DIR, 'quet-cau-truc');
// GĐ 2.3.5: chọn chứng nhận bắt đầu SAU mốc của điểm – kiểm kê cây (đầy đủ) trước, không có thì kiểm theo nhóm (VERIFIED_NHOM, ghi rõ mức)
const kkDay = existsSync(join(QD, 'chung-nhan-cau-truc.json')) ? napKiemKe(dirStore(QD)) : null, kkNhom = existsSync(join(QD, 'chung-nhan-nhom.json')) ? napKiemNhom(dirStore(QD)) : null;
const kiemKe = chonChungNhan(ns(sets[sets.length - 1].M.markStart), kkDay, kkNhom);
let phamVi = kiemKe ? xacMinhPhamVi(sets.map(x => all.find(y => y.id === x.id).M), kiemKe) : null;
if (!phamVi) { const o = existsSync(tepXM) ? JSON.parse(readFileSync(tepXM, 'utf8')) : null; phamVi = o && o.phienBan === KIEM_KE_PHIEN_BAN && o.trangThai === 'INCOMPLETE' ? o : { trangThai: 'UNVERIFIED', thieu: [], lyDo: 'chưa có kiểm kê cây (quet-cau-truc/) đi kèm thư mục sao lưu – chạy 09-QUET-CAU-TRUC sau mốc, hoặc chép cả thư mục quet-cau-truc khi chuyển máy' }; }
if (kiemKe && kiemKe.loiKiemKe) console.log('CẢNH BÁO kiểm kê: ' + kiemKe.loiKiemKe);
console.log(`Phạm vi theo mẫu tại mốc của điểm ${diem}: ${phamVi.trangThai} – ${phamVi.lyDo} (kiểm theo đường dẫn chạy trong bước khôi phục)`);
// GĐ 2.3.5.4 – NGÂN SÁCH THẬT cho ĐỌC / GHI / XÓA ở đích, sổ theo NGÀY HẠN MỨC (America/Los_Angeles) lưu bền xuyên các lần chạy, đặt chỗ chống chạy song song.
//   Mặc định BẬT khi --ghi (Spark: 50.000 đọc · 20.000 ghi · 20.000 xóa / ngày; dự phòng cho 7 người dùng ứng dụng trong ngày). --khong-ngan-sach chỉ cho Emulator thử tải.
//   --so-ngan-sach <thư mục> (mặc định so-ngan-sach/) · --ghi-ngay / --doc-ngay / --xoa-ngay · --du-phong-ghi (2000) / --du-phong-doc (5000)
//   --ngan-sach-ghi-dich <lượt/lần> · --ngan-sach-dich <lượt đọc/lần> · --ghi-truoc-su-co <n> / --doc-truoc-su-co <n>: phần ứng dụng đã dùng trong ngày trước sự cố (Console › Usage) – ghi 1 lần/ngày
const CO_NS = WRITE && !process.argv.includes('--khong-ngan-sach'), SOD = resolve(arg('--so-ngan-sach') || 'so-ngan-sach'); if (CO_NS) mkdirSync(SOD, { recursive: true });
const soF = k => join(SOD, `${k}-${P}.json`), nh = ngayHanMuc();
if (CO_NS && arg('--ghi-truoc-su-co')) ghiNhanNgoai(soF('ghi'), { luot: +arg('--ghi-truoc-su-co'), viec: 'ứng dụng trước sự cố (nhập tay từ Usage)', khoa: 'truoc-su-co-' + nh });
if (CO_NS && arg('--doc-truoc-su-co')) ghiNhanNgoai(soF('doc'), { luot: +arg('--doc-truoc-su-co'), viec: 'ứng dụng trước sự cố (nhập tay từ Usage)', khoa: 'truoc-su-co-' + nh });
const NSD = CO_NS ? taoNganSach({ lanChay: arg('--ngan-sach-dich') ? +arg('--ngan-sach-dich') : Infinity, ngay: +(arg('--doc-ngay') || 50000), duPhong: +(arg('--du-phong-doc') || 5000), so: soF('doc'), viec: 'khoi-phuc-doc ' + P })
  : arg('--ngan-sach-dich') ? taoNganSach({ lanChay: +arg('--ngan-sach-dich'), viec: 'khoi-phuc ' + P }) : null;
const NSG = CO_NS ? taoNganSach({ lanChay: arg('--ngan-sach-ghi-dich') ? +arg('--ngan-sach-ghi-dich') : Infinity, ngay: +(arg('--ghi-ngay') || 20000), duPhong: +(arg('--du-phong-ghi') || 2000), so: soF('ghi'), viec: 'khoi-phuc-ghi ' + P }) : null;
const NSX = CO_NS ? taoNganSach({ ngay: +(arg('--xoa-ngay') || 20000), duPhong: 100, so: soF('xoa'), viec: 'khoi-phuc-xoa ' + P }) : null;
if (NSG) console.log(`Ngân sách ngày ${nh} (America/Los_Angeles): ghi còn ${NSG.dat} · đọc còn ${NSD.dat} · xóa còn ${NSX.dat} (sổ ${SOD})`);
const TDO = `khoi-phuc-${P}-${MODE}-tien-do.json`;
const rep = await restoreRun(db, { sets, mode: MODE, approval, write: WRITE, phamVi, kiemKe, nganSachDich: NSD, chapNhanChuaXacMinh: process.argv.includes('--chap-nhan-chua-xac-minh'),
  nganSachGhi: NSG, nganSachXoa: NSX, khoaHetHanMs: process.argv.includes('--go-khoa') ? 0 : undefined, luuTienDo: c => writeFileSync(TDO, JSON.stringify(c, null, 1)),
  T: { Timestamp, GeoPoint, FieldPath, FieldValue, projectId: P, ref: p => db.doc(p) } });
if (WRITE && rep.daGhi !== undefined && (globalThis.__roRiTaiChinh || []).length) { console.log(`CHƯA SẠCH tài chính: ${globalThis.__roRiTaiChinh.length} tài liệu chung có tiền – chạy tai-chinh/tach-tai-chinh.mjs tach --ghi trên đích cô lập; khôi phục tài khoản bị chặn (auth-cli tự quét lại).`); if (rep.exit === 0) rep.exit = 9; }
for (const [N, k] of [[NSD, 'doc'], [NSG, 'ghi'], [NSX, 'xoa']]) if (N && N.ketToan) N.ketToan({ ketQua: rep.exit }); if (NSG) { rep.nganSach = { ngay: nh, ghi: NSG.tong, doc: NSD.tong, xoa: NSX.tong, soGhi: tinhTrang(soF('ghi')).daDung, soDoc: tinhTrang(soF('doc')).daDung }; console.log(`Đã dùng lần này: ghi ${NSG.tong} · đọc ${NSD.tong} · xóa ${NSX.tong} · sổ ngày: ghi ${rep.nganSach.soGhi} · đọc ${rep.nganSach.soDoc}`); }
const stamp = new Date().toISOString().replace(/[:.]/g, '-'), base = `khoi-phuc-${P}-${MODE}-${stamp}`;
writeFileSync(base + '.json', JSON.stringify(rep, null, 1));
if (rep.xungDot && rep.xungDot.length) { writeFileSync(`xung-dot-${P}-${MODE}-${stamp}.json`, JSON.stringify(rep.xungDot, null, 1));
  writeFileSync(`xung-dot-${P}-${MODE}-${stamp}.csv`, 'duong_dan,ly_do,cac_phien_ban\n' + rep.xungDot.map(x => [x.path, x.lyDo, x.phienBan.map(v => v.ban + '@' + v.updateTime).join(' | ')].map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n') + '\n'); }
console.log(`Chế độ ${MODE} · chuỗi ${rep.chuoi.join(' → ')} · mốc ${rep.moc}`);
console.log('Kế hoạch: ' + JSON.stringify(rep.keHoach, (k, v) => Array.isArray(v) ? v.length : v));
if (rep.ghiChu && rep.ghiChu.length) console.log(`Ghi chú: ${rep.ghiChu.length} tài liệu bị xóa KHÔNG có nhật ký xóa (xem ${base}.json)`);
if (rep.loi) console.log(rep.loi);
if (rep.chayThu) console.log('CHẠY THỬ – không ghi. Thêm --ghi để ghi (chỉ Emulator / Staging).');
if (rep.theoDuongDan) console.log(`Kiểm theo đường dẫn (kiểm kê độc lập ↔ bản sao): ${rep.theoDuongDan.kiem} tài liệu, thiếu ${rep.theoDuongDan.thieu}, khác ${rep.theoDuongDan.khac}`);
if (rep.daGhi !== undefined) console.log(`Đã ghi ${rep.daGhi} tài liệu · đối soát sau khôi phục: ${(rep.doiSoat || []).length} sai lệch (với kế hoạch + lớp 3 với kiểm kê nguồn: ${rep.lop3 ? rep.lop3.kiem + ' tài liệu' : 'không có'})`);
console.log(`Báo cáo: ${base}.json · mã thoát ${rep.exit}`);
process.exit(rep.exit);
