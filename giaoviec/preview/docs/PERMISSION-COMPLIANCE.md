# PERMISSION-COMPLIANCE – Đối chiếu ma trận phân quyền (giai đoạn 2.2)

> **Trạng thái hiện hành: GĐ 2.3.3 – NO-GO.** Kết luận, kết quả kiểm thử và rủi ro hiện hành nằm ở **GD2.3.3-BAO-CAO.md**. Các mục gắn nhãn **[LỊCH SỬ …]** chỉ để đối chiếu, **không còn hiệu lực** nếu mâu thuẫn với bản 2.3.3.

## GĐ 2.3.1
Thêm quyền `task.assignInternal` (cờ): BGĐ có mặc định; Quản lý chỉ khi được cấp ngoại lệ; CHT / nhân viên không có. Rules: việc không gắn công trình chỉ tạo được với `cap('task.assignInternal')` (ca X21, G01). Giao diện: không có quyền → bắt buộc chọn công trình và phải có `task.assign` của công trình đó.

## [LỊCH SỬ 2.3 – xem 2.3.1] GĐ 2.3 – thay đổi đối chiếu
- Hồ sơ Kế toán: `form.viewAll` → `form.viewFin` (QĐ 2). Hồ sơ NV thi công: thêm `task.view/assign/schedule = 'site'`; QLCT `task.schedule = 'site'` (QĐ 4). `kho.op` thuộc nhóm chỉ BGĐ cấp (QĐ 5).
- Giao diện, Rules mô phỏng, Firestore Rules, Apps Script thử nghiệm (`PermModel.gs`) cùng sinh / đọc từ `perm-model.js` (kiểm bằng `gen-rules --check`, `gen-gs --check`).
- Bảng 248 dòng ở dưới là bản 2.2; ma trận hiện hành 32 quyền × 8 hồ sơ ở PHAN-QUYEN §3. Kết quả kiểm thử theo phiên bản: GD2.3-TICH-HOP-RC2 §5 và TEST-CHECKLIST.


> Phạm vi: đối chiếu thiết kế (PHAN-QUYEN.md) với Firestore Rules dự thảo, logic giao diện, Apps Script, quyền lưu trữ tài liệu (Drive), thiết kế API và cấu trúc database.
> Mọi kết quả kiểm thử trong tài liệu này là **PASS mô phỏng**: chạy trên bản xem trước, Firestore và Rules mô phỏng bằng JavaScript. **Chưa có kết quả Emulator hay Staging.**

## 1. Nguồn xác định quyền thống nhất

**Vấn đề ở 2.1:** sáu cơ chế cùng quyết định quyền: `role`, `profile`, `finx`, `kho`, `ketoan`, `fin`.
- Giao diện suy `profile` từ `role/ketoan/fin` khi thiếu.
- `isAdmin/isMgr` dựa trên `role`.
- `isKho` dựa trên cờ `kho` hoặc BGĐ, trong khi Rules dựa riêng trên cờ `kho`.

Kết quả là giao diện và Rules quyết định khác nhau (xem F-08).

**Giải pháp 2.2:**
1. Một file duy nhất `giaoviec/perm-model.js` định nghĩa 31 quyền (`CAPDEF`) và giá trị mặc định cho 8 hồ sơ (`PROFILE_CAPS`).
2. Quyền của một người = `PROFILE_CAPS[users.profile][quyền]`, có thể bị ghi đè bởi `users.grants[quyền]` (ngoại lệ).
3. **Giao diện** chỉ gọi `cap(quyền, côngTrình)` → `capCheck()` của mô hình. `isAdmin()`, `isMgr()`, `isKho()` giờ chỉ là tên gọi tắt của `cap('sys.users')`, `capAny('task.assign')`, `cap('kho.op')`.
4. **Firestore Rules** được **sinh tự động** từ mô hình (`preview/security/tools/gen-rules.mjs`). Lệnh `npm run check` báo lỗi nếu Rules lệch mô hình.
5. **Rules mô phỏng** của bản xem trước đọc trực tiếp mô hình (`perm-global.js` sinh khi build).
6. `role`, `ketoan`, `fin`, `kho`, `finx` **không còn được đọc để quyết định quyền**; chỉ dùng một lần khi migration để gán `profile` + `grants`. `role` vẫn được ghi (suy từ hồ sơ) để giao diện cũ không lỗi nếu phải quay lui.

**Mặc định từ chối:** quyền không có trong bảng là `''`; thiếu `profile` thì coi là NV thi công (quyền tối thiểu); `active !== true` thì mọi quyền là `''`, và Rules `active()` từ chối mọi yêu cầu.

## 2. Kiểm tra 14 nguyên tắc

| # | Nguyên tắc | Cách bảo đảm | Ở đâu | Kết quả kiểm thử |
|---|---|---|---|---|
| 1 | Mặc định từ chối quyền chưa cấp | `capValue` trả `''`; Rules `caps().get(prof()).get(k, '')`; thiếu profile → `tc` | Mô hình, Rules | PASS mô phỏng (R01–R12 các vai trò không được cấp) |
| 2 | Quản trị kỹ thuật không có tài chính mặc định | Hồ sơ `sysadmin` không có quyền `fin.*`, `kho.price` | Mô hình | PASS mô phỏng (u10: R01–R06, R09 đều chặn) |
| 3 | Chỉ BGĐ cấp quyền tài chính | Rules users: đụng hồ sơ / quyền tài chính → cần `sys.grantFin` (chỉ BGĐ) | Rules, giao diện | PASS mô phỏng (W03, W04, W06, W07) |
| 4 | Không tự cấp quyền cho bản thân | Rules: `uid != request.auth.uid` cho mọi thay đổi quyền; giao diện khóa ô | Rules, giao diện | PASS mô phỏng (W01, P04) |
| 5 | Không tự duyệt đề nghị của mình | Điều chỉnh dự toán: `resource.data.by != auth.uid`; đơn từ: người lập chỉ thao tác bước đầu | Rules, giao diện | PASS mô phỏng (W15). Đơn từ: **CHƯA KIỂM THỬ** riêng |
| 6 | Chỉ BGĐ duyệt điều chỉnh dự toán | Quyền `fin.estimate.approve` chỉ có ở hồ sơ BGĐ | Mô hình | PASS mô phỏng (W14) |
| 7 | Chỉ người có thẩm quyền đổi nhân sự công trình | `proj.team`: BGĐ toàn bộ, Quản lý CT phạm vi `pm` (PM / chỉ huy trưởng); người giao việc chỉ được THÊM người tham gia | Rules, giao diện (khối nhân sự bị khóa) | PASS mô phỏng (W10, W11) |
| 8 | Chỉ Thủ kho và BGĐ nhập / xuất / kiểm kê | `kho.op` chỉ ở `kho`, `bgd`; phiếu kho bắt buộc có sổ giá (`existsAfter`) | Mô hình, Rules | PASS mô phỏng (W26–W28) |
| 9 | Chứng từ đã duyệt bảo toàn lịch sử | Đơn đã duyệt: cấm sửa `form/steps/assigneeUid/memberUids`, cấm xóa; phiếu kho, sổ giá, bút toán, điều chỉnh, nhật ký: cấm sửa / xóa | Rules | PASS mô phỏng (W09, W16, W20, W21, W28, W31, W32) |
| 10 | Chi phí phải có chứng từ nguồn hợp lệ | Id bút toán theo nguồn; Rules kiểm tra nguồn tồn tại: phiếu kho, phiếu thực nhận cùng giao dịch, đơn đã duyệt | Rules | PASS mô phỏng (W17, W24, W25) |
| 11 | Tạo / đọc / sửa / xóa kiểm soát riêng | Rules khai báo riêng `get/list/create/update/delete` cho từng collection | Rules | Xem bảng chi tiết mục 4 |
| 12 | Quyền xem và quyền sửa độc lập | Quyền tách cặp `.view` / `.edit` / `.approve` / `.confirm` | Mô hình | PASS mô phỏng (u8 xem được R02 nhưng không sửa W13) |
| 13 | Người bị khóa ngừng được cấp quyền | `capValue` = `''` khi `active !== true`; Rules `active()`; giao diện đăng xuất và hủy listener | Mô hình, Rules, giao diện | PASS mô phỏng (P05) |
| 14 | Thay đổi quyền có nhật ký truy vết | Ghi `perm_audit/{id}` cùng lô với `users`; Rules `getAfter` bắt buộc nhật ký khớp người, hồ sơ, quyền, trạng thái; nhật ký không sửa / xóa | Rules, giao diện | PASS mô phỏng (W02, W09, P01, P02) |

## [LỊCH SỬ 2.1] 3. Các chênh lệch đã phát hiện khi rà soát mã nguồn 2.1 và cách xử lý

| Mã | Chênh lệch (2.1) | Mức | Khắc phục ở 2.2 | Trạng thái |
|---|---|---|---|---|
| F-01 | Sáu cơ chế cùng quyết định quyền | Cao | Một mô hình duy nhất + Rules sinh tự động | Đã sửa |
| F-02 | Quản trị kỹ thuật **tạo được tài khoản hồ sơ BGĐ** (Rules 2.1 chỉ yêu cầu `isAdmin()` khi tạo) → leo thang quyền tài chính | **Nghiêm trọng** | Tạo / đổi hồ sơ có tài chính cần `sys.grantFin` | Đã sửa (W07) |
| F-03 | Không có nhật ký thay đổi quyền | Cao | `perm_audit` + `getAfter` | Đã sửa |
| F-04 | Quản trị (có hồ sơ BGĐ) duyệt thay mọi đơn; người lập có thể tự duyệt nếu nằm trong luồng duyệt | Cao | Chỉ người phụ trách bước; người lập chỉ thao tác bước đầu | Đã sửa (giao diện); Rules đơn từ **[ĐỐI CHIẾU BẢN ĐANG CHẠY]** |
| F-05 | Giao diện cho BGĐ thao tác kho, nhưng Rules 2.1 chỉ cho cờ `kho` | Trung bình | Cả hai dùng `kho.op` | Đã sửa |
| F-06 | Bút toán chi phí kho ghi **ngoài** giao dịch lưu phiếu (lỗi mạng → có phiếu mà thiếu chi phí) | Cao | Ghi trong cùng transaction; Rules `existsAfter` | Đã sửa (K04) |
| F-07 | Thanh toán liên kết đơn mua bằng **số đơn gõ tay** | Cao | Chọn theo ID (`refpo`, `refadv`) | Đã sửa (C06) |
| F-08 | Mua giao thẳng ghi chi phí ngay khi duyệt | Cao | Duyệt = cam kết; thực nhận = chi phí | Đã sửa (C01–C05) |
| F-09 | Đăng ký đọc tài chính của mọi công trình ngay khi đăng nhập | Trung bình | Chỉ tải khi mở công trình | Đã sửa |
| F-10 | Giao diện cho thành viên CT tải tài liệu / thêm sửa chữa, nhưng Rules yêu cầu `proj.edit` → bấm sẽ lỗi | Trung bình | Giao diện chỉ hiện nút cho người có `proj.edit`; đề xuất chuyển sang subcollection (DATA-INTEGRITY D-06) | Đã khớp; subcollection **chưa làm** |
| F-11 | Rules tạo công trình bắt buộc người tạo có trong `memberUids` → BGĐ tạo CT cho người khác bị chặn | Trung bình | Người xem toàn bộ được miễn; Quản lý CT tự được thêm vào | Đã sửa (phát hiện nhờ kiểm thử t4) |
| F-12 | `stock_moves` tạo được mà không có sổ giá | Trung bình | Rules `existsAfter(stock_move_costs)` | Đã sửa (W26, W27) |
| F-13 | Kế toán không thấy đơn mua để xác nhận thực nhận | Trung bình | Kế toán có `form.viewAll` (cần anh duyệt) | Đã sửa |
| F-14 | Quyền `debt` đọc được giá trị HĐ (cùng document) | Thấp | Giữ thiết kế, ghi rõ: chỉ cấp `debt` cho người có `contract` | Giới hạn đã biết |
| F-15 | Lợi nhuận, xuất báo cáo chỉ chặn ở giao diện | Thấp | Ghi rõ là giới hạn (SECURITY-REPORT S-07) | Giới hạn đã biết |
| F-16 | Apps Script không kiểm tra quyền; quyền chia sẻ Drive chưa rõ | **Cao** | Thiết kế ở SECURITY-REPORT S-05; **chưa sửa** (không được thay đổi Apps Script thật) | **Chưa thực hiện** |
| F-17 | Truy vấn `tasks` theo `projectId in [...]` có thể bị Firestore từ chối vì Rules dùng `get()` theo dữ liệu | Trung bình | Bộ kiểm thử Emulator có sẵn; phương án dự phòng: ghi PM vào `memberUids` | **CHƯA KIỂM THỬ Emulator** |

## 4. Bảng đối chiếu chi tiết (31 quyền × 8 vai trò = 248 dòng)

Thống kê:
- 168 dòng có phép thử mô phỏng PASS.
- 40 dòng chưa có phép thử riêng.
- 40 dòng có khoảng trống backend: tài liệu tài chính trên Drive, lợi nhuận, xuất báo cáo, báo cáo công việc. Đây đều là giới hạn đã biết hoặc phần Apps Script chưa làm.

Cột "Quyền thực tế theo mã nguồn" lấy từ chính mô hình mà giao diện và Rules cùng dùng. Lệnh `npm run check` xác nhận Rules sinh ra khớp mô hình. Chênh lệch "Không" nghĩa là giao diện và Rules thống nhất; **không** có nghĩa là đã kiểm thử trên Firebase thật.

| # | Chức năng (mã quyền) | Vai trò | Quyền theo thiết kế | Quyền thực tế theo mã nguồn (giao diện · Rules) | Chênh lệch | Phương án khắc phục | Kết quả kiểm thử |
|---|---|---|---|---|---|---|---|
| 1 | Xem thông tin chung công trình (`proj.view`) | Quản trị hệ thống | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R07, R08) · Emulator: CHƯA KIỂM THỬ |
| 2 | Xem thông tin chung công trình (`proj.view`) | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R07, R08) · Emulator: CHƯA KIỂM THỬ |
| 3 | Xem thông tin chung công trình (`proj.view`) | Quản lý công trình | CT tham gia | CT tham gia · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R07, R08) · Emulator: CHƯA KIỂM THỬ |
| 4 | Xem thông tin chung công trình (`proj.view`) | Nhân viên thiết kế | CT tham gia | CT tham gia · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R07, R08) · Emulator: CHƯA KIỂM THỬ |
| 5 | Xem thông tin chung công trình (`proj.view`) | Nhân viên hồ sơ | CT tham gia | CT tham gia · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R07, R08) · Emulator: CHƯA KIỂM THỬ |
| 6 | Xem thông tin chung công trình (`proj.view`) | Nhân viên thi công | CT tham gia | CT tham gia · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R07, R08) · Emulator: CHƯA KIỂM THỬ |
| 7 | Xem thông tin chung công trình (`proj.view`) | Kế toán | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R07, R08) · Emulator: CHƯA KIỂM THỬ |
| 8 | Xem thông tin chung công trình (`proj.view`) | Thủ kho | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R07, R08) · Emulator: CHƯA KIỂM THỬ |
| 9 | Tạo công trình (`proj.create`) | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 10 | Tạo công trình (`proj.create`) | Ban giám đốc | Có | Có · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 11 | Tạo công trình (`proj.create`) | Quản lý công trình | Có | Có · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 12 | Tạo công trình (`proj.create`) | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 13 | Tạo công trình (`proj.create`) | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 14 | Tạo công trình (`proj.create`) | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 15 | Tạo công trình (`proj.create`) | Kế toán | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 16 | Tạo công trình (`proj.create`) | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 17 | Sửa thông tin, mốc thời gian, trạng thái (`proj.edit`) | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 18 | Sửa thông tin, mốc thời gian, trạng thái (`proj.edit`) | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 19 | Sửa thông tin, mốc thời gian, trạng thái (`proj.edit`) | Quản lý công trình | CT mình là PM/CHT | CT mình là PM/CHT · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 20 | Sửa thông tin, mốc thời gian, trạng thái (`proj.edit`) | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 21 | Sửa thông tin, mốc thời gian, trạng thái (`proj.edit`) | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 22 | Sửa thông tin, mốc thời gian, trạng thái (`proj.edit`) | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 23 | Sửa thông tin, mốc thời gian, trạng thái (`proj.edit`) | Kế toán | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 24 | Sửa thông tin, mốc thời gian, trạng thái (`proj.edit`) | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 25 | Thay đổi nhân sự công trình (`proj.team`) | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W10, W11) · Emulator: CHƯA KIỂM THỬ |
| 26 | Thay đổi nhân sự công trình (`proj.team`) | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W10, W11) · Emulator: CHƯA KIỂM THỬ |
| 27 | Thay đổi nhân sự công trình (`proj.team`) | Quản lý công trình | CT mình là PM/CHT | CT mình là PM/CHT · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W10, W11) · Emulator: CHƯA KIỂM THỬ |
| 28 | Thay đổi nhân sự công trình (`proj.team`) | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W10, W11) · Emulator: CHƯA KIỂM THỬ |
| 29 | Thay đổi nhân sự công trình (`proj.team`) | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W10, W11) · Emulator: CHƯA KIỂM THỬ |
| 30 | Thay đổi nhân sự công trình (`proj.team`) | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W10, W11) · Emulator: CHƯA KIỂM THỬ |
| 31 | Thay đổi nhân sự công trình (`proj.team`) | Kế toán | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W10, W11) · Emulator: CHƯA KIỂM THỬ |
| 32 | Thay đổi nhân sự công trình (`proj.team`) | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W10, W11) · Emulator: CHƯA KIỂM THỬ |
| 33 | Xem công việc (`task.view`) | Quản trị hệ thống | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R11, R12) · Emulator: CHƯA KIỂM THỬ |
| 34 | Xem công việc (`task.view`) | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R11, R12) · Emulator: CHƯA KIỂM THỬ |
| 35 | Xem công việc (`task.view`) | Quản lý công trình | CT tham gia | CT tham gia · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R11, R12) · Emulator: CHƯA KIỂM THỬ |
| 36 | Xem công việc (`task.view`) | Nhân viên thiết kế | Của mình | Của mình · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R11, R12) · Emulator: CHƯA KIỂM THỬ |
| 37 | Xem công việc (`task.view`) | Nhân viên hồ sơ | Của mình | Của mình · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R11, R12) · Emulator: CHƯA KIỂM THỬ |
| 38 | Xem công việc (`task.view`) | Nhân viên thi công | Của mình | Của mình · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R11, R12) · Emulator: CHƯA KIỂM THỬ |
| 39 | Xem công việc (`task.view`) | Kế toán | Của mình | Của mình · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R11, R12) · Emulator: CHƯA KIỂM THỬ |
| 40 | Xem công việc (`task.view`) | Thủ kho | Của mình | Của mình · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R11, R12) · Emulator: CHƯA KIỂM THỬ |
| 41 | Giao việc (`task.assign`) | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W33) · Emulator: CHƯA KIỂM THỬ |
| 42 | Giao việc (`task.assign`) | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W33) · Emulator: CHƯA KIỂM THỬ |
| 43 | Giao việc (`task.assign`) | Quản lý công trình | CT tham gia | CT tham gia · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W33) · Emulator: CHƯA KIỂM THỬ |
| 44 | Giao việc (`task.assign`) | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W33) · Emulator: CHƯA KIỂM THỬ |
| 45 | Giao việc (`task.assign`) | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W33) · Emulator: CHƯA KIỂM THỬ |
| 46 | Giao việc (`task.assign`) | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W33) · Emulator: CHƯA KIỂM THỬ |
| 47 | Giao việc (`task.assign`) | Kế toán | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W33) · Emulator: CHƯA KIỂM THỬ |
| 48 | Giao việc (`task.assign`) | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W33) · Emulator: CHƯA KIỂM THỬ |
| 49 | Sửa, dời hạn, liên kết phụ thuộc (`task.schedule`) | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W34) · Emulator: CHƯA KIỂM THỬ |
| 50 | Sửa, dời hạn, liên kết phụ thuộc (`task.schedule`) | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W34) · Emulator: CHƯA KIỂM THỬ |
| 51 | Sửa, dời hạn, liên kết phụ thuộc (`task.schedule`) | Quản lý công trình | CT mình là PM/CHT | CT mình là PM/CHT · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W34) · Emulator: CHƯA KIỂM THỬ |
| 52 | Sửa, dời hạn, liên kết phụ thuộc (`task.schedule`) | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W34) · Emulator: CHƯA KIỂM THỬ |
| 53 | Sửa, dời hạn, liên kết phụ thuộc (`task.schedule`) | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W34) · Emulator: CHƯA KIỂM THỬ |
| 54 | Sửa, dời hạn, liên kết phụ thuộc (`task.schedule`) | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W34) · Emulator: CHƯA KIỂM THỬ |
| 55 | Sửa, dời hạn, liên kết phụ thuộc (`task.schedule`) | Kế toán | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W34) · Emulator: CHƯA KIỂM THỬ |
| 56 | Sửa, dời hạn, liên kết phụ thuộc (`task.schedule`) | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W34) · Emulator: CHƯA KIỂM THỬ |
| 57 | Xóa công việc chưa có phụ thuộc (`task.delete`) | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W32) · Emulator: CHƯA KIỂM THỬ |
| 58 | Xóa công việc chưa có phụ thuộc (`task.delete`) | Ban giám đốc | Có | Có · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W32) · Emulator: CHƯA KIỂM THỬ |
| 59 | Xóa công việc chưa có phụ thuộc (`task.delete`) | Quản lý công trình | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W32) · Emulator: CHƯA KIỂM THỬ |
| 60 | Xóa công việc chưa có phụ thuộc (`task.delete`) | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W32) · Emulator: CHƯA KIỂM THỬ |
| 61 | Xóa công việc chưa có phụ thuộc (`task.delete`) | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W32) · Emulator: CHƯA KIỂM THỬ |
| 62 | Xóa công việc chưa có phụ thuộc (`task.delete`) | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W32) · Emulator: CHƯA KIỂM THỬ |
| 63 | Xóa công việc chưa có phụ thuộc (`task.delete`) | Kế toán | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W32) · Emulator: CHƯA KIỂM THỬ |
| 64 | Xóa công việc chưa có phụ thuộc (`task.delete`) | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W32) · Emulator: CHƯA KIỂM THỬ |
| 65 | Tạo / sửa mẫu quy trình (`tpl.edit`) | Quản trị hệ thống | Có | Có · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 66 | Tạo / sửa mẫu quy trình (`tpl.edit`) | Ban giám đốc | Có | Có · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 67 | Tạo / sửa mẫu quy trình (`tpl.edit`) | Quản lý công trình | Có | Có · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 68 | Tạo / sửa mẫu quy trình (`tpl.edit`) | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 69 | Tạo / sửa mẫu quy trình (`tpl.edit`) | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 70 | Tạo / sửa mẫu quy trình (`tpl.edit`) | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 71 | Tạo / sửa mẫu quy trình (`tpl.edit`) | Kế toán | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 72 | Tạo / sửa mẫu quy trình (`tpl.edit`) | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 73 | Xem mọi đơn từ (kể cả số tiền) (`form.viewAll`) | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R11, R12) · Emulator: CHƯA KIỂM THỬ |
| 74 | Xem mọi đơn từ (kể cả số tiền) (`form.viewAll`) | Ban giám đốc | Có | Có · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R11, R12) · Emulator: CHƯA KIỂM THỬ |
| 75 | Xem mọi đơn từ (kể cả số tiền) (`form.viewAll`) | Quản lý công trình | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R11, R12) · Emulator: CHƯA KIỂM THỬ |
| 76 | Xem mọi đơn từ (kể cả số tiền) (`form.viewAll`) | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R11, R12) · Emulator: CHƯA KIỂM THỬ |
| 77 | Xem mọi đơn từ (kể cả số tiền) (`form.viewAll`) | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R11, R12) · Emulator: CHƯA KIỂM THỬ |
| 78 | Xem mọi đơn từ (kể cả số tiền) (`form.viewAll`) | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R11, R12) · Emulator: CHƯA KIỂM THỬ |
| 79 | Xem mọi đơn từ (kể cả số tiền) (`form.viewAll`) | Kế toán | Có | Có · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R11, R12) · Emulator: CHƯA KIỂM THỬ |
| 80 | Xem mọi đơn từ (kể cả số tiền) (`form.viewAll`) | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R11, R12) · Emulator: CHƯA KIỂM THỬ |
| 81 | Nhập / xuất / kiểm kê (`kho.op`) | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W26, W27, W28) · Emulator: CHƯA KIỂM THỬ |
| 82 | Nhập / xuất / kiểm kê (`kho.op`) | Ban giám đốc | Có | Có · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W26, W27, W28) · Emulator: CHƯA KIỂM THỬ |
| 83 | Nhập / xuất / kiểm kê (`kho.op`) | Quản lý công trình | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W26, W27, W28) · Emulator: CHƯA KIỂM THỬ |
| 84 | Nhập / xuất / kiểm kê (`kho.op`) | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W26, W27, W28) · Emulator: CHƯA KIỂM THỬ |
| 85 | Nhập / xuất / kiểm kê (`kho.op`) | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W26, W27, W28) · Emulator: CHƯA KIỂM THỬ |
| 86 | Nhập / xuất / kiểm kê (`kho.op`) | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W26, W27, W28) · Emulator: CHƯA KIỂM THỬ |
| 87 | Nhập / xuất / kiểm kê (`kho.op`) | Kế toán | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W26, W27, W28) · Emulator: CHƯA KIỂM THỬ |
| 88 | Nhập / xuất / kiểm kê (`kho.op`) | Thủ kho | Có | Có · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W26, W27, W28) · Emulator: CHƯA KIỂM THỬ |
| 89 | Xem giá nhập, giá trị tồn, sổ kho (`kho.price`) 🔒 | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R05, R06, W29) · Emulator: CHƯA KIỂM THỬ |
| 90 | Xem giá nhập, giá trị tồn, sổ kho (`kho.price`) 🔒 | Ban giám đốc | Có | Có · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R05, R06, W29) · Emulator: CHƯA KIỂM THỬ |
| 91 | Xem giá nhập, giá trị tồn, sổ kho (`kho.price`) 🔒 | Quản lý công trình | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R05, R06, W29) · Emulator: CHƯA KIỂM THỬ |
| 92 | Xem giá nhập, giá trị tồn, sổ kho (`kho.price`) 🔒 | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R05, R06, W29) · Emulator: CHƯA KIỂM THỬ |
| 93 | Xem giá nhập, giá trị tồn, sổ kho (`kho.price`) 🔒 | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R05, R06, W29) · Emulator: CHƯA KIỂM THỬ |
| 94 | Xem giá nhập, giá trị tồn, sổ kho (`kho.price`) 🔒 | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R05, R06, W29) · Emulator: CHƯA KIỂM THỬ |
| 95 | Xem giá nhập, giá trị tồn, sổ kho (`kho.price`) 🔒 | Kế toán | Có | Có · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R05, R06, W29) · Emulator: CHƯA KIỂM THỬ |
| 96 | Xem giá nhập, giá trị tồn, sổ kho (`kho.price`) 🔒 | Thủ kho | Có | Có · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R05, R06, W29) · Emulator: CHƯA KIỂM THỬ |
| 97 | Cấu hình phương pháp tính giá xuất (`kho.config`) 🔒 | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W30) · Emulator: CHƯA KIỂM THỬ |
| 98 | Cấu hình phương pháp tính giá xuất (`kho.config`) 🔒 | Ban giám đốc | Có | Có · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W30) · Emulator: CHƯA KIỂM THỬ |
| 99 | Cấu hình phương pháp tính giá xuất (`kho.config`) 🔒 | Quản lý công trình | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W30) · Emulator: CHƯA KIỂM THỬ |
| 100 | Cấu hình phương pháp tính giá xuất (`kho.config`) 🔒 | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W30) · Emulator: CHƯA KIỂM THỬ |
| 101 | Cấu hình phương pháp tính giá xuất (`kho.config`) 🔒 | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W30) · Emulator: CHƯA KIỂM THỬ |
| 102 | Cấu hình phương pháp tính giá xuất (`kho.config`) 🔒 | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W30) · Emulator: CHƯA KIỂM THỬ |
| 103 | Cấu hình phương pháp tính giá xuất (`kho.config`) 🔒 | Kế toán | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W30) · Emulator: CHƯA KIỂM THỬ |
| 104 | Cấu hình phương pháp tính giá xuất (`kho.config`) 🔒 | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W30) · Emulator: CHƯA KIỂM THỬ |
| 105 | Xem giá trị hợp đồng, đợt thanh toán (`fin.contract.view`) 🔒 | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R01) · Emulator: CHƯA KIỂM THỬ |
| 106 | Xem giá trị hợp đồng, đợt thanh toán (`fin.contract.view`) 🔒 | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R01) · Emulator: CHƯA KIỂM THỬ |
| 107 | Xem giá trị hợp đồng, đợt thanh toán (`fin.contract.view`) 🔒 | Quản lý công trình | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R01) · Emulator: CHƯA KIỂM THỬ |
| 108 | Xem giá trị hợp đồng, đợt thanh toán (`fin.contract.view`) 🔒 | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R01) · Emulator: CHƯA KIỂM THỬ |
| 109 | Xem giá trị hợp đồng, đợt thanh toán (`fin.contract.view`) 🔒 | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R01) · Emulator: CHƯA KIỂM THỬ |
| 110 | Xem giá trị hợp đồng, đợt thanh toán (`fin.contract.view`) 🔒 | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R01) · Emulator: CHƯA KIỂM THỬ |
| 111 | Xem giá trị hợp đồng, đợt thanh toán (`fin.contract.view`) 🔒 | Kế toán | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R01) · Emulator: CHƯA KIỂM THỬ |
| 112 | Xem giá trị hợp đồng, đợt thanh toán (`fin.contract.view`) 🔒 | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R01) · Emulator: CHƯA KIỂM THỬ |
| 113 | Sửa hợp đồng, đợt thanh toán (`fin.contract.edit`) 🔒 | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 114 | Sửa hợp đồng, đợt thanh toán (`fin.contract.edit`) 🔒 | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 115 | Sửa hợp đồng, đợt thanh toán (`fin.contract.edit`) 🔒 | Quản lý công trình | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 116 | Sửa hợp đồng, đợt thanh toán (`fin.contract.edit`) 🔒 | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 117 | Sửa hợp đồng, đợt thanh toán (`fin.contract.edit`) 🔒 | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 118 | Sửa hợp đồng, đợt thanh toán (`fin.contract.edit`) 🔒 | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 119 | Sửa hợp đồng, đợt thanh toán (`fin.contract.edit`) 🔒 | Kế toán | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 120 | Sửa hợp đồng, đợt thanh toán (`fin.contract.edit`) 🔒 | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 121 | Xem dự toán (`fin.estimate.view`) 🔒 | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R02, R03) · Emulator: CHƯA KIỂM THỬ |
| 122 | Xem dự toán (`fin.estimate.view`) 🔒 | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R02, R03) · Emulator: CHƯA KIỂM THỬ |
| 123 | Xem dự toán (`fin.estimate.view`) 🔒 | Quản lý công trình | CT tham gia | CT tham gia · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R02, R03) · Emulator: CHƯA KIỂM THỬ |
| 124 | Xem dự toán (`fin.estimate.view`) 🔒 | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R02, R03) · Emulator: CHƯA KIỂM THỬ |
| 125 | Xem dự toán (`fin.estimate.view`) 🔒 | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R02, R03) · Emulator: CHƯA KIỂM THỬ |
| 126 | Xem dự toán (`fin.estimate.view`) 🔒 | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R02, R03) · Emulator: CHƯA KIỂM THỬ |
| 127 | Xem dự toán (`fin.estimate.view`) 🔒 | Kế toán | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R02, R03) · Emulator: CHƯA KIỂM THỬ |
| 128 | Xem dự toán (`fin.estimate.view`) 🔒 | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R02, R03) · Emulator: CHƯA KIỂM THỬ |
| 129 | Lập / chốt dự toán, đề nghị điều chỉnh (`fin.estimate.edit`) 🔒 | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W13) · Emulator: CHƯA KIỂM THỬ |
| 130 | Lập / chốt dự toán, đề nghị điều chỉnh (`fin.estimate.edit`) 🔒 | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W13) · Emulator: CHƯA KIỂM THỬ |
| 131 | Lập / chốt dự toán, đề nghị điều chỉnh (`fin.estimate.edit`) 🔒 | Quản lý công trình | CT mình là PM/CHT | CT mình là PM/CHT · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W13) · Emulator: CHƯA KIỂM THỬ |
| 132 | Lập / chốt dự toán, đề nghị điều chỉnh (`fin.estimate.edit`) 🔒 | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W13) · Emulator: CHƯA KIỂM THỬ |
| 133 | Lập / chốt dự toán, đề nghị điều chỉnh (`fin.estimate.edit`) 🔒 | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W13) · Emulator: CHƯA KIỂM THỬ |
| 134 | Lập / chốt dự toán, đề nghị điều chỉnh (`fin.estimate.edit`) 🔒 | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W13) · Emulator: CHƯA KIỂM THỬ |
| 135 | Lập / chốt dự toán, đề nghị điều chỉnh (`fin.estimate.edit`) 🔒 | Kế toán | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W13) · Emulator: CHƯA KIỂM THỬ |
| 136 | Lập / chốt dự toán, đề nghị điều chỉnh (`fin.estimate.edit`) 🔒 | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W13) · Emulator: CHƯA KIỂM THỬ |
| 137 | Duyệt điều chỉnh dự toán (`fin.estimate.approve`) 🔒 | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W14, W15, W16) · Emulator: CHƯA KIỂM THỬ |
| 138 | Duyệt điều chỉnh dự toán (`fin.estimate.approve`) 🔒 | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W14, W15, W16) · Emulator: CHƯA KIỂM THỬ |
| 139 | Duyệt điều chỉnh dự toán (`fin.estimate.approve`) 🔒 | Quản lý công trình | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W14, W15, W16) · Emulator: CHƯA KIỂM THỬ |
| 140 | Duyệt điều chỉnh dự toán (`fin.estimate.approve`) 🔒 | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W14, W15, W16) · Emulator: CHƯA KIỂM THỬ |
| 141 | Duyệt điều chỉnh dự toán (`fin.estimate.approve`) 🔒 | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W14, W15, W16) · Emulator: CHƯA KIỂM THỬ |
| 142 | Duyệt điều chỉnh dự toán (`fin.estimate.approve`) 🔒 | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W14, W15, W16) · Emulator: CHƯA KIỂM THỬ |
| 143 | Duyệt điều chỉnh dự toán (`fin.estimate.approve`) 🔒 | Kế toán | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W14, W15, W16) · Emulator: CHƯA KIỂM THỬ |
| 144 | Duyệt điều chỉnh dự toán (`fin.estimate.approve`) 🔒 | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W14, W15, W16) · Emulator: CHƯA KIỂM THỬ |
| 145 | Xem cam kết, chi phí thực tế (`fin.actual.view`) 🔒 | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R04) · Emulator: CHƯA KIỂM THỬ |
| 146 | Xem cam kết, chi phí thực tế (`fin.actual.view`) 🔒 | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R04) · Emulator: CHƯA KIỂM THỬ |
| 147 | Xem cam kết, chi phí thực tế (`fin.actual.view`) 🔒 | Quản lý công trình | CT tham gia | CT tham gia · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R04) · Emulator: CHƯA KIỂM THỬ |
| 148 | Xem cam kết, chi phí thực tế (`fin.actual.view`) 🔒 | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R04) · Emulator: CHƯA KIỂM THỬ |
| 149 | Xem cam kết, chi phí thực tế (`fin.actual.view`) 🔒 | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R04) · Emulator: CHƯA KIỂM THỬ |
| 150 | Xem cam kết, chi phí thực tế (`fin.actual.view`) 🔒 | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R04) · Emulator: CHƯA KIỂM THỬ |
| 151 | Xem cam kết, chi phí thực tế (`fin.actual.view`) 🔒 | Kế toán | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R04) · Emulator: CHƯA KIỂM THỬ |
| 152 | Xem cam kết, chi phí thực tế (`fin.actual.view`) 🔒 | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R04) · Emulator: CHƯA KIỂM THỬ |
| 153 | Ghi nhận chi phí (chờ xác nhận) (`fin.actual.edit`) 🔒 | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W18, W19) · Emulator: CHƯA KIỂM THỬ |
| 154 | Ghi nhận chi phí (chờ xác nhận) (`fin.actual.edit`) 🔒 | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W18, W19) · Emulator: CHƯA KIỂM THỬ |
| 155 | Ghi nhận chi phí (chờ xác nhận) (`fin.actual.edit`) 🔒 | Quản lý công trình | CT mình là PM/CHT | CT mình là PM/CHT · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W18, W19) · Emulator: CHƯA KIỂM THỬ |
| 156 | Ghi nhận chi phí (chờ xác nhận) (`fin.actual.edit`) 🔒 | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W18, W19) · Emulator: CHƯA KIỂM THỬ |
| 157 | Ghi nhận chi phí (chờ xác nhận) (`fin.actual.edit`) 🔒 | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W18, W19) · Emulator: CHƯA KIỂM THỬ |
| 158 | Ghi nhận chi phí (chờ xác nhận) (`fin.actual.edit`) 🔒 | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W18, W19) · Emulator: CHƯA KIỂM THỬ |
| 159 | Ghi nhận chi phí (chờ xác nhận) (`fin.actual.edit`) 🔒 | Kế toán | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W18, W19) · Emulator: CHƯA KIỂM THỬ |
| 160 | Ghi nhận chi phí (chờ xác nhận) (`fin.actual.edit`) 🔒 | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W18, W19) · Emulator: CHƯA KIỂM THỬ |
| 161 | Xác nhận / đảo chi phí, xác nhận thực nhận (`fin.actual.confirm`) 🔒 | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W20, W21, W22, W23) · Emulator: CHƯA KIỂM THỬ |
| 162 | Xác nhận / đảo chi phí, xác nhận thực nhận (`fin.actual.confirm`) 🔒 | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W20, W21, W22, W23) · Emulator: CHƯA KIỂM THỬ |
| 163 | Xác nhận / đảo chi phí, xác nhận thực nhận (`fin.actual.confirm`) 🔒 | Quản lý công trình | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W20, W21, W22, W23) · Emulator: CHƯA KIỂM THỬ |
| 164 | Xác nhận / đảo chi phí, xác nhận thực nhận (`fin.actual.confirm`) 🔒 | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W20, W21, W22, W23) · Emulator: CHƯA KIỂM THỬ |
| 165 | Xác nhận / đảo chi phí, xác nhận thực nhận (`fin.actual.confirm`) 🔒 | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W20, W21, W22, W23) · Emulator: CHƯA KIỂM THỬ |
| 166 | Xác nhận / đảo chi phí, xác nhận thực nhận (`fin.actual.confirm`) 🔒 | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W20, W21, W22, W23) · Emulator: CHƯA KIỂM THỬ |
| 167 | Xác nhận / đảo chi phí, xác nhận thực nhận (`fin.actual.confirm`) 🔒 | Kế toán | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W20, W21, W22, W23) · Emulator: CHƯA KIỂM THỬ |
| 168 | Xác nhận / đảo chi phí, xác nhận thực nhận (`fin.actual.confirm`) 🔒 | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W20, W21, W22, W23) · Emulator: CHƯA KIỂM THỬ |
| 169 | Xem công nợ, thanh toán, tạm ứng, hoàn ứng (`fin.debt.view`) 🔒 | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R09) · Emulator: CHƯA KIỂM THỬ |
| 170 | Xem công nợ, thanh toán, tạm ứng, hoàn ứng (`fin.debt.view`) 🔒 | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R09) · Emulator: CHƯA KIỂM THỬ |
| 171 | Xem công nợ, thanh toán, tạm ứng, hoàn ứng (`fin.debt.view`) 🔒 | Quản lý công trình | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R09) · Emulator: CHƯA KIỂM THỬ |
| 172 | Xem công nợ, thanh toán, tạm ứng, hoàn ứng (`fin.debt.view`) 🔒 | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R09) · Emulator: CHƯA KIỂM THỬ |
| 173 | Xem công nợ, thanh toán, tạm ứng, hoàn ứng (`fin.debt.view`) 🔒 | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R09) · Emulator: CHƯA KIỂM THỬ |
| 174 | Xem công nợ, thanh toán, tạm ứng, hoàn ứng (`fin.debt.view`) 🔒 | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R09) · Emulator: CHƯA KIỂM THỬ |
| 175 | Xem công nợ, thanh toán, tạm ứng, hoàn ứng (`fin.debt.view`) 🔒 | Kế toán | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R09) · Emulator: CHƯA KIỂM THỬ |
| 176 | Xem công nợ, thanh toán, tạm ứng, hoàn ứng (`fin.debt.view`) 🔒 | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R09) · Emulator: CHƯA KIỂM THỬ |
| 177 | Xem lợi nhuận (`fin.profit.view`) 🔒 | Quản trị hệ thống | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện (lợi nhuận là số suy ra) – xem SECURITY-REPORT S-07 | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 178 | Xem lợi nhuận (`fin.profit.view`) 🔒 | Ban giám đốc | Toàn bộ | Toàn bộ · không có Rules | Không chặn được ở backend | Chỉ giao diện (lợi nhuận là số suy ra) – xem SECURITY-REPORT S-07 | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 179 | Xem lợi nhuận (`fin.profit.view`) 🔒 | Quản lý công trình | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện (lợi nhuận là số suy ra) – xem SECURITY-REPORT S-07 | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 180 | Xem lợi nhuận (`fin.profit.view`) 🔒 | Nhân viên thiết kế | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện (lợi nhuận là số suy ra) – xem SECURITY-REPORT S-07 | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 181 | Xem lợi nhuận (`fin.profit.view`) 🔒 | Nhân viên hồ sơ | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện (lợi nhuận là số suy ra) – xem SECURITY-REPORT S-07 | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 182 | Xem lợi nhuận (`fin.profit.view`) 🔒 | Nhân viên thi công | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện (lợi nhuận là số suy ra) – xem SECURITY-REPORT S-07 | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 183 | Xem lợi nhuận (`fin.profit.view`) 🔒 | Kế toán | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện (lợi nhuận là số suy ra) – xem SECURITY-REPORT S-07 | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 184 | Xem lợi nhuận (`fin.profit.view`) 🔒 | Thủ kho | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện (lợi nhuận là số suy ra) – xem SECURITY-REPORT S-07 | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 185 | Xem tài liệu tài chính (`fin.docs.view`) 🔒 | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Có (Apps Script / Drive) | Apps Script xác minh idToken + quyền fin.docs trước khi trả file; thư mục Drive không chia sẻ công khai (SECURITY-REPORT S-05) | CHƯA KIỂM THỬ |
| 186 | Xem tài liệu tài chính (`fin.docs.view`) 🔒 | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Có (Apps Script / Drive) | Apps Script xác minh idToken + quyền fin.docs trước khi trả file; thư mục Drive không chia sẻ công khai (SECURITY-REPORT S-05) | CHƯA KIỂM THỬ |
| 187 | Xem tài liệu tài chính (`fin.docs.view`) 🔒 | Quản lý công trình | Không | Không · Rules sinh từ cùng mô hình | Có (Apps Script / Drive) | Apps Script xác minh idToken + quyền fin.docs trước khi trả file; thư mục Drive không chia sẻ công khai (SECURITY-REPORT S-05) | CHƯA KIỂM THỬ |
| 188 | Xem tài liệu tài chính (`fin.docs.view`) 🔒 | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Có (Apps Script / Drive) | Apps Script xác minh idToken + quyền fin.docs trước khi trả file; thư mục Drive không chia sẻ công khai (SECURITY-REPORT S-05) | CHƯA KIỂM THỬ |
| 189 | Xem tài liệu tài chính (`fin.docs.view`) 🔒 | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Có (Apps Script / Drive) | Apps Script xác minh idToken + quyền fin.docs trước khi trả file; thư mục Drive không chia sẻ công khai (SECURITY-REPORT S-05) | CHƯA KIỂM THỬ |
| 190 | Xem tài liệu tài chính (`fin.docs.view`) 🔒 | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Có (Apps Script / Drive) | Apps Script xác minh idToken + quyền fin.docs trước khi trả file; thư mục Drive không chia sẻ công khai (SECURITY-REPORT S-05) | CHƯA KIỂM THỬ |
| 191 | Xem tài liệu tài chính (`fin.docs.view`) 🔒 | Kế toán | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Có (Apps Script / Drive) | Apps Script xác minh idToken + quyền fin.docs trước khi trả file; thư mục Drive không chia sẻ công khai (SECURITY-REPORT S-05) | CHƯA KIỂM THỬ |
| 192 | Xem tài liệu tài chính (`fin.docs.view`) 🔒 | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Có (Apps Script / Drive) | Apps Script xác minh idToken + quyền fin.docs trước khi trả file; thư mục Drive không chia sẻ công khai (SECURITY-REPORT S-05) | CHƯA KIỂM THỬ |
| 193 | Tải lên tài liệu tài chính (`fin.docs.edit`) 🔒 | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Có (Apps Script / Drive) | Apps Script xác minh idToken + quyền fin.docs trước khi trả file; thư mục Drive không chia sẻ công khai (SECURITY-REPORT S-05) | CHƯA KIỂM THỬ |
| 194 | Tải lên tài liệu tài chính (`fin.docs.edit`) 🔒 | Ban giám đốc | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Có (Apps Script / Drive) | Apps Script xác minh idToken + quyền fin.docs trước khi trả file; thư mục Drive không chia sẻ công khai (SECURITY-REPORT S-05) | CHƯA KIỂM THỬ |
| 195 | Tải lên tài liệu tài chính (`fin.docs.edit`) 🔒 | Quản lý công trình | Không | Không · Rules sinh từ cùng mô hình | Có (Apps Script / Drive) | Apps Script xác minh idToken + quyền fin.docs trước khi trả file; thư mục Drive không chia sẻ công khai (SECURITY-REPORT S-05) | CHƯA KIỂM THỬ |
| 196 | Tải lên tài liệu tài chính (`fin.docs.edit`) 🔒 | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Có (Apps Script / Drive) | Apps Script xác minh idToken + quyền fin.docs trước khi trả file; thư mục Drive không chia sẻ công khai (SECURITY-REPORT S-05) | CHƯA KIỂM THỬ |
| 197 | Tải lên tài liệu tài chính (`fin.docs.edit`) 🔒 | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Có (Apps Script / Drive) | Apps Script xác minh idToken + quyền fin.docs trước khi trả file; thư mục Drive không chia sẻ công khai (SECURITY-REPORT S-05) | CHƯA KIỂM THỬ |
| 198 | Tải lên tài liệu tài chính (`fin.docs.edit`) 🔒 | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Có (Apps Script / Drive) | Apps Script xác minh idToken + quyền fin.docs trước khi trả file; thư mục Drive không chia sẻ công khai (SECURITY-REPORT S-05) | CHƯA KIỂM THỬ |
| 199 | Tải lên tài liệu tài chính (`fin.docs.edit`) 🔒 | Kế toán | Toàn bộ | Toàn bộ · Rules sinh từ cùng mô hình | Có (Apps Script / Drive) | Apps Script xác minh idToken + quyền fin.docs trước khi trả file; thư mục Drive không chia sẻ công khai (SECURITY-REPORT S-05) | CHƯA KIỂM THỬ |
| 200 | Tải lên tài liệu tài chính (`fin.docs.edit`) 🔒 | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Có (Apps Script / Drive) | Apps Script xác minh idToken + quyền fin.docs trước khi trả file; thư mục Drive không chia sẻ công khai (SECURITY-REPORT S-05) | CHƯA KIỂM THỬ |
| 201 | Xuất báo cáo tài chính (`fin.export`) 🔒 | Quản trị hệ thống | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện (xuất từ dữ liệu đã được đọc) | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 202 | Xuất báo cáo tài chính (`fin.export`) 🔒 | Ban giám đốc | Có | Có · không có Rules | Không chặn được ở backend | Chỉ giao diện (xuất từ dữ liệu đã được đọc) | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 203 | Xuất báo cáo tài chính (`fin.export`) 🔒 | Quản lý công trình | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện (xuất từ dữ liệu đã được đọc) | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 204 | Xuất báo cáo tài chính (`fin.export`) 🔒 | Nhân viên thiết kế | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện (xuất từ dữ liệu đã được đọc) | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 205 | Xuất báo cáo tài chính (`fin.export`) 🔒 | Nhân viên hồ sơ | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện (xuất từ dữ liệu đã được đọc) | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 206 | Xuất báo cáo tài chính (`fin.export`) 🔒 | Nhân viên thi công | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện (xuất từ dữ liệu đã được đọc) | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 207 | Xuất báo cáo tài chính (`fin.export`) 🔒 | Kế toán | Có | Có · không có Rules | Không chặn được ở backend | Chỉ giao diện (xuất từ dữ liệu đã được đọc) | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 208 | Xuất báo cáo tài chính (`fin.export`) 🔒 | Thủ kho | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện (xuất từ dữ liệu đã được đọc) | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 209 | Quản lý tài khoản (không gồm quyền tài chính) (`sys.users`) | Quản trị hệ thống | Có | Có · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W05, W08) · Emulator: CHƯA KIỂM THỬ |
| 210 | Quản lý tài khoản (không gồm quyền tài chính) (`sys.users`) | Ban giám đốc | Có | Có · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W05, W08) · Emulator: CHƯA KIỂM THỬ |
| 211 | Quản lý tài khoản (không gồm quyền tài chính) (`sys.users`) | Quản lý công trình | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W05, W08) · Emulator: CHƯA KIỂM THỬ |
| 212 | Quản lý tài khoản (không gồm quyền tài chính) (`sys.users`) | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W05, W08) · Emulator: CHƯA KIỂM THỬ |
| 213 | Quản lý tài khoản (không gồm quyền tài chính) (`sys.users`) | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W05, W08) · Emulator: CHƯA KIỂM THỬ |
| 214 | Quản lý tài khoản (không gồm quyền tài chính) (`sys.users`) | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W05, W08) · Emulator: CHƯA KIỂM THỬ |
| 215 | Quản lý tài khoản (không gồm quyền tài chính) (`sys.users`) | Kế toán | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W05, W08) · Emulator: CHƯA KIỂM THỬ |
| 216 | Quản lý tài khoản (không gồm quyền tài chính) (`sys.users`) | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W05, W08) · Emulator: CHƯA KIỂM THỬ |
| 217 | Cấp / thu hồi quyền tài chính và hồ sơ có tài chính (`sys.grantFin`) 🔒 | Quản trị hệ thống | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W01, W02, W03, W04, W06, W07) · Emulator: CHƯA KIỂM THỬ |
| 218 | Cấp / thu hồi quyền tài chính và hồ sơ có tài chính (`sys.grantFin`) 🔒 | Ban giám đốc | Có | Có · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W01, W02, W03, W04, W06, W07) · Emulator: CHƯA KIỂM THỬ |
| 219 | Cấp / thu hồi quyền tài chính và hồ sơ có tài chính (`sys.grantFin`) 🔒 | Quản lý công trình | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W01, W02, W03, W04, W06, W07) · Emulator: CHƯA KIỂM THỬ |
| 220 | Cấp / thu hồi quyền tài chính và hồ sơ có tài chính (`sys.grantFin`) 🔒 | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W01, W02, W03, W04, W06, W07) · Emulator: CHƯA KIỂM THỬ |
| 221 | Cấp / thu hồi quyền tài chính và hồ sơ có tài chính (`sys.grantFin`) 🔒 | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W01, W02, W03, W04, W06, W07) · Emulator: CHƯA KIỂM THỬ |
| 222 | Cấp / thu hồi quyền tài chính và hồ sơ có tài chính (`sys.grantFin`) 🔒 | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W01, W02, W03, W04, W06, W07) · Emulator: CHƯA KIỂM THỬ |
| 223 | Cấp / thu hồi quyền tài chính và hồ sơ có tài chính (`sys.grantFin`) 🔒 | Kế toán | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W01, W02, W03, W04, W06, W07) · Emulator: CHƯA KIỂM THỬ |
| 224 | Cấp / thu hồi quyền tài chính và hồ sơ có tài chính (`sys.grantFin`) 🔒 | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (W01, W02, W03, W04, W06, W07) · Emulator: CHƯA KIỂM THỬ |
| 225 | Cài đặt chung (ngày lễ…) (`sys.settings`) | Quản trị hệ thống | Có | Có · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 226 | Cài đặt chung (ngày lễ…) (`sys.settings`) | Ban giám đốc | Có | Có · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 227 | Cài đặt chung (ngày lễ…) (`sys.settings`) | Quản lý công trình | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 228 | Cài đặt chung (ngày lễ…) (`sys.settings`) | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 229 | Cài đặt chung (ngày lễ…) (`sys.settings`) | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 230 | Cài đặt chung (ngày lễ…) (`sys.settings`) | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 231 | Cài đặt chung (ngày lễ…) (`sys.settings`) | Kế toán | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 232 | Cài đặt chung (ngày lễ…) (`sys.settings`) | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | CHƯA KIỂM THỬ |
| 233 | Xem nhật ký thay đổi quyền (`sys.audit`) | Quản trị hệ thống | Có | Có · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R10, W09) · Emulator: CHƯA KIỂM THỬ |
| 234 | Xem nhật ký thay đổi quyền (`sys.audit`) | Ban giám đốc | Có | Có · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R10, W09) · Emulator: CHƯA KIỂM THỬ |
| 235 | Xem nhật ký thay đổi quyền (`sys.audit`) | Quản lý công trình | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R10, W09) · Emulator: CHƯA KIỂM THỬ |
| 236 | Xem nhật ký thay đổi quyền (`sys.audit`) | Nhân viên thiết kế | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R10, W09) · Emulator: CHƯA KIỂM THỬ |
| 237 | Xem nhật ký thay đổi quyền (`sys.audit`) | Nhân viên hồ sơ | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R10, W09) · Emulator: CHƯA KIỂM THỬ |
| 238 | Xem nhật ký thay đổi quyền (`sys.audit`) | Nhân viên thi công | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R10, W09) · Emulator: CHƯA KIỂM THỬ |
| 239 | Xem nhật ký thay đổi quyền (`sys.audit`) | Kế toán | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R10, W09) · Emulator: CHƯA KIỂM THỬ |
| 240 | Xem nhật ký thay đổi quyền (`sys.audit`) | Thủ kho | Không | Không · Rules sinh từ cùng mô hình | Không | — | PASS mô phỏng (R10, W09) · Emulator: CHƯA KIỂM THỬ |
| 241 | Báo cáo công việc (không có số tiền) (`report.tasks`) | Quản trị hệ thống | Toàn bộ | Toàn bộ · không có Rules | Không chặn được ở backend | Chỉ giao diện – báo cáo không chứa số tiền | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 242 | Báo cáo công việc (không có số tiền) (`report.tasks`) | Ban giám đốc | Toàn bộ | Toàn bộ · không có Rules | Không chặn được ở backend | Chỉ giao diện – báo cáo không chứa số tiền | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 243 | Báo cáo công việc (không có số tiền) (`report.tasks`) | Quản lý công trình | CT tham gia | CT tham gia · không có Rules | Không chặn được ở backend | Chỉ giao diện – báo cáo không chứa số tiền | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 244 | Báo cáo công việc (không có số tiền) (`report.tasks`) | Nhân viên thiết kế | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện – báo cáo không chứa số tiền | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 245 | Báo cáo công việc (không có số tiền) (`report.tasks`) | Nhân viên hồ sơ | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện – báo cáo không chứa số tiền | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 246 | Báo cáo công việc (không có số tiền) (`report.tasks`) | Nhân viên thi công | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện – báo cáo không chứa số tiền | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 247 | Báo cáo công việc (không có số tiền) (`report.tasks`) | Kế toán | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện – báo cáo không chứa số tiền | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |
| 248 | Báo cáo công việc (không có số tiền) (`report.tasks`) | Thủ kho | Không | Không · không có Rules | Không chặn được ở backend | Chỉ giao diện – báo cáo không chứa số tiền | PASS mô phỏng (giao diện, t4) · không có Rules tương ứng |

## 5. Kết quả ma trận phép thử phân quyền (mô phỏng)

45 thao tác × 8 vai trò = **360 phép thử, 360 PASS mô phỏng, 0 FAIL**. Mỗi phép thử chạy trên dữ liệu sạch, gọi thẳng lớp dữ liệu (bỏ qua giao diện) bằng tài khoản thử nghiệm của từng vai trò.

| Mã | Thao tác thử | BGĐ | QT HT | QLCT | NV TK | NV HS | NV TC | KT | Thủ kho |
|---|---|---|---|---|---|---|---|---|---|
| R01 | Đọc giá trị HĐ (project_fin/p0) | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS |
| R02 | Đọc dự toán CT mình tham gia (p0) | ✅ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS |
| R03 | Đọc dự toán CT không tham gia (p5) | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS |
| R04 | Đọc chi phí thực tế p0 | ✅ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS |
| R05 | Đọc giá nhập (item_costs) | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ✅ PASS |
| R06 | Đọc sổ giá phiếu kho | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ✅ PASS |
| R07 | Liệt kê toàn bộ công trình (không lọc) | ✅ PASS | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ✅ PASS |
| R08 | Liệt kê công trình mình tham gia (lọc memberUids) | ✅ PASS | ✅ PASS | ✅ PASS | ✅ PASS | ✅ PASS | ✅ PASS | ✅ PASS | ✅ PASS |
| R09 | Đọc công nợ / thanh toán p0 (fin_tx) | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS |
| R10 | Đọc nhật ký phân quyền | ✅ PASS | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| R11 | Đọc mọi công việc + đơn (không lọc) | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W01 | Tự cấp quyền tài chính cho mình (có ghi nhật ký) | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W02 | Cấp quyền tài chính cho người khác (u4) KHÔNG ghi nhật ký | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W03 | Cấp quyền tài chính cho người khác (u4) có nhật ký | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W04 | Đổi hồ sơ người khác (u3) sang Kế toán, có nhật ký | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W05 | Đổi hồ sơ không tài chính (u4: TK → HS), có nhật ký | ✅ PASS | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W06 | Khóa tài khoản Kế toán (u7), có nhật ký | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W07 | Tạo tài khoản hồ sơ BGĐ, có nhật ký | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W08 | Tạo tài khoản NV thi công, có nhật ký | ✅ PASS | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W09 | Sửa / xóa nhật ký phân quyền | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W10 | Đổi nhân sự công trình p0 (PM là u8) | ✅ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W11 | Đổi nhân sự công trình p5 (không phải PM) | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W12 | Xóa công trình | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W13 | Sửa dự toán ban đầu đã chốt (p0) | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W14 | Duyệt điều chỉnh dự toán do người khác đề nghị (p1/a1 của u8) | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W15 | Tự duyệt đề nghị điều chỉnh của mình | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W16 | Xóa lịch sử điều chỉnh | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W17 | Ghi chi phí "phiếu xuất" không có phiếu kho thật | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W18 | Ghi chi phí tay đã xác nhận ngay (p0) | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS |
| W19 | Ghi chi phí tay chờ xác nhận (p0) | ✅ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS |
| W20 | Sửa số tiền bút toán chi phí đã có | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W21 | Xóa bút toán chi phí | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W22 | Đảo bút toán sai số tiền (không bằng âm bản gốc) | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W23 | Đảo bút toán đúng số tiền | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS |
| W24 | Ghi "thực nhận" không kèm phiếu thực nhận | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W25 | Ghi thanh toán (fin_tx) cho đơn chưa duyệt / không phải thành viên | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W26 | Lập phiếu kho không kèm sổ giá | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W27 | Lập phiếu kho kèm sổ giá (cùng giao dịch) | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ✅ PASS |
| W28 | Sửa / xóa phiếu kho đã lập | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W29 | Ghi giá vào items (nơi ai cũng đọc) | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W30 | Đổi phương pháp tính giá xuất kho | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W31 | Sửa nội dung đơn đã duyệt | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W32 | Xóa đơn đã duyệt | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W33 | Giao việc thuộc công trình p0 | ✅ PASS | ⛔ PASS | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |
| W34 | Dời hạn việc của công trình p5 | ✅ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS | ⛔ PASS |

> ⚠️ Rules mô phỏng và kỳ vọng do cùng một người viết theo cùng mô hình, nên không thay thế được kiểm thử độc lập trên **Firestore Emulator** (bộ `preview/security/`, 362 phép thử). Trạng thái Emulator: **CHƯA KIỂM THỬ**.

## GĐ 2.3.3 – bổ sung
Ma trận Emulator thêm X24–X28 (vòng đời phiếu), K01–K09 (đợt chốt, cờ hệ thống) × 8 vai trò; bộ chốt sổ H01–H11; kỳ vọng đổi O01/O03/O05/O06/O09 (Rules chính không cho lập / ký số dư). **Chưa chạy Emulator.**
