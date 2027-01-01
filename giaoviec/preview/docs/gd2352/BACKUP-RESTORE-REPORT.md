# Sao lưu và khôi phục – GĐ 2.3.5.2

## Phạm vi và trạng thái
| Thành phần | Công cụ | Trạng thái bằng chứng |
|---|---|---|
| Firestore | `sao-luu.mjs`, `khoi-phuc.mjs`, `sao-luu-lib.mjs` (kiểm kê cây + chu kỳ + gia tăng) | MÔ PHỎNG đạt (hồi quy 30 bộ mã 0). Emulator: QA 2.3.5.1 đạt E2 10/10, KB200 37/37, E3 ×2; bản 2.3.5.2 **chưa chạy lại** |
| Firebase Authentication | `auth/auth-cli.mjs` (kiểm kê mã hóa, giữ UID, không mật khẩu mặc định) | Auth Emulator thật trong LEGACY / E5 (Firestore giả lập) |
| Google Drive / tệp | `drive/drive-cli.mjs` (SHA, đổi File ID, cập nhật liên kết) | Drive GIẢ LẬP; **chưa có PASS DRIVE THẬT** |
| Liên kết File ID | viết lại khi khôi phục + MIX (hợp nhất theo ID) | MÔ PHỎNG |
| Hồ sơ quyền + ngoại lệ, nhật ký | nằm trong Firestore (users, perm_audit, adjustments) | Q-06: giữ nguyên sau sao lưu + khôi phục |
| Firestore Rules, Indexes, cấu hình | CONFIG trong kho sao lưu, kiểm SHA | MÔ PHỎNG |
| Apps Script | mã nguồn trong repo (`staging/apps-script`) | chưa kiểm Apps Script thật |
| Cấu hình lưu trữ | `quan-ly` (Backup Manager) | Linux + giả lập; chưa chạy trên Windows thật |
| Giải mã / khóa | `khoa-du-phong.mjs` (ARCKEY01, tách 2 phần) | KH-01..08 8/8 MÔ PHỎNG |

## Chính sách an toàn (đã có trong mã)
- Không sửa bản sao gốc; chuyển đổi tài chính chỉ trên đích cô lập `demo-*` / `staging-*`.
- Khôi phục vào đích **trống** (chế độ A). Đích không trống → từ chối.
- Không ghi đè giao dịch sau mốc (DR-14 liệt kê chính xác giao dịch mất).
- Tài khoản chỉ mở sau: Firestore sạch tài chính (mã 14) + biên bản chuyển đổi hợp lệ (mã 15).
- Khóa không xuất dạng rõ trong báo cáo hay log. Mất khóa → báo rõ phần không giải mã được (`khoa-du-phong.mjs mat-khoa`).
- Phân biệt tệp Drive gốc, tệp Google Docs/Sheets (chỉ xuất bản chuyển đổi) và bản xuất.

## Mới ở 2.3.5.2
| Công cụ | Chức năng | Kiểm thử |
|---|---|---|
| `tai-chinh/tach-lib.mjs` | chuyển đổi hợp nhất không ghi đè | MIX 18/18 |
| `tai-chinh/doi-chieu-gia-tri.mjs` | xử lý 81 giá trị | FIN 14/14 |
| `tai-chinh/doi-soat-nghiep-vu.mjs` | đối soát 20 chỉ tiêu | NV 6/6 |
| `khoa-du-phong.mjs` | lưu và khôi phục khóa dự phòng | KH 8/8 |
| `xac-minh-gia-tang.mjs` | xác minh nhiều ngày, con trỏ bền | XM 7/7 |
| `luu-tru/dong-bang.mjs` | lưu trữ đóng băng (nguyên mẫu) | LT 6/6 |

Bộ chạy `qa-emulator/chay-e-2352.sh/.bat` kèm `kiem-ket-qua.mjs`; tự kiểm 13/13.
