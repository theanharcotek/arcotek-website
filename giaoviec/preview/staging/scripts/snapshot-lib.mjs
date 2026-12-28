// Ảnh chụp số liệu đối soát trước / sau chuyển đổi (D-07) – bản v3 (GĐ 2.3.1), trên nền bản sửa D07 v2 của người rà soát.
// - Băm toàn bộ nội dung lồng nhau, khóa sắp xếp theo từng cấp (v2).
// - Chuẩn hóa kiểu đặc thù Firestore: Timestamp, DocumentReference, GeoPoint, Bytes, Date (v3) – không làm sập JSON, không mất kiểu.
// - "Băm chuẩn hóa" (canon): bỏ đúng các trường chuyển đổi ĐƯỢC PHÉP đổi, quy chuẩn số dạng chữ → phát hiện sửa nội dung chứng từ dù tổng tiền không đổi (v3).
// - v4 (GĐ 2.3.4.2 – P0-07): dấu thay đổi máy chủ _u (GĐ 2.3.4.1) là siêu dữ liệu – canon CHỈ bỏ _u Ở CẤP GỐC tài liệu (không bỏ _u lồng bên trong, không bỏ kiểm nghiệp vụ);
//   _u được KIỂM RIÊNG: u[c][id] = _u, h0[c][id] = băm toàn bộ nội dung trừ _u cấp gốc. Bút toán chi phí (entries) đối soát TỪNG tài liệu như các collection khác.
import { createHash } from 'node:crypto';
export const num = v => typeof v === 'number' ? v : +String(v ?? '').replace(/\./g, '').replace(',', '.') || 0;
export function norm(v) {
  if (v === null || v === undefined) return v ?? null;
  if (typeof v !== 'object') return v;
  if (v instanceof Date) return { __date: v.toISOString() };
  if (typeof v.toDate === 'function' && 'seconds' in v && 'nanoseconds' in v) return { __ts: `${v.seconds}.${String(v.nanoseconds).padStart(9, '0')}` };
  if (typeof v.path === 'string' && ('firestore' in v || 'parent' in v) && typeof v.id === 'string') return { __ref: v.path };
  if ('latitude' in v && 'longitude' in v && Object.keys(v).length <= 3) return { __geo: [v.latitude, v.longitude] };
  if (v instanceof Uint8Array || (typeof v.toBase64 === 'function')) return { __bytes: Buffer.from(v instanceof Uint8Array ? v : v.toUint8Array()).toString('base64') };
  if (Array.isArray(v)) return v.map(norm);
  return Object.fromEntries(Object.keys(v).sort().map(k => [k, norm(v[k])]));
}
export const H = o => createHash('sha256').update(JSON.stringify(norm(o))).digest('hex');
// Trường được phép thay đổi bởi chuyển đổi 2.3 (ngoài các trường này, nội dung phải GIỮ NGUYÊN)
export const TRUONG_DAU = '_u';
const boDau = d => { if (!d || typeof d !== 'object') return d; const { [TRUONG_DAU]: _bo, ...r } = d; return r; };   // CHỈ cấp gốc
export const H0 = d => H(boDau(d));
export function canon(col, d) {
  const x = JSON.parse(JSON.stringify(norm(boDau(d))));
  if (col === 'users') { delete x.profile; delete x.grants; delete x.permAuditId; }
  if (col === 'items') delete x.price;
  if (col === 'stock_moves') { delete x.total; (x.items || []).forEach(i => delete i.price); }
  if (col === 'tasks') { delete x.hasCost; delete x.titleN; if (x.completedAt === null) delete x.completedAt; const it = x.form && x.form.data && x.form.data.items; if (Array.isArray(it)) it.forEach(r => { if ('sl' in r) r.sl = num(r.sl); if ('gia' in r) r.gia = num(r.gia); }); }
  return H(x);
}
export const COLS = ['users', 'projects', 'tasks', 'items', 'item_costs', 'stock_moves', 'stock_move_costs', 'receipts', 'fin_tx', 'perm_audit', 'templates'];
export async function snapshot(db) {
  const out = { at: new Date().toISOString(), version: 4, inventory: {}, costs: {}, priceFields: 0, missingPrice: [], counts: {}, sums: {}, hash: {}, canon: {}, h0: {}, u: {} };
  const ghi = (c, id, v) => { out.hash[c][id] = H(v); out.canon[c][id] = canon(c, v); out.h0[c][id] = H0(v); out.u[c][id] = v && v[TRUONG_DAU] !== undefined ? JSON.stringify(norm(v[TRUONG_DAU])) : null; };
  for (const c of COLS) { const sn = await db.collection(c).get(); out.counts[c] = sn.size; out.hash[c] = {}; out.canon[c] = {}; out.h0[c] = {}; out.u[c] = {};
    sn.docs.forEach(d => ghi(c, d.id, d.data()));
    if (c === 'items') for (const d of sn.docs) { const v = d.data(), priced = Object.hasOwn(v, 'price'); if (priced) out.priceFields++; else out.missingPrice.push(d.id);
      out.inventory[d.id] = { qty: num(v.qty), value: priced ? Math.round(num(v.qty) * num(v.price)) : null }; }
    if (c === 'item_costs') for (const d of sn.docs) out.costs[d.id] = { qty: num(d.data().qty), value: num(d.data().value) };
    if (c === 'stock_moves') for (const d of sn.docs) { const v = d.data(); if (Object.hasOwn(v, 'total') || (v.items || []).some(x => Object.hasOwn(x, 'price'))) out.priceFields++; }
    if (c === 'items') out.sums.item_qty = sn.docs.reduce((s, d) => s + num(d.data().qty), 0);
    if (c === 'item_costs') out.sums.item_value = sn.docs.reduce((s, d) => s + num(d.data().value), 0);
    if (c === 'stock_moves') { out.sums.move_qty_in = 0; out.sums.move_qty_out = 0; out.sums.move_value_legacy = 0; sn.docs.forEach(d => { const m = d.data(); (m.items || []).forEach(x => { if (m.type === 'in') out.sums.move_qty_in += num(x.qty); if (m.type === 'out') out.sums.move_qty_out += num(x.qty); out.sums.move_value_legacy += num(x.qty) * num(x.price); }); }); }
    if (c === 'stock_move_costs') out.sums.ledger_value = sn.docs.reduce((s, d) => s + (d.data().lines || []).reduce((a, l) => a + num(l.vIn) + num(l.vOut), 0), 0);
    if (c === 'fin_tx') out.sums.fin_tx = sn.docs.reduce((s, d) => s + num(d.data().amount), 0);
    if (c === 'tasks') out.sums.forms_total = sn.docs.filter(d => d.data().kind === 'form').reduce((s, d) => s + num((d.data().form || {}).total), 0); }
  const pr = await db.collection('projects').get(); out.counts.entries = 0; out.sums.entries = 0; for (const k of ['hash', 'canon', 'h0', 'u']) out[k].entries = {};
  for (const p of pr.docs) { const e = await db.collection('project_costs/' + p.id + '/entries').get(); out.counts.entries += e.size; out.sums.entries += e.docs.reduce((s, d) => s + num(d.data().amount), 0);
    e.docs.forEach(d => ghi('entries', p.id + '/' + d.id, d.data())); }
  return out;
}
