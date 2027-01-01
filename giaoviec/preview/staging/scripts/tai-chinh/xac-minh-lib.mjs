// GĐ 2.3.5.3 – CỔNG XÁC MINH BẰNG CHỨNG TÀI CHÍNH (P1 QA 2.3.5.2).
// Tách HAI trạng thái cho mỗi giá trị trong báo cáo tách:
//   trangThaiDuyet    : cho | cho-duyet | da-duyet-cho-ap-dung | bi-tu-choi | xong          (theo nhật ký xử lý – ai đề xuất / duyệt / áp dụng)
//   trangThaiXacMinh  : DA_XAC_MINH | LOI | CHUA_XU_LY                                     (đọc lại bằng chứng HIỆN CÓ – không tin nhật ký)
// Trước khi kết thúc phục hồi, mở tài khoản hoặc cho phép ghi, BẮT BUỘC: đọc lại báo cáo + nhật ký + kho lưu trữ, kiểm toàn vẹn (AES-GCM), định danh
// (mục thuộc đúng báo cáo), phiên bản, nội dung (băm từng giá trị), tính lại giá trị "tính lại" theo CHỨNG TỪ HIỆN HÀNH, kiểm giá trị đã chuyển tại đích,
// liên kết doc_links. Thiếu dữ liệu để kết luận → KHÓA (dat = false) + mã lỗi + đường dẫn cần sửa + hướng dẫn phục hồi từ bản sao độc lập.
// KHÔNG trả / in giá trị tài chính hoặc khóa: mỗi lỗi chỉ có { ma, code, duongDan, huongDan }.
export const PHIEN_BAN_HO_TRO = ['2.3.5.2', '2.3.5.3'];
const CLI = 'node tai-chinh/xac-minh-bang-chung.mjs';
export const MA_LOI = {
  BC_KHONG_GIAI_MA: `Báo cáo tách không giải mã được (sai khóa hoặc tệp hỏng). Khôi phục khóa: node khoa-du-phong.mjs khoi-phuc …; hoặc chép báo cáo từ bản sao độc lập: ${CLI} khoi-phuc-tu-ban-sao --bao-cao <tệp> --thu-muc <bản sao>`,
  NK_HONG: `Nhật ký xử lý (.xu-ly.enc) hỏng / sai khóa. Chép lại từ bản sao độc lập: ${CLI} khoi-phuc-tu-ban-sao … (chỉ nhận bản sao có tiền tố trùng – không tự chọn khi lệch)`,
  DICH_CHUA_DOC: 'Chưa đọc được dữ liệu đích (rỗng) – không thể kết luận. Chạy lại trên project đích sau khôi phục Firestore.',
  TC_MAT: 'Giá trị đã chuyển KHÔNG còn ở tài liệu riêng đích. Khôi phục lại tài liệu đích từ bản sao lưu (khoi-phuc.mjs) hoặc chạy lại tach-tai-chinh.mjs tach --ghi trên đích cô lập.',
  TC_SAI_NOI_DUNG: 'Giá trị ở tài liệu riêng đích KHÁC báo cáo (băm). Không tự sửa: đối chiếu bản sao lưu gốc, lập quyết định 2 người rồi chạy lại.',
  CHO_XU_LY: 'Giá trị chưa được đề xuất / duyệt / áp dụng. node tai-chinh/doi-chieu-gia-tri.mjs de-xuat → duyet (BGĐ khác người đề xuất) → ap-dung.',
  LT_MAT: `Thiếu kho lưu trữ mã hóa <báo cáo>.luu-tru.enc. Chép từ bản sao độc lập: ${CLI} khoi-phuc-tu-ban-sao --bao-cao <tệp> --thu-muc <bản sao>`,
  LT_HONG: `Dòng kho lưu trữ hỏng (xác thực AES-GCM thất bại). Chép lại từ bản sao độc lập: ${CLI} khoi-phuc-tu-ban-sao …`,
  LT_THIEU_MUC: `Kho lưu trữ KHÔNG có mục của giá trị này. Chép từ bản sao độc lập; nếu bản sao cũng thiếu: đề xuất + duyệt lại từ báo cáo mã hóa (giá trị gốc còn trong báo cáo).`,
  LT_SAI_NOI_DUNG: 'Mục kho lưu trữ có nội dung / nguồn KHÁC báo cáo (băm). Không dùng: chép lại từ bản sao độc lập hoặc lưu trữ lại từ báo cáo mã hóa có phê duyệt.',
  LT_SAI_DINH_DANH: 'Mục kho lưu trữ thuộc BÁO CÁO KHÁC (định danh báo cáo không khớp). Kiểm đúng cặp tệp báo cáo / kho lưu trữ trong bản sao độc lập.',
  LT_SAI_PHIEN_BAN: `Mục kho lưu trữ có phiên bản định dạng không hỗ trợ (hỗ trợ: ${PHIEN_BAN_HO_TRO.join(', ')}). Dùng công cụ đúng phiên bản hoặc lưu trữ lại có phê duyệt.`,
  LT_TRUNG_KHAC: 'Kho lưu trữ có nhiều mục KHÁC NHAU cho cùng giá trị – không tự chọn. Lập quyết định 2 người.',
  CT_MAT: 'Không còn chứng từ gốc (dòng phiếu nhận / sổ giá) để tính lại giá trị. Khôi phục receipts/* từ bản sao lưu; nếu không còn: đề xuất lưu trữ (luu-tru) có phê duyệt.',
  CT_DOI_SO_TIEN: 'Chứng từ hiện hành có số tiền KHÁC giá trị gốc – không coi là bằng chứng. Đối chiếu bản sao lưu chứng từ; không tự sửa.',
  LK_GAY: 'Liên kết giữa tài liệu (doc_links) trỏ tới tài liệu không còn. Khôi phục tài liệu đích còn thiếu từ bản sao lưu.',
};
const L = (code, duongDan, ma = null, them = {}) => ({ ma, code, duongDan, huongDan: MA_LOI[code], ...them });
/** Tìm chứng từ hiện hành cho giá trị "tính lại": ưu tiên đường dẫn đã ghi khi đề xuất; trả { duongDan, gia } hoặc null. */
export function timChungTu(goc, D, ghiNhan) { const seg = goc.path.split('/'), v = typeof goc.giaTri === 'object' && goc.giaTri && 'price' in goc.giaTri ? goc.giaTri.price : goc.giaTri;
  const giaCua = p => { const d = D.get(p); if (!d) return undefined; if (p.startsWith('item_costs/')) return d.last !== undefined ? d.last : d.legacy ? d.legacy.last : undefined; return d.price; };
  if (ghiNhan && D.has(ghiNhan) && giaCua(ghiNhan) !== undefined) return { duongDan: ghiNhan, gia: giaCua(ghiNhan) };
  const dongs = [...D].filter(([p]) => /^receipts\/[^/]+\/lines\/[^/]+$/.test(p)); let ung = [];
  if (seg[0] === 'po_track' && seg[2] === 'lines') { const line = D.get(goc.path) || {}, po = seg[1]; ung = dongs.filter(([p, d]) => (D.get(p.split('/').slice(0, 2).join('/')) || {}).poId === po && (d.item || d.itemId) === line.item); }
  else if (seg[0] === 'catalog') { const ma = seg.length === 2 && !goc.truong.startsWith('items.') ? seg[1] : goc.truong.split('.')[1]; ung = dongs.filter(([, d]) => (d.item || d.itemId) === ma);
    if (!ung.length && D.has('item_costs/' + ma) && giaCua('item_costs/' + ma) !== undefined) return { duongDan: 'item_costs/' + ma, gia: giaCua('item_costs/' + ma) }; }
  if (!ung.length) return null; const khop = ung.find(([, d]) => d.price === v) || ung[0]; return { duongDan: khop[0], gia: khop[1].price }; }
export function xacMinhBangChung({ bcTep, mk, D, thamSo = {}, G }) { const loiChung = [], loi = [], canhBao = [], muc = [];
  const ket = () => { const dem = k => muc.filter(m => m.cach === k), ok = k => dem(k).filter(m => m.trangThaiXacMinh === 'DA_XAC_MINH').length;
    return { dat: !loiChung.length && !loi.length && muc.every(m => m.trangThaiDuyet === 'xong' && m.trangThaiXacMinh === 'DA_XAC_MINH'), loiChung, loi, canhBao, muc,
      tong: { chuyen: dem('chuyen-tu-dong').length + dem('chuyen').length, tinhLai: dem('tinh-lai').length, luuTru: dem('luu-tru').length, khongHopLe: dem('khong-hop-le').length, chuaXuLy: dem(null).length },
      daXacMinh: { chuyen: ok('chuyen-tu-dong') + ok('chuyen'), tinhLai: ok('tinh-lai'), luuTru: ok('luu-tru'), khongHopLe: ok('khong-hop-le') } }; };
  let bc, xl; try { bc = G.docBaoCao(bcTep, mk); } catch { loiChung.push(L('BC_KHONG_GIAI_MA', bcTep)); return ket(); }
  try { xl = G.docNhatKyXuLy(bcTep, mk); } catch { loiChung.push(L('NK_HONG', G.tepXuLy(bcTep))); return ket(); }
  D = D || new Map(); if (!D.size) loiChung.push(L('DICH_CHUA_DOC', '(Firestore đích)'));
  const P = G.phanLoai(bc, D, xl), lt = G.docLuuTru(bcTep, mk), id = G.idBaoCao(bc); for (const x of lt.loi) loi.push(L('LT_HONG', G.tepLuuTru(bcTep) + ':' + x.dong));
  const theoMa = new Map(); for (const r of xl) { if (!theoMa.has(r.ma)) theoMa.set(r.ma, []); theoMa.get(r.ma).push(r); }
  for (const x of P) { const m = { ma: x.ma, nhom: x.nhom, nguon: x.nguon, cach: null, trangThaiDuyet: ['xong', 'xong-co-quyet-dinh'].includes(x.trangThai) ? 'xong' : x.trangThai, trangThaiXacMinh: 'LOI' }; muc.push(m);
    const hong = (code, duongDan) => { m.trangThaiXacMinh = 'LOI'; m.code = code; loi.push(L(code, duongDan, x.ma)); };
    if (x.dich) { m.cach = 'chuyen-tu-dong'; m.trangThaiDuyet = 'xong'; const dp = x.dich.split('#')[0];
      if (x.trangThai === 'xong' || x.trangThai === 'xong-co-quyet-dinh') m.trangThaiXacMinh = 'DA_XAC_MINH'; else hong(D.has(dp) ? 'TC_SAI_NOI_DUNG' : 'TC_MAT', x.dich); continue; }
    const hs = [...(theoMa.get(x.ma) || [])].reverse(), dx = hs.find(r => r.hanhDong === 'de-xuat');
    if (m.trangThaiDuyet !== 'xong' || !dx) { m.cach = dx ? dx.cach : null; m.trangThaiXacMinh = 'CHUA_XU_LY'; m.code = 'CHO_XU_LY'; loi.push(L('CHO_XU_LY', x.nguon, x.ma, { trangThaiDuyet: m.trangThaiDuyet })); continue; }
    m.cach = dx.cach; const goc = bc.boKhoiDich.find(b => G.maCua(b) === x.ma);
    if (dx.cach === 'luu-tru') { if (!lt.coTep) { hong('LT_MAT', G.tepLuuTru(bcTep)); continue; }
      const E = lt.muc.filter(e => e.ma === x.ma); if (!E.length) { hong('LT_THIEU_MUC', G.tepLuuTru(bcTep) + '#' + x.ma); continue; }
      if (E.some(e => G.sha(e.giaTri) !== G.sha(E[0].giaTri))) { hong('LT_TRUNG_KHAC', G.tepLuuTru(bcTep) + '#' + x.ma); continue; }
      const e = E[0]; if (E.length > 1) canhBao.push({ ma: x.ma, code: 'LT_TRUNG', duongDan: G.tepLuuTru(bcTep), so: E.length });
      if (e.baoCao && e.baoCao !== id) { hong('LT_SAI_DINH_DANH', G.tepLuuTru(bcTep) + ':' + e.dong); continue; }
      if (!PHIEN_BAN_HO_TRO.includes(e.phienBan || '2.3.5.2')) { hong('LT_SAI_PHIEN_BAN', G.tepLuuTru(bcTep) + ':' + e.dong); continue; }
      if (e.nguon !== x.nguon || e.sha !== x.sha || G.sha(e.giaTri) !== x.sha || !goc || !G.bang(e.giaTri, goc.giaTri)) { hong('LT_SAI_NOI_DUNG', G.tepLuuTru(bcTep) + ':' + e.dong); continue; }
      if (!e.baoCao) canhBao.push({ ma: x.ma, code: 'LT_KHONG_DINH_DANH', duongDan: G.tepLuuTru(bcTep) + ':' + e.dong, ghiChu: 'mục định dạng 2.3.5.2 (không có định danh báo cáo) – đã kiểm nguồn + băm' });
      m.trangThaiXacMinh = 'DA_XAC_MINH'; continue; }
    if (dx.cach === 'tinh-lai') { const v = typeof goc.giaTri === 'object' && goc.giaTri && 'price' in goc.giaTri ? goc.giaTri.price : goc.giaTri, c = timChungTu(goc, D, dx.noiNhan);
      if (!c) { hong('CT_MAT', dx.noiNhan || x.nguon); continue; } if (c.gia !== v) { hong('CT_DOI_SO_TIEN', c.duongDan); continue; }
      m.tinhLaiTu = c.duongDan; m.trangThaiXacMinh = 'DA_XAC_MINH'; continue; }
    if (dx.cach === 'chuyen') { const [dp, tr] = String(dx.noiNhan).split('#'), k = (tr || '').replace(/^legacy\./, ''), d = D.get(dp);
      if (!d || !d.legacy || d.legacy[k] === undefined) { hong('TC_MAT', dx.noiNhan); continue; } if (!G.bang(d.legacy[k], goc.giaTri)) { hong('TC_SAI_NOI_DUNG', dx.noiNhan); continue; }
      m.trangThaiXacMinh = 'DA_XAC_MINH'; continue; }
    if (dx.cach === 'khong-hop-le') { m.trangThaiXacMinh = goc && goc.giaTri !== undefined ? 'DA_XAC_MINH' : 'LOI'; if (m.trangThaiXacMinh === 'LOI') hong('BC_KHONG_GIAI_MA', bcTep); else canhBao.push({ ma: x.ma, code: 'KHONG_HOP_LE', ghiChu: 'giá trị giữ trong báo cáo mã hóa theo quyết định BGĐ' }); continue; }
    hong('CHO_XU_LY', x.nguon); }
  // liên kết giữa tài liệu (doc_links): from / to phải còn ở đích
  if (D.size) for (const [p, d] of D) if (/^doc_links\/[^/]+$/.test(p)) for (const k of ['from', 'to']) if (d[k] && !D.has(d[k])) loi.push(L('LK_GAY', p + '#' + k + '→' + d[k]));
  if (thamSo.batBuoc) for (const [k, n] of Object.entries(thamSo.batBuoc)) { const r = ket(); if (r.tong[k] !== n) loi.push(L('CHO_XU_LY', `số giá trị ${k}: ${r.tong[k]} ≠ bắt buộc ${n}`)); }
  return ket(); }

/** Đọc TOÀN BỘ Firestore đích (mọi cấp, kể cả dưới cha ảo) – dữ liệu đủ để kết luận. */
export async function docToanBo(db) { const M = new Map(), q = [...await db.listCollections()]; let luot = 0;
  while (q.length) { const c = q.shift(); for (const ref of await c.listDocuments()) { const s = await ref.get(); luot++; if (s.exists) M.set(ref.path, s.data()); for (const cc of await ref.listCollections()) q.push(cc); } }
  return { D: M, luot }; }
export function inKetQua(x) { const dong = [`XÁC MINH BẰNG CHỨNG TÀI CHÍNH: ${x.dat ? 'ĐẠT' : 'KHÔNG ĐẠT – GIỮ BẢO TRÌ'}`,
    `  chuyển ${x.daXacMinh.chuyen}/${x.tong.chuyen} · tính lại theo chứng từ ${x.daXacMinh.tinhLai}/${x.tong.tinhLai} · lưu trữ ${x.daXacMinh.luuTru}/${x.tong.luuTru} · không hợp lệ (BGĐ) ${x.daXacMinh.khongHopLe}/${x.tong.khongHopLe} · chưa xử lý ${x.tong.chuaXuLy}`];
  const nhom = {}; for (const l of [...x.loiChung, ...x.loi]) (nhom[l.code] ||= []).push(l);
  for (const [c, ds] of Object.entries(nhom)) { dong.push(`  [${c}] ${ds.length} mục – vd ${ds.slice(0, 3).map(l => (l.ma ? l.ma + ' ' : '') + l.duongDan).join('; ')}`); dong.push('      → ' + ds[0].huongDan); }
  return dong.join('\n'); }
