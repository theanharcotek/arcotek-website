# Danh mục kiểm thử GĐ 2.3.4.3

> GĐ 2.3.4.3 · nhánh `gd-2343` (từ `f0b3b24`, phiên bản đã kiểm thử độc lập) · ngày 31/12/2026 · **NO-GO production** · Firestore Emulator: **CHƯA CHẠY** ở môi trường Claude (tải bị chặn HTTP 403).

## Lệnh chạy (thư mục staging/scripts, sau `npm ci`)

| Lệnh | Bộ | Kết quả ở môi trường Claude |
|---|---|---|
| `node sao-luu-2343-p0-tests.mjs` | P0-01…P0-25 (29 ca) | PASS MÔ PHỎNG 29/29 (f0b3b24: 9/29) |
| `node sao-luu-2343-p1-tests.mjs` | P1 (11 nhóm, ma trận 169 ca) | PASS MÔ PHỎNG 11/11 |
| `node dr-tests.mjs` | DR-01…DR-32 | 32 PASS MÔ PHỎNG / 1 CHƯA KIỂM THỬ |
| `node sao-luu-tests.mjs` · `sao-luu-2341-tests.mjs` · `sao-luu-2342-tests.mjs` · `sao-luu-sua-loi-tests.mjs` | hồi quy | 28/28 · 47/47 · 27/27 · 16/16 |
| `bash kb200-gia-lap.sh` | 200 vật tư (37) | 37/37 |
| `node d07-tests.mjs` · `node --import ./gia-lap/dang-ky.mjs danh-muc-tests.mjs` | D-07, danh mục | 38/38 · 4/4 |
| `FIRESTORE_EMULATOR_HOST=127.0.0.1:8094 node qa-emulator/p0-p1-emulator.mjs` | P0/P1 trên Emulator thật | **CHƯA CHẠY** (chạy thử logic trên giả lập: 10/10 – không phải bằng chứng) |
| `sao-luu-emulator.sh`, `run-drill.sh`, `d07-emulator.sh` | Emulator | **CHƯA CHẠY** |
| security: `chay-kiem-thu.sh` | 1.044 ca Rules | liệt kê + đơn vị đạt; Emulator **CHƯA CHẠY** |
| tests: `python3 flows2343.py` | giao diện V01–V02 | 2/2 |

## Kỳ vọng đổi có chủ đích (ghi rõ, không ẩn)

- **flows2342 P01** ("bình thường không cảnh báo"): trạng thái giả lập trong ca này không có điểm phục hồi đã xác minh. Theo yêu cầu II.5 / VII.3 GĐ 2.3.4.3, "chưa có điểm phục hồi đã xác minh" **phải** cảnh báo → P01 nay FAIL đúng thiết kế (7/8). Không sửa tệp thử cũ; ca thay thế V01 (flows2343) kiểm trạng thái bình thường CÓ điểm đã xác minh < 24 giờ → không cảnh báo.
- Không bộ thử sao lưu nào bị sửa kỳ vọng. Thông điệp CLI cũ ("XÁC MINH PHẠM VI TẠI MỐC: N đã xác minh") được giữ để bộ thử W01 không đổi.

## Tiêu chí nghiệm thu (mục XII) – tình trạng

| # | Tiêu chí | Tình trạng |
|---|---|---|
| 1 | Không còn P0 đã biết | Đã sửa (mô phỏng); chờ Emulator |
| 2 | Không còn P1 | Đã sửa (mô phỏng); chờ Emulator |
| 3 | Cha ảo sao lưu đủ hoặc bị chặn | Đạt mô phỏng |
| 4 | Không mất dữ liệu mà VERIFIED | Đạt mô phỏng (bất biến kiểm ở mọi ca P0) |
| 5 | Quét không vượt ngân sách | Đạt mô phỏng (169 ca) |
| 6 | Hồi quy không lỗi mới | Đạt mô phỏng |
| 7 | Rules giữ đủ ca cũ + mới | 1.044 ca liệt kê; chạy Emulator CHƯA |
| 8 | 200 vật tư đạt | 37/37 mô phỏng |
| 9 | Ngắt đột ngột không mất / trùng | Đạt mô phỏng (DR-11…14, Q3f) |
| 10 | Không ghi đè giao dịch sau mốc | Đạt mô phỏng (DR-16, 17) |
| 11–12 | R0–R5 + R9, ca âm tính | **CHƯA CHẠY** (gói đủ Code.gs, PermModel.gs, Rules) |
| 13 | Bằng chứng miễn phí 7 người | Dự báo: A đạt; B, C không (07) – chưa có Staging |
| 14 | Gói giải nén độc lập | Đã kiểm thư mục sạch (xem 17) |
| 15 | Hướng dẫn cho người không lập trình | 09, 18 |
| 16 | Phương án khi không đạt RPO / RTO | 07 |
| 17 | Quay lui, bảo vệ dữ liệu mới | 15 |
| 18 | Không tự xác nhận production | NO-GO |
