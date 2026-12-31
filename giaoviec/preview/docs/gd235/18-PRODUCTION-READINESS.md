# 18 – Sẵn sàng vận hành (GĐ 2.3.5)

| Mức | Quyết định | Lý do |
|---|---|---|
| **GO EMULATOR** | **CHƯA ĐẠT – chờ bên kiểm thử** | Mã chạy được, toàn bộ bộ thử mô phỏng đạt, P0/P1 không tái phát trên giả lập, không mất dữ liệu nghiệp vụ trong phạm vi thử. Nhưng tiêu chí là "các phép thử **Emulator** liên quan đạt" – môi trường Claude không chạy được Emulator; không dùng mô phỏng thay Emulator. Gói independent-QA có sẵn lệnh + kết quả kỳ vọng |
| **GO STAGING** | **CHƯA ĐẠT** | Công cụ Staging đã đủ (nhãn môi trường, chốt chặn project, seed giả, tài khoản thử không mật khẩu, quay lui, theo dõi ngân sách) nhưng **chưa có project Staging** (cần chủ doanh nghiệp tạo) và chưa qua GO EMULATOR |
| **GO PILOT** | **CHƯA ĐẠT** | Chưa có 7 ngày người dùng thật, chưa có số đo thực tế |
| **GO PRODUCTION** | **NO-GO** | Thiếu các mức trước; chưa kiểm chứng trên Auth / Drive / Windows thật; chưa có số chi phí thật; cần phê duyệt của chủ doanh nghiệp. Không tự triển khai |

## Điều kiện để chuyển GO PRODUCTION (đánh dấu khi có bằng chứng)
- [ ] GO EMULATOR: P0/P1 Emulator, full-dr Emulator, auth-emulator, Rules 1.044 ca – bên QA ký
- [ ] Windows thật: BAT 01–15, lịch tự động chạy bù sau tắt máy, DPAPI, quyền NTFS
- [ ] GO STAGING: Staging cách ly, seed, Backup Manager trỏ Staging 3 ngày không lỗi nghiêm trọng
- [ ] Khôi phục tài khoản trên Auth Staging (giữ UID, đăng nhập lại)
- [ ] Sao lưu / khôi phục tệp trên Drive thử thật (kể cả tệp ≥ 500 MB)
- [ ] GO PILOT: 7 ngày 7 người, Usage Console ≤ mục tiêu
- [ ] Kế hoạch rollback (17) đã đọc và đồng ý
- [ ] Chủ doanh nghiệp ký duyệt
