// Kiểm thử NHIỀU NGƯỜI DÙNG ĐỒNG THỜI trên Firestore Emulator (project giả demo-arcotek).
// GĐ 2.3.2: tích hợp M2-M3.patch (1 DB / giao dịch, ord theo từng dòng của đơn); phân loại LÝ DO từng promise bị từ chối
// (không để Promise.allSettled che lỗi); kiểm lũy kế + từng dòng phiếu + từng bút toán; M4 tiếp tục sau khi "tải lại trang".
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, writeBatch, runTransaction, collection, getDocs } from 'firebase/firestore';
let env;
const U = Array.from({ length: 10 }, (_, i) => 'k' + i);          // 10 người có quyền xác nhận thực nhận (hồ sơ Kế toán)
async function seed() {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => { const db = ctx.firestore(), S = (p, d) => setDoc(doc(db, ...p.split('/')), d);
    for (const u of U) await S('users/' + u, { name: u, profile: 'kt', grants: {}, active: true });
    for (const u of ['b1', 'b2', 'b3', 'b4', 'b5']) await S('users/' + u, { name: u, profile: 'bgd', grants: {}, active: true });
    await S('users/kh', { name: 'kh', profile: 'kho', grants: {}, active: true });
    await S('projects/p0', { name: 'CT', team: { pm: 'b1' }, memberUids: ['b1'] });
    await S('tasks/po', { kind: 'form', formType: 'mua', memberUids: ['b1'], completedAt: 1, form: { total: 1000, data: { projectId: 'p0', nhanhang: 'Giao thẳng công trình', items: [{ ten: 'Ống', sl: 30, gia: 10 }, { ten: 'Van', sl: 5, gia: 10 }] } } });
    await S('po_over/ov', { poId: 'po', line: 1, qty: 2, reason: 'hao hụt', status: 'pending', by: 'kh', at: 1 });
  });
}
const DB = u => env.authenticatedContext(u).firestore();
const ORD = [30, 5];                                       // SL đặt từng dòng của đơn 'po' (khớp dữ liệu mẫu)
// Phân loại lý do bị từ chối: 'vuot' (nghiệp vụ, client tự chặn), 'tranh-chap' (Firestore hủy giao dịch do xung đột sau khi hết lượt thử lại),
// 'da-xu-ly' (đề nghị đã duyệt), 'rules' (permission-denied – KHÔNG được xảy ra khi client làm đúng), 'khac'
function why(r) { const e = r.reason || {}, m = String(e.message || e), c = e.code || '';
  if (/vượt/.test(m)) return 'vuot'; if (/đã xử lý/.test(m)) return 'da-xu-ly'; if (c === 'permission-denied' || /PERMISSION_DENIED|permission/i.test(m)) return 'rules';
  if (['aborted', 'failed-precondition', 'unavailable', 'deadline-exceeded'].includes(c) || /contention|aborted|too much contention/i.test(m)) return 'tranh-chap'; return 'khac:' + (c || m).slice(0, 80); }
function tally(t, r) {
  t.diagnostic('Per request: '+JSON.stringify(r.map((x,i)=>[i,x.status==='fulfilled'?'ok':why(x),x.reason?.code||'',String(x.reason?.message||'').slice(0,220)])));
 const k = {}; r.forEach(x => { const w = x.status === 'fulfilled' ? 'ok' : why(x); k[w] = (k[w] || 0) + 1; }); t.diagnostic('Kết quả từng promise: ' + JSON.stringify(k)); return k; }
async function receive(u, rid, i, q) {                    // đúng cách ứng dụng làm: phiếu → giao dịch đọc lũy kế rồi ghi
  const db = DB(u); await setDoc(doc(db, 'receipts', rid), { poId: 'po', mode: 'site', projectId: 'p0', by: u, status: 'dang-ghi', plan: [{ i, qty: q, price: 10 }], at: 1 });
  return runTransaction(db, async tx => { const tr = doc(db, 'po_track', 'po', 'lines', String(i)), s = await tx.get(tr), cur = s.exists() ? s.data() : { ord: ORD[i], rcv: 0, extra: 0 };   // như web: ord lấy theo đúng dòng của đơn (ordOf)
    if (cur.rcv + q > cur.ord + cur.extra) throw new Error('vượt');
    tx.set(doc(db, 'receipts', rid, 'lines', String(i)), { qty: q, price: 10, at: 2 });
    s.exists() ? tx.update(tr, { rcv: cur.rcv + q, last: rid + '_' + i, at: 2 }) : tx.set(tr, { ord: cur.ord, rcv: q, extra: 0, last: rid + '_' + i, at: 2 });
    tx.set(doc(db, 'project_costs', 'p0', 'entries', 'rcv_' + rid + '_' + i), { kind: 'actual', cat: 'vt', amount: q * 10, by: u, confirmed: true }); });
}
before(async () => { env = await initializeTestEnvironment({ projectId: process.env.TEST_PROJECT || 'demo-arcotek', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8095 } }); });
after(async () => { await env.cleanup(); });
test('M1 10 người cùng nhận 5 đơn vị trên dòng đặt 30 → tối đa 6 thành công, lũy kế = 5 × số thành công, đúng từng dòng phiếu + bút toán', async t => {
  await seed(); const r = await Promise.allSettled(U.map((u, k) => receive(u, 'r' + k, 0, 5))); const k = tally(t, r);
  
  assert.ok(!Object.keys(k).some(x => x.startsWith('khac')), 'lý do lạ: ' + JSON.stringify(k));
  const db = DB('b1'), okN = k.ok || 0, t0 = (await getDoc(doc(db, 'po_track', 'po', 'lines', '0'))).data();
  assert.ok(okN >= 1 && okN <= 6, 'số thành công ' + okN); assert.equal(t0.rcv, 5 * okN, 'lũy kế');
  for (let i = 0; i < U.length; i++) { const ln = await getDoc(doc(db, 'receipts', 'r' + i, 'lines', '0')), en = await getDoc(doc(db, 'project_costs', 'p0', 'entries', 'rcv_r' + i + '_0'));
    if (r[i].status === 'fulfilled') { assert.equal(ln.data().qty, 5); assert.equal(en.data().amount, 50); } else { assert.ok(!ln.exists() && !en.exists(), 'phiếu bị từ chối vẫn có dòng / bút toán: r' + i); } }
  const heads=await Promise.all(r.map((_,idx)=>getDoc(doc(db,'receipts','r'+idx))));
  t.diagnostic('Header count='+heads.filter(h=>h.exists()).length+' rejected with dang-ghi='+heads.filter((h,i)=>r[i].status==='rejected'&&h.data()?.status==='dang-ghi').length);
  t.diagnostic('M1 postconditions checked');
  assert.equal(k.rules || 0, 0, 'có giao dịch bị Rules từ chối – client và Rules không khớp');
});
test('M2 5 BGĐ cùng duyệt 1 đề nghị nhận vượt → chỉ 1 lần cộng extra', async t0 => {
  await seed(); const r = await Promise.allSettled(['b1', 'b2', 'b3', 'b4', 'b5'].map(u => { const db = DB(u); return runTransaction(db, async tx => { const o = doc(db, 'po_over', 'ov'), t = doc(db, 'po_track', 'po', 'lines', '1');
    const os = await tx.get(o), ts = await tx.get(t); if (os.data().status !== 'pending') throw Error('đã xử lý');
    tx.update(o, { status: 'approved', aBy: u, aAt: 2 }); ts.exists() ? tx.update(t, { extra: ts.data().extra + 2, last: 'ov_ov', at: 2 }) : tx.set(t, { ord: 5, rcv: 0, extra: 2, last: 'ov_ov', at: 2 }); }); }));
  const k = tally(t0, r), db = DB('b1'), tr = await getDoc(doc(db, 'po_track', 'po', 'lines', '1')), ov = (await getDoc(doc(db, 'po_over', 'ov'))).data();
  assert.equal(k.ok, 1, 'số lần duyệt thành công');  assert.ok(!Object.keys(k).some(x => x.startsWith('khac')), JSON.stringify(k));
  assert.ok(tr.exists(), 'không có dòng lũy kế'); assert.equal(tr.data().extra, 2); assert.equal(tr.data().ord, ORD[1]); assert.equal(ov.status, 'approved');
  assert.equal(r[['b1', 'b2', 'b3', 'b4', 'b5'].indexOf(ov.aBy)].status, 'fulfilled', 'người ghi aBy không phải giao dịch thành công');
  t0.diagnostic('M2 postconditions checked');
  assert.equal(k.rules || 0, 0, 'có lần bị Rules từ chối');
});
test('M3 20 lượt nhận xen kẽ 2 dòng bởi 10 người → lũy kế mỗi dòng = tổng các lượt thành công, ≤ SL đặt, đúng từng bút toán', async t => {
  await seed(); const jobs = []; for (let k = 0; k < 20; k++) jobs.push(receive(U[k % 10], 'x' + k, k % 2, k % 2 ? 1 : 3));
  const r = await Promise.allSettled(jobs), k = tally(t, r), db = DB('b1');
   assert.ok(!Object.keys(k).some(x => x.startsWith('khac')), JSON.stringify(k));
  for (const i of [0, 1]) { const s0 = await getDoc(doc(db, 'po_track', 'po', 'lines', String(i))); assert.ok(s0.exists(), 'thiếu dòng lũy kế ' + i);
    const tr = s0.data(), want = r.reduce((a, x, j) => a + (x.status === 'fulfilled' && j % 2 === i ? (i ? 1 : 3) : 0), 0);
    assert.equal(tr.ord, ORD[i]); assert.equal(tr.rcv, want, 'lũy kế dòng ' + i); assert.ok(tr.rcv <= tr.ord + tr.extra); }
  for (let j = 0; j < 20; j++) { const en = await getDoc(doc(db, 'project_costs', 'p0', 'entries', 'rcv_x' + j + '_' + (j % 2)));
    assert.equal(en.exists(), r[j].status === 'fulfilled', 'bút toán lượt ' + j); if (en.exists()) assert.equal(en.data().amount, (j % 2 ? 1 : 3) * 10); }
  const heads=await Promise.all(r.map((_,idx)=>getDoc(doc(db,'receipts','x'+idx))));
  t.diagnostic('Header count='+heads.filter(h=>h.exists()).length+' rejected with dang-ghi='+heads.filter((h,i)=>r[i].status==='rejected'&&h.data()?.status==='dang-ghi').length);
  t.diagnostic('M3 postconditions checked');
  assert.equal(k.rules || 0, 0, 'có giao dịch bị Rules từ chối');
});
test('M4 Mất kết nối giữa phiếu 5 dòng → "tải lại trang" (phiên mới) đọc phiếu, ghi tiếp dòng còn thiếu, không trùng, đánh dấu xong', async t => {
  await seed(); await env.withSecurityRulesDisabled(async ctx => setDoc(doc(ctx.firestore(), 'tasks', 'po5'), { kind: 'form', formType: 'mua', memberUids: ['b1'], completedAt: 1, form: { total: 500, data: { projectId: 'p0', nhanhang: 'Giao thẳng công trình', items: [0, 1, 2, 3, 4].map(i => ({ ten: 'V' + i, sl: 10, gia: 10 })) } } }));
  const plan = [0, 1, 2, 3, 4].map(i => ({ i, qty: 4, price: 10 }));
  const line = (db, i) => runTransaction(db, async tx => { const lr = doc(db, 'receipts', 'rr', 'lines', String(i)), tr = doc(db, 'po_track', 'po5', 'lines', String(i));
    if ((await tx.get(lr)).exists()) return 'skip'; const s0 = await tx.get(tr), cur = s0.exists() ? s0.data() : { ord: 10, rcv: 0, extra: 0 };
    tx.set(lr, { qty: 4, price: 10, at: 2 }); s0.exists() ? tx.update(tr, { rcv: cur.rcv + 4, last: 'rr_' + i, at: 2 }) : tx.set(tr, { ord: 10, rcv: 4, extra: 0, last: 'rr_' + i, at: 2 });
    tx.set(doc(db, 'project_costs', 'p0', 'entries', 'rcv_rr_' + i), { kind: 'actual', cat: 'vt', amount: 40, by: 'k0', confirmed: true }); return 'ok'; });
  const A = DB('k0'); await setDoc(doc(A, 'receipts', 'rr'), { poId: 'po5', mode: 'site', projectId: 'p0', by: 'k0', status: 'dang-ghi', plan, at: 1 });
  await line(A, 0); await line(A, 1);                                         // ... mất kết nối sau 2 dòng
  const B = DB('k0');                                                          // tải lại trang: phiên Firestore mới, không còn biến cũ
  const h = (await getDoc(doc(B, 'receipts', 'rr'))).data(); assert.equal(h.status, 'dang-ghi');
  const res = []; for (const l of h.plan) res.push(await line(B, l.i)); assert.deepEqual(res, ['skip', 'skip', 'ok', 'ok', 'ok']);
  await updateDoc(doc(B, 'receipts', 'rr'), { status: 'xong', doneAt: 3, nLines: 5 });
  for (const i of [0, 1, 2, 3, 4]) { assert.equal((await getDoc(doc(B, 'po_track', 'po5', 'lines', String(i)))).data().rcv, 4); assert.equal((await getDoc(doc(B, 'project_costs', 'p0', 'entries', 'rcv_rr_' + i))).data().amount, 40); }
  await assert.rejects(runTransaction(B, async tx => { const tr = doc(B, 'po_track', 'po5', 'lines', '0'), c = (await tx.get(tr)).data(); tx.update(tr, { rcv: c.rcv + 4, last: 'rr_0', at: 4 }); }), 'phát lại dòng 0 sau khi tải lại vẫn ghi được');
  t.diagnostic('Phiên 1 ghi dòng 0–1; phiên 2 bỏ qua 0–1, ghi 2–4; phát lại bị chặn');
});
