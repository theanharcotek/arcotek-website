// ĐỐI SOÁT NGHIỆP VỤ SAU KHÔI PHỤC (GĐ 2.3.4.1, mã B-xx). KHÔNG tự sửa bất kỳ sai lệch nào (nhất là tài chính / kho) – chỉ báo cáo để người có
// thẩm quyền quyết định. Hai lớp kiểm:
//   (1) NHẤT QUÁN NỘI TẠI của CSDL đã khôi phục (đầu phiếu ↔ dòng ↔ lũy kế PO ↔ bút toán, chữ ký số dư đầu kỳ, liên kết).
//   (2) SO VỚI NGUỒN ĐỘC LẬP (không phải chính tệp sao lưu): CSDL gốc đọc tại mốc (diễn tập), hoặc bản xuất / sổ sách đã chốt khi khôi phục thật.
// Đầu vào: Map(path → dữ liệu dạng enc của sao-luu-lib). Đầu ra: danh sách sai lệch { ma, duongDan, doiTuong, dung, khoiPhuc, mucDo, nguyenNhan, deXuat }.
const num = v => typeof v === 'number' ? v : 0;
const q6 = x => Math.round(x * 1e6) / 1e6;
const seg = p => p.split('/');
const kids = (S, parentCol) => [...S.keys()].filter(k => k.startsWith(parentCol + '/') && seg(k).length === seg(parentCol).length + 1);
const MUC = { tc: 'NGHIÊM TRỌNG – tài chính', kho: 'NGHIÊM TRỌNG – kho', ct: 'CAO – chứng từ', q: 'CAO – tài khoản / quyền', lk: 'TRUNG BÌNH – liên kết', kh: 'TRUNG BÌNH' };
const mucOf = p => /^(project_costs|project_fin|project_budget|fin_tx|opening_balance|chot_so|stock_move_costs|item_costs)\//.test(p) ? MUC.tc
  : /^(items|stock_moves|catalog)\//.test(p) ? MUC.kho : /^(receipts|po_track|po_over|doc_links)\//.test(p) ? MUC.ct : /^(users|perm_audit)\//.test(p) ? MUC.q : MUC.kh;
const strip = d => { if (!d || typeof d !== 'object') return d; const { _u, ...r } = d; return r; };
/** (1) Nhất quán nội tại. S: Map(path → data). */
export function kiemNoiTai(S) {
  const out = [], push = (ma, duongDan, doiTuong, dung, khoiPhuc, mucDo, nguyenNhan, deXuat) => out.push({ ma, duongDan, doiTuong, dung, khoiPhuc, mucDo, nguyenNhan, deXuat });
  const rcvByPoLine = new Map();
  for (const hp of [...S.keys()].filter(k => seg(k).length === 2 && k.startsWith('receipts/'))) { const h = S.get(hp), rid = seg(hp)[1], L = kids(S, hp + '/lines');
    const n = L.length, tot = q6(L.reduce((s, k) => s + (h.mode === 'site' ? num(S.get(k).qty) * num(S.get(k).price) : 0), 0));
    if (num(h.nDone) !== n) push('B-01', hp, rid, `nDone = ${n} (số dòng)`, `nDone = ${h.nDone}`, MUC.ct, 'đầu phiếu không khớp số dòng đã ghi (thiếu / thừa dòng hoặc đầu phiếu cũ)', 'đối chiếu chứng từ giấy + nhật ký; KHÔNG tự sửa');
    if (q6(num(h.totDone)) !== tot) push('B-02', hp, rid, `totDone = ${tot}`, `totDone = ${h.totDone}`, MUC.tc, 'giá trị đã nhận ở đầu phiếu khác tổng dòng', 'kế toán đối chiếu; KHÔNG tự sửa');
    for (const k of L) { const l = S.get(k), i = seg(k)[3]; const key = `${h.poId}/${i}`; rcvByPoLine.set(key, q6((rcvByPoLine.get(key) || 0) + num(l.qty)));
      if (h.mode === 'site') { const ep = `project_costs/${h.projectId}/entries/rcv_${rid}_${i}`, e = S.get(ep);
        if (!e) push('B-03', ep, rid + '#' + i, `bút toán ${q6(num(l.qty) * num(l.price))}`, 'không có', MUC.tc, 'thiếu bút toán thực nhận của dòng giao thẳng', 'kế toán lập lại theo chứng từ sau khi xác minh');
        else if (q6(num(e.amount)) !== q6(num(l.qty) * num(l.price))) push('B-03', ep, rid + '#' + i, q6(num(l.qty) * num(l.price)), e.amount, MUC.tc, 'giá trị bút toán khác dòng phiếu', 'đối chiếu; KHÔNG tự sửa'); } } }
  for (const ep of [...S.keys()].filter(k => /^project_costs\/[^/]+\/entries\/rcv_/.test(k))) { const m = seg(ep)[3].match(/^rcv_(.+)_(\d+)$/); if (m && !S.has(`receipts/${m[1]}/lines/${m[2]}`)) push('B-04', ep, seg(ep)[3], 'có dòng phiếu tương ứng', 'không có dòng phiếu', MUC.tc, 'bút toán mồ côi (trùng / thừa)', 'xác minh nguồn gốc; KHÔNG tự xóa'); }
  for (const tp of [...S.keys()].filter(k => /^po_track\/[^/]+\/lines\/[^/]+$/.test(k))) { const t = S.get(tp), key = `${seg(tp)[1]}/${seg(tp)[3]}`, want = rcvByPoLine.get(key) || 0;
    if (q6(num(t.rcv)) !== want) push('B-05', tp, key, `lũy kế = ${want}`, `rcv = ${t.rcv}`, MUC.ct, 'lũy kế nhận theo PO khác tổng các dòng phiếu', 'thủ kho + kế toán đối chiếu; KHÔNG tự sửa'); }
  for (const op of [...S.keys()].filter(k => seg(k).length === 2 && k.startsWith('opening_balance/'))) { const o = S.get(op); if (o.status !== 'da-ky') continue;
    for (const r of ['kho', 'ketoan', 'bgd']) if (!S.has(`${op}/sign/${r}`)) push('B-06', `${op}/sign/${r}`, seg(op)[1], 'có chữ ký ' + r, 'thiếu', MUC.tc, 'số dư đầu kỳ đã ký nhưng mất chữ ký', 'không dùng số dư này tới khi xác minh'); }
  for (const tp of [...S.keys()].filter(k => seg(k).length === 2 && k.startsWith('tasks/'))) { const t = S.get(tp); if (t.projectId && !S.has('projects/' + t.projectId)) push('B-07', tp, seg(tp)[1], 'công trình ' + t.projectId + ' tồn tại', 'không có', MUC.lk, 'liên kết công việc → công trình bị gãy', 'kiểm tra công trình bị xóa / chưa khôi phục'); }
  for (const up of [...S.keys()].filter(k => seg(k).length === 2 && k.startsWith('users/'))) { const u = S.get(up); if (u.permAuditId && !S.has('perm_audit/' + u.permAuditId)) push('B-08', up, seg(up)[1], 'có nhật ký quyền ' + u.permAuditId, 'không có', MUC.q, 'thay đổi quyền không còn nhật ký', 'rà soát quyền thủ công'); }
  return out;
}
/** (2) So với nguồn độc lập: từng đối tượng nghiệp vụ, bỏ qua trường kỹ thuật _u. src / dst: Map(path → data). */
export function soVoiNguon(src, dst, { boQua = [/^system\//, /^reads\//] } = {}) {
  const out = []; const keys = new Set([...src.keys(), ...dst.keys()]);
  for (const p of [...keys].sort()) { if (boQua.some(r => r.test(p))) continue; const a = src.get(p), b = dst.get(p);
    if (a !== undefined && b === undefined) out.push({ ma: 'B-10', duongDan: p, doiTuong: seg(p).pop(), dung: 'có', khoiPhuc: 'THIẾU', mucDo: mucOf(p), nguyenNhan: 'tài liệu có ở nguồn tại mốc nhưng không có sau khôi phục', deXuat: 'kiểm chuỗi sao lưu / nhật ký xóa; KHÔNG tự bổ sung số liệu tài chính' });
    else if (a === undefined && b !== undefined) out.push({ ma: 'B-11', duongDan: p, doiTuong: seg(p).pop(), dung: 'không có', khoiPhuc: 'THỪA', mucDo: mucOf(p), nguyenNhan: 'tài liệu không tồn tại ở nguồn tại mốc (hồi sinh / trùng)', deXuat: 'xác minh rồi mới xử lý; KHÔNG tự xóa' });
    else if (JSON.stringify(strip(a)) !== JSON.stringify(strip(b))) { const ks = [...new Set([...Object.keys(strip(a)), ...Object.keys(strip(b))])].filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
      out.push({ ma: 'B-12', duongDan: p, doiTuong: seg(p).pop(), dung: Object.fromEntries(ks.map(k => [k, a[k]])), khoiPhuc: Object.fromEntries(ks.map(k => [k, b[k]])), mucDo: mucOf(p), nguyenNhan: 'nội dung khác nguồn: ' + ks.join(', '), deXuat: 'đối chiếu chứng từ; KHÔNG tự sửa' }); } }
  return out;
}
/** Tổng hợp theo nhóm nghiệp vụ (công trình, công việc, kho, tài chính, phiếu, tài khoản / quyền, liên kết). */
export function tongHop(ds) { const nhom = { 'công trình': /^projects\//, 'công việc': /^tasks\//, kho: /^(items|stock_moves|catalog|item_costs|stock_move_costs)\//, 'tài chính': /^(project_costs|project_fin|project_budget|fin_tx|opening_balance|chot_so)\//,
  'phiếu nhận / PO': /^(receipts|po_track|po_over)\//, 'tài khoản / quyền': /^(users|perm_audit)\//, 'liên kết': /^doc_links\// }; const r = {};
  for (const [k, re] of Object.entries(nhom)) r[k] = ds.filter(d => re.test(d.duongDan)).length; r['khác'] = ds.length - Object.values(r).reduce((s, x) => s + x, 0); return r; }
