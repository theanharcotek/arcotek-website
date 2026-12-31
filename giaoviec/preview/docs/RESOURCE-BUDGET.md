> **GĐ 2.3.4.3 (31/12/2026): tài liệu này đã được thay thế bởi bộ tài liệu `docs/gd2343/` (01–18).** Khi có chỗ mâu thuẫn – đặc biệt: "quét cấu trúc" nay là **kiểm kê cây** (cha ảo, ≈ 2 lượt / tài liệu), trạng thái VERIFIED chỉ có sau kiểm kê theo đường dẫn phiên bản 3, kết quả xác minh kiểu cũ coi như CHƯA XÁC MINH, BAT mới đánh số 01–12, hạn mức kiểm lại 31/12/2026 – thì theo tài liệu mới.

# NGÂN SÁCH TÀI NGUYÊN (GĐ 2.3.4)

> **DỰ BÁO** – 7 người, chế độ thường, theo 23 khoản chi phí × 5 loại ngày (mô hình `performance/du-bao-han-muc.mjs`, số đo mô phỏng `ket-qua-do-tai.json` 2026-12-28, giả định `gia-dinh-su-dung.json`). Mục tiêu ≤ 25.000 đọc / ngày (50% hạn mức 50.000). **CONSOLE THẬT: CHƯA CÓ.**
> Bản sao lưu toàn bộ tính đúng ngày chạy: 1 đêm đủ, hoặc chia k phần (mỗi đêm 1 phần) – số phần chọn nhỏ nhất để ngày sao lưu ≤ mục tiêu; không chia bình quân cho 7 ngày.

## Ngưỡng cảnh báo (màn Tài nguyên hệ thống – ƯỚC TÍNH)

| Mức | Hành vi |
|---|---|
| < 60% | trong mục tiêu |
| ≥ 60% | theo dõi; ghi lịch sử cảnh báo (≤ 20 mục, 1 lần / mức / ngày) |
| ≥ 80% | cảnh báo; thao tác nặng (đối soát toàn bộ, đếm tài liệu) hỏi xác nhận kèm số lượt đọc ước tính; đề xuất bật chế độ tiết kiệm |
| ≥ 90% | nguy cơ gián đoạn; thao tác nặng chỉ BGĐ / quản trị chạy được; nhân viên khác được báo "tạm hoãn" |
| Luôn giữ | đăng nhập, giao việc, nhận hàng, chi phí, nhật ký, kiểm quyền, kiểm toàn vẹn – không bao giờ bị cắt để tiết kiệm |

## Ngân sách theo khoản – ¼ quy mô tối đa (≈ 12.000 tài liệu)

| Khoản | thuong | cao-diem | sao-luu | doi-soat | ket-noi-lai |
|---|---|---|---|---|---|
| 01 đăng nhập (listener đầu phiên) | 4.793 | 7.190 | 4.793 | 4.793 | 4.793 |
| 02 đăng nhập lại / phiên mới | 0 | 0 | 0 | 0 | 0 |
| 03 tải lại trang | 2.397 | 3.595 | 2.397 | 2.397 | 2.397 |
| 04 nhiều tab | 959 | 1.438 | 959 | 959 | 959 |
| 05 kết nối lại (mất mạng > 30 phút đọc lại toàn bộ listener) | 719 | 1.079 | 719 | 719 | 719 |
| 05 kết nối lại hàng loạt (sự cố mạng) | 0 | 0 | 0 | 0 | 3.639 |
| 06 cập nhật nhận qua listener | 550 | 1.099 | 550 | 550 | 550 |
| 07 công trình | 1.078 | 1.615 | 1.078 | 1.078 | 1.078 |
| 08 tổng quan (đếm máy chủ khi hết hạn bộ nhớ đệm) | 161 | 241 | 161 | 161 | 161 |
| 09 tìm kiếm máy chủ | 642 | 1.928 | 642 | 642 | 642 |
| 10 phân trang (tải thêm) | 447 | 669 | 447 | 447 | 447 |
| 11 tin nhắn (người đang mở phòng + chưa đọc) | 287 | 574 | 287 | 287 | 287 |
| 12 kho (ảnh chụp danh mục + phiếu) | 12 | 18 | 12 | 12 | 12 |
| 13 phiếu kho / tồn (listener người nghe) | 13 | 25 | 13 | 13 | 13 |
| 14 tài chính | 252 | 378 | 252 | 252 | 252 |
| 15 đọc do Rules khi ghi (get / exists) | 1.099 | 2.198 | 1.099 | 1.099 | 1.099 |
| 16 giao dịch nhận hàng + thử lại | 63 | 126 | 63 | 63 | 63 |
| 17 kiểm kết nối / đọc lại đầu phiếu | 6 | 12 | 6 | 6 | 6 |
| 18 đối soát (D-01…D-11) | 0 | 0 | 0 | 4.264 | 0 |
| 19 nhật ký xóa (Rules đọc khi xóa) | 6 | 6 | 6 | 6 | 6 |
| 20 sao lưu gia tăng + làm mới danh mục | 411 | 686 | 411 | 411 | 411 |
| 21 sao lưu TOÀN BỘ (1/2 phần) | 0 | 0 | 6.091 | 0 | 0 |
| 22 quản trị định kỳ (dựng lại danh mục) | 0 | 0 | 265 | 0 | 0 |
| 22 quản trị định kỳ (màn Tài nguyên, kiểm tra) | 40 | 40 | 40 | 40 | 40 |
| 23 ghi / xóa / lưu trữ / truyền (không phải lượt đọc) | 0 | 0 | 0 | 0 | 0 |
| TỔNG | 13.935 | 22.917 | 20.291 | 18.199 | 17.574 |

## Ngân sách theo khoản – quy mô tối đa (≈ 47.800 tài liệu) – VƯỢT mục tiêu

| Khoản | thuong | cao-diem | sao-luu | doi-soat | ket-noi-lai |
|---|---|---|---|---|---|
| 01 đăng nhập (listener đầu phiên) | 10.822 | 16.234 | 10.822 | 10.822 | 10.822 |
| 02 đăng nhập lại / phiên mới | 0 | 0 | 0 | 0 | 0 |
| 03 tải lại trang | 5.411 | 8.117 | 5.411 | 5.411 | 5.411 |
| 04 nhiều tab | 2.164 | 3.246 | 2.164 | 2.164 | 2.164 |
| 05 kết nối lại (mất mạng > 30 phút đọc lại toàn bộ listener) | 1.624 | 2.435 | 1.624 | 1.624 | 1.624 |
| 05 kết nối lại hàng loạt (sự cố mạng) | 0 | 0 | 0 | 0 | 8.143 |
| 06 cập nhật nhận qua listener | 550 | 1.099 | 550 | 550 | 550 |
| 07 công trình | 1.078 | 1.615 | 1.078 | 1.078 | 1.078 |
| 08 tổng quan (đếm máy chủ khi hết hạn bộ nhớ đệm) | 161 | 241 | 161 | 161 | 161 |
| 09 tìm kiếm máy chủ | 907 | 2.721 | 907 | 907 | 907 |
| 10 phân trang (tải thêm) | 447 | 669 | 447 | 447 | 447 |
| 11 tin nhắn (người đang mở phòng + chưa đọc) | 287 | 574 | 287 | 287 | 287 |
| 12 kho (ảnh chụp danh mục + phiếu) | 20 | 30 | 20 | 20 | 20 |
| 13 phiếu kho / tồn (listener người nghe) | 13 | 25 | 13 | 13 | 13 |
| 14 tài chính | 252 | 378 | 252 | 252 | 252 |
| 15 đọc do Rules khi ghi (get / exists) | 1.099 | 2.198 | 1.099 | 1.099 | 1.099 |
| 16 giao dịch nhận hàng + thử lại | 63 | 126 | 63 | 63 | 63 |
| 17 kiểm kết nối / đọc lại đầu phiếu | 6 | 12 | 6 | 6 | 6 |
| 18 đối soát (D-01…D-11) | 0 | 0 | 0 | 16.733 | 0 |
| 19 nhật ký xóa (Rules đọc khi xóa) | 6 | 6 | 6 | 6 | 6 |
| 20 sao lưu gia tăng + làm mới danh mục | 411 | 686 | 411 | 411 | 411 |
| 21 sao lưu TOÀN BỘ (1/7 phần) | 0 | 0 | 6.830 | 0 | 0 |
| 22 quản trị định kỳ (dựng lại danh mục) | 0 | 0 | 290 | 0 | 0 |
| 22 quản trị định kỳ (màn Tài nguyên, kiểm tra) | 40 | 40 | 40 | 40 | 40 |
| 23 ghi / xóa / lưu trữ / truyền (không phải lượt đọc) | 0 | 0 | 0 | 0 | 0 |
| TỔNG | 25.361 | 40.452 | 32.481 | 42.094 | 33.504 |

## Đọc bảng

- Khoản lớn nhất ở mọi quy mô: **01 + 03 + 04 + 05** (đọc lại toàn bộ listener mỗi lần đăng nhập / tải lại / mở thêm tab / kết nối lại sau mất mạng lâu) – tỷ lệ thuận với số công trình và việc người đó được xem.
- Quy mô tối đa: đăng nhập BGĐ / Thủ kho đọc toàn bộ ~512 công trình → đề xuất "chỉ công trình đang hoạt động" (FREE-TIER-PLAN §4).
- Ngày đối soát quy mô tối đa (khoản 18) tự nó đã ~16.700 → đề xuất đối soát theo công trình / khoảng ngày.
- Ghi / xóa luôn ≤ 5% hạn mức; lưu trữ ≤ 0,06 GiB; truyền ≤ 1 GiB / tháng (7 người) – không phải điểm nghẽn.
