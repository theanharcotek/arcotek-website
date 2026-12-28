# Đo tải và dự báo hạn mức (GĐ 2.3.4)

- `do-tai.py` – ĐO MÔ PHỎNG lượt đọc từng thao tác trên bản xem trước (3 quy mô dữ liệu × vai trò) → `ket-qua-do-tai.json` (bản 2.3.3: `ket-qua-do-tai-2.3.3.json`). Cần Python + Playwright, bản xem trước chạy tại `http://localhost:8765` (thư mục `ban-xem-truoc/`: `python -m http.server 8765`).
- `gia-dinh-su-dung.json` – GIẢ ĐỊNH mức dùng (sửa theo thực tế ARCOTEK) + hạn mức chính thức (đã kiểm 2026-12-28).
- `du-bao-han-muc.mjs` – DỰ BÁO 23 khoản × 5 loại ngày × 3 quy mô × 5/7/10/20/30/50 người × thường / tiết kiệm + độ nhạy: `node du-bao-han-muc.mjs ket-qua-do-tai.json --json du-bao.json > du-bao.md`.
- `tai-nguyen233.py` – kiểm màn Tài nguyên hệ thống trên bản xem trước.
- `so-do-that.json` – CHƯA CÓ: điền số thật từ Firebase Console khi chạy Staging.
