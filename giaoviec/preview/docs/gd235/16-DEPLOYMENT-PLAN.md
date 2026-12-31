# 16 – Kế hoạch triển khai (GĐ 2.3.5)

**Không tự triển khai.** Nhánh `gd-235` không merge vào production; không deploy website; không đổi Rules / Auth / Apps Script thật. Mọi bước dưới đây chỉ thực hiện **sau khi chủ doanh nghiệp duyệt** từng mức GO.

| Giai đoạn | Điều kiện vào | Việc | Người |
|---|---|---|---|
| 0. Kiểm thử độc lập | gói independent-QA | chạy Emulator (Rules 1.044 ca, P0/P1, full-dr Emulator, auth-emulator), Windows thật (BAT 01–15) | bên QA |
| 1. GO STAGING | QA đạt mức Emulator | tạo Staging (14-STAGING-PLAN), seed, cài Backup Manager trỏ Staging | chủ DN + kỹ thuật |
| 2. GO PILOT | Staging chạy 3 ngày không lỗi nghiêm trọng | 7 ngày 7 người (15-PILOT) | 7 nhân sự |
| 3. Chuẩn bị production | pilot đạt, có số Usage thật | sao lưu production **chỉ đọc** bằng Backup Manager (không đổi gì production): toàn bộ + kiểm kê cây + kiểm tra khôi phục vào Emulator; cấu hình Drive `drive.readonly` | kỹ thuật |
| 4. GO PRODUCTION | đủ điều kiện 18-PRODUCTION-READINESS + chữ ký chủ DN | merge `gd-235` → nhánh phát hành; deploy app (nhãn môi trường tự tắt khi projectId production); Rules không đổi; bật lịch tự động trên máy sao lưu | chủ DN duyệt, kỹ thuật làm |

Quy trình bắt buộc khi chuyển đổi dữ liệu (migration) sau này: sao lưu toàn bộ + ghim `GIU` trước; chạy migration; **chạy kiểm kê cây ngay sau** (bịt khe hở mức theo nhóm).
