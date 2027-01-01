# RPO / RTO – GĐ 2.3.5.3

## Các mốc báo riêng (Backup Manager `quan-ly/trang-thai.mjs` → `moc`)
| Mốc | Nguồn |
|---|---|
| Sao lưu gần nhất | bản gia tăng / toàn bộ mới nhất |
| **Phần đổi đã xác minh** | `xacMinhGiaTang.thayDoi` – ghi mỗi đêm bởi `--kieu xac-minh-gia-tang` (mới: lập lịch thật) |
| Đã kiểm chứng toàn bộ | vòng xoay hoàn tất (`xacMinhGiaTang.toanBo`) hoặc kiểm kê cây |
| **Thời điểm phục hồi gần nhất đã kiểm chứng** | mốc bản sao có vòng xoay + chuỗi hợp lệ |
| Đối soát tài chính / bằng chứng | cổng xác minh bằng chứng (đạt / mã lỗi) |
| Lần kiểm tra khôi phục gần nhất | khôi phục thử cuối tháng |

## Dữ liệu có thể mất
≤ 24 giờ nghiệp vụ; bản mới nhất hỏng thì ≤ 48 giờ. Giao dịch sau mốc được liệt kê để nhập lại (dự báo đã cộng 1 ngày ghi lại).

## Thời gian ngừng dự kiến (ngày hạn mức Spark, không tính thao tác tay)
| Tài liệu | Bản sao mới | Bản sao cũ (chuyển đổi + xác minh bằng chứng) | Kể cả kiểm kê cây |
|---:|---:|---:|---:|
| 14.631 | 1 | 1 | 2 |
| 25.000 | 2 | 2 | 2–3 |
| 50.000 | 3 | 4 | 4–6 |
| 75.720 | 5 | 6 | 6–8 |
| 197.898 | 11 | 14 | 15–20 |

Mức 262 tài liệu (≈ 2–3 phút trên Emulator) **không** dùng để cam kết. Sau ~1 năm, khôi phục toàn bộ mất ≥ 5 ngày hạn mức; đây là lý do cần đóng băng dữ liệu cũ.
