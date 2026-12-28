// Bộ thử sao lưu / khôi phục (GĐ 2.3.3) – Firestore GIẢ LẬP trong bộ nhớ (không cần Emulator). node sao-luu-tests.mjs
// Kết quả: PASS mô phỏng. Thử trên Emulator: sao-luu-emulator.sh (chưa chạy trong môi trường Claude).
import { dump, pack, unpack, sha256, verifyManifest, retention, restorePlan, restoreChain, enc, dec, INCR } from './sao-luu-lib.mjs';
class TS { constructor(s, n) { this.seconds = s; this.nanoseconds = n; } toMillis() { return this.seconds * 1000 + Math.floor(this.nanoseconds / 1e6); } }
class GP { constructor(a, b) { this.latitude = a; this.longitude = b; } isEqual(o) { return o.latitude === this.latitude && o.longitude === this.longitude; } }
function fakeDb(init = {}) {
  const M = new Map(Object.entries(init)), db = { M };
  const ref = path => ({ path, id: path.split('/').pop(), firestore: db, parent: { path: path.split('/').slice(0, -1).join('/') },
    get: async () => snap(path), set: async d => M.set(path, d), listCollections: async () => subCols(path) });
  const snap = path => ({ id: path.split('/').pop(), ref: ref(path), exists: M.has(path), data: () => M.get(path) });   // tài liệu cha "ảo": exists = false
  const docsOf = col => [...M.keys()].filter(k => k.startsWith(col + '/') && k.split('/').length === col.split('/').length + 1).sort();
  const subCols = parent => [...new Set([...M.keys()].filter(k => k.startsWith(parent + '/') && k.split('/').length === parent.split('/').length + 2).map(k => k.split('/').slice(0, -1).join('/')))].map(colRef);
  const qry = (list, f, v) => ({ get: async () => ({ docs: list().filter(k => { const x = M.get(k)[f]; const t = x && typeof x.toMillis === 'function' ? x.toMillis() : x; return t !== undefined && t > v; }).map(snap) }) });
  const allIds = col => [...new Set([...M.keys()].filter(k => k.startsWith(col + '/') && k.split('/').length > col.split('/').length).map(k => k.split('/').slice(0, col.split('/').length + 1).join('/')))].sort();
  db.getAll = async (...rs) => rs.map(r => snap(r.path));
  const colRef = path => ({ path, id: path.split('/').pop(), listDocuments: async () => allIds(path).map(ref), get: async () => ({ docs: docsOf(path).map(snap) }), where: (f, op, v) => qry(() => docsOf(path), f, v), count: () => ({ get: async () => ({ data: () => ({ count: docsOf(path).length }) }) }) });
  db.listCollections = async () => [...new Set([...M.keys()].map(k => k.split('/')[0]))].map(colRef);
  db.collectionGroup = name => ({ where: (f, op, v) => qry(() => [...M.keys()].filter(k => k.split('/').length >= 4 && k.split('/').slice(-2)[0] === name), f, v) });
  db.doc = ref;
  return db;
}
const T0 = 1767000000000, data = () => ({
  'users/u1': { name: 'A', profile: 'bgd', active: true }, 'items/i1': { name: 'Ống', qty: 10 },
  'tasks/t1': { title: 'Việc 1', updatedAt: T0, due: new TS(1767000000, 123456789), ref: null }, 'tasks/t2': { title: 'Việc 2', updatedAt: T0, loc: new GP(10.95, 106.82), sig: Buffer.from([1, 2, 3]) },
  'chats/c1': { members: ['u1'] }, 'chats/c1/messages/m1': { t: T0, text: 'chào' },
  'receipts/r1': { at: T0, poId: 'po', status: 'xong' }, 'receipts/r1/lines/0': { qty: 2, price: 10, at: T0 },
  'project_costs/p1/entries/rcv_r1_0': { amount: 20, at: T0 }, 'opening_balance/CS1/sign/kho': { uid: 'k1', at: new TS(1767000100, 5) } });
const R = [], T = async (id, name, fn) => { try { R.push([id, 'PASS mô phỏng', name, await fn()]); } catch (e) { R.push([id, 'FAIL', name, e.message]); } };
const ok = (c, m) => { if (!c) throw Error(m); }, Tt = { Timestamp: TS, GeoPoint: GP, ref: p => ({ path: p, id: p.split('/').pop(), firestore: 1, parent: {} }) };
await T('B1', 'Bản toàn bộ: đủ collection con, giữ kiểu Timestamp (nano giây) / Reference / GeoPoint / Bytes', async () => {
  const db = fakeDb(data()); db.M.get('tasks/t1').ref = db.doc('projects/p1'); const r = await dump(db, { kind: 'full' });
  ok(r.docs.length === db.M.size, `${r.docs.length}/${db.M.size} tài liệu`); const t1 = r.docs.find(d => d.path === 'tasks/t1').data, t2 = r.docs.find(d => d.path === 'tasks/t2').data;
  ok(t1.due.__t === 'ts' && t1.due.n === 123456789 && t1.ref.__t === 'ref' && t1.ref.p === 'projects/p1', 'Timestamp / Reference'); ok(t2.loc.__t === 'geo' && t2.sig.__t === 'bytes', 'GeoPoint / Bytes');
  ok(r.docs.some(d => d.path === 'opening_balance/CS1/sign/kho') && r.docs.some(d => d.path === 'receipts/r1/lines/0'), 'thiếu collection con');
  const back = dec(t1, Tt); ok(back.due instanceof TS && back.due.nanoseconds === 123456789 && back.ref.path === 'projects/p1', 'giải mã'); return `${r.docs.length} tài liệu, ~${r.reads} lượt đọc`; });
await T('B2', 'Gia tăng: chỉ tài liệu mới / sửa sau lần trước (gốc + collection con qua collectionGroup); collection nhỏ không có mốc chép lại', async () => {
  const db = fakeDb(data()); const since = T0 + 5;
  db.M.set('tasks/t3', { title: 'mới', updatedAt: T0 + 10 }); db.M.get('tasks/t1').updatedAt = T0 + 20; db.M.set('chats/c1/messages/m2', { t: T0 + 30, text: 'mới' }); db.M.set('receipts/r1/lines/1', { qty: 1, price: 5, at: T0 + 40 });
  const r = await dump(db, { kind: 'incr', since }), ps = r.docs.map(d => d.path);
  for (const p of ['tasks/t3', 'tasks/t1', 'chats/c1/messages/m2', 'receipts/r1/lines/1']) ok(ps.includes(p), 'thiếu ' + p);
  ok(!ps.includes('tasks/t2') && !ps.includes('chats/c1/messages/m1') && !ps.includes('receipts/r1/lines/0'), 'chép cả tài liệu không đổi'); ok(ps.includes('users/u1') && ps.includes('items/i1'), 'collection nhỏ không có mốc');
  return `${r.docs.length} tài liệu (${ps.filter(p => /tasks|messages|lines/.test(p)).join(', ')}), ~${r.reads} lượt đọc`; });
await T('B3', 'Tài liệu bị xóa: phát hiện ở bản toàn bộ kế tiếp (so danh sách ID)', async () => {
  const db = fakeDb(data()), a = await dump(db, { kind: 'full' }); db.M.delete('tasks/t2'); const b = await dump(db, { kind: 'full' });
  const now = new Set(Object.values(b.ids).flat()), gone = Object.values(a.ids).flat().filter(p => !now.has(p)); ok(gone.length === 1 && gone[0] === 'tasks/t2', JSON.stringify(gone)); return 'daXoa = ' + gone; });
await T('B4', 'Manifest SHA-256 + dấu hoàn tất: tệp bị sửa / bản dở dang bị từ chối', async () => {
  const db = fakeDb(data()), r = await dump(db, { kind: 'full' }), pk = pack(r.docs), M = { sha256: { [pk.name]: sha256(pk.buf) }, complete: true };
  ok(!verifyManifest(M, { [pk.name]: pk.buf }).length, 'bản đúng bị từ chối'); const bad = Buffer.from(pk.buf); bad[5] ^= 1;
  ok(verifyManifest(M, { [pk.name]: bad }).some(e => /SHA-256 sai/.test(e)), 'không phát hiện sửa'); ok(verifyManifest({ ...M, complete: false }, { [pk.name]: pk.buf }).length, 'dùng bản dở dang'); return 'phát hiện sửa 1 bit, bản dở dang'; });
await T('B5', 'Mã hóa AES-256-GCM: khôi phục đúng với khóa, sai khóa / thiếu khóa bị từ chối', async () => {
  const db = fakeDb(data()), r = await dump(db, { kind: 'full' }), pk = pack(r.docs, 'cụm mật khẩu thử'); ok(pk.name.endsWith('.enc') && !pk.buf.includes(Buffer.from('Việc 1')), 'không mã hóa');
  ok(JSON.stringify(unpack(pk.name, pk.buf, 'cụm mật khẩu thử')) === JSON.stringify(r.docs), 'giải mã sai'); let e1 = ''; try { unpack(pk.name, pk.buf, 'sai'); } catch (e) { e1 = e.message; } ok(e1, 'sai khóa vẫn giải mã');
  let e2 = ''; try { unpack(pk.name, pk.buf, ''); } catch (e) { e2 = e.message; } ok(/cần SAO_LUU_KHOA/.test(e2), 'thiếu khóa'); return 'đúng khóa ✓, sai khóa ✗, thiếu khóa ✗'; });
await T('B6', 'Giữ bản 7 ngày / 4 tuần / 3 tháng; luôn giữ bản toàn bộ mới nhất + gia tăng sau nó', async () => {
  const L = []; for (let i = 0; i < 120; i++) { const at = Date.UTC(2026, 8, 1) + i * 864e5, d = new Date(at); L.push({ id: 'b' + i, at, kind: d.getUTCDay() === 0 ? 'full' : 'incr' }); }
  const r = retention(L), K = new Set(r.keep), last7 = L.slice(-7).map(x => x.id), fulls = L.filter(x => x.kind === 'full');
  ok(last7.every(x => K.has(x)), '7 ngày'); ok(fulls.slice(-4).every(x => K.has(x.id)), '4 tuần'); const months = new Set(L.filter(x => K.has(x.id) && x.kind === 'full').map(x => new Date(x.at).getUTCMonth())); ok(months.size >= 3, '3 tháng');
  ok(r.keep.length + r.remove.length === 120 && r.keep.length <= 7 + 4 + 3 + 7, 'số bản giữ ' + r.keep.length); return `giữ ${r.keep.length}/120 bản`; });
await T('B7', 'Khôi phục vào cơ sở dữ liệu trống = dữ liệu gốc (kể cả collection con và kiểu)', async () => {
  const src = fakeDb(data()), r = await dump(src, { kind: 'full' }), dst = fakeDb({}), plan = await restorePlan([{ docs: r.docs }], async p => dst.M.get(p) || null, { point: T0 + 1 });
  for (const x of plan.ghi) dst.M.set(x.path, dec(x.data, Tt)); ok(dst.M.size === src.M.size, `${dst.M.size}/${src.M.size}`);
  for (const [k, v] of src.M) ok(JSON.stringify(enc(dst.M.get(k))) === JSON.stringify(enc(v)), 'khác ' + k); return `${dst.M.size} tài liệu khớp từng byte (JSON có kiểu)`; });
await T('B8', 'Khôi phục KHÔNG mất giao dịch sau mốc: việc sửa sau mốc giữ nguyên, tài liệu tạo sau mốc giữ, tài liệu bị xóa được ghi lại, khác nhau không mốc → xung đột', async () => {
  const db = fakeDb(data()), full = await dump(db, { kind: 'full' }), point = T0 + 1;
  db.M.get('tasks/t1').updatedAt = T0 + 100; db.M.get('tasks/t1').title = 'sửa sau mốc'; db.M.set('tasks/t9', { title: 'tạo sau mốc', updatedAt: T0 + 200 }); db.M.delete('tasks/t2'); db.M.get('items/i1').qty = 7;
  const plan = await restorePlan([{ docs: full.docs }], async p => db.M.get(p) || null, { point });
  ok(plan.giuMoiHon.includes('tasks/t1'), 'ghi đè việc sửa sau mốc'); ok(plan.ghi.some(x => x.path === 'tasks/t2'), 'không ghi lại việc bị xóa'); ok(!plan.ghi.some(x => x.path === 'tasks/t9'), 'đụng tài liệu sau mốc');
  ok(plan.xungDot.includes('items/i1') && !plan.ghi.some(x => x.path === 'items/i1'), 'tự ghi đè tồn kho đổi sau mốc');
  return `ghi ${plan.ghi.length}, giữ mới hơn ${plan.giuMoiHon.length}, xung đột ${plan.xungDot.join(', ')}`; });
await T('B9', 'Gia tăng + toàn bộ: khôi phục chuỗi (toàn bộ → gia tăng) ra trạng thái tại mốc gia tăng', async () => {
  const db = fakeDb(data()), full = await dump(db, { kind: 'full' }); db.M.set('tasks/t5', { title: 'ngày 2', updatedAt: T0 + 50 }); db.M.get('tasks/t2').updatedAt = T0 + 60; db.M.get('tasks/t2').title = 'đổi ngày 2';
  const incr = await dump(db, { kind: 'incr', since: T0 }), dst = fakeDb({}), plan = await restorePlan([{ docs: full.docs }, { docs: incr.docs }], async p => dst.M.get(p) || null, { point: T0 + 70 });
  for (const x of plan.ghi) dst.M.set(x.path, dec(x.data, Tt)); ok(dst.M.get('tasks/t5') && dst.M.get('tasks/t2').title === 'đổi ngày 2', 'chuỗi sai'); return `${dst.M.size} tài liệu, đúng trạng thái ngày 2`; });
await T('B10', 'Bản toàn bộ CHIA 3 PHẦN (giới hạn lượt đọc / ngày) + gia tăng: chuỗi khôi phục đủ phần, đúng thứ tự, khôi phục ra đủ dữ liệu', async () => {
  const db = fakeDb(data()), sets = {}, meta = []; let t = T0;
  for (const k of [1, 2, 3]) { const r = await dump(db, { kind: 'full', part: [k, 3] }); sets['p' + k] = r.docs; meta.push({ id: 'p' + k, at: ++t, kind: 'full', phan: k + '/3' }); }
  const all = Object.values(sets).flat().map(d => d.path); ok(new Set(all).size === db.M.size && all.length === db.M.size, `3 phần = ${all.length}/${db.M.size} tài liệu, không trùng`);
  db.M.set('tasks/t7', { title: 'sau phần', updatedAt: t + 5 }); sets.i1 = (await dump(db, { kind: 'incr', since: t })).docs; meta.push({ id: 'i1', at: t + 10, kind: 'incr' });
  const ch = restoreChain(meta); ok(JSON.stringify(ch) === '["p1","p2","p3","i1"]', 'chuỗi ' + JSON.stringify(ch));
  const dst = fakeDb({}), plan = await restorePlan(ch.map(id => ({ docs: sets[id] })), async p => dst.M.get(p) || null, { point: t + 10 }); for (const x of plan.ghi) dst.M.set(x.path, dec(x.data, Tt));
  ok(dst.M.size === db.M.size, `${dst.M.size}/${db.M.size}`); ok(restoreChain(meta.filter(x => x.id !== 'p2')) === null, 'thiếu 1 phần vẫn khôi phục'); return 'chuỗi p1 → p2 → p3 → i1, thiếu phần → từ chối'; });
for (const [id, st, name, d] of R) console.log(st.padEnd(14), id.padEnd(4), name, '|', d);
console.log(`TỔNG ${R.filter(r => r[1].startsWith('PASS')).length}/${R.length}`); process.exit(R.every(r => r[1].startsWith('PASS')) ? 0 : 1);
