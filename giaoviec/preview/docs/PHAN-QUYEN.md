# PHÂN QUYỀN – Hệ thống giao việc ARCOTEK (bản 2.2)

> Bản đề xuất, **chưa áp dụng lên hệ thống thật**. Bảng quyền ở mục 3 **sinh tự động** từ `giaoviec/perm-model.js`, là nguồn duy nhất mà giao diện, Rules mô phỏng và Firestore Rules (bản nháp) cùng dùng.
> Đối chiếu chi tiết từng dòng với mã nguồn: **PERMISSION-COMPLIANCE.md**.

## 1. Nguyên tắc
1. **Một nguồn xác định quyền**: `users.profile` (hồ sơ) + `users.grants` (ngoại lệ). `role`, `ketoan`, `fin`, `kho`, `finx` không còn quyết định quyền.
2. **Mặc định từ chối**: quyền không ghi trong bảng = không có; thiếu hồ sơ = quyền tối thiểu; tài khoản khóa = không có quyền nào.
3. **Tách quản trị kỹ thuật và tài chính**: hồ sơ "Quản trị hệ thống" quản lý tài khoản / cài đặt, **không** có quyền tài chính nào và **không** gán được hồ sơ có tài chính.
4. **Chỉ BGĐ cấp quyền tài chính** (`sys.grantFin`); không ai tự sửa quyền của mình; mọi thay đổi quyền / khóa tài khoản phải kèm **nhật ký** (`perm_audit`) trong cùng giao dịch, nhật ký không sửa / xóa.
5. **Xem và sửa độc lập**: mỗi dữ liệu có quyền `.view` riêng với `.edit` / `.approve` / `.confirm`.
6. **Không tự duyệt**; chỉ BGĐ duyệt điều chỉnh dự toán; chỉ BGĐ / PM của công trình đổi nhân sự; chỉ Thủ kho / BGĐ thao tác kho.
7. **Không đưa dữ liệu tài chính về trình duyệt người không có quyền**: số tiền nằm ở collection riêng, giao diện chỉ đăng ký đọc khi có quyền, Rules chặn ở backend.

## 2. Phạm vi
| Ký hiệu | Ý nghĩa |
|---|---|
| T | Toàn bộ (mọi công trình) |
| CT | Công trình mình có trong `memberUids` (nhân sự + người được giao việc) |
| PM | Công trình mình là PM hoặc chỉ huy trưởng |
| M | Của mình / được giao |
| Có | Quyền dạng cờ (không theo công trình) |
| — | Không |

Hồ sơ có ít nhất một quyền 🔒 (BGĐ, Quản lý CT, Kế toán, **Thủ kho** vì có giá nhập) chỉ BGĐ được gán.

## 3. Ma trận quyền mặc định theo hồ sơ (sinh từ perm-model.js)

| Quyền | Mã | Quản trị hệ thống | Ban giám đốc | Quản lý công trình | Nhân viên thiết kế | Nhân viên hồ sơ | Nhân viên thi công | Kế toán | Thủ kho |
|---|---|---|---|---|---|---|---|---|---|
| **Công trình** | | | | | | | | | |
| Xem thông tin chung công trình | `proj.view` | T | T | CT | CT | CT | CT | T | T |
| Tạo công trình | `proj.create` | — | Có | Có | — | — | — | — | — |
| Sửa thông tin, mốc thời gian, trạng thái | `proj.edit` | — | T | PM | — | — | — | — | — |
| Thay đổi nhân sự công trình | `proj.team` | — | T | PM | — | — | — | — | — |
| **Công việc** | | | | | | | | | |
| Xem công việc | `task.view` | T | T | CT | M | M | M | M | M |
| Giao việc | `task.assign` | — | T | CT | — | — | — | — | — |
| Sửa, dời hạn, liên kết phụ thuộc | `task.schedule` | — | T | PM | — | — | — | — | — |
| Xóa công việc chưa có phụ thuộc | `task.delete` | — | Có | — | — | — | — | — | — |
| Tạo / sửa mẫu quy trình | `tpl.edit` | Có | Có | Có | — | — | — | — | — |
| **Đơn từ** | | | | | | | | | |
| Xem mọi đơn từ (kể cả số tiền) | `form.viewAll` | — | Có | — | — | — | — | Có | — |
| **Kho** | | | | | | | | | |
| Nhập / xuất / kiểm kê | `kho.op` | — | Có | — | — | — | — | — | Có |
| Xem giá nhập, giá trị tồn, sổ kho 🔒 | `kho.price` | — | Có | — | — | — | — | Có | Có |
| Cấu hình phương pháp tính giá xuất 🔒 | `kho.config` | — | Có | — | — | — | — | — | — |
| **Tài chính** | | | | | | | | | |
| Xem giá trị hợp đồng, đợt thanh toán 🔒 | `fin.contract.view` | — | T | — | — | — | — | T | — |
| Sửa hợp đồng, đợt thanh toán 🔒 | `fin.contract.edit` | — | T | — | — | — | — | T | — |
| Xem dự toán 🔒 | `fin.estimate.view` | — | T | CT | — | — | — | T | — |
| Lập / chốt dự toán, đề nghị điều chỉnh 🔒 | `fin.estimate.edit` | — | T | PM | — | — | — | T | — |
| Duyệt điều chỉnh dự toán 🔒 | `fin.estimate.approve` | — | T | — | — | — | — | — | — |
| Xem cam kết, chi phí thực tế 🔒 | `fin.actual.view` | — | T | CT | — | — | — | T | — |
| Ghi nhận chi phí (chờ xác nhận) 🔒 | `fin.actual.edit` | — | T | PM | — | — | — | T | — |
| Xác nhận / đảo chi phí, xác nhận thực nhận 🔒 | `fin.actual.confirm` | — | T | — | — | — | — | T | — |
| Xem công nợ, thanh toán, tạm ứng, hoàn ứng 🔒 | `fin.debt.view` | — | T | — | — | — | — | T | — |
| Xem lợi nhuận 🔒 | `fin.profit.view` | — | T | — | — | — | — | — | — |
| Xem tài liệu tài chính 🔒 | `fin.docs.view` | — | T | — | — | — | — | T | — |
| Tải lên tài liệu tài chính 🔒 | `fin.docs.edit` | — | T | — | — | — | — | T | — |
| Xuất báo cáo tài chính 🔒 | `fin.export` | — | Có | — | — | — | — | Có | — |
| **Hệ thống** | | | | | | | | | |
| Quản lý tài khoản (không gồm quyền tài chính) | `sys.users` | Có | Có | — | — | — | — | — | — |
| Cấp / thu hồi quyền tài chính và hồ sơ có tài chính 🔒 | `sys.grantFin` | — | Có | — | — | — | — | — | — |
| Cài đặt chung (ngày lễ…) | `sys.settings` | Có | Có | — | — | — | — | — | — |
| Xem nhật ký thay đổi quyền | `sys.audit` | Có | Có | — | — | — | — | — | — |
| Báo cáo công việc (không có số tiền) | `report.tasks` | T | T | CT | — | — | — | — | — |

## 4. Thay đổi so với bản 2.1
| Nội dung | 2.1 | 2.2 |
|---|---|---|
| Nguồn quyền | 6 cơ chế (role, profile, finx, kho, ketoan, fin) | 1 mô hình (profile + grants) |
| Quản trị kỹ thuật tạo tài khoản BGĐ | Được (lỗ hổng) | Không |
| Nhật ký thay đổi quyền | Không có | Bắt buộc, Rules kiểm tra |
| Xem / sửa | Sửa suy ra từ xem + hồ sơ | Quyền riêng |
| Kế toán xem mọi đơn | Không | Có (`form.viewAll`, cần duyệt) |
| Thủ kho xem mọi công trình | Có (thông tin chung) | Giữ nguyên |
| Hồ sơ Thủ kho | Quản trị gán được | Chỉ BGĐ gán (vì có giá nhập) |
| Duyệt đơn thay | Quản trị có hồ sơ BGĐ duyệt thay được | Không; chỉ người phụ trách bước |

## 5. Giới hạn đã biết
- **Lợi nhuận** là số suy ra; ai có đủ giá trị HĐ + dự toán + chi phí thì tự tính được. `fin.profit.view` chỉ điều khiển hiển thị.
- **Công nợ phải thu** nằm cùng document với giá trị HĐ → chỉ cấp `fin.debt.view` cho người đã có `fin.contract.view`.
- **Xuất báo cáo** chỉ ẩn nút; không ngăn người đã đọc được dữ liệu tự chép.
- **Tài liệu tài chính trên Drive**: Rules chỉ bảo vệ danh mục; file phụ thuộc Apps Script và cách chia sẻ Drive. **Chưa kiểm soát** (SECURITY-REPORT S-05).
- Người duyệt cuối của đơn (không cần quyền tài chính) ghi được bút toán của chính đơn đó (FINANCIAL-WORKFLOW FW-2).

## 6. Kết quả kiểm thử
- **Mô phỏng:** 360/360 PASS (45 thao tác × 8 vai trò) + 5 kịch bản quyền P01–P05 PASS.
- **Emulator:** CHƯA KIỂM THỬ (bộ 362 phép thử giao kèm).
- **Staging:** CHƯA KIỂM THỬ.
