# Vận hành miễn phí cho 7 nhân sự – GĐ 2.3.5.2

Giữ Firebase Spark: không Blaze, không thẻ, không Cloud Functions trả phí, không VPS, không nhiều project để né hạn mức, không tự nâng gói.

Hạn mức kiểm 01/01/2027 theo firebase.google.com/docs/firestore/quotas: 50.000 đọc, 20.000 ghi, 20.000 xóa mỗi ngày, 1 GiB lưu trữ, 10 GiB truyền ra mỗi tháng. Sao lưu/khôi phục do dịch vụ Firestore quản lý **yêu cầu billing**, nên chỉ dùng script tự quản.

Số liệu là **DỰ BÁO** (`performance/du-bao-2352.md`), không phải số đo Console.

## Kết quả theo quy mô
| Quy mô | Trần đọc, giữ ≥ 30% dự phòng | Xác minh toàn bộ | Kết luận |
|---|---|---|---|
| Hiện tại A (14.631) | ĐẠT: ngày thường ≤ 23.000; cao điểm ≤ 25.500 (dự phòng ≥ 49%) | vòng xoay ≤ 20 ngày + toàn bộ 7 ngày | **Miễn phí được** |
| 1 năm B (75.720) | ĐẠT (≤ 33.000, dự phòng ≥ 34%) | chỉ đạt khi bỏ chu kỳ toàn bộ định kỳ, dùng vòng xoay 21 đêm + **vá chuỗi (chưa hoàn thiện)**; hoặc đóng băng 50% công trình đã xong → đạt đầy đủ | **Có điều kiện** |
| 3 năm C (279.525) | KHÔNG: riêng nghiệp vụ 25.282 [TGL] | không | **Không miễn phí được** nếu giữ nguyên; đóng băng 70% + vá chuỗi → đạt có điều kiện |

**Nguyên nhân B/C**: xác minh phải đọc lại mọi tài liệu, và màn hình danh sách đọc theo dữ liệu tích lũy.

**Cách miễn phí, theo thứ tự**
1. Xác minh gia tăng + vòng xoay (đã làm: `xac-minh-gia-tang.mjs`, XM 7/7).
2. Vá chuỗi tự động (chưa làm).
3. Đóng băng công trình đã hoàn thành (nguyên mẫu LT 6/6, cần duyệt).
4. Chỉ khi tất cả thất bại mới xét trả phí – cần chủ doanh nghiệp quyết định.

Chi tiết cách tính: FIRESTORE-BUDGET.md. Lưu trữ dài hạn: mục "Lưu trữ dài hạn" trong FIRESTORE-BUDGET.md.
