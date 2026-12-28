// Kiểm thử Rules Q1-R (quay lui giao diện về bản đang chạy, GIỮ bảo vệ tài chính) – Firestore Emulator, project giả demo-arcotek.
// GĐ 2.3.1 – CHƯA chạy trên Emulator tại thời điểm bàn giao.
import { EMU } from './lib/emu-host.mjs';
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, collection, writeBatch } from 'firebase/firestore';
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
    // GĐ 2.3.2 – dữ liệu ĐỐI CHỨNG dùng chung cho Rules chính và Q1-R (cùng ID, cùng nội dung, cùng kỳ vọng)
    await S('tasks/vf1', { kind: 'form', formType: 'thanhtoan', memberUids: ['u3'], form: { total: 5000, data: {} } });
    await S('tasks/vn1', { kind: 'form', formType: 'nghi', memberUids: ['u3'], form: { total: 0, data: {} } });
    await S('tasks/vc1', { kind: 'form', formType: 'congtac', hasCost: true, memberUids: ['u3'], form: { total: 800, data: {} } });
    await S('tasks/vc0', { kind: 'form', formType: 'congtac', hasCost: false, memberUids: ['u3'], form: { total: 0, data: {} } });
  });
}
const DB = uid => env.authenticatedContext(uid).firestore();
const CASES = [
  ['Q01', 'Đọc giá trị hợp đồng (vẫn chặn)', db => getDoc(doc(db, 'project_fin', 'p0')), ['u1', 'u7']],
  ['Q02', 'Đọc giá nhập item_costs (vẫn chặn)', db => getDocs(collection(db, 'item_costs')), ['u1', 'u7', 'u9']],
  // GĐ 2.3.1 – ĐỔI KỲ VỌNG theo quyết định 1: Q1-R KHÔNG nới quyền; đọc toàn bộ tasks như bản chính (chỉ BGĐ). Cũ ['u1','u10','u8']
  ['Q03', 'Đọc toàn bộ tasks (phải tương đương bản chính)', db => getDocs(collection(db, 'tasks')), ['u1']],
  ['Q09', 'Đọc đơn thanh toán theo vai trò và thành viên', db => getDoc(doc(db, 'tasks', 'f1')), ['u1', 'u3', 'u7']],
  // GĐ 2.3.2 – ĐỐI CHỨNG phân quyền đọc đơn (giống hệt ở rules.test.mjs và rules.q1r.test.mjs): Kế toán (u7) xem đơn tài chính;
  // QLCT (u8) KHÔNG xem đơn không liên quan; không ai ngoài BGĐ / người trong đơn xem đơn nghỉ phép, công tác không chi phí
  ['V01', 'Đọc đơn thanh toán của u3', db => getDoc(doc(db, 'tasks', 'vf1')), ['u1', 'u3', 'u7']],
  ['V02', 'Đọc đơn nghỉ phép của u3', db => getDoc(doc(db, 'tasks', 'vn1')), ['u1', 'u3']],
  ['V03', 'Đọc đơn công tác CÓ chi phí của u3', db => getDoc(doc(db, 'tasks', 'vc1')), ['u1', 'u3', 'u7']],
  ['V04', 'Đọc đơn công tác KHÔNG chi phí của u3', db => getDoc(doc(db, 'tasks', 'vc0')), ['u1', 'u3']],
  ['Q04', 'Giao diện cũ: phiếu kho không giá, cờ legacyQ1', (db, u) => setDoc(doc(db, 'stock_moves', 'q' + u), { type: 'in', byUid: u, legacyQ1: true, total: 0, items: [{ itemId: 'i1', qty: 1, price: 0 }] }), ['u1', 'u9']],
  ['Q05', 'Giao diện cũ: phiếu kho CÓ giá (chặn – giá không được lộ)', (db, u) => setDoc(doc(db, 'stock_moves', 'p' + u), { type: 'in', byUid: u, legacyQ1: true, total: 0, items: [{ itemId: 'i1', qty: 1, price: 9000 }] }), []],
  ['Q06', 'Giao diện cũ: ghi giá vào items (chặn)', db => updateDoc(doc(db, 'items', 'i1'), { price: 9000 }), []],
  ['Q07', 'Giao diện cũ: cập nhật tồn items không giá', db => updateDoc(doc(db, 'items', 'i1'), { qty: 2, price: 0 }), ['u1', 'u9']],
  ['Q08', 'Giao diện cũ: đổi role không nhật ký (đóng băng quản trị quyền)', db => updateDoc(doc(db, 'users', 'u4'), { role: 'manager' }), []],
];
before(async () => { env = await initializeTestEnvironment({ projectId: process.env.TEST_PROJECT || 'demo-arcotek', firestore: { rules: readFileSync('firestore.rules.q1r', 'utf8'), ...EMU() } }); });
after(async () => { await env.cleanup(); });
for (const [code, label, fn, allowed] of CASES) for (const uid of ROLES)
  test(`${code} ${uid} · ${label} → ${allowed.includes(uid) ? 'cho phép' : 'chặn'}`, async () => { await seed(); const p = fn(DB(uid), uid); await (allowed.includes(uid) ? assertSucceeds(p) : assertFails(p)); });
