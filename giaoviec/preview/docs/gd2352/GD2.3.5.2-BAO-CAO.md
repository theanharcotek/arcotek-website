# BÁO CÁO GĐ 2.3.5.2 – Sửa lỗi, hoàn thiện, chuẩn bị nghiệm thu

**Kết luận: NO-GO cho dữ liệu thật. Chưa đủ điều kiện Staging.**

Mọi lỗi QA báo đã được tái hiện và sửa trong mã, và đạt trên mô phỏng. Bằng chứng Firestore Emulator thì chưa có: máy của Claude không tải được Emulator (storage.googleapis.com trả 403).

- Nhánh `gd-2352` (xem COMMIT.txt). Chưa merge, chưa triển khai, không bật billing.
- Không đụng database, Rules, Apps Script, Drive hay Staging thật. Chỉ dùng dữ liệu giả.

## 1. So sánh 2.3.5.1 và 2.3.5.2
| Hạng mục | 2.3.5.1 (QA độc lập) | 2.3.5.2 (Claude) |
|---|---|---|
| Chuyển đổi dữ liệu hỗn hợp | **FAIL P0**: mất hồ sơ `existing`, đối soát vẫn báo sạch | đã sửa (hợp nhất theo khóa, tiền điều kiện, nhật ký, đối soát độc lập); MIX 18/18 MÔ PHỎNG; Emulator chưa chạy |
| Đối soát | chỉ kiểm tiền đã chuyển và vùng chung | độc lập: số lượng, tập ID, nội dung, trường lồng, mảng, liên kết, đích có trước, quyền; FAIL có đường dẫn + mã 11 + chặn mở tài khoản |
| 25 giá trị chưa có nơi nhận | chỉ nằm trong báo cáo mã hóa, không quy trình | phân loại A–G; đề xuất → BGĐ duyệt → áp dụng; nhật ký; dữ liệu giả 25/25 xử lý, còn 0 |
| Đối soát nghiệp vụ | 11 nhóm tài liệu | + 20 chỉ tiêu từng dòng, VND chính xác, phát hiện sai lệch bù trừ |
| E1 Rules | 1.061/1.070 (8 TCH-R + 1 TCH-W4 lỗi) | đã sửa trong mã + 3 ca đối chứng riêng; **chưa chạy Emulator** |
| Cảnh báo 1.000 biểu thức | có (E3, W4) | quy tắc được tách; bộ phân loại bắt buộc; **chưa xác nhận** |
| E5 | bộ chạy chấp nhận nhầm lần 1 mã 3 | kiểm riêng 0 rồi 3; MÔ PHỎNG đạt |
| E3 | biên bản bị ghi đè | biên bản riêng từng pha, đích phải trống |
| Bộ chạy tự kiểm | không có | 13/13 |
| Mất khóa / mất máy + khóa | chưa có | két khóa dự phòng, tách 2 phần; KH 8/8 |
| Miễn phí 1 năm (B) | KHÔNG ĐẠT (xác minh toàn bộ) | có điều kiện (gia tăng + vòng xoay; đóng băng) |
| Thời gian khôi phục theo quy mô | 1 con số | bảng 4 quy mô × bản mới / cũ |

## 2. Trả lời 10 câu hỏi
1. **Lỗi mất liên kết hồ sơ đã được khắc phục hoàn toàn chưa?**
   Trong mã: có. Bản cũ tái hiện đúng lỗi của QA; bản mới giữ đủ `existing` và `legacy`. Đạt 18 ca MIX trên mô phỏng, kể cả ghi đồng thời, mất mạng, chạy lại, cố tình xóa hoặc sửa để đối soát phải FAIL.
   Chưa có bằng chứng Emulator nên **chưa tuyên bố hoàn toàn**. Lệnh `node tai-chinh/mix-tests.mjs --emulator` là đủ để xác nhận.
2. **Toàn bộ chứng từ tài chính đã có trước có được giữ nguyên không?**
   Có, trên mọi ca thử. Hồ sơ đích có trước không bị sửa, không bị xóa, không trùng. Khác nội dung thì không ghi mà dừng với mã 10. Kiểm kê trước và sau từng ca ghi trong `mix.json`.
3. **Bao nhiêu trong 25 giá trị đã được xử lý? Còn bao nhiêu?**
   Dữ liệu giả: 25/25 (18 tính lại từ phiếu nhận, 7 lưu trữ), có phê duyệt, còn **0**. Dữ liệu thật: **chưa xử lý giá trị nào**, vì chưa quét production và chưa có người duyệt được chỉ định.
4. **Đã sửa toàn bộ 9 ca lỗi chưa?**
   Đã sửa nguyên nhân: 8 ca TCH-R do bộ thử sao lưu bỏ sót collection con; TCH-W4 do thiếu `project`. Kết quả 1.070/1.070 thì **chưa chạy được**.
5. **Phần nào phục hồi được, phần nào chưa?**
   Xem FULL-DISASTER-RECOVERY.md. Phục hồi được: Firestore, tài khoản (không kèm mật khẩu), tệp đã sao lưu, bản sao cũ có tiền trong vùng chung. Không phục hồi được: giao dịch sau mốc; bản gốc Google Docs (chỉ có bản xuất); dữ liệu khi mất cả khóa lẫn tệp dự phòng.
   Chưa kiểm thật: Drive, Apps Script, Windows, Staging.
6. **Thời gian phục hồi theo quy mô?**
   Tính theo ngày hạn mức Spark, không tính thời gian thao tác tay: 14.631 tài liệu mất 1–2 ngày; 25.000 mất 2 ngày; 50.000 mất 3–4 ngày; 75.720 mất 5–7 ngày. Mức 262 tài liệu (khoảng 2–3 phút trên Emulator) không dùng để cam kết.
7. **7 nhân sự có duy trì miễn phí được không?**
   - Hiện tại: **có** (dự báo, dự phòng ≥ 49%).
   - 1 năm: **có điều kiện**. Cần hoàn thiện "vá chuỗi" hoặc đóng băng khoảng 50% công trình đã xong.
   - 3 năm: **không**, nếu giữ nguyên toàn bộ dữ liệu trong Firestore. Đóng băng 70% → có điều kiện.
   Đây là số dự báo, cần đo Console trong thí điểm.
8. **Số lỗi còn lại**
   - P0: **0 mở trong mã**; chờ bằng chứng Emulator.
   - P1: **1** – giới hạn 1.000 biểu thức, chưa xác nhận đã hết.
   - P2: **4** – vá chuỗi chưa làm; xác minh gia tăng chưa gắn vào lịch Backup Manager; BAT chưa chạy Windows thật; chưa có ca kiểm quyền tài chính riêng cho tìm kiếm / Dashboard trên Emulator.
   - P3: **3** – tên tệp hồ sơ có thể chứa số tiền (chưa che); bản gốc Google Docs; lưu trữ đóng băng chưa có giao diện.
9. **Đủ điều kiện Staging chưa?** **Chưa.** Cần `ket-qua-tong-hop.json` đạt trên Emulator (E1 1.070/1.070 + 3, E2, E3 ×2, E4, E5, KB200, MIX, LEGACY), 0 cảnh báo giới hạn biểu thức ở ca bị từ chối, và 0 P1.
10. **Chủ doanh nghiệp cần cung cấp / phê duyệt gì?**
    - (a) Chạy gói trên máy có Java, hoặc cho phép `storage.googleapis.com` trong claude.ai → Settings → Capabilities để Claude tự chạy Emulator.
    - (b) Duyệt quét production **chỉ đọc**.
    - (c) Chỉ định BGĐ duyệt và người đề xuất giá trị tài chính.
    - (d) Tạo và cất khóa dự phòng (2 phần, 2 nơi).
    - (e) Quyết định chính sách lưu trữ dài hạn (SharePoint M365 + ổ ngoại tuyến).
    - (f) Sau khi Emulator đạt: duyệt tạo Staging Spark và thí điểm 7 ngày.

## 3. Kết quả theo nhóm nghiệm thu
Xem TEST-CHECKLIST.md.
- PASS MÔ PHỎNG: MIX 18, FIN 14, NV 6, QUYỀN 8, KHÓA 8, XM 7, LƯU TRỮ 6, RUNNER 13, DR 22 + 32, KB200 37, REGRESSION 35 bộ.
- PASS MÔ PHỎNG (Auth Emulator thật): LEGACY 18, E5.
- CHƯA KIỂM THỬ: E1–E5 và KB200 trên Emulator; Windows, Drive, Staging thật.

Không có FAIL đã biết trong những gì đã chạy.
