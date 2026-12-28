# Dự báo hạn mức Firestore Spark – GĐ 2.3.4.2

Nguồn số đo thao tác: 2026-12-29T01:41:12 (SỐ ĐO MÔ PHỎNG (bản xem trước, Firestore giả lập trong trình duyệt)). Mọi số dưới đây là **DỰ BÁO** dựa trên số đo TRÌNH DUYỆT GIẢ LẬP + MÔ PHỎNG sao lưu + giả định (không phải số thật Firebase).

Mục tiêu 7 người: thường < 15.000 · cao điểm < 20.000 · sao lưu / đối soát ≤ 25.000 đọc · ghi < 5000 · xóa < 1000 · lưu trữ / truyền < 70%

**Quy mô an toàn cho 7 người (mọi tình huống đạt mục tiêu):** A – khởi đầu

- B – ~1 năm: KHÔNG đạt – T05 25.964 đọc / 766 ghi / 0.91 GiB truyền; T07 30.453 đọc / 766 ghi / 1.07 GiB truyền; T09 15.883 đọc / 386 ghi / 0.56 GiB truyền
- C – ~2 năm: KHÔNG đạt – T02 22.437 đọc / 766 ghi / 0.79 GiB truyền; T03 26.874 đọc / 386 ghi / 0.95 GiB truyền; T05 34.953 đọc / 766 ghi / 1.23 GiB truyền; T06 31.257 đọc / 766 ghi / 1.1 GiB truyền; T07 43.773 đọc / 766 ghi / 1.54 GiB truyền; T08 17.542 đọc / 386 ghi / 0.62 GiB truyền
- D – ~4 năm: KHÔNG đạt – T01 18.295 đọc / 386 ghi / 0.64 GiB truyền; T02 28.019 đọc / 766 ghi / 0.99 GiB truyền; T03 42.923 đọc / 386 ghi / 1.51 GiB truyền; T04 35.650 đọc / 386 ghi / 1.26 GiB truyền; T05 52.647 đọc / 766 ghi / 1.85 GiB truyền; T06 45.374 đọc / 766 ghi / 1.6 GiB truyền
- E – tối đa đề bài: KHÔNG đạt – T01 25.844 đọc / 386 ghi / 0.91 GiB truyền; T02 38.736 đọc / 766 ghi / 1.36 GiB truyền; T03 74.449 đọc / 386 ghi / 2.62 GiB truyền; T04 60.096 đọc / 386 ghi / 2.12 GiB truyền; T05 87.341 đọc / 766 ghi / 3.07 GiB truyền; T06 72.988 đọc / 766 ghi / 2.57 GiB truyền

## 7 người – từng quy mô × 14 tình huống + T14 có điều tiết (đọc / ngày)

| Tình huống | A | B | C | D | E |
|---|---:|---:|---:|---:|---:|
| T01 Ngày thường | 11.239 | 12.404 | 14.358 | 18.295 ⚠ | 25.844 ⚠ |
| T02 Ngày cao điểm | 17.960 | 19.594 | 22.437 ⚠ | 28.019 ⚠ | 38.736 ⚠ |
| T03 Ngày sao lưu (gia tăng + 1 phần chu kỳ toàn bộ) | 14.198 | 20.430 | 26.874 ⚠ | 42.923 ⚠ | 74.449 ⚠ |
| T04 Ngày đối soát | 11.931 | 16.893 | 23.178 | 35.650 ⚠ | 60.096 ⚠ |
| T05 Cao điểm + sao lưu | 20.104 | 25.964 ⚠ | 34.953 ⚠ | 52.647 ⚠ | 87.341 ⚠ |
| T06 Cao điểm + đối soát | 18.652 | 24.083 | 31.257 ⚠ | 45.374 ⚠ | 72.988 ⚠ |
| T07 Cao điểm + sao lưu + đối soát | 20.796 | 30.453 ⚠ | 43.773 ⚠ | 70.002 ⚠ | 121.593 ⚠ |
| T08 Đăng nhập hàng loạt (cả công ty đăng nhập lại 2 lần trong ngày) | 13.349 | 14.902 | 17.542 ⚠ | 22.885 ⚠ | 33.152 ⚠ |
| T09 Nhiều tab KHÔNG gộp (2 tab / người, tắt tiết kiệm) | 14.166 | 15.883 ⚠ | 18.814 ⚠ | 24.722 ⚠ | 36.064 ⚠ |
| T10 Nhập kho đồng thời (gấp 3 phiếu, 20% giao dịch thử lại) | 12.232 | 13.397 | 15.351 ⚠ | 19.288 ⚠ | 26.837 ⚠ |
| T11 Mạng di động chập chờn (hiện trường mất kết nối > 30 phút 6 lần / ngày) | 12.931 | 14.270 | 16.536 ⚠ | 21.613 ⚠ | 31.172 ⚠ |
| T12 Kết nối lại hàng loạt (sự cố mạng 2 đợt toàn công ty) | 13.349 | 14.902 | 17.542 ⚠ | 22.885 ⚠ | 33.152 ⚠ |
| T13 Diễn tập khôi phục (khôi phục vào Staging – đối soát đọc CSDL thật làm nguồn độc lập) | 11.931 | 16.893 | 23.178 | 35.650 ⚠ | 60.096 ⚠ |
| T14 Ngày căng tải: cao điểm + sao lưu + đối soát + 2 tab + nhập kho ×3 + mất mạng di động 6 lần + 2 đợt kết nối lại hàng loạt | 29.813 | 42.023 | 57.806 ⚠ | 89.538 ⚠ | 151.546 ⚠ |
| T14ĐT T14 CÓ ĐIỀU TIẾT: hoãn phần chu kỳ toàn bộ + đối soát sang ngày khác (sao lưu GIA TĂNG vẫn chạy), bật tiết kiệm (gộp tab) | 23.748 | 25.944 | 29.785 | 37.913 | 53.358 ⚠ |

## Ngày thường / cao điểm + sao lưu + đối soát (T07) theo số người

| Quy mô | 4 người T01 | 7 người T01 | 10 người T01 | 20 người T01 | 7 người T07 | 20 người T07 |
|---|---:|---:|---:|---:|---:|---:|
| A – khởi đầu | 6.726 | 11.239 | 15.753 ⚠ | 30.793 ⚠ | 20.796 | 50.769 ⚠ |
| B – ~1 năm | 7.393 | 12.404 | 17.412 ⚠ | 34.113 ⚠ | 30.453 ⚠ | 64.615 ⚠ |
| C – ~2 năm | 8.506 | 14.358 | 20.207 ⚠ | 39.705 ⚠ | 43.773 ⚠ | 83.220 ⚠ |
| D – ~4 năm | 10.756 | 18.295 ⚠ | 25.829 ⚠ | 50.952 ⚠ | 70.002 ⚠ | 119.812 ⚠ |
| E – tối đa đề bài | 15.071 ⚠ | 25.844 ⚠ | 36.612 ⚠ | 72.516 ⚠ | 121.593 ⚠ | 191.305 ⚠ |

## Chi tiết 7 người, quy mô A, ngày T07 (cao điểm + sao lưu + đối soát)

- 01 đăng nhập (listener đầu phiên): 4.391
- 03 tải lại trang: 2.196
- 05 kết nối lại (> 30 phút → đọc lại toàn bộ listener): 1.337
- 06 cập nhật nhận qua listener: 1.520
- 07 tổng quan: 54
- 08 danh sách + tải thêm: 309
- 09 tìm máy chủ: 902
- 10 công trình: 1.809
- 11 kho: 44
- 12 tin nhắn (mở phòng): 0
- 13 tài chính: 945
- 14 tin nhắn nhận qua listener: 294
- 15 giao dịch nhận hàng + thử lại: 126
- 16 đọc do Rules khi ghi (get / exists): 3.040
- 17 Rules nhật ký xóa: 6
- 18 sao lưu gia tăng (_u): 942
- 19 chu kỳ toàn bộ – phần chạy trong ngày (ngân sách): 1.221
- 19b quét cấu trúc (chia đều 30 ngày, chạy trong ngày sao lưu): 923
- 20 đối soát nghiệp vụ: 692
- 22 quản trị (Tài nguyên, Sao lưu): 45
- **Tổng 20.796 đọc** (Rules 3046, sao lưu 3086, đối soát 692, kết nối lại 1337) · ghi 766 · xóa 2 · còn 58% hạn mức · nguồn: TRÌNH DUYỆT GIẢ LẬP + MÔ PHỎNG + DỰ BÁO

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
  "donVi": 32,
  "demGoc": 26,
  "chepDuNho": 120,
  "chuKyMoiTuan": 1,
  "catchUpTyLe": 0.03,
  "nganSachNgay": 20000,
  "quetCauTrucLanTaiLieu": 2,
  "quetCauTrucNgay": 30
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
- Mọi quy mô A–E đo trực tiếp trên bản xem trước (trình duyệt giả lập) – vẫn KHÔNG phải số Firebase thật.
