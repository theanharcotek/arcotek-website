# ĐỌC TRƯỚC – ARCOTEK GĐ 2.3.5.1 (hoàn thiện, nghiệm thu)

**Trạng thái: NO-GO** cho Staging và production. Lý do: chưa có kết quả **Emulator thật** nào (tải Firebase Emulator bị chặn trong môi trường của Claude: `storage.googleapis.com` trả 403). Mọi kết quả trong gói là **PASS MÔ PHỎNG**, hoặc **CHƯA CHẠY** nếu cần Emulator.

## Phạm vi đã làm
- Nhánh riêng `gd-2351`, tạo từ `4f0920b`. Không merge, không deploy.
- Không đụng tới production, Drive thật, Staging thật, Apps Script thật. Vẫn dùng gói Spark, không bật billing.
- Chỉ dùng dữ liệu giả.

## Đầu vào
Tôi không nhận được `DOC-TRUOC.md` hay log QA đính kèm ở lượt này. Tôi làm theo các phát hiện được nêu trong tin nhắn (P0 tài chính, E3 13/14, E4 12/13, lỗi bộ chạy E2–E4, dự báo D) và yêu cầu của chủ doanh nghiệp (tệp đính kèm).

## Bắt đầu từ đâu
1. Đọc `GD2.3.5.1-BAO-CAO.md` (báo cáo ngắn + trả lời 5 câu hỏi).
2. Chạy kiểm thử.

   | Loại | Linux | Windows |
   |---|---|---|
   | Không cần Emulator | `bash CHAY-KIEM-THU-2351.sh` | `CHAY-KIEM-THU-2351.bat` |
   | Emulator (cần Java 21+, Node 22) | `bash CHAY-KIEM-THU-2351.sh emulator` | `CHAY-KIEM-THU-2351.bat emulator` |

3. Gửi lại:
   - thư mục `staging/scripts/lan-chay-2351/<lần chạy>/` (gồm `ma-thoat.tsv`, `rules-sha256.txt`, log từng pha, `SHA256SUMS`);
   - `ket-qua-hoi-quy-2351/TOM-TAT.txt`.

## Mục lục tài liệu (`giaoviec/preview/docs/gd2351/`)

| Tệp | Nội dung |
|---|---|
| `GD2.3.5.1-BAO-CAO.md` | Báo cáo tổng hợp, 5 câu trả lời |
| `01-P0-TAI-CHINH.md` | Nguyên nhân, mô hình dữ liệu, Rules, chuyển đổi bản sao cũ, cổng khôi phục, ma trận 8 vai trò |
| `02-E3-E4-BO-CHAY.md` | Sửa `memberUids`, project `demo-auth-dich`, bộ chạy Emulator mới |
| `03-DR-14-TINH-HUONG.md` | 14 tình huống, đối soát theo nhóm, những gì phục hồi được / không, mất tối đa, thời gian |
| `04-MIEN-PHI-7-NGUOI.md` | Đánh giá gói miễn phí quy mô A/B/C, lịch theo ngày hạn mức |
| `05-KE-HOACH-STAGING.md` | Kế hoạch Staging: điều kiện vào, các bước, tiêu chí ra |
| `06-THI-DIEM-7-NGAY.md` | Kế hoạch thí điểm 7 ngày với dữ liệu giả, chỉ chạy khi được duyệt |
| `07-TRIEN-KHAI-QUAY-LUI.md` | Kế hoạch sao lưu / khôi phục / quay lui, hướng dẫn triển khai |
| `08-LOI-DA-SUA-CON-LAI.md` | Lỗi đã sửa, lỗi còn lại |
| `09-KIEM-THU-DOC-LAP.md` | Lệnh, kỳ vọng, cách đọc kết quả |
