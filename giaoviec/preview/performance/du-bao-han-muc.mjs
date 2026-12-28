// DỰ BÁO HẠN MỨC FIRESTORE (GĐ 2.3.3) cho 5 / 7 / 10 / 20 / 30 / 50 người – Spark miễn phí: 50.000 đọc · 20.000 ghi / ngày.
// Mục tiêu nội bộ: < 25.000 đọc, < 10.000 ghi / ngày (dự phòng ≥ 30% hạn mức). Ba loại số liệu tách riêng:
//   • SỐ ĐO MÔ PHỎNG: lượt đọc từng thao tác đo trên bản xem trước (ket-qua-do-tai.json, do do-tai.py tạo).
//   • DỰ BÁO: nhân số đo với giả định mức dùng (gia-dinh-su-dung.json) + đọc do Rules, cập nhật nhận về, kết nối lại, sao lưu, đối soát.
//   • SỐ ĐO THẬT: chưa có – điền từ Firebase Console (Firestore › Usage) vào so-do-that.json khi chạy Staging / sản xuất.
//   node du-bao-han-muc.mjs [ket-qua-do-tai.json] > du-bao.md
import { readFileSync, existsSync } from 'node:fs';
const M = JSON.parse(readFileSync(process.argv[2] || 'ket-qua-do-tai.json', 'utf8')), G = JSON.parse(readFileSync('gia-dinh-su-dung.json', 'utf8'));
const QUOTA = { r: 50000, w: 20000 }, TARGET = { r: 25000, w: 10000 };
const ROLE = { van_phong: 'u1', hien_truong: 'u3', kho: 'u9' }, ALT = { van_phong: ['u7', 'u1'], hien_truong: ['u3', 'u8'], kho: ['u9'] };
const step = (row, name) => (row.buoc.find(b => b.buoc.startsWith(name)) || { doc: 0 }).doc;
function perScale(scale) {
  const rows = M.ketQua.filter(r => r.quyMo === scale && r.buoc), pick = k => rows.find(r => ALT[k].includes(r.uid)) || rows[0];
  return Object.fromEntries(Object.keys(ROLE).map(k => { const r = pick(k); return [k, { login: step(r, 'Đăng nhập'), dash: step(r, 'Tổng quan'), more: step(r, 'Tải thêm'), search: step(r, 'Tìm máy chủ'), proj: step(r, 'Mở công trình'), kho: step(r, 'Mở Kho'), totalDocs: r.trangThai.docsTotal }]; }));
}
function forecast(n, scale, saver = false) {
  const P = perScale(scale), out = { r: 0, w: 0, parts: {} }, add = (k, v) => { out.parts[k] = (out.parts[k] || 0) + Math.round(v); out.r += Math.round(v); };
  for (const [k, share] of Object.entries(G.co_cau)) { const users = n * share, ses = saver ? Math.max(1, G.phien_moi_ngay[k] - 1) : G.phien_moi_ngay[k], m = P[k], ms = G.moi_phien;
    add('đăng nhập + listener (mỗi phiên)', users * ses * (m.login + (G.ket_noi_lai_moi_phien - 1) * 0));
    add('tổng quan / đếm máy chủ', users * ses * ms.tong_quan * Math.max(m.dash, 3) * (saver ? 0.3 : 1));
    add('tải thêm / tìm kiếm', users * ses * (ms.tai_them * m.more + ms.tim_may_chu * m.search * (saver ? 0.5 : 1)));
    add('mở công trình', users * ses * ms.mo_cong_trinh * m.proj);
    add('mở kho (danh mục + phiếu)', users * ses * (ms.mo_kho[k] || 0) * m.kho);
    const w = users * G.ghi_moi_nguoi[k]; out.w += Math.round(w);
    add('đọc do Rules khi ghi (get / exists)', w * G.doc_do_rules_moi_ghi);
    add('cập nhật nhận về qua listener', w * G.nguoi_nhan_cap_nhat_moi_ghi); }
  const msgs = n * G.tin_nhan_moi_nguoi; out.w += msgs; add('tin nhắn (người nhận đang mở phòng)', msgs * (G.thanh_vien_moi_nhom_chat - 1));
  const totalDocs = P.van_phong.totalDocs, incr = out.w + Math.min(3000, totalDocs * 0.05); add('sao lưu gia tăng hằng ngày', incr);
  add(`sao lưu toàn bộ chia ${G.sao_luu.toan_bo_chia_phan} phần`, totalDocs / G.sao_luu.toan_bo_chia_phan); out.w += 1;
  add('đối soát theo yêu cầu (bình quân ngày)', (G.doi_soat_moi_tuan / 7) * Math.min(totalDocs, 20000) * 0.5);
  return out;
}
const pct = (v, q) => Math.round(v / q * 100);
const verdict = f => f.r <= TARGET.r && f.w <= TARGET.w ? 'ĐẠT mục tiêu' : f.r <= QUOTA.r * 0.7 && f.w <= QUOTA.w * 0.7 ? 'Trong hạn mức, VƯỢT mục tiêu nội bộ' : f.r <= QUOTA.r && f.w <= QUOTA.w ? 'SÁT hạn mức (< 30% dự phòng)' : 'VƯỢT hạn mức miễn phí';
let md = `# Dự báo hạn mức Firestore – Spark miễn phí (GĐ 2.3.3)\n\n> Nguồn: **số đo mô phỏng** ${M.at} (bản xem trước) × **giả định** gia-dinh-su-dung.json. Không phải số đo thật – đối chiếu Firebase Console khi chạy Staging.\n\n`;
for (const scale of ['demo', 'mid', 'max']) { if (!M.ketQua.some(r => r.quyMo === scale && r.buoc)) continue;
  md += `## Quy mô dữ liệu: ${scale === 'demo' ? 'hiện tại (bản minh họa)' : scale === 'mid' ? '¼ quy mô tối đa' : 'tối đa (20.000 việc, 500 CT, 5.000 chứng từ, 2.000 mã, 50.000 tin nhắn, 10.000 phiếu kho)'}\n\n| Người dùng | Đọc / ngày | % hạn mức | Ghi / ngày | % hạn mức | Kết luận | Tiết kiệm: đọc |\n|---:|---:|---:|---:|---:|---|---:|\n`;
  for (const n of [5, 7, 10, 20, 30, 50]) { const f = forecast(n, scale), s = forecast(n, scale, true);
    md += `| ${n} | ${f.r.toLocaleString('vi-VN')} | ${pct(f.r, QUOTA.r)}% | ${f.w.toLocaleString('vi-VN')} | ${pct(f.w, QUOTA.w)}% | ${verdict(f)} | ${s.r.toLocaleString('vi-VN')} (${pct(s.r, QUOTA.r)}%) |\n`; }
  const f7 = forecast(7, scale); md += `\nCơ cấu lượt đọc (7 người): ${Object.entries(f7.parts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toLocaleString('vi-VN')}`).join(' · ')}\n\n`; }
md += `## Số đo thật\n\n${existsSync('so-do-that.json') ? '```json\n' + readFileSync('so-do-that.json', 'utf8') + '\n```' : 'CHƯA CÓ – điền so-do-that.json từ Firebase Console (ngày, đọc, ghi, xóa, dung lượng) khi chạy Staging.'}\n`;
console.log(md);
