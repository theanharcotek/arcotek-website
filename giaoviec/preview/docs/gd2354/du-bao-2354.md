# Dự báo hạn mức GĐ 2.3.5.4 – 7 nhân sự, Firebase Spark (DỰ BÁO – không phải số đo Console, không cam kết 0 đồng)

Hạn mức miễn phí (kiểm 01/01/2027): 50.000 đọc · 20.000 ghi · 20.000 xóa / ngày hạn mức (đặt lại 15:00 VN), 1 GiB lưu trữ, 10 GiB truyền ra / tháng.
KHÔNG cam kết 0 đồng: mọi số dưới đây là DỰ BÁO / MÔ PHỎNG; chỉ số đo Firebase Console › Usage trên project thật (chưa có) mới là căn cứ. Thay đổi tính phí cần phê duyệt riêng.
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
| 1 năm (ổn định) | 75.720 | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 0.18 GiB | ≤ 22 ngày | CÓ ĐIỀU KIỆN (vá chuỗi: đã có mã + mô phỏng 75.720 tài liệu, chưa đo trên project thật) |
| 3 năm (ổn định) | 197.898 | lần đầu + vá chuỗi / 30 đêm | 24.741 | 38.608 | 23% | 772 | 4 | 1.26 GiB | 0.47 GiB | không xong | KHÔNG ĐẠT |
| 3 năm (ổn định) + đóng băng | 197.898 (75.720) | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 0.47 GiB | ≤ 22 ngày | CÓ ĐIỀU KIỆN (vá chuỗi: đã có mã + mô phỏng 75.720 tài liệu, chưa đo trên project thật) |
| 3 năm (ổn định) + đóng băng & gỡ khỏi Firestore | 197.898 (75.720) | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 0.18 GiB | ≤ 22 ngày | CÓ ĐIỀU KIỆN (vá chuỗi: đã có mã + mô phỏng 75.720 tài liệu, chưa đo trên project thật) |
| 5 năm (ổn định) | 320.076 | lần đầu + vá chuỗi / 30 đêm | 29.922 | 49.356 | 1% | 772 | 4 | 1.55 GiB | 0.76 GiB | không xong | KHÔNG ĐẠT |
| 5 năm (ổn định) + đóng băng | 320.076 (75.720) | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 0.76 GiB | ≤ 22 ngày | CÓ ĐIỀU KIỆN (dung lượng > 70%) |
| 5 năm (ổn định) + đóng băng & gỡ khỏi Firestore | 320.076 (75.720) | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 0.18 GiB | ≤ 22 ngày | CÓ ĐIỀU KIỆN (vá chuỗi: đã có mã + mô phỏng 75.720 tài liệu, chưa đo trên project thật) |
| 3 năm (tăng mạnh) | 279.526 | lần đầu + vá chuỗi / 30 đêm | 28.189 | 45.788 | 8% | 772 | 4 | 1.45 GiB | 0.67 GiB | không xong | KHÔNG ĐẠT |
| 3 năm (tăng mạnh) + đóng băng | 279.526 (75.720) | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 0.67 GiB | ≤ 22 ngày | CÓ ĐIỀU KIỆN (vá chuỗi: đã có mã + mô phỏng 75.720 tài liệu, chưa đo trên project thật) |
| 3 năm (tăng mạnh) + đóng băng & gỡ khỏi Firestore | 279.526 (75.720) | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 0.18 GiB | ≤ 22 ngày | CÓ ĐIỀU KIỆN (vá chuỗi: đã có mã + mô phỏng 75.720 tài liệu, chưa đo trên project thật) |
| 5 năm (tăng mạnh) | 483.332 | lần đầu + vá chuỗi / 30 đêm | 37.717 | 63.717 | -27% | 772 | 4 | 2 GiB | 1.15 GiB | không xong | KHÔNG ĐẠT (vượt 1 GiB lưu trữ) |
| 5 năm (tăng mạnh) + đóng băng | 483.332 (75.720) | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 1.15 GiB | ≤ 22 ngày | KHÔNG ĐẠT (vượt 1 GiB lưu trữ) |
| 5 năm (tăng mạnh) + đóng băng & gỡ khỏi Firestore | 483.332 (75.720) | lần đầu + vá chuỗi / 21 đêm | 20.440 | 33.000 | 34% | 772 | 4 | 1.07 GiB | 0.18 GiB | ≤ 22 ngày | CÓ ĐIỀU KIỆN (vá chuỗi: đã có mã + mô phỏng 75.720 tài liệu, chưa đo trên project thật) |

(+ đóng băng = lưu trữ công trình đã hoàn thành ra kho mã hóa, giữ dữ liệu HOẠT ĐỘNG ≤ 75.720 tài liệu [UT]; dung lượng vẫn tính TOÀN BỘ nếu chưa gỡ khỏi Firestore. "& gỡ khỏi Firestore" = gỡ phần đã đóng băng SAU khi gói khớp 100% và chủ doanh nghiệp duyệt – Claude không tự gỡ / xóa dữ liệu thật.)

## Ngày khôi phục (chia lô theo hạn mức còn lại, checkpoint, không ghi đè giao dịch sau mốc)

| Tài liệu | Bản sao | Ghi | Đọc | Xóa | Số ngày hạn mức | Thời gian ngừng dự kiến | Lô theo ngày (ghi / đọc) |
|---:|---|---:|---:|---:|---:|---|---|
| 14.631 | mới / vá chuỗi | 15.053 | 14.749 | 1 | 1 | 1 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] | N1: 15.053/14.749 |
| 14.631 | cũ (chuyển đổi + xác minh bằng chứng) | 18.216 | 34.123 | 1 | 2 | 2 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] | N1: 17.234/44 · N2: 982/34.079 |
| 25.000 | mới / vá chuỗi | 25.448 | 25.144 | 1 | 2 | 2 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] | N1: 17.234/44 · N2: 8.214/25.100 |
| 25.000 | cũ (chuyển đổi + xác minh bằng chứng) | 30.851 | 58.247 | 1 | 3 | 3 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] | N1: 17.234/44 · N2: 13.614/45.000 · N3: 3/13.203 |
| 50.000 | mới / vá chuỗi | 50.510 | 50.246 | 1 | 4 | 4 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] | N1: 17.234/44 · N2: 18.000/45 · N3: 15.273/45.000 · N4: 3/5.157 |
| 50.000 | cũ (chuyển đổi + xác minh bằng chứng) | 61.316 | 116.452 | 1 | 6 | 6 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] | N1: 17.234/44 · N2: 18.000/45 · N3: 18.000/45 · N4: 8.076/45.000 · N5: 3/45.000 · N6: 3/26.318 |
| 75.720 | mới / vá chuỗi | 76.293 | 76.029 | 1 | 6 | 6 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] | N1: 17.234/44 · N2: 18.000/45 · N3: 18.000/45 · N4: 18.000/45 · N5: 5.056/45.000 · N6: 3/30.850 |
| 75.720 | cũ (chuyển đổi + xác minh bằng chứng) | 92.658 | 176.292 | 1 | 9 | 9 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] | N1: 17.234/44 · N2: 18.000/45 · N3: 18.000/45 · N4: 18.000/45 · N5: 18.000/45 · N6: 3.415/45.000 · N7: 3/45.000 · N8: 3/45.000 · N9: 3/41.068 |
| 197.898 | mới / vá chuỗi | 198.772 | 198.628 | 1 | 16 | 16 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] | N1: 17.234/44 · N2: 18.000/45 · N3: 18.000/45 · N4: 18.000/45 · N5: 18.000/45 · N6: 18.000/45 · N7: 18.000/45 · N8: 18.000/45 · N9: 18.000/45 · N10: 18.000/45 · N11: 18.000/45 · N12: 1.526/45.000 · N13: 3/45.000 · N14: 3/45.000 · N15: 3/45.000 · N16: 3/18.134 |
| 197.898 | cũ (chuyển đổi + xác minh bằng chứng) | 241.542 | 460.669 | 1 | 24 | 24 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] | N1: 17.234/44 · N2: 18.000/45 · N3: 18.000/45 · N4: 18.000/45 · N5: 18.000/45 · N6: 18.000/45 · N7: 18.000/45 · N8: 18.000/45 · N9: 18.000/45 · N10: 18.000/45 · N11: 18.000/45 · N12: 18.000/45 · N13: 18.000/45 · N14: 8.278/45.000 · N15: 3/45.000 · N16: 3/45.000 · N17: 3/45.000 · N18: 3/45.000 · N19: 3/45.000 · N20: 3/45.000 · N21: 3/45.000 · N22: 3/45.000 · N23: 3/45.000 · N24: 3/10.085 |

Đối chiếu MÔ PHỎNG (va-chuoi-tests VC-05, Firestore giả lập, cùng mã restoreRun + ngân sách thật): PASS mô phỏng – gộp 22 bản → 1 (75.720 tài liệu, 2935 ms, 0 lượt đọc) · khôi phục 6 ngày hạn mức: N1: ghi 18000/đọc 42 (tạm dừng) · N2: ghi 18000/đọc 42 (tạm dừng) · N3: ghi 18000/đọc 42 (tạm dừng) · N4: ghi 18000/đọc 42 (tạm dừng) · N5: ghi 3899/đọc 45000 (tạm dừng) · N6: ghi 1/đọc 30812 · đích đủ 75.720 tài liệu, đối soát 0 sai lệch

Ghi lại sau sự cố: cộng 1 ngày nghiệp vụ nhập lại (giao dịch sau mốc, RPO ≤ 24 giờ). Thời gian thao tác tay (đặt lại mật khẩu, triển khai Rules, Drive, phê duyệt) KHÔNG tính ở đây.

## Điểm khôi phục đã xác minh (RPO) và thời gian ngừng (RTO) – DỰ BÁO

| Quy mô | Điểm khôi phục mới nhất | Xác minh hằng ngày | Kiểm kê cây đầy đủ (xoay) | Nền chuỗi | Ngày hạn mức khôi phục (bản mới) | RTO dự kiến |
|---|---|---|---|---|---:|---|
| Hiện tại | ≤ 24 giờ (gia tăng đêm) | VERIFIED_NHOM (count() theo nhóm + phần đổi) | sau ≤ 14 đêm | toàn bộ mỗi 7 ngày | 1 | 1 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] |
| 1 năm (ổn định) | ≤ 24 giờ (gia tăng đêm) | VERIFIED_NHOM (count() theo nhóm + phần đổi) | sau ≤ 21 đêm | toàn bộ 1 lần + VÁ CHUỖI định kỳ (0 lượt đọc) | 6 | 6 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] |
| 3 năm (ổn định) | ≤ 24 giờ (gia tăng đêm) | VERIFIED_NHOM (count() theo nhóm + phần đổi) | sau ≤ 30 đêm | toàn bộ 1 lần + VÁ CHUỖI định kỳ (0 lượt đọc) | 16 | 16 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] |
| 3 năm (ổn định) + đóng băng | ≤ 24 giờ (gia tăng đêm) | VERIFIED_NHOM (count() theo nhóm + phần đổi) | sau ≤ 21 đêm | toàn bộ 1 lần + VÁ CHUỖI định kỳ (0 lượt đọc) | 6 | 6 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] |
| 3 năm (ổn định) + đóng băng & gỡ khỏi Firestore | ≤ 24 giờ (gia tăng đêm) | VERIFIED_NHOM (count() theo nhóm + phần đổi) | sau ≤ 21 đêm | toàn bộ 1 lần + VÁ CHUỖI định kỳ (0 lượt đọc) | 6 | 6 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] |
| 5 năm (ổn định) | ≤ 24 giờ (gia tăng đêm) | VERIFIED_NHOM (count() theo nhóm + phần đổi) | sau ≤ 30 đêm | toàn bộ 1 lần + VÁ CHUỖI định kỳ (0 lượt đọc) | 25 | 25 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] |
| 5 năm (ổn định) + đóng băng | ≤ 24 giờ (gia tăng đêm) | VERIFIED_NHOM (count() theo nhóm + phần đổi) | sau ≤ 21 đêm | toàn bộ 1 lần + VÁ CHUỖI định kỳ (0 lượt đọc) | 6 | 6 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] |
| 5 năm (ổn định) + đóng băng & gỡ khỏi Firestore | ≤ 24 giờ (gia tăng đêm) | VERIFIED_NHOM (count() theo nhóm + phần đổi) | sau ≤ 21 đêm | toàn bộ 1 lần + VÁ CHUỖI định kỳ (0 lượt đọc) | 6 | 6 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] |
| 3 năm (tăng mạnh) | ≤ 24 giờ (gia tăng đêm) | VERIFIED_NHOM (count() theo nhóm + phần đổi) | sau ≤ 30 đêm | toàn bộ 1 lần + VÁ CHUỖI định kỳ (0 lượt đọc) | 22 | 22 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] |
| 3 năm (tăng mạnh) + đóng băng | ≤ 24 giờ (gia tăng đêm) | VERIFIED_NHOM (count() theo nhóm + phần đổi) | sau ≤ 21 đêm | toàn bộ 1 lần + VÁ CHUỖI định kỳ (0 lượt đọc) | 6 | 6 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] |
| 3 năm (tăng mạnh) + đóng băng & gỡ khỏi Firestore | ≤ 24 giờ (gia tăng đêm) | VERIFIED_NHOM (count() theo nhóm + phần đổi) | sau ≤ 21 đêm | toàn bộ 1 lần + VÁ CHUỖI định kỳ (0 lượt đọc) | 6 | 6 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] |
| 5 năm (tăng mạnh) | ≤ 24 giờ (gia tăng đêm) | VERIFIED_NHOM (count() theo nhóm + phần đổi) | sau ≤ 30 đêm | toàn bộ 1 lần + VÁ CHUỖI định kỳ (0 lượt đọc) | 37 | 37 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] |
| 5 năm (tăng mạnh) + đóng băng | ≤ 24 giờ (gia tăng đêm) | VERIFIED_NHOM (count() theo nhóm + phần đổi) | sau ≤ 21 đêm | toàn bộ 1 lần + VÁ CHUỖI định kỳ (0 lượt đọc) | 6 | 6 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] |
| 5 năm (tăng mạnh) + đóng băng & gỡ khỏi Firestore | ≤ 24 giờ (gia tăng đêm) | VERIFIED_NHOM (count() theo nhóm + phần đổi) | sau ≤ 21 đêm | toàn bộ 1 lần + VÁ CHUỖI định kỳ (0 lượt đọc) | 6 | 6 ngày hạn mức + ~4 giờ thao tác tay (Rules, tài khoản, Drive, phê duyệt) [UT] |

Điểm dùng để khôi phục PHẢI là điểm đã xác minh (kiểm kê cây sau mốc hoặc VERIFIED_NHOM, ghi rõ mức); chưa xác minh → từ chối trừ khi --chap-nhan-chua-xac-minh (kết quả ghi rõ không phải bằng chứng). Đích giữ khóa, KHÔNG mở lại cho tới khi ghi đủ + đối soát theo lô xong.

## Kết luận theo mốc thời gian
- Hiện tại: **ĐẠT**.
- 1 năm (ổn định): **CÓ ĐIỀU KIỆN (vá chuỗi: đã có mã + mô phỏng 75.720 tài liệu, chưa đo trên project thật)**.
- 3 năm (ổn định): **KHÔNG ĐẠT**.
- 3 năm (ổn định) + đóng băng: **CÓ ĐIỀU KIỆN (vá chuỗi: đã có mã + mô phỏng 75.720 tài liệu, chưa đo trên project thật)**.
- 3 năm (ổn định) + đóng băng & gỡ khỏi Firestore: **CÓ ĐIỀU KIỆN (vá chuỗi: đã có mã + mô phỏng 75.720 tài liệu, chưa đo trên project thật)**.
- 5 năm (ổn định): **KHÔNG ĐẠT**.
- 5 năm (ổn định) + đóng băng: **CÓ ĐIỀU KIỆN (dung lượng > 70%)**.
- 5 năm (ổn định) + đóng băng & gỡ khỏi Firestore: **CÓ ĐIỀU KIỆN (vá chuỗi: đã có mã + mô phỏng 75.720 tài liệu, chưa đo trên project thật)**.
- 3 năm (tăng mạnh): **KHÔNG ĐẠT**.
- 3 năm (tăng mạnh) + đóng băng: **CÓ ĐIỀU KIỆN (vá chuỗi: đã có mã + mô phỏng 75.720 tài liệu, chưa đo trên project thật)**.
- 3 năm (tăng mạnh) + đóng băng & gỡ khỏi Firestore: **CÓ ĐIỀU KIỆN (vá chuỗi: đã có mã + mô phỏng 75.720 tài liệu, chưa đo trên project thật)**.
- 5 năm (tăng mạnh): **KHÔNG ĐẠT (vượt 1 GiB lưu trữ)**.
- 5 năm (tăng mạnh) + đóng băng: **KHÔNG ĐẠT (vượt 1 GiB lưu trữ)**.
- 5 năm (tăng mạnh) + đóng băng & gỡ khỏi Firestore: **CÓ ĐIỀU KIỆN (vá chuỗi: đã có mã + mô phỏng 75.720 tài liệu, chưa đo trên project thật)**.
