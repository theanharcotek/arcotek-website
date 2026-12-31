# 05 – Phục hồi Firebase Authentication và phân quyền (GĐ 2.3.5)

## 1. Thông tin nằm ở đâu
| Thông tin | Nơi lưu | Sao lưu bằng |
|---|---|---|
| UID, email, tên hiển thị, khóa (disabled), xác minh email, nhà cung cấp đăng nhập, custom claims, băm mật khẩu | **Firebase Authentication** | `auth/auth-cli.mjs kiem-ke` (tệp mã hóa `AUTH/tai-khoan-<ngày>.enc`) |
| Hồ sơ quyền (8 hồ sơ), ngoại lệ (`grants`), trạng thái `active`, phòng ban, công trình được phân công (`projects.memberUids`, `team`), vai trò duyệt (`steps.approver`), nhật ký quyền `perm_audit` | **Firestore** | sao lưu Firestore (toàn bộ / gia tăng) |
| Danh sách 8 hồ sơ và năng lực (`PROFILE_CAPS`) | **Mã nguồn** `perm-model.js` → sinh Rules | git |
| Tài khoản Google Workspace / Microsoft 365 của công ty | Google / Microsoft | ngoài phạm vi – quản trị viên tự quản |

## 2. Cơ chế chính thức được dùng
Admin SDK `listUsers` (kiểm kê) và `importUsers` (nhập lại, **giữ UID**). Băm mật khẩu chỉ nhập được khi có **tham số băm của project** (Console → Authentication → ⋮ → Password hash parameters) – không có thì tài khoản được tạo **không mật khẩu** và người dùng **tự đặt mật khẩu** qua liên kết đặt lại (`generatePasswordResetLink`). Không có mật khẩu mặc định dùng chung, không lưu mật khẩu rõ.

## 3. Bảo vệ dữ liệu xuất
- Tệp kiểm kê mã hóa AES-256-GCM (tiêu đề `ARCAUTH1`, khóa scrypt). Băm mật khẩu (nếu chọn `--kem-bam`) ở **tệp mã hóa riêng** `-bam-mat-khau.enc`.
- Không in email, băm, liên kết đặt lại ra màn hình / nhật ký. Liên kết đặt lại ghi vào tệp mã hóa riêng để trao từng người qua kênh riêng.
- Tệp khóa phải nằm **ngoài** thư mục bản sao (CLI từ chối nếu cùng thư mục). Các tệp này **không** nằm trong gói ZIP bàn giao.

## 4. Quy tắc phục hồi
1. Chỉ ghi vào `demo-*` / `staging-*` (production bị từ chối – mã 3).
2. **Giữ UID gốc**. Nếu buộc đổi UID (`--doi-uid`): bảng ánh xạ cũ → mới; `anhXaUid` sửa **mọi** tham chiếu: ID tài liệu (`users/{uid}`, `reads/{uid}`), chuỗi, phần tử mảng (`memberUids`, `assignees`), khóa map (`comments.{uid}`), cấu trúc lồng sâu (`steps[].approver`, `history[].by`), nhật ký duyệt — so **khớp chính xác** (không so chuỗi con). UID lịch sử không còn tài khoản được **báo**, không bị sửa.
3. Tài khoản **đã khóa trước sự cố vẫn khóa**; tài khoản bị khóa ở đích trong lúc phục hồi **không bị mở**; tài khoản đã có ở đích **không bị ghi đè**.
4. Trùng email khác UID: **không gộp**, đưa vào danh sách xử lý tay.
5. Claims nâng quyền (`admin`, `bgd`, `role`, `profile`, `superuser`) bị **loại**; claims khác (vd `phongBan`) giữ. **Không tự cấp Ban giám đốc.**
6. Thiếu hồ sơ `users/{uid}` → **từ chối mặc định** (Rules: `active()` cần hồ sơ tồn tại và `active == true`).
7. `doiSoatQuyen` so trước / sau: mất tài khoản, đổi hồ sơ, đổi ngoại lệ, tài khoản khóa bị mở, đổi công trình, tài khoản lạ → báo, đếm **nâng quyền**.

## 5. Kiểm thử
| Bộ | Kết quả | Ghi chú |
|---|---|---|
| `auth/auth-tests.mjs` AUTH-01..11 | **11/11 PASS MÔ PHỎNG** | Auth giả lập + **mô hình quyền thật** (`perm-model.js`): 7 nhân sự + kỹ thuật (8 hồ sơ), giữ UID, đổi UID + ánh xạ, khóa, khóa giữa chừng, thiếu hồ sơ, ngoại lệ, không xem tài chính, trùng email, cấp lại, đăng nhập sau phục hồi, claims, production, sai khóa, ca âm tính nâng quyền |
| `qa-emulator/auth-emulator.mjs` | **CHƯA CHẠY** (Emulator bị chặn tải) | Auth Emulator + Firestore Emulator + **Rules thật** + SDK máy khách: đọc đúng việc, không đọc tài chính, không đọc việc ngoài CT, thiếu hồ sơ bị từ chối, đăng nhập qua mã đặt lại |
| `full-dr` bước 9 | PASS MÔ PHỎNG 8/8 đăng nhập | bản Emulator: REST Auth Emulator (CHƯA CHẠY) |
| Firebase Auth thật | **CHƯA KIỂM THỬ** | cần Staging được duyệt |

Lỗi tìm thấy và đã sửa trong GĐ này: bộ kiểm "UID cũ còn lại" so chuỗi con nên báo nhầm `moi-u-bgd` chứa `u-bgd` → đổi sang so khớp chính xác theo ID tài liệu / chuỗi / khóa map.

## 6. Hạn mức Firebase Authentication (kiểm 01/01/2027)
Spark: Tier 1 DAU 3.000 / ngày; đăng nhập 1.600 / phút; tạo tài khoản 100 / giờ / IP; liên kết đặt lại mật khẩu 1.500 / ngày; email đặt lại mật khẩu 150 / ngày; số tài khoản đăng ký không giới hạn. 7 nhân sự dùng < 1% các mức này. Nguồn: firebase.google.com/docs/auth/limits.
