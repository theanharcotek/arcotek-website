# Danh mục dữ liệu và phạm vi sao lưu

> GĐ 2.3.4.3 · nhánh `gd-2343` (từ `f0b3b24`, phiên bản đã kiểm thử độc lập) · ngày 31/12/2026 · **NO-GO production** · Firestore Emulator: **CHƯA CHẠY** ở môi trường Claude (tải bị chặn HTTP 403).

| Nhóm dữ liệu | Nơi lưu | Công cụ sao lưu? | Cách phục hồi / ghi chú |
|---|---|---|---|
| Tài khoản và hồ sơ quyền | users | Có (Firestore) | khôi phục A / B + kiểm 8 vai trò (DR-30) |
| Nhật ký phân quyền | perm_audit | Có | như trên |
| Công trình | projects, project_fin, project_findocs | Có |  |
| Công việc, quy trình, Gantt, phụ thuộc | tasks (deps = Reference), templates | Có | Reference giữ đúng (DR-29) |
| Dự toán ban đầu / điều chỉnh | project_budget, project_budget/*/adjustments | Có |  |
| Chi phí cam kết / thực tế | project_costs/*/entries | Có (khóa: không ghi đè ở chế độ B) |  |
| Công nợ, thanh toán, tạm ứng / hoàn ứng, bút toán | fin_tx | Có (khóa) | bút toán đảo giữ liên kết |
| Sổ kho, giá vật tư | items, catalog, item_costs, stock_move_costs | Có |  |
| Phiếu nhập xuất | stock_moves | Có (khóa) |  |
| Phiếu nhận hàng (dòng, chứng từ dưới dòng) | receipts, receipts/*/lines (+ nhóm con phát hiện bằng kiểm kê) | Có (khóa) | cha ảo được kiểm kê |
| Đơn mua / duyệt vượt | po_track (+lines), po_over | Có |  |
| Chứng từ và liên kết | doc_links | Có |  |
| Tin nhắn | chats, chats/*/messages | Có | chats/*/state (đang gõ) cố ý không sao lưu |
| Nhật ký thay đổi / xóa | _xoa (tombstone), trường _u | Có |  |
| Số dư đầu kỳ, chữ ký | opening_balance (+sign) | Có (khóa) |  |
| Chốt sổ | chot_so | Có (khóa) |  |
| Thiết lập hệ thống | system, meta, reads | Có |  |
| Dữ liệu ngoài sơ đồ | phát hiện bằng kiểm kê cây | Có (chép đủ, cảnh báo cập nhật sơ đồ) |  |
| Firestore Rules / indexes | tệp trong kho mã; `--rules` `--indexes` đính kèm bản sao | Có (tệp) |  |
| Mã Apps Script (Code.gs, PermModel.gs, appsscript.json) | kho mã git + gói bàn giao | Có (mã nguồn) | không đọc từ Apps Script đang chạy |
| Cấu hình ứng dụng | firebase-config.js (không bí mật) | Có (kho mã) |  |
| Firebase Authentication (mật khẩu) | ngoài Firestore | **KHÔNG** | tạo lại tài khoản; xuất bằng `firebase auth:export` cần quyền quản trị – thủ công, không đưa vào gói |
| Google Drive: tệp đính kèm, ảnh, PDF, CAD, hóa đơn, chứng từ thanh toán | Drive | **KHÔNG** (chỉ lưu đường dẫn / mã tệp) | sao chép thư mục Drive định kỳ ra ổ ngoài hoặc Google Takeout (thủ công, miễn phí) |

Sao lưu đường dẫn / URL Drive **không** phải sao lưu nội dung tệp. Thông tin xác thực (khóa tài khoản dịch vụ, cụm mật khẩu) không bao giờ nằm trong bản sao hay gói bàn giao.
