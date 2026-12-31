# 10 – Kiểm kê dữ liệu và phạm vi bảo vệ (GĐ 2.3.5)

| Loại dữ liệu | Nơi lưu | Sao lưu | Xác minh | Khôi phục thử (môi trường) | Còn thiếu |
|---|---|---|---|---|---|
| Công trình, công việc, quy trình, Gantt | Firestore `projects`, `tasks`, `templates` | toàn bộ T7 + gia tăng hằng ngày (mã hóa) | theo nhóm hằng ngày; đầy đủ CN | PASS MÔ PHỎNG (full-dr); Emulator 418/418 ở QA 2.3.4.3 | Staging |
| Dự toán, điều chỉnh, chi phí, công nợ, bút toán, số dư đầu kỳ | `project_budget(/adjustments)`, `project_costs/*/entries`, `project_fin`, `fin_tx`, `opening_balance(/sign)`, `chot_so` | như trên | như trên + đối soát nội tại B-01..B-08 + 9 chỉ tiêu | PASS MÔ PHỎNG (0 lệch) | Staging |
| Kho, mua hàng, phiếu | `items`, `catalog`, `stock_moves`, `item_costs`, `stock_move_costs`, `receipts(/lines)`, `po_track(/lines)`, `po_over`, `doc_links` | như trên | như trên | PASS MÔ PHỎNG | Staging |
| Tin nhắn | `chats/*/messages` | như trên | như trên | PASS MÔ PHỎNG | – |
| Hồ sơ quyền, nhật ký quyền | `users`, `perm_audit` | như trên | + `doiSoatQuyen` | PASS MÔ PHỎNG | Auth Emulator |
| Tài khoản đăng nhập | Firebase Authentication | `auth-cli kiem-ke` (mã hóa) | đối soát quyền sau phục hồi | PASS MÔ PHỎNG; Auth Emulator CHƯA CHẠY | Auth thật, Emulator |
| Nội dung tệp (DWG, DXF, PDF, Word, Excel, dự toán, ZIP/RAR, ảnh khảo sát / thi công / nghiệm thu, video, hợp đồng, phụ lục, báo giá, đơn hàng, hóa đơn, phiếu giao, biên bản, biên lai, hồ sơ thanh toán, đính kèm việc / đơn / tin nhắn, hồ sơ nhân sự trong hệ thống) | Google Drive (thư mục `DRIVE_ROOT_ID/…`) | `drive-cli sao-luu` (gia tăng, mã hóa) | SHA-256 + MD5 Drive | PASS MÔ PHỎNG (Drive giả lập, 1 KB → 2 GB) | **Drive thật** |
| Google Docs / Sheets / Slides | Drive | xuất .docx/.xlsx/.pptx | SHA bản xuất | PASS MÔ PHỎNG | lịch sử phiên bản, bình luận, quyền **không** khôi phục được |
| Rules, cấu hình Firebase, chỉ mục | repo (`security/`, `staging/`) | git + `CONFIG/` (SHA) | SHA | PASS MÔ PHỎNG | – |
| Apps Script (`Code.gs`, `PermModel.gs`) | Apps Script + repo | git | – | – | bản đang chạy trên Google: đối chiếu tay |
| Cấu hình vận hành (`system/*`) | Firestore | như Firestore | tách khỏi đối chiếu nghiệp vụ (đổi sau mốc) | – | – |
| Khóa giải mã | DPAPI + bản giấy két | **không** sao lưu cùng kho | kiểm bằng tệp kiểm khóa | – | quy trình giữ khóa (12-SECURITY) |

Liệt kê collection đầy đủ: `sao-luu-lib.mjs` (`SO_DO`) + kiểm kê cây phát hiện collection / nhóm ngoài sơ đồ. Bảng theo dõi collection chi tiết: `docs/gd2343/BANG-THEO-DOI-COLLECTION.md` (vẫn đúng – GĐ 2.3.5 không thêm collection nghiệp vụ).
