> **GĐ 2.3.4.3 (31/12/2026): tài liệu này đã được thay thế bởi bộ tài liệu `docs/gd2343/` (01–18).** Khi có chỗ mâu thuẫn – đặc biệt: "quét cấu trúc" nay là **kiểm kê cây** (cha ảo, ≈ 2 lượt / tài liệu), trạng thái VERIFIED chỉ có sau kiểm kê theo đường dẫn phiên bản 3, kết quả xác minh kiểu cũ coi như CHƯA XÁC MINH, BAT mới đánh số 01–12, hạn mức kiểm lại 31/12/2026 – thì theo tài liệu mới.

# ĐỐI CHIẾU KẾT QUẢ KIỂM THỬ ĐỘC LẬP GĐ 2.3.3 VÀ CÁC BẢN VÁ (GĐ 2.3.4)

Nguồn: gói `ARCOTEK-234.zip` (DOC-TRUOC.md, hash.txt, run.log, heap.log, diag-timeout.tap, backup*.log, split/, split2/, repeat-*/, perf/, patch/).

## 1. Xác minh gói và commit

| Mục | Kết quả |
|---|---|
| SHA-256 4 ZIP GĐ 2.3.3 (hash.txt) | khớp SHA256SUMS-GD2.3.3.txt đã bàn giao (ban-giao 70bffacf…, performance 2906cd81…, security af57a65a…, staging fbe289e5…) |
| Commit kiểm thử | 695dbd2 (nhánh ui-v2) |

## 2. Kết quả độc lập GĐ 2.3.3 (KHÔNG gộp với kết quả sau vá)

| Bộ | Kết quả độc lập | Ghi chú |
|---|---|---|
| Chính | 808/808 | |
| Q1-R | 104/104 | |
| Bảo trì | 48/48 | |
| Đồng thời | 9/10 | M9 quá thời gian 30 s (treo khi mất mạng) |
| Chốt sổ | **0/17** | dữ liệu mẫu trả `undefined` |
| Tổng | **969/987, mã thoát 1** | 852 ca cũ đạt hết; 135 ca mới đạt 117 |
| Lặp M1–M4 | 10/10 | |
| Độ phủ | Emulator hết bộ nhớ Java (heap.log) ở bộ chính; HTML hợp lệ bị từ chối vì không có thẻ `<html>` | |
| Sao lưu 200 vật tư | **SAI**: `items/a0001` xuất hiện lại ở cả 2 đích (200 thay vì 199), script vẫn mã 0 | P0 |

Sau bản vá cục bộ của người kiểm thử: chốt sổ 17/17, đồng thời 10/10, lặp 10/10, M4 trình duyệt đạt, diễn tập R0–R5 + R9 đạt. **Các con số này không được cộng thành 987/987** – chúng chạy trên mã đã sửa tay, không phải mã bàn giao.

## 3. Phân tích từng lỗi

| # | Lỗi | Nguyên nhân gốc | Sửa GĐ 2.3.4 | Commit |
|---|---|---|---|---|
| 1 | Chốt sổ 0/17; diễn tập R0 "chưa có dữ liệu mẫu"; M4 trình duyệt đọc đầu phiếu `undefined` | `withSecurityRulesDisabled()` trả `Promise<void>` – **không** trả kết quả callback; mã dùng giá trị trả về | lấy kết quả qua biến ngoài (`adminGet`, `seedOk`, `admin`); **thêm kiểm tra tĩnh** `tools/kiem-tra-admin.mjs` quét toàn bộ security + staging, báo lỗi nếu còn dùng giá trị trả về (đối chứng: bắt đúng 3 mẫu sai) | fc22bb7 |
| 2 | M9 treo | `runTransaction` của SDK web **chờ vô hạn** khi mất mạng | thời hạn mọi thao tác, đọc lại đầu phiếu trước khi chạy, hủy giao dịch quá hạn, khóa phiếu khi giao dịch cũ còn treo, 7 trạng thái lỗi (RECEIPT-ARCHITECTURE) | 0a13418 |
| 3 | M4 phát lại "đạt sai" | giao dịch dùng tham chiếu từ **thực thể Firestore khác** → lỗi "khác thực thể" bị tính như Rules chặn | một thực thể `replayDb`; khẳng định **đúng** `e.code === 'permission-denied'` | 0a13418 |
| 4 | Giới hạn thử lại lệch (web 5, kiểm thử 10) | hai nơi tự đặt | `RCV_DEFAULTS.maxRetry` dùng chung; phép thử U13 kiểm tĩnh | 0a13418 |
| 5 | Sao lưu hồi sinh tài liệu đã xóa | không theo dõi xóa; so phiên bản bằng trường máy khách; kiểm chỉ đếm | nhật ký xóa bắt buộc qua Rules, updateTime / createTime / readTime máy chủ, 2 chế độ khôi phục, xung đột + phê duyệt, đối soát từng đường dẫn (SAO-LUU-KHOI-PHUC) | 998e183 |
| 6 | `PHAN` dùng trước khi khởi tạo | thứ tự khai báo trong `sao-luu.mjs` | viết lại `sao-luu.mjs` (gọi `backupRun` dùng chung với bộ thử) | 998e183 |
| 7 | Đường dẫn Rules sai trong `sao-luu-emulator.sh` | `../../security/firestore.rules` không tồn tại trong gói staging | `kich-ban-200.mjs` tự tìm `../../security/firestore.rules` hoặc `../rules/firestore.rules` và **kiểm** có tìm thấy; thêm bản `.bat` | 998e183 |
| 8 | HTML độ phủ hợp lệ bị từ chối | runner đòi thẻ `<html>`; Emulator trả `<!DOCTYPE html><meta charset><title>Firestore Rule Coverage Report</title>` | chấp nhận DOCTYPE + tiêu đề; vẫn chặn trang lỗi / HTTP ≠ 200 / sai tiêu đề / quá ngắn; JSON phải trùng byte Rules của bộ (selftest 17/17) | 0f4f99e |
| 9 | Java heap khi lấy độ phủ bộ chính | báo cáo 808 ca hàng chục MB, nhiều project cộng dồn trong một Emulator | chạy **theo nhóm** ≤ 120 ca, mỗi nhóm 1 project + **1 Emulator riêng**; liệt kê ca không cần Emulator; tổng hợp không thiếu / trùng / thừa / mất lỗi | 0f4f99e |
| 10 | Dự báo: kết nối lại luôn = 0 | `du-bao-han-muc.mjs` dòng 19 `(G.ket_noi_lai_moi_phien - 1) * 0` | mô hình mới 23 khoản × 5 loại ngày (ket-noi-lai.md của người kiểm thử xác nhận thay đổi tham số không có tác dụng) | 20981ce |

Lỗi mới do bộ thử 2.3.4 tìm thấy: **BGĐ lập đợt chốt khi danh mục vật tư chưa nạp** (tải theo phân hệ 2.3.3) → `maxItems = 1` → Kế toán không lập được số dư. Sửa `csCreate` nạp danh mục trước (304e769). Bộ thử G23 (flows232) cũng phải nạp danh mục trước khi lập tệp số dư (sửa thứ tự thao tác của bộ thử, **không đổi kỳ vọng**).

## 4. Đánh giá 4 bản vá của người kiểm thử

| Bản vá | Đánh giá | Cách tích hợp |
|---|---|---|
| `chotso.patch` (biến ngoài trong seed) | đúng | tích hợp dạng hàm `adminGet(e, f)` dùng lại được |
| `core-test.patch` | đọc trước kết nối: đúng hướng; **nhưng** ánh xạ thẳng `permission-denied` → `mat-quyen` khi chưa xác minh (trái nguyên tắc 2.3.3); hạ maxRetry kiểm thử 10 → 5 nhưng web vẫn tự đặt | cải tiến: `fresh()` xác minh bằng hồ sơ người dùng; thêm thời hạn, hủy giao dịch quá hạn, `RCV_DEFAULTS`; M4 một thực thể như bản vá + khẳng định đúng mã |
| `browser.patch` | helper admin đúng; ánh xạ `!navigator.onLine && unavailable` chỉ đúng một phần (lỗi thô vẫn có thể lọt) | "Tiếp tục ghi" đi qua `C.fresh` – mọi lỗi được lõi phân loại |
| `staging.patch` (PHAN, đường dẫn Rules, seedOk) | đúng | thay bằng viết lại toàn bộ sao lưu / khôi phục; seedOk biến ngoài |

## 5. Kỳ vọng phép thử

Tên + kỳ vọng của **987 phép thử cũ** trùng khớp commit 695dbd2 (liệt kê bằng `tools/liet-ke`, lưu `baseline/ca-goc-2.3.3.json`); `baseline/ky-vong-doi-2.3.4.json` rỗng – **không đổi kỳ vọng nào**. 35 phép thử mới GĐ 2.3.4 (nhật ký xóa 18, kết nối 8, ảnh chụp danh mục 9) đếm riêng. Kết quả 2.3.3 **không** được dùng để kết luận 2.3.4.

## 6. Trạng thái chạy lại trong môi trường Claude

Firestore Emulator vẫn **không tải được** (storage.googleapis.com trả 403). Toàn bộ 1.022 phép thử Emulator + lặp M1–M4 + M4 trình duyệt + diễn tập + kịch bản 200 vật tư trên Emulator: **CHƯA KIỂM THỬ** – đóng gói để chạy độc lập (`chay-kiem-thu.bat` / `.sh`, `sao-luu-emulator.bat` / `.sh`, `run-drill.bat` / `.sh`).
