# GĐ 2.3 – Tích hợp bản sửa RC2 (Firestore Rules) [LỊCH SỬ GĐ 2.3 – đã được 2.3.1 thay thế ở các mục nhận hàng, Q1-R, kết quả kiểm thử]

> **Trạng thái hiện hành: GĐ 2.3.2 – NO-GO.** Kết luận, kết quả kiểm thử và rủi ro hiện hành nằm ở **GD2.3.2-BAO-CAO.md**. Các mục gắn nhãn **[LỊCH SỬ …]** chỉ để đối chiếu, **không còn hiệu lực** nếu mâu thuẫn với bản 2.3.2.

> Trạng thái: **NO-GO**. Tài liệu này tách rõ: cái gì đã chạy Emulator (do người rà soát độc lập), cái gì chỉ là mô phỏng, cái gì chưa chạy.

## 1. Đối chiếu phiên bản

| Tệp | SHA-256 bản gốc trong `original.sha256` | SHA-256 trên `ui-v2` trước tích hợp | Khớp |
|---|---|---|---|
| firestore.rules | f1ce5a49…5ece | f1ce5a49…5ece | Có |
| firestore.rules.tpl | fdf7fd53…68fe | fdf7fd53…68fe | Có |
| rules.test.mjs | af89a7f8…0d3d | af89a7f8…0d3d | Có |
| model/perm-model.js | 783825e6…b445 | 783825e6…b445 | Có |

`git apply --check changes.patch` trên đúng bản gốc: **sạch**. Sau khi áp, ba tệp `firestore.rules`, `firestore.rules.tpl`, `tools/gen-rules.mjs` **trùng SHA-256 với `candidate.sha256`** của RC2 (4afd42ec…, e30a0d95…, 6820033e…). Bản tích hợp nguyên trạng được commit riêng (`05a3e54`) để bằng chứng Emulator gắn đúng với phiên bản.

## 2. Rà soát từng thay đổi của RC2 trước khi nhận

| # | Thay đổi | Đánh giá | Kết quả |
|---|---|---|---|
| 1 | `caps()` (một map lớn) → `profiles()` + `defaultsFor(p)` sinh dạng chuỗi điều kiện | Sửa lỗi vượt 1.000 biểu thức ở W03–W06. Vẫn sinh từ `perm-model.js` → giữ nguyên tắc một nguồn | Nhận |
| 2 | `users.update`: gom vào `editOtherUser()` với `let fin`, `let authz` | Cùng ngữ nghĩa với bản 2.2, ít biểu thức hơn; vẫn bắt buộc `auditOk` khi đổi quyền | Nhận |
| 3 | `fin_tx.read`: bỏ toán tử `? :` | Sửa lỗi nội bộ Emulator "ternary operator predicate is always boolean" ở R09 | Nhận. GĐ 2.3 **không thêm toán tử `? :` nào mới** (chỉ còn trong `defaultsFor` do bộ sinh tạo, đã chạy qua Emulator) |
| 4 | `taskRead`: `form.viewAll` chỉ đọc mọi đơn khi kèm `task.view` hoặc bản ghi là đơn | Sửa R11 (kế toán đọc được mọi công việc) | Nhận; GĐ 2.3 thay tiếp bằng `form.viewFin` (quyết định 2) |
| 5 | `tasks.create` không gắn công trình: chỉ chấp nhận giá trị quyền khẳng định | RC2 ghi "cần duyệt lại chính sách" | Nhận, thêm `'site'` vào danh sách giá trị hợp lệ (quyết định 4). Chính sách: người có quyền giao việc ở bất kỳ phạm vi nào được tạo việc **không gắn công trình**, chỉ giao cho người khác trong `memberUids` |
| 6 | `gen-rules.mjs` sinh `PROFILES` / `DEFAULTS` | Một nguồn quyền giữ nguyên; `--check` vẫn bắt lệch | Nhận; GĐ 2.3 thêm chế độ `--q1r` và sinh `RESTRICTED_CAPS`, `FIN_FORM_TYPES` |

Các khối chat, reads, setup: RC2 không sửa. GĐ 2.3 đưa khối **chat / messages / reads** vào mẫu Rules, chuyển từ bản ghi phiên triển khai chat (thay `isMgr()`, `isKho()`, `isAdmin()` bằng `taskRead()` / `cap()`). **meta/setup và state chưa có bản sao trong kho mã** → phải chép nguyên văn từ Console khi ghép (STAGING-PLAN §2).

## 3. Ba phép thử bổ sung (W15) → bộ chính thức

`extra.test.mjs` (3 ca: u1, u7, u8 tạo đề nghị điều chỉnh rồi tự duyệt) được chuyển vào `rules.test.mjs` thành 3 phép thử chính thức, không đổi kỳ vọng. Bộ chính thức nay có **525 phép thử** = 65 ca × 8 vai trò + 3 (W15) + 2 (L01, L02). Bản gốc trong `evidence/rc2/extra.test.mjs` giữ nguyên để đối chiếu.

## 4. Các dòng "evaluation error" trong nhật ký RC2

Phân tích `evidence/rc2/RC2.tap` (199 dòng log, mỗi dòng in **trước** tiêu đề phép thử phát sinh nó):

- **199 / 199 dòng thuộc các phép thử có kỳ vọng "chặn"; 0 dòng thuộc phép thử có kỳ vọng "cho phép".** Không có trường hợp được phép mà phải đi qua lỗi đánh giá.
- Phân bố theo dòng Rules (số dòng của bản RC2):

| Dòng | Khối | Ca phát sinh | Nhận định |
|---|---|---|---|
| L53 | users.create | W07, W08 | Ghi theo lô với perm_audit; vai trò không có `sys.users` / `sys.grantFin` |
| L62 | users.update | W01–W08 | Đổi quyền không đủ thẩm quyền; trong `auditOk()` truy cập `a.after.*` của nhật ký mà lô ghi không hợp lệ |
| L69 | perm_audit.create | W01, W03–W08 | Người không có quyền quản trị ghi nhật ký |
| L78 | projects.update | W10, W11 | Không có `proj.team` / `proj.edit` |
| L101, L109 | project_budget | W13, W14 | Dự toán đã chốt; duyệt điều chỉnh không phải BGĐ |
| L121, L141 | project_costs | W17–W24 | Bút toán không có chứng từ nguồn (`getAfter` tài liệu không tồn tại → `.data` null) |
| L153 | fin_tx | W25 | Đơn nguồn không tồn tại |
| L161–L183 | kho, meta/costing | W26–W30 | Thiếu `kho.op` / `kho.price` / `kho.config` |
| L194–L205 | tasks | W31–W34 | Đơn đã duyệt bất biến; không có quyền giao / dời hạn |

- **Đã kiểm "bị chặn đúng điều kiện" bằng cặp đối chứng**: mỗi nhóm có một ca chỉ khác đúng điều kiện nghiệp vụ và được kỳ vọng "cho phép" – W02 / W03 (không / có nhật ký), W22 / W23 (đảo sai / đúng số tiền), W26 / W27 (thiếu / có sổ giá), X09 / X08 (sai / đúng số tiền phân bổ), X12 / X11 (vượt / trong 100%). Ca "cho phép" đạt chứng tỏ điều kiện nghiệp vụ là thứ quyết định.
- **Chưa chứng minh tới từng biểu thức con.** Để đóng mục này cần báo cáo độ phủ Rules của Emulator: `npm run test:report` nay lưu `bang-chung/rule-coverage.html` (`tools/save-coverage.mjs`), cho biết từng biểu thức là đúng / sai / lỗi. Người rà soát chạy lại và đối chiếu.
- Mã GĐ 2.3 viết thêm dùng `.get(khóa, mặc định)` ở các trường có thể thiếu để giảm lỗi đánh giá; chưa xác nhận trên Emulator.

## 5. Trạng thái kiểm thử theo phiên bản (không gộp)

| Phiên bản Rules | SHA-256 `firestore.rules` | Mô phỏng (bản xem trước) | Emulator | Staging |
|---|---|---|---|---|
| 2.2 gốc | f1ce5a49… | 360/360 (mô phỏng 2.2) | **FAIL** (người rà soát: lỗi nội bộ R09; R11, W03–W06 sai kỳ vọng) | Chưa |
| RC2 | 4afd42ec… | — | **362/362 + 3/3 PASS** (người rà soát, Emulator 1.19.8) | Chưa |
| **2.3 (bản bàn giao)** | **41ca7b9b…** | Xem TEST-CHECKLIST §2.3 | **CHƯA CHẠY** – không được coi là PASS | Chưa |
| 2.3 Q1-R | 12e76726… | — | **CHƯA CHẠY** | Chưa |

Bài học ghi nhận: bộ mô phỏng 2.2 báo 360/360 trong khi Emulator thật phát hiện lỗi. Mô phỏng chỉ dùng để thử luồng giao diện; **chỉ kết quả Emulator / Staging được dùng cho quyết định GO**.
