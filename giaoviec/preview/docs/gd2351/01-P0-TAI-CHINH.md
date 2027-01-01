# 01 – P0: nhân viên không có quyền tài chính đọc được dữ liệu tiền

## 1. Nguyên nhân gốc (đã tái hiện)
Firestore **không giới hạn được quyền đọc theo từng trường**. Ai đọc được một tài liệu thì đọc được toàn bộ tài liệu đó. Rules đọc đã đúng. Dữ liệu thì nằm sai chỗ:

| Chỗ sai | Ai đọc được | Bằng chứng |
|---|---|---|
| `projects.contract` (dữ liệu thử `du-lieu-pccc.mjs`, dòng 27 bản 4f0920b) | mọi thành viên công trình: TK, QLCT, TC, HS | TC-04, TCH-L1 |
| `catalog.price`, `items.avg` / `items.value` (dòng 23) | mọi tài khoản đang hoạt động | TC-04, TCH-L1 |
| `stock_moves.amount` | người xem kho | TC-04 |
| Hồ sơ "01. Hợp đồng và báo giá" và "10. Hồ sơ thanh toán" nằm trong `projects.docs` | mọi thành viên công trình | flows2351 (trước khi sửa) |
| Rules `noFinFields()` thiếu `contract` trong danh sách cấm ghi | máy khách ghi được tiền vào `projects` | firestore.rules 85–87 (cũ) |

Dữ liệu thử 4f0920b có **65 tài liệu chung chứa tiền** (TC-04).

## 2. Cách sửa: tiền chỉ nằm trong tài liệu riêng

| Dữ liệu | Tài liệu riêng | Quyền đọc |
|---|---|---|
| Giá trị HĐ, đợt thanh toán, công nợ | `project_fin/{id}` | `fin.contract.view` / `fin.debt.view` |
| Dự toán + điều chỉnh | `project_budget/{id}` (+ `adjustments`) | `fin.estimate.view` |
| Chi phí cam kết / thực tế | `project_costs/{id}/entries` | `fin.actual.view` |
| Giá nhập, bình quân, giá trị tồn | `item_costs/{id}` | `kho.price` |
| Sổ giá từng phiếu kho | `stock_move_costs/{id}` | `kho.price` |
| Hồ sơ HĐ / thanh toán | `project_findocs/{id}` | `fin.docs.view` (ghi: `fin.docs.edit`) |
| Đơn mua / tạm ứng / thanh toán | `tasks` loại đơn (Rules đọc riêng, `form.viewFin`) + `fin_tx` | như 2.3.x |

- **Một danh sách trường duy nhất**: `perm-model.js` với `FIN_PUBLIC_KEYS`, `FIN_NESTED_KEYS`, `FIN_DOC_FOLDERS` và `finLeaks()`. Danh sách này dùng chung cho:
  - Rules sinh tự động (placeholder `/*@@FINKEYS:nhóm@@*/` trong `firestore.rules.tpl`; `gen-rules.mjs` báo lỗi nếu còn placeholder);
  - công cụ quét / chuyển đổi;
  - dữ liệu thử; bộ kiểm thử; giao diện.
- **Rules (chỉ thắt chặt, không nới)**. Máy khách không thể đưa trường tiền vào:
  - `projects`, `items`, `stock_moves`;
  - `tasks` không phải đơn;
  - `po_over`.

  Các nhóm `catalog`, `system`, `users` vẫn chỉ Admin ghi được.
- **Giao diện** (`app.js` – `pDocs`):
  - Thư mục tài chính chỉ hiện khi có `fin.docs.view`.
  - Tải lên thư mục tài chính thì ghi vào `project_findocs` và cần `fin.docs.edit`.
  - Tệp của đơn thanh toán / tạm ứng bị ẩn với người không có quyền.
- **Dữ liệu thử** `du-lieu-pccc.mjs` viết lại đúng mô hình:
  - tạo công việc bằng `taskMembers` dùng chung với ứng dụng;
  - có lịch sử giao việc, báo cáo tiến độ;
  - có đơn tạm ứng → hoàn ứng → thanh toán phân bổ nhiều công trình → đảo bút toán;
  - có nhật ký cấp quyền, điều chỉnh dự toán;
  - cuối hàm tự quét: còn rò rỉ thì báo lỗi ngay.
- **Seed Staging** từ chối (mã 13) nếu dữ liệu có rò rỉ. `lam-moi-danh-muc.mjs` vốn đã lọc trường (`FIELDS`, không có giá).
- **Bản xem trước**: hồ sơ HĐ chuyển sang `project_findocs`.

## 3. Bản sao cũ có tiền trong tài liệu chung
Công cụ: `tai-chinh/tach-tai-chinh.mjs`.

| Lệnh | Tác dụng |
|---|---|
| `quet` | Chỉ đọc. Dùng được cả với production để kiểm. |
| `tach` | Chuyển đổi. Chỉ chạy trên project `demo-*` / `staging-*`. Mặc định chạy thử; thêm `--ghi` thì ghi, kèm `--bao-cao <tệp .enc>`. |

Quy trình bắt buộc:
1. **Giữ nguyên bản sao gốc** (chỉ đọc, TC-06).
2. `khoi-phuc.mjs` quét bản sao **trước khi ghi**. Nếu có rò rỉ:
   - từ chối với mã **13**, trừ khi dùng `--dich-co-lap` với đích `demo-*` / `staging-*`;
   - sau khi khôi phục thì trả mã **9 (CHƯA SẠCH)**.
3. `tach --ghi` trên đích cô lập:
   - tiền cũ chuyển sang `*.legacy` trong tài liệu riêng (không ghi đè số đang dùng, không tự định giá tồn);
   - trường không có chỗ an toàn (lợi nhuận, lương…) bị gỡ, **chỉ còn trong báo cáo mã hóa AES-256-GCM** và bản sao gốc.
4. Đối soát: giá trị đã chuyển khớp băm, 0 rò rỉ còn lại, không mất tài liệu.
5. **Chặn mở lại**: `auth-cli khoi-phuc --ghi` **tự quét lại Firestore đích**. Còn rò rỉ thì từ chối (mã **14**), không có cờ bỏ qua. Nghĩa là chưa ai đăng nhập được vào dữ liệu chưa sạch.

Tôi không dùng tài liệu trạng thái làm cổng, vì nó có thể bị sửa và làm lệch đối soát khôi phục (kịch bản 200 đã bắt được lỗi này khi thử).

## 4. Kiểm thử

| Bộ | Môi trường | Kết quả |
|---|---|---|
| `tai-chinh/tai-chinh-tests.mjs` TC-01..21 | mô phỏng | **21/21 PASS MÔ PHỎNG** |
| Ma trận 8 vai trò × 18 phép (đọc trực tiếp, danh sách, dữ liệu xuất CSV) trước / sau khôi phục (TC-14/15) | mô hình | 144/144 |
| `security/rules.taichinh.test.mjs` – 26 ca: 16 ca ma trận trước/sau khôi phục với Rules thật, tái hiện lỗi gốc (TCH-L1), chuyển đổi (TCH-L2), 5 ca chặn ghi, 3 ca E3 | **Emulator** | **CHƯA CHẠY** |
| `tests/flows2351.py` – thư mục tài chính theo 8 vai trò (Chrome thật, mã web thật, Firestore giả lập) | mô phỏng | **8/8 PASS MÔ PHỎNG** |
| DR-13 (khôi phục bản sao cũ → tách → sạch) | mô phỏng | PASS MÔ PHỎNG |

Người **đúng quyền** vẫn thấy đủ số liệu: kiểm tra `contracts`, `amount`, `docs`, `value`, `lines` có mặt.
Người **không quyền** bị từ chối phần tài chính, nhưng **vẫn xem được** công trình, vật tư, danh mục, phiếu kho, lũy kế đơn mua, việc của mình.

## 5. Chưa chứng minh
- Rules thật trên Emulator cho toàn bộ ma trận: CHƯA CHẠY.
- Dữ liệu **production hiện tại** có rò rỉ hay không: chưa quét. Lệnh `quet` chỉ đọc, cần chủ doanh nghiệp duyệt mới chạy.
- Giới hạn còn lại:
  - Tệp đính kèm trong **công việc thường** nằm ở thư mục Drive chung, nên quyền Drive quyết định ai mở được. Phần này chưa kiểm trên Drive thật.
  - Tên tệp do người dùng tự đặt có thể chứa số tiền. Không chặn được bằng Rules.
