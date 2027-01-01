# Ngân sách Firestore – GĐ 2.3.5.2

## Thành phần mỗi ngày hạn mức (15:00 → 15:00 giờ VN)
| Thành phần | Cách tính |
|---|---|
| Nghiệp vụ [TGL] | 75% hôm nay + 25% chiều hôm trước |
| Rules `get()`/`exists()` [UT] | 10% lượt đọc + 2 cho mỗi lượt ghi |
| Đăng nhập lại | 2,5 vòng × 1.072 (2 thiết bị / người + mất mạng quá 30 phút) [UT] |
| Sao lưu gia tăng | 538 |
| Xác minh phần đổi | ≈ số lượt ghi |
| `count()` | 35 nhóm + n / 1.000 |
| Lát xoay | n / X đêm |
| Chu kỳ toàn bộ | theo ngân sách, mỗi F ngày |
| Dự phòng | lập lịch chừa 2.000; mục tiêu ≥ 30% dự phòng |

Giảm đọc khác đã có từ các giai đoạn trước: hủy listener khi rời màn hình, phân trang, không tải tài chính khi không cần (tài liệu riêng chỉ đăng ký khi mở công trình), chế độ tiết kiệm, danh mục ảnh chụp.

## Tiếp tục qua nhiều ngày
Chứng minh bằng XM-01: 31 lần dừng rồi chạy tiếp, **khởi động lại tiến trình** mà không quét lại từ đầu; tổng lượt đọc tương đương chạy một lần.

Kiểm chứng đầy đủ:
- XM-02: vòng xoay 14 đêm.
- XM-03: tài liệu bị xóa bằng Admin được phát hiện qua `count()`.
- XM-04: tài liệu bị sửa bằng Admin/Console không cập nhật `_u` được phát hiện qua vòng xoay.
- XM-06: tài liệu cha ảo.
- XM-07: mỗi lần chạy không vượt ngân sách quá 1 trang.

## Ngày xảy ra sự cố
Xem RPO-RTO-REPORT.md. 14.631 tài liệu cần 1 ngày hạn mức; 75.720 tài liệu cần 5–7 ngày.

## Lưu trữ dài hạn (chỉ thiết kế và thử bằng dữ liệu giả)
| Nơi | Chi phí thêm | Ưu | Nhược | Đề xuất |
|---|---|---|---|---|
| Google Drive hiện tại | 0 (trong dung lượng hiện có) | liên kết File ID giữ nguyên, Apps Script sẵn có | chung hạn mức Drive / Apps Script | giữ tệp gốc |
| SharePoint / OneDrive (Microsoft 365 Business Basic hiện có, 1 TB/người + SharePoint theo gói) | 0 | dung lượng lớn, phân quyền M365, lịch sử phiên bản | chưa kết nối (không kết nối M365 thật khi chưa duyệt), cần Graph quyền hẹp | kho **gói đóng băng mã hóa** + bản sao lưu dự phòng |
| Ổ cứng máy văn phòng | 0 | nhanh, không phụ thuộc mạng | mất cùng máy, ransomware | bản làm việc |
| Ổ cứng dự phòng ngoại tuyến | thiết bị sẵn có | chống ransomware, tách biệt | phải cắm / rút định kỳ | bản thứ ba, hằng tháng |

Công trình đã hoàn thành (`luu-tru/dong-bang.mjs`, LT 6/6):
- sau đối soát thì đóng băng thành gói mã hóa;
- chỉ mục tra cứu không chứa tiền;
- mở lại đầy đủ, 20 chỉ tiêu khớp từng dòng;
- liên kết tệp và phân quyền tài chính giữ nguyên;
- chỉ cho gỡ khỏi CSDL khi gói khớp 100%;
- không ghi đè khi mở băng.

**Không tự di chuyển hay xóa dữ liệu thật.**
