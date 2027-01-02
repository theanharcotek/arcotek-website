// BỘ QUẢN LÝ NGÂN SÁCH ĐỌC TẬP TRUNG – GĐ 2.3.4.3 (sửa P1: quét 80 notes với ngân sách 25 đã tiêu 88).
// Dùng chung cho: sao lưu toàn bộ / gia tăng, kiểm kê (quét cấu trúc), xác minh, đối soát, khôi phục, dọn dẹp, lập kế hoạch.
//  • Ngân sách THEO LẦN CHẠY (--ngan-sach) + THEO NGÀY HẠN MỨC (--ngan-sach-ngay, ngày theo giờ Thái Bình Dương như Firebase) + DỰ PHÒNG (--du-phong).
//  • KIỂM TRƯỚC khi gửi: thư viện hỏi conLai() rồi đặt cỡ trang ≤ conLai(); không đủ cho thao tác tối thiểu → PAUSED (không gửi gì).
//  • GHI SAU khi gửi: dung(n, loai) – sổ tách: doDuoc (đếm từ kết quả trả về), uocTinh (quy ước tính phí cho RPC liệt kê), chuaXacDinh (lần chạy chết giữa chừng).
//  • NHIỀU TIẾN TRÌNH: mỗi lần chạy ĐẶT CHỖ ngân sách của mình trong sổ ngày (khóa tệp O_EXCL) trước khi đọc – tiến trình khác thấy phần đã đặt, không tiêu trùng.
//  • MẤT ĐIỆN / SIGKILL: tiến trình cập nhật số đã tiêu (đo độc lập) vào chỗ đặt mỗi giây; chỗ đặt của tiến trình chết (pid không còn / quá 6 giờ) được tính
//    BẢO THỦ = số đã cập nhật + tối đa 1 trang đọc (BIEN_CHUA_DO), phần biên ghi "chuaXacDinh".
// GIỚI HẠN (ghi rõ, không che): bộ đếm phía máy khách KHÔNG phải hóa đơn Firebase. Không đo được: lượt đọc do Rules khi ghi (get/exists), lần SDK tự thử lại ở tầng
//   gRPC, phí liệt kê collection (ListCollectionIds) / tài liệu thiếu (ListDocuments showMissing) – dùng quy ước bảo thủ 1 lượt / yêu cầu, 1 lượt / mục trả về.
import { openSync, closeSync, unlinkSync, readFileSync, writeFileSync, existsSync, renameSync, statSync } from 'node:fs';
export const GIO_SO = 'America/Los_Angeles';
/** Lượt có thể đã tiêu sau lần cập nhật sổ cuối của tiến trình chết (≤ 1 trang đọc tối đa) – tính BẢO THỦ là đã tiêu. */
export const BIEN_CHUA_DO = 500;
let dongHo = () => new Date();
/** CHỈ bộ thử: đặt đồng hồ (kiểm đổi ngày hạn mức theo America/Los_Angeles). null = đồng hồ thật. */
export const datDongHo = fn => { dongHo = fn || (() => new Date()); };
export const ngayHanMuc = (d = dongHo()) => new Intl.DateTimeFormat('en-CA', { timeZone: GIO_SO }).format(d);
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const pidSong = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
/** Khóa tệp ngắn (vài ms) quanh mỗi lần đọc-sửa-ghi sổ. */
function voiKhoa(file, fn) { const L = file + '.khoa'; let fd = null;
  for (let i = 0; i < 400; i++) { try { fd = openSync(L, 'wx'); break; } catch (e) { if (e.code !== 'EEXIST') throw e; try { if (Date.now() - statSync(L).mtimeMs > 30e3) unlinkSync(L); } catch {} sleep(25); } }
  if (fd === null) throw Error('khong-lay-duoc-khoa-so-ngan-sach: ' + L);
  try { return fn(); } finally { closeSync(fd); try { unlinkSync(L); } catch {} } }
const doc = (file, ngay) => { const x = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}; return x.ngay === ngay ? x : { ngay, daDung: 0, doDuoc: 0, uocTinh: 0, chuaXacDinh: 0, datCho: [], lan: [], truoc: x.ngay ? { ngay: x.ngay, daDung: x.daDung } : null }; };
const ghi = (file, x) => { writeFileSync(file + '.tmp', JSON.stringify(x, null, 1)); renameSync(file + '.tmp', file); };
/** Giải phóng chỗ đặt của tiến trình đã chết / quá hạn: tính BẢO THỦ là đã tiêu hết phần đặt. */
function donCho(x, now = Date.now()) { const con = [];
  for (const c of x.datCho || []) { if (pidSong(c.pid) && now - c.luc < 6 * 3600e3) { con.push(c); continue; }
    const tieu = Math.min(c.dat, (c.daDung || 0) + BIEN_CHUA_DO); x.daDung += tieu; x.chuaXacDinh += tieu - (c.daDung || 0); x.lan.push({ luc: new Date(now).toISOString(), viec: c.viec + ' (tiến trình dừng đột ngột)', luot: tieu, chuaXacDinh: tieu - (c.daDung || 0), pid: c.pid }); }
  x.datCho = con; return x; }
/** Đọc tình trạng sổ (không đặt chỗ). */
export function tinhTrang(file, { ngay = ngayHanMuc() } = {}) { return voiKhoa(file, () => { const x = donCho(doc(file, ngay)); ghi(file, x); return { ...x, dangDat: x.datCho.reduce((s, c) => s + c.dat, 0) }; }); }
/** Tạo ngân sách cho MỘT lần chạy. so: đường dẫn sổ ngày (null = chỉ theo lần). Trả { conLai(), dung(n, loai), xin(n), ketToan(them), tong, theoLoai, ... }. */
export function taoNganSach({ lanChay = Infinity, ngay = Infinity, duPhong = 0, so = null, viec = 'viec', pid = process.pid } = {}) {
  const nh = ngayHanMuc(); let dat = lanChay, conNgay = Infinity;
  if (so) voiKhoa(so, () => { const x = donCho(doc(so, nh)), dangDat = x.datCho.reduce((s, c) => s + c.dat, 0);
    conNgay = Math.max(0, ngay - duPhong - x.daDung - dangDat); dat = Math.max(0, Math.min(lanChay, conNgay));
    x.datCho.push({ pid, viec, dat, daDung: 0, luc: Date.now() }); ghi(so, x); });
  else dat = Math.max(0, Math.min(lanChay, ngay - duPhong));
  const N = { tong: 0, theoLoai: {}, doDuoc: 0, uocTinh: 0, dat, ngayHanMuc: nh, gioiHanLan: lanChay, gioiHanNgay: ngay, duPhong, conNgayKhiBatDau: conNgay, xong: false };
  let lanCuoiGhi = Date.now();
  const capNhatCho = (force = false) => { if (!so || (!force && Date.now() - lanCuoiGhi < 2000)) return; lanCuoiGhi = Date.now();
    voiKhoa(so, () => { const x = doc(so, ngayHanMuc()), c = (x.datCho || []).find(c => c.pid === pid && c.viec === viec); if (c) { c.daDung = N.tong; c.luc = Date.now(); ghi(so, x); } }); };
  N.conLai = () => Math.max(0, dat - N.tong);
  N.capNhat = n => { if (n > N.tong) N.tong = n; capNhatCho(true); };
  N.xin = n => n <= N.conLai();
  N.dung = (n, loai = 'khac', cach = 'doDuoc') => { N.tong += n; N.theoLoai[loai] = (N.theoLoai[loai] || 0) + n; N[cach === 'uocTinh' ? 'uocTinh' : 'doDuoc'] += n; capNhatCho(); };
  /** Kết toán: chuyển chỗ đặt thành số đã tiêu thật (tong hoặc số đo độc lập nếu lớn hơn). */
  N.ketToan = (them = {}) => { if (N.xong) return; N.xong = true; if (!so) return;
    // qua ngày hạn mức giữa lần chạy: tính vào ngày KẾT THÚC (bảo thủ cho ngày mới)
    voiKhoa(so, () => { const x = doc(so, ngayHanMuc()); x.datCho = (x.datCho || []).filter(c => !(c.pid === pid && c.viec === viec)); donCho(x);
      const luot = Math.max(N.tong, them.doDocLap || 0); x.daDung += luot; x.doDuoc += N.doDuoc; x.uocTinh += N.uocTinh;
      x.lan.push({ luc: new Date().toISOString(), viec, luot, theoLoai: N.theoLoai, datCho: dat, ...them }); if (x.lan.length > 500) x.lan = x.lan.slice(-500); ghi(so, x); }); };
  return N;
}
/** GĐ 2.3.5.4 – ghi nhận phần ĐÃ DÙNG NGOÀI bộ khôi phục vào sổ ngày (vd lượt ghi của ứng dụng trước sự cố lấy từ Firebase Console › Usage,
 *  lượt ghi chuyển đổi / tách tài chính, tài liệu hệ thống). Mỗi khóa (khoa) chỉ ghi một lần / ngày – chạy lại không cộng trùng. */
export function ghiNhanNgoai(file, { luot, viec, khoa = viec, ngay = ngayHanMuc() }) { if (!(luot >= 0)) throw Error('luot-khong-hop-le');
  return voiKhoa(file, () => { const x = donCho(doc(file, ngay)); if ((x.lan || []).some(l => l.khoaNgoai === khoa)) return { daCo: true, daDung: x.daDung };
    x.daDung += luot; x.lan.push({ luc: dongHo().toISOString(), viec, luot, khoaNgoai: khoa, ngoai: true }); ghi(file, x); return { daCo: false, daDung: x.daDung }; }); }
