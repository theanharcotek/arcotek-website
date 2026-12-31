> **GĐ 2.3.4.3 (31/12/2026): tài liệu này đã được thay thế bởi bộ tài liệu `docs/gd2343/` (01–18).** Khi có chỗ mâu thuẫn – đặc biệt: "quét cấu trúc" nay là **kiểm kê cây** (cha ảo, ≈ 2 lượt / tài liệu), trạng thái VERIFIED chỉ có sau kiểm kê theo đường dẫn phiên bản 3, kết quả xác minh kiểu cũ coi như CHƯA XÁC MINH, BAT mới đánh số 01–12, hạn mức kiểm lại 31/12/2026 – thì theo tài liệu mới.

# Danh mục kiểm thử – GĐ 2.3.4.2 (mới nhất ở đầu)

| Nhóm | Bộ / tệp | Số ca | Kết quả | Môi trường | Lệnh |
|---|---|---:|---|---|---|
| P0-04 ghim GIU + dọn dẹp | `staging/scripts/sao-luu-2342-tests.mjs` G01–G15 | 15 | 15/15 | PASS MÔ PHỎNG (CLI dọn dẹp chạy thật, xóa thật trong thư mục thử nghiệm) | `node sao-luu-2342-tests.mjs --nhom G` |
| P0-05 phạm vi / quét cấu trúc | S01–S06 | 6 | 6/6 | PASS MÔ PHỎNG | `--nhom S` |
| P0-06 ngân sách bắt kịp | N01–N05 (N02 = 56 tổ hợp ngân sách × thay đổi) | 5 | 5/5 | PASS MÔ PHỎNG | `--nhom N` |
| Luồng BAT Windows | W01 | 1 | 1/1 | PASS MÔ PHỎNG (firebase-admin giả lập, Linux) | `--nhom W` |
| Hồi quy sao lưu | `sao-luu-tests.mjs` / `sao-luu-2341-tests.mjs` / `kich-ban-200.mjs` | 28 / 47 / 35 | đạt hết | PASS MÔ PHỎNG | `npm run test:sao-luu`, `bash kb200-gia-lap.sh` |
| P0-07 đối soát chuyển đổi (`_u` riêng, từng bút toán, âm tính) | `d07-tests.mjs` S1–S16, D1–D11, U1–U9 | 38 | 38/38 | PASS MÔ PHỎNG | `node d07-tests.mjs` |
| Danh mục | `danh-muc-tests.mjs` | 4 | 4/4 | PASS MÔ PHỎNG | `npm run test:danh-muc` |
| Bản xem trước 2.3.4.2 | `tests/flows2342.py` P01–P08 (cảnh báo sao lưu, quy mô A–E đúng số, phông hệ thống) | 8 | 8/8 | PASS MÔ PHỎNG (Chrome) | `python3 flows2342.py` |
| Hồi quy bản xem trước | flows2341 (11), flows234 (9), search231 (12), rules_matrix, t4_flows21, flows233 | – | xem `ket-qua/preview-hoi-quy.txt` | PASS MÔ PHỎNG | |
| Đo tải 7 vai trò × A–E | `performance/do-tai.py` | 36 lần | 36/36, 0 lỗi JS | TRÌNH DUYỆT GIẢ LẬP | `QUY_MO=A,B,C,D,E python3 do-tai.py` |
| Chia nhóm Rules | `security/tools/kiem-tra-nhom.mjs` | 1.044 ca / 26 nhóm | đạt (mỗi ca đúng 1 nhóm) | ngoại tuyến | `node tools/kiem-tra-nhom.mjs` |
| **1.044 ca Rules, M1–M4 ×10, M4 trình duyệt** | `security/tools/run-suites.mjs` | 1.044 | **CHƯA CHẠY LẠI** (Emulator bị chặn tải). Mốc QA 2.3.4.1: 1.044/1.044 | Emulator | `npm ci && node tools/run-suites.mjs` |
| **Diễn tập R0–R5 + R9** | `drill-r1-r5.mjs` (đã sửa `_u`, chặn R9) | 7 bước | **CHƯA CHẠY** | Emulator | `bash run-drill.sh` / `run-drill.bat` |
| **kb200 trên Emulator** | `sao-luu-emulator.sh` | 35 | **CHƯA CHẠY** | Emulator | |
| Windows thật (BAT, DPAPI, Task Scheduler) | `staging/scripts/windows/*.bat` | – | **CHƯA KIỂM THỬ** | – | |
| macOS | – | – | **CHƯA KIỂM THỬ** | – | |

---

# TEST-CHECKLIST – giai đoạn 2.3 (kèm kết quả 2.2 bên dưới) – mục GĐ 2.3.4 ở CUỐI tệp

> **Trạng thái hiện hành: GĐ 2.3.3 – NO-GO.** Kết luận, kết quả kiểm thử và rủi ro hiện hành nằm ở **GD2.3.3-BAO-CAO.md**. Các mục gắn nhãn **[LỊCH SỬ …]** chỉ để đối chiếu, **không còn hiệu lực** nếu mâu thuẫn với bản 2.3.3.

## GĐ 2.3.1 – tổng hợp hiện hành
Bảng kết quả theo loại của bản 2.3.1: **GD2.3.1-BAO-CAO.md §3** (nguồn duy nhất). Bảng "GĐ 2.3 – tổng hợp" bên dưới là **lịch sử của bản 2.3** (SHA 41ca7b9b…) – người rà soát đã chạy Emulator: 522/525 (3 lỗi W15 do mã kiểm thử), không dùng cho bản 2.3.1.

Ca mới 2.3.1 – Emulator (CHƯA KIỂM THỬ): X11–X15, X21–X23 (theo dòng, việc nội bộ, gắn phiếu kho), S01–S04 (tìm kiếm / đếm phía máy chủ), N001–N100 (8 mốc số dòng), C01 (đồng thời), C02 (ngắt giữa chừng), G01 (Quản lý được cấp việc nội bộ), Q09 (Q1-R không nới quyền), M01–M06 (bảo trì), M1–M3 (đồng thời 10 người).
Ca mới 2.3.1 – mô phỏng (PASS mô phỏng): G11–G14, G19–G22 (luồng), 12 ca tìm kiếm / Dashboard, 12 ca D-07, 4 ca Apps Script (file lớn, phiên, giới hạn 2 GB, email), 6 tình huống tự kiểm bộ chạy.

## [LỊCH SỬ 2.3 – xem 2.3.1] GĐ 2.3 – tổng hợp theo LOẠI kết quả (không gộp)
| Bộ kiểm thử | Phiên bản | PASS mô phỏng | PASS Emulator | PASS Staging | FAIL | Chưa kiểm thử |
|---|---|---|---|---|---|---|
| Rules gốc 362 + W15 3 (người rà soát độc lập) | **RC2** (SHA 4afd42ec…) | — | **365 / 365** | 0 | 0 | — |
| Rules chính thức 2.3 (`rules.test.mjs`, 525 phép thử) | **2.3** (SHA 41ca7b9b…) | — | 0 | 0 | 0 | **525** |
| Rules Q1-R (`rules.q1r.test.mjs`, 56 phép thử) | 2.3 Q1-R (SHA 12e76726…) | — | 0 | 0 | 0 | **56** |
| Luồng GĐ 2.3 (`flows23.py`) | bản xem trước 2.3 | **19 / 19** | — | — | 0 | — |
| Luồng GĐ 2.2 (`flows.py`, 3 kỳ vọng đổi theo QĐ 6 / FW-1 / FW-4) | bản xem trước 2.3 | **26 / 26** | — | — | 0 | — |
| Ma trận mô phỏng 2.2 (`rules_matrix.py`, 45 ca × 8) | bản xem trước 2.3 | **360 / 360** (sau khi đổi kỳ vọng W33 u3 theo QĐ 4; lần chạy trước khi đổi: 359 / 360, lệch đúng ca này) | — | — | 0 | — |
| Apps Script thử nghiệm (`selftest.mjs`, giả lập dịch vụ Google) | staging/apps-script | **10 / 10** (giả lập) | — | 0 | 0 | Kiểm trên Google thật |
| Chuyển đổi + đối soát D-07 (`migrate-2.3.mjs`, `doi-soat-migration.mjs`) | staging/scripts | — | 0 | 0 | 0 | **Chưa chạy** (không có Emulator / Staging) |
| Khói giao diện 8 vai trò, 6 màn hình | bản xem trước 2.3 | Không lỗi trang, không lệnh bị chặn | — | — | 0 | — |
| Đo lượt đọc (`reads23.py`) | bản xem trước 2.3 | Số đo mô phỏng – FIREBASE-COST-ESTIMATE | — | — | — | Đo trên Firebase thật |

**Quy ước:** PASS mô phỏng = chạy trên Firestore giả lập + Rules viết lại bằng JavaScript trong bản xem trước; **không dùng cho quyết định GO** (bản 2.2 từng đạt 360/360 mô phỏng nhưng FAIL trên Emulator). Bản 2.3 có thay đổi Rules nên **không thừa hưởng PASS Emulator của RC2**.

Kỳ vọng đổi theo quyết định (ghi rõ): R12 (Emulator) cho phép → chặn với Kế toán; W33 (Emulator + mô phỏng) chặn → cho phép với u3 (CHT p0); C03 (mô phỏng) 110% → 100%; C07, C08 (mô phỏng) chuyển sang kiểm `repostForm` / `allocBuild` vì ghi bút toán đã chuyển vào giao dịch duyệt.

### Kết quả chi tiết – luồng GĐ 2.3 (mô phỏng)
| Mã | Vai trò | Nội dung | Mô phỏng | Emulator | Staging | Chi tiết |
|---|---|---|---|---|---|---|
| G01 | u7 | Kế toán: thấy đủ đơn tài chính, không thấy đơn nghỉ phép không liên quan, công tác chỉ khi có chi phí | **PASS mô phỏng** | — | — | thấy 14 đơn đúng phạm vi, 0 đơn nghỉ phép / công tác không chi phí |
| G02 | u7 | Kế toán: truy vấn mọi đơn (kind==form) bị Rules chặn | **PASS mô phỏng** | — | — | chặn truy vấn rộng, cho truy vấn đúng nhóm |
| G07 | u7 | Duyệt bước cuối: đơn + bút toán phân bổ 2 CT + sổ quỹ ghi CÙNG giao dịch | **PASS mô phỏng** | — | — | 2 bút toán + 1 sổ quỹ + đơn hoàn tất trong 1 giao dịch |
| G08 | u7 | Mất kết nối giữa giao dịch duyệt: không ghi gì; thử lại đủ, không trùng | **PASS mô phỏng** | — | — | lần 1 lỗi → 0 bản ghi; lần 2 đủ; ghi bổ sung = 0 (không trùng) |
| G11 | u7 | Thực nhận giao thẳng: vượt 100% bị chặn; trong hạn ghi receipts + po_track + chi phí cùng giao dịch | **PASS mô phỏng** | — | — | còn được nhận 2 → nhận 3 bị chặn; nhận 1 ghi đủ 3 bản ghi |
| G12 | u7 | Phát lại phiếu thực nhận cũ để cộng SL lần 2 vào po_track → Rules chặn | **PASS mô phỏng** | — | — | chặn |
| G15 | u7 | Đối soát D-03: phát hiện đơn đã duyệt thiếu bút toán; ghi bổ sung; chạy lại không trùng | **PASS mô phỏng** | — | — | phát hiện 2 đơn thiếu; ghi bổ sung 3 mục; lần 2 = 0 |
| G16 | u7 | FW-5: liên kết chứng từ cũ (gõ tay) với ID đơn mua – chỉ tạo mới | **PASS mô phỏng** | — | — | tạo được, không sửa được, hết cảnh báo |
| G03 | u3 | Chỉ huy trưởng: điều hành việc CT mình là CHT; không sửa CT, không đổi nhân sự, không tài chính | **PASS mô phỏng** | — | — | CT ACT-2026-001: giao việc / dời hạn được; sửa CT / nhân sự / tài chính không |
| G05 | u3 | Tạo đơn phân bổ nhiều CT/khoản mục: hợp lệ cho phép; vượt tổng, cộng dồn sai, 11 dòng bị chặn | **PASS mô phỏng** | — | — | hợp lệ OK; 3 dạng sai đều bị chặn (giao diện + Rules mô phỏng) |
| G06 | u3 | Đơn công tác: cờ hasCost sai với số tiền bị chặn | **PASS mô phỏng** | — | — | chặn đơn công tác có chi phí nhưng hasCost=false |
| G09 | u3 | Người tạo đơn (thành viên, không quyền tài chính) ghi bút toán sau khi đơn đã duyệt → chặn | **PASS mô phỏng** | — | — | chặn cả sai số tiền lẫn ghi ngoài giao dịch duyệt |
| G04 | u10 | Quản trị hệ thống cấp kho.op (quyền chỉ BGĐ cấp) cho nhân viên → chặn | **PASS mô phỏng** | — | — | chặn cấp kho.op và tạo hồ sơ Thủ kho |
| G04b | u1 | Ban giám đốc cấp kho.op có nhật ký → cho phép | **PASS mô phỏng** | — | — | cho phép |
| G17 | u1 | Đối soát D-01/D-02 khớp trên dữ liệu mẫu; sửa lệch tồn → phát hiện | **PASS mô phỏng** | — | — | dữ liệu mẫu: 0 chênh lệch; sửa tồn +7 → D-01 báo 2 |
| G18 | u1 | Đối soát D-04: mất bút toán phiếu xuất → phát hiện | **PASS mô phỏng** | — | — | phát hiện |
| G13 | u9 | Nhận vượt: Thủ kho đề nghị (có lý do), không tự duyệt; BGĐ duyệt → cộng phần vượt | **PASS mô phỏng** | — | — | đề nghị tạo được; tự duyệt bị chặn; lý do < 5 ký tự bị chặn |
| G14 | u9 | Phiếu nhập kho theo đơn mua: trong hạn cộng po_track cùng giao dịch; vượt bị chặn; bỏ qua po_track bị Rules chặn | **PASS mô phỏng** | — | — | trong hạn OK; vượt bị chặn; thiếu po_track bị chặn |
| G13b | u1 | BGĐ duyệt đề nghị nhận vượt → po_track.extra tăng đúng, trong cùng giao dịch | **PASS mô phỏng** | — | — | duyệt OK, extra cộng đúng |

### Ca Emulator mới của GĐ 2.3 (chưa chạy)
X01–X20: đọc đơn tài chính / công tác có chi phí / đơn nghỉ phép; cấp `kho.op`; phân bổ vượt / hợp lệ; `hasCost` sai; ghi bổ sung đúng / sai số tiền; duyệt + ghi bút toán cùng giao dịch; thực nhận trong / vượt 100%; phát lại phiếu; BGĐ duyệt vượt; phiếu nhập theo đơn không cập nhật sổ; `doc_links` tạo / sửa; CHT dời hạn / sửa CT; tin nhắn nhóm. Danh sách đầy đủ ở `security/rules.test.mjs`.


## Quy ước (không gộp các loại kết quả)
| Trạng thái | Ý nghĩa |
|---|---|
| **PASS mô phỏng** | Chạy thật bằng trình duyệt tự động trên **bản xem trước**: Firestore và Rules **mô phỏng** bằng JavaScript, dữ liệu giả lập |
| **PASS Emulator** | Rules thật chạy trên Firebase Emulator (`preview/security`) |
| **PASS Staging** | Chạy trên dự án Firebase thử nghiệm với tài khoản thử nghiệm |
| **FAIL** | Đã chạy, không đạt |
| **CHƯA KIỂM THỬ** | Chưa chạy, hoặc chỉ mới có thiết kế |

> Ghi chú đối chiếu với bản 2.1: 39 dòng "PASS" của bản 2.1 đều là **PASS mô phỏng** (bản 2.1 không ghi rõ). Ở bản này mọi dòng đều được phân loại lại. **Không có dòng nào PASS Emulator hoặc PASS Staging.**
> Ngày chạy: 23/12/2026 · nhánh `ui-v2` · kịch bản kiểm thử nằm trong `giaoviec/preview/tests/`.

## 1. Chức năng
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 1.1 | Mở mọi trang với 8 vai trò: không lỗi JS, không tràn ngang (1366×768, 390×844) | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Kịch bản t1, 23/12/2026 |
| 1.2 | Dự toán: nhập → chốt → khóa giá trị ban đầu | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4 |
| 1.3 | Đề nghị điều chỉnh → BGĐ duyệt → dự toán hiện hành tăng | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4 |
| 1.4 | Khoản mục tùy chỉnh | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Kiểm tra bằng mắt (p5) |
| 1.5 | Ngưỡng cảnh báo 80/90/100 cấu hình được, cảnh báo hiển thị | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4 |
| 1.6 | Xuất CSV dự toán | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Chưa mở file tải về |
| 1.7 | Gantt: kéo dời → xem trước → xác nhận; kết quả lưu khớp xem trước | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t2 |
| 1.8 | Gantt: kéo mép đổi hạn | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 1.9 | Gantt: chặn liên kết vòng | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4 |
| 1.10 | Gantt: vẽ đúng FF / SF và lag âm | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Chỉ có FS/SS trong dữ liệu mẫu |
| 1.11 | Mã công trình cấp qua transaction | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4 |
| 1.12 | Màn chạy thử dữ liệu cũ chưa gắn công trình | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1/t4 |
| 1.13 | Nhật ký phân quyền xem được trong Cài đặt | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | P02 |
| 1.14 | Cấu hình phương pháp tính giá xuất kho | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Màn hình hiển thị; thay đổi bởi BGĐ: W30 |

## 2. Vai trò (đăng nhập và thao tác cơ bản)
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 2.1 | Ban giám đốc (+ quản trị) | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1, t4 |
| 2.2 | Quản trị hệ thống: không thấy tài chính, giá kho, đơn của người khác | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1, R-matrix |
| 2.3 | Quản lý công trình: chỉ CT mình tham gia; thấy dự toán / chi phí, không thấy HĐ / lợi nhuận | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4 |
| 2.4 | NV thiết kế | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1 |
| 2.5 | NV hồ sơ | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1 |
| 2.6 | NV thi công | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1 |
| 2.7 | Kế toán: thấy HĐ, dự toán, chi phí, mọi đơn; không thấy lợi nhuận; không duyệt điều chỉnh | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4, R-matrix |
| 2.8 | Thủ kho: thấy giá nhập, lập phiếu kho | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | flows K01–K09 |

## 3. Phân quyền dữ liệu tài chính
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 3.1 | Ma trận 45 thao tác × 8 vai trò, gọi thẳng lớp dữ liệu (360/360) | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | tests/rules_matrix.py |
| 3.2 | Trình duyệt không đăng ký đọc dữ liệu ngoài quyền (window.__denied rỗng ở 8 vai trò) | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1 |
| 3.3 | Bộ 362 phép thử trên Firestore Emulator với Rules thật | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Môi trường làm việc bị chặn tải emulator; bộ test giao trong ZIP |
| 3.4 | Rules sinh ra khớp mô hình quyền (npm run check) | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | gen-rules --check |
| 3.5 | Apps Script kiểm tra quyền tải / xem tài liệu tài chính | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Chưa thay đổi Apps Script |
| 3.6 | Quyền chia sẻ file trên Drive | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Cần kiểm tra trên tài khoản Drive thật |
| 3.7 | Tài khoản bị khóa bị từ chối mọi thao tác | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | P05 |
| 3.8 | Thay đổi quyền bắt buộc có nhật ký; không tự sửa quyền | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | P01, P04, W01, W02 |

## 4. Tạo và sửa công trình
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 4.1 | Tạo CT, hợp đồng lưu riêng project_fin | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4 |
| 4.2 | Đổi tên CT: liên kết giữ nguyên | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4 |
| 4.3 | Đổi tên CT: tên phòng chat cập nhật | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 4.4 | Không xóa được công trình | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | W12 |
| 4.5 | Chỉ BGĐ / PM đổi nhân sự | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | W10, W11 |
| 4.6 | Đơn đã duyệt hiện "tên khi lập đơn" sau đổi tên | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## 5. Giao việc và cập nhật tiến độ
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 5.1 | Giao việc từ CT (chọn sẵn CT, người phối hợp) | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | GĐ 2.0 |
| 5.2 | Giao việc thuộc CT chỉ BGĐ / QLCT tham gia | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | W33 |
| 5.3 | Dời hạn việc của CT chỉ người có task.schedule | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | W34 |
| 5.4 | Không xóa việc đang có việc phụ thuộc | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 5.5 | Báo cáo tiến độ, chuyển bước (hồi quy luồng cũ) | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## 6. Phê duyệt đơn từ
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 6.1 | Duyệt đủ bước đề nghị thanh toán → ghi sổ thanh toán và chi phí đúng | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t6, C06, C07 |
| 6.2 | Đơn đã duyệt: không sửa, không xóa | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | W31, W32 |
| 6.3 | Người lập không tự duyệt bước sau của đơn mình | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Đã sửa code, chưa có kịch bản |
| 6.4 | 6 mẫu đơn: gửi / duyệt / từ chối / bổ sung / hủy / in (hồi quy) | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## 7. Nhập / xuất kho, giá vốn
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 7.1 | Bình quân gia quyền sau mỗi lần nhập | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K01 |
| 7.2 | Đơn giá xuất tại thời điểm lập, làm tròn đồng | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K02 |
| 7.3 | Sổ kho lưu đủ các trường | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K03 |
| 7.4 | Chi phí CT ghi cùng giao dịch xuất kho | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K04 |
| 7.5 | Giá nhập mới không đổi phiếu cũ | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K05 |
| 7.6 | Hoàn trả theo đơn giá phiếu xuất gốc | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K06 |
| 7.7 | Chặn hoàn trả vượt | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K07 |
| 7.8 | Chặn tồn âm | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K08 |
| 7.9 | Xuất hết → giá trị tồn 0, xử lý làm tròn | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K09 |
| 7.10 | Chỉ BGĐ đổi phương pháp tính giá | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K10, W30 |
| 7.11 | Phiếu kho phải có sổ giá; không sửa phiếu | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | W26–W28 |
| 7.12 | Kiểm kê thừa / thiếu theo đơn giá bình quân | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## 8. Chi phí, cam kết, thanh toán
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 8.1 | Mua giao thẳng duyệt → chỉ cam kết | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C01 |
| 8.2 | Thực nhận nhiều lần → chi phí theo SL × giá xác nhận | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C02 |
| 8.3 | Chặn nhận vượt 110% | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C03 |
| 8.4 | Trả hàng NCC | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C04 |
| 8.5 | Đóng đơn giải phóng cam kết | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C05 |
| 8.6 | Thanh toán theo đơn mua (ID) không ghi chi phí lần 2 | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C06 |
| 8.7 | Ghi lại không trùng | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C07 |
| 8.8 | Chặn tổng phân bổ vượt giá trị chứng từ | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C08 (phía trình duyệt) |
| 8.9 | Đảo bút toán, không đảo 2 lần | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C09, W22, W23 |
| 8.10 | 7 chỉ tiêu tách bạch | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C10 |
| 8.11 | Giao diện nhập phân bổ nhiều công trình / khoản mục | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Chưa làm giao diện |
| 8.12 | Tạm ứng → hoàn ứng → tạm ứng còn lại đúng | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Có dữ liệu mẫu, chưa kịch bản riêng |

## 9. Dữ liệu cũ chưa có projectId
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 9.1 | Hiển thị bằng tên đã lưu, xếp "Không gắn công trình" | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1 |
| 9.2 | Chạy thử chuyển đổi (chỉ đọc) | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 9.3 | Chuyển đổi thật trên bản sao | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 9.4 | Chuyển giá cũ sang item_costs / stock_move_costs, đối soát | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## 10. Giao diện điện thoại
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 10.1 | 390×844 không tràn ngang | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1 |
| 10.2 | Điện thoại thật iOS / Android | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## 11. Nhiều người cập nhật đồng thời
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 11.1 | Hai người duyệt cùng điều chỉnh | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 11.2 | Hai người tạo CT cùng lúc | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 11.3 | Hai thủ kho xuất cùng vật tư | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 11.4 | Hai người kéo Gantt cùng lúc | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## 12. Hiệu năng, lượt đọc / ghi
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 12.1 | Đo lượt đọc thật theo vai trò | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Chỉ có ước tính (FIREBASE-COST-ESTIMATE) |
| 12.2 | Gantt > 100 việc | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## 13. Sao lưu và khôi phục
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 13.1 | Export staging | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 13.2 | Khôi phục staging + đối soát | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 13.3 | Diễn tập quay lui Q1/Q2/Q3 | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## Tổng hợp
| Loại | Số dòng |
|---|---|
| PASS mô phỏng | 57 |
| PASS Emulator | 0 |
| PASS Staging | 0 |
| FAIL (tồn tại) | 0 |
| CHƯA KIỂM THỬ (mô phỏng) | 27 |
| **Tổng** | **84** |

Các lỗi phát hiện trong quá trình kiểm thử và đã sửa trước khi chốt bảng (không tính vào FAIL tồn tại):
- Rules tạo công trình chặn BGĐ (F-11).
- Kế toán không thấy đơn mua để xác nhận thực nhận (F-13).
- Kiểm tra tổng phân bổ bị bỏ qua khi thanh toán có liên kết đơn mua (C08).
- Dữ liệu mẫu thiếu đơn mua giao thẳng.

## Kết quả chi tiết – luồng nghiệp vụ (mô phỏng)
| Mã | Nội dung | Kết quả | Ghi chú |
|---|---|---|---|
| K01 | Nhập 10 @60.000: đơn giá bình quân = (giá trị tồn + giá trị nhập)/(SL tồn + SL nhập) | PASS mô phỏng | tồn đầu 180 / 8100000 → BQ 45789.47 (kỳ vọng 45789.47) |
| K02 | Xuất 3: đơn giá xuất = BQ tại thời điểm lập phiếu, giá trị làm tròn đồng | PASS mô phỏng | vOut 137368 (3 × 45789.47) |
| K03 | Sổ kho lưu đủ: tồn đầu, giá trị tồn đầu, SL/giá trị nhập, BQ, SL/đơn giá/giá trị xuất, tồn cuối, giá trị tồn cuối | PASS mô phỏng | ['itemId', 'qOpen', 'vOpen', 'qIn', 'vIn', 'pIn', 'qOut', 'pOut', 'vOut', 'round', 'qClose', 'vClose', 'avgClose'] |
| K04 | Xuất cho công trình ghi chi phí vật tư CÙNG giao dịch, đúng giá trị xuất | PASS mô phỏng | chi phí 137368 |
| K05 | Giá nhập mới KHÔNG làm thay đổi giá trị phiếu xuất cũ | PASS mô phỏng | {"same":true} |
| K06 | Hoàn trả liên kết phiếu xuất gốc, dùng đúng đơn giá xuất gốc, giảm chi phí công trình | PASS mô phỏng | {"pIn":45789.333333333336,"pOut":45789.333333333336,"vIn":91579,"e":-91579,"returned":{"it1":2}} |
| K07 | Chặn hoàn trả vượt số lượng đã xuất (3 xuất, đã trả 2, trả thêm 2) | PASS mô phỏng | EXC  "Đầu phun sprinkler hướng xuống 68°C": chỉ còn hoàn trả tối đa 1 (đã xuất 3). |
| K08 | Chặn tồn âm (xuất nhiều hơn tồn) | PASS mô phỏng | EXC  Không đủ hàng trong kho (không cho tồn âm):
Đầu phun sprinkler hướng xuống 68°C: tồn 194, cần 195 |
| K09 | Xuất hết: giá trị tồn về 0, chênh lệch làm tròn được ghi lại (không để giá trị “treo”) | PASS mô phỏng | {"q":194,"vOpen":9104211,"vOut":9104211,"round":0,"qClose":0,"vClose":0,"val":0} |
| K10 | Thủ kho không đổi được phương pháp tính giá | PASS mô phỏng | EXC permission-denied Missing or insufficient permissions. |
| C01 | Mua giao thẳng đã duyệt: chỉ ghi CAM KẾT (chưa phải chi phí thực tế) | PASS mô phỏng | {"commit":["commit:3180000"],"nh":"Giao thẳng công trình"} |
| C02 | Xác nhận thực nhận (giao nhiều lần): ghi chi phí thực tế theo SL × giá xác nhận | PASS mô phỏng | {"ok":true,"amt":75000,"kind":"actual","total":75000} |
| C03 | Chặn nhận vượt 110% số lượng đặt | PASS mô phỏng | EXC  "Giấy A4": nhận 100.018 vượt quá 110% số lượng đặt (20). |
| C04 | Trả hàng NCC: thực nhận âm, giảm chi phí | PASS mô phỏng | {"id":"nvjidx9bjrngb9","total":-75000} |
| C05 | Đóng đơn / hủy phần còn lại: giải phóng cam kết bằng bút toán âm, không xóa | PASS mô phỏng | {"cx":-967500,"kind":"commit"} |
| C06 | Thanh toán cho đơn mua (liên kết bằng ID): KHÔNG ghi chi phí lần 2, chỉ ghi sổ thanh toán | PASS mô phỏng | {"n0":0,"refpo":"f6","tx":true} |
| C07 | Duyệt lại / gọi lại ghi nhận: không sinh bút toán trùng (id theo chứng từ) | PASS mô phỏng | {"n":1} |
| C08 | Phân bổ nhiều công trình / khoản mục: chặn tổng phân bổ vượt giá trị chứng từ | PASS mô phỏng | EXC Tổng phân bổ 1.100 đ vượt giá trị chứng từ 1.000 đ. |
| C09 | Đảo bút toán: ghi âm đúng bằng gốc, giữ bản gốc; không đảo 2 lần | PASS mô phỏng | {"orig":42400000,"rev":-42400000,"again":"EXC permission-denied"} |
| C10 | Tách 7 chỉ tiêu: dự toán, cam kết còn lại, thực tế, đã thanh toán, công nợ NCC, tạm ứng, hoàn ứng | PASS mô phỏng | {"estimate":1031770000,"commitOpen":0,"actual":592012500,"paid":0,"ap":2212500,"adv":0,"settled":0,"advOpen":0} |
| P01 | Thay đổi quyền qua giao diện: ghi nhật ký trước/sau, người thực hiện, lý do (cùng giao dịch) | PASS mô phỏng | {"g":{"fin.estimate.view":"assigned"},"audit":true,"reason":"Thử cấp quyền xem dự toán","before":{},"by":"u1"} |
| P02 | Xem nhật ký phân quyền trong Cài đặt | PASS mô phỏng | Mọi thay đổi hồ sơ quyền, ngoại lệ quyền, khóa / mở khóa đều phải ghi kèm một dòng nhật ký trong cùng giao dịch (Rules b |
| P03 | Quản trị kỹ thuật mở tài khoản Kế toán: mọi ô quyền và ô khóa bị vô hiệu | PASS mô phỏng | {"locked":true,"allDis":true,"lockDis":true} |
| P04 | Không tự sửa quyền của chính mình | PASS mô phỏng | {"selfDis":true,"prof":true} |
| P05 | Tài khoản bị khóa: Rules từ chối mọi thao tác (kể cả đọc việc của mình) | PASS mô phỏng | permission-denied |
| Z01 | Không có lỗi JavaScript trong toàn bộ kịch bản | PASS mô phỏng | [] |

## Kết quả chi tiết – ma trận phân quyền (mô phỏng)
Xem PERMISSION-COMPLIANCE.md mục 5 (360 phép thử).

## GĐ 2.3.2 – mục kiểm thử mới
| Mã | Nội dung | Loại / kết quả | Ghi chú |
|---|---|---|---|
| V01–V04 | Đối chứng đọc đơn (thanh toán, nghỉ phép, công tác có / không chi phí) – Rules chính và Q1-R cùng dữ liệu | CHƯA KIỂM THỬ Emulator | `rules.test.mjs`, `rules.q1r.test.mjs` |
| Q09 | Kế toán (u7) đọc đơn thanh toán; QLCT (u8) bị chặn | CHƯA KIỂM THỬ Emulator | theo `Q09.patch` |
| O01–O09 | Số dư đầu kỳ: lập, bất biến, ký đúng vai trò / băm / bằng chứng / thứ tự | CHƯA KIỂM THỬ Emulator | `rules.test.mjs` |
| M1–M4 | Đồng thời + nguyên nhân từ chối + tải lại trang ghi tiếp | CHƯA KIỂM THỬ Emulator | `rules.concurrency.test.mjs` |
| S1–S10, S4b | D-07: thiếu / sai người / sai vai trò / sửa sau ký / ký trước mốc / phát sinh sau mốc … | PASS mô phỏng 23/23 | `d07-tests.mjs`; Emulator: `d07-emulator.sh` CHƯA chạy |
| G23 | Kế toán lập số dư; băm trình duyệt = băm script chuyển đổi; nội dung không sửa được | PASS mô phỏng | băm 5013d620198c… khớp=True; sửa bị chặn=True |
| G24 | BGĐ duyệt trước khi đủ chữ ký → chặn | PASS mô phỏng | chặn |
| G24 | Kế toán ký thay vai trò Thủ kho → chặn | PASS mô phỏng | chặn |
| G24 | Thủ kho ký số lượng → cho phép | PASS mô phỏng | được |
| G24 | Nhân viên thi công ký vai trò Kế toán → chặn | PASS mô phỏng | chặn |
| G24 | Kế toán ký giá trị → cho phép | PASS mô phỏng | được |
| G24 | BGĐ phê duyệt → cho phép | PASS mô phỏng | được |
| G25 | Mất kết nối giữa phiếu 20 dòng → tải lại trang → nút "Tiếp tục ghi" → đủ 20 dòng, 20 bút toán, lũy kế đúng, không trùng | PASS mô phỏng | sau ngắt: 7/20 dòng, 'dang-ghi'; nút: có; sau tiếp tục: 20 dòng, 20 bút toán, 'xong' |
| PASS Staging | Diễn tập R0–R9 (`staging/STAGING-PLAN.md`) | CHƯA | chưa dựng Staging |

## GĐ 2.3.3 – mục kiểm thử mới
| Mã | Nội dung | Loại / kết quả | Ghi chú |
|---|---|---|---|
| M1–M4 (gốc) · M5–M10 | Đồng thời bằng mã web (`receipt-core`): phân loại + xác minh, tự hủy, một phần, hai phiên, thu hồi quyền, mất mạng SDK, chống trùng | CHƯA KIỂM THỬ Emulator | + lặp M1–M4 × 10 |
| M4-trình duyệt | Mất mạng thật + tải lại trang (Chromium + Emulator) | CHƯA KIỂM THỬ | browser/m4-browser.mjs |
| X24–X28 · K01–K09 | Vòng đời phiếu · đợt chốt · cờ hệ thống (× 8 vai trò) | CHƯA KIỂM THỬ Emulator | rules.test.mjs |
| H01–H11 | Chế độ chốt sổ | CHƯA KIỂM THỬ Emulator | rules.chotso.test.mjs |
| R0–R9 | Diễn tập liên tục | CHƯA KIỂM THỬ | drill-r1-r5.mjs |
| S11–S16 | checkOpening: thứ tự, khung giờ, người chỉ định, đợt chốt, bằng chứng, người lập | PASS mô phỏng 29/29 | d07-tests.mjs |
| B1–B10 | Sao lưu / khôi phục | PASS mô phỏng 10/10 | sao-luu-tests.mjs |
| G30 | Phiếu bị từ chối ngay dòng đầu (người khác vừa nhận hết) → tự HỦY có lý do, giữ lịch sử, không còn phiếu rỗng | PASS mô phỏng | flows233 |
| G31 | Phiếu nhận MỘT PHẦN: dừng ở dòng vượt, còn "đang ghi"; nút "Đóng phần đã nhận" trên giao diện → "một phần", không xóa dòng | PASS mô phỏng | flows233 |
| G32 | Nút "Đóng phần đã nhận" (giao diện) → trạng thái "một phần", giữ 2 dòng, có lý do | PASS mô phỏng | flows233 |
| G33 | Hai phiên cùng người lập "Tiếp tục ghi" một phiếu dở cùng lúc → đủ dòng, không trùng; người khác bị chặn | PASS mô phỏng | flows233 |
| G34 | Mất mạng giữa phiếu (SDK ngoại tuyến) → "mất mạng", không ghi sai; có mạng → tiếp tục đủ dòng | PASS mô phỏng | flows233 |
| G35 | Thu hồi quyền giữa chừng → "mất quyền", không ghi thêm; BGĐ chỉ đóng phiếu khi quá 24 giờ, khớp số dòng | PASS mô phỏng | flows233 |
| G36 | Đối soát D-10 / D-11 trên các phiếu trên (kể cả bị từ chối / một phần / hủy) → không lệch; sửa tay 1 bút toán → D-10 báo lệch | PASS mô phỏng | flows233 |
| G37 | Chế độ bảo trì: cờ bật → banner "chỉ đọc"; mọi ghi bị Rules chặn với thông báo bảo trì; tắt → ghi lại được | PASS mô phỏng | flows233 |
| R01 | u1: tab "Tài nguyên hệ thống" hiện | PASS mô phỏng | tai-nguyen233 |
| R01 | u7: tab "Tài nguyên hệ thống" ẩn | PASS mô phỏng | tai-nguyen233 |
| R01 | u3: tab "Tài nguyên hệ thống" ẩn | PASS mô phỏng | tai-nguyen233 |
| R02 | Màn hiển thị đủ 4 loại nguồn: ƯỚC TÍNH, ĐO PHIÊN NÀY, CHƯA XÁC ĐỊNH (+ THẬT sau khi đếm) | PASS mô phỏng | tai-nguyen233 |
| R03 | Đếm số tài liệu trên máy chủ → nhãn THẬT | PASS mô phỏng | tai-nguyen233 |
| R04 | Không có Apps Script → dung lượng Drive "CHƯA XÁC ĐỊNH" (không bịa số) | PASS mô phỏng | tai-nguyen233 |
| R05 | Ngưỡng cảnh báo 60 / 80 / 90% | PASS mô phỏng | tai-nguyen233 |
| R06 | BGĐ bật chế độ tiết kiệm → lưu system/tiet_kiem, giao diện áp dụng | PASS mô phỏng | tai-nguyen233 |
| R07 | Nhân viên không tắt / bật được chế độ tiết kiệm (Rules mô phỏng) | PASS mô phỏng | tai-nguyen233 |
| R08 | Dự báo vượt 60% → ghi lịch sử cảnh báo (≤ 20 mục) và hiển thị | PASS mô phỏng | tai-nguyen233 |
| R09 | Danh mục vật tư chỉ tải khi vào Kho, hủy listener khi rời | PASS mô phỏng | tai-nguyen233 |
| R10 | Trang đầu công việc ≤ 50 (+ đơn ≤ 50 / nhóm) thay vì 100 | PASS mô phỏng | tai-nguyen233 |


---

## GĐ 2.3.4 – HỒI QUY TOÀN HỆ THỐNG (32 nhóm, chạy lại trên mã commit hiện tại – KHÔNG dùng kết quả 2.3.3)

Quy ước: **PASS MÔ PHỎNG** = mã web thật trên bản xem trước (Chrome thật, Firestore + Rules mô phỏng) hoặc thư viện chạy trên Firestore giả lập; **PASS TRÌNH DUYỆT** = thao tác giao diện thật trên bản xem trước; **PASS EMULATOR / PASS STAGING** = chưa có (Emulator bị chặn tải trong môi trường Claude; chưa có Staging). Không nhóm nào FAIL.

Bộ đã chạy lại 2026-12-28 (tất cả đạt): flows 26/26 · flows23 23/23 · flows232 9/9 · flows233 8/8 · **flows234 9/9 (mới)** · search231 12/12 · rules_matrix 360/360 · t4_flows21 16/16 · t2_gantt (0 xung đột) · tai-nguyen233 12/12 · d07 29/29 · **sao-luu-tests 28/28 (mới)** · **kịch bản 200 vật tư 26/26 (mới)** · **danh-muc-tests 4/4 (mới)** · Apps Script selftest 28/28 · **core-unit 15/15 (mới)** · tự kiểm runner 17/17 · `npm run check` · kiem-tra-admin · kiem-tra-nhom (1.022 phép thử Emulator chia 14 nhóm, mỗi ca đúng 1 nhóm).

| # | Nhóm | Bằng chứng | Mô phỏng / trình duyệt | Emulator | Staging |
|---|---|---|---|---|---|
| 1 | Phân quyền 8 hồ sơ | rules_matrix 360/360 · flows P01–P05 · 808 ca bộ chính (Emulator) | PASS MÔ PHỎNG | CHƯA KIỂM THỬ (808 ca sẵn sàng) | CHƯA KIỂM THỬ |
| 2 | Ngoại lệ phân quyền từng tài khoản | flows P01/P03, rules_matrix (grants) | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 3 | Khóa tài khoản | flows P05, G44, core-unit U06/U07, X16 | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 4 | Giao việc nội bộ | flows (GĐ 2.0–2.2), t4 | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 5 | Giao việc theo công trình | flows W33/W34, t4, G40 (xóa kèm nhật ký) | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 6 | Chỉ huy trưởng | rules_matrix (site), flows23 | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 7 | Quản lý công trình | rules_matrix, flows23 | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 8 | Kế toán | rules_matrix, flows232 G23–G24, flows233 | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 9 | Thủ kho | flows K01–K09, G48 (ảnh chụp danh mục) | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 10 | Ban giám đốc | rules_matrix, flows, G45 (đợt chốt), G47 | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 11 | Mẫu quy trình | flows, G41 (xóa mẫu kèm nhật ký) | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 12 | Gantt và liên kết phụ thuộc | t2_gantt, t4 (chặn liên kết vòng) | PASS TRÌNH DUYỆT (bản xem trước) | — | CHƯA KIỂM THỬ |
| 13 | Dự toán và điều chỉnh dự toán | t4, flows23 | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 14 | Giá nhập / giá xuất bình quân gia quyền | flows K01–K02 | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 15 | Nhập kho, xuất kho, hoàn trả | flows K0x, t4 | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 16 | Đơn mua giao thẳng | flows23, flows233 G30–G35, core-unit | PASS MÔ PHỎNG | CHƯA KIỂM THỬ (M1–M10, K01–K08) | CHƯA KIỂM THỬ |
| 17 | Đơn mua qua kho | flows23 | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 18 | Nhận hàng từng phần | flows233 G31, core-unit, M6 | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 19 | Nhận vượt số lượng có phê duyệt | flows23, core-unit U08, M2, K06 | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 20 | Tạm ứng, hoàn ứng và thanh toán | flows C0x, t6 | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 21 | Phân bổ chi phí nhiều công trình | flows23 (FW-4) | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 22 | Bút toán đảo | flows23 | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 23 | Chống ghi trùng | core-unit U03/U04b/U05/U09, G42/G43, M7/M10, S200-A | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 24 | Đối soát D-01 đến D-11 | flows233 G36, d07 29/29 | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 25 | Chốt số dư đầu kỳ | flows232 G23–G24, G45; chốt sổ 17 ca (Emulator) | PASS MÔ PHỎNG | CHƯA KIỂM THỬ (17 ca đã sửa lỗi seed) | CHƯA KIỂM THỬ |
| 26 | Bảo trì | flows233 G37; 48 ca bảo trì | PASS MÔ PHỎNG | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 27 | Quay lui | 104 ca Q1-R; ROLLBACK-PLAN | — | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |
| 28 | Sao lưu và khôi phục | sao-luu-tests 28/28, kịch bản 200 vật tư 26/26 (lệnh thật, Admin giả lập) | PASS MÔ PHỎNG | CHƯA KIỂM THỬ (sao-luu-emulator.sh/.bat) | CHƯA KIỂM THỬ |
| 29 | Tìm kiếm và phân trang | search231 12/12 | PASS MÔ PHỎNG | — | CHƯA KIỂM THỬ |
| 30 | Dashboard và tài nguyên hệ thống | tai-nguyen233 12/12, G47 | PASS MÔ PHỎNG | — | CHƯA KIỂM THỬ |
| 31 | Tin nhắn và tệp đính kèm | flows (chat), G41; Apps Script selftest 28/28 | PASS MÔ PHỎNG | CHƯA KIỂM THỬ (Drive / Apps Script thật) | CHƯA KIỂM THỬ |
| 32 | Giao diện máy tính và điện thoại | t1_smoke (GĐ trước), G46 (giao diện "Tiếp tục ghi") | PASS TRÌNH DUYỆT (bản xem trước, G46) | — | CHƯA KIỂM THỬ |

Phép thử Emulator sẵn sàng, **CHƯA KIỂM THỬ**: 987 cũ (chính 808, Q1-R 104, bảo trì 48, đồng thời 10, chốt sổ 17) + 35 mới GĐ 2.3.4 (nhật ký xóa 18, kết nối 8, ảnh chụp danh mục 9) + lặp M1–M4 ×10 + M4 trình duyệt + diễn tập R0–R5 + R9 + kịch bản 200 vật tư.
