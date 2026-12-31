> **GĐ 2.3.4.3 (31/12/2026): tài liệu này đã được thay thế bởi bộ tài liệu `docs/gd2343/` (01–18).** Khi có chỗ mâu thuẫn – đặc biệt: "quét cấu trúc" nay là **kiểm kê cây** (cha ảo, ≈ 2 lượt / tài liệu), trạng thái VERIFIED chỉ có sau kiểm kê theo đường dẫn phiên bản 3, kết quả xác minh kiểu cũ coi như CHƯA XÁC MINH, BAT mới đánh số 01–12, hạn mức kiểm lại 31/12/2026 – thì theo tài liệu mới.

# Phương án quay lui – GĐ 2.3.4.2

GĐ 2.3.4.2 **không thay đổi production**: không merge, không deploy, không đổi Rules đang chạy, không đổi Apps Script, không migration. Mọi thay đổi nằm trên nhánh `ui-v2`.

## 1. Quay lui mã (nhánh ui-v2)

| Muốn | Lệnh |
|---|---|
| Về trạng thái GĐ 2.3.4.1 | `git checkout 1d3e1a6` (hoặc `git revert` các commit trong `DANH-SACH-COMMIT-GD2.3.4.2.txt`) |
| Chỉ bỏ thư viện sao lưu mới | Khôi phục `staging/scripts/sao-luu-lib.mjs` từ `doi-chung/sao-luu-lib-2.3.4.1.mjs`. **Không khuyến nghị** – bản đó có lỗi P0-04 / 05 / 06 |

## 2. Tương thích bản sao lưu giữa các phiên bản

| Bản sao tạo bởi | Đọc bằng 2.3.4.2 | Đọc bằng 2.3.4.1 |
|---|---|---|
| Chu kỳ 2.3.4.1 (`bat-kip.json` 1 tệp) | **Được** (`verifyCycle` / `loadCycle` nhận cả 2 dạng) | Được |
| Chu kỳ 2.3.4.2 (`bat-kip-NNNN`, nhiều vòng) | Được | **Không** – báo thiếu `bk.file` |
| Gia tăng | Được | Được |
| Ảnh chụp đối soát chuyển đổi v3 | **Từ chối** – phải chụp lại bằng v4 (cố ý, vì v3 băm cả `_u`) | – |

Vì vậy, sau khi đã chạy chu kỳ 2.3.4.2 thì **không** quay lui thư viện sao lưu về 2.3.4.1. Nếu buộc phải quay lui, giữ thư mục bản sao 2.3.4.2 riêng và đọc bằng 2.3.4.2.

## 3. Khi triển khai Staging (sau khi anh/chị duyệt)

1. Trước khi đổi gì: chạy chu kỳ toàn bộ, ghim `GIU` với lý do `truoc-nang-cap`, rồi khôi phục thử ngoại tuyến.
2. Đổi Rules Staging. Nếu lỗi: dán lại Rules cũ (lưu kèm bản sao bằng `--rules`) và chạy lại kiểm thử.
3. Dữ liệu sai sau thử nghiệm: khôi phục chế độ A vào project **Staging trống**, đối soát, rồi quyết định. Không khôi phục thẳng vào production bằng script.
4. Chốt sổ / chuyển đổi: nếu R5 không đạt, **không mở lại**. Hệ thống giữ Rules bảo trì; khi đó sửa nguyên nhân rồi chạy lại R4–R5.

## 4. Quay lui production (khi có, ở giai đoạn sau)

Chỉ thực hiện theo kế hoạch được duyệt riêng: bản sao `truoc-nang-cap` đã ghim và khôi phục thử đạt; Rules cũ có trong Git; Apps Script cũ có phiên bản triển khai cũ; tắt cờ bảo trì sau đối soát.


---

# PHỤ LỤC – nội dung các giai đoạn trước (giữ nguyên)

# ROLLBACK-PLAN – Kế hoạch quay lui (bản sửa giai đoạn 2.2)

> **Trạng thái hiện hành: GĐ 2.3.3 – NO-GO.** Kết luận, kết quả kiểm thử và rủi ro hiện hành nằm ở **GD2.3.3-BAO-CAO.md**. Các mục gắn nhãn **[LỊCH SỬ …]** chỉ để đối chiếu, **không còn hiệu lực** nếu mâu thuẫn với bản 2.3.3.

## GĐ 2.3.1 – chính sách quay lui (quyết định 1)
- **Không chấp nhận quay lui làm mở rộng quyền xem đơn từ tài chính.** Q1-R nay giữ phân quyền **tương đương bản chính** (đã bỏ khối cho QLCT đọc toàn bộ `tasks`); chỉ còn khác ở phần kho của giao diện cũ (phiếu không giá, danh mục `price = 0`).
- Phần giao diện cũ không tương thích (vd danh sách việc của QLCT) → **chế độ bảo trì** `firestore.rules.maint` (đọc như bản chính, mọi thao tác ghi bị từ chối) hoặc **phiên bản an toàn gần nhất đã kiểm thử** (một commit cụ thể của `ui-v2` có kết quả Emulator đạt trên đúng SHA Rules).
- Thứ tự quay lui: (1) bật bảo trì → (2) quay về bản an toàn gần nhất đã kiểm thử → (3) chỉ dùng giao diện cũ + Q1-R khi BGĐ chấp nhận các màn hình không tải được.
- Bộ thử: `rules.q1r.test.mjs` 72 phép thử (thêm hồ sơ Nhân viên hồ sơ, thêm Q09), `rules.maint.test.mjs` 48 phép thử – **chưa chạy Emulator**.

## [LỊCH SỬ 2.3 – xem 2.3.1] GĐ 2.3 – Q1-R đã soạn
- `security/firestore.rules.q1r` sinh từ cùng mẫu (`node tools/gen-rules.mjs --q1r`); bộ thử `rules.q1r.test.mjs` (8 ca × 7 vai trò) – **chưa chạy Emulator**.
- Giao diện quay lui: nhánh `main` + `staging/main-compat-q1.patch` (không ghi giá vào `items` / `stock_moves`, đánh dấu `legacyQ1`).
- Điểm cần BGĐ chấp nhận trước khi dùng Q1-R: QLCT thấy đơn từ có số tiền như hiện trạng (giao diện cũ đọc toàn bộ `tasks`). Đổi quyền qua giao diện cũ bị đóng băng.
- Diễn tập Q1, Q2, Q3 trên Staging: STAGING-PLAN §6.


## Nguyên tắc bắt buộc
1. **Quay lui không được làm tái xuất hiện lỗ hổng đã biết.** Không bao giờ dán lại Rules cũ (cho mọi người đọc giá nhập) hay ghi lại `price` vào `items`/`stock_moves`.
2. **Không mất giao dịch mới**: mọi document phát sinh sau sao lưu được giữ lại và xử lý (mục 4). Không "khôi phục đè" toàn bộ database.
3. **Phát hiện chênh lệch** bằng đối soát trước khi và sau khi quay lui.
4. **Kiểm soát cả ghi phía máy chủ**: script migration và Apps Script cũng phải dừng / quay lui đồng bộ.
5. **Diễn tập trên staging trước** (DEPLOYMENT-PLAN G4).

## 1. Ba mức quay lui

| Mức | Khi nào | Làm gì | Bảo mật tài chính |
|---|---|---|---|
| **Q1 – Giao diện** | Lỗi hiển thị, lỗi thao tác | Revert PR giao diện về bản trước. Giữ Rules 2.2 và dữ liệu đã tách. Giao diện cũ chạy với **Rules tương thích** (Q1-R, mục 2) | **Giữ nguyên**: giá vẫn ở `item_costs` (giao diện cũ không thấy giá, chấp nhận mất cột giá tạm thời) |
| **Q2 – Rules** | Rules chặn nhầm nghiệp vụ hợp lệ | Sửa **cục bộ** điều kiện gây lỗi (nới đúng 1 điều kiện, có lý do, ghi nhật ký). Không dán lại Rules cũ | **Giữ nguyên** các collection tài chính |
| **Q3 – Dữ liệu** | Migration sai số liệu (đối soát lệch) | Dừng ghi (Rules bảo trì), sửa bằng script từ bản sao lưu **chỉ cho các trường bị sai**, đối soát lại | Giữ giá ở collection riêng; không ghi về `items` |

## 2. Rules tương thích cho giao diện cũ (Q1-R)
Giao diện cũ đọc `role`, `kho`, `ketoan`, `price` trong `items`. Bản Q1-R:
- Giữ toàn bộ chặn đọc `item_costs`, `stock_move_costs`, `project_*`.
- Cho giao diện cũ ghi phiếu kho **không có giá** (giá trị tồn tạm dừng cập nhật); ghi log để bổ sung sau.
- Migration đã ghi `role` (suy từ hồ sơ) cho mọi user, nên giao diện cũ vẫn phân vai trò đúng.
- Bản Q1-R phải được soạn và **kiểm thử Emulator cùng lúc** với Rules 2.2 (chưa làm, ghi ở PRODUCTION-READINESS).

## 3. Phát hiện chênh lệch và kiểm tra toàn vẹn
| Kiểm tra | Cách làm |
|---|---|
| Số document mỗi collection | So với số lúc sao lưu + số document mới (theo `createdAt`/`at` > thời điểm sao lưu) |
| Tồn kho | `items.qty` ↔ `item_costs.qty`; Σ giá trị tồn ↔ Σ sổ giá (D-01, D-02) |
| Chứng từ ↔ bút toán | Đơn duyệt xong ↔ `c_`/`tt_`/`fin_tx`; phiếu xuất có CT ↔ `px_` (D-03, D-04) |
| Quyền | Mọi user có `profile` hợp lệ; mỗi thay đổi quyền sau triển khai có `perm_audit` tương ứng |
| Mã băm | Mã băm từng document của các collection bất biến (phiếu kho, sổ giá, bút toán, nhật ký) trước / sau quay lui phải giống nhau |

## 4. Document mới phát sinh sau sao lưu
1. Liệt kê document có `createdAt`/`at` sau thời điểm sao lưu (mọi collection có trường thời gian; collection không có trường thời gian sẽ so danh sách ID với bản sao lưu).
2. **Không xóa.** Phân loại:
   - Hợp lệ → giữ.
   - Phát sinh do lỗi → **đảo** (bút toán) hoặc đánh dấu hủy (đơn từ).
3. Nếu phải khôi phục một trường từ bản sao lưu, script chỉ ghi đúng trường đó cho đúng document, và ghi log trước / sau.

## 5. Kiểm soát tác vụ ghi phía máy chủ
- Dừng script migration đang chạy (khóa bằng document `meta/maintenance` mà script kiểm tra trước mỗi lô).
- Apps Script: chuyển về phiên bản **có kiểm tra quyền** gần nhất. Không quay về phiên bản không kiểm tra quyền; nếu lỗi thì tạm tắt chức năng tải file tài chính.
- Không còn Cloud Functions (chưa dùng); nếu sau này dùng thì phải tắt trigger trước khi khôi phục dữ liệu.

## 6. Thời gian và trách nhiệm (điền sau diễn tập)
| Mức | Thời gian dự kiến | Người thực hiện | Người quyết định |
|---|---|---|---|
| Q1 | 5–10 phút | Claude / quản trị | Anh |
| Q2 | 10–30 phút | Claude | Anh |
| Q3 | 1–3 giờ (bảo trì) | Claude + kế toán đối soát | Anh |

**Trạng thái diễn tập: CHƯA KIỂM THỬ.**

## GĐ 2.3.3 – bổ sung
- Chưa chọn commit quay lui (theo quyết định). Mức quay lui: (1) Rules bảo trì (chỉ đọc); (2) commit an toàn gần nhất **đã PASS Emulator** – chọn sau R0–R5; (3) khôi phục từ sao lưu vào Staging (`khoi-phuc.mjs`, giữ giao dịch sau mốc) rồi đối soát.
- Diễn tập: `staging/scripts/drill-r1-r5.mjs` (R0 → R5 → R9 mở lại), `sao-luu-emulator.sh` – **chưa chạy**.

---

## GĐ 2.3.4 – quay lui

- Quay lui mã web về 2.3.3 / bản đang chạy: phải quay lui **Rules** về bản tương ứng (bản cũ không ghi nhật ký xóa → bị Rules 2.3.4 chặn khi xóa). Q1-R 2.3.4 đã gồm nhật ký xóa → giao diện cũ (Q1) xóa việc sẽ bị chặn: dùng chế độ bảo trì hoặc bổ sung nhật ký xóa vào bản vá main-compat trước khi dùng Q1-R.
- `_xoa` và `catalog` có thể để nguyên khi quay lui (không ảnh hưởng mã cũ).
- Khôi phục dữ liệu khi sự cố: **luôn** khôi phục chế độ A vào project Staging trống, đối soát, rồi mới quyết định chế độ B vào production (script từ chối khôi phục thẳng vào production).
