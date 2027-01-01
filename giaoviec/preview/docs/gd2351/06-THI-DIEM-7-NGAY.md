# 06 – Kế hoạch thí điểm 7 ngày (dữ liệu giả, miễn phí)

**Chỉ chạy sau khi chủ doanh nghiệp duyệt** và khi đã có Staging (05). Dùng dữ liệu giả, giữ Spark, không nâng gói.

Người tham gia: 7 tài khoản thử, mỗi hồ sơ một người (BGĐ, QLCT, Kế toán, Thủ kho, Thiết kế, Thi công, Hồ sơ/Bảo trì) và 1 tài khoản kỹ thuật. Dùng cả máy tính lẫn điện thoại.

## Lịch
Giờ theo VN. Ngày hạn mức đổi lúc 15:00.

| Ngày | Nghiệp vụ (giờ hành chính) | Kiểm tra quyền | Việc đêm (18:30, theo ngân sách) | Đo |
|---|---|---|---|---|
| 1 (T2) | Giao 20 việc, báo tiến độ, nhắn tin, đính kèm tệp; đăng nhập trên máy tính + điện thoại | TK / TC / HS / Kho mở công trình: **không** thấy giá trị HĐ, hồ sơ HĐ, giá vật tư | Gia tăng + kiểm theo nhóm | Usage đọc / ghi, lỗi console |
| 2 (T3) | Nhập kho từ đơn mua, xuất kho cho công trình, nhận vượt có phê duyệt | Thủ kho thấy giá; Thiết kế không | Gia tăng + nhóm (chạy tiếp) | Đọc theo màn hình Kho |
| 3 (T4) – cao điểm | 7 người đăng nhập lại 2 lần, cùng nhắn tin / cập nhật, mở Dashboard | Kế toán xem tài chính; QLCT chỉ thấy dự toán / chi phí công trình mình | Gia tăng + nhóm | Trần 35.000 |
| 4 (T5) | Đơn tạm ứng → duyệt → hoàn ứng; thanh toán phân bổ 2 công trình; đảo bút toán | Người lập đơn không xem tài chính công trình khác | Gia tăng + nhóm | Đối soát tài chính (kiemNoiTai) |
| 5 (T6) | Lập / điều chỉnh dự toán, chốt công nợ; xuất CSV ngân sách và vật tư | Xuất CSV: chỉ người có quyền mới có cột giá | Gia tăng + nhóm | – |
| 6 (T7) | Nửa ngày; báo cáo tuần | – | **Sao lưu toàn bộ** rồi bắt đầu kiểm kê cây | Đọc của chu kỳ |
| 7 (CN) | Làm việc như ngày thường (kiểm trường hợp xấu 40.583 của 2.3.5) | – | Kiểm kê cây chạy tiếp; khôi phục thử vào **Emulator** + đối soát theo 11 nhóm | Thời gian khôi phục thật, mất dữ liệu (so mốc) |

## Tiêu chí đạt
- Mỗi ngày hạn mức theo Console: < 25.000 đọc (ngày 3: < 35.000). Không chạm 80%. Dự phòng 3.000 còn nguyên.
- 0 trường hợp nhân viên thấy dữ liệu ngoài quyền (người kiểm tra ghi biên bản kèm ảnh chụp).
- Đối soát tài chính 0 lệch. Khôi phục thử: 11 nhóm 0 thiếu / thừa / khác.
- Sao lưu: không bản nào báo "hoàn tất" khi chưa xác minh. Nếu xác minh tạm dừng, giao diện hiện lần xác minh gần nhất và giờ chạy tiếp.

## Dừng thí điểm ngay khi
Một trong các điều sau xảy ra:
- có rò rỉ quyền tài chính;
- lệch tài chính;
- sao lưu lỗi 2 đêm liền;
- vượt 80% hạn mức.

Khi dừng: ghi biên bản, không sửa dữ liệu bằng tay, báo chủ doanh nghiệp.
