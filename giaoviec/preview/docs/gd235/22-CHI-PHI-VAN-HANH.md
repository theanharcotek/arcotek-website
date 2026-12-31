# 22 – Chi phí vận hành (GĐ 2.3.5)

| Khoản | Hiện tại | Sau GĐ 2.3.5 | Căn cứ | Trạng thái |
|---|---|---|---|---|
| Firebase (Firestore, Auth) | Spark – 0 đ | Spark – 0 đ (dự báo quy mô A ≤ 35.000 đọc / ngày kể cả sao lưu + xác minh) | 07, 08 | **DỰ BÁO** – chờ số Usage Staging |
| Google Drive API | 0 đ | 0 đ – Standard Tier (không đăng ký Scaled Tier, không billing) | trang hạn mức Drive API (01/01/2027) | **SUY LUẬN** – trang không nói rõ project không billing |
| Apps Script | 0 đ | 0 đ – không thêm tác vụ (sao lưu tệp bằng Node.js) | hạn mức Apps Script | ĐÃ XÁC NHẬN (thiết kế) |
| Dung lượng Google Drive tài khoản chứa hồ sơ | theo gói hiện có | không đổi (bản sao nằm trên máy / SharePoint) | – | CHƯA XÁC NHẬN dung lượng còn trống |
| Microsoft 365 Business Basic | đã trả | không thêm (dùng SharePoint 1 TB + 10 GB/người cho bản dự phòng mã hóa) | Microsoft | ĐÃ CÓ |
| Máy sao lưu Windows | máy sẵn có | máy sẵn có, bật buổi tối (điện ≈ vài chục nghìn đồng / tháng – ước tính) | – | ƯỚC TÍNH |
| Ổ cứng ngoài (khuyến nghị) | – | mua 1 lần nếu chưa có (cần chủ DN duyệt) | – | CẦN DUYỆT |
| **Tổng dịch vụ phát sinh thêm** | 0 đ | **0 đ / tháng (dự kiến)** | | khẳng định sau 7–14 ngày Staging |

Số thật (điền sau chạy thử): Firestore đọc / ghi / xóa trung bình ___ / ___ / ___ ; cao nhất ___ ; dung lượng ___ ; Drive dung lượng ___ ; SharePoint dùng ___ .
