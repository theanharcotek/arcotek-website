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
const audit = (db, id, target, extra) => { const b = writeBatch(db); b.set(doc(db, 'perm_audit', id), { target, by: extra.by, after: {} }); return b; };
// [mã, mô tả, hàm(db, uid), vai trò được phép]
const CASES = [
  ['R01', 'Đọc giá trị HĐ p0', db => getDoc(doc(db, 'project_fin', 'p0')), ['u1', 'u7']],
  ['R02', 'Đọc dự toán CT tham gia p0', db => getDoc(doc(db, 'project_budget', 'p0')), ['u1', 'u7', 'u8']],
  ['R03', 'Đọc dự toán CT không tham gia p5', db => getDoc(doc(db, 'project_budget', 'p5')), ['u1', 'u7']],
  ['R04', 'Đọc chi phí thực tế p0', db => getDocs(collection(db, 'project_costs', 'p0', 'entries')), ['u1', 'u7', 'u8']],
  ['R05', 'Đọc giá nhập', db => getDocs(collection(db, 'item_costs')), ['u1', 'u7', 'u9']],
  ['R06', 'Đọc sổ giá phiếu kho', db => getDocs(collection(db, 'stock_move_costs')), ['u1', 'u7', 'u9']],
  ['R07', 'Liệt kê toàn bộ công trình', db => getDocs(collection(db, 'projects')), ['u1', 'u10', 'u7', 'u9']],
  ['R08', 'Liệt kê CT mình tham gia', (db, u) => getDocs(query(collection(db, 'projects'), where('memberUids', 'array-contains', u))), ROLES],
  ['R09', 'Đọc thanh toán / công nợ p0', db => getDocs(query(collection(db, 'fin_tx'), where('projectId', '==', 'p0'))), ['u1', 'u7']],
  ['R10', 'Đọc nhật ký phân quyền', db => getDocs(collection(db, 'perm_audit')), ['u1', 'u10']],
  ['R11', 'Đọc mọi công việc + đơn', db => getDocs(collection(db, 'tasks')), ['u1']],
  ['R12', 'Đọc mọi đơn từ (kind=form)', db => getDocs(query(collection(db, 'tasks'), where('kind', '==', 'form'))), ['u1', 'u7']],
  ['W01', 'Tự cấp quyền tài chính cho mình', (db, u) => { const b = audit(db, 'x' + u, u, { by: u }); b.update(doc(db, 'users', u), { profile: PROFILE[u], grants: { 'fin.contract.view': 'all' }, active: true, permAuditId: 'x' + u }); return b.commit(); }, []],
  ['W02', 'Cấp quyền tài chính cho u4, KHÔNG nhật ký', db => updateDoc(doc(db, 'users', 'u4'), { grants: { 'fin.contract.view': 'all' } }), []],
  ['W03', 'Cấp quyền tài chính cho u4, có nhật ký', (db, u) => { const b = writeBatch(db); b.set(doc(db, 'perm_audit', 'a1' + u), { target: 'u4', by: u, after: { profile: 'tk', grants: { 'fin.contract.view': 'all' }, active: true } }); b.update(doc(db, 'users', 'u4'), { profile: 'tk', grants: { 'fin.contract.view': 'all' }, active: true, permAuditId: 'a1' + u }); return b.commit(); }, ['u1']],
  ['W04', 'Đổi u3 sang Kế toán, có nhật ký', (db, u) => { const b = writeBatch(db); b.set(doc(db, 'perm_audit', 'a2' + u), { target: 'u3', by: u, after: { profile: 'kt', grants: {}, active: true } }); b.update(doc(db, 'users', 'u3'), { profile: 'kt', grants: {}, active: true, permAuditId: 'a2' + u }); return b.commit(); }, ['u1']],
  ['W05', 'Đổi u4 TK → HS (không tài chính), có nhật ký', (db, u) => { const b = writeBatch(db); b.set(doc(db, 'perm_audit', 'a3' + u), { target: 'u4', by: u, after: { profile: 'hs', grants: {}, active: true } }); b.update(doc(db, 'users', 'u4'), { profile: 'hs', grants: {}, active: true, permAuditId: 'a3' + u }); return b.commit(); }, ['u1', 'u10']],
  ['W06', 'Khóa tài khoản Kế toán u7, có nhật ký', (db, u) => { const b = writeBatch(db); b.set(doc(db, 'perm_audit', 'a4' + u), { target: 'u7', by: u, after: { profile: 'kt', grants: {}, active: false } }); b.update(doc(db, 'users', 'u7'), { profile: 'kt', grants: {}, active: false, permAuditId: 'a4' + u }); return b.commit(); }, ['u1']],
  ['W07', 'Tạo tài khoản hồ sơ BGĐ', (db, u) => { const b = writeBatch(db); b.set(doc(db, 'perm_audit', 'a5' + u), { target: 'nx' + u, by: u, after: { profile: 'bgd', grants: {}, active: true } }); b.set(doc(db, 'users', 'nx' + u), { name: 'x', profile: 'bgd', grants: {}, active: true, permAuditId: 'a5' + u }); return b.commit(); }, ['u1']],
  ['W08', 'Tạo tài khoản NV thi công', (db, u) => { const b = writeBatch(db); b.set(doc(db, 'perm_audit', 'a6' + u), { target: 'ny' + u, by: u, after: { profile: 'tc', grants: {}, active: true } }); b.set(doc(db, 'users', 'ny' + u), { name: 'x', profile: 'tc', grants: {}, active: true, permAuditId: 'a6' + u }); return b.commit(); }, ['u1', 'u10']],
  ['W09', 'Xóa nhật ký phân quyền', db => deleteDoc(doc(db, 'perm_audit', 'seed1')), []],
  ['W10', 'Đổi nhân sự p0 (PM là u8)', db => updateDoc(doc(db, 'projects', 'p0'), { team: { pm: 'u8', lead: 'u3', design: ['u6'] } }), ['u1', 'u8']],
  ['W11', 'Đổi nhân sự p5', db => updateDoc(doc(db, 'projects', 'p5'), { team: { pm: 'u1', design: ['u6'] } }), ['u1']],
  ['W12', 'Xóa công trình', db => deleteDoc(doc(db, 'projects', 'p0')), []],
  ['W13', 'Sửa dự toán ban đầu đã chốt', db => updateDoc(doc(db, 'project_budget', 'p0'), { base: { vt: 1 } }), []],
  ['W14', 'Duyệt điều chỉnh do u8 đề nghị', (db, u) => updateDoc(doc(db, 'project_budget', 'p0', 'adjustments', 'a1'), { status: 'approved', dBy: u, dAt: 1 }), ['u1']],
  ['W16', 'Xóa lịch sử điều chỉnh', db => deleteDoc(doc(db, 'project_budget', 'p0', 'adjustments', 'a1')), []],
  ['W17', 'Ghi chi phí "phiếu xuất" giả', (db, u) => setDoc(doc(db, 'project_costs', 'p0', 'entries', 'px_FAKE1'), { cat: 'vt', amount: 1, by: u }), []],
  ['W18', 'Ghi chi phí tay đã xác nhận', (db, u) => setDoc(doc(db, 'project_costs', 'p0', 'entries', 'm_t' + u), { cat: 'nc', amount: 1, by: u, confirmed: true }), ['u1', 'u7']],
  ['W19', 'Ghi chi phí tay chờ xác nhận', (db, u) => setDoc(doc(db, 'project_costs', 'p0', 'entries', 'm_w' + u), { cat: 'nc', amount: 1, by: u, confirmed: false }), ['u1', 'u7', 'u8']],
  ['W20', 'Sửa số tiền bút toán', db => updateDoc(doc(db, 'project_costs', 'p0', 'entries', 'px_mv1'), { amount: 0 }), []],
  ['W21', 'Xóa bút toán', db => deleteDoc(doc(db, 'project_costs', 'p0', 'entries', 'px_mv1')), []],
  ['W22', 'Đảo sai số tiền', (db, u) => setDoc(doc(db, 'project_costs', 'p0', 'entries', 'r_px_mv1'), { cat: 'vt', amount: -1, by: u }), []],
  ['W23', 'Đảo đúng số tiền', (db, u) => setDoc(doc(db, 'project_costs', 'p0', 'entries', 'r_px_mv1'), { cat: 'vt', amount: -50, by: u }), ['u1', 'u7']],
  ['W24', 'Ghi "thực nhận" không có phiếu', (db, u) => setDoc(doc(db, 'project_costs', 'p0', 'entries', 'rcv_NOPE1'), { cat: 'vt', amount: 5, by: u }), []],
  ['W25', 'Ghi thanh toán cho đơn không tồn tại', (db, u) => setDoc(doc(db, 'fin_tx', 'pay_NOFORM'), { type: 'payment', amount: 1, by: u }), []],
  ['W26', 'Lập phiếu kho không kèm sổ giá', (db, u) => setDoc(doc(db, 'stock_moves', 'mvX' + u), { type: 'out', byUid: u, items: [] }), []],
  ['W27', 'Lập phiếu kho kèm sổ giá', (db, u) => { const b = writeBatch(db); b.set(doc(db, 'stock_move_costs', 'mvY' + u), { lines: [], total: 0 }); b.set(doc(db, 'stock_moves', 'mvY' + u), { type: 'in', byUid: u, items: [] }); return b.commit(); }, ['u1', 'u9']],
  ['W28', 'Sửa phiếu kho đã lập', db => updateDoc(doc(db, 'stock_moves', 'mv1'), { note: 'x' }), []],
  ['W29', 'Ghi giá vào items', db => updateDoc(doc(db, 'items', 'i1'), { price: 1 }), []],
  ['W30', 'Đổi phương pháp tính giá', db => setDoc(doc(db, 'meta', 'costing'), { method: 'last' }), ['u1']],
  ['W31', 'Sửa nội dung đơn đã duyệt', db => updateDoc(doc(db, 'tasks', 'f1'), { form: { total: 999 } }), []],
  ['W32', 'Xóa đơn đã duyệt', db => deleteDoc(doc(db, 'tasks', 'f1')), []],
  ['W33', 'Giao việc thuộc p0', (db, u) => setDoc(doc(db, 'tasks', 'tz' + u), { title: 'x', projectId: 'p0', memberUids: [u, 'u3'] }), ['u1', 'u8']],
  ['W34', 'Dời hạn việc của p5', db => updateDoc(doc(db, 'tasks', 't5'), { due: '2030-01-01' }), ['u1']],
];
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-arcotek', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } }); });
after(async () => { await env.cleanup(); });
for (const [code, label, fn, allowed] of CASES) for (const uid of ROLES) {
  test(`${code} ${uid} · ${label} → ${allowed.includes(uid) ? 'cho phép' : 'chặn'}`, async () => {
    await seed(); const p = fn(DB(uid), uid);
    await (allowed.includes(uid) ? assertSucceeds(p) : assertFails(p));
  });
}
test('L01 Tài khoản bị khóa không đọc được cả việc của chính mình', async () => { await seed(); await assertFails(getDoc(doc(DB('ulock'), 'tasks', 'tme'))); });
test('L02 Chưa đăng nhập không đọc được gì', async () => { await seed(); await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'projects', 'p0'))); });
