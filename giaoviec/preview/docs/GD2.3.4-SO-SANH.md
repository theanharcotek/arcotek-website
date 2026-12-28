# SO SÁNH GĐ 2.3.4 VỚI GĐ 2.3.3

Nhánh `ui-v2` (không merge, không triển khai). Từ commit 695dbd2 (2.3.3) đến commit cuối 2.3.4 – danh sách commit: `DANH-SACH-COMMIT.txt`; bản vá đầy đủ trong gói bàn giao `ma-thay-doi/GD2.3.4-tu-695dbd2.patch`.

| Hạng mục | GĐ 2.3.3 | GĐ 2.3.4 |
|---|---|---|
| Kết quả độc lập | 969/987, mã 1 (chốt sổ 0/17, M9 treo); sao lưu hồi sinh dữ liệu đã xóa | các nguyên nhân đã sửa; **chưa chạy lại Emulator** (môi trường bị chặn) |
| Dữ liệu mẫu bằng quyền quản trị trong kiểm thử | dùng giá trị trả về của `withSecurityRulesDisabled` (luôn undefined) | biến ngoài + kiểm tra tĩnh chống tái phát |
| Xóa tài liệu | xóa thẳng | xóa **kèm nhật ký xóa** cùng lô (Rules bắt buộc), có phiên bản |
| Sao lưu | so phiên bản bằng `updatedAt` máy khách; 1 tệp; ID theo phút; không prev; không theo dõi xóa | updateTime / createTime / readTime máy chủ; chia tệp; ID giây + ngẫu nhiên; prev; nhật ký xóa; chép đủ collection nhỏ |
| Khôi phục | 1 kiểu, ghi đè theo quy tắc mơ hồ, kiểm chỉ đếm, script báo 0 khi sai | 2 chế độ A (CSDL trống, đúng thời điểm) / B (bổ sung, không ghi đè sau mốc, không hồi sinh, không xóa), xung đột có lý do + tệp phê duyệt, đối soát từng đường dẫn, mặc định chạy thử, sai → mã ≠ 0 |
| Nhận hàng khi mất mạng | treo vô hạn | thời hạn mọi thao tác, đọc lại đầu phiếu, hủy giao dịch quá hạn, khóa phiếu, 7 trạng thái lỗi |
| Giới hạn thử lại | web 5 / kiểm thử 10 | `RCV_DEFAULTS.maxRetry = 4` dùng chung |
| M4 phát lại | 2 thực thể Firestore (đạt sai) | 1 thực thể, khẳng định đúng `permission-denied` |
| Runner | 1 Emulator cho cả 808 ca → hết heap; đòi thẻ `<html>` | theo nhóm ≤ 120 ca, 1 Emulator / nhóm, liệt kê không cần Emulator, chấp nhận DOCTYPE, tổng hợp chặt; BAT + SH |
| Danh mục vật tư khi mở Kho | đọc toàn bộ (2.030 lượt ở quy mô tối đa) | ảnh chụp danh mục (5 lượt), không giá, chỉ script quản trị ghi |
| Dự báo hạn mức | 1 loại ngày, kết nối lại = 0 (lỗi), không có ngày sao lưu / đối soát | 23 khoản × 5 loại ngày, độ nhạy, hạn mức chính thức đã kiểm |
| Màn Tài nguyên | ước tính cố định | ước tính theo đo phiên; cổng thao tác nặng 80 / 90% |
| Đợt chốt khi danh mục chưa nạp | maxItems sai (lỗi tiềm ẩn) | nạp danh mục trước khi lập |
| Số phép thử Emulator | 987 | 987 cũ (tên + kỳ vọng không đổi) + 35 mới |
| Bộ mô phỏng mới | flows233 | + flows234 (9), core-unit (15), sao-luu-tests v2 (28), kịch bản 200 (26), danh-muc (4) |
| Kết luận | NO-GO | **NO-GO** |

## Thay đổi theo tệp (chính)

- `giaoviec/app.js`: `xoaCoNhatKy` (5 điểm xóa), `itemsLoad` (ảnh chụp danh mục), `csCreate` nạp danh mục, `resEstimate` + `heavyGate`, `RC()` bỏ `maxRetry: 5`, nút "Tiếp tục ghi" có trạng thái.
- `giaoviec/receipt-core.js` (+ bản sao `security/model/`): thời hạn, `fresh`, hủy giao dịch quá hạn, khóa, `RCV_DEFAULTS`, mã lỗi mới.
- `security/firestore.rules.tpl` (+ 4 tệp sinh): `tomb()`, `_xoa`, `catalog`.
- `security/`: `rules.xoa.test.mjs`, `rules.ketnoi.test.mjs`, `rules.danhmuc.test.mjs`, sửa `rules.chotso.test.mjs` / `rules.concurrency.test.mjs` (M4, RCV_DEFAULTS), `browser/m4.html`, `browser/m4-browser.mjs`; `tools/run-suites.mjs` (viết lại), `nhom-lib.mjs`, `chay-nhom.mjs`, `liet-ke/`, `kiem-tra-admin.mjs`, `kiem-tra-nhom.mjs`, `core-unit.mjs`, `selftest-runner.mjs`; `baseline/ca-goc-2.3.3.json`, `ky-vong-doi-2.3.4.json`; `chay-kiem-thu.bat` / `.sh`.
- `staging/scripts/`: `sao-luu-lib.mjs` (viết lại), `sao-luu.mjs`, `khoi-phuc.mjs`, `xoa-quan-tri.mjs`, `kich-ban-200.mjs`, `sao-luu-emulator.sh` / `.bat`, `sao-luu-tests.mjs`, `lam-moi-danh-muc.mjs`, `danh-muc-tests.mjs`, `gia-lap/`; `drill-r1-r5.mjs` (seedOk).
- `performance/`: `du-bao-han-muc.mjs` (viết lại), `gia-dinh-su-dung.json`, `ket-qua-do-tai.json` (đo lại; bản 2.3.3 giữ là `ket-qua-do-tai-2.3.3.json`), `du-bao.md`, `du-bao.json`.
- `tests/flows234.py`, `flows232.py` (thứ tự nạp danh mục ở G23); `demo/` (mock: lô ghi có xóa, increment, giữ giao dịch; seed: ảnh chụp danh mục; Rules mô phỏng `_xoa`, `catalog`).
