// BỘ THỬ PHỤC HỒI AUTH + QUYỀN – GĐ 2.3.5. Auth GIẢ LẬP + mô hình quyền thật (perm-model.js – nguồn duy nhất sinh Rules) → PASS MÔ PHỎNG.
// Auth Emulator + Rules thật: qa-emulator/auth-emulator.mjs (CHƯA CHẠY ở môi trường Claude). Firebase Auth thật: CHƯA KIỂM THỬ.   node auth/auth-tests.mjs [--json kq.json]
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { taoAuthGiaLap } from './auth-gia-lap.mjs'; import * as A from './auth-lib.mjs';
import { capValue, capCheck, PROFILES } from '../../../security/model/perm-model.js';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const R = [], ok = (c, m) => { if (!c) throw Error(m); }, MK = 'cum-mat-khau-tai-khoan-2027';
const TEST = async (id, ten, ky, fn) => { try { R.push([id, 'PASS MÔ PHỎNG', ten, ky, await fn()]); } catch (e) { R.push([id, 'FAIL', ten, ky, String(e.stack || e.message).split('\n').slice(0, 2).join(' ').slice(0, 400)]); } };
// 7 nhân sự + 1 tài khoản kỹ thuật (sysadmin) để đủ 8 hồ sơ; 1 người nghỉ việc (khóa)
const NS = [['u-bgd', 'giamdoc@arcotek.test', 'bgd'], ['u-qlct', 'quanly@arcotek.test', 'qlct'], ['u-kt', 'ketoan@arcotek.test', 'kt'], ['u-kho', 'thukho@arcotek.test', 'kho'],
  ['u-tk', 'thietke@arcotek.test', 'tk'], ['u-tc', 'thicong@arcotek.test', 'tc'], ['u-hs', 'hoso@arcotek.test', 'hs'], ['u-sys', 'kythuat@arcotek.test', 'sysadmin'], ['u-nghi', 'cu@arcotek.test', 'tc']];
function boiCanh() { const au = taoAuthGiaLap(), users = new Map(), projects = new Map(), docs = new Map();
  for (const [uid, email, p] of NS) { au.tao({ uid, email, displayName: 'NV ' + p, disabled: uid === 'u-nghi', emailVerified: true, customClaims: uid === 'u-qlct' ? { admin: true, phongBan: 'CT' } : null });
    users.set(uid, { profile: p, active: uid !== 'u-nghi', dept: p, ...(uid === 'u-qlct' ? { grants: { 'fin.actual.view': 'assigned' } } : {}) }); }
  au.tao({ uid: 'u-thieu', email: 'thieuhoso@arcotek.test', displayName: 'Thiếu hồ sơ' });   // có đăng nhập, KHÔNG có users/{uid}
  projects.set('ACT-2027-001', { name: 'Nhà xưởng A', memberUids: ['u-qlct', 'u-tc', 'u-tk'], team: { pm: 'u-qlct', lead: 'u-tc' } }); projects.set('ACT-2027-002', { name: 'Kho B', memberUids: ['u-hs'], team: { pm: 'u-bgd' } });
  for (const [k, v] of users) docs.set('users/' + k, v); for (const [k, v] of projects) docs.set('projects/' + k, v);
  docs.set('tasks/t1', { projectId: 'ACT-2027-001', assignees: ['u-tk'], by: 'u-qlct', steps: [{ approver: 'u-qlct', doneBy: 'u-tk' }], comments: { 'u-tk': { text: 'xong' } } });
  docs.set('perm_audit/a1', { by: 'u-bgd', target: 'u-qlct', grant: 'fin.actual.view' }); docs.set('reads/u-tk', { tasks: { t1: 1 } }); docs.set('fin_tx/f1', { amount: 303, approvedBy: 'u-kt', history: [{ by: 'u-kt' }, { by: 'u-bgd' }] });
  docs.set('tasks/t9', { by: 'u-da-xoa-truoc-do', note: 'UID lịch sử: tài khoản đã xóa trước sự cố' });
  return { au, users, projects, docs }; }
const kk = async (B, o = {}) => A.kiemKeTaiKhoan(B.au, { users: B.users, projects: B.projects, ...o });
const sauKhoiPhuc = (au, docs) => { const users = new Map(), projects = new Map(); for (const [p, d] of docs) { const s = p.split('/'); if (s[0] === 'users' && s.length === 2) users.set(s[1], d); if (s[0] === 'projects' && s.length === 2) projects.set(s[1], d); }
  return A.kiemKeTaiKhoan(au, { users, projects }); };

await TEST('AUTH-01', 'Kiểm kê tài khoản: 7 nhân sự + 1 kỹ thuật + 1 nghỉ việc + 1 thiếu hồ sơ; lưu MÃ HÓA, không băm mật khẩu khi không chọn', 'đủ 10 tài khoản, đủ 8 hồ sơ, phát hiện thiếu hồ sơ; tệp không chứa email / băm dạng rõ', async () => {
  const B = boiCanh(), k = await kk(B), T0 = mkdtempSync(join(tmpdir(), 'au-')), s = A.luuKiemKe(k, join(T0, 'AUTH', 'tai-khoan.enc'), MK), raw = readFileSync(s.tep);
  ok(k.soTaiKhoan === 10 && Object.keys(k.theoHoSo).filter(x => x !== '(thiếu)').length === 8, JSON.stringify(k.theoHoSo)); ok(k.taiKhoanThieuHoSo.join() === 'u-thieu', 'thiếu hồ sơ');
  ok(!raw.includes('giamdoc@') && !raw.includes('aGFzaA') && s.coBam === 0, 'lộ dữ liệu'); const k2 = await kk(B, { kemBam: true }), s2 = A.luuKiemKe(k2, join(T0, 'AUTH', 'tai-khoan2.enc'), MK);
  ok(s2.coBam === 10 && !readFileSync(s2.tep).includes('aGFzaA'), 'băm phải tách tệp riêng'); rmSync(T0, { recursive: true, force: true });
  return `10 tài khoản, 8 hồ sơ ${JSON.stringify(k.theoHoSo)}; tệp mã hóa AES-256-GCM; băm (khi chọn) ở tệp mã hóa RIÊNG`; });

await TEST('AUTH-02', 'Khôi phục GIỮ UID vào Auth trống (không có băm mật khẩu)', 'đủ 10, đúng UID, khóa giữ khóa; người hoạt động nhận liên kết đặt lại mật khẩu; KHÔNG có mật khẩu mặc định', async () => {
  const B = boiCanh(), k = await kk(B), D = taoAuthGiaLap(), r = await A.khoiPhucTaiKhoan(D, k, { duAn: 'demo-khoi-phuc' });
  ok(r.daNhap.length === 10 && !Object.keys(r.anhXaUid).length, JSON.stringify(r)); ok(D.U.get('u-nghi').disabled, 'tài khoản nghỉ việc bị mở');
  ok(D.dangNhap('thietke@arcotek.test', '123456').ok === false, 'đăng nhập được khi chưa đặt mật khẩu'); ok(r.datLaiMatKhau.length === 9 && !r.datLaiMatKhau.some(x => x.uid === 'u-nghi'), 'liên kết đặt lại');
  return `10 tài khoản đúng UID; ${r.khoa.length} khóa giữ nguyên; ${r.datLaiMatKhau.length} liên kết đặt lại mật khẩu (không gửi email thật)`; });

await TEST('AUTH-03', 'UID THAY ĐỔI: ánh xạ cũ → mới, sửa mọi tham chiếu (id tài liệu, chuỗi, mảng memberUids, khóa map, lồng sâu, nhật ký duyệt) trên CSDL cô lập', '0 UID cũ còn lại; số chỗ thay = số chỗ trước; UID lịch sử không có tài khoản được báo, không bị sửa', async () => {
  const B = boiCanh(), k = await kk(B), D = taoAuthGiaLap(), r = await A.khoiPhucTaiKhoan(D, k, { duAn: 'demo-khoi-phuc', giuUid: false, taoUidMoi: t => 'moi-' + t.uid });
  const m = r.anhXaUid, x = A.anhXaUid(B.docs, m); ok(Object.keys(m).length === 10, 'ánh xạ'); ok(!x.conLai.length, 'còn UID cũ ' + JSON.stringify(x.conLai));
  const t1 = x.sau.get('tasks/t1'); ok(t1.assignees[0] === 'moi-u-tk' && t1.steps[0].approver === 'moi-u-qlct' && t1.comments['moi-u-tk'] && x.sau.has('users/moi-u-tk') && x.sau.has('reads/moi-u-tk'), JSON.stringify(t1));
  ok(x.sau.get('fin_tx/f1').history.map(h => h.by).join() === 'moi-u-kt,moi-u-bgd' && x.sau.get('perm_audit/a1').by === 'moi-u-bgd', 'nhật ký'); ok(x.sau.get('tasks/t9').by === 'u-da-xoa-truoc-do', 'UID lịch sử bị sửa');
  const q = A.doiSoatQuyen(k, await sauKhoiPhuc(D, x.sau), m); ok(!q.loi.length, JSON.stringify(q.loi));
  return `${x.dem} chỗ đổi trên ${new Set(x.doi.map(d => d.path)).size} tài liệu; 0 UID cũ còn lại; đối soát quyền 0 sai lệch; UID lịch sử không có tài khoản giữ nguyên`; });

await TEST('AUTH-04', 'Tài khoản bị KHÓA trước sự cố vẫn khóa; tài khoản bị khóa ở đích GIỮA quá trình phục hồi không bị mở lại', 'u-nghi khóa; tài khoản đích khóa giữ khóa', async () => {
  const B = boiCanh(), k = await kk(B), D = taoAuthGiaLap(); D.tao({ uid: 'u-tc', email: 'thicong@arcotek.test', disabled: true });   // quản trị vừa khóa u-tc ở đích trong lúc phục hồi
  const r = await A.khoiPhucTaiKhoan(D, k, { duAn: 'demo-khoi-phuc' }); ok(D.U.get('u-tc').disabled && D.U.get('u-nghi').disabled && r.boQuaDaCo.includes('u-tc'), JSON.stringify(r.boQuaDaCo));
  ok(capValue({ ...B.users.get('u-nghi') }, 'task.view') === '', 'tài khoản khóa còn quyền'); return 'u-nghi giữ khóa (Auth + active=false → mất mọi quyền); u-tc khóa ở đích không bị ghi đè / mở'; });

await TEST('AUTH-05', 'Tài khoản THIẾU hồ sơ quyền → từ chối mặc định', 'mọi quyền rỗng; được báo trong kiểm kê', async () => {
  const B = boiCanh(), k = await kk(B), caps = ['proj.view', 'task.view', 'fin.debt.view', 'kho.op', 'sys.users'].map(c => capValue(B.users.get('u-thieu'), c));
  ok(caps.every(v => v === '') && k.taiKhoanThieuHoSo.includes('u-thieu'), JSON.stringify(caps)); return 'u-thieu: 0 quyền (Rules: không có users/{uid}.active == true → từ chối); có trong danh sách cần xử lý'; });

await TEST('AUTH-06', 'Quyền NGOẠI LỆ + phạm vi công trình + không xem tài chính / lợi nhuận sau phục hồi (mô hình quyền thật)', 'qlct có fin.actual.view (ngoại lệ) chỉ CT được giao; tk không có quyền tài chính; kt không xem lợi nhuận', async () => {
  const B = boiCanh(), k = await kk(B), D = taoAuthGiaLap(); await A.khoiPhucTaiKhoan(D, k, { duAn: 'demo-khoi-phuc' }); const s = await sauKhoiPhuc(D, B.docs), u = id => ({ uid: id, ...B.users.get(id) });
  const p1 = { id: 'ACT-2027-001', ...B.projects.get('ACT-2027-001') }, p2 = { id: 'ACT-2027-002', ...B.projects.get('ACT-2027-002') };
  ok(capCheck(u('u-qlct'), 'fin.actual.view', p1, 'u-qlct') && !capCheck(u('u-qlct'), 'fin.actual.view', p2, 'u-qlct'), 'ngoại lệ / phạm vi');
  ok(['fin.contract.view', 'fin.estimate.view', 'fin.actual.view', 'fin.debt.view', 'fin.profit.view', 'kho.price'].every(c => !capCheck(u('u-tk'), c, p1, 'u-tk')), 'tk xem tài chính');
  ok(!capCheck(u('u-kt'), 'fin.profit.view', p1, 'u-kt') && capCheck(u('u-kt'), 'fin.debt.view', p1, 'u-kt'), 'kt lợi nhuận'); ok(!A.doiSoatQuyen(k, s).loi.length, 'đối soát');
  return 'mô hình quyền sau phục hồi: ngoại lệ giữ, phạm vi CT đúng, tk 0 quyền tài chính, kt không xem lợi nhuận (PASS MÔ PHỎNG – Rules thật: qa-emulator/auth-emulator.mjs)'; });

await TEST('AUTH-07', 'Trùng EMAIL ở đích (khác UID): không gộp, không ghi đè, báo xử lý tay', 'trungEmail = 1; tài khoản đích giữ nguyên', async () => {
  const B = boiCanh(), k = await kk(B), D = taoAuthGiaLap(); D.tao({ uid: 'khac-uid', email: 'ketoan@arcotek.test', displayName: 'Người khác' }); const r = await A.khoiPhucTaiKhoan(D, k, { duAn: 'demo-khoi-phuc' });
  ok(r.trungEmail.length === 1 && r.trungEmail[0].uid === 'u-kt' && D.U.get('khac-uid').displayName === 'Người khác' && !D.U.has('u-kt'), JSON.stringify(r.trungEmail)); return 'u-kt không nhập (email đã thuộc UID khác) – đưa vào danh sách chủ doanh nghiệp quyết định'; });

await TEST('AUTH-08', 'Tài khoản được CẤP LẠI (xóa → tạo UID mới cùng email trước sự cố) + đăng nhập sau phục hồi', 'UID mới phục hồi; UID cũ chỉ còn trong lịch sử; đăng nhập chỉ sau khi tự đặt mật khẩu; tài khoản khóa không đăng nhập', async () => {
  const B = boiCanh(); B.au.U.delete('u-hs'); B.au.tao({ uid: 'u-hs-2', email: 'hoso@arcotek.test', displayName: 'Hồ sơ (cấp lại)' }); B.users.set('u-hs-2', { profile: 'hs', active: true });
  const k = await kk(B), D = taoAuthGiaLap(), r = await A.khoiPhucTaiKhoan(D, k, { duAn: 'demo-khoi-phuc' }); ok(D.U.has('u-hs-2') && !D.U.has('u-hs') && k.hoSoKhongCoTaiKhoan.includes('u-hs'), 'cấp lại');
  const lk = r.datLaiMatKhau.find(x => x.uid === 'u-tk'); ok(!D.dangNhap('thietke@arcotek.test', 'x').ok, 'đăng nhập trước khi đặt'); D.datMatKhauQuaLienKet(lk.link, 'MatKhau-Rieng-2027!'); ok(D.dangNhap('thietke@arcotek.test', 'MatKhau-Rieng-2027!').ok, 'sau đặt lại không đăng nhập được');
  ok(!D.dangNhap('cu@arcotek.test', 'x').ok, 'tài khoản khóa đăng nhập được'); return 'UID cấp lại phục hồi; UID cũ "u-hs" báo là hồ sơ không còn tài khoản; đăng nhập OK sau khi tự đặt mật khẩu; tài khoản khóa bị từ chối'; });

await TEST('AUTH-09', 'Có băm mật khẩu + cấu hình băm (tệp riêng) → đăng nhập ngay không cần đặt lại; thiếu cấu hình → không nhập băm', 'đúng hai nhánh', async () => {
  const B = boiCanh(), k = await kk(B, { kemBam: true }), bam = Object.fromEntries(k.taiKhoan.filter(t => t._bam).map(t => [t.uid, t._bam]));
  const D = taoAuthGiaLap(), r = await A.khoiPhucTaiKhoan(D, k, { duAn: 'demo-khoi-phuc', bam, cauHinhBam: { algorithm: 'SCRYPT', key: Buffer.from('k'), rounds: 8, memoryCost: 14 } });
  ok(r.daNhap.length === 10 && !r.datLaiMatKhau.length && D.U.get('u-tk').coMatKhau, JSON.stringify(r).slice(0, 200));
  const E = taoAuthGiaLap(), r2 = await A.khoiPhucTaiKhoan(E, k, { duAn: 'demo-khoi-phuc', bam, cauHinhBam: null }); ok(r2.daNhap.length === 10 && r2.datLaiMatKhau.length === 9, 'không cấu hình');
  return 'có cấu hình băm: 10 tài khoản giữ mật khẩu cũ; không có: nhập không mật khẩu + 9 liên kết đặt lại'; });

await TEST('AUTH-10', 'Không tự nâng quyền: claim "admin" trong bản sao bị loại; hồ sơ không đổi; đối soát âm tính bắt được nâng quyền cố ý', 'claims không còn admin; nangQuyen = 1 khi tiêm tk → bgd', async () => {
  const B = boiCanh(), k = await kk(B), D = taoAuthGiaLap(); await A.khoiPhucTaiKhoan(D, k, { duAn: 'demo-khoi-phuc' }); ok(!(D.U.get('u-qlct').customClaims || {}).admin && D.U.get('u-qlct').customClaims.phongBan === 'CT', 'claims');
  const s = await sauKhoiPhuc(D, B.docs); s.taiKhoan.find(t => t.uid === 'u-tk').hoSo = 'bgd'; const q = A.doiSoatQuyen(k, s); ok(q.nangQuyen === 1, JSON.stringify(q)); return 'claim admin bị loại, phongBan giữ; đối soát phát hiện nâng quyền tk → bgd (ca âm tính)'; });

await TEST('AUTH-11', 'Bảo vệ: từ chối ghi tài khoản vào production; sai cụm mật khẩu tệp tài khoản', 'GHI_DE; SAI_KHOA', async () => {
  const B = boiCanh(), k = await kk(B); let a = null, b = null; try { await A.khoiPhucTaiKhoan(taoAuthGiaLap(), k, { duAn: 'arcotek-giaoviec' }); } catch (e) { a = e.code; }
  const T0 = mkdtempSync(join(tmpdir(), 'au-')), s = A.luuKiemKe(k, join(T0, 'a.enc'), MK); try { A.docKiemKe(s.tep, 'sai-mat-khau-123'); } catch (e) { b = e.code; }
  ok(a === 'GHI_DE' && b === 'SAI_KHOA' && A.docKiemKe(s.tep, MK).soTaiKhoan === 10, `${a} ${b}`); rmSync(T0, { recursive: true, force: true }); return 'production bị từ chối; sai khóa bị từ chối; đúng khóa đọc lại đủ 10'; });

const pass = R.filter(r => r[1] !== 'FAIL').length;
for (const [id, kq, ten, ky, ct] of R) console.log(`${kq.padEnd(14)} ${id} ${ten} | kỳ vọng: ${ky} | thực tế: ${ct}`);
console.log(`TỔNG ${pass}/${R.length}`);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify({ bo: 'auth-tests', moiTruong: 'Auth giả lập + perm-model.js (PASS MÔ PHỎNG) – Auth Emulator / Auth thật CHƯA KIỂM THỬ', ket_qua: R.map(([id, kq, ten, ky, ct]) => ({ id, kq, ten, kyVong: ky, thucTe: ct })) }, null, 1));
process.exit(pass === R.length ? 0 : 1);
