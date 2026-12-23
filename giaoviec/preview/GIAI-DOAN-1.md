# Nâng cấp UI/UX Hệ thống giao việc ARCOTEK – Giai đoạn 1

Nhánh: `ui-v2` (chưa gộp vào `main`, production không đổi).
Preview: `giaoviec/preview/index.html` (dữ liệu minh họa, không kết nối Firebase).

## 1. Hiện trạng mã nguồn
- SPA thuần JS (ES module), không framework: `app.js` (~2.340 dòng), `app.css` (~570 dòng), `index.html`, `firebase-config.js`.
- Firebase Auth (email/mật khẩu) + Firestore (`users`, `tasks`, `templates`, `items`, `stock_moves`, `chats/*/messages|state`, `reads`, `meta`).
- Apps Script: upload file lên Drive (resumable ≤ 2 GB), email thông báo.
- Router hash: `#viec-cua-toi`, `#giao-viec`, `#tra-cuu`, `#mau-quy-trinh`, `#tai-khoan`, `#don-tu`, `#don-moi-*`, `#hs-*`, `#in-*`, `#kho`, `#pk-*`, `#chat`, `#chat-*`.

## 2. Chức năng hiện có (giữ nguyên toàn bộ)
| Phân hệ | Chức năng |
|---|---|
| Đăng nhập | Email/tên đăng nhập, tạo admin đầu tiên, đổi mật khẩu |
| Phân quyền | Quản trị / Quản lý / Nhân viên, cờ Thủ kho, khóa tài khoản |
| Công việc | 3 phạm vi (của tôi / tôi giao / tất cả), 5 trạng thái tính từ hạn (đang xử lý, sắp đến hạn ≤ 2 ngày, quá hạn, hoàn thành), tìm kiếm, sao chép báo cáo |
| Giao việc | Quy trình nhiều bước, người phụ trách từng bước, số ngày, tự tính hạn (bỏ T7/CN), ưu tiên 3 mức, file đính kèm, email |
| Chi tiết | Cập nhật % bước, hoàn thành bước, trả lại, nhật ký, file, chat công việc |
| Mẫu quy trình | 5 mẫu có sẵn + mẫu tự tạo |
| Đơn từ | 6 mẫu đơn, luồng duyệt nhiều cấp, từ chối/bổ sung/hủy, in PDF, email |
| Kho | Danh mục, tồn kho, nhập/xuất/kiểm kê, phiếu in, CSV, nối với đơn mua/xuất vật tư |
| Chat | Nhóm chung, 1-1, nhóm tự tạo, chat công việc/đơn, file/ảnh/ghi âm, trả lời, cảm xúc, sửa, thu hồi, đã xem, đang gõ, @tên, ghim, tìm kiếm |
| Tra cứu | Tra mã hồ sơ |
| Tài khoản | Tạo, sửa, khóa, đặt lại mật khẩu |

## 3. Điểm bất hợp lý của giao diện hiện tại
1. Menu ngang 8 mục, hết chỗ trên màn nhỏ, không phân nhóm.
2. Nội dung bị giới hạn ~1100 px, lãng phí 30–40% màn hình 1920.
3. Danh sách công việc dạng thẻ dọc: ít việc trên một màn hình, không sắp xếp theo cột, không ẩn/hiện cột.
4. Mở chi tiết là chuyển trang, mất vị trí cuộn/bộ lọc khi quay lại.
5. Không có tổng quan (biểu đồ, việc gấp, khối lượng theo người).
6. Form giao việc 1 cột dài: thông tin phân công và tổng hạn nằm xa danh sách bước.
7. Icon trộn emoji (💬 📎 🎤…) và SVG.
8. Màu, bo góc, khoảng cách khai báo rải rác, chưa có token thống nhất.
9. Không có tìm nhanh toàn hệ thống, không có trung tâm thông báo.

## 4. Design system (đã áp dụng trong preview)
- Màu: Navy `#0B203B`, Blue `#185ABD`, Red `#D71920`, nền `#F5F7FA`, chữ `#142033 / #58677C`, viền `#E2E8F0`; trạng thái Success/Warning/Danger/Info nền nhạt.
- Font Be Vietnam Pro; tiêu đề trang 24 px, khu vực 15–16 px, nội dung 14–15 px, phụ 12–13 px.
- Spacing 4/8/12/16/20/24/32; card 10 px, input/button 8 px; shadow rất nhẹ.
- Icon Lucide 16–20 px (một bộ duy nhất).
- Chuyển động 150–200 ms, tắt khi `prefers-reduced-motion`.

## 5. Cấu trúc component đề xuất (Giai đoạn 2)
Giữ vanilla JS, tách `app.js` thành module:
```
giaoviec/
  ui/tokens.css        – biến thiết kế
  ui/components.css    – Button, Input, Select, Badge, Avatar, Card, Table, Drawer, Modal, Toast, Tabs, Dropdown, Progress, Timeline, Empty, Skeleton
  ui/components.js     – hàm render: btn(), badge(), avatar(), table(), drawer(), modal(), confirm(), toast(), dropdown(), fileUpload(), timeline()
  ui/shell.js          – Sidebar, Topbar, Ctrl+K, chuông thông báo, bottom nav mobile
  views/dashboard.js, tasks.js, task-drawer.js, new-task.js, templates.js, forms.js, kho.js, chat.js, lookup.js, users.js
  core/ (firebase, data subscribe, info(), recompute(), upload – giữ nguyên logic)
```

## 6. Đề xuất cần thay đổi dữ liệu/backend (chờ duyệt)
| # | Nội dung | Thay đổi | Mục đích |
|---|---|---|---|
| 1 | Trường **Công trình** cho công việc | thêm `project` (chuỗi hoặc id) | Lọc theo công trình, “Tiến độ công trình” trên dashboard |
| 2 | **Người phối hợp** | thêm `coUids[]` và đưa vào `memberUids` | Cho phép xem/chat/cập nhật |
| 3 | **Lưu nháp dùng chung** | collection `drafts/{uid}` | Preview hiện lưu nháp trên máy (localStorage), chưa đồng bộ giữa các thiết bị |
| 4 | **Thông báo** có lịch sử, đánh dấu đã đọc | collection `notifications/{uid}/items` + Apps Script ghi khi gửi email | Hiện chuông chỉ tổng hợp từ dữ liệu sẵn có (đơn chờ duyệt, tin chưa đọc, việc quá hạn) |
| 5 | **Lịch công việc** | không cần đổi DB (dùng hạn bước/hạn việc) | Có thể làm ở GĐ2 nếu duyệt |
| 6 | **Báo cáo** (theo tháng/nhân viên, xuất Excel) | không cần đổi DB | Có thể làm ở GĐ2–3 |
| 7 | **Chức vụ** trong hồ sơ người dùng | thêm `position` vào `users` | Hiển thị dưới avatar sidebar, tự điền vào đơn |
