// XM-01..07 – XÁC MINH GIA TĂNG + XOAY VÒNG NHIỀU ĐÊM, CON TRỎ BỀN (PASS MÔ PHỎNG – Firestore giả lập).
import { fakeDb, TS } from './gia-lap/bo-thu-chung.mjs'; import { FieldPath } from './gia-lap/firestore-bo-nho.mjs'; import * as L from './sao-luu-lib.mjs';
import { buocXacMinh, nhomCua } from './xac-minh-gia-tang.mjs'; import { taoDuLieu } from './full-dr/du-lieu-pccc.mjs';
const R = [], CA = async (id, ten, f) => { try { const r = await f(); R.push({ id, ten, dat: !!r.dat, chiTiet: r.chiTiet || '' }); } catch (e) { R.push({ id, ten, dat: false, chiTiet: 'LỖI ' + e.stack.split('\n').slice(0, 2).join(' ') }); } };
const moi = () => { const db = fakeDb('demo-xm'); for (const [p, d] of taoDuLieu({ quyMo: 'A' }).docs) db.set(p, d); db.advance(1000); return db; };
const anh = db => new Map([...db.M].map(([p, x]) => [p, structuredClone(x.d)]));
const chayDem = async (db, o) => { let r, dem = 0, doc = 0; do { r = await buocXacMinh(db, { TS, FP: FieldPath, ...o }); dem++; doc += r.doc; } while (r.trangThai === 'tam-dung' && dem < 500); return { r, dem, doc }; };
const db0 = moi(), n0 = db0.M.size;
await CA('XM-01', `Quy mô A (${n0} tài liệu): ngân sách 400 lượt/lần chạy → tạm dừng nhiều lần, KHỞI ĐỘNG LẠI tiến trình (kho bền), tổng lượt đọc ≈ chạy một lần (không quét lại từ đầu)`, async () => {
  const banSao = anh(db0), moc = db0.now(); const s1 = L.memStore(), s2 = L.memStore();
  const a = await chayDem(db0, { banSao, moc, store: s1, nganSach: Infinity, lat: 1e9 }); const b = await chayDem(db0, { banSao, moc, store: s2, nganSach: 400, lat: 1e9 });
  return { dat: a.r.S.moc.toanBo && b.r.S.moc.toanBo && b.dem > 5 && b.doc <= a.doc * 1.05 + 400 && !a.r.phatHien.length && !b.r.phatHien.length, chiTiet: `1 lần: ${a.doc} lượt · ${b.dem} lần dừng/chạy tiếp: ${b.doc} lượt (chênh ${b.doc - a.doc})` }; });
await CA('XM-02', 'Xoay vòng 14 đêm: mỗi đêm một lát cố định, moc.toanBo chỉ đặt khi vòng hoàn tất; mốc sao lưu / phần đổi / toàn bộ tách riêng', async () => {
  const banSao = anh(db0), moc = db0.now(), st = L.memStore(), lat = Math.ceil(n0 / 14) + 5; let dem = 0, r, docMax = 0;
  do { r = (await chayDem(db0, { banSao, moc, store: st, lat })).r; dem++; docMax = Math.max(docMax, r.doc); } while (!r.S.moc.toanBo && dem < 30);
  return { dat: r.S.moc.toanBo && dem >= 13 && dem <= 15 && r.S.moc.saoLuu && r.S.moc.thayDoi, chiTiet: `${dem} đêm, lát ${lat}, lượt lớn nhất/đêm ${docMax} (đêm đầu gồm kiểm toàn bộ phần có _u ≤ mốc – chỉ một lần)` }; });
await CA('XM-03', 'Tài liệu mới sau mốc không báo nhầm; XÓA bằng Admin (không nhật ký) → count() phát hiện ngay đêm đó', async () => {
  const db = moi(), banSao = anh(db), moc = db.now(); db.set('tasks/moi-sau-moc', { title: 'x' }); db.del('fin_tx/TT001');
  const { r } = await chayDem(db, { banSao, moc, store: L.memStore(), lat: 1e9 }); return { dat: r.phatHien.some(x => x.loai === 'so-luong-giam' && x.nhom === 'fin_tx') && !r.phatHien.some(x => x.path === 'tasks/moi-sau-moc'), chiTiet: JSON.stringify(r.phatHien.slice(0, 3)) }; });
await CA('XM-04', 'Sửa bằng Admin / Console KHÔNG cập nhật _u (giữ _u cũ) → vòng xoay phát hiện "ngoai-ung-dung"', async () => {
  const db = moi(), banSao = anh(db), moc = db.now(); const x = db.M.get('item_costs/DB-KHOI'); db.setRaw('item_costs/DB-KHOI', { ...x.d, value: 1 });   // giữ nguyên _u cũ
  const { r } = await chayDem(db, { banSao, moc, store: L.memStore(), lat: 1e9 }); return { dat: r.phatHien.some(y => y.loai === 'ngoai-ung-dung' && y.path === 'item_costs/DB-KHOI'), chiTiet: JSON.stringify(r.phatHien.slice(0, 2)) }; });
await CA('XM-05', 'Phần thay đổi giữa hai mốc được xác minh ở đêm kế tiếp; bản sao sai nội dung tài liệu đã đổi → "khac"', async () => {
  const db = moi(), st = L.memStore(); await chayDem(db, { banSao: anh(db), moc: db.now(), store: st, lat: 1e9 }); db.advance(1000);
  db.set('tasks/viec-1', { ...db.get('tasks/viec-1'), title: 'Đổi tên sau đêm 1' }); db.advance(1000); const b2 = anh(db); b2.set('tasks/viec-1', { ...b2.get('tasks/viec-1'), title: 'BẢN SAO SAI' });
  const { r } = await chayDem(db, { banSao: b2, moc: db.now(), store: st, lat: 50 }); return { dat: r.phatHien.some(x => x.loai === 'khac' && x.path === 'tasks/viec-1') && r.doc < 400, chiTiet: `${r.doc} lượt (chỉ phần đổi + đếm + lát 50) · ${JSON.stringify(r.phatHien.slice(0, 2))}` }; });
await CA('XM-06', 'Tài liệu con dưới CHA ẢO được duyệt trong vòng xoay (thiếu trong bản sao → "thua")', async () => {
  const db = moi(), p = 'receipts/PNPO20270011/lines/da-xoa/evidence/hd-moi'; db.set(p, { note: 'chứng từ thêm dưới dòng đã xóa' }); db.advance(10); const banSao = anh(db); banSao.delete(p);
  const { r } = await chayDem(db, { banSao, moc: db.now(), store: L.memStore(), lat: 1e9 });
  return { dat: !!p && r.phatHien.some(x => x.path === p), chiTiet: p }; });
await CA('XM-07', 'Lượt đọc mỗi lần chạy không vượt ngân sách quá 1 trang (≤ ngân sách + 200)', async () => { const st = L.memStore(), banSao = anh(db0), moc = db0.now(); let mx = 0, r;
  for (let i = 0; i < 20; i++) { r = await buocXacMinh(db0, { banSao, moc, store: st, TS, FP: FieldPath, nganSach: 700, lat: 1e9 }); mx = Math.max(mx, r.doc); if (r.trangThai !== 'tam-dung') break; }
  return { dat: mx <= 900, chiTiet: 'lớn nhất ' + mx }; });
const dat = R.filter(x => x.dat).length; for (const x of R) console.log(`${x.dat ? 'PASS MÔ PHỎNG' : 'FAIL'}  ${x.id}  ${x.ten}  — ${x.chiTiet}`); console.log(`\nXÁC MINH GIA TĂNG (mô phỏng): ${dat}/${R.length}`); process.exit(dat === R.length ? 0 : 1);
