# Dự báo hạn mức theo ngày hạn mức Pacific – GĐ 2.3.5.1

Spark: 50.000 đọc / 20.000 ghi / 20.000 xóa mỗi **ngày hạn mức** (đặt lại 15:00 giờ VN mùa đông). Mục tiêu: ngày thường **< 25.000**, cao điểm **< 35.000**, cảnh báo 30.000 / 40.000 / 45.000 (60/80/90%), dự phòng khẩn cấp 3.000 không lập lịch.
Nguồn: [TGL] du-bao-2343 (trình duyệt giả lập), [MP] hệ số đo trên Firestore giả lập, [UT] giả định. **Không phải số đo Emulator / Staging / Console.**

Điểm khác 2.3.5: (1) tính theo ngày hạn mức 15:00→15:00 (sao lưu 18:30 thuộc ngày hạn mức HÔM SAU); (2) cộng đọc do Rules get()/exists() (10% đọc + 2/lệnh ghi [UT]) và 1 lượt đăng nhập lại toàn công ty/ngày (1.073 đọc [TGL]);
(3) việc xác minh chạy THEO NGÂN SÁCH mỗi đêm, tạm dừng khi chạm trần, chạy tiếp đêm sau (đã có trong mã: kiemNhom / quetCauTruc / chu kỳ lưu tiến độ); (4) kiểm kê cây bắt đầu ngay sau chu kỳ toàn bộ tối thứ Bảy và trải qua các đêm.

| Quy mô | Tài liệu | CN làm việc | Cao điểm | Ngày lớn nhất | Ngày thường lớn nhất | TB ngày thường | Kiểm theo nhóm xong mỗi | Kiểm kê cây xong mỗi | Đạt trần đọc | Đạt xác minh (nhóm ≤ 7 ngày, cây ≤ 14 ngày) |
|---|---:|---|---|---:|---:|---:|---|---|---|---|
| A | 14.631 | không (30%) | – | 23.000 | 23.000 | 22.289 | ≤ 5 ngày | ≤ 7 ngày | ĐẠT | ĐẠT |
| A | 14.631 | không (30%) | T4, T5 | 33.000 | 33.000 | 25.402 | ≤ 5 ngày | ≤ 7 ngày | ĐẠT | ĐẠT |
| A | 14.631 | có | – | 23.000 | 23.000 | 21.869 | ≤ 5 ngày | ≤ 7 ngày | ĐẠT | ĐẠT |
| A | 14.631 | có | T4, T5 | 33.000 | 33.000 | 25.979 | ≤ 6 ngày | ≤ 7 ngày | ĐẠT | ĐẠT |
| B | 75.720 | không (30%) | – | 23.000 | 23.000 | 23.000 | không xong | không xong | ĐẠT | KHÔNG |
| B | 75.720 | không (30%) | T4, T5 | 33.000 | 33.000 | 29.000 | không xong | không xong | ĐẠT | KHÔNG |
| B | 75.720 | có | – | 23.000 | 23.000 | 23.000 | không xong | không xong | ĐẠT | KHÔNG |
| B | 75.720 | có | T4, T5 | 33.000 | 33.000 | 27.286 | không xong | không xong | ĐẠT | KHÔNG |
| C | 279.525 | không (30%) | – | 29.655 | 29.655 | 28.324 | không xong | không xong | KHÔNG | KHÔNG |
| C | 279.525 | không (30%) | T4, T5 | 44.178 | 44.178 | 34.133 | không xong | không xong | KHÔNG | KHÔNG |
| C | 279.525 | có | – | 29.655 | 29.655 | 28.208 | không xong | không xong | KHÔNG | KHÔNG |
| C | 279.525 | có | T4, T5 | 44.178 | 44.178 | 32.357 | không xong | không xong | KHÔNG | KHÔNG |

## Lịch chi tiết quy mô A – Chủ nhật làm việc như ngày thường (tuần 2)

| Ngày hạn mức | Nghiệp vụ | Rules | Đăng nhập lại | Gia tăng | Toàn bộ | Kiểm nhóm | Kiểm kê cây | Tổng | Trần |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| T2 | 10.783 | 1.850 | 1.073 | 538 | 4.294 | 0 | 4.462 | **23.000** | < 25.000 |
| T3 | 10.783 | 1.850 | 1.073 | 538 | 0 | 0 | 8.756 | **23.000** | < 25.000 |
| T4 | 10.783 | 1.850 | 1.073 | 538 | 0 | 0 | 8.756 | **23.000** | < 25.000 |
| T5 | 10.783 | 1.850 | 1.073 | 538 | 0 | 0 | 7.288 | **21.532** | < 25.000 |
| T6 | 10.783 | 1.850 | 1.073 | 538 | 0 | 8.756 | 0 | **23.000** | < 25.000 |
| T7 | 6.740 | 1.446 | 1.073 | 538 | 0 | 6.753 | 0 | **16.550** | < 25.000 |
| CN | 9.435 | 1.716 | 1.073 | 0 | 10.776 | 0 | 0 | **23.000** | < 25.000 |

## Kết luận trung thực

- **Quy mô A**: mọi ngày hạn mức dưới trần (ngày thường < 25.000, kể cả khi Chủ nhật làm việc bình thường: ngày lớn nhất 23.000). Đổi lại, **kiểm theo nhóm không còn xong mỗi đêm**: xong sau ≤ 5 ngày; kiểm kê cây (đầy đủ, gồm cha ảo) xong ≤ 7 ngày. Không hứa "xác minh toàn cây trong 24 giờ".
- Sao lưu dữ liệu (gia tăng) vẫn **mỗi đêm** (RPO dữ liệu ≤ 24 giờ); cái giãn ra là **thời điểm đã xác minh**. Khi hết ngân sách đêm: ghi "lần xác minh gần nhất" + "chạy tiếp lúc" vào lịch sử (giao diện Backup Manager hiển thị).
- **Quy mô B (≈ 1 năm)**: trần đọc giữ được, nhưng **xác minh không bao giờ xong** (kiểm theo nhóm cần 80.263 đọc, kiểm kê cây 151.440 – lớn hơn phần còn lại mỗi đêm). Sao lưu dữ liệu vẫn chạy; thời điểm đã xác minh trôi mãi → KHÔNG ĐẠT yêu cầu xác minh.
- **Quy mô C (≈ 3 năm)**: riêng nghiệp vụ đã 25.282 đọc/ngày [TGL] (danh sách lớn) → cộng Rules + đăng nhập lại đã vượt 25.000 trước khi sao lưu → KHÔNG ĐẠT trần đọc. Nguyên nhân: màn hình danh sách đọc theo số tài liệu tích lũy.
- Giới hạn chung B/C: xác minh đọc lại mọi tài liệu. Cách miễn phí: tách dữ liệu đã chốt sổ sang lưu trữ đóng băng (xác minh bằng SHA tệp, không đọc lại Firestore) – **cần chủ doanh nghiệp duyệt chuyển đổi**; hoặc giãn chu kỳ xác minh. Chỉ đề xuất trả phí khi cả hai cách không đạt.
- Dự phòng khẩn cấp 3.000 đọc luôn còn trong mọi ngày mô phỏng: có (A).
