# Dự báo hạn mức Firestore Spark – GĐ 2.3.4.1

Nguồn số đo thao tác: 2026-12-29T00:29:52 (SỐ ĐO MÔ PHỎNG (bản xem trước, Firestore giả lập trong trình duyệt)). Mọi số dưới đây là **DỰ BÁO** dựa trên số đo TRÌNH DUYỆT GIẢ LẬP + MÔ PHỎNG sao lưu + giả định (không phải số thật Firebase).

Mục tiêu 7 người: thường < 15.000 · cao điểm < 20.000 · sao lưu / đối soát ≤ 25.000 đọc · ghi < 5000 · xóa < 1000 · lưu trữ / truyền < 70%

**Quy mô an toàn cho 7 người (mọi tình huống đạt mục tiêu):** A – khởi đầu, B – ~1 năm

- C – ~2 năm (¼ tối đa): KHÔNG đạt – T02 21.297 đọc / 766 ghi / 0.75 GiB truyền; T06 25.561 đọc / 766 ghi / 0.9 GiB truyền; T07 25.927 đọc / 766 ghi / 0.91 GiB truyền; T08 16.410 đọc / 386 ghi / 0.58 GiB truyền; T09 17.598 đọc / 386 ghi / 0.62 GiB truyền; T11 15.428 đọc / 386 ghi / 0.54 GiB truyền
- D – ~4 năm: KHÔNG đạt – T01 16.960 đọc / 386 ghi / 0.6 GiB truyền; T02 26.199 đọc / 766 ghi / 0.92 GiB truyền; T04 25.339 đọc / 386 ghi / 0.89 GiB truyền; T05 26.917 đọc / 766 ghi / 0.95 GiB truyền; T06 34.578 đọc / 766 ghi / 1.22 GiB truyền; T07 35.296 đọc / 766 ghi / 1.24 GiB truyền
- E – tối đa đề bài: KHÔNG đạt – T01 23.942 đọc / 386 ghi / 0.84 GiB truyền; T02 36.112 đọc / 766 ghi / 1.27 GiB truyền; T03 25.376 đọc / 386 ghi / 0.89 GiB truyền; T04 40.676 đọc / 386 ghi / 1.43 GiB truyền; T05 37.546 đọc / 766 ghi / 1.32 GiB truyền; T06 52.846 đọc / 766 ghi / 1.86 GiB truyền

## 7 người – từng quy mô × 13 tình huống (đọc / ngày)

| Tình huống | A | B | C | D | E |
|---|---:|---:|---:|---:|---:|
| T01 Ngày thường | 7.262 | 10.075 | 13.514 | 16.960 ⚠ | 23.942 ⚠ |
| T02 Ngày cao điểm | 12.113 | 16.250 | 21.297 ⚠ | 26.199 ⚠ | 36.112 ⚠ |
| T03 Ngày sao lưu (gia tăng + 1 phần chu kỳ toàn bộ) | 7.579 | 15.897 | 20.411 | 20.763 | 25.376 ⚠ |
| T04 Ngày đối soát | 7.370 | 12.053 | 17.778 | 25.339 ⚠ | 40.676 ⚠ |
| T05 Cao điểm + sao lưu | 12.430 | 20.215 | 21.663 | 26.917 ⚠ | 37.546 ⚠ |
| T06 Cao điểm + đối soát | 12.221 | 18.228 | 25.561 ⚠ | 34.578 ⚠ | 52.846 ⚠ |
| T07 Cao điểm + sao lưu + đối soát | 12.538 | 22.193 | 25.927 ⚠ | 35.296 ⚠ | 54.280 ⚠ |
| T08 Đăng nhập hàng loạt (cả công ty đăng nhập lại 2 lần trong ngày) | 8.326 | 11.963 | 16.410 ⚠ | 21.080 ⚠ | 30.540 ⚠ |
| T09 Nhiều tab KHÔNG gộp (2 tab / người, tắt tiết kiệm) | 8.739 | 12.724 | 17.598 ⚠ | 22.754 ⚠ | 33.199 ⚠ |
| T10 Nhập kho đồng thời (gấp 3 phiếu, 20% giao dịch thử lại) | 8.255 | 11.068 | 14.507 | 17.953 ⚠ | 24.935 ⚠ |
| T11 Mạng di động chập chờn (hiện trường mất kết nối > 30 phút 6 lần / ngày) | 8.138 | 11.419 | 15.428 ⚠ | 19.804 ⚠ | 28.658 ⚠ |
| T12 Kết nối lại hàng loạt (sự cố mạng 2 đợt toàn công ty) | 8.326 | 11.963 | 16.410 ⚠ | 21.080 ⚠ | 30.540 ⚠ |
| T13 Diễn tập khôi phục (khôi phục vào Staging – đối soát đọc CSDL thật làm nguồn độc lập) | 7.370 | 12.053 | 17.778 | 25.339 ⚠ | 40.676 ⚠ |

## Ngày thường / cao điểm + sao lưu + đối soát (T07) theo số người

| Quy mô | 4 người T01 | 7 người T01 | 10 người T01 | 20 người T01 | 7 người T07 | 20 người T07 |
|---|---:|---:|---:|---:|---:|---:|
| A – khởi đầu | 4.452 | 7.262 | 10.069 | 19.428 ⚠ | 12.538 | 32.507 ⚠ |
| B – ~1 năm | 6.057 | 10.075 | 14.094 | 27.468 ⚠ | 22.193 | 46.357 ⚠ |
| C – ~2 năm (¼ tối đa) | 8.024 | 13.514 | 19.001 ⚠ | 37.290 ⚠ | 25.927 ⚠ | 63.264 ⚠ |
| D – ~4 năm | 9.993 | 16.960 ⚠ | 23.929 ⚠ | 47.146 ⚠ | 35.296 ⚠ | 81.734 ⚠ |
| E – tối đa đề bài | 13.983 | 23.942 ⚠ | 33.895 ⚠ | 67.082 ⚠ | 54.280 ⚠ | 119.119 ⚠ |

## Chi tiết 7 người, quy mô A, ngày T07 (cao điểm + sao lưu + đối soát)

- 01 đăng nhập (listener đầu phiên): 2.217
- 03 tải lại trang: 1.108
- 05 kết nối lại (> 30 phút → đọc lại toàn bộ listener): 678
- 06 cập nhật nhận qua listener: 1.520
- 07 tổng quan: 54
- 08 danh sách + tải thêm: 24
- 09 tìm máy chủ: 484
- 10 công trình: 587
- 11 kho: 44
- 12 tin nhắn (mở phòng): 0
- 13 tài chính: 945
- 14 tin nhắn nhận qua listener: 294
- 15 giao dịch nhận hàng + thử lại: 126
- 16 đọc do Rules khi ghi (get / exists): 3.040
- 17 Rules nhật ký xóa: 6
- 18 sao lưu gia tăng (_u): 941
- 19 chu kỳ toàn bộ – phần chạy trong ngày (ngân sách): 317
- 20 đối soát nghiệp vụ: 108
- 22 quản trị (Tài nguyên, Sao lưu): 45
- **Tổng 12.538 đọc** (Rules 3046, sao lưu 1258, đối soát 108, kết nối lại 678) · ghi 766 · xóa 2 · còn 75% hạn mức · nguồn: TRÌNH DUYỆT GIẢ LẬP + MÔ PHỎNG + DỰ BÁO

## Giả định (sửa theo thực tế rồi chạy lại)

```json
{
 "vaiTro": {
  "Ban giám đốc": {
   "uid": "u1",
   "phien": 3,
   "tq": 1,
   "ds": 1,
   "them": 0.3,
   "tim": 0.5,
   "ct": 1,
   "kho": 0.2,
   "chat": 1,
   "taiChinh": 1,
   "ghi": 25,
   "xoa": 0.3,
   "diDong": false,
   "mat30": 1
  },
  "Quản lý công trình": {
   "uid": "u8",
   "phien": 3,
   "tq": 1,
   "ds": 1,
   "them": 0.5,
   "tim": 1,
   "ct": 2,
   "kho": 0.2,
   "chat": 1,
   "taiChinh": 0.5,
   "ghi": 30,
   "xoa": 0.5,
   "diDong": false,
   "mat30": 1
  },
  "Kế toán": {
   "uid": "u7",
   "phien": 3,
   "tq": 0.5,
   "ds": 0.5,
   "them": 0.3,
   "tim": 0.5,
   "ct": 1,
   "kho": 0.5,
   "chat": 0.5,
   "taiChinh": 2,
   "ghi": 30,
   "xoa": 0.3,
   "diDong": false,
   "mat30": 1
  },
  "Thủ kho": {
   "uid": "u9",
   "phien": 3,
   "tq": 0.5,
   "ds": 0.5,
   "them": 0.2,
   "tim": 0.5,
   "ct": 0.3,
   "kho": 2,
   "chat": 0.5,
   "taiChinh": 0,
   "ghi": 40,
   "xoa": 0.5,
   "diDong": false,
   "mat30": 1
  },
  "Kỹ sư thiết kế PCCC": {
   "uid": "u4",
   "phien": 2,
   "tq": 1,
   "ds": 1,
   "them": 0.3,
   "tim": 0.5,
   "ct": 1,
   "kho": 0,
   "chat": 1,
   "taiChinh": 0,
   "ghi": 15,
   "xoa": 0.2,
   "diDong": false,
   "mat30": 1
  },
  "Chỉ huy trưởng": {
   "uid": "u5",
   "phien": 3,
   "tq": 0.5,
   "ds": 1,
   "them": 0.3,
   "tim": 0.3,
   "ct": 2,
   "kho": 0.3,
   "chat": 1,
   "taiChinh": 0,
   "ghi": 25,
   "xoa": 0.2,
   "diDong": true,
   "mat30": 2
  },
  "Nhân viên kỹ thuật / thi công": {
   "uid": "u3",
   "phien": 2,
   "tq": 0.5,
   "ds": 1,
   "them": 0.2,
   "tim": 0.2,
   "ct": 1,
   "kho": 0,
   "chat": 1,
   "taiChinh": 0,
   "ghi": 15,
   "xoa": 0.1,
   "diDong": true,
   "mat30": 2
  }
 },
 "taiLaiTrang": 0.5,
 "tabThemKhongGop": 0.3,
 "docTaiChinh": 60,
 "demMayChu": 9,
 "tinNhanMoiNguoi": 20,
 "thanhVienNhom": 4,
 "dangMoPhong": 0.35,
 "nguoiNhanCapNhat": 2,
 "rulesMoiGhi": 4,
 "phieuNhanNgay": 3,
 "dongMoiPhieu": 5,
 "docMoiDong": 4,
 "thuLai": 0.05,
 "saoLuu": {
  "donVi": 31,
  "demGoc": 26,
  "chepDuNho": 120,
  "chuKyMoiTuan": 1,
  "catchUpTyLe": 0.03,
  "nganSachNgay": 20000
 },
 "doiSoat": {
  "tyLeTaiLieu": 0.35,
  "nguonDocLap": 1
 },
 "kichThuocTB": 1260,
 "caoDiem": {
  "phien": 1.5,
  "ghi": 2,
  "tim": 2
 }
}
```

## CHƯA XÁC MINH

- Số thật trên Firebase Console (chưa có Staging chạy thật).
- Lượt đọc do Rules trên máy chủ thật (đang giả định 4 / lệnh ghi).
- Tần suất mất kết nối > 30 phút thực tế của điện thoại hiện trường.
- Kích thước tài liệu trung bình thật (đang giả định 1.260 byte) → băng thông và lưu trữ.
- Quy mô B và D là NỘI SUY giữa các quy mô đã đo.
