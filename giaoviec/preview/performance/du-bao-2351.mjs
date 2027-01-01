// DỰ BÁO HẠN MỨC THEO NGÀY HẠN MỨC THÁI BÌNH DƯƠNG – GĐ 2.3.5.1 (7 nhân sự, quy mô A / B / C, 0 đ trên Spark).
// Ngày hạn mức Firestore đặt lại 0 giờ Pacific = 15:00 giờ VN (mùa đông; 14:00 mùa hè). Một NGÀY HẠN MỨC Dk = [15:00 ngày k-1, 15:00 ngày k) giờ VN:
//   gồm ~25% nghiệp vụ buổi chiều hôm trước (15:00–17:30) + các việc chạy ban đêm (18:30 sao lưu, xác minh, kiểm kê) + ~75% nghiệp vụ buổi sáng hôm nay.
// Mục tiêu nội bộ (chủ doanh nghiệp, 2.3.5.1): ngày thường < 25.000 đọc · ngày cao điểm < 35.000 · cảnh báo 60/80/90% của 50.000 · giữ dự phòng khẩn cấp 3.000 (không lập lịch vào).
// Thành phần: nghiệp vụ [TGL du-bao-2343 N1/N2] · đọc do Rules get()/exists() [UT 10% đọc nghiệp vụ + 2 / lệnh ghi] · đăng nhập lại [TGL (N10−N1)/2 = 1.072 / lượt toàn công ty]
//   · sao lưu gia tăng [TGL gtMoiNgay] · kiểm theo nhóm [MP 1,06 × số tài liệu] · chu kỳ toàn bộ [TGL chuKyToanBo] · kiểm kê cây [MP 2,0 × số tài liệu]
//   · đối soát sau sao lưu: đọc tệp sao lưu trên máy (0 lượt Firestore) · diễn tập khôi phục: vào Emulator (0 lượt) · chuyển tệp Drive: không tính vào Firestore.
// Việc xác minh CÓ THỂ TẠM DỪNG và chạy tiếp (kiemNhom / quetCauTruc / chu kỳ đều lưu tiến độ – đã kiểm FDR-X15, DR-08) → lập lịch theo NGÂN SÁCH mỗi đêm.
// KHÔNG phải số đo Emulator / Staging / Console.   node du-bao-2351.mjs [--json du-bao-2351.json] > du-bao-2351.md
import { readFileSync, writeFileSync } from 'node:fs';
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
const OLD = JSON.parse(readFileSync(new URL('./du-bao-2343.json', import.meta.url), 'utf8'));
const HM = 50000, MT_THUONG = 25000, MT_CAO = 35000, DU_PHONG = 3000, DU_PHONG_LICH = 2000 /* lập lịch chừa 2.000 dưới mục tiêu cho dao động */, CANH_BAO = [0.6, 0.8, 0.9].map(x => x * HM);
const H = { rulesDoc: 0.10, rulesGhi: 2, dangNhapLai: Math.round((OLD.ketQua.find(r => r.quyMo === 'A' && r.ma === 'N10').doc - OLD.ketQua.find(r => r.quyMo === 'A' && r.ma === 'N1').doc) / 2), nhom: 1.06, cay: 2.0, sang: 0.75, cnNghi: 0.3 };
const QM = ['A', 'B', 'C'].map(q => { const l = OLD.lichSaoLuu.find(x => x.quyMo === q), k = m => OLD.ketQua.find(r => r.quyMo === q && r.ma === m);
  return { q, n: l.taiLieu, gt: l.gtMoiNgay, full: l.chuKyToanBo, nv: k('N1').doc, nvCao: k('N2').doc, ghi: k('N1').ghi, ghiCao: k('N2').ghi }; });
const THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
/** Mô phỏng 28 ngày hạn mức. cnLam: Chủ nhật làm việc như ngày thường. caoDiem: các ngày (theo thứ) là cao điểm. Trả chi tiết từng ngày + RPO đã xác minh. */
function moPhong(s, { cnLam = false, caoDiem = [] } = {}) {
  const nvNgay = t => t === 0 ? (cnLam ? s.nv : Math.round(s.nv * H.cnNghi)) : t === 6 ? Math.round(s.nv * 0.5) /* [UT] T7 làm nửa ngày */ : caoDiem.includes(t) ? s.nvCao : s.nv;
  const ghiNgay = t => t === 0 ? (cnLam ? s.ghi : Math.round(s.ghi * H.cnNghi)) : caoDiem.includes(t) ? s.ghiCao : s.ghi;
  const nhomCan = Math.round(s.n * H.nhom), cayCan = Math.round(s.n * H.cay);
  let nhomCon = 0, cayCon = 0, fullCon = 0, lanNhomXong = null, lanCayXong = null, lanFullXong = null; const out = [];
  for (let k = 1; k <= 28; k++) {
    const t = k % 7, tTruoc = (k - 1) % 7, dem = tTruoc;   // đêm trước 15:00 của ngày k thuộc về "tối" của ngày k-1
    const nv = Math.round(H.sang * nvNgay(t) + (1 - H.sang) * nvNgay(tTruoc)), ghi = Math.round(H.sang * ghiNgay(t) + (1 - H.sang) * ghiNgay(tTruoc));
    const rules = Math.round(nv * H.rulesDoc + ghi * H.rulesGhi), dn = H.dangNhapLai, co = nv + rules + dn;
    const laCao = caoDiem.includes(t) || caoDiem.includes(tTruoc), tran = (laCao ? MT_CAO : MT_THUONG) - DU_PHONG_LICH;   // trần lập lịch = mục tiêu − 2.000
    let con = Math.max(0, tran - co), viec = {};
    const lam = (ten, can) => { const x = Math.min(can, con); con -= x; if (x) viec[ten] = x; return x; };
    // 1) gia tăng hằng đêm (T2–T6 + CN), T7 đêm: chu kỳ toàn bộ bắt đầu
    if (dem !== 6) lam('giaTang', s.gt);
    if (dem === 6) fullCon = s.full;
    if (fullCon) { fullCon -= lam('toanBo', fullCon); if (!fullCon) { lanFullXong = k; cayCon = cayCon || cayCan; } }
    // 2) kiểm kê cây (sau chu kỳ toàn bộ) được ƯU TIÊN – kiểm kê cây đầy đủ cũng là một lần xác minh theo nhóm (bao trùm)
    if (cayCon) { cayCon -= lam('kiemKeCay', cayCon); if (!cayCon) { lanCayXong = k; lanNhomXong = k; nhomCon = 0; } }
    // 3) kiểm theo nhóm bằng phần ngân sách còn lại (không chạy khi kiểm kê cây còn dở)
    else { if (!nhomCon) nhomCon = nhomCan; nhomCon -= lam('kiemNhom', nhomCon); if (!nhomCon) lanNhomXong = k; }
    const tong = co + Object.values(viec).reduce((a, b) => a + b, 0);
    out.push({ k, thu: THU[t], nv, rules, dangNhap: dn, ...viec, tong, tran: tran + DU_PHONG_LICH, canhBao: CANH_BAO.filter(c => tong >= c).length, rpoNhom: lanNhomXong ? k - lanNhomXong : null, rpoCay: lanCayXong ? k - lanCayXong : null, conDuPhong: HM - tong >= DU_PHONG });
  }
  const sau = out.slice(7);   // bỏ tuần khởi động
  const maxTheo = f => Math.max(...sau.map(f)), chuKyNhom = (() => { const xs = []; let p = null; out.forEach(d => { if (d.rpoNhom === 0) { if (p) xs.push(d.k - p); p = d.k; } }); return xs.length ? Math.max(...xs) : Infinity; })();
  const chuKyCay = (() => { const xs = []; let p = null; out.forEach(d => { if (d.rpoCay === 0) { if (p) xs.push(d.k - p); p = d.k; } }); return xs.length ? Math.max(...xs) : out.some(d => d.rpoCay === 0) ? 7 : Infinity; })();
  const thuong = sau.filter(d => !['CN', 'T2'].includes(d.thu) || cnLam);
  return { ngay: out, maxNgay: maxTheo(d => d.tong), maxThuong: Math.max(...thuong.map(d => d.tong)), tbThuong: Math.round(thuong.reduce((a, d) => a + d.tong, 0) / thuong.length),
    chuKyNhomNgay: chuKyNhom, chuKyCayNgay: chuKyCay, datMucTieu: sau.every(d => d.tong < d.tran && d.conDuPhong), datXacMinh: chuKyNhom <= 7 && chuKyCay <= 14 };
}
const KQ = []; for (const s of QM) for (const cnLam of [false, true]) for (const cao of [[], [3, 4]]) { const r = moPhong(s, { cnLam, caoDiem: cao }); KQ.push({ quyMo: s.q, taiLieu: s.n, cnLam, caoDiem: cao.map(t => THU[t]), ...r }); }
const f = x => x === Infinity ? '∞' : typeof x === 'number' ? x.toLocaleString('vi-VN') : x;
let md = `# Dự báo hạn mức theo ngày hạn mức Pacific – GĐ 2.3.5.1\n\nSpark: 50.000 đọc / 20.000 ghi / 20.000 xóa mỗi **ngày hạn mức** (đặt lại 15:00 giờ VN mùa đông). Mục tiêu: ngày thường **< 25.000**, cao điểm **< 35.000**, cảnh báo 30.000 / 40.000 / 45.000 (60/80/90%), dự phòng khẩn cấp 3.000 không lập lịch.\n`;
md += `Nguồn: [TGL] du-bao-2343 (trình duyệt giả lập), [MP] hệ số đo trên Firestore giả lập, [UT] giả định. **Không phải số đo Emulator / Staging / Console.**\n\n`;
md += `Điểm khác 2.3.5: (1) tính theo ngày hạn mức 15:00→15:00 (sao lưu 18:30 thuộc ngày hạn mức HÔM SAU); (2) cộng đọc do Rules get()/exists() (${H.rulesDoc * 100}% đọc + ${H.rulesGhi}/lệnh ghi [UT]) và 1 lượt đăng nhập lại toàn công ty/ngày (${f(H.dangNhapLai)} đọc [TGL]);\n(3) việc xác minh chạy THEO NGÂN SÁCH mỗi đêm, tạm dừng khi chạm trần, chạy tiếp đêm sau (đã có trong mã: kiemNhom / quetCauTruc / chu kỳ lưu tiến độ); (4) kiểm kê cây bắt đầu ngay sau chu kỳ toàn bộ tối thứ Bảy và trải qua các đêm.\n\n`;
md += `| Quy mô | Tài liệu | CN làm việc | Cao điểm | Ngày lớn nhất | Ngày thường lớn nhất | TB ngày thường | Kiểm theo nhóm xong mỗi | Kiểm kê cây xong mỗi | Đạt trần đọc | Đạt xác minh (nhóm ≤ 7 ngày, cây ≤ 14 ngày) |\n|---|---:|---|---|---:|---:|---:|---|---|---|---|\n`;
for (const r of KQ) md += `| ${r.quyMo} | ${f(r.taiLieu)} | ${r.cnLam ? 'có' : 'không (30%)'} | ${r.caoDiem.join(', ') || '–'} | ${f(r.maxNgay)} | ${f(r.maxThuong)} | ${f(r.tbThuong)} | ${r.chuKyNhomNgay === Infinity ? 'không xong' : '≤ ' + r.chuKyNhomNgay + ' ngày'} | ${r.chuKyCayNgay === Infinity ? 'không xong' : '≤ ' + r.chuKyCayNgay + ' ngày'} | ${r.datMucTieu ? 'ĐẠT' : 'KHÔNG'} | ${r.datXacMinh ? 'ĐẠT' : 'KHÔNG'} |\n`;
const A = KQ.find(r => r.quyMo === 'A' && r.cnLam && !r.caoDiem.length);
md += `\n## Lịch chi tiết quy mô A – Chủ nhật làm việc như ngày thường (tuần 2)\n\n| Ngày hạn mức | Nghiệp vụ | Rules | Đăng nhập lại | Gia tăng | Toàn bộ | Kiểm nhóm | Kiểm kê cây | Tổng | Trần |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|\n`;
for (const d of A.ngay.slice(7, 14)) md += `| ${d.thu} | ${f(d.nv)} | ${f(d.rules)} | ${f(d.dangNhap)} | ${f(d.giaTang || 0)} | ${f(d.toanBo || 0)} | ${f(d.kiemNhom || 0)} | ${f(d.kiemKeCay || 0)} | **${f(d.tong)}** | < ${f(d.tran)} |\n`;
md += `\n## Kết luận trung thực\n\n- **Quy mô A**: mọi ngày hạn mức dưới trần (ngày thường < 25.000, kể cả khi Chủ nhật làm việc bình thường: ngày lớn nhất ${f(A.maxNgay)}). Đổi lại, **kiểm theo nhóm không còn xong mỗi đêm**: xong sau ≤ ${A.chuKyNhomNgay} ngày; kiểm kê cây (đầy đủ, gồm cha ảo) xong ≤ ${A.chuKyCayNgay} ngày. Không hứa "xác minh toàn cây trong 24 giờ".\n`;
md += `- Sao lưu dữ liệu (gia tăng) vẫn **mỗi đêm** (RPO dữ liệu ≤ 24 giờ); cái giãn ra là **thời điểm đã xác minh**. Khi hết ngân sách đêm: ghi "lần xác minh gần nhất" + "chạy tiếp lúc" vào lịch sử (giao diện Backup Manager hiển thị).\n`;
const C0 = QM.find(x => x.q === 'C'), B0 = QM.find(x => x.q === 'B');
md += `- **Quy mô B (≈ 1 năm)**: trần đọc giữ được, nhưng **xác minh không bao giờ xong** (kiểm theo nhóm cần ${f(Math.round(B0.n * H.nhom))} đọc, kiểm kê cây ${f(Math.round(B0.n * H.cay))} – lớn hơn phần còn lại mỗi đêm). Sao lưu dữ liệu vẫn chạy; thời điểm đã xác minh trôi mãi → KHÔNG ĐẠT yêu cầu xác minh.\n`;
md += `- **Quy mô C (≈ 3 năm)**: riêng nghiệp vụ đã ${f(C0.nv)} đọc/ngày [TGL] (danh sách lớn) → cộng Rules + đăng nhập lại đã vượt 25.000 trước khi sao lưu → KHÔNG ĐẠT trần đọc. Nguyên nhân: màn hình danh sách đọc theo số tài liệu tích lũy.\n`;
md += `- Giới hạn chung B/C: xác minh đọc lại mọi tài liệu. Cách miễn phí: tách dữ liệu đã chốt sổ sang lưu trữ đóng băng (xác minh bằng SHA tệp, không đọc lại Firestore) – **cần chủ doanh nghiệp duyệt chuyển đổi**; hoặc giãn chu kỳ xác minh. Chỉ đề xuất trả phí khi cả hai cách không đạt.\n`;
md += `- Dự phòng khẩn cấp 3.000 đọc luôn còn trong mọi ngày mô phỏng: ${KQ.filter(r => r.quyMo === 'A').every(r => r.ngay.every(d => d.conDuPhong)) ? 'có (A)' : 'KHÔNG ở một số ngày'}.\n`;
process.stdout.write(md); if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ at: new Date().toISOString(), hanMuc: HM, mucTieu: { thuong: MT_THUONG, caoDiem: MT_CAO, duPhong: DU_PHONG, canhBao: CANH_BAO }, heSo: H, ketQua: KQ.map(({ ngay, ...r }) => ({ ...r, ngay })) }, null, 1));
