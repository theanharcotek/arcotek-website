# Dự báo vận hành miễn phí cho 7 nhân sự – GĐ 2.3.4.3

Hạn mức chính thức (kiểm 31/12/2026): 50.000 đọc · 20.000 ghi · 20.000 xóa / ngày · 1 GiB · 10 GiB truyền ra / tháng. Mục tiêu nội bộ: bình thường ≤ 15.000 đọc / 4.000 ghi / 500 xóa; cao điểm ≤ 25.000 / 8.000 / 1.000; ngày sao lưu ≤ 35.000 đọc (gồm nghiệp vụ).

**Tất cả là DỰ BÁO**: đọc nghiệp vụ = số đo trình duyệt giả lập 2.3.4.2 (TGL, nội suy theo số công việc); sao lưu = tính từ thuật toán 2.3.4.3 (TT); số tài liệu / dung lượng = ước tính (UT). Chưa có số Emulator, Staging hay Firebase Console.

## Số tài liệu ước tính

| Quy mô | Công trình | Công việc | Mã vật tư | Chứng từ | Tin nhắn | Tài liệu Firestore (UT) | Dung lượng (UT, gồm chỉ mục ×2) |
|---|---:|---:|---:|---:|---:|---:|---:|
| A – hiện tại | 30 | 500 | 500 | 1.000 | 5.000 | 14.631 | 0.035 GiB (4%) |
| B – sau một thời gian | 100 | 5.000 | 1.000 | 5.000 | 30.000 | 75.720 | 0.182 GiB (18%) |
| C – tích lũy dài hạn | 500 | 20.000 | 2.000 | 20.000 | 100.000 | 279.525 | 0.672 GiB (67%) |

## Bảng tình huống (7 người)

| Quy mô | Tình huống | Lượt đọc | Lượt ghi | Lượt xóa | Dung lượng | Tỷ lệ hạn mức đọc | Dự phòng đọc | Kết luận | Nguồn |
|---|---|---:|---:|---:|---:|---:|---:|---|---|
| A | N1 Ngày làm việc bình thường | 10.783 | 386 | 2 | 0.035 GiB | 22% | 39.217 | ĐẠT mục tiêu | TGL nội suy |
| A | N2 Ngày cao điểm | 17.167 | 766 | 2 | 0.035 GiB | 34% | 32.833 | ĐẠT mục tiêu | TGL nội suy |
| A | N3 Ngày nhập xuất kho nhiều | 11.656 | 506 | 2 | 0.035 GiB | 23% | 38.344 | ĐẠT mục tiêu | TGL nội suy |
| A | N4 Ngày chốt công nợ (đối soát) | 15.272 | 386 | 2 | 0.035 GiB | 31% | 34.728 | ĐẠT mục tiêu | TGL nội suy + TT (đối soát 4489 (TGL)) |
| A | N5 Ngày lập / điều chỉnh dự toán | 17.167 | 766 | 2 | 0.035 GiB | 34% | 32.833 | ĐẠT mục tiêu | TGL nội suy |
| A | N6 Ngày sao lưu gia tăng | 11.321 | 386 | 2 | 0.035 GiB | 23% | 38.679 | ĐẠT mục tiêu | TGL nội suy + TT (gia tăng 538) |
| A | N7 Ngày sao lưu toàn bộ (phần chu kỳ trong ngày) | 26.391 | 386 | 2 | 0.035 GiB | 53% | 23.609 | ĐẠT mục tiêu | TGL nội suy + TT (chu kỳ 15070 + gia tăng 538) |
| A | N8 Ngày quét cấu trúc / kiểm kê (phần trong ngày) | 32.000 | 386 | 2 | 0.035 GiB | 64% | 18.000 | ĐẠT mục tiêu | TGL nội suy + TT (kiểm kê 20679 + gia tăng 538) |
| A | N9 Mất kết nối và đăng nhập lại (2 đợt toàn công ty) | 12.928 | 386 | 2 | 0.035 GiB | 26% | 37.072 | ĐẠT mục tiêu | TGL nội suy |
| A | N10 7 người đăng nhập cùng lúc (2 lần / ngày) | 12.928 | 386 | 2 | 0.035 GiB | 26% | 37.072 | ĐẠT mục tiêu | TGL nội suy |
| A | N11 7 người mở Dashboard cùng lúc | 10.783 | 386 | 2 | 0.035 GiB | 22% | 39.217 | ĐẠT mục tiêu | TGL nội suy |
| A | N12 7 người cùng nhắn tin và cập nhật công việc | 17.167 | 766 | 2 | 0.035 GiB | 34% | 32.833 | ĐẠT mục tiêu | TGL nội suy |
| B | N1 Ngày làm việc bình thường | 13.796 | 386 | 2 | 0.182 GiB | 28% | 36.204 | ĐẠT mục tiêu | TGL |
| B | N2 Ngày cao điểm | 21.495 | 766 | 2 | 0.182 GiB | 43% | 28.505 | ĐẠT mục tiêu | TGL |
| B | N3 Ngày nhập xuất kho nhiều | 14.669 | 506 | 2 | 0.182 GiB | 29% | 35.331 | ĐẠT mục tiêu | TGL |
| B | N4 Ngày chốt công nợ (đối soát) | 22.616 | 386 | 2 | 0.182 GiB | 45% | 27.384 | ĐẠT mục tiêu | TGL + TT (đối soát 8820 (TGL)) |
| B | N5 Ngày lập / điều chỉnh dự toán | 21.495 | 766 | 2 | 0.182 GiB | 43% | 28.505 | ĐẠT mục tiêu | TGL |
| B | N6 Ngày sao lưu gia tăng | 14.334 | 386 | 2 | 0.182 GiB | 29% | 35.666 | ĐẠT mục tiêu | TGL + TT (gia tăng 538) |
| B | N7 Ngày sao lưu toàn bộ (phần chu kỳ trong ngày) | 32.000 | 386 | 2 | 0.182 GiB | 64% | 18.000 | ĐẠT mục tiêu | TGL + TT (chu kỳ 17666 + gia tăng 538) |
| B | N8 Ngày quét cấu trúc / kiểm kê (phần trong ngày) | 32.000 | 386 | 2 | 0.182 GiB | 64% | 18.000 | ĐẠT mục tiêu | TGL + TT (kiểm kê 17666 + gia tăng 538) |
| B | N9 Mất kết nối và đăng nhập lại (2 đợt toàn công ty) | 16.980 | 386 | 2 | 0.182 GiB | 34% | 33.020 | ĐẠT mục tiêu | TGL |
| B | N10 7 người đăng nhập cùng lúc (2 lần / ngày) | 16.980 | 386 | 2 | 0.182 GiB | 34% | 33.020 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |
| B | N11 7 người mở Dashboard cùng lúc | 13.796 | 386 | 2 | 0.182 GiB | 28% | 36.204 | ĐẠT mục tiêu | TGL |
| B | N12 7 người cùng nhắn tin và cập nhật công việc | 21.495 | 766 | 2 | 0.182 GiB | 43% | 28.505 | ĐẠT mục tiêu | TGL |
| C | N1 Ngày làm việc bình thường | 25.282 | 386 | 2 | 0.672 GiB | 51% | 24.718 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |
| C | N2 Ngày cao điểm | 37.794 | 766 | 2 | 0.672 GiB | 76% | 12.206 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |
| C | N3 Ngày nhập xuất kho nhiều | 26.155 | 506 | 2 | 0.672 GiB | 52% | 23.845 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |
| C | N4 Ngày chốt công nợ (đối soát) | 59.534 | 386 | 2 | 0.672 GiB | 119% | -9.534 | VƯỢT HẠN MỨC MIỄN PHÍ | TGL + TT (đối soát 34252 (TGL)) |
| C | N5 Ngày lập / điều chỉnh dự toán | 37.794 | 766 | 2 | 0.672 GiB | 76% | 12.206 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |
| C | N6 Ngày sao lưu gia tăng | 25.820 | 386 | 2 | 0.672 GiB | 52% | 24.180 | ĐẠT mục tiêu | TGL + TT (gia tăng 538) |
| C | N7 Ngày sao lưu toàn bộ (phần chu kỳ trong ngày) | 32.000 | 386 | 2 | 0.672 GiB | 64% | 18.000 | ĐẠT mục tiêu | TGL + TT (chu kỳ 6180 + gia tăng 538) |
| C | N8 Ngày quét cấu trúc / kiểm kê (phần trong ngày) | 32.000 | 386 | 2 | 0.672 GiB | 64% | 18.000 | ĐẠT mục tiêu | TGL + TT (kiểm kê 6180 + gia tăng 538) |
| C | N9 Mất kết nối và đăng nhập lại (2 đợt toàn công ty) | 32.590 | 386 | 2 | 0.672 GiB | 65% | 17.410 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |
| C | N10 7 người đăng nhập cùng lúc (2 lần / ngày) | 32.590 | 386 | 2 | 0.672 GiB | 65% | 17.410 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |
| C | N11 7 người mở Dashboard cùng lúc | 25.282 | 386 | 2 | 0.672 GiB | 51% | 24.718 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |
| C | N12 7 người cùng nhắn tin và cập nhật công việc | 37.794 | 766 | 2 | 0.672 GiB | 76% | 12.206 | KHÔNG ĐẠT mục tiêu nội bộ (còn trong hạn mức) | TGL |

## Lịch sao lưu khả thi và RPO

| Quy mô | Ngân sách sao lưu / ngày (để tổng ≤ 35.000) | Gia tăng / ngày | Chu kỳ toàn bộ | Kiểm kê (≈ 2 lượt / tài liệu) | Ngày cho chu kỳ | Ngày cho kiểm kê | RPO dữ liệu | RPO đã xác minh đầy đủ (tối đa) | Nếu kiểm kê HẰNG NGÀY | Kết luận |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| A – hiện tại | 21.217 | 538 | 15.070 | 29.262 | 1 | 2 | ≤ 24 giờ (bản gia tăng, CHƯA xác minh theo đường dẫn) | ~10 ngày | 40.583 đọc / ngày (81% hạn mức) | Chu kỳ toàn bộ + kiểm kê HẰNG TUẦN vừa ngân sách miễn phí |
| B – sau một thời gian | 18.204 | 538 | 77.992 | 151.440 | 5 | 9 | ≤ 24 giờ (bản gia tăng, CHƯA xác minh theo đường dẫn) | ~28 ngày | 165.774 đọc / ngày (332% hạn mức) | Chu kỳ + kiểm kê cần 14 ngày → làm 2 tuần / lần hoặc thưa hơn |
| C – tích lũy dài hạn | 6.718 | 538 | 287.911 | 559.050 | 47 | 91 | ≤ 24 giờ (bản gia tăng, CHƯA xác minh theo đường dẫn) | ~278 ngày | 584.870 đọc / ngày (1170% hạn mức) | KHÔNG KHẢ THI trên gói miễn phí (chu kỳ + kiểm kê cần 138 ngày) |

### Giải thích trung thực

- **RPO ≤ 24 giờ ĐÃ XÁC MINH đầy đủ** cần kiểm kê cây toàn bộ (≈ 2 lượt / tài liệu) mỗi ngày. Ở quy mô A đã là 40.583 đọc / ngày (> mục tiêu 35.000); B, C vượt hạn mức miễn phí. Vì vậy trên gói miễn phí: **RPO dữ liệu ≤ 24 giờ** (bản gia tăng hằng ngày, đã kiểm SHA-256 và chuỗi – lớp 2) nhưng **RPO đã xác minh đầy đủ (lớp 1 + 3, gồm cha ảo)** là theo chu kỳ toàn bộ + kiểm kê (bảng trên). Khi khôi phục từ điểm gia tăng chưa kiểm kê, công cụ yêu cầu xác nhận riêng và ghi rõ là chưa xác minh.
- **Quy mô B**: chu kỳ + kiểm kê không vừa 1 tuần → làm 2 tuần / lần; hoặc giảm tài liệu sống: gom tin nhắn cũ theo tháng (cần chủ doanh nghiệp duyệt), lưu trữ công trình đã hoàn thành.
- **Quy mô C**: vượt khả năng miễn phí cho sao lưu xác minh đầy đủ (chu kỳ + kiểm kê > 1 tháng) và dung lượng gần 67% hạn mức 1 GiB. Cần quyết định của chủ doanh nghiệp (xem 07-FREE-TIER-7-USERS mục Phương án).
- Ghi và xóa ở mọi quy mô thấp xa hạn mức (dưới 1.000 ghi / ngày theo mô hình vai trò).
- Diễn tập khôi phục vào **Staging (Spark)** cũng bị giới hạn 20.000 ghi / ngày ở project Staging: quy mô B (~75.720 tài liệu) cần nhiều ngày → diễn tập đầy đủ nên làm trên **Emulator** (không giới hạn, miễn phí), Staging chỉ diễn tập một phần.

