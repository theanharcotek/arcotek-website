# Báo cáo bảo mật GĐ 2.3.4.3

> GĐ 2.3.4.3 · nhánh `gd-2343` (từ `f0b3b24`, phiên bản đã kiểm thử độc lập) · ngày 31/12/2026 · **NO-GO production** · Firestore Emulator: **CHƯA CHẠY** ở môi trường Claude (tải bị chặn HTTP 403).

- **Firestore Rules: không đổi** (SHA-256 như bản đã kiểm thử). Không nới lỏng Rules. Bộ 1.044 ca giữ nguyên.
- **Apps Script: không đổi.** Không sửa Apps Script đang chạy, không đổi quyền chia sẻ Drive.
- Công cụ sao lưu dùng Admin SDK trên máy công ty; **không** dùng Admin SDK để ghi thay người dùng trong ứng dụng.
- Khôi phục: từ chối production (`arcotek-giaoviec`) khi không có Emulator; chế độ A chỉ vào project KHÁC nguồn và CSDL trống; chế độ B không ghi đè dữ liệu tài chính / chứng từ đã khóa (LOCKED), mọi ghi đè cần phê duyệt ghi rõ phiên bản; khóa đích chống 2 người khôi phục cùng lúc.
- Bản sao mã hóa AES-256-GCM, khóa dẫn xuất scrypt từ cụm mật khẩu; DPAPI giữ khóa trên máy; nhật ký không in khóa (trình chạy BAT che chuỗi `KHOA=`); gói bàn giao không chứa khóa, tài khoản dịch vụ, dữ liệu thật (đã quét – xem SHA256SUMS + kiểm tra gói).
- Màn "Sao lưu và khôi phục" chỉ BGĐ / quản trị (`canRes`), không có nút khôi phục, không hiện khóa / thông tin xác thực; số ngân sách ghi rõ ƯỚC TÍNH.
- Sửa lỗi tiềm ẩn: kiểm kê có thể thấy dữ liệu ngoài sơ đồ (kể cả do công cụ khác ghi) → cảnh báo cập nhật sơ đồ + Rules, không tự thêm quyền.
