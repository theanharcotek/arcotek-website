// Kiểm thử ĐƠN VỊ lõi nhận hàng (GĐ 2.3.4 – sửa M9) trên Firestore GIẢ LẬP trong bộ nhớ: giao dịch lạc quan (đọc phiên bản → ghi nguyên tử,
// đổi phiên bản thì chạy lại), mất mạng (treo như SDK thật), treo trước / sau khi máy chủ ghi, mất phản hồi, thu hồi quyền.
// Chạy ĐÚNG model/receipt-core.js (bản sao byte-đúng của giaoviec/receipt-core.js). Kết quả = PASS MÔ PHỎNG (KHÔNG thay Emulator).
//   node tools/core-unit.mjs   → thoát 0 khi mọi ca đạt.
import { receiptCore, RCV_DEFAULTS, RcvError } from '../model/receipt-core.js';
import { readFileSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const TX_MS = 400, RD_MS = 300;                       // RÚT NGẮN thời hạn cho bộ thử (ghi rõ); maxRetry GIỮ NGUYÊN RCV_DEFAULTS
function store() { return { M: new Map(), v: 0 }; }
function client(S, uid) {
  const db = { S, uid, offline: false, waiters: [], hooks: {} };
  const deny = () => Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
  const offErr = () => Object.assign(new Error('Failed to get document because the client is offline.'), { code: 'unavailable' });
  const active = () => { const u = S.M.get('users/' + uid); return !!u && u.d.active === true; };
  db.online = () => new Promise(r => { if (!db.offline) r(); else db.waiters.push(r); });
  db.setOffline = v => { db.offline = v; if (!v) { const w = db.waiters; db.waiters = []; w.forEach(f => f()); } };
  return db;
}
const doc = (db, ...p) => ({ path: p.join('/'), db });
const snap = (path, x) => ({ exists: () => !!x, data: () => x ? JSON.parse(JSON.stringify(x.d)) : undefined, ver: x ? x.v : 0, path });
function canRead(db, path) { const u = db.S.M.get('users/' + db.uid); if (!u || u.d.active !== true) return false; return true; }
function canWrite(db, path, kind, old) { if (!canRead(db, path)) return false; if (/^receipts\/[^/]+\/lines\//.test(path) || /\/entries\//.test(path)) return kind === 'set' && !old; return true; }
async function getDoc(ref) { const db = ref.db; if (db.offline) throw Object.assign(new Error('client is offline'), { code: 'unavailable' }); if (!canRead(db, ref.path)) throw Object.assign(new Error('denied'), { code: 'permission-denied' }); return snap(ref.path, db.S.M.get(ref.path)); }
async function setDoc(ref, d) { const db = ref.db; await db.online(); if (!canWrite(db, ref.path, 'set', db.S.M.get(ref.path))) throw Object.assign(new Error('denied'), { code: 'permission-denied' }); db.S.M.set(ref.path, { d: JSON.parse(JSON.stringify(d)), v: ++db.S.v }); }
async function updateDoc(ref, d) { const db = ref.db; await db.online(); const o = db.S.M.get(ref.path); if (!o) throw Object.assign(new Error('nf'), { code: 'not-found' }); if (!canWrite(db, ref.path, 'update', o)) throw Object.assign(new Error('denied'), { code: 'permission-denied' }); db.S.M.set(ref.path, { d: { ...o.d, ...JSON.parse(JSON.stringify(d)) }, v: ++db.S.v }); }
async function runTransaction(db, fn) {
  for (let attempt = 0; attempt < 5; attempt++) {
    await db.online();                                                                  // SDK thật: giao dịch chờ mạng (không tự lỗi) → nguồn gốc treo M9
    const reads = new Map(), writes = [];
    const tx = { get: async ref => { if (db.hooks.beforeRead) await db.hooks.beforeRead(ref.path); await db.online(); if (!canRead(db, ref.path)) throw Object.assign(new Error('denied'), { code: 'permission-denied' }); const x = db.S.M.get(ref.path); reads.set(ref.path, x ? x.v : 0); return snap(ref.path, x); },
      set: (ref, d) => writes.push(['set', ref.path, d]), update: (ref, d) => writes.push(['update', ref.path, d]) };
    const r = await fn(tx);
    if (db.hooks.beforeCommit) await db.hooks.beforeCommit(writes);
    await db.online();
    if ([...reads].some(([p, v]) => (db.S.M.get(p) ? db.S.M.get(p).v : 0) !== v)) continue;     // phiên bản đổi → chạy lại callback
    for (const [k, p, d] of writes) { const o = db.S.M.get(p); if (!canWrite(db, p, k, o)) throw Object.assign(new Error('denied'), { code: 'permission-denied' }); }
    for (const [k, p, d] of writes) { const o = db.S.M.get(p); db.S.M.set(p, { d: k === 'set' ? JSON.parse(JSON.stringify(d)) : { ...o.d, ...JSON.parse(JSON.stringify(d)) }, v: ++db.S.v }); }
    if (db.hooks.afterCommit) await db.hooks.afterCommit(writes);                             // máy chủ đã ghi – có thể "mất phản hồi"
    return r;
  }
  throw Object.assign(new Error('Transaction failed: too much contention'), { code: 'aborted' });
}
const never = () => new Promise(() => {});
const PO = { id: 'po', code: 'PO', form: { data: { items: [0, 1, 2, 3].map(i => ({ ten: 'V' + i, sl: 10, gia: 10 })) } } };
function seed() { const S = store(); for (const u of ['k1', 'b1', 'b2']) S.M.set('users/' + u, { d: { name: u, profile: u[0] === 'b' ? 'bgd' : 'kt', active: true }, v: ++S.v });
  S.M.set('po_over/ov', { d: { poId: 'po', line: 1, qty: 2, status: 'pending' }, v: ++S.v }); return S; }
function core(db, o = {}) { return receiptCore({ db, doc, getDoc, getDocServer: getDoc, runTransaction, updateDoc, setDoc, serverTimestamp: () => 'TS', uid: () => db.uid,
  ordOf: (po, i) => po.form.data.items[i].sl, nameOf: (po, i) => po.form.data.items[i].ten, canRecv: ud => ud.active === true, canApprove: ud => ud.profile === 'bgd',
  txTimeoutMs: TX_MS, readTimeoutMs: RD_MS, sleep: ms => new Promise(r => setTimeout(r, Math.min(ms, 5))), ...o }); }
const plan = [0, 1, 2, 3].map(i => ({ i, qty: 3, price: 7 }));
// ĐỐI SOÁT sau mỗi kịch bản: đầu phiếu, số dòng, SL từng dòng, tổng tiền, lũy kế PO, bút toán, trạng thái, D-10 (đầu phiếu ↔ dòng ↔ bút toán), D-11 (lũy kế = Σ dòng)
function recon(S, rid, want) {
  const h = S.M.get('receipts/' + rid).d, ls = [...S.M.keys()].filter(k => k.startsWith(`receipts/${rid}/lines/`)), errs = [];
  let tot = 0; for (const k of ls) { const l = S.M.get(k).d, i = k.split('/').pop(), e = S.M.get(`project_costs/p0/entries/rcv_${rid}_${i}`); tot += l.qty * l.price;
    if (!e) errs.push('thiếu bút toán ' + i); else if (e.d.amount !== l.qty * l.price) errs.push('tiền bút toán ' + i); const pl = h.plan.find(p => p.i === +i); if (!pl || pl.qty !== l.qty) errs.push('SL dòng ' + i); }
  const ents = [...S.M.keys()].filter(k => k.startsWith(`project_costs/p0/entries/rcv_${rid}_`)); if (ents.length !== ls.length) errs.push(`D-10: ${ents.length} bút toán / ${ls.length} dòng`);
  if (h.nDone !== ls.length) errs.push(`D-10: nDone ${h.nDone} ≠ ${ls.length} dòng`); if (Math.abs((h.totDone || 0) - tot) > 1e-9) errs.push('D-10: totDone');
  for (const p of h.plan) { const tr = S.M.get(`po_track/po/lines/${p.i}`), sum = [...S.M.keys()].filter(k => /^receipts\/[^/]+\/lines\//.test(k) && k.endsWith('/' + p.i) && S.M.get(k.split('/lines/')[0]).d.poId === 'po').reduce((s, k) => s + S.M.get(k).d.qty, 0);
    if ((tr ? tr.d.rcv : 0) !== sum) errs.push(`D-11: lũy kế dòng ${p.i} = ${tr ? tr.d.rcv : 0}, Σ dòng phiếu = ${sum}`); }
  if (want && h.status !== want) errs.push(`trạng thái ${h.status} ≠ ${want}`);
  if (errs.length) throw Error('ĐỐI SOÁT: ' + errs.join('; ')); return `${h.status}, ${ls.length}/${h.plan.length} dòng, tổng ${tot}`;
}
const R = []; const T = async (id, name, fn) => { const t0 = Date.now(); try { R.push([id, 'PASS mô phỏng', name, await fn(), Date.now() - t0]); } catch (e) { R.push([id, 'FAIL', name, e.message, Date.now() - t0]); } };
const ok = (c, m) => { if (!c) throw Error(m); };
const rej = async (p, code) => { try { await p; } catch (e) { if (code && e.code !== code) throw Error(`mong đợi ${code}, nhận ${e.code} (${e.message})`); return e; } throw Error('mong đợi lỗi ' + code + ' nhưng thành công'); };

await T('U01', 'Mất mạng TRƯỚC khi lập phiếu → "mất mạng" ngay (≤ thời hạn đọc), không tạo phiếu treo', async () => {
  const S = seed(), A = client(S, 'k1'); A.setOffline(true); const t0 = Date.now(); await rej(core(A).create(PO, 'r1', plan, { mode: 'site', pid: 'p0' }), 'mat-mang');
  ok(!S.M.has('receipts/r1') && Date.now() - t0 < RD_MS + 200, 'có phiếu / quá chậm'); A.setOffline(false); await new Promise(r => setTimeout(r, 30)); ok(!S.M.has('receipts/r1'), 'phiếu tự tạo khi có mạng lại'); return 'không có phiếu'; });
await T('U02', 'Mất mạng GIỮA phiếu (sau 2 dòng) → "mất mạng" ngay, không quay vô hạn; có mạng → "Tiếp tục ghi" bỏ qua 2 dòng, ghi 2 dòng; đối soát đạt', async () => {
  const S = seed(), A = client(S, 'k1'), C = core(A), h = await C.create(PO, 'r2', plan, { mode: 'site', pid: 'p0' }); await C.lineSafe(PO, 'r2', h, plan[0]); await C.lineSafe(PO, 'r2', h, plan[1]);
  A.setOffline(true); const t0 = Date.now(); await rej(C.run(PO, 'r2', h), 'mat-mang'); ok(Date.now() - t0 < RD_MS + 200, 'chậm ' + (Date.now() - t0)); recon(S, 'r2', 'dang-ghi');
  A.setOffline(false); const tr = []; await C.run(PO, 'r2', h, { trace: tr }); ok(JSON.stringify(tr.filter(x => x.r).map(x => x.r)) === '["skip","skip","ok","ok"]', JSON.stringify(tr)); return recon(S, 'r2', 'xong'); });
await T('U03', 'Máy chủ ĐÃ GHI dòng 3 nhưng MẤT PHẢN HỒI → quá hạn → xác minh → "đã ghi, mất phản hồi" (không ghi lại); phiếu hoàn tất, không trùng', async () => {
  const S = seed(), A = client(S, 'k1'), C = core(A), h = await C.create(PO, 'r3', plan, { mode: 'site', pid: 'p0' }); await C.lineSafe(PO, 'r3', h, plan[0]); await C.lineSafe(PO, 'r3', h, plan[1]);
  let n = 0; A.hooks.afterCommit = w => (w.length && ++n === 1 ? never() : null); const tr = []; await C.run(PO, 'r3', h, { trace: tr }); A.hooks.afterCommit = null;
  ok(tr.some(x => x.note === 'da-ghi-mat-phan-hoi'), JSON.stringify(tr)); return recon(S, 'r3', 'xong') + ' · ' + tr.filter(x => x.fb).map(x => x.fb + '→' + x.verify).join(','); });
await T('U04', 'Giao dịch TREO khi ĐỌC (mạng chập chờn) → "chưa xác định" trong thời hạn, KHÔNG tự ghi lại; bấm lại ngay → "đang xử lý"; giao dịch cũ chạy tiếp → tự dừng (đã đánh dấu hủy); tiếp tục đủ dòng', async () => {
  const S = seed(), A = client(S, 'k1'), C = core(A), h = await C.create(PO, 'r4', plan, { mode: 'site', pid: 'p0' }); await C.lineSafe(PO, 'r4', h, plan[0]);
  let release; const gate = new Promise(r => { release = r; }); let n = 0; A.hooks.beforeRead = p => (p.endsWith('/lines/1') && ++n === 1 ? gate : null);
  const t0 = Date.now(), e = await rej(C.run(PO, 'r4', h), 'chua-xac-dinh'); ok(Date.now() - t0 < TX_MS + RD_MS * 2 + 300 && e.daKiemTra === 'dong-chua-ghi', 'thời gian / xác minh ' + (Date.now() - t0) + ' ' + e.daKiemTra);
  recon(S, 'r4', 'dang-ghi'); await rej(C.run(PO, 'r4', h), 'dang-xu-ly'); release(); await new Promise(r => setTimeout(r, 20)); A.hooks.beforeRead = null;
  ok(S.M.get('receipts/r4').d.nDone === 1, 'giao dịch cũ đã bị hủy vẫn ghi (nDone ' + S.M.get('receipts/r4').d.nDone + ')');
  await C.run(PO, 'r4', h); return recon(S, 'r4', 'xong'); });
await T('U04b', 'Giao dịch TREO ở bước GỬI GHI (máy chủ nhận muộn) → "chưa xác định"; máy chủ ghi muộn → "Tiếp tục ghi" bỏ qua dòng đã có, KHÔNG trùng', async () => {
  const S = seed(), A = client(S, 'k1'), C = core(A), h = await C.create(PO, 'r4b', plan, { mode: 'site', pid: 'p0' });
  let release; const gate = new Promise(r => { release = r; }); let n = 0; A.hooks.beforeCommit = w => (w.length && ++n === 1 ? gate : null);
  await rej(C.run(PO, 'r4b', h), 'chua-xac-dinh'); recon(S, 'r4b', 'dang-ghi'); release(); await new Promise(r => setTimeout(r, 20)); A.hooks.beforeCommit = null;
  const nd = S.M.get('receipts/r4b').d.nDone; const tr = []; await C.run(PO, 'r4b', h, { trace: tr });
  return recon(S, 'r4b', 'xong') + ` · máy chủ ghi muộn ${nd} dòng; tiếp tục: ${tr.filter(x => x.r).map(x => x.r).join(',')}`; });
await T('U05', 'Giao dịch cũ (quá hạn) chạy tiếp SAU KHI phiếu đã hoàn tất bằng phiên mới → giao dịch cũ không ghi gì (đã đánh dấu hủy), không trùng bút toán', async () => {
  const S = seed(), A = client(S, 'k1'), C = core(A), h = await C.create(PO, 'r5', plan, { mode: 'site', pid: 'p0' });
  let release; const gate = new Promise(r => { release = r; }); let n = 0; A.hooks.beforeCommit = w => (w.length && ++n === 1 ? gate : null);
  await rej(C.run(PO, 'r5', h), 'chua-xac-dinh'); A.hooks.beforeCommit = null;
  const B = client(S, 'k1'); await core(B).run(PO, 'r5', h); const v0 = S.v; release(); await new Promise(r => setTimeout(r, 30));
  ok(S.v === v0, 'giao dịch cũ đã ghi thêm sau khi hoàn tất'); return recon(S, 'r5', 'xong') + ' · phiên mới (tải lại / máy khác) hoàn tất, giao dịch cũ dừng'; });
await T('U06', 'THU HỒI QUYỀN giữa phiếu → "mất quyền" (KHÔNG coi là mất mạng), không ghi thêm', async () => {
  const S = seed(), A = client(S, 'k1'), C = core(A), h = await C.create(PO, 'r6', plan, { mode: 'site', pid: 'p0' }); await C.lineSafe(PO, 'r6', h, plan[0]);
  S.M.get('users/k1').d.active = false; await rej(C.run(PO, 'r6', h), 'mat-quyen'); S.M.get('users/k1').d.active = true; return recon(S, 'r6', 'dang-ghi'); });
await T('U07', 'Thu hồi quyền GIỮA giao dịch (sau khi đọc, trước khi ghi) → máy chủ từ chối → xác minh → "mất quyền"', async () => {
  const S = seed(), A = client(S, 'k1'), C = core(A), h = await C.create(PO, 'r7', plan, { mode: 'site', pid: 'p0' });
  let n = 0; A.hooks.beforeCommit = () => { if (++n === 1) S.M.get('users/k1').d.active = false; }; await rej(C.run(PO, 'r7', h), 'mat-quyen'); A.hooks.beforeCommit = null; S.M.get('users/k1').d.active = true;
  return recon(S, 'r7', 'dang-ghi'); });
await T('U08', 'Duyệt nhận vượt: máy chủ đã ghi nhưng mất phản hồi → xác minh thấy CHÍNH MÌNH đã duyệt → thành công (không báo "người khác duyệt"); BGĐ thứ hai → "đã xử lý"', async () => {
  const S = seed(), A = client(S, 'b1'); let n = 0; A.hooks.afterCommit = w => (w.length && ++n === 1 ? never() : null);
  const tr = []; ok(await core(A).decideOver({ id: 'ov', poId: 'po', line: 1, qty: 2 }, true, '', PO, tr) === 'ok' && tr.some(x => x.note === 'da-ghi-mat-phan-hoi'), JSON.stringify(tr));
  await rej(core(client(S, 'b2')).decideOver({ id: 'ov', poId: 'po', line: 1, qty: 2 }, true, '', PO), 'da-xu-ly'); ok(S.M.get('po_track/po/lines/1').d.extra === 2, 'extra');
  return 'extra = 2 (cộng đúng 1 lần)'; });
await T('U09', 'HAI THIẾT BỊ cùng người lập "Tiếp tục ghi" đồng thời + thiết bị 1 mất mạng giữa chừng → không trùng, đủ dòng', async () => {
  const S = seed(), A = client(S, 'k1'), B = client(S, 'k1'), h = await core(A).create(PO, 'r9', plan, { mode: 'site', pid: 'p0' });
  setTimeout(() => A.setOffline(true), 1); const r = await Promise.allSettled([core(A).run(PO, 'r9', h), core(B).run(PO, 'r9', h)]); A.setOffline(false);
  ok(r[1].status === 'fulfilled', 'thiết bị 2: ' + (r[1].reason && r[1].reason.code)); return recon(S, 'r9', 'xong') + ' · thiết bị 1: ' + (r[0].status === 'fulfilled' ? 'ok' : r[0].reason.code); });
await T('U10', 'HAI NGƯỜI NHẬN cùng dòng gần hết số lượng → 1 thành công, 1 "hết số lượng" (phiếu rỗng tự hủy); lũy kế không vượt', async () => {
  const S = seed(); S.M.set('users/k2', { d: { name: 'k2', active: true }, v: ++S.v }); S.M.set('po_track/po/lines/0', { d: { ord: 10, rcv: 7, extra: 0 }, v: ++S.v });
  const A = client(S, 'k1'), B = client(S, 'k2'), p1 = [{ i: 0, qty: 3, price: 7 }];
  const ha = await core(A).create(PO, 'ra', p1, { mode: 'site', pid: 'p0' }), hb = await core(B).create(PO, 'rb', p1, { mode: 'site', pid: 'p0' });
  const r = await Promise.allSettled([core(A).run(PO, 'ra', ha), core(B).run(PO, 'rb', hb)]), codes = r.map(x => x.status === 'fulfilled' ? 'ok' : x.reason.code).sort();
  ok(JSON.stringify(codes) === '["het-so-luong","ok"]', JSON.stringify(codes)); ok(S.M.get('po_track/po/lines/0').d.rcv === 10, 'lũy kế'); return codes.join(' + ') + ' · lũy kế 10/10'; });
await T('U11', 'TẢI LẠI TRANG / ĐĂNG NHẬP LẠI (phiên mới, thực thể mới) giữa phiếu → đọc lại máy chủ, tiếp tục đúng', async () => {
  const S = seed(), A = client(S, 'k1'), h = await core(A).create(PO, 'r11', plan, { mode: 'site', pid: 'p0' }); await core(A).lineSafe(PO, 'r11', h, plan[0]);
  const B = client(S, 'k1'), stale = { ...h, nDone: 0 }; const tr = []; await core(B).run(PO, 'r11', stale, { trace: tr }); return recon(S, 'r11', 'xong') + ' · ' + tr.filter(x => x.r).map(x => x.r).join(','); });
await T('U12', 'Xung đột phiên bản kéo dài → thử lại ĐÚNG maxRetry rồi báo "xung đột" (không vô hạn)', async () => {
  const S = seed(), A = client(S, 'k1'), C = core(A), h = await C.create(PO, 'r12', plan.slice(0, 1), { mode: 'site', pid: 'p0' });
  const rt = async () => { throw Object.assign(new Error('aborted'), { code: 'aborted' }); }; const C2 = core(A, { runTransaction: rt }); const tr = [];
  const e = await rej(C2.run(PO, 'r12', h, { trace: tr }), 'xung-dot'); const n = tr.filter(x => x.fb === 'aborted').length; ok(n === RCV_DEFAULTS.maxRetry + 1, 'số lần thử ' + n); void e; return `${n} lần thử = maxRetry ${RCV_DEFAULTS.maxRetry} + 1`; });
await T('U13', 'Giới hạn thử lại ĐỒNG BỘ web ↔ kiểm thử: app.js không tự đặt maxRetry (dùng RCV_DEFAULTS), concurrency test dùng RCV_DEFAULTS.maxRetry', async () => {
  const cand = [join(here, '..', '..', '..', 'app.js'), join(here, '..', 'ma-web', 'app.js')], f = cand.find(x => { try { readFileSync(x); return true; } catch { return false; } }); ok(f, 'không thấy app.js (repo) hoặc ma-web/app.js (gói)');
  const app = readFileSync(f, 'utf8'), m = app.slice(app.indexOf('const RC = () => receiptCore('), app.indexOf('const rcvErr'));
  ok(m && !/maxRetry\s*:/.test(m), 'app.js tự đặt maxRetry'); const ct = readFileSync(join(here, '..', 'rules.concurrency.test.mjs'), 'utf8');
  ok(/maxRetry:\s*RCV_DEFAULTS\.maxRetry/.test(ct) && !/maxRetry\s*\?\?\s*10/.test(ct), 'concurrency test không dùng RCV_DEFAULTS'); return 'maxRetry = ' + RCV_DEFAULTS.maxRetry + ' ở cả hai'; });
await T('U14', 'Không còn thao tác nào chờ vô hạn: mất mạng ở MỌI bước (lập, ghi, đóng, duyệt) đều trả lỗi trong thời hạn', async () => {
  const S = seed(), A = client(S, 'k1'), C = core(A), h = await C.create(PO, 'r14', plan.slice(0, 1), { mode: 'site', pid: 'p0' }); await C.lineSafe(PO, 'r14', h, plan[0]);
  A.setOffline(true); const t = []; for (const [nm, f] of [['ghi dòng', () => C.lineSafe(PO, 'r14', h, plan[0])], ['đóng', () => C.close('r14', 'xong', '', { nLines: 1 })], ['duyệt', () => { const Bc = client(S, 'b1'); Bc.setOffline(true); return core(Bc).decideOver({ id: 'ov', poId: 'po', line: 1, qty: 2 }, true, '', PO); }]]) {
    const c = nm === 'duyệt' ? null : A; void c; const t0 = Date.now(); let code = 'ok'; try { await f(); } catch (e) { code = e.code; } t.push(`${nm}: ${code} ${Date.now() - t0}ms`); ok(Date.now() - t0 < TX_MS + RD_MS * 3 + 300, nm + ' quá chậm'); }
  A.setOffline(false); return t.join(' · '); });

for (const [id, st, name, d, ms] of R) console.log(st.padEnd(14), id.padEnd(4), name, '|', d, `(${ms} ms)`);
const pass = R.filter(r => r[1].startsWith('PASS')).length; console.log(`TỔNG ${pass}/${R.length}`); process.exit(pass === R.length ? 0 : 1);
