// Kiểm thử Firestore Rules bằng Emulator – CHỈ dùng dữ liệu giả lập, project "demo-arcotek" (không kết nối dự án thật).
// Chạy trên máy có Java 11+:  npm install  &&  npm test
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where } from 'firebase/firestore';

let env;
const U = { u1: ['admin', 'bgd'], u10: ['admin', 'sysadmin'], u8: ['manager', 'qlct'], u4: ['staff', 'tk'], u6: ['staff', 'hs'], u3: ['staff', 'tc'], u7: ['staff', 'kt'], u9: ['staff', 'kho'] };
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-arcotek', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    for (const [uid, [role, profile]] of Object.entries(U)) await setDoc(doc(db, 'users', uid), { name: uid, role, profile, active: true, kho: profile === 'kho' });
    await setDoc(doc(db, 'projects', 'p0'), { name: 'CT thử 0', team: { pm: 'u8', lead: 'u3' }, memberUids: ['u8', 'u3', 'u4'] });
    await setDoc(doc(db, 'projects', 'p5'), { name: 'CT thử 5', team: { pm: 'u1' }, memberUids: ['u1'] });
    await setDoc(doc(db, 'project_fin', 'p0'), { contracts: [{ total: 1 }] });
    await setDoc(doc(db, 'project_budget', 'p0'), { base: { vt: 10 }, locked: { at: 1, by: 'u1' } });
    await setDoc(doc(db, 'project_budget', 'p5'), { base: { vt: 10 } });
    await setDoc(doc(db, 'project_budget', 'p0', 'adjustments', 'a1'), { lineId: 'vt', amount: 5, by: 'u8', status: 'pending' });
    await setDoc(doc(db, 'project_costs', 'p0', 'entries', 'px_1'), { cat: 'vt', amount: 1 });
    await setDoc(doc(db, 'item_costs', 'i1'), { price: 1 });
    await setDoc(doc(db, 'tasks', 'f1'), { kind: 'form', formType: 'thanhtoan', memberUids: ['u3', 'u7'], completedAt: 1, form: { total: 1 } });
  });
});
after(async () => { await env.cleanup(); });
const as = uid => env.authenticatedContext(uid).firestore();

// [mô tả, hàm, danh sách vai trò ĐƯỢC PHÉP]
const CASES = [
  ['Đọc giá trị HĐ', db => getDoc(doc(db, 'project_fin', 'p0')), ['u1', 'u7']],
  ['Đọc dự toán CT tham gia (p0)', db => getDoc(doc(db, 'project_budget', 'p0')), ['u1', 'u7', 'u8']],
  ['Đọc dự toán CT không tham gia (p5)', db => getDoc(doc(db, 'project_budget', 'p5')), ['u1', 'u7']],
  ['Đọc chi phí thực tế p0', db => getDocs(collection(db, 'project_costs', 'p0', 'entries')), ['u1', 'u7', 'u8']],
  ['Đọc giá nhập vật tư', db => getDocs(collection(db, 'item_costs')), ['u1', 'u7', 'u9']],
  ['Liệt kê toàn bộ công trình', db => getDocs(collection(db, 'projects')), ['u1', 'u10', 'u7', 'u9']],
  ['Liệt kê công trình mình tham gia', (db, uid) => getDocs(query(collection(db, 'projects'), where('memberUids', 'array-contains', uid))), Object.keys(U)],
  ['Sửa dự toán ban đầu đã chốt', db => updateDoc(doc(db, 'project_budget', 'p0'), { base: { vt: 99 } }), []],
  ['Tự cấp quyền tài chính', (db, uid) => updateDoc(doc(db, 'users', uid), { finx: { contract: 'all' } }), []],
  ['Tự duyệt điều chỉnh của mình (u8 đề nghị)', db => updateDoc(doc(db, 'project_budget', 'p0', 'adjustments', 'a1'), { status: 'approved', dBy: 'u8', dAt: 1 }), []],
  ['Xóa lịch sử điều chỉnh', db => deleteDoc(doc(db, 'project_budget', 'p0', 'adjustments', 'a1')), []],
  ['Ghi đè chi phí từ phiếu kho px_1', db => setDoc(doc(db, 'project_costs', 'p0', 'entries', 'px_1'), { amount: 0 }), []],
  ['Xóa công trình', db => deleteDoc(doc(db, 'projects', 'p0')), []],
  ['Ghi giá vào items', db => setDoc(doc(db, 'items', 'i1'), { name: 'x', price: 1 }), []],
  ['Đọc đơn thanh toán không phải thành viên', db => getDoc(doc(db, 'tasks', 'f1')), ['u1', 'u3', 'u7']],
  ['Sửa nội dung đơn đã duyệt', db => updateDoc(doc(db, 'tasks', 'f1'), { form: { total: 999 } }), []],
];
for (const [label, fn, allowed] of CASES) for (const uid of Object.keys(U)) {
  test(`${uid} · ${label} → ${allowed.includes(uid) ? 'cho phép' : 'chặn'}`, async () => {
    const p = fn(as(uid), uid);
    await (allowed.includes(uid) ? assertSucceeds(p) : assertFails(p));
  });
}
