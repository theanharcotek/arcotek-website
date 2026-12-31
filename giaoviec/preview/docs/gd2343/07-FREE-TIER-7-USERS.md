# Vận hành miễn phí cho 7 nhân sự – GĐ 2.3.4.3

> GĐ 2.3.4.3 · nhánh `gd-2343` (từ `f0b3b24`, phiên bản đã kiểm thử độc lập) · ngày 31/12/2026 · **NO-GO production** · Firestore Emulator: **CHƯA CHẠY** ở môi trường Claude (tải bị chặn HTTP 403).

## Hạn mức chính thức (kiểm 31/12/2026)

| Dịch vụ | Hạn mức miễn phí | Nguồn |
|---|---|---|
| Firestore Standard | 50.000 đọc · 20.000 ghi · 20.000 xóa / ngày · 1 GiB lưu trữ · 10 GiB truyền ra / tháng; đặt lại ~0 giờ Thái Bình Dương; 1 CSDL miễn phí / project | firebase.google.com/docs/firestore/quotas · cloud.google.com/firestore/pricing |
| Firestore – cách tính | truy vấn tối thiểu 1 lượt; liệt kê collection = 1 lượt; count() = 1 lượt / 1.000 mục chỉ mục; Rules get/exists tính thêm | firebase.google.com/docs/firestore/pricing |
| Firestore – cần billing | backup / PITR / restore / clone / TTL | cloud.google.com/firestore/quotas |
| Apps Script (tài khoản thường) | 6 phút / lần chạy · trigger 90 phút / ngày · 100 người nhận email / ngày · UrlFetch 20.000 / ngày | developers.google.com/apps-script/guides/services/quotas |
| Google Drive | 15 GB / tài khoản, dùng chung Gmail, Drive, Photos | support.google.com/drive/answer/9312312 |

Hạn mức có thể thay đổi; kiểm lại trước khi đưa vào dùng thật. Không cam kết miễn phí khi chưa có số đo Staging / Console.

## Kết quả dự báo (DỰ BÁO – xem `performance/du-bao-2343.md`)

| Quy mô | Tình huống | Lượt đọc | Lượt ghi | Lượt xóa | Dung lượng (GiB) | Tỷ lệ hạn mức | Dự phòng | Kết luận | Nguồn |
|---|---|---|---|---|---|---|---|---|---|
| A | N1 Ngày làm việc bình thường | 10.783 | 386 | 2 | 0.035 | 22% | 39.217 | ĐẠT mục tiêu | TGL nội suy |
| A | N2 Ngày cao điểm | 17.167 | 766 | 2 | 0.035 | 34% | 32.833 | ĐẠT mục tiêu | TGL nội suy |
| A | N3 Ngày nhập xuất kho nhiều | 11.656 | 506 | 2 | 0.035 | 23% | 38.344 | ĐẠT mục tiêu | TGL nội suy |
| A | N4 Ngày chốt công nợ (đối soát) | 15.272 | 386 | 2 | 0.035 | 31% | 34.728 | ĐẠT mục tiêu | TGL nội suy + TT (đối soát 4489 (TGL)) |
| A | N5 Ngày lập / điều chỉnh dự toán | 17.167 | 766 | 2 | 0.035 | 34% | 32.833 | ĐẠT mục tiêu | TGL nội suy |
| A | N6 Ngày sao lưu gia tăng | 11.321 | 386 | 2 | 0.035 | 23% | 38.679 | ĐẠT mục tiêu | TGL nội suy + TT (gia tăng 538) |
| A | N7 Ngày sao lưu toàn bộ (phần chu kỳ trong ngày) | 26.391 | 386 | 2 | 0.035 | 53% | 23.609 | ĐẠT mục tiêu | TGL nội suy + TT (chu kỳ 15070 + gia tăng 538) |
| A | N8 Ngày quét cấu trúc / kiểm kê (phần trong ngày) | 32.000 | 386 | 2 | 0.035 | 64% | 18.000 | ĐẠT mục tiêu | TGL nội suy + TT (kiểm kê 20679 + gia tăng 538) |
| A | N9 Mất kết nối và đăng nhập lại (2 đợt toàn công ty) | 12.928 | 386 | 2 | 0.035 | 26% | 37.072 | ĐẠT mục tiêu | TGL nội suy |
| A | N10 7 người đăng nhập cùng lúc (2 lần / ngày) | 12.928 | 386 | 2 | 0.035 | 26% | 37.072 | ĐẠT mục tiêu | TGL nội suy |
| A | N11 7 người mở Dashboard cùng lúc | 10.783 | 386 | 2 | 0.035 | 22% | 39.217 | ĐẠT mục tiêu | TGL nội suy |
| A | N12 7 người cùng nhắn tin và cập nhật công việc | 17.167 | 766 | 2 | 0.035 | 34% | 32.833 | ĐẠT mục tiêu | TGL nội suy |
| B | N1 Ngày làm việc bình thường | 13.796 | 386 | 2 | 0.182 | 28% | 36.204 | ĐẠT mục tiêu | TGL |
| B | N2 Ngày cao điểm | 21.495 | 766 | 2 | 0.182 | 43% | 28.505 | ĐẠT mục tiêu | TGL |
| B | N3 Ngày nhập xuất kho nhiều | 14.669 | 506 | 2 | 0.182 | 29% | 35.331 | ĐẠT mục tiêu | TGL |
| B | N4 Ngày chốt công nợ (đối soát) | 22.616 | 386 | 2 | 0.182 | 45% | 27.384 | ĐẠT mục tiêu | TGL + TT (đối soát 8820 (TGL)) |
| B | N5 Ngày lập / điều chỉnh dự toán | 21.495 | 766 | 2 | 0.182 | 43% | 28.505 | ĐẠT mục tiêu | TGL |
| B | N6 Ngày sao lưu gia tăng | 14.334 | 386 | 2 | 0.182 | 29% | 35.666 | ĐẠT mục tiêu | TGL + TT (gia tăng 538) |
| B | N7 Ngày sao lưu toàn bộ (phần chu kỳ trong ngày) | 32.000 | 386 | 2 | 0.182 | 64% | 18.000 | ĐẠT mục tiêu | TGL + TT (chu kỳ 17666 + gia tăng 538) |
| B | N8 Ngày quét cấu trúc / kiểm kê (phần trong ngày) | 32.000 | 386 | 2 | 0.182 | 64% | 18.000 | ĐẠT mục tiêu | TGL + TT (kiểm kê 17666 + gia tăng 538) |
| B | N9 Mất kết nối và đăng nhập lại (2 đợt toàn công ty) | 16.980 | 386 | 2 | 0.182 | 34% | 33.020 | ĐẠT mục tiêu | TGL |
| B | N10 7 người đăng nhập cùng lúc (2 lần / ngày) | 16.980 | 386 | 2 | 0.182 | 34% | 33.020 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |
| B | N11 7 người mở Dashboard cùng lúc | 13.796 | 386 | 2 | 0.182 | 28% | 36.204 | ĐẠT mục tiêu | TGL |
| B | N12 7 người cùng nhắn tin và cập nhật công việc | 21.495 | 766 | 2 | 0.182 | 43% | 28.505 | ĐẠT mục tiêu | TGL |
| C | N1 Ngày làm việc bình thường | 25.282 | 386 | 2 | 0.672 | 51% | 24.718 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |
| C | N2 Ngày cao điểm | 37.794 | 766 | 2 | 0.672 | 76% | 12.206 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |
| C | N3 Ngày nhập xuất kho nhiều | 26.155 | 506 | 2 | 0.672 | 52% | 23.845 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |
| C | N4 Ngày chốt công nợ (đối soát) | 59.534 | 386 | 2 | 0.672 | 119% | -9.534 | VƯỢT HẠN MỨC MIỄN PHÍ | TGL + TT (đối soát 34252 (TGL)) |
| C | N5 Ngày lập / điều chỉnh dự toán | 37.794 | 766 | 2 | 0.672 | 76% | 12.206 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |
| C | N6 Ngày sao lưu gia tăng | 25.820 | 386 | 2 | 0.672 | 52% | 24.180 | ĐẠT mục tiêu | TGL + TT (gia tăng 538) |
| C | N7 Ngày sao lưu toàn bộ (phần chu kỳ trong ngày) | 32.000 | 386 | 2 | 0.672 | 64% | 18.000 | ĐẠT mục tiêu | TGL + TT (chu kỳ 6180 + gia tăng 538) |
| C | N8 Ngày quét cấu trúc / kiểm kê (phần trong ngày) | 32.000 | 386 | 2 | 0.672 | 64% | 18.000 | ĐẠT mục tiêu | TGL + TT (kiểm kê 6180 + gia tăng 538) |
| C | N9 Mất kết nối và đăng nhập lại (2 đợt toàn công ty) | 32.590 | 386 | 2 | 0.672 | 65% | 17.410 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |
| C | N10 7 người đăng nhập cùng lúc (2 lần / ngày) | 32.590 | 386 | 2 | 0.672 | 65% | 17.410 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |
| C | N11 7 người mở Dashboard cùng lúc | 25.282 | 386 | 2 | 0.672 | 51% | 24.718 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |
| C | N12 7 người cùng nhắn tin và cập nhật công việc | 37.794 | 766 | 2 | 0.672 | 76% | 12.206 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |


## Lịch sao lưu khả thi

| Quy mô | Tài liệu (UT) | Ngân sách sao lưu / ngày | Chu kỳ (lượt) | Kiểm kê (lượt) | Ngày chu kỳ | Ngày kiểm kê | RPO đã xác minh tối đa | Kết luận |
|---|---|---|---|---|---|---|---|---|
| A – hiện tại | 14.631 | 21217 | 15070 | 29262 | 1 | 2 | ~10 ngày | Chu kỳ toàn bộ + kiểm kê HẰNG TUẦN vừa ngân sách miễn phí |
| B – sau một thời gian | 75.720 | 18204 | 77992 | 151440 | 5 | 9 | ~28 ngày | Chu kỳ + kiểm kê cần 14 ngày → làm 2 tuần / lần hoặc thưa hơn |
| C – tích lũy dài hạn | 279.525 | 6718 | 287911 | 559050 | 47 | 91 | ~278 ngày | KHÔNG KHẢ THI trên gói miễn phí (chu kỳ + kiểm kê cần 138 ngày) |


## RPO / RTO

- **RPO dữ liệu ≤ 24 giờ**: đạt bằng gia tăng hằng ngày (toàn vẹn lớp 2).
- **RPO đã xác minh đầy đủ** (lớp 1 + 2 + 3, gồm cha ảo): A ≈ 10 ngày; B ≈ 28 ngày; C không khả thi. Nguyên nhân: kiểm kê ≈ 2 lượt / tài liệu. Kiểm kê hằng ngày ở A cần ~40.600 lượt / ngày (81% hạn mức) – không khuyến nghị.
- **RTO ≤ 4 giờ**: ƯỚC TÍNH khả thi ở A (ghi ~15.000 tài liệu vào Emulator / Staging + đối soát). Staging Spark giới hạn 20.000 ghi / ngày → ở B cần nhiều ngày cho Staging; diễn tập đầy đủ trên Emulator. Chưa có số đo thật.

## Phương án khi không đạt (cần chủ doanh nghiệp quyết định)

1. Giảm tài liệu sống: gom tin nhắn cũ theo tháng thành 1 tài liệu / phòng / tháng (giảm ~40% tài liệu ở B); lưu trữ công trình đã hoàn thành sang tệp mã hóa trên máy (vẫn tìm, khôi phục, đối soát được). **Không tự làm.**
2. Giãn chu kỳ sao lưu xác minh: 2 tuần / lần ở B.
3. Ở C: chỉ còn phương án trả phí (Blaze) hoặc tách dữ liệu lịch sử – ngoài phạm vi miễn phí; không tạo nhiều project để né hạn mức.
