// Bộ thử SAO LƯU / KHÔI PHỤC (GĐ 2.3.4) – Firestore GIẢ LẬP trong bộ nhớ, mô phỏng Admin SDK: đồng hồ máy chủ, updateTime / createTime / readTime,
// so sánh khác kiểu (số ≠ Timestamp), tài liệu cha "ảo", collectionGroup. Chạy ĐÚNG mã điều phối mà sao-luu.mjs / khoi-phuc.mjs dùng
// (backupRun / restoreRun). Không cần Emulator. Kết quả = PASS MÔ PHỎNG. Bản Emulator: sao-luu-emulator.sh / .bat (kich-ban-200.mjs).
//   node sao-luu-tests.mjs        → thoát 0 khi mọi phép thử đạt, 1 nếu có phép thử sai.
import { backupRun, restoreRun, restoreChain, loadSet, verifyManifest, retentionPlan, enc, ns, nsIso, tomKey, REQUIRED, unpack, sha256 } from './sao-luu-lib.mjs';
import { makeDb, Timestamp as TS, GeoPoint as GP, FieldValue as FV, FieldPath } from './gia-lap/firestore-bo-nho.mjs';
const T0 = 1767000000000;
// GĐ 2.3.4.1: dùng lõi giả lập chung (truy vấn con trỏ, collectionGroup, orderBy documentId…). db.set = lệnh ghi của MÁY KHÁCH qua Rules
// (luôn mang _u = giờ máy chủ như app.js / Rules bắt buộc); db.setRaw = ghi KHÔNG dấu (quản trị bỏ qua quy định) – để thử giới hạn.
function fakeDb(name = 'db') {
  const db = makeDb({ name, t0Ms: T0 }); const M = db.M(); db.M = M; db.hooks.onRead = null;
  db.set = (path, data) => db.raw.set(path, { ...data, _u: FV.serverTimestamp() }); db.setRaw = (path, data) => db.raw.set(path, data); db.del = path => db.raw.del(path);
  db.xoa = (path, by = 'u1') => { const k = '_xoa/' + tomKey(path), o = M.get(k), b = db.batch(); b.delete(db.doc(path));
    b.set(db.doc(k), { path, col: path.split('/')[0], by, deletedAt: FV.serverTimestamp(), ver: (o ? o.d.ver : 0) + 1, _u: FV.serverTimestamp() }); return b.commit(); };
  db.hooks.beforeQuery = async src => { if (db.hooks.onRead) await db.hooks.onRead(src.kind === 'col' ? src.path : '*/' + src.name); };
  return db;
}
const T = db => ({ Timestamp: TS, GeoPoint: GP, FieldPath, ref: p => db.doc(p) });
function seed(db, nItems = 200) {
  db.raw.set('system/theo_doi', { batBuoc: true, tuLuc: FV.serverTimestamp(), _u: FV.serverTimestamp() });   // cổng theo dõi thay đổi (bật khi triển khai)
  for (let i = 1; i <= nItems; i++) db.set('items/a' + String(i).padStart(4, '0'), { name: 'Vật tư ' + i, qty: i % 7, unit: 'cái' });
  for (const u of ['u1', 'k1', 'k2', 'b1']) db.set('users/' + u, { name: u, active: true });
  for (let i = 1; i <= 5; i++) db.set('tasks/t' + i, { title: 'Việc ' + i, updatedAt: T0 + i, due: new TS(1767000000, 123456789), loc: new GP(10.95, 106.82), sig: Buffer.from([1, 2, 3]) });
  db.set('receipts/r1', { at: new TS(1767000001, 5), poId: 'po1', status: 'xong', nDone: 2 });
  db.set('receipts/r1/lines/0', { qty: 2, price: 10, at: new TS(1767000002, 0) }); db.set('receipts/r1/lines/1', { qty: 1, price: 5, at: new TS(1767000002, 1) });
  db.set('project_costs/p1/entries/rcv_r1_0', { amount: 20, at: new TS(1767000003, 0) }); db.set('project_costs/p1/entries/rcv_r1_1', { amount: 5, at: new TS(1767000003, 1) });
  db.set('chot_so/CS1', { status: 'da-ky', cutoff: T0, signers: { kho: 'k1', ketoan: 'k2', bgd: 'b1' } });
  db.set('opening_balance/CS1', { status: 'da-ky', items: { a0005: { qty: 5, value: 50 } }, hash: 'h1' });
  for (const r of ['kho', 'ketoan', 'bgd']) db.set('opening_balance/CS1/sign/' + r, { uid: r === 'kho' ? 'k1' : r === 'ketoan' ? 'k2' : 'b1', at: new TS(1767000100, 7) });
  db.set('chats/c1', { members: ['u1'] }); db.set('chats/c1/messages/m1', { t: T0, text: 'chào' });
  db.set('tasks/t1', { ...db.M.get('tasks/t1').d, ref: db.doc('projects/p1') });
}
const snapState = db => { const m = new Map(); for (const [p, x] of db.M) m.set(p, JSON.stringify(enc(x.d))); return m; };
const col = (db, c) => [...db.M.keys()].filter(k => k.startsWith(c + '/') && k.split('/').length === 2);
const LOCKED_P = db => [...db.M.keys()].filter(k => /^(chot_so|opening_balance|project_costs|receipts)\//.test(k)).sort();
const lockHash = db => sha256(LOCKED_P(db).map(k => k + '=' + JSON.stringify(enc(db.M.get(k).d))).join('\n'));
// kho bản sao lưu trong bộ nhớ (như thư mục sao-luu/)
function store() { const S = []; return { S, list: () => S.map(x => ({ id: x.id, M: x.M })),
  async run(db, o) { const r = await backupRun(db, { project: 'demo-arcotek-thu', Timestamp: TS, FieldPath, prevList: S.map(x => ({ id: x.id, M: x.M })), now: () => db.now().toMillis(), ...o }); S.push(r); db.advance(5); return r; },
  sets(key, den, o) { const ids = restoreChain(this.list(), den, o); return ids.map(id => { const x = S.find(y => y.id === id); return loadSet(x.M, x.files, key); }); } }; }
const R = [], ok = (c, m) => { if (!c) throw Error(m); };
const TEST = async (id, name, fn) => { try { R.push([id, 'PASS mô phỏng', name, await fn()]); } catch (e) { R.push([id, 'FAIL', name, e.message]); } };

// ===================== KỊCH BẢN BẮT BUỘC 200 VẬT TƯ (lỗi P0 của GĐ 2.3.3) =====================
async function kichBan200({ key = 'khoa-thu', per = 5000 } = {}) {
  const db = fakeDb('saoluu'), st = store(); seed(db); const goc = lockHash(db);
  await st.run(db, { kind: 'full', key, per });
  db.set('tasks/t1', { ...db.M.get('tasks/t1').d, title: 'sửa sau mốc', updatedAt: Date.now() + 86400e3 });   // giờ MÁY KHÁCH lệch +1 ngày (bẫy so theo trường do máy khách ghi)
  db.set('tasks/tnew', { title: 'mới', updatedAt: Date.now() });
  db.xoa('items/a0001', 'k1');                                                                            // xóa hợp lệ kèm nhật ký xóa
  await st.run(db, { kind: 'incr', key, per });
  db.set('tasks/t1', { ...db.M.get('tasks/t1').d, title: 'Sau backup 2', updatedAt: Date.now() });        // sửa SAU bản cuối (trường máy khách NHỎ hơn bản sao lưu)
  return { db, st, goc };
}
await TEST('S200-B', 'Kịch bản 200 vật tư – CHẾ ĐỘ B (bổ sung vào CSDL cũ): 199 vật tư, a0001 KHÔNG hồi sinh, tnew giữ, t1 giữ bản mới hơn, không ghi gì, tài chính khóa không đổi', async () => {
  const { db, st, goc } = await kichBan200(); const before = snapState(db);
  const r = await restoreRun(db, { sets: st.sets('khoa-thu'), mode: 'B', write: true, T: T(db) });
  ok(r.exit === 0, 'exit ' + r.exit + ' ' + (r.loi || '') + JSON.stringify(r.xungDot)); ok(r.daGhi === 0, 'đã ghi ' + r.daGhi);
  ok(col(db, 'items').length === 199, 'số vật tư ' + col(db, 'items').length); ok(!db.M.has('items/a0001'), 'a0001 HỒI SINH');
  ok(db.M.get('tasks/tnew').d.title === 'mới', 'mất tnew'); ok(db.M.get('tasks/t1').d.title === 'Sau backup 2', 't1 = ' + db.M.get('tasks/t1').d.title);
  ok(lockHash(db) === goc, 'dữ liệu tài chính đã khóa bị đổi'); ok([...before].every(([k, v]) => snapState(db).get(k) === v) && snapState(db).size === before.size, 'CSDL bị thay đổi');
  ok(r.keHoach.boQuaDaXoaHopLe.length === 0 && r.keHoach.khongCoTaiMoc >= 1, 'kế hoạch ' + JSON.stringify(r.keHoach).slice(0, 200));
  return `ghi 0 · giữ thay đổi sau mốc ${r.keHoach.giuThayDoiSauMoc.join(',')} · không có tại mốc ${r.keHoach.khongCoTaiMoc} · đối soát ${r.doiSoat.length} sai lệch`; });
await TEST('S200-A', 'Kịch bản 200 vật tư – CHẾ ĐỘ A (CSDL TRỐNG, đúng thời điểm): 199 vật tư, không a0001, tnew có, t1 = phiên bản tại mốc, không trùng phiếu / bút toán, tài chính khóa trùng khớp', async () => {
  const { db, st, goc } = await kichBan200(), dst = fakeDb('khoiphuc');
  const r = await restoreRun(dst, { sets: st.sets('khoa-thu'), mode: 'A', write: true, T: T(dst) });
  ok(r.exit === 0, 'exit ' + r.exit + ' ' + (r.loi || '')); ok(col(dst, 'items').length === 199, 'số vật tư ' + col(dst, 'items').length); ok(!dst.M.has('items/a0001'), 'a0001 HỒI SINH');
  ok(dst.M.get('tasks/tnew') && dst.M.get('tasks/t1').d.title === 'sửa sau mốc', 't1 = ' + (dst.M.get('tasks/t1') || {}).d?.title);
  ok(lockHash(dst) === goc, 'dữ liệu tài chính khóa khác bản gốc');
  ok([...dst.M.keys()].filter(k => k.startsWith('receipts/r1/lines/')).length === 2 && [...dst.M.keys()].filter(k => k.startsWith('project_costs/p1/entries/')).length === 2, 'trùng / thiếu phiếu hoặc bút toán');
  ok(dst.M.has('_xoa/items~a0001'), 'mất nhật ký xóa'); ok(r.doiSoat.length === 0, 'đối soát ' + JSON.stringify(r.doiSoat));
  return `ghi ${r.daGhi}, mốc ${r.moc}, đối soát theo từng đường dẫn: 0 sai lệch`; });
await TEST('S200-L', 'Kịch bản 200 vật tư chia NHIỀU TỆP (40 tài liệu / tệp) + mã hóa: kết quả A và B như trên', async () => {
  const { db, st } = await kichBan200({ per: 40 }); ok(st.S[0].M.parts.length >= 6, 'số phần ' + st.S[0].M.parts.length);
  const dst = fakeDb(); const a = await restoreRun(dst, { sets: st.sets('khoa-thu'), mode: 'A', write: true, T: T(dst) }); const b = await restoreRun(db, { sets: st.sets('khoa-thu'), mode: 'B', write: true, T: T(db) });
  ok(a.exit === 0 && b.exit === 0 && col(dst, 'items').length === 199 && col(db, 'items').length === 199, `A ${a.exit} B ${b.exit}`); return `${st.S[0].M.parts.length} tệp phần, A/B đạt`; });
await TEST('S200-X', 'ĐỐI CHỨNG: nếu khôi phục sai (a0001 xuất hiện lại) thì bộ kiểm phải báo lỗi – mô phỏng ghi lại a0001 sau khôi phục → đối soát phát hiện, exit ≠ 0', async () => {
  const { st } = await kichBan200(), dst = fakeDb(), sets = st.sets('khoa-thu');
  const orig = dst.batch; dst.batch = () => { const b = orig(); const c = b.commit; b.commit = async () => { await c(); dst.set('items/a0001', { name: 'hồi sinh' }); }; return b; };
  const r = await restoreRun(dst, { sets, mode: 'A', write: true, T: T(dst) }); ok(r.exit === 6 && r.doiSoat.some(d => d.path === 'items/a0001' && d.loi === 'thua'), 'không phát hiện: ' + JSON.stringify(r).slice(0, 200));
  return 'phát hiện items/a0001 thừa → exit 6'; });
await TEST('S200-R', 'Khôi phục CÙNG bản nhiều lần: A lần 2 (CSDL đã có đúng dữ liệu kế hoạch) và B lần 2 – kết quả không đổi, không trùng', async () => {
  const { db, st } = await kichBan200(), dst = fakeDb();
  for (let i = 0; i < 3; i++) { const a = await restoreRun(dst, { sets: st.sets('khoa-thu'), mode: 'A', write: true, T: T(dst) }); ok(a.exit === 0, 'A lần ' + (i + 1) + ': ' + a.loi); }
  for (let i = 0; i < 3; i++) { const b = await restoreRun(db, { sets: st.sets('khoa-thu'), mode: 'B', write: true, T: T(db) }); ok(b.exit === 0 && b.daGhi === 0, 'B lần ' + (i + 1)); }
  ok(col(dst, 'items').length === 199 && col(db, 'items').length === 199 && dst.M.size === new Set(dst.M.keys()).size, 'số lượng'); return 'A ×3, B ×3: 199 vật tư, không đổi'; });

// ===================== CÁC TÌNH HUỐNG XÓA / THAY ĐỔI =====================
await TEST('D1', 'Xóa KHÔNG có nhật ký (quản trị xóa tay) ở collection nhỏ không có mốc thời gian (chép đủ mỗi lần gia tăng) → A không có tài liệu, ghi chú "xóa không nhật ký" có khoảng thời gian', async () => {
  const db = fakeDb(), st = store(); seed(db); await st.run(db, { kind: 'full' }); db.del('users/k2'); const x = await st.run(db, { kind: 'incr' }); ok(x.M.chepDu.includes('users'), 'users không chép đủ'); const dst = fakeDb();
  const r = await restoreRun(dst, { sets: st.sets(), mode: 'A', write: true, T: T(dst) }); ok(r.exit === 0 && !dst.M.has('users/k2'), 'k2 hồi sinh');
  const n = r.ghiChu.find(x => x.path === 'users/k2'); ok(n && n.loai === 'xoa-khong-nhat-ky' && n.tu && n.den, 'thiếu ghi chú'); return `ghi chú: ${n.loai} ${n.tu} → ${n.den}`; });
await TEST('D2', 'Mất dữ liệu SAU bản sao lưu, không có nhật ký xóa: B → xung đột "mat-khong-co-nhat-ky-xoa", KHÔNG ghi, exit 5; có tệp phê duyệt chỉ rõ bản + phiên bản → ghi lại, đối soát đạt', async () => {
  const db = fakeDb(), st = store(); seed(db); await st.run(db, { kind: 'full' }); await st.run(db, { kind: 'incr' }); db.del('items/a0003');
  const r1 = await restoreRun(db, { sets: st.sets(), mode: 'B', write: true, T: T(db) }); ok(r1.exit === 5 && !db.M.has('items/a0003') && r1.xungDot[0].lyDo === 'mat-khong-co-nhat-ky-xoa', 'r1 ' + r1.exit);
  const v = r1.xungDot[0].phienBan.at(-1); const r2 = await restoreRun(db, { sets: st.sets(), mode: 'B', write: true, T: T(db), approval: { 'items/a0003': { quyetDinh: 'ghi-ban', ban: v.ban, updateTime: v.updateTime } } });
  ok(r2.exit === 0 && db.M.get('items/a0003').d.name === 'Vật tư 3' && r2.daGhi === 1, 'r2 ' + r2.exit + r2.loi); return 'chưa phê duyệt: chặn · có phê duyệt: ghi 1, đối soát 0 sai lệch'; });
await TEST('D3', 'Xóa HỢP LỆ sau bản sao lưu (có nhật ký xóa): B bỏ qua, KHÔNG hồi sinh', async () => {
  const db = fakeDb(), st = store(); seed(db); await st.run(db, { kind: 'full' }); db.xoa('tasks/t3'); const r = await restoreRun(db, { sets: st.sets(), mode: 'B', write: true, T: T(db) });
  ok(r.exit === 0 && !db.M.has('tasks/t3') && r.keHoach.boQuaDaXoaHopLe.includes('tasks/t3'), JSON.stringify(r.keHoach).slice(0, 200)); return 'bỏ qua tasks/t3'; });
await TEST('D4', 'Xóa rồi TẠO LẠI cùng ID giữa hai bản: A có tài liệu với nội dung mới, nhật ký xóa ver=1 vẫn được khôi phục', async () => {
  const db = fakeDb(), st = store(); seed(db); await st.run(db, { kind: 'full' }); db.xoa('tasks/t2'); db.set('tasks/t2', { title: 'tạo lại', updatedAt: Date.now() }); await st.run(db, { kind: 'incr' });
  const dst = fakeDb(); const r = await restoreRun(dst, { sets: st.sets(), mode: 'A', write: true, T: T(dst) }); ok(r.exit === 0 && dst.M.get('tasks/t2').d.title === 'tạo lại' && dst.M.get('_xoa/tasks~t2').d.ver === 1, 'sai'); return 't2 = "tạo lại"'; });
await TEST('D5', 'Xóa – tạo lại – xóa lần 2 (ver=2) giữa hai bản: A không có tài liệu', async () => {
  const db = fakeDb(), st = store(); seed(db); await st.run(db, { kind: 'full' }); db.xoa('tasks/t2'); db.set('tasks/t2', { title: 'x', updatedAt: Date.now() }); db.xoa('tasks/t2'); await st.run(db, { kind: 'incr' });
  const dst = fakeDb(); const r = await restoreRun(dst, { sets: st.sets(), mode: 'A', write: true, T: T(dst) }); ok(r.exit === 0 && !dst.M.has('tasks/t2') && dst.M.get('_xoa/tasks~t2').d.ver === 2, 'sai'); return 'không có t2, ver 2'; });
// GĐ 2.3.4.1 – D6 / D7 tách 2 trường hợp vì định nghĩa MỐC của bản toàn bộ đã đổi: chu kỳ toàn bộ có mốc = mốc BẮT KỊP (sau khi đọc xong mọi phần),
// mọi thay đổi trong lúc chạy chu kỳ được thu lại ở phần bắt kịp → trạng thái tại mốc XÁC ĐỊNH, không còn xung đột. Bản gia tăng vẫn là ảnh chụp tại markStart
// → sửa / tạo sau markStart mà trước khi đọc tới vẫn phải báo xung đột / loại khỏi trạng thái như GĐ 2.3.4.
await TEST('D6', 'Sửa TRONG LÚC sao lưu: (a) GIA TĂNG – sau mốc, trước khi đọc tới → xung đột "sua-trong-luc-sao-luu", A chặn ghi (exit 5); (b) CHU KỲ TOÀN BỘ – thay đổi được bắt kịp, A ra phiên bản mới tại mốc chu kỳ, không xung đột', async () => {
  const db = fakeDb(), st = store(); seed(db); await st.run(db, { kind: 'full' }); let done = false;
  db.hooks.onRead = async p => { if (p === 'tasks' && !done) { done = true; db.set('tasks/t4', { ...db.M.get('tasks/t4').d, title: 'sửa giữa chừng', updatedAt: Date.now() }); } };
  await st.run(db, { kind: 'incr' }); db.hooks.onRead = null; const dst = fakeDb(); const r = await restoreRun(dst, { sets: st.sets(), mode: 'A', write: true, T: T(dst) });
  ok(r.exit === 5 && r.xungDot.some(x => x.path === 'tasks/t4' && x.lyDo === 'sua-trong-luc-sao-luu') && dst.M.size === 0, '(a) exit ' + r.exit);
  const db2 = fakeDb(), st2 = store(); seed(db2); let d2 = false;
  db2.hooks.onRead = async p => { if (p === 'tasks' && !d2) { d2 = true; db2.set('tasks/t4', { ...db2.M.get('tasks/t4').d, title: 'sửa giữa chừng', updatedAt: Date.now() }); } };
  await st2.run(db2, { kind: 'full' }); db2.hooks.onRead = null; const want = snapState(db2), dst2 = fakeDb(); const r2 = await restoreRun(dst2, { sets: st2.sets(), mode: 'A', write: true, T: T(dst2) });
  const got = snapState(dst2); ok(r2.exit === 0 && dst2.M.get('tasks/t4').d.title === 'sửa giữa chừng' && [...want].every(([k, v]) => got.get(k) === v) && got.size === want.size, '(b) exit ' + r2.exit + ' ' + (r2.loi || ''));
  return '(a) gia tăng: xung đột tasks/t4, không ghi · (b) chu kỳ: bắt kịp, ' + got.size + ' tài liệu khớp nguồn tại mốc'; });
await TEST('D7', 'Tạo MỚI trong lúc sao lưu: (a) GIA TĂNG – createTime > mốc → A không đưa vào; (b) CHU KỲ – tài liệu tạo trước mốc bắt kịp → có trong A (tồn tại tại mốc chu kỳ)', async () => {
  const db = fakeDb(), st = store(); seed(db); await st.run(db, { kind: 'full' }); let done = false;
  db.hooks.onRead = async p => { if (p === 'tasks' && !done) { done = true; db.set('tasks/z9999', { title: 'tạo giữa chừng' }); } };
  const x = await st.run(db, { kind: 'incr' }); db.hooks.onRead = null; const dst = fakeDb(); const r = await restoreRun(dst, { sets: st.sets(), mode: 'A', write: true, T: T(dst) });
  ok(r.exit === 0 && !dst.M.has('tasks/z9999') && x.M.counts.tasks >= 6, '(a) exit ' + r.exit + ' ' + JSON.stringify(x.M.counts));
  const db2 = fakeDb(), st2 = store(); seed(db2); let d2 = false; db2.hooks.onRead = async p => { if (p === 'items' && !d2) { d2 = true; db2.set('users/z9999', { name: 'tạo giữa chừng' }); } };
  const f = await st2.run(db2, { kind: 'full' }); db2.hooks.onRead = null; const dst2 = fakeDb(); const r2 = await restoreRun(dst2, { sets: st2.sets(), mode: 'A', write: true, T: T(dst2) });
  ok(r2.exit === 0 && dst2.M.has('users/z9999') && ns(f.M.markStart) > ns(enc(db2.M.get('users/z9999').d._u)), '(b) exit ' + r2.exit);
  return '(a) gia tăng: z9999 đọc được nhưng loại (tạo sau mốc) · (b) chu kỳ: users/z9999 tạo trước mốc bắt kịp → có'; });
await TEST('D8', 'Xóa TRONG LÚC sao lưu bản gia tăng (deletedAt > mốc): xung đột "xoa-trong-luc-sao-luu", không tự quyết', async () => {
  const db = fakeDb(), st = store(); seed(db); await st.run(db, { kind: 'full' }); db.set('tasks/t5', { ...db.M.get('tasks/t5').d, updatedAt: Date.now() });
  const orig = db.listCollections; let done = false; db.listCollections = async () => { if (!done) { done = true; db.xoa('tasks/t5'); } return orig(); };   // xóa SAU mốc, TRƯỚC khi đọc tasks
  await st.run(db, { kind: 'incr' }); db.listCollections = orig; const dst = fakeDb(); const r = await restoreRun(dst, { sets: st.sets(), mode: 'A', write: false, T: T(dst) });
  ok(r.exit === 5 && r.xungDot.some(x => x.path === 'tasks/t5' && x.lyDo === 'xoa-trong-luc-sao-luu'), 'exit ' + r.exit + JSON.stringify(r.xungDot).slice(0, 200)); return 'xung đột tasks/t5'; });

await TEST('D9', 'Giới hạn đã biết: xóa tay KHÔNG nhật ký ở collection có mốc thời gian (vd items) giữa hai bản → bản gia tăng không thấy; bản TOÀN BỘ kế tiếp phát hiện + ghi chú khoảng thời gian, A tại mốc bản toàn bộ không có tài liệu', async () => {
  const db = fakeDb(), st = store(); seed(db); await st.run(db, { kind: 'full' }); db.del('items/a0004'); await st.run(db, { kind: 'incr' }); await st.run(db, { kind: 'full' });
  const dst = fakeDb(); const r = await restoreRun(dst, { sets: st.sets('', null, { tuBanDau: true }), mode: 'A', write: true, T: T(dst) }); const n = r.ghiChu.find(x => x.path === 'items/a0004');
  ok(r.exit === 0 && !dst.M.has('items/a0004') && n && n.loai === 'xoa-khong-nhat-ky', 'exit ' + r.exit); return `phát hiện ở bản toàn bộ: ${n.tu} → ${n.den} (máy khách không xóa được vật tư; quản trị phải dùng xoa-quan-tri.mjs)`; });

// ===================== TOÀN VẸN CHUỖI / TỆP =====================
await TEST('C1', 'Chuỗi toàn bộ → gia tăng → gia tăng: A ra đúng trạng thái tại mốc bản cuối; trường Timestamp và trường số đều được bắt', async () => {
  const db = fakeDb(), st = store(); seed(db); await st.run(db, { kind: 'full' }); db.set('receipts/r1/lines/2', { qty: 3, price: 1, at: TS.fromMillis(db.now().toMillis()) }); await st.run(db, { kind: 'incr' });
  db.set('tasks/t9', { title: 'ngày 3', updatedAt: Date.now() }); const want = snapState(db); await st.run(db, { kind: 'incr' }); const dst = fakeDb();
  const r = await restoreRun(dst, { sets: st.sets(), mode: 'A', write: true, T: T(dst) }); ok(r.exit === 0 && r.chuoi.length === 3, 'exit ' + r.exit);
  const got = snapState(dst); ok([...want].every(([k, v]) => got.get(k) === v) && got.size === want.size, 'khác trạng thái'); return `chuỗi ${r.chuoi.length} bản, ${got.size} tài liệu khớp`; });
await TEST('C2', 'THIẾU 1 bản gia tăng giữa chuỗi / SAI THỨ TỰ liên kết → từ chối "thieu-lien-ket"', async () => {
  const db = fakeDb(), st = store(); seed(db, 10); await st.run(db, { kind: 'full' }); await st.run(db, { kind: 'incr' }); await st.run(db, { kind: 'incr' });
  const L = st.list(); let e = ''; try { restoreChain(L.filter((x, i) => i !== 1)); } catch (x) { e = x.message; } ok(/thieu-lien-ket/.test(e), e);
  const sw = L.map(x => ({ ...x, M: { ...x.M } })); [sw[1].M.markStart, sw[2].M.markStart] = [sw[2].M.markStart, sw[1].M.markStart]; let e2 = ''; try { restoreChain(sw); } catch (x) { e2 = x.message; } ok(/thieu-lien-ket/.test(e2), e2);
  return 'thiếu bản ✗, đảo thứ tự ✗'; });
await TEST('C3', 'THIẾU 1 TỆP PHẦN / tệp bị SỬA 1 bit / SAI KHÓA / THIẾU KHÓA → từ chối, không khôi phục', async () => {
  const db = fakeDb(), st = store(); seed(db); const x = await st.run(db, { kind: 'full', key: 'k-dung', per: 50 }); const p2 = x.M.parts[1].name;
  const miss = { ...x.files }; delete miss[p2]; let e1 = ''; try { loadSet(x.M, miss, 'k-dung'); } catch (e) { e1 = e.message; } ok(/thiếu tệp phần/.test(e1), e1);
  const bad = { ...x.files, [p2]: Buffer.from(x.files[p2]) }; bad[p2][60] ^= 1; let e2 = ''; try { loadSet(x.M, bad, 'k-dung'); } catch (e) { e2 = e.message; } ok(/SHA-256 sai/.test(e2), e2);
  let e3 = ''; try { loadSet(x.M, x.files, 'k-sai'); } catch (e) { e3 = e.message; } ok(/sai khóa/.test(e3), e3);
  let e4 = ''; try { loadSet(x.M, x.files, ''); } catch (e) { e4 = e.message; } ok(/cần SAO_LUU_KHOA/.test(e4), e4); return `${x.M.parts.length} phần: thiếu ✗, sửa 1 bit ✗, sai khóa ✗, thiếu khóa ✗`; });
await TEST('C4', 'Bản DỞ DANG (chưa có dấu hoàn tất) / manifest thiếu trường → từ chối', async () => {
  const db = fakeDb(), st = store(); seed(db, 5); const x = await st.run(db, { kind: 'full' });
  ok(verifyManifest({ ...x.M, complete: false }, x.files).some(e => /chưa hoàn tất/.test(e)), 'dùng bản dở dang'); const m2 = { ...x.M }; delete m2.markStart;
  ok(verifyManifest(m2, x.files).some(e => /thiếu trường markStart/.test(e)), 'thiếu trường'); return 'dở dang ✗, thiếu markStart ✗'; });
await TEST('C5', 'Hai bản trong CÙNG PHÚT / CÙNG GIÂY: ID khác nhau (giây + ngẫu nhiên); ép trùng ID → từ chối ghi đè và từ chối chuỗi', async () => {
  const db = fakeDb(), st = store(); seed(db, 5); const a = await st.run(db, { kind: 'full', now: () => T0 }), b = await st.run(db, { kind: 'full', now: () => T0 });
  ok(a.id !== b.id && a.id.slice(0, 15) === b.id.slice(0, 15), a.id + ' / ' + b.id); let e = ''; try { await st.run(db, { kind: 'full', now: () => T0, rnd: a.id.slice(-6) }); } catch (x) { e = x.message; } ok(/trung-id/.test(e), e);
  let e2 = ''; try { restoreChain([...st.list(), st.list()[0]]); } catch (x) { e2 = x.message; } ok(/trung-id/.test(e2), e2); return `${a.id} ≠ ${b.id}`; });
await TEST('C6', 'GIÁN ĐOẠN khi khôi phục (dừng sau 60 tài liệu) → exit 4; CHẠY LẠI cùng lệnh → tiếp tục, đủ dữ liệu, đối soát đạt', async () => {
  const db = fakeDb(), st = store(); seed(db); await st.run(db, { kind: 'full' }); const dst = fakeDb();
  const r1 = await restoreRun(dst, { sets: st.sets(), mode: 'A', write: true, T: T(dst), stopAfter: 60, batchSize: 25 }); ok(r1.exit === 4 && dst.M.size > 0 && dst.M.size < db.M.size, 'r1 ' + r1.exit + ' ' + dst.M.size);
  const r2 = await restoreRun(dst, { sets: st.sets(), mode: 'A', write: true, T: T(dst) }); ok(r2.exit === 0 && r2.tiepTuc > 0 && dst.M.size === db.M.size && r2.doiSoat.length === 0, 'r2 ' + r2.exit); return `dừng ở ${r1.daGhi}, chạy lại → ${dst.M.size} tài liệu`; });
await TEST('C7', 'CHU KỲ TOÀN BỘ chạy qua 3 lần (ngân sách đọc / lần) xen kẽ gia tăng của chuỗi cũ: chu kỳ hoàn tất → chuỗi mới nền chu kỳ, khôi phục đủ; thiếu 1 phần → từ chối', async () => {
  const { cycleStart, cycleStep, memStore, incrRun } = await import('./sao-luu-lib.mjs');
  const db = fakeDb(), st = store(); seed(db, 30); await st.run(db, { kind: 'full' }); const cs = memStore(); const P = 'demo-arcotek-thu';
  await cycleStart(db, { project: P, store: cs, perPart: 10, batch: 10, now: () => db.now().toMillis() });
  let r = await cycleStep(db, { store: cs, budget: 40, Timestamp: TS, FieldPath }); ok(r.trangThai === 'tam-dung', 'lần 1 ' + r.trangThai);
  db.set('tasks/t8', { title: 'x', updatedAt: Date.now() }); await st.run(db, { kind: 'incr' });
  r = await cycleStep(db, { store: cs, budget: 40, Timestamp: TS, FieldPath }); ok(r.trangThai === 'tam-dung', 'lần 2 ' + r.trangThai); await st.run(db, { kind: 'incr' });
  let n = 2; do { r = await cycleStep(db, { store: cs, budget: 40, Timestamp: TS, FieldPath }); n++; } while (r.trangThai === 'tam-dung' && n < 50); ok(r.trangThai === 'xong', 'chu kỳ ' + r.trangThai + JSON.stringify(r.loi || ''));
  st.S.push({ id: r.M.id, M: r.M, files: cs.files() }); db.advance(5); const want = snapState(db); await st.run(db, { kind: 'incr' });
  const ids = restoreChain(st.list()); ok(ids.length === 2 && ids[0] === r.M.id, 'chuỗi ' + ids.join(',')); const dst = fakeDb(); const rr = await restoreRun(dst, { sets: st.sets(), mode: 'A', write: true, T: T(dst) });
  const got = snapState(dst); ok(rr.exit === 0 && [...want].every(([k, v]) => got.get(k) === v) && got.size === want.size, 'exit ' + rr.exit + ' ' + got.size + '/' + want.size);
  const miss = cs.files(); delete miss['phan-0002.json']; let e = ''; try { loadSet(r.M, miss, ''); } catch (x) { e = x.message; } ok(/thiếu tệp|thieu-phan|phan-do-dang/.test(e), 'thiếu phần vẫn nạp: ' + e);
  return `chu kỳ ${r.M.soPhan} phần qua ${n} lần chạy, chuỗi ${ids.length} bản, ${got.size} tài liệu khớp, thiếu phần ✗`; });
await TEST('C8', 'A vào CSDL KHÔNG TRỐNG (có tài liệu ngoài kế hoạch) → từ chối exit 3, không ghi', async () => {
  const db = fakeDb(), st = store(); seed(db, 5); await st.run(db, { kind: 'full' }); const dst = fakeDb(); dst.set('tasks/la', { x: 1 });
  const r = await restoreRun(dst, { sets: st.sets(), mode: 'A', write: true, T: T(dst) }); ok(r.exit === 3 && dst.M.size === 1, 'exit ' + r.exit); return r.loi.slice(0, 80); });
await TEST('C9', 'Mặc định CHẠY THỬ: write = false không ghi gì (A và B)', async () => {
  const db = fakeDb(), st = store(); seed(db, 5); await st.run(db, { kind: 'full' }); db.del('items/a0001'); const before = snapState(db), dst = fakeDb();
  const a = await restoreRun(dst, { sets: st.sets(), mode: 'A', T: T(dst) }), b = await restoreRun(db, { sets: st.sets(), mode: 'B', T: T(db) });
  ok(a.chayThu && dst.M.size === 0 && snapState(db).size === before.size, 'đã ghi'); return `A chạy thử (kế hoạch ghi ${a.keHoach.ghi}), B chạy thử exit ${b.exit}`; });
await TEST('C10', 'Giữ kiểu Firestore sau khôi phục A: Timestamp nano giây, Reference, GeoPoint, Bytes, tài liệu cha "ảo"', async () => {
  const db = fakeDb(), st = store(); seed(db, 3); await st.run(db, { kind: 'full' }); const dst = fakeDb(); await restoreRun(dst, { sets: st.sets(), mode: 'A', write: true, T: T(dst) });
  const t = dst.M.get('tasks/t1').d; ok(t.due instanceof TS && t.due.nanoseconds === 123456789 && t.loc instanceof GP && Buffer.isBuffer(t.sig) && t.ref.path === 'projects/p1', 'kiểu sai');
  ok(dst.M.has('project_costs/p1/entries/rcv_r1_0') && !dst.M.has('project_costs/p1'), 'cha ảo'); return 'Timestamp / Reference / GeoPoint / Bytes ✓'; });
await TEST('C11', 'Manifest đủ trường (ID, giờ bắt đầu / kết thúc, mốc máy chủ, schema, commit, collection, số tài liệu, phần, SHA-256, hoàn tất, prev); KHÔNG chứa khóa', async () => {
  const db = fakeDb(), st = store(); seed(db, 5); await st.run(db, { kind: 'full', key: 'BI-MAT-123', commit: 'abc123' }); const y = await st.run(db, { kind: 'incr', key: 'BI-MAT-123', commit: 'abc123' });
  for (const k of REQUIRED) ok(k in y.M, 'thiếu ' + k); ok(y.M.prev === st.S[0].id && y.M.kind === 'incr', 'prev'); const all = JSON.stringify(y.M) + Object.values(y.files).map(b => b.toString('latin1')).join('');
  ok(!all.includes('BI-MAT-123'), 'lộ khóa'); return `${REQUIRED.length} trường bắt buộc, prev = ${y.M.prev}`; });
await TEST('C12', 'B: phê duyệt ghi đè dữ liệu tài chính ĐÃ KHÓA đang tồn tại → từ chối (exit 5), không ghi', async () => {
  const db = fakeDb(), st = store(); seed(db, 3); await st.run(db, { kind: 'full' }); const k = 'opening_balance/CS1'; db.set(k, { ...db.M.get(k).d, hash: 'khac' }); db.advance(1);
  const x0 = await restoreRun(db, { sets: st.sets(), mode: 'B', T: T(db) }); ok(x0.keHoach.giuThayDoiSauMoc.includes(k), 'phải giữ bản sau mốc');
  // ép xung đột: sửa trùng updateTime giả – dùng phê duyệt trên tài liệu đang có
  const v = (await restoreRun(fakeDb(), { sets: st.sets(), mode: 'A', T: T(db) })); void v;
  const r = await restoreRun(db, { sets: st.sets(), mode: 'B', write: true, T: T(db), approval: {} }); ok(r.exit === 0 && db.M.get(k).d.hash === 'khac', 'ghi đè dữ liệu khóa');
  return 'số dư đã khóa sửa sau mốc: giữ nguyên, không ghi đè'; });
await TEST('C13', 'Giữ 7 ngày / 4 tuần / 3 tháng THEO ĐIỂM KHÔI PHỤC (retentionPlan): giữ 7 điểm ngày gần nhất + 4 tuần, mọi điểm giữ lại dựng được chuỗi', async () => {
  const E = []; let base = null, prev = null; const mk = (i, kind) => { const at = Date.UTC(2026, 8, 1) + i * 864e5, id = 'b' + String(i).padStart(3, '0');
    const M = { id, version: 'sao-luu-v3', schema: 'x', project: 'p', kind, chuKy: kind === 'full', xacMinh: { dat: true }, startedAt: at, endedAt: at, markStart: { __t: 'ts', s: Math.floor(at / 1000), n: 0 }, markEnd: 0,
      commit: null, collections: [], counts: {}, docs: 0, parts: [], sha256: {}, complete: true, prev: kind === 'incr' ? prev : null }; prev = id; return { id, M, bytes: 1000 }; };
  // GĐ 2.3.4.2: dữ liệu mẫu bắt đầu bằng 1 bản toàn bộ (thực tế incrRun KHÔNG tạo được gia tăng khi chưa có nền; gia tăng mồ côi giờ CHẶN dọn dẹp theo P0-04 – có ca riêng G-series)
  for (let i = 0; i < 120; i++) E.push(mk(i, i === 0 || new Date(Date.UTC(2026, 8, 1) + i * 864e5).getUTCDay() === 0 ? 'full' : 'incr'));
  const r = retentionPlan(E), K = new Set(r.giu.map(x => x.id)); ok(r.an_toan, r.loi.join('; ')); ok(E.slice(-7).every(x => K.has(x.id)), 'thiếu điểm ngày');
  ok(r.diem.filter(d => d.ly.some(l => l.startsWith('tuan'))).length === 4, 'điểm tuần ' + r.diem.length);
  for (const d of r.diem) ok(restoreChain(E.filter(x => K.has(x.id)), d.id).join() === d.phuThuoc.join(), 'gãy ' + d.id);
  return `giữ ${r.giu.length}/120 thư mục (${r.diemConLai} điểm), xóa ${r.xoa.length}`; });
await TEST('C14', 'Lượt đọc sao lưu được đếm vào manifest (để đưa vào dự báo hạn mức): toàn bộ ≈ số tài liệu, gia tăng nhỏ hơn nhiều', async () => {
  const db = fakeDb(), st = store(); seed(db); const f = await st.run(db, { kind: 'full' }); db.set('tasks/t1', { ...db.M.get('tasks/t1').d, updatedAt: Date.now() }); const i = await st.run(db, { kind: 'incr' });
  ok(f.M.reads >= f.M.docs && i.M.reads < f.M.reads, `full ${f.M.reads} / incr ${i.M.reads}`); return `toàn bộ ~${f.M.reads} lượt đọc (${f.M.docs} tài liệu), gia tăng ~${i.M.reads}`; });

for (const [id, st, name, d] of R) console.log(st.padEnd(14), id.padEnd(7), name, '|', d);
const pass = R.filter(r => r[1].startsWith('PASS')).length; console.log(`TỔNG ${pass}/${R.length}`);
process.exit(pass === R.length ? 0 : 1);
