# Dự báo hạn mức GĐ 2.3.5.3 – 7 nhân sự, Firebase Spark (DỰ BÁO – không phải số đo Console, không cam kết 0 đồng)

Hạn mức miễn phí (kiểm 01/01/2027): 50.000 đọc · 20.000 ghi · 20.000 xóa / ngày hạn mức (đặt lại 15:00 VN), 1 GiB lưu trữ, 10 GiB truyền ra / tháng.
Mục tiêu: ngày thường < 25.000 đọc, cao điểm < 35.000, luôn giữ ≥ 30% dự phòng đọc.

## Giả định tăng trưởng (ghi rõ)
- Hiện tại: 14.631 tài liệu (quy mô A).
- Ổn định: +61.089 tài liệu / năm (≈ 35 công trình, 2.500 việc, 2.500 chứng từ, 15.000 tin nhắn / năm cho 7 người) → 1 năm 75.720, 3 năm 197.898, 5 năm 320.076.
- Tăng mạnh: năm 1 như trên, từ năm 2 +101.903 / năm (đạt quy mô C sau 3 năm) → 3 năm 279.526, 5 năm 483.332.
- Dung lượng 2.5 KB / tài liệu kể cả chỉ mục [UT]; truyền ra 1.5 KB / lượt đọc [UT]; xóa 0.3 / người / ngày (+ tombstone); đăng nhập lại 2.5 vòng × 1.073 đọc (2 thiết bị + mất mạng); Rules get()/exists() 10% đọc + 2 / ghi.
- Sao lưu: gia tăng hằng ngày + xác minh gia tăng (phần đổi + count() + lát xoay) – ĐÃ LẬP LỊCH trong việc hang-ngay; chu kỳ toàn bộ theo ngân sách.

## Vận hành thường ngày

| Quy mô | Tài liệu (hoạt động) | Chính sách toàn bộ / xoay | Đọc TB / ngày | Đọc lớn nhất (xấu nhất) | Dự phòng nhỏ nhất | Ghi lớn nhất | Xóa lớn nhất | Truyền ra / tháng | Dung lượng | Kiểm chứng đầy đủ sau | Kết luận |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|---|---|
| Hiện tại | 14.631 | 7 ngày / 14 đêm | 17.189 | 25.499 | 49% | 772 | 4 | 0.89 GiB | 0.03 GiB | ≤ 20 ngày | ĐẠT |
| 1 năm (ổn định) | 75.720 | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 0.18 GiB | ≤ 22 ngày | CÓ ĐIỀU KIỆN (cần vá chuỗi) |
| 3 năm (ổn định) | 197.898 | lần đầu + vá chuỗi / 30 đêm | 24.741 | 38.608 | 23% | 772 | 4 | 1.26 GiB | 0.47 GiB | không xong | KHÔNG ĐẠT |
| 3 năm (ổn định) + đóng băng | 197.898 (75.720) | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 0.47 GiB | ≤ 22 ngày | CÓ ĐIỀU KIỆN (cần vá chuỗi) |
| 3 năm (ổn định) + đóng băng & gỡ khỏi Firestore | 197.898 (75.720) | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 0.18 GiB | ≤ 22 ngày | CÓ ĐIỀU KIỆN (cần vá chuỗi) |
| 5 năm (ổn định) | 320.076 | lần đầu + vá chuỗi / 30 đêm | 29.922 | 49.356 | 1% | 772 | 4 | 1.55 GiB | 0.76 GiB | không xong | KHÔNG ĐẠT |
| 5 năm (ổn định) + đóng băng | 320.076 (75.720) | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 0.76 GiB | ≤ 22 ngày | CÓ ĐIỀU KIỆN (dung lượng > 70%) |
| 5 năm (ổn định) + đóng băng & gỡ khỏi Firestore | 320.076 (75.720) | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 0.18 GiB | ≤ 22 ngày | CÓ ĐIỀU KIỆN (cần vá chuỗi) |
| 3 năm (tăng mạnh) | 279.526 | lần đầu + vá chuỗi / 30 đêm | 28.189 | 45.788 | 8% | 772 | 4 | 1.45 GiB | 0.67 GiB | không xong | KHÔNG ĐẠT |
| 3 năm (tăng mạnh) + đóng băng | 279.526 (75.720) | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 0.67 GiB | ≤ 22 ngày | CÓ ĐIỀU KIỆN (cần vá chuỗi) |
| 3 năm (tăng mạnh) + đóng băng & gỡ khỏi Firestore | 279.526 (75.720) | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 0.18 GiB | ≤ 22 ngày | CÓ ĐIỀU KIỆN (cần vá chuỗi) |
| 5 năm (tăng mạnh) | 483.332 | lần đầu + vá chuỗi / 30 đêm | 37.717 | 63.717 | -27% | 772 | 4 | 2 GiB | 1.15 GiB | không xong | KHÔNG ĐẠT (vượt 1 GiB lưu trữ) |
| 5 năm (tăng mạnh) + đóng băng | 483.332 (75.720) | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 1.15 GiB | ≤ 22 ngày | KHÔNG ĐẠT (vượt 1 GiB lưu trữ) |
| 5 năm (tăng mạnh) + đóng băng & gỡ khỏi Firestore | 483.332 (75.720) | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 0.18 GiB | ≤ 22 ngày | CÓ ĐIỀU KIỆN (cần vá chuỗi) |

(+ đóng băng = lưu trữ công trình đã hoàn thành ra kho mã hóa, giữ dữ liệu HOẠT ĐỘNG ≤ 75.720 tài liệu [UT]; dung lượng vẫn tính TOÀN BỘ nếu chưa gỡ khỏi Firestore. "& gỡ khỏi Firestore" = gỡ phần đã đóng băng SAU khi gói khớp 100% và chủ doanh nghiệp duyệt – Claude không tự gỡ / xóa dữ liệu thật.)

## Ngày khôi phục (chia lô theo hạn mức còn lại, checkpoint, không ghi đè giao dịch sau mốc)

| Tài liệu | Bản sao | Ghi | Đọc | Xóa | Số ngày hạn mức | Kể cả kiểm kê cây | Lô theo ngày (ghi / đọc) |
|---:|---|---:|---:|---:|---:|---:|---|
| 14.631 | mới | 15.799 | 21.219 | 0 | 1 | 2 | N1: 15.799/21.219 |
| 14.631 | cũ (chuyển đổi + xác minh bằng chứng) | 18.959 | 40.590 | 0 | 1 | 2 | N1: 18.959/40.590 |
| 25.000 | mới | 26.686 | 35.736 | 0 | 2 | 2 | N1: 19.000/35.736 · N2: 7.686/0 |
| 25.000 | cũ (chuyển đổi + xác minh bằng chứng) | 32.086 | 68.836 | 0 | 2 | 3 | N1: 19.000/47.000 · N2: 13.086/21.836 |
| 50.000 | mới | 52.936 | 70.736 | 0 | 3 | 4 | N1: 19.000/47.000 · N2: 19.000/23.736 · N3: 14.936/0 |
| 50.000 | cũ (chuyển đổi + xác minh bằng chứng) | 63.736 | 136.936 | 0 | 4 | 6 | N1: 19.000/47.000 · N2: 19.000/47.000 · N3: 19.000/42.936 · N4: 6.736/0 |
| 75.720 | mới | 79.942 | 106.744 | 0 | 5 | 6 | N1: 19.000/47.000 · N2: 19.000/47.000 · N3: 19.000/12.744 · N4: 19.000/0 · N5: 3.942/0 |
| 75.720 | cũ (chuyển đổi + xác minh bằng chứng) | 96.298 | 206.998 | 0 | 6 | 8 | N1: 19.000/47.000 · N2: 19.000/47.000 · N3: 19.000/47.000 · N4: 19.000/47.000 · N5: 19.000/18.998 · N6: 1.298/0 |
| 197.898 | mới | 208.229 | 277.793 | 0 | 11 | 15 | N1: 19.000/47.000 · N2: 19.000/47.000 · N3: 19.000/47.000 · N4: 19.000/47.000 · N5: 19.000/47.000 · N6: 19.000/42.793 · N7: 19.000/0 · N8: 19.000/0 · N9: 19.000/0 · N10: 19.000/0 · N11: 18.229/0 |
| 197.898 | cũ (chuyển đổi + xác minh bằng chứng) | 250.975 | 539.810 | 0 | 14 | 20 | N1: 19.000/47.000 · N2: 19.000/47.000 · N3: 19.000/47.000 · N4: 19.000/47.000 · N5: 19.000/47.000 · N6: 19.000/47.000 · N7: 19.000/47.000 · N8: 19.000/47.000 · N9: 19.000/47.000 · N10: 19.000/47.000 · N11: 19.000/47.000 · N12: 19.000/22.810 · N13: 19.000/0 · N14: 3.975/0 |

Ghi lại sau sự cố: cộng 1 ngày nghiệp vụ nhập lại (giao dịch sau mốc, RPO ≤ 24 giờ). Thời gian thao tác tay (đặt lại mật khẩu, triển khai Rules, Drive, phê duyệt) KHÔNG tính ở đây.

## Kết luận theo mốc thời gian
- Hiện tại: **ĐẠT**.
- 1 năm (ổn định): **CÓ ĐIỀU KIỆN (cần vá chuỗi)**.
- 3 năm (ổn định): **KHÔNG ĐẠT**.
- 3 năm (ổn định) + đóng băng: **CÓ ĐIỀU KIỆN (cần vá chuỗi)**.
- 3 năm (ổn định) + đóng băng & gỡ khỏi Firestore: **CÓ ĐIỀU KIỆN (cần vá chuỗi)**.
- 5 năm (ổn định): **KHÔNG ĐẠT**.
- 5 năm (ổn định) + đóng băng: **CÓ ĐIỀU KIỆN (dung lượng > 70%)**.
- 5 năm (ổn định) + đóng băng & gỡ khỏi Firestore: **CÓ ĐIỀU KIỆN (cần vá chuỗi)**.
- 3 năm (tăng mạnh): **KHÔNG ĐẠT**.
- 3 năm (tăng mạnh) + đóng băng: **CÓ ĐIỀU KIỆN (cần vá chuỗi)**.
- 3 năm (tăng mạnh) + đóng băng & gỡ khỏi Firestore: **CÓ ĐIỀU KIỆN (cần vá chuỗi)**.
- 5 năm (tăng mạnh): **KHÔNG ĐẠT (vượt 1 GiB lưu trữ)**.
- 5 năm (tăng mạnh) + đóng băng: **KHÔNG ĐẠT (vượt 1 GiB lưu trữ)**.
- 5 năm (tăng mạnh) + đóng băng & gỡ khỏi Firestore: **CÓ ĐIỀU KIỆN (cần vá chuỗi)**.
