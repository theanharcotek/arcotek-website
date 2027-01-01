# Dự báo hạn mức GĐ 2.3.5.2 – 7 nhân sự, Spark (DỰ BÁO, không phải số đo Console)

Hạn mức miễn phí (Firebase, kiểm 01/01/2027): 50.000 đọc · 20.000 ghi · 20.000 xóa / ngày hạn mức (đặt lại 0 giờ Pacific = 15:00 VN), 1 GiB lưu trữ, 10 GiB truyền ra / tháng.
Mục tiêu: ngày thường < 25.000 đọc, cao điểm < 35.000, **luôn giữ ≥ 30% dự phòng** (≤ 35.000). Lập lịch chừa thêm 2.000.

Thành phần / ngày: nghiệp vụ [TGL] + Rules get()/exists() (10% đọc + 2/ghi) [UT] + đăng nhập lại 2.5 vòng × 1.073 (2 thiết bị + mất mạng) [UT] + sao lưu gia tăng + xác minh phần đổi (≈ số ghi) + count() (35 nhóm + n/1.000) + lát xoay (n/14) + chu kỳ toàn bộ theo ngân sách mỗi 7 ngày.

| Quy mô | Tài liệu hoạt động | Chính sách (toàn bộ / xoay) | CN làm việc | Cao điểm T4,T5 | Ngày lớn nhất | Dự phòng nhỏ nhất | Chu kỳ toàn bộ xong sau | Vòng xoay (kiểm chứng đầy đủ) xong sau | Trần đọc + 30% | Xác minh |
|---|---:|---|---|---|---:|---:|---|---|---|---|
| A | 14.631 | 7 ngày / 14 đêm | không | – | 23.000 | 54% | ≤ 7 ngày | ≤ 17 ngày | ĐẠT | ĐẠT |
| A | 14.631 | 7 ngày / 14 đêm | không | có | 25.499 | 49% | ≤ 7 ngày | ≤ 17 ngày | ĐẠT | ĐẠT |
| A | 14.631 | 7 ngày / 14 đêm | có | – | 23.000 | 54% | ≤ 7 ngày | ≤ 20 ngày | ĐẠT | ĐẠT |
| A | 14.631 | 7 ngày / 14 đêm | có | có | 25.499 | 49% | ≤ 7 ngày | ≤ 20 ngày | ĐẠT | ĐẠT |
| B | 75.720 | chỉ lần đầu (cần vá chuỗi) / 21 đêm | không | – | 23.000 | 54% | một lần đầu | ≤ 22 ngày | ĐẠT | ĐẠT CÓ ĐIỀU KIỆN |
| B | 75.720 | chỉ lần đầu (cần vá chuỗi) / 21 đêm | không | có | 32.881 | 34% | một lần đầu | ≤ 22 ngày | ĐẠT | ĐẠT CÓ ĐIỀU KIỆN |
| B | 75.720 | chỉ lần đầu (cần vá chuỗi) / 21 đêm | có | – | 23.000 | 54% | một lần đầu | ≤ 23 ngày | ĐẠT | ĐẠT CÓ ĐIỀU KIỆN |
| B | 75.720 | chỉ lần đầu (cần vá chuỗi) / 21 đêm | có | có | 33.000 | 34% | một lần đầu | ≤ 22 ngày | ĐẠT | ĐẠT CÓ ĐIỀU KIỆN |
| B-luu-tru | 37.860 | 14 ngày / 14 đêm | không | – | 23.000 | 54% | ≤ 14 ngày | ≤ 22 ngày | ĐẠT | ĐẠT |
| B-luu-tru | 37.860 | 14 ngày / 14 đêm | không | có | 33.000 | 34% | ≤ 14 ngày | ≤ 21 ngày | ĐẠT | ĐẠT |
| B-luu-tru | 37.860 | 14 ngày / 14 đêm | có | – | 23.000 | 54% | ≤ 14 ngày | ≤ 25 ngày | ĐẠT | ĐẠT |
| B-luu-tru | 37.860 | 14 ngày / 14 đêm | có | có | 33.000 | 34% | ≤ 14 ngày | ≤ 23 ngày | ĐẠT | ĐẠT |
| C | 279.525 | chỉ lần đầu (cần vá chuỗi) / 30 đêm | không | – | 31.265 | 37% | một lần đầu | không xong | KHÔNG | KHÔNG |
| C | 279.525 | chỉ lần đầu (cần vá chuỗi) / 30 đêm | không | có | 45.788 | 8% | một lần đầu | không xong | KHÔNG | KHÔNG |
| C | 279.525 | chỉ lần đầu (cần vá chuỗi) / 30 đêm | có | – | 31.265 | 37% | một lần đầu | không xong | KHÔNG | KHÔNG |
| C | 279.525 | chỉ lần đầu (cần vá chuỗi) / 30 đêm | có | có | 45.788 | 8% | một lần đầu | không xong | KHÔNG | KHÔNG |
| C-luu-tru | 83.858 | chỉ lần đầu (cần vá chuỗi) / 21 đêm | không | – | 23.000 | 54% | một lần đầu | ≤ 24 ngày | ĐẠT | ĐẠT CÓ ĐIỀU KIỆN |
| C-luu-tru | 83.858 | chỉ lần đầu (cần vá chuỗi) / 21 đêm | không | có | 33.000 | 34% | một lần đầu | ≤ 22 ngày | ĐẠT | ĐẠT CÓ ĐIỀU KIỆN |
| C-luu-tru | 83.858 | chỉ lần đầu (cần vá chuỗi) / 21 đêm | có | – | 23.000 | 54% | một lần đầu | ≤ 25 ngày | ĐẠT | ĐẠT CÓ ĐIỀU KIỆN |
| C-luu-tru | 83.858 | chỉ lần đầu (cần vá chuỗi) / 21 đêm | có | có | 33.000 | 34% | một lần đầu | ≤ 23 ngày | ĐẠT | ĐẠT CÓ ĐIỀU KIỆN |

(B-luu-tru / C-luu-tru = đóng băng 50% / 70% dữ liệu công trình đã hoàn thành vào kho lưu trữ [UT] – cần chủ doanh nghiệp duyệt, chỉ thử bằng dữ liệu giả. "chỉ lần đầu (cần vá chuỗi)" = bỏ chu kỳ toàn bộ định kỳ, vòng xoay vừa xác minh vừa ghi bổ sung tài liệu lệch vào bản gia tăng kế tiếp – chức năng vá CHƯA hoàn thiện.)

## Ngày xảy ra sự cố – khôi phục (chế độ bảo trì, không có nghiệp vụ)

| Tài liệu | Bản sao | Lượt ghi | Lượt đọc | Ngày hạn mức (ghi ≤ 19.000, đọc ≤ 47.000/ngày) | Kể cả kiểm kê cây sau khôi phục |
|---:|---|---:|---:|---:|---:|
| 14.631 | mới | 15.413 | 20.833 | 1 | 2 |
| 14.631 | cũ (cần chuyển đổi tài chính) | 18.573 | 25.573 | 1 | 2 |
| 25.000 | mới | 26.300 | 35.350 | 2 | 2 |
| 25.000 | cũ (cần chuyển đổi tài chính) | 31.700 | 43.450 | 2 | 2 |
| 50.000 | mới | 52.550 | 70.350 | 3 | 4 |
| 50.000 | cũ (cần chuyển đổi tài chính) | 63.350 | 86.550 | 4 | 4 |
| 75.720 | mới | 79.556 | 106.358 | 5 | 6 |
| 75.720 | cũ (cần chuyển đổi tài chính) | 95.912 | 130.892 | 6 | 7 |

Ghi chú: giới hạn chính là **20.000 ghi / ngày**. Khôi phục > 1 ngày: hệ thống giữ **chế độ bảo trì** (system/bao_tri), restoreRun lưu checkpoint và chạy tiếp ngày hạn mức sau không ghi trùng (DR-10, MIX-08/09); tài khoản chỉ mở sau đối soát + biên bản (mã 14/15). Không bật billing để khôi phục nhanh hơn.
Tệp Drive không tính vào Firestore – thời gian phụ thuộc dung lượng và hạn mức Drive / Apps Script (chưa đo trên Drive thật).

Chính sách được chọn tự động là chính sách NHỎ NHẤT đạt cả trần đọc (≥ 30% dự phòng) và xác minh (vòng xoay ≤ 31 ngày, chu kỳ toàn bộ hoàn tất) ở cả ngày thường lẫn trường hợp xấu nhất; "không đạt" nghĩa là không có chính sách nào trong bảng thử đạt.
- A: ĐẠT với chu kỳ toàn bộ 7 ngày, vòng xoay 14 đêm
- B: ĐẠT CÓ ĐIỀU KIỆN với chu kỳ toàn bộ chỉ lần đầu + vá chuỗi (chưa hoàn thiện), vòng xoay 21 đêm
- B-luu-tru: ĐẠT với chu kỳ toàn bộ 14 ngày, vòng xoay 14 đêm
- C: KHÔNG ĐẠT (thử tới) chu kỳ toàn bộ chỉ lần đầu + vá chuỗi (chưa hoàn thiện), vòng xoay 30 đêm
- C-luu-tru: ĐẠT CÓ ĐIỀU KIỆN với chu kỳ toàn bộ chỉ lần đầu + vá chuỗi (chưa hoàn thiện), vòng xoay 21 đêm
