# Dự báo hạn mức Firestore – Spark miễn phí (GĐ 2.3.3)

> Nguồn: **số đo mô phỏng** 2026-12-28T09:26:22 (bản xem trước) × **giả định** gia-dinh-su-dung.json. Không phải số đo thật – đối chiếu Firebase Console khi chạy Staging.

## Quy mô dữ liệu: hiện tại (bản minh họa)

| Người dùng | Đọc / ngày | % hạn mức | Ghi / ngày | % hạn mức | Kết luận | Tiết kiệm: đọc |
|---:|---:|---:|---:|---:|---|---:|
| 5 | 2.852 | 6% | 198 | 1% | ĐẠT mục tiêu | 2.167 (4%) |
| 7 | 3.947 | 8% | 276 | 1% | ĐẠT mục tiêu | 2.989 (6%) |
| 10 | 5.596 | 11% | 394 | 2% | ĐẠT mục tiêu | 4.228 (8%) |
| 20 | 11.085 | 22% | 786 | 4% | ĐẠT mục tiêu | 8.349 (17%) |
| 30 | 16.578 | 33% | 1.179 | 6% | ĐẠT mục tiêu | 12.475 (25%) |
| 50 | 27.560 | 55% | 1.964 | 10% | Trong hạn mức, VƯỢT mục tiêu nội bộ | 20.722 (41%) |

Cơ cấu lượt đọc (7 người): đăng nhập + listener (mỗi phiên) 1.568 · đọc do Rules khi ghi (get / exists) 539 · tin nhắn (người nhận đang mở phòng) 420 · tải thêm / tìm kiếm 349 · sao lưu gia tăng hằng ngày 290 · cập nhật nhận về qua listener 270 · mở công trình 250 · mở kho (danh mục + phiếu) 120 · tổng quan / đếm máy chủ 53 · sao lưu toàn bộ chia 7 phần 44 · đối soát theo yêu cầu (bình quân ngày) 44

## Quy mô dữ liệu: ¼ quy mô tối đa

| Người dùng | Đọc / ngày | % hạn mức | Ghi / ngày | % hạn mức | Kết luận | Tiết kiệm: đọc |
|---:|---:|---:|---:|---:|---|---:|
| 5 | 11.686 | 23% | 198 | 1% | ĐẠT mục tiêu | 9.102 (18%) |
| 7 | 14.720 | 29% | 276 | 1% | ĐẠT mục tiêu | 11.106 (22%) |
| 10 | 19.278 | 39% | 394 | 2% | ĐẠT mục tiêu | 14.111 (28%) |
| 20 | 34.463 | 69% | 786 | 4% | Trong hạn mức, VƯỢT mục tiêu nội bộ | 24.131 (48%) |
| 30 | 49.652 | 99% | 1.179 | 6% | SÁT hạn mức (< 30% dự phòng) | 34.154 (68%) |
| 50 | 80.026 | 160% | 1.964 | 10% | VƯỢT hạn mức miễn phí | 54.196 (108%) |

Cơ cấu lượt đọc (7 người): đăng nhập + listener (mỗi phiên) 4.793 · mở kho (danh mục + phiếu) 2.115 · sao lưu toàn bộ chia 7 phần 1.740 · đối soát theo yêu cầu (bình quân ngày) 1.740 · tải thêm / tìm kiếm 1.088 · mở công trình 1.078 · sao lưu gia tăng hằng ngày 884 · đọc do Rules khi ghi (get / exists) 539 · tin nhắn (người nhận đang mở phòng) 420 · cập nhật nhận về qua listener 270 · tổng quan / đếm máy chủ 53

## Quy mô dữ liệu: tối đa (20.000 việc, 500 CT, 5.000 chứng từ, 2.000 mã, 50.000 tin nhắn, 10.000 phiếu kho)

| Người dùng | Đọc / ngày | % hạn mức | Ghi / ngày | % hạn mức | Kết luận | Tiết kiệm: đọc |
|---:|---:|---:|---:|---:|---|---:|
| 5 | 28.443 | 57% | 198 | 1% | Trong hạn mức, VƯỢT mục tiêu nội bộ | 22.684 (45%) |
| 7 | 34.986 | 70% | 276 | 1% | Trong hạn mức, VƯỢT mục tiêu nội bộ | 26.926 (54%) |
| 10 | 44.806 | 90% | 394 | 2% | SÁT hạn mức (< 30% dự phòng) | 33.288 (67%) |
| 20 | 77.532 | 155% | 786 | 4% | VƯỢT hạn mức miễn phí | 54.498 (109%) |
| 30 | 110.262 | 221% | 1.179 | 6% | VƯỢT hạn mức miễn phí | 75.710 (151%) |
| 50 | 175.718 | 351% | 1.964 | 10% | VƯỢT hạn mức miễn phí | 118.133 (236%) |

Cơ cấu lượt đọc (7 người): đăng nhập + listener (mỗi phiên) 10.822 · mở kho (danh mục + phiếu) 8.100 · sao lưu toàn bộ chia 7 phần 6.829 · đối soát theo yêu cầu (bình quân ngày) 2.857 · sao lưu gia tăng hằng ngày 2.665 · tải thêm / tìm kiếm 1.353 · mở công trình 1.078 · đọc do Rules khi ghi (get / exists) 539 · tin nhắn (người nhận đang mở phòng) 420 · cập nhật nhận về qua listener 270 · tổng quan / đếm máy chủ 53

## Số đo thật

CHƯA CÓ – điền so-do-that.json từ Firebase Console (ngày, đọc, ghi, xóa, dung lượng) khi chạy Staging.

