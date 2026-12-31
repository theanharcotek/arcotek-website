# Kế hoạch quay lui và bảo vệ dữ liệu mới

> GĐ 2.3.4.3 · nhánh `gd-2343` (từ `f0b3b24`, phiên bản đã kiểm thử độc lập) · ngày 31/12/2026 · **NO-GO production** · Firestore Emulator: **CHƯA CHẠY** ở môi trường Claude (tải bị chặn HTTP 403).

- Thay đổi GĐ 2.3.4.3 nằm ở **công cụ trên máy công ty** + màn đọc trạng thái trong ứng dụng; không đổi Rules, không di chuyển dữ liệu → quay lui = dùng lại thư mục công cụ bản trước + ứng dụng bản trước. Bản sao lập bởi 2.3.4.3 vẫn đọc được (định dạng phần / manifest không đổi; thêm tệp kiểm kê).
- **Không khôi phục đè** hệ thống đang chạy. Khôi phục vào Staging / Emulator, đối soát, rồi người có thẩm quyền quyết định từng tài liệu (chế độ B + phê duyệt phiên bản).
- Dữ liệu phát sinh sau mốc: chế độ B giữ (giuThayDoiSauMoc), không xóa tài liệu mới, không hồi sinh tài liệu đã xóa hợp lệ khi chưa có phê duyệt; ghi chen trong lúc khôi phục → dừng mã 7, giữ dữ liệu mới.
- Quyền riêng tư khi quay lui: khôi phục chỉ vào project cô lập do quản trị nắm; báo cáo xung đột không chứa giá trị tài chính khi xuất CSV cho người không có quyền (giữ quy định GĐ trước).
