// GĐ 2.3.4 – KẾT NỐI / MẤT PHẢN HỒI / THU HỒI QUYỀN trên Firestore Emulator thật (project demo-*). Phép thử MỚI – đếm RIÊNG, không gộp 987 phép thử cũ.
// Chạy ĐÚNG model/receipt-core.js (bản sao byte-đúng của mã web). Thời hạn rút ngắn cho bộ thử (ghi rõ); maxRetry = RCV_DEFAULTS (như web).
// Sau MỖI kịch bản đối soát: đầu phiếu, số dòng, SL từng dòng, tổng tiền, lũy kế PO, bút toán, trạng thái, D-10, D-11.
import { EMU } from './lib/emu-host.mjs';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { query, where, doc, getDoc, getDocFromServer, setDoc, updateDoc, runTransaction, collection, getDocs, serverTimestamp, disableNetwork, enableNetwork } from './lib/firestore-dau.mjs';   // GĐ 2.3.4.1: ghi kèm dấu thay đổi máy chủ _u như mã web
import { receiptCore, RCV_DEFAULTS } from './model/receipt-core.js';
import { capCheck } from './model/perm-model.js';
let env; const TX_MS = 4000, RD_MS = 3000;
const PROJ = { p0: { name: 'CT', team: { pm: 'b1' }, memberUids: ['b1'] } };
const P4 = { id: 'po4', code: 'PO4', form: { data: { projectId: 'p0', nhanhang: 'Giao thẳng công trình', items: [0, 1, 2, 3].map(i => ({ ten: 'V' + i, sl: 10, gia: 10 })) } } };
const plan = [0, 1, 2, 3].map(i => ({ i, qty: 3, price: 7 }));
async function seed() {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => { const db = ctx.firestore(), S = (p, d) => setDoc(doc(db, ...p.split('/')), d);
    for (const u of ['k1', 'k2']) await S('users/' + u, { name: u, profile: 'kt', grants: {}, active: true });
    for (const u of ['b1', 'b2']) await S('users/' + u, { name: u, profile: 'bgd', grants: {}, active: true });
    await S('projects/p0', PROJ.p0); await S('tasks/po4', { kind: 'form', formType: 'mua', memberUids: ['b1'], completedAt: 1, form: { total: 400, data: P4.form.data } });
    await S('po_over/ov', { poId: 'po4', line: 1, qty: 2, reason: 'hao hụt', status: 'pending', by: 'k1', at: 1 }); });
}
const DB = u => env.authenticatedContext(u).firestore();
const core = (u, db, o = {}) => receiptCore({ db, doc, getDoc, getDocServer: getDocFromServer, runTransaction: o.runTransaction || runTransaction, updateDoc, setDoc, serverTimestamp, uid: () => u,
  ordOf: (po, i) => po.form.data.items[i].sl, nameOf: (po, i) => po.form.data.items[i].ten, maxRetry: RCV_DEFAULTS.maxRetry, txTimeoutMs: TX_MS, readTimeoutMs: RD_MS,
  canRecv: (ud, mode, pid) => capCheck(ud, 'fin.actual.confirm', PROJ[pid], u) || capCheck(ud, 'fin.actual.edit', PROJ[pid], u), canApprove: ud => capCheck(ud, 'fin.estimate.approve', null, u) });
const never = () => new Promise(() => {});
async function recon(rid, want) {
  const db = DB('b1'), h = (await getDoc(doc(db, 'receipts', rid))).data(), ls = (await getDocs(collection(db, 'receipts', rid, 'lines'))).docs; let tot = 0;
  for (const l of ls) { const d = l.data(), en = await getDoc(doc(db, 'project_costs', 'p0', 'entries', `rcv_${rid}_${l.id}`)); assert.ok(en.exists(), 'thiếu bút toán ' + l.id);
    assert.equal(en.data().amount, d.qty * d.price); assert.equal(d.qty, h.plan.find(p => p.i === +l.id).qty, 'SL dòng'); tot += d.qty * d.price; }
  assert.equal(h.nDone, ls.length, 'D-10 nDone'); assert.equal(h.totDone, tot, 'D-10 totDone'); if (want) assert.equal(h.status, want, 'trạng thái');
  // GĐ 2.3.4.1 (K.patch): truy vấn ĐÚNG phạm vi như ứng dụng (mode + projectId + poId) – Rules không cho liệt kê toàn bộ receipts
  const all = (await getDocs(query(collection(db, 'receipts'), where('mode', '==', 'site'), where('projectId', '==', 'p0'), where('poId', '==', 'po4')))).docs;
  for (const p of h.plan) { let sum = 0; for (const r of all) { const l = await getDoc(doc(db, 'receipts', r.id, 'lines', String(p.i))); if (l.exists()) sum += l.data().qty; }
    const tr = await getDoc(doc(db, 'po_track', 'po4', 'lines', String(p.i))); assert.equal(tr.exists() ? tr.data().rcv : 0, sum, 'D-11 lũy kế dòng ' + p.i); }
  return h;
}
before(async () => { env = await initializeTestEnvironment({ projectId: process.env.TEST_PROJECT || 'demo-arcotek-ketnoi', firestore: { rules: readFileSync('firestore.rules', 'utf8'), ...EMU() } }); });
after(async () => { await env.cleanup(); });

test('K01 Mất mạng TRƯỚC khi lập phiếu → "mất mạng" trong thời hạn, không có phiếu', async () => { await seed(); const A = DB('k1'); await disableNetwork(A);
  const t0 = Date.now(); await assert.rejects(core('k1', A).create(P4, 'k01', plan, { mode: 'site', pid: 'p0' }), e => e.code === 'mat-mang'); assert.ok(Date.now() - t0 < RD_MS + 1000);
  // GĐ 2.3.4.1 (K.patch): kiểm SỰ VẮNG MẶT bằng ngữ cảnh đặc quyền của Emulator (Rules không cho đọc phiếu chưa tồn tại); thao tác nghiệp vụ vẫn bằng SDK người dùng
  await enableNetwork(A); let exists; await env.withSecurityRulesDisabled(async ctx => { exists = (await getDoc(doc(ctx.firestore(), 'receipts', 'k01'))).exists(); }); assert.equal(exists, false, 'phiếu tự tạo khi có mạng lại'); });
test('K02 Mất mạng GIỮA phiếu → "mất mạng" NHANH (không treo như M9 cũ), đối soát; có mạng → tiếp tục đủ dòng', async () => { await seed(); const A = DB('k1'), C = core('k1', A);
  const h = await C.create(P4, 'k02', plan, { mode: 'site', pid: 'p0' }); await C.lineSafe(P4, 'k02', h, plan[0]); await C.lineSafe(P4, 'k02', h, plan[1]); await disableNetwork(A);
  const t0 = Date.now(); await assert.rejects(C.run(P4, 'k02', h), e => e.code === 'mat-mang'); assert.ok(Date.now() - t0 < RD_MS + 1000, 'chậm ' + (Date.now() - t0)); await recon('k02', 'dang-ghi');
  await enableNetwork(A); const tr = []; await C.run(P4, 'k02', h, { trace: tr }); assert.deepEqual(tr.filter(x => x.r).map(x => x.r), ['skip', 'skip', 'ok', 'ok']); await recon('k02', 'xong'); });
test('K03 Máy chủ ĐÃ GHI nhưng MẤT PHẢN HỒI (giao dịch thật đã commit, lời gọi treo) → xác minh "đã ghi", không ghi lại, phiếu xong', async () => { await seed(); const A = DB('k1');
  let n = 0; const rt = async (db, fn) => { const r = await runTransaction(db, fn); if (r === 'ok' && ++n === 2) return never(); return r; };
  const C = core('k1', A, { runTransaction: rt }), h = await C.create(P4, 'k03', plan, { mode: 'site', pid: 'p0' }), tr = []; await C.run(P4, 'k03', h, { trace: tr });
  assert.ok(tr.some(x => x.note === 'da-ghi-mat-phan-hoi'), JSON.stringify(tr)); await recon('k03', 'xong'); });
test('K04 Giao dịch TREO trước khi gửi (chưa commit) → "chưa xác định", không tự ghi lại; bấm lại → "đang xử lý"; giao dịch cũ chạy tiếp → không ghi; tiếp tục đủ dòng', async () => { await seed(); const A = DB('k1');
  let release; const gate = new Promise(r => { release = r; }); let n = 0;
  const rt = (db, fn) => runTransaction(db, async tx => { const wrap = { get: async ref => { if (ref.path.endsWith('/lines/1') && ++n === 1) await gate; return tx.get(ref); }, set: (...a) => tx.set(...a), update: (...a) => tx.update(...a) }; return fn(wrap); });
  const C = core('k1', A, { runTransaction: rt }), h = await C.create(P4, 'k04', plan, { mode: 'site', pid: 'p0' });
  await assert.rejects(C.run(P4, 'k04', h), e => e.code === 'chua-xac-dinh'); await assert.rejects(C.run(P4, 'k04', h), e => e.code === 'dang-xu-ly');
  release(); await new Promise(r => setTimeout(r, 500)); const h1 = await recon('k04', 'dang-ghi'); assert.equal(h1.nDone, 1, 'giao dịch cũ đã bị hủy vẫn ghi');
  await C.run(P4, 'k04', h); await recon('k04', 'xong'); });
test('K05 Thu hồi quyền GIỮA giao dịch → "mất quyền" (không phải mất mạng), không ghi thêm; mạng tắt thì là "mất mạng" (không nhầm sang mất quyền)', async () => { await seed(); const A = DB('k1');
  let n = 0; const rt = (db, fn) => runTransaction(db, async tx => { const r = await fn(tx); if (++n === 2) await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), 'users', 'k1'), { active: false })); return r; });
  const C = core('k1', A, { runTransaction: rt }), h = await C.create(P4, 'k05', plan, { mode: 'site', pid: 'p0' }); await assert.rejects(C.run(P4, 'k05', h), e => e.code === 'mat-quyen'); await recon('k05', 'dang-ghi');
  await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), 'users', 'k1'), { active: true })); await disableNetwork(A); await assert.rejects(core('k1', A).run(P4, 'k05', h), e => e.code === 'mat-mang'); await enableNetwork(A); });
test('K06 Duyệt nhận vượt: commit xong nhưng mất phản hồi → xác minh "chính mình đã duyệt" = thành công; BGĐ thứ hai → "đã xử lý"; extra cộng 1 lần', async () => { await seed();
  let n = 0; const rt = async (db, fn) => { const r = await runTransaction(db, fn); if (++n === 1) return never(); return r; }; const tr = [], ov = { id: 'ov', poId: 'po4', line: 1, qty: 2 };
  assert.equal(await core('b1', DB('b1'), { runTransaction: rt }).decideOver(ov, true, '', P4, tr), 'ok'); assert.ok(tr.some(x => x.note === 'da-ghi-mat-phan-hoi'), JSON.stringify(tr));
  await assert.rejects(core('b2', DB('b2')).decideOver(ov, true, '', P4), e => e.code === 'da-xu-ly'); assert.equal((await getDoc(doc(DB('b1'), 'po_track', 'po4', 'lines', '1'))).data().extra, 2); });
test('K07 ĐÓNG TRÌNH DUYỆT giữa phiếu (terminate thực thể) → đăng nhập lại (thực thể mới) tiếp tục, không trùng', async () => { await seed(); const A = DB('k1'), C = core('k1', A);
  const h = await C.create(P4, 'k07', plan, { mode: 'site', pid: 'p0' }); await C.lineSafe(P4, 'k07', h, plan[0]); const p = C.run(P4, 'k07', h).catch(e => e); await A.terminate(); await p;   // K.patch: terminate của chính thực thể (SDK compat)
  const B = DB('k1'); await core('k1', B).run(P4, 'k07', h); await recon('k07', 'xong'); });
test('K08 HAI NGƯỜI NHẬN + HAI THIẾT BỊ cùng người lập đồng thời (một thiết bị mất mạng giữa chừng) → không trùng, lũy kế đúng', async () => { await seed(); const A1 = DB('k1'), A2 = DB('k1'), B = DB('k2');
  const h1 = await core('k1', A1).create(P4, 'k08a', plan, { mode: 'site', pid: 'p0' }), h2 = await core('k2', B).create(P4, 'k08b', plan.map(l => ({ ...l, qty: 2 })), { mode: 'site', pid: 'p0' });
  setTimeout(() => disableNetwork(A1), 30); const r = await Promise.allSettled([core('k1', A1).run(P4, 'k08a', h1), core('k1', A2).run(P4, 'k08a', h1), core('k2', B).run(P4, 'k08b', h2)]); await enableNetwork(A1);
  assert.equal(r[1].status, 'fulfilled', 'thiết bị 2'); assert.equal(r[2].status, 'fulfilled', 'người nhận 2'); await recon('k08a', 'xong'); await recon('k08b', 'xong'); });
test('K09 ĐỐI CHỨNG phạm vi: người dùng KHÔNG thuộc công trình không đọc được phiếu ngoài phạm vi, kể cả truy vấn đúng phạm vi công trình', async () => { await seed();
  await env.withSecurityRulesDisabled(async ctx => setDoc(doc(ctx.firestore(), 'users', 'x9'), { name: 'x9', profile: 'tc', grants: {}, active: true }));
  const A = DB('k1'), C = core('k1', A), h = await C.create(P4, 'k09', plan, { mode: 'site', pid: 'p0' }); await C.lineSafe(P4, 'k09', h, plan[0]);
  await assert.rejects(getDoc(doc(DB('x9'), 'receipts', 'k09')), e => e.code === 'permission-denied');
  await assert.rejects(getDocs(query(collection(DB('x9'), 'receipts'), where('mode', '==', 'site'), where('projectId', '==', 'p0'), where('poId', '==', 'po4'))), e => e.code === 'permission-denied');
});
