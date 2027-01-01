# Sao lưu, phục hồi và diễn tập mất toàn bộ – GĐ 2.3.5.3

## Diễn tập mất toàn bộ database hai lần
**Bản Emulator** (`chay-e-2353.sh E3`): 2 vòng độc lập, mỗi vòng:
- pha nguồn: seed thật, sao lưu, kiểm kê tài khoản, Drive mô phỏng;
- pha đích: đích trống → khôi phục Firestore → quét tài chính → tài khoản → tệp → liên kết → **đối chiếu hai chiều theo nhóm** → đăng nhập → Rules thật.
Trạng thái: **CHƯA KIỂM THỬ**.

**Chạy khô** (Firestore giả lập + Auth Emulator thật, `ket-qua-claude/e3-dry-lan1/2`):
- pha nguồn 8/8.
- pha đích đạt 23 phép kiểm đầu: khôi phục, quét tài chính, tài khoản, tệp, liên kết, cấu hình, đối chiếu từng đường dẫn, **đối chiếu hai chiều** (kho 98/98 · trao đổi 52/52 · liên kết 1/1 · tài chính 48/48 · phân quyền 10/10 · công trình 6/6 · lịch sử 3/3 · đơn từ 7/7 · công việc 38/38 · tệp 19/19 · tài khoản 9/9), chỉ tiêu, nghiệp vụ nội tại, SHA tệp, REST Auth, đăng nhập 8/8.
- Các bước SDK máy khách + Rules (đọc theo vai trò, QLCT giao việc) **cần Firestore Emulator thật**; ở chạy khô chúng báo `unavailable`, không tính.

**Bản mô phỏng đủ hai lần** (`full-dr/dien-tap-hai-lan-mo-phong.mjs`): **3/3**
- Lần 1 và lần 2: đích trống → khôi phục mã 0 → 261/261 → đối chiếu hai chiều đạt, tệp 19/19.
- Đối chứng âm: thêm 1 tài liệu lạ, sửa 1, gãy 1 liên kết, đổi 1 tham chiếu tệp → phát hiện đủ.

## Đối chiếu hai chiều (`doi-chieu-hai-chieu.mjs`)
Nguồn ↔ đích theo nhóm:

| Nhóm | Đường dẫn |
|---|---|
| phân quyền | users, perm_audit |
| công trình | projects |
| công việc | tasks (không phải đơn), templates |
| đơn từ | tasks kind = form |
| kho | items, catalog, phiếu, đơn mua, nhận hàng, giá vốn, chốt sổ, số dư đầu kỳ |
| tài chính | project_fin/budget/costs/findocs, fin_tx |
| liên kết | doc_links |
| trao đổi | chats |
| lịch sử | _xoa, system, meta |

Kèm theo:
- tệp: tham chiếu File ID cả hai chiều;
- tài khoản: UID và trạng thái khóa, cả hai chiều.

Mỗi nhóm báo **thiếu / thừa / khác nội dung** và liên kết gãy.

## Mất tệp Google Drive (DR-31, trước đây CHƯA KIỂM THỬ)
`full-dr/mat-tep-drive-tests.mjs` – **5/5 PASS MÔ PHỎNG (Drive giả lập; Drive thật CHƯA KIỂM THỬ)**:

| Ca | Nội dung |
|---|---|
| MTD-01 | tệp đang dùng bị xóa hẳn → phát hiện + liệt kê tham chiếu → khôi phục đúng tệp → cập nhật liên kết → 0 liên kết gãy |
| MTD-02 | tệp bị xóa trước lần sao lưu đầu → báo rõ **không khôi phục được** |
| MTD-03 | mất cả thư mục công trình |
| MTD-04 | mất Google Docs → chỉ khôi phục được bản xuất `.docx` |
| MTD-05 | chạy lại không tải trùng |

Bộ DR: **33/33 PASS MÔ PHỎNG, 0 CHƯA KIỂM THỬ** (trước đây 32 + 1).

## Giữ nguyên
MIX (18), LEGACY (26 bước), KB200 (37), E1–E5 – bộ chạy 2.3.5.3 gồm đủ các pha này.
