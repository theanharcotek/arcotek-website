# ROLLBACK PLAN – Quay lui khi triển khai gặp sự cố

> Nguyên tắc: mọi bước triển khai đều có đường quay lui, và **không xóa dữ liệu cũ cho tới khi bản mới chạy ổn định**. Migration chia 2 pha (sao chép trước, xóa sau) để giai đoạn đầu luôn quay lại được ngay.

## 1. Điều kiện kích hoạt quay lui
- Người dùng không đăng nhập được, hoặc màn hình trắng trên diện rộng.
- Lỗi `permission-denied` khiến nhân viên không xem được công việc hay đơn của mình.
- Dữ liệu tài chính hiển thị cho người không có quyền (**quay lui ngay**).
- Mất hoặc sai số liệu tồn kho, chi phí.

## 2. Thông tin cần có sẵn trước khi triển khai
| Mục | Lưu ở đâu |
|---|---|
| Bản Rules đang chạy | `rules-production-<ngày>.txt` (máy anh) |
| Commit nhánh chính trước khi merge | Ghi trong PR |
| Phiên bản Apps Script đang chạy | Apps Script → Triển khai → Quản lý triển khai |
| Bản sao lưu Firestore | `gs://<bucket>/giaoviec-<ngày>` hoặc thư mục JSON trên máy anh |
| Log các migration | File log do script tạo |

## 3. Quay lui theo từng bước

| Bước đã làm | Cách quay lui | Thời gian | Mất dữ liệu? |
|---|---|---|---|
| Rules mới (6.2 / 6.5) | Firebase Console → Rules → dán bản cũ → Publish | ~2 phút | Không |
| Giao diện mới (6.4) | GitHub: Revert PR → GitHub Pages tự cập nhật | ~5 phút | Không. Dữ liệu ghi thêm (`projectId`, `deps`, collection mới) được giao diện cũ bỏ qua |
| Migration A (sao chép giá) | Không cần: dữ liệu cũ còn nguyên | — | Không |
| Migration B (xóa giá cũ) | Chạy script khôi phục: đọc `item_costs` / `stock_move_costs` ghi ngược vào `items` / `stock_moves` | ~10 phút | Không, nếu Migration A đã chạy đủ |
| Migration C (`projectId` dữ liệu cũ) | Script xóa `projectId` theo log | ~5 phút | Không: trường `project` / `congtrinh` dạng chữ vẫn giữ |
| Apps Script mới | Quản lý triển khai → chọn lại phiên bản cũ | ~2 phút | Không |
| `profile` / `finx` trên users | Giữ nguyên (giao diện cũ không dùng) hoặc xóa trường | — | Không |

## 4. Khôi phục toàn bộ từ bản sao lưu (trường hợp xấu nhất)
1. Tạm khóa ghi: đưa Rules "chỉ đọc" (`allow write: if false`) để không phát sinh dữ liệu mới.
2. Import bản sao lưu vào **dự án staging** trước để kiểm tra.
3. Import vào production: `gcloud firestore import gs://<bucket>/giaoviec-<ngày>` (ghi đè các tài liệu cùng ID, không xóa tài liệu mới phát sinh).
4. Dán lại Rules cũ, revert giao diện, chọn lại Apps Script cũ.
5. Đối chiếu số liệu: số công việc, số đơn, tồn kho của 10 vật tư bất kỳ.
6. Thông báo người dùng nhập lại các thao tác phát sinh trong khoảng thời gian sự cố (nếu có).

## 5. Đã kiểm thử quay lui chưa?
**CHƯA KIỂM THỬ.** Phải diễn tập trên staging (DEPLOYMENT-PLAN bước 4–5) trước khi triển khai production.
