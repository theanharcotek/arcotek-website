// GĐ 2.3.4.1 – Kiểm thử Rules DẤU THAY ĐỔI MÁY CHỦ _u (sửa lỗi P0-01 sao lưu gia tăng). Firestore Emulator, project demo-*.
// Mọi lệnh tạo / sửa của máy khách phải mang _u == request.time (serverTimestamp); _u KHÔNG tính là "trường được đổi" (changed / dkeys);
// Rules Q1-R (quay lui về bản đang chạy) KHÔNG đòi _u. Dùng firebase/firestore GỐC (không qua lib/firestore-dau.mjs) để thử cả trường hợp THIẾU dấu.
// Phép thử MỚI của GĐ 2.3.4.1 – đếm RIÊNG.
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, writeBatch, serverTimestamp, increment, Timestamp } from 'firebase/firestore';
let env, envQ;
const U = () => serverTimestamp();
async function seed(e = env) {
  await e.clearFirestore();
  await e.withSecurityRulesDisabled(async ctx => { const db = ctx.firestore(), S = (p, d) => setDoc(doc(db, ...p.split('/')), d);
    for (const [uid, profile] of [['u1', 'bgd'], ['u3', 'tc'], ['u10', 'sysadmin']]) await S('users/' + uid, { name: uid, profile, grants: {}, active: true });
    await S('projects/p0', { name: 'CT', team: { pm: 'u1' }, memberUids: ['u1', 'u3'] });
    await S('tasks/t1', { title: 'việc', memberUids: ['u3', 'u1'], projectId: 'p0' });
    await S('chats/g1', { type: 'group', name: 'nhóm', createdBy: 'u3', memberUids: ['u3', 'u1'] });
    await S('chats/g1/messages/m1', { uid: 'u3', text: 'chào', t: 1 }); });
}
const DB = (uid, e = env) => e.authenticatedContext(uid).firestore();
const key = p => p.replace(/\//g, '~');
before(async () => {
  env = await initializeTestEnvironment({ projectId: process.env.TEST_PROJECT || 'demo-arcotek-theodoi', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
  envQ = await initializeTestEnvironment({ projectId: (process.env.TEST_PROJECT || 'demo-arcotek-theodoi') + '-q1r', firestore: { rules: readFileSync('firestore.rules.q1r', 'utf8'), host: '127.0.0.1', port: 8080 } });
});
after(async () => { await env.cleanup(); await envQ.cleanup(); });
test('U01 Tạo việc KHÔNG có _u → chặn (BGĐ có quyền giao việc)', async () => { await seed(); await assertFails(setDoc(doc(DB('u1'), 'tasks', 'n1'), { title: 'x', projectId: 'p0', memberUids: ['u1', 'u3'] })); });
test('U02 Tạo việc có _u = serverTimestamp() → cho phép', async () => { await seed(); await assertSucceeds(setDoc(doc(DB('u1'), 'tasks', 'n2'), { title: 'x', projectId: 'p0', memberUids: ['u1', 'u3'], _u: U() })); });
test('U03 _u do MÁY KHÁCH tự đặt (Timestamp.now()) → chặn', async () => { await seed(); await assertFails(setDoc(doc(DB('u1'), 'tasks', 'n3'), { title: 'x', projectId: 'p0', memberUids: ['u1', 'u3'], _u: Timestamp.now() })); });
test('U04 Sửa việc KHÔNG có _u → chặn', async () => { await seed(); await assertFails(updateDoc(doc(DB('u1'), 'tasks', 't1'), { title: 'sửa' })); });
test('U05 Sửa việc có _u → cho phép', async () => { await seed(); await assertSucceeds(updateDoc(doc(DB('u1'), 'tasks', 't1'), { title: 'sửa', _u: U() })); });
test('U06 Sửa tin nhắn (chỉ được đổi text/files/deleted) kèm _u → cho phép: _u KHÔNG tính là trường bị đổi', async () => { await seed(); await assertSucceeds(updateDoc(doc(DB('u3'), 'chats', 'g1', 'messages', 'm1'), { text: 'sửa', _u: U() })); });
test('U07 Sửa tin nhắn kèm trường NGOÀI danh sách (uid) dù có _u → chặn', async () => { await seed(); await assertFails(updateDoc(doc(DB('u3'), 'chats', 'g1', 'messages', 'm1'), { text: 'sửa', uid: 'u1', _u: U() })); });
test('U08 Xóa + nhật ký xóa cùng lô: nhật ký có _u → cho phép; nhật ký thiếu _u → chặn', async () => { await seed();
  const del = (uid, withU) => { const db = DB(uid), b = writeBatch(db); b.delete(doc(db, 'tasks', 't1')); b.set(doc(db, '_xoa', key('tasks/t1')), { path: 'tasks/t1', col: 'tasks', by: uid, deletedAt: serverTimestamp(), ver: increment(1), ...(withU ? { _u: U() } : {}) }, { merge: true }); return b.commit(); };
  await assertFails(del('u1', false)); await assertSucceeds(del('u1', true)); });
test('U09 Lô ghi: 1 lệnh thiếu _u → CẢ LÔ bị chặn (không có thay đổi lọt khỏi theo dõi)', async () => { await seed(); const db = DB('u1'), b = writeBatch(db);
  b.update(doc(db, 'tasks', 't1'), { title: 'a', _u: U() }); b.set(doc(db, 'tasks', 'n9'), { title: 'b', projectId: 'p0', memberUids: ['u1', 'u3'] }); await assertFails(b.commit()); });
test('U10 Máy khách KHÔNG ghi được cổng system/theo_doi (kể cả sysadmin, kể cả có _u)', async () => { await seed(); await assertFails(setDoc(doc(DB('u10'), 'system', 'theo_doi'), { batBuoc: false, _u: U() })); await assertFails(setDoc(doc(DB('u1'), 'system', 'theo_doi'), { batBuoc: false, _u: U() })); });
test('U11 Rules Q1-R (quay lui bản đang chạy): tạo việc KHÔNG cần _u → cho phép (web cũ vẫn chạy được khi quay lui)', async () => { await seed(envQ);
  await assertSucceeds(setDoc(doc(DB('u1', envQ), 'tasks', 'q1'), { title: 'x', projectId: 'p0', memberUids: ['u1', 'u3'] })); });
test('U12 Đọc không bị ảnh hưởng: thành viên đọc việc có / không có _u đều được', async () => { await seed(); await assertSucceeds(getDoc(doc(DB('u3'), 'tasks', 't1'))); });
