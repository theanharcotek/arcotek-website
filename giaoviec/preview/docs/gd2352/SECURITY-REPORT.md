# Báo cáo bảo mật – GĐ 2.3.5.2

## Mô hình quyền
Một nguồn duy nhất: `giaoviec/perm-model.js`, đồng bộ sang Rules và Apps Script. Kiểm thử Q-01..08: **8/8 PASS MÔ PHỎNG**.

- Quản trị kỹ thuật: không có quyền tài chính nào.
- Thiết kế: không xem giá trị HĐ, giá nhập, bình quân, giá trị tồn.
- QLCT: không xem giá trị HĐ; vẫn xem dự toán và chi phí công trình mình.
- Chỉ huy trưởng / thi công: không có quyền tài chính.
- Kế toán: không xem lợi nhuận.
- Ngoại lệ BGĐ đã duyệt (QLCT được `fin.actual.view`) có nhật ký `perm_audit` và giữ nguyên sau sao lưu + khôi phục.
- Chỉ BGĐ và kỹ thuật có `sys.users`. Rules chặn tự sửa `grants` (nhóm người dùng trong rules.test.mjs – chạy trên Emulator ở E1).

## Thay đổi Rules ở 2.3.5.2 (chỉ tối ưu, không nới)
Quy tắc tạo `tasks` được tách thành ĐƠN và VIỆC, tương đương logic với bản trước:
- `request.auth != null` đứng đầu;
- điều kiện dữ liệu rẻ đứng trước `get()`/`exists()`.

Bốn biến thể (chính, q1r, bảo trì, chốt sổ) sinh lại từ `.tpl`; `npm run check` đạt.

## Phạm vi đã kiểm
| Đối tượng | Bằng chứng | Trạng thái |
|---|---|---|
| Đọc trực tiếp, danh sách, dữ liệu xuất CSV (8 vai trò × 18) | ma-tran-tai-chinh | mô hình 144/144; Emulator TCH-M/R **chưa chạy 2.3.5.2** (QA 2.3.5.1: TCH-M 8/8; recheck CLI 144/144) |
| Thư mục hồ sơ tài chính trên giao diện | flows2351 | 8/8 MÔ PHỎNG |
| Dashboard, báo cáo | flows235 | 4/4 MÔ PHỎNG |
| Tìm kiếm | — | chưa có kiểm thử quyền tài chính riêng (P2) |
| Tệp đính kèm | hồ sơ tài chính ở `project_findocs` (Rules `fin.docs.view`) | Drive thật chưa kiểm (P3) |
| Dữ liệu sao lưu | Q-08: tệp dạng rõ không có tiền hay email; dữ liệu trong `.enc` AES-256-GCM | MÔ PHỎNG |
| Dữ liệu sau phục hồi | TCH-R chạy tại đích riêng; Q-06 | Emulator chưa chạy |
| Giá trị tài chính chờ xử lý | chỉ hiện cho người có quyền miền; duyệt bởi BGĐ khác người đề xuất | FIN-06/08/09 |

## Khóa và bí mật
- Không có khóa thật, token hay service account trong mã hoặc ZIP.
- Các khóa thử (`khoa-thu-*`, `khoa-dien-tap-*`) chỉ dùng cho dữ liệu giả.
- Khóa dự phòng ARCKEY01: scrypt + AES-GCM, có thể tách 2 phần.
- Báo cáo, nhật ký và kho lưu trữ tài chính đều mã hóa.
- `kiem-ket-qua` và log không ghi khóa.
