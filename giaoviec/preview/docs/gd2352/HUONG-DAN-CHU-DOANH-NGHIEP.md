# Hướng dẫn cho chủ doanh nghiệp – GĐ 2.3.5.2

## Việc anh cần làm / quyết định
1. **Chạy kiểm thử độc lập** (ChatGPT hoặc máy có Java): giải nén ZIP, chạy `CHAY-KIEM-THU-2352.sh emulator` hoặc `.bat`, gửi lại thư mục `lan-chay-2352/…`.
2. **Duyệt quét production chỉ đọc**: `tach-tai-chinh.mjs quet --project arcotek-giaoviec`. Lệnh này chỉ đọc, không ghi.
3. **Chỉ định người duyệt giá trị tài chính** (BGĐ) và người đề xuất (Kế toán hoặc Thủ kho), nếu dữ liệu thật cần chuyển đổi.
4. **Cất khóa dự phòng**:
   - chạy `khoa-du-phong.mjs tao --tach-2-phan` trên máy sao lưu;
   - phần 1 cất trong két văn phòng; phần 2 anh giữ ở nơi khác;
   - cụm mật khẩu (≥ 16 ký tự) **không** để cùng chỗ với tệp;
   - 6 tháng kiểm lại một lần bằng lệnh `kiem`.
5. **Quyết định lưu trữ dài hạn** (để miễn phí sau 1–3 năm): đóng băng công trình đã hoàn thành vào SharePoint (gói có sẵn trong Microsoft 365) + ổ cứng ngoại tuyến. Hiện mới là nguyên mẫu, thử trên dữ liệu giả.
6. **Duyệt tạo Staging**, rồi thí điểm 7 ngày.

## Đọc trạng thái sao lưu
Backup Manager hiện **riêng** từng mốc: sao lưu gần nhất · đã xác minh phần đổi · đã kiểm chứng toàn bộ · đối soát tài chính · lần kiểm tra khôi phục gần nhất.

"Đã sao lưu" **không** có nghĩa là "đã kiểm chứng đầy đủ".
