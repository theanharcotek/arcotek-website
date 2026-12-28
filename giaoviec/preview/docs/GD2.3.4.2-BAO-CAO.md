# Báo cáo GĐ 2.3.4.2 – An toàn dữ liệu, sao lưu, khôi phục, vận hành miễn phí

**Kết luận: GO cho kiểm thử cục bộ · NO-GO cho Staging / chạy thử nội bộ / Production.**

Lý do: diễn tập R0–R5 + R9, 1.044 ca Rules, M1–M4 ×10 và kb200 **chưa chạy lại trên Emulator**. Emulator không tải được trong môi trường Claude (HTTP 403). Mọi thứ đã đóng gói để bên kiểm thử độc lập chạy.

## 1. Đã sửa những gì

- **P0-04 – ghim GIU:**
  - Bản ghim giữ đủ nền, gia tăng trung gian, mọi phần, manifest và SHA.
  - Gặp bất kỳ lỗi nào thì chặn toàn bộ việc xóa.
  - CLI dọn dẹp có khóa chống chạy đồng thời và vân tay kho.
  - Trước khi xóa, khôi phục thử từng điểm cần giữ, chỉ từ các tệp sẽ còn lại.
  - Khi kiểm thử, chỉ xóa trong thư mục thử nghiệm.
- **P0-05 – phạm vi:**
  - Thêm quét cấu trúc có ngân sách, sinh chứng nhận có hạn 30 ngày.
  - Dữ liệu ngoài sơ đồ được chép đủ và có cảnh báo.
  - Có 6 trạng thái chuẩn.
  - Sổ đăng ký sơ đồ được đối chiếu với mã app; phát hiện và xử lý `chats/*/state`.
- **P0-06 – ngân sách:**
  - Bắt kịp chạy nhiều vòng, phân trang, lưu checkpoint sau mỗi trang.
  - Hết ngân sách thì PAUSED rồi tiếp tục; ngân sách tối thiểu 2.
  - Không còn `Infinity`.
- **P0-07 – diễn tập và chuyển đổi:**
  - Diễn tập ghi có `_u` như app.
  - R9 chỉ chạy khi R0–R5 đều đạt.
  - Dọn dữ liệu giả tách riêng.
  - Đối soát chuyển đổi v4 kiểm `_u` riêng và đối soát từng bút toán.
- **Bộ chạy kiểm thử Rules:**
  - Lưu kết quả chức năng trước, xuất độ phủ trong tiến trình riêng.
  - N015 / N020 / N030 / N050 / N100 mỗi ca một phiên.
  - Bỏ cổng 8080 cố định; tách 6 loại phán quyết.
- **Dữ liệu đo A–E:** đúng số lượng, phòng chat tạo trước tin nhắn, dùng phông hệ thống.
- **Dự báo:** 14 tình huống, thêm T14 có điều tiết.
- **Windows:** 8 tệp BAT, khóa DPAPI, báo cáo tiếng Việt, khôi phục thử ngoại tuyến.

## 2. Nguyên nhân

Chi tiết từng lỗi ở `DOC-TRUOC-GD2.3.4.2.md` và `BACKUP-RESTORE-REPORT.md` §1.

## 3. Kết quả đã chạy thật

| Bộ | Kết quả |
|---|---|
| Bản xem trước (Chrome) | Đạt hết: flows2342 8/8, flows2341 11/11, flows234 9/9, flows233 8/8, search231 12/12, rules_matrix 360/360, t4 16/16 |
| Đo tải | 36 lần, 0 lỗi JS |

## 4. Kết quả mô phỏng

| Bộ | Kết quả |
|---|---|
| Sao lưu | 28 + 47 + 27 + kb200 35 |
| Đối soát chuyển đổi D07 | 38 |
| Danh mục | 4 |
| Chia nhóm Rules (ngoại tuyến) | 1.044 ca / 26 nhóm |

## 5. Chưa kiểm thử

- Trên Emulator: 1.044 ca, M1–M4 ×10, M4 trình duyệt, diễn tập R0–R5 + R9, kb200.
- Staging thật và Console.
- BAT trên Windows thật.
- macOS.

## 6–7. Lỗi P0

- P0-01, P0-02: không tái phát.
- P0-03: đạt trong mô phỏng.
- P0-04, P0-05, P0-06: đã sửa, đạt trong mô phỏng, và đối chứng thư viện 2.3.4.1 tái hiện được lỗi gốc.
- P0-07: đã sửa mã nhưng **chưa có bằng chứng Emulator**.

## 8–10. Tài nguyên

Xem `FREE-TIER-7-USERS.md`.

- Quy mô A: chạy miễn phí được.
- Quy mô B: được, nếu giữ chế độ tiết kiệm và tách ngày sao lưu / đối soát.
- Quy mô C: ngưỡng phải hành động.
- Quy mô D: cần tối ưu kiến trúc.
- Quy mô E: vượt Spark ở ngày căng tải dù đã điều tiết.

## 11. Chuyển sang GĐ 2.3.5 chưa?

Chưa. Cần kết quả Emulator theo `staging/STAGING-PLAN.md` (mục 2.3.4.2, bước 1–3).

## 12. Rủi ro

| Mức | Rủi ro |
|---|---|
| P0 | Diễn tập R0–R5 + R9 chưa có bằng chứng sau khi sửa |
| P1 | 1.044 ca Rules chưa chạy lại với bộ chạy mới |
| P1 | Rules `meta/setup` và `state` chưa có trong Git |
| P1 | Chi phí đăng nhập tăng theo số công trình đang mở (giới hạn quy mô C trở lên) |
| P1 | Chi phí quét cấu trúc ≈ 2 lượt / tài liệu |
| P1 | Auth và tệp Drive không nằm trong bản sao lưu |
| P2 | BAT chưa chạy trên Windows thật |
| P2 | Mất cụm mật khẩu thì không mở được bản sao mã hóa |
| P2 | Nhóm con mới chỉ được phát hiện ở lần quét kế tiếp |
