# Thí điểm 7 ngày (Staging, dữ liệu giả) – chỉ sau khi được duyệt

| Ngày | Nội dung | Tiêu chí đạt |
|---|---|---|
| 1 | Tài khoản, đăng nhập (máy tính + điện thoại), phân quyền: 8 vai trò mở công trình, danh sách, xuất | 0 lỗi đăng nhập ngoài dự kiến; 0 trường hợp thấy tài chính trái quyền |
| 2 | Công trình, giao việc, tiến độ, lịch sử | việc đủ `memberUids`; 0 lỗi Rules sai |
| 3 | Đơn từ, phê duyệt, tạm ứng, hoàn ứng, thanh toán phân bổ, bút toán đảo | 0 giao dịch trùng; đối soát 20 chỉ tiêu 0 lệch |
| 4 | Kho: nhập, xuất, hoàn trả, giá vốn bình quân | giá trị tồn, giá vốn khớp từng dòng |
| 5 | Hồ sơ, tin nhắn, tệp đính kèm (Drive thử), hồ sơ tài chính | liên kết File ID 0 hỏng; thư mục tài chính chỉ hiện đúng người |
| 6 | 7 người đồng thời + đăng nhập lại + mất mạng; đo hạn mức | đọc < 35.000 (dự phòng ≥ 30%), ngày thường < 25.000 |
| 7 | Sao lưu, diễn tập sự cố, khôi phục vào Emulator, đối soát, nghiệm thu | 11 nhóm 0 thiếu / thừa / khác; biên bản hợp lệ; ghi thời gian thật |

Biểu mẫu tổng hợp theo ngày: `BIEU-MAU-THI-DIEM.csv`. Chi phí bổ sung mục tiêu: **0 đồng**.

Dừng ngay khi:
- có rò rỉ quyền tài chính;
- có lệch tài chính;
- sao lưu lỗi 2 đêm liền;
- vượt 80% hạn mức;
- phát sinh bất kỳ chi phí nào.
