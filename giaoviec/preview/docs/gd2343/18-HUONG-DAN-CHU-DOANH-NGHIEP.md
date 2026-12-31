# Hướng dẫn ngắn cho chủ doanh nghiệp

> GĐ 2.3.4.3 · nhánh `gd-2343` (từ `f0b3b24`, phiên bản đã kiểm thử độc lập) · ngày 31/12/2026 · **NO-GO production** · Firestore Emulator: **CHƯA CHẠY** ở môi trường Claude (tải bị chặn HTTP 403).

## Hệ thống đã an toàn chưa?

Chưa dùng cho dữ liệu thật. Lỗi nguy hiểm nhất (bản sao thiếu dữ liệu mà vẫn báo thành công) đã được sửa và kiểm trên môi trường giả lập; cần bên kiểm thử chạy lại trên Emulator trước.

## Mỗi ngày anh / chị cần làm gì (khi đã đưa vào dùng)

Không cần làm gì nếu đã cài lịch (10). Mỗi sáng có thể mở `12-KIEM-TRA-KHA-NANG-PHUC-HOI`: thấy "KẾT LUẬN: ĐẠT" là được. Thấy [NGUY HIỂM] → gọi người quản trị.

## Mỗi tuần

Cắm ổ ngoài, chép nguyên thư mục sao lưu (gồm `quet-cau-truc`). Cất ổ ở nơi khác máy chính.

## Mỗi tháng

Kiểm tra kết quả khôi phục thử (tự chạy ngày 1). Chép thư mục Drive có hóa đơn / bản vẽ ra ổ ngoài (công cụ không sao lưu Drive).

## Ba điều không được làm

1. Không đưa cụm mật khẩu sao lưu cho ai qua tin nhắn / email; không để chung với ổ sao lưu.
2. Không khôi phục đè lên hệ thống đang chạy.
3. Không xóa bản sao lưu cũ bằng tay khi chưa có bản ĐÃ XÁC MINH mới hơn.

## Quyết định đang chờ anh / chị

Xem mục "Những việc cần chủ doanh nghiệp quyết định" trong 01-GD2.3.4.3-BAO-CAO.md (RPO, khôi phục tài liệu đã xóa, tệp Drive, quy mô B / C, lịch tự động).
