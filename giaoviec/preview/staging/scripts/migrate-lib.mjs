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
  return { loai: 'so-du-dau-ky-mau', huongDan: 'Thủ kho điền / xác nhận qty, kế toán điền value; nhập vào hệ thống ở Đối soát › Số dư đầu kỳ (băm tính tự động), rồi 3 người ký trên hệ thống', cutoff: null, items };
}
/* ===== SỐ DƯ ĐẦU KỲ ĐÃ KÝ (GĐ 2.3.2) – nguồn: Firestore opening_balance/{id} + sign/{kho|ketoan|bgd}, KHÔNG tin nội dung tệp JSON =====
   Thủ kho ký SỐ LƯỢNG (băm hashQty), Kế toán ký GIÁ TRỊ (băm hash), BGĐ phê duyệt sau 2 chữ ký; vai trò đối chiếu users.profile; 3 người khác nhau. */
import { createHash } from 'node:crypto';
const sha = x => createHash('sha256').update(x).digest('hex');
/** Băm nội dung: mốc chốt sổ + từng mã (sắp xếp) – trình duyệt tính đúng cùng chuỗi này (app.js obHash) */
export function obHashes(ob) {
  const ids = Object.keys(ob.items || {}).sort();
  return { hash: sha(JSON.stringify({ cutoff: ob.cutoff, items: ids.map(id => [id, ob.items[id].qty, ob.items[id].value]) })),
    hashQty: sha(JSON.stringify({ cutoff: ob.cutoff, items: ids.map(id => [id, ob.items[id].qty]) })) };
}
export const ROLE_PROFILE = { kho: 'kho', ketoan: 'kt', bgd: 'bgd' };
const ROLE_NAME = { kho: 'Thủ kho (số lượng)', ketoan: 'Kế toán (giá trị)', bgd: 'Ban giám đốc (phê duyệt)' };
export async function loadOpening(db, obId) {
  const o = await db.doc('opening_balance/' + obId).get(); if (!o.exists) return { missing: true };
  const ob = o.data(), signs = {}, users = {};
  for (const r of Object.keys(ROLE_PROFILE)) { const g = await db.doc(`opening_balance/${obId}/sign/${r}`).get(); if (g.exists) { signs[r] = g.data(); const u = typeof signs[r].uid === 'string' && signs[r].uid ? await db.doc('users/' + signs[r].uid).get() : null; if (u && u.exists) users[signs[r].uid] = u.data(); } }
  let movesAfter = 0; for (const d of (await db.collection('stock_moves').get()).docs) if ((d.data().createdAt || 0) > ob.cutoff) movesAfter++;
  const c = await db.doc('chot_so/' + obId).get();                                  // GĐ 2.3.3: đợt chốt sổ (cùng id)
  return { id: obId, ob, signs, users, movesAfter, cs: c.exists ? c.data() : null };
}
/** Thời điểm (ms) từ số / Timestamp (Admin SDK) / {seconds,nanoseconds} / chuỗi ISO */
export const tsMs = v => v == null ? NaN : typeof v === 'number' ? v : typeof v.toMillis === 'function' ? v.toMillis() : v.seconds != null ? v.seconds * 1000 + Math.floor((v.nanoseconds || 0) / 1e6) : v._seconds != null ? v._seconds * 1000 + Math.floor((v._nanoseconds || 0) / 1e6) : +new Date(v);
export const SIGN_ORDER = ['kho', 'ketoan', 'bgd'];
/** O.evidence (tùy chọn): tập SHA-256 các tệp biên bản đã quét (--bang-chung <thư mục>) để đối chiếu bằng chứng của từng chữ ký */
export function checkOpening(O, itemsNow) {
  const errs = [];
  if (!O || O.missing || !O.ob) return ['Thiếu số dư đầu kỳ đã lập trên hệ thống (opening_balance)'];
  const { ob, signs = {}, users = {} } = O, H = obHashes(ob);
  if (ob.hash !== H.hash || ob.hashQty !== H.hashQty) errs.push('Băm lưu trên số dư đầu kỳ không khớp nội dung (nội dung bị sửa hoặc lập sai)');
  if (typeof ob.cutoff !== 'number') errs.push('Thiếu mốc chốt sổ');
  const seen = {};
  for (const r of Object.keys(ROLE_PROFILE)) { const g = signs[r];
    if (!g) { errs.push(`Thiếu chữ ký ${ROLE_NAME[r]}`); continue; }
    if (typeof g.uid !== 'string' || g.uid.length === 0 || g.uid !== g.uid.trim()) { errs.push(`${ROLE_NAME[r]}: mã người ký không hợp lệ`); continue; }   // uid.patch
    const u = users[g.uid];
    if (!u) errs.push(`${ROLE_NAME[r]}: người ký ${g.uid} không có trong danh sách tài khoản`);
    else { if (u.active !== true) errs.push(`${ROLE_NAME[r]}: tài khoản ${g.uid} đã khóa`); if (u.profile !== ROLE_PROFILE[r]) errs.push(`${ROLE_NAME[r]}: ${g.uid} có hồ sơ "${u.profile}", không đúng vai trò`); }
    if (seen[g.uid]) errs.push(`${ROLE_NAME[r]} trùng người với ${ROLE_NAME[seen[g.uid]]}`); seen[g.uid] = r;
    if (g.hash !== (r === 'kho' ? H.hashQty : H.hash)) errs.push(`${ROLE_NAME[r]}: chữ ký gắn với nội dung khác (số dư bị sửa sau khi ký)`);
    const at = tsMs(g.at);
    if (!(at >= ob.cutoff)) errs.push(`${ROLE_NAME[r]}: ký trước mốc chốt sổ`);
    if (!/^[0-9a-f]{64}$/.test(g.evidenceSha || '')) errs.push(`${ROLE_NAME[r]}: thiếu bằng chứng biên bản (SHA-256)`);
    else if (O.evidence && !O.evidence.has(g.evidenceSha)) errs.push(`${ROLE_NAME[r]}: không tìm thấy tệp biên bản có SHA-256 ${g.evidenceSha.slice(0, 12)}… trong thư mục bằng chứng`);
    if (O.cs) { if (O.cs.signers && g.uid !== O.cs.signers[r]) errs.push(`${ROLE_NAME[r]}: ${g.uid} không phải người được chỉ định trong đợt chốt (${O.cs.signers[r]})`);
      if (!(at >= O.cs.openFrom && at <= O.cs.openUntil)) errs.push(`${ROLE_NAME[r]}: ký ngoài khung giờ của đợt chốt`); } }
  // Thứ tự bắt buộc Thủ kho → Kế toán → BGĐ theo thời điểm máy chủ (tăng NGẶT)
  for (let k = 1; k < SIGN_ORDER.length; k++) { const a = signs[SIGN_ORDER[k - 1]], b = signs[SIGN_ORDER[k]];
    if (a && b && !(tsMs(a.at) < tsMs(b.at))) errs.push(`Sai thứ tự ký: ${ROLE_NAME[SIGN_ORDER[k]]} ký trước hoặc cùng lúc ${ROLE_NAME[SIGN_ORDER[k - 1]]}`);
    if (!a && b) errs.push(`Sai thứ tự ký: có chữ ký ${ROLE_NAME[SIGN_ORDER[k]]} nhưng thiếu ${ROLE_NAME[SIGN_ORDER[k - 1]]}`); }
  // Đợt chốt sổ: tồn tại, khớp mốc chốt, người lập = Kế toán được chỉ định, giới hạn số mã
  if (!O.cs) errs.push('Thiếu đợt chốt sổ (chot_so) cùng id với số dư – không xác định được người ký / khung giờ');
  else { if (O.cs.cutoff !== ob.cutoff) errs.push(`Mốc chốt của số dư (${ob.cutoff}) khác đợt chốt (${O.cs.cutoff})`);
    if (O.cs.signers && ob.createdBy !== O.cs.signers.ketoan) errs.push('Số dư không do Kế toán được chỉ định lập');
    if (Object.keys(ob.items || {}).length > (O.cs.maxItems || 0)) errs.push(`Số mã vượt giới hạn đợt chốt (${O.cs.maxItems})`); }
  if (O.movesAfter) errs.push(`Có ${O.movesAfter} phiếu kho sau mốc chốt sổ – chưa khóa ghi, phải kiểm kê lại`);
  for (const [id, it] of Object.entries(itemsNow)) { const e = (ob.items || {})[id];
    if (!e || typeof e.value !== 'number' || e.value < 0) errs.push(`Mã ${id}: chưa có giá trị tồn đã ký`);
    else if (e.qty !== num(it.qty)) errs.push(`Mã ${id}: SL đã ký ${e.qty} ≠ tồn hiện tại ${num(it.qty)}`);
    else if (e.qty === 0 && e.value !== 0) errs.push(`Mã ${id}: tồn 0 nhưng giá trị ${e.value}`); }
  for (const id of Object.keys(ob.items || {})) if (!(id in itemsNow)) errs.push(`Mã ${id} có trong số dư nhưng không còn trong danh mục`);
  return errs;
}
/** Kế hoạch: mảng NHÓM, mỗi nhóm = các thao tác của 1 thực thể (ghi cùng lô) */
export async function buildPlan(db, { O, DEL }) {
  const OB = O && O.ob;   // chỉ dùng khi checkOpening không có lỗi (CLI chặn trước khi ghi)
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
/** GĐ 2.3.4.1: dau = () => FieldValue.serverTimestamp() → mọi tài liệu ghi / sửa mang _u (dấu thay đổi máy chủ) để sao lưu gia tăng nhận biết. */
export async function applyPlan(db, G, onBatch, onWritten, { dau = null } = {}) {
  let batch = db.batch(), n = 0, written = 0, k = 0;
  const flush = async () => { if (!n) return; if (onBatch) onBatch(k); await batch.commit(); k++; written += n; onWritten && onWritten(written); batch = db.batch(); n = 0; };
  for (const grp of G) { if (n + grp.ops.length > 400) await flush();
    for (const x of grp.ops) { const r = db.doc(x.col + '/' + x.id); const d = dau ? { ...x.data, _u: dau() } : x.data; x.kind === 'set' ? batch.set(r, d) : batch.update(r, d); n++; } }
  await flush(); return written;
}
