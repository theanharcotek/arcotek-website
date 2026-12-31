> **GĐ 2.3.4.3 (31/12/2026): tài liệu này đã được thay thế bởi bộ tài liệu `docs/gd2343/` (01–18).** Khi có chỗ mâu thuẫn – đặc biệt: "quét cấu trúc" nay là **kiểm kê cây** (cha ảo, ≈ 2 lượt / tài liệu), trạng thái VERIFIED chỉ có sau kiểm kê theo đường dẫn phiên bản 3, kết quả xác minh kiểu cũ coi như CHƯA XÁC MINH, BAT mới đánh số 01–12, hạn mức kiểm lại 31/12/2026 – thì theo tài liệu mới.

# Sẵn sàng triển khai – GĐ 2.3.4.2

**KẾT LUẬN: NO-GO cho Production · GO cho kiểm thử cục bộ.**

Lý do không lên mức cao hơn:

- Diễn tập R0–R5 + R9, 1.044 ca Rules, M1–M4 ×10, M4 trình duyệt và kb200 **chưa chạy lại trên Emulator** trong GĐ này, vì Emulator không tải được trong môi trường của Claude.
- Không dùng kết quả mô phỏng thay cho Emulator.
- Đủ điều kiện "GO Staging dữ liệu giả" khi các bước 1–3 trong `staging/STAGING-PLAN.md` (mục 2.3.4.2) đạt.

| # | Tiêu chí | Kết quả | Bằng chứng | Tệp kiểm thử | Môi trường | Vấn đề còn tồn tại | Điều kiện bước tiếp |
|---|---|---|---|---|---|---|---|
| 01 | Toàn bộ 1.044 ca cũ được bảo toàn | ĐẠT (ngoại tuyến) / CHƯA CHẠY LẠI | kiem-tra-nhom: 1.044 ca, 26 nhóm, mỗi ca đúng 1 nhóm; không sửa kỳ vọng ca nào | security/tools/kiem-tra-nhom.mjs | ngoại tuyến | Chưa chạy lại trên Emulator trong GĐ này | Chạy run-suites trên Emulator: 1.044 PASS FUNCTIONAL |
| 02 | Phép thử mới bổ sung đầy đủ | ĐẠT | 27 ca sao lưu 2.3.4.2 + 9 ca U (D07) + 8 ca bản xem trước | sao-luu-2342-tests.mjs, d07-tests.mjs, tests/flows2342.py | PASS MÔ PHỎNG | Chưa có bản Emulator của các ca mới | Chạy lại trên Emulator / Staging |
| 03 | P0-01 không tái phát | ĐẠT | A01–A19 (47/47), H01–H03 | sao-luu-2341-tests.mjs, tests/flows2341.py | PASS MÔ PHỎNG | – | Emulator: rules.theodoi.test.mjs |
| 04 | P0-02 không tái phát | ĐẠT | B01–B15, N01–N05 | sao-luu-2341-tests.mjs, sao-luu-2342-tests.mjs | PASS MÔ PHỎNG | – | Staging chu kỳ thật |
| 05 | P0-03 và lỗi GIU xử lý triệt để | ĐẠT | R01–R11 + G01–G15; qa-giu nguyên văn qua CLI; đối chứng 2.3.4.1 tái hiện lỗi | sao-luu-2341/2342-tests.mjs | PASS MÔ PHỎNG | Chưa chạy trên Windows thật | Chạy don-dep-thu.bat trên máy công ty (dữ liệu giả) |
| 06 | Không bỏ sót dữ liệu ngoài sơ đồ mà vẫn báo hoàn tất | ĐẠT có điều kiện | S01–S06: không chứng nhận → COMPLETE_WITH_WARNINGS; chứng nhận mới thấy nhóm lạ → INCOMPLETE | sao-luu-2342-tests.mjs | PASS MÔ PHỎNG | Nhóm con xuất hiện SAU lần quét và trước chứng nhận kế tiếp chỉ phát hiện ở lần quét sau (≤ 30 ngày) | Quét cấu trúc ở mỗi nâng cấp / đổi schema |
| 07 | Không xóa phụ thuộc của điểm cần giữ | ĐẠT | G01–G03, G12–G15, R08, R09 (tự hủy khi thiếu phụ thuộc) | sao-luu-2342-tests.mjs | PASS MÔ PHỎNG | – | – |
| 08 | Phục hồi từng điểm cần giữ sau dọn dẹp | ĐẠT | G01, G02, G12–G15: xóa thật rồi khôi phục từng bản còn lại từ đĩa, so nguồn tại mốc | sao-luu-2342-tests.mjs | PASS MÔ PHỎNG | Khôi phục vào Firestore thật chưa làm | Staging bước 6 |
| 09 | Không vượt ngân sách đọc kiểm soát được | ĐẠT | N01 (QA: 198 → tối đa 25), N02 56 tổ hợp, N03 tối thiểu 2 | sao-luu-2342-tests.mjs | PASS MÔ PHỎNG | Không khẳng định giới hạn đọc phía máy chủ không đo được (Rules) | Đối chiếu Console |
| 10 | Không mất dữ liệu khi sao lưu gián đoạn | ĐẠT | B11, B12, N04 (ngắt giữa trang bắt kịp, tiếp tục sau 3 ngày) | sao-luu-2341/2342-tests.mjs | PASS MÔ PHỎNG | – | – |
| 11 | Không nhân đôi dữ liệu khi khôi phục | ĐẠT | A-series, kb200 35/35, B07 trùng phần bị từ chối | kich-ban-200.mjs | PASS MÔ PHỎNG | kb200 Emulator chưa chạy | sao-luu-emulator.sh |
| 12 | Không ghi đè giao dịch mới hơn trái phép | ĐẠT | C12, chế độ B + xung đột có phê duyệt (kb200) | sao-luu-tests.mjs, kich-ban-200.mjs | PASS MÔ PHỎNG | – | – |
| 13 | Khôi phục đúng SL và giá trị từng mã vật tư | ĐẠT | kb200 (200 mã), D02, d07 D1–D3 | kich-ban-200.mjs, d07-tests.mjs | PASS MÔ PHỎNG | – | Emulator |
| 14 | Khôi phục đúng đầu phiếu, dòng, PO, bút toán | ĐẠT | D01/D02 đối soát B-01…B-12, U7/U8 từng bút toán | sao-luu-2341-tests.mjs, d07-tests.mjs | PASS MÔ PHỎNG | – | – |
| 15 | Diễn tập R0–R5 và R9 đạt trên cùng bộ dữ liệu | CHƯA ĐẠT – CHƯA CHẠY | Đã sửa nguyên nhân (_u, R9 có điều kiện); Emulator không tải được | drill-r1-r5.mjs, run-drill.sh/.bat | – | Chưa có bằng chứng Emulator | Chạy run-drill trên máy có mạng |
| 16 | R5 thất bại thì không mở lại | ĐẠT về mã / CHƯA CHẠY | drill: R9 chỉ khi R0–R5 đạt, nếu không giữ Rules bảo trì + lockProof | drill-r1-r5.mjs | – | Chưa chạy Emulator | như 15 |
| 17 | Không lỗi JS ở màn hình được kiểm thử | ĐẠT | 36 lần đo, 0 lỗi JS; flows2342 8/8; hồi quy bản xem trước | do-tai.py, tests/*.py | Chrome + bản xem trước | – | – |
| 18 | M1–M4 đạt 10 lượt liên tiếp | CHƯA CHẠY LẠI | Mốc QA 2.3.4.1: 10/10 | tools/run-suites.mjs (REPEAT) | Emulator | – | run-suites |
| 19 | M4 trình duyệt đạt | CHƯA CHẠY LẠI | Mốc QA: đạt | browser/m4-browser.mjs | Emulator + Chrome | – | RUN_BROWSER=1 |
| 20 | TAP, JSON, độ phủ quản lý độc lập | ĐẠT về mã | execGroup lưu ket-qua-chuc-nang.json + tapSha trước; độ phủ tiến trình riêng; phán quyết tách riêng | security/tools/nhom-lib.mjs, lay-do-phu.mjs | ngoại tuyến | Chưa chạy Emulator | run-suites |
| 21 | Không mất kết quả khi xuất độ phủ lỗi | ĐẠT về mã / CHƯA CHẠY | Tiến trình độ phủ chết → doPhu MISSING COVERAGE, chức năng giữ nguyên | nhom-lib.mjs | – | Chưa tái hiện 137 thật | run-suites trên chinh-n7 cũ |
| 22 | Dữ liệu mô phỏng đúng quy mô | ĐẠT | P02–P06: số thêm vào đúng bảng, việc / chứng từ tách, phòng chat trước tin nhắn; quy mô sai → lỗi | tests/flows2342.py, demo/seed.js | Chrome | Phiếu kho / bút toán A–D = ½ số việc (giả định) | – |
| 23 | Đo đủ 7 vai trò tại các quy mô | ĐẠT | 35 lần đo 7 vai trò × A–E + nền | performance/ket-qua-do-tai-2.3.4.2.json | TRÌNH DUYỆT GIẢ LẬP | Không phải Firebase thật | Staging Console |
| 24 | Dự báo tài nguyên 14 tình huống | ĐẠT | du-bao-2342.md / .json (T01–T14 + T14 có điều tiết, A–E × 4/7/10/20 người) | performance/du-bao-2342.mjs | DỰ BÁO | Phụ thuộc giả định GD | Đối chiếu Console 7 ngày |
| 25 | Phương án vận hành miễn phí cho 7 người trong phạm vi xác minh | ĐẠT có giới hạn | A: đạt; B: đạt nếu giữ tiết kiệm + tách ngày; C: ngưỡng hành động; D: cần tối ưu kiến trúc; E: vượt Spark | docs/FREE-TIER-7-USERS.md | DỰ BÁO | E không miễn phí được với kiến trúc hiện tại | Duyệt lịch vận hành |
| 26 | Hướng dẫn sao lưu / khôi phục Windows | ĐẠT về tài liệu + lệnh | 8 BAT + tạo khóa DPAPI + báo cáo tiếng Việt; W01 chạy các lệnh Node | docs/WINDOWS-BACKUP-GUIDE.md, staging/scripts/windows/ | Linux (giả lập) | BAT chưa chạy trên Windows thật | Thử trên máy Windows công ty, dữ liệu giả |
| 27 | Phương án quay lui an toàn | ĐẠT | ROLLBACK-PLAN.md (tương thích bản sao 2.3.4.1 ↔ 2.3.4.2) | docs/ROLLBACK-PLAN.md | – | – | – |
| 28 | Không thay đổi production | ĐẠT | Không merge, không deploy, không đổi Rules / Apps Script / Firebase / Drive; chỉ nhánh ui-v2 | git log | – | – | – |
| 29 | Không dùng dịch vụ trả phí | ĐẠT | Spark, script tự chạy trên máy công ty; không Cloud Functions / managed backup | – | – | – | – |
| 30 | Không suy giảm bảo mật / sai lệch nghiệp vụ trong phạm vi kiểm thử | ĐẠT trong phạm vi mô phỏng | Rules không đổi; đối soát nghiệp vụ 0 sai lệch ở các điểm khôi phục | SECURITY-REPORT.md | PASS MÔ PHỎNG | Rules chưa chạy lại trên Emulator | run-suites |

---

# PRODUCTION-READINESS – Đánh giá sẵn sàng triển khai

## GĐ 2.3.4.1 – Kết luận hiện hành: **NO-GO** (chi tiết: GD2.3.4.1-BAO-CAO.md)

| # | Tiêu chí (đề bài XVII) | Trạng thái |
|---|---|---|
| 1 | 3 P0 đã sửa, có kiểm soát | **ĐẠT MÔ PHỎNG** (47/47, đối chứng tái hiện lỗi). Emulator: CHƯA |
| 2 | 1.022 phép thử cũ đạt trên cùng phiên bản | **CHƯA KIỂM THỬ** (Emulator bị chặn) |
| 3 | Phép thử mới đạt | Mô phỏng / trình duyệt: ĐẠT. Emulator (22 ca): CHƯA |
| 4 | Kịch bản 200 vật tư 26/26 | Mở rộng thành 35/35 PASS MÔ PHỎNG; Emulator CHƯA |
| 5 | Không mất việc khi thêm collection | ĐẠT MÔ PHỎNG (B01, A15, KB P0-02) |
| 6 | Tiền / số dòng phiếu đúng sau khôi phục | ĐẠT MÔ PHỎNG (A01–A06, KB P0-01) |
| 7 | Không xóa phần thuộc chuỗi | ĐẠT MÔ PHỎNG (R01–R11) |
| 8 | Mỗi điểm giữ lại khôi phục được + đối soát | ĐẠT MÔ PHỎNG (R01–R04 khôi phục từng điểm) |
| 9 | 0 lỗi JS | ĐẠT TRÌNH DUYỆT (21/21 lần đo) |
| 10 | Spark khả thi cho 7 người ở quy mô ban đầu | DỰ BÁO ĐẠT (quy mô A, B); chưa có số Console |
| 11 | Xác định giới hạn | Có: quy mô C trở lên vượt mục tiêu cao điểm; E vượt hạn mức ngày cao điểm + đối soát |
| 12 | Kế hoạch sao lưu, khôi phục, quay lui | Có (SAO-LUU-KHOI-PHUC, STAGING-PLAN, ROLLBACK-PLAN) |
| 13 | Bằng chứng đầy đủ, giới hạn công cụ độ phủ báo riêng | **CHƯA** (thiếu Emulator + độ phủ) |
| 14 | Không dịch vụ trả phí | ĐẠT |

Điều kiện chuyển GO cho GĐ 2.3.5 (thử nội bộ, không phải production): mục 2, 3, 4 và 13 ĐẠT trên Emulator, chạy trên máy anh bằng `chay-kiem-thu.bat`.

---

# [LỊCH SỬ] PRODUCTION-READINESS (giai đoạn 2.3)

> **Trạng thái hiện hành: GĐ 2.3.3 – NO-GO.** Kết luận, kết quả kiểm thử và rủi ro hiện hành nằm ở **GD2.3.3-BAO-CAO.md**. Các mục gắn nhãn **[LỊCH SỬ …]** chỉ để đối chiếu, **không còn hiệu lực** nếu mâu thuẫn với bản 2.3.3.

## GĐ 2.3.1 – Kết luận hiện hành: **NO-GO**
| # | Điều kiện GO | Trạng thái 2.3.1 |
|---|---|---|
| 1 | 4 bộ Rules (chính 592, Q1-R 72, bảo trì 48, đồng thời 3) **PASS Emulator trên đúng SHA**, bộ chạy chặt xác nhận đủ số, không bỏ qua / ngắt | **CHƯA KIỂM THỬ** |
| 2 | Nhận hàng 1–100 dòng, đồng thời, ngắt giữa chừng đạt trên Emulator | CHƯA KIỂM THỬ (PASS mô phỏng) |
| 3 | Q1-R tương đương quyền bản chính; có chế độ bảo trì | Đã soạn; CHƯA KIỂM THỬ Emulator |
| 4 | Ghép Rules đang chạy (công cụ `merge-running-rules.mjs`) + chạy lại Emulator | Chờ toàn văn Rules đang chạy |
| 5 | Số dư đầu kỳ được thủ kho + kế toán xác nhận; chuyển đổi + D-07 v3 ĐẠT trên Staging | Công cụ sẵn sàng; CHƯA chạy |
| 6 | Apps Script thử nghiệm (file lớn, email, quyền Drive) kiểm trên Google thật | CHƯA KIỂM THỬ (PASS giả lập 14/14) |
| 7 | Kiểm nhiều người dùng + dữ liệu quy mô lớn trên Staging | Công cụ sẵn sàng; CHƯA chạy |
| 8 | Lượt đọc đo trên Staging dưới hạn mức | CHƯA đo thật (ước tính 40–45 nghìn / ngày) |
Chi tiết: GD2.3.3-BAO-CAO.md (lịch sử: GD2.3.2-BAO-CAO.md, GD2.3.1-BAO-CAO.md).


## [LỊCH SỬ 2.3] Kết luận: **NO-GO** – giữ nguyên cho tới khi có bằng chứng Emulator trên đúng phiên bản đã tích hợp và bằng chứng Staging.

## 1. Bảng điều kiện (GĐ 2.3)
| # | Điều kiện | Trạng thái | Bằng chứng / còn thiếu |
|---|---|---|---|
| 1 | Rules chạy Emulator đạt 100% trên **đúng SHA** sẽ triển khai | **Chưa** | RC2 đạt 365/365 (người rà soát). Bản 2.3 (41ca7b9b…) đã đổi → 525 phép thử **chưa chạy** |
| 2 | Rules Q1-R chạy Emulator đạt | **Chưa** | 56 phép thử chưa chạy |
| 3 | Ghép với Rules đang chạy (chat, setup, state) | **Chưa** | Có quy trình (STAGING-PLAN §2); chưa có toàn văn Rules đang chạy |
| 4 | Lỗi đánh giá trong nhật ký chỉ xảy ra ở ca bị chặn đúng điều kiện | **Một phần** | 199/199 dòng thuộc ca kỳ vọng chặn, có cặp đối chứng; cần `rule-coverage.html` để chốt từng biểu thức |
| 5 | Phân quyền theo 9 quyết định | Đạt mô phỏng | G01–G06, G04b; Emulator R12, W33, X01–X04, X18, X19 chưa chạy |
| 6 | FW-1..FW-5 | Đạt mô phỏng | G07–G16; Emulator X05–X17 chưa chạy |
| 7 | Đối soát D-01..D-04, D-07 | Có công cụ | Giao diện + script; D-07 chưa chạy trên dữ liệu thật / Staging |
| 8 | Apps Script kiểm tài khoản, quyền, phạm vi | Bản thử nghiệm | Tự kiểm giả lập 10/10; chưa triển khai, chưa kiểm Google thật; chưa có tải file lớn, email |
| 9 | Drive thử nghiệm tách biệt | Kế hoạch | STAGING-PLAN §1, §5 |
| 10 | Diễn tập chuyển đổi + quay lui trên Staging | **Chưa** | Kịch bản có; chưa có Staging |
| 11 | Hiệu năng / lượt đọc | Đo mô phỏng | Ước tính sát / vượt hạn mức miễn phí; tra cứu mất phạm vi dữ liệu cũ |
| 12 | Sao lưu có người giữ, có dự phòng | Đã chốt (QĐ 8) | Chưa diễn tập khôi phục |
| 13 | Kiểm đồng thời nhiều người, thiết bị thật | **Chưa** | — |

## 2. Lộ trình tới GO
1. Người rà soát chạy `chay-kiem-thu.bat` / `npm run test:report` trên gói **ARCOTEK-GD2.3-security-tests.zip** → gửi lại 2 tệp TAP + `rule-coverage.html`. Ca nào FAIL: sửa Rules hoặc (nếu do kỳ vọng) trình anh quyết định, **không tự sửa kỳ vọng**.
2. Anh sao chép toàn văn Rules đang chạy (chỉ đọc) → ghép (STAGING-PLAN §2) → chạy lại Emulator trên bản ghép.
3. Dựng Staging, Apps Script + Drive thử nghiệm; chạy chuyển đổi, D-07, kiểm theo vai trò, diễn tập Q1 / Q3.
4. Làm phương án A giảm lượt đọc; theo dõi số đọc thật trên Staging 1–2 tuần → quyết định Blaze.
5. Họp duyệt GO / NO-GO với bằng chứng 1–4; bảo trì ngoài giờ.

## 3. Những gì GĐ 2.3 **chưa làm được** (trung thực)
- **Không chạy được Firestore Emulator** trong môi trường của Claude (tải emulator bị chặn – 403). Mọi kết quả của bản 2.3 là mô phỏng.
- Chưa có toàn văn Rules đang chạy và mã nguồn Apps Script đang chạy trong kho mã → chưa ghép thật, bản Apps Script thử nghiệm viết mới (thiếu tải file lớn theo phần và gửi email của bản đang chạy).
- Script chuyển đổi / đối soát D-07 mới kiểm cú pháp, **chưa chạy** (cần Emulator hoặc Staging).
- Tra cứu chỉ trong dữ liệu đã tải; chưa có chỉ mục tra cứu theo mã.
- Chưa có D-05 (công nợ theo NCC), D-06 (tạm ứng theo người); chưa có kiểm đồng thời và thiết bị thật.
- Đơn mua > 15 dòng không có sổ theo dõi tự động; phân bổ > 10 dòng không hỗ trợ.

## 4. Quyết định đã chốt (GĐ 2.3)
1 Giá bình quân gia quyền · 2 Kế toán chỉ đơn tài chính · 3 Kế toán không xem lợi nhuận · 4 CHT điều hành hiện trường theo phạm vi · 5 Chỉ BGĐ cấp hồ sơ Thủ kho · 6 Nhận ≤ 100%, vượt phải BGĐ duyệt có lý do · 7 Chưa bật Blaze · 8 Chủ sở hữu giữ sao lưu · 9 Bảo trì ngoài giờ sau diễn tập.

## 5. Cần anh quyết định thêm
- Q1-R: chấp nhận QLCT thấy đơn từ có số tiền như hiện trạng khi quay lui về giao diện cũ? (nếu không: Q1 chỉ quay về bản 2.3 trước đó).
- Chính sách giao việc **không gắn công trình** (RC2 đề nghị duyệt lại): đề xuất cho mọi người có quyền giao việc ở bất kỳ phạm vi nào.
- Có làm phương án A (bộ nhớ đệm offline, trang 100) trước Staging không.

## [LỊCH SỬ 2.2] Phụ lục – bảng điều kiện GĐ 2.2 (giữ để đối chiếu)

| # | Hạng mục | Tiêu chí đạt | Hiện trạng | Kết quả |
|---|---|---|---|---|
| 1 | Mô hình quyền thống nhất | 1 nguồn; giao diện + Rules sinh từ cùng mô hình | `perm-model.js`, `gen-rules --check` | ✅ Đạt (mô phỏng) |
| 2 | Ma trận phân quyền | Đối chiếu đủ 31 quyền × 8 vai trò | 248 dòng; 168 có phép thử mô phỏng PASS; 40 chưa có phép thử riêng; 40 khoảng trống đã biết | ⚠️ Một phần |
| 3 | Rules trên Emulator | 362/362 PASS | Chưa chạy (môi trường bị chặn) | ❌ |
| 4 | Ghép Rules với bản đang chạy | Không mất khối chat / setup / reads | Chưa có bản đang chạy đầy đủ | ❌ |
| 5 | Apps Script kiểm tra quyền + Drive không công khai | Thử tải file tài chính bằng tài khoản không quyền → từ chối | Chưa thực hiện (không được sửa Apps Script thật) | ❌ |
| 6 | Giá vốn bình quân gia quyền | Công thức, lịch sử bất biến, hoàn trả, tồn âm, làm tròn | K01–K10 PASS mô phỏng | ✅ Đạt (mô phỏng) |
| 7 | Tồn đầu kỳ từ dữ liệu thật | Đối soát chênh lệch = 0 | Thiết kế, chưa chạy | ❌ |
| 8 | Luồng chi phí tách 7 chỉ tiêu, mua giao thẳng, đảo | C01–C10 PASS mô phỏng | Phần dữ liệu xong; **chưa có giao diện phân bổ nhiều dòng** | ⚠️ Một phần |
| 9 | Đối soát chứng từ ↔ bút toán (D-02, D-03) | Màn đối soát cho kế toán | Thiết kế | ❌ |
| 10 | Khả năng mở rộng | Không tải toàn bộ `tasks` | Tài chính lazy đã làm; **phân trang `tasks` chưa làm** | ⚠️ (đạt ở quy mô hiện tại) |
| 11 | Kế hoạch triển khai | Cửa sổ bảo trì, không có giai đoạn lộ giá | Đã sửa | ✅ (tài liệu) |
| 12 | Kế hoạch quay lui | Không tái lộ lỗ hổng, không mất giao dịch mới | Đã sửa; Rules tương thích Q1-R chưa soạn | ⚠️ |
| 13 | Diễn tập migration + rollback trên staging | Đo thời gian, đối soát | Chưa | ❌ |
| 14 | Kiểm thử theo vai trò trên staging | TEST-CHECKLIST mục 2–3 PASS Staging | Chưa | ❌ |
| 15 | Kiểm thử đồng thời, hiệu năng thật, điện thoại thật | Có số liệu đo | Chưa | ❌ |

### 2. Lộ trình đề xuất tới GO
1. **Anh chạy bộ Emulator** trong ZIP (`chay-kiem-thu.bat`) và gửi `ket-qua-kiem-thu.txt`. Hoặc anh cho phép Claude truy cập host `storage.googleapis.com` (Settings → Capabilities trên claude.ai) để Claude tự chạy.
2. Claude sửa Rules theo kết quả, chạy lại cho tới 100% PASS Emulator.
3. Anh cung cấp **bản Rules đang chạy** (dán từ Firebase Console); Claude ghép và chạy lại Emulator.
4. Tạo **dự án staging** (gói Spark), bản sao Apps Script có kiểm tra quyền, 8 tài khoản thử nghiệm.
5. Diễn tập DEPLOYMENT-PLAN mục 2–3 và ROLLBACK-PLAN trên staging; chạy TEST-CHECKLIST → PASS Staging.
6. Làm các phần còn thiếu ưu tiên: phân trang `tasks`; màn đối soát D-03; Rules tương thích Q1-R; giao diện phân bổ chi phí (nếu cần ngay).
7. Họp Go / No-Go với bảng này.

### [LỊCH SỬ 2.2] 3. Những gì giai đoạn 2.2 **chưa thực hiện được** (báo cáo trung thực)
- Chạy Firestore Emulator: bị chặn tải emulator từ `storage.googleapis.com` trong môi trường làm việc.
- Thay đổi / kiểm tra Apps Script và quyền chia sẻ Drive: không được thay đổi Apps Script thật; không có quyền xem Drive.
- Ghép với Rules đang chạy: workspace không có bản đầy đủ.
- Staging, diễn tập migration / rollback, đo lượt đọc thật, kiểm thử đồng thời, thiết bị thật.
- Giao diện nhập phân bổ nhiều công trình / khoản mục; màn đối soát; phân trang công việc; subcollection cho tài liệu, bảo trì, nhật ký công việc; FIFO.
- Kiểm thử độc lập: các phép thử mô phỏng do cùng người viết mã và kỳ vọng.

### 4. Quyết định cần anh chốt
| # | Quyết định | Đề xuất |
|---|---|---|
| Q1 | Phương pháp tính giá xuất kho | Bình quân gia quyền sau mỗi lần nhập |
| Q2 | Kế toán xem mọi đơn từ (`form.viewAll`) | Đồng ý (cần để xác nhận thực nhận, đối soát) |
| Q3 | Kế toán xem lợi nhuận | Không mặc định; BGĐ cấp ngoại lệ nếu cần |
| Q4 | Chỉ huy trưởng (lead) được đổi nhân sự / dời hạn như PM | Đồng ý (đang thiết kế như vậy) – hoặc chỉ PM |
| Q5 | Hồ sơ Thủ kho chỉ BGĐ gán (vì có giá nhập) | Đồng ý |
| Q6 | Ngưỡng nhận vượt khi thực nhận mua giao thẳng | 110% SL đặt |
| Q7 | Gói Blaze (sao lưu chuẩn, Cloud Functions ghi sổ phía máy chủ) | Cân nhắc sau staging; đặt ngân sách cảnh báo 5 USD / tháng nếu bật |
| Q8 | Ai chạy migration và giữ bản sao lưu | Anh (tài khoản chủ sở hữu), lưu thư mục riêng có mã hóa |
| Q9 | Thời điểm cửa sổ bảo trì | Ngoài giờ làm việc, 2–3 giờ |

## GĐ 2.3.3 – điều kiện phát hành bổ sung
1. 5 bộ Emulator đạt đúng số ca (808 / 104 / 48 / 10 / 17), 852 ca gốc còn đủ, kỳ vọng đổi đúng danh sách, đủ bằng chứng độ phủ (mã 0, không phải 6).
2. Lặp M1–M4 × 10 đạt cả 10 lần; M4 trình duyệt đạt.
3. Diễn tập R0–R5 (+R9) đạt trên Emulator và Staging; sao lưu → khôi phục đạt.
4. Số đo hạn mức thật trên Staging (Console) ≤ mục tiêu (< 25.000 đọc, < 10.000 ghi / ngày) cho số người dự kiến.

---

## GĐ 2.3.4 – ĐIỀU KIỆN NGHIỆM THU (mục XV) – KẾT LUẬN: **NO-GO**

| # | Điều kiện | Trạng thái | Còn thiếu |
|---|---|---|---|
| 1 | 987/987 phép thử cũ đạt trên Emulator cùng phiên bản | **CHƯA** | chạy `security/chay-kiem-thu.bat` (Emulator bị chặn trong môi trường Claude) |
| 2 | Toàn bộ phép thử mới GĐ 2.3.4 đạt | **MỘT PHẦN** | mô phỏng đạt hết (core-unit 15, sao lưu 28, kịch bản 200: 26, danh mục 4, flows234 9); 35 ca Emulator chưa chạy |
| 3 | M1–M4 lặp 10/10 | **CHƯA** (2.3.3 độc lập: 10/10 trên mã cũ) | chạy lại trên mã 2.3.4 |
| 4 | M9 không còn treo | **ĐÃ SỬA – PASS MÔ PHỎNG** | xác nhận Emulator (M9, K02) |
| 5 | 17/17 chốt sổ | **ĐÃ SỬA nguyên nhân** | chạy Emulator |
| 6 | R0–R5 + R9 trên Emulator | **CHƯA** | `run-drill.bat` |
| 7 | Không hồi sinh dữ liệu đã xóa hợp lệ | **ĐÃ SỬA – PASS MÔ PHỎNG** (S200, D3–D5, kịch bản 200) | `sao-luu-emulator.bat` |
| 8 | Không mất giao dịch sau mốc | **PASS MÔ PHỎNG** (S200-B, D2, C12) | Emulator |
| 9 | Không bút toán trùng | **PASS MÔ PHỎNG** (S200-A, U03–U05, U09, G42–G43) | Emulator |
| 10 | Không suy giảm phân quyền | **ĐẠT theo thiết kế + mô phỏng** (360/360; Rules chỉ thêm điều kiện; 987 tên + kỳ vọng không đổi) | Emulator |
| 11 | Sửa lỗi dự báo tài nguyên | **ĐÃ SỬA** (kết nối lại = 0; mô hình 23 khoản × 5 loại ngày) | số Console thật |
| 12 | Vận hành miễn phí khả thi 5–7 người | **ĐẠT ở dữ liệu hiện tại và ¼ tối đa; CHƯA ĐẠT ở dữ liệu tối đa** (7 người: ngày xấu nhất ~42.100 > 25.000) | tối ưu công trình / đối soát theo phạm vi; số thật |
| 13 | Bằng chứng, SHA-256, quay lui | **CÓ** (SHA256SUMS-GD2.3.4, ROLLBACK-PLAN) | bằng chứng Emulator |
| 14 | Không dịch vụ trả phí | **ĐẠT** (Spark; không Blaze, không Functions, không thẻ) | — |
