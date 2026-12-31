// DỰ BÁO NGÂN SÁCH + SO SÁNH KIẾN TRÚC XÁC MINH A / B / C / D – GĐ 2.3.5 (7 nhân sự, quy mô A / B / C).
// Hạn mức Firestore Spark (kiểm 31/12/2026 – firebase.google.com/docs/firestore/quotas): 50.000 đọc · 20.000 ghi · 20.000 xóa / ngày, 1 GiB, đặt lại 0 giờ Thái Bình Dương (15 giờ VN mùa đông, 14 giờ mùa hè).
// NGUỒN: [TGL] đọc nghiệp vụ từ du-bao-2343.json (trình duyệt giả lập, nội suy); [MP] hệ số đo trên Firestore GIẢ LẬP bằng bộ thử GĐ 2.3.5
//   (kiem-nhom-tests KN-06: theo nhóm 531 lượt / 501 tài liệu = 1,06; kiểm kê cây 1.014 / 501 = 2,02); [UT] ước tính / giả định (ghi rõ).
// KHÔNG phải số đo Emulator / Staging / Firebase Console.   node du-bao-235.mjs [--json du-bao-235.json] > du-bao-235.md
import { readFileSync, writeFileSync } from 'node:fs';
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
const OLD = JSON.parse(readFileSync(new URL('./du-bao-2343.json', import.meta.url), 'utf8'));
const Q = { r: 50000, w: 20000, d: 20000 }, MT = { thuong: 15000, caoDiem: 25000, saoLuu: 35000 }, DU_PHONG = 3000;
const H = { nhom: 1.06 /* [MP] */, cay: 2.0 /* [MP] 2,02 – giữ 2,0 như 2.3.4.3 để so sánh */, chuKy: 1.03, nhatKyDocMoiGhi: 1 /* B: đọc lại 1 bản ghi nhật ký / lệnh ghi */, cuoiTuan: 0.3 /* [UT] tải nghiệp vụ CN ≈ 30% ngày thường */,
  hoatDong: { A: 1, B: 0.2, C: 0.1 } /* [UT] phương án C: tỷ lệ dữ liệu còn hoạt động sau khi tách lưu trữ */ };
const QM = ['A', 'B', 'C'].map(q => { const l = OLD.lichSaoLuu.find(x => x.quyMo === q), k = m => OLD.ketQua.find(r => r.quyMo === q && r.ma === m);
  return { q, n: l.taiLieu, luu: l.luuGiB, gt: l.gtMoiNgay, full: l.chuKyToanBo, kk: l.kiemKe, nv: k('N1').doc, nvCao: k('N2').doc, ghi: k('N1').ghi, ghiCao: k('N2').ghi, xoa: k('N1').xoa }; });
const ngay = (viec, conLai) => conLai <= 0 ? Infinity : Math.ceil(viec / conLai);
const f = x => x === Infinity ? '∞' : typeof x === 'number' ? x.toLocaleString('vi-VN') : x;
const PA = [];
for (const s of QM) {
  const ngan = Math.max(0, MT.saoLuu - s.nv - s.gt - DU_PHONG);   // phần còn cho xác minh trong ngày thường (giữ tổng ≤ 35.000 + dự phòng 3.000)
  const nhom = Math.round(s.n * H.nhom), cay = Math.round(s.n * H.cay);
  // A – gia tăng hằng ngày + kiểm kê cây luân phiên theo ngân sách
  const dA = ngay(cay, ngan); PA.push({ quyMo: s.q, pa: 'A', ten: 'Gia tăng hằng ngày + kiểm kê cây luân phiên', docThuong: s.nv + s.gt + Math.min(cay, ngan), docCao: s.nvCao + s.gt + Math.min(cay, Math.max(0, MT.saoLuu - s.nvCao - s.gt - DU_PHONG)),
    ghi: s.ghi, xoa: s.xoa, rpoNghiepVu: '≤ 24 giờ', rpoXacMinh: dA === Infinity ? 'không đạt' : `≈ ${dA + 1} ngày (đầy đủ)`, ngayXacMinh: dA, phatHienThieu: 'Có (theo chu kỳ)', chaAo: 'Có', quanTriSuaTay: 'Phát hiện chậm (theo chu kỳ)', matNhatKy: 'Không áp dụng', phucTap: 'Thấp (đã có)', chiPhi: '0 đ nếu trong hạn mức' });
  // B – nhật ký thay đổi có kiểm soát + kiểm kê cây định kỳ
  const docB = s.nv + s.gt + Math.round(s.ghi * H.nhatKyDocMoiGhi) + 2; PA.push({ quyMo: s.q, pa: 'B', ten: 'Nhật ký thay đổi + kiểm kê cây hằng tuần', docThuong: docB, docCao: s.nvCao + s.gt + s.ghiCao + 2,
    ghi: s.ghi * 2, xoa: s.xoa, rpoNghiepVu: '≤ 24 giờ', rpoXacMinh: '≤ 24 giờ mức NHẬT KÝ; đầy đủ ≤ 7–8 ngày', ngayXacMinh: 1, phatHienThieu: 'Chỉ với đường ghi có ghi nhật ký', chaAo: 'Chỉ khi kiểm kê tuần',
    quanTriSuaTay: 'KHÔNG thấy (Console / Admin SDK không ghi nhật ký) tới kiểm kê tuần', matNhatKy: 'Cao – mất bản ghi = điểm sai mà vẫn "đạt"', phucTap: 'Cao – sửa mọi đường ghi (app, Apps Script, script) + Rules bắt buộc ghép cặp', chiPhi: 'Ghi ×2' });
  // C – tách dữ liệu hoạt động / lưu trữ
  const nhomC = Math.round(nhom * H.hoatDong[s.q]), dC = ngay(nhomC, ngan); PA.push({ quyMo: s.q, pa: 'C', ten: 'Tách hoạt động / lưu trữ + kiểm theo nhóm phần hoạt động', docThuong: s.nv + s.gt + Math.min(nhomC, ngan), docCao: s.nvCao + s.gt + Math.min(nhomC, ngan),
    ghi: s.ghi, xoa: s.xoa, rpoNghiepVu: '≤ 24 giờ', rpoXacMinh: dC <= 1 ? '≤ 24 giờ (theo nhóm, phần hoạt động) + lưu trữ đóng băng xác minh bằng SHA' : `≈ ${dC} ngày`, ngayXacMinh: dC,
    phatHienThieu: 'Có (phần hoạt động); lưu trữ: đối chiếu SHA định kỳ', chaAo: 'Khi kiểm kê tuần', quanTriSuaTay: 'Có ở phần hoạt động', matNhatKy: 'Không áp dụng', phucTap: 'Cao – CẦN CHUYỂN ĐỔI DỮ LIỆU (cần chủ doanh nghiệp duyệt)', chiPhi: '0 đ; tốn công chuyển đổi' });
  // D – (CHỌN) kiểm theo nhóm hằng ngày + toàn bộ thứ Bảy + kiểm kê cây Chủ nhật
  const dD = ngay(nhom, ngan), cn = Math.round(s.nv * H.cuoiTuan) + s.gt + cay, cnThuong = s.nv + s.gt + cay, t7 = s.nv + s.gt + s.full;
  PA.push({ quyMo: s.q, pa: 'D', ten: 'CHỌN – kiểm theo nhóm hằng ngày + toàn bộ T7 + kiểm kê cây CN', docThuong: s.nv + s.gt + Math.min(nhom, ngan), docCao: s.nvCao + s.gt + Math.min(nhom, Math.max(0, MT.saoLuu - s.nvCao - s.gt)),
    docT7: t7, docCN: cn, docCNNeuLamViec: cnThuong, ghi: s.ghi, xoa: s.xoa, rpoNghiepVu: '≤ 24 giờ',
    rpoXacMinh: dD <= 1 ? '≤ 24 giờ mức THEO NHÓM; đầy đủ (cây) ≤ 7 ngày' : `theo nhóm ≈ ${dD} ngày; đầy đủ ≥ ${ngay(cay, ngan)} ngày`, ngayXacMinh: dD,
    phatHienThieu: 'Có – độc lập với _u (bắt cả sửa tay giữ _u cũ, KN-02)', chaAo: 'Có với nhóm đã biết (collectionGroup); nhóm con MỚI: kiểm kê CN', quanTriSuaTay: 'Có (trong ngày)', matNhatKy: 'Không phụ thuộc nhật ký', phucTap: 'Trung bình (đã làm + bộ thử)', chiPhi: '0 đ nếu trong hạn mức' });
}
const dat = r => r.docThuong <= MT.saoLuu && r.docCao <= Q.r;
let md = `# Dự báo ngân sách và so sánh kiến trúc xác minh – GĐ 2.3.5\n\nHạn mức Spark: 50.000 đọc / 20.000 ghi / 20.000 xóa mỗi ngày (theo giờ Thái Bình Dương). Mục tiêu nội bộ: ngày thường ≤ 15.000 đọc nghiệp vụ, ngày sao lưu tổng ≤ 35.000, giữ dự phòng ${f(DU_PHONG)}.\nNguồn: [TGL] đọc nghiệp vụ (du-bao-2343), [MP] hệ số đo trên giả lập 2.3.5, [UT] giả định. **Không phải số đo Emulator / Staging / Console.**\n\n`;
md += `## So sánh 4 phương án\n\n| Quy mô | PA | Đọc ngày thường (gồm sao lưu + xác minh) | Đọc ngày cao điểm | Ghi/ngày | Xóa/ngày | RPO nghiệp vụ | RPO đã xác minh | Phát hiện thiếu | Cha ảo | Quản trị sửa tay | Mất nhật ký | Độ phức tạp | Chi phí |\n|---|---|---:|---:|---:|---:|---|---|---|---|---|---|---|---|\n`;
for (const r of PA) md += `| ${r.quyMo} | ${r.pa} ${r.ten} | ${f(r.docThuong)} | ${f(r.docCao)} | ${f(r.ghi)} | ${f(r.xoa)} | ${r.rpoNghiepVu} | ${r.rpoXacMinh} | ${r.phatHienThieu} | ${r.chaAo} | ${r.quanTriSuaTay} | ${r.matNhatKy} | ${r.phucTap} | ${r.chiPhi} |\n`;
md += `\n## Phương án D theo ngày trong tuần (lượt đọc)\n\n| Quy mô | T2–T6 thường | T2–T6 cao điểm | Thứ Bảy (toàn bộ) | Chủ nhật (kiểm kê cây, tải CN 30%) | CN nếu làm việc bình thường | Kết luận |\n|---|---:|---:|---:|---:|---:|---|\n`;
for (const r of PA.filter(x => x.pa === 'D')) md += `| ${r.quyMo} | ${f(r.docThuong)} | ${f(r.docCao)} | ${f(r.docT7)} | ${f(r.docCN)} | ${f(r.docCNNeuLamViec)} | ${r.ngayXacMinh <= 1 && r.docCN <= MT.saoLuu ? 'ĐẠT mục tiêu ≤ 35.000; RPO đã xác minh (theo nhóm) ≤ 24 giờ' : r.ngayXacMinh <= 1 ? 'Ngày thường đạt; CN vượt 35.000 → bộ ngân sách tự chia kiểm kê sang ngày sau' : 'KHÔNG đạt xác minh hằng ngày trên Spark – phải luân phiên (RPO xác minh > 24 giờ) hoặc chủ doanh nghiệp quyết định'} |\n`;
md += `\n## Kết luận trung thực\n\n- **Quy mô A (hiện tại): chọn D.** Ngày thường ≈ ${f(PA.find(r => r.quyMo === 'A' && r.pa === 'D').docThuong)} đọc (≤ 35.000), cao điểm ≈ ${f(PA.find(r => r.quyMo === 'A' && r.pa === 'D').docCao)}. Mỗi tối có điểm **ĐÃ XÁC MINH THEO NHÓM** (không phải đầy đủ); điểm **XÁC MINH ĐẦY ĐỦ** (kiểm kê cây, gồm cha ảo và nhóm con mới) hằng tuần.\n- **RPO đã xác minh ĐẦY ĐỦ ≤ 24 giờ KHÔNG đạt được trên Spark** nếu hiểu "đầy đủ" là kiểm kê cây hằng ngày: quy mô A cần ${f(QM[0].nv + QM[0].gt + QM[0].kk)} đọc/ngày (> 35.000). Mức đạt được: theo nhóm ≤ 24 giờ, đầy đủ ≤ 7 ngày. Giới hạn còn lại của mức theo nhóm: nhóm con có ID MỚI tạo ngoài ứng dụng (Admin SDK / Apps Script / chuyển đổi) giữa hai lần kiểm kê cây.\n- **B (nhật ký thay đổi)** rẻ nhất về đọc nhưng **không** bắt được sửa qua Console / Admin SDK và cần sửa Apps Script thật → không chọn ở giai đoạn này.\n- **C (tách lưu trữ)** là cách duy nhất giữ xác minh hằng ngày ở quy mô B/C, nhưng cần **chuyển đổi dữ liệu** → đưa vào danh sách chủ doanh nghiệp quyết định khi dữ liệu tới quy mô B.\n- Quy mô B, C với D: xác minh theo nhóm phải luân phiên nhiều ngày (xem bảng) — báo cáo là KHÔNG ĐẠT RPO xác minh 24 giờ.\n`;
console.log(md); if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ at: new Date().toISOString(), hanMuc: Q, mucTieu: MT, heSo: H, quyMo: QM, phuongAn: PA }, null, 1));
