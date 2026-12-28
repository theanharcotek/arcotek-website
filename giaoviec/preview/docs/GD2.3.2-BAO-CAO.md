# [LỊCH SỬ] GĐ 2.3.2 – Xử lý kết quả kiểm thử độc lập 2.3.1

> **Đã được thay bằng `GD2.3.3-BAO-CAO.md`.** Kết quả độc lập của bản này: 849/852 (hai lượt, xem báo cáo 2.3.3 §1).

> **Kết luận: NO-GO.** Nhánh `ui-v2`. Không merge, không deploy, không bật Blaze / billing, không chuyển dữ liệu thật, không thay Rules, Drive hay Apps Script đang chạy.
> Tài liệu này thay `GD2.3.1-BAO-CAO.md` làm **nguồn hiện hành**. Kết quả của bản 2.3.1 **không** được dùng để kết luận cho bản 2.3.2.

## 1. Kết quả kiểm thử độc lập bản 2.3.1 – ghi RIÊNG, không gộp
### 1.1 Lần chạy gốc (người rà soát, Firestore Emulator, commit `a39711d`)
| Bộ | Kết quả | Ca lỗi | Nguyên nhân đã xác định |
|---|---:|---|---|
| Chính | 592/592 | — | — |
| Q1-R | 71/72 | Q09 · u7 | **Kỳ vọng của test sai chính sách**: Kế toán (u7) được xem đơn thanh toán (X01, `FIN_FORM_TYPES`). Rules đúng |
| Bảo trì | 48/48 | — | — |
| Đồng thời | 1/3 | M2, M3 | **Lỗi mã test**: M2 dùng tham chiếu của nhiều đối tượng Firestore trong một giao dịch; M3 đặt `ord = 30` cho cả dòng 2 (đặt 5). Rules không đổi |
| **Tổng** | **712/715**, mã thoát 1 | 3 | không bỏ qua, không hủy |

### 1.2 Các lần chạy bổ sung của người rà soát (bản sao có vá test, Rules giữ nguyên) – KHÔNG cộng vào 1.1
| Tệp | Kết quả | Nội dung |
|---|---:|---|
| `bo-sung/qfix.tap` | 72/72 | Q1-R với `Q09.patch` |
| `bo-sung/qmain.tap` | 8/8 | Q09 trên Rules chính |
| `bo-sung/qa.tap` | 3/3 | Đồng thời với `M2-M3.patch` (cổng 8091/8092) |
| `uid.patch` | 5 đầu vào + 12 ca mô phỏng | Kiểm định dạng UID trong `checkOpening` |

### 1.3 Đối chiếu SHA-256 gói kiểm thử ↔ nhánh (trước khi sửa)
12/12 tệp trong gói của người rà soát **trùng** với commit `a39711d` (`firestore.rules` b173f185…, `.q1r` 2cef634d…, `.maint` 2cd95f60…, `.tpl` c4cc95b0…, 4 tệp test, `run-suites.mjs`, `gen-rules.mjs`, `perm-model.js`, `package-lock.json`). Bằng chứng gốc lưu tại `evidence/doc-lap-2.3.1/`.

## 2. Sáu quyết định và cách thực hiện
| QĐ | Thực hiện |
|---|---|
| 1. Giữ nhận hàng theo dòng, chưa bật Blaze | Giữ nguyên `receipts/{rid}/lines/{i}` + `po_track/{po}/lines/{i}`. Không thêm gì cần Blaze |
| 2. Chưa chọn bản quay lui | Không chỉ định commit quay lui. Kế hoạch diễn tập ở `staging/STAGING-PLAN.md` §GĐ 2.3.2 để chọn **sau** Staging |
| 3. Thủ kho ký số lượng, kế toán ký giá trị, BGĐ duyệt | `opening_balance/{ob}` bất biến + `sign/{kho,ketoan,bgd}`; Rules + script + giao diện + test (mục 3.3) |
| 4. Tích hợp bản sửa sau khi đối chiếu mã | `Q09.patch`, `M2-M3.patch`, `uid.patch` áp dụng **sau** khi đối chiếu với web thật (mục 3) |
| 5. Hoàn thiện kiểm thử, bảo mật, chuyển đổi, khôi phục trước phân hệ mới | Không thêm phân hệ. Chỉ sửa test, đóng gói, chuyển đổi, diễn tập |
| 6. Không merge / deploy / billing / dữ liệu thật | Giữ nguyên. Script chuyển đổi vẫn từ chối `arcotek-giaoviec`; script diễn tập chỉ chạy khi có `FIRESTORE_EMULATOR_HOST` |

## 3. Thay đổi mã
### 3.1 Q09 – Kế toán xem đơn thanh toán (u7 ≠ u8)
- Áp dụng `Q09.patch`: Q09 kỳ vọng `u1` (BGĐ), `u3` (người lập), `u7` (Kế toán). `u8` (Quản lý công trình, không có quyền tài chính) **vẫn bị chặn**. Rules **không đổi**.
- Đối chứng tự động, **cùng dữ liệu, cùng dòng mã** ở cả `rules.test.mjs` (Rules chính) và `rules.q1r.test.mjs` (Q1-R):

| Ca | Đơn (người lập u3) | Được đọc |
|---|---|---|
| V01 | Thanh toán | u1, u3, u7 |
| V02 | Nghỉ phép | u1, u3 |
| V03 | Công tác **có** chi phí | u1, u3, u7 |
| V04 | Công tác **không** chi phí | u1, u3 |

### 3.2 Đồng thời M2–M3 + nguyên nhân từng Promise bị từ chối
- Áp dụng `M2-M3.patch`: một DB cho mỗi giao dịch; `ord` lấy **theo từng dòng từ dữ liệu đơn** (`ORD = [30, 5]`), giống web (`ordOf(po, i)` trong `applyRcvLine` / `decideOver`, một `db` toàn cục — đã đối chiếu mã `app.js`).
- Mỗi Promise được phân loại `ok / vuot / tranh-chap / da-xu-ly / rules / khac` và in ra TAP (`# diagnostic`). Test **thất bại** nếu có từ chối loại `rules` hoặc `khac` (không để `allSettled` che lỗi).
- M1, M3 kiểm **lũy kế từng dòng** và **từng bút toán** `rcv_{rid}_{i}` (thành công → có dòng phiếu + bút toán đúng tiền; bị từ chối → không có). M2 kiểm đúng 1 lần cộng `extra`, người duyệt khớp giao dịch thành công.
- **M4 mới**: phiếu 5 dòng, phiên 1 ghi 2 dòng rồi "mất kết nối"; phiên mới (mô phỏng tải lại trang) đọc phiếu, bỏ qua 2 dòng đã có, ghi 3 dòng còn thiếu, đánh dấu xong; phát lại dòng 0 bị từ chối.
- Trên bản xem trước (code web thật): **G25** – phiếu 20 dòng ngắt ở dòng 7 → **tải lại trang thật** (dữ liệu giả giữ qua `sessionStorage`) → bấm nút **"Tiếp tục ghi"** trên giao diện → 20 dòng, 20 bút toán, lũy kế 10/dòng, trạng thái "xong".

### 3.3 Số dư đầu kỳ – UID, đúng người, đúng vai trò, gắn nội dung + mốc chốt
| Lớp | Kiểm |
|---|---|
| Firestore Rules (`opening_balance`) | Chỉ Kế toán / BGĐ lập; **không sửa, không xóa**; băm 64 hex; mốc chốt ở quá khứ. Chữ ký: đúng hồ sơ (`kho` / `kt` / `bgd`), `uid` = người đăng nhập, băm = băm nội dung (thủ kho ký `hashQty`, kế toán + BGĐ ký `hash`), có SHA-256 biên bản, ký sau mốc chốt, BGĐ chỉ ký khi đủ 2 chữ ký và **3 người khác nhau** |
| Script chuyển đổi (`checkOpening`, tích hợp `uid.patch`) | Đọc từ Firestore, **không tin JSON**: thiếu bản ghi, băm ≠ nội dung, thiếu mốc, thiếu chữ ký, UID sai định dạng / không có trong danh sách người dùng / bị khóa / sai hồ sơ, 1 người 2 vai, **số dư bị sửa sau khi ký**, ký trước mốc chốt, thiếu bằng chứng, BGĐ duyệt trước, **có phát sinh kho sau mốc chốt**, mã thiếu / thừa so với danh mục → **chặn (mã 3)** |
| Đối soát (`doi-soat-migration.mjs`) | Nhận bản số dư đã ký đã xuất, kiểm lại chữ ký và đối chiếu từng mã với `B.costs` |
| Giao diện (Cài đặt › Đối soát › Số dư đầu kỳ) | Kế toán / BGĐ lập từ tệp mẫu; trình duyệt tính băm **giống hệt** script (G23 so khớp); mỗi người chỉ thấy nút ký của vai trò mình; SHA-256 tính từ tệp biên bản đã ký |

## 4. Kết quả kiểm thử bản 2.3.2 – theo LOẠI
| Bộ | PASS mô phỏng | PASS Emulator | PASS Staging | FAIL | CHƯA KIỂM THỬ |
|---|---|---|---|---|---|
| Rules chính 696 (592 cũ + **104 mới**: V01–V04, O01–O09 × 8 người) | — | 0 | 0 | 0 | **696** |
| Q1-R 104 (72 cũ + **32 mới**: V01–V04) | — | 0 | 0 | 0 | **104** |
| Bảo trì 48 | — | 0 | 0 | 0 | **48** |
| Đồng thời 4 (3 cũ + **M4**) | — | 0 | 0 | 0 | **4** |
| Tự kiểm bộ chạy (6 tình huống lỗi) | **6/6** (Emulator giả) | — | — | 0 | — |
| `npm run check` trong kho + thư mục sạch có `staging-apps-script/PermModel.gs` | đạt; thư mục sạch **thiếu** tệp → báo rõ, mã 2 | — | — | 0 | Windows |
| Luồng 2.3.2 `flows232.py` (G23 băm, G24 6 ca ký, G25 tải lại trang) | **8/8** | — | — | 0 | — |
| Luồng 2.3.1 `flows23.py` | **23/23** | — | — | 0 | — |
| Luồng 2.2 `flows.py` | **26/26** | — | — | 0 | — |
| Ma trận 2.2 `rules_matrix.py` | **360 / 360** | — | — | 0 | — |
| Tìm kiếm + Dashboard `search231.py` | **12/12** | — | — | 0 | — |
| D-07 + chuyển đổi `d07-tests.mjs` (12 ca cũ + S1–S10, S4b) | **23/23** (Firestore giả lập trong bộ nhớ) | 0 | 0 | 0 | **`d07-emulator.sh`** |
| Apps Script `selftest.mjs` | **14/14** (giả lập Google) | — | 0 | 0 | Google thật |
| Windows `chay-kiem-thu.bat` | rà tĩnh (CRLF, `EnableDelayedExpansion`, `exit /b`, bỏ `pause` khi có `CI`) | — | — | — | **chưa chạy trên Windows** |

**Lý do CHƯA KIỂM THỬ Emulator:** máy làm việc không tải được Firestore Emulator (HTTP 403 từ storage.googleapis.com, kiểm lại ngày 24/12/2026). Bộ chạy và hướng dẫn được giao lại để anh / người rà soát chạy.

Tên ca: 592/592 tên ca chính giữ nguyên; Q1-R 64/72 giữ nguyên (8 ca Q09 đổi tên theo `Q09.patch`); đồng thời 1/3 giữ nguyên (M2, M3 đổi tên theo `M2-M3.patch`). Không bỏ ca cũ nào; bộ chạy **dừng với mã 2** nếu số ca cũ khác 715.

## 5. Bộ chạy và gói độc lập
- `tools/run-suites.mjs`: kỳ vọng 696 / 104 / 48 / 4; mỗi bộ chạy trên project giả riêng `demo-arcotek-<bộ>` → **độ phủ Rules lưu riêng sau từng bộ** (`bang-chung/<bộ>.rule-coverage.html/.json`); ghi SHA commit (`GIT_COMMIT` / `git` / `COMMIT.txt`), SHA-256 Rules + test, mã thoát từng bộ, ca cũ / ca mới; lưu `ket-qua-tong-hop.json` **sau từng bộ**; nhận đường dẫn Windows (`\`).
- `firebase.json`: `singleProjectMode: false` để Emulator nhận nhiều project giả.
- `tools/gen-gs.mjs`: tìm `PermModel.gs` ở `../../staging/apps-script/` (kho mã) **hoặc** `staging-apps-script/` (gói độc lập) **hoặc** `PERMMODEL_GS`; thiếu → thông báo rõ, mã 2.
- Gói `ARCOTEK-GD2.3.2-security-tests.zip` kèm `staging-apps-script/PermModel.gs` và `COMMIT.txt` → `npm run check` chạy ngay khi giải nén ở thư mục sạch.

## 6. Điểm còn chặn (NO-GO)
1. 852 phép thử Emulator 2.3.2 **chưa chạy** (môi trường bị chặn tải Emulator).
2. `d07-emulator.sh` (thiếu số dư → chặn; sửa sau ký → chặn; ngắt lô 1 → chạy tiếp; chạy lại 0 thao tác; đối soát) **chưa chạy**.
3. Windows BAT chưa chạy trên Windows.
4. Staging chưa dựng; diễn tập bảo trì / đối soát / quay lui / đo lượt đọc / Drive chưa làm; chưa chọn commit quay lui; chưa chốt ngày.
5. Apps Script, Drive, email chưa thử trên Google thật; chưa đối chiếu với mã Apps Script đang chạy.
6. Danh sách người ký số dư đầu kỳ (thủ kho, kế toán, BGĐ) chưa được chủ hệ thống phê duyệt.
