// Kiểm thử NHIỀU NGƯỜI DÙNG ĐỒNG THỜI trên Firestore Emulator (project giả demo-arcotek-*).
// GĐ 2.3.3: chạy ĐÚNG mã của web – model/receipt-core.js là bản sao byte-đúng của giaoviec/receipt-core.js (tools/sync-models.mjs --check).
// Mỗi lượt ghi nhận: kết quả, mã Firebase của từng lần thử, kết quả xác minh bằng dữ liệu được phép đọc, trạng thái trước / sau.
// KHÔNG bỏ kiểm tra permission-denied: từ chối nào không giải thích được bằng dữ liệu ('rules-khong-giai-thich') → ca thất bại.
// M1–M4 giữ mã và tên ca của bộ gốc (so theo mã); M5–M10 là ca mới GĐ 2.3.3.
import { EMU } from './lib/emu-host.mjs';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocFromServer, setDoc, updateDoc, runTransaction, collection, getDocs, serverTimestamp, Timestamp, disableNetwork, enableNetwork } from './lib/firestore-dau.mjs';   // GĐ 2.3.4.1: ghi kèm dấu thay đổi máy chủ _u như mã web
import { receiptCore, RCV_DEFAULTS } from './model/receipt-core.js';
import { capCheck } from './model/perm-model.js';
let env;
const U = Array.from({ length: 10 }, (_, i) => 'k' + i);          // 10 người có quyền xác nhận thực nhận (hồ sơ Kế toán)
const PROJ = { p0: { name: 'CT', team: { pm: 'b1' }, memberUids: ['b1'] } };
const mkPO = (id, items) => ({ id, code: id.toUpperCase(), form: { data: { projectId: 'p0', nhanhang: 'Giao thẳng công trình', items } } });
const PO = mkPO('po', [{ ten: 'Ống', sl: 30, gia: 10 }, { ten: 'Van', sl: 5, gia: 10 }]);
async function seed(extra) {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => { const db = ctx.firestore(), S = (p, d) => setDoc(doc(db, ...p.split('/')), d);
    for (const u of U) await S('users/' + u, { name: u, profile: 'kt', grants: {}, active: true });
    for (const u of ['b1', 'b2', 'b3', 'b4', 'b5']) await S('users/' + u, { name: u, profile: 'bgd', grants: {}, active: true });
    await S('users/kh', { name: 'kh', profile: 'kho', grants: {}, active: true });
    await S('projects/p0', PROJ.p0);
    await S('tasks/po', { kind: 'form', formType: 'mua', memberUids: ['b1'], completedAt: 1, form: { total: 1000, data: PO.form.data } });
    await S('po_over/ov', { poId: 'po', line: 1, qty: 2, reason: 'hao hụt', status: 'pending', by: 'kh', at: 1 });
    if (extra) await extra(db, S);
  });
}
const DB = u => env.authenticatedContext(u).firestore();
// Bộ lõi web cho một người dùng (giống app.js: canRecv / canApprove theo perm-model, đọc xác minh từ máy chủ)
function coreFor(u, o = {}) {
  return receiptCore({ db: o.db || DB(u), doc, getDoc, getDocServer: getDocFromServer, runTransaction, updateDoc, setDoc, serverTimestamp, uid: () => u,
    ordOf: (po, i) => po.form.data.items[i].sl, nameOf: (po, i) => po.form.data.items[i].ten, maxRetry: RCV_DEFAULTS.maxRetry,   // GĐ 2.3.4: đồng bộ với web (trước: 10 ≠ web 5)
    ...(o.txTimeoutMs ? { txTimeoutMs: o.txTimeoutMs, readTimeoutMs: o.readTimeoutMs } : {}), ...(o.runTransaction ? { runTransaction: o.runTransaction } : {}),
    canRecv: (ud, mode, pid) => mode === 'site' ? capCheck(ud, 'fin.actual.confirm', PROJ[pid], u) || capCheck(ud, 'fin.actual.edit', PROJ[pid], u) : capCheck(ud, 'kho.op', null, u),
    canApprove: ud => capCheck(ud, 'fin.estimate.approve', null, u) });
}
// Một lượt nhận như trên web: tạo phiếu → ghi từng dòng (giao dịch) → đóng phiếu; lỗi được phân loại + xác minh trong lõi
async function receive(u, rid, i, q, po = PO) {
  const C = coreFor(u), plan = [{ i, qty: q, price: 10 }], trace = [];
  const hdr = await C.create(po, rid, plan, { mode: 'site', pid: 'p0' });
  try { await C.run(po, rid, hdr, { trace }); return { trace }; } catch (e) { e.trace = trace; throw e; }
}
const outcome = r => r.status === 'fulfilled' ? 'ok' : r.reason && r.reason.rcv ? r.reason.code : 'khac:' + String((r.reason && (r.reason.code || r.reason.message)) || r.reason).slice(0, 80);
function tally(t, r, label) {
  const k = {}; r.forEach(x => { const w = outcome(x); k[w] = (k[w] || 0) + 1; });
  t.diagnostic(`${label || ''} Kết quả từng lượt: ` + JSON.stringify(k));
  r.forEach((x, i) => { const tr = (x.value || x.reason || {}).trace || [];
    t.diagnostic(`  lượt ${i}: ${outcome(x)} · thử ${tr.length} lần · ` + JSON.stringify(tr.map(s => s.r || [s.fb, s.verify || s.code, s.seen && s.seen.tr ? `rcv=${s.seen.tr.rcv}/ord=${s.seen.tr.ord}+${s.seen.tr.extra}` : s.seen && s.seen.over ? 'over=' + s.seen.over.status : ''].filter(Boolean).join(':')))); });
  return k;
}
const BAD = k => Object.keys(k).filter(x => x.startsWith('khac') || ['rules-khong-giai-thich', 'khong-xac-minh', 'mat-quyen', 'mat-mang', 'dong-da-ghi-khac'].includes(x));
const trSnap = async (db, po, i) => { const s = await getDoc(doc(db, 'po_track', po, 'lines', String(i))); return s.exists() ? s.data() : null; };
// Đối soát một phiếu: đầu phiếu ↔ dòng ↔ bút toán (đọc bằng BGĐ – quyền xem tài chính toàn bộ)
async function reconRcv(db, rid, wantStatus) {
  const h = (await getDoc(doc(db, 'receipts', rid))).data(), ls = (await getDocs(collection(db, 'receipts', rid, 'lines'))).docs;
  let tot = 0; for (const l of ls) { const d = l.data(), en = await getDoc(doc(db, 'project_costs', 'p0', 'entries', `rcv_${rid}_${l.id}`));
    assert.ok(en.exists(), `thiếu bút toán ${rid}/${l.id}`); assert.equal(en.data().amount, d.qty * d.price, `tiền bút toán ${rid}/${l.id}`); tot += d.qty * d.price; }
  for (const p of h.plan) if (!ls.some(l => +l.id === p.i)) assert.ok(!(await getDoc(doc(db, 'project_costs', 'p0', 'entries', `rcv_${rid}_${p.i}`))).exists(), `bút toán không có dòng ${rid}/${p.i}`);
  assert.equal(h.nDone, ls.length, `nDone ${rid}`); assert.equal(h.totDone, tot, `totDone ${rid}`);
  if (wantStatus) assert.equal(h.status, wantStatus, `trạng thái ${rid}`);
  if (h.status === 'xong') assert.equal(h.nDone, h.plan.length); if (h.status === 'huy') assert.equal(h.nDone, 0);
  if (h.status === 'mot-phan') assert.ok(h.nDone > 0 && h.nDone < h.plan.length);
  return h;
}
before(async () => { env = await initializeTestEnvironment({ projectId: process.env.TEST_PROJECT || 'demo-arcotek', firestore: { rules: readFileSync('firestore.rules', 'utf8'), ...EMU() } }); });
after(async () => { await env.cleanup(); });

test('M1 10 người cùng nhận 5 đơn vị trên dòng đặt 30 → tối đa 6 thành công, lũy kế = 5 × số thành công, đúng từng dòng phiếu + bút toán', async t => {
  await seed(); const db = DB('b1'); t.diagnostic('trước: ' + JSON.stringify(await trSnap(db, 'po', 0)));
  const r = await Promise.allSettled(U.map((u, k) => receive(u, 'r' + k, 0, 5))), k = tally(t, r, 'M1');
  assert.deepEqual(BAD(k), [], 'lượt bị từ chối không giải thích được / lý do lạ: ' + JSON.stringify(k));
  const okN = k.ok || 0, het = k['het-so-luong'] || 0, xd = k['xung-dot'] || 0; assert.equal(okN + het + xd, 10, JSON.stringify(k));
  if (!xd) { assert.equal(okN, 6, 'đủ 30 thì phải đúng 6 lượt thành công'); assert.equal(het, 4); }
  const t0 = await trSnap(db, 'po', 0); t.diagnostic('sau: ' + JSON.stringify(t0)); assert.equal(t0.rcv, 5 * okN, 'lũy kế');
  for (let i = 0; i < U.length; i++) { const w = outcome(r[i]); await reconRcv(db, 'r' + i, w === 'ok' ? 'xong' : w === 'het-so-luong' ? 'huy' : 'dang-ghi'); }
});
test('M2 5 BGĐ cùng duyệt 1 đề nghị nhận vượt → chỉ 1 lần cộng extra', async t => {
  await seed(); const B = ['b1', 'b2', 'b3', 'b4', 'b5'], db = DB('b1'), ov = { id: 'ov', ...(await getDoc(doc(db, 'po_over', 'ov'))).data() };
  t.diagnostic('trước: over=' + ov.status + ' tr=' + JSON.stringify(await trSnap(db, 'po', 1)));
  const r = await Promise.allSettled(B.map(u => { const trace = []; return coreFor(u).decideOver(ov, true, '', PO, trace).then(() => ({ trace }), e => { e.trace = trace; throw e; }); }));
  const k = tally(t, r, 'M2'), tr = await trSnap(db, 'po', 1), o2 = (await getDoc(doc(db, 'po_over', 'ov'))).data();
  t.diagnostic('sau: over=' + o2.status + ' aBy=' + o2.aBy + ' tr=' + JSON.stringify(tr));
  assert.deepEqual(BAD(k), [], JSON.stringify(k)); assert.equal(k.ok, 1, 'số lần duyệt thành công');
  assert.equal((k['da-xu-ly'] || 0) + (k['xung-dot'] || 0), 4, 'các lượt còn lại phải là "người khác đã duyệt" (hoặc xung đột)');
  assert.ok(tr, 'không có dòng lũy kế'); assert.equal(tr.extra, 2); assert.equal(tr.ord, 5); assert.equal(o2.status, 'approved');
  assert.equal(r[B.indexOf(o2.aBy)].status, 'fulfilled', 'người ghi aBy không phải giao dịch thành công');
});
test('M3 20 lượt nhận xen kẽ 2 dòng bởi 10 người → lũy kế mỗi dòng = tổng các lượt thành công, ≤ SL đặt, đúng từng bút toán', async t => {
  await seed(); const db = DB('b1'), jobs = []; for (let j = 0; j < 20; j++) jobs.push(receive(U[j % 10], 'x' + j, j % 2, j % 2 ? 1 : 3));
  const r = await Promise.allSettled(jobs), k = tally(t, r, 'M3'); assert.deepEqual(BAD(k), [], JSON.stringify(k));
  for (const i of [0, 1]) { const mine = r.filter((_, j) => j % 2 === i).map(outcome), ok = mine.filter(x => x === 'ok').length, het = mine.filter(x => x === 'het-so-luong').length, xd = mine.filter(x => x === 'xung-dot').length;
    t.diagnostic(`dòng ${i}: ok ${ok}, hết SL ${het}, xung đột ${xd}`);
    if (!xd) assert.equal(ok, i ? 5 : 10, `dòng ${i}: số lượt thành công`);
    const tr = await trSnap(db, 'po', i); assert.ok(tr, 'thiếu dòng lũy kế ' + i); assert.equal(tr.ord, i ? 5 : 30); assert.equal(tr.rcv, ok * (i ? 1 : 3), 'lũy kế dòng ' + i); assert.ok(tr.rcv <= tr.ord + tr.extra); }
  for (let j = 0; j < 20; j++) { const w = outcome(r[j]); await reconRcv(db, 'x' + j, w === 'ok' ? 'xong' : w === 'het-so-luong' ? 'huy' : 'dang-ghi'); }
});
test('M4 Mất kết nối giữa phiếu 5 dòng → "tải lại trang" (phiên mới) đọc phiếu, ghi tiếp dòng còn thiếu, không trùng, đánh dấu xong', async t => {
  const P5 = mkPO('po5', [0, 1, 2, 3, 4].map(i => ({ ten: 'V' + i, sl: 10, gia: 10 })));
  await seed(async (db, S) => S('tasks/po5', { kind: 'form', formType: 'mua', memberUids: ['b1'], completedAt: 1, form: { total: 500, data: P5.form.data } }));
  const plan = [0, 1, 2, 3, 4].map(i => ({ i, qty: 4, price: 10 })), A = coreFor('k0');
  const hdr = await A.create(P5, 'rr', plan, { mode: 'site', pid: 'p0' });
  await A.lineSafe(P5, 'rr', hdr, plan[0]); await A.lineSafe(P5, 'rr', hdr, plan[1]);          // ... mất kết nối sau 2 dòng
  const B = coreFor('k0');                                                                         // tải lại trang: phiên Firestore mới
  const h = (await getDoc(doc(DB('k0'), 'receipts', 'rr'))).data(); assert.equal(h.status, 'dang-ghi'); assert.equal(h.nDone, 2);
  const trace = []; await B.run(P5, 'rr', h, { trace }); assert.deepEqual(trace.map(x => x.r), ['skip', 'skip', 'ok', 'ok', 'ok']);
  const db = DB('b1'); await reconRcv(db, 'rr', 'xong');
  for (const i of [0, 1, 2, 3, 4]) assert.equal((await trSnap(db, 'po5', i)).rcv, 4);
  // GĐ 2.3.4: MỘT thực thể Firestore cho cả giao dịch và tham chiếu (bản 2.3.3 dùng 2 thực thể → lỗi khác loại vẫn "đạt"); khẳng định ĐÚNG permission-denied
  const replayDb = DB('k0');
  await assert.rejects(runTransaction(replayDb, async tx => { const tr = doc(replayDb, 'po_track', 'po5', 'lines', '0'), c = (await tx.get(tr)).data(); tx.update(tr, { rcv: c.rcv + 4, last: 'rr_0', at: 4 }); }),
    e => e.code === 'permission-denied', 'phát lại dòng 0 phải bị Rules từ chối (permission-denied)');
  t.diagnostic('Phiên 1 ghi dòng 0–1; phiên 2 bỏ qua 0–1, ghi 2–4; phát lại bị chặn');
});
// ---------------- GĐ 2.3.3 – ca mới ----------------
test('M5 Phiếu bị từ chối ngay dòng đầu (hết số lượng) → tự HỦY có lý do, giữ lịch sử, không còn phiếu rỗng "đang ghi"', async t => {
  await seed(async (db, S) => S('po_track/po/lines/1', { ord: 5, rcv: 5, extra: 0, last: 'seed_1', at: 1 }));
  await assert.rejects(receive('k0', 'e1', 1, 1), e => e.code === 'het-so-luong' && e.closed === 'huy');
  const h = await reconRcv(DB('b1'), 'e1', 'huy'); assert.match(h.closeReason, /het-so-luong/); assert.equal(h.closedBy, 'k0');
  await assert.rejects(updateDoc(doc(DB('k0'), 'receipts', 'e1'), { status: 'dang-ghi' }), 'mở lại phiếu đã hủy');
  t.diagnostic('phiếu e1: ' + JSON.stringify({ status: h.status, nDone: h.nDone, closeReason: h.closeReason }));
});
test('M6 Phiếu nhận MỘT PHẦN: dừng ở dòng vượt → còn "đang ghi"; người lập đóng "một phần" có lý do; không được đánh dấu xong / hủy; không khai sai tiến độ', async t => {
  await seed(async (db, S) => S('po_track/po/lines/1', { ord: 5, rcv: 4, extra: 0, last: 'seed_1', at: 1 }));
  const C = coreFor('k0'), plan = [{ i: 0, qty: 3, price: 10 }, { i: 1, qty: 3, price: 10 }], hdr = await C.create(PO, 'pp', plan, { mode: 'site', pid: 'p0' });
  await assert.rejects(C.run(PO, 'pp', hdr), e => e.code === 'het-so-luong' && e.done === 1 && e.closed === null);
  const k0 = DB('k0'), ref = doc(k0, 'receipts', 'pp');
  await assert.rejects(C.close('pp', 'xong', '', { nLines: 2 }), 'đánh dấu xong khi mới có 1/2 dòng');
  await assert.rejects(C.close('pp', 'huy', 'hủy dù đã có dòng'), 'hủy phiếu đã có dòng');
  await assert.rejects(updateDoc(ref, { nDone: 2, totDone: 60, lastLine: 1, lastAt: 1 }), 'khai tiến độ không có dòng');
  await assert.rejects(C.close('pp', 'mot-phan', 'x'), 'đóng một phần thiếu lý do');
  await C.close('pp', 'mot-phan', 'NCC giao thiếu, phần còn lại hủy');
  const h = await reconRcv(DB('b1'), 'pp', 'mot-phan'); assert.equal(h.nDone, 1); assert.equal(h.totDone, 30);
  await assert.rejects(C.lineSafe(PO, 'pp', hdr, { i: 1, qty: 1, price: 10 }), e => e.code === 'phieu-da-dong');
});
test('M7 Hai phiên CÙNG người lập cùng "Tiếp tục ghi" một phiếu dở + người khác thử tiếp tục → không trùng, đủ dòng, người khác bị chặn', async t => {
  const P6 = mkPO('po6', [0, 1, 2, 3, 4, 5].map(i => ({ ten: 'V' + i, sl: 10, gia: 10 })));
  await seed(async (db, S) => S('tasks/po6', { kind: 'form', formType: 'mua', memberUids: ['b1'], completedAt: 1, form: { total: 600, data: P6.form.data } }));
  const plan = [0, 1, 2, 3, 4, 5].map(i => ({ i, qty: 2, price: 10 + i })), A = coreFor('k2'), hdr = await A.create(P6, 'tw', plan, { mode: 'site', pid: 'p0' });
  await A.lineSafe(P6, 'tw', hdr, plan[0]); await A.lineSafe(P6, 'tw', hdr, plan[1]);
  const other = coreFor('k3'); await assert.rejects(other.run(P6, 'tw', hdr), e => e.code === 'khong-phai-nguoi-lap');
  const tA = [], tB = [], r = await Promise.allSettled([coreFor('k2').run(P6, 'tw', hdr, { trace: tA }), coreFor('k2').run(P6, 'tw', hdr, { trace: tB })]);
  t.diagnostic('phiên A: ' + JSON.stringify(tA.map(x => x.r || x.verify || x.code)) + ' · phiên B: ' + JSON.stringify(tB.map(x => x.r || x.verify || x.code)));
  assert.deepEqual(r.map(x => x.status), ['fulfilled', 'fulfilled'], JSON.stringify(r.map(outcome)));
  const db = DB('b1'); await reconRcv(db, 'tw', 'xong'); for (const p of plan) assert.equal((await trSnap(db, 'po6', p.i)).rcv, 2, 'lũy kế dòng ' + p.i);
});
test('M8 Thu hồi quyền giữa chừng → "mất quyền", không ghi thêm; phiếu giữ "đang ghi"; BGĐ chỉ đóng được phiếu quá 24 giờ, khớp tiến độ', async t => {
  const P5 = mkPO('po5', [0, 1, 2, 3, 4].map(i => ({ ten: 'V' + i, sl: 10, gia: 10 })));
  const old = Timestamp.fromMillis(Date.now() - 25 * 3600e3);
  await seed(async (db, S) => { await S('tasks/po5', { kind: 'form', formType: 'mua', memberUids: ['b1'], completedAt: 1, form: { total: 500, data: P5.form.data } });
    await S('receipts/rs', { poId: 'po5', mode: 'site', projectId: 'p0', by: 'k5', status: 'dang-ghi', plan: [0, 1, 2].map(i => ({ i, qty: 1, price: 10 })), nDone: 1, totDone: 10, lastLine: 0, ts: old, at: 1 });
    await S('receipts/rs/lines/0', { qty: 1, price: 10, at: 1 }); await S('po_track/po5/lines/0', { ord: 10, rcv: 1, extra: 0, last: 'rs_0', at: 1 });
    await S('project_costs/p0/entries/rcv_rs_0', { kind: 'actual', cat: 'vt', amount: 10, by: 'k5', confirmed: true }); });
  const plan = [0, 1, 2, 3, 4].map(i => ({ i, qty: 1, price: 10 })), C = coreFor('k4'), hdr = await C.create(P5, 'rv', plan, { mode: 'site', pid: 'p0' });
  await C.lineSafe(P5, 'rv', hdr, plan[0]); await C.lineSafe(P5, 'rv', hdr, plan[1]);
  await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), 'users', 'k4'), { active: false }));      // quản trị khóa tài khoản
  const trace = []; await assert.rejects(C.run(P5, 'rv', hdr, { trace }), e => e.code === 'mat-quyen'); t.diagnostic('rv: ' + JSON.stringify(trace.map(x => x.r || [x.fb, x.verify || x.code].join(':'))));
  const db = DB('b1'); await reconRcv(db, 'rv', 'dang-ghi'); assert.equal((await trSnap(db, 'po5', 2)), null, 'dòng 2 không được ghi sau khi khóa');
  await assert.rejects(coreFor('b1').close('rv', 'mot-phan', 'đóng phiếu của người bị khóa'), 'BGĐ đóng phiếu chưa quá 24 giờ');
  await assert.rejects(coreFor('b1').close('rs', 'xong', '', { nLines: 3 }), 'BGĐ đánh dấu xong khi mới 1/3 dòng');
  await coreFor('b1').close('rs', 'mot-phan', 'Người lập nghỉ việc, đóng phần đã nhận');
  await reconRcv(db, 'rs', 'mot-phan');
  await assert.rejects(coreFor('k2').close('rs', 'huy', 'kế toán khác đóng phiếu'), 'người khác (không phải BGĐ, không phải người lập) đóng phiếu');
});
test('M9 Mất mạng thật (tắt kết nối SDK) giữa phiếu → "mất mạng", không ghi sai; bật lại → "Tiếp tục ghi" đủ dòng', async t => {
  const P4 = mkPO('po4', [0, 1, 2, 3].map(i => ({ ten: 'V' + i, sl: 10, gia: 10 })));
  await seed(async (db, S) => S('tasks/po4', { kind: 'form', formType: 'mua', memberUids: ['b1'], completedAt: 1, form: { total: 400, data: P4.form.data } }));
  const A = DB('k1'), C = coreFor('k1', { db: A }), plan = [0, 1, 2, 3].map(i => ({ i, qty: 3, price: 7 })), hdr = await C.create(P4, 'nw', plan, { mode: 'site', pid: 'p0' });
  await C.lineSafe(P4, 'nw', hdr, plan[0]); await C.lineSafe(P4, 'nw', hdr, plan[1]);
  await disableNetwork(A);
  await assert.rejects(C.run(P4, 'nw', hdr), e => e.code === 'mat-mang');
  const db = DB('b1'); await reconRcv(db, 'nw', 'dang-ghi');
  await enableNetwork(A); const trace = []; await C.run(P4, 'nw', hdr, { trace });
  assert.deepEqual(trace.filter(x => x.r).map(x => x.r), ['skip', 'skip', 'ok', 'ok']); await reconRcv(db, 'nw', 'xong');
  for (const i of [0, 1, 2, 3]) assert.equal((await trSnap(db, 'po4', i)).rcv, 3);
});
test('M10 Chống ghi trùng khi thử lại: dòng đã ghi (máy khách tưởng lỗi) → thử lại = bỏ qua; ghi lại khác số lượng → báo lệch, không ghi', async t => {
  await seed(); const C = coreFor('k6'), plan = [{ i: 0, qty: 2, price: 10 }], hdr = await C.create(PO, 'dd', plan, { mode: 'site', pid: 'p0' });
  assert.equal(await C.applyLine(PO, 'dd', hdr, plan[0]), 'ok');
  assert.equal(await C.lineSafe(PO, 'dd', hdr, plan[0]), 'skip');
  await assert.rejects(C.lineSafe(PO, 'dd', hdr, { i: 0, qty: 3, price: 10 }), e => e.code === 'dong-da-ghi-khac');
  const db = DB('b1'), h = await reconRcv(db, 'dd', 'dang-ghi'); assert.equal(h.nDone, 1); assert.equal((await trSnap(db, 'po', 0)).rcv, 2);
  await C.close('dd', 'xong', '', { nLines: 1 }); await reconRcv(db, 'dd', 'xong');
});
