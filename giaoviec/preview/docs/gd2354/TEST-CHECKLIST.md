# Checklist GĐ 2.3.5.4

## Đã chạy – PASS MÔ PHỎNG

| | Hạng mục | Kết quả |
|---|---|---|
| [x] | P1: tái hiện R01 u1/u7, nhận hàng (TC đọc công trình), QLCT giao việc | bản mới = baseline 2352; bản 2353 lệch (`tai-hien-p1`) |
| [x] | Vi phân 4 bộ Rules ↔ baseline 2352 | 0 khác quyết định, 0 lỗi kiểu, 0 vượt 1.000 (64.594 yêu cầu mỗi bộ; lần rộng 90.266) |
| [x] | Lỗi đánh giá ở bản mới (set() bị từ chối, có đánh giá update với `resource` null) | 0/37.935 (bản 2352: 11.746) |
| [x] | Đột biến độc lập | 8/8 bị phát hiện |
| [x] | Tạo việc ba ngôi: đơn từ (allocOk) / việc thường; nội bộ / có công trình; giữ mọi điều kiện | có |
| [x] | TCH-CP-E3c dùng `db` chung; TCH-CP-W4 giữ kỳ vọng QUYEN | có |
| [x] | Sinh lại 4 bộ Rules; SHA trong `cau-hinh-sha.tsv` của mỗi lần chạy | có |
| [x] | Tự kiểm bộ chạy E1 (chia 4 nhóm, thiếu nhóm, trùng ca, lỗi đánh giá chưa giải thích, đảo thứ tự) | 18/18 |
| [x] | Ngân sách ghi khi khôi phục (NS-01..09) | 9/9 |
| [x] | Vá chuỗi (VC-01..05, gồm 75.720 tài liệu qua 6 ngày) | 5/5 |
| [x] | Bằng chứng 6/6 · diễn tập 3/3 · full-DR 22/22 · Drive 6/6 (MTD-06 mới) · khóa 8/8 | đạt |
| [x] | Hồi quy cũ | toàn bộ mã 0 (xem TOM-TAT) |

## Chưa đạt / cảnh báo
- [ ] `rules-cost`, mô hình tĩnh xấu nhất: 2 cặp > 1.000. Cần Emulator xác nhận.

## CHƯA KIỂM THỬ (cần Emulator)
- [ ] E1 1.073 + 21 = 1.094 ca
- [ ] CHINH-THUC (độ phủ), Q1-R, bảo trì, chốt sổ
- [ ] LAP M1–M4 mười vòng, N100 100 dòng
- [ ] E2, E3 ×2 (264 tài liệu / 9 tài khoản / 19 tệp / 40 vị trí ánh xạ), E4, E5
- [ ] MIX, LEGACY, KB200, BANG-CHUNG trên Emulator
- [ ] Số đo hạn mức thật trên Firebase Console
