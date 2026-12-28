// GĐ 2.3.4.1 – N100 CHIA PHIÊN để XUẤT ĐƯỢC BẰNG CHỨNG ĐỘ PHỦ (QA 2.3.4: nhóm chinh-n7 / N100 không xuất được HTML/JSON độ phủ kể cả heap 5.900 MiB).
// Ca N100 GỐC trong rules.test.mjs GIỮ NGUYÊN (kiểm chức năng, chạy trong nhóm riêng "chinh-nang"). Tệp này tách CÙNG kịch bản đơn mua 100 dòng thành 5 phiên,
// mỗi phiên 1 project Emulator riêng (bộ chạy đặt cỡ nhóm = 1 → mỗi phiên 1 báo cáo độ phủ nhỏ): trạng thái trước phiên được dựng bằng CHÍNH các thao tác của
// phiên trước nhưng chạy ở ngữ cảnh tắt Rules (không phát sinh đánh giá Rules), phiên hiện tại chạy bằng người dùng thật (Rules đánh giá đầy đủ).
// Phép thử MỚI của GĐ 2.3.4.1 – đếm RIÊNG.
import { EMU } from './lib/emu-host.mjs';
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, writeBatch, orderBy, startAt, endAt, limit, getCountFromServer, serverTimestamp, Timestamp } from './lib/firestore-dau.mjs';
const PROFILE = { u1: 'bgd', u10: 'sysadmin', u8: 'qlct', u4: 'tk', u6: 'hs', u3: 'tc', u7: 'kt', u9: 'kho' };
const ROLES = Object.keys(PROFILE);
let env;
// ---- chép NGUYÊN VĂN từ rules.test.mjs (seed, rcvHeader, rcvLine) để dữ liệu giống hệt ca N100 gốc ----
async function seed() {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore(), S = (p, d) => setDoc(doc(db, ...p.split('/')), d);
    for (const [uid, profile] of Object.entries(PROFILE)) await S('users/' + uid, { name: uid, profile, grants: {}, active: true });
    await S('users/ulock', { name: 'locked', profile: 'tc', grants: {}, active: false });
    await S('projects/p0', { name: 'CT 0', team: { pm: 'u8', lead: 'u3', design: ['u4'] }, memberUids: ['u8', 'u3', 'u4', 'u6', 'ulock'], extraUids: [] });
    await S('projects/p5', { name: 'CT 5', team: { pm: 'u1' }, memberUids: ['u1'], extraUids: [] });
    await S('project_fin/p0', { contracts: [{ total: 100 }] });
    await S('project_budget/p0', { base: { vt: 10 }, locked: { at: 1, by: 'u1' }, lines: {} });
    await S('project_budget/p5', { base: { vt: 10 }, lines: {} });
    await S('project_budget/p0/adjustments/a1', { lineId: 'vt', amount: 5, by: 'u8', status: 'pending', at: 1 });
    await S('stock_moves/mv1', { type: 'out', projectId: 'p0', byUid: 'u9', items: [] });
    await S('stock_move_costs/mv1', { lines: [], total: 50 });
    await S('project_costs/p0/entries/px_mv1', { kind: 'actual', cat: 'vt', amount: 50, by: 'u9', confirmed: true });
    await S('item_costs/i1', { qty: 1, value: 10, avg: 10 });
    await S('items/i1', { name: 'x', qty: 1 });
    await S('fin_tx/pay_f1', { type: 'payment', amount: 1, projectId: 'p0', by: 'u7' });
    await S('perm_audit/seed1', { target: 'u4', by: 'u1', at: 1 });
    await S('meta/costing', { method: 'avg' });
    await S('tasks/f1', { kind: 'form', formType: 'thanhtoan', memberUids: ['u3', 'u7'], completedAt: 1, form: { total: 1, data: { projectId: 'p0' } } });
    await S('tasks/t5', { title: 'việc p5', projectId: 'p5', memberUids: ['u1'], due: '2026-12-30' });
    // GĐ 2.3
    await S('tasks/t0', { title: 'việc p0', projectId: 'p0', memberUids: ['u8'], due: '2026-12-30' });
    // GĐ 2.3.2 – dữ liệu ĐỐI CHỨNG dùng chung cho Rules chính và Q1-R (cùng ID, cùng nội dung, cùng kỳ vọng)
    await S('tasks/vf1', { kind: 'form', formType: 'thanhtoan', memberUids: ['u3'], form: { total: 5000, data: {} } });
    await S('tasks/vn1', { kind: 'form', formType: 'nghi', memberUids: ['u3'], form: { total: 0, data: {} } });
    await S('tasks/vc1', { kind: 'form', formType: 'congtac', hasCost: true, memberUids: ['u3'], form: { total: 800, data: {} } });
    await S('tasks/vc0', { kind: 'form', formType: 'congtac', hasCost: false, memberUids: ['u3'], form: { total: 0, data: {} } });
    // GĐ 2.3.2 – số dư đầu kỳ
    const OBC = { cutoff: 1, items: { i1: { qty: 1, value: 10 } }, hash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', hashQty: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', status: 'cho-ky', createdBy: 'u7', at: 1 };
    await S('opening_balance/ob1', OBC); await S('opening_balance/ob2', OBC);
    await S('opening_balance/ob2/sign/kho', { uid: 'u9', hash: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', at: 2, evidenceSha: 'cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc' });
    await S('opening_balance/ob2/sign/ketoan', { uid: 'u7', hash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', at: 2, evidenceSha: 'dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd' });
    // GĐ 2.3.3 – đợt chốt sổ đang mở (cs1) để thử sửa / kết thúc
    await S('chot_so/cs1', { cutoff: 1, openFrom: 2, openUntil: 3, signers: { kho: 'u9', ketoan: 'u7', bgd: 'u1' }, maxItems: 10, status: 'mo', createdBy: 'u1', createdTs: Timestamp.now() });
    await S('tasks/fn1', { kind: 'form', formType: 'nghi', memberUids: ['u4'], form: { total: 0, data: {} } });
    await S('tasks/fct', { kind: 'form', formType: 'congtac', hasCost: true, memberUids: ['u6'], form: { total: 800, data: {} } });
    await S('tasks/f2', { kind: 'form', formType: 'thanhtoan', memberUids: ['u3', 'u7'], completedAt: 1, form: { total: 100, data: { projectId: 'p0', refpo: '', alloc: [{ projectId: 'p0', cat: 'nc', amount: 100, cum: 100 }] } } });
    await S('tasks/f3', { kind: 'form', formType: 'thanhtoan', memberUids: ['u3', 'u6'], steps: [{ status: 'pending' }], form: { total: 300, data: { projectId: 'p0', alloc: [{ projectId: 'p0', cat: 'nc', amount: 300, cum: 300 }] } } });
    await S('tasks/fpo', { kind: 'form', formType: 'mua', memberUids: ['u3', 'u1'], completedAt: 1, form: { total: 100, data: { projectId: 'p0', nhanhang: 'Giao thẳng công trình', items: [{ ten: 'ống', sl: 10, gia: 10 }] } } });
    // GĐ 2.3.1 – nhận hàng theo dòng
    await S('receipts/rOld', { poId: 'fpo', projectId: 'p0', mode: 'site', by: 'u7', status: 'xong', plan: [{ i: 0, qty: 2, price: 10 }], at: 1 });
    await S('receipts/rOld/lines/0', { qty: 2, price: 10, at: 1 });
    await S('po_track/fpo/lines/0', { ord: 10, rcv: 2, extra: 0, last: 'rOld_0', at: 1 });
    await S('po_over/ov1', { poId: 'fpo', line: 0, qty: 2, reason: 'hao hụt cắt ống', status: 'pending', by: 'u9', at: 1 });
    await S('tasks/fpk', { kind: 'form', formType: 'mua', memberUids: ['u9'], completedAt: 1, form: { total: 100, data: { nhanhang: 'Nhập kho', items: [{ ten: 'van', sl: 5, gia: 20 }] } } });
    await S('receipts/rK', { poId: 'fpk', mode: 'kho', by: 'u9', status: 'xong', plan: [{ i: 0, qty: 3 }], at: 1 });
    // GĐ 2.3.3 – vòng đời phiếu: rP (u7, 1/2 dòng, mới), rS (u7, 1/3 dòng, quá 24 giờ), rE (u7, 0 dòng, mới)
    const RP = (n, done, ts) => ({ poId: 'fpo', projectId: 'p0', mode: 'site', by: 'u7', status: 'dang-ghi', plan: Array.from({ length: n }, (_, i) => ({ i, qty: 1, price: 10 })), nDone: done, totDone: done * 10, ts, at: 1 });
    await S('receipts/rP', RP(2, 1, Timestamp.now())); await S('receipts/rP/lines/0', { qty: 1, price: 10, at: 1 });
    await S('receipts/rS', RP(3, 1, Timestamp.fromMillis(Date.now() - 25 * 3600e3))); await S('receipts/rS/lines/0', { qty: 1, price: 10, at: 1 });
    await S('receipts/rE', RP(2, 0, Timestamp.now()));
    await S('users/u8g', { name: 'u8g', profile: 'qlct', grants: { 'task.assignInternal': true }, active: true });
    await S('doc_links/fL', { refPo: 'fpo', note: 'liên kết ban đầu', by: 'u7', at: 1 });
    await S('chats/g1', { type: 'group', memberUids: ['u1', 'u3'], createdBy: 'u1' });
    await S('chats/g1/messages/m1', { uid: 'u1', text: 'chào', t: 1 });
    await S('tasks/tme', { title: 'việc của ulock', memberUids: ['ulock'] });
  });
}
const DB = uid => env.authenticatedContext(uid).firestore();
async function rcvHeader(db, u, rid, po, mode, pid, n = 1) { await setDoc(doc(db, 'receipts', rid), { poId: po, mode, ...(pid ? { projectId: pid } : {}), by: u, status: 'dang-ghi', plan: Array.from({ length: n }, (_, i) => ({ i, qty: 1, ...(mode === 'site' ? { price: 10 } : {}) })), nDone: 0, totDone: 0, ts: serverTimestamp(), at: 1 }); }
async function rcvLine(db, u, rid, po, mode, i, q, price, prev, makeHeader = true, pid = 'p0') {
  if (makeHeader) await rcvHeader(db, u, rid, po, mode, mode === 'site' ? pid : null);
  const h = (await getDoc(doc(db, 'receipts', rid))).data(), b = writeBatch(db);
  b.update(doc(db, 'receipts', rid), { nDone: h.nDone + 1, totDone: h.totDone + (mode === 'site' ? q * price : 0), lastLine: i, lastAt: 2 });
  b.set(doc(db, 'receipts', rid, 'lines', String(i)), mode === 'site' ? { qty: q, price, at: 2 } : { qty: q, at: 2 });
  if (prev === null) b.set(doc(db, 'po_track', po, 'lines', String(i)), { ord: 10, rcv: q, extra: 0, last: rid + '_' + i, at: 2 });
  else b.update(doc(db, 'po_track', po, 'lines', String(i)), { rcv: prev + q, last: rid + '_' + i, at: 2 });
  if (mode === 'site') b.set(doc(db, 'project_costs', pid, 'entries', 'rcv_' + rid + '_' + i), { kind: 'actual', cat: 'vt', amount: q * price, by: u, confirmed: true });
  return b.commit();
}
before(async () => { env = await initializeTestEnvironment({ projectId: process.env.TEST_PROJECT || 'demo-arcotek-n100', firestore: { rules: readFileSync('firestore.rules', 'utf8'), ...EMU() } }); });
after(async () => { await env.cleanup(); });
const n = 100, PO = 'fn100';
const P = [   // [mã, mô tả, hàm(db, kiemTra)] – db = người dùng u1 (Rules) hoặc ngữ cảnh tắt Rules (dựng trạng thái); ok/no = assertSucceeds/assertFails hoặc chạy thẳng
  ['P1', 'lần 1: đầu phiếu + dòng 0–49 nhận 4/10', async (db, ok) => { await ok(rcvHeader(db, 'u1', 'r1n100', PO, 'site', 'p0', n)); for (let i = 0; i < 50; i++) await ok(rcvLine(db, 'u1', 'r1n100', PO, 'site', i, 4, 10, null, false)); }],
  ['P2', 'lần 1: dòng 50–99 nhận 4/10', async (db, ok) => { for (let i = 50; i < n; i++) await ok(rcvLine(db, 'u1', 'r1n100', PO, 'site', i, 4, 10, null, false)); }],
  ['P3', 'lần 2: đầu phiếu + dòng 0–49 giao đủ 100% (+6)', async (db, ok) => { await ok(rcvHeader(db, 'u1', 'r2n100', PO, 'site', 'p0', n)); for (let i = 0; i < 50; i++) await ok(rcvLine(db, 'u1', 'r2n100', PO, 'site', i, 6, 10, 4, false)); }],
  ['P4', 'lần 2: dòng 50–99 giao đủ 100% (+6)', async (db, ok) => { for (let i = 50; i < n; i++) await ok(rcvLine(db, 'u1', 'r2n100', PO, 'site', i, 6, 10, 4, false)); }],
  ['P5', 'lần 3: nhận vượt dòng cuối → CHẶN, lũy kế giữ 10', async (db, ok, no) => { await ok(rcvHeader(db, 'u1', 'r3n100', PO, 'site', 'p0')); await no(rcvLine(db, 'u1', 'r3n100', PO, 'site', n - 1, 1, 10, 10, false)); }] ];
for (const [k, [code, label, fn]] of P.entries())
  test(`N100-${code} Đơn mua 100 dòng (chia phiên độ phủ) – ${label}`, async () => {
    await seed();
    await env.withSecurityRulesDisabled(async ctx => { const a = ctx.firestore(); await setDoc(doc(a, 'tasks', PO), { kind: 'form', formType: 'mua', memberUids: ['u1'], completedAt: 1, form: { total: n * 100, data: { projectId: 'p0', nhanhang: 'Giao thẳng công trình', items: Array.from({ length: n }, (_, i) => ({ ten: 'VT' + i, sl: 10, gia: 10 })) } } });
      for (const [, , prev] of P.slice(0, k)) await prev(a, x => x, x => x); });            // trạng thái trước phiên: chính các thao tác phiên trước, KHÔNG qua Rules
    await fn(DB('u1'), assertSucceeds, assertFails);
    if (code === 'P5') { const t = await getDoc(doc(DB('u1'), 'po_track', PO, 'lines', String(n - 1))); if (t.data().rcv !== 10) throw Error('Lũy kế sai ' + t.data().rcv); }
  });
