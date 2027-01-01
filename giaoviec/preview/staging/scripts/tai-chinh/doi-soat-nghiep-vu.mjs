// ĐỐI SOÁT SỐ LIỆU NGHIỆP VỤ THEO TỪNG DÒNG + TỔNG (GĐ 2.3.5.2). Tiền VND so CHÍNH XÁC sau quy tắc làm tròn của hệ thống (Math.round về đồng, như app.js / seed);
// đơn giá bình quân (số thực) so sau làm tròn 4 chữ số thập phân. Mỗi dòng được so RIÊNG → hai sai lệch bù trừ nhau (tổng vẫn đúng) vẫn bị báo FAIL.
// 20 chỉ tiêu: HĐ, phụ lục, dự toán ban đầu, dự toán điều chỉnh, cam kết, thực tế, đã thanh toán, công nợ, tạm ứng, hoàn ứng, giá nhập, bình quân gia quyền, giá vốn xuất,
// SL tồn, giá trị tồn, hoàn trả, lợi nhuận, tỷ suất lợi nhuận, bút toán đảo, phân bổ chi phí theo công trình + khoản mục.
export const VND = v => Math.round(+v || 0), DG = v => Math.round((+v || 0) * 1e4) / 1e4;
export const CHI_TIEU = ['hopDong', 'phuLuc', 'duToanBanDau', 'duToanDieuChinh', 'camKet', 'thucTe', 'daThanhToan', 'congNo', 'tamUng', 'hoanUng', 'giaNhap', 'binhQuan', 'giaVonXuat', 'slTon', 'giaTriTon', 'hoanTra', 'loiNhuan', 'tySuat', 'butToanDao', 'phanBo'];
/** Trả Map('<chỉ tiêu>|<khóa dòng>' → giá trị đã làm tròn). D: Map(path → dữ liệu thuần). */
export function chiTietNghiepVu(D) { const L = new Map(), set = (ct, k, v, f = VND) => L.set(ct + '|' + k, f(v)), pj = new Map();
  for (const [p, d] of D) { const s = p.split('/');
    if (s[0] === 'project_fin' && s.length === 2) { (d.contracts || []).forEach((c, i) => { const k = `${s[1]}|${c.no || i}`; set(c.kind === 'Phụ lục' ? 'phuLuc' : 'hopDong', k, c.total); set(c.kind === 'Phụ lục' ? 'phuLuc' : 'hopDong', k + '|truocThue', c.preTax); }); set('congNo', s[1], d.debt);
      pj.set(s[1], { ...(pj.get(s[1]) || {}), dt: (d.contracts || []).reduce((a, c) => a + (+c.total || 0), 0) }); }
    if (s[0] === 'project_budget' && s.length === 2) { set('duToanBanDau', s[1], d.amount); for (const [k, v] of Object.entries(d.base || {})) set('duToanBanDau', s[1] + '|' + k, v); }
    if (s[0] === 'project_budget' && s[2] === 'adjustments' && s.length === 4) set('duToanDieuChinh', s[1] + '|' + s[3], d.status === 'approved' ? d.amount : 0);
    if (s[0] === 'project_costs' && s[2] === 'entries' && s.length === 4) { if (d.kind === 'cam-ket') set('camKet', s[1] + '|' + s[3], d.amount); if (d.kind === 'thuc-te') { set('thucTe', s[1] + '|' + s[3], d.amount); const x = pj.get(s[1]) || {}; x.tt = (x.tt || 0) + (+d.amount || 0); pj.set(s[1], x); } }
    if (s[0] === 'fin_tx') { if (['thanh-toan', 'dao-but-toan'].includes(d.kind)) set('daThanhToan', s[1], d.amount); if (d.kind === 'tam-ung') set('tamUng', s[1], d.amount); if (d.kind === 'hoan-ung') set('hoanUng', s[1], d.amount);
      if (d.kind === 'dao-but-toan') set('butToanDao', s[1] + '|' + (d.reverse || ''), d.amount); (d.alloc || []).forEach((a, i) => set('phanBo', `${s[1]}|${a.projectId}|${a.cat || ''}|${i}`, a.amount)); }
    if (s[0] === 'tasks' && d.kind === 'form' && d.form && Array.isArray(d.form.data && d.form.data.alloc)) d.form.data.alloc.forEach((a, i) => set('phanBo', `${s[1]}|form|${a.projectId}|${a.cat || ''}|${i}`, a.amount));
    if (s[0] === 'item_costs' && s.length === 2) { set('giaNhap', s[1], d.last); set('binhQuan', s[1], d.avg, DG); set('giaTriTon', s[1], d.value); set('slTon', s[1] + '|so-gia', d.qty, x => +x || 0); }
    if (s[0] === 'items' && s.length === 2) set('slTon', s[1], d.qty, x => +x || 0);
    if (s[0] === 'stock_move_costs' && s.length === 2) (d.lines || []).forEach((l, i) => { if (+l.vOut) set('giaVonXuat', `${s[1]}|${l.itemId}|${i}`, l.vOut); if (d.loai === 'hoan-tra' && +l.vIn) set('hoanTra', `${s[1]}|${l.itemId}|${i}`, l.vIn); if (l.pIn) set('binhQuan', `${s[1]}|${l.itemId}|${i}|pIn`, l.pIn, DG); });
    if (s[0] === 'receipts' && s[2] === 'lines' && s.length === 4) set('giaNhap', `${s[1]}|${s[3]}`, d.price); }
  for (const [id, x] of pj) { const ln = VND((x.dt || 0) - (x.tt || 0)); set('loiNhuan', id, ln); set('tySuat', id, x.dt ? ln / x.dt : 0, DG); }
  return L; }
/** So hai tập dòng: trả { sai: [{ chiTieu, dong, moc, dich }], tong: {chỉ tiêu → {moc, dich}}, boTru: [chỉ tiêu có tổng khớp nhưng dòng lệch] }. */
export function soSanhNghiepVu(A, B) { const sai = [], tong = {};
  for (const k of new Set([...A.keys(), ...B.keys()])) { const [ct, ...r] = k.split('|'), a = A.has(k) ? A.get(k) : null, b = B.has(k) ? B.get(k) : null; if (a !== b) sai.push({ chiTieu: ct, dong: r.join('|'), moc: a, dich: b }); }
  for (const ct of CHI_TIEU) { const s = M => [...M].filter(([k]) => k.startsWith(ct + '|')).reduce((x, [, v]) => x + v, 0); tong[ct] = { moc: s(A), dich: s(B), soDong: [...A.keys()].filter(k => k.startsWith(ct + '|')).length }; }
  const boTru = CHI_TIEU.filter(ct => tong[ct].moc === tong[ct].dich && sai.some(x => x.chiTieu === ct));
  return { sai, tong, boTru, dat: !sai.length }; }
