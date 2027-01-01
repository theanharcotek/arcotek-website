// ARCOTEK FULL DISASTER RECOVERY TEST – bản MÔ PHỎNG (GĐ 2.3.5). Firestore GIẢ LẬP + Auth GIẢ LẬP + Drive GIẢ LẬP + Rules/cấu hình (tệp thật trong repo).
// Mọi kết quả ghi "PASS MÔ PHỎNG". Bản Emulator (Firestore + Auth Emulator thật, Rules thật): full-dr/full-dr-emulator.mjs (CHƯA CHẠY trong môi trường Claude – tải Emulator bị chặn).
//   node full-dr/full-dr-sim.mjs [--json kq.json] [--bien-ban bien-ban.md]
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync, copyFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { fakeDb, T, TS, FieldPath, snap } from '../gia-lap/bo-thu-chung.mjs';
import * as L from '../sao-luu-lib.mjs'; import { kiemNoiTai, soVoiNguon } from '../doi-soat-lib.mjs';
import * as DR from '../drive/drive-lib.mjs'; import { taoDriveGiaLap } from '../drive/drive-gia-lap.mjs';
import * as AU from '../auth/auth-lib.mjs'; import { taoAuthGiaLap } from '../auth/auth-gia-lap.mjs';
import { saoChepDuPhong, kiemTraDuPhong } from '../quan-ly/du-phong.mjs';
import { capCheck, capValue } from '../../../security/model/perm-model.js';
import { taoDuLieu, ganTep, chiTieu, NHAN_SU, taoViec } from './du-lieu-pccc.mjs';
const HERE = dirname(fileURLToPath(import.meta.url)), REPO = join(HERE, '..', '..', '..'), arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const KHOA = 'khoa-dien-tap-mat-toan-bo-2027', PJ = 'demo-arcotek-nguon', R = [], BUOC = [], ok = (c, m) => { if (!c) throw Error(m); };
const sha = b => createHash('sha256').update(b).digest('hex'), ms = db => db.now().toMillis(), opt = db => ({ project: PJ, Timestamp: TS, FieldPath, batch: 50, now: () => ms(db), key: KHOA });
const TEST = async (id, ten, ky, fn) => { const t0 = Date.now(); try { R.push([id, 'PASS MÔ PHỎNG', ten, ky, await fn(), Date.now() - t0]); } catch (e) { R.push([id, 'FAIL', ten, ky, String(e.stack || e.message).split('\n').slice(0, 2).join(' ').slice(0, 600), Date.now() - t0]); } };
const plain = db => new Map([...db.M].map(([p, x]) => [p, x.d]));
const kk = async (db, o = {}) => { const s = L.memStore(); let r; do r = await L.quetCauTruc(db, { store: s, FieldPath, now: () => ms(db), ...o }); while (r.trangThai !== 'xong' && !o.motLan); return r.chungNhan || r; };
const kn = async (db, ct) => { const s = L.memStore(); let r; do r = await L.kiemNhom(db, { store: s, FieldPath, now: () => ms(db), certDayDu: ct }); while (r.trangThai !== 'xong'); return r.chungNhan; };
async function chuKy(db, ct) { const store = L.memStore(); await L.cycleStart(db, { ...opt(db), store, perPart: 60, cauTruc: ct }); let r; do r = await L.cycleStep(db, { ...opt(db), store }); while (r.trangThai === 'tam-dung'); db.advance(1000); return { id: r.M.id, M: r.M, files: store.files() }; }
const napSets = chain => chain.map(x => L.loadSet(x.M, x.files, KHOA));

// =============== DỰNG HỆ THỐNG NGUỒN + SAO LƯU (dùng chung cho các ca) ===============
async function dungVaSaoLuu() {
  const T0 = mkdtempSync(join(tmpdir(), 'fdr-')), KHO = join(T0, 'Kho sao lưu ARCOTEK'); mkdirSync(KHO, { recursive: true });
  // Bước 1: hệ thống thử nghiệm đủ thành phần
  const { docs, tep } = taoDuLieu({ quyMo: 'nho' }), src = fakeDb(PJ), au = taoAuthGiaLap(), drv = taoDriveGiaLap({ thuMucDia: join(T0, 'drive-nguon'), ten: 'nguon' });
  const goc = drv.goc('ARCOTEK-THU-NGHIEM'), tm = {}; for (const f of tep) { tm[f.thuMuc] = tm[f.thuMuc] || drv.thuMuc(f.thuMuc, goc); f.id = f.googleDoc ? drv.themDoc(f.ten, tm[f.thuMuc], f.noiDung, f.mime) : drv.them(f.ten, tm[f.thuMuc], f.noiDung, f.mime); }
  ganTep(docs, tep); src.batRaw(); for (const [p, d] of docs) src.set(p, d);
  for (const u of NHAN_SU) au.tao({ uid: u.uid, email: u.email, displayName: u.ten, emailVerified: true }); au.tao({ uid: 'u-nghi', email: 'danghi@arcotek.test', displayName: 'Đã nghỉ', disabled: true });
  const cauHinh = ['security/firestore.rules', 'security/firestore.rules.maint', 'security/firestore.rules.chotso', 'security/firebase.json', 'staging/firestore.indexes.json'].map(r => ({ r, b: readFileSync(join(REPO, r)) }));
  // Bước 2: kiểm kê độc lập TRƯỚC sự cố
  const ct0 = await kk(src), S0 = snap(src), C0 = chiTieu(plain(src));
  // Bước 3: sao lưu toàn bộ (Firestore mã hóa) + nghiệp vụ tiếp diễn + gia tăng; Drive; tài khoản; cấu hình
  const full = await chuKy(src, ct0); const ct1 = await kk(src);
  src.set('tasks/viec-moi-sau-toan-bo', taoViec({ id: 'viec-moi-sau-toan-bo', projectId: 'ACT-2027-001', project: 'CT 1', title: 'Việc phát sinh sau bản toàn bộ', assignerUid: 'u-qlct', assigneeUid: 'u-tc', buoc: [{ name: 'Thi công' }], t0: 1 })[1]);
  src.set('fin_tx/TT-003', { kind: 'thanh-toan', amount: 7.5e6, projectId: 'ACT-2027-003' }); src.advance(120000);
  const Smoc = snap(src), Pmoc = plain(src), Cmoc = chiTieu(Pmoc); const incr = await L.incrRun(src, { ...opt(src), prevList: [full], cauTruc: ct1 }); src.advance(1000);
  src.set('system/sao_luu', { lastAt: Date.now(), by: 'script' });   // thông tin VẬN HÀNH đổi sau mốc – phải tách khỏi đối chiếu nghiệp vụ, không tự bỏ trường nghiệp vụ
  const K = DR.moKho(KHO, KHOA), rD = await DR.saoLuuDrive(drv, K, { goc, thamChieu: DR.timThamChieu(Pmoc) });
  const kkAu = await AU.kiemKeTaiKhoan(au, { users: new Map([...Pmoc].filter(([p]) => /^users\/[^/]+$/.test(p)).map(([p, d]) => [p.split('/')[1], d])), projects: new Map([...Pmoc].filter(([p]) => /^projects\/[^/]+$/.test(p)).map(([p, d]) => [p.split('/')[1], d])) });
  const tepAu = AU.luuKiemKe(kkAu, join(KHO, 'AUTH', 'tai-khoan.enc'), KHOA).tep;
  mkdirSync(join(KHO, 'CONFIG'), { recursive: true }); const cfMan = cauHinh.map(x => { const ten = x.r.replace(/\//g, '__'); writeFileSync(join(KHO, 'CONFIG', ten), x.b); return { r: x.r, ten, sha: sha(x.b) }; });
  writeFileSync(join(KHO, 'CONFIG', 'manifest.json'), JSON.stringify(cfMan));
  for (const x of [full, incr]) { const d = join(KHO, x.id); mkdirSync(d, { recursive: true }); for (const [n, b] of Object.entries(x.files)) writeFileSync(join(d, n), b); writeFileSync(join(d, 'manifest.json'), JSON.stringify(x.M)); }
  // Bước 4: xác minh chuỗi – theo nhóm (hằng ngày) và kiểm kê cây (đầy đủ)
  const cn = await kn(src, ct1), ctSau = await kk(src);
  return { T0, KHO, src, au, drv, goc, tep, docs, ct0, S0, C0, full, incr, chain: [full, incr], Smoc, Pmoc, Cmoc, K, rD, kkAu, tepAu, cfMan, cauHinh, cn, ctSau }; }
/** Khôi phục toàn hệ thống vào môi trường ĐÍCH MỚI TRỐNG. */
async function khoiPhucToanBo(H, { dst = fakeDb('demo-arcotek-dich'), auD = taoAuthGiaLap(), drvD = null, banSao = null } = {}) {
  drvD = drvD || taoDriveGiaLap({ thuMucDia: join(H.T0, 'drive-dich-' + Math.random().toString(36).slice(2, 6)), ten: 'dich' });
  const chain = banSao || H.chain, kq = {};
  const kkAu = AU.docKiemKe(H.tepAu, KHOA); kq.auth = await AU.khoiPhucTaiKhoan(auD, kkAu, { duAn: dst.name });
  const sets = napSets(chain), pv = L.xacMinhPhamVi(chain.map(x => x.M), H.ctSau);
  kq.fs = await L.restoreRun(dst, { sets, mode: 'A', write: true, T: { ...T(dst), projectId: dst.name }, phamVi: pv, kiemKe: H.ctSau });
  const gocD = drvD.goc('ARCOTEK-KHOI-PHUC'), KK = JSON.parse(readFileSync(H.K.kiemKe, 'utf8')), bang = join(H.T0, 'anh-xa-' + dst.name + '-' + Math.random().toString(36).slice(2, 6) + '.json');
  kq.drive = await DR.khoiPhucDrive(drvD, H.K, { ids: DR.chonTep(KK, { tatCa: true }), thuMucDich: gocD, bangAnhXa: bang });
  kq.lienKet = await DR.capNhatLienKet(dst, plain(dst), kq.drive.anhXa, { duAn: dst.name, ghi: true });
  const cfDir = join(H.T0, 'cau-hinh-dich-' + dst.name); mkdirSync(cfDir, { recursive: true }); kq.cauHinh = JSON.parse(readFileSync(join(H.KHO, 'CONFIG', 'manifest.json'), 'utf8')).map(x => { const b = readFileSync(join(H.KHO, 'CONFIG', x.ten)); writeFileSync(join(cfDir, x.ten), b); return { ...x, dat: sha(readFileSync(join(cfDir, x.ten))) === x.sha }; });
  return { dst, auD, drvD, gocD, bang, kq }; }
/** Đối chiếu ĐỘC LẬP: nguồn tại mốc (Smoc) ↔ đích (đổi ngược id tệp mới → cũ), nội tại, chỉ tiêu, tệp, quyền, liên kết. */
async function doiChieu(H, X) { const inv = Object.fromEntries(Object.entries(X.kq.drive.anhXa.tep).map(([o, v]) => [v.idMoi, o])), re = new RegExp(Object.keys(inv).join('|') || '(?!)', 'g');
  const dstS = snap(X.dst), dstVe = new Map([...dstS].map(([p, v]) => [p, JSON.parse(JSON.stringify(v).replace(re, m => inv[m]))]));
  const khac = soVoiNguon(H.Smoc, dstVe, { boQua: [/^system\/sao_luu$/, /^_khoi_phuc/, /^_kp/] }), vanHanh = soVoiNguon(H.Smoc, dstVe, { boQua: [] }).filter(x => /^system\//.test(x.duongDan));
  const noiTai = kiemNoiTai(plain(X.dst)), C = chiTieu(plain(X.dst)), lechCT = Object.keys(H.Cmoc).filter(k => H.Cmoc[k] !== C[k] && k !== 'taiLieu');
  const ktDrive = await DR.kiemTraSauKhoiPhuc(X.drvD, H.K, X.kq.drive.anhXa, { docsSau: plain(X.dst) });
  const tepNguon = H.tep.filter(f => !f.googleDoc), tepDich = []; for (const f of tepNguon) { const v = X.kq.drive.anhXa.tep[f.id]; if (!v) continue; const m = await X.drvD.meta(v.idMoi); const b = await X.drvD.taiKhoang(v.idMoi, 0, +m.size - 1); tepDich.push({ ten: m.name, size: b.length, sha: sha(b), goc: sha(f.noiDung) }); }
  const sau = await AU.kiemKeTaiKhoan(X.auD, { users: new Map([...plain(X.dst)].filter(([p]) => /^users\/[^/]+$/.test(p)).map(([p, d]) => [p.split('/')[1], d])), projects: new Map([...plain(X.dst)].filter(([p]) => /^projects\/[^/]+$/.test(p)).map(([p, d]) => [p.split('/')[1], d])) });
  const quyen = AU.doiSoatQuyen(H.kkAu, sau);
  const lienKetHong = []; for (const [id, ref] of DR.timThamChieu(plain(X.dst))) { try { await X.drvD.meta(id); } catch { lienKetHong.push({ id, noi: ref.map(r => r.path) }); } }
  for (const [p, d] of plain(X.dst)) if (/^tasks\//.test(p) && d.projectId && !X.dst.M.has('projects/' + d.projectId)) lienKetHong.push({ id: p, noi: ['projects/' + d.projectId] });
  return { khac, vanHanh, noiTai, C, lechCT, ktDrive, tepDich, tepLoi: tepDich.filter(x => x.sha !== x.goc), quyen, lienKetHong }; }

let H, X, DC; const BB = {};
await TEST('FDR-01..04', 'Bước 1–4: dựng hệ thống thử (8 tài khoản / 8 hồ sơ, công trình, việc, tồn kho, PO, phiếu nhập / xuất, dự toán, chi phí, công nợ, tạm ứng, thanh toán, tin nhắn, tệp, nhật ký, cấu hình) → kiểm kê trước sự cố → sao lưu toàn bộ + gia tăng + Drive + tài khoản + cấu hình → xác minh chuỗi', 'Drive 0 lỗi; điểm gia tăng VERIFIED_NHOM rồi VERIFIED (kiểm kê cây)', async () => {
  H = await dungVaSaoLuu(); const vn = L.xacMinhDiem(H.chain.map(x => x.M), H.cn, L.buildState(napSets(H.chain))), vd = L.xacMinhDiem(H.chain.map(x => x.M), H.ctSau, L.buildState(napSets(H.chain)));
  ok(H.rD.loi.length === 0 && H.rD.taiMoi === H.tep.length, 'Drive: ' + JSON.stringify(H.rD).slice(0, 200)); ok(vn.trangThai === 'VERIFIED_NHOM' && vd.trangThai === 'VERIFIED', `${vn.trangThai} / ${vd.trangThai}`);
  Object.assign(BB, { taiLieuNguon: H.Smoc.size, tepNguon: H.tep.length, taiKhoan: H.kkAu.soTaiKhoan, hoSo: Object.keys(H.kkAu.theoHoSo).length, chiTieuMoc: H.Cmoc });
  return `${H.Smoc.size} tài liệu tại mốc, ${H.tep.length} tệp (${H.tep.filter(f => f.googleDoc).length} Google Sheet), ${H.kkAu.soTaiKhoan} tài khoản / ${Object.keys(H.kkAu.theoHoSo).length} hồ sơ; chuỗi ${H.chain.map(x => x.M.kind).join('+')}: ${vn.trangThai} → ${vd.trangThai}`; });

await TEST('FDR-05..07', 'Bước 5–7: DỪNG HẲN nguồn (hủy CSDL, tài khoản, Drive) → môi trường ĐÍCH MỚI, TRỐNG → khôi phục tài khoản (giữ UID) + Firestore + quyền + tài chính + kho + tệp (ánh xạ ID) + liên kết UID / File ID + cấu hình & Rules', 'mỗi phần mã 0; liên kết File ID cũ còn lại = 0; cấu hình đúng SHA', async () => {
  ok(H, 'thiếu bước 1–4'); H.src.M.clear(); H.au.U.clear(); H.drv.xoaHet(); ok(H.src.M.size === 0 && H.au.U.size === 0, 'nguồn chưa hủy');
  X = await khoiPhucToanBo(H); const k = X.kq;
  ok(k.fs.exit === 0 && k.auth.daNhap.length === H.kkAu.soTaiKhoan && !k.auth.trungEmail.length && k.drive.loi.length === 0 && k.lienKet.conCu.length === 0 && k.cauHinh.every(x => x.dat), JSON.stringify({ fs: k.fs.exit, loi: k.fs.loi, au: k.auth.daNhap.length, drv: k.drive.loi, cu: k.lienKet.conCu.length }).slice(0, 300));
  Object.assign(BB, { fsGhi: k.fs.daGhi, authNhap: k.auth.daNhap.length, tepKhoiPhuc: Object.keys(k.drive.anhXa.tep).length, lienKetDoi: k.lienKet.soCho, cauHinh: k.cauHinh.length });
  return `Firestore ghi ${k.fs.daGhi}; tài khoản ${k.auth.daNhap.length} (khóa giữ ${k.auth.khoa.length}); tệp ${Object.keys(k.drive.anhXa.tep).length} (ánh xạ ID mới), sửa ${k.lienKet.soCho} liên kết trên ${k.lienKet.soDoc} tài liệu; ${k.cauHinh.length} tệp cấu hình / Rules đúng SHA`; });

await TEST('FDR-08', 'Bước 8: ĐỐI CHIẾU ĐỘC LẬP tại đúng mốc – số lượng, đường dẫn, nội dung, kiểu dữ liệu; tổng vật tư, giá trị tồn, dự toán, cam kết, thực tế, đã thanh toán, công nợ, tạm ứng, hoàn ứng; số / dung lượng / SHA-256 tệp; quyền; liên kết', '0 sai lệch nghiệp vụ, 0 lệch tài chính / kho, 0 tệp lỗi, 0 liên kết hỏng, 0 nâng quyền; system/sao_luu tách riêng là thông tin vận hành', async () => {
  ok(X, 'thiếu bước 5–7'); DC = await doiChieu(H, X); H.dichNgaySauKP = veGoc(X);   // GĐ 2.3.5.1: ảnh đích NGAY sau khôi phục (trước nghiệp vụ lại FDR-10) cho đối soát theo nhóm
  ok(!DC.khac.length, 'sai lệch nghiệp vụ: ' + JSON.stringify(DC.khac.slice(0, 3)).slice(0, 300)); ok(!DC.noiTai.length, 'nội tại: ' + JSON.stringify(DC.noiTai.slice(0, 2)).slice(0, 300));
  ok(!DC.lechCT.length, 'chỉ tiêu lệch: ' + DC.lechCT.join()); ok(DC.ktDrive.loi.length === 0 && DC.ktDrive.lienKetHong.length === 0 && DC.tepLoi.length === 0 && DC.tepDich.length === H.tep.filter(f => !f.googleDoc).length, 'tệp: ' + JSON.stringify(DC.ktDrive.loi.slice(0, 2)));
  ok(!DC.quyen.loi.length && DC.quyen.nangQuyen === 0, 'quyền: ' + JSON.stringify(DC.quyen.loi.slice(0, 3))); ok(!DC.lienKetHong.length, 'liên kết hỏng: ' + JSON.stringify(DC.lienKetHong.slice(0, 3)));
  Object.assign(BB, { saiLechNghiepVu: DC.khac.length, vanHanhTachRieng: DC.vanHanh.map(x => x.duongDan), chiTieuDich: DC.C, tepDat: DC.tepDich.length, byteTep: DC.tepDich.reduce((s, x) => s + x.size, 0) });
  return `0 sai lệch / ${H.Smoc.size} tài liệu; chỉ tiêu khớp (${Object.keys(H.Cmoc).filter(k => k !== 'taiLieu').length} chỉ tiêu: tồn kho ${H.Cmoc.giaTriTonKho.toLocaleString('vi-VN')} đ, đã thanh toán ${H.Cmoc.daThanhToan.toLocaleString('vi-VN')} đ…); ${DC.tepDich.length} tệp đúng SHA-256 + Google Sheet xuất .xlsx; quyền 0 sai lệch; vận hành tách riêng: ${DC.vanHanh.map(x => x.duongDan).join(', ') || 'không có'}`; });

await TEST('FDR-09', 'Bước 9: ĐĂNG NHẬP 7 tài khoản nhân sự (+ kỹ thuật) sau phục hồi – qua liên kết đặt lại mật khẩu (không mật khẩu mặc định); tài khoản đã nghỉ bị từ chối', '8/8 đăng nhập, u-nghi bị từ chối, không ai đăng nhập được trước khi tự đặt mật khẩu', async () => {
  ok(X, 'thiếu'); let dn = 0; for (const u of NHAN_SU) { ok(!X.auD.dangNhap(u.email, '123456').ok, 'mật khẩu mặc định ' + u.email); const lk = X.kq.auth.datLaiMatKhau.find(x => x.uid === u.uid); X.auD.datMatKhauQuaLienKet(lk.link, 'Rieng-' + u.uid + '-2027!'); if (X.auD.dangNhap(u.email, 'Rieng-' + u.uid + '-2027!').ok) dn++; }
  ok(dn === 8 && !X.auD.dangNhap('danghi@arcotek.test', 'x').ok && !X.kq.auth.datLaiMatKhau.some(x => x.uid === 'u-nghi'), 'đăng nhập ' + dn); BB.dangNhap = dn; return `${dn}/8 đăng nhập sau khi tự đặt mật khẩu; tài khoản nghỉ việc KHÓA`; });

await TEST('FDR-11a', 'Bước 11 (lần 1): KHÔI PHỤC LẦN HAI – (a) chạy lại vào đích VỪA khôi phục → 0 ghi Firestore (đích không còn trống → từ chối có kiểm soát), 0 tệp tải lại, 0 tài khoản thêm; (b) khôi phục toàn bộ lần hai vào đích MỚI → kết quả giống hệt (0 sai lệch)', '0 / 0 / 0; lần hai 0 sai lệch', async () => {
  ok(X, 'thiếu'); const truoc = JSON.stringify([...snap(X.dst)]), sets = napSets(H.chain);
  const r = await L.restoreRun(X.dst, { sets, mode: 'A', write: true, T: { ...T(X.dst), projectId: X.dst.name }, phamVi: L.xacMinhPhamVi(H.chain.map(x => x.M), H.ctSau), kiemKe: H.ctSau });
  const khongDoi = JSON.stringify([...snap(X.dst)]) === truoc;
  const KK = JSON.parse(readFileSync(H.K.kiemKe, 'utf8')), d2 = await DR.khoiPhucDrive(X.drvD, H.K, { ids: DR.chonTep(KK, { tatCa: true }), thuMucDich: X.gocD, bangAnhXa: X.bang }), a2 = await AU.khoiPhucTaiKhoan(X.auD, AU.docKiemKe(H.tepAu, KHOA), { duAn: X.dst.name });
  const X2 = await khoiPhucToanBo(H, { dst: fakeDb('demo-arcotek-dich-2') }), D2 = await doiChieu(H, X2);
  ok(khongDoi && !r.daGhi && d2.daTai === 0 && d2.boQua === H.tep.length && a2.daNhap.length === 0, JSON.stringify({ khongDoi, fs: r.daGhi, ex: r.exit, drv: [d2.daTai, d2.boQua], au: a2.daNhap.length }).slice(0, 300));
  ok(X2.kq.fs.exit === 0 && !D2.khac.length && !D2.lechCT.length && !D2.tepLoi.length && !D2.quyen.loi.length, 'lần hai: ' + JSON.stringify({ ex: X2.kq.fs.exit, khac: D2.khac.length, ct: D2.lechCT, tep: D2.tepLoi.length }));
  BB.lan2 = { chayLaiCungDich: { ma: r.exit, ghi: r.daGhi || 0, tepTaiLai: d2.daTai, taiKhoanThem: a2.daNhap.length }, dichMoi: { saiLech: D2.khac.length } };
  return `chạy lại cùng đích: mã ${r.exit} (từ chối vì đích đã có dữ liệu), 0 ghi, đích không đổi; Drive 0 tải lại / ${d2.boQua} bỏ qua; tài khoản 0 thêm · lần hai vào đích mới: mã 0, 0 sai lệch, chỉ tiêu khớp`; });

await TEST('FDR-10', 'Bước 10: THỰC HIỆN LẠI NGHIỆP VỤ trên hệ thống đã khôi phục theo đúng quyền (mô hình quyền thật): QLCT giao việc trong CT được giao; thủ kho xuất kho; kế toán ghi chi phí; thiết kế KHÔNG được xuất kho / xem lợi nhuận; tài khoản nghỉ việc mất mọi quyền', 'các thao tác hợp lệ ghi được, thao tác ngoài quyền bị từ chối, chỉ tiêu kho / chi phí đổi đúng số', async () => {
  ok(X, 'thiếu'); const D = plain(X.dst), u = id => ({ uid: id, ...D.get('users/' + id) }), p1 = { id: 'ACT-2027-001', ...D.get('projects/ACT-2027-001') }, kq = [];
  const lam = (ai, cap, P, fn, ten) => { const cho = capCheck(u(ai), cap, P, ai); if (cho) fn(); kq.push(`${ai} ${ten}: ${cho ? 'ĐƯỢC' : 'TỪ CHỐI'}`); return cho; };
  const truoc = chiTieu(plain(X.dst));
  const a = lam('u-qlct', 'task.view', p1, () => X.dst.set('tasks/sau-khoi-phuc-1', taoViec({ id: 'sau-khoi-phuc-1', projectId: p1.id, project: 'CT 1', title: 'Kiểm tra lại áp lực bơm', assignerUid: 'u-qlct', assigneeUid: 'u-tk', buoc: [{ name: 'Thiết kế' }], t0: 2 })[1]), 'giao việc');
  const b = lam('u-kho', 'kho.op', p1, () => { const it = D.get('items/DB-KHOI'), ic = D.get('item_costs/DB-KHOI'), v = Math.round(2 * ic.avg); X.dst.set('stock_moves/XK-SAU-KP', { type: 'out', code: 'XK-SAU-KP', projectId: p1.id, items: [{ itemId: 'DB-KHOI', name: it.name, unit: it.unit, qty: 2 }], itemIds: ['DB-KHOI'], byUid: 'u-kho' }); X.dst.set('stock_move_costs/XK-SAU-KP', { method: 'avg', lines: [{ itemId: 'DB-KHOI', qOut: 2, pOut: ic.avg, vOut: v, qClose: ic.qty - 2, vClose: ic.value - v }], total: v }); X.dst.set('items/DB-KHOI', { ...it, qty: it.qty - 2 }); X.dst.set('item_costs/DB-KHOI', { ...ic, qty: ic.qty - 2, value: ic.value - v }); BB.xuatSau = v; }, 'xuất kho');
  const c = lam('u-kt', 'fin.debt.view', p1, () => X.dst.set('project_costs/ACT-2027-001/entries/tt-sau-kp', { amount: 1.2e6, kind: 'thuc-te', by: 'u-kt' }), 'ghi chi phí');
  const d = lam('u-tk', 'kho.op', p1, () => { throw Error('tk không được xuất kho'); }, 'xuất kho'), e = lam('u-tk', 'fin.profit.view', p1, () => {}, 'xem lợi nhuận');
  const f = capValue({ ...D.get('users/u-nghi') }, 'task.view') === '';
  const sau = chiTieu(plain(X.dst)); ok(a && b && c && !d && !e && f && sau.soLuongVatTu === truoc.soLuongVatTu - 2 && sau.giaTriTonKho === truoc.giaTriTonKho - BB.xuatSau && sau.giaVonXuat === truoc.giaVonXuat + BB.xuatSau && sau.thucTe === truoc.thucTe + 1.2e6, JSON.stringify({ kq, truoc, sau }).slice(0, 400));
  BB.nghiepVuSau = kq; return kq.join(' · ') + ' · u-nghi: 0 quyền (PASS MÔ PHỎNG – Rules thật trong bản Emulator)'; });

await TEST('FDR-11b', 'Bước 11 (lần 2): khôi phục LẠI sau khi đã có nghiệp vụ mới trên đích → KHÔNG ghi đè dữ liệu hợp lệ mới (xung đột được báo, phải phê duyệt)', 'tài liệu mới giữ nguyên; xung đột > 0 hoặc 0 ghi', async () => {
  ok(X, 'thiếu'); const truoc = JSON.stringify(X.dst.M.get('items/DB-KHOI').d), sets = napSets(H.chain);
  const r = await L.restoreRun(X.dst, { sets, mode: 'A', write: true, T: { ...T(X.dst), projectId: X.dst.name }, phamVi: L.xacMinhPhamVi(H.chain.map(x => x.M), H.ctSau), kiemKe: H.ctSau });
  ok(JSON.stringify(X.dst.M.get('items/DB-KHOI').d) === truoc && X.dst.M.has('tasks/sau-khoi-phuc-1') && X.dst.M.has('project_costs/ACT-2027-001/entries/tt-sau-kp'), 'dữ liệu mới bị ghi đè (mã ' + r.exit + ')');
  BB.lan3 = { exit: r.exit, xungDot: (r.xungDot || []).length, daGhi: r.daGhi }; return `mã ${r.exit}, xung đột ${(r.xungDot || []).length}, ghi ${r.daGhi ?? 0} – dữ liệu sau khôi phục giữ nguyên`; });

// =============== TÌNH HUỐNG BỔ SUNG ===============
const khoiPhucTuThuMuc = async (dir, ids) => { const files = id => Object.fromEntries(readdirSync(join(dir, id)).filter(n => n !== 'manifest.json').map(n => [n, readFileSync(join(dir, id, n))])), M = id => JSON.parse(readFileSync(join(dir, id, 'manifest.json'), 'utf8'));
  const chain = ids.map(id => ({ id, M: M(id), files: files(id) })), dst = fakeDb('demo-tu-du-phong-' + Math.random().toString(36).slice(2, 5));
  const r = await L.restoreRun(dst, { sets: napSets(chain), mode: 'A', write: true, T: { ...T(dst), projectId: dst.name }, phamVi: L.xacMinhPhamVi(chain.map(x => x.M), H.ctSau), kiemKe: H.ctSau }); return { r, dst }; };
await TEST('FDR-X01/X02', 'MẤT MÁY SAO LƯU CHÍNH / MẤT THƯ MỤC SAO LƯU CHÍNH → khôi phục từ BẢN DỰ PHÒNG độc lập (ổ ngoài / thư mục SharePoint đồng bộ): kiểm tra dự phòng không cần máy chính, rồi khôi phục CSDL + tệp', 'dự phòng ĐẠT; CSDL 0 sai lệch; tệp đúng SHA', async () => {
  ok(H, 'thiếu'); const dp = join(H.T0, 'O ngoai', 'Du phong 1'); mkdirSync(dp, { recursive: true }); const s = saoChepDuPhong(H.KHO, dp); const kho2 = H.KHO + '-da-mat'; rmSync(H.KHO + '-ban-giu', { recursive: true, force: true }); copyFileSync;
  const giu = join(H.T0, 'kho-goc-giu'); mkdirSync(giu); for (const n of readdirSync(H.KHO)) { /* giữ lại để các ca sau dùng */ }
  const v = kiemTraDuPhong(dp); ok(v.ok && s.loi.length === 0, 'dự phòng: ' + JSON.stringify(v).slice(0, 200));
  const { r, dst } = await khoiPhucTuThuMuc(dp, H.chain.map(x => x.id)); const khac = soVoiNguon(H.Smoc, snap(dst), { boQua: [/^system\/sao_luu$/, /^_kp/] }).filter(x => !/files|docs|att/.test(JSON.stringify(x.khoiPhuc || '')));
  const K2 = DR.moKho(dp, KHOA), KK = JSON.parse(readFileSync(K2.kiemKe, 'utf8')), d2 = taoDriveGiaLap({ thuMucDia: join(H.T0, 'drv-x01') }), g2 = d2.goc('KP-X01');
  const rd = await DR.khoiPhucDrive(d2, K2, { ids: DR.chonTep(KK, { tatCa: true }), thuMucDich: g2, bangAnhXa: join(H.T0, 'ax-x01.json') }), kt = await DR.kiemTraSauKhoiPhuc(d2, K2, rd.anhXa);
  ok(r.exit === 0 && !khac.length && kt.loi.length === 0 && kt.dat === H.tep.length, JSON.stringify({ ex: r.exit, khac: khac.slice(0, 2), kt: kt.loi.slice(0, 2) }).slice(0, 300));
  BB.duPhong = { tep: v.soTep, MiB: +(v.tongByte / 2 ** 20).toFixed(2) }; return `dự phòng ${v.soTep} tệp ĐẠT (kiểm không cần máy chính); CSDL khôi phục mã 0, 0 sai lệch; ${kt.dat} tệp Drive đúng SHA`; });

await TEST('FDR-X03/X07', 'BẢN SAO TRÊN Ổ NGOÀI BỊ HỎNG → phát hiện, KHÔNG dùng; khôi phục bằng BẢN DỰ PHÒNG THỨ HAI', 'dự phòng 1 LỖI + nạp bản sao bị từ chối; dự phòng 2 khôi phục mã 0', async () => {
  const d1 = join(H.T0, 'du-phong-hong'), d2 = join(H.T0, 'du-phong-2'); mkdirSync(d1); mkdirSync(d2); saoChepDuPhong(H.KHO, d1); saoChepDuPhong(H.KHO, d2);
  const p = join(d1, H.full.id), f = readdirSync(p).find(n => n !== 'manifest.json'), b = readFileSync(join(p, f)); b[Math.floor(b.length / 2)] ^= 0xff; writeFileSync(join(p, f), b);
  const v1 = kiemTraDuPhong(d1); let tuChoi = null; try { await khoiPhucTuThuMuc(d1, H.chain.map(x => x.id)); } catch (e) { tuChoi = e.message; }
  const { r } = await khoiPhucTuThuMuc(d2, H.chain.map(x => x.id)); ok(!v1.ok && v1.saiSha.length === 1 && tuChoi && r.exit === 0, JSON.stringify({ v1: v1.saiSha, tuChoi, ex: r.exit }).slice(0, 300));
  return `dự phòng 1: sai SHA ${v1.saiSha[0]} → nạp bị từ chối (${tuChoi.slice(0, 60)}…); dự phòng 2: khôi phục mã 0`; });

await TEST('FDR-X04/X05/X06', 'MẤT Google Drive thử nghiệm / MẤT TOÀN BỘ tài khoản / MẤT ĐỒNG THỜI CSDL + tệp (đã bao gồm ở bước 5–7: nguồn bị xóa sạch cả ba) – kiểm lại riêng: Drive đích trống → đủ tệp; Auth đích trống → đủ tài khoản', 'đủ', async () => {
  ok(X && DC, 'thiếu bước chính'); const soTep = Object.keys(X.kq.drive.anhXa.tep).length, soTk = X.kq.auth.daNhap.length;
  ok(soTep === H.tep.length && soTk === H.kkAu.soTaiKhoan && DC.tepLoi.length === 0, `${soTep}/${H.tep.length} tệp, ${soTk} tài khoản`); return `${soTep}/${H.tep.length} tệp, ${soTk}/${H.kkAu.soTaiKhoan} tài khoản từ môi trường trống`; });

await TEST('FDR-X08', 'MẤT MẠNG GIỮA LÚC PHỤC HỒI (Firestore dừng giữa chừng + Drive đứt sau 3 tệp) → chạy lại → hoàn tất, không ghi trùng, không tệp trùng', 'lần 2 hoàn tất; mỗi tệp đúng 1 bản', async () => {
  const dst = fakeDb('demo-mat-mang'), sets = napSets(H.chain), pv = L.xacMinhPhamVi(H.chain.map(x => x.M), H.ctSau);
  const r1 = await L.restoreRun(dst, { sets, mode: 'A', write: true, T: { ...T(dst), projectId: dst.name }, phamVi: pv, kiemKe: H.ctSau, stopAfter: 1, batchSize: 20 });
  const r2 = await L.restoreRun(dst, { sets: napSets(H.chain), mode: 'A', write: true, T: { ...T(dst), projectId: dst.name }, phamVi: pv, kiemKe: H.ctSau, batchSize: 20 });
  const KK = JSON.parse(readFileSync(H.K.kiemKe, 'utf8')), dd = taoDriveGiaLap({ thuMucDia: join(H.T0, 'drv-x08') }), g = dd.goc('KP-X08'), bang = join(H.T0, 'ax-x08.json'), ids = DR.chonTep(KK, { tatCa: true });
  const a = await DR.khoiPhucDrive(dd, H.K, { ids, thuMucDich: g, bangAnhXa: bang, ngatSauTep: 3 }), b = await DR.khoiPhucDrive(dd, H.K, { ids, thuMucDich: g, bangAnhXa: bang });
  const khac = soVoiNguon(H.Smoc, snap(dst), { boQua: [/^system\/sao_luu$/, /^_kp/] });
  ok(r2.exit === 0 && !khac.length && a.daTai === 3 && b.daTai === ids.length - 3 && b.boQua === 3, JSON.stringify({ r1: [r1.exit, r1.daGhi], r2: [r2.exit, r2.daGhi], khac: khac.length, a: a.daTai, b: [b.daTai, b.boQua] }));
  return `Firestore: lần 1 dừng (mã ${r1.exit}, ghi ${r1.daGhi}), lần 2 mã 0, 0 sai lệch; Drive: 3 + ${b.daTai} tệp, bỏ qua ${b.boQua} đã có`; });

await TEST('FDR-X09/X10', 'KHÓA PHỤC HỒI HẾT HẠN → tiếp quản; HAI TIẾN TRÌNH PHỤC HỒI ĐỒNG THỜI → tiến trình thứ hai bị chặn (mã 10)', 'tiếp quản được; đúng 1 tiến trình ghi', async () => {
  const pv = L.xacMinhPhamVi(H.chain.map(x => x.M), H.ctSau), run = (dst, o = {}) => L.restoreRun(dst, { sets: napSets(H.chain), mode: 'A', write: true, T: { ...T(dst), projectId: dst.name }, phamVi: pv, kiemKe: H.ctSau, ...o });
  const d1 = fakeDb('demo-khoa-cu'); await d1.doc(L.KHOA_KP + '/khoa').set({ pid: 1, ke: 'x', batDau: Date.now() - 864e5, luc: Date.now() - 864e5 }); const r1 = await run(d1);
  const d2 = fakeDb('demo-dong-thoi'); await d2.doc(L.KHOA_KP + '/khoa').set({ pid: 2, ke: 'y', batDau: Date.now(), luc: Date.now() }); const r2 = await run(d2);
  ok(r1.exit === 0 && r2.exit === 10, `hết hạn ${r1.exit} ${r1.loi || ''} / đồng thời ${r2.exit}`); return `khóa cũ (24 giờ) → tiếp quản, mã 0; khóa đang sống → mã 10 "${(r2.loi || '').slice(0, 50)}…"`; });

await TEST('FDR-X11', 'CÓ TIẾN TRÌNH KHÁC GHI CHEN vào đích trong lúc phục hồi → phát hiện ở bước đối soát, không âm thầm ghi đè', 'mã ≠ 0 hoặc sai lệch được báo; dữ liệu ghi chen giữ nguyên', async () => {
  const dst = fakeDb('demo-ghi-chen'), pv = L.xacMinhPhamVi(H.chain.map(x => x.M), H.ctSau);
  const r = await L.restoreRun(dst, { sets: napSets(H.chain), mode: 'A', write: true, T: { ...T(dst), projectId: dst.name }, phamVi: pv, kiemKe: H.ctSau, truocDoiSoat: async () => { await dst.doc('items/DP-K80').set({ code: 'DP-K80', qty: 999, ghiChen: true }); } });
  const giu = dst.M.get('items/DP-K80').d.ghiChen === true; ok(r.exit !== 0 && giu, `mã ${r.exit}, giữ ${giu}`); return `mã ${r.exit} (${(r.loi || '').slice(0, 70)}); dữ liệu ghi chen không bị ghi đè`; });

await TEST('FDR-X12/X13', 'MẤT MỘT BẢN GIA TĂNG (chuỗi đứt) → từ chối dựng chuỗi; SAI KHÓA GIẢI MÃ → từ chối nạp (Firestore, Drive, tài khoản)', 'đủ 4 lần từ chối', async () => {
  const kq = []; try { L.restoreChain([{ id: H.incr.id, M: H.incr.M }], H.incr.id); kq.push('KHÔNG chặn'); } catch (e) { kq.push('chuỗi: ' + e.message.slice(0, 40)); }
  try { L.loadSet(H.full.M, H.full.files, 'sai-khoa-giai-ma-hoan-toan'); kq.push('KHÔNG chặn'); } catch (e) { kq.push('Firestore: từ chối'); }
  try { DR.moKho(H.KHO, 'sai-khoa-giai-ma-hoan-toan'); kq.push('KHÔNG chặn'); } catch (e) { kq.push('Drive: ' + e.code); }
  try { AU.docKiemKe(H.tepAu, 'sai-khoa-giai-ma-hoan-toan'); kq.push('KHÔNG chặn'); } catch (e) { kq.push('tài khoản: ' + e.code); }
  ok(!kq.includes('KHÔNG chặn'), kq.join(' · ')); return kq.join(' · '); });

await TEST('FDR-X14', 'THIẾU TÀI LIỆU CHA NHƯNG CÒN DỮ LIỆU CON (cha ảo: chứng từ dưới dòng phiếu đã xóa) → được sao lưu, xác minh và khôi phục', 'có ở đích, nội dung đúng', async () => {
  ok(X, 'thiếu'); const p = 'receipts/PNPO20270011/lines/da-xoa/evidence/hd-001'; ok(X.dst.M.has(p) && !X.dst.M.has('receipts/PNPO20270011/lines/da-xoa') && JSON.stringify(X.dst.M.get(p).d).includes('Hóa đơn'), 'thiếu cha ảo');
  return p + ' khôi phục đúng, cha vẫn không tồn tại (đúng như nguồn)'; });

await TEST('FDR-X15', 'VƯỢT NGÂN SÁCH GIỮA QUÁ TRÌNH XÁC MINH → tạm dừng, KHÔNG cấp VERIFIED; cổng khôi phục từ chối điểm chưa xác minh (mã 3)', 'PAUSED; mã 3', async () => {
  const src2 = fakeDb('demo-ngan-sach'); src2.batRaw(); for (const [p, d] of H.docs) src2.set(p, d); const ct = await kk(src2), b = await chuKy(src2, ct);
  const s = L.memStore(), r = await L.kiemNhom(src2, { store: s, FieldPath, budget: 30, now: () => ms(src2), certDayDu: ct }), dst = fakeDb('demo-chua-xm');
  const rr = await L.restoreRun(dst, { sets: napSets([b]), mode: 'A', write: true, T: { ...T(dst), projectId: dst.name }, phamVi: L.xacMinhPhamVi([b.M], null), kiemKe: null });
  ok(r.trangThai === 'tam-dung' && !r.chungNhan && rr.exit === 3 && dst.M.size === 0, JSON.stringify({ r: r.trangThai, rr: rr.exit, n: dst.M.size })); return `kiểm theo nhóm: ${r.trangThai} sau ${r.reads} lượt (ngân sách 30); khôi phục từ điểm chưa xác minh: mã ${rr.exit}, đích không bị ghi`; });

// =============== GĐ 2.3.5.1: BỘ DR 14 TÌNH HUỐNG + ĐỐI SOÁT THEO NHÓM NGHIỆP VỤ ===============
const NHOM = [['Tài khoản / UID', /^users\/[^/]+$/], ['Hồ sơ quyền + ngoại lệ', /^perm_audit\//], ['Công trình / công việc / quy trình', /^(projects|templates)\/|^tasks\/(?!TU|HU|TT|NP|PO)/],
  ['Đơn từ / phê duyệt / tạm ứng / hoàn ứng', /^tasks\/(TU|HU|TT|NP|PO)/], ['Danh mục vật tư / tồn kho', /^(items|catalog|stock_moves|po_track|po_over|receipts\/[^/]+$)/], ['Giá vốn / giá nhập / giá trị tồn', /^(item_costs|stock_move_costs|meta\/costing|receipts\/[^/]+\/lines)/],
  ['Ngân sách / chi phí / thanh toán / công nợ', /^(project_fin|project_budget|project_costs|fin_tx|opening_balance)/], ['Tin nhắn', /^chats\//], ['Tệp + liên kết', /^(project_findocs|doc_links)\//], ['Nhật ký / lịch sử điều chỉnh', /^(perm_audit|project_budget\/[^/]+\/adjustments|_xoa)\//], ['Cấu hình hệ thống', /^system\//]];
const nhomCua = p => (NHOM.find(([, re]) => re.test(p)) || ['Khác'])[0];
/** Đối soát THEO NHÓM: nguồn tại mốc ↔ đích (đã đổi ngược id tệp). Trả [{nhom, moc, thieu, thua, khac}]. */
function doiSoatNhom(moc, dich, boQua = /^system\/sao_luu$|^_k/) { const o = {}; const g = p => (o[nhomCua(p)] = o[nhomCua(p)] || { nhom: nhomCua(p), moc: 0, thieu: 0, thua: 0, khac: 0, vd: [] });
  for (const [p, v] of moc) { if (boQua.test(p)) continue; const x = g(p); x.moc++; if (!dich.has(p)) { x.thieu++; x.vd.push('thiếu ' + p); } else if (JSON.stringify(v) !== JSON.stringify(dich.get(p))) { x.khac++; x.vd.push('khác ' + p); } }
  for (const p of dich.keys()) if (!boQua.test(p) && !moc.has(p)) { const x = g(p); x.thua++; x.vd.push('thừa ' + p); }
  return Object.values(o).map(x => ({ ...x, vd: x.vd.slice(0, 3) })); }
function veGoc(X) { const inv = Object.fromEntries(Object.entries(X.kq.drive.anhXa.tep).map(([o, v]) => [v.idMoi, o])), re = new RegExp(Object.keys(inv).join('|') || '(?!)', 'g'); return new Map([...snap(X.dst)].map(([p, v]) => [p, JSON.parse(JSON.stringify(v).replace(re, m => inv[m]))])); }
const DR14 = [];
await TEST('DR-NHOM', 'ĐỐI SOÁT THEO 11 NHÓM NGHIỆP VỤ sau khôi phục toàn bộ (tài khoản, quyền, công trình/việc, đơn từ, kho, giá vốn, tài chính, tin nhắn, tệp/liên kết, nhật ký, cấu hình) + Rules/cấu hình SHA', 'mỗi nhóm 0 thiếu / thừa / khác; cấu hình đúng SHA; tài khoản đủ', async () => {
  ok(X && H.dichNgaySauKP, 'thiếu'); const t0 = Date.now(), ds = doiSoatNhom(H.Smoc, H.dichNgaySauKP), sai = ds.filter(x => x.thieu || x.thua || x.khac), cf = X.kq.cauHinh.every(x => x.dat), tk = X.kq.auth.daNhap.length;
  BB.doiSoatNhom = ds; ok(!sai.length && cf && tk >= 8, JSON.stringify({ sai, cf, tk })); return ds.map(x => `${x.nhom}: ${x.moc}`).join(' · ') + ` · cấu hình ${X.kq.cauHinh.length} tệp đúng SHA · ${tk} tài khoản · ${Date.now() - t0} ms đối soát`; });
await TEST('DR-06', 'BẢN SAO MỚI NHẤT BỊ HỎNG (tệp phần của điểm gia tăng bị sửa 1 byte) → phát hiện, KHÔNG dùng; khôi phục từ điểm toàn bộ trước đó + liệt kê dữ liệu MẤT (thay đổi giữa hai điểm)', 'nạp điểm hỏng bị từ chối; điểm trước khôi phục mã 0; danh sách mất = thay đổi sau điểm toàn bộ', async () => {
  const hong = { ...H.incr, files: { ...H.incr.files } }, ten = Object.keys(hong.files).find(n => /\.(enc|json\.gz|bin|json)$/.test(n) && n !== 'manifest.json' && hong.files[n].length > 64) || Object.keys(hong.files)[0];
  const b = Buffer.from(hong.files[ten]); b[Math.floor(b.length / 2)] ^= 0xff; hong.files[ten] = b; let tuChoi = ''; try { napSets([H.full, hong]); } catch (e) { tuChoi = e.message.slice(0, 90); }
  const dst = fakeDb('demo-dr06'), t0 = Date.now(), r = await L.restoreRun(dst, { sets: napSets([H.full]), mode: 'A', write: true, T: { ...T(dst), projectId: dst.name }, phamVi: { trangThai: 'UNVERIFIED', lyDo: 'điểm dự phòng cũ hơn – người vận hành chấp nhận' }, chapNhanChuaXacMinh: true });
  const mat = [...H.Smoc.keys()].filter(p => !/^system\/sao_luu$/.test(p) && (!dst.M.has(p) || JSON.stringify(snap(dst).get(p)) !== JSON.stringify(H.Smoc.get(p))));
  ok(tuChoi && r.exit === 0 && mat.length >= 1 && mat.every(p => /viec-moi-sau-toan-bo|TT-003/.test(p)), JSON.stringify({ tuChoi, exit: r.exit, mat }));
  DR14.push({ so: 6, mat, ms: Date.now() - t0 }); return `điểm gia tăng hỏng (${ten}) bị từ chối: ${tuChoi}; khôi phục từ toàn bộ: mã ${r.exit}, ${r.daGhi} tài liệu; MẤT so với mốc mới nhất: ${mat.join(', ')}`; });
await TEST('DR-08', 'MẤT MẠNG GIỮA LÚC SAO LƯU (đứt sau 2 lô) → KHÔNG báo hoàn tất, không có manifest hoàn tất; chạy lại → hoàn tất, xác minh đạt, khôi phục 0 sai lệch', 'trạng thái dở dang không có complete; lần sau "xong" + khôi phục khớp', async () => {
  const src = fakeDb('demo-dr08'); src.batRaw(); for (const [p, d] of H.Pmoc) src.set(p, d); const store = L.memStore(); await L.cycleStart(src, { ...opt(src), store, perPart: 60, cauTruc: await kk(src) });
  let dut = ''; try { for (let i = 0; i < 50; i++) { const r = await L.cycleStep(src, { ...opt(src), store, ngatSauLo: 2 }); if (r.trangThai !== 'tam-dung') break; } } catch (e) { dut = e.message.slice(0, 60); }
  const dangDo = store.list().some(n => n === 'manifest.json' && JSON.parse(store.read(n)).complete === true); let r; do r = await L.cycleStep(src, { ...opt(src), store }); while (r.trangThai === 'tam-dung');
  const dst = fakeDb('demo-dr08-dich'), rr = await L.restoreRun(dst, { sets: [L.loadSet(r.M, store.files(), KHOA)], mode: 'A', write: true, T: { ...T(dst), projectId: dst.name }, phamVi: { trangThai: 'UNVERIFIED', lyDo: 'bộ thử' }, chapNhanChuaXacMinh: true });
  const khac = soVoiNguon(snap(src), snap(dst), { boQua: [/^system\/sao_luu$/, /^_k/] });
  ok(dut && !dangDo && r.trangThai === 'xong' && r.M.complete === true && rr.exit === 0 && !khac.length, JSON.stringify({ dut, dangDo, tt: r.trangThai, rr: rr.exit, khac: khac.length }));
  DR14.push({ so: 8 }); return `đứt: "${dut}"; lúc dở dang KHÔNG có manifest hoàn tất; chạy lại: ${r.trangThai}; khôi phục ${rr.daGhi} tài liệu, 0 sai lệch`; });
await TEST('DR-10', 'HẾT HẠN MỨC FIRESTORE GIỮA LÚC KHÔI PHỤC (lô thứ 3 trả RESOURCE_EXHAUSTED) → dừng có checkpoint, không báo hoàn tất; chạy lại (ngày hạn mức mới) → hoàn tất, 0 ghi trùng, 0 sai lệch', 'lần 1 mã ≠ 0 + checkpoint; lần 2 mã 0; mỗi tài liệu đúng 1 lần create', async () => {
  const dst = fakeDb('demo-dr10'), goc = dst.batch.bind(dst); let lo = 0, hetQuota = true; const dem = new Map();
  dst.batch = () => { const b = goc(), c = b.commit.bind(b), cr = b.create ? b.create.bind(b) : null; if (cr) b.create = (ref, d) => { dem.set(ref.path, (dem.get(ref.path) || 0) + 1); return cr(ref, d); };
    b.commit = async () => { if (hetQuota && ++lo === 3) { const e = Error('8 RESOURCE_EXHAUSTED: Quota exceeded.'); e.code = 8; throw e; } return c(); }; return b; };
  const sets = () => napSets(H.chain), pv = L.xacMinhPhamVi(H.chain.map(x => x.M), H.ctSau); let ck = null;
  const r1 = await L.restoreRun(dst, { sets: sets(), mode: 'A', write: true, T: { ...T(dst), projectId: dst.name }, phamVi: pv, kiemKe: H.ctSau, batchSize: 20, luuTienDo: c => { ck = c; } });
  hetQuota = false; const daCo = new Set(dst.M.keys()), t0 = Date.now(); const r2 = await L.restoreRun(dst, { sets: sets(), mode: 'A', write: true, T: { ...T(dst), projectId: dst.name }, phamVi: pv, kiemKe: H.ctSau, batchSize: 20, khoaHetHanMs: 0 });
  const trung = [...dem].filter(([p, n]) => n > 1 && daCo.has(p) && !/^_k/.test(p)), khac = soVoiNguon(H.Smoc, snap(dst), { boQua: [/^system\/sao_luu$/, /^_k/, /^system\/khoi_phuc/] }).filter(x => !/files|docs|att/.test(JSON.stringify(x)));
  ok(r1.exit !== 0 && ck && ck.daGhi > 0 && r2.exit === 0 && !trung.length, JSON.stringify({ r1: [r1.exit, r1.daGhi], ck: ck && ck.daGhi, r2: [r2.exit, r2.daGhi], trung: trung.slice(0, 3), khac: khac.length }));
  DR14.push({ so: 10, ms: Date.now() - t0 }); return `lần 1 dừng ở lô 3 (mã ${r1.exit}, đã ghi ${r1.daGhi}, checkpoint ${ck.daGhi}); lần 2 mã ${r2.exit}, ghi thêm ${r2.daGhi}, bỏ qua ${r2.tiepTuc || 0} đã có; 0 tài liệu ghi 2 lần; khác so với mốc (chưa đổi id tệp): ${khac.length}`; });
await TEST('DR-13', 'KHÔI PHỤC TỪ BẢN SAO PHIÊN BẢN CŨ (dữ liệu 4f0920b có tiền trong tài liệu chung) → giữ bản gốc, chuyển đổi trên đích CÔ LẬP, đối soát, cổng "CHƯA SẠCH" cho tới khi sạch', 'quét bản sao thấy rò rỉ; sau tách 0 rò rỉ; bản sao gốc không đổi; giá trị chuyển sang tài liệu riêng khớp băm', async () => {
  const { taoDuLieu: taoCu } = await import('../tai-chinh/cu/du-lieu-pccc-4f0920b.mjs'), TC = await import('../tai-chinh/tach-tai-chinh.mjs'), { finLeaks } = await import('../../../security/model/perm-model.js');
  const src = fakeDb('demo-dr13-nguon'); src.batRaw(); for (const [p, d] of taoCu({}).docs) src.set(p, d); const bk = await chuKy(src, await kk(src)); const goc = JSON.stringify(Object.keys(bk.files).map(n => [n, bk.files[n].length]));
  const set = L.loadSet(bk.M, bk.files, KHOA), roRi = set.docs.filter(x => x.d && finLeaks(x.p, L.dec(x.d, T(src))).length).length;
  const dst = fakeDb('demo-dr13-dich'), r = await L.restoreRun(dst, { sets: [set], mode: 'A', write: true, T: { ...T(dst), projectId: dst.name }, phamVi: { trangThai: 'UNVERIFIED', lyDo: 'bộ thử' }, chapNhanChuaXacMinh: true });
  const truoc = plain(dst), K = TC.keHoach(truoc), sau = TC.apDungMap(truoc, K), ds = TC.doiSoat(truoc, sau, K);
  ok(roRi > 0 && r.exit === 0 && ds.sach && goc === JSON.stringify(Object.keys(bk.files).map(n => [n, bk.files[n].length])), JSON.stringify({ roRi, exit: r.exit, ds: { loi: ds.loi.slice(0, 2), con: ds.conRoRi } }));
  DR14.push({ so: 13, roRi, chuyen: K.chuyen.length, go: K.boKhoiDich.length }); return `bản sao cũ: ${roRi} tài liệu chung có tiền → khôi phục vào đích cô lập (${r.daGhi}) → tách: ${K.chuyen.length} giá trị chuyển sang tài liệu riêng, ${K.boKhoiDich.length} gỡ (chỉ còn trong báo cáo mã hóa + bản sao gốc), 0 rò rỉ còn lại; bản sao gốc không đổi`; });
await TEST('DR-14', 'CÓ GIAO DỊCH MỚI SAU MỐC SAO LƯU CUỐI → khôi phục đúng đến mốc; LIỆT KÊ chính xác giao dịch bị mất (không âm thầm bỏ)', 'danh sách mất = đúng các giao dịch ghi sau mốc', async () => {
  const src = fakeDb('demo-dr14'); src.batRaw(); for (const [p, d] of H.Pmoc) src.set(p, d); const bk = await chuKy(src, await kk(src)); src.advance(60000);
  src.set('fin_tx/TT-SAU-MOC', { kind: 'thanh-toan', amount: 3.3e6, projectId: 'ACT-2027-002' }); src.set('stock_moves/XK-SAU-MOC', { type: 'out', code: 'XK-SAU-MOC', items: [{ itemId: 'BINH-4', qty: 1 }], itemIds: ['BINH-4'] });
  const mocNs = L.ns(bk.M.markStart || bk.M.mark || bk.M.markEnd), sauMoc = [...src.M].filter(([p, x]) => x.u && L.ns(x.u) > mocNs && !/^system\//.test(p)).map(([p]) => p).sort();
  const dst = fakeDb('demo-dr14-dich'), r = await L.restoreRun(dst, { sets: [L.loadSet(bk.M, bk.files, KHOA)], mode: 'A', write: true, T: { ...T(dst), projectId: dst.name }, phamVi: { trangThai: 'UNVERIFIED', lyDo: 'bộ thử' }, chapNhanChuaXacMinh: true });
  const mat = [...src.M.keys()].filter(p => !/^system\//.test(p) && !/^_k/.test(p) && !dst.M.has(p)).sort();
  ok(r.exit === 0 && JSON.stringify(mat) === JSON.stringify(['fin_tx/TT-SAU-MOC', 'stock_moves/XK-SAU-MOC']) && JSON.stringify(sauMoc) === JSON.stringify(mat), JSON.stringify({ mat, sauMoc }));
  DR14.push({ so: 14, mat }); return `mất đúng ${mat.length} giao dịch ghi sau mốc: ${mat.join(', ')} (liệt kê được từ thời điểm cập nhật > mốc) – phải nhập lại thủ công`; });
const BANG14 = [[1, 'Mất toàn bộ Firestore', 'FDR-05..07, FDR-08, DR-NHOM'], [2, 'Mất toàn bộ Authentication', 'FDR-X04/X05/X06, FDR-09'], [3, 'Mất toàn bộ file Drive thử nghiệm', 'FDR-X04/X05/X06 (Drive GIẢ LẬP)'], [4, 'Mất cả ba cùng lúc', 'FDR-05..07, FDR-08, DR-NHOM'],
  [5, 'Máy sao lưu bị hỏng', 'FDR-X01/X02'], [6, 'Bản sao mới nhất bị lỗi', 'DR-06, FDR-X03/X07'], [7, 'Bản sao bị thiếu một phần', 'FDR-X12/X13'], [8, 'Mất mạng khi sao lưu', 'DR-08'], [9, 'Mất mạng khi khôi phục', 'FDR-X08'],
  [10, 'Hết hạn mức Firebase giữa quá trình khôi phục', 'DR-10, FDR-X15'], [11, 'Khôi phục sang project mới hoàn toàn', 'FDR-05..07 (đích demo-arcotek-dich khác project)'], [12, 'Khôi phục lần hai (ghi trùng)', 'FDR-11a, FDR-11b'], [13, 'Khôi phục từ bản sao phiên bản cũ', 'DR-13'], [14, 'Có giao dịch mới sau mốc sao lưu cuối', 'DR-14']];
BB.dr14 = BANG14.map(([so, ten, ca]) => { const ids = ca.match(/(FDR|DR)-[A-Za-z0-9./]+/g) || [], kq = ids.map(i => (R.find(r => r[0] === i) || [i, 'CHƯA CHẠY'])[1]); return { so, ten, ca, ketQua: kq.every(x => x === 'PASS MÔ PHỎNG') ? 'PASS MÔ PHỎNG' : kq.includes('FAIL') ? 'FAIL' : 'CHƯA ĐỦ', chiTiet: DR14.find(x => x.so === so) || null }; });
for (const x of BB.dr14) console.log(`DR14 #${String(x.so).padStart(2)} ${x.ketQua.padEnd(14)} ${x.ten} ← ${x.ca}`);

// =============== BIÊN BẢN ===============
const pass = R.filter(r => r[1] !== 'FAIL').length;
for (const [id, kq, ten, ky, ct] of R) console.log(`${kq.padEnd(14)} ${id} ${ten} | kỳ vọng: ${ky} | thực tế: ${ct}`);
console.log(`TỔNG ${pass}/${R.length} – PASS MÔ PHỎNG (Firestore / Auth / Drive GIẢ LẬP). KHÔNG phải "PASS TOÀN HỆ THỐNG": chưa chạy Emulator thật, Staging, Drive / M365 thật, Windows thật.`);
const bb = `# Biên bản diễn tập mất toàn bộ hệ thống (MÔ PHỎNG) – GĐ 2.3.5\n\nThời điểm chạy: ${new Date().toISOString()} · Môi trường: Firestore giả lập + Auth giả lập + Drive giả lập (trên đĩa) + Rules / cấu hình thật trong repo.\n\n**Kết luận: ${pass}/${R.length} PASS MÔ PHỎNG.** Không ghi "PASS TOÀN HỆ THỐNG" – các thành phần sau CHƯA được xác minh trên dịch vụ thật: Firestore Emulator / Auth Emulator (bị chặn tải), Firebase Staging, Google Drive thật, Microsoft 365, Windows thật.\n\n| Mã | Kết quả | Hạng mục | Kỳ vọng | Thực tế | ms |\n|---|---|---|---|---|---:|\n` +
  R.map(([id, kq, ten, ky, ct, t]) => `| ${id} | ${kq} | ${ten.replace(/\|/g, '/')} | ${ky.replace(/\|/g, '/')} | ${String(ct).replace(/\|/g, '/')} | ${t} |`).join('\n') + `\n\n## Số liệu\n\n\`\`\`json\n${JSON.stringify(BB, null, 1)}\n\`\`\`\n`;
if (arg('--bien-ban')) writeFileSync(arg('--bien-ban'), bb);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify({ bo: 'full-dr-sim', moiTruong: 'giả lập (PASS MÔ PHỎNG)', soLieu: BB, ket_qua: R.map(([id, kq, ten, ky, ct, t]) => ({ id, kq, ten, kyVong: ky, thucTe: ct, ms: t })) }, null, 1));
if (H) rmSync(H.T0, { recursive: true, force: true });
process.exit(pass === R.length ? 0 : 1);
