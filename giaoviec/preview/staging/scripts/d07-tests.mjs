// Kiểm thử D-07 + chuyển đổi trên Firestore GIẢ LẬP trong bộ nhớ (không cần Firebase). node d07-tests.mjs
// Kết quả là "PASS mô phỏng" – chưa thay thế chạy trên Emulator / Staging.
import { snapshot } from './snapshot-lib.mjs';
import { compare } from './doi-soat-migration.mjs';
import { buildPlan, applyPlan, openingTemplate, checkOpening, loadOpening, obHashes } from './migrate-lib.mjs';

// ---------- Firestore giả lập (đủ cho script: collection/doc/get/where/batch, cập nhật trường lồng "a.b", xóa trường) ----------
const DEL = { __del: true };
// GĐ 2.3.4.2: lệnh ghi của script chuyển đổi mang _u = giờ máy chủ (migrate-2.3.mjs truyền dau = FieldValue.serverTimestamp()) – giả lập bằng dấu SRV → TS tăng dần lúc commit
const SRV = { __srv: true }; let dongHo = 1767000000; const dau = () => SRV;
class TS { constructor(s, n) { this.seconds = s; this.nanoseconds = n; } toDate() { return new Date(this.seconds * 1000); } }
class REF { constructor(path) { this.path = path; this.id = path.split('/').pop(); this.firestore = {}; } }
class GEO { constructor(a, b) { this.latitude = a; this.longitude = b; } }
const clone = v => v instanceof TS ? new TS(v.seconds, v.nanoseconds) : v instanceof REF ? new REF(v.path) : v instanceof GEO ? new GEO(v.latitude, v.longitude) : v instanceof Uint8Array ? new Uint8Array(v) : Array.isArray(v) ? v.map(clone) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) : v;
function fakeDb(seed) {
  const M = new Map(Object.entries(clone(seed)));
  const snap = (p) => ({ id: p.split('/').pop(), exists: M.has(p), data: () => clone(M.get(p)) });
  const db = {
    M,
    collection: c => { const q = { w: [] }; const api = { where: (f, op, v) => { q.w.push([f, v]); return api; },
      get: async () => { const docs = [...M.keys()].filter(k => k.startsWith(c + '/') && k.split('/').length === c.split('/').length + 1).filter(k => q.w.every(([f, v]) => M.get(k)[f] === v)).map(snap); return { size: docs.length, docs }; } }; return api; },
    doc: p => ({ path: p, get: async () => snap(p) }),
    batch: () => { const ops = []; return { set: (r, d) => ops.push(['s', r.path, d]), update: (r, d) => ops.push(['u', r.path, d]),
      commit: async () => { const now = new TS(++dongHo, 0), fix = d => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v === SRV ? now : v]));
        for (let [t, p, d] of ops) { d = fix(d); if (t === 's') { M.set(p, clone(d)); continue; } const o = clone(M.get(p)); if (!o) throw Error('update thiếu ' + p);
        for (const [k, v] of Object.entries(d)) { const ks = k.split('.'); let x = o; ks.slice(0, -1).forEach(s => x = x[s] = x[s] || {}); if (v === DEL) delete x[ks.at(-1)]; else x[ks.at(-1)] = clone(v); } M.set(p, o); } } }; },
  };
  return db;
}
// ---------- dữ liệu mẫu ----------
const base = (extra = {}) => ({
  'users/u1': { name: 'BGĐ', role: 'admin' },
  'users/k1': { name: 'Thủ kho', profile: 'kho', active: true }, 'users/k2': { name: 'Kế toán', profile: 'kt', active: true }, 'users/b1': { name: 'GĐ', profile: 'bgd', active: true },   // người ký có sẵn trong danh sách tài khoản 'users/u2': { name: 'Thủ kho', role: 'staff', kho: true },
  'projects/p1': { name: 'CT 1', team: { pm: 'u1', lead: 'u2', design: ['u3'] }, memberUids: ['u1', 'u2'] },
  'items/i1': { name: 'Ống DN50', qty: 10, price: 50000 }, 'items/i2': { name: 'Van', qty: 4, price: 120000 }, 'items/i3': { name: 'Bình bột', qty: 6 },   // i3: kho thiếu giá
  'stock_moves/m1': { type: 'in', items: [{ itemId: 'i1', qty: 10, price: 50000 }, { itemId: 'i3', qty: 6 }], total: 500000 },
  'tasks/f1': { kind: 'form', formType: 'mua', form: { total: 900000, data: { items: [{ ten: 'Ống', sl: '10', gia: '50.000' }, { ten: 'Van', sl: '4', gia: '100000' }] } }, createdAt: new TS(1766500000, 123), ref: new REF('projects/p1'), loc: new GEO(10.95, 106.82), sig: new Uint8Array([1, 2, 3]) },
  'tasks/f2': { kind: 'form', formType: 'congtac', form: { total: 800000, data: {} } },
  'fin_tx/pay_x': { amount: 5 }, 'project_costs/p1/entries/e1': { amount: 100 },
  ...extra });
// Số dư đầu kỳ ĐÃ KÝ trên "hệ thống": opening_balance/ob + sign/{kho,ketoan,bgd}; người ký có hồ sơ đúng vai trò (users)
const CUT = 1766000000000;
async function signed(db, values = { i1: 480000, i2: 480000, i3: 900000 }, o = {}) {
  const items = Object.fromEntries([...db.M.keys()].filter(k => /^items\/[^/]+$/.test(k)).map(k => [k.split('/')[1], { qty: db.M.get(k).qty, value: values[k.split('/')[1]] ?? Math.round(db.M.get(k).qty * (db.M.get(k).price || 1000)) }]));
  const ob = { cutoff: CUT, items, status: 'cho-ky', createdBy: 'k2', at: CUT + 1 }; Object.assign(ob, obHashes(ob));
  db.M.set('opening_balance/ob', ob); const ev = 'e'.repeat(64);
  const sg = { kho: { uid: 'k1', hash: ob.hashQty, at: CUT + 10, evidenceSha: ev }, ketoan: { uid: 'k2', hash: ob.hash, at: CUT + 20, evidenceSha: ev }, bgd: { uid: 'b1', hash: ob.hash, at: CUT + 30, evidenceSha: ev }, ...(o.signs || {}) };
  for (const [r, g] of Object.entries(sg)) if (g) db.M.set('opening_balance/ob/sign/' + r, g); else db.M.delete('opening_balance/ob/sign/' + r);
  // GĐ 2.3.3: đợt chốt sổ cùng id – người ký được chỉ định, khung giờ ký, giới hạn số mã
  if (!o.noCs) db.M.set('chot_so/ob', { cutoff: CUT, openFrom: CUT + 5, openUntil: CUT + 100000, signers: { kho: 'k1', ketoan: 'k2', bgd: 'b1' }, maxItems: 5000, status: 'mo', createdBy: 'b1' });
  return loadOpening(db, 'ob');
}
const itemsOf = db => Object.fromEntries([...db.M.keys()].filter(k => /^items\/[^/]+$/.test(k)).map(k => [k.split('/')[1], db.M.get(k)]));
async function migrate(db, O, onBatch) { const errs = checkOpening(O, itemsOf(db)); const G = await buildPlan(db, { O: errs.length ? null : O, DEL }); return applyPlan(db, G, onBatch, undefined, { dau: KHONG_DAU ? null : dau }); }
let KHONG_DAU = false;
async function scenario(extra) { const db = fakeDb(base(extra)); const A = await snapshot(db); const O = await signed(db); await migrate(db, O); return { db, A, OB: O }; }
const blocked = async (name, mut, re) => { const db = fakeDb(base()); const O = await signed(db, undefined, { ...(mut.signs ? { signs: mut.signs } : {}), noCs: !!mut.noCs }); if (mut.after) await mut.after(db, O); const O2 = mut.after ? await loadOpening(db, 'ob') : O; if (mut.evidence) O2.evidence = mut.evidence;
  const errs = checkOpening(O2, itemsOf(db)); if (!errs.some(e => re.test(e))) throw Error('không chặn; lỗi: ' + errs.join(' | ')); const n = await migrate(db, O2); if (db.M.has('item_costs/i1')) throw Error('vẫn tạo giá trị tồn'); return errs.find(e => re.test(e)); };
const R = []; const T = async (id, name, fn) => { try { const d = await fn(); R.push([id, 'PASS mô phỏng', name, d]); } catch (e) { R.push([id, 'FAIL', name, e.message]); } };
const expectBad = (res, re) => { const hit = res.bad.filter(b => re.test(b)); if (!hit.length) throw Error('không phát hiện; lỗi báo: ' + res.bad.join(' | ')); return hit[0]; };
const ok = (c, m) => { if (!c) throw Error(m); };

await T('B0', 'Chuyển đổi chuẩn với số dư đầu kỳ đã xác nhận → ĐẠT', async () => { const { db, A, OB } = await scenario(); const r = compare(A, await snapshot(db), OB); ok(!r.bad.length, r.bad.join('; ')); return 'ĐẠT, ' + r.rows.length + ' chỉ tiêu'; });
await T('D1', 'Sai giá trị tồn, đúng số lượng', async () => { const { db, A, OB } = await scenario(); db.M.get('item_costs/i1').value -= 100000; return expectBad(compare(A, await snapshot(db), OB), /giá trị tồn sau chuyển đổi.*i1/); });
await T('D2', 'Sai số lượng, tổng tiền không đổi', async () => { const { db, A, OB } = await scenario(); db.M.get('items/i1').qty += 2; db.M.get('items/i2').qty -= 2; const r = compare(A, await snapshot(db), OB); return expectBad(r, /i1|i2/); });
await T('D3', 'Sai giá trị giữa 2 mã, tổng toàn kho không đổi', async () => { const { db, A, OB } = await scenario(); db.M.get('item_costs/i1').value += 70000; db.M.get('item_costs/i2').value -= 70000; const r = compare(A, await snapshot(db), OB); ok(r.bad.filter(b => /i1|i2/.test(b)).length >= 2, r.bad.join(' | ')); return '2 mã bị báo lệch'; });
await T('D4', 'Thay đổi nhân sự trong dữ liệu lồng nhau (projects.team.pm)', async () => { const { db, A, OB } = await scenario(); db.M.get('projects/p1').team.pm = 'u9'; return expectBad(compare(A, await snapshot(db), OB), /Nội dung chuẩn hóa/); });
await T('D5', 'Sửa nội dung chứng từ, tổng tiền không đổi', async () => { const { db, A, OB } = await scenario(); db.M.get('tasks/f1').form.data.items[0].ten = 'Ống DN65'; const r = compare(A, await snapshot(db), OB); return expectBad(r, /Nội dung chuẩn hóa/); });
await T('D6', 'Thiếu dữ liệu 1 mã vật tư', async () => { const { db, A, OB } = await scenario(); db.M.delete('items/i2'); return expectBad(compare(A, await snapshot(db), OB), /Đủ ID cũ items/); });
await T('D7', 'Kho thiếu giá: không tự định giá; bắt buộc số dư đã ký', async () => { const db = fakeDb(base()); const A = await snapshot(db); ok(A.missingPrice.includes('i3'), 'không phát hiện mã thiếu giá');
  const tpl = await openingTemplate(db); ok(tpl.items.i3.value === null && tpl.items.i1.value === null && tpl.items.i1.goiY_giaNhapGanNhat === 50000, 'mẫu tự điền giá trị');
  ok(checkOpening(null, itemsOf(db)).length > 0, 'không chặn khi chưa có số dư');
  await migrate(db, null); ok(!db.M.has('item_costs/i1') && !db.M.has('item_costs/i3'), 'tự tạo giá trị tồn khi chưa có số dư đã ký');
  expectBad(compare(A, await snapshot(db), null), /Số dư đầu kỳ/);
  const db2 = fakeDb(base()), A2 = await snapshot(db2), O = await signed(db2); await migrate(db2, O);
  ok(db2.M.get('item_costs/i1').value === 480000, 'không dùng số dư đã ký'); ok(!compare(A2, await snapshot(db2), O).bad.length, 'có số dư đã ký vẫn lệch');
  ok(db2.M.get('stock_move_costs/m1').lines[1].priceMissing === true, 'không đánh dấu dòng phiếu thiếu giá');
  return 'mẫu không tự định giá; chưa ký → chặn; đã ký → dùng đúng số dư (480.000 ≠ 10 × 50.000)'; });
// ---- GĐ 2.3.2: kiểm chứng người ký (3 vai trò, danh sách tài khoản độc lập), gắn nội dung + mốc chốt, bằng chứng ----
await T('S1', 'Thiếu chữ ký BGĐ → chặn', () => blocked('', { signs: { bgd: null } }, /Thiếu chữ ký Ban giám đốc/));
await T('S2', 'Kế toán ký bằng tài khoản không phải hồ sơ Kế toán → chặn', () => blocked('', { after: db => { db.M.set('users/k2', { profile: 'tc', active: true }); } }, /không đúng vai trò/));
await T('S3', 'Một người ký 2 vai trò → chặn', () => blocked('', { after: db => { db.M.set('opening_balance/ob/sign/ketoan', { ...db.M.get('opening_balance/ob/sign/ketoan'), uid: 'k1' }); } }, /trùng người/));
await T('S4', 'Sửa giá trị sau khi ký (tính lại băm nội dung) → chặn', () => blocked('', { after: db => { const ob = db.M.get('opening_balance/ob'); ob.items.i1.value = 999999; Object.assign(ob, obHashes(ob)); } }, /nội dung khác/));
await T('S4b', 'Sửa giá trị sau khi ký (giữ băm cũ) → chặn', () => blocked('', { after: db => { db.M.get('opening_balance/ob').items.i1.value = 999999; } }, /không khớp nội dung/));
await T('S5', 'Thiếu bằng chứng biên bản → chặn', () => blocked('', { signs: { kho: { uid: 'k1', hash: null, at: CUT + 10, evidenceSha: '' } } }, /thiếu bằng chứng/));
await T('S6', 'Mã người ký rỗng / có khoảng trắng (uid.patch) → chặn', async () => { const a = await blocked('', { after: db => { db.M.get('opening_balance/ob/sign/kho').uid = ' k1 '; } }, /mã người ký không hợp lệ/); await blocked('', { after: db => { db.M.get('opening_balance/ob/sign/ketoan').uid = ''; } }, /mã người ký không hợp lệ/); return a; });
await T('S7', 'Có phiếu kho sau mốc chốt sổ (chưa khóa ghi) → chặn', () => blocked('', { after: db => { db.M.set('stock_moves/late', { type: 'in', createdAt: CUT + 5, items: [] }); } }, /sau mốc chốt sổ/));
await T('S8', 'BGĐ phê duyệt trước khi đủ 2 chữ ký → chặn', () => blocked('', { after: db => { db.M.get('opening_balance/ob/sign/bgd').at = CUT + 15; } }, /Sai thứ tự ký: Ban giám đốc/));
await T('S9', 'Tài khoản người ký đã khóa → chặn', () => blocked('', { after: db => { db.M.get('users/k1').active = false; } }, /đã khóa/));
// ---- GĐ 2.3.3: đợt chốt sổ, thứ tự Thủ kho → Kế toán → BGĐ theo thời gian máy chủ, người được chỉ định, bằng chứng ----
await T('S11', 'Kế toán ký TRƯỚC Thủ kho (thời gian máy chủ) → chặn', () => blocked('', { signs: { kho: { uid: 'k1', hash: null, at: CUT + 25, evidenceSha: 'e'.repeat(64) } }, after: db => { const ob = db.M.get('opening_balance/ob'); db.M.get('opening_balance/ob/sign/kho').hash = ob.hashQty; } }, /Sai thứ tự ký: Kế toán/));
await T('S12', 'Ký ngoài khung giờ của đợt chốt → chặn', () => blocked('', { after: db => { db.M.get('chot_so/ob').openUntil = CUT + 15; } }, /ngoài khung giờ/));
await T('S13', 'Người cùng hồ sơ nhưng KHÔNG được chỉ định ký → chặn', () => blocked('', { after: db => { db.M.set('users/k1b', { profile: 'kho', active: true }); db.M.get('opening_balance/ob/sign/kho').uid = 'k1b'; } }, /không phải người được chỉ định/));
await T('S14', 'Thiếu đợt chốt sổ (số dư lập ngoài quy trình) → chặn', () => blocked('', { noCs: true }, /Thiếu đợt chốt sổ/));
await T('S15', 'Bằng chứng biên bản không khớp tệp đã quét (--bang-chung) → chặn', () => blocked('', { evidence: new Set(['f'.repeat(64)]) }, /không tìm thấy tệp biên bản/));
await T('S16', 'Số dư không do Kế toán được chỉ định lập → chặn', () => blocked('', { after: db => { db.M.get('opening_balance/ob').createdBy = 'b1'; } }, /không do Kế toán được chỉ định/));
await T('S10', 'Ký trước mốc chốt sổ → chặn', () => blocked('', { after: db => { db.M.get('opening_balance/ob/sign/kho').at = CUT - 1; } }, /trước mốc chốt sổ/));
await T('D8', 'Chạy lại chuyển đổi nhiều lần: không ghi thêm, kết quả không đổi', async () => { const { db, A, OB } = await scenario(); const s1 = await snapshot(db); const n2 = await migrate(db, OB), n3 = await migrate(db, OB); const s3 = await snapshot(db);
  ok(n2 === 0 && n3 === 0, `lần 2 ghi ${n2}, lần 3 ghi ${n3}`); ok(JSON.stringify(s1.canon) === JSON.stringify(s3.canon), 'dữ liệu đổi sau khi chạy lại'); ok(!compare(A, s3, OB).bad.length, 'đối soát lệch'); return 'lần 2, 3: 0 thao tác'; });
await T('D9', 'Chuyển đổi bị ngắt giữa chừng: không thực thể dở dang; chạy lại hoàn tất', async () => { const extra = {}; for (let i = 0; i < 450; i++) extra['items/x' + i] = { name: 'VT ' + i, qty: i % 7, price: 1000 + i };
  const db = fakeDb(base(extra)), A = await snapshot(db), OB = await signed(db);
  let err = ''; try { await migrate(db, OB, k => { if (k === 1) throw Error('ngắt'); }); } catch (e) { err = e.message; } ok(err === 'ngắt', 'không ngắt được');
  const half = [...db.M.keys()].filter(k => k.startsWith('items/') && !('price' in db.M.get(k)) && !db.M.has('item_costs/' + k.split('/')[1]));
  ok(half.length === 0, 'có thực thể dở dang: ' + half.slice(0, 3)); const done1 = [...db.M.keys()].filter(k => k.startsWith('item_costs/')).length;
  await migrate(db, OB); const r = compare(A, await snapshot(db), OB); ok(!r.bad.length, r.bad.slice(0, 3).join('; ')); return `ngắt sau ${done1} mã; chạy lại đủ ${Object.keys(A.inventory).length} mã, ĐẠT`; });
await T('D10', 'Kiểu Timestamp / Reference / GeoPoint / Bytes: không lỗi, phát hiện thay đổi', async () => { const { db, A, OB } = await scenario(); ok(!compare(A, await snapshot(db), OB).bad.length, 'nền lệch');
  db.M.get('tasks/f1').createdAt = new TS(1766500000, 124); const r1 = compare(A, await snapshot(db), OB); expectBad(r1, /Nội dung chuẩn hóa/); db.M.get('tasks/f1').createdAt = new TS(1766500000, 123);
  db.M.get('tasks/f1').ref = new REF('projects/p2'); expectBad(compare(A, await snapshot(db), OB), /Nội dung chuẩn hóa/); db.M.get('tasks/f1').ref = new REF('projects/p1');
  db.M.get('tasks/f1').sig = new Uint8Array([1, 2, 4]); expectBad(compare(A, await snapshot(db), OB), /Nội dung chuẩn hóa/);
  return 'Timestamp (1 nano giây), Reference, Bytes đều bị phát hiện'; });
await T('D11', 'Chuyển đổi đơn mua SL dạng chữ "10" → 10 không bị coi là sửa nội dung', async () => { const { db } = await scenario(); ok(db.M.get('tasks/f1').form.data.items[0].sl === 10 && db.M.get('tasks/f1').form.data.items[0].gia === 50000, 'chưa chuẩn hóa'); return 'chuẩn hóa đúng, đối soát ĐẠT (xem B0)'; });
// ---------- GĐ 2.3.4.2 (P0-07): _u tách riêng + đối soát từng tài liệu / bút toán / chứng từ ----------
await T('U1', 'Chuyển đổi KHÔNG đóng dấu _u (lỗi drill / script cũ) → đối soát phát hiện "nội dung đổi nhưng _u không mới hơn"', async () => { KHONG_DAU = true; try { const { db, A, OB } = await scenario(); return expectBad(compare(A, await snapshot(db), OB), /Dấu thay đổi _u/); } finally { KHONG_DAU = false; } });
await T('U2', 'Chỉ _u đổi, nội dung không đổi (ghi đè vô nghĩa / giả mạo dấu) → phát hiện', async () => { const { db, A, OB } = await scenario(); db.M.get('projects/p1')._u = new TS(1999999999, 0); return expectBad(compare(A, await snapshot(db), OB), /Dấu thay đổi _u/); });
await T('U3', 'Tài liệu MỚI không có _u (ghi quản trị ngoài lớp dấu) → phát hiện', async () => { const { db, A, OB } = await scenario(); db.M.set('fin_tx/moi', { amount: 0 }); const r = compare(A, await snapshot(db), OB); return expectBad(r, /Dấu thay đổi _u|Số tài liệu fin_tx/); });
await T('U4', '_u LỒNG BÊN TRONG (form.data._u) và kiểm nghiệp vụ KHÔNG bị bỏ qua: sửa trường lồng _u → "Nội dung chuẩn hóa"', async () => { const { db, A, OB } = await scenario(); db.M.get('tasks/f2').form.data._u = 'x'; return expectBad(compare(A, await snapshot(db), OB), /Nội dung chuẩn hóa/); });
await T('U5', 'Đổi TÊN chứng từ (id tasks/f2 → f2b), cùng tổng tiền → "Đủ ID cũ tasks"', async () => { const { db, A, OB } = await scenario(); db.M.set('tasks/f2b', db.M.get('tasks/f2')); db.M.delete('tasks/f2'); return expectBad(compare(A, await snapshot(db), OB), /Đủ ID cũ tasks/); });
await T('U6', 'Đổi MÃ vật tư (trường code / tên) → "Nội dung chuẩn hóa"', async () => { const { db, A, OB } = await scenario(); db.M.get('items/i2').name = 'Van (mã mới)'; return expectBad(compare(A, await snapshot(db), OB), /Nội dung chuẩn hóa/); });
await T('U7', 'THIẾU 1 bút toán chi phí nhưng TỔNG BẰNG (bút toán khác bù số tiền, cùng số lượng) → đối soát TỪNG bút toán phát hiện', async () => { const { db, A, OB } = await scenario({ 'project_costs/p1/entries/e2': { amount: 50 } });
  const A2 = await snapshot(fakeDb(base({ 'project_costs/p1/entries/e2': { amount: 50 } }))); void A; db.M.delete('project_costs/p1/entries/e1'); db.M.set('project_costs/p1/entries/e3', { amount: 100 }); const r = compare(A2, await snapshot(db), OB);
  ok(!r.bad.some(b => /Tổng bút toán/.test(b)), 'tổng phải bằng'); return expectBad(r, /Đủ ID cũ entries/); });
await T('U8', 'Sửa SỐ TIỀN 1 bút toán, bù ở bút toán khác (tổng bằng) → phát hiện từng bút toán', async () => { const { db, A, OB } = await scenario({ 'project_costs/p1/entries/e2': { amount: 50 } }); const A2 = await snapshot(fakeDb(base({ 'project_costs/p1/entries/e2': { amount: 50 } }))); void A;
  db.M.get('project_costs/p1/entries/e1').amount = 90; db.M.get('project_costs/p1/entries/e2').amount = 60; const r = compare(A2, await snapshot(db), OB); ok(!r.bad.some(b => /Tổng bút toán/.test(b)), 'tổng phải bằng'); return expectBad(r, /Nội dung chuẩn hóa/); });
await T('U9', 'Ảnh chụp phiên bản cũ (v3, không tách _u) → từ chối so sánh', async () => { const { db, A, OB } = await scenario(); let e = ''; try { compare({ ...A, version: 3 }, await snapshot(db), OB); } catch (x) { e = x.message; } ok(/v4/.test(e), e); return e; });
for (const [id, st, name, d] of R) console.log(st.padEnd(14), id.padEnd(4), name, '|', d);
console.log(`TỔNG ${R.filter(r => r[1].startsWith('PASS')).length}/${R.length}`);
import { writeFileSync } from 'node:fs'; writeFileSync('d07-tests-result.json', JSON.stringify(R.map(([id, result, name, detail]) => ({ id, result, name, detail })), null, 1));
process.exit(R.every(r => r[1].startsWith('PASS')) ? 0 : 1);
