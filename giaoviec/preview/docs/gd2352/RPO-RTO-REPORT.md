# RPO / RTO – GĐ 2.3.5.2 (tách riêng từng mốc)

## Các mốc theo dõi riêng
Backup Manager hiển thị riêng từng mốc (`quan-ly/trang-thai.mjs` → `moc`):

| Mốc | Tần suất / cách có |
|---|---|
| Sao lưu gần nhất | gia tăng mỗi đêm |
| Đã xác minh phần thay đổi | mỗi đêm (xac-minh-gia-tang, bước 1) |
| Đã xác minh theo nhóm | lịch cũ |
| Đã kiểm chứng toàn bộ | vòng xoay hoàn tất: A ≤ 20 ngày (14 đêm + dao động); B ≤ 21–31 ngày có điều kiện |
| Đối soát tài chính thành công | biên bản chuyển đổi / đối soát 20 chỉ tiêu |
| Kiểm tra khôi phục gần nhất | diễn tập vào Emulator, ngày 7 của thí điểm |

## Mức dữ liệu có thể mất (RPO)
- ≤ 24 giờ nghiệp vụ (gia tăng mỗi đêm).
- Bản mới nhất hỏng: ≤ 48 giờ (lùi 1 điểm), tệ nhất đến chu kỳ toàn bộ gần nhất (A: 7 ngày).
- Giao dịch sau mốc luôn mất và được liệt kê (DR-14).

## Thời gian phục hồi
**Đo được (không dùng để cam kết)**
- QA đo trên Emulator: E3 đích 163 giây / 126 giây với 262 tài liệu.
- Giả lập: khoảng 1,7 giây.
- Các con số này **không** dùng để cam kết cho quy mô lớn.

**Ước tính theo quy mô, giới hạn bởi hạn mức Spark** (du-bao-2352). Ràng buộc chính: 19.000 ghi và 47.000 đọc mỗi ngày hạn mức, chế độ bảo trì.

| Tài liệu | Bản sao mới | Bản sao cũ (cần chuyển đổi tài chính) | Kể cả kiểm kê cây sau khôi phục |
|---:|---|---|---|
| 14.631 | 1 ngày hạn mức (15.413 ghi, 20.833 đọc) | 1 ngày | 2 ngày |
| 25.000 | 2 ngày | 2 ngày | 2 ngày |
| 50.000 | 3 ngày | 4 ngày | 4 ngày |
| 75.720 | 5 ngày | 6 ngày | 6–7 ngày |

Cộng thêm thời gian thao tác tay: đặt lại mật khẩu 8 người, triển khai Rules, khôi phục Drive (phụ thuộc dung lượng, chưa đo trên Drive thật), đối soát và phê duyệt giá trị tài chính nếu là bản sao cũ.

Khôi phục kéo dài nhiều ngày:
- giữ `system/bao_tri`;
- chạy tiếp từ checkpoint, không ghi trùng (DR-10, MIX-08/09);
- tài khoản chỉ mở khi có biên bản hợp lệ;
- không bật billing.
