// KIỂM THỬ ĐƯỜNG DẪN (GĐ 2.3.5 – sửa lỗi QA 2343: --thu-muc ./qa-out → ENOENT qa-out/qa-out/quota).
// Chạy lệnh thật (firebase-admin giả lập) với: đường dẫn tương đối, tuyệt đối, có dấu tiếng Việt, có khoảng trắng, chạy từ thư mục khác,
// chạy qua trình chạy BAT (windows/chay.mjs), chạy kiểu Task Scheduler (thư mục làm việc là thư mục hệ thống) và script Emulator với ./qa-out.
// Kết quả: PASS MÔ PHỎNG (Linux, Firestore giả lập). Windows thật: CHƯA KIỂM THỬ.   node duong-dan-tests.mjs
import { mkdtempSync, mkdirSync, existsSync, readdirSync, writeFileSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), R = [], ok = (c, m) => { if (!c) throw Error(m); };
const T0 = mkdtempSync(join(tmpdir(), 'dd-')), env = { ...process.env, GIA_LAP_TEP: join(T0, 'db.json'), FIRESTORE_EMULATOR_HOST: '127.0.0.1:9' };
const run = (cwd, file, a) => spawnSync(process.execPath, ['--import', join(HERE, 'gia-lap/dang-ky.mjs'), file, ...a], { encoding: 'utf8', env, cwd });
writeFileSync(join(T0, 's.mjs'), `import { initializeApp } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore'; const db = getFirestore(initializeApp({ projectId: 'demo-dd' })), U = () => FieldValue.serverTimestamp();
await db.doc('system/theo_doi').set({batBuoc:true,tuLuc:U(),_u:U()}); for (let i = 0; i < 12; i++) await db.doc('tasks/t' + i).set({ i, _u: U() });`);
run(HERE, join(T0, 's.mjs'), []);
const TEST = (id, ten, fn) => { try { R.push([id, 'PASS MÔ PHỎNG', ten, fn()]); } catch (e) { R.push([id, 'FAIL', ten, e.message.slice(0, 300)]); } };
const caNhan = (id, ten, cwd, dir, kiem) => TEST(id, ten, () => { mkdirSync(cwd, { recursive: true });
  const a = run(cwd, join(HERE, 'sao-luu.mjs'), ['--project', 'demo-dd', '--kieu', 'full', '--thu-muc', dir]); ok(a.status === 0, 'sao lưu mã ' + a.status + ' ' + a.stderr.slice(-200));
  const b = run(cwd, join(HERE, 'khoi-phuc-thu.mjs'), ['--project', 'demo-dd', '--thu-muc', dir]); ok(b.status === 0, 'khôi phục thử mã ' + b.status + ' ' + (b.stdout + b.stderr).slice(-200));
  ok(existsSync(kiem), 'không thấy bản sao ở ' + kiem); ok(!existsSync(join(kiem, dir)), 'đường dẫn lặp'); return `sao lưu + khôi phục thử mã 0, bản sao ở ${kiem}`; });
const goc = join(T0, 'goc'), khac = join(T0, 'thu muc khac'); mkdirSync(goc);
caNhan('DD-01', 'Đường dẫn tương đối (./sl)', goc, './sl', join(goc, 'sl'));
caNhan('DD-02', 'Đường dẫn tuyệt đối', goc, join(T0, 'tuyet-doi'), join(T0, 'tuyet-doi'));
caNhan('DD-03', 'Có dấu tiếng Việt', goc, join(T0, 'Sao lưu Công trình'), join(T0, 'Sao lưu Công trình'));
caNhan('DD-04', 'Có khoảng trắng + chạy từ thư mục khác (tương đối ../)', khac, '../ban sao/ARCOTEK', join(T0, 'ban sao', 'ARCOTEK'));
TEST('DD-05', 'Qua trình chạy BAT (windows/chay.mjs), tương đối, cwd = thư mục người gọi', () => { const cwd = join(T0, 'goi tu BAT'); mkdirSync(cwd);
  const r = spawnSync(process.execPath, ['--import', join(HERE, 'gia-lap/dang-ky.mjs'), join(HERE, 'windows/chay.mjs'), 'thu', './nhat ky/x.log', './Bản sao', 'sao-luu.mjs', '--project', 'demo-dd', '--kieu', 'full', '--thu-muc', './Bản sao'], { encoding: 'utf8', env: { ...env, NODE_OPTIONS: '--import ' + join(HERE, 'gia-lap/dang-ky.mjs') }, cwd });
  ok(r.status === 0, 'mã ' + r.status + r.stdout.slice(-300)); ok(existsSync(join(cwd, 'Bản sao')) && existsSync(join(cwd, 'nhat ky', 'x.log')), 'sai chỗ ghi'); ok(!existsSync(join(HERE, 'Bản sao')), 'ghi vào thư mục mã'); return 'bản sao + nhật ký nằm đúng thư mục người gọi'; });
TEST('DD-06', 'Kiểu Task Scheduler: thư mục làm việc là thư mục hệ thống (/), --thu-muc tuyệt đối có dấu + khoảng trắng', () => { const d = join(T0, 'Lịch tự động', 'Sao lưu');
  for (const k of ['full', 'incr']) { const r = run('/', join(HERE, 'sao-luu.mjs'), ['--project', 'demo-dd', '--kieu', k, '--thu-muc', d]); ok(r.status === 0 && existsSync(d), k + ' mã ' + r.status + r.stderr.slice(-200)); } return 'toàn bộ + gia tăng mã 0, ghi đúng ' + d; });
TEST('DD-07', 'Script Emulator với --thu-muc ./qa-out (đúng lệnh trong README cũ) – không còn qa-out/qa-out', () => { const cwd = join(T0, 'qa'); mkdirSync(cwd);
  const r = spawnSync(process.execPath, [join(HERE, 'qa-emulator/p0-p1-emulator.mjs'), '--thu-muc', './qa-out'], { encoding: 'utf8', cwd, env: { ...env, NODE_OPTIONS: '--import ' + join(HERE, 'gia-lap/dang-ky.mjs') }, timeout: 600e3 });
  ok(r.status === 0, 'mã ' + r.status + ' ' + (r.stdout + r.stderr).split('\n').filter(l => /KHÔNG ĐẠT|Error|ENOENT/.test(l)).slice(0, 3).join(' | ')); ok(!existsSync(join(cwd, 'qa-out', 'qa-out')), 'vẫn lặp qa-out/qa-out');
  return (r.stdout.split('\n').find(l => /KẾT LUẬN/.test(l)) || '').trim() + ' (logic, Firestore giả lập)'; });
for (const r of R) console.log(r[1].padEnd(14), r[0], r[2], '|', r[3]);
const dat = R.filter(r => r[1] !== 'FAIL').length; console.log(`TỔNG ${dat}/${R.length}`); rmSync(T0, { recursive: true, force: true }); process.exit(dat === R.length ? 0 : 1);
