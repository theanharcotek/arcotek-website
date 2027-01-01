# Kế hoạch Staging – GĐ 2.3.5.2

Chỉ thực hiện sau khi chủ doanh nghiệp duyệt. Claude không tạo tài nguyên thật.

## Điều kiện vào (chưa đủ)
| Điều kiện | Trạng thái |
|---|---|
| E1 1.070/1.070 + 3 ca mới, E2, E3 ×2, E4, E5, KB200, MIX, LEGACY đạt trên Emulator (`ket-qua-tong-hop.json` `dat: true`) | **chưa có** |
| 0 cảnh báo "maximum of 1000 expressions" ở ca bị từ chối | **chưa có** |
| 0 P0 / P1 mở | P0: 0 mở trong mã; P1: 1 chờ xác minh (giới hạn biểu thức) |
| Quét production chỉ đọc (`tach-tai-chinh.mjs quet`) → biết có cần chuyển đổi | **cần duyệt** |
| Kế hoạch sao lưu / khôi phục / quay lui, thí điểm 7 ngày | có (tài liệu 16–18) |

## Các bước khi được duyệt
1. Chủ doanh nghiệp tạo `arcotek-giaoviec-staging` (Spark, không thẻ).
2. Triển khai Rules, đối chiếu SHA với `rules-sha256.txt`.
3. Seed dữ liệu giả 2 lần: lần 1 phải mã 0, lần 2 phải mã 3.
4. Quét tài chính phải mã 0.
5. Thí điểm 7 ngày theo PILOT-7-DAYS.md.
6. Ngày 7: sao lưu → khôi phục vào Emulator → đối soát 11 nhóm + 20 chỉ tiêu → chạy `kiem-ket-qua`.
