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
    // GĐ 2.3
    await S('tasks/t0', { title: 'việc p0', projectId: 'p0', memberUids: ['u8'], due: '2026-12-30' });
    await S('tasks/fn1', { kind: 'form', formType: 'nghi', memberUids: ['u4'], form: { total: 0, data: {} } });
    await S('tasks/fct', { kind: 'form', formType: 'congtac', hasCost: true, memberUids: ['u6'], form: { total: 800, data: {} } });
    await S('tasks/f2', { kind: 'form', formType: 'thanhtoan', memberUids: ['u3', 'u7'], completedAt: 1, form: { total: 100, data: { projectId: 'p0', refpo: '', alloc: [{ projectId: 'p0', cat: 'nc', amount: 100, cum: 100 }] } } });
    await S('tasks/f3', { kind: 'form', formType: 'thanhtoan', memberUids: ['u3', 'u6'], steps: [{ status: 'pending' }], form: { total: 300, data: { projectId: 'p0', alloc: [{ projectId: 'p0', cat: 'nc', amount: 300, cum: 300 }] } } });
    await S('tasks/fpo', { kind: 'form', formType: 'mua', memberUids: ['u3', 'u1'], completedAt: 1, form: { total: 100, data: { projectId: 'p0', nhanhang: 'Giao thẳng công trình', items: [{ ten: 'ống', sl: 10, gia: 10 }] } } });
    await S('po_track/fpo', { ord: [10], rcv: [2], extra: [0], lastSrc: 'rc_rOld', at: 1, mode: 'site' });
    await S('receipts/rOld', { poId: 'fpo', projectId: 'p0', by: 'u7', dq: [2], total: 20 });
    await S('po_over/ov1', { poId: 'fpo', dq: [2], reason: 'hao hụt cắt ống', status: 'pending', by: 'u9', at: 1 });
    await S('doc_links/fL', { refPo: 'fpo', note: 'liên kết ban đầu', by: 'u7', at: 1 });
    await S('chats/g1', { type: 'group', memberUids: ['u1', 'u3'], createdBy: 'u1' });
    await S('chats/g1/messages/m1', { uid: 'u1', text: 'chào', t: 1 });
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
  // GĐ 2.3 – ĐỔI KỲ VỌNG theo quyết định 2 (kế toán không xem mọi đơn): cũ ['u1', 'u7'] → mới ['u1']
  ['R12', 'Đọc mọi đơn từ (kind=form)', db => getDocs(query(collection(db, 'tasks'), where('kind', '==', 'form'))), ['u1']],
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
  // GĐ 2.3 – ĐỔI KỲ VỌNG theo quyết định 4 (u3 là Chỉ huy trưởng p0 → giao việc hiện trường p0): cũ ['u1', 'u8'] → mới ['u1', 'u8', 'u3']
  ['W33', 'Giao việc thuộc p0', (db, u) => setDoc(doc(db, 'tasks', 'tz' + u), { title: 'x', projectId: 'p0', memberUids: [u, 'u3'] }), ['u1', 'u8', 'u3']],
  ['W34', 'Dời hạn việc của p5', db => updateDoc(doc(db, 'tasks', 't5'), { due: '2030-01-01' }), ['u1']],
  // ---------- GĐ 2.3 (CHƯA chạy trên Emulator tại thời điểm bàn giao) ----------
  ['X01', 'Đọc đơn tài chính (kind=form, formType in nhóm tài chính)', db => getDocs(query(collection(db, 'tasks'), where('kind', '==', 'form'), where('formType', 'in', ['mua', 'vattu', 'tamung', 'thanhtoan']))), ['u1', 'u7']],
  ['X02', 'Đọc đơn công tác có chi phí', db => getDocs(query(collection(db, 'tasks'), where('kind', '==', 'form'), where('formType', '==', 'congtac'), where('hasCost', '==', true))), ['u1', 'u7']],
  ['X03', 'Đọc đơn nghỉ phép của u4', db => getDoc(doc(db, 'tasks', 'fn1')), ['u1', 'u4']],
  ['X04', 'Cấp kho.op cho u4, có nhật ký', (db, u) => { const b = writeBatch(db); b.set(doc(db, 'perm_audit', 'ak' + u), { target: 'u4', by: u, after: { profile: 'tk', grants: { 'kho.op': true }, active: true } }); b.update(doc(db, 'users', 'u4'), { profile: 'tk', grants: { 'kho.op': true }, active: true, permAuditId: 'ak' + u }); return b.commit(); }, ['u1']],
  ['X05', 'Tạo đơn phân bổ vượt giá trị chứng từ', (db, u) => setDoc(doc(db, 'tasks', 'fa' + u), formDoc(u, 1000, [['p0', 'nc', 700], ['p5', 'vc', 500]])), []],
  ['X06', 'Tạo đơn phân bổ 2 CT hợp lệ', (db, u) => setDoc(doc(db, 'tasks', 'fb' + u), formDoc(u, 1000, [['p0', 'nc', 400], ['p5', 'vc', 500]])), ROLES],
  ['X07', 'Tạo đơn công tác có chi phí nhưng hasCost=false', (db, u) => setDoc(doc(db, 'tasks', 'fc' + u), { kind: 'form', formType: 'congtac', memberUids: [u], hasCost: false, form: { total: 800, data: {} } }), []],
  ['X08', 'Ghi bổ sung bút toán đơn đã duyệt, đúng số tiền', (db, u) => setDoc(doc(db, 'project_costs', 'p0', 'entries', 'tt_f2_0'), { kind: 'actual', cat: 'nc', amount: 100, by: u, confirmed: true }), ['u1', 'u7', 'u8']],
  ['X09', 'Ghi bút toán đơn đã duyệt, SAI số tiền', (db, u) => setDoc(doc(db, 'project_costs', 'p0', 'entries', 'tt_f2_0'), { kind: 'actual', cat: 'nc', amount: 999, by: u, confirmed: true }), []],
  ['X10', 'Duyệt bước cuối + ghi bút toán cùng giao dịch', (db, u) => { const b = writeBatch(db); b.update(doc(db, 'tasks', 'f3'), { steps: [{ status: 'done' }], completedAt: 2 }); b.set(doc(db, 'project_costs', 'p0', 'entries', 'tt_f3_0'), { kind: 'actual', cat: 'nc', amount: 300, by: u, confirmed: true }); return b.commit(); }, ['u3', 'u6']],
  ['X11', 'Thực nhận trong 100% SL đặt (po_track cùng giao dịch)', (db, u) => rcvBatch(db, u, 'rA' + u, 4), ['u1', 'u7', 'u8']],
  ['X12', 'Thực nhận VƯỢT 100% SL đặt', (db, u) => rcvBatch(db, u, 'rB' + u, 11), []],
  ['X13', 'Phát lại phiếu thực nhận cũ vào po_track', (db, u) => updateDoc(doc(db, 'po_track', 'fpo'), { rcv: [6], lastSrc: 'rc_rOld', at: 3 }), []],
  ['X14', 'Duyệt đề nghị nhận vượt + cộng extra cùng giao dịch', (db, u) => { const b = writeBatch(db); b.update(doc(db, 'po_over', 'ov1'), { status: 'approved', aBy: u, aAt: 3 }); b.update(doc(db, 'po_track', 'fpo'), { extra: [2], lastSrc: 'ov_ov1', at: 3 }); return b.commit(); }, ['u1']],
  ['X15', 'Phiếu nhập theo đơn mua KHÔNG cập nhật po_track', (db, u) => { const b = writeBatch(db); b.set(doc(db, 'stock_move_costs', 'mvP' + u), { lines: [], total: 0 }); b.set(doc(db, 'stock_moves', 'mvP' + u), { type: 'in', byUid: u, items: [], poId: 'fpo', poDq: [1] }); return b.commit(); }, []],
  ['X16', 'Liên kết chứng từ cũ (doc_links) có căn cứ', (db, u) => setDoc(doc(db, 'doc_links', 'f2'), { refPo: 'fpo', note: 'khớp số hóa đơn', by: u, at: 1 }), ['u1', 'u7']],
  ['X17', 'Sửa liên kết chứng từ đã lập', (db, u) => setDoc(doc(db, 'doc_links', 'fL'), { refPo: 'fpo', note: 'sửa lại liên kết', by: u, at: 2 }), []],
  ['X18', 'Dời hạn việc của p0 (u3 là Chỉ huy trưởng)', db => updateDoc(doc(db, 'tasks', 't0'), { due: '2030-01-01' }), ['u1', 'u8', 'u3']],
  ['X19', 'Sửa thông tin CT p0 (Chỉ huy trưởng không có quyền PM)', db => updateDoc(doc(db, 'projects', 'p0'), { name: 'CT 0 mới' }), ['u1', 'u8']],
  ['X20', 'Đọc tin nhắn nhóm (thành viên u1, u3)', db => getDocs(collection(db, 'chats', 'g1', 'messages')), ['u1', 'u3']],
];
// ---- dữ liệu / thao tác dùng chung cho các ca GĐ 2.3
function formDoc(u, total, rows) { let c = 0; return { kind: 'form', formType: 'thanhtoan', memberUids: [u], form: { total, data: { alloc: rows.map(([projectId, cat, amount]) => ({ projectId, cat, amount, cum: (c += amount) })) } } }; }
function rcvBatch(db, u, rid, q) { const b = writeBatch(db);
  b.set(doc(db, 'receipts', rid), { poId: 'fpo', projectId: 'p0', by: u, dq: [q], total: q * 10, lines: [{ i: 0, qty: q, price: 10 }] });
  b.update(doc(db, 'po_track', 'fpo'), { rcv: [2 + q], lastSrc: 'rc_' + rid, at: 3 });
  b.set(doc(db, 'project_costs', 'p0', 'entries', 'rcv_' + rid), { kind: 'actual', cat: 'vt', amount: q * 10, by: u, confirmed: true });
  return b.commit(); }
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-arcotek', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } }); });
after(async () => { await env.cleanup(); });
for (const [code, label, fn, allowed] of CASES) for (const uid of ROLES) {
  test(`${code} ${uid} · ${label} → ${allowed.includes(uid) ? 'cho phép' : 'chặn'}`, async () => {
    await seed(); const p = fn(DB(uid), uid);
    await (allowed.includes(uid) ? assertSucceeds(p) : assertFails(p));
  });
}
// W15 (từ bản RC2 extra.test.mjs, nay thuộc bộ chính thức): người đề nghị điều chỉnh không tự duyệt
for (const uid of ['u1', 'u7', 'u8']) {
  test('W15 ' + uid + ' không tự duyệt điều chỉnh do mình đề nghị', async () => {
    await seed(); const db = DB(uid), ref = doc(db, 'project_budget', 'p0', 'adjustments', 'self_' + uid);
    await assertSucceeds(setDoc(ref, { lineId: 'vt', amount: 1, by: uid, status: 'pending', at: 1 }));
    await assertFails(updateDoc(ref, { status: 'approved', dBy: uid, dAt: 2 }));
    const r = await env.withSecurityRulesDisabled(async ctx => (await getDoc(doc(ctx.firestore(), 'project_budget', 'p0', 'adjustments', 'self_' + uid))).data());
    if (r.status !== 'pending') throw Error('Trạng thái thay đổi');
  });
}
test('L01 Tài khoản bị khóa không đọc được cả việc của chính mình', async () => { await seed(); await assertFails(getDoc(doc(DB('ulock'), 'tasks', 'tme'))); });
test('L02 Chưa đăng nhập không đọc được gì', async () => { await seed(); await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'projects', 'p0'))); });
