// Logic chuyển đổi GĐ 2.3.1 – tách khỏi firebase-admin để kiểm thử được bằng Firestore giả lập.
// - Không tự định giá tồn đầu kỳ từ giá nhập gần nhất: item_costs CHỈ tạo từ số dư đầu kỳ đã được THỦ KHO + KẾ TOÁN xác nhận.
// - Kế hoạch tính từ trạng thái hiện tại → chạy lại nhiều lần không ghi trùng (lần sau kế hoạch rỗng).
// - Mỗi "thực thể" (1 user, 1 vật tư, 1 phiếu kho, 1 đơn) ghi trong CÙNG lô → bị ngắt giữa chừng không để thực thể dở dang;
//   chạy lại sẽ làm tiếp phần còn thiếu.
export const nrm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
export const num = v => typeof v === 'number' ? v : +String(v ?? '').replace(/\./g, '').replace(',', '.') || 0;
const ROLE2PROF = u => u.profile || (u.role === 'admin' ? 'sysadmin' : u.kho ? 'kho' : u.ketoan ? 'kt' : u.role === 'manager' ? 'qlct' : 'tc');
/** Mẫu số dư đầu kỳ để thủ kho + kế toán kiểm đếm, điền giá trị và ký xác nhận. Giá nhập gần nhất CHỈ là gợi ý. */
export async function openingTemplate(db) {
  const items = {};
  for (const d of (await db.collection('items').get()).docs) { const it = d.data();
    items[d.id] = { name: it.name || '', qty: num(it.qty), value: null, goiY_giaNhapGanNhat: 'price' in it ? num(it.price) : null, ghiChu: 'Điền GIÁ TRỊ TỒN đã đối chiếu chứng từ; giá gợi ý KHÔNG phải số dư đã xác nhận' }; }
  return { loai: 'so-du-dau-ky', items, confirmed: { kho: null, ketoan: null } };
}
export function checkOpening(OB, itemsNow) {
  const errs = [];
  if (!OB || OB.loai !== 'so-du-dau-ky') return ['Thiếu tệp số dư đầu kỳ'];
  if (!OB.confirmed || !OB.confirmed.kho || !OB.confirmed.ketoan) errs.push('Số dư đầu kỳ chưa đủ xác nhận của thủ kho và kế toán');
  else if (OB.confirmed.kho.uid === OB.confirmed.ketoan.uid) errs.push('Thủ kho và kế toán xác nhận phải là 2 người khác nhau');
  for (const [id, it] of Object.entries(itemsNow)) { const ob = (OB.items || {})[id];
    if (!ob || typeof ob.value !== 'number' || ob.value < 0) errs.push(`Mã ${id}: chưa có giá trị tồn đã xác nhận`);
    else if (ob.qty !== num(it.qty)) errs.push(`Mã ${id}: SL số dư ${ob.qty} ≠ tồn hiện tại ${num(it.qty)} (kiểm kê lại)`);
    else if (ob.qty === 0 && ob.value !== 0) errs.push(`Mã ${id}: tồn 0 nhưng giá trị ${ob.value}`); }
  return errs;
}
/** Kế hoạch: mảng NHÓM, mỗi nhóm = các thao tác của 1 thực thể (ghi cùng lô) */
export async function buildPlan(db, { OB, DEL }) {
  const G = [], g = (key, ops) => ops.length && G.push({ key, ops });
  for (const d of (await db.collection('users').get()).docs) { const u = d.data(); if (u.profile) continue; const profile = ROLE2PROF(u);
    g('users/' + d.id, [{ col: 'perm_audit', id: 'mig_' + d.id, kind: 'set', data: { target: d.id, by: 'migration-2.3.1', at: Date.now(), before: { role: u.role || '', kho: !!u.kho, ketoan: !!u.ketoan }, after: { profile, grants: {}, active: u.active !== false }, reason: 'Chuyển đổi GĐ 2.3.1' } },
      { col: 'users', id: d.id, kind: 'update', data: { profile, grants: {}, permAuditId: 'mig_' + d.id } }]); }
  const items = {}; for (const d of (await db.collection('items').get()).docs) items[d.id] = d.data();
  for (const [id, it] of Object.entries(items)) { const ops = [], ic = await db.doc('item_costs/' + id).get();
    if (!ic.exists) { const ob = OB && OB.items && OB.items[id]; if (ob && typeof ob.value === 'number') ops.push({ col: 'item_costs', id, kind: 'set', data: { qty: ob.qty, value: Math.round(ob.value), avg: ob.qty > 0 ? ob.value / ob.qty : 0, last: 'price' in it ? num(it.price) : 0, method: 'avg', source: 'so-du-dau-ky-da-xac-nhan', by: 'migration-2.3.1', updatedAt: Date.now() } }); }
    if ('price' in it) ops.push({ col: 'items', id, kind: 'update', data: { price: DEL } });
    g('items/' + id, ops); }
  for (const d of (await db.collection('stock_moves').get()).docs) { const m = d.data(); if (!('total' in m) && !(m.items || []).some(x => 'price' in x)) continue; const ops = [];
    if (!(await db.doc('stock_move_costs/' + d.id).get()).exists) ops.push({ col: 'stock_move_costs', id: d.id, kind: 'set', data: { method: 'legacy', legacy: true, total: num(m.total), lines: (m.items || []).map(x => ({ itemId: x.itemId, qIn: m.type === 'in' ? num(x.qty) : 0, qOut: m.type === 'out' ? num(x.qty) : 0, pIn: m.type === 'in' ? num(x.price) : 0, pOut: m.type === 'out' ? num(x.price) : 0, vIn: m.type === 'in' ? Math.round(num(x.qty) * num(x.price)) : 0, vOut: m.type === 'out' ? Math.round(num(x.qty) * num(x.price)) : 0, priceMissing: !('price' in x) })), by: 'migration-2.3.1' } });
    ops.push({ col: 'stock_moves', id: d.id, kind: 'update', data: { total: DEL, items: (m.items || []).map(({ price, ...x }) => x) } });
    g('stock_moves/' + d.id, ops); }
  for (const d of (await db.collection('tasks').get()).docs) { const t = d.data(), fd = (t.form || {}).data || {}, upd = {};
    // tìm kiếm / đếm phía máy chủ: tên không dấu + completedAt = null cho việc chưa xong (truy vấn == null)
    if (t.titleN === undefined) upd.titleN = nrm((t.title || '') + ' ' + (fd.noidung || ''));
    if (t.completedAt === undefined) upd.completedAt = null;
    if (t.formType === 'congtac' && t.hasCost === undefined) upd.hasCost = num((t.form || {}).total) > 0;
    if (t.formType === 'mua' && Array.isArray(fd.items) && fd.items.some(r => typeof r.sl !== 'number' || ('gia' in r && typeof r.gia !== 'number'))) upd['form.data.items'] = fd.items.map(r => ({ ...r, sl: num(r.sl), ...('gia' in r ? { gia: num(r.gia) } : {}) }));
    if (Object.keys(upd).length) g('tasks/' + d.id, [{ col: 'tasks', id: d.id, kind: 'update', data: upd }]); }
  return G;
}
/** Ghi theo lô ≤ 400 thao tác, KHÔNG cắt ngang 1 nhóm. onBatch(i) để giả lập ngắt giữa chừng trong kiểm thử. */
export async function applyPlan(db, G, onBatch) {
  let batch = db.batch(), n = 0, written = 0, k = 0;
  const flush = async () => { if (!n) return; if (onBatch) onBatch(k); await batch.commit(); k++; written += n; batch = db.batch(); n = 0; };
  for (const grp of G) { if (n + grp.ops.length > 400) await flush();
    for (const x of grp.ops) { const r = db.doc(x.col + '/' + x.id); x.kind === 'set' ? batch.set(r, x.data) : batch.update(r, x.data); n++; } }
  await flush(); return written;
}
