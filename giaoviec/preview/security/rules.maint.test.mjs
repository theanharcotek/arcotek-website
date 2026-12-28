// Kiểm thử Rules CHẾ ĐỘ BẢO TRÌ (chỉ đọc) – Firestore Emulator, project giả demo-arcotek.
// GĐ 2.3.1 – CHƯA chạy trên Emulator tại thời điểm bàn giao.
import { EMU } from './lib/emu-host.mjs';
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, collection, writeBatch } from './lib/firestore-dau.mjs';   // GĐ 2.3.4.1: ghi kèm dấu thay đổi máy chủ _u như mã web
const PROFILE = { u1: 'bgd', u10: 'sysadmin', u8: 'qlct', u4: 'tk', u6: 'hs', u3: 'tc', u7: 'kt', u9: 'kho' };
const ROLES = Object.keys(PROFILE); let env;
async function seed() {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => { const db = ctx.firestore(), S = (p, d) => setDoc(doc(db, ...p.split('/')), d);
    for (const [uid, profile] of Object.entries(PROFILE)) await S('users/' + uid, { name: uid, profile, grants: {}, active: true, role: profile === 'sysadmin' ? 'admin' : ['bgd', 'qlct'].includes(profile) ? 'manager' : 'staff' });
    await S('projects/p0', { name: 'CT 0', team: { pm: 'u8', lead: 'u3' }, memberUids: ['u8', 'u3'] });
    await S('project_fin/p0', { contracts: [{ total: 100 }] });
    await S('item_costs/i1', { qty: 1, value: 10, avg: 10 });
    await S('stock_move_costs/mv1', { lines: [], total: 50 });
    await S('items/i1', { name: 'x', qty: 1, price: 0 });
    await S('tasks/t1', { title: 'việc', memberUids: ['u3'] });
    await S('tasks/f1', { kind: 'form', formType: 'thanhtoan', memberUids: ['u3'], form: { total: 5, data: {} } });
  });
}
const DB = uid => env.authenticatedContext(uid).firestore();
const CASES = [
  ['M01', 'Đọc công trình mình tham gia (đọc giữ như bản chính)', (db, u) => getDoc(doc(db, 'projects', 'p0')), ['u1', 'u10', 'u7', 'u9', 'u8', 'u3']],
  ['M02', 'Đọc giá trị hợp đồng (vẫn chặn như bản chính)', db => getDoc(doc(db, 'project_fin', 'p0')), ['u1', 'u7']],
  ['M03', 'Ghi việc mới', (db, u) => setDoc(doc(db, 'tasks', 'm' + u), { title: 'x', memberUids: [u] }), []],
  ['M04', 'Cập nhật tồn kho', db => updateDoc(doc(db, 'items', 'i1'), { qty: 2 }), []],
  ['M05', 'Phiếu kho có cờ legacyQ1', (db, u) => setDoc(doc(db, 'stock_moves', 'q' + u), { type: 'in', byUid: u, legacyQ1: true, total: 0, items: [] }), []],
  ['M06', 'Đổi quyền tài khoản', db => updateDoc(doc(db, 'users', 'u4'), { profile: 'hs' }), []],
];
before(async () => { env = await initializeTestEnvironment({ projectId: process.env.TEST_PROJECT || 'demo-arcotek', firestore: { rules: readFileSync('firestore.rules.maint', 'utf8'), ...EMU() } }); });
after(async () => { await env.cleanup(); });
for (const [code, label, fn, allowed] of CASES) for (const uid of ROLES)
  test(`${code} ${uid} · ${label} → ${allowed.includes(uid) ? 'cho phép' : 'chặn'}`, async () => { await seed(); const p = fn(DB(uid), uid); await (allowed.includes(uid) ? assertSucceeds(p) : assertFails(p)); });
