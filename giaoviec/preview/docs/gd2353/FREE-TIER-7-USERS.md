# Vận hành miễn phí 7 nhân sự – 1 / 3 / 5 năm (GĐ 2.3.5.3)

Giữ nguyên Firebase Spark: không Blaze, không thẻ, không dịch vụ trả phí, không nhiều project. Số liệu dưới đây là **DỰ BÁO** (`performance/du-bao-2353.md`), **không cam kết 0 đồng** khi chưa có số đo Console.

## Giả định tăng trưởng
| Kịch bản | Tăng trưởng | 1 năm | 3 năm | 5 năm |
|---|---|---:|---:|---:|
| Ổn định | +61.089 tài liệu/năm (≈ 35 công trình, 2.500 việc, 2.500 chứng từ, 15.000 tin nhắn) | 75.720 | 197.898 | 320.076 |
| Tăng mạnh | năm 1 như trên, sau đó +101.903/năm | 75.720 | 279.526 | 483.332 |

Hiện tại: 14.631 tài liệu. Dung lượng 2,5 KB/tài liệu kể cả chỉ mục [UT]; truyền ra 1,5 KB/lượt đọc [UT].

## Kết quả (xấu nhất: CN làm việc + cao điểm T4, T5)
| Mốc | Đọc lớn nhất | Dự phòng | Ghi / ngày | Xóa / ngày | Truyền ra / tháng | Dung lượng | Kết luận |
|---|---:|---:|---:|---:|---:|---:|---|
| Hiện tại | 25.499 | 49% | ≤ 772 | ≤ 4 | 0,89 GiB | 0,03 GiB | **ĐẠT** |
| 1 năm | 33.000 | 34% | ≤ 772 | ≤ 4 | 1,07 GiB | 0,18 GiB | **CÓ ĐIỀU KIỆN** (vá chuỗi) |
| 3 năm ổn định | 38.608 | 23% | | | 1,26 GiB | 0,47 GiB | **KHÔNG ĐẠT** |
| 3 năm ổn định + đóng băng | 33.000 | 34% | | | 1,07 GiB | 0,47 GiB | CÓ ĐIỀU KIỆN |
| 5 năm ổn định | 49.356 | 1% | | | 1,55 GiB | 0,76 GiB | **KHÔNG ĐẠT** |
| 5 năm ổn định + đóng băng | 33.000 | 34% | | | 1,07 GiB | 0,76 GiB | CÓ ĐIỀU KIỆN (dung lượng > 70%) |
| 5 năm tăng mạnh | 63.717 | âm | | | 2 GiB | **1,15 GiB** | **KHÔNG ĐẠT** (vượt 1 GiB) |
| 5 năm tăng mạnh + đóng băng & gỡ khỏi Firestore | 33.000 | 34% | | | 1,07 GiB | 0,18 GiB | CÓ ĐIỀU KIỆN |

Ô ghi, xóa để trống ở các dòng sau = không đổi so với dòng trên (ghi ≤ 772, xóa ≤ 4); chúng không phải ràng buộc.

**Kết luận**
- Ghi, xóa và truyền ra không phải ràng buộc.
- Ràng buộc là **đọc** (màn hình danh sách và xác minh tỷ lệ với dữ liệu tích lũy) và, sau 5 năm tăng mạnh, **dung lượng 1 GiB**.
- Sau 3 năm vẫn miễn phí được nếu đóng băng công trình đã hoàn thành. Sau 5 năm tăng mạnh còn phải **gỡ** phần đã đóng băng khỏi Firestore: chỉ làm khi gói khớp 100% và chủ doanh nghiệp duyệt. Claude không tự gỡ / xóa dữ liệu thật.

## Lịch sao lưu khả thi (đã lập lịch thật trong Backup Manager)
| Việc | Nội dung |
|---|---|
| Hằng ngày 18:30 | kiểm kê cây lần đầu (nếu chưa có) → sao lưu gia tăng → **xác minh gia tăng** (phần đổi + count() + lát xoay, theo ngân sách, tạm dừng / chạy tiếp bằng con trỏ bền) → Drive → tài khoản → bản dự phòng |
| Thứ Bảy | chu kỳ toàn bộ (theo ngân sách, có thể kéo qua nhiều đêm) |
| Chủ nhật | kiểm kê cây + dọn dẹp chạy thử |
| Cuối tháng | khôi phục thử ngoại tuyến |

Kiểm thử: XL-01..04, QL-01..11.

## Phục hồi khi ngân sách không đủ
- Chia lô theo hạn mức còn lại: 19.000 ghi + 47.000 đọc mỗi ngày.
- Checkpoint sau mỗi lô.
- Giữ bảo trì qua nhiều ngày hạn mức.
- Không ghi đè giao dịch sau mốc.

Bảng lô theo ngày: `du-bao-2353.md`.

## Lưu trữ dài hạn bằng tài nguyên sẵn có
| Nơi | Vai trò |
|---|---|
| Google Drive hiện có | giữ tệp gốc |
| SharePoint / OneDrive của Microsoft 365 Business Basic (sẵn có) | gói đóng băng mã hóa + bản sao độc lập bằng chứng tài chính |
| Ổ cứng máy văn phòng | bản làm việc |
| Ổ cứng ngoại tuyến | bản thứ ba hằng tháng (chống ransomware) |

Không mua dịch vụ mới.
