# TEST CHECKLIST – trước khi triển khai (giai đoạn 2.1)

Quy ước trạng thái:
- **PASS**: đã thực sự chạy và đạt.
- **FAIL**: đã chạy và không đạt.
- **CHƯA KIỂM THỬ**: chưa chạy, hoặc chỉ chạy được trên môi trường không tương đương.

> Mọi PASS dưới đây được chạy trên **bản xem trước**: trình duyệt Chrome tự động (headless), dữ liệu giả lập, Firestore và Rules mô phỏng bằng JavaScript. **Chưa có mục nào được kiểm thử trên Firebase thật hay Firestore Emulator.** Trước khi triển khai, mọi mục phải được kiểm lại trên môi trường thử nghiệm (xem DEPLOYMENT-PLAN bước 2–4).

Ngày chạy: 23/12/2026 · Nhánh `ui-v2` · Kịch bản tự động: `/tmp/t1–t6.py` (tóm tắt kết quả ghi trong từng dòng).

## 1. Kiểm thử từng chức năng

| # | Nội dung | Trạng thái | Ghi chú |
|---|---|---|---|
| 1.1 | Mở tất cả trang (tổng quan, công trình, chi tiết 8 tab, lịch, báo cáo, cài đặt, kho, đơn từ, tài khoản, giao việc, tạo CT) với 8 vai trò: không lỗi JS, không tràn ngang ở 1366×768 | PASS | 8 vai trò × 16 trang |
| 1.2 | Nhập dự toán ban đầu → chốt → hết ô sửa | PASS | |
| 1.3 | Gửi đề nghị điều chỉnh (chờ duyệt) | PASS | |
| 1.4 | BGĐ duyệt điều chỉnh → dự toán hiện hành tăng, lịch sử giữ nguyên | PASS | |
| 1.5 | Thêm khoản mục tùy chỉnh | PASS | Kiểm tra bằng mắt trên preview (p5 có khoản "Chi phí kiểm định thiết bị") |
| 1.6 | Cấu hình ngưỡng cảnh báo (80/90/100 → 50/90/100) | PASS | |
| 1.7 | Cảnh báo khi khoản mục chạm ngưỡng | PASS | p1: Chi phí thiết kế 108% |
| 1.8 | Tổng hợp: giá trị HĐ, tổng dự toán, lợi nhuận và tỷ suất dự kiến, chi phí thực tế, ngân sách còn lại, vượt dự toán | PASS | Đối chiếu số trên màn hình p5 |
| 1.9 | Xuất CSV dự toán | CHƯA KIỂM THỬ | Có nút, chưa mở file tải về để kiểm tra |
| 1.10 | Xuất kho cho công trình → ghi đúng 1 dòng chi phí vật tư theo giá nhập | PASS | 2 × 45.000 = 90.000 đ |
| 1.11 | Đề nghị thanh toán duyệt xong → ghi chi phí theo khoản mục (`tt_`) | PASS | Không gắn đơn mua → khoản "vận chuyển" |
| 1.12 | Đề nghị thanh toán có ghi "đơn mua số…" → không ghi chi phí | CHƯA KIỂM THỬ | Logic có trong code, chưa có kịch bản riêng |
| 1.13 | Mua "Giao thẳng công trình" → ghi chi phí `mua_` | CHƯA KIỂM THỬ | |
| 1.14 | Phiếu hoàn trả kho → chi phí âm `pn_` | PASS (dữ liệu mẫu) | Kiểm tra trên dữ liệu seed, chưa thao tác qua giao diện |
| 1.15 | Gantt: kéo dời → xem trước ảnh hưởng → xác nhận → việc phụ thuộc dời theo | PASS | Kết quả lưu khớp với bản xem trước, kể cả khi tính ngày làm việc |
| 1.16 | Gantt: kéo mép phải đổi hạn | CHƯA KIỂM THỬ | Chưa có kịch bản tự động |
| 1.17 | Gantt: chặn liên kết vòng | PASS | Lựa chọn gây vòng bị khóa |
| 1.18 | Gantt: cảnh báo xung đột + đề xuất dời | PASS | p1 có 1 xung đột mẫu |
| 1.19 | Gantt: FS / SS / FF / SF và thời gian chờ (lag) vẽ đúng | CHƯA KIỂM THỬ | Chỉ có FS/SS trong dữ liệu mẫu; FF/SF chưa kiểm bằng mắt |
| 1.20 | Kế hoạch gốc so với hiện hành, mốc quan trọng | PASS | Kiểm tra bằng mắt |
| 1.21 | Mã công trình cấp qua transaction | PASS | ACT-2026-013 |
| 1.22 | Lịch, Báo cáo, Cài đặt ngày lễ | PASS (GĐ 2.0) | Chưa kiểm lại chi tiết sau 2.1 ngoài việc mở trang không lỗi |
| 1.23 | Chuyển đổi dữ liệu cũ (chạy thử, chỉ đọc) | PASS | Liệt kê và gợi ý khớp; nút ghi bị khóa |

## 2. Kiểm thử từng vai trò

| Vai trò (tài khoản mẫu) | Trạng thái | Ghi chú |
|---|---|---|
| Ban giám đốc + quản trị (u1) | PASS | Thấy đủ tài chính, duyệt điều chỉnh |
| Quản trị hệ thống (u10) | PASS | Không thấy tab tài chính, không thấy giá kho, không thấy đơn từ của người khác |
| Quản lý công trình (u8) | PASS | Chỉ 3 CT mình phụ trách; thấy dự toán và chi phí, không thấy HĐ và lợi nhuận |
| NV thiết kế (u4), hồ sơ (u6), thi công (u3) | PASS | Không có tab tài chính |
| Kế toán (u7) | PASS | Thấy HĐ, dự toán, chi phí; không thấy lợi nhuận; không duyệt điều chỉnh |
| Thủ kho (u9) | PASS | Thấy giá nhập, xuất kho cho CT |

## 3. Kiểm thử phân quyền dữ liệu tài chính

| # | Nội dung | Trạng thái | Ghi chú |
|---|---|---|---|
| 3.1 | Ma trận 8 vai trò × 11 thao tác đọc/ghi trực tiếp vào lớp dữ liệu (bỏ qua giao diện) | PASS (88/88) | Trên Rules **mô phỏng**. Chi tiết: PHAN-QUYEN mục 5 |
| 3.2 | Người không có quyền: trình duyệt **không đăng ký đọc** dữ liệu tài chính | PASS | `window.__denied` rỗng ở các vai trò, tức ứng dụng không thử đọc ngoài quyền |
| 3.3 | Rules chặn ghi đè dự toán đã chốt | PASS (mô phỏng) | |
| 3.4 | Rules chặn tự duyệt | PASS (mô phỏng) | |
| 3.5 | Bộ 128 phép thử trên **Firestore Emulator** với Rules thật | CHƯA KIỂM THỬ | Không tải được emulator trong môi trường làm việc; bộ test có sẵn ở `preview/security/` |
| 3.6 | Apps Script kiểm tra quyền tải / xem tài liệu tài chính | CHƯA KIỂM THỬ | Chưa thay đổi Apps Script |
| 3.7 | Quyền chia sẻ file trên Drive (link công khai?) | CHƯA KIỂM THỬ | Cần kiểm tra trên tài khoản Drive thật |

## 4. Tạo và sửa công trình
| # | Nội dung | Trạng thái | Ghi chú |
|---|---|---|---|
| 4.1 | Tạo CT, mã tự động, hợp đồng lưu riêng `project_fin` | PASS |  |
| 4.2 | Đổi tên CT: công việc hiển thị tên mới, liên kết giữ nguyên | PASS |  |
| 4.3 | Đổi tên CT: tên phòng chat công trình cập nhật | CHƯA KIỂM THỬ |  |
| 4.4 | Không có chức năng xóa CT (Rules cấm xóa) | PASS (mô phỏng) |  |
| 4.5 | Đơn đã duyệt giữ "tên khi lập đơn" sau khi đổi tên | CHƯA KIỂM THỬ | Có hiển thị, chưa chạy kịch bản |

## 5. Giao việc và cập nhật tiến độ
| # | Nội dung | Trạng thái | Ghi chú |
|---|---|---|---|
| 5.1 | Giao việc từ CT: tự chọn CT, gợi ý phụ trách, người phối hợp | PASS (GĐ 2.0) |  |
| 5.2 | Giao việc ghi kế hoạch gốc (`baseline`) và thêm người được giao vào `memberUids` của CT | CHƯA KIỂM THỬ | Có trong code |
| 5.3 | Không xóa được việc đang có việc khác phụ thuộc | CHƯA KIỂM THỬ | |
| 5.4 | Báo cáo tiến độ, chuyển bước (luồng cũ) | CHƯA KIỂM THỬ | Không đổi code; cần kiểm hồi quy |

## 6. Phê duyệt đơn từ
| # | Nội dung | Trạng thái | Ghi chú |
|---|---|---|---|
| 6.1 | Duyệt đủ bước đề nghị thanh toán | PASS |  |
| 6.2 | Đơn đã duyệt không còn nút Xóa | PASS |  |
| 6.3 | Quản trị kỹ thuật không duyệt thay được (trừ BGĐ) | CHƯA KIỂM THỬ | Đã đổi code, chưa chạy kịch bản |
| 6.4 | Toàn bộ 6 mẫu đơn: gửi / duyệt / từ chối / bổ sung / hủy / in | CHƯA KIỂM THỬ | Hồi quy |

## 7. Nhập, xuất kho
| # | Nội dung | Trạng thái | Ghi chú |
|---|---|---|---|
| 7.1 | Xuất kho cho CT (thủ kho) | PASS |  |
| 7.2 | Nhập kho có giá → giá vào `item_costs`, không vào `items` | CHƯA KIỂM THỬ | Có trong code |
| 7.3 | Quản lý / quản trị không còn thao tác kho (chỉ thủ kho, BGĐ) | CHƯA KIỂM THỬ | **Thay đổi hành vi** – cần bạn duyệt |
| 7.4 | In phiếu nhập có giá với người có quyền; không có giá với người khác | CHƯA KIỂM THỬ | |

## 8. Dữ liệu cũ chưa có projectId
| # | Nội dung | Trạng thái | Ghi chú |
|---|---|---|---|
| 8.1 | Việc cũ hiển thị tên CT đã lưu và xếp vào "Không gắn công trình" | PASS |  |
| 8.2 | Màn chạy thử chuyển đổi: tự khớp / không khớp | PASS | 2 khớp, 3 cần xử lý tay (dữ liệu mẫu) |
| 8.3 | Chuyển đổi thật trên bản sao database | CHƯA KIỂM THỬ | |
| 8.4 | `items.price` cũ chuyển sang `item_costs` | CHƯA KIỂM THỬ | |

## 9. Giao diện điện thoại
| # | Nội dung | Trạng thái | Ghi chú |
|---|---|---|---|
| 9.1 | 390×844: các trang chính và tab tài chính, Gantt, cài đặt không tràn ngang | PASS |  |
| 9.2 | Gantt trên màn cảm ứng: tắt kéo thả, báo "dùng trên máy tính" | PASS | Kiểm tra bằng mắt |
| 9.3 | Kiểm tra trên điện thoại thật (iOS / Android) | CHƯA KIỂM THỬ |  |

## 10. Nhiều người cập nhật đồng thời
| # | Nội dung | Trạng thái | Ghi chú |
|---|---|---|---|
| 10.1 | Hai người duyệt cùng một đề nghị điều chỉnh | CHƯA KIỂM THỬ | Rules chỉ cho cập nhật khi đang `pending`, người thứ hai sẽ bị từ chối (theo thiết kế) |
| 10.2 | Hai người tạo CT cùng lúc → mã không trùng | CHƯA KIỂM THỬ | Dùng transaction; mock không mô phỏng được tranh chấp |
| 10.3 | Hai người kéo Gantt cùng lúc | CHƯA KIỂM THỬ | `mutateTask` dùng transaction từng việc; chưa có khóa theo cả nhóm việc |

## 11. Hiệu năng và lượt đọc/ghi Firestore
| # | Nội dung | Trạng thái | Ghi chú |
|---|---|---|---|
| 11.1 | Đếm lượt đọc thực tế khi mở ứng dụng theo vai trò | CHƯA KIỂM THỬ | Ước tính trong DATABASE-SCHEMA mục 6 |
| 11.2 | Thời gian vẽ Gantt khi có trên 100 việc | CHƯA KIỂM THỬ | |

## 12. Sao lưu và khôi phục
| # | Nội dung | Trạng thái | Ghi chú |
|---|---|---|---|
| 12.1 | Export Firestore ra Cloud Storage trên dự án thử nghiệm | CHƯA KIỂM THỬ |  |
| 12.2 | Import lại và kiểm tra dữ liệu | CHƯA KIỂM THỬ |  |

## Rủi ro còn tồn tại
- **R1**: Rules chưa chạy trên emulator (có thể sai cú pháp, hoặc truy vấn `tasks` theo `projectId in` bị từ chối).
- **R2**: Rules đang chạy hiện tại chưa có bản đầy đủ trong workspace; cần đối chiếu khi ghép.
- **R3**: Hiện nay (bản đang chạy) giá nhập trong `items` và `stock_moves` đọc được với **mọi** tài khoản. Đây là lộ dữ liệu có sẵn, giai đoạn 2.1 sẽ sửa khi migration.
- **R4**: Hiện nay quản lý (manager) đọc được **mọi** công việc và đơn từ, kể cả số tiền thanh toán của mọi công trình.
- **R5**: File Drive có thể đang chia sẻ "bất kỳ ai có liên kết".
- **R6**: Số listener tăng theo số công trình có quyền tài chính.
- **R7**: Lợi nhuận và giá trị HĐ suy ra được từ các quyền khác (xem PHAN-QUYEN mục 4).
