# Phục hồi thảm họa toàn hệ thống – GĐ 2.3.5.2

Nhãn chung: **PASS MÔ PHỎNG** nếu không ghi khác. Không có PASS EMULATOR, STAGING, WINDOWS THẬT hay DRIVE THẬT mới ở giai đoạn này.

| # | Tình huống | Bằng chứng | Kết quả |
|---|---|---|---|
| 1 | Mất toàn bộ Firestore | FDR-05..08, DR-NHOM (11 nhóm), NV-06 (20 chỉ tiêu từng dòng) | PASS MÔ PHỎNG |
| 2 | Mất toàn bộ Authentication | FDR-X05, FDR-09; LEGACY (Auth Emulator thật) | PASS MÔ PHỎNG |
| 3 | Mất toàn bộ tệp Drive thử nghiệm | FDR-X04 (Drive giả lập) | PASS MÔ PHỎNG |
| 4 | Mất đồng thời tất cả | FDR-05..08 | PASS MÔ PHỎNG |
| 5 | Mất máy thực hiện sao lưu | FDR-X01/X02 (bản dự phòng độc lập) | PASS MÔ PHỎNG |
| 6 | Mất bản sao lưu mới nhất | DR-06 (lùi điểm trước, liệt kê dữ liệu mất) | PASS MÔ PHỎNG |
| 7 | Hỏng một phần bản sao | FDR-X12/X13, DR-06 (sửa 1 byte → SHA sai) | PASS MÔ PHỎNG |
| 8 | Mất kết nối khi sao lưu | DR-08 | PASS MÔ PHỎNG |
| 9 | Mất kết nối khi khôi phục | FDR-X08; MIX-08 (khi chuyển đổi) | PASS MÔ PHỎNG |
| 10 | Hết hạn mức giữa chừng | DR-10 (không ghi trùng), FDR-X15 | PASS MÔ PHỎNG |
| 11 | Chuyển sang project mới | FDR-05..07 (đích khác project) | PASS MÔ PHỎNG |
| 12 | Khôi phục từ phiên bản cũ | DR-13, MIX-15, LEGACY 18/18 | PASS MÔ PHỎNG (LEGACY: Firestore giả lập + Auth Emulator thật) |
| 13 | Khôi phục trên dữ liệu hỗn hợp cũ + mới | MIX-00..15 | PASS MÔ PHỎNG |
| 14 | Giao dịch sau mốc | DR-14 | PASS MÔ PHỎNG |
| 15 | Khôi phục lần hai | FDR-11a/b, MIX-10 | PASS MÔ PHỎNG |
| 16 | Mất khóa giải mã chính | KH-02 (báo lỗi, không ghi), KH-03 (khóa dự phòng) | PASS MÔ PHỎNG |
| 17 | Mất cả máy tính và khóa lưu trên máy | KH-03 (tệp két + cụm mật khẩu), KH-05 (2 phần), KH-07 (mất cả tệp dự phòng → báo phần không giải mã được) | PASS MÔ PHỎNG |

**Bản Emulator** của các kịch bản chính: E3 ×2 (full-dr-emulator.mjs, biên bản theo pha), LEGACY (legacy-emulator.mjs), MIX `--emulator`. Trạng thái: **CHƯA KIỂM THỬ**.

**Không tuyên bố phục hồi toàn hệ thống.** Drive thật, Apps Script thật, Microsoft 365 / SharePoint và Windows thật chưa được kiểm.

## Phục hồi được / chưa phục hồi được
| Thành phần | Phục hồi được? |
|---|---|
| Firestore mọi nhóm, kể cả cha ảo | Có, đến mốc đã xác minh |
| Tài khoản | Có, giữ UID và hồ sơ quyền, ngoại lệ BGĐ. Mật khẩu thì không: mỗi người đặt lại |
| Tệp đã sao lưu | Có, SHA khớp, đổi File ID, liên kết được cập nhật |
| Google Docs/Sheets gốc | Chỉ bản xuất chuyển đổi |
| Bản sao cũ có tiền trong vùng chung | Có, sau chuyển đổi + xử lý 25 giá trị có phê duyệt |
| Giao dịch sau mốc | **Không** (được liệt kê để nhập lại) |
| Khi mất cả khóa lẫn tệp dự phòng | **Không** giải mã được. Chỉ còn tệp gốc trên Drive (nếu Drive còn) và cấu hình trong mã nguồn |
