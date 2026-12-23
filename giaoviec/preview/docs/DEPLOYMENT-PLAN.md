# DEPLOYMENT PLAN – Triển khai giai đoạn 2.x (chỉ thực hiện khi được duyệt)

> Hiện trạng: mọi thay đổi chỉ nằm trên nhánh `ui-v2` và bản xem trước. Chưa merge, chưa đổi database, Rules hay Apps Script, chưa lên production.
> Không ghi mật khẩu, token hay khóa bí mật vào tài liệu này hoặc vào repo.

## 0. Điều kiện bắt đầu (do anh duyệt)
- [ ] Duyệt ma trận phân quyền (PHAN-QUYEN.md) và danh sách quyết định ở mục 9.
- [ ] Duyệt việc giới hạn thao tác kho chỉ còn Thủ kho và BGĐ.
- [ ] Gán hồ sơ quyền (`profile`) cho từng tài khoản thật.
- [ ] Chọn thời điểm ít người dùng (ví dụ tối thứ Bảy) và thông báo trước cho nhân viên.

## 1. Chuẩn bị môi trường thử nghiệm (staging)
1. Tạo dự án Firebase riêng `arcotek-giaoviec-staging` (gói Spark, miễn phí), bật Auth Email/Password và Firestore cùng vùng `asia-southeast1`.
2. Tạo 8 tài khoản thử nghiệm ứng với 8 vai trò (email giả, ví dụ `qlct.test@...`). Mật khẩu do anh tự đặt, không gửi qua chat.
3. Bản web thử nghiệm: thư mục `giaoviec-staging/` hoặc nhánh GitHub Pages riêng, trỏ tới cấu hình staging. Không dùng cấu hình production.
4. Apps Script thử nghiệm: **bản sao** của script hiện tại, triển khai URL riêng, thư mục Drive riêng.

## 2. Kiểm thử Rules trên Emulator (máy tính của anh hoặc máy có Java)
```
cd giaoviec/preview/security
npm install
npm test        # 128 phép thử; tất cả phải PASS
```
Nếu có FAIL, sửa `firestore.rules` rồi chạy lại. Đặc biệt kiểm tra truy vấn `tasks` theo `projectId in` (FIRESTORE-RULES-DRAFT mục 2.1).

## 3. Ghép Rules với bản đang chạy
1. Firebase Console → Firestore → Rules → **sao chép toàn bộ bản đang chạy**, lưu thành `rules-production-<ngày>.txt` (để quay lui).
2. Ghép: giữ nguyên các khối [GIỮ NGUYÊN] từ bản đang chạy, thêm các khối mới của bản nháp.
3. Chạy lại bộ test emulator với bản đã ghép.
4. Đưa bản ghép lên **staging** trước.

## 4. Kiểm thử trên staging
- Nạp dữ liệu giả lập (bản seed của preview) vào staging bằng script admin chạy trên máy anh.
- Chạy toàn bộ TEST-CHECKLIST với 8 tài khoản thử nghiệm, ghi PASS/FAIL thật.
- Đo lượt đọc/ghi trong Firebase Console → Usage sau 1 ngày dùng thử.
- Thử sao lưu và khôi phục trên staging (mục 5).

## 5. Sao lưu production (bắt buộc ngay trước khi triển khai)
1. Firestore export (cần gói Blaze, hoặc dùng script đọc toàn bộ collection ra JSON trên máy anh nếu giữ gói Spark):
   `gcloud firestore export gs://<bucket-sao-luu>/giaoviec-<ngày>` (chạy bằng tài khoản của anh).
2. Lưu bản Rules đang chạy (bước 3.1).
3. Ghi lại phiên bản Apps Script đang triển khai (số phiên bản).
4. Ghi lại commit hiện tại của nhánh chính trên GitHub.

## 6. Thứ tự triển khai production
| Bước | Việc | Có thể quay lui bằng |
|---|---|---|
| 6.1 | Gán `profile` cho từng user (BGĐ thao tác trong màn Tài khoản của bản cũ hoặc qua Console) | Xóa trường `profile` |
| 6.2 | Đưa **Rules mới ở chế độ tương thích**: thêm collection mới, CHƯA cấm `price` trong `items`/`stock_moves` | Dán lại Rules cũ |
| 6.3 | Migration A: sao chép `items.price` → `item_costs`, giá trong `stock_moves` → `stock_move_costs` (chưa xóa bản cũ) | Xóa collection mới |
| 6.4 | Đưa giao diện mới lên (merge `ui-v2` → nhánh chính qua PR) | Revert PR |
| 6.5 | Migration B (sau 1–3 ngày ổn định): xóa `price` khỏi `items`, `stock_moves`; bật Rules cấm giá | Chạy lại script khôi phục giá từ bản sao lưu |
| 6.6 | Migration C: ghi `projectId` cho dữ liệu cũ theo danh sách đã duyệt (màn chạy thử) | Xóa trường `projectId` theo danh sách |
| 6.7 | Cập nhật Apps Script phiên bản mới (kiểm tra idToken + quyền tài liệu tài chính, thư mục theo công trình) | Chọn lại phiên bản cũ trong "Quản lý triển khai" |
| 6.8 | Theo dõi 1 tuần: lỗi permission-denied, lượt đọc, phản hồi người dùng | |

Mỗi migration là một script chạy trên máy anh bằng quyền quản trị: chạy chế độ **dry-run** trước (chỉ in ra thay đổi), có xác nhận của anh rồi mới ghi thật, và ghi log thay đổi ra file.

## 7. Kiểm tra sau triển khai (smoke test 15 phút)
- Đăng nhập lần lượt bằng tài khoản BGĐ, Quản lý CT, nhân viên, kế toán, thủ kho.
- Mở công trình, tab Dự toán (BGĐ/KT), Gantt; giao một việc thử; gửi và hủy một đơn thử; xem tồn kho.
- Nhân viên: xác nhận **không** có tab tài chính và không có cột giá trong kho.

## 8. Truyền thông
- Gửi nhân viên hướng dẫn ngắn: menu mới, công trình, cách giao việc theo công trình.
- Kế toán: hướng dẫn dự toán, ghi nhận và xác nhận chi phí.

## 9. Các quyết định cần anh chốt trước khi triển khai
1. Quản trị kỹ thuật (admin) không còn thấy tài chính, không duyệt thay đơn, không thấy đơn từ của người khác: **đồng ý?**
2. Chỉ Thủ kho và BGĐ được nhập / xuất / kiểm kê (trước đây mọi quản lý đều được): **đồng ý?**
3. Kế toán có mặc định xem **lợi nhuận** không? (đề xuất: không, BGĐ cấp riêng nếu cần)
4. Quản lý công trình có được xem **giá trị hợp đồng** của công trình mình không? (đề xuất: không, cấp riêng)
5. Ai được **duyệt điều chỉnh dự toán**? (đề xuất: chỉ BGĐ)
6. Thủ kho xem danh sách mọi công trình (chỉ thông tin chung) để xuất kho: **đồng ý?**
7. Nâng gói Blaze để dùng Firestore export (sao lưu chuẩn), hay sao lưu bằng script JSON?
8. Thời điểm triển khai.
