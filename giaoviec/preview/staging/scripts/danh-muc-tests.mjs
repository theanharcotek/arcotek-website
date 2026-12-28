// Bộ thử ảnh chụp danh mục vật tư (GĐ 2.3.4) – chạy với firebase-admin GIẢ LẬP: node --import ./gia-lap/dang-ky.mjs danh-muc-tests.mjs → PASS MÔ PHỎNG.
import { initializeApp } from 'firebase-admin/app'; import { getFirestore } from 'firebase-admin/firestore'; import { rmSync } from 'node:fs';
import { lamMoi, FIELDS } from './lam-moi-danh-muc.mjs';
process.env.GIA_LAP_TEP = process.env.GIA_LAP_TEP || '/tmp/dm-gia-lap.json'; rmSync(process.env.GIA_LAP_TEP, { force: true });
const db = getFirestore(initializeApp({ projectId: 'demo-dm' })), R = [], ok = (c, m) => { if (!c) throw Error(m); };
const T = async (id, n, f) => { try { R.push([id, 'PASS mô phỏng', n, await f()]); } catch (e) { R.push([id, 'FAIL', n, e.message]); } };
const b = db.batch(); for (let i = 1; i <= 2000; i++) b.set(db.doc('items/m' + i), { code: 'VT' + i, name: 'Vật tư ' + i, unit: 'cái', qty: i % 9, updatedAt: Date.now() - 864e5, price: 1000 + i, value: 5, avg: 3 }); await b.commit();
await T('DM1', 'Dựng TOÀN BỘ: 2.000 mã → 3 phần (≤ 800), KHÔNG có price / value / avg, chỉ trường hiển thị', async () => {
  const st = await lamMoi(db, { kind: 'full', write: true }); const m = (await db.doc('catalog/vattu').get()).data(), p1 = (await db.doc('catalog/vattu-1').get()).data();
  ok(m.n === 2000 && m.parts === 3 && st.writes === 4, JSON.stringify(st)); const any = Object.values(p1.items)[0]; ok(Object.keys(any).every(k => FIELDS.includes(k)) && !('price' in any), JSON.stringify(any));
  ok(!JSON.stringify(p1).includes('"price"'), 'lộ giá'); return `${m.n} mã, ${m.parts} phần, ~${st.reads} lượt đọc, ${st.writes} lượt ghi`; });
await T('DM2', 'Làm mới GIA TĂNG: 3 mã đổi tồn sau ảnh chụp → chỉ đọc ảnh chụp + 3 mã (+ count), vá đúng tồn mới', async () => {
  await new Promise(r => setTimeout(r, 5)); for (const i of [5, 77, 1999]) await db.doc('items/m' + i).update({ qty: 999, updatedAt: Date.now() });
  const st = await lamMoi(db, { kind: 'incr', write: true }), p = {}; for (let k = 1; k <= 3; k++) Object.assign(p, (await db.doc('catalog/vattu-' + k).get()).data().items);
  ok(p.m5.qty === 999 && p.m77.qty === 999 && p.m1999.qty === 999 && st.reads < 50, JSON.stringify(st)); return `~${st.reads} lượt đọc (thay vì ~2.000), ${st.doi} mã đổi`; });
await T('DM3', 'Mã bị xóa bằng quyền quản trị → số lượng lệch → tự dựng lại toàn bộ, ảnh chụp không còn mã đã xóa', async () => {
  await db.doc('items/m10').delete(); const st = await lamMoi(db, { kind: 'incr', write: true }), p = {}; for (let k = 1; k <= 3; k++) Object.assign(p, (await db.doc('catalog/vattu-' + k).get()).data().items);
  ok(!p.m10 && Object.keys(p).length === 1999 && /dựng lại/.test(st.lech || ''), JSON.stringify(st)); return st.lech; });
await T('DM4', 'Mặc định CHẠY THỬ: không ghi', async () => { const before = (await db.doc('catalog/vattu').get()).data().at; await db.doc('items/m3').update({ qty: 1, updatedAt: Date.now() });
  const st = await lamMoi(db, { kind: 'incr' }); ok(st.writes === 0 && (await db.doc('catalog/vattu').get()).data().at === before, 'đã ghi'); return 'không ghi'; });
for (const [id, s, n, d] of R) console.log(s.padEnd(14), id.padEnd(4), n, '|', d);
const pass = R.filter(r => r[1].startsWith('PASS')).length; console.log(`TỔNG ${pass}/${R.length}`); process.exit(pass === R.length ? 0 : 1);
