// GĐ 2.3.3 – Kiểm thử CHẾ ĐỘ CHỐT SỔ (firestore.rules.chotso) trên Firestore Emulator, chỉ project giả demo-arcotek-*.
// Chế độ chốt sổ = bảo trì CHỈ ĐỌC + đúng 2 khối được mở: lập số dư (Kế toán được chỉ định) và ký (Thủ kho → Kế toán → BGĐ),
// trong khung giờ của đợt chot_so đang mở, thời điểm ký = thời gian máy chủ. Mọi ghi nghiệp vụ khác bị chặn.
// Mọi thao tác ký đi qua SDK máy khách với tài khoản giả lập đúng vai trò (không dùng quyền quản trị để tạo chữ ký).
import { EMU } from './lib/emu-host.mjs';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, Timestamp } from './lib/firestore-dau.mjs';   // GĐ 2.3.4.1: ghi kèm dấu thay đổi máy chủ _u như mã web
let env, envMaint;
const H = 'a'.repeat(64), HQ = 'b'.repeat(64), EV = 'e'.repeat(64);
const now = () => Math.floor(Date.now());
const PROFILE = { u1: 'bgd', u10: 'sysadmin', u8: 'qlct', u4: 'tk', u6: 'hs', u3: 'tc', u7: 'kt', u9: 'kho' };
async function seed(e = env, mod) {
  await e.clearFirestore();
  await e.withSecurityRulesDisabled(async ctx => { const db = ctx.firestore(), S = (p, d) => setDoc(doc(db, ...p.split('/')), d);
    for (const [u, profile] of Object.entries(PROFILE)) await S('users/' + u, { name: u, profile, grants: {}, active: true });
    await S('users/u7b', { name: 'kt2', profile: 'kt', grants: {}, active: true }); await S('users/u9b', { name: 'kho2', profile: 'kho', grants: {}, active: true });
    await S('users/uold', { name: 'tài khoản cũ', role: 'kho', active: true });                      // chưa có profile (trước chuyển đổi)
    const T = now(), cs = (o = {}) => ({ cutoff: T - 3600e3, openFrom: T - 60e3, openUntil: T + 3600e3, signers: { kho: 'u9', ketoan: 'u7', bgd: 'u1' }, maxItems: 3, status: 'mo', createdBy: 'u1', createdTs: Timestamp.now(), ...o });
    await S('chot_so/CS1', cs());
    await S('chot_so/CSF', cs({ openFrom: T + 3600e3, openUntil: T + 7200e3 }));                     // chưa đến giờ
    await S('chot_so/CSX', cs({ status: 'dong' }));                                                    // đã kết thúc
    await S('chot_so/CSO', cs({ signers: { kho: 'uold', ketoan: 'u7', bgd: 'u1' } }));               // người ký chưa có hồ sơ
    for (const id of ['CSF', 'CSX', 'CSO']) await S('opening_balance/' + id, { cutoff: T - 3600e3, items: { i1: { qty: 1, value: 10 } }, hash: H, hashQty: HQ, status: 'cho-ky', createdBy: 'u7', createdTs: Timestamp.now() });
    await S('items/i1', { name: 'x', qty: 1 }); await S('tasks/t1', { title: 'việc', memberUids: ['u3'] }); await S('projects/p0', { name: 'CT', team: { pm: 'u8' }, memberUids: ['u8', 'u3'] });
    if (mod) await mod(db, S, T);
  });
  return adminGet(e, async db => (await getDoc(doc(db, 'chot_so', 'CS1'))).data().cutoff);
}
// withSecurityRulesDisabled() trả về Promise<void> (không trả kết quả callback) – lấy kết quả qua biến ngoài.
async function adminGet(e, f) { let kq; await e.withSecurityRulesDisabled(async ctx => { kq = await f(ctx.firestore()); }); return kq; }
const DB = (u, e = env) => e.authenticatedContext(u).firestore();
const ob = (cutoff, o = {}) => ({ cutoff, items: { i1: { qty: 1, value: 10 }, i2: { qty: 2, value: 30 } }, hash: H, hashQty: HQ, status: 'cho-ky', createdBy: 'u7', createdTs: serverTimestamp(), ...o });
const sign = (u, id, role, o = {}) => setDoc(doc(DB(u), 'opening_balance', id, 'sign', role), { uid: u, hash: role === 'kho' ? HQ : H, at: serverTimestamp(), evidenceSha: EV, ...o });
before(async () => {
  const P = process.env.TEST_PROJECT || 'demo-arcotek';
  env = await initializeTestEnvironment({ projectId: P, firestore: { rules: readFileSync('firestore.rules.chotso', 'utf8'), ...EMU() } });
  envMaint = await initializeTestEnvironment({ projectId: P + '-bt', firestore: { rules: readFileSync('firestore.rules.maint', 'utf8'), ...EMU() } });
});
after(async () => { await env.cleanup(); await envMaint.cleanup(); });

test('H01 Chỉ Kế toán ĐƯỢC CHỈ ĐỊNH lập số dư của đợt đang mở: đúng mốc chốt, ≤ số mã tối đa, id = id đợt', async () => {
  const c = await seed();
  await assertFails(setDoc(doc(DB('u7b'), 'opening_balance', 'CS1'), ob(c, { createdBy: 'u7b' })));     // kế toán khác
  await assertFails(setDoc(doc(DB('u1'), 'opening_balance', 'CS1'), ob(c, { createdBy: 'u1' })));       // BGĐ
  await assertFails(setDoc(doc(DB('u7'), 'opening_balance', 'CS1'), ob(c + 1)));                       // sai mốc chốt
  await assertFails(setDoc(doc(DB('u7'), 'opening_balance', 'CS1'), ob(c, { items: { a: { qty: 1, value: 1 }, b: { qty: 1, value: 1 }, c: { qty: 1, value: 1 }, d: { qty: 1, value: 1 } } })));   // > 3 mã
  await assertFails(setDoc(doc(DB('u7'), 'opening_balance', 'KHAC'), ob(c)));                          // không có đợt chốt
  await assertFails(setDoc(doc(DB('u7'), 'opening_balance', 'CS1'), ob(c, { createdTs: Timestamp.fromMillis(1) })));   // tự khai thời điểm
  await assertSucceeds(setDoc(doc(DB('u7'), 'opening_balance', 'CS1'), ob(c)));
  await assertFails(updateDoc(doc(DB('u7'), 'opening_balance', 'CS1'), { items: { i1: { qty: 9, value: 9 } } }));
});
test('H02 Ngoài khung giờ ký (chưa đến giờ) hoặc đợt đã kết thúc → không lập / ký được', async () => {
  await seed();
  await assertFails(sign('u9', 'CSF', 'kho')); await assertFails(sign('u9', 'CSX', 'kho'));
});
test('H03 Sai thứ tự: Kế toán ký trước Thủ kho, BGĐ ký trước → bị chặn', async () => {
  const c = await seed(); await assertSucceeds(setDoc(doc(DB('u7'), 'opening_balance', 'CS1'), ob(c)));
  await assertFails(sign('u7', 'CS1', 'ketoan')); await assertFails(sign('u1', 'CS1', 'bgd'));
  await assertSucceeds(sign('u9', 'CS1', 'kho'));
  await assertFails(sign('u1', 'CS1', 'bgd'));                                                          // BGĐ trước Kế toán
});
test('H04 Đúng thứ tự Thủ kho → Kế toán → BGĐ (3 người khác nhau, thời gian máy chủ tăng dần); không ký lại / sửa / xóa', async () => {
  const c = await seed(); await assertSucceeds(setDoc(doc(DB('u7'), 'opening_balance', 'CS1'), ob(c)));
  await assertSucceeds(sign('u9', 'CS1', 'kho')); await assertSucceeds(sign('u7', 'CS1', 'ketoan')); await assertSucceeds(sign('u1', 'CS1', 'bgd'));
  const g = r => getDoc(doc(DB('u1'), 'opening_balance', 'CS1', 'sign', r)).then(s => s.data());
  const [k, t, b] = [await g('kho'), await g('ketoan'), await g('bgd')];
  assert.ok(k.at.toMillis() < t.at.toMillis() && t.at.toMillis() < b.at.toMillis(), 'thời điểm ký phải tăng dần theo thời gian máy chủ');
  assert.equal(new Set([k.uid, t.uid, b.uid]).size, 3);
  await assertFails(sign('u9', 'CS1', 'kho'));
  await assertFails(updateDoc(doc(DB('u9'), 'opening_balance', 'CS1', 'sign', 'kho'), { hash: H }));
  await assertFails(deleteDoc(doc(DB('u1'), 'opening_balance', 'CS1', 'sign', 'bgd')));
  await assertFails(updateDoc(doc(DB('u7'), 'opening_balance', 'CS1'), { status: 'da-ky' }));
});
test('H05 Thời điểm ký do máy khách tự khai (không phải thời gian máy chủ) → bị chặn', async () => {
  const c = await seed(); await assertSucceeds(setDoc(doc(DB('u7'), 'opening_balance', 'CS1'), ob(c)));
  await assertFails(sign('u9', 'CS1', 'kho', { at: Timestamp.fromMillis(now()) })); await assertFails(sign('u9', 'CS1', 'kho', { at: now() }));
});
test('H06 Người cùng hồ sơ nhưng KHÔNG được chỉ định; người được chỉ định nhưng đã đổi hồ sơ / bị khóa → bị chặn', async () => {
  const c = await seed(); await assertSucceeds(setDoc(doc(DB('u7'), 'opening_balance', 'CS1'), ob(c)));
  await assertFails(sign('u9b', 'CS1', 'kho', { uid: 'u9b' }));
  await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), 'users', 'u9'), { profile: 'tc' })); await assertFails(sign('u9', 'CS1', 'kho'));
  await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), 'users', 'u9'), { profile: 'kho', active: false })); await assertFails(sign('u9', 'CS1', 'kho'));
});
test('H07 Tài khoản cũ CHƯA có hồ sơ quyền (chỉ có role) không ký được – phải gán hồ sơ trước R3', async () => {
  await seed(); await assertFails(sign('uold', 'CSO', 'kho'));
});
test('H08 Băm khác nội dung đã lập / thiếu bằng chứng biên bản / ký thay người khác → bị chặn', async () => {
  const c = await seed(); await assertSucceeds(setDoc(doc(DB('u7'), 'opening_balance', 'CS1'), ob(c)));
  await assertFails(sign('u9', 'CS1', 'kho', { hash: H })); await assertFails(sign('u9', 'CS1', 'kho', { evidenceSha: '' }));
  await assertFails(sign('u7', 'CS1', 'kho', { uid: 'u9' }));
});
// H10 – mọi ghi nghiệp vụ bị chặn trong chế độ chốt sổ, với cả 8 vai trò (kho, việc, nhận hàng, chi phí, tài khoản, chat, cờ, đợt chốt)
for (const u of Object.keys(PROFILE)) test(`H10 ${u} · chế độ chốt sổ chặn mọi ghi nghiệp vụ`, async () => {
  await seed(); const db = DB(u), W = [
    () => setDoc(doc(db, 'stock_moves', 'm' + u), { type: 'in', byUid: u, items: [] }), () => updateDoc(doc(db, 'items', 'i1'), { qty: 2 }),
    () => setDoc(doc(db, 'tasks', 'n' + u), { title: 'x', memberUids: [u] }), () => updateDoc(doc(db, 'tasks', 't1'), { title: 'y' }),
    () => setDoc(doc(db, 'receipts', 'r' + u), { poId: 'x', mode: 'site', by: u, status: 'dang-ghi', plan: [{ i: 0, qty: 1, price: 1 }], nDone: 0, totDone: 0, ts: serverTimestamp() }),
    () => setDoc(doc(db, 'project_costs', 'p0', 'entries', 'm_' + u), { kind: 'actual', amount: 1, by: u, confirmed: false }),
    () => updateDoc(doc(db, 'users', u), { name: 'đổi' }), () => setDoc(doc(db, 'chats', 'g' + u), { members: [u] }),
    () => setDoc(doc(db, 'system', 'bao_tri'), { active: false, by: u, byTs: serverTimestamp() }),
    () => setDoc(doc(db, 'chot_so', 'CSN' + u), { cutoff: 1, openFrom: 2, openUntil: 3, signers: { kho: 'u9', ketoan: 'u7', bgd: 'u1' }, maxItems: 1, status: 'mo', createdBy: u, createdTs: serverTimestamp() }),
    () => updateDoc(doc(db, 'chot_so', 'CS1'), { status: 'dong', closedBy: u, closedTs: serverTimestamp() }),
  ];
  for (const w of W) await assertFails(w());
});
test('H11 Rules BẢO TRÌ (chỉ đọc) chặn cả lập số dư lẫn ký, kể cả khi đợt chốt đang mở và đúng người', async () => {
  const c = await seed(envMaint);
  await assertFails(setDoc(doc(DB('u7', envMaint), 'opening_balance', 'CS1'), ob(c)));
  await envMaint.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), 'opening_balance', 'CS1'), { ...ob(c), createdTs: Timestamp.now() }));
  await assertFails(setDoc(doc(DB('u9', envMaint), 'opening_balance', 'CS1', 'sign', 'kho'), { uid: 'u9', hash: HQ, at: serverTimestamp(), evidenceSha: EV }));
});
