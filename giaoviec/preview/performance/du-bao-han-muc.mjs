// DỰ BÁO HẠN MỨC FIRESTORE – GĐ 2.3.4 (thay mô hình 2.3.3: sửa lỗi dòng 19 "(ket_noi_lai_moi_phien - 1) * 0" làm kết nối lại luôn = 0).
// Spark miễn phí (đã kiểm nguồn chính thức 2026-12-28, xem gia-dinh-su-dung.json → nguon_han_muc): 50.000 đọc · 20.000 ghi · 20.000 xóa / ngày, 1 GiB, 10 GiB truyền / tháng.
// Mục tiêu nội bộ: ≤ 25.000 đọc / ngày Ở MỌI LOẠI NGÀY (kể cả ngày sao lưu). Tách 5 loại số liệu:
//   ĐO MÔ PHỎNG  – lượt đọc từng thao tác đo trên bản xem trước (ket-qua-do-tai.json, do-tai.py).
//   MÔ PHỎNG     – số do bộ thử sinh ra (sao lưu: manifest.reads; ảnh chụp danh mục: lam-moi-danh-muc).
//   DỰ BÁO       – số đo × GIẢ ĐỊNH (gia-dinh-su-dung.json).
//   CONSOLE THẬT – CHƯA CÓ (điền so-do-that.json từ Firebase Console khi chạy Staging).
//   CHƯA BIẾT    – liệt kê ở cuối báo cáo.
// 23 khoản chi phí; 5 loại ngày (thường, cao điểm, sao lưu toàn bộ, đối soát, kết nối lại hàng loạt) – KHÔNG chia bình quân bản sao lưu toàn bộ cho 7 ngày.
//   node du-bao-han-muc.mjs [ket-qua-do-tai.json] [--json du-bao.json] > du-bao.md
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
const argv = process.argv.slice(2), jsonOut = argv.includes('--json') ? argv[argv.indexOf('--json') + 1] : null;
const M = JSON.parse(readFileSync(argv.find(a => a.endsWith('.json') && a !== jsonOut) || 'ket-qua-do-tai.json', 'utf8')), G0 = JSON.parse(readFileSync('gia-dinh-su-dung.json', 'utf8'));
const Q = { r: G0.nguon_han_muc.doc_ngay, w: G0.nguon_han_muc.ghi_ngay, d: G0.nguon_han_muc.xoa_ngay }, TARGET = G0.muc_tieu_doc_ngay;
const ALT = { van_phong: ['u1', 'u7'], hien_truong: ['u3', 'u8'], kho: ['u9'] };
const step = (row, name) => (row.buoc.find(b => b.buoc.startsWith(name)) || { doc: 0 }).doc;
export function measured(scale) {
  const rows = M.ketQua.filter(r => r.quyMo === scale && r.buoc), pick = k => rows.find(r => ALT[k].includes(r.uid)) || rows[0];
  return Object.fromEntries(Object.keys(ALT).map(k => { const r = pick(k); return [k, { uid: r.uid, login: step(r, 'Đăng nhập'), more: step(r, 'Tải thêm'), search: step(r, 'Tìm máy chủ'), proj: step(r, 'Mở công trình'), kho: step(r, 'Mở Kho'), totalDocs: r.trangThai.docsTotal, items: r.trangThai.items }]; }));
}
/** Dự báo 1 ngày. day: 'thuong' | 'cao-diem' | 'sao-luu' | 'doi-soat' | 'ket-noi-lai'. Trả { r, w, d, parts{khoản: đọc}, gb }. */
export function forecast(n, scale, { saver = false, day = 'thuong', G = G0, splitFull = 1 } = {}) {
  const P = measured(scale), out = { r: 0, w: 0, d: 0, parts: {} }, add = (k, v) => { const x = Math.max(0, Math.round(v)); out.parts[k] = (out.parts[k] || 0) + x; out.r += x; };
  const peak = day === 'cao-diem' ? G.ngay_cao_diem : { phien: 1, ghi: 1, tim: 1 }, sv = saver ? G.tiet_kiem : { phien_bot: 0, tong_quan: 1, tim: 1, trang: 1 };
  const totalDocs = P.van_phong.totalDocs; let writes = 0, deletes = 0;
  for (const [k, share] of Object.entries(G.co_cau)) {
    const users = n * share, ses = Math.max(1, G.phien_moi_ngay[k] - sv.phien_bot) * peak.phien, m = P[k], ms = G.moi_phien;
    add('01 đăng nhập (listener đầu phiên)', users * ses * m.login);
    add('02 đăng nhập lại / phiên mới', 0);                                                   // đã gồm trong số phiên / ngày
    add('03 tải lại trang', users * ses * G.tai_lai_trang_moi_phien * m.login);
    add('04 nhiều tab', users * ses * G.tab_them_moi_phien * m.login);
    add('05 kết nối lại (mất mạng > 30 phút đọc lại toàn bộ listener)', users * ses * G.ket_noi_lai_moi_phien * G.ty_le_ket_noi_lai_doc_lai_toan_bo * m.login);
    add('06 cập nhật nhận qua listener', 0);                                                  // tính theo số ghi bên dưới
    add('07 công trình', users * ses * ms.mo_cong_trinh * m.proj);
    add('08 tổng quan (đếm máy chủ khi hết hạn bộ nhớ đệm)', users * ses * ms.tong_quan * ms.dem_may_chu_doc * sv.tong_quan);
    add('09 tìm kiếm máy chủ', users * ses * ms.tim_may_chu * m.search * sv.tim * peak.tim);
    add('10 phân trang (tải thêm)', users * ses * ms.tai_them * m.more * sv.trang);
    add('12 kho (ảnh chụp danh mục + phiếu)', users * ses * (ms.mo_kho[k] || 0) * m.kho);
    add('14 tài chính', users * ses * (ms.tai_chinh[k] || 0) * ms.doc_moi_lan_tai_chinh);
    writes += users * G.ghi_moi_nguoi[k] * peak.ghi;
  }
  const msgs = n * G.tin_nhan_moi_nguoi * peak.ghi; writes += msgs;
  add('11 tin nhắn (người đang mở phòng + chưa đọc)', msgs * (G.thanh_vien_moi_nhom_chat - 1) * G.ty_le_dang_mo_phong + msgs * 1);
  const kho = n * (G.co_cau.kho) * G.phieu_kho_moi_ngay_moi_nguoi_kho * peak.ghi;
  add('13 phiếu kho / tồn (listener người nghe)', kho * G.nguoi_nghe_phieu_kho);
  add('06 cập nhật nhận qua listener', writes * G.nguoi_nhan_cap_nhat_moi_ghi);
  add('15 đọc do Rules khi ghi (get / exists)', writes * G.doc_do_rules_moi_ghi);
  const rc = G.phieu_nhan_moi_ngay * peak.ghi * G.dong_moi_phieu;
  add('16 giao dịch nhận hàng + thử lại', rc * G.doc_moi_dong_giao_dich * (1 + G.ty_le_thu_lai_giao_dich));
  add('17 kiểm kết nối / đọc lại đầu phiếu', G.phieu_nhan_moi_ngay * peak.ghi * 2);
  deletes = n * G.xoa_moi_nguoi; writes += deletes;                                          // mỗi lệnh xóa ghi thêm 1 nhật ký xóa
  add('19 nhật ký xóa (Rules đọc khi xóa)', deletes * 3);
  // 20 sao lưu gia tăng (hằng ngày) + làm mới ảnh chụp danh mục gia tăng
  add('20 sao lưu gia tăng + làm mới danh mục', writes + deletes + G.sao_luu.nho_chep_du + G.danh_muc.lam_moi_gia_tang_doc);
  add('22 quản trị định kỳ (màn Tài nguyên, kiểm tra)', G.quan_tri_dinh_ky_doc_ngay);
  if (day === 'doi-soat') add('18 đối soát (D-01…D-11)', totalDocs * G.doi_soat.ty_le_tai_lieu_can_doc);
  if (day === 'sao-luu') { add('21 sao lưu TOÀN BỘ' + (splitFull > 1 ? ` (1/${splitFull} phần)` : ''), totalDocs / splitFull); if (G.danh_muc.dung_lai_hang_tuan) add('22 quản trị định kỳ (dựng lại danh mục)', P.van_phong.items / splitFull); }
  if (day === 'ket-noi-lai') add('05 kết nối lại hàng loạt (sự cố mạng)', n * G.ket_noi_lai_hang_loat.so_dot * Object.entries(G.co_cau).reduce((s, [k, sh]) => s + sh * P[k].login, 0));
  out.w = Math.round(writes + 2); out.d = Math.round(deletes);
  out.gb = { luuTru: +(totalDocs * G.kich_thuoc_tai_lieu_TB_byte / 2 ** 30).toFixed(3), truyenThang: +(out.r * 30 * G.kich_thuoc_tai_lieu_TB_byte / 2 ** 30).toFixed(2) };
  out.parts['23 ghi / xóa / lưu trữ / truyền (không phải lượt đọc)'] = 0;
  return out;
}
export const DAYS = ['thuong', 'cao-diem', 'sao-luu', 'doi-soat', 'ket-noi-lai'];
const DAYN = { thuong: 'ngày thường', 'cao-diem': 'cao điểm', 'sao-luu': 'ngày sao lưu toàn bộ', 'doi-soat': 'ngày đối soát', 'ket-noi-lai': 'kết nối lại hàng loạt' };
export function splitNeeded(n, scale, saver) { for (const k of [1, 2, 3, 4, 7]) if (forecast(n, scale, { saver, day: 'sao-luu', splitFull: k }).r <= TARGET) return k; return null; }
export function worst(n, scale, saver) { const k = splitNeeded(n, scale, saver) || 7; return DAYS.map(day => ({ day, ...forecast(n, scale, { saver, day, splitFull: day === 'sao-luu' ? k : 1 }) })).sort((a, b) => b.r - a.r)[0]; }
export function limit(scale, saver) { let best = 0; for (let n = 1; n <= 80; n++) { const w = worst(n, scale, saver); if (w.r <= TARGET && w.w <= Q.w * 0.5 && w.d <= Q.d * 0.5) best = n; else break; } return best; }
// ----- độ nhạy: tăng / giảm 50% từng giả định → thay đổi lượt đọc ngày xấu nhất (7 người, quy mô tối đa) -----
export function sensitivity(n = 7, scale = 'max') {
  const base = worst(n, scale, false).r, keys = [['phien_moi_ngay', 'Số phiên / người / ngày'], ['tai_lai_trang_moi_phien', 'Tải lại trang / phiên'], ['ty_le_ket_noi_lai_doc_lai_toan_bo', 'Tỷ lệ kết nối lại đọc lại toàn bộ'],
    ['tin_nhan_moi_nguoi', 'Tin nhắn / người / ngày'], ['ghi_moi_nguoi', 'Lượt ghi / người / ngày'], ['doc_do_rules_moi_ghi', 'Đọc do Rules / lượt ghi'], ['nguoi_nhan_cap_nhat_moi_ghi', 'Người nhận cập nhật / lượt ghi'], ['tab_them_moi_phien', 'Tab thêm / phiên']];
  const scaleObj = (v, f) => typeof v === 'number' ? v * f : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? x * f : x]));
  return keys.map(([k, nm]) => { const lo = { ...G0, [k]: scaleObj(G0[k], 0.5) }, hi = { ...G0, [k]: scaleObj(G0[k], 1.5) };
    const w = (G) => { const kk = (() => { for (const s of [1, 2, 3, 4, 7]) if (forecast(n, scale, { day: 'sao-luu', splitFull: s, G }).r <= TARGET) return s; return 7; })(); return Math.max(...DAYS.map(day => forecast(n, scale, { day, G, splitFull: day === 'sao-luu' ? kk : 1 }).r)); };
    return { gia_dinh: nm, khoa: k, giam50: w(lo) - base, tang50: w(hi) - base }; }).sort((a, b) => Math.abs(b.tang50) - Math.abs(a.tang50));
}
const fmt = v => Math.round(v).toLocaleString('vi-VN'), pct = (v, q) => Math.round(v / q * 100);
const verdict = r => r <= TARGET ? 'ĐẠT mục tiêu' : r <= Q.r * 0.8 ? 'Trong hạn mức, VƯỢT mục tiêu' : r <= Q.r ? 'SÁT hạn mức' : 'VƯỢT hạn mức miễn phí';
if (process.argv[1] && process.argv[1].endsWith('du-bao-han-muc.mjs')) {
  const SC = { demo: 'hiện tại (bản minh họa)', mid: '¼ quy mô tối đa', max: 'tối đa (~47.800 tài liệu trong bản xem trước)' }, J = { at: new Date().toISOString(), doTai: M.at, mucTieu: TARGET, hanMuc: Q, bang: [] };
  let md = `# Dự báo hạn mức Firestore – Spark miễn phí (GĐ 2.3.4)\n\n> **DỰ BÁO** = **SỐ ĐO MÔ PHỎNG** (${M.at}, bản xem trước) × **GIẢ ĐỊNH** (gia-dinh-su-dung.json). **CONSOLE THẬT: CHƯA CÓ.** Hạn mức chính thức đã kiểm 2026-12-28: ${fmt(Q.r)} đọc / ${fmt(Q.w)} ghi / ${fmt(Q.d)} xóa mỗi ngày, 1 GiB, 10 GiB truyền / tháng. Mục tiêu nội bộ ≤ ${fmt(TARGET)} đọc / ngày ở MỌI loại ngày.\n\n`;
  for (const scale of ['demo', 'mid', 'max']) { if (!M.ketQua.some(r => r.quyMo === scale && r.buoc)) continue;
    md += `## Quy mô dữ liệu: ${SC[scale]}\n\n| Người | Chế độ | Ngày thường | Cao điểm | Ngày sao lưu toàn bộ (chia phần) | Đối soát | Kết nối lại hàng loạt | Ngày xấu nhất | % hạn mức | Còn dư | Ghi / ngày | Xóa | Lưu trữ GiB | Truyền GiB / tháng | Kết luận |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
    for (const n of [5, 7, 10, 20, 30, 50]) for (const saver of [false, true]) { const k = splitNeeded(n, scale, saver), D = Object.fromEntries(DAYS.map(day => [day, forecast(n, scale, { saver, day, splitFull: day === 'sao-luu' ? (k || 7) : 1 })])), w = worst(n, scale, saver);
      J.bang.push({ scale, n, saver, chiaPhanSaoLuu: k, ngay: Object.fromEntries(DAYS.map(d => [d, D[d].r])), xauNhat: w.r, ghi: D['cao-diem'].w, xoa: D.thuong.d, gb: D.thuong.gb, ketLuan: verdict(w.r) });
      md += `| ${n} | ${saver ? 'tiết kiệm' : 'thường'} | ${fmt(D.thuong.r)} | ${fmt(D['cao-diem'].r)} | ${fmt(D['sao-luu'].r)} (${k ? k + ' phần' : '> 7 phần'}) | ${fmt(D['doi-soat'].r)} | ${fmt(D['ket-noi-lai'].r)} | ${fmt(w.r)} (${DAYN[w.day]}) | ${pct(w.r, Q.r)}% | ${fmt(Q.r - w.r)} | ${fmt(D['cao-diem'].w)} (${pct(D['cao-diem'].w, Q.w)}%) | ${fmt(D.thuong.d)} | ${D.thuong.gb.luuTru} | ${D.thuong.gb.truyenThang} | ${verdict(w.r)} |\n`; }
    md += `\nSố người tối đa khuyến nghị (mọi loại ngày ≤ ${fmt(TARGET)} đọc, ghi / xóa ≤ 50% hạn mức): **${limit(scale, false)} người** (chế độ thường) · **${limit(scale, true)} người** (tiết kiệm).\n\n`;
    const f7 = forecast(7, scale); md += `Cơ cấu 23 khoản – 7 người, ngày thường: ${Object.entries(f7.parts).sort((a, b) => a[0].localeCompare(b[0])).map(([k2, v]) => `${k2}: ${fmt(v)}`).join(' · ')}\n\n`; }
  const S = sensitivity(); J.doNhay = S;
  md += `## Độ nhạy (7 người, quy mô tối đa, ngày xấu nhất; mỗi giả định −50% / +50%)\n\n| Giả định | −50% | +50% |\n|---|---|---|\n${S.map(x => `| ${x.gia_dinh} | ${x.giam50 >= 0 ? '+' : ''}${fmt(x.giam50)} | +${fmt(x.tang50)} |`).join('\n')}\n\n`;
  md += `## Số đo thật (Firebase Console)\n\n${existsSync('so-do-that.json') ? '```json\n' + readFileSync('so-do-that.json', 'utf8') + '\n```' : 'CHƯA CÓ – điền so-do-that.json (ngày, đọc, ghi, xóa, dung lượng) từ Firebase Console › Firestore › Usage khi chạy Staging. Màn "Tài nguyên hệ thống" chỉ hiển thị ƯỚC TÍNH.'}\n\n`;
  md += `## Chưa biết (cần đo thật)\n\n- Hành vi kết nối lại thật trên mạng di động (tỷ lệ đọc lại toàn bộ listener) – đang giả định ${G0.ty_le_ket_noi_lai_doc_lai_toan_bo * 100}%.\n- Số lượt đọc thật do Rules (get / exists) cho từng loại ghi – đang giả định ${G0.doc_do_rules_moi_ghi} / lượt ghi.\n- Phân bố thật số phiên, tải lại trang, nhiều tab của 7 người ARCOTEK.\n- Kích thước tài liệu thật (truyền dữ liệu) – đang dùng ${G0.kich_thuoc_tai_lieu_TB_byte} byte / tài liệu (bản xem trước).\n- Số tài liệu thật của dữ liệu ARCOTEK (bản xem trước tối đa ≈ ${fmt(measured('max').van_phong.totalDocs)} tài liệu).\n`;
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify(J, null, 1));
  console.log(md);
}
