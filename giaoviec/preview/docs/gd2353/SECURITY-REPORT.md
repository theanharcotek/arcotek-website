# Bảo mật – GĐ 2.3.5.3

- **Rules**: chỉ tối ưu cách đánh giá, tương đương logic với 2.3.5.2 (RULES-1000-REPORT.md). Không đổi quyền, không đổi kỳ vọng kiểm thử.
- **Mô hình quyền**: một nguồn `perm-model.js`. Mặc định từng khóa sinh tự động từ đó; bộ sinh dừng nếu gặp khóa lạ hoặc lời gọi chưa gắn mặc định.
- **Tìm kiếm, Dashboard, xuất dữ liệu**: 9 truy vấn × 8 vai trò, trước và sau phục hồi. Mỗi truy vấn có kỳ vọng rõ ràng, không lộ đơn tài chính ngoài quyền, không lộ trường tiền. Mô phỏng 144/144; Emulator chưa chạy.
- **Bằng chứng tài chính**:
  - chỉ BGĐ duyệt, khác người đề xuất;
  - mở lại chỉ khi xác minh đạt;
  - `mo-lai` / `ap-dung` từ chối production;
  - không in khóa / số tiền (BC-17).
- **Bí mật**: không có khóa thật hay tài khoản dịch vụ trong gói; khóa thử `khoa-thu-*` chỉ dùng cho dữ liệu giả; log không ghi khóa (đã quét log LEGACY).
