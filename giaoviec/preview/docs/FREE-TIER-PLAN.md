> **GĐ 2.3.4.3 (31/12/2026): tài liệu này đã được thay thế bởi bộ tài liệu `docs/gd2343/` (01–18).** Khi có chỗ mâu thuẫn – đặc biệt: "quét cấu trúc" nay là **kiểm kê cây** (cha ảo, ≈ 2 lượt / tài liệu), trạng thái VERIFIED chỉ có sau kiểm kê theo đường dẫn phiên bản 3, kết quả xác minh kiểu cũ coi như CHƯA XÁC MINH, BAT mới đánh số 01–12, hạn mức kiểm lại 31/12/2026 – thì theo tài liệu mới.

# KẾ HOẠCH VẬN HÀNH MIỄN PHÍ (GĐ 2.3.4)

> Nguyên tắc bắt buộc giữ nguyên: Firebase **Spark miễn phí**; không bật Blaze, không liên kết thẻ, không dùng Cloud Functions hay dịch vụ cần billing. Kết luận hạn mức chi tiết: PERFORMANCE-REPORT.md; ngân sách theo khoản: RESOURCE-BUDGET.md.

## 1. Hạn mức chính thức (đã kiểm nguồn 2026-12-28)

| Dịch vụ | Hạn mức miễn phí | Nguồn |
|---|---|---|
| Firestore (Standard) | 50.000 đọc · 20.000 ghi · 20.000 xóa / ngày; 1 GiB lưu trữ; 10 GiB truyền / tháng; 1 CSDL miễn phí / project; đặt lại ≈ 0 giờ Thái Bình Dương | firebase.google.com/docs/firestore/quotas; cloud.google.com/firestore/pricing |
| Firestore – cách tính đáng chú ý | `count()` tính 1 lượt đọc / 1.000 mục chỉ mục; truy vấn tối thiểu 1 lượt đọc kể cả không có kết quả; Rules đọc tài liệu phụ thuộc tính 1 lượt / tài liệu / yêu cầu | firebase.google.com/docs/firestore/pricing |
| Apps Script (tài khoản gmail.com / Workspace) | thời gian chạy 6 phút / lần; thư 100 / 1.500 người nhận / ngày; URL Fetch 20.000 / 100.000 lần / ngày, POST ≤ 50 MB / lần; 30 lần chạy đồng thời / người; trigger 90 phút / 6 giờ / ngày | developers.google.com/apps-script/guides/services/quotas |
| Google Drive | 15 GB / tài khoản Google miễn phí (dùng chung Gmail, Photos) | **GIẢ ĐỊNH – chưa kiểm lại trong phiên này** |

## 2. Mục tiêu và kết quả (DỰ BÁO – chưa có số Console thật)

Mục tiêu: 7 người, dữ liệu tối đa, ≤ 25.000 đọc / ngày ở mọi loại ngày, kể cả ngày sao lưu.

| Quy mô | 7 người – ngày xấu nhất (thường / tiết kiệm) | Kết luận |
|---|---|---|
| Hiện tại | 11.061 / 8.396 | ĐẠT |
| ¼ tối đa | 22.917 / 21.903 | ĐẠT (sát mục tiêu ngày cao điểm) |
| Tối đa | 42.094 / 32.985 | **CHƯA ĐẠT** – trong hạn mức 50.000 nhưng vượt mục tiêu 25.000 |

## 3. Đã làm ở GĐ 2.3.4

1. **Ảnh chụp danh mục vật tư** (`catalog/vattu` + `vattu-1..k`): Mở Kho 2.030 → 5 lượt đọc (đo mô phỏng). Chỉ trường hiển thị, **không giá**; chỉ script quản trị ghi (Rules `allow write: if false` cho máy khách – 9 phép thử `rules.danhmuc`); ảnh chụp thiếu / cũ > 48 giờ → tự quay về đọc đầy đủ (đúng nhưng tốn). Script `lam-moi-danh-muc.mjs` (gia tăng ~9 lượt đọc, toàn bộ ~2.001) chạy cùng lịch sao lưu.
2. **Mô hình dự báo 23 khoản × 5 loại ngày** + độ nhạy; sửa lỗi kết nối lại bị nhân 0.
3. **Màn Tài nguyên hệ thống**: ước tính theo chi phí đăng nhập **đo ngay phiên đó** (nhãn ƯỚC TÍNH); mức 60% theo dõi · 80% cảnh báo + hỏi xác nhận trước thao tác nặng (kèm số lượt đọc ước tính) · ≥ 90% chỉ BGĐ / quản trị chạy được thao tác nặng (đối soát toàn bộ, đếm tài liệu). **Không** bao giờ bỏ ghi chi phí, nhật ký, kiểm quyền, kiểm toàn vẹn. Không theo dõi bằng ghi / đọc thêm (ước tính tính tại máy). Không tuyên bố số hạn mức còn lại chính xác.
4. Sao lưu có nhật ký xóa – lượt đọc sao lưu được tính vào dự báo (khoản 20–22).

## 4. Đề xuất tiếp (CHƯA LÀM – cần thời gian / quyết định)

| Đề xuất | Tác động dự kiến (DỰ BÁO) | Rủi ro / ghi chú |
|---|---|---|
| Listener **chỉ công trình đang hoạt động** (Chuẩn bị / Đang thực hiện / Tạm dừng / Bảo hành); Hoàn thành / Hủy tải theo trang khi xem, vẫn tìm được, không xóa lịch sử | Đăng nhập BGĐ / Thủ kho giảm tối đa ~500 lượt / phiên ở quy mô tối đa (nếu phần lớn công trình đã hoàn thành) | Nhiều màn đang tra `S.projects[pid]` – cần tải bù theo yêu cầu; phải kiểm hồi quy toàn bộ. Dữ liệu xem trước có 500 CT trạng thái "dang-thi-cong" (không đúng bộ trạng thái) → cần dữ liệu thật để đo |
| Đối soát **theo công trình / khoảng ngày** thay vì toàn bộ | Ngày đối soát quy mô tối đa giảm ~14.000 lượt | Thay đổi cách dùng màn Đối soát (cần BGĐ đồng ý) |
| Bản sao lưu toàn bộ **chia k phần** các đêm liên tiếp khi dữ liệu lớn | Ngày sao lưu không vượt mục tiêu | Chuỗi khôi phục dài hơn (đã hỗ trợ + kiểm C7) |
| Lưu trữ tin nhắn / việc cũ ra Drive (đã có hạ tầng Apps Script) | Giảm lưu trữ, giảm đọc tìm kiếm | Cần quy định thời hạn lưu |

## 5. Google Drive / Apps Script (đánh giá – mục XI)

Giữ nguyên: 12 nhóm tệp (CATS trong `Code.gs`), không chia sẻ công khai, kiểm quyền khi tải lên / tải xuống / xem, tài khoản bị khóa bị từ chối, phạm vi theo công trình, chế độ bảo trì / chốt sổ chặn tải lên và gửi thư (selftest Apps Script 28/28 – PASS MÔ PHỎNG, không chạy trên Apps Script thật).

| Giới hạn | Ảnh hưởng | Đánh giá |
|---|---|---|
| 6 phút / lần chạy | tệp lớn tải lên một lần có thể quá thời gian | Hiện dùng tải lên phiên (`init` → nhận URL tải lên Drive) – tệp đi thẳng lên Drive, Apps Script chỉ cấp phiên |
| POST ≤ 50 MB / lần (URL Fetch) | tệp > 50 MB không thể đi qua Apps Script | đường tải lên phiên Drive không qua giới hạn này (chưa kiểm thật) |
| 100 người nhận thư / ngày (gmail.com) | 7 người × thông báo ⇒ có thể chạm giới hạn ngày cao điểm | đề xuất gộp thông báo; theo dõi `MailApp.getRemainingDailyQuota()` (đã có hành động `quota`) |
| 30 lần chạy đồng thời / người | nhiều người tải cùng lúc | đủ cho 7 người |
| 15 GB Drive (giả định) | ảnh hiện trường, bản vẽ PDF | màn Tài nguyên hỏi dung lượng thật qua Apps Script |
| Tải lại tiếp khi đứt mạng (resume) / chia khúc | tệp lớn qua mạng di động | Drive resumable upload hỗ trợ; **chưa kiểm thật** |

Kích thước tệp 10 MB – 2 GB: **CHƯA KIỂM THỬ thật** (không có Apps Script / Drive thật trong phiên này). Không tuyên bố hỗ trợ 2 GB khi chưa đo. Đề xuất đo trên Staging: 10 MB, 50 MB, 100 MB, 500 MB, 1 GB, 2 GB × (Wi-Fi, 4G), có ngắt mạng giữa chừng.

## 6. Danh mục listener (mục IX – nơi tạo / hủy, chống trùng, giải phóng)

| Listener (app.js) | Tạo khi | Hủy khi | Chống trùng / ghi chú |
|---|---|---|---|
| `users/{uid}` (hồ sơ mình) | đăng nhập | đăng xuất (`stopAll`) | 1 / phiên |
| `users` (danh sách) | `startData` | `stopData` (`S.dataUnsubs`) | 1 / phiên |
| `templates` | `startData` | `stopData` | 1 / phiên |
| `tasks` – trang việc của tôi (50 / tiết kiệm 30) | `startData` | `stopData`; tạo lại khi đổi trang | con trỏ `startAfter` cho "Tải thêm" (đọc 1 lần) |
| `tasks` – đơn mua / vật tư / tài chính (50) | `startData` theo quyền | `stopData` | theo hồ sơ |
| `tasks` theo công trình (≤ 30 mã / truy vấn) | khi danh sách công trình đổi | khi công trình không còn trong phạm vi | `S._ptSubs` theo khóa nhóm |
| `projects` (toàn bộ hoặc theo thành viên) | `startData` | `stopData` | **đề xuất: chỉ công trình đang hoạt động** |
| `meta/holidays` | `startData` | `stopData` | 1 |
| `items` / `catalog` (Kho) | vào Kho / Cài đặt / Chi tiết / Đơn | rời các trang đó (`S._release`) | trạng thái `dang-tai` chống mở 2 lần; ảnh chụp + mã đổi |
| `stock_moves` (50, con trỏ) | vào Kho / Công trình / Cài đặt / Báo cáo | rời trang | `S._release('moves')` |
| tài chính công trình (`project_costs`, `project_budget`, `receipts`, `fin_tx`, …) | mở trang công trình có quyền | rời trang (`S.finUnsubs`) | theo khóa |
| `chats` (của mình) + `chats/all` + `reads/{uid}` | `startData` (tin nhắn) | `stopData` | chưa đọc tính từ `reads` (1 tài liệu) |
| tin nhắn phòng đang mở (30 mới nhất, "Tải thêm" khi cuộn) | mở phòng | đổi / đóng phòng (`room.unsub`) | chỉ 1 phòng; tab ẩn: giữ (đề xuất: tạm dừng khi tab ẩn > 10 phút) |
| khung chat công trình (`S._pcUnsub`) | mở khung | mở khung khác / phần tử biến mất | tự hủy khi không còn phần tử |

Bộ nhớ đệm: chỉ trong phiên (bộ nhớ trình duyệt); đăng xuất / đổi quyền → `stopAll` xóa toàn bộ dữ liệu trong bộ nhớ. Không dùng IndexedDB persistence (tránh lưu dữ liệu nhạy cảm trên máy dùng chung).
