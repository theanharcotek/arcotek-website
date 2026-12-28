# Bảng rà soát theo dõi thay đổi theo collection – GĐ 2.3.4.1

Nguồn sơ đồ: `staging/scripts/sao-luu-lib.mjs → SO_DO` (đối chiếu tự động với các khối `match` của `security/firestore.rules.tpl` – xem `kiem-tra-so-do` trong bộ thử).
Áp dụng chung cho **mọi** dòng:

- **Dấu thay đổi** `_u` = giờ MÁY CHỦ. Rules bắt buộc `_u == request.time` ở mọi lệnh tạo / sửa của máy khách (`stamped()`, 51 chỗ). App, receipt-core (qua app) và trang thử M4 đều gắn dấu bằng lớp bọc `setDoc / updateDoc / writeBatch / runTransaction`.
- `_u` không tính vào "trường được đổi": hàm `changed()` và `dkeys()` của Rules loại `_u` ra.
- **Lệnh xóa** của máy khách phải kèm nhật ký xóa `_xoa/{đường dẫn}` trong cùng lô, và nhật ký này cũng mang `_u`.
- **Script quản trị** gắn `_u: serverTimestamp()` ở mọi lệnh ghi: chuyển đổi dữ liệu (`migrate-lib`), danh mục, xóa quản trị, trạng thái sao lưu, cổng theo dõi, chuẩn hóa trạng thái.
- **Không dựa vào giờ máy khách.** Các trường nghiệp vụ (`at`, `updatedAt`, `createdAt`, `t`…) chỉ để hiển thị, không bao giờ dùng để chọn tài liệu cho sao lưu gia tăng. Đây đúng là nguyên nhân lỗi P0-01.
- **Dữ liệu cũ chưa có `_u`.** Bật cổng `system/theo_doi` (`bat-theo-doi.mjs`), rồi chạy **chu kỳ toàn bộ mới**. Gia tăng TỪ CHỐI chạy nếu chuỗi dựa trên bản toàn bộ lập trước khi bật cổng. Tài liệu cũ chưa từng sửa nằm trong chu kỳ đó; sửa lần đầu sẽ có `_u`.
- **Phương thức khôi phục.** Chế độ A khôi phục vào CSDL trống, tái tạo đúng trạng thái tại mốc. Chế độ B bổ sung vào CSDL đang chạy: không ghi đè thay đổi sau mốc, không hồi sinh tài liệu đã xóa hợp lệ, xung đột phải có phê duyệt. Dữ liệu tài chính / chứng từ đã khóa (LOCKED) không bao giờ bị ghi đè ở chế độ B.

## Bảng chi tiết

Chú thích cột "Phạm vi thử": A = sao-luu-2341-tests nhóm A (gia tăng), B = nhóm B (chu kỳ), R = nhóm R (dọn dẹp + khôi phục từng điểm), D = đối soát, KB = kịch bản đầu-cuối kich-ban-200, U = rules.theodoi (Emulator – CHƯA CHẠY).

| Collection / nhóm | Sửa được? | Trường tạo | Trường sửa (nghiệp vụ, chỉ hiển thị) | Phát hiện thay đổi | Theo dõi xóa | Sao lưu | Khôi phục | Phạm vi thử |
|---|---|---|---|---|---|---|---|---|
| users | Có (BGĐ / quản trị, có nhật ký quyền) | createdAt | – | `_u` + chép đủ (≤ 200) | chép đủ → phát hiện xóa không nhật ký | gia tăng: chép đủ; chu kỳ: con trỏ | A / B | A12, A13, D1, R |
| perm_audit | Không (chỉ tạo) | at | – | `_u` | không xóa | `_u` | A / B (khóa) | A12, A13 |
| projects | Có | createdAt | – | `_u` | không xóa (dùng trạng thái Hủy) | `_u` (> 200) hoặc chép đủ | A / B | A11, B05 |
| project_fin / project_findocs | Có (tài chính) | – | updatedAt | `_u` | nhật ký xóa | `_u` / chép đủ | A / B | R, D |
| project_budget | Có | – | rev | `_u` | – | `_u` / chép đủ | A / B | A09 |
| project_budget/*/adjustments | Có (duyệt) | at | dAt | `_u` (nhóm `adjustments`) | – | `_u` nhóm con | A / B | A09 |
| project_costs/*/entries | Có (xác nhận, đảo) | at / date | cAt | `_u` (nhóm `entries`) | – (đảo bằng bút toán âm) | `_u` nhóm con | A / B (khóa) | A01–A08, D |
| receipts | Có (tiến độ nDone / totDone, đóng, hủy) | **at** (giờ nghiệp vụ – nguyên nhân P0-01) | lastAt, closedAt | `_u` | – | `_u` | A / B (khóa) | **A01 (nguyên văn QA)**, A02–A06 |
| receipts/*/lines | Không (tạo 1 lần) | at | – | `_u` (nhóm `lines`) | – | `_u` nhóm con | A / B (khóa) | A01–A06 |
| po_track/*/lines | Có (lũy kế rcv) | at | at, last | `_u` (nhóm `lines`) | – | `_u` nhóm con | A / B (khóa) | A01, D (B-05) |
| po_over | Có (duyệt) | at | aAt | `_u` | – | `_u` / chép đủ | A / B (khóa) | R |
| fin_tx | Có | at | – | `_u` | – | `_u` | A / B (khóa) | R |
| chot_so | Có (ký, đóng) | createdTs | closedTs | `_u` | – | chép đủ | A / B (khóa) | KB |
| opening_balance (+ /sign) | Có (ký) | createdTs | at | `_u` (gốc + nhóm `sign`) | – | chép đủ + nhóm con | A / B (khóa) | D (B-06), KB |
| system | Script / BGĐ (bảo trì, tiết kiệm, cảnh báo) | – | byTs | `_u` + chép đủ | – | chép đủ | A / B | A14 |
| doc_links | Có | at | – | `_u` | nhật ký xóa | `_u` / chép đủ | A / B | R |
| items | Có (giá, tồn) | – | updatedAt | `_u` | nhật ký xóa | `_u` (> 200) / chép đủ | A / B | A10, S200, B03 |
| stock_moves / stock_move_costs | Không (tạo; đảo bằng phiếu mới) | createdAt | – | `_u` | – | `_u` | A / B (khóa) | B14 (20.000) |
| item_costs | Có | – | updatedAt | `_u` | – | `_u` | A / B | A10 |
| catalog | Script (ảnh chụp danh mục) | at | – | `_u` + chép đủ | chép đủ (phần thừa bị xóa không nhật ký → phát hiện) | chép đủ | A / B | danh-muc-tests |
| meta | Có (cấu hình, bộ đếm) | – | – | `_u` + chép đủ | chép đủ | chép đủ | A / B | R |
| tasks (gồm đơn từ, PO) | Có | createdAt | updatedAt | `_u` | nhật ký xóa | `_u` | A / B | A07, A17, B03, B04, D6 |
| templates | Có | – | – | `_u` + chép đủ | nhật ký xóa | chép đủ | A / B | B02 |
| chats | Có | – | lastAt | `_u` | nhật ký xóa | `_u` / chép đủ | A / B | R |
| chats/*/messages | Có (sửa / xóa mềm) | t | edited | `_u` (nhóm `messages`) | xóa mềm (deleted) | `_u` nhóm con | A / B | R |
| _xoa (nhật ký xóa) | Có (ver tăng khi xóa lại) | deletedAt (giờ máy chủ) | deletedAt | `_u` | – | `_u`, đọc SAU CÙNG | A / B | D3–D5, B02 |
| reads (dấu đã đọc) | Có (riêng từng người) | – | – | `_u` do app gắn; Rules KHÔNG bắt buộc (không phải dữ liệu nghiệp vụ) | – | `_u` / chép đủ | A / B | – (ngoài nghiệp vụ) |
| **Collection gốc ngoài sơ đồ** (vd `forms`) | ? | ? | ? | phát hiện bằng listCollections ở gốc (1 lệnh) | chép đủ | gia tăng: chép đủ + cảnh báo; chu kỳ: đơn vị riêng / phần bắt kịp | A / B | **A15, B01 (nguyên văn QA)** |
| **Nhóm con tên quen, cha lạ** (vd `x/1/lines`) | ? | ? | ? | bắt qua collectionGroup + cảnh báo | – | `_u` nhóm | A / B | A16 |

**Giới hạn còn lại:** một lệnh ghi bằng quyền quản trị (Console hoặc script tự viết) mà KHÔNG gắn `_u` sẽ không được sao lưu gia tăng nhận ra. Thay đổi đó chỉ được bắt ở **chu kỳ toàn bộ kế tiếp**. Nếu lệnh đó là xóa không có nhật ký ở collection > 200 tài liệu, chu kỳ sẽ ghi chú "xóa không nhật ký". Quy định vận hành: mọi thao tác quản trị dùng script có sẵn, không sửa tay trên Console.

## GĐ 2.3.4.2 – bổ sung

- `chats/{id}/state/live` (trạng thái đang gõ, `app.js` `setLive`): **không sao lưu có chủ đích** – khai báo `SO_DO.boQua` trong `sao-luu-lib.mjs`; trước đây thiếu khỏi sổ đăng ký.
- Sổ đăng ký duy nhất: `SO_DO` (+ `SO_DO_SHA`) trong `staging/scripts/sao-luu-lib.mjs`, dùng chung cho sao lưu / khôi phục / quét cấu trúc / kiểm thử; S05 đối chiếu tự động với `app.js` + `receipt-core.js`, A19 đối chiếu với Rules.
- Collection / nhóm con lạ: phát hiện bằng `quetCauTruc` (chứng nhận 30 ngày) – xem BACKUP-RESTORE-REPORT.md §3.
