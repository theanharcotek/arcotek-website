# ARCOTEK GĐ 2.3.3 – Kiểm thử hiệu năng / hạn mức (performance-tests)

Toàn bộ chạy **cục bộ** trên bản xem trước (mã web thật + Firestore giả lập trong trình duyệt). **Không** tải thử lên dự án thật.

| Tệp | Việc |
|---|---|
| `do-tai.py` | Đo thời gian + lượt đọc từng thao tác (đăng nhập, Tổng quan, danh sách, tải thêm, tìm máy chủ, công trình, Kho, tin nhắn) ở 3 quy mô: hiện tại, ¼ tối đa, tối đa (20.000 việc, 500 CT, 5.000 chứng từ, 2.000 mã, 50.000 tin nhắn, 10.000 phiếu kho + bút toán) → `ket-qua-do-tai.json` |
| `du-bao-han-muc.mjs` + `gia-dinh-su-dung.json` | Dự báo đọc / ghi / ngày cho 5, 7, 10, 20, 30, 50 người (thường + tiết kiệm) → `du-bao.md`. Sửa giả định theo thực tế rồi chạy lại |
| `tai-nguyen233.py` | Kiểm thử màn Tài nguyên hệ thống, cảnh báo 60/80/90, tiết kiệm, phân quyền, tải theo phân hệ |
| `so-do-that.json` (tự tạo) | Số đo thật từ Firebase Console khi chạy Staging – `du-bao-han-muc.mjs` in kèm |

## Chạy
1. Mở bản xem trước tại máy (thư mục `ban-xem-truoc/` trong gói bàn giao hoặc artifact), phục vụ bằng máy chủ tĩnh:
   Windows: `py -m http.server 8765` · Linux / macOS: `python3 -m http.server 8765` (trong thư mục bản xem trước).
2. `pip install playwright && playwright install chromium`
3. `python do-tai.py http://localhost:8765/index.html > ket-qua-do-tai.json` (Windows dùng `py`) · `node du-bao-han-muc.mjs > du-bao.md`
4. `python tai-nguyen233.py ket-qua-tai-nguyen.json http://localhost:8765/index.html`

Số liệu là **MÔ PHỎNG**: không gồm lượt đọc do Rules (mô hình cộng ~4 / lượt ghi), độ trễ mạng thật, nhiều thiết bị đồng thời. Thời gian (ms) đo trên máy chạy thử, chỉ để so sánh tương đối.
