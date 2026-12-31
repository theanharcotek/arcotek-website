> **GĐ 2.3.4.3 (31/12/2026): tài liệu này đã được thay thế bởi bộ tài liệu `docs/gd2343/` (01–18).** Khi có chỗ mâu thuẫn – đặc biệt: "quét cấu trúc" nay là **kiểm kê cây** (cha ảo, ≈ 2 lượt / tài liệu), trạng thái VERIFIED chỉ có sau kiểm kê theo đường dẫn phiên bản 3, kết quả xác minh kiểu cũ coi như CHƯA XÁC MINH, BAT mới đánh số 01–12, hạn mức kiểm lại 31/12/2026 – thì theo tài liệu mới.

# Báo cáo sao lưu và khôi phục – GĐ 2.3.4.2

Môi trường: Firestore giả lập trong bộ nhớ, chạy **đúng mã** `sao-luu-lib.mjs` mà script dùng (**PASS MÔ PHỎNG**). Firestore Emulator **không tải được** trong môi trường Claude (HTTP 403), nên chưa có kết quả Emulator hay Staging. Kết quả mô phỏng **không thay thế** Emulator.

## 1. Bốn lỗi P0 mới (QA GĐ 2.3.4.1) – nguyên nhân và cách sửa

| Mã | Lỗi QA tìm thấy | Nguyên nhân gốc trong mã | Sửa | Bằng chứng |
|---|---|---|---|---|
| P0-04 | Ghim GIU một bản gia tăng cũ, nhưng CLI dọn dẹp xóa bản toàn bộ nền, nên `restoreChain` báo `thieu-ban-toan-bo` | `retentionPlan` chỉ đánh dấu GIỮ chính thư mục có GIU, không đánh dấu các phụ thuộc. Kế hoạch có lỗi vẫn được xóa phần "an toàn" | Bản ghim trở thành **điểm bắt buộc**: giữ nền, mọi gia tăng trung gian, mọi phần, manifest và SHA. Gặp bất kỳ lỗi nào (thiếu nền / phần / gia tăng trung gian, SHA sai, manifest hỏng, phụ thuộc chưa rõ, bản ghim không khôi phục được) thì **chặn toàn bộ kế hoạch** (mã 9). CLI dọn dẹp mới thêm: khóa chống chạy đồng thời; dấu vân tay kho đưa vào mã kế hoạch (kho đổi sau khi chạy thử thì mã 3); **khôi phục thử từng điểm cần giữ chỉ từ các tệp sẽ còn lại**; kiểm lại kho ngay trước khi xóa; ở chế độ kiểm thử chỉ xóa trong thư mục có `.thu-muc-thu-nghiem` | G01–G15 (QA `qa-giu.mjs` nguyên văn qua CLI thật, xóa thật trên dữ liệu giả, khôi phục từng điểm từ đĩa). Đối chứng thư viện 2.3.4.1 tái hiện lỗi xóa nền |
| P0-05 | `projects/p0/notes/n1` (có `_u`) không có trong chu kỳ, nhưng chu kỳ báo `complete=true`, không cảnh báo | Phạm vi chu kỳ chỉ lấy từ sơ đồ cứng (`SO_DO`) cộng collection gốc. Nhóm con lạ không bao giờ được liệt kê, và không có nguồn nào độc lập với manifest | **Quét cấu trúc** có ngân sách, tiếp tục được (`quetCauTruc`): liệt kê collection gốc, tài liệu, collection con nhiều cấp, cha không tồn tại; sinh **chứng nhận** có hạn 30 ngày và gắn `SO_DO_SHA`. Kế hoạch chu kỳ và bản gia tăng tự thêm nhóm ngoài sơ đồ (chép đủ). Chu kỳ có **trạng thái chuẩn**: COMPLETE_VERIFIED / COMPLETE_WITH_WARNINGS / INCOMPLETE / FAILED / PAUSED / UNVERIFIED. Tài liệu thiếu `_u` được đếm và cảnh báo | S01–S06, W01. Đối chứng 2.3.4.1 tái hiện "complete, 0 cảnh báo, thiếu notes" |
| P0-06 | Ngân sách 25, lô 5, 150 thay đổi: bước cuối đọc 198 | Giai đoạn bắt kịp gọi `readChanged(..., Infinity)` và đọc collection mới không giới hạn | Bắt kịp **nhiều vòng**, phân trang theo con trỏ `(_u, đường dẫn)`, **checkpoint bền sau mỗi trang** (`bat-kip-tien-do.json` cộng phần `bat-kip-NNNN`). Hết ngân sách thì PAUSED và tiếp tục đúng chỗ. Ngân sách nhỏ hơn chi phí tối thiểu (2) thì PAUSED ngay, báo "không tiến triển". Mốc khôi phục là đầu vòng cuối, `loadCycle` chọn phiên bản ≤ mốc. Bỏ mọi `Infinity` | N01 (QA `qa-extra.mjs` nguyên văn: tối đa 25 / lần, đối chứng 198), N02 (8 ngân sách × 7 mức thay đổi = 56 tổ hợp), N03–N05 |
| P0-07 | Diễn tập: R0 / R3 / R9 thất bại vì Rules từ chối do **thiếu `_u`**, không phải do khóa. R5 lệch 454 tài liệu. R9 vẫn mở lại dù R5 lệch | `drill-r1-r5.mjs` ghi bằng SDK gốc không gắn `_u`. `snapshot-lib` băm cả `_u` nên mọi tài liệu chuyển đổi đều "khác". R9 chạy vô điều kiện | Diễn tập gắn `_u: serverTimestamp()` như app. `snapshot-lib` v4: `canon` chỉ bỏ `_u` ở cấp gốc; `_u` **kiểm riêng** (đổi nội dung thì `_u` phải mới hơn, không đổi thì giữ `_u`, tài liệu mới phải có `_u`); bút toán đối soát **từng tài liệu**. **R9 chỉ chạy khi R0–R5 đều đạt**; nếu không thì giữ Rules bảo trì, chứng minh vẫn khóa, ghi "KHÔNG THỰC HIỆN". Dọn dữ liệu giả tách sang `don-du-lieu-dien-tap.mjs` | d07-tests U1–U9 (38/38). **Diễn tập R0–R5 trên Emulator CHƯA CHẠY ĐƯỢC** – đã đóng gói |

Lỗi phụ phát hiện khi sửa:

- `restoreChain` sắp theo thời gian, nên báo gãy chuỗi **giả** khi chu kỳ chạy nhiều ngày. Nay dựng chuỗi theo liên kết `prev`.
- Bản gia tăng sau chu kỳ phải nối vào bản **hoàn tất sau cùng** (`endedAt`), không phải bản có mốc lớn nhất.
- Nhật ký xóa **sau mốc** không được áp vào trạng thái tại mốc.
- `chats/*/state` có trong mã app nhưng **không có trong sổ đăng ký sơ đồ**. Nay khai báo rõ là dữ liệu tạm có chủ đích không sao lưu (`SO_DO.boQua`).
- Vòng bắt kịp không hội tụ khi dữ liệu không đổi (đọc lại trong cửa sổ chống lệch 60 giây). Nay chỉ đếm tài liệu thật sự đổi sau mốc vòng trước.

## 2. Kết quả kiểm thử

| Bộ | Kết quả | Môi trường |
|---|---|---|
| `sao-luu-tests.mjs` | 28/28 | PASS MÔ PHỎNG |
| `sao-luu-2341-tests.mjs` (A, B, R, D) | 47/47 (R05–R07 đổi kỳ vọng theo yêu cầu P0-04 IV.6: lỗi thì **chặn**, không chỉ giữ bản lỗi. Đã ghi chú trong tệp) | PASS MÔ PHỎNG |
| `sao-luu-2342-tests.mjs` (G15 + S6 + N5 + W1) | 27/27 | PASS MÔ PHỎNG (W01 chạy CLI thật với firebase-admin giả lập) |
| `kich-ban-200.mjs` | 35/35 | PASS MÔ PHỎNG |
| `d07-tests.mjs` (S, D, U) | 38/38 | PASS MÔ PHỎNG |
| `danh-muc-tests.mjs` | 4/4 | PASS MÔ PHỎNG |
| kb200 trên Emulator, diễn tập R0–R5 + R9 | **CHƯA CHẠY** (Emulator bị chặn tải) | – |

Ma trận ngân sách N02, chế độ đầy đủ: ngân sách 5 / 10 / 25 / 50 / 100 / 500 / 1.000 / 5.000 × thay đổi trong lúc chạy 0 / 1 / 10 / 150 / 500 / 2.000 / 10.000. Kết quả: 56/56 tổ hợp, **không lần nào vượt ngân sách**. Trạng thái tại mốc khôi phục bằng ảnh nguồn tại mốc. Tài liệu đổi trong vòng cuối được ghi nhận là xung đột, không sai im lặng.

## 3. Bảng phạm vi bảo vệ – KHÔNG khẳng định "đã sao lưu toàn hệ thống"

| Thành phần | Được sao lưu? | Cách | Ghi chú / việc còn lại |
|---|---|---|---|
| Firestore – 26 collection gốc trong sổ đăng ký (users, projects, tasks [gồm đơn từ kind=form], receipts, po_track, project_fin, project_findocs, project_budget, project_costs, stock_moves, stock_move_costs, items, item_costs, catalog, opening_balance, chot_so, chats, perm_audit, templates, system, meta, reads, doc_links, fin_tx, po_over, _xoa) | **CÓ** | Chu kỳ toàn bộ + gia tăng theo `_u` | Đã đối chiếu với `app.js` và `receipt-core.js` (S05) |
| Firestore – nhóm con: receipts/lines, po_track/lines, project_budget/adjustments, project_costs/entries, opening_balance/sign, chats/messages | **CÓ** | Như trên | |
| Firestore – chats/*/state (đang gõ) | **KHÔNG – có chủ đích** | `SO_DO.boQua` | Dữ liệu tạm, tự sinh lại |
| Firestore – collection / nhóm con lạ | **CÓ khi có chứng nhận quét cấu trúc** (chép đủ, cảnh báo) | `quetCauTruc` mỗi 30 ngày và khi nâng cấp | Thiếu chứng nhận: COMPLETE_WITH_WARNINGS. Chứng nhận mới thấy nhóm ngoài kế hoạch: INCOMPLETE |
| Firebase Auth (tài khoản đăng nhập, mật khẩu) | **KHÔNG** | – | Hồ sơ người dùng ở `users` có sao lưu. Tài khoản Auth phải tạo lại (Console / `auth:export` thủ công). Mật khẩu không xuất được |
| Firestore Rules | **Một phần** | Mã nguồn Git (`security/firestore.rules*`) + tham số `--rules` lưu kèm bản sao | Phần `meta/setup` và `state` chỉ có trên Console – phải chép tay khi ghép |
| Firestore Indexes | **Một phần** | `staging/firestore.indexes.json` (Git) + `--indexes` | Đối chiếu với Console trước khi triển khai |
| Apps Script (tải tệp, email) | **KHÔNG tự động** | Mã ở `apps-script/` (Git) | Thuộc tính script (API key, ID thư mục) phải ghi tay vào hồ sơ bảo mật |
| Tệp trên Google Drive (đính kèm) | **KHÔNG** | – | Firestore chỉ lưu ID tệp. Drive có thùng rác 30 ngày. Cần quy trình Takeout / chép thư mục riêng – **chưa thiết kế** |
| Mã nguồn web và cấu hình | **CÓ** | Git (GitHub) | `firebase-config.js` công khai (không phải bí mật) |
| Khóa mã hóa / tài khoản dịch vụ | **KHÔNG nằm trong bản sao** (đúng yêu cầu) | Giữ ngoài máy theo `WINDOWS-BACKUP-GUIDE.md` §5 | Mất cụm mật khẩu thì không mở được bản mã hóa |

## 4. Chi phí đọc của sao lưu (tính vào hạn mức)

| Việc | Chi phí | Tần suất |
|---|---|---|
| Gia tăng | ≥ 32 truy vấn (1 lượt mỗi truy vấn rỗng) + 26 lượt đếm + collection nhỏ chép đủ + số tài liệu đổi | hằng ngày |
| Chu kỳ toàn bộ | ≈ số tài liệu + 1 lượt / 1.000 tài liệu khi đếm + bắt kịp (chỉ tài liệu đổi) | 1 lần / tuần, chia theo ngân sách |
| Quét cấu trúc | ≈ **2 lượt / tài liệu** (trang + liệt kê collection con) + 1 / collection gốc nhỏ | 1 lần / 30 ngày và khi nâng cấp, chia nhiều ngày. **Quy mô E (~98.000 tài liệu) ≈ 196.000 lượt – phải chia ≥ 10 ngày ở ngân sách 20.000 / ngày** |
| Dọn dẹp, báo cáo, khôi phục thử ngoại tuyến | 0 | – |

Không khẳng định giới hạn tuyệt đối cho lượt đọc phía máy chủ không đo được (lượt đọc do Rules khi ghi, đọc phát sinh khi Firestore thử lại). Ngân sách chỉ kiểm soát lượt đọc **do script phát ra**.
