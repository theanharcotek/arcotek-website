// DỰ BÁO HẠN MỨC GĐ 2.3.5.4 (mô hình vận hành 2.3.5.3 + mô hình KHÔI PHỤC mới theo đúng mã đã triển khai: ngân sách ghi/đọc/xóa thật, tiếp tục từ khóa, đối soát theo lô, vá chuỗi) – 7 nhân sự, Firebase Spark, theo NGÀY HẠN MỨC Pacific (15:00 → 15:00 giờ VN). DỰ BÁO – KHÔNG phải số đo Console; KHÔNG cam kết 0 đồng.
// Mở rộng 2.3.5.2: (1) 1 năm / 3 năm / 5 năm với GIẢ ĐỊNH TĂNG TRƯỞNG ghi rõ (2 kịch bản); (2) đủ 5 đại lượng: đọc, ghi, xóa, dung lượng, truyền ra;
// (3) xác minh gia tăng ĐÃ LẬP LỊCH thật (sao-luu.mjs --kieu xac-minh-gia-tang trong việc hang-ngay của Backup Manager) – mô hình dùng đúng các bước đó;
// (4) ngày khôi phục: đọc + ghi + xóa + ghi lại nghiệp vụ sau sự cố + xác minh bằng chứng tài chính (đọc toàn bộ đích) + chia lô theo hạn mức còn lại, checkpoint;
// (5) lưu trữ dài hạn (đóng băng công trình đã xong) làm biến thể.
//   node du-bao-2354.mjs [--json du-bao-2354.json] [--mo-phong va-chuoi.json] > du-bao-2354.md
import { readFileSync, writeFileSync } from 'node:fs';
const OLD = JSON.parse(readFileSync(new URL('./du-bao-2343.json', import.meta.url), 'utf8')), jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
const HM = { doc: 50000, ghi: 20000, xoa: 20000, luuTruGiB: 1, truyenRaGiBThang: 10 }, MT = { thuong: 25000, cao: 35000, duPhong: 0.30 }, CHUA = 2000;
const k = (q, m) => OLD.ketQua.find(r => r.quyMo === q && r.ma === m);
// ---- GIẢ ĐỊNH (ghi rõ – sửa theo thực tế rồi chạy lại) ----
const GD = {
  taiLieuHienTai: 14631,                      // quy mô A (GĐ 2.3.4 – 30 công trình, 500 việc, 500 vật tư, 1.000 chứng từ, 5.000 tin nhắn)
  tangOnDinh: 61089,                          // tài liệu / năm, tuyến tính: A → B (75.720) sau 1 năm (≈ 35 công trình / năm, 2.500 việc, 2.500 chứng từ, 15.000 tin nhắn)
  tangManh: [61089, 101903],                  // năm 1 như ổn định; từ năm 2: +101.903 / năm (đạt C = 279.525 sau 3 năm như giả định dài hạn GĐ 2.3.4)
  kbTaiLieu: 2.5,                             // KB / tài liệu KỂ CẢ chỉ mục (Firestore tính dung lượng gồm chỉ mục) [UT]
  kbMoiLuotDoc: 1.5,                          // KB truyền ra / lượt đọc (tài liệu + phần đầu giao thức) [UT]
  xoaMoiNguoiNgay: 0.3, nguoi: 7,             // xóa nghiệp vụ (+ 1 tombstone / lần xóa)
  ghiSaoLuuDem: 6,                            // ghi hệ thống mỗi đêm (system/sao_luu, khóa, mốc) [UT]
  rulesDoc: 0.10, rulesGhi: 2, vongDangNhap: 2.5, sang: 0.75, cnNghi: 0.3, t7: 0.5, nhom: 35, xoayDem: 14, chuKyF: 7,
  ghiLaiSauSuCo: 1,                           // số ngày nghiệp vụ phải nhập lại sau sự cố (giao dịch sau mốc RPO ≤ 24 giờ)
};
GD.dangNhapVong = Math.round((k('A', 'N10').doc - k('A', 'N1').doc) / 2);
// nghiệp vụ theo quy mô: nội suy tuyến tính theo số tài liệu giữa A, B, C (ngoại suy tuyến tính sau C) – màn hình danh sách đọc theo dữ liệu tích lũy
const MOC = ['A', 'B', 'C'].map(q => ({ n: OLD.lichSaoLuu.find(x => x.quyMo === q).taiLieu, nv: k(q, 'N1').doc, nvCao: k(q, 'N2').doc, ghi: k(q, 'N1').ghi, ghiCao: k(q, 'N2').ghi }));
const noiSuy = (n, f) => { const [a, b] = n <= MOC[1].n ? [MOC[0], MOC[1]] : [MOC[1], MOC[2]]; return Math.round(a[f] + (b[f] - a[f]) * (n - a.n) / (b.n - a.n)); };
const nam = (y, manh) => y === 0 ? GD.taiLieuHienTai : manh ? GD.taiLieuHienTai + GD.tangManh[0] + GD.tangManh[1] * Math.max(0, y - 1) : GD.taiLieuHienTai + GD.tangOnDinh * y;
function quyMo(ten, n, { hoatDong = n, go = false } = {}) { return { ten, n, hoatDong, go, gt: 538, full: Math.round(hoatDong * 1.03), nv: noiSuy(hoatDong, 'nv'), nvCao: noiSuy(hoatDong, 'nvCao'), ghi: noiSuy(hoatDong, 'ghi'), ghiCao: noiSuy(hoatDong, 'ghiCao') }; }
const QM = []; for (const [y, manh] of [[0, false], [1, false], [3, false], [5, false], [3, true], [5, true]]) { const n = nam(y, manh), nhan = y === 0 ? 'Hiện tại' : `${y} năm ${manh ? '(tăng mạnh)' : '(ổn định)'}`;
  if (!QM.some(q => q.n === n && q.ten.startsWith(nhan))) QM.push(quyMo(nhan, n));
  if (y >= 3) { QM.push(quyMo(nhan + ' + đóng băng', n, { hoatDong: Math.min(n, 75720) })); QM.push(quyMo(nhan + ' + đóng băng & gỡ khỏi Firestore', n, { hoatDong: Math.min(n, 75720), go: true })); } }   // đóng băng công trình đã hoàn thành: giữ dữ liệu HOẠT ĐỘNG ≤ quy mô B [UT]
const THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
function moPhong(s, { cnLam = false, caoDiem = [], F = GD.chuKyF, X = GD.xoayDem } = {}) { const H = GD, nvN = t => t === 0 ? (cnLam ? s.nv : s.nv * H.cnNghi) : t === 6 ? s.nv * H.t7 : caoDiem.includes(t) ? s.nvCao : s.nv, ghiN = t => t === 0 ? (cnLam ? s.ghi : s.ghi * H.cnNghi) : caoDiem.includes(t) ? s.ghiCao : s.ghi;
  const dem = Math.max(1, H.nhom + Math.ceil(s.hoatDong / 1000)), lat = Math.ceil(s.hoatDong / X), out = []; let fullCon = 0, xoayCon = s.hoatDong, lanFull = null, lanXoay = null; const ckFull = [], ckXoay = [];
  for (let d = 1; d <= 112; d++) { const t = d % 7, tr = (d - 1) % 7, nv = Math.round(H.sang * nvN(t) + (1 - H.sang) * nvN(tr)), ghi = Math.round(H.sang * ghiN(t) + (1 - H.sang) * ghiN(tr));
    const rules = Math.round(nv * H.rulesDoc + ghi * H.rulesGhi), dn = Math.round(H.dangNhapVong * H.vongDangNhap), co = nv + rules + dn, laCao = caoDiem.includes(t) || caoDiem.includes(tr);
    const tran = (laCao ? MT.cao : MT.thuong) - CHUA; let con = Math.max(0, tran - co); const v = {}, lam = (ten, can) => { const x = Math.min(can, con); con -= x; if (x) v[ten] = x; return x; };
    lam('giaTang', s.gt); lam('xacMinhPhanDoi+dem', ghi + dem);
    if (tr === 6 && ((F !== Infinity && d % F === 0) || d === 7)) fullCon = fullCon || s.full;
    if (fullCon) { fullCon -= lam('toanBo', fullCon); if (!fullCon) { if (lanFull) ckFull.push(d - lanFull); lanFull = d; } }
    const x = lam('xoay', Math.min(xoayCon, lat)); xoayCon -= x; if (xoayCon <= 0) { if (lanXoay) ckXoay.push(d - lanXoay); lanXoay = d; xoayCon = s.hoatDong; }
    const tong = co + Object.values(v).reduce((a, b) => a + b, 0), xoa = Math.round(H.xoaMoiNguoiNgay * H.nguoi * (t === 0 && !cnLam ? H.cnNghi : 1) * 2);
    out.push({ d, thu: THU[t], nv, rules, dangNhap: dn, ...v, tong, ghi: ghi + H.ghiSaoLuuDem, xoa, truyenRaMB: +(tong * H.kbMoiLuotDoc / 1024).toFixed(1), tran: tran + CHUA, duPhong: 1 - tong / HM.doc }); }
  const sau = out.slice(14); return { maxNgay: Math.max(...sau.map(x => x.tong)), tbNgay: Math.round(sau.reduce((a, x) => a + x.tong, 0) / sau.length), minDuPhong: Math.min(...sau.map(x => x.duPhong)), maxGhi: Math.max(...sau.map(x => x.ghi)), maxXoa: Math.max(...sau.map(x => x.xoa)),
    truyenRaGiBThang: +(sau.reduce((a, x) => a + x.truyenRaMB, 0) / sau.length * 30 / 1024).toFixed(2), chuKyToanBo: ckFull.length ? Math.max(...ckFull) : Infinity, chuKyXoay: ckXoay.length ? Math.max(...ckXoay) : Infinity,
    datDoc: sau.every(x => x.tong < x.tran && x.duPhong >= MT.duPhong), datXacMinh: ckXoay.length > 0 && Math.max(...ckXoay) <= 31 && (F === Infinity ? lanFull !== null : ckFull.length > 0), F, X }; }
// ---- NGÀY KHÔI PHỤC (bảo trì; giữ 3.000 đọc + 1.000 ghi dự phòng; chia lô theo hạn mức còn lại + checkpoint, không ghi đè giao dịch sau mốc) ----
// GĐ 2.3.5.4 – NGÀY KHÔI PHỤC theo ĐÚNG cơ chế đã lập trình (staging/scripts/sao-luu-lib.mjs restoreRun + ngan-sach.mjs):
//   ngân sách ngày = hạn mức − dự phòng (ghi 2.000, đọc 5.000, cho 7 người khi mở lại) − phần ứng dụng ĐÃ DÙNG trong ngày sự cố TRƯỚC khi dừng (ngày 1);
//   ghi = tài liệu + cập nhật khóa mỗi lô (lô 450) + giành/tiếp quản khóa mỗi ngày + ghi trạng thái tạm dừng + tách tài chính (bản cũ) + nhập lại nghiệp vụ;
//   đọc = danh mục đích trống (ngày 1) + đọc khóa mỗi lô/ngày + ĐỐI SOÁT THEO LÔ (đọc lại đúng n tài liệu) + đếm tập hợp ⌈n/1.000⌉/collection + xác minh bằng chứng (bản cũ);
//   KHÔNG đọc lại cả cây khi tiếp tục (vị trí nằm trong khóa đích); xóa = 1 (gỡ khóa khi xong).
const LO = 450, DP = { ghi: 2000, doc: 5000 };
function khoiPhuc(n, { chuyenDoi = false, ghiNghiepVuNgay = MOC[0].ghi, truocSuCo = { ghi: MOC[0].ghiCao, doc: MOC[0].nvCao } } = {}) {
  const roRi = chuyenDoi ? Math.round(n * 0.27 * 0.4) : 0, nCol = 40, lo = Math.ceil(n / LO);
  const ghiDuLieu = n + lo + roRi * 2 + GD.ghiLaiSauSuCo * ghiNghiepVuNgay, docCoDinh = nCol + 2, docDoiSoat = n + nCol * Math.max(1, Math.ceil(n / nCol / 1000)) + (chuyenDoi ? n + roRi * 3 : 0) + lo;
  const ngay = []; let g = ghiDuLieu, dd = docDoiSoat + docCoDinh;
  for (let i = 1; (g > 0 || dd > 0) && i < 60; i++) { const capG = HM.ghi - DP.ghi - (i === 1 ? truocSuCo.ghi : 0) - 3, capD = HM.doc - DP.doc - (i === 1 ? truocSuCo.doc : 0) - 3;
    const a = Math.min(g, capG); g -= a; const b = g > 0 ? Math.min(dd, Math.ceil(a / LO) + 2) : Math.min(dd, capD); dd -= b; ngay.push({ ngay: i, ghi: a + 3, doc: b + 3 }); }
  return { n, chuyenDoi, ghi: ghiDuLieu + ngay.length * 3, doc: docDoiSoat + docCoDinh + ngay.length * 3, xoa: 1, ngay: ngay.length, lo: ngay, dungLuongMB: Math.round(n * GD.kbTaiLieu / 1024),
    thoiGianNgung: `${ngay.length} ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT]` }; }
const CS = [[7, 14], [7, 21], [14, 14], [14, 21], [28, 21], [28, 28], [28, 30], [Infinity, 21], [Infinity, 30]], chinhSach = {};
for (const s of QM) { const hop = CS.find(([F, X]) => { const w = moPhong(s, { cnLam: true, caoDiem: [3, 4], F, X }), b = moPhong(s, { F, X }); return w.datDoc && w.datXacMinh && b.datDoc && b.datXacMinh; }); chinhSach[s.ten] = { F: (hop || CS[CS.length - 1])[0], X: (hop || CS[CS.length - 1])[1], dat: !!hop, canVaChuoi: !!hop && hop[0] === Infinity }; }
const KQ = QM.map(s => { const c = chinhSach[s.ten], th = moPhong(s, { F: c.F, X: c.X }), xau = moPhong(s, { cnLam: true, caoDiem: [3, 4], F: c.F, X: c.X }), dl = +((s.go ? s.hoatDong : s.n) * GD.kbTaiLieu / 1024 / 1024).toFixed(2);
  const ketLuan = !c.dat || dl > HM.luuTruGiB * 0.7 ? (dl > HM.luuTruGiB ? 'KHÔNG ĐẠT (vượt 1 GiB lưu trữ)' : !c.dat ? 'KHÔNG ĐẠT' : 'CÓ ĐIỀU KIỆN (dung lượng > 70%)') : c.canVaChuoi ? 'CÓ ĐIỀU KIỆN (vá chuỗi: đã có mã + mô phỏng 75.720 tài liệu, chưa đo trên project thật)' : 'ĐẠT';
  return { quyMo: s.ten, taiLieu: s.n, hoatDong: s.hoatDong, chinhSach: c, thuong: th, xauNhat: xau, dungLuongGiB: dl, ketLuan }; });
const KP = [14631, 25000, 50000, 75720, 197898].flatMap(n => [khoiPhuc(n), khoiPhuc(n, { chuyenDoi: true })]);
const MP = process.argv.includes('--mo-phong') ? (() => { try { return JSON.parse(readFileSync(process.argv[process.argv.indexOf('--mo-phong') + 1], 'utf8')).find(x => x.id === 'VC-05'); } catch { return null; } })() : null;
const f = x => x === Infinity ? '∞' : typeof x === 'number' ? x.toLocaleString('vi-VN') : x;
let md = `# Dự báo hạn mức GĐ 2.3.5.4 – 7 nhân sự, Firebase Spark (DỰ BÁO – không phải số đo Console, không cam kết 0 đồng)\n\n`;
md += `Hạn mức miễn phí (kiểm 01/01/2027): ${f(HM.doc)} đọc · ${f(HM.ghi)} ghi · ${f(HM.xoa)} xóa / ngày hạn mức (đặt lại 15:00 VN), ${HM.luuTruGiB} GiB lưu trữ, ${HM.truyenRaGiBThang} GiB truyền ra / tháng.\n`;
md += `KHÔNG cam kết 0 đồng: mọi số dưới đây là DỰ BÁO / MÔ PHỎNG; chỉ số đo Firebase Console › Usage trên project thật (chưa có) mới là căn cứ. Thay đổi tính phí cần phê duyệt riêng.\n`;
md += `Mục tiêu: ngày thường < 25.000 đọc, cao điểm < 35.000, luôn giữ ≥ 30% dự phòng đọc.\n\n## Giả định tăng trưởng (ghi rõ)\n`;
md += `- Hiện tại: ${f(GD.taiLieuHienTai)} tài liệu (quy mô A).\n- Ổn định: +${f(GD.tangOnDinh)} tài liệu / năm (≈ 35 công trình, 2.500 việc, 2.500 chứng từ, 15.000 tin nhắn / năm cho 7 người) → 1 năm ${f(nam(1))}, 3 năm ${f(nam(3))}, 5 năm ${f(nam(5))}.\n`;
md += `- Tăng mạnh: năm 1 như trên, từ năm 2 +${f(GD.tangManh[1])} / năm (đạt quy mô C sau 3 năm) → 3 năm ${f(nam(3, true))}, 5 năm ${f(nam(5, true))}.\n`;
md += `- Dung lượng ${GD.kbTaiLieu} KB / tài liệu kể cả chỉ mục [UT]; truyền ra ${GD.kbMoiLuotDoc} KB / lượt đọc [UT]; xóa ${GD.xoaMoiNguoiNgay} / người / ngày (+ tombstone); đăng nhập lại ${GD.vongDangNhap} vòng × ${f(GD.dangNhapVong)} đọc (2 thiết bị + mất mạng); Rules get()/exists() ${GD.rulesDoc * 100}% đọc + ${GD.rulesGhi} / ghi.\n`;
md += `- Sao lưu: gia tăng hằng ngày + xác minh gia tăng (phần đổi + count() + lát xoay) – ĐÃ LẬP LỊCH trong việc hang-ngay; chu kỳ toàn bộ theo ngân sách.\n\n## Vận hành thường ngày\n\n`;
md += `| Quy mô | Tài liệu (hoạt động) | Chính sách toàn bộ / xoay | Đọc TB / ngày | Đọc lớn nhất (xấu nhất) | Dự phòng nhỏ nhất | Ghi lớn nhất | Xóa lớn nhất | Truyền ra / tháng | Dung lượng | Kiểm chứng đầy đủ sau | Kết luận |\n|---|---:|---|---:|---:|---:|---:|---:|---:|---:|---|---|\n`;
for (const r of KQ) md += `| ${r.quyMo} | ${f(r.taiLieu)}${r.hoatDong !== r.taiLieu ? ' (' + f(r.hoatDong) + ')' : ''} | ${r.chinhSach.F === Infinity ? 'lần đầu + vá chuỗi' : r.chinhSach.F + ' ngày'} / ${r.chinhSach.X} đêm | ${f(r.thuong.tbNgay)} | ${f(r.xauNhat.maxNgay)} | ${(r.xauNhat.minDuPhong * 100).toFixed(0)}% | ${f(r.xauNhat.maxGhi)} | ${f(r.xauNhat.maxXoa)} | ${r.xauNhat.truyenRaGiBThang} GiB | ${r.dungLuongGiB} GiB | ${r.xauNhat.chuKyXoay === Infinity ? 'không xong' : '≤ ' + r.xauNhat.chuKyXoay + ' ngày'} | ${r.ketLuan} |\n`;
md += `\n(+ đóng băng = lưu trữ công trình đã hoàn thành ra kho mã hóa, giữ dữ liệu HOẠT ĐỘNG ≤ ${f(75720)} tài liệu [UT]; dung lượng vẫn tính TOÀN BỘ nếu chưa gỡ khỏi Firestore. "& gỡ khỏi Firestore" = gỡ phần đã đóng băng SAU khi gói khớp 100% và chủ doanh nghiệp duyệt – Claude không tự gỡ / xóa dữ liệu thật.)\n\n## Ngày khôi phục (chia lô theo hạn mức còn lại, checkpoint, không ghi đè giao dịch sau mốc)\n\n`;
md += `| Tài liệu | Bản sao | Ghi | Đọc | Xóa | Số ngày hạn mức | Thời gian ngừng dự kiến | Lô theo ngày (ghi / đọc) |\n|---:|---|---:|---:|---:|---:|---|---|\n`;
for (const x of KP) md += `| ${f(x.n)} | ${x.chuyenDoi ? 'cũ (chuyển đổi + xác minh bằng chứng)' : 'mới / vá chuỗi'} | ${f(x.ghi)} | ${f(x.doc)} | ${x.xoa} | ${x.ngay} | ${x.thoiGianNgung} | ${x.lo.map(l => `N${l.ngay}: ${f(l.ghi)}/${f(l.doc)}`).join(' · ')} |\n`;
if (MP) md += `\nĐối chiếu MÔ PHỎNG (va-chuoi-tests VC-05, Firestore giả lập, cùng mã restoreRun + ngân sách thật): ${MP.kq} – ${MP.ct}\n`;
md += `\nGhi lại sau sự cố: cộng ${GD.ghiLaiSauSuCo} ngày nghiệp vụ nhập lại (giao dịch sau mốc, RPO ≤ 24 giờ). Thời gian thao tác tay (đặt lại mật khẩu, triển khai Rules, Drive, phê duyệt) KHÔNG tính ở đây.\n`;
md += `\n## Điểm khôi phục đã xác minh (RPO) và thời gian ngừng (RTO) – DỰ BÁO\n\n| Quy mô | Điểm khôi phục mới nhất | Xác minh hằng ngày | Kiểm kê cây đầy đủ (xoay) | Nền chuỗi | Ngày hạn mức khôi phục (bản mới) | RTO dự kiến |\n|---|---|---|---|---|---:|---|\n`;
for (const r of KQ) { const kp = khoiPhuc(r.hoatDong); md += `| ${r.quyMo} | ≤ 24 giờ (gia tăng đêm) | VERIFIED_NHOM (count() theo nhóm + phần đổi) | sau ≤ ${r.chinhSach.X} đêm | ${r.chinhSach.F === Infinity ? 'toàn bộ 1 lần + VÁ CHUỖI định kỳ (0 lượt đọc)' : 'toàn bộ mỗi ' + r.chinhSach.F + ' ngày'} | ${kp.ngay} | ${kp.thoiGianNgung} |\n`; }
md += `\nĐiểm dùng để khôi phục PHẢI là điểm đã xác minh (kiểm kê cây sau mốc hoặc VERIFIED_NHOM, ghi rõ mức); chưa xác minh → từ chối trừ khi --chap-nhan-chua-xac-minh (kết quả ghi rõ không phải bằng chứng). Đích giữ khóa, KHÔNG mở lại cho tới khi ghi đủ + đối soát theo lô xong.\n`;
md += `\n## Kết luận theo mốc thời gian\n`; for (const r of KQ) md += `- ${r.quyMo}: **${r.ketLuan}**.\n`;
process.stdout.write(md); if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ at: new Date().toISOString(), hanMuc: HM, mucTieu: MT, giaDinh: GD, ketQua: KQ, khoiPhuc: KP }));
