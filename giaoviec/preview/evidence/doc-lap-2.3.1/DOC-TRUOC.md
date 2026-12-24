# ARCOTEK • Kiểm thử độc lập 2.3.1 • NO-GO production

Gửi toàn bộ ZIP cho Claude và dùng PROMPT-CLAUDE.txt. Chưa chọn commit quay lui. Giữ nhận hàng theo dòng để kiểm tra Staging sau khi sửa và chạy lại. Chưa cần quyết định bật Blaze cho đợt thử này.

## Kết quả gốc trên Firestore Emulator

| Bộ | Đạt | Ca lỗi |
|---|---:|---|
| Chính |592/592|Không|
| Q1-R |71/72|Q09 u7|
| Bảo trì |48/48|Không|
| Đồng thời |1/3|M2, M3|
| Tổng |712/715|3|

Mã thoát 1, không bỏ qua, không hủy. Xem JSON, TAP và nhật ký ở thư mục gốc. W15, N001–N100 theo 8 kích thước, C01, C02 đều đạt. N100 nhận 4 rồi 6 mỗi dòng và thử vượt ở dòng cuối. C02 thử phiếu 3 dòng. Chưa chứng minh khả năng tự phục hồi khi mất mạng thực tế.

## Thử bổ sung trên bản sao, giữ nguyên Rules

- Q09 chỉ cho u1 và u3 đọc phiếu thanh toán của u3. Kỳ vọng này bỏ sót u7 là kế toán theo chính sách đã nêu và X01. Quản lý công trình u8 đã bị chặn đúng. Điều chỉnh tên và kỳ vọng test trong Q09.patch. Chạy Q1-R đạt 72/72 (qfix.tap), cùng Q09 trên Rules chính đạt 8/8 (qmain.tap).
- M2 dùng nhiều đối tượng Firestore cho cùng giao dịch. M3 khởi tạo ord bằng 30 cho cả hai dòng dù dòng thứ hai đặt 5. Bản gốc gặp lỗi đọc extra và rcv khi thiếu bản ghi. M2-M3.patch dùng một DB cho mỗi giao dịch và khớp số lượng mẫu từng dòng. Chạy lại đạt 3/3 (qa.tap). Các lần chạy bổ sung dùng cổng cục bộ 8091 và 8092. Bản vá giữ cổng gốc. Cần xem thêm lý do các giao dịch bị từ chối vì Promise.allSettled có thể che lỗi.
- Không gộp các lượt này thành 715/715. Phải chạy lại cả bộ trên commit đã tích hợp. Xem PHAM-VI.md về lỗi đóng gói, xác nhận số dư đầu kỳ và giới hạn kiểm thử. Các patch chỉ là đề xuất, chưa áp dụng vào nhánh của anh.
