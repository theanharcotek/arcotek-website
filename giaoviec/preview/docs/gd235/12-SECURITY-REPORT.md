# 12 – Báo cáo bảo mật (GĐ 2.3.5)

## 1. Mã hóa và khóa
- Firestore: AES-256-GCM (thư viện chuẩn Node `crypto`), khóa từ `SAO_LUU_KHOA` (đã có từ 2.3.4.x). Drive: AES-256-GCM theo khối + AAD, scrypt. Tài khoản: AES-256-GCM, tiêu đề `ARCAUTH1`, băm mật khẩu tệp riêng. **Không tự thiết kế thuật toán.**
- Khóa: cụm mật khẩu ≥ 16 ký tự; trên máy: **DPAPI** (chỉ tài khoản Windows đó giải mã); bản giấy trong két (2 bản, 2 người: chủ doanh nghiệp + 1 BGĐ). **Không** lưu cùng thư mục bản sao (CLI từ chối), không vào log (BAT / chay.mjs che `KHOA=`), không vào ZIP.
- Đổi máy sao lưu: cài Node + bộ công cụ → BAT 02 nhập lại cụm mật khẩu từ bản giấy (tạo DPAPI mới) → trỏ cấu hình tới bản dự phòng → BAT 07 kiểm tra.
- Người quản trị kỹ thuật nghỉ việc: đổi cụm mật khẩu (chạy toàn bộ mới với khóa mới, giữ bản cũ tới khi chuỗi mới được xác minh), thu hồi OAuth Drive / tài khoản dịch vụ, đổi mật khẩu tài khoản Windows máy sao lưu, kiểm tra lịch còn chạy (BAT 01), bàn giao bản giấy khóa.

## 2. Phạm vi quyền tối thiểu
Drive sao lưu `drive.readonly`, khôi phục `drive.file`; không `permissions.create`; không bật "bất kỳ ai có liên kết". Graph: 0 quyền. Firebase: tài khoản dịch vụ chỉ dùng trên máy sao lưu (Datastore User cho Firestore đọc; khôi phục chỉ vào Staging / Emulator). Không đưa service account vào frontend / ZIP.

## 3. Chốt chặn chống ghi nhầm production
| Chốt | Nơi |
|---|---|
| `khoi-phuc.mjs` từ chối project production (mã 2), chế độ A cần project khác nguồn và trống | thư viện / CLI (2.3.4.x) |
| `capNhatLienKet` (Drive) chỉ `demo-*` / `staging-*` | drive-lib |
| `khoiPhucTaiKhoan` chỉ `demo-*` / `staging-*` | auth-lib |
| `seed-staging` từ chối production + project ngoài danh sách + demo-* không Emulator; cần gõ lại project ID | staging-235 |
| Khôi phục Drive từ chối thư mục gốc đang dùng | drive-lib |
| Giao diện Backup Manager: không có việc khôi phục thật; danh sách việc cho phép | giao-dien |
| BAT 14 chỉ chạy khi có Emulator, cần gõ `DIEN TAP` | BAT |

## 4. Giao diện cục bộ
Chỉ `127.0.0.1`; mã truy cập ngẫu nhiên (ngoài kho, quyền 0600); cookie HttpOnly SameSite=Strict; so `Host` (chống DNS rebinding), `Origin`, tiêu đề tùy chỉnh (chống CSRF); CSP; không phục vụ tệp tùy ý. Kiểm: QL-07.

## 5. Phân quyền sau phục hồi
Từ chối mặc định khi thiếu hồ sơ; không tự cấp BGĐ; claims nâng quyền bị loại; khóa giữ khóa; đối soát nâng quyền (ca âm tính AUTH-10). Rules không thay đổi trong GĐ này (`security/firestore.rules` giữ nguyên – 1.044 ca liệt kê). Nhân viên thông thường vẫn không xem giá trị hợp đồng / chi phí / lợi nhuận (AUTH-06, FDR-10).

## 6. Quét bí mật gói bàn giao
Mỗi ZIP được quét: không có `private_key`, `BEGIN PRIVATE KEY`, `AIza…` ngoài tệp cấu hình web công khai đã có trong repo, không `refresh_token`, không tệp `.dpapi` / `.enc` thật, không `SAO_LUU_KHOA=` có giá trị. Kết quả ở `SHA256SUMS-GD2.3.5.txt` + báo cáo.

## 7. Rủi ro còn lại
Máy sao lưu bị chiếm quyền khi đang đăng nhập (DPAPI giải mã được) → khuyến nghị: tài khoản Windows riêng cho sao lưu, BitLocker, khóa màn hình. Bản dự phòng trên SharePoint: chỉ chứa dữ liệu **đã mã hóa**; người có quyền SharePoint có thể xóa → giữ thêm ổ ngoài offline.
