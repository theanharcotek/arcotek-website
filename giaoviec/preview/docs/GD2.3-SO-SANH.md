# GĐ 2.3 – So sánh với 2.2, danh sách thay đổi, kết quả kiểm thử, rủi ro [LỊCH SỬ GĐ 2.3 – đã được 2.3.1 thay thế ở các mục nhận hàng, Q1-R, kết quả kiểm thử]

> **Trạng thái hiện hành: GĐ 2.3.3 – NO-GO.** Kết luận, kết quả kiểm thử và rủi ro hiện hành nằm ở **GD2.3.3-BAO-CAO.md**. Các mục gắn nhãn **[LỊCH SỬ …]** chỉ để đối chiếu, **không còn hiệu lực** nếu mâu thuẫn với bản 2.3.3.

> Nhánh `ui-v2`, không merge, không triển khai. Trạng thái: **NO-GO**.

## 1. So sánh 2.2 → 2.3
| Hạng mục | GĐ 2.2 | GĐ 2.3 |
|---|---|---|
| Rules – nền | Bản tự viết; mô phỏng 360/360 nhưng **FAIL trên Emulator** (R09 lỗi nội bộ, R11, W03–W06) | Tích hợp RC2 nguyên trạng (Emulator 362/362 + 3/3 do người rà soát), rồi mở rộng theo 2.3 |
| Kiểm thử Emulator chính thức | 362 phép thử | **525** (thêm 20 ca × 8 vai trò, W15 × 3); thêm bộ Q1-R 56 phép thử; lưu độ phủ Rules |
| Kế toán xem đơn | Mọi đơn (kể cả nghỉ phép) | Chỉ đơn tài chính + công tác có chi phí + đơn được giao |
| Chỉ huy trưởng | Ngang PM (`'pm'` gồm cả lead) | Phạm vi `'site'`: giao việc, dời hạn, xem việc CT mình là CHT; không sửa CT, không nhân sự, không tài chính |
| Hồ sơ Thủ kho / `kho.op` | Quản trị hệ thống cấp được `kho.op` dạng ngoại lệ | Chỉ BGĐ (`sys.grantFin`) |
| Ghi bút toán khi duyệt đơn | Sau khi duyệt, ghi rời → mất kết nối có thể thiếu bút toán; thành viên đơn ghi được bút toán bất kỳ số tiền | **Cùng giao dịch duyệt**; số tiền khớp dòng phân bổ; chỉ người duyệt (đúng giao dịch) hoặc người có `fin.actual.edit` |
| Phân bổ chi phí | Kiểm tổng ở giao diện | Giao diện nhiều CT / khoản mục khi tạo đơn + Rules kiểm cộng dồn, ≤ 10 dòng |
| Thực nhận / nhập kho theo đơn mua | ≤ 110%, chỉ kiểm giao diện, phiếu nhập kho không gắn đơn | ≤ **100%**, vượt phải BGĐ duyệt có lý do; `po_track` cập nhật cùng giao dịch, Rules chặn vượt và chống phát lại; phiếu nhập kho chọn đơn mua |
| Chứng từ cũ tham chiếu gõ tay | Chưa xử lý | Đối soát FW-5 + `doc_links` (chỉ tạo mới, có căn cứ) |
| Đối soát | Chưa có | D-01, D-02, D-03 (kèm ghi bổ sung), D-04, D-07 (ảnh chụp + script) |
| Phân trang | Không (tải toàn bộ việc; 500 phiếu kho) | Việc 200 / trang + tải thêm 1 lần; việc theo CT ≤ 300; phiếu kho 100 / trang |
| Đo lượt đọc | Chỉ ước tính | Đo mô phỏng theo kịch bản (đăng nhập, mở CT, tra cứu, tải thêm), tách khỏi ước tính |
| Quay lui Q1 | Chỉ mô tả | `firestore.rules.q1r` sinh từ cùng mẫu + bộ thử + bản vá giao diện `main-compat-q1.patch` |
| Apps Script | Thiết kế trên giấy | Bản thử nghiệm Staging (token, Rules quyết định phạm vi, PermModel sinh từ một nguồn, file riêng tư, nhật ký) + tự kiểm giả lập |
| Chuyển đổi dữ liệu | Mô tả | `migrate-2.3.mjs` (chạy thử mặc định, chặn production) + `doi-soat-migration.mjs` |

## 2. Danh sách thay đổi (commit trên `ui-v2`)
- `05a3e54` – Tích hợp nguyên trạng RC2, lưu bằng chứng (`preview/evidence/rc2/`).
- Commit GĐ 2.3 – các tệp:
  - `giaoviec/perm-model.js`: `form.viewFin`, phạm vi `site`, `RESTRICTED_CAPS`, `FIN_FORM_TYPES`, `isFinForm`; hồ sơ Kế toán, NV thi công, QLCT.
  - `giaoviec/app.js`: truy vấn kế toán theo nhóm đơn; `capAny` theo vai trò thực ở CT; ptSync theo `site` + giới hạn; phân trang việc / phiếu kho bằng `startAfter`; `allocEditor`, `allocBuild`; `postingOps` ghi trong giao dịch duyệt; `repostForm`; `postReceipt` theo `po_track`; `requestOver`, `decideOver`, `initTrackLegacy`; bảng "Nhận hàng theo đơn mua"; phiếu nhập chọn đơn mua; tab Đối soát (Kế toán / Thủ kho / BGĐ vào được); ma trận quyền hiển thị `HT`.
  - `preview/security/`: mẫu Rules 2.3, `gen-rules.mjs` (`--q1r`), `gen-gs.mjs`, `save-coverage.mjs`, `rules.test.mjs` (525), `rules.q1r.test.mjs` (56), `firestore.rules`, `firestore.rules.q1r`, `package.json` 2.3.0, `chay-kiem-thu.bat`.
  - `preview/staging/`: STAGING-PLAN, Apps Script thử nghiệm + tự kiểm, script chuyển đổi / đối soát (+ lockfile), `main-compat-q1.patch`.
  - `preview/tests/`: `flows23.py`, `reads23.py`, cập nhật `flows.py`, `rules_matrix.py` (kỳ vọng đổi có chú thích).
  - `preview/docs/`: cập nhật 14 tài liệu + 2 tài liệu mới (GD2.3-TICH-HOP-RC2, GD2.3-SO-SANH).

## 3. Kết quả kiểm thử (tách loại)
| Loại | Kết quả |
|---|---|
| **PASS Emulator** | Chỉ bản **RC2**: 365 / 365 (người rà soát). Bản 2.3: **chưa chạy** (525 + 56 phép thử) |
| **PASS Staging** | 0 – chưa có Staging |
| **PASS mô phỏng** | Luồng 2.3: 19 / 19 · Luồng 2.2: 26 / 26 · Ma trận 2.2: 360 / 360 (lần đầu 359 / 360 – lệch đúng W33 u3, ca đổi kỳ vọng theo QĐ 4) · Apps Script giả lập: 10 / 10 · Khói giao diện 8 vai trò: không lỗi |
| **FAIL** | 0 ở các bộ đã chạy |
| **Chưa kiểm thử** | Emulator 2.3, Q1-R; chuyển đổi D-07; Apps Script trên Google thật; Staging; đồng thời; thiết bị thật |

## 4. Rủi ro tồn tại
| Mức | Rủi ro | Giảm thiểu |
|---|---|---|
| Cao | Rules 2.3 chưa qua Emulator – có thể lại lỗi như bản 2.2 (giới hạn biểu thức, giới hạn truy cập tài liệu khi duyệt có nhiều dòng phân bổ, hành vi `int()` / `let`) | Chạy gói security-tests trước mọi bước khác |
| Cao | Bản đang chạy hiện tại vẫn để mọi tài khoản đọc giá nhập; QLCT đọc mọi đơn | Chỉ khắc phục khi triển khai được duyệt |
| Cao | Chưa có toàn văn Rules và Apps Script đang chạy → ghép có thể thiếu khối | Quy trình STAGING-PLAN §2 |
| Trung bình | Lượt đọc sát / vượt hạn mức miễn phí ở 50 người → dừng phục vụ trên Spark | Phương án A; theo dõi Staging; quyết định Blaze sau |
| Trung bình | Tra cứu không thấy dữ liệu cũ ngoài trang đã tải | Chỉ mục tra cứu theo mã (việc tiếp theo) |
| Trung bình | Q1-R: QLCT thấy đơn có số tiền như hiện trạng | BGĐ chấp nhận hoặc chỉ quay lui trong dòng 2.3 |
| Thấp | Đơn mua > 15 dòng, phân bổ > 10 dòng | Hướng dẫn tách đơn |
| Thấp | Mô phỏng do chính Claude viết cả mã lẫn kỳ vọng | Chỉ dùng Emulator / Staging cho quyết định |

## GĐ 2.3.3 – so sánh với 2.3.2
| Hạng mục | 2.3.2 | 2.3.3 |
|---|---|---|
| Ghi dòng phiếu | web và helper thử nghiệm khác nhau; lỗi không xác minh | **một mã** `receipt-core.js`; phân loại + xác minh + thử lại có giới hạn |
| Phiếu bị từ chối | đầu phiếu "đang ghi" vô hạn | tự hủy / đóng một phần / BGĐ đóng sau 24 giờ; D-10, D-11 |
| Ký số dư | Rules chính, thứ tự không bắt buộc, thời gian máy khách | chế độ chốt sổ riêng, đợt chốt + người chỉ định, thứ tự bắt buộc, thời gian máy chủ |
| Bộ chạy | 4 bộ, độ phủ không kiểm nội dung | 5 bộ, so ca gốc theo mã + vai trò, kiểm HTTP + nội dung độ phủ (mã 6), lặp M1–M4 × 10 |
| Vận hành | — | tải theo phân hệ, trang 50, chat 30, màn Tài nguyên, cảnh báo 60/80/90, tiết kiệm, sao lưu / khôi phục |
