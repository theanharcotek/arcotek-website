// Kiểm thử Firestore Rules THẬT bằng Firebase Emulator – chỉ project giả "demo-arcotek", dữ liệu giả lập.
// Không kết nối dự án thật, không cần tài khoản Google, không cần billing.
// Chạy:  npm install   rồi   npm test     (cần Node 18+ và Java 11+)
import { EMU } from './lib/emu-host.mjs';
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, writeBatch, orderBy, startAt, endAt, limit, getCountFromServer, serverTimestamp, Timestamp } from './lib/firestore-dau.mjs';   // GĐ 2.3.4.1: ghi kèm dấu thay đổi máy chủ _u như mã web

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
    // GĐ 2.3.2 – dữ liệu ĐỐI CHỨNG dùng chung cho Rules chính và Q1-R (cùng ID, cùng nội dung, cùng kỳ vọng)
    await S('tasks/vf1', { kind: 'form', formType: 'thanhtoan', memberUids: ['u3'], form: { total: 5000, data: {} } });
    await S('tasks/vn1', { kind: 'form', formType: 'nghi', memberUids: ['u3'], form: { total: 0, data: {} } });
    await S('tasks/vc1', { kind: 'form', formType: 'congtac', hasCost: true, memberUids: ['u3'], form: { total: 800, data: {} } });
    await S('tasks/vc0', { kind: 'form', formType: 'congtac', hasCost: false, memberUids: ['u3'], form: { total: 0, data: {} } });
    // GĐ 2.3.2 – số dư đầu kỳ
    const OBC = { cutoff: 1, items: { i1: { qty: 1, value: 10 } }, hash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', hashQty: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', status: 'cho-ky', createdBy: 'u7', at: 1 };
    await S('opening_balance/ob1', OBC); await S('opening_balance/ob2', OBC);
    await S('opening_balance/ob2/sign/kho', { uid: 'u9', hash: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', at: 2, evidenceSha: 'cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc' });
    await S('opening_balance/ob2/sign/ketoan', { uid: 'u7', hash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', at: 2, evidenceSha: 'dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd' });
    // GĐ 2.3.3 – đợt chốt sổ đang mở (cs1) để thử sửa / kết thúc
    await S('chot_so/cs1', { cutoff: 1, openFrom: 2, openUntil: 3, signers: { kho: 'u9', ketoan: 'u7', bgd: 'u1' }, maxItems: 10, status: 'mo', createdBy: 'u1', createdTs: Timestamp.now() });
    await S('tasks/fn1', { kind: 'form', formType: 'nghi', memberUids: ['u4'], form: { total: 0, data: {} } });
    await S('tasks/fct', { kind: 'form', formType: 'congtac', hasCost: true, memberUids: ['u6'], form: { total: 800, data: {} } });
    await S('tasks/f2', { kind: 'form', formType: 'thanhtoan', memberUids: ['u3', 'u7'], completedAt: 1, form: { total: 100, data: { projectId: 'p0', refpo: '', alloc: [{ projectId: 'p0', cat: 'nc', amount: 100, cum: 100 }] } } });
    await S('tasks/f3', { kind: 'form', formType: 'thanhtoan', memberUids: ['u3', 'u6'], steps: [{ status: 'pending' }], form: { total: 300, data: { projectId: 'p0', alloc: [{ projectId: 'p0', cat: 'nc', amount: 300, cum: 300 }] } } });
    await S('tasks/fpo', { kind: 'form', formType: 'mua', memberUids: ['u3', 'u1'], completedAt: 1, form: { total: 100, data: { projectId: 'p0', nhanhang: 'Giao thẳng công trình', items: [{ ten: 'ống', sl: 10, gia: 10 }] } } });
    // GĐ 2.3.1 – nhận hàng theo dòng
    await S('receipts/rOld', { poId: 'fpo', projectId: 'p0', mode: 'site', by: 'u7', status: 'xong', plan: [{ i: 0, qty: 2, price: 10 }], at: 1 });
    await S('receipts/rOld/lines/0', { qty: 2, price: 10, at: 1 });
    await S('po_track/fpo/lines/0', { ord: 10, rcv: 2, extra: 0, last: 'rOld_0', at: 1 });
    await S('po_over/ov1', { poId: 'fpo', line: 0, qty: 2, reason: 'hao hụt cắt ống', status: 'pending', by: 'u9', at: 1 });
    await S('tasks/fpk', { kind: 'form', formType: 'mua', memberUids: ['u9'], completedAt: 1, form: { total: 100, data: { nhanhang: 'Nhập kho', items: [{ ten: 'van', sl: 5, gia: 20 }] } } });
    await S('receipts/rK', { poId: 'fpk', mode: 'kho', by: 'u9', status: 'xong', plan: [{ i: 0, qty: 3 }], at: 1 });
    // GĐ 2.3.3 – vòng đời phiếu: rP (u7, 1/2 dòng, mới), rS (u7, 1/3 dòng, quá 24 giờ), rE (u7, 0 dòng, mới)
    const RP = (n, done, ts) => ({ poId: 'fpo', projectId: 'p0', mode: 'site', by: 'u7', status: 'dang-ghi', plan: Array.from({ length: n }, (_, i) => ({ i, qty: 1, price: 10 })), nDone: done, totDone: done * 10, ts, at: 1 });
    await S('receipts/rP', RP(2, 1, Timestamp.now())); await S('receipts/rP/lines/0', { qty: 1, price: 10, at: 1 });
    await S('receipts/rS', RP(3, 1, Timestamp.fromMillis(Date.now() - 25 * 3600e3))); await S('receipts/rS/lines/0', { qty: 1, price: 10, at: 1 });
    await S('receipts/rE', RP(2, 0, Timestamp.now()));
    await S('users/u8g', { name: 'u8g', profile: 'qlct', grants: { 'task.assignInternal': true }, active: true });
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
  // ---------- GĐ 2.3 / 2.3.1 (bản 2.3.1 CHƯA chạy trên Emulator tại thời điểm bàn giao) ----------
  // GĐ 2.3.2 – ĐỐI CHỨNG phân quyền đọc đơn (giống hệt ở rules.test.mjs và rules.q1r.test.mjs): Kế toán (u7) xem đơn tài chính;
  // QLCT (u8) KHÔNG xem đơn không liên quan; không ai ngoài BGĐ / người trong đơn xem đơn nghỉ phép, công tác không chi phí
  ['V01', 'Đọc đơn thanh toán của u3', db => getDoc(doc(db, 'tasks', 'vf1')), ['u1', 'u3', 'u7']],
  ['V02', 'Đọc đơn nghỉ phép của u3', db => getDoc(doc(db, 'tasks', 'vn1')), ['u1', 'u3']],
  ['V03', 'Đọc đơn công tác CÓ chi phí của u3', db => getDoc(doc(db, 'tasks', 'vc1')), ['u1', 'u3', 'u7']],
  ['V04', 'Đọc đơn công tác KHÔNG chi phí của u3', db => getDoc(doc(db, 'tasks', 'vc0')), ['u1', 'u3']],
  // ---- GĐ 2.3.2: số dư đầu kỳ – Thủ kho ký SL, Kế toán ký giá trị, BGĐ phê duyệt; nội dung bất biến; gắn băm + bằng chứng ----
  ['O01', 'Lập số dư đầu kỳ (băm hợp lệ, mốc chốt đã qua)', (db, u) => setDoc(doc(db, 'opening_balance', 'on' + u), { cutoff: 1, items: {}, hash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', hashQty: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', status: 'cho-ky', createdBy: u, at: 2 }), []],   // KỲ VỌNG ĐỔI GĐ 2.3.3 (trước: ['u1', 'u7']): Rules chính KHÔNG cho lập / ký số dư – chỉ chế độ chốt sổ (rules.chotso.test.mjs)
  ['O02', 'Sửa số dư đầu kỳ đã lập', db => updateDoc(doc(db, 'opening_balance', 'ob1'), { items: { i1: { qty: 1, value: 99 } } }), []],
  ['O03', 'Thủ kho ký SỐ LƯỢNG (đúng băm SL, có bằng chứng)', (db, u) => setDoc(doc(db, 'opening_balance', 'ob1', 'sign', 'kho'), { uid: u, hash: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', at: 3, evidenceSha: 'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee' }), []],   // KỲ VỌNG ĐỔI GĐ 2.3.3 (trước: ['u9']): Rules chính KHÔNG cho lập / ký số dư – chỉ chế độ chốt sổ (rules.chotso.test.mjs)
  ['O04', 'Ký số lượng với băm KHÁC nội dung đã lập', (db, u) => setDoc(doc(db, 'opening_balance', 'ob1', 'sign', 'kho'), { uid: u, hash: 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff', at: 3, evidenceSha: 'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee' }), []],
  ['O05', 'Kế toán ký GIÁ TRỊ (đúng băm)', (db, u) => setDoc(doc(db, 'opening_balance', 'ob1', 'sign', 'ketoan'), { uid: u, hash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', at: 3, evidenceSha: 'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee' }), []],   // KỲ VỌNG ĐỔI GĐ 2.3.3 (trước: ['u7']): Rules chính KHÔNG cho lập / ký số dư – chỉ chế độ chốt sổ (rules.chotso.test.mjs)
  ['O06', 'BGĐ phê duyệt khi đã đủ chữ ký thủ kho + kế toán', (db, u) => setDoc(doc(db, 'opening_balance', 'ob2', 'sign', 'bgd'), { uid: u, hash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', at: 3, evidenceSha: 'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee' }), []],   // KỲ VỌNG ĐỔI GĐ 2.3.3 (trước: ['u1']): Rules chính KHÔNG cho lập / ký số dư – chỉ chế độ chốt sổ (rules.chotso.test.mjs)
  ['O07', 'BGĐ phê duyệt khi CHƯA đủ chữ ký', (db, u) => setDoc(doc(db, 'opening_balance', 'ob1', 'sign', 'bgd'), { uid: u, hash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', at: 3, evidenceSha: 'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee' }), []],
  ['O08', 'Ký KHÔNG có bằng chứng biên bản', (db, u) => setDoc(doc(db, 'opening_balance', 'ob1', 'sign', 'ketoan'), { uid: u, hash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', at: 3, evidenceSha: '' }), []],
  ['O09', 'Ký thay người khác (uid khác người đăng nhập)', (db, u) => setDoc(doc(db, 'opening_balance', 'ob1', 'sign', 'ketoan'), { uid: 'u7', hash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', at: 3, evidenceSha: 'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee' }), []],   // KỲ VỌNG ĐỔI GĐ 2.3.3 (trước: ['u7']): Rules chính KHÔNG cho lập / ký số dư – chỉ chế độ chốt sổ (rules.chotso.test.mjs)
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
  // ---- GĐ 2.3.1: nhận hàng theo dòng (thay X11–X15 của 2.3) ----
  ['X11', 'Nhận 1 dòng trong 100% (phiếu + dòng + lũy kế + chi phí, giao dịch nhỏ)', (db, u) => rcvLine(db, u, 'rA' + u, 'fpo', 'site', 0, 4, 10, 2), ['u1', 'u7', 'u8']],
  ['X12', 'Nhận 1 dòng VƯỢT 100% SL đặt', (db, u) => rcvLine(db, u, 'rB' + u, 'fpo', 'site', 0, 11, 10, 2), []],
  ['X13', 'Phát lại dòng phiếu nhận cũ vào lũy kế', db => updateDoc(doc(db, 'po_track', 'fpo', 'lines', '0'), { rcv: 4, last: 'rOld_0', at: 3 }), []],
  ['X14', 'Duyệt đề nghị nhận vượt (dòng 0) + cộng extra cùng giao dịch', (db, u) => { const b = writeBatch(db); b.update(doc(db, 'po_over', 'ov1'), { status: 'approved', aBy: u, aAt: 3 }); b.update(doc(db, 'po_track', 'fpo', 'lines', '0'), { extra: 2, last: 'ov_ov1', at: 3 }); return b.commit(); }, ['u1']],
  ['X15', 'Phiếu nhập kho tự khai đơn mua (không gắn phiếu nhận)', (db, u) => { const b = writeBatch(db); b.set(doc(db, 'stock_move_costs', 'mvP' + u), { lines: [], total: 0 }); b.set(doc(db, 'stock_moves', 'mvP' + u), { type: 'in', byUid: u, items: [], poId: 'fpk' }); return b.commit(); }, []],
  ['X21', 'Giao việc nội bộ (không gắn công trình)', (db, u) => setDoc(doc(db, 'tasks', 'ti' + u), { title: 'nội bộ', memberUids: [u, 'u4'] }), ['u1']],
  ['X22', 'Phiếu nhập kho gắn phiếu nhận kho đã hoàn tất (1 lần)', (db, u) => { const b = writeBatch(db); b.set(doc(db, 'stock_move_costs', 'mvK' + u), { lines: [], total: 0 }); b.set(doc(db, 'stock_moves', 'mvK' + u), { type: 'in', byUid: u, items: [], poId: 'fpk', rcvId: 'rK' }); b.update(doc(db, 'receipts', 'rK'), { stockMoveId: 'mvK' + u }); return b.commit(); }, ['u9']],
  // ---- GĐ 2.3.1: tìm kiếm / đếm phía máy chủ – truy vấn luôn kèm điều kiện phạm vi ----
  ['S01', 'Tìm theo mã trong việc mình tham gia (memberUids + khoảng mã)', (db, u) => getDocs(query(collection(db, 'tasks'), where('memberUids', 'array-contains', u), orderBy('code'), startAt('GV25'), endAt('GV25\uf8ff'), limit(20))), ROLES],
  ['S02', 'Tìm theo mã trên TOÀN BỘ tasks (không điều kiện phạm vi)', db => getDocs(query(collection(db, 'tasks'), orderBy('code'), startAt('GV25'), endAt('GV25\uf8ff'), limit(20))), ['u1']],
  ['S03', 'Đếm việc mình tham gia đang làm (đếm trên máy chủ)', (db, u) => getCountFromServer(query(collection(db, 'tasks'), where('memberUids', 'array-contains', u), where('completedAt', '==', null))), ROLES],
  ['S04', 'Tìm mã trong nhóm đơn tài chính', db => getDocs(query(collection(db, 'tasks'), where('kind', '==', 'form'), where('formType', 'in', ['mua', 'vattu', 'tamung', 'thanhtoan']), orderBy('code'), startAt('DT'), endAt('DT\uf8ff'), limit(20))), ['u1', 'u7']],
  // ---- GĐ 2.3.3: vòng đời phiếu nhận (đóng một phần / hủy / quá hạn / khai tiến độ) ----
  ['X24', 'Người lập đóng "một phần" phiếu 1/2 dòng, có lý do', (db, u) => updateDoc(doc(db, 'receipts', 'rP'), { status: 'mot-phan', closedAt: 3, closedBy: u, closeTs: serverTimestamp(), closeReason: 'NCC giao thiếu' }), ['u7']],
  ['X25', 'Đánh dấu "xong" phiếu mới 1/2 dòng', (db, u) => updateDoc(doc(db, 'receipts', 'rP'), { status: 'xong', closedAt: 3, closedBy: u, closeTs: serverTimestamp(), doneAt: 3, nLines: 2 }), []],
  ['X26', 'Hủy phiếu chưa có dòng (có lý do)', (db, u) => updateDoc(doc(db, 'receipts', 'rE'), { status: 'huy', closedAt: 3, closedBy: u, closeTs: serverTimestamp(), closeReason: 'lập nhầm phiếu' }), ['u7']],
  ['X27', 'BGĐ đóng phiếu "đang ghi" quá 24 giờ của người khác', (db, u) => updateDoc(doc(db, 'receipts', 'rS'), { status: 'mot-phan', closedAt: 3, closedBy: u, closeTs: serverTimestamp(), closeReason: 'người lập bỏ dở' }), ['u1', 'u7']],
  ['X28', 'Khai tiến độ phiếu (nDone + 1) không kèm dòng mới', db => updateDoc(doc(db, 'receipts', 'rP'), { nDone: 2, totDone: 20, lastLine: 1, lastAt: 3 }), []],
  // ---- GĐ 2.3.3: đợt chốt sổ (lập trước khi khóa ghi, Rules chính) + cờ bảo trì ----
  ['K01', 'BGĐ lập đợt chốt sổ: 3 người ký đúng hồ sơ, khác nhau, khung giờ ≤ 3 ngày', (db, u) => setDoc(doc(db, 'chot_so', 'csk' + u), { cutoff: Math.floor(Date.now() - 3600e3), openFrom: Math.floor(Date.now() - 60e3), openUntil: Math.floor(Date.now() + 3600e3), signers: { kho: 'u9', ketoan: 'u7', bgd: 'u1' }, maxItems: 100, status: 'mo', createdBy: u, createdTs: serverTimestamp() }), ['u1']],
  ['K02', 'Lập đợt chốt với người ký sai hồ sơ (Thủ kho = NV thi công)', (db, u) => setDoc(doc(db, 'chot_so', 'csk' + u), { cutoff: Math.floor(Date.now() - 3600e3), openFrom: Math.floor(Date.now() - 60e3), openUntil: Math.floor(Date.now() + 3600e3), signers: { kho: 'u3', ketoan: 'u7', bgd: 'u1' }, maxItems: 100, status: 'mo', createdBy: u, createdTs: serverTimestamp() }), []],
  ['K03', 'Lập đợt chốt một người giữ hai vai (Kế toán = BGĐ)', (db, u) => setDoc(doc(db, 'chot_so', 'csk' + u), { cutoff: Math.floor(Date.now() - 3600e3), openFrom: Math.floor(Date.now() - 60e3), openUntil: Math.floor(Date.now() + 3600e3), signers: { kho: 'u9', ketoan: 'u1', bgd: 'u1' }, maxItems: 100, status: 'mo', createdBy: u, createdTs: serverTimestamp() }), []],
  ['K04', 'Sửa người ký của đợt chốt đã lập', db => updateDoc(doc(db, 'chot_so', 'cs1'), { signers: { kho: 'u9', ketoan: 'u7', bgd: 'u10' } }), []],
  ['K05', 'BGĐ kết thúc đợt chốt (sau chuyển đổi)', (db, u) => updateDoc(doc(db, 'chot_so', 'cs1'), { status: 'dong', closedBy: u, closedTs: serverTimestamp() }), ['u1']],
  ['K07', 'Bật chế độ tiết kiệm hạn mức', (db, u) => setDoc(doc(db, 'system', 'tiet_kiem'), { on: true, by: u, byTs: serverTimestamp() }), ['u1', 'u10']],
  ['K08', 'Máy khách tự ghi trạng thái sao lưu', (db, u) => setDoc(doc(db, 'system', 'sao_luu'), { lastAt: 1, by: u, byTs: serverTimestamp() }), []],
  ['K09', 'Ghi lịch sử cảnh báo hạn mức (≤ 20 mục)', (db, u) => setDoc(doc(db, 'system', 'canh_bao'), { list: [{ at: 1, lvl: 60 }], by: u, byTs: serverTimestamp() }), ['u1', 'u10']],
  ['K06', 'Bật cờ bảo trì (trước khi dán Rules bảo trì / chốt sổ)', (db, u) => setDoc(doc(db, 'system', 'bao_tri'), { active: true, since: 1, by: u, byTs: serverTimestamp(), mode: 'chot-so' }), ['u1']],
  ['X23', 'Sửa dòng phiếu nhận đã ghi', db => updateDoc(doc(db, 'receipts', 'rOld', 'lines', '0'), { qty: 1 }), []],
  ['X16', 'Liên kết chứng từ cũ (doc_links) có căn cứ', (db, u) => setDoc(doc(db, 'doc_links', 'f2'), { refPo: 'fpo', note: 'khớp số hóa đơn', by: u, at: 1 }), ['u1', 'u7']],
  ['X17', 'Sửa liên kết chứng từ đã lập', (db, u) => setDoc(doc(db, 'doc_links', 'fL'), { refPo: 'fpo', note: 'sửa lại liên kết', by: u, at: 2 }), []],
  ['X18', 'Dời hạn việc của p0 (u3 là Chỉ huy trưởng)', db => updateDoc(doc(db, 'tasks', 't0'), { due: '2030-01-01' }), ['u1', 'u8', 'u3']],
  ['X19', 'Sửa thông tin CT p0 (Chỉ huy trưởng không có quyền PM)', db => updateDoc(doc(db, 'projects', 'p0'), { name: 'CT 0 mới' }), ['u1', 'u8']],
  ['X20', 'Đọc tin nhắn nhóm (thành viên u1, u3)', db => getDocs(collection(db, 'chats', 'g1', 'messages')), ['u1', 'u3']],
];
// ---- dữ liệu / thao tác dùng chung cho các ca GĐ 2.3
function formDoc(u, total, rows) { let c = 0; return { kind: 'form', formType: 'thanhtoan', memberUids: [u], form: { total, data: { alloc: rows.map(([projectId, cat, amount]) => ({ projectId, cat, amount, cum: (c += amount) })) } } }; }
// Một dòng nhận = 1 giao dịch nhỏ (phiếu đã có ở bước trước). prev = lũy kế hiện tại của dòng.
// GĐ 2.3.3: đầu phiếu có tiến độ do máy chủ kiểm (nDone / totDone / lastLine) và mốc thời gian máy chủ ts
async function rcvHeader(db, u, rid, po, mode, pid, n = 1) { await setDoc(doc(db, 'receipts', rid), { poId: po, mode, ...(pid ? { projectId: pid } : {}), by: u, status: 'dang-ghi', plan: Array.from({ length: n }, (_, i) => ({ i, qty: 1, ...(mode === 'site' ? { price: 10 } : {}) })), nDone: 0, totDone: 0, ts: serverTimestamp(), at: 1 }); }
async function rcvLine(db, u, rid, po, mode, i, q, price, prev, makeHeader = true, pid = 'p0') {
  if (makeHeader) await rcvHeader(db, u, rid, po, mode, mode === 'site' ? pid : null);
  const h = (await getDoc(doc(db, 'receipts', rid))).data(), b = writeBatch(db);
  b.update(doc(db, 'receipts', rid), { nDone: h.nDone + 1, totDone: h.totDone + (mode === 'site' ? q * price : 0), lastLine: i, lastAt: 2 });
  b.set(doc(db, 'receipts', rid, 'lines', String(i)), mode === 'site' ? { qty: q, price, at: 2 } : { qty: q, at: 2 });
  if (prev === null) b.set(doc(db, 'po_track', po, 'lines', String(i)), { ord: 10, rcv: q, extra: 0, last: rid + '_' + i, at: 2 });
  else b.update(doc(db, 'po_track', po, 'lines', String(i)), { rcv: prev + q, last: rid + '_' + i, at: 2 });
  if (mode === 'site') b.set(doc(db, 'project_costs', pid, 'entries', 'rcv_' + rid + '_' + i), { kind: 'actual', cat: 'vt', amount: q * price, by: u, confirmed: true });
  return b.commit();
}
function rcvBatch(db, u, rid, q) { const b = writeBatch(db);
  b.set(doc(db, 'receipts', rid), { poId: 'fpo', projectId: 'p0', by: u, dq: [q], total: q * 10, lines: [{ i: 0, qty: q, price: 10 }] });
  b.update(doc(db, 'po_track', 'fpo'), { rcv: [2 + q], lastSrc: 'rc_' + rid, at: 3 });
  b.set(doc(db, 'project_costs', 'p0', 'entries', 'rcv_' + rid), { kind: 'actual', cat: 'vt', amount: q * 10, by: u, confirmed: true });
  return b.commit(); }
before(async () => { env = await initializeTestEnvironment({ projectId: process.env.TEST_PROJECT || 'demo-arcotek', firestore: { rules: readFileSync('firestore.rules', 'utf8'), ...EMU() } }); });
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
    const r = (await getDoc(ref)).data();
    if (r.status !== 'pending') throw Error('Trạng thái thay đổi');
  });
}
// ---- GĐ 2.3.1: đơn mua nhiều dòng – mỗi dòng 1 giao dịch nhỏ; giao 2 lần (4 + 6), chặn vượt ở dòng cuối ----
for (const n of [1, 5, 10, 15, 20, 30, 50, 100]) {
  test(`N${String(n).padStart(3, '0')} Đơn mua ${n} dòng: nhận một phần + giao lần 2 đủ 100% mỗi dòng, chặn vượt`, async () => {
    await seed();
    await env.withSecurityRulesDisabled(async ctx => setDoc(doc(ctx.firestore(), 'tasks', 'fn' + n), { kind: 'form', formType: 'mua', memberUids: ['u1'], completedAt: 1, form: { total: n * 100, data: { projectId: 'p0', nhanhang: 'Giao thẳng công trình', items: Array.from({ length: n }, (_, i) => ({ ten: 'VT' + i, sl: 10, gia: 10 })) } } }));
    const db = DB('u1');
    await assertSucceeds(rcvHeader(db, 'u1', 'r1n' + n, 'fn' + n, 'site', 'p0', n));
    for (let i = 0; i < n; i++) await assertSucceeds(rcvLine(db, 'u1', 'r1n' + n, 'fn' + n, 'site', i, 4, 10, null, false));
    await assertSucceeds(rcvHeader(db, 'u1', 'r2n' + n, 'fn' + n, 'site', 'p0', n));
    for (let i = 0; i < n; i++) await assertSucceeds(rcvLine(db, 'u1', 'r2n' + n, 'fn' + n, 'site', i, 6, 10, 4, false));
    await assertSucceeds(rcvHeader(db, 'u1', 'r3n' + n, 'fn' + n, 'site', 'p0'));
    await assertFails(rcvLine(db, 'u1', 'r3n' + n, 'fn' + n, 'site', n - 1, 1, 10, 10, false));
    const t = await getDoc(doc(db, 'po_track', 'fn' + n, 'lines', String(n - 1))); if (t.data().rcv !== 10) throw Error('Lũy kế sai ' + t.data().rcv);
  });
}
test('C01 Hai người cùng nhận 6/10 trên cùng dòng đồng thời → đúng 1 người thành công, lũy kế 8', async () => {
  await seed(); const A = DB('u1'), B = DB('u7');
  await rcvHeader(A, 'u1', 'cA', 'fpo', 'site', 'p0'); await rcvHeader(B, 'u7', 'cB', 'fpo', 'site', 'p0');
  const r = await Promise.allSettled([rcvLine(A, 'u1', 'cA', 'fpo', 'site', 0, 6, 10, 2, false), rcvLine(B, 'u7', 'cB', 'fpo', 'site', 0, 6, 10, 2, false)]);
  const okN = r.filter(x => x.status === 'fulfilled').length; if (okN !== 1) throw Error('Số giao dịch thành công: ' + okN);
  const t = await getDoc(doc(A, 'po_track', 'fpo', 'lines', '0')); if (t.data().rcv !== 8) throw Error('Lũy kế ' + t.data().rcv);
});
test('C02 Phiếu bị ngắt giữa chừng: dòng đã ghi không ghi lại được; ghi tiếp dòng còn thiếu; đánh dấu xong', async () => {
  await seed(); await env.withSecurityRulesDisabled(async ctx => setDoc(doc(ctx.firestore(), 'tasks', 'fi'), { kind: 'form', formType: 'mua', memberUids: ['u1'], completedAt: 1, form: { total: 300, data: { projectId: 'p0', nhanhang: 'Giao thẳng công trình', items: [0, 1, 2].map(i => ({ ten: 'V' + i, sl: 10, gia: 10 })) } } }));
  const db = DB('u1'); await rcvHeader(db, 'u1', 'ri', 'fi', 'site', 'p0', 3);
  await assertSucceeds(rcvLine(db, 'u1', 'ri', 'fi', 'site', 0, 5, 10, null, false));
  await assertFails(rcvLine(db, 'u1', 'ri', 'fi', 'site', 0, 5, 10, 5, false));                    // ghi lại dòng 0 (thử lại) → chặn
  await assertSucceeds(rcvLine(db, 'u1', 'ri', 'fi', 'site', 1, 5, 10, null, false));
  await assertSucceeds(rcvLine(db, 'u1', 'ri', 'fi', 'site', 2, 5, 10, null, false));
  await assertSucceeds(updateDoc(doc(db, 'receipts', 'ri'), { status: 'xong', doneAt: 3, nLines: 3, closedAt: 3, closedBy: 'u1', closeTs: serverTimestamp() }));
  await assertFails(rcvLine(db, 'u1', 'ri', 'fi', 'site', 2, 1, 10, 5, false));                    // phiếu đã xong → không ghi thêm
});
test('G01 Quản lý được cấp task.assignInternal giao việc nội bộ', async () => { await seed(); await assertSucceeds(setDoc(doc(DB('u8g'), 'tasks', 'tg1'), { title: 'nội bộ', memberUids: ['u8g', 'u4'] })); });
test('L01 Tài khoản bị khóa không đọc được cả việc của chính mình', async () => { await seed(); await assertFails(getDoc(doc(DB('ulock'), 'tasks', 'tme'))); });
test('L02 Chưa đăng nhập không đọc được gì', async () => { await seed(); await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'projects', 'p0'))); });
