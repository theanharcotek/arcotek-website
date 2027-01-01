# 08 – Lỗi đã sửa và lỗi còn lại

## Đã sửa (trong mã; bằng chứng Emulator CHƯA CÓ)
| Mã | Mức | Lỗi | Sửa | Kiểm |
|---|---|---|---|---|
| TC-P0-1 | P0 | Dữ liệu thử đặt `contract` trong `projects`, `price` trong `catalog`, `avg` / `value` trong `items`, `amount` trong `stock_moves` → nhân viên không quyền đọc được | Viết lại `du-lieu-pccc.mjs` theo đúng mô hình; tự quét cuối hàm | TC-03/04, TCH-L1 |
| TC-P0-2 | P0 | Rules `noFinFields` thiếu `contract`; danh sách trường rải rác | Một danh sách trong `perm-model.js`, Rules sinh tự động; thêm chặn ở `tasks`, `po_over` | TC-18, TCH-W1..5 |
| TC-P0-3 | P0 | Hồ sơ HĐ / thanh toán trong `projects.docs` | `project_findocs` + giao diện ẩn theo `fin.docs.view` | flows2351 8/8 |
| TC-P0-4 | P0 | Bản sao cũ có tiền, khôi phục thì lộ lại ngay | Quét trước khi ghi (mã 13), chỉ cho đích cô lập; tách + đối soát; Auth tự quét (mã 14) | TC-05..13, DR-13 |
| TC-P0-5 | P0 | Ảnh chụp `catalog/vattu-N { items: {…} }` không được quét | `finLeaks` + `keHoach` xử lý map lồng | TC-21 |
| E3-1 | P1 | Việc của QLCT trong full-dr thiếu `memberUids` | `taoViec` / `taskMembers` dùng chung + ca đối chứng thiếu người giao | TCH-E3a/b/c |
| E4-1 | P1 | E4 chạy với `demo-auth-nguon` → REST Auth dùng sai project | `--project demo-auth-dich` + tự dừng nếu sai + kiểm `aud` / `user_id` | E4 (CHƯA CHẠY) |
| E4-2 | P1 | `tasks/t1` thiếu `memberUids` | Dựng bằng `taoViec` | E4 (CHƯA CHẠY) |
| R-1 | P1 | Rules nằm ngoài thư mục cấu hình | Sao chép theo lần chạy + kiểm SHA | tự kiểm T3 |
| R-2 | P1 | `\|\| true` → nguồn lỗi vẫn chạy đích | Bỏ; nguồn lỗi thì dừng (SH + BAT) | tự kiểm T1, T5 |
| R-3 | P2 | Ghi đè báo cáo | Thư mục riêng mỗi lần chạy | tự kiểm T2 |
| D-1 | P1 | Dự báo tính theo ngày dương lịch; CN làm việc = 40.583 | Ngày hạn mức 15:00→15:00, xác minh theo ngân sách, kiểm kê cây trải nhiều đêm | du-bao-2351 |
| DR-1 | P2 | Dữ liệu thử dựng nhật ký xóa sai dạng (phát hiện khi chạy lại) | Bỏ khỏi seed (ứng dụng / Rules tự tạo khi xóa) | full-dr-sim |
| DR-2 | P2 | Cổng tài chính bằng tài liệu trạng thái làm lệch đối soát khôi phục lại (KB200 bắt được) | Bỏ tài liệu trạng thái; Auth tự quét lại | KB200 37/37 |

## Còn lại
| Mã | Mức | Nội dung | Vì sao chưa xong / cần gì |
|---|---|---|---|
| EMU | **Chặn** | Chưa có kết quả Emulator cho E1–E5, KB200, `rules.taichinh` (26 ca) | Tải Emulator bị chặn (403). Cần kiểm thử độc lập, hoặc cho phép `storage.googleapis.com` trong cài đặt mạng. |
| PROD-Q | **Chặn trước production** | Chưa biết dữ liệu production có tiền trong tài liệu chung không | Cần duyệt chạy `quet` (chỉ đọc) |
| W-1000 | Cần kiểm | Cảnh báo 1.000 biểu thức (E3) | Bộ chạy đã lọc log; cần Emulator |
| DRV | Cần kiểm | Drive thật: quyền mở tệp đính kèm trong công việc thường; tệp Google gốc | Staging + Drive thử |
| TEN-TEP | P3 | Tên tệp do người dùng đặt có thể chứa số tiền | Quy định nội bộ; không chặn được bằng Rules |
| BM-UI | P3 | Backup Manager: trạng thái "CHƯA SẠCH" tài chính hiện khi `trang-thai.json` có `roRiTaiChinh`; máy sao lưu chưa tự ghi trường này | Lần sau nối `quet` vào lịch tuần |
| B/C | Quyết định | Quy mô B / C không xác minh kịp trên Spark | Chủ doanh nghiệp duyệt phương án lưu trữ đóng băng (04) |
| WIN | Cần kiểm | BAT / lịch chạy trên Windows thật | Kiểm thử độc lập trên Windows |
