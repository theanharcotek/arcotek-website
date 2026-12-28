// D-07 – Đối soát TRƯỚC / SAU chuyển đổi (v3).  node doi-soat-migration.mjs truoc.json sau.json [so-du-dau-ky.json]
// ĐẠT khi: cùng phiên bản ảnh chụp; không còn giá cũ; SL + giá trị TỪNG mã khớp số dư đầu kỳ ĐÃ XÁC NHẬN (không suy từ giá nhập gần nhất);
// đủ ID cũ; nội dung chuẩn hóa của MỌI tài liệu giữ nguyên (chỉ các trường chuyển đổi được phép đổi); các tổng không đổi.
import { readFileSync } from 'node:fs';
import { checkOpening } from './migrate-lib.mjs';
export function compare(A, B, OB) {
  const MAY_GROW = { perm_audit: 1, item_costs: 1, stock_move_costs: 1 };
  const rows = [], bad = [], chk = (name, ok, a, b) => { rows.push([ok ? 'ĐẠT' : 'LỆCH', name, a, b]); if (!ok) bad.push(name); };
  if (A.version !== 3 || B.version !== 3) throw Error('Cần tạo lại cả hai ảnh chụp bằng cùng bản D07 v3.');
  chk('Không còn trường giá cũ', B.priceFields === 0, A.priceFields, B.priceFields);
  // OB = bản xuất số dư ĐÃ KÝ (opening_balance + 3 chữ ký + hồ sơ người ký) do migrate-2.3.mjs ghi sau khi kiểm trên hệ thống
  const errsOB = OB ? checkOpening(OB, Object.fromEntries(Object.entries(A.inventory).map(([id, v]) => [id, { qty: v.qty }]))) : ['Thiếu số dư đầu kỳ đã ký'];
  chk('Số dư đầu kỳ: đủ chữ ký Thủ kho (SL), Kế toán (giá trị), BGĐ (duyệt), đúng vai trò, gắn nội dung', errsOB.length === 0, '', errsOB.slice(0, 3).join('; '));
  if (OB && OB.ob) for (const id of Object.keys(A.inventory)) { const ob = (OB.ob.items || {})[id]; if (!ob) continue;
    const now = B.costs[id]; chk('SL và giá trị tồn sau chuyển đổi = số dư đã ký ' + id, !!now && B.inventory[id]?.qty === ob.qty && now.qty === ob.qty && now.value === ob.value, `${ob.qty} / ${ob.value}`, now ? `${now.qty} / ${now.value}` : 'thiếu'); }
  for (const c of Object.keys(A.hash)) chk('Đủ ID cũ ' + c, Object.keys(A.hash[c]).every(k => Object.hasOwn(B.hash[c] || {}, k)), A.counts[c], B.counts[c]);
  for (const c of Object.keys(A.counts)) if (c !== 'entries') chk('Số tài liệu ' + c, MAY_GROW[c] ? B.counts[c] >= A.counts[c] : B.counts[c] === A.counts[c], A.counts[c], B.counts[c]);
  let diff = []; for (const c of Object.keys(A.canon)) for (const id in A.canon[c]) if (B.canon[c] && id in B.canon[c] && B.canon[c][id] !== A.canon[c][id]) diff.push(c + '/' + id);
  chk('Nội dung chuẩn hóa giữ nguyên (ngoài trường được phép đổi)', diff.length === 0, 0, diff.slice(0, 10).join(', ') + (diff.length > 10 ? ` … (+${diff.length - 10})` : ''));
  chk('Tổng SL tồn (items.qty)', Math.abs(A.sums.item_qty - B.sums.item_qty) < 1e-6, A.sums.item_qty, B.sums.item_qty);
  chk('SL nhập / xuất trên phiếu', A.sums.move_qty_in === B.sums.move_qty_in && A.sums.move_qty_out === B.sums.move_qty_out, `${A.sums.move_qty_in}/${A.sums.move_qty_out}`, `${B.sums.move_qty_in}/${B.sums.move_qty_out}`);
  chk('Giá còn trong phiếu kho sau chuyển đổi = 0', B.sums.move_value_legacy === 0, '', B.sums.move_value_legacy);
  chk('Tổng giá trị đơn từ', Math.abs(A.sums.forms_total - B.sums.forms_total) < 0.5, A.sums.forms_total, B.sums.forms_total);
  chk('Tổng sổ quỹ fin_tx', Math.abs((A.sums.fin_tx || 0) - (B.sums.fin_tx || 0)) < 0.5, A.sums.fin_tx, B.sums.fin_tx);
  chk('Tổng bút toán chi phí', A.counts.entries === B.counts.entries && Math.abs(A.sums.entries - B.sums.entries) < 0.5, `${A.counts.entries} / ${A.sums.entries}`, `${B.counts.entries} / ${B.sums.entries}`);
  return { rows, bad };
}
if (process.argv[1] && process.argv[1].endsWith('doi-soat-migration.mjs')) {
  const [A, B, OB] = process.argv.slice(2).map(f => f ? JSON.parse(readFileSync(f, 'utf8')) : null);
  if (OB && Array.isArray(OB.evidence)) OB.evidence = new Set(OB.evidence);          // GĐ 2.3.3: bằng chứng biên bản đã quét
  const { rows, bad } = compare(A, B, OB);
  // GĐ 2.3.3: lưu bảng đối soát TỪNG chỉ tiêu / TỪNG mã (CSV) cạnh tệp "sau"
  const csv = 'ket_qua,chi_tieu,truoc,sau\n' + rows.map(r => r.map(x => '"' + String(x ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
  try { (await import('node:fs')).writeFileSync(process.argv[3].replace(/\.json$/, '') + '.doi-soat.csv', '\ufeff' + csv); } catch {}
  console.table(rows.map(([kq, ten, a, b]) => ({ 'Kết quả': kq, 'Chỉ tiêu': ten, 'Trước': a, 'Sau': b })));
  console.log(bad.length ? 'KHÔNG ĐẠT – không mở lại hệ thống: ' + bad.slice(0, 5).join('; ') + (bad.length > 5 ? ' …' : '') : 'ĐẠT – đủ điều kiện chuyển sang bước kiểm thử theo vai trò.');
  process.exit(bad.length ? 1 : 0);
}
