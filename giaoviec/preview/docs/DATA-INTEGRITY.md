> **GĐ 2.3.4.3 (31/12/2026): tài liệu này đã được thay thế bởi bộ tài liệu `docs/gd2343/` (01–18).** Khi có chỗ mâu thuẫn – đặc biệt: "quét cấu trúc" nay là **kiểm kê cây** (cha ảo, ≈ 2 lượt / tài liệu), trạng thái VERIFIED chỉ có sau kiểm kê theo đường dẫn phiên bản 3, kết quả xác minh kiểu cũ coi như CHƯA XÁC MINH, BAT mới đánh số 01–12, hạn mức kiểm lại 31/12/2026 – thì theo tài liệu mới.

# DATA-INTEGRITY – Toàn vẹn dữ liệu và khả năng mở rộng (giai đoạn 2.2)

> **Trạng thái hiện hành: GĐ 2.3.3 – NO-GO.** Kết luận, kết quả kiểm thử và rủi ro hiện hành nằm ở **GD2.3.3-BAO-CAO.md**. Các mục gắn nhãn **[LỊCH SỬ …]** chỉ để đối chiếu, **không còn hiệu lực** nếu mâu thuẫn với bản 2.3.3.

## GĐ 2.3.1
| Mã | Thay đổi |
|---|---|
| D-07 v3 | Tích hợp bản sửa D07 v2 của người rà soát (đối chiếu từng mã, đủ ID cũ, băm lồng nhau) + chuẩn hóa kiểu Firestore (Timestamp, Reference, GeoPoint, Bytes) + **băm nội dung chuẩn hóa** (phát hiện sửa chứng từ dù tổng tiền không đổi) + **bắt buộc số dư đầu kỳ đã được thủ kho và kế toán (2 người khác nhau) xác nhận**; không suy giá trị tồn từ giá nhập gần nhất. 12 ca kiểm thử: `staging/scripts/d07-tests.mjs` |
| D-08 | Phiếu nhận hàng còn "đang ghi" quá 10 phút |
| D-09 | Phiếu nhận kho ↔ phiếu nhập kho (chưa lập phiếu kho; lệch SL theo dòng) |
Quy trình số dư đầu kỳ: `migrate-2.3.mjs --lap-mau-so-du` xuất mẫu (giá trị để trống, giá nhập gần nhất chỉ là gợi ý) → thủ kho kiểm đếm, kế toán đối chiếu chứng từ, điền giá trị → hai người ký biên bản giấy và ghi `confirmed.kho`, `confirmed.ketoan` vào tệp → script từ chối ghi thật nếu thiếu xác nhận, thiếu giá trị, hoặc SL lệch tồn hiện tại.

## [LỊCH SỬ 2.3 – xem 2.3.1] GĐ 2.3 – đối soát đã có (Cài đặt › Đối soát, chạy khi bấm)
| Mã | Đối soát | Cách kiểm | Ai dùng |
|---|---|---|---|
| D-01 | Số lượng tồn kho | Tồn danh mục = tồn cuối sổ kho = SL sổ giá, từng mặt hàng | Thủ kho, BGĐ, Kế toán |
| D-02 | Giá trị tồn ↔ sổ giá | Chuỗi sổ: tồn đầu phiếu sau = tồn cuối phiếu trước (SL và giá trị, lệch ≤ 1 đ); giá trị tồn = sổ giá; tồn 0 thì giá trị 0 | Thủ kho, BGĐ, Kế toán |
| D-03 | Chứng từ ↔ bút toán | Mỗi đơn đã duyệt: đủ bút toán / sổ quỹ / sổ theo dõi theo `postingOps`, đúng số tiền; phát hiện bút toán thừa / trùng; nút "Ghi bổ sung" | Kế toán, BGĐ |
| D-04 | Phiếu xuất ↔ chi phí công trình | Mỗi phiếu xuất / hoàn trả có `px_` / `pn_` đúng giá trị sổ giá | Kế toán, BGĐ |
| D-07 | Trước / sau chuyển đổi | "Tải ảnh chụp số liệu" trên giao diện + `staging/scripts/doi-soat-migration.mjs` (đếm, tổng SL / giá trị / bút toán / sổ quỹ, băm tài liệu ngoài phạm vi chuyển đổi) | Người chạy chuyển đổi |

D-05 (công nợ theo NCC) và D-06 (tạm ứng theo người) chưa làm ở GĐ 2.3.


## 1. Nguyên tắc
1. **Nhập một lần, dùng nhiều nơi:** liên kết bằng ID; tên chỉ là bản chụp để hiển thị.
2. **Chỉ thêm, không sửa lịch sử:** chứng từ đã duyệt, phiếu kho, sổ giá, bút toán, điều chỉnh dự toán, nhật ký phân quyền đều bất biến; sửa sai bằng bút toán đảo hoặc điều chỉnh.
3. **Id theo chứng từ nguồn** (`px_`, `pn_`, `rcv_`, `c_`, `tt_`, `cx_`, `r_`, `adv_`, `pay_`, `set_`): ghi lại nhiều lần cũng không sinh bản ghi trùng.
4. **Ghi cùng giao dịch** khi hai bản ghi phải luôn đi đôi: phiếu kho ↔ sổ giá ↔ chi phí công trình; phiếu thực nhận ↔ chi phí; thay đổi quyền ↔ nhật ký.
5. **Không xóa công trình**, không xóa đơn đã duyệt, không xóa việc đang có việc khác phụ thuộc.

## 2. Liên kết giữa các phân hệ

| Từ → đến | Khóa liên kết | Đổi tên công trình | Xóa / hủy |
|---|---|---|---|
| Công việc → Công trình | `tasks.projectId` (+ `project` chụp tên) | Hiển thị tên mới theo ID | CT không xóa được; trạng thái "Hủy" giữ liên kết |
| Công việc → Mẫu quy trình | Bước được **sao chép** vào công việc | — | Sửa / xóa mẫu không ảnh hưởng việc đã giao |
| Đơn từ → Công trình | `form.data.projectId` (+ `congtrinh` chụp tên) | Chi tiết đơn hiện tên mới và "Tên khi lập đơn" | Đơn đã duyệt bất biến |
| Thanh toán → Đơn mua / Tạm ứng | `refpo`, `refadv` = ID | — | — |
| Phiếu kho → Công trình | `stock_moves.projectId` | Theo ID | Phiếu kho không sửa / xóa |
| Hoàn trả → Phiếu xuất gốc | `retOf` | — | `returned` cập nhật trong giao dịch |
| Chi phí → Chứng từ | `ref`, `refOf`, id bút toán | — | Không xóa; đảo bằng `r_` |
| Tài liệu → Công trình | `projects.docs[]`, file trong công việc / đơn | Theo ID | — |
| Tin nhắn → Công trình | Phòng `prj_<pid>` | Tên phòng đổi theo khi sửa CT | — |
| Người dùng → mọi nơi | `uid`; tên lưu kèm trong log | Đổi tên người: log cũ giữ tên cũ, hiển thị theo `uid` | Không xóa tài khoản; khóa (`active:false`) |

## 3. Cơ chế phát hiện chênh lệch (đối soát)

| Mã | Đối soát | Cách làm | Trạng thái |
|---|---|---|---|
| D-01 | `items.qty` ↔ `item_costs.qty` | Kiểm tra trong mỗi giao dịch kho (cảnh báo khi lệch) + script đối soát toàn bộ | Cảnh báo: **đã có**; script: **thiết kế** |
| D-02 | Σ giá trị tồn (`item_costs.value`) ↔ Σ (nhập − xuất) trong sổ giá | Script đọc `stock_move_costs`, cộng theo vật tư | **Thiết kế** |
| D-03 | Đơn đã duyệt ↔ bút toán (`c_`, `tt_`, `fin_tx`) | Danh sách đơn duyệt xong mà thiếu bút toán → kế toán bấm "ghi bổ sung" (cùng id nên không trùng) | **Thiết kế**, chưa có màn hình |
| D-04 | Phiếu xuất có CT ↔ bút toán `px_` | Rules bắt buộc ghi cùng giao dịch → không thể lệch với phiếu mới; phiếu cũ đối soát khi migration | **Đã có** (Rules) |
| D-05 | Dữ liệu cũ chưa có `projectId` | Cài đặt → Dữ liệu cũ chưa gắn công trình (chạy thử, chỉ đọc) | **Đã có** |
| D-06 | Mảng tăng không giới hạn trong `projects` (`docs`, `maint`, `repairs`) | Chuyển sang subcollection `projects/{pid}/docs`, `/maint`, `/repairs` | **Thiết kế**, chưa làm |
| D-07 | Số lượng và tổng giá trị trước / sau migration | Script in số bản ghi, Σ giá trị, mã băm (hash) từng collection trước và sau | **Thiết kế** (DEPLOYMENT-PLAN) |

## 4. Khả năng mở rộng (50 nhân viên, 500 công trình, 20.000 công việc, 10.000 phiếu, 100.000 tin nhắn)

| Hạng mục | Hiện trạng | Đánh giá | Đề xuất / đã làm |
|---|---|---|---|
| Giới hạn 1 MiB / document | `tasks.log[]` (nhật ký + file đính kèm) tăng theo số lần báo cáo | Một việc 200 lần báo cáo × ~1 KB ≈ 200 KB: an toàn; việc kéo dài nhiều năm có thể chạm giới hạn | Chuyển `log` sang subcollection `tasks/{id}/log` khi vượt ~300 dòng (thiết kế) |
| Mảng không giới hạn | `projects.docs/maint/repairs`, `project_budget.lines` (nhỏ) | `docs` có thể lớn | D-06 |
| Danh sách công việc | **BGĐ tải toàn bộ `tasks`** (20.000 bản ≈ 20.000 lượt đọc mỗi lần mở app) | **Không đạt** ở quy mô này | Chỉ tải việc đang mở + việc đóng trong 90 ngày; việc cũ tra cứu theo trang (cần index `open`+`due`). **Chưa làm** |
| Phiếu kho | `stock_moves` giới hạn 500 phiếu gần nhất | Đạt | Thêm "Tải thêm" theo trang |
| Sổ giá phiếu kho | 2.1: tải toàn bộ `stock_move_costs`. **2.2: chỉ tải khi in hoặc xem phiếu** | Đạt | Đã làm |
| Công trình | 500 document, tải một lần | Đạt (~500 lượt đọc / lần mở với người xem toàn bộ) | Có thể lọc theo trạng thái đang thực hiện |
| Tài chính công trình | 2.1: 4 listener × mọi công trình khi đăng nhập. **2.2: chỉ công trình đang mở** | Đạt | Đã làm |
| Tin nhắn | Phân trang 30 tin / phòng | Đạt | — |
| Danh mục vật tư | `items` + `item_costs` tải toàn bộ (vài nghìn) | Đạt | — |
| Composite index | Hiện chỉ dùng truy vấn một điều kiện + orderBy cùng trường | Đạt | Khi phân trang công việc cần: `tasks(memberUids array, open asc, due asc)`, `tasks(projectId asc, open asc, due asc)` |
| Cập nhật đồng thời | Kho, mã công trình, công việc: `runTransaction`; phân quyền: batch + `getAfter`; điều chỉnh dự toán: duyệt một lần (`status == pending`) | Đạt về thiết kế | Kiểm thử tranh chấp: **CHƯA KIỂM THỬ** |
| Lịch sử | Subcollection chỉ thêm (`adjustments`, `entries`, `perm_audit`, `receipts`, `fin_tx`) | Đạt | Chính sách lưu trữ: giữ vĩnh viễn; xuất lưu trữ năm cũ ra file (thiết kế) |

## 5. Việc chưa làm (để triển khai được ở quy mô lớn)
1. Phân trang `tasks` (ưu tiên cao nhất về chi phí đọc).
2. Subcollection cho `projects.docs/maint/repairs`, `tasks.log`.
3. Màn đối soát D-02, D-03.
4. Script đối soát và migration có dry-run, hash trước / sau.

## GĐ 2.3.3 – bổ sung
- Phiếu nhận: đầu phiếu ↔ dòng ↔ bút toán đếm và cộng **phía máy chủ** (Rules); không còn phiếu rỗng "đang ghi" vô hạn (tự hủy khi bị từ chối dòng đầu; quá 24 giờ BGĐ đóng).
- Đối soát mới D-10 (đầu phiếu ↔ dòng ↔ bút toán, kể cả phiếu bị từ chối / một phần / hủy), D-11 (lũy kế ↔ tổng SL dòng phiếu).
- Chuyển đổi: kế hoạch ban đầu lưu một lần, mỗi lượt một tệp kế hoạch + nhật ký JSONL (không bị lượt cuối ghi đè); đối soát từng mã xuất CSV.
- Khôi phục giữ giao dịch sau mốc sao lưu (SAO-LUU-KHOI-PHUC.md).
