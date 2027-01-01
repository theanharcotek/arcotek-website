# Kế hoạch quay lui – GĐ 2.3.5.2

| Tình huống | Quay lui |
|---|---|
| Rules 2.3.5.2 chặn nhầm | Triển khai lại Rules 2.3.5.1. Quy tắc tạo việc tương đương logic, dữ liệu không đổi |
| Chuyển đổi tài chính sai | Bản sao gốc không bị sửa. Khôi phục lại đích cô lập và chạy lại. Nhật ký giữ trạng thái trước, báo cáo mã hóa giữ mọi giá trị |
| Quyết định xung đột sai | `_xungDot` lưu bản bị thay. Ghi quyết định mới (2 người) và chạy lại |
| Áp dụng giá trị sai | Nhật ký xử lý ghi người, lý do, kết quả. Ghi đè vùng riêng bằng tay theo nhật ký, có duyệt |
| Khôi phục dở (mất mạng, hết hạn mức) | Chạy lại đúng lệnh; tiếp tục từ checkpoint, không ghi trùng |
| Mất khóa | `khoa-du-phong.mjs khoi-phuc` từ két + cụm mật khẩu (hoặc 2 phần) |
