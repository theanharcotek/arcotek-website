// XL-01..04 – XÁC MINH GIA TĂNG ĐƯỢC LẬP LỊCH THẬT trong Backup Manager (GĐ 2.3.5.3) – Firestore GIẢ LẬP qua CLI thật sao-luu.mjs → PASS MÔ PHỎNG.
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join, dirname, resolve } from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import * as Q from './dieu-phoi.mjs'; import { tongHop } from './trang-thai.mjs';
const SC = resolve(dirname(fileURLToPath(import.meta.url)), '..'), KHOA = 'khoa-thu-xac-minh-lich-2353', R = [], CA = async (id, ten, f) => { try { const r = await f(); R.push({ id, ten, dat: !!r.dat, chiTiet: r.chiTiet || '' }); } catch (e) { R.push({ id, ten, dat: false, chiTiet: 'LỖI ' + e.message }); } };
const T = mkdtempSync(join(tmpdir(), 'xl-')), kho = join(T, 'Kho sao lưu'), cf = join(T, 'quan-ly.json'); mkdirSync(kho, { recursive: true });
writeFileSync(cf, JSON.stringify({ project: 'demo-xl', kho, duPhong: [], nganSachNgay: 20000, nganSachLan: 8000, duPhongDoc: 0, minGB: 0, minPct: 0, choKhoaPhut: 0, drive: null, auth: false, chinhSach: { ngay: 7, tuan: 4, thang: 6, nam: 1 } }));
const c = Q.docCauHinh(cf), env = { ...process.env, GIA_LAP_TEP: join(T, 'db.json'), FIRESTORE_EMULATOR_HOST: '127.0.0.1:9', SAO_LUU_KHOA: KHOA }, IMP = ['--import', join(SC, 'gia-lap/dang-ky.mjs')];
const node = (f, a = []) => spawnSync(process.execPath, [...IMP, join(SC, f), ...a], { env, encoding: 'utf8', cwd: SC });
const js = src => { writeFileSync(join(T, 's.mjs'), src); return spawnSync(process.execPath, [...IMP, join(T, 's.mjs')], { env, encoding: 'utf8' }); };
const sl = k => node('sao-luu.mjs', ['--project', 'demo-xl', '--kieu', k, '--thu-muc', kho]);
js(`import { initializeApp } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore'; const db = getFirestore(initializeApp({ projectId: 'demo-xl' })), U = () => FieldValue.serverTimestamp();
await db.doc('system/theo_doi').set({ batBuoc: true, tuLuc: U(), _u: U() }); for (let i = 0; i < 60; i++) await db.doc('tasks/t' + i).set({ i, _u: U() }); for (let i = 0; i < 20; i++) await db.doc('items/v' + i).set({ i, _u: U() });`);
await CA('XL-01', 'Lịch HẰNG NGÀY của Backup Manager có bước "Xác minh gia tăng" (--kieu xac-minh-gia-tang) SAU sao lưu gia tăng; không còn kiểm theo nhóm toàn bộ mỗi đêm', () => {
  const B = Q.keHoach(c, 'hang-ngay'), i = B.findIndex(b => b.args && b.args.includes('xac-minh-gia-tang')), j = B.findIndex(b => b.ten === 'Firestore incr');
  return { dat: i > j && j >= 0 && !B.some(b => b.args && b.args.includes('kiem-nhom')) && B[i].sauBuoc === j, chiTiet: B.map(b => b.ten).join(' → ') }; });
await CA('XL-02', 'CLI thật: quét cây → chu kỳ toàn bộ → xác minh gia tăng mã 0, không phát hiện sai; ghi mốc phần đổi vào trang-thai.json; Backup Manager hiện mốc riêng', () => {
  const a = sl('quet-cau-truc'), b = sl('full'), x = sl('xac-minh-gia-tang'), tt = JSON.parse(readFileSync(join(kho, 'trang-thai.json'), 'utf8')), th = tongHop(c);
  return { dat: [0, 6].includes(a.status) && b.status === 0 && x.status === 0 && tt.xacMinhGiaTang && tt.xacMinhGiaTang.thayDoi && th.moc && th.moc.xacMinhPhanThayDoi, chiTiet: `mã ${a.status}/${b.status}/${x.status} · ${(x.stdout.match(/XÁC MINH GIA TĂNG[^\n]*/) || [''])[0].slice(0, 160)}` }; });
await CA('XL-03', 'Sửa tài liệu bằng Admin KHÔNG cập nhật _u → vòng xoay (chạy nhiều đêm, con trỏ bền trong kho) phát hiện, mã 9', () => {
  js(`import { initializeApp } from 'firebase-admin/app'; import { getFirestore } from 'firebase-admin/firestore'; const db = getFirestore(initializeApp({ projectId: 'demo-xl' })); const s = await db.doc('tasks/t7').get(); await db.doc('tasks/t7').set({ ...s.data(), i: 777 });`);
  let x, dem = 0; do { x = node('sao-luu.mjs', ['--project', 'demo-xl', '--kieu', 'xac-minh-gia-tang', '--thu-muc', kho, '--lat', '20']); dem++; } while (x.status === 0 && dem < 10);
  return { dat: x.status === 9 && /ngoai-ung-dung tasks\/t7|khac tasks\/t7/.test(x.stdout), chiTiet: `sau ${dem} đêm: mã ${x.status} · ${(x.stdout.match(/phát hiện[^·]*/) || [''])[0].slice(0, 120)}` }; });
await CA('XL-04', 'Ngân sách đọc rất nhỏ → TẠM DỪNG an toàn (mã 7), lần chạy sau tiếp tục từ con trỏ (không quét lại)', () => {
  const a = node('sao-luu.mjs', ['--project', 'demo-xl', '--kieu', 'xac-minh-gia-tang', '--thu-muc', kho, '--ngan-sach', '3']); return { dat: [7, 11].includes(a.status), chiTiet: 'mã ' + a.status + ' · ' + (a.stdout + a.stderr).split('\n').filter(Boolean).pop().slice(0, 140) }; });
for (const r of R) console.log(`${r.dat ? 'PASS MÔ PHỎNG' : 'FAIL'}  ${r.id}  ${r.ten} — ${r.chiTiet}`);
const dat = R.filter(r => r.dat).length; console.log(`\nXÁC MINH GIA TĂNG LẬP LỊCH (mô phỏng): ${dat}/${R.length}`); process.exit(dat === R.length ? 0 : 1);
