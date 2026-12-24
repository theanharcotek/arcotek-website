// Kiểm thử NHIỀU NGƯỜI DÙNG ĐỒNG THỜI trên Firestore Emulator (project giả demo-arcotek). GĐ 2.3.1 – CHƯA chạy Emulator khi bàn giao.
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, writeBatch, runTransaction, collection, getDocs } from 'firebase/firestore';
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
async function receive(u, rid, i, q) {                    // đúng cách ứng dụng làm: phiếu → giao dịch đọc lũy kế rồi ghi
  const db = DB(u); await setDoc(doc(db, 'receipts', rid), { poId: 'po', mode: 'site', projectId: 'p0', by: u, status: 'dang-ghi', plan: [{ i, qty: q, price: 10 }], at: 1 });
  return runTransaction(db, async tx => { const tr = doc(db, 'po_track', 'po', 'lines', String(i)), s = await tx.get(tr), cur = s.exists() ? s.data() : { ord: 30, rcv: 0, extra: 0 };
    if (cur.rcv + q > cur.ord + cur.extra) throw new Error('vượt');
    tx.set(doc(db, 'receipts', rid, 'lines', String(i)), { qty: q, price: 10, at: 2 });
    s.exists() ? tx.update(tr, { rcv: cur.rcv + q, last: rid + '_' + i, at: 2 }) : tx.set(tr, { ord: cur.ord, rcv: q, extra: 0, last: rid + '_' + i, at: 2 });
    tx.set(doc(db, 'project_costs', 'p0', 'entries', 'rcv_' + rid + '_' + i), { kind: 'actual', cat: 'vt', amount: q * 10, by: u, confirmed: true }); });
}
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-arcotek', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } }); });
after(async () => { await env.cleanup(); });
test('M1 10 người cùng nhận 5 đơn vị trên dòng đặt 30 → tối đa 6 thành công, lũy kế = 5 × số thành công ≤ 30, bút toán khớp', async () => {
  await seed(); const r = await Promise.allSettled(U.map((u, k) => receive(u, 'r' + k, 0, 5)));
  const okN = r.filter(x => x.status === 'fulfilled').length, t = (await getDoc(doc(DB('b1'), 'po_track', 'po', 'lines', '0'))).data();
  const ent = (await getDocs(collection(DB('b1'), 'project_costs', 'p0', 'entries'))).docs.filter(d => d.id.endsWith('_0')).reduce((s, d) => s + d.data().amount, 0);
  if (okN < 1 || okN > 6 || t.rcv !== 5 * okN || ent !== 50 * okN) throw Error(`thành công ${okN}, lũy kế ${t.rcv}, bút toán ${ent}`);
});
test('M2 5 BGĐ cùng duyệt 1 đề nghị nhận vượt → chỉ 1 lần cộng extra', async () => {
  await seed(); const r = await Promise.allSettled(['b1', 'b2', 'b3', 'b4', 'b5'].map(u => runTransaction(DB(u), async tx => { const o = doc(DB(u), 'po_over', 'ov'), t = doc(DB(u), 'po_track', 'po', 'lines', '1');
    const os = await tx.get(o), ts = await tx.get(t); if (os.data().status !== 'pending') throw Error('đã xử lý');
    tx.update(o, { status: 'approved', aBy: u, aAt: 2 }); ts.exists() ? tx.update(t, { extra: ts.data().extra + 2, last: 'ov_ov', at: 2 }) : tx.set(t, { ord: 5, rcv: 0, extra: 2, last: 'ov_ov', at: 2 }); })));
  const t = (await getDoc(doc(DB('b1'), 'po_track', 'po', 'lines', '1'))).data();
  if (r.filter(x => x.status === 'fulfilled').length !== 1 || t.extra !== 2) throw Error('extra ' + t.extra);
});
test('M3 20 lượt nhận xen kẽ 2 dòng bởi 10 người → lũy kế mỗi dòng ≤ đặt + vượt và = tổng các lượt thành công', async () => {
  await seed(); const jobs = []; for (let k = 0; k < 20; k++) jobs.push(receive(U[k % 10], 'x' + k, k % 2, k % 2 ? 1 : 3));
  const r = await Promise.allSettled(jobs); const db = DB('b1');
  for (const i of [0, 1]) { const t = (await getDoc(doc(db, 'po_track', 'po', 'lines', String(i)))).data(), want = r.reduce((s, x, k) => s + (x.status === 'fulfilled' && k % 2 === i ? (i ? 1 : 3) : 0), 0);
    if (t.rcv !== want || t.rcv > t.ord + t.extra) throw Error(`dòng ${i}: lũy kế ${t.rcv}, tổng thành công ${want}`); }
});
