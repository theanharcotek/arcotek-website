// BỘ THỬ ARCOTEK BACKUP & RECOVERY MANAGER – GĐ 2.3.5. Chạy trên Linux với Firestore GIẢ LẬP + Drive GIẢ LẬP → PASS MÔ PHỎNG.
// CHƯA kiểm thử trên Windows thật (Task Scheduler, DPAPI, NTFS ACL, ngủ / đánh thức, cập nhật Windows) – xem danh sách CHƯA KIỂM THỬ.   node quan-ly/quan-ly-tests.mjs [--json kq.json]
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync, unlinkSync, appendFileSync } from 'node:fs'; import { tmpdir, hostname } from 'node:os'; import { join, dirname } from 'node:path';
import { spawnSync, spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import http from 'node:http';
import * as Q from './dieu-phoi.mjs'; import { saoChepDuPhong, kiemTraDuPhong, TEP_MANIFEST } from './du-phong.mjs'; import { taoMay } from './giao-dien.mjs'; import { xml, TAC_VU } from './tao-lich.mjs'; import { tongHop } from './trang-thai.mjs';
const HERE = dirname(fileURLToPath(import.meta.url)), SC = join(HERE, '..'), arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const R = [], ok = (c, m) => { if (!c) throw Error(m); };
const TEST = async (id, ten, ky, fn) => { try { R.push([id, 'PASS MÔ PHỎNG', ten, ky, await fn()]); } catch (e) { R.push([id, 'FAIL', ten, ky, String(e.stack || e.message).split('\n').slice(0, 2).join(' ').slice(0, 500)]); } };
const KHOA = 'khoa-thu-nghiem-backup-manager-2027';
function moiTruong({ drive = true, duPhong = true } = {}) { const T = mkdtempSync(join(tmpdir(), 'ql-')), kho = join(T, 'Kho sao lưu ARCOTEK'), dp = join(T, 'Ổ ngoài', 'Dự phòng'); mkdirSync(kho, { recursive: true }); if (duPhong) mkdirSync(dp, { recursive: true });
  const cf = join(T, 'cau hinh', 'quan-ly.json'); mkdirSync(dirname(cf), { recursive: true });
  writeFileSync(cf, JSON.stringify({ project: 'demo-ql', kho, duPhong: duPhong ? [dp] : [], nganSachNgay: 20000, nganSachLan: 8000, duPhongDoc: 0, minGB: 0, minPct: 0, choKhoaPhut: 0, drive: drive ? { goc: 'DEMO', nguon: 'demo' } : null, auth: false, chinhSach: { ngay: 7, tuan: 4, thang: 6, nam: 1 } }));
  return { T, kho, dp, cf, c: Q.docCauHinh(cf) }; }
const envGiaLap = T => ({ GIA_LAP_TEP: join(T, 'db.json'), FIRESTORE_EMULATOR_HOST: '127.0.0.1:9', QL_NODE_ARGS: '--import ' + join(SC, 'gia-lap/dang-ky.mjs'), SAO_LUU_KHOA: KHOA, QL_CHO_MS: '50' });
const voiEnv = async (env, fn) => { const cu = {}; for (const k of Object.keys(env)) { cu[k] = process.env[k]; process.env[k] = env[k]; } try { return await fn(); } finally { for (const k of Object.keys(env)) if (cu[k] === undefined) delete process.env[k]; else process.env[k] = cu[k]; } };
function seed(T, buoc) { writeFileSync(join(T, 's.mjs'), `import { initializeApp } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore'; const db = getFirestore(initializeApp({ projectId: 'demo-ql' })), U = () => FieldValue.serverTimestamp();
if (process.argv[2] === 'a') { await db.doc('system/theo_doi').set({ batBuoc: true, tuLuc: U(), _u: U() }); for (let i = 0; i < 25; i++) await db.doc('tasks/t' + i).set({ i, _u: U() }); await db.doc('projects/ACT-2027-001').set({ name: 'Nhà xưởng', _u: U() }); }
else { await db.doc('tasks/t3').set({ i: 33, _u: U() }); await db.doc('tasks/moi').set({ m: 1, _u: U() }); }`);
  return spawnSync(process.execPath, ['--import', join(SC, 'gia-lap/dang-ky.mjs'), join(T, 's.mjs'), buoc], { env: { ...process.env, ...envGiaLap(T) }, encoding: 'utf8' }); }

await TEST('QL-01', 'Khóa MỘT tiến trình ghi: lần 2 bị từ chối; trả khóa rồi lấy lại được; khóa CŨ của tiến trình đã chết được thu hồi; khóa của tiến trình còn sống KHÔNG bị thu hồi', 'đúng 4 nhánh', async () => {
  const { c, T } = moiTruong(); const a = Q.layKhoa(c, 'hang-ngay'), b = Q.layKhoa(c, 'thu-bay'); ok(a.ok && !b.ok && b.giu.viec === 'hang-ngay', 'chồng'); a.tra(); ok(Q.layKhoa(c, 'x').ok, 'lấy lại');
  unlinkSync(join(c.kho, 'QUAN-LY', 'khoa.json')); writeFileSync(join(c.kho, 'QUAN-LY', 'khoa.json'), JSON.stringify({ pid: 999999, may: hostname(), viec: 'chet', batDau: Date.now() - 864e5, nhip: Date.now() - 864e5 }));
  const d = Q.layKhoa(c, 'sau-mat-dien'); ok(d.ok, 'không thu hồi khóa chết'); d.tra();
  writeFileSync(join(c.kho, 'QUAN-LY', 'khoa.json'), JSON.stringify({ pid: process.pid, may: hostname(), viec: 'dang-song', batDau: Date.now(), nhip: Date.now() })); ok(!Q.layKhoa(c, 'y').ok, 'thu hồi khóa còn sống');
  rmSync(T, { recursive: true, force: true }); return 'chặn chạy chồng; thu hồi khóa sau mất điện / tiến trình chết; không cướp khóa đang sống'; });

await TEST('QL-02', 'Kiểm tra trước khi chạy: ổ ngoài chưa cắm, không quyền ghi, đầy ổ, thiếu khóa, giờ hệ thống lùi, mất mạng → KHÔNG chạy, mã riêng, ghi lịch sử', '20 / 21 / 22 / 23 / 27 / 24', async () => {
  const { c, T } = moiTruong(), ma = {};
  ma.thieuKho = (await Q.kiemTruoc({ ...c, kho: join(T, 'E-chua-cam') })).ma;
  writeFileSync(join(T, 'la-tep'), 'x'); ma.khongGhi = (await Q.kiemTruoc({ ...c, kho: join(T, 'la-tep') })).ma;
  ma.day = (await Q.kiemTruoc({ ...c, minGB: 1e9 })).ma;
  ma.khoa = await voiEnv({ SAO_LUU_KHOA: '' }, async () => (await Q.kiemTruoc(c)).ma);
  mkdirSync(join(c.kho, 'QUAN-LY'), { recursive: true }); writeFileSync(join(c.kho, 'QUAN-LY', 'lich-su.json'), JSON.stringify({ lan: [{ viec: 'hang-ngay', batDau: Date.now() + 3 * 36e5, ma: 0 }] }));
  ma.gio = await voiEnv({ SAO_LUU_KHOA: KHOA }, async () => (await Q.kiemTruoc(c)).ma); writeFileSync(join(c.kho, 'QUAN-LY', 'lich-su.json'), JSON.stringify({ lan: [] }));
  ma.mang = await voiEnv({ SAO_LUU_KHOA: KHOA, QL_GIA_LAP_MAT_MANG: '1' }, async () => (await Q.chayViec(c, 'hang-ngay')).ma);
  const ls = Q.lichSu(c).lan.pop(); ok(ma.thieuKho === 20 && ma.khongGhi === 21 && ma.day === 22 && ma.khoa === 23 && ma.gio === 27 && ma.mang === 24 && ls.ma === 24, JSON.stringify(ma));
  rmSync(T, { recursive: true, force: true }); return JSON.stringify(ma) + '; lần mất mạng được ghi lịch sử (để chạy bù)'; });

await TEST('QL-03', 'Bước chạy QUÁ THỜI GIAN bị dừng (SIGTERM → SIGKILL), mã 25, không treo bộ điều phối', 'mã 25 trong < 15 s', async () => {
  const { c, T } = moiTruong(); writeFileSync(join(SC, 'quan-ly', '.treo-thu.mjs'), 'setInterval(()=>{},1000)');
  const t0 = Date.now(), r = await Q.chayBuoc(c, 'treo', 'quan-ly/.treo-thu.mjs', [], { phut: 0.02 }); unlinkSync(join(SC, 'quan-ly', '.treo-thu.mjs'));
  ok(r.ma === 25 && Date.now() - t0 < 15000, JSON.stringify(r)); rmSync(T, { recursive: true, force: true }); return `dừng sau ${r.giay}s, mã 25`; });

await TEST('QL-04', 'CHẠY BÙ khi bật máy: máy tắt tối thứ Sáu → sáng thứ Hai chạy bù thu-bay + chu-nhat (trong cửa sổ 3 ngày); hang-ngay thứ Sáu quá hạn → chưa tới lịch mới; sau khi chạy xong → không còn việc', 'đúng danh sách', async () => {
  const { c, T } = moiTruong(), VN = 7 * 36e5, t = s => Date.parse(s) - VN;   // s = giờ VN
  mkdirSync(join(c.kho, 'QUAN-LY'), { recursive: true });
  writeFileSync(join(c.kho, 'QUAN-LY', 'lich-su.json'), JSON.stringify({ lan: [{ viec: 'hang-ngay', batDau: t('2027-01-07T18:31:00Z'), ma: 0 }] }));   // thứ Năm 07/01/2027 chạy được, tắt máy từ thứ Sáu
  const sangT2 = t('2027-01-11T07:55:00Z'), ds = Q.canChayBu(c, sangT2).map(x => x.viec);
  ok(JSON.stringify(ds) === JSON.stringify(['hang-ngay', 'thu-bay', 'chu-nhat']), 'sáng T2: ' + JSON.stringify(ds));
  const L = Q.lichSu(c); for (const v of ds) L.lan.push({ viec: v, batDau: sangT2 + 60e3, ma: 0 }); writeFileSync(join(c.kho, 'QUAN-LY', 'lich-su.json'), JSON.stringify(L));
  ok(!Q.canChayBu(c, sangT2 + 36e5).length, 'vẫn còn việc');
  const cuoiThang = Q.denHanGanNhat('cuoi-thang', t('2027-02-01T09:00:00Z')); ok(new Date(cuoiThang + VN).toISOString().startsWith('2027-01-31T21:00'), 'cuối tháng ' + new Date(cuoiThang + VN).toISOString());
  rmSync(T, { recursive: true, force: true }); return `sáng thứ Hai cần chạy bù: ${ds.join(', ')} (hang-ngay đến hạn T6 18:30 vẫn trong cửa sổ); sau khi chạy: 0; cuối tháng 1 = 31/01 21:00`; });

await TEST('QL-05', 'ĐẦU-CUỐI trên giả lập (đường dẫn có dấu + khoảng trắng): hang-ngay khi CHƯA có bản toàn bộ → lỗi có kiểm soát; thu-bay → toàn bộ + Drive + dự phòng; dữ liệu đổi → hang-ngay → gia tăng + Drive + kiểm theo nhóm + dự phòng ĐẠT; chu-nhat → kiểm kê cây + dọn dẹp CHẠY THỬ (không xóa)', 'mã 26 → 0 → 0 → 0; bản dự phòng ĐẠT; 0 thư mục bị xóa', async () => {
  const { c, T, dp } = moiTruong(), env = envGiaLap(T); ok(seed(T, 'a').status === 0, 'seed');
  const r1 = await voiEnv(env, () => Q.chayViec(c, 'hang-ngay'));
  const r2 = await voiEnv(env, () => Q.chayViec(c, 'thu-bay')); seed(T, 'b');
  const r3 = await voiEnv(env, () => Q.chayViec(c, 'hang-ngay')); const truoc = readdirSync(c.kho).length;
  const r4 = await voiEnv(env, () => Q.chayViec(c, 'chu-nhat')); const sau = readdirSync(c.kho).length;
  const v = kiemTraDuPhong(dp, { khoNguon: c.kho }), s = tongHop(c), tt = r => `${r.viec}:${r.ma}[${r.buoc.map(b => b.ma).join(',')}]`;
  ok(r1.ma === 26 && r1.buoc.find(b => b.ten === 'Firestore incr').ma === 3 && r2.ma === 0 && r3.ma === 0 && r4.ma === 0, [r1, r2, r3, r4].map(tt).join(' ') + ' | ' + JSON.stringify(r3.buoc.find(b => b.ma) || r4.buoc.find(b => b.ma) || {}).slice(0, 300));
  ok(v.ok && sau >= truoc && s.diemXacMinh.theoNhom && s.drive.moi === 0 && s.lanThanhCongGanNhat, JSON.stringify({ v: v.ok, sau, truoc, xm: s.diemXacMinh, drv: s.drive }).slice(0, 300));
  rmSync(T, { recursive: true, force: true }); return `${[r1, r2, r3, r4].map(tt).join(' ')}; dự phòng: ${v.soTep} tệp ĐẠT; RPO đã xác minh ${s.rpo.daXacMinhGio} giờ; dọn dẹp chỉ chạy thử`; });

await TEST('QL-06', 'Bản dự phòng: chép gia tăng, phát hiện HỎNG (sửa 1 byte), THIẾU, tệp 0 byte (OneDrive chưa tải về), đồng bộ DỞ, tệp xung đột; ổ ngoài chưa cắm → cảnh báo, không lỗi kho chính; kiểm được KHI MÁY CHÍNH HỎNG (không cần nguồn)', 'đúng từng loại', async () => {
  const { c, T, dp } = moiTruong(); mkdirSync(join(c.kho, 'b1'), { recursive: true }); for (let i = 0; i < 5; i++) writeFileSync(join(c.kho, 'b1', `p${i}.enc`), Buffer.alloc(1000 + i, i + 1));
  const s1 = saoChepDuPhong(c.kho, dp), s2 = saoChepDuPhong(c.kho, dp); ok(s1.chep === 5 && s2.chep === 0 && s2.boQua === 5, 'gia tăng');
  rmSync(c.kho, { recursive: true, force: true }); ok(kiemTraDuPhong(dp).ok, 'kiểm khi máy chính mất');
  const f = join(dp, 'b1', 'p1.enc'), b = readFileSync(f); b[10] ^= 1; writeFileSync(f, b); writeFileSync(join(dp, 'b1', 'p2.enc'), ''); unlinkSync(join(dp, 'b1', 'p3.enc'));
  writeFileSync(join(dp, 'b1', 'p4-DESKTOP-ABC12-1.enc'), 'x'); writeFileSync(join(dp, TEP_MANIFEST + '.dang-ghi'), '{');
  const v = kiemTraDuPhong(dp); ok(!v.ok && v.saiSha.includes('b1/p1.enc') && v.rong.includes('b1/p2.enc') && v.thieu.includes('b1/p3.enc') && v.tepTam.length === 1 && v.dongBoDo, JSON.stringify(v).slice(0, 300));
  mkdirSync(join(T, 'kho2')); const r = Q.buocDuPhong({ ...c, kho: join(T, 'kho2'), duPhong: [join(T, 'Z-chua-cam')] }); ok(!existsSync(join(T, 'Z-chua-cam')), 'tạo thư mục ổ chưa cắm');
  ok(r.ma === 6 || /KHÔNG THẤY/.test(r.cuoi), r.cuoi); rmSync(T, { recursive: true, force: true }); return 'gia tăng 5→0; hỏng / 0 byte / thiếu / xung đột / đồng bộ dở đều bị bắt; ổ chưa cắm → cảnh báo'; });

await TEST('QL-07', 'Giao diện cục bộ: chỉ 127.0.0.1; không mã → 401; mã sai → 403; Host lạ → 421 (chống DNS rebinding); POST thiếu X-ARCOTEK / Origin lạ → 403; việc ngoài danh sách (vd khôi phục production) → 400; mã đúng → trang + trạng thái', 'đúng từng mã', async () => {
  const { c, T } = moiTruong(), m = taoMay(c, { cong: 0 }), p = await m.nghe(), addr = m.srv.address();
  const goi = (path, { method = 'GET', headers = {}, body = null } = {}) => new Promise(res => { const q = http.request({ host: '127.0.0.1', port: p, path, method, headers: { Host: '127.0.0.1', ...headers } }, r => { let d = ''; r.on('data', x => d += x); r.on('end', () => res({ s: r.statusCode, h: r.headers, d })); }); if (body) q.write(body); q.end(); });
  const ck = { Cookie: 'arcotek_ql=' + m.token }, kq = {};
  kq.khongMa = (await goi('/')).s; kq.maSai = (await goi('/?t=sai')).s; const vao = await goi('/?t=' + m.token); kq.vao = vao.s; kq.cookie = /HttpOnly; SameSite=Strict/.test(vao.h['set-cookie'] || '');
  kq.hostLa = (await goi('/', { headers: { ...ck, Host: 'evil.example' } })).s; kq.trang = (await goi('/', { headers: ck })).d.includes('Sao lưu');
  kq.tt = JSON.parse((await goi('/api/trang-thai', { headers: ck })).d).project; kq.thieuH = (await goi('/api/chay', { method: 'POST', headers: ck, body: '{"viec":"du-phong"}' })).s;
  kq.origin = (await goi('/api/chay', { method: 'POST', headers: { ...ck, 'X-ARCOTEK': '1', Origin: 'http://evil.example' }, body: '{"viec":"du-phong"}' })).s;
  kq.prod = (await goi('/api/chay', { method: 'POST', headers: { ...ck, 'X-ARCOTEK': '1' }, body: '{"viec":"khoi-phuc-production"}' })).s;
  m.srv.close(); ok(addr.address === '127.0.0.1' && kq.khongMa === 401 && kq.maSai === 403 && kq.vao === 302 && kq.cookie && kq.hostLa === 421 && kq.trang && kq.tt === 'demo-ql' && kq.thieuH === 403 && kq.origin === 403 && kq.prod === 400, JSON.stringify(kq));
  ok(!readFileSync(join(HERE, 'giao-dien.mjs'), 'utf8').match(/'khoi-phuc'\s*:/), 'có việc khôi phục thật'); rmSync(T, { recursive: true, force: true }); return JSON.stringify(kq); });

await TEST('QL-08', 'Tệp XML Task Scheduler: chạy khi máy mở lại (StartWhenAvailable), đánh thức (WakeToRun), không chạy chồng (IgnoreNew), giới hạn thời gian, cuối tháng = Last, có trigger đăng nhập + khởi động; đường dẫn có dấu / khoảng trắng / & được thoát đúng', '5 tệp hợp lệ', async () => {
  const bat = 'C:\\Users\\Bảo Anh\\ARCOTEK & Co\\quan-ly\\windows', xs = TAC_VU.map(t => xml(t, { batDir: bat, nguoiDung: 'PC\\Bao Anh' }));
  for (const [i, s] of xs.entries()) { ok(/<StartWhenAvailable>true/.test(s) && /<WakeToRun>true/.test(s) && /<MultipleInstancesPolicy>IgnoreNew/.test(s) && /<ExecutionTimeLimit>PT/.test(s), 'thiếu cài đặt ' + i);
    ok(s.includes('ARCOTEK &amp; Co') && !/& Co/.test(s.replace(/&amp;/g, '')) && s.includes('Bảo Anh'), 'thoát ký tự ' + i); }
  ok(xs[3].includes('<Day>Last</Day>') && xs[4].includes('<LogonTrigger>') && xs[4].includes('<BootTrigger>') && xs[0].includes('<Monday />') && !xs[0].includes('<Saturday />'), 'trigger');
  return '5 tác vụ: T2–T6 / T7 / CN 18:30, cuối tháng 21:00, khi đăng nhập + khởi động + 07:50'; });

await TEST('QL-09', 'Bộ BAT 01–15: đủ tệp, CRLF, đường dẫn đặt trong ngoặc kép, không chứa khóa / mật khẩu, chỉ BAT 11 tạo lịch (gõ DONG Y), BAT 15 gỡ (gõ DONG Y), BAT 14 từ chối khi không có Emulator', 'đạt mọi kiểm tra tĩnh', async () => {
  const W = join(HERE, 'windows'), ten = ['01-KIEM-TRA-MOI-TRUONG', '02-CAI-DAT-BACKUP-MANAGER', '03-SAO-LUU-TOAN-BO', '04-SAO-LUU-GIA-TANG', '05-SAO-LUU-GOOGLE-DRIVE', '06-KIEM-TRA-TAI-KHOAN', '07-XAC-MINH-BAN-SAO', '08-TIEP-TUC-SAO-LUU', '09-KHOI-PHUC-THU', '10-DOI-SOAT-TOAN-HE-THONG', '11-CAI-LICH-TU-DONG', '12-XEM-BAO-CAO', '13-KIEM-TRA-O-DIA', '14-DIEN-TAP-MAT-TOAN-BO-DU-LIEU', '15-HUY-LICH-TU-DONG'];
  for (const t of ten) { const s = readFileSync(join(W, t + '.bat'), 'latin1'); ok(s.includes('\r\n') && !/\n(?<!\r\n)/.test(s.replace(/\r\n/g, '')), t + ' không CRLF');
    ok(!/(AIza[0-9A-Za-z_-]{20}|BEGIN PRIVATE KEY|password\s*=)/i.test(s), t + ' chứa bí mật'); if (/schtasks \/create/.test(s)) ok(t.startsWith('11') && s.includes('DONG Y'), t + ' tạo lịch'); }
  ok(readFileSync(join(W, '15-HUY-LICH-TU-DONG.bat'), 'utf8').includes('DONG Y') && /if not defined FIRESTORE_EMULATOR_HOST[^\n]*TU CHOI/.test(readFileSync(join(W, '14-DIEN-TAP-MAT-TOAN-BO-DU-LIEU.bat'), 'utf8')), '14/15');
  return '15/15 BAT + 2 tệp phụ; chỉ BAT 11 tạo lịch; chưa chạy trên Windows thật'; });

await TEST('QL-10', 'Cấu hình chứa khóa / mật khẩu bị TỪ CHỐI; việc không có trong danh sách bị từ chối; chạy thử (--chay-thu) liệt kê bước, không chạy gì', 'đúng 3 nhánh', async () => {
  const { c, T, cf } = moiTruong(), x = JSON.parse(readFileSync(cf, 'utf8')); writeFileSync(cf + '2', JSON.stringify({ ...x, matKhau: 'abc' })); let a = null; try { Q.docCauHinh(cf + '2'); } catch (e) { a = e.message; }
  let b = null; try { Q.keHoach(c, 'xoa-het'); } catch (e) { b = e.message; } const r = await Q.chayViec(c, 'thu-bay', { chayThu: true });
  ok(/KHÔNG được chứa khóa/.test(a) && /không hợp lệ/.test(b) && r.chayThu && r.buoc.length >= 3 && !existsSync(join(c.kho, 'QUAN-LY', 'lich-su.json')), JSON.stringify({ a, b, r }).slice(0, 300));
  rmSync(T, { recursive: true, force: true }); return 'từ chối cấu hình có mật khẩu; từ chối việc lạ; chạy thử: ' + r.buoc.length + ' bước, không ghi lịch sử'; });

await TEST('QL-11', 'LẦN ĐẦU với dữ liệu có CHA ẢO + nhóm ngoài sơ đồ (receipts/*/lines/*/evidence): thu-bay tự kiểm kê cây TRƯỚC khi lập kế hoạch → điểm toàn bộ có cả nhóm ngoài sơ đồ; chu-nhat → điểm VERIFIED (không INCOMPLETE)', 'mã 0 / 0; 0 điểm thiếu', async () => {
  const { c, T } = moiTruong(), env = envGiaLap(T); writeFileSync(join(T, 'cha-ao.mjs'), `import { initializeApp } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore'; const db = getFirestore(initializeApp({ projectId: 'demo-ql' })), U = () => FieldValue.serverTimestamp();
await db.doc('system/theo_doi').set({ batBuoc: true, tuLuc: U(), _u: U() }); await db.doc('receipts/r1').set({ n: 1, _u: U() }); await db.doc('receipts/r1/lines/da-xoa/evidence/hd1').set({ note: 'hóa đơn', _u: U() }); for (let i = 0; i < 5; i++) await db.doc('tasks/t' + i).set({ i, _u: U() });`);
  ok(spawnSync(process.execPath, ['--import', join(SC, 'gia-lap/dang-ky.mjs'), join(T, 'cha-ao.mjs')], { env: { ...process.env, ...env }, encoding: 'utf8' }).status === 0, 'seed');
  const r1 = await voiEnv(env, () => Q.chayViec({ ...c, drive: null }, 'thu-bay')), r2 = await voiEnv(env, () => Q.chayViec({ ...c, drive: null }, 'chu-nhat')), s = tongHop(c);
  ok(r1.ma === 0 && r1.buoc[0].ten.startsWith('Kiểm kê cây lần đầu') && r2.ma === 0 && s.diemXacMinh.soThieu === 0 && s.diemXacMinh.soDayDu >= 1, JSON.stringify({ r1: r1.buoc.map(b => [b.ten, b.ma]), r2: r2.buoc.map(b => [b.ten, b.ma, (b.cuoi || '').slice(-120)]), xm: s.diemXacMinh }).slice(0, 500));
  rmSync(T, { recursive: true, force: true }); return `thu-bay: ${r1.buoc.map(b => b.ten + ' ' + b.ma).join(' → ')}; chu-nhat mã ${r2.ma}; ${s.diemXacMinh.soDayDu} điểm đầy đủ, 0 thiếu`; });

const pass = R.filter(r => r[1] !== 'FAIL').length;
for (const [id, kq, ten, ky, ct] of R) console.log(`${kq.padEnd(14)} ${id} ${ten} | kỳ vọng: ${ky} | thực tế: ${ct}`);
console.log(`TỔNG ${pass}/${R.length} (Linux + giả lập – CHƯA chạy trên Windows thật)`);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify({ bo: 'quan-ly-tests', moiTruong: 'Linux, Firestore + Drive giả lập (PASS MÔ PHỎNG); Windows thật CHƯA KIỂM THỬ', ket_qua: R.map(([id, kq, ten, ky, ct]) => ({ id, kq, ten, kyVong: ky, thucTe: ct })) }, null, 1));
process.exit(pass === R.length ? 0 : 1);
