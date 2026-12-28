# BÁO CÁO HIỆU NĂNG & HẠN MỨC (GĐ 2.3.4)

> Loại số liệu: **ĐO MÔ PHỎNG** (lượt đọc từng thao tác trên bản xem trước – mã web thật, Firestore giả lập trong Chrome, đếm như cách tính phí) ·
> **DỰ BÁO** (số đo × giả định `performance/gia-dinh-su-dung.json`) · **CONSOLE THẬT: CHƯA CÓ** · **CHƯA BIẾT** (cuối báo cáo).
> Hạn mức chính thức đã kiểm 2026-12-28 (firebase.google.com/docs/firestore/quotas, cloud.google.com/firestore/pricing – Standard edition): 50.000 đọc · 20.000 ghi · 20.000 xóa / ngày, 1 GiB lưu trữ, 10 GiB truyền / tháng; đặt lại ≈ 0 giờ Thái Bình Dương.
> Mục tiêu nội bộ: **≤ 25.000 đọc / ngày ở MỌI loại ngày** (thường, cao điểm, sao lưu toàn bộ, đối soát, kết nối lại hàng loạt). Bản sao lưu toàn bộ **không** chia bình quân cho 7 ngày: hoặc 1 đêm đủ, hoặc chia k phần chạy k đêm (mỗi đêm tính đúng phần của đêm đó).

## 1. Trước / sau theo phân hệ (ĐO MÔ PHỎNG, quy mô tối đa, lượt đọc mỗi lần)

| Phân hệ / thao tác | GĐ 2.3.3 | GĐ 2.3.4 | Thay đổi |
|---|---|---|---|
| Đăng nhập – BGĐ (u1) | 706 | 706 | chưa tối ưu (công trình 512 + việc 102 + đếm 38 + …) |
| Đăng nhập – NV hiện trường (u3) | 442 | 442 | — |
| Đăng nhập – Thủ kho (u9) | 669 | 669 | — (công trình 512 do hồ sơ Thủ kho xem mọi công trình) |
| Tổng quan (số đếm có bộ nhớ đệm 10 / 30 phút) | 0 | 0 | — |
| Tải thêm 1 trang việc (con trỏ) | 50 | 50 | — |
| Tìm kiếm máy chủ (trong phạm vi quyền) | 21–105 | 21–105 | — |
| Mở công trình | 50–72 | 50–72 | — |
| **Mở Kho (danh mục vật tư + phiếu)** | **2.030** | **5** | **ảnh chụp danh mục** (1 + 3 tài liệu) + chỉ mã đổi sau ảnh chụp |
| Mở tin nhắn (listener phòng đang mở, 30 tin) | 0* | 0* | *đo ở trang danh sách, chưa mở phòng |
| Sao lưu gia tăng (MÔ PHỎNG – manifest) | (lỗi, không theo dõi xóa) | ~34 lượt / 14 tài liệu đổi (kịch bản 200) | đúng + có nhật ký xóa |
| Làm mới ảnh chụp danh mục (MÔ PHỎNG) | — | gia tăng ~9 · toàn bộ ~2.001 | chạy trên máy công ty |

## 2. Dự báo 7 người (mô hình 2.3.4 áp lên số đo 2.3.3 và 2.3.4 – tách tác động tối ưu khỏi thay đổi mô hình)

| Quy mô | Ngày thường 2.3.3 → 2.3.4 | Ngày xấu nhất 2.3.3 → 2.3.4 | Tiết kiệm, ngày xấu nhất | Số người tối đa (thường / tiết kiệm) |
|---|---|---|---|---|
| Hiện tại (minh họa) | 6.508 → 6.400 | 11.223 → 11.061 (cao điểm) | 8.504 → 8.396 | 15/21 → **16/21** |
| ¼ tối đa | 16.038 → 13.935 | 26.071 → **22.917** (cao điểm) | 23.303 → 21.903 | 6/10 → **7/11** |
| Tối đa | 33.441 → 25.361 | 52.572 → **42.094** (đối soát) | 38.370 → 32.985 | 1/2 → **2/3** |

Mô hình 2.3.3 (có lỗi kết nối lại = 0, không có ngày sao lưu / đối soát / cao điểm) báo 7 người quy mô tối đa = 34.986 đọc / ngày; con số đó **thấp hơn thực tế** vì bỏ sót các khoản trên.

**Kết luận hạn mức 7 người:** ĐẠT ở dữ liệu hiện tại và ¼ quy mô tối đa (mọi loại ngày ≤ 25.000). **CHƯA ĐẠT ở quy mô dữ liệu tối đa** (ngày thường ~25.400, ngày đối soát ~42.100; chế độ tiết kiệm ~33.000). Nguyên nhân chính còn lại: mỗi phiên đăng nhập đọc toàn bộ danh sách công trình (512 ở quy mô tối đa) và đối soát toàn bộ đọc ~35% tài liệu. Đề xuất tiếp (chưa làm – xem FREE-TIER-PLAN §4): listener chỉ công trình đang hoạt động, đối soát theo công trình / khoảng ngày.

## 3. Bảng đầy đủ (3 quy mô × 5/7/10/20/30/50 người × thường / tiết kiệm)


## Quy mô dữ liệu: hiện tại (bản minh họa)

| Người | Chế độ | Ngày thường | Cao điểm | Ngày sao lưu toàn bộ (chia phần) | Đối soát | Kết nối lại hàng loạt | Ngày xấu nhất | % hạn mức | Còn dư | Ghi / ngày | Xóa | Lưu trữ GiB | Truyền GiB / tháng | Kết luận |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 5 | thường | 4.642 | 7.994 | 4.979 (1 phần) | 4.749 | 5.443 | 7.994 (cao điểm) | 16% | 42.006 | 396 (2%) | 2 | 0 | 0.16 | ĐẠT mục tiêu |
| 5 | tiết kiệm | 3.506 | 6.087 | 3.843 (1 phần) | 3.613 | 4.307 | 6.087 (cao điểm) | 12% | 43.913 | 396 (2%) | 2 | 0 | 0.12 | ĐẠT mục tiêu |
| 7 | thường | 6.400 | 11.061 | 6.737 (1 phần) | 6.507 | 7.521 | 11.061 (cao điểm) | 22% | 38.939 | 554 (3%) | 2 | 0 | 0.23 | ĐẠT mục tiêu |
| 7 | tiết kiệm | 4.810 | 8.396 | 5.147 (1 phần) | 4.917 | 5.931 | 8.396 (cao điểm) | 17% | 41.604 | 554 (3%) | 2 | 0 | 0.17 | ĐẠT mục tiêu |
| 10 | thường | 9.041 | 15.674 | 9.378 (1 phần) | 9.148 | 10.642 | 15.674 (cao điểm) | 31% | 34.326 | 790 (4%) | 3 | 0 | 0.32 | ĐẠT mục tiêu |
| 10 | tiết kiệm | 6.769 | 11.862 | 7.106 (1 phần) | 6.876 | 8.370 | 11.862 (cao điểm) | 24% | 38.138 | 790 (4%) | 3 | 0 | 0.24 | ĐẠT mục tiêu |
| 20 | thường | 17.835 | 31.037 | 18.172 (1 phần) | 17.942 | 21.037 | 31.037 (cao điểm) | 62% | 18.963 | 1.578 (8%) | 6 | 0 | 0.63 | Trong hạn mức, VƯỢT mục tiêu |
| 20 | tiết kiệm | 13.293 | 23.409 | 13.630 (1 phần) | 13.400 | 16.495 | 23.409 (cao điểm) | 47% | 26.591 | 1.578 (8%) | 6 | 0 | 0.47 | ĐẠT mục tiêu |
| 30 | thường | 26.634 | 46.400 | 26.682 (> 7 phần) | 26.741 | 31.437 | 46.400 (cao điểm) | 93% | 3.600 | 2.366 (12%) | 9 | 0 | 0.94 | SÁT hạn mức |
| 30 | tiết kiệm | 19.821 | 34.961 | 20.158 (1 phần) | 19.928 | 24.624 | 34.961 (cao điểm) | 70% | 15.039 | 2.366 (12%) | 9 | 0 | 0.7 | Trong hạn mức, VƯỢT mục tiêu |
| 50 | thường | 44.228 | 77.124 | 44.276 (> 7 phần) | 44.335 | 52.233 | 77.124 (cao điểm) | 154% | -27.124 | 3.942 (20%) | 15 | 0 | 1.56 | VƯỢT hạn mức miễn phí |
| 50 | tiết kiệm | 32.875 | 58.061 | 32.923 (> 7 phần) | 32.982 | 40.880 | 58.061 (cao điểm) | 116% | -8.061 | 3.942 (20%) | 15 | 0 | 1.16 | VƯỢT hạn mức miễn phí |

Số người tối đa khuyến nghị (mọi loại ngày ≤ 25.000 đọc, ghi / xóa ≤ 50% hạn mức): **16 người** (chế độ thường) · **21 người** (tiết kiệm).

Cơ cấu 23 khoản – 7 người, ngày thường: 01 đăng nhập (listener đầu phiên): 1.568 · 02 đăng nhập lại / phiên mới: 0 · 03 tải lại trang: 784 · 04 nhiều tab: 313 · 05 kết nối lại (mất mạng > 30 phút đọc lại toàn bộ listener): 236 · 06 cập nhật nhận qua listener: 550 · 07 công trình: 250 · 08 tổng quan (đếm máy chủ khi hết hạn bộ nhớ đệm): 161 · 09 tìm kiếm máy chủ: 273 · 10 phân trang (tải thêm): 76 · 11 tin nhắn (người đang mở phòng + chưa đọc): 287 · 12 kho (ảnh chụp danh mục + phiếu): 12 · 13 phiếu kho / tồn (listener người nghe): 13 · 14 tài chính: 252 · 15 đọc do Rules khi ghi (get / exists): 1.099 · 16 giao dịch nhận hàng + thử lại: 63 · 17 kiểm kết nối / đọc lại đầu phiếu: 6 · 19 nhật ký xóa (Rules đọc khi xóa): 6 · 20 sao lưu gia tăng + làm mới danh mục: 411 · 22 quản trị định kỳ (màn Tài nguyên, kiểm tra): 40 · 23 ghi / xóa / lưu trữ / truyền (không phải lượt đọc): 0

## Quy mô dữ liệu: ¼ quy mô tối đa

| Người | Chế độ | Ngày thường | Cao điểm | Ngày sao lưu toàn bộ (chia phần) | Đối soát | Kết nối lại hàng loạt | Ngày xấu nhất | % hạn mức | Còn dư | Ghi / ngày | Xóa | Lưu trữ GiB | Truyền GiB / tháng | Kết luận |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 5 | thường | 10.025 | 16.460 | 22.737 (1 phần) | 14.289 | 12.624 | 22.737 (ngày sao lưu toàn bộ) | 45% | 27.263 | 396 (2%) | 2 | 0.014 | 0.35 | ĐẠT mục tiêu |
| 5 | tiết kiệm | 6.637 | 10.887 | 19.349 (1 phần) | 10.901 | 9.236 | 19.349 (ngày sao lưu toàn bộ) | 39% | 30.651 | 396 (2%) | 2 | 0.014 | 0.23 | ĐẠT mục tiêu |
| 7 | thường | 13.935 | 22.917 | 20.291 (2 phần) | 18.199 | 17.574 | 22.917 (cao điểm) | 46% | 27.083 | 554 (3%) | 2 | 0.014 | 0.49 | ĐẠT mục tiêu |
| 7 | tiết kiệm | 9.191 | 15.114 | 21.903 (1 phần) | 13.455 | 12.830 | 21.903 (ngày sao lưu toàn bộ) | 44% | 28.097 | 554 (3%) | 2 | 0.014 | 0.32 | ĐẠT mục tiêu |
| 10 | thường | 19.804 | 32.608 | 24.042 (3 phần) | 24.068 | 25.002 | 32.608 (cao điểm) | 65% | 17.392 | 790 (4%) | 3 | 0.014 | 0.7 | Trong hạn mức, VƯỢT mục tiêu |
| 10 | tiết kiệm | 13.028 | 21.458 | 19.384 (2 phần) | 17.292 | 18.226 | 21.458 (cao điểm) | 43% | 28.542 | 790 (4%) | 3 | 0.014 | 0.46 | ĐẠT mục tiêu |
| 20 | thường | 39.360 | 64.906 | 41.176 (> 7 phần) | 43.624 | 49.756 | 64.906 (cao điểm) | 130% | -14.906 | 1.578 (8%) | 6 | 0.014 | 1.39 | VƯỢT hạn mức miễn phí |
| 20 | tiết kiệm | 25.814 | 42.604 | 27.630 (> 7 phần) | 30.078 | 36.210 | 42.604 (cao điểm) | 85% | 7.396 | 1.578 (8%) | 6 | 0.014 | 0.91 | SÁT hạn mức |
| 30 | thường | 58.923 | 97.200 | 60.739 (> 7 phần) | 63.187 | 74.517 | 97.200 (cao điểm) | 194% | -47.200 | 2.366 (12%) | 9 | 0.014 | 2.07 | VƯỢT hạn mức miễn phí |
| 30 | tiết kiệm | 38.598 | 63.754 | 40.414 (> 7 phần) | 42.862 | 54.192 | 63.754 (cao điểm) | 128% | -13.754 | 2.366 (12%) | 9 | 0.014 | 1.36 | VƯỢT hạn mức miễn phí |
| 50 | thường | 98.041 | 161.795 | 99.857 (> 7 phần) | 102.305 | 124.031 | 161.795 (cao điểm) | 324% | -111.795 | 3.942 (20%) | 15 | 0.014 | 3.45 | VƯỢT hạn mức miễn phí |
| 50 | tiết kiệm | 64.173 | 106.046 | 65.989 (> 7 phần) | 68.437 | 90.163 | 106.046 (cao điểm) | 212% | -56.046 | 3.942 (20%) | 15 | 0.014 | 2.26 | VƯỢT hạn mức miễn phí |

Số người tối đa khuyến nghị (mọi loại ngày ≤ 25.000 đọc, ghi / xóa ≤ 50% hạn mức): **7 người** (chế độ thường) · **11 người** (tiết kiệm).

Cơ cấu 23 khoản – 7 người, ngày thường: 01 đăng nhập (listener đầu phiên): 4.793 · 02 đăng nhập lại / phiên mới: 0 · 03 tải lại trang: 2.397 · 04 nhiều tab: 959 · 05 kết nối lại (mất mạng > 30 phút đọc lại toàn bộ listener): 719 · 06 cập nhật nhận qua listener: 550 · 07 công trình: 1.078 · 08 tổng quan (đếm máy chủ khi hết hạn bộ nhớ đệm): 161 · 09 tìm kiếm máy chủ: 642 · 10 phân trang (tải thêm): 447 · 11 tin nhắn (người đang mở phòng + chưa đọc): 287 · 12 kho (ảnh chụp danh mục + phiếu): 12 · 13 phiếu kho / tồn (listener người nghe): 13 · 14 tài chính: 252 · 15 đọc do Rules khi ghi (get / exists): 1.099 · 16 giao dịch nhận hàng + thử lại: 63 · 17 kiểm kết nối / đọc lại đầu phiếu: 6 · 19 nhật ký xóa (Rules đọc khi xóa): 6 · 20 sao lưu gia tăng + làm mới danh mục: 411 · 22 quản trị định kỳ (màn Tài nguyên, kiểm tra): 40 · 23 ghi / xóa / lưu trữ / truyền (không phải lượt đọc): 0

## Quy mô dữ liệu: tối đa (~47.800 tài liệu trong bản xem trước)

| Người | Chế độ | Ngày thường | Cao điểm | Ngày sao lưu toàn bộ (chia phần) | Đối soát | Kết nối lại hàng loạt | Ngày xấu nhất | % hạn mức | Còn dư | Ghi / ngày | Xóa | Lưu trữ GiB | Truyền GiB / tháng | Kết luận |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 5 | thường | 18.185 | 28.990 | 25.305 (> 7 phần) | 34.918 | 24.002 | 34.918 (ngày đối soát) | 70% | 15.082 | 396 (2%) | 2 | 0.056 | 0.64 | Trong hạn mức, VƯỢT mục tiêu |
| 5 | tiết kiệm | 11.681 | 18.519 | 24.141 (4 phần) | 28.414 | 17.498 | 28.414 (ngày đối soát) | 57% | 21.586 | 396 (2%) | 2 | 0.056 | 0.41 | Trong hạn mức, VƯỢT mục tiêu |
| 7 | thường | 25.361 | 40.452 | 32.481 (> 7 phần) | 42.094 | 33.504 | 42.094 (ngày đối soát) | 84% | 7.906 | 554 (3%) | 2 | 0.056 | 0.89 | SÁT hạn mức |
| 7 | tiết kiệm | 16.252 | 25.799 | 23.372 (7 phần) | 32.985 | 24.395 | 32.985 (ngày đối soát) | 66% | 17.015 | 554 (3%) | 2 | 0.056 | 0.57 | Trong hạn mức, VƯỢT mục tiêu |
| 10 | thường | 36.127 | 57.661 | 43.247 (> 7 phần) | 52.860 | 47.760 | 57.661 (cao điểm) | 115% | -7.661 | 790 (4%) | 3 | 0.056 | 1.27 | VƯỢT hạn mức miễn phí |
| 10 | tiết kiệm | 23.112 | 36.727 | 30.232 (> 7 phần) | 39.845 | 34.745 | 39.845 (ngày đối soát) | 80% | 10.155 | 790 (4%) | 3 | 0.056 | 0.81 | Trong hạn mức, VƯỢT mục tiêu |
| 20 | thường | 72.007 | 115.009 | 79.127 (> 7 phần) | 88.740 | 95.273 | 115.009 (cao điểm) | 230% | -65.009 | 1.578 (8%) | 6 | 0.056 | 2.53 | VƯỢT hạn mức miễn phí |
| 20 | tiết kiệm | 45.980 | 73.140 | 53.100 (> 7 phần) | 62.713 | 69.246 | 73.140 (cao điểm) | 146% | -23.140 | 1.578 (8%) | 6 | 0.056 | 1.62 | VƯỢT hạn mức miễn phí |
| 30 | thường | 107.892 | 172.357 | 115.012 (> 7 phần) | 124.625 | 142.791 | 172.357 (cao điểm) | 345% | -122.357 | 2.366 (12%) | 9 | 0.056 | 3.8 | VƯỢT hạn mức miễn phí |
| 30 | tiết kiệm | 68.851 | 109.555 | 75.971 (> 7 phần) | 85.584 | 103.750 | 109.555 (cao điểm) | 219% | -59.555 | 2.366 (12%) | 9 | 0.056 | 2.42 | VƯỢT hạn mức miễn phí |
| 50 | thường | 179.659 | 287.056 | 186.779 (> 7 phần) | 196.392 | 237.824 | 287.056 (cao điểm) | 574% | -237.056 | 3.942 (20%) | 15 | 0.056 | 6.32 | VƯỢT hạn mức miễn phí |
| 50 | tiết kiệm | 114.591 | 182.386 | 121.711 (> 7 phần) | 131.324 | 172.756 | 182.386 (cao điểm) | 365% | -132.386 | 3.942 (20%) | 15 | 0.056 | 4.03 | VƯỢT hạn mức miễn phí |

Số người tối đa khuyến nghị (mọi loại ngày ≤ 25.000 đọc, ghi / xóa ≤ 50% hạn mức): **2 người** (chế độ thường) · **3 người** (tiết kiệm).

Cơ cấu 23 khoản – 7 người, ngày thường: 01 đăng nhập (listener đầu phiên): 10.822 · 02 đăng nhập lại / phiên mới: 0 · 03 tải lại trang: 5.411 · 04 nhiều tab: 2.164 · 05 kết nối lại (mất mạng > 30 phút đọc lại toàn bộ listener): 1.624 · 06 cập nhật nhận qua listener: 550 · 07 công trình: 1.078 · 08 tổng quan (đếm máy chủ khi hết hạn bộ nhớ đệm): 161 · 09 tìm kiếm máy chủ: 907 · 10 phân trang (tải thêm): 447 · 11 tin nhắn (người đang mở phòng + chưa đọc): 287 · 12 kho (ảnh chụp danh mục + phiếu): 20 · 13 phiếu kho / tồn (listener người nghe): 13 · 14 tài chính: 252 · 15 đọc do Rules khi ghi (get / exists): 1.099 · 16 giao dịch nhận hàng + thử lại: 63 · 17 kiểm kết nối / đọc lại đầu phiếu: 6 · 19 nhật ký xóa (Rules đọc khi xóa): 6 · 20 sao lưu gia tăng + làm mới danh mục: 411 · 22 quản trị định kỳ (màn Tài nguyên, kiểm tra): 40 · 23 ghi / xóa / lưu trữ / truyền (không phải lượt đọc): 0

## Độ nhạy (7 người, quy mô tối đa, ngày xấu nhất; mỗi giả định −50% / +50%)

| Giả định | −50% | +50% |
|---|---|---|
| Số phiên / người / ngày | -11.443 | +16.205 |
| Tải lại trang / phiên | -2.705 | +2.706 |
| Tab thêm / phiên | -1.082 | +1.082 |
| Tỷ lệ kết nối lại đọc lại toàn bộ | -812 | +811 |
| Tin nhắn / người / ngày | -633 | +634 |
| Đọc do Rules / lượt ghi | -549 | +550 |
| Lượt ghi / người / ngày | -471 | +471 |
| Người nhận cập nhật / lượt ghi | -275 | +274 |

## Số đo thật (Firebase Console)

CHƯA CÓ – điền so-do-that.json (ngày, đọc, ghi, xóa, dung lượng) từ Firebase Console › Firestore › Usage khi chạy Staging. Màn "Tài nguyên hệ thống" chỉ hiển thị ƯỚC TÍNH.

## Chưa biết (cần đo thật)

- Hành vi kết nối lại thật trên mạng di động (tỷ lệ đọc lại toàn bộ listener) – đang giả định 15%.
- Số lượt đọc thật do Rules (get / exists) cho từng loại ghi – đang giả định 4 / lượt ghi.
- Phân bố thật số phiên, tải lại trang, nhiều tab của 7 người ARCOTEK.
- Kích thước tài liệu thật (truyền dữ liệu) – đang dùng 1260 byte / tài liệu (bản xem trước).
- Số tài liệu thật của dữ liệu ARCOTEK (bản xem trước tối đa ≈ 47.809 tài liệu).

