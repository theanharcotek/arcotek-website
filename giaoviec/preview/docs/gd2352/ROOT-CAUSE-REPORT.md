# Báo cáo nguyên nhân gốc – GĐ 2.3.5.2

## 1. P0 – Mất liên kết hồ sơ khi chuyển đổi dữ liệu hỗn hợp
**Hiện tượng (QA tái hiện trên Emulator, mixed.mjs)**
- `projects/test1.docs` có hồ sơ `legacy`; `project_findocs/test1.docs` có sẵn hồ sơ `existing`.
- Sau `keHoach` → `apDungDb` chỉ còn `legacy`, nhưng `doiSoat` vẫn trả `sach=true`.

**Tái hiện lại trong môi trường Claude**
Bản sao `tai-chinh/cu/tach-tai-chinh-84bf18f.mjs`, chạy trên Firestore giả lập với đúng cách gọi của QA, cho cùng kết quả: `['legacy']` và `{"loi":[],"conRoRi":0,"sach":true}`.

**Nguyên nhân (3 lỗi chồng nhau)**
1. `keHoach` chỉ đọc vùng chung. Nó không đọc tài liệu đích ở vùng riêng, nên không biết đích đã có hồ sơ.
2. `apDungDb` ghi `set(..., {merge:true})`. Với Firestore, merge **thay toàn bộ giá trị mảng**, không nối thêm. Vì vậy `docs: [legacy]` đè lên `docs: [existing]`.
3. `doiSoat` chỉ kiểm hai điều: giá trị đã chuyển có ở đích, và vùng chung hết trường tiền. Mảng `docs` bị bỏ qua (`Array.isArray` → không so). Nó không biết trạng thái đích trước khi chuyển, nên không phát hiện được mất mát.

**Sửa (tach-lib.mjs)**
- Mỗi tài liệu chung là **một đơn vị nguyên tử**. Lúc áp dụng, chương trình đọc lại nguồn và mọi đích, rồi hợp nhất theo khóa ổn định: File ID; nếu không có ID thì dùng băm của folder, name, size, mime, at, by, url – không dùng riêng tên tệp.
- Ghi bằng **một lô** có tiền điều kiện (`update` với `lastUpdateTime`, hoặc `create`). Ai đó sửa nguồn hay đích giữa lúc đọc và ghi thì lô bị từ chối; chương trình đọc lại và hợp nhất lại, tối đa 3 lần.
- Trùng khóa, cùng nội dung: không ghi trùng. Trùng khóa, khác nội dung: **XUNG ĐỘT**. Đơn vị đó không được ghi, chương trình trả mã 10 và chờ quyết định hai người (người đề xuất khác người duyệt). Bản bị thay luôn được lưu trong `_xungDot`.
- Nguồn gốc lưu trong `_nguonGoc`, nội dung hồ sơ không bị sửa.
- **Nhật ký chuyển đổi mã hóa** ghi trạng thái TRƯỚC của nguồn và đích từng đơn vị. Nhờ đó vẫn đối soát độc lập được khi bị ngắt giữa chừng, khi chạy lại hoặc khi chạy ở tiến trình khác.
- **Đối soát độc lập** (`doiSoatDocLap`) kiểm từng hồ sơ theo khóa, từng trường lồng và mảng, số lượng, hồ sơ đích có trước, hồ sơ thường còn ở vùng chung, trùng lặp, thừa, và rò rỉ còn lại. Mỗi lỗi ghi kèm đường dẫn; lệnh trả mã 11.
- **Cổng mở lại**: `auth-cli khoi-phuc` yêu cầu biên bản chuyển đổi có HMAC, đối soát sạch, 0 xung đột, 0 giá trị chờ, và nội dung đích phải khớp dấu vết. Thiếu một điều kiện thì trả mã 15.
- Chưa có bằng chứng tệp vật lý trên Drive bị xóa. Lỗi chỉ làm mất **tham chiếu**.

## 2. Tám ca TCH-R
`saoLuu()` trong bộ thử tự liệt kê collection gốc cố định và bỏ sót `po_track/PO2027001/lines/0`.

Sửa: dùng đúng cơ chế sao lưu/khôi phục của ứng dụng (`qa-emulator/sao-luu-emu.mjs`):
1. kiểm kê cây nhiều cấp, gồm cha ảo;
2. chạy chu kỳ sao lưu;
3. `restoreRun` với phạm vi đã xác minh, vào **project đích riêng** đã kiểm là trống;
4. chạy ma trận 18 phép × 8 vai trò **ngay tại đích**.

Thêm đối chứng âm `TCH-DC-R`: cố tình bỏ dòng đơn mua khỏi bản sao → bộ thử bắt buộc phải báo thiếu.

## 3. TCH-W4
Việc thử thiếu trường `project`, nên SDK từ chối (invalid-argument) trước khi Rules được đánh giá.

Sửa:
- dựng việc bằng `taoViec` đủ trường như giao diện;
- dùng cùng một QLCT: việc thường **ghi được**; việc mang `budget` hoặc `contract` **bị chặn**;
- `tuChoiDoRules()` chỉ chấp nhận `permission-denied` không kèm thông điệp vượt 1.000 biểu thức. Đối chứng `TCH-DC-W` chứng minh lỗi SDK không được tính là bằng chứng Rules.

## 4. Cảnh báo 1.000 biểu thức (E3, W4)
Thông điệp QA: `create @ L445` chạm giới hạn, `update @ L452` lỗi (do `resource` null), `create` false.

Nghi vấn: quy tắc tạo việc gộp đơn lẫn việc thường, phải gọi `active()`/`exists()`/`get()` và `formCreateOk` trước các điều kiện dữ liệu rẻ.

Tối ưu (không nới quyền): tách thành 2 quy tắc tương đương logic, mỗi quy tắc đặt điều kiện rẻ lên đầu (loại đơn, trường tiền, thành viên).
- ĐƠN: active ∧ thành viên ∧ formCreateOk.
- VIỆC: active ∧ thành viên ∧ không có trường tiền ∧ quyền giao việc.

Bằng chứng: **CHƯA KIỂM THỬ trên Emulator**. Bộ chạy tách log cho phép/từ chối (`E1/tai-chinh-log/`) và ghi mọi dòng "maximum of 1000 expressions" vào `canh-bao-1000-bieu-thuc.txt`. Mọi ca "bị chặn" vì vượt giới hạn sẽ **FAIL**.

## 5. Bộ chạy
- E5 chấp nhận nhầm lần seed đầu mã 3, vì câu lệnh `&&` nối với `test $? -eq 3`. Nay kiểm riêng: lần 1 phải 0, khác 0 thì FAIL ngay; lần 2 phải 3.
- E3 ghi hai pha vào cùng tên biên bản. Nay tách `bien-ban-emulator-nguon.json` và `-dich.json`, không ghi đè; đích không trống thì dừng ngay.
