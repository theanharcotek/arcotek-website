// GĐ 2.3.5.1 – P0 RÒ RỈ TÀI CHÍNH + E3 (memberUids) trên Firestore Emulator với Rules THẬT (firestore.rules sinh từ .tpl). Project demo-arcotek-taichinh.
// CHƯA CHẠY trong môi trường Claude (tải Emulator bị chặn) – kết quả chỉ có giá trị khi chạy bằng Emulator thật.
// Nhóm:
//   TCH-M*  ma trận 8 vai trò × (đọc trực tiếp, danh sách, dữ liệu xuất CSV) trên dữ liệu thử MỚI (du-lieu-pccc.mjs) – TRƯỚC khôi phục
//   TCH-R*  cùng ma trận SAU sao lưu → xóa sạch → khôi phục (bản sao trong bộ nhớ, ghi lại bằng Admin) – kiểm trước/sau như yêu cầu
//   TCH-L*  TÁI HIỆN lỗi gốc với dữ liệu thử 4f0920b (kỳ vọng: tk/qlct ĐỌC ĐƯỢC contract/avg/value/price → chứng minh dữ liệu cũ phải chuyển đổi)
//           rồi chuyển đổi bằng tach-tai-chinh trên đích cô lập → 0 rò rỉ cho mọi vai trò
//   TCH-W*  ghi: máy khách KHÔNG thể đưa trường tài chính vào tài liệu chung (items, projects, stock_moves, tasks, po_over)
//   TCH-E3* việc do QLCT giao: có assigner + assignee → cho phép; THIẾU assigner → từ chối (cùng Rules, cùng hàm taskMembers của app)
import { EMU } from './lib/emu-host.mjs';
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, collection, query, where, serverTimestamp } from 'firebase/firestore';
import { taoDuLieu, taoViec } from '../staging/scripts/full-dr/du-lieu-pccc.mjs';
import { taoDuLieu as taoCu } from '../staging/scripts/tai-chinh/cu/du-lieu-pccc-4f0920b.mjs';
import { kiemMaTran, ngucanh, VAI_TRO } from '../staging/scripts/qa-emulator/ma-tran-tai-chinh.mjs';
import { keHoach, apDungMap, quetMap } from '../staging/scripts/tai-chinh/tach-tai-chinh.mjs';
import { finLeaks, capCheck } from './model/perm-model.js';
let env;
const U = () => serverTimestamp();
async function nap(D) { await env.clearFirestore(); await env.withSecurityRulesDisabled(async ctx => { const db = ctx.firestore(); for (const [p, d] of D) await setDoc(doc(db, ...p.split('/')), d); }); }
async function saoLuu() { const M = new Map(); await env.withSecurityRulesDisabled(async ctx => { const db = ctx.firestore();
  for (const c of ['users', 'projects', 'items', 'item_costs', 'catalog', 'stock_moves', 'stock_move_costs', 'project_fin', 'project_budget', 'project_findocs', 'receipts', 'tasks', 'fin_tx', 'meta', 'system', 'po_over', 'perm_audit', 'templates']) for (const d of (await getDocs(collection(db, c))).docs) M.set(c + '/' + d.id, d.data());
  for (const p of [...M.keys()].filter(k => /^projects\//.test(k))) for (const d of (await getDocs(collection(db, p.replace('projects', 'project_costs'), 'entries'))).docs) M.set(`${p.replace('projects', 'project_costs')}/entries/${d.id}`, d.data());
  for (const p of [...M.keys()].filter(k => /^receipts\//.test(k))) for (const d of (await getDocs(collection(db, p, 'lines'))).docs) M.set(`${p}/lines/${d.id}`, d.data()); }); return M; }
const api = uid => { const db = env.authenticatedContext(uid).firestore();
  return { get: async p => { const s = await getDoc(doc(db, ...p.split('/'))); return s.exists() ? s.data() : null; },
    list: async (col, w) => { const s = await getDocs(w ? query(collection(db, ...col.split('/')), where(...w)) : collection(db, ...col.split('/'))); return s.docs.map(d => ({ path: d.ref.path, data: d.data() })); } }; };
const bang = D => { const users = {}, projects = {}; for (const [p, d] of D) { if (/^users\/[^/]+$/.test(p)) users[p.split('/')[1]] = d; if (/^projects\/[^/]+$/.test(p)) projects[p.split('/')[1]] = { id: p.split('/')[1], ...d }; } return { users, projects }; };
const MOI = taoDuLieu({}).docs;
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-arcotek-taichinh', firestore: { rules: readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8'), ...EMU() } }); });
after(async () => { await env.cleanup(); });
const chayMaTran = async (D, nhan) => { const { users, projects } = bang(D), kq = await kiemMaTran(api, users, projects, ngucanh(D)); return kq; };
for (const [nhom, lay] of [['TCH-M', async () => { await nap(MOI); return MOI; }], ['TCH-R', async () => { await nap(MOI); const B = await saoLuu(); await env.clearFirestore(); await nap(B); return B; }]])
  for (const uid of VAI_TRO) test(`${nhom}-${uid}: ma trận tài chính ${nhom === 'TCH-M' ? 'TRƯỚC' : 'SAU'} khôi phục – đọc trực tiếp / danh sách / dữ liệu xuất`, async () => {
    const D = await lay(), kq = (await chayMaTran(D)).filter(x => x.uid === uid), sai = kq.filter(x => !x.dat);
    assert.ok(kq.length >= 16, 'thiếu phép kiểm'); assert.deepStrictEqual(sai.map(x => `${x.ten}: kỳ vọng ${x.kyVong}, thực tế ${x.thucTe}${x.roRi.length ? ', rò rỉ ' + x.roRi.join('/') : ''}`), []); });
test('TCH-L1: TÁI HIỆN lỗi gốc – dữ liệu 4f0920b: u-tk đọc được projects.contract, items.avg/value, catalog.price (Rules đọc đúng, dữ liệu sai chỗ)', async () => {
  const C = taoCu({}).docs; await nap(C); const a = api('u-tk'), p = await a.get('projects/ACT-2027-001'), i = await a.get('items/DB-KHOI'), c = await a.get('catalog/DB-KHOI');
  assert.ok(finLeaks('projects/ACT-2027-001', p).includes('contract') && finLeaks('items/DB-KHOI', i).length && finLeaks('catalog/DB-KHOI', c).length, 'không tái hiện được lỗi gốc'); });
test('TCH-L2: dữ liệu 4f0920b sau tách trên đích cô lập → 0 trường tài chính trong mọi tài liệu chung đọc được, cho cả 8 vai trò', async () => {
  const C = taoCu({}).docs, S = apDungMap(C, keHoach(C)); assert.strictEqual(quetMap(S).length, 0); await nap(S); const roRi = [];
  for (const uid of VAI_TRO) for (const col of ['projects', 'items', 'catalog', 'stock_moves']) { try { for (const x of await api(uid).list(col)) roRi.push(...finLeaks(x.path, x.data).map(k => uid + ':' + x.path + '#' + k)); } catch {} }
  assert.deepStrictEqual(roRi, []); });
const ghi = (uid, p, d) => setDoc(doc(env.authenticatedContext(uid).firestore(), ...p.split('/')), { ...d, _u: U() });
test('TCH-W1: thủ kho KHÔNG tạo được items có price > 0 / avg / value (giá chỉ ở item_costs)', async () => { await nap(MOI);
  await assertFails(ghi('u-kho', 'items/X1', { code: 'X1', name: 'x', unit: 'cái', qty: 0, avg: 5 })); await assertFails(ghi('u-kho', 'items/X2', { code: 'X2', name: 'x', unit: 'cái', qty: 0, value: 5 })); });
test('TCH-W2: BGĐ KHÔNG ghi được contract / profit vào projects (chỉ project_fin)', async () => { await nap(MOI);
  await assertFails(ghi('u-bgd', 'projects/PX', { code: 'PX', name: 'x', memberUids: ['u-bgd'], team: { pm: 'u-bgd' }, contract: 1e9 }));
  await assertFails(ghi('u-bgd', 'projects/PY', { code: 'PY', name: 'y', memberUids: ['u-bgd'], team: { pm: 'u-bgd' }, profit: 1 })); });
test('TCH-W3: phiếu kho KHÔNG mang total / amount (sổ giá ở stock_move_costs)', async () => { await nap(MOI);
  await assertFails(ghi('u-kho', 'stock_moves/SX', { type: 'in', code: 'SX', items: [], itemIds: [], byUid: 'u-kho', createdAt: 1, amount: 5 })); });
test('TCH-W4: việc (không phải đơn) KHÔNG mang budget / contract', async () => { await nap(MOI); const [, t] = taoViec({ id: 'w4', projectId: 'ACT-2027-001', title: 'w4', assignerUid: 'u-qlct', assigneeUid: 'u-tk', buoc: [{ name: 'a' }], t0: 1 });
  await assertFails(ghi('u-qlct', 'tasks/w4', { ...t, budget: 1e6 })); });
test('TCH-W5: phê duyệt nhận vượt (po_over) KHÔNG mang đơn giá', async () => { await nap(MOI);
  await assertFails(ghi('u-kho', 'po_over/ovx', { poId: 'PO2027001', line: 0, qty: 1, reason: 'x', status: 'pending', by: 'u-kho', price: 5 })); });
test('TCH-E3a: QLCT giao việc cho TK – memberUids = taskMembers (người giao + người nhận) → CHO PHÉP', async () => { await nap(MOI);
  const [, t] = taoViec({ id: 'e3a', projectId: 'ACT-2027-001', project: 'CT', title: 'e3a', assignerUid: 'u-qlct', assigneeUid: 'u-tk', buoc: [{ name: 'Thiết kế' }], t0: 1 });
  assert.deepStrictEqual([...t.memberUids].sort(), ['u-qlct', 'u-tk']); await assertSucceeds(ghi('u-qlct', 'tasks/e3a', t)); });
test('TCH-E3b: cùng việc nhưng THIẾU người giao trong memberUids → TỪ CHỐI (Rules không nới)', async () => { await nap(MOI);
  const [, t] = taoViec({ id: 'e3b', projectId: 'ACT-2027-001', project: 'CT', title: 'e3b', assignerUid: 'u-qlct', assigneeUid: 'u-tk', buoc: [{ name: 'Thiết kế' }], t0: 1 });
  await assertFails(ghi('u-qlct', 'tasks/e3b', { ...t, memberUids: ['u-tk'] })); });
test('TCH-E3c: người được giao (TK) đọc được việc của mình; HS (không phải thành viên việc) không đọc được', async () => { await nap(MOI);
  const [, t] = taoViec({ id: 'e3c', projectId: 'ACT-2027-001', project: 'CT', title: 'e3c', assignerUid: 'u-qlct', assigneeUid: 'u-tk', buoc: [{ name: 'Thiết kế' }], t0: 1 });
  await env.withSecurityRulesDisabled(async ctx => setDoc(doc(ctx.firestore(), 'tasks', 'e3c'), t));
  await assertSucceeds(getDoc(doc(env.authenticatedContext('u-tk').firestore(), 'tasks', 'e3c')));
  const { users, projects } = bang(MOI), P = projects['ACT-2027-001'];   // người KHÔNG có quyền xem việc theo perm-model (không đoán theo tên)
  const ngoai = VAI_TRO.filter(u => !t.memberUids.includes(u) && users[u] && !capCheck({ uid: u, ...users[u] }, 'task.view', P, u) && !capCheck({ uid: u, ...users[u] }, 'form.viewAll', P, u));
  assert.ok(ngoai.length, 'không có vai trò đối chứng'); for (const u of ngoai) await assertFails(getDoc(doc(env.authenticatedContext(u).firestore(), 'tasks', 'e3c'))); });
