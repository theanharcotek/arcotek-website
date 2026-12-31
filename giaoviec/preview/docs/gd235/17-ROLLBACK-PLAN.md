# 17 – Kế hoạch quay lui (GĐ 2.3.5)

| Thay đổi | Cách quay lui | Mất dữ liệu? |
|---|---|---|
| App (`app.js`: nhãn môi trường, quản lý tài nguyên 4 mức, cảnh báo 2 mức xác minh) | deploy lại bản 2.3.4.3 (`4d3a370`) | không – chỉ giao diện, không đổi cấu trúc dữ liệu |
| Rules | **không đổi** trong GĐ này | – |
| Công cụ sao lưu (thư viện, kiem-nhom, lưu giữ 7/4/6/1) | dùng lại thư mục công cụ 2.3.4.3; bản sao tạo bởi 2.3.5 vẫn đọc được bằng 2.3.4.3 (định dạng manifest / phần không đổi; tệp `xac-minh-pham-vi.json` có thêm mức `VERIFIED_NHOM` – 2.3.4.3 coi là chưa xác minh → an toàn) | không |
| Backup Manager / lịch | BAT 15 gỡ lịch; xóa thư mục `quan-ly` | không – kho giữ nguyên |
| Drive / Auth sao lưu | ngừng chạy; kho `DRIVE/`, `AUTH/` giữ nguyên | không |
| Staging | xóa project Staging | không ảnh hưởng production |
