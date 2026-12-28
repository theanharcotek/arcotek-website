# PHÂN QUYỀN – Hệ thống giao việc ARCOTEK (bản 2.3.1)

> **Trạng thái hiện hành: GĐ 2.3.3 – NO-GO.** Kết luận, kết quả kiểm thử và rủi ro hiện hành nằm ở **GD2.3.3-BAO-CAO.md**. Các mục gắn nhãn **[LỊCH SỬ …]** chỉ để đối chiếu, **không còn hiệu lực** nếu mâu thuẫn với bản 2.3.3.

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
| PM | Công trình mình là Quản lý công trình (`team.pm`) |
| HT | Công trình mình là PM **hoặc Chỉ huy trưởng** (`team.lead`) – điều hành hiện trường (GĐ 2.3) |
| M | Của mình / được giao |
| Có | Quyền dạng cờ (không theo công trình) |
| — | Không |

Hồ sơ có ít nhất một quyền 🔒 (BGĐ, Quản lý CT, Kế toán, **Thủ kho** vì có giá nhập) chỉ BGĐ được gán.

## 3. Ma trận quyền mặc định theo hồ sơ (sinh từ perm-model.js – bản 2.3.1)
🔒 = quyền tài chính · ⓑ = chỉ BGĐ cấp. **Mới 2.3.1:** `task.assignInternal` – giao việc nội bộ (không gắn công trình): BGĐ mặc định; Quản lý chỉ khi được cấp ngoại lệ; CHT / nhân viên không có.

| Quyền | Mã | Quản trị hệ thống | Ban giám đốc | Quản lý công trình | Nhân viên thiết kế | Nhân viên hồ sơ | Nhân viên thi công | Kế toán | Thủ kho |
|---|---|---|---|---|---|---|---|---|---|
| Xem thông tin chung công trình | `proj.view` | T | T | CT | CT | CT | CT | T | T |
| Tạo công trình | `proj.create` | — | Có | Có | — | — | — | — | — |
| Sửa thông tin, mốc thời gian, trạng thái | `proj.edit` | — | T | PM | — | — | — | — | — |
| Thay đổi nhân sự công trình | `proj.team` | — | T | PM | — | — | — | — | — |
| Xem công việc | `task.view` | T | T | CT | M | M | HT | M | M |
| Giao việc thuộc công trình | `task.assign` | — | T | CT | — | — | HT | — | — |
| Giao việc nội bộ (không gắn công trình) | `task.assignInternal` | — | Có | — | — | — | — | — | — |
| Sửa, dời hạn, liên kết phụ thuộc | `task.schedule` | — | T | HT | — | — | HT | — | — |
| Xóa công việc chưa có phụ thuộc | `task.delete` | — | Có | — | — | — | — | — | — |
| Tạo / sửa mẫu quy trình | `tpl.edit` | Có | Có | Có | — | — | — | — | — |
| Xem mọi đơn từ (kể cả số tiền, kể cả đơn nhân sự) | `form.viewAll` | — | Có | — | — | — | — | — | — |
| Xem đơn tài chính: mua hàng, vật tư, tạm ứng, thanh toán, công tác có chi phí 🔒 | `form.viewFin` | — | Có | — | — | — | — | Có | — |
| Nhập / xuất / kiểm kê ⓑ | `kho.op` | — | Có | — | — | — | — | — | Có |
| Xem giá nhập, giá trị tồn, sổ kho 🔒 | `kho.price` | — | Có | — | — | — | — | Có | Có |
| Cấu hình phương pháp tính giá xuất 🔒 | `kho.config` | — | Có | — | — | — | — | — | — |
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
| Quản lý tài khoản (không gồm quyền tài chính) | `sys.users` | Có | Có | — | — | — | — | — | — |
| Cấp / thu hồi quyền tài chính và hồ sơ có tài chính 🔒 | `sys.grantFin` | — | Có | — | — | — | — | — | — |
| Cài đặt chung (ngày lễ…) | `sys.settings` | Có | Có | — | — | — | — | — | — |
| Xem nhật ký thay đổi quyền | `sys.audit` | Có | Có | — | — | — | — | — | — |
| Báo cáo công việc (không có số tiền) | `report.tasks` | T | T | CT | — | — | — | — | — |

## 4. Thay đổi GĐ 2.3 (9 quyết định nghiệp vụ)
| QĐ | Nội dung | Thay đổi mô hình / Rules / giao diện |
|---|---|---|
| 2 | Kế toán chỉ xem đơn tài chính + đơn được giao; không xem đơn nhân sự | Bỏ `form.viewAll` khỏi hồ sơ Kế toán; thêm `form.viewFin` (mua, vattu, tamung, thanhtoan, congtac có `hasCost`). Rules `taskRead`; giao diện dùng 2 truy vấn khớp Rules; đơn công tác ghi `hasCost` khi tạo (Rules kiểm đúng với số tiền) |
| 3 | Kế toán không xem lợi nhuận | Giữ: hồ sơ Kế toán không có `fin.profit.view` |
| 4 | Chỉ huy trưởng điều hành hiện trường theo phạm vi, không có toàn bộ quyền PM | `'pm'` = chỉ `team.pm`; phạm vi mới `'site'` = PM hoặc CHT. NV thi công: `task.view / task.assign / task.schedule = 'site'`; QLCT: `task.schedule = 'site'`. CHT **không** sửa CT, không đổi nhân sự, không có tài chính |
| 5 | Chỉ BGĐ cấp hồ sơ Thủ kho | `kho.op` vào nhóm `RESTRICTED_CAPS`; Rules `finCaps()/finProfiles()` sinh từ nhóm này → Quản trị hệ thống không tạo / gán hồ sơ Thủ kho, không cấp ngoại lệ `kho.op` |
| 1, 6–9 | Giá bình quân; nhận ≤ 100% SL đặt; chưa Blaze; người giữ sao lưu; bảo trì ngoài giờ | Xem INVENTORY-COSTING, FINANCIAL-WORKFLOW, FIREBASE-COST-ESTIMATE, STAGING-PLAN |

Kỳ vọng kiểm thử đổi theo quyết định (ghi rõ, không sửa âm thầm): **R12** (Kế toán đọc mọi đơn: cho phép → chặn), **W33** (u3 – CHT của p0 – giao việc p0: chặn → cho phép), **C03** mô phỏng (110% → 100%).

## [LỊCH SỬ 2.1] 4b. Thay đổi so với bản 2.1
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

## GĐ 2.3.3 – chốt sổ, tài nguyên
| Thao tác | Ai |
|---|---|
| Lập / kết thúc đợt chốt sổ, bật / tắt cờ bảo trì | BGĐ (Rules chính) |
| Lập số dư đầu kỳ | Kế toán **được chỉ định** trong đợt (chỉ chế độ chốt sổ) |
| Ký SỐ LƯỢNG → GIÁ TRỊ → PHÊ DUYỆT | Thủ kho → Kế toán → BGĐ **được chỉ định** (chỉ chế độ chốt sổ) |
| Đóng phiếu nhận "một phần" / "hủy" | người lập; BGĐ khi phiếu "đang ghi" quá 24 giờ |
| Màn Tài nguyên hệ thống, chế độ tiết kiệm | BGĐ, quản trị kỹ thuật |

---

## GĐ 2.3.4 – không đổi quyền nghiệp vụ

- Quyền xóa của từng vai trò **giữ nguyên**; chỉ thêm điều kiện "phải ghi nhật ký xóa cùng lô". Không vai trò nào được đọc nhật ký xóa trên giao diện.
- Ảnh chụp danh mục vật tư: mọi tài khoản đang hoạt động đọc được (như danh mục `items` hiện nay), **không có giá** (giá vẫn ở `item_costs`, chỉ `kho.price`). Không máy khách nào ghi được.
- Màn Tài nguyên hệ thống: vẫn chỉ BGĐ / quản trị kỹ thuật. Mức ước tính ≥ 90%: chỉ BGĐ / quản trị chạy được thao tác nặng (đối soát toàn bộ, đếm tài liệu); nhân viên khác được báo tạm hoãn.
- Script quản trị mới (`xoa-quan-tri.mjs`, `lam-moi-danh-muc.mjs`, `sao-luu.mjs`, `khoi-phuc.mjs`) chạy bằng ADC của người chạy trên máy công ty; không có khóa trong mã / ZIP.
