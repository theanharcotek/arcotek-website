# Hướng dẫn sử dụng – thay đổi GĐ 2.3.4.1

## 1. Chế độ tiết kiệm (mặc định BẬT)
Mục đích là giữ mức dùng trong gói Firebase miễn phí. Không chậm thao tác nghiệp vụ nào.

- **Công trình.** Danh sách chỉ hiện công trình **đang mở**. Muốn xem công trình đã hoàn thành / hủy, bấm **"Tải công trình đã đóng"** ở cuối danh sách. Mở trực tiếp một công trình đã đóng (từ công việc, phiếu…) vẫn được: hệ thống tự tải đúng công trình đó.
- **Danh sách việc.** Vẫn 50 dòng / trang, bấm "Tải thêm" để xem việc cũ hơn. Ô tìm kiếm tự tìm trên máy chủ khi gõ từ 3 ký tự.
- **Tổng quan.** Số đếm trên máy chủ giữ 30 phút. Bấm **"Làm mới"** để đếm lại; giờ cập nhật hiện ngay bên cạnh.
- **Nhiều tab.** Trên một trình duyệt, chỉ tab mở sau cùng đồng bộ dữ liệu. Tab cũ hiện dòng xanh *"Ứng dụng đang dùng ở tab khác…"*; bấm **"Dùng tab này"** để quay lại tab đó.
- **Tắt tiết kiệm.** Chỉ BGĐ / quản trị làm được: Cài đặt → Tài nguyên hệ thống → "Tắt tiết kiệm".

## 2. Trạng thái công trình
- Các trạng thái chuẩn: Chuẩn bị · Đang thực hiện · Tạm dừng · Hoàn thành · Đang bảo hành · Đã hủy.
- Nếu dữ liệu cũ mang mã lạ, công trình hiện nhãn vàng **"Không xác định (mã cũ)"** kèm cảnh báo. Hệ thống **không tự đổi** trạng thái.
- Người có quyền sửa công trình mở "Sửa", chọn lại trạng thái đúng rồi lưu. Ô trạng thái giữ nguyên mã cũ cho tới khi được chọn lại.
- Máy chủ từ chối lưu một trạng thái ngoài danh mục chuẩn.

## 3. Cài đặt → Tài nguyên hệ thống (BGĐ, quản trị)
Mỗi dòng ghi rõ nguồn số liệu:
- **THẬT**: số đếm trên máy chủ, trạng thái sao lưu.
- **ƯỚC TÍNH**: số tính theo mô hình.
- **ĐO PHIÊN NÀY**: số đo trên trình duyệt đang mở.
- **CHƯA XÁC ĐỊNH**: chỉ Firebase Console có số thật.

Các dòng mới:
- lượt xóa / ngày;
- dự phòng còn lại;
- băng thông ra / tháng;
- dung lượng lưu trữ;
- giờ đặt lại hạn mức: 0 giờ giờ Thái Bình Dương = 14:00 hoặc 15:00 giờ Việt Nam.

Mô hình "kết nối lại" theo tài liệu Firebase: mất kết nối quá 30 phút thì đọc lại toàn bộ. Mô hình đang giả định thận trọng 1 lần / người / ngày; sẽ chỉnh theo số thật trên Console.

## 4. Cài đặt → Sao lưu và khôi phục (BGĐ, quản trị)
- **Hiển thị:**
  - sao lưu thành công gần nhất;
  - chu kỳ toàn bộ đã xác minh gần nhất;
  - gia tăng gần nhất;
  - diễn tập khôi phục gần nhất;
  - mốc khôi phục được;
  - chu kỳ đang chạy (phần đã xong / dự kiến);
  - dung lượng, mã hóa, toàn vẹn, lỗi đang mở.
- **Cảnh báo đỏ / vàng:**
  - quá 24 giờ chưa gia tăng;
  - chu kỳ toàn bộ quá 7 ngày;
  - bản lỗi, thiếu phần, chuỗi gãy;
  - quá 30 ngày chưa diễn tập khôi phục;
  - ổ đĩa sao lưu còn dưới 15%.
- **Không có nút khôi phục.** Khôi phục chỉ làm bằng script trên máy công ty, vào môi trường thử (Staging / Emulator), rồi đối soát. Người dùng thông thường không thể khôi phục CSDL.
- Bản xem trước có nút "Mô phỏng khôi phục" chỉ để minh họa, dùng dữ liệu giả lập.

## 5. Quản trị viên – script trên máy công ty
Xem `docs/SAO-LUU-KHOI-PHUC.md` §A (lệnh hằng ngày), §D (khung giờ) và §E (máy công ty, bản độc lập, máy hỏng).
Mọi thao tác sửa / xóa dữ liệu bằng quyền quản trị phải dùng script có sẵn: `xoa-quan-tri`, `chuan-hoa-trang-thai`, `lam-moi-danh-muc`… Script tự gắn dấu thay đổi `_u`. **Không sửa tay trên Firebase Console.**
