// DỰ BÁO VẬN HÀNH MIỄN PHÍ CHO 7 NHÂN SỰ – GĐ 2.3.4.3 (quy mô A / B / C theo yêu cầu chủ doanh nghiệp).
// Hạn mức chính thức Firestore Standard (kiểm 31/12/2026, firebase.google.com/docs/firestore/quotas + cloud.google.com/firestore/pricing):
//   50.000 đọc · 20.000 ghi · 20.000 xóa / ngày · 1 GiB lưu trữ · 10 GiB truyền ra / tháng · đặt lại ~0 giờ Thái Bình Dương · 1 CSDL miễn phí / project.
//   Liệt kê collection (ListCollectionIds) = 1 lượt / yêu cầu; truy vấn rỗng = 1 lượt; count() = 1 lượt / 1.000 mục chỉ mục.
// NGUỒN SỐ LIỆU (ghi ở từng dòng): [TGL] đọc nghiệp vụ đo bằng trình duyệt giả lập 2.3.4.2 (app.js 2.3.4.3 KHÔNG đổi phần đọc nghiệp vụ) – nội suy theo số công việc;
//   [TT] chi phí sao lưu / kiểm kê / gia tăng TÍNH từ thuật toán 2.3.4.3 (đã kiểm bằng bộ thử mô phỏng: kiểm kê ≈ 2 lượt / tài liệu, chu kỳ ≈ 1,03 lượt / tài liệu);
//   [UT] ước tính số tài liệu / dung lượng theo giả định bên dưới. CHƯA CÓ số đo Emulator hay Staging, CHƯA CÓ số thật Firebase Console.
//   node du-bao-2343.mjs [--json du-bao-2343.json] > du-bao-2343.md
import { readFileSync, writeFileSync } from 'node:fs';
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
const OLD = JSON.parse(readFileSync(new URL('./du-bao-2342.json', import.meta.url), 'utf8'));
const Q = { r: 50000, w: 20000, d: 20000, luuGiB: 1, truyenGiBThang: 10 };
const MT = { thuong: { r: 15000, w: 4000, d: 500 }, caoDiem: { r: 25000, w: 8000, d: 1000 }, saoLuu: { r: 35000, w: 8000, d: 1000 } };
// ---------- GIẢ ĐỊNH (sửa theo thực tế ARCOTEK) ----------
const GD = { taiLieuMoiCongTrinh: 24 /* 1 dự toán + 3 điều chỉnh + 20 bút toán chi phí */, dongMoiChungTu: 4, phieuKhoMoiChungTu: 1.5, giaVatTu: 1, khac: 200, nhatKyXoaPct: 0.05,
  kbMoiTaiLieu: 1.26, heSoChiMucLuuTru: 2.0 /* metadata + chỉ mục ≈ ×2 – ƯỚC TÍNH, xem Console Usage → Storage */, kbMoiLuotDocTruyen: 1.26,
  gtDonVi: 32 /* đơn vị gia tăng: 1 truy vấn rỗng tối thiểu / đơn vị */, gtChepDuNho: 120 /* collection gốc nhỏ chép đủ mỗi lần */, gtTyLeDoi: 1.0 /* tài liệu đổi / ngày ≈ số lệnh ghi */,
  chuKyHeSo: 1.03, kiemKeHeSo: 2.0, duPhongNghiepVu: 3000 /* lượt giữ lại cho nhân viên ngày sao lưu */ };
const QM = { A: { ten: 'A – hiện tại', ct: 30, viec: 500, vt: 500, chungTu: 1000, tin: 5000, gan: ['A', 'B', (500 - 300) / 2200] },
  B: { ten: 'B – sau một thời gian', ct: 100, viec: 5000, vt: 1000, chungTu: 5000, tin: 30000, gan: 'C' },
  C: { ten: 'C – tích lũy dài hạn', ct: 500, viec: 20000, vt: 2000, chungTu: 20000, tin: 100000, gan: 'E' } };
const N = q => { const s = QM[q]; const base = s.ct * GD.taiLieuMoiCongTrinh + s.viec + s.vt * (1 + GD.giaVatTu) + s.chungTu * (1 + GD.dongMoiChungTu + GD.phieuKhoMoiChungTu) + s.tin + 7 * 2 + GD.khac; return Math.round(base * (1 + GD.nhatKyXoaPct)); };
const old = (sc, t) => OLD.ketQua.find(r => r.quyMo === sc && r.nguoi === 7 && r.tinhHuong === t);
const nghiepVu = (q, t) => { const g = QM[q].gan, f = r => ({ r: r.doc - r.saoLuu - r.doiSoat, w: r.ghi, d: r.xoa });
  if (typeof g === 'string') return { ...f(old(g, t)), nguon: 'TGL' }; const a = f(old(g[0], t)), b = f(old(g[1], t)); return { r: Math.round(a.r + (b.r - a.r) * g[2]), w: Math.round(a.w + (b.w - a.w) * g[2]), d: a.d, nguon: 'TGL nội suy' }; };
const TH = [ ['N1', 'Ngày làm việc bình thường', 'T01', 'thuong', 0], ['N2', 'Ngày cao điểm', 'T02', 'caoDiem', 0], ['N3', 'Ngày nhập xuất kho nhiều', 'T10', 'caoDiem', 0],
  ['N4', 'Ngày chốt công nợ (đối soát)', 'T04', 'caoDiem', 'doiSoat'], ['N5', 'Ngày lập / điều chỉnh dự toán', 'T02', 'caoDiem', 0], ['N6', 'Ngày sao lưu gia tăng', 'T01', 'saoLuu', 'gt'],
  ['N7', 'Ngày sao lưu toàn bộ (phần chu kỳ trong ngày)', 'T01', 'saoLuu', 'full'], ['N8', 'Ngày quét cấu trúc / kiểm kê (phần trong ngày)', 'T01', 'saoLuu', 'kk'],
  ['N9', 'Mất kết nối và đăng nhập lại (2 đợt toàn công ty)', 'T12', 'caoDiem', 0], ['N10', '7 người đăng nhập cùng lúc (2 lần / ngày)', 'T08', 'thuong', 0],
  ['N11', '7 người mở Dashboard cùng lúc', 'T01', 'thuong', 0], ['N12', '7 người cùng nhắn tin và cập nhật công việc', 'T02', 'caoDiem', 0] ];
const ra = [], lich = [];
for (const q of Object.keys(QM)) { const n = N(q), luu = n * GD.kbMoiTaiLieu * GD.heSoChiMucLuuTru / 2 ** 20;
  const nv1 = nghiepVu(q, 'T01'), conNgay = Math.max(0, MT.saoLuu.r - nv1.r - GD.duPhongNghiepVu);   // ngân sách sao lưu / ngày để tổng ngày ≤ 35.000
  const gt = GD.gtDonVi + GD.gtChepDuNho + Math.round(nv1.w * GD.gtTyLeDoi), full = Math.round(n * GD.chuKyHeSo), kk = Math.round(n * GD.kiemKeHeSo);
  const ngayFull = conNgay > gt ? Math.ceil(full / (conNgay - gt)) : Infinity, ngayKK = conNgay > gt ? Math.ceil(kk / (conNgay - gt)) : Infinity, chuKyNgay = ngayFull + ngayKK;
  const rpoXacMinhNgay = chuKyNgay === Infinity ? Infinity : 7 * Math.ceil(chuKyNgay / 7) + chuKyNgay;   // điểm xác minh = mốc chu kỳ, có sau khi chu kỳ + kiểm kê xong
  const kkHangNgay = nv1.r + gt + kk;   // nếu muốn MỖI NGÀY có điểm đã xác minh (RPO ≤ 24 giờ đã xác minh)
  lich.push({ quyMo: q, ten: QM[q].ten, taiLieu: n, luuGiB: +luu.toFixed(3), nganSachSaoLuuNgay: conNgay, gtMoiNgay: gt, chuKyToanBo: full, kiemKe: kk, ngayChuKy: ngayFull, ngayKiemKe: ngayKK, rpoXacMinhNgay, kkHangNgay,
    rpoDuLieuGio: 24, ketLuan: chuKyNgay <= 7 ? 'Chu kỳ toàn bộ + kiểm kê HẰNG TUẦN vừa ngân sách miễn phí' : chuKyNgay === Infinity || chuKyNgay > 30 ? `KHÔNG KHẢ THI trên gói miễn phí (chu kỳ + kiểm kê cần ${chuKyNgay === Infinity ? '∞' : chuKyNgay} ngày)` : `Chu kỳ + kiểm kê cần ${chuKyNgay} ngày → làm 2 tuần / lần hoặc thưa hơn` });
  for (const [ma, ten, t, loai, sl] of TH) { const nv = nghiepVu(q, t), od = old(typeof QM[q].gan === 'string' ? QM[q].gan : QM[q].gan[1], t);
    let r = nv.r + (sl === 'doiSoat' ? od.doiSoat : 0), them = sl === 'doiSoat' ? 'đối soát ' + od.doiSoat + ' (TGL)' : '';
    if (sl === 'gt') { r += gt; them = `gia tăng ${gt}`; } if (sl === 'full') { r += Math.min(conNgay, full + gt); them = `chu kỳ ${Math.min(conNgay - gt, full)} + gia tăng ${gt}`; } if (sl === 'kk') { r += Math.min(conNgay, kk + gt); them = `kiểm kê ${Math.min(conNgay - gt, kk)} + gia tăng ${gt}`; }
    const mt = MT[loai], pct = Math.round(r / Q.r * 100), duPhong = Q.r - r, dat = r <= mt.r && nv.w <= mt.w && nv.d <= mt.d && luu <= 0.7, truyen = r * GD.kbMoiLuotDocTruyen * 30 / 2 ** 20;
    ra.push({ quyMo: q, ma, tinhHuong: ten, doc: r, ghi: nv.w, xoa: nv.d, luuGiB: +luu.toFixed(3), truyenGiBThang: +truyen.toFixed(2), pctDoc: pct, duPhong, mucTieu: mt.r, ketLuan: r > Q.r ? 'VƯỢT HẠN MỨC MIỄN PHÍ' : dat ? 'ĐẠT mục tiêu' : 'KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức)', nguon: nv.nguon + (them ? ' + TT (' + them + ')' : ''), }); } }
const f = x => x === Infinity ? '∞' : x.toLocaleString('vi-VN');
let md = `# Dự báo vận hành miễn phí cho 7 nhân sự – GĐ 2.3.4.3\n\nHạn mức chính thức (kiểm 31/12/2026): 50.000 đọc · 20.000 ghi · 20.000 xóa / ngày · 1 GiB · 10 GiB truyền ra / tháng. Mục tiêu nội bộ: bình thường ≤ 15.000 đọc / 4.000 ghi / 500 xóa; cao điểm ≤ 25.000 / 8.000 / 1.000; ngày sao lưu ≤ 35.000 đọc (gồm nghiệp vụ).\n\n**Tất cả là DỰ BÁO**: đọc nghiệp vụ = số đo trình duyệt giả lập 2.3.4.2 (TGL, nội suy theo số công việc); sao lưu = tính từ thuật toán 2.3.4.3 (TT); số tài liệu / dung lượng = ước tính (UT). Chưa có số Emulator, Staging hay Firebase Console.\n\n## Số tài liệu ước tính\n\n| Quy mô | Công trình | Công việc | Mã vật tư | Chứng từ | Tin nhắn | Tài liệu Firestore (UT) | Dung lượng (UT, gồm chỉ mục ×${GD.heSoChiMucLuuTru}) |\n|---|---:|---:|---:|---:|---:|---:|---:|\n`;
for (const q of Object.keys(QM)) { const s = QM[q], l = lich.find(x => x.quyMo === q); md += `| ${s.ten} | ${f(s.ct)} | ${f(s.viec)} | ${f(s.vt)} | ${f(s.chungTu)} | ${f(s.tin)} | ${f(l.taiLieu)} | ${l.luuGiB} GiB (${Math.round(l.luuGiB * 100)}%) |\n`; }
md += `\n## Bảng tình huống (7 người)\n\n| Quy mô | Tình huống | Lượt đọc | Lượt ghi | Lượt xóa | Dung lượng | Tỷ lệ hạn mức đọc | Dự phòng đọc | Kết luận | Nguồn |\n|---|---|---:|---:|---:|---:|---:|---:|---|---|\n`;
for (const r of ra) md += `| ${r.quyMo} | ${r.ma} ${r.tinhHuong} | ${f(r.doc)} | ${f(r.ghi)} | ${f(r.xoa)} | ${r.luuGiB} GiB | ${r.pctDoc}% | ${f(r.duPhong)} | ${r.ketLuan} | ${r.nguon} |\n`;
md += `\n## Lịch sao lưu khả thi và RPO\n\n| Quy mô | Ngân sách sao lưu / ngày (để tổng ≤ 35.000) | Gia tăng / ngày | Chu kỳ toàn bộ | Kiểm kê (≈ 2 lượt / tài liệu) | Ngày cho chu kỳ | Ngày cho kiểm kê | RPO dữ liệu | RPO đã xác minh đầy đủ (tối đa) | Nếu kiểm kê HẰNG NGÀY | Kết luận |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|\n`;
for (const l of lich) md += `| ${l.ten} | ${f(l.nganSachSaoLuuNgay)} | ${f(l.gtMoiNgay)} | ${f(l.chuKyToanBo)} | ${f(l.kiemKe)} | ${f(l.ngayChuKy)} | ${f(l.ngayKiemKe)} | ≤ 24 giờ (bản gia tăng, CHƯA xác minh theo đường dẫn) | ${l.rpoXacMinhNgay === Infinity ? '∞' : '~' + l.rpoXacMinhNgay + ' ngày'} | ${f(l.kkHangNgay)} đọc / ngày (${Math.round(l.kkHangNgay / Q.r * 100)}% hạn mức) | ${l.ketLuan} |\n`;
md += `\n### Giải thích trung thực\n\n- **RPO ≤ 24 giờ ĐÃ XÁC MINH đầy đủ** cần kiểm kê cây toàn bộ (≈ 2 lượt / tài liệu) mỗi ngày. Ở quy mô A đã là ${f(lich[0].kkHangNgay)} đọc / ngày (> mục tiêu 35.000); B, C vượt hạn mức miễn phí. Vì vậy trên gói miễn phí: **RPO dữ liệu ≤ 24 giờ** (bản gia tăng hằng ngày, đã kiểm SHA-256 và chuỗi – lớp 2) nhưng **RPO đã xác minh đầy đủ (lớp 1 + 3, gồm cha ảo)** là theo chu kỳ toàn bộ + kiểm kê (bảng trên). Khi khôi phục từ điểm gia tăng chưa kiểm kê, công cụ yêu cầu xác nhận riêng và ghi rõ là chưa xác minh.\n- **Quy mô B**: chu kỳ + kiểm kê không vừa 1 tuần → làm 2 tuần / lần; hoặc giảm tài liệu sống: gom tin nhắn cũ theo tháng (cần chủ doanh nghiệp duyệt), lưu trữ công trình đã hoàn thành.\n- **Quy mô C**: vượt khả năng miễn phí cho sao lưu xác minh đầy đủ (chu kỳ + kiểm kê > 1 tháng) và dung lượng gần ${Math.round(lich[2].luuGiB * 100)}% hạn mức 1 GiB. Cần quyết định của chủ doanh nghiệp (xem 07-FREE-TIER-7-USERS mục Phương án).\n- Ghi và xóa ở mọi quy mô thấp xa hạn mức (dưới 1.000 ghi / ngày theo mô hình vai trò).\n- Diễn tập khôi phục vào **Staging (Spark)** cũng bị giới hạn 20.000 ghi / ngày ở project Staging: quy mô B (~${f(lich[1].taiLieu)} tài liệu) cần nhiều ngày → diễn tập đầy đủ nên làm trên **Emulator** (không giới hạn, miễn phí), Staging chỉ diễn tập một phần.\n`;
console.log(md); if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ at: new Date().toISOString(), hanMuc: Q, mucTieu: MT, giaDinh: GD, quyMo: QM, ketQua: ra, lichSaoLuu: lich }, null, 1));
