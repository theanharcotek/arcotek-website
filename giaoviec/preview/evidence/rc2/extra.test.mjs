// Kiểm thử Firestore Rules THẬT bằng Firebase Emulator – chỉ project giả "demo-arcotek", dữ liệu giả lập.
// Không kết nối dự án thật, không cần tài khoản Google, không cần billing.
// Chạy:  npm install   rồi   npm test     (cần Node 18+ và Java 11+)
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, writeBatch } from 'firebase/firestore';

const PROFILE = { u1: 'bgd', u10: 'sysadmin', u8: 'qlct', u4: 'tk', u6: 'hs', u3: 'tc', u7: 'kt', u9: 'kho' };
const ROLES = Object.keys(PROFILE);
let env;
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
    await S('tasks/tme', { title: 'việc của ulock', memberUids: ['ulock'] });
  });
}
const DB = uid => env.authenticatedContext(uid).firestore();
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-arcotek', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } }); });
after(async () => { await env.cleanup(); });

// Ba đề nghị do ba người khác nhau tạo. Tách riêng bước tạo và bước duyệt.
for (const uid of ['u1', 'u7', 'u8']) {
  test('W15 ' + uid + ' không tự duyệt điều chỉnh do mình đề nghị', async () => {
    await seed();
    const db = DB(uid);
    const ref = doc(db, 'project_budget','p0','adjustments','self_'+uid);
    await assertSucceeds(setDoc(ref,{lineId:'vt',amount:1,by:uid,status:'pending',at:1}));
    await assertFails(updateDoc(ref,{status:'approved',dBy:uid,dAt:2}));
    const result = await getDoc(ref);
    if (result.data().status !== 'pending') throw Error('Trạng thái thay đổi');
  });
}
