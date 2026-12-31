> **GĐ 2.3.4.3 (31/12/2026): tài liệu này đã được thay thế bởi bộ tài liệu `docs/gd2343/` (01–18).** Khi có chỗ mâu thuẫn – đặc biệt: "quét cấu trúc" nay là **kiểm kê cây** (cha ảo, ≈ 2 lượt / tài liệu), trạng thái VERIFIED chỉ có sau kiểm kê theo đường dẫn phiên bản 3, kết quả xác minh kiểu cũ coi như CHƯA XÁC MINH, BAT mới đánh số 01–12, hạn mức kiểm lại 31/12/2026 – thì theo tài liệu mới.

# Vận hành miễn phí (Firebase Spark) – GĐ 2.3.3

> Nguyên tắc: giữ **Spark**, không liên kết thẻ, không Cloud Functions / Firebase Storage / dịch vụ trả phí, không tạo thêm dự án để lách hạn mức.
> Dùng hosting (GitHub Pages arcotek.vn), tên miền và dung lượng Google Drive có sẵn. Không giảm phân quyền, độ chính xác, lịch sử, kiểm tra tài chính.

## 1. Hạn mức và mục tiêu
| | Hạn mức Spark / ngày | Mục tiêu nội bộ | Dự phòng |
|---|---:|---:|---:|
| Lượt đọc | 50.000 | < 25.000 | ≥ 30% |
| Lượt ghi | 20.000 | < 10.000 | ≥ 30% |
| Lượt xóa | 20.000 | (hầu như không xóa – dữ liệu bất biến) | |
| Lưu trữ | 1 GiB | theo dõi hằng tuần | |
Ngày hạn mức tính theo giờ Thái Bình Dương (0 giờ ≈ 14–15 giờ Việt Nam). Vượt hạn mức → Firestore từ chối tới ngày kế tiếp. Hệ thống **không** tự nâng gói.

## 2. Những gì tốn lượt đọc (kể cả phần ẩn)
- Listener: lần đầu = số tài liệu; sau đó = số tài liệu đổi. Kết nối lại sau mất mạng ngắn: chỉ phần đổi; sau thời gian dài / tải lại trang: đọc lại.
- Truy vấn một lần: số tài liệu trả về (tối thiểu 1). Đếm (`count`): 1 / 1.000 tài liệu.
- **Rules**: mỗi `get()` / `exists()` trong Rules tính 1 lượt đọc (ghi phiếu nhận 1 dòng ≈ 6–9; ký số dư ≈ 6).
- Index: không tính phí riêng ở Spark (giới hạn số index). Chat: mỗi tin gửi = 1 ghi + 1 đọc cho mỗi người đang mở phòng.
- Sao lưu (script) và đối soát (theo yêu cầu) đọc nhiều nhất – chạy ngoài giờ, chia phần.

## 3. Đã tối ưu ở GĐ 2.3.3 (đo trên bản xem trước)
| Thay đổi | Trước | Sau |
|---|---|---|
| Danh mục vật tư + phiếu kho | listener ngay khi đăng nhập (mọi người) | chỉ khi vào Kho / Đối soát / đơn có vật tư; hủy khi rời |
| Trang công việc / đơn / phiếu kho | 100 / 300 / 100 | **50** (tiết kiệm: 30), con trỏ `startAfter`, "Tải thêm" đọc một lần |
| Đơn mua / xuất vật tư của Thủ kho | toàn bộ (5.000 ở quy mô tối đa) | trang 50 |
| Trang công trình | đọc cả danh mục 2.000 mã | dùng tên vật tư trên phiếu, không đọc danh mục |
| Tin nhắn | 200 tin / phòng, "Tải thêm" đọc lại cả khối | **30 tin mới nhất** (listener) + trang 30 cũ hơn đọc một lần |
| Tìm kiếm | — | máy chủ sau **500 ms** ngừng gõ (tắt khi tiết kiệm); mã / đầu tên có / không dấu. **Không** tìm được từ ở GIỮA tên (giới hạn Firestore) |
| Tổng quan | đếm lại mỗi 2 phút | giữ 10 phút (tiết kiệm 30), giờ cập nhật + nút "Làm mới" |
| Dữ liệu tài chính | | chỉ công trình được phép; chỉ trong bộ nhớ (không IndexedDB / localStorage); xóa khi đăng xuất / đổi quyền; ghi giao dịch luôn đọc lại trong giao dịch (không dùng dữ liệu cũ) |

## 4. Màn "Tài nguyên hệ thống" (Cài đặt, BGĐ / quản trị kỹ thuật)
| Số liệu | Nguồn |
|---|---|
| Dự báo đọc / ghi ngày theo số người đang hoạt động | **ƯỚC TÍNH** (mô hình, xem performance-tests) |
| Lượt đọc của trình duyệt này | **ĐO PHIÊN NÀY** (thấp hơn thực tế: không gồm Rules, Apps Script, script) |
| Số tài liệu theo loại | **THẬT** (đếm máy chủ khi bấm) |
| Dung lượng Drive | **THẬT** (Apps Script `quota`) hoặc **CHƯA XÁC ĐỊNH** |
| Sao lưu gần nhất | **THẬT** (`system/sao_luu` do script ghi) hoặc chưa có |
| Đọc / ghi / xóa thực tế trong ngày | **CHƯA XÁC ĐỊNH** – chỉ Firebase Console; có hướng dẫn đối chiếu |
Cảnh báo **60%** theo dõi · **80%** bật tiết kiệm · **90%** nguy cơ gián đoạn (hạn chế báo cáo / đối soát). Lịch sử cảnh báo `system/canh_bao` (≤ 20 mục).
**Chế độ tiết kiệm** (`system/tiet_kiem`): trang 30, đếm Tổng quan 30 phút, tắt tìm máy chủ khi gõ, ít phiên. Ưu tiên giữ: đăng nhập, giao việc, báo cáo, duyệt đơn, kho, tài chính, đối soát.

## 5. Dự báo (mô phỏng + giả định) – chi tiết `performance-tests/du-bao.md`
Quy mô hiện tại: 5–30 người **đạt** mục tiêu. ¼ quy mô tối đa: đạt đến ~12 người. **Quy mô tối đa** (20.000 việc, 500 CT, 2.000 mã, 50.000 tin): 7 người ~35.000 đọc / ngày → **không đạt** mục tiêu (vẫn < hạn mức), 10 người ~45.000 (sát), ≥ 20 người vượt.
Phương án giữ miễn phí (theo thứ tự hiệu quả): lưu trữ công trình đã xong (listener chỉ CT đang hoạt động) · bản chụp danh mục vật tư (4 tài liệu thay 2.000) · lưu trữ tin nhắn / việc cũ sang Drive JSON · sao lưu toàn bộ chia 7 phần · đối soát theo công trình. Nếu vẫn vượt → Blaze (có phí): **chủ hệ thống quyết định**.

## 6. Google Drive + Apps Script trong hạn mức
- Thư mục `CT-<mã công trình>/<loại>`: 01-CAD, 02-PDF, 03-Thiết kế, 04-Thẩm định, 05-Thi công, 06-Nghiệm thu, 07-Hình ảnh; **hồ sơ tài chính** 10-Hợp đồng, 11-Phụ lục, 12-Báo giá, 13-Hóa đơn, 14-Chứng từ (cần `fin.docs.*`). Không chia sẻ công khai; không lưu tệp vào Firestore.
- Mỗi yêu cầu: xác thực phiên (Identity Toolkit) + đọc tài khoản bằng token người dùng (bị khóa → từ chối) + phạm vi theo Rules; nhật ký tải lên / xuống / danh sách / gửi thư / từ chối (tên tệp, loại, kích thước).
- Tải tệp lớn theo phần 8 MB, tiếp tục theo vị trí Drive trả về. **Chưa thử thật 2 GB** – không khẳng định. Hạn mức Apps Script tài khoản thường: thời gian chạy 6 phút / lần, gửi thư ~100 / ngày (Gmail cá nhân) – kiểm khi Staging.

## 7. Sao lưu – xem `SAO-LUU-KHOI-PHUC.md`
