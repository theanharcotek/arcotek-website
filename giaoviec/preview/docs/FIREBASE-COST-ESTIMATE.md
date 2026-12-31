> **GĐ 2.3.4.3 (31/12/2026): tài liệu này đã được thay thế bởi bộ tài liệu `docs/gd2343/` (01–18).** Khi có chỗ mâu thuẫn – đặc biệt: "quét cấu trúc" nay là **kiểm kê cây** (cha ảo, ≈ 2 lượt / tài liệu), trạng thái VERIFIED chỉ có sau kiểm kê theo đường dẫn phiên bản 3, kết quả xác minh kiểu cũ coi như CHƯA XÁC MINH, BAT mới đánh số 01–12, hạn mức kiểm lại 31/12/2026 – thì theo tài liệu mới.

# FIREBASE-COST-ESTIMATE – Ước tính lượt đọc/ghi và chi phí Firestore

> **Trạng thái hiện hành: GĐ 2.3.3 – NO-GO.** Kết luận, kết quả kiểm thử và rủi ro hiện hành nằm ở **GD2.3.3-BAO-CAO.md**. Các mục gắn nhãn **[LỊCH SỬ …]** chỉ để đối chiếu, **không còn hiệu lực** nếu mâu thuẫn với bản 2.3.3.

## GĐ 2.3.1 – phương án A (đã làm) – số ĐO mô phỏng
Trang công việc 200 → **100**; việc theo công trình 300 → **150** / nhóm; "tải thêm" đọc một lần; **không bật lưu trữ ngoại tuyến** (không để dữ liệu nhạy cảm trên thiết bị); Dashboard đếm phía máy chủ (aggregation, ~1 lượt đọc / 1.000 tài liệu); tìm kiếm phía máy chủ 2–4 lượt / lần.
| Dữ liệu lớn, đăng nhập + Dashboard | 2.3 | 2.3.1 |
|---|---|---|
| BGĐ | 408 | 313 |
| Quản lý CT | 450 | 303 |
| NV thi công / CHT | 661 | 416 (dữ liệu lớn 2.3.1 gán thêm u3 vào toàn bộ việc lớn để thử tìm kiếm – không so trực tiếp) |
| Kế toán | 404 | 307 |
| Thủ kho | 196 | 199 |
Ước tính theo ngày (giả định như mục dưới, 2 lần mở / người / ngày + ~15.000 cập nhật): **≈ 40.000–45.000 lượt đọc / ngày** – dưới hạn mức miễn phí 50.000 nhưng sát; số thật phải đo trên Staging. Đây là ƯỚC TÍNH từ số đo mô phỏng.

## [LỊCH SỬ 2.3 – xem 2.3.1] GĐ 2.3 – số ĐO trên mô phỏng (tách khỏi số ước tính)
**Cách đo:** bản xem trước, Firestore giả lập đếm số tài liệu trả về (listener chỉ tính tài liệu mới / thay đổi, giống cách Firestore tính phí; `getDocs` / `getDoc` tính đủ). Đây là **số đo mô phỏng**, không phải số đo trên Firebase thật. "Mẫu" = dữ liệu minh họa (~70 công việc, 15 phiếu kho); "Lớn" = thêm 2.000 công việc + 3.000 phiếu kho (`pv-big=1`). Script: `tests/reads23.py`.

| Dữ liệu | Vai trò | Đăng nhập + Dashboard | Mở 1 công trình | Tra cứu | "Tải thêm" công việc | Công việc đã tải | Phiếu kho đã tải |
|---|---|---|---|---|---|---|---|
| Mẫu | BGĐ | 190 | 17 | 0 | — | 68 | 14 |
| Mẫu | Quản lý CT | 75 | 0 | 0 | — | 11 | 14 |
| Mẫu | NV thi công / CHT | 117 | 0 | 0 | — | 33 | 14 |
| Mẫu | Kế toán | 144 | 17 | 0 | — | 28 | 14 |
| Mẫu | Thủ kho | 110 | 0 | 0 | — | 7 | 14 |
| Lớn | BGĐ | 408 | 17 | 0 | 200 | 401 | 100 |
| Lớn | Quản lý CT | 450 | 0 | 0 | — | 300 | 100 |
| Lớn | NV thi công / CHT | 661 | 0 | 0 | 200 | 620 | 100 |
| Lớn | Kế toán | 404 | 17 | 0 | 200 | 402 | 100 |
| Lớn | Thủ kho | 196 | 0 | 0 | — | 7 | 100 |

Nhận xét:
- Phân trang: công việc của tôi 200 / trang (theo dõi trực tiếp), "Tải thêm" đọc 1 lần 200 việc cũ hơn (đo: +200, không đọc lại trang đầu); lịch sử kho 100 phiếu / trang; việc theo công trình của PM / CHT giới hạn 300 / nhóm 30 công trình. Trước khi giới hạn, NV thi công là CHT ở dữ liệu lớn tốn **1.548** lượt đọc khi đăng nhập; sau giới hạn **661**.
- **Tra cứu = 0 lượt đọc** vì chỉ tìm trong dữ liệu đã tải → công việc / đơn cũ ngoài trang đã tải **không tìm thấy**. Đây là giới hạn chức năng mới phát sinh do phân trang; cần chỉ mục tra cứu theo mã (truy vấn `code` theo tiền tố, trong phạm vi Rules) – chưa làm.
- "Mở công trình" 17 lượt với BGĐ / Kế toán (tài chính chỉ tải khi mở công trình); 0 với vai trò không có quyền tài chính.
- Đối soát (D-01..D-04) đọc toàn bộ phiếu kho, sổ giá, bút toán trong phạm vi mỗi lần bấm: ở dữ liệu lớn ≈ 6.000+ lượt / lần → chỉ chạy khi cần, không tự chạy.

### Ước tính theo ngày từ số đo (ƯỚC TÍNH, giả định nêu rõ)
Giả định 50 người: 5 BGĐ / Kế toán (≈ 405 / lần), 5 QLCT (≈ 450), 10 CHT (≈ 660), 2 Thủ kho (≈ 200), 28 NV khác (≈ 250); 2 lần mở ứng dụng / người / ngày; cập nhật trực tiếp + mở công trình ≈ 15.000 / ngày. → **≈ 50.000–55.000 lượt đọc / ngày**, sát hoặc vượt hạn mức miễn phí 50.000 (gói Spark dừng phục vụ khi vượt).

### Phương án chi phí trước khi quyết định Blaze (QĐ 7 – chưa bật)
| Phương án | Tác động | Chi phí ước tính |
|---|---|---|
| A. Giữ Spark + giảm đọc: bật bộ nhớ đệm offline (IndexedDB) để lần mở sau chỉ đọc phần thay đổi; trang 100 thay vì 200; NV chỉ tải việc chưa xong | Ước giảm 30–50% lượt đọc khi mở lại trong ngày | 0 đ; rủi ro: vẫn có thể chạm trần ngày cao điểm |
| B. Blaze có ngân sách cảnh báo (Budget alert 5 USD) | Không dừng phục vụ khi vượt; có Export / PITR chính thức để sao lưu | Phần vượt ≈ vài nghìn lượt / ngày × đơn giá ở §1 → **dưới 1 USD / tháng** ở quy mô hiện tại; sao lưu Export lưu trữ theo dung lượng (vài MB) |
| C. A + B | An toàn nhất | Như B |
Khuyến nghị: làm A ngay (không tốn tiền), quyết định B sau khi có số đo thật trên Staging 1–2 tuần.


> Đây là **ước tính trên giấy** theo cấu trúc truy vấn trong mã nguồn nhánh `ui-v2`, **chưa đo trên Firebase thật** (TEST-CHECKLIST mục 11: CHƯA KIỂM THỬ). Không bật billing.

## 1. Hạn mức và đơn giá (tra ngày 23/12/2026)
- **Miễn phí mỗi ngày** (một database / dự án): 50.000 lượt đọc · 20.000 lượt ghi · 20.000 lượt xóa · 1 GiB lưu trữ · 10 GiB truyền dữ liệu ra / tháng. Hạn mức đặt lại khoảng nửa đêm giờ Thái Bình Dương (khoảng 14–15 giờ chiều giờ Việt Nam).
- **Vượt hạn mức** (cần gói Blaze): khoảng 0,03 USD / 100.000 lượt đọc và 0,09 USD / 100.000 lượt ghi (giá mặc định; vùng Singapore `asia-southeast1` có thể cao hơn một chút; xem bảng giá theo vùng của Google Cloud trước khi quyết định).
- Mỗi truy vấn tính tối thiểu 1 lượt đọc kể cả khi không có kết quả.
- Listener: tính lượt đọc cho mỗi document thêm hoặc sửa trong kết quả. Mất kết nối trên 30 phút thì tính như truy vấn mới.
- Rules có `get()`/`exists()`: mỗi document phụ thuộc tính 1 lượt đọc cho mỗi yêu cầu.
- Sao lưu, PITR, khôi phục **không** có trong hạn mức miễn phí; `gcloud firestore export` cần gói Blaze.

> ⚠️ **Ở gói Spark (miễn phí)**, vượt 50.000 lượt đọc / ngày thì hệ thống **ngừng đọc được dữ liệu đến khi hạn mức đặt lại**, không tự tính tiền. Đây là rủi ro **gián đoạn vận hành**, không chỉ là rủi ro chi phí.

## 2. Lượt đọc mỗi lần mở ứng dụng (theo truy vấn hiện có)

| Dữ liệu | Hiện nay (≈10 người, ~60 việc) | Quy mô mục tiêu – thiết kế hiện tại | Quy mô mục tiêu – sau tối ưu |
|---|---|---|---|
| `users` | 10 | 50 | 50 |
| `templates`, `meta/*` | ~5 | ~30 | ~30 |
| `items` (+ `item_costs` với người có quyền giá) | ~30 | 1.500 (+1.500) | 1.500 (+1.500); có thể bộ nhớ đệm |
| `stock_moves` (giới hạn 500 gần nhất) | ~20 | 500 | 100 (phân trang) |
| `tasks` – nhân viên (việc của mình) | ~20 | ~100 | ~40 (chỉ việc đang mở) |
| `tasks` – **BGĐ (toàn bộ)** | ~60 | **20.000** | ~800 (đang mở + 90 ngày) |
| `projects` | ~12 | 500 (người xem toàn bộ) / ~10 | 150 (đang thực hiện) / ~10 |
| `chats` + 30 tin của phòng đang mở | ~40 | ~120 | ~120 |
| Tài chính công trình (chỉ khi mở CT) | 0 lúc đăng nhập | 0 lúc đăng nhập; ~50–300 / lần mở CT | như trên |
| **Cộng – nhân viên** | ~150 | **~2.300** | **~1.850** (~350 nếu đệm danh mục vật tư) |
| **Cộng – BGĐ** | ~200 | **~24.000** | **~4.300** |

## 3. Ước tính theo ngày (50 người: 5 BGĐ / kế toán xem toàn bộ, 45 nhân viên; mỗi người mở app ~3 lần / ngày; mở chi tiết công trình ~5 lần / người)

| Kịch bản | Lượt đọc / ngày | So với miễn phí 50.000 | Chi phí vượt (gói Blaze) |
|---|---|---|---|
| Hiện nay (~10 người) | ~6.000 | Đạt (~12%) | 0 |
| Quy mô mục tiêu – **thiết kế hiện tại** | 45×3×2.300 + 5×3×24.000 + 50×5×150 ≈ **705.000** | **Vượt ~14 lần** → Spark ngừng chạy trong ngày | ~0,2 USD / ngày ≈ **6–8 USD / tháng** |
| Quy mô mục tiêu – **sau tối ưu** (phân trang việc, đệm vật tư) | 45×3×350 + 5×3×4.300 + 50×5×150 ≈ **150.000** | Vượt ~3 lần | ~0,03 USD / ngày ≈ **1 USD / tháng** |
| Sau tối ưu + đệm offline (persistence) | ~60.000–80.000 | Sát ngưỡng | < 1 USD / tháng |

**Lượt ghi:** 50 người × ~40 thao tác / ngày, mỗi thao tác 1–4 lần ghi (giao dịch kho ghi 4–6 document) ≈ 3.000–6.000 / ngày → trong hạn mức 20.000.
**Lưu trữ:** 20.000 việc × ~5 KB + 100.000 tin × ~0,5 KB + phần còn lại ≈ 200–300 MB → trong hạn mức 1 GiB.
**Rules `get()`:** mỗi yêu cầu thêm 1–3 lượt đọc (users, projects, tasks nguồn). Với ~6.000 lượt ghi và vài nghìn truy vấn / ngày, cộng thêm khoảng 10.000–20.000 lượt đọc / ngày. Đã tính gần đúng trong biên độ trên.

## 4. Kết luận và khuyến nghị
1. **Quy mô hiện tại:** nằm trong gói miễn phí.
2. **Trước khi lên ~50 người / 20.000 việc**, bắt buộc **phân trang `tasks`** (DATA-INTEGRITY mục 5.1). Nếu không, gói Spark sẽ hết hạn mức đọc giữa ngày.
3. **Gói Blaze** (cần anh quyết định, hiện **không bật**):
   - Cần để: sao lưu chuẩn (`firestore export`), PITR, Cloud Functions (ghi sổ phía máy chủ, kiểm tra tổng phân bổ).
   - Chi phí ước tính ở quy mô mục tiêu sau tối ưu: **dưới 2 USD / tháng** cho Firestore (chưa tính Cloud Storage cho bản sao lưu, khoảng 0,02 USD / GB / tháng).
   - Nên đặt **ngân sách cảnh báo** (Budget alert), ví dụ 5 USD / tháng.
4. Apps Script và Gmail có hạn mức riêng (số email gửi / ngày với tài khoản Gmail thường khá thấp). Cần kiểm tra trang hạn mức của Google trước khi tăng số người dùng.
5. **Đo thật** trên staging: Firebase Console → Firestore → Usage trong 1 tuần dùng thử, rồi cập nhật lại bảng này.

## GĐ 2.3.3 – cập nhật
Xem **VAN-HANH-MIEN-PHI.md** và `performance-tests/du-bao.md` (số đo mô phỏng + dự báo 5–50 người, 3 quy mô dữ liệu). Các ước tính cũ ở trên là [LỊCH SỬ].
