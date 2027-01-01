// GĐ 2.3.5.1 → 2.3.5.2 – P0 RÒ RỈ TÀI CHÍNH + E3 (memberUids) trên Firestore Emulator với Rules THẬT (firestore.rules sinh từ .tpl). Project demo-arcotek-taichinh.
// 26 CA GỐC giữ nguyên tên (TCH-M ×8, TCH-R ×8, TCH-L1/L2, TCH-W1..W5, TCH-E3a/b/c) + CA MỚI 2.3.5.2 (TCH-DC-*) – bộ chạy báo RIÊNG, không cộng vào 26.
// Sửa 2.3.5.2: TCH-R dùng ĐÚNG cơ chế sao lưu/khôi phục của ứng dụng (staging/scripts/qa-emulator/sao-luu-emu.mjs: kiểm kê cây nhiều cấp + cha ảo → chu kỳ → restoreRun
//   phạm vi đã xác minh) sang project ĐÍCH RIÊNG đã kiểm TRỐNG, rồi chạy ma trận NGAY TẠI ĐÍCH (QA: saoLuu() cũ bỏ sót po_track/PO2027001/lines/0).
//   TCH-W4 dựng việc bằng taoViec đủ trường như giao diện (project), cùng QLCT: việc thường GHI ĐƯỢC, mang budget / contract BỊ CHẶN.
//   MỌI ca "bị chặn" phải là permission-denied DO RULES (không phải invalid-argument / mất kết nối / vượt 1.000 biểu thức) – tuChoiDoRules().
//   Nhật ký cho phép / từ chối tách riêng: đặt TCH_LOG_DIR → cho-phep.jsonl, tu-choi.jsonl.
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
import { readFileSync, appendFileSync, mkdirSync } from 'node:fs'; import { join } from 'node:path';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, collection, query, where, serverTimestamp } from 'firebase/firestore';
import { taoDuLieu, taoViec } from '../staging/scripts/full-dr/du-lieu-pccc.mjs';
import { taoDuLieu as taoCu } from '../staging/scripts/tai-chinh/cu/du-lieu-pccc-4f0920b.mjs';
import { kiemMaTran, ngucanh, VAI_TRO } from '../staging/scripts/qa-emulator/ma-tran-tai-chinh.mjs';
import { keHoach, apDungMap, quetMap } from '../staging/scripts/tai-chinh/tach-tai-chinh.mjs';
import { finLeaks, capCheck } from './model/perm-model.js';
let env, envDich, envDc;
import { saoLuuKhoiPhucEmu, dichTrong, dong as dongAdmin } from '../staging/scripts/qa-emulator/sao-luu-emu.mjs';
const NGUON = 'demo-arcotek-taichinh', DICH = 'demo-arcotek-taichinh-dich', DC = 'demo-arcotek-taichinh-dc';
const LOG = process.env.TCH_LOG_DIR; if (LOG) mkdirSync(LOG, { recursive: true });
const ghiLog = (loai, o) => { if (LOG) appendFileSync(join(LOG, loai + '.jsonl'), JSON.stringify({ luc: new Date().toISOString(), ...o }) + '\n'); };
/** Ca "bị chặn" chỉ đạt khi lỗi là permission-denied do Rules đánh giá FALSE – không chấp nhận lỗi SDK / dữ liệu / kết nối / vượt giới hạn 1.000 biểu thức. */
async function tuChoiDoRules(p, nhan) { let e = null; try { await p; } catch (x) { e = x; }
  if (!e) { ghiLog('cho-phep', { nhan, kyVong: 'tu-choi', loi: 'KHÔNG bị từ chối' }); throw Error(nhan + ': KHÔNG bị từ chối'); }
  const m = String(e.message || ''); ghiLog('tu-choi', { nhan, code: e.code, thongDiep: m.slice(0, 400), vuot1000: /maximum of 1000 expressions/.test(m) });
  if (e.code !== 'permission-denied') throw Error(`${nhan}: bị từ chối KHÔNG do Rules (${e.code}): ${m.slice(0, 200)}`);
  if (/maximum of 1000 expressions/.test(m)) throw Error(`${nhan}: từ chối do VƯỢT 1.000 BIỂU THỨC – không phải bằng chứng phân quyền: ${m.slice(0, 200)}`); return m; }
async function choPhep(p, nhan) { try { await p; ghiLog('cho-phep', { nhan }); } catch (e) { ghiLog('tu-choi', { nhan, kyVong: 'cho-phep', code: e.code, thongDiep: String(e.message).slice(0, 400) }); throw Error(`${nhan}: kỳ vọng GHI ĐƯỢC, bị ${e.code}: ${String(e.message).slice(0, 200)}`); } }
const U = () => serverTimestamp();
async function nap(D) { await env.clearFirestore(); await env.withSecurityRulesDisabled(async ctx => { const db = ctx.firestore(); for (const [p, d] of D) await setDoc(doc(db, ...p.split('/')), d); }); }
const apiCua = E => uid => { const db = E.authenticatedContext(uid).firestore();
  return { get: async p => { const s = await getDoc(doc(db, ...p.split('/'))); return s.exists() ? s.data() : null; },
    list: async (col, w) => { const s = await getDocs(w ? query(collection(db, ...col.split('/')), where(...w)) : collection(db, ...col.split('/'))); return s.docs.map(d => ({ path: d.ref.path, data: d.data() })); } }; }, api = uid => apiCua(env)(uid);
const bang = D => { const users = {}, projects = {}; for (const [p, d] of D) { if (/^users\/[^/]+$/.test(p)) users[p.split('/')[1]] = d; if (/^projects\/[^/]+$/.test(p)) projects[p.split('/')[1]] = { id: p.split('/')[1], ...d }; } return { users, projects }; };
const MOI = taoDuLieu({}).docs;
const RULES = readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');
before(async () => { env = await initializeTestEnvironment({ projectId: NGUON, firestore: { rules: RULES, ...EMU() } });
  envDich = await initializeTestEnvironment({ projectId: DICH, firestore: { rules: RULES, ...EMU() } }); envDc = await initializeTestEnvironment({ projectId: DC, firestore: { rules: RULES, ...EMU() } });
  await envDich.clearFirestore(); await envDc.clearFirestore(); });
after(async () => { await dongAdmin(); await env.cleanup(); await envDich.cleanup(); await envDc.cleanup(); });
const chayMaTran = async (D, E = env) => { const { users, projects } = bang(D), kq = await kiemMaTran(apiCua(E), users, projects, ngucanh(D)); return kq; };
let khoiPhucR = null;   // khôi phục MỘT LẦN cho 8 ca TCH-R (cùng dữ liệu đích cho mọi vai trò)
async function layDichR() { if (!khoiPhucR) khoiPhucR = (async () => { await nap(MOI); assert.ok(await dichTrong(DICH), 'đích ' + DICH + ' phải TRỐNG trước khôi phục');
  const r = await saoLuuKhoiPhucEmu({ nguon: NGUON, dich: DICH }); assert.strictEqual(r.exit, 0, 'khôi phục mã ' + r.exit); assert.strictEqual(r.daGhi, MOI.size, `khôi phục ${r.daGhi} ≠ ${MOI.size} tài liệu`); return r; })(); return khoiPhucR; }
for (const uid of VAI_TRO) test(`TCH-M-${uid}: ma trận tài chính TRƯỚC khôi phục – đọc trực tiếp / danh sách / dữ liệu xuất`, async () => {
  await nap(MOI); const kq = (await chayMaTran(MOI)).filter(x => x.uid === uid), sai = kq.filter(x => !x.dat);
  assert.ok(kq.length >= 16, 'thiếu phép kiểm'); assert.deepStrictEqual(sai.map(x => `${x.ten}: kỳ vọng ${x.kyVong}, thực tế ${x.thucTe}${x.roRi.length ? ', rò rỉ ' + x.roRi.join('/') : ''}`), []); });
for (const uid of VAI_TRO) test(`TCH-R-${uid}: ma trận tài chính SAU khôi phục – đọc trực tiếp / danh sách / dữ liệu xuất`, async () => {
  await layDichR(); const kq = (await chayMaTran(MOI, envDich)).filter(x => x.uid === uid), sai = kq.filter(x => !x.dat);   // ma trận chạy NGAY TẠI project đích vừa khôi phục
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
  await tuChoiDoRules(ghi('u-kho', 'items/X1', { code: 'X1', name: 'x', unit: 'cái', qty: 0, avg: 5 }), 'W1 items.avg'); await tuChoiDoRules(ghi('u-kho', 'items/X2', { code: 'X2', name: 'x', unit: 'cái', qty: 0, value: 5 }), 'W1 items.value'); });
test('TCH-W2: BGĐ KHÔNG ghi được contract / profit vào projects (chỉ project_fin)', async () => { await nap(MOI);
  await tuChoiDoRules(ghi('u-bgd', 'projects/PX', { code: 'PX', name: 'x', memberUids: ['u-bgd'], team: { pm: 'u-bgd' }, contract: 1e9 }), 'W2 projects.contract');
  await tuChoiDoRules(ghi('u-bgd', 'projects/PY', { code: 'PY', name: 'y', memberUids: ['u-bgd'], team: { pm: 'u-bgd' }, profit: 1 }), 'W2 projects.profit'); });
test('TCH-W3: phiếu kho KHÔNG mang total / amount (sổ giá ở stock_move_costs)', async () => { await nap(MOI);
  await tuChoiDoRules(ghi('u-kho', 'stock_moves/SX', { type: 'in', code: 'SX', items: [], itemIds: [], byUid: 'u-kho', createdAt: 1, amount: 5 }), 'W3 stock_moves.amount'); });
test('TCH-W4: việc (không phải đơn) KHÔNG mang budget / contract', async () => { await nap(MOI);
  // cùng hàm dựng dữ liệu của giao diện (taoViec → taskMembers), đủ trường như app (project, projectId, steps, log…) – cùng một QLCT
  const [, t] = taoViec({ id: 'w4', projectId: 'ACT-2027-001', project: 'CT 1', title: 'w4', assignerUid: 'u-qlct', assigneeUid: 'u-tk', buoc: [{ name: 'Thiết kế' }], t0: 1 });
  assert.ok(Object.values(t).every(v => v !== undefined), 'dữ liệu việc có trường undefined');
  await choPhep(ghi('u-qlct', 'tasks/w4-thuong', t), 'W4 việc thường');
  await tuChoiDoRules(ghi('u-qlct', 'tasks/w4-budget', { ...t, budget: 1e6 }), 'W4 việc mang budget');
  await tuChoiDoRules(ghi('u-qlct', 'tasks/w4-contract', { ...t, contract: 1e6 }), 'W4 việc mang contract'); });
test('TCH-W5: phê duyệt nhận vượt (po_over) KHÔNG mang đơn giá', async () => { await nap(MOI);
  await tuChoiDoRules(ghi('u-kho', 'po_over/ovx', { poId: 'PO2027001', line: 0, qty: 1, reason: 'x', status: 'pending', by: 'u-kho', price: 5 }), 'W5 po_over.price'); });
test('TCH-E3a: QLCT giao việc cho TK – memberUids = taskMembers (người giao + người nhận) → CHO PHÉP', async () => { await nap(MOI);
  const [, t] = taoViec({ id: 'e3a', projectId: 'ACT-2027-001', project: 'CT', title: 'e3a', assignerUid: 'u-qlct', assigneeUid: 'u-tk', buoc: [{ name: 'Thiết kế' }], t0: 1 });
  assert.deepStrictEqual([...t.memberUids].sort(), ['u-qlct', 'u-tk']); await choPhep(ghi('u-qlct', 'tasks/e3a', t), 'E3a việc QLCT'); });
test('TCH-E3b: cùng việc nhưng THIẾU người giao trong memberUids → TỪ CHỐI (Rules không nới)', async () => { await nap(MOI);
  const [, t] = taoViec({ id: 'e3b', projectId: 'ACT-2027-001', project: 'CT', title: 'e3b', assignerUid: 'u-qlct', assigneeUid: 'u-tk', buoc: [{ name: 'Thiết kế' }], t0: 1 });
  await tuChoiDoRules(ghi('u-qlct', 'tasks/e3b', { ...t, memberUids: ['u-tk'] }), 'E3b thiếu người giao'); });
test('TCH-E3c: người được giao (TK) đọc được việc của mình; HS (không phải thành viên việc) không đọc được', async () => { await nap(MOI);
  const [, t] = taoViec({ id: 'e3c', projectId: 'ACT-2027-001', project: 'CT', title: 'e3c', assignerUid: 'u-qlct', assigneeUid: 'u-tk', buoc: [{ name: 'Thiết kế' }], t0: 1 });
  await env.withSecurityRulesDisabled(async ctx => setDoc(doc(ctx.firestore(), 'tasks', 'e3c'), t));
  await assertSucceeds(getDoc(doc(env.authenticatedContext('u-tk').firestore(), 'tasks', 'e3c')));
  const { users, projects } = bang(MOI), P = projects['ACT-2027-001'];   // người KHÔNG có quyền xem việc theo perm-model (không đoán theo tên)
  const ngoai = VAI_TRO.filter(u => !t.memberUids.includes(u) && users[u] && !capCheck({ uid: u, ...users[u] }, 'task.view', P, u) && !capCheck({ uid: u, ...users[u] }, 'form.viewAll', P, u));
  assert.ok(ngoai.length, 'không có vai trò đối chứng'); for (const u of ngoai) await tuChoiDoRules(getDoc(doc(env.authenticatedContext(u).firestore(), 'tasks', 'e3c')), 'E3c ' + u + ' đọc việc'); });

// ===== CA MỚI GĐ 2.3.5.2 (báo riêng, KHÔNG cộng vào 26 ca gốc) =====
test('TCH-DC-R: ĐỐI CHỨNG ÂM – bản sao cố tình THIẾU po_track/PO2027001/lines/0 → ma trận tại đích PHẢI phát hiện thiếu "lũy kế đơn mua (dòng)" cho cả 8 vai trò', async () => {
  await nap(MOI); assert.ok(await dichTrong(DC), 'đích đối chứng phải trống'); const r = await saoLuuKhoiPhucEmu({ nguon: NGUON, dich: DC, boDuongDan: ['po_track/PO2027001/lines/0'] });
  assert.strictEqual(r.daGhi, MOI.size - 1); const kq = await chayMaTran(MOI, envDc);
  for (const uid of VAI_TRO) { const sai = kq.filter(x => x.uid === uid && !x.dat).map(x => x.ten); assert.deepStrictEqual(sai, ['lũy kế đơn mua (dòng)'], uid + ': bộ thử KHÔNG phát hiện dòng bị thiếu / phát hiện sai: ' + sai.join(', ')); } });
test('TCH-DC-T: khôi phục vào đích KHÔNG TRỐNG bị từ chối trước khi ghi', async () => { await layDichR(); await assert.rejects(saoLuuKhoiPhucEmu({ nguon: NGUON, dich: DICH }), e => e.code === 'DICH_KHONG_TRONG'); });
test('TCH-DC-W: bộ phân loại từ chối KHÔNG nhận lỗi SDK (trường undefined) làm bằng chứng Rules', async () => { await nap(MOI);
  const [, t] = taoViec({ id: 'dcw', projectId: 'ACT-2027-001', title: 'dcw', assignerUid: 'u-qlct', assigneeUid: 'u-tk', buoc: [{ name: 'a' }], t0: 1 });   // thiếu project → undefined (đúng lỗi của ca W4 cũ)
  await assert.rejects(tuChoiDoRules(ghi('u-qlct', 'tasks/dcw', { ...t, budget: 1 }), 'DC-W'), /KHÔNG do Rules|invalid-argument|undefined/i); });
