# Hướng dẫn sao lưu và phục hồi trên Windows (cho người không lập trình)

> GĐ 2.3.4.3 · nhánh `gd-2343` (từ `f0b3b24`, phiên bản đã kiểm thử độc lập) · ngày 31/12/2026 · **NO-GO production** · Firestore Emulator: **CHƯA CHẠY** ở môi trường Claude (tải bị chặn HTTP 403).

## Chuẩn bị một lần

1. Cài Node.js 18 trở lên (nodejs.org, bản LTS). Giải nén gói `ARCOTEK-GD2.3.4.3-windows-backup.zip` vào ví dụ `D:\ARCOTEK\cong-cu` (đường dẫn có dấu / khoảng trắng được).
2. Mở thư mục `staging\scripts`, gõ `cmd` ở thanh địa chỉ, chạy `npm ci` (một lần).
3. Mở `windows\cau-hinh.bat` bằng Notepad, sửa: `PROJECT`, `THU_MUC` (ổ riêng, không phải OneDrive), `NGAN_SACH_NGAY`, `NGAN_SACH_LAN`, `DU_PHONG`. Đặt tệp khóa tài khoản dịch vụ NGOÀI thư mục công cụ, chỉ quản trị đọc được, rồi bỏ `rem` ở dòng `GOOGLE_APPLICATION_CREDENTIALS`. **Không** ghi mật khẩu vào tệp này.
4. Chạy `tao-khoa.bat` để tạo khóa mã hóa (lưu bằng DPAPI của tài khoản Windows). Ghi cụm mật khẩu ra giấy, cất két / nơi an toàn KHÁC chỗ để bản sao. Mất cụm mật khẩu = không giải mã được bản sao.

## 12 tệp chạy (bấm đúp)

| Tệp | Làm gì | Đọc Firestore? |
|---|---|---|
| 01-KIEM-TRA-MOI-TRUONG | Node, thư viện, khóa, ổ đĩa, lịch | không |
| 02-SAO-LUU-TOAN-BO | chu kỳ toàn bộ chia theo ngân sách; xong → kiểm kê xác minh | có |
| 03-SAO-LUU-GIA-TANG | gia tăng hằng ngày | có (ít) |
| 04-KIEM-TRA-BAN-SAO-LUU | SHA-256, chuỗi, bản ghim (chạy thử dọn dẹp, không xóa) | không |
| 05-TIEP-TUC-SAO-LUU | tiếp tục chu kỳ / kiểm kê dở dang | có |
| 06-KHOI-PHUC-THU | khôi phục thử NGOẠI TUYẾN; tùy chọn vào Emulator (gõ CO) | không / Emulator |
| 07-DOI-SOAT-DU-LIEU | đối soát sau khôi phục (từ chối production) | Staging / Emulator |
| 08-XEM-BAO-CAO | báo cáo tiếng Việt, cảnh báo | không |
| 09-QUET-CAU-TRUC | kiểm kê cây (cha ảo) + xác minh từng điểm | có (≈ 2 lượt / tài liệu) |
| 10-CAI-DAT-LICH-TU-DONG | tạo 5 tác vụ lịch (phải gõ DONG Y) | không |
| 11-KIEM-TRA-DUNG-LUONG | ổ đĩa + dung lượng bản sao | không |
| 12-KIEM-TRA-KHA-NANG-PHUC-HOI | RPO theo điểm ĐÃ XÁC MINH, lịch, khôi phục thử, RTO ước tính | không |

Mỗi tệp hiện giờ bắt đầu / kết thúc, nhịp "đang chạy", lượt đọc, ngân sách còn lại, trạng thái xác minh, mã thoát có giải thích; nhật ký ở `THU_MUC\nhat-ky\`. Có lỗi → cửa sổ **không tự đóng**.

## Mã thoát hay gặp

0 hoàn tất · 3 bị chặn trước khi ghi (an toàn) · 4 gián đoạn – chạy lại · 7 tạm dừng hết ngân sách – chạy lại (05) · 9 NGUY HIỂM: điểm thiếu dữ liệu · 11 hết ngân sách hôm nay – chờ ngày mới · 12 vượt ngân sách (báo quản trị).

## Khi có sự cố

1. Chạy 12 để xem điểm phục hồi đã xác minh gần nhất.
2. Không khôi phục đè lên hệ thống đang chạy. Khôi phục vào Emulator / Staging (06 / khoi-phuc.mjs), đối soát (07), người có thẩm quyền quyết định.
3. Chuyển máy: chép **nguyên** thư mục sao lưu (kể cả `quet-cau-truc`), nhập lại khóa từ nơi cất giữ (DPAPI không chuyển máy được).
