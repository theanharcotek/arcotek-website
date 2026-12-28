# Kế hoạch Staging – bổ sung GĐ 2.3.4.2 (thực hiện TRƯỚC các bước 2.3.4.1 bên dưới)

Chỉ dữ liệu giả. Không bật Blaze. Không đụng production.

1. **Emulator trên máy có mạng:** chạy `security/` → `npm ci && node tools/run-suites.mjs`. Yêu cầu:
   - 1.044 ca **PASS FUNCTIONAL**;
   - mọi nhóm **PASS COVERAGE**;
   - nhóm nặng (N015 / N020 / N030 / N050 / N100) mỗi ca một phiên.

   Nếu có MISSING COVERAGE: kết quả chức năng vẫn còn. Ghi lại, tăng `JAVA_HEAP_NANG`.
2. `staging/scripts`: `bash run-drill.sh`. Yêu cầu R0–R5 đạt, rồi R9 đạt. Nếu một bước lỗi thì R9 phải ghi "KHÔNG THỰC HIỆN – giữ khóa". Dọn dữ liệu bằng `node don-du-lieu-dien-tap.mjs --project demo-arcotek-drill --xoa`.
3. `bash sao-luu-emulator.sh` (kb200 trên Emulator).
4. `node sao-luu.mjs --kieu quet-cau-truc` trên Staging. Xem nhóm ngoài sơ đồ, cập nhật sơ đồ + Rules nếu cần.
5. Chu kỳ toàn bộ với `--ngan-sach 2000`, chạy nhiều lần cho tới mã 0. Sau đó: gia tăng, `khoi-phuc-thu.mjs --tat-ca`, `don-dep-sao-luu.mjs` (chạy thử).
6. Khôi phục chế độ A vào project Staging thứ hai **trống**, rồi chạy `doi-soat-sau-khoi-phuc.mjs`.
7. Ghi số đọc thật trên Console 7 ngày, so với `performance/du-bao-2342.md`.

---

# STAGING-PLAN – Chuẩn bị môi trường thử nghiệm (GĐ 2.3.3)

## GĐ 2.3.4.1 – THỨ TỰ TRIỂN KHAI BẮT BUỘC (chưa thực hiện; Staging trước, production sau khi anh phê duyệt)

| # | Bước | Lệnh / việc | Quay lui |
|---|---|---|---|
| 1 | Web mới gắn `_u` (app.js + project-status.js) lên **Staging** | Rules cũ (không đòi `_u`) vẫn nhận lệnh có thêm `_u`. Thứ tự này an toàn. | Web cũ |
| 2 | Chuẩn hóa trạng thái công trình | `node chuan-hoa-trang-thai.mjs --project <id>` (chạy thử) → anh lập `chon.json` → `--ap-dung chon.json --ghi`. **Bắt buộc 0 công trình thiếu trạng thái** trước bước 3, vì chế độ tiết kiệm chỉ nghe công trình đang mở. | Trường `trangThaiCu` |
| 3 | Chỉ mục | `firebase deploy --only firestore:indexes` với `staging/firestore.indexes.json` (projects memberUids + status; `_u` cho 5 nhóm collection con). | Xóa chỉ mục |
| 4 | Rules `stamped()` + `prjStatusOk()` | Deploy `security/firestore.rules`. Chạy `npm test` trên Emulator trước: 1.044 phép thử. | **Q1-R** (`firestore.rules.q1r` – không đòi `_u`) |
| 5 | Bật theo dõi | `node bat-theo-doi.mjs --project <id> --bat --ghi` | `--tat` (gia tăng tự từ chối) |
| 6 | Chu kỳ toàn bộ đầu tiên | `node sao-luu.mjs --kieu full --ngan-sach 6000 …` tới mã 0 | – |
| 7 | Gia tăng hằng ngày + diễn tập khôi phục + đối soát | Xem SAO-LUU-KHOI-PHUC §A | – |

**Quay lui Rules về Q1-R:** chạy `bat-theo-doi.mjs --tat`. Web cũ không gắn `_u`, nên sao lưu gia tăng sẽ bỏ sót thay đổi. Cổng tắt làm gia tăng từ chối chạy, nên không ai nhầm là đã sao lưu. Khi lên lại: bật cổng + chu kỳ toàn bộ mới.

### Điều kiện tiên quyết cần anh cung cấp / phê duyệt (Claude không tự làm)
1. Project Firebase **Staging** riêng, gói Spark (không liên kết thẻ), và tài khoản chủ để chạy ADC trên máy công ty.
2. Toàn văn Rules đang chạy (chat, setup, state), để ghép trước bước 4.
3. Cụm mật khẩu mã hóa sao lưu (anh tự giữ) và danh sách người được xóa bản sao lưu (`cau-hinh-don-dep.json`).
4. Tài khoản Microsoft 365 công ty để đồng bộ bản sao (nếu dùng – SAO-LUU-KHOI-PHUC §F).
5. Quyết định mã trạng thái cho công trình mang mã lạ / thiếu (tệp `chon.json`).


> Chưa tạo môi trường nào. Tài liệu này là kế hoạch + công cụ để anh (hoặc người được giao) dựng Staging.
> Không gửi mật khẩu, khóa riêng, token qua chat. Mọi bước dùng đăng nhập của chính người thực hiện trên máy của họ.

## GĐ 2.3.3 – Diễn tập liên tục R0 → R5 (+ R9) – chưa chốt ngày, chưa chọn commit quay lui
Chạy trước trên **Emulator** (`scripts/run-drill.sh` / `run-drill.bat`), sau đó lặp lại trên Staging bằng tài khoản người thật.
Quyền quản trị CHỈ dùng cho: tạo dữ liệu mẫu (`drill-seed.mjs` – bước riêng, không có chữ ký), đổi Rules của Emulator, chạy chuyển đổi / đối soát. **Không có chữ ký nào tạo bằng Admin.**

| # | Rules | Việc (SDK máy khách, đúng vai trò) | Đạt khi | Bằng chứng (drill-ket-qua/<thời điểm>/) |
|---|---|---|---|---|
| R0 | chính | BGĐ lập đợt chốt (sai hồ sơ / tài khoản cũ bị chặn), bật cờ bảo trì; `kiem-tra-truoc-R3.mjs` | 3 người ký đã có hồ sơ đúng, khác nhau; cờ bật; không phiếu kho sau mốc | buoc-R0.json |
| R1 | **bảo trì** | 6 vai trò × 10 loại ghi (kho, danh mục, việc, phiếu nhận, chi phí, tài khoản, chat, cờ, đợt chốt) + Apps Script (Code.gs thật đọc cờ trên Emulator) | 100% bị chặn; Apps Script từ chối tải lên / mở phiên / gửi thư, không phát sinh tệp | buoc-R1.json |
| R2 | bảo trì | Thủ kho đọc danh mục; xuất mẫu số dư; điền giá trị đã đối chiếu; biên bản + SHA-256 | đọc được, ghi vẫn chặn | buoc-R2.json, so-du-da-dien.json |
| R3 | **chốt sổ** | Kế toán lập số dư; thử sai: BGĐ lập, Kế toán ký trước, BGĐ ký trước, người không được chỉ định, tự khai thời điểm, ký lại, sửa sau ký; đúng: Thủ kho → Kế toán → BGĐ | sai → chặn; đúng → thời gian máy chủ tăng dần; nghiệp vụ vẫn khóa | buoc-R3.json |
| R4 | bảo trì | Chuyển đổi: chạy thử → ngắt có chủ đích (lô 1, mã 4) → chạy tiếp → chạy lại (0 thao tác) | kế hoạch ban đầu lưu riêng; mỗi lượt 1 tệp kế hoạch + nhật ký; khóa vẫn giữ | buoc-R4.json, ke-hoach-ban-dau-*.json, ke-hoach-luot-*.json, nhat-ky-chuyen-doi-*.jsonl |
| R5 | bảo trì | Đối soát D-07 từng mã (SL + giá trị = số dư đã ký), chữ ký, thứ tự, bằng chứng, nội dung, tổng | mã 0; CSV từng mã | buoc-R5.json, snapshot-sau-*.doi-soat.csv |
| R9 | chính | BGĐ kết thúc đợt, tắt cờ; ký thêm bị chặn | mở lại bình thường | buoc-R9.json |

Ngoài R0–R9 (Staging, môi trường riêng): đo lượt đọc thật (Console, 5–8 người, 1 ngày làm việc) so `performance-tests/du-bao.md`; Drive (`kiemTraQuyenDrive()`, thư mục CT-<mã>/<loại>, tải tệp lớn thật); sao lưu → khôi phục vào project trống; quay lui 3 mức (ROLLBACK-PLAN).

### Cần chủ hệ thống cung cấp hoặc phê duyệt (Claude không tự làm)
1. Project Firebase Staging riêng (Spark, không thẻ); tài khoản thử 8 vai trò; **chỉ định 3 người ký** (Thủ kho / Kế toán / BGĐ) và gán hồ sơ trước R0.
2. Rules + mã Apps Script đang chạy để ghép / đối chiếu; tài khoản Google + thư mục Drive thử.
3. Máy công ty chạy sao lưu (Node 18+, ADC), nơi cất bản sao, người giữ cụm mật khẩu mã hóa.
4. Danh mục vật tư, số công trình, số người thực tế (để chạy lại dự báo hạn mức) – và quyết định nếu quy mô vượt mục tiêu miễn phí.
5. Ngày diễn tập (ngoài giờ), thời gian quay lui chấp nhận, ứng viên commit quay lui sau R0–R5, quyết định GO / NO-GO.

## [LỊCH SỬ] GĐ 2.3.2 – Kế hoạch diễn tập (chưa chốt ngày, chưa chọn commit quay lui)
Giữ nhận hàng theo dòng để thử. Mọi bước chạy trên **project Staging riêng** (VD `arcotek-giaoviec-staging`), dữ liệu giả hoặc bản sao đã ẩn danh. Không đụng `arcotek-giaoviec`.

| # | Diễn tập | Cách làm | Đạt khi | Bằng chứng |
|---|---|---|---|---|
| R0 | Điều kiện vào | `npm test` (security) đạt **852/852** trên Emulator cho **đúng commit** sẽ dán; `d07-emulator.sh` mã 0 | Cả hai mã 0 | `ket-qua-tong-hop.json`, 4 TAP, 4 tệp độ phủ, nhật ký D-07 |
| R1 | Bảo trì chỉ đọc | Dán `firestore.rules.maint`; 8 vai trò thử ghi việc, kho, nhận hàng, chat, tải file | Mọi ghi bị từ chối; đọc vẫn được; web báo "đang bảo trì" | Ảnh màn hình + mốc giờ |
| R2 | Kiểm kê + chốt sổ | Trong lúc khóa ghi: thủ kho kiểm đếm, kế toán đối chiếu giá trị; `migrate-2.3.mjs --lap-mau-so-du` | Mốc chốt = thời điểm khóa ghi; không có phiếu kho sau mốc | Tệp mẫu đã điền, biên bản giấy |
| R3 | Ký số dư | Kế toán lập (Cài đặt › Đối soát › Số dư đầu kỳ) → **Thủ kho ký số lượng** → **Kế toán ký giá trị** → **BGĐ duyệt** (3 người khác nhau, đăng nhập bằng tài khoản của chính họ, đính kèm biên bản đã ký) | Thiếu / sai người / sai vai trò / sửa sau ký đều bị chặn (thử ít nhất 1 ca sai) | `so-du-da-ky-<project>.json`, SHA-256 biên bản |
| R4 | Chuyển đổi | Chạy thử → `--so-du-id <id> --apply`; cố ý ngắt (đóng cửa sổ) giữa chừng rồi chạy lại | Hoàn tất; chạy lại = 0 thao tác | `ke-hoach-*.json`, `migrate-state-*.json` |
| R5 | Đối soát | `doi-soat-migration.mjs truoc sau so-du-da-ky` + màn Đối soát (Kế toán, BGĐ): D-01…D-09 | ĐẠT mọi chỉ tiêu | Bản in đối soát |
| R6 | Quay lui | Đo 3 mức: (a) Rules bảo trì; (b) commit an toàn gần nhất **đã PASS Emulator** (ứng viên do anh chọn sau R0–R5); (c) khôi phục 1 collection từ bản sao lưu sau khi đã có giao dịch mới | Mỗi mức ≤ thời gian anh chấp nhận; không mất giao dịch mới (D-07) | Thời gian từng mức |
| R7 | Đo lượt đọc | 5–8 người dùng thao tác 30 phút theo `reads23.py`; đọc số liệu Usage trong Firebase Console Staging | Trong hạn mức Spark (50.000 đọc/ngày) với tỉ lệ người thật | Ảnh Usage + bảng so dự toán |
| R8 | Drive / Apps Script | Bản Apps Script **thử nghiệm** gắn Staging: tải 2 file lớn (≥ 500 MB), 1 file bị từ chối quyền, email thông báo; `kiemTraQuyenDrive()` trước / sau | Không file chia sẻ công khai / ra ngoài; email đúng người | Nhật ký Sheet, kết quả `kiemTraQuyenDrive` |
| R9 | Mở lại ghi | Dán Rules 2.3.2 ghép; ghi nhận người mở, giờ mở | Thao tác thường hoạt động | Biên bản |

Thứ tự ký sau khi khóa ghi: **Thủ kho (số lượng) → Kế toán (giá trị) → BGĐ (phê duyệt)**. Rules và script đều chặn BGĐ duyệt trước.

### Cần chủ hệ thống cung cấp hoặc phê duyệt (Claude không tự làm)
1. Tạo project Firebase Staging riêng (gói Spark), bật Email/Password, thêm tên miền thử; **không** bật Blaze.
2. Danh sách tài khoản thử theo 8 vai trò; **chỉ định người ký**: thủ kho, kế toán, thành viên BGĐ (3 người khác nhau) và gán đúng hồ sơ `kho` / `kt` / `bgd`.
3. Bản Rules đang chạy (dán vào `rules-dang-chay.txt` để ghép) và mã Apps Script đang chạy để đối chiếu.
4. Tài khoản Google + thư mục Drive thử (`ARCOTEK-STAGING-FILES`) cho Apps Script thử nghiệm; tự triển khai bằng đăng nhập của anh.
5. Phê duyệt: ngày giờ diễn tập (ngoài giờ), thời gian quay lui chấp nhận được, ứng viên commit quay lui sau R0–R5, quyết định GO / NO-GO.
6. Người giữ bản sao lưu và mật khẩu mã hóa (không gửi qua chat).

## [LỊCH SỬ] GĐ 2.3.1 – bổ sung
| Hạng mục | Công cụ / thay đổi |
|---|---|
| Ghép Rules hiện hành | `security/tools/merge-running-rules.mjs rules-dang-chay.txt` → `firestore.rules.tpl.merged` + báo cáo: khối giữ bản 2.3.1, khối chép nguyên văn, **khối con phải chép tay**, hàm trùng tên đổi `_old`, cảnh báo còn dùng `isMgr/isAdmin/isKho/role`. Không tự xuất bản |
| Quay lui an toàn | (1) `firestore.rules.maint` – chỉ đọc; (2) commit an toàn gần nhất đã PASS Emulator; (3) Q1-R (quyền tương đương bản chính) + giao diện cũ có bản vá – chỉ khi BGĐ chấp nhận màn hình không tải được |
| Apps Script | `Code.gs` thêm `init/chunk/finish` (file ≤ 2 GB, phần ≤ 8 MB, phiên gắn thư mục đã kiểm quyền, tiếp tục theo vị trí Drive trả về), `notify` (MailApp, chỉ thành viên còn hoạt động, tối đa 20 người), `kiemTraQuyenDrive()` (chạy tay, liệt kê file / thư mục chia sẻ công khai hoặc ra ngoài) |
| Quyền Google Drive | Chạy `kiemTraQuyenDrive()` trước và sau diễn tập; phải "ĐẠT – không có file chia sẻ ngoài phạm vi" |
| Nhiều người dùng | `security/rules.concurrency.test.mjs` (Emulator, 10 người); trên Staging: 3–5 người thật cùng nhận 1 đơn 30 dòng, cùng duyệt 1 đề nghị vượt – đối chiếu lũy kế + D-08 / D-09 |
| Dữ liệu lớn | `scripts/seed-large.mjs --project <staging> [--scale 0.1]` – 50 người, 500 CT, 20.000 việc, 10.000 phiếu kho, 100.000 tin nhắn, đơn mua 1–100 dòng (giả lập, từ chối production) |
| Số dư đầu kỳ | [Thay ở 2.3.2] `--lap-mau-so-du` → lập + ký 3 vai trò trong ứng dụng → `--so-du-id <id> --apply` (không còn `--so-du so-du.json`) |

## 0. Nguyên tắc
- Staging là **một project Firebase riêng** (đề xuất tên `arcotek-giaoviec-staging`), gói **Spark (miễn phí)** – theo quyết định 7, chưa bật Blaze.
- **Apps Script riêng, thư mục Drive riêng** (`ARCOTEK-STAGING-FILES`), tài khoản Google thử nghiệm riêng; không dùng thư mục Drive đang vận hành.
- Dữ liệu Staging: bản sao **đã che** (tên khách hàng, số điện thoại, số tài khoản thay bằng giá trị giả) hoặc dữ liệu giả lập. Không chép số tài khoản ngân hàng thật.
- Không đổi Rules, Apps Script, dữ liệu của project `arcotek-giaoviec` trong toàn bộ quá trình. Script chuyển đổi **từ chối chạy** với project production.

## 1. Dựng Staging (người thực hiện: anh hoặc người được giao; ~1 giờ)
1. Firebase Console → tạo project `arcotek-giaoviec-staging` → Firestore (asia-southeast1) → Authentication (Email/Password).
2. Tạo 8 tài khoản thử nghiệm theo 8 hồ sơ (bgd, sysadmin, qlct, tk, hs, tc, kt, kho) – mật khẩu do người tạo giữ, **không gửi qua chat**.
3. Web app config của Staging → tạo `firebase-config.staging.js` (khóa web là khóa công khai, không phải bí mật) và một bản web thử nghiệm ở đường dẫn riêng (ví dụ nhánh `ui-v2` chạy cục bộ hoặc GitHub Pages của repo thử nghiệm). **Không** đưa lên `arcotek.vn/giaoviec`.
4. Apps Script thử nghiệm: tạo project Apps Script mới bằng tài khoản thử nghiệm → dán `apps-script/Code.gs`, `apps-script/PermModel.gs`, `appsscript.json` → đặt Script Properties (`FIREBASE_PROJECT_ID`, `FIREBASE_API_KEY`, `DRIVE_ROOT_ID`, `LOG_SHEET_ID`) → Deploy web app → URL đặt vào `firebase-config.staging.js` (`UPLOAD_URL`).
5. Dán Rules **ghép** (mục 2) vào Staging.

## 2. Ghép Rules 2.3 với Rules đang chạy
Bản đang chạy **không có trong kho mã**. Quy trình:
1. Firebase Console (production) → Firestore → Rules → **sao chép toàn văn** (chỉ đọc, không bấm Publish) → lưu `rules-dang-chay-YYYYMMDD.txt` vào máy anh.
2. Đối chiếu từng khối với `firestore.rules` 2.3:

| Khối trong bản đang chạy | Xử lý trong bản ghép |
|---|---|
| `isAdmin()`, `isMgr()`, `isKho()`, đọc `role` / `kho` / `ketoan` | **Bỏ**. Thay bằng `cap()` / `capP()` sinh từ `perm-model.js` |
| `users`, `tasks`, `items`, `stock_moves`, `templates`, `meta/holidays`, `meta/counters` | **Dùng bản 2.3** (đã có trong mẫu) |
| `chats`, `messages`, `reads` | Bản 2.3 đã chuyển theo bản ghi phiên triển khai chat. **So từng điều kiện** với bản Console; khác biệt nào ngoài việc thay `isMgr/isKho/isAdmin` phải ghi lại và hỏi lại |
| `meta/setup`, `chats/{cid}/state/{x}` và mọi khối khác chỉ có ở bản đang chạy | **Chép nguyên văn** vào cuối mẫu `firestore.rules.tpl` (khu `[ĐỐI CHIẾU VỚI BẢN ĐANG CHẠY]`), rồi `npm run gen` |
| Hàm trùng tên với mẫu 2.3 | Đổi tên hàm của bản cũ (thêm hậu tố `_old`) – không ghi đè mù |

3. Sau khi ghép: `npm run check` (khớp mô hình) → `npm test` + `npm run test:q1r` trên Emulator → **chỉ khi đạt mới dán vào Staging**.
4. Lưu bản ghép + SHA-256 + kết quả TAP vào `bang-chung/`.

## 3. Rules Q1-R (quay lui giao diện, giữ bảo vệ tài chính)
- Sinh bằng `node tools/gen-rules.mjs --q1r` → `firestore.rules.q1r` (cùng mẫu, chỉ thay 4 khối – xem `tools/gen-rules.mjs`, hằng `Q1R`).
- Giao diện đi kèm: nhánh `main` + bản vá `main-compat-q1.patch` (không ghi giá vào `items` / `stock_moves`, gắn `legacyQ1: true`).
- Q1-R **giữ chặn**: `project_*`, `item_costs`, `stock_move_costs`, `fin_tx`, `receipts`, `po_track`. Phiếu kho có giá bị chặn; danh mục vật tư chỉ nhận `price = 0`.
- Q1-R **đóng băng** đổi quyền qua giao diện cũ (giao diện cũ không ghi nhật ký → bị chặn). Cần đổi quyền khi đang ở Q1 → làm bằng bản 2.3 trên Staging rồi chép, hoặc chờ khôi phục.
- **Điểm cần BGĐ chấp nhận**: giao diện cũ của Quản lý công trình đọc toàn bộ `tasks` → ở Q1-R, QLCT thấy đơn từ có số tiền **như hiện trạng đang chạy** (không tệ hơn bây giờ). Nếu không chấp nhận, phương án thay thế là Q1 chỉ quay lui đến bản 2.3 trước đó (không về `main`).
- Kiểm thử: `rules.q1r.test.mjs` (8 ca × 7 vai trò) – **chưa chạy Emulator**.

## 4. Diễn tập chuyển đổi (trên Staging, ngoài giờ)
| Bước | Lệnh / thao tác | Điều kiện đạt |
|---|---|---|
| 1 | Sao lưu Staging (Firestore → Export; Spark không có export có lịch → dùng `scripts/snapshot-lib.mjs` + xuất JSON bằng script, xem §6) | Có tệp sao lưu + SHA-256 |
| 2 | Chặn ghi: dán Rules bảo trì (chỉ đọc) | Thử ghi từ web bị từ chối |
| 3 | `node scripts/migrate-2.3.mjs --project arcotek-giaoviec-staging` (chạy thử) | Kế hoạch đúng loại / số lượng; xem `ke-hoach-chuyen-doi-*.json` |
| 4 | `... --apply` | Không lỗi |
| 5 | `node scripts/doi-soat-migration.mjs snapshot-truoc-*.json snapshot-sau-*.json` | **ĐẠT** mọi chỉ tiêu (D-07) |
| 6 | Dán Rules 2.3 ghép | `npm test` đã đạt trên Emulator với đúng SHA này |
| 7 | Kiểm Apps Script + Drive (mục 5) | 100% ca đạt |
| 8 | Kiểm theo vai trò: 8 tài khoản × TEST-CHECKLIST mục 1–13 | Không có lỗi mức Cao |
| 9 | Màn **Đối soát** (Cài đặt › Đối soát) bằng tài khoản Kế toán và BGĐ | D-01..D-04 khớp; FW-5 xử lý hết |
| 10 | Mở lại ghi | Ghi nhận thời gian, người mở |

Thời gian dự kiến: 2–3 giờ với dữ liệu hiện có. Ghi lại thời gian thực tế từng bước.

## 5. Kiểm Apps Script + Drive trên Staging (bản 2.3 – xem bổ sung 2.3.1 ở đầu tài liệu)
Đã tự kiểm logic bằng giả lập (`apps-script/selftest.mjs`, 10/10, **không gọi Google thật**). Trên Staging phải kiểm thật:
- Không token / token giả / token hết hạn / tài khoản khóa → từ chối.
- Tải file vào đơn không được xem (theo Rules) → từ chối; vào đơn được xem → OK.
- Hồ sơ công trình: CHT không có `proj.edit` → từ chối; PM → OK. Hồ sơ tài chính: chỉ `fin.docs.*`.
- File mới **không chia sẻ công khai**; nằm trong `ARCOTEK-STAGING-FILES`; có dòng nhật ký.
- Đổi `FIREBASE_PROJECT_ID` thành production → script từ chối.
- [2.3.1] Đã thêm tải file lớn theo phần và gửi email ở bản thử nghiệm; vẫn phải đối chiếu với bản đang chạy khi có mã nguồn.

## 6. Diễn tập quay lui (trên Staging)
| Mức | Diễn tập | Đạt khi |
|---|---|---|
| Q1 | Dán `firestore.rules.q1r`; chạy web `main` + `main-compat-q1.patch`; tạo 1 phiếu nhập, 1 phiếu xuất, 1 đơn | Thao tác thường được; mọi đọc tài chính bị chặn (thử bằng tài khoản NV, QLCT); phiếu kho mới có `legacyQ1: true` |
| Q2 | Sửa cục bộ 1 điều kiện, chạy lại Emulator | Chỉ đúng ca đó đổi kết quả |
| Q3 | Khôi phục 1 collection từ bản sao lưu sau khi đã có giao dịch mới | Giao dịch mới không mất (đối soát D-07 trước / sau); không ghi đè tài liệu tạo sau bản sao lưu |

## 7. Sao lưu (quyết định 8)
- Người giữ bản sao lưu: **chủ sở hữu doanh nghiệp** (anh). Bản sao lưu mã hóa (7-Zip AES-256), mật khẩu do anh giữ, không lưu cùng tệp.
- Dự phòng: một bản thứ hai trên ổ ngoài cất riêng; danh sách SHA-256 của mỗi bản sao lưu ghi vào sổ.
- Trên Spark không có xuất dữ liệu có lịch của Google → sao lưu bằng script đọc toàn bộ (tốn lượt đọc, xem FIREBASE-COST-ESTIMATE §5); khi bật Blaze mới dùng Export / PITR chính thức.

## 8. Lịch bảo trì (quyết định 9)
Chỉ bảo trì **ngoài giờ** (đề xuất 19:00–22:00 ngày làm việc hoặc sáng Chủ nhật), **sau khi** diễn tập §4 và §6 đạt trên Staging. Báo trước cho nhân viên ít nhất 1 ngày.

## 9. Bằng chứng cần thu (để chuyển NO-GO → GO)
1. TAP Emulator của `rules.test.mjs` và `rules.q1r.test.mjs` cho **đúng SHA** bản ghép + `rule-coverage.html`.
2. Biên bản diễn tập §4, §6 (thời gian, kết quả đối soát D-07).
3. Kết quả kiểm Apps Script §5 + nhật ký Sheet.
4. TEST-CHECKLIST điền cột "PASS Staging".

---

## GĐ 2.3.4 – bổ sung vào kế hoạch Staging (chưa thực hiện – cần project Staging Spark miễn phí riêng)

1. Chạy đủ bộ kiểm thử độc lập: `security/chay-kiem-thu.bat` (987 phép thử cũ + 35 mới, theo nhóm, lặp M1–M4 ×10, M4 trình duyệt) → mã 0, đủ bằng chứng độ phủ từng nhóm.
2. `staging/scripts/sao-luu-emulator.bat` (kịch bản 200 vật tư bằng lệnh thật) → 26/26, mã 0.
3. `staging/scripts/run-drill.bat` (R0–R5 + R9) → đạt trên cùng bộ dữ liệu, không có chữ ký tạo bằng Admin.
4. Trên Staging: tạo index collection group `messages.t`, `lines.at`, `entries.at`; chạy `lam-moi-danh-muc.mjs --kieu full --ghi`; đo **số thật** Firebase Console 7 ngày liên tiếp (gồm 1 ngày sao lưu toàn bộ, 1 ngày đối soát) → điền `performance/so-do-that.json`, chạy lại dự báo.
5. Đo Drive / Apps Script thật: tệp 10 MB → 2 GB, Wi-Fi và 4G, ngắt mạng giữa chừng.
6. Diễn tập khôi phục chế độ A vào project trống + chế độ B vào Staging có thay đổi sau sao lưu.
