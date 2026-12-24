# [LỊCH SỬ] GĐ 2.3.1 – Khắc phục lỗi kiểm thử độc lập

> **Đã được thay bằng `GD2.3.2-BAO-CAO.md`.** Giữ để đối chiếu. Kết quả độc lập của bản này: 712/715 (xem báo cáo 2.3.2 §1).

> **Kết luận: NO-GO.** Nhánh `ui-v2`, không merge, không triển khai, không bật billing, không đổi dữ liệu / Rules / Apps Script đang vận hành.
> (Khi còn hiện hành) Tài liệu này là nguồn cho trạng thái, kết quả kiểm thử và rủi ro. Mọi mục [LỊCH SỬ …] ở tài liệu khác chỉ để đối chiếu.

## 1. Kết quả kiểm thử độc lập của bản 2.3 (người rà soát, Emulator 1.19.8) – ghi nhận
| Bộ | Kết quả | Xử lý ở 2.3.1 |
|---|---|---|
| Rules chính 2.3 (SHA 41ca7b9b…) | 522/525 – 3 lỗi W15 do mã kiểm thử đọc lại sai cách | Tích hợp `W15/correction.patch` nguyên văn, giữ kỳ vọng không tự duyệt |
| Q1-R | 56/56 nhưng **chính sách không được duyệt** (QLCT đọc toàn bộ tasks) | Q1-R giữ quyền tương đương bản chính; thêm chế độ bảo trì |
| Nhận hàng 1–14 dòng | Đạt; **15 dòng FAIL** (vượt 1.000 biểu thức); 28 cảnh báo ở X11–X14 | Thiết kế lại theo dòng (RECEIPT-ARCHITECTURE) |
| D07 bản gốc | Không phát hiện 2 tình huống sai | Tích hợp bản sửa v2 + nâng lên v3, 12 ca kiểm thử |
| Bộ chạy BAT / test:report | Có thể mất mã lỗi | Bộ chạy mới `tools/run-suites.mjs` + tự kiểm |

## 2. Ba quyết định đã chốt và cách thực hiện
| QĐ | Thực hiện |
|---|---|
| 1. Không quay lui làm mở rộng quyền xem đơn tài chính | Q1-R bỏ khối nới quyền; Q03 kỳ vọng mới = chỉ BGĐ; thêm Q09; thêm `firestore.rules.maint` (chỉ đọc) + quy trình "bảo trì → bản an toàn gần nhất đã kiểm thử" |
| 2. Việc không gắn công trình | Quyền mới `task.assignInternal`: BGĐ mặc định; Quản lý khi được cấp; CHT chỉ giao trong CT mình; NV không có. Rules + giao diện + mô phỏng + Emulator (X21, G01) |
| 3. Phương án A trước Staging, không bật lưu trữ ngoại tuyến mặc định | Trang 100, việc theo CT 150, tải thêm đọc 1 lần, Dashboard đếm phía máy chủ; không bật bộ nhớ đệm IndexedDB |

## 3. Kết quả kiểm thử bản 2.3.1 – theo LOẠI (không dùng kết quả bản cũ cho bản mới)
| Bộ | PASS mô phỏng | PASS Emulator | PASS Staging | FAIL | CHƯA KIỂM THỬ |
|---|---|---|---|---|---|
| Rules chính `rules.test.mjs` (592 phép thử, SHA b173f185…) | — | 0 | 0 | 0 | **592** |
| Q1-R `rules.q1r.test.mjs` (72) | — | 0 | 0 | 0 | **72** |
| Bảo trì `rules.maint.test.mjs` (48) | — | 0 | 0 | 0 | **48** |
| Đồng thời `rules.concurrency.test.mjs` (3) | — | 0 | 0 | 0 | **3** |
| Tự kiểm bộ chạy (6 tình huống lỗi) | **6 / 6** (chạy thật bằng node, Emulator giả) | — | — | 0 | — |
| Luồng 2.3.1 (`flows23.py`, gồm mốc 1–100 dòng, đồng thời, ngắt, phát lại) | **23 / 23** | — | — | 0 | — |
| Luồng 2.2 (`flows.py`) | **26 / 26** | — | — | 0 | — |
| Ma trận 2.2 (`rules_matrix.py`) | **360 / 360** | — | — | 0 | — |
| Tìm kiếm + Dashboard (`search231.py`, dữ liệu lớn) | **12 / 12** | — | — | 0 | — |
| D-07 + chuyển đổi (`d07-tests.mjs`, 12 ca) | **12 / 12** (Firestore giả lập trong bộ nhớ) | 0 | 0 | 0 | Chạy trên Emulator / Staging |
| Apps Script (`selftest.mjs`) | **14 / 14** (giả lập dịch vụ Google) | — | 0 | 0 | Google thật |
| Khói giao diện 5 vai trò | không lỗi trang, không lệnh bị chặn | — | — | 0 | — |
| Dữ liệu lớn `seed-large.mjs`, ghép Rules `merge-running-rules.mjs` | công cụ đã viết, merge thử trên Rules giả | — | — | — | Chạy với dữ liệu / Rules thật |

## 4. Thay đổi chính
- **Nhận hàng theo dòng** (≥ 100 dòng): `receipts/{rid}/lines/{i}`, `po_track/{po}/lines/{i}`, `po_over` theo dòng, bút toán `rcv_{rid}_{i}`, phiếu "đang ghi" → "xong" + ghi tiếp; phiếu nhập kho gắn phiếu nhận. Đối soát D-08, D-09.
- **Bộ chạy kiểm thử chặt**: phát hiện lỗi, bỏ qua / todo, bị hủy, ngắt giữa chừng (kể cả tiến trình con thoát sớm – lỗi mà node --test báo nhầm là đạt), quá thời gian, sai số lượng, thiếu tệp, Emulator chưa chạy; độ phủ lưu riêng không che mã lỗi; BAT kiểm từng tệp kết quả.
- **D-07 v3** + **số dư đầu kỳ bắt buộc xác nhận 2 người**; chuyển đổi chạy lại được, ngắt không dở dang.
- **Tìm kiếm phía máy chủ** theo mã / đầu tên trên toàn bộ dữ liệu được phép đọc; **Dashboard** hiển thị số đếm phía máy chủ tách khỏi số trên dữ liệu đã tải.
- **Staging**: công cụ ghép Rules, chế độ bảo trì, Apps Script file lớn + email + kiểm quyền Drive, kịch bản đồng thời, dữ liệu giả quy mô lớn.

## 5. Kỳ vọng kiểm thử đã đổi (ghi rõ)
| Ca | Cũ | Mới | Lý do |
|---|---|---|---|
| Q03 (Q1-R) | u1, u10, u8 đọc toàn bộ tasks | chỉ u1 | QĐ 1 |
| X11–X15 (2.3) | mảng `po_track` | thay bằng ca theo dòng X11–X15, X22, X23, N001–N100, C01, C02 | Thiết kế lại nhận hàng |
| C02 (mô phỏng 2.2) | bút toán `rcv_<phiếu>` | `rcv_<phiếu>_<dòng>` | Bút toán theo dòng |
| W15 | đọc lại bằng `withSecurityRulesDisabled` | `getDoc(ref)` bởi người đề nghị | Bản sửa của người rà soát (không đổi kỳ vọng nghiệp vụ) |

## 6. Rủi ro còn lại
| Mức | Rủi ro |
|---|---|
| Cao | Toàn bộ Rules 2.3.1 **chưa chạy Emulator** (môi trường Claude bị chặn tải Emulator). Đặc biệt cần xác nhận: giới hạn truy cập tài liệu / giao dịch ở nhận hàng theo dòng, hai giao dịch đồng thời cùng dòng, truy vấn đếm `completedAt == null`. |
| Cao | Chưa có toàn văn Rules và Apps Script đang chạy → chưa ghép thật. |
| Trung bình | Phiếu nhận 100 dòng không nguyên tử cả phiếu (từng dòng nguyên tử; có trạng thái + ghi tiếp + D-08). Phương án B (Cloud Functions) cần Blaze – chờ anh duyệt. |
| Trung bình | Tìm theo **từ ở giữa tên** chưa hỗ trợ (chỉ mã và đầu tên) do Firestore không cho 2 điều kiện mảng trong 1 truy vấn. |
| Trung bình | Lượt đọc ước tính 40–45 nghìn / ngày, sát hạn mức miễn phí. |
| Thấp | Ma trận mô phỏng và luồng mô phỏng do Claude viết cả mã lẫn kỳ vọng – chỉ dùng phát hiện lỗi sớm. |

## 7. Cần anh quyết định
1. Duyệt phương án B (Cloud Functions + Blaze, dự kiến < 1 USD / tháng, có cảnh báo ngân sách) hay giữ phương án A.
2. Chọn commit "bản an toàn gần nhất" cho quy trình quay lui sau khi có kết quả Emulator.
3. Người ký biên bản số dư đầu kỳ (thủ kho, kế toán) và thời điểm kiểm kê.
