# PHÂN QUYỀN – Hệ thống giao việc ARCOTEK (giai đoạn 2.1)

> Bản đề xuất, **chưa áp dụng lên hệ thống thật**. Đã cài đặt và kiểm thử trên bản xem trước (dữ liệu giả lập, Rules mô phỏng).

## 1. Nguyên tắc

1. **Tách quyền quản trị kỹ thuật và quyền tài chính.** `role: admin` chỉ còn nghĩa là quản lý tài khoản và cài đặt, không kèm quyền xem tài chính. Quản trị hệ thống mặc định **không** xem giá trị hợp đồng, dự toán, giá nhập, chi phí hay lợi nhuận.
2. **Không đưa dữ liệu tài chính về trình duyệt của người không có quyền.** Số tiền nằm ở collection riêng. Trình duyệt chỉ đăng ký đọc khi người dùng có quyền, và Firestore Rules chặn ở backend nếu ai đó cố đọc bằng công cụ lập trình. Không có chỗ nào dùng CSS/JS để ẩn số liệu đã tải về.
3. **Phạm vi theo công trình.** Mỗi quyền có ba mức: `all` (mọi công trình), `assigned` (công trình mình có trong `memberUids`) hoặc không có quyền.
4. **Chứng từ đã duyệt và lịch sử là bất biến.** Lịch sử điều chỉnh dự toán chỉ được thêm, không xóa. Dự toán ban đầu khóa sau khi chốt. Đơn đã duyệt không sửa, không xóa. Dòng chi phí từ phiếu kho không ghi đè được.
5. **Không tự duyệt.** Người đề nghị điều chỉnh không duyệt được đề nghị của chính mình. Không ai tự cấp quyền tài chính cho mình.

## 2. Mô hình dữ liệu quyền (trên tài liệu `users/{uid}`)

| Trường | Ý nghĩa | Ai được sửa |
|---|---|---|
| `role` | `admin` / `manager` / `staff` – quyền kỹ thuật (giữ tương thích cũ) | Quản trị hệ thống |
| `profile` | Hồ sơ quyền: `sysadmin`, `bgd`, `qlct`, `tk`, `hs`, `tc`, `kt`, `kho` | **Chỉ Ban giám đốc**, không tự sửa cho mình |
| `finx` | Ngoại lệ cho từng quyền tài chính, ví dụ `{ contract: 'assigned', profit: '' }`, `approve: true` | **Chỉ Ban giám đốc** |
| `kho` | Cờ thủ kho (nhập/xuất/kiểm kê) | Quản trị hệ thống |

8 quyền tài chính: `contract` (giá trị HĐ), `estimate` (dự toán), `costprice` (giá nhập vật tư), `actual` (chi phí thực tế), `debt` (công nợ), `profit` (lợi nhuận), `findocs` (tài liệu tài chính), `finexport` (xuất báo cáo tài chính).

Mặc định theo hồ sơ:

| Hồ sơ | contract | estimate | costprice | actual | debt | profit | findocs | finexport |
|---|---|---|---|---|---|---|---|---|
| Quản trị hệ thống | — | — | — | — | — | — | — | — |
| Ban giám đốc | all | all | all | all | all | all | all | all |
| Quản lý công trình | — | assigned | — | assigned | — | — | — | — |
| NV thiết kế / hồ sơ / thi công | — | — | — | — | — | — | — | — |
| Kế toán | all | all | all | all | all | — | all | all |
| Thủ kho | — | — | all | — | — | — | — | — |

Tài khoản cũ chưa có `profile` sẽ được suy ra tạm như sau: `admin` → Quản trị hệ thống, `ketoan` → Kế toán, `manager` có cờ `fin` → Ban giám đốc, `manager` không có cờ → Quản lý CT, có cờ `kho` → Thủ kho, còn lại → NV thi công. **Trước khi triển khai cần gán `profile` thủ công cho từng người** (xem DEPLOYMENT-PLAN).

## 3. Ma trận phân quyền chi tiết theo phân hệ, thao tác và phạm vi

Ký hiệu: **T** = toàn bộ · **CT** = công trình mình tham gia · **M** = của mình / bước được giao · **—** = không.

| Phân hệ / thao tác | Quản trị HT | Ban GĐ | Quản lý CT | NV thiết kế | NV hồ sơ | NV thi công | Kế toán | Thủ kho |
|---|---|---|---|---|---|---|---|---|
| **Công trình** | | | | | | | | |
| Xem thông tin chung | T | T | CT | CT | CT | CT | T | T⁷ |
| Tạo công trình | — | T | T | — | — | — | — | — |
| Sửa thông tin, nhân sự, mốc thời gian | — | T | CT¹ | — | — | — | — | — |
| Đổi trạng thái / lưu trữ | — | T | CT¹ | — | — | — | — | — |
| Xóa công trình | —² | —² | — | — | — | — | — | — |
| **Công việc & tiến độ** | | | | | | | | |
| Xem công việc | T | T | CT | M | M | M | M | M |
| Giao việc | — | T | CT | — | — | — | — | — |
| Báo cáo tiến độ, chuyển bước | — | M | M | M | M | M | M | M |
| Sửa, dời hạn, liên kết phụ thuộc (Gantt) | — | T | CT¹ | — | — | — | — | — |
| Xác nhận dời hạn việc đã giao | — | T | CT¹ | — | — | — | — | — |
| Xóa công việc | — | T | — | — | — | — | — | — |
| Mẫu quy trình: tạo / sửa | T | T | T | — | — | — | — | — |
| **Đơn từ** | | | | | | | | |
| Tạo đơn của mình | M | M | M | M | M | M | M | M |
| Xem đơn | M | T | M | M | M | M | M | M |
| Duyệt bước được giao | M | M | M | M | M | M | M | M |
| Sửa / xóa đơn đã duyệt | — | — | — | — | — | — | — | — |
| **Kho** | | | | | | | | |
| Xem tồn kho (số lượng) | T | T | T | T | T | T | T | T |
| Nhập / xuất / kiểm kê | — | T | — | — | — | — | —³ | T |
| Xem giá nhập, giá trị tồn | — | T | — | — | — | — | T | T |
| **Tài chính công trình** | | | | | | | | |
| Giá trị hợp đồng, đợt thanh toán | — | T | —⁴ | — | — | — | T | — |
| Dự toán: xem | — | T | CT | — | — | — | T | — |
| Dự toán: lập, chốt, đề nghị điều chỉnh | — | T | CT¹ | — | — | — | T | — |
| Dự toán: duyệt điều chỉnh | — | T⁵ | — | — | — | — | — | — |
| Chi phí thực tế: xem | — | T | CT | — | — | — | T | — |
| Chi phí thực tế: ghi nhận / xác nhận | — | T | CT (chờ KT xác nhận) | — | — | — | T | Tự động từ phiếu kho |
| Công nợ (phải thu, phải trả, tạm ứng) | — | T | — | — | — | — | T | — |
| Lợi nhuận | — | T | — | — | — | — | —⁶ | — |
| Tài liệu tài chính (HĐ, báo giá, chứng từ) | — | T | — | — | — | — | T | — |
| Xuất báo cáo tài chính | — | T | — | — | — | — | T | — |
| **Tài liệu, tin nhắn** | | | | | | | | |
| Hồ sơ kỹ thuật: xem / tải lên | — | T | CT | CT | CT | CT | CT | CT |
| Nhóm chat công trình | — | T | CT | CT | CT | CT | CT | CT |
| **Hệ thống** | | | | | | | | |
| Quản lý tài khoản, khóa tài khoản | T | T | — | — | — | — | — | — |
| Cấp / thu hồi quyền tài chính | — | T | — | — | — | — | — | — |
| Cài đặt (ngày lễ…) | T | T | — | — | — | — | — | — |
| Báo cáo công việc (không có số tiền) | T | T | CT | — | — | — | — | — |

- ¹ Chỉ khi là Quản lý dự án (PM) hoặc Chỉ huy trưởng của công trình.
- ² Không xóa công trình – dùng trạng thái "Hủy"/lưu trữ để giữ liên kết công việc, đơn từ, kho, chi phí.
- ³ Kế toán kiêm thủ kho thì bật thêm cờ Thủ kho.
- ⁴ Có thể cấp ngoại lệ "CT mình tham gia" cho từng người.
- ⁵ Người đề nghị không tự duyệt đề nghị của mình.
- ⁶ Mặc định không; Ban giám đốc có thể cấp ngoại lệ.
- ⁷ Thủ kho cần danh sách công trình để xuất kho đúng công trình (chỉ thông tin chung, không có số tiền).

## 4. Giới hạn cần biết

- **Lợi nhuận là số suy ra được.** Ai xem được cả giá trị HĐ, dự toán và chi phí thực tế thì tự tính được lợi nhuận. Rules chỉ chặn ở mức thành phần. Quyền `profit` hiện chỉ quyết định việc hiển thị bảng lợi nhuận.
- **Công nợ phải thu suy ra được giá trị HĐ**, vì tổng các đợt thanh toán bằng giá trị HĐ. Vì vậy quyền `debt` được đọc `project_fin`. Đề xuất: chỉ cấp `debt` cho người đã có `contract`.
- **Xuất báo cáo tài chính** là xuất CSV từ dữ liệu người đó đã đọc được. Quyền `finexport` chỉ ẩn nút xuất; không chặn được việc người có quyền đọc tự chép số liệu.
- **Đề nghị mua hàng có đơn giá.** Người lập, người duyệt và thủ kho vẫn thấy đơn giá trong đơn. Đây là luồng nghiệp vụ, không xem là rò rỉ giá nhập.
- **Tài liệu tài chính trên Google Drive.** Rules chỉ bảo vệ danh mục tài liệu. Bản thân file trên Drive phụ thuộc cách Apps Script chia sẻ (cần kiểm tra, xem FIRESTORE-RULES-DRAFT mục 4).

## 5. Kết quả kiểm thử phân quyền trên bản xem trước (Rules mô phỏng)

Kiểm thử thật bằng cách đăng nhập từng vai trò rồi gọi trực tiếp lớp dữ liệu, không đi qua giao diện, để mô phỏng người dùng cố đọc hoặc ghi bằng công cụ lập trình: 8 vai trò × 11 thao tác = **88 phép thử, 88 PASS**.

| Thao tác thử | Ban GĐ (+QT) | Quản trị HT | Quản lý CT | NV thiết kế | NV hồ sơ | NV thi công | Kế toán | Thủ kho |
|---|---|---|---|---|---|---|---|---|
| Đọc giá trị HĐ (project_fin/p1) | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS |
| Đọc dự toán CT tham gia (project_budget/p0) | ✅ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS |
| Đọc dự toán CT không tham gia (project_budget/p5) | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS |
| Đọc chi phí thực tế p0 | ✅ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS |
| Đọc giá nhập vật tư (item_costs) | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ✅ PASS |
| Đọc giá phiếu kho (stock_move_costs) | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ✅ PASS |
| Liệt kê toàn bộ công trình | ✅ PASS | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ✅ PASS |
| Sửa dự toán ban đầu đã chốt p0 | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| Tự cấp quyền tài chính cho mình | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| Ghi chi phí tay vào p0 | ✅ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS |
| Xóa công trình p0 | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |

> ⚠️ Đây là bộ **Rules mô phỏng trong bản xem trước** (viết bằng JavaScript theo cùng logic với bản nháp). **Chưa phải Firestore Rules thật** và **chưa chạy trên Firestore Emulator**, vì môi trường làm việc không tải được emulator: máy chủ tải `storage.googleapis.com` bị chặn. Bộ kiểm thử emulator đã viết sẵn trong `preview/security/`, gồm 16 thao tác × 8 vai trò = 128 phép thử. Trạng thái: **CHƯA KIỂM THỬ**.
