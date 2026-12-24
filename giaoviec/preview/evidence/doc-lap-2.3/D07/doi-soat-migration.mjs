// D-07 – Đối soát dữ liệu TRƯỚC và SAU chuyển đổi.  node doi-soat-migration.mjs truoc.json sau.json
// Điều kiện ĐẠT: không mất tài liệu; tổng SL tồn không đổi; tổng giá trị tồn sau = tổng giá trị theo giá cũ (lệch ≤ 1 đ / mặt hàng);
// giá trị phiếu kho cũ = giá trị sổ giá mới; tổng đơn từ, sổ quỹ, bút toán không đổi; tài liệu ngoài danh sách được phép đổi phải giữ nguyên băm.
import { readFileSync } from 'node:fs';
const [A, B] = process.argv.slice(2).map(f => JSON.parse(readFileSync(f, 'utf8')));
const MAY_CHANGE = { users: 1, items: 1, stock_moves: 1, tasks: 1 };          // các collection chuyển đổi được phép sửa
const MAY_GROW = { perm_audit: 1, item_costs: 1, stock_move_costs: 1, po_track: 1 };
const rows = [], bad = [];
const chk = (name, ok, a, b) => { rows.push([ok ? 'ĐẠT' : 'LỆCH', name, a, b]); if (!ok) bad.push(name); };
if(A.version!==2 || B.version!==2) throw Error('Cần tạo lại cả hai snapshot bằng cùng bản D07 v2.');
chk('Không còn trường giá cũ',B.priceFields===0,A.priceFields,B.priceFields);
for (const [id,old] of Object.entries(A.inventory)) {
 const expected=A.costs[id]?.value ?? old.value, now=B.costs[id];
 chk('Số lượng và giá trị tồn '+id,expected!==null && B.inventory[id]?.qty===old.qty && now?.qty===old.qty && now?.value===expected, expected, now?.value);
}
for(const c of Object.keys(A.hash)) chk('Đủ ID cũ '+c,Object.keys(A.hash[c]).every(k=>Object.hasOwn(B.hash[c],k)),A.counts[c],B.counts[c]);
for (const c of Object.keys(A.counts)) chk('Số tài liệu ' + c, MAY_GROW[c] ? B.counts[c] >= A.counts[c] : B.counts[c] === A.counts[c], A.counts[c], B.counts[c]);
chk('Tổng SL tồn (items.qty)', Math.abs(A.sums.item_qty - B.sums.item_qty) < 1e-6, A.sums.item_qty, B.sums.item_qty);
chk('SL nhập / xuất trên phiếu', A.sums.move_qty_in === B.sums.move_qty_in && A.sums.move_qty_out === B.sums.move_qty_out, `${A.sums.move_qty_in}/${A.sums.move_qty_out}`, `${B.sums.move_qty_in}/${B.sums.move_qty_out}`);
chk('Giá trị phiếu cũ → sổ giá mới', Math.abs(A.sums.move_value_legacy - (B.sums.ledger_value - (A.sums.ledger_value || 0))) <= Math.max(1, B.counts.stock_moves), A.sums.move_value_legacy, B.sums.ledger_value);
chk('Giá còn trong phiếu kho sau chuyển đổi = 0', B.sums.move_value_legacy === 0, '', B.sums.move_value_legacy);
chk('Tổng giá trị đơn từ', Math.abs(A.sums.forms_total - B.sums.forms_total) < 0.5, A.sums.forms_total, B.sums.forms_total);
chk('Tổng sổ quỹ fin_tx', Math.abs((A.sums.fin_tx || 0) - (B.sums.fin_tx || 0)) < 0.5, A.sums.fin_tx, B.sums.fin_tx);
chk('Tổng bút toán chi phí', A.counts.entries === B.counts.entries && Math.abs(A.sums.entries - B.sums.entries) < 0.5, `${A.counts.entries} / ${A.sums.entries}`, `${B.counts.entries} / ${B.sums.entries}`);
let changedUnexpected = 0; for (const c of Object.keys(A.hash)) if (!MAY_CHANGE[c]) for (const id in A.hash[c]) if (B.hash[c] && B.hash[c][id] !== A.hash[c][id]) { changedUnexpected++; if (changedUnexpected < 20) console.log('  Đổi ngoài dự kiến:', c + '/' + id); }
chk('Tài liệu ngoài phạm vi chuyển đổi giữ nguyên', changedUnexpected === 0, 0, changedUnexpected);
console.table(rows.map(([kq, ten, a, b]) => ({ 'Kết quả': kq, 'Chỉ tiêu': ten, 'Trước': a, 'Sau': b })));
console.log(bad.length ? 'KHÔNG ĐẠT – không mở lại hệ thống: ' + bad.join('; ') : 'ĐẠT – đủ điều kiện chuyển sang bước kiểm thử theo vai trò.');
process.exit(bad.length ? 1 : 0);
