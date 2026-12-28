# DATABASE SCHEMA – Firestore (bản 2.2, đề xuất)

> **Trạng thái hiện hành: GĐ 2.3.3 – NO-GO.** Kết luận, kết quả kiểm thử và rủi ro hiện hành nằm ở **GD2.3.3-BAO-CAO.md**. Các mục gắn nhãn **[LỊCH SỬ …]** chỉ để đối chiếu, **không còn hiệu lực** nếu mâu thuẫn với bản 2.3.3.

## GĐ 2.3.1 – lược đồ hiện hành (thay phần `po_track` mảng của 2.3)
| Collection / trường | Mô tả |
|---|---|
| `receipts/{rid}` | Phiếu nhận: `poId, mode ('site' giao thẳng / 'kho' nhập kho), projectId (site), plan[{i,qty,price}], status 'dang-ghi'/'xong', by, at, stockMoveId (kho)` |
| `receipts/{rid}/lines/{i}` | Dòng đã ghi: `qty, price (site), at` – chỉ tạo mới |
| `po_track/{po}/lines/{i}` | Lũy kế theo dòng: `ord, rcv, extra, last, at` (tạo ở lần nhận / duyệt vượt đầu tiên của dòng) |
| `po_over/{oid}` | Đề nghị vượt **theo dòng**: `poId, line, qty, reason, status, by, aBy` |
| `project_costs/{pid}/entries/rcv_{rid}_{i}` | Chi phí thực nhận theo dòng |
| `stock_moves.rcvId / poLines` | Phiếu nhập kho theo đơn mua gắn phiếu nhận `kho` |
| `tasks.titleN` | Tên không dấu (tìm theo đầu tên phía máy chủ) |
| `tasks.completedAt = null` | Việc chưa xong ghi **rõ null** để đếm phía máy chủ (`== null`) |
Bỏ: `po_track/{po}` dạng mảng, `receipts.dq`, `stock_moves.poDq`.
Chỉ mục kết hợp bổ sung: `tasks(memberUids array-contains, code)`, `tasks(memberUids array-contains, titleN)`, `tasks(projectId in, code / titleN)`, `tasks(kind, formType in, code)`, `tasks(memberUids array-contains, completedAt, due)`, `receipts(poId, mode, projectId)`.

## [LỊCH SỬ 2.3 – xem 2.3.1] GĐ 2.3 – thay đổi lược đồ (bản xem trước, chưa áp dụng dữ liệu thật)
| Collection / trường | Mới / đổi | Mô tả | Ai ghi |
|---|---|---|---|
| `tasks.form.data.alloc[]` | Mới | Phân bổ chứng từ: `{projectId, cat, amount, cum}` ≤ 10 dòng; `cum` cộng dồn, dòng cuối ≤ `form.total` (Rules kiểm khi tạo) | Người tạo đơn |
| `tasks.hasCost` | Mới | Chỉ đơn công tác: `true` khi có dự trù chi phí (Rules kiểm khớp số tiền); kế toán truy vấn theo cờ này | Người tạo đơn |
| `tasks.form.data.items[].sl / gia` | Đổi kiểu | Lưu dạng **số** (trước là chữ) để Rules so SL đặt với sổ theo dõi | Người tạo đơn; chuyển đổi đơn cũ bằng script |
| `po_track/{poId}` | Mới | `ord[]`, `rcv[]`, `extra[]` theo dòng đơn mua (≤ 15), `lastSrc` (`init` / `rc_<id>` / `mv_<id>` / `ov_<id>`), `mode` | Người duyệt bước cuối (cùng giao dịch); cập nhật cùng giao dịch với phiếu thực nhận / phiếu nhập / duyệt vượt |
| `po_over/{id}` | Mới | Đề nghị nhận vượt: `poId, dq[], reason, status, by, aBy` | Thủ kho / người ghi chi phí tạo; BGĐ duyệt |
| `receipts.dq[]` | Mới | SL thực nhận theo dòng đơn (dày, đủ số dòng) | Người xác nhận thực nhận |
| `stock_moves.poId / poCode / poDq[]` | Mới | Phiếu nhập kho theo đơn mua | Thủ kho |
| `doc_links/{formId}` | Mới | Liên kết chứng từ cũ (tham chiếu gõ tay) với ID đơn mua: `refPo, oldRef, note, by, at` – chỉ tạo mới | Kế toán / BGĐ |
| `stock_moves.legacyQ1` | Mới (chỉ khi quay lui Q1) | Phiếu do giao diện cũ lập, không có giá | Thủ kho (giao diện cũ) |

Chỉ mục kết hợp cần tạo khi lên Staging: `tasks (memberUids array-contains, updatedAt desc)`; `tasks (projectId in, updatedAt desc)`; `tasks (kind ==, formType in)`; `tasks (kind ==, formType ==, hasCost ==)`; `tasks (updatedAt desc)` (BGĐ); `stock_moves (createdAt desc)` có sẵn.


> **Thay đổi 2.2** (mục 7 bên dưới): mô hình quyền `profile` + `grants`; `perm_audit`; sổ giá kho bình quân gia quyền; cam kết / thực nhận / sổ thanh toán; tải dữ liệu tài chính theo công trình đang mở.

> Chưa thay đổi database thật. Mọi trường mới đều **thêm vào**, không đổi tên hay xóa trường cũ. Ngoại lệ có chủ đích: `price` trong `items` và `price`/`total` trong `stock_moves` được **chuyển** sang collection riêng (xem mục 4).

## 1. Sơ đồ quan hệ

```
users ─┬─< projects.memberUids / team
       ├─< tasks.memberUids / assigneeUid / coUids
       └─< chats.memberUids
projects (thông tin chung, KHÔNG có số tiền)
   ├── project_fin/{pid}               hợp đồng, đợt thanh toán            [contract | debt]
   ├── project_budget/{pid}            dự toán theo khoản mục, ngưỡng      [estimate]
   │     └── adjustments/{aid}         lịch sử điều chỉnh (chỉ thêm)        [estimate]
   ├── project_costs/{pid}/entries/{eid}   chi phí thực tế (id theo chứng từ gốc) [actual]
   ├── project_findocs/{pid}           danh mục tài liệu tài chính          [findocs]
   ├─< tasks.projectId                 công việc (đơn từ: form.data.projectId)
   ├─< stock_moves.projectId           phiếu kho (KHÔNG có giá)
   └── chats/prj_{pid}                 nhóm chat công trình
items (KHÔNG có giá) ── item_costs/{itemId}                               [costprice]
stock_moves ── stock_move_costs/{moveId}                                    [costprice]
meta/holidays · meta/counters · meta/setup
```

Liên kết luôn dùng **ID**. Tên chỉ là bản chụp để hiển thị (`tasks.project`, `form.data.congtrinh`, `stock_moves.congtrinh`). Giao diện luôn ưu tiên tên hiện hành lấy theo ID, nên đổi tên công trình không làm mất liên kết. Chứng từ đã duyệt vẫn giữ tên tại thời điểm lập.

## 2. Collection mới

### `projects/{pid}`
| Trường | Kiểu | Ghi chú |
|---|---|---|
| code | string | `ACT-YYYY-NNN`, cấp bằng transaction trên `meta/counters` (không trùng khi 2 người tạo cùng lúc) |
| name, client, owner, contact, phone, email, address, kcn, area, note | string | |
| status | `plan` \| `active` \| `paused` \| `done` \| `warranty` \| `cancel` | Không xóa công trình; dùng `cancel` |
| services | string[] | 10 loại dịch vụ |
| team | `{ pm, lead, design[], docs[], super[], build[], co[] }` | uid |
| memberUids | string[] | = nhân sự + `extraUids`. Rules dùng trường này để giới hạn phạm vi |
| extraUids | string[] | Người được giao việc trong CT nhưng không nằm trong nhân sự |
| dates | `{ recv, start, end, actualEnd, wStart, wEnd }` | yyyy-mm-dd |
| method | `weight` \| `equal` | Cách tính tiến độ |
| matPlan | `[{ name, spec, unit, qty }]` | Dự toán **số lượng** vật tư (không có giá) |
| docs | `[{ name, url, id, size, mime, folder, ver, by, at }]` | Tài liệu kỹ thuật |
| maint, repairs | array | Bảo trì, sửa chữa (không có chi phí) |
| createdAt/By, updatedAt/By | | |

### `project_fin/{pid}`
`{ contracts: [{ kind, no, date, preTax, vat, total, pays: [{ name, pct, amount, due, paid, paidAt, recognized }] }], updatedAt, updatedBy }`

### `project_budget/{pid}`
| Trường | Ghi chú |
|---|---|
| lines | `{ [lineId]: { name, cat, order, note, custom? } }`. 10 khoản mục chuẩn: `vt nc tk tp vc mm ql ct dp khac`. Khoản tùy chỉnh có id `c_xxxxxx` |
| base | `{ [lineId]: number }` – **dự toán ban đầu**. Rules khóa trường này sau khi có `locked` |
| locked | `{ at, by }` – thời điểm chốt dự toán ban đầu |
| thresholds | number[] – ngưỡng cảnh báo, mặc định `[80, 90, 100]` |

**`project_budget/{pid}/adjustments/{aid}`**: `{ lineId, amount (±), reason, by, at, status: pending|approved|rejected, dBy, dAt, dNote }`. Chỉ được tạo mới; được cập nhật đúng một lần (duyệt hoặc từ chối) bởi người khác người đề nghị; không xóa.

Công thức (tính trên trình duyệt từ dữ liệu người đó được đọc):
- Dự toán hiện hành = `base[line]` + Σ điều chỉnh `approved` của line
- Chênh lệch = dự toán hiện hành − chi phí thực tế
- Tỷ lệ sử dụng = chi phí thực tế / dự toán hiện hành
- Lợi nhuận dự kiến = giá trị HĐ trước thuế − tổng dự toán hiện hành; tỷ suất = lợi nhuận dự kiến / giá trị HĐ trước thuế
- Ngân sách còn lại = tổng dự toán hiện hành − tổng chi phí thực tế
- Chi phí vượt dự toán = Σ max(0, thực tế − dự toán hiện hành) theo từng khoản mục

### `project_costs/{pid}/entries/{eid}` – chi phí thực tế
`{ cat, amount, date, desc, src, ref, refCode, confirmed, by, at, cBy?, cAt? }`

| Nguồn (`src`) | Id | Khi nào ghi | Ghi chú |
|---|---|---|---|
| `px` | `px_<moveId>` | Lưu phiếu xuất kho có công trình | amount = Σ SL × giá nhập |
| `pn` | `pn_<moveId>` | Lưu phiếu nhập **hoàn trả** từ công trình | amount âm |
| `mua` | `mua_<formId>` | Đề nghị mua "Giao thẳng công trình" duyệt xong | |
| `tt` | `tt_<formId>` | Đề nghị thanh toán duyệt xong, **không** gắn đơn mua | khoản mục theo `loaichi` |
| `manual` | `m_<random>` | Kế toán / BGĐ / PM ghi tay | PM ghi thì chờ Kế toán xác nhận |

Id cố định theo chứng từ gốc kết hợp Rules "chỉ tạo mới" giúp cùng một chứng từ không thể sinh hai dòng chi phí.

**Không tính:** đề nghị mua qua kho và phiếu nhập kho (hàng mới vào kho), tạm ứng (chưa phải chi phí), đề nghị công tác (chỉ là dự trù), thanh toán cho một đơn mua (đã tính khi xuất kho hoặc mua giao thẳng).

### `item_costs/{itemId}`, `stock_move_costs/{moveId}`
`item_costs`: `{ price, updatedAt, by }` – giá nhập gần nhất.
`stock_move_costs`: `{ items: [{ itemId, price }], total, at }` – giá tại thời điểm lập phiếu (phiếu xuất lấy giá nhập gần nhất).

### `meta/counters`
`{ proj2026: 13, ... }`

## 3. Trường bổ sung vào collection cũ

| Collection | Trường | Ghi chú |
|---|---|---|
| tasks | `projectId?`, `project?` (tên chụp), `coUids?[]` | `memberUids` gồm cả `coUids` |
| tasks | `deps?: [{ id, type: FS\|SS\|FF\|SF, lag }]` | Liên kết phụ thuộc. Không cho vòng lặp (kiểm tra ở giao diện) |
| tasks | `baseline?: { start, due, at }` | Kế hoạch gốc, ghi khi giao việc. Việc cũ chưa có thì không vẽ |
| tasks | `milestone?: bool` | Mốc quan trọng |
| tasks (đơn) | `form.data.projectId?`, `projectCode?` | Gắn ở mua / xuất vật tư / tạm ứng / thanh toán / công tác |
| tasks (đơn mua) | `form.data.nhanhang` | `Nhập kho` \| `Giao thẳng công trình` |
| tasks (đơn thanh toán) | `form.data.loaichi`, `refmua` | Khoản mục chi phí; số đơn mua liên quan (để không tính trùng) |
| stock_moves | `projectId?`, `ret?` | `ret` = phiếu nhập hoàn trả từ công trình |
| users | `profile`, `grants`, `position`, `permAuditId` | Xem PHAN-QUYEN. `finx` (2.1) bỏ, thay bằng `grants` |
| chats | `projectId?` | Phòng `prj_<pid>` |

## 4. Trường bị chuyển (cần migration khi triển khai)

| Từ | Sang | Lý do |
|---|---|---|
| `items.price` | `item_costs/{id}.price` | `items` ai đăng nhập cũng đọc được → hiện đang lộ giá nhập |
| `stock_moves.items[].price`, `stock_moves.total` | `stock_move_costs/{id}` | Như trên |
| `projects.contracts` (bản preview 2.0) | `project_fin/{pid}` | Tách tài chính |
| `projects.budget / estCost / costs` (bản preview 2.0) | `project_budget`, `project_costs` | Tách tài chính |

Các trường preview 2.0 chưa từng có trên database thật, nên chỉ `items.price` và giá trong `stock_moves` là cần chuyển dữ liệu thật.

## 5. Chỉ mục (index) cần tạo
- `tasks`: `projectId` (truy vấn `in`) – index đơn, Firestore tự tạo.
- `projects`: `memberUids` (array-contains) – tự tạo.
- `stock_moves`: `createdAt desc` – đã có.

## 6. Ước tính lượt đọc
Mỗi người có quyền tài chính đăng ký thêm tối đa 4 listener cho mỗi công trình trong phạm vi (fin, budget, adjustments, costs). Với 12 công trình là khoảng 48 listener và vài trăm lượt đọc ban đầu; sau đó chỉ tính tài liệu thay đổi. Nếu số công trình tăng trên ~100, nên chuyển sang chỉ đăng ký khi mở chi tiết công trình (xem rủi ro R6 trong TEST-CHECKLIST).

## [LỊCH SỬ 2.2] 7. Bổ sung giai đoạn 2.2

### 7.1 Quyền
| Collection / trường | Nội dung |
|---|---|
| `users.profile` | **Bắt buộc**. Một trong `sysadmin bgd qlct tk hs tc kt kho` |
| `users.grants` | Ngoại lệ: `{ '<mã quyền>': true \| 'all' \| 'assigned' \| 'pm' \| 'own' \| '' }` |
| `users.permAuditId` | ID nhật ký của lần thay đổi quyền gần nhất (Rules kiểm tra bằng `getAfter`) |
| `users.role` | Chỉ còn để tương thích giao diện cũ (suy từ hồ sơ); **không** dùng quyết định quyền |
| `users.ketoan`, `fin`, `finx`, `kho` | **Bỏ** sau migration (không đọc nữa) |
| `perm_audit/{id}` | `{ target, targetName, by, at, action: create\|change\|lock\|unlock, before: {profile, grants, active}, after: {...}, reason }`. Chỉ thêm |

### 7.2 Kho – giá vốn (INVENTORY-COSTING)
| Collection | Nội dung |
|---|---|
| `item_costs/{itemId}` | `{ qty, value, avg, last, method, updatedAt, by }` (thay `{ price }` của 2.1) |
| `stock_move_costs/{moveId}` | `{ method, lines: [{ itemId, qOpen, vOpen, qIn, pIn, vIn, qOut, pOut, vOut, qClose, vClose, avgClose, round }], total, retOf?, returned?, at, by }` |
| `stock_moves.retOf` | ID phiếu xuất gốc (bắt buộc với phiếu hoàn trả) |
| `meta/costing` | `{ method: 'avg' \| 'last', setBy, setAt, history: [...] }` |

### 7.3 Chi phí – thanh toán (FINANCIAL-WORKFLOW)
| Collection / trường | Nội dung |
|---|---|
| `project_costs/{pid}/entries/{eid}.kind` | `'commit'` (cam kết) \| `'actual'` (thực tế). Id: `px_ pn_ rcv_ c_<form>_<n> tt_<form>_<n> cx_ m_ r_<id>` |
| `receipts/{id}` | Thực nhận mua giao thẳng: `{ poId, poCode, projectId, lines: [{ i, name, qty, price }], total, note, at, by, date }` |
| `fin_tx/{id}` | `adv_<form>` tạm ứng · `pay_<form>` thanh toán (`refPo`, `refAdv`) · `set_<form>` hoàn ứng: `{ type, amount, projectId, person?, ref, refCode, at, by }` |
| `tasks.form.data.refpo`, `refadv` | **ID** đơn mua / đơn tạm ứng (thay `refmua` dạng chữ của 2.1) |
| `tasks.form.data.alloc` | `[{ projectId, cat, amount }]` – phân bổ nhiều công trình / khoản mục (chưa có giao diện nhập) |

### 7.4 Tải dữ liệu
- Dữ liệu tài chính chi tiết (`project_fin`, `project_budget` + `adjustments`, `project_costs/entries`, `receipts`, `fin_tx`) **chỉ đăng ký đọc khi mở chi tiết công trình** đó, và hủy khi rời đi.
- `stock_move_costs` chỉ đọc khi xem / in phiếu.
- Còn tải toàn bộ khi đăng nhập: `users`, `templates`, `items`, `item_costs` (người có giá), `stock_moves` (500 gần nhất), `projects` (theo phạm vi), `tasks` (theo phạm vi – **cần phân trang**, DATA-INTEGRITY mục 4).

## GĐ 2.3.3 – bổ sung
| Đường dẫn | Trường mới / thay đổi |
|---|---|
| `receipts/{rid}` | `nDone`, `totDone`, `lastLine`, `lastAt` (tiến độ – cập nhật cùng giao dịch ghi dòng); `ts` (thời gian máy chủ lúc tạo); đóng: `status` ∈ `dang-ghi / xong / mot-phan / huy`, `closedAt`, `closedBy`, `closeTs`, `closeReason` |
| `project_costs/{pid}/entries/rcv_{rid}_{i}` | không đổi (số tiền = SL × giá của đúng dòng) |
| `chot_so/{id}` | đợt chốt: `cutoff`, `openFrom`, `openUntil` (ms), `signers {kho, ketoan, bgd}`, `maxItems`, `status mo/dong`, `createdBy`, `createdTs`, `closedBy`, `closedTs` |
| `opening_balance/{id}` (id = id đợt) | thêm `createdTs` (thời gian máy chủ); `sign/{kho|ketoan|bgd}.at` = **thời gian máy chủ** (Timestamp, trước đây số ms máy khách) |
| `system/bao_tri` · `system/tiet_kiem` · `system/canh_bao` · `system/sao_luu` | cờ bảo trì / chốt sổ · chế độ tiết kiệm · lịch sử cảnh báo hạn mức (≤ 20) · trạng thái sao lưu (chỉ script) |

---

## GĐ 2.3.4 – bổ sung

| Collection | Trường | Ai ghi | Ai đọc | Ghi chú |
|---|---|---|---|---|
| `_xoa/{đường dẫn, '/'→'~'}` | `path` (chuỗi), `col` (= đoạn đầu của path), `by` (uid người xóa hoặc `quan-tri:<user>`), `deletedAt` (Timestamp máy chủ), `ver` (số lần xóa, tăng 1), `lyDo` (chỉ script quản trị) | máy khách: chỉ trong CÙNG lô với lệnh xóa (Rules); script `xoa-quan-tri.mjs` | chỉ script quản trị (Admin) – máy khách không đọc | nhật ký xóa có phiên bản; không bao giờ xóa |
| `catalog/vattu` | `at` (ms, mốc readTime máy chủ khi dựng), `parts`, `n`, `ver`, `by`, `byTs` | chỉ script `lam-moi-danh-muc.mjs` (Admin) | mọi tài khoản đang hoạt động | chỉ mục ảnh chụp danh mục |
| `catalog/vattu-{k}` | `items: { <id>: { code, name, spec, unit, group, qty, min, updatedAt } }`, `at` | chỉ script quản trị | mọi tài khoản đang hoạt động | ≤ 800 mã / tài liệu; **không có giá / giá trị / đơn giá bình quân** |

Index miễn phí cần cho sao lưu gia tăng trên Firestore thật (collection group, 1 trường): `messages.t`, `lines.at`, `entries.at`; truy vấn `items.updatedAt > x` (1 trường, tự động).

Không đổi cấu trúc dữ liệu nghiệp vụ hiện có; không cần chuyển đổi dữ liệu cho hai collection mới (chưa có = ứng dụng tự quay về cách đọc cũ).
