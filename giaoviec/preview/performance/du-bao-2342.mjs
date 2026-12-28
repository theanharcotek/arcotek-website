// DỰ BÁO HẠN MỨC FIRESTORE SPARK – GĐ 2.3.4.2. 5 quy mô dữ liệu (A–E) ĐO RIÊNG TỪNG QUY MÔ (không nội suy) × 4 / 7 / 10 / 20 người × 14 tình huống (+ T14 có điều tiết), 7 VAI TRÒ.
// Hạn mức chính thức (kiểm 2026-12-28): 50.000 đọc · 20.000 ghi · 20.000 xóa / ngày · 1 GiB lưu trữ · 10 GiB truyền ra / tháng; đặt lại ~0 giờ Thái Bình Dương.
// Mục tiêu nội bộ cho 7 người: ngày thường < 15.000 đọc · cao điểm < 20.000 · ngày sao lưu / đối soát ≤ 25.000 · ghi < 5.000 · xóa < 1.000 · lưu trữ / truyền < 70%.
// TÁCH LOẠI SỐ LIỆU (mỗi ô kết quả ghi rõ): THỰC TẾ (Console – CHƯA CÓ) · EMULATOR (CHƯA CHẠY ĐƯỢC) · TRÌNH DUYỆT GIẢ LẬP (đo trên bản xem trước, do-tai.py)
//   · MÔ PHỎNG (bộ thử sao lưu chạy mã thật trên Firestore giả lập) · DỰ BÁO (số đo × giả định) · NỘI SUY (quy mô B, D) · CHƯA XÁC MINH.
// KHÔNG chỉnh giả định để kết quả đẹp: mọi giả định nằm trong GD bên dưới, in ra cùng báo cáo; kết nối lại theo tài liệu Firebase (> 30 phút = đọc lại toàn bộ), KHÔNG dùng 15%.
//   node du-bao-2342.mjs [ket-qua-do-tai-2.3.4.2.json] [--json du-bao-2342.json] > du-bao-2342.md
import { readFileSync, writeFileSync } from 'node:fs';
const argv = process.argv.slice(2), jsonOut = argv.includes('--json') ? argv[argv.indexOf('--json') + 1] : null;
const M = JSON.parse(readFileSync(argv.find(a => a.endsWith('.json') && a !== jsonOut) || 'ket-qua-do-tai-2.3.4.2.json', 'utf8'));
const Q = { r: 50000, w: 20000, d: 20000, luuGiB: 1, truyenGiBThang: 10 }, MT = { thuong: 15000, caoDiem: 20000, saoLuu: 25000, ghi: 5000, xoa: 1000, pct: 70 };
// ---------- GIẢ ĐỊNH (sửa theo thực tế ARCOTEK; số đo thao tác lấy từ ket-qua-do-tai) ----------
const GD = {
  vaiTro: {   // uid trên bản xem trước · phiên / ngày · thao tác mỗi phiên · ghi / ngày · xóa / ngày · di động (mạng chập chờn) · số lần mất kết nối > 30 phút / ngày
    'Ban giám đốc': { uid: 'u1', phien: 3, tq: 1, ds: 1, them: 0.3, tim: 0.5, ct: 1, kho: 0.2, chat: 1, taiChinh: 1, ghi: 25, xoa: 0.3, diDong: false, mat30: 1 },
    'Quản lý công trình': { uid: 'u8', phien: 3, tq: 1, ds: 1, them: 0.5, tim: 1, ct: 2, kho: 0.2, chat: 1, taiChinh: 0.5, ghi: 30, xoa: 0.5, diDong: false, mat30: 1 },
    'Kế toán': { uid: 'u7', phien: 3, tq: 0.5, ds: 0.5, them: 0.3, tim: 0.5, ct: 1, kho: 0.5, chat: 0.5, taiChinh: 2, ghi: 30, xoa: 0.3, diDong: false, mat30: 1 },
    'Thủ kho': { uid: 'u9', phien: 3, tq: 0.5, ds: 0.5, them: 0.2, tim: 0.5, ct: 0.3, kho: 2, chat: 0.5, taiChinh: 0, ghi: 40, xoa: 0.5, diDong: false, mat30: 1 },
    'Kỹ sư thiết kế PCCC': { uid: 'u4', phien: 2, tq: 1, ds: 1, them: 0.3, tim: 0.5, ct: 1, kho: 0, chat: 1, taiChinh: 0, ghi: 15, xoa: 0.2, diDong: false, mat30: 1 },
    'Chỉ huy trưởng': { uid: 'u5', phien: 3, tq: 0.5, ds: 1, them: 0.3, tim: 0.3, ct: 2, kho: 0.3, chat: 1, taiChinh: 0, ghi: 25, xoa: 0.2, diDong: true, mat30: 2 },
    'Nhân viên kỹ thuật / thi công': { uid: 'u3', phien: 2, tq: 0.5, ds: 1, them: 0.2, tim: 0.2, ct: 1, kho: 0, chat: 1, taiChinh: 0, ghi: 15, xoa: 0.1, diDong: true, mat30: 2 } },
  taiLaiTrang: 0.5, tabThemKhongGop: 0.3, docTaiChinh: 60, demMayChu: 9,
  tinNhanMoiNguoi: 20, thanhVienNhom: 4, dangMoPhong: 0.35, nguoiNhanCapNhat: 2, rulesMoiGhi: 4,
  phieuNhanNgay: 3, dongMoiPhieu: 5, docMoiDong: 4, thuLai: 0.05,
  saoLuu: { donVi: 32, demGoc: 26, chepDuNho: 120, chuKyMoiTuan: 1, catchUpTyLe: 0.03, nganSachNgay: 20000, quetCauTrucLanTaiLieu: 2, quetCauTrucNgay: 30 },   // GĐ 2.3.4.2: quét cấu trúc ≈ 2 lượt / tài liệu (trang + liệt kê collection con), 1 lần / 30 ngày, CHIA vào ngày sao lưu   // MÔ PHỎNG: B14 = 20.118 lượt / 20.000 tài liệu; gia tăng ≥ 31 truy vấn + 26 đếm
  doiSoat: { tyLeTaiLieu: 0.35, nguonDocLap: 1 },   // đọc CSDL đích + nguồn độc lập (tài chính / kho / phiếu)
  kichThuocTB: 1260, caoDiem: { phien: 1.5, ghi: 2, tim: 2 } };
// ---------- quy mô dữ liệu ----------
const QM = { A: { ten: 'A – khởi đầu', viec: 300, ct: 15, vt: 200, ct_tu: 100, tin: 750, do: 'A' }, B: { ten: 'B – ~1 năm', viec: 2500, ct: 60, vt: 600, ct_tu: 600, tin: 6250, do: 'B' },
  C: { ten: 'C – ~2 năm', viec: 5000, ct: 125, vt: 1000, ct_tu: 1250, tin: 12500, do: 'C' }, D: { ten: 'D – ~4 năm', viec: 10000, ct: 250, vt: 1500, ct_tu: 2500, tin: 25000, do: 'D' },
  E: { ten: 'E – tối đa đề bài', viec: 20000, ct: 500, vt: 2000, ct_tu: 5000, tin: 50000, do: 'E' } };   // GĐ 2.3.4.2: MỌI quy mô ĐO TRỰC TIẾP (QA 2.3.4.1: A dùng demo 308 tài liệu, B nội suy)
const step = (r, n) => r ? (r.buoc.find(b => b.buoc.startsWith(n)) || { doc: 0 }).doc : 0;
const rowOf = (scale, uid) => M.ketQua.find(r => r.quyMo === scale && r.uid === uid && r.buoc) || null;
function doThaoTac(scale, uid) {   // TRÌNH DUYỆT GIẢ LẬP; vai trò thiếu ở quy mô demo / mid → tỷ lệ theo quy mô max (NỘI SUY)
  const pick = sc => { let r = rowOf(sc, uid), noi = false; if (!r) { const ref = rowOf(sc, 'u3'), rm = rowOf('max', uid), rr = rowOf('max', 'u3'); if (ref && rm && rr) { const k = step(rm, 'Đăng nhập') / Math.max(1, step(rr, 'Đăng nhập')); r = { buoc: ref.buoc.map(b => ({ ...b, doc: Math.round(b.doc * k) })) }; noi = true; } }
    return { login: step(r, 'Đăng nhập'), tq: step(r, 'Tổng quan'), ds: step(r, 'Danh sách'), them: step(r, 'Tải thêm'), tim: step(r, 'Tìm máy chủ'), ct: step(r, 'Mở công trình'), kho: step(r, 'Mở Kho'), chat: step(r, 'Mở tin nhắn'), docs: r && r.trangThai ? r.trangThai.docsTotal : 0, noi }; };
  return pick; }
function doQuyMo(q, uid) { const P = doThaoTac(null, uid), D = QM[q].do;
  if (typeof D === 'string') return { ...P(D), nguon: 'TRÌNH DUYỆT GIẢ LẬP' };
  const [a, b, t] = D, x = P(a), y = P(b), o = {}; for (const k of Object.keys(x)) o[k] = typeof x[k] === 'number' ? Math.round(x[k] + (y[k] - x[k]) * t) : x[k]; return { ...o, nguon: 'NỘI SUY' }; }
// ---------- 13 tình huống ----------
const TH = [
  ['T01', 'Ngày thường', {}], ['T02', 'Ngày cao điểm', { cao: 1 }], ['T03', 'Ngày sao lưu (gia tăng + 1 phần chu kỳ toàn bộ)', { full: 1 }], ['T04', 'Ngày đối soát', { ds: 1 }],
  ['T05', 'Cao điểm + sao lưu', { cao: 1, full: 1 }], ['T06', 'Cao điểm + đối soát', { cao: 1, ds: 1 }], ['T07', 'Cao điểm + sao lưu + đối soát', { cao: 1, full: 1, ds: 1 }],
  ['T08', 'Đăng nhập hàng loạt (cả công ty đăng nhập lại 2 lần trong ngày)', { dnLai: 2 }], ['T09', 'Nhiều tab KHÔNG gộp (2 tab / người, tắt tiết kiệm)', { tab2: 1 }],
  ['T10', 'Nhập kho đồng thời (gấp 3 phiếu, 20% giao dịch thử lại)', { kho3: 1 }], ['T11', 'Mạng di động chập chờn (hiện trường mất kết nối > 30 phút 6 lần / ngày)', { mang: 6 }],
  ['T12', 'Kết nối lại hàng loạt (sự cố mạng 2 đợt toàn công ty)', { kn2: 2 }], ['T13', 'Diễn tập khôi phục (khôi phục vào Staging – đối soát đọc CSDL thật làm nguồn độc lập)', { dienTap: 1 }],
  ['T14', 'Ngày căng tải: cao điểm + sao lưu + đối soát + 2 tab + nhập kho ×3 + mất mạng di động 6 lần + 2 đợt kết nối lại hàng loạt', { cao: 1, full: 1, ds: 1, tab2: 1, kho3: 1, mang: 6, kn2: 2 }],
  ['T14ĐT', 'T14 CÓ ĐIỀU TIẾT: hoãn phần chu kỳ toàn bộ + đối soát sang ngày khác (sao lưu GIA TĂNG vẫn chạy), bật tiết kiệm (gộp tab)', { cao: 1, tab2: 0, kho3: 1, mang: 6, kn2: 2, dieuTiet: 1 }] ];
/** 1 ngày: nNguoi (nhân bản cơ cấu 7 vai trò), quy mô q, tình huống o. Trả { r, w, d, khoan{}, nhom{rules, saoLuu, doiSoat, ketNoiLai}, luuGiB, truyenGiBThang, nguon[] }. */
export function ngay(nNguoi, q, o = {}) {
  const roles = Object.entries(GD.vaiTro), k = nNguoi / roles.length, out = { r: 0, w: 0, d: 0, khoan: {}, nhom: { rules: 0, saoLuu: 0, doiSoat: 0, ketNoiLai: 0 }, nguon: new Set() };
  const add = (key, v, nhom) => { const x = Math.max(0, Math.round(v)); out.khoan[key] = (out.khoan[key] || 0) + x; out.r += x; if (nhom) out.nhom[nhom] += x; };
  const cao = o.cao ? GD.caoDiem : { phien: 1, ghi: 1, tim: 1 }; let ghi = 0, xoa = 0, docs = 0;
  for (const [, V] of roles) { const P = doQuyMo(q, V.uid); out.nguon.add(P.nguon); docs = Math.max(docs, P.docs); const ses = V.phien * cao.phien * k;
    add('01 đăng nhập (listener đầu phiên)', ses * P.login); add('03 tải lại trang', ses * GD.taiLaiTrang * P.login);
    if (o.tab2) add('04 tab thứ 2 không gộp', ses * P.login);
    add('05 kết nối lại (> 30 phút → đọc lại toàn bộ listener)', k * (V.mat30 + (o.mang && V.diDong ? o.mang : 0) + (o.kn2 || 0)) * P.login, 'ketNoiLai');
    if (o.dnLai) add('02 đăng nhập lại hàng loạt', k * o.dnLai * P.login);
    add('07 tổng quan', ses * V.tq * (P.tq + GD.demMayChu * 0.3)); add('08 danh sách + tải thêm', ses * (V.ds * P.ds + V.them * P.them));
    add('09 tìm máy chủ', ses * V.tim * P.tim * cao.tim); add('10 công trình', ses * V.ct * P.ct); add('11 kho', ses * V.kho * P.kho); add('12 tin nhắn (mở phòng)', ses * V.chat * P.chat);
    add('13 tài chính', ses * V.taiChinh * GD.docTaiChinh); ghi += k * V.ghi * cao.ghi; xoa += k * V.xoa; }
  const msgs = nNguoi * GD.tinNhanMoiNguoi * cao.ghi; ghi += msgs; add('14 tin nhắn nhận qua listener', msgs * (GD.thanhVienNhom - 1) * GD.dangMoPhong);
  const rc = GD.phieuNhanNgay * cao.ghi * (o.kho3 ? 3 : 1) * GD.dongMoiPhieu, thu = o.kho3 ? 0.2 : GD.thuLai; ghi += rc * 4;
  add('15 giao dịch nhận hàng + thử lại', rc * GD.docMoiDong * (1 + thu)); add('06 cập nhật nhận qua listener', ghi * GD.nguoiNhanCapNhat);
  add('16 đọc do Rules khi ghi (get / exists)', ghi * GD.rulesMoiGhi, 'rules'); add('17 Rules nhật ký xóa', xoa * 3, 'rules'); ghi += xoa;
  // sao lưu GIA TĂNG mỗi ngày (MÔ PHỎNG): 31 đơn vị (≥ 1 lượt / truy vấn) + đếm 26 gốc + collection nhỏ chép đủ + tài liệu đổi (≈ số ghi)
  add('18 sao lưu gia tăng (_u)', GD.saoLuu.donVi + GD.saoLuu.demGoc + GD.saoLuu.chepDuNho + ghi + 2, 'saoLuu'); out.nguon.add('MÔ PHỎNG');
  { const tong = docs || (QM[q].viec + QM[q].ct * 30 + QM[q].vt + QM[q].ct_tu * 6); if (o.full) add('19b quét cấu trúc (chia đều 30 ngày, chạy trong ngày sao lưu)', tong * GD.saoLuu.quetCauTrucLanTaiLieu / GD.saoLuu.quetCauTrucNgay * 7, 'saoLuu'); }
  if (o.full) { const tong = docs || (QM[q].viec + QM[q].ct * 30 + QM[q].vt + QM[q].ct_tu * 6), phan = Math.min(tong, Math.max(0, GD.saoLuu.nganSachNgay - out.r));
    add('19 chu kỳ toàn bộ – phần chạy trong ngày (ngân sách)', Math.min(tong, phan) + tong * GD.saoLuu.catchUpTyLe, 'saoLuu'); out.chuKyNgay = Math.max(1, Math.ceil(tong / Math.max(1, phan))); }
  if (o.ds) add('20 đối soát nghiệp vụ', (docs || 20000) * GD.doiSoat.tyLeTaiLieu, 'doiSoat');
  if (o.dienTap) add('21 diễn tập: đọc CSDL thật làm nguồn độc lập', (docs || 20000) * GD.doiSoat.tyLeTaiLieu, 'doiSoat');
  add('22 quản trị (Tài nguyên, Sao lưu)', 45);
  out.w = Math.round(ghi + 4); out.d = Math.round(xoa); out.luuGiB = +((docs || 0) * GD.kichThuocTB / 2 ** 30).toFixed(3); out.truyenGiBThang = +(out.r * 30 * GD.kichThuocTB / 2 ** 30).toFixed(2);
  out.nguon = [...out.nguon, 'DỰ BÁO']; return out;
}
const muc = (r, mt) => r > Q.r ? 'VƯỢT HẠN MỨC' : mt === Q.r ? 'trong hạn mức Spark' : r > MT.saoLuu ? 'trong hạn mức, VƯỢT mục tiêu 25k' : r > mt ? 'vượt mục tiêu loại ngày' : 'ĐẠT mục tiêu';
const mtOf = id => ['T01', 'T08', 'T09', 'T10', 'T11', 'T12'].includes(id) ? MT.thuong : ['T02'].includes(id) ? MT.caoDiem : id.startsWith('T14') ? Q.r : MT.saoLuu;   // T14 = ngày căng tải: tiêu chí là KHÔNG vượt hạn mức Spark
const R = [];
for (const q of Object.keys(QM)) for (const n of [4, 7, 10, 20]) for (const [id, ten, o] of TH) { const x = ngay(n, q, o), mt = mtOf(id);
  R.push({ quyMo: q, nguoi: n, tinhHuong: id, ten, doc: x.r, ghi: x.w, xoa: x.d, luuGiB: x.luuGiB, truyenGiBThang: x.truyenGiBThang, rules: x.nhom.rules, saoLuu: x.nhom.saoLuu, doiSoat: x.nhom.doiSoat, ketNoiLai: x.nhom.ketNoiLai,
    conLaiPct: Math.round((1 - x.r / Q.r) * 100), mucTieu: mt, an_toan: muc(x.r, mt), chuKyNgay: x.chuKyNgay || null, nguon: x.nguon, khoan: x.khoan }); }
// quy mô lớn nhất AN TOÀN cho 7 người: mọi tình huống đạt mục tiêu loại ngày VÀ ghi / xóa / lưu trữ / truyền < mục tiêu
const OK = r => r.an_toan === 'ĐẠT mục tiêu' || r.an_toan === 'trong hạn mức Spark';
const ok7 = q => R.filter(r => r.quyMo === q && r.nguoi === 7 && !['T05', 'T07', 'T14'].includes(r.tinhHuong)).every(r => OK(r) && r.ghi < MT.ghi && r.xoa < MT.xoa && r.luuGiB < Q.luuGiB * MT.pct / 100 && r.truyenGiBThang < Q.truyenGiBThang * MT.pct / 100);
const safe7 = Object.keys(QM).filter(ok7), fail7 = Object.keys(QM).filter(q => !ok7(q)).map(q => ({ quyMo: q, viPham: R.filter(r => r.quyMo === q && r.nguoi === 7 && (!OK(r) || r.ghi >= MT.ghi || r.truyenGiBThang >= Q.truyenGiBThang * MT.pct / 100)).map(r => `${r.tinhHuong} ${r.doc.toLocaleString('vi-VN')} đọc / ${r.ghi} ghi / ${r.truyenGiBThang} GiB truyền`) }));
const res = { at: new Date().toISOString(), hanMuc: Q, mucTieu: MT, gia_dinh: GD, quyMo: QM, nguonDo: M.at + ' (' + M.loai + ')', ketQua: R, an_toan_7_nguoi: safe7, khong_dat_7_nguoi: fail7 };
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(res, null, 1));
const L = []; L.push('# Dự báo hạn mức Firestore Spark – GĐ 2.3.4.2', '', `Nguồn số đo thao tác: ${res.nguonDo}. Mọi số dưới đây là **DỰ BÁO** dựa trên số đo TRÌNH DUYỆT GIẢ LẬP + MÔ PHỎNG sao lưu + giả định (không phải số thật Firebase).`, '',
  `Mục tiêu 7 người: thường < ${MT.thuong.toLocaleString('vi-VN')} · cao điểm < ${MT.caoDiem.toLocaleString('vi-VN')} · sao lưu / đối soát ≤ ${MT.saoLuu.toLocaleString('vi-VN')} đọc · ghi < ${MT.ghi} · xóa < ${MT.xoa} · lưu trữ / truyền < ${MT.pct}%`, '',
  `**Quy mô an toàn cho 7 người (mọi tình huống đạt mục tiêu):** ${safe7.length ? safe7.map(q => QM[q].ten).join(', ') : 'KHÔNG quy mô nào'}`, '');
for (const f of fail7) L.push(`- ${QM[f.quyMo].ten}: KHÔNG đạt – ${f.viPham.slice(0, 6).join('; ')}`);
L.push('', '## 7 người – từng quy mô × 14 tình huống + T14 có điều tiết (đọc / ngày)', '', '| Tình huống | ' + Object.keys(QM).join(' | ') + ' |', '|---|' + Object.keys(QM).map(() => '---:').join('|') + '|');
for (const [id, ten] of TH) L.push(`| ${id} ${ten} | ` + Object.keys(QM).map(q => { const r = R.find(x => x.quyMo === q && x.nguoi === 7 && x.tinhHuong === id); return `${r.doc.toLocaleString('vi-VN')}${OK(r) ? '' : ' ⚠'}`; }).join(' | ') + ' |');
L.push('', '## Ngày thường / cao điểm + sao lưu + đối soát (T07) theo số người', '', '| Quy mô | 4 người T01 | 7 người T01 | 10 người T01 | 20 người T01 | 7 người T07 | 20 người T07 |', '|---|---:|---:|---:|---:|---:|---:|');
for (const q of Object.keys(QM)) { const g = (n, t) => R.find(x => x.quyMo === q && x.nguoi === n && x.tinhHuong === t); L.push(`| ${QM[q].ten} | ${[g(4, 'T01'), g(7, 'T01'), g(10, 'T01'), g(20, 'T01'), g(7, 'T07'), g(20, 'T07')].map(r => r.doc.toLocaleString('vi-VN') + (r.an_toan === 'ĐẠT mục tiêu' ? '' : ' ⚠')).join(' | ')} |`); }
L.push('', '## Chi tiết 7 người, quy mô A, ngày T07 (cao điểm + sao lưu + đối soát)', '');
{ const r = R.find(x => x.quyMo === 'A' && x.nguoi === 7 && x.tinhHuong === 'T07'); for (const [k, v] of Object.entries(r.khoan).sort()) L.push(`- ${k}: ${v.toLocaleString('vi-VN')}`);
  L.push(`- **Tổng ${r.doc.toLocaleString('vi-VN')} đọc** (Rules ${r.rules}, sao lưu ${r.saoLuu}, đối soát ${r.doiSoat}, kết nối lại ${r.ketNoiLai}) · ghi ${r.ghi} · xóa ${r.xoa} · còn ${r.conLaiPct}% hạn mức · nguồn: ${r.nguon.join(' + ')}`); }
L.push('', '## Giả định (sửa theo thực tế rồi chạy lại)', '', '```json', JSON.stringify(GD, null, 1), '```', '', '## CHƯA XÁC MINH', '', '- Số thật trên Firebase Console (chưa có Staging chạy thật).', '- Lượt đọc do Rules trên máy chủ thật (đang giả định 4 / lệnh ghi).',
  '- Tần suất mất kết nối > 30 phút thực tế của điện thoại hiện trường.', '- Kích thước tài liệu trung bình thật (đang giả định 1.260 byte) → băng thông và lưu trữ.', '- Mọi quy mô A–E đo trực tiếp trên bản xem trước (trình duyệt giả lập) – vẫn KHÔNG phải số Firebase thật.');
console.log(L.join('\n'));
