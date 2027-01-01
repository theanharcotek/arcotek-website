# Nguyên nhân gốc và cách sửa – GĐ 2.3.5.3

Đầu vào: gói QA `ARCOTEK-2352-QA.zip` (E1.tsv, TAP, fixture-52.patch, qa52/qa52b, check-archive, archive-real, dest/source logs).

## 1. E1 tài chính gốc 15/29
**Tái hiện trước khi sửa** (`qa-emulator/tai-hien-2353.mjs`, Firestore giả lập): 4/4.

| Mã | Tái hiện |
|---|---|
| TR-1 | Dữ liệu thử của `rules.taichinh` không có `system/theo_doi` → `saoLuuKhoiPhucEmu` dừng `chua-bat-theo-doi`. Đúng lỗi của TCH-R ×8, DC-R, DC-T |
| TR-2 | Cùng dữ liệu đi qua `hoanThienSeed` (giống seed thật) → khôi phục mã 0, đủ 261/261 |
| TR-3 | Ca THIẾU CẤU HÌNH (`batBuoc=false`) giữ riêng → dừng đúng mã, đích không bị ghi |
| TR-4 | DC-W: `setDoc` ném lỗi SDK **đồng bộ**, trước khi Promise được tạo. `assert.rejects(promise)` không bắt được; `assert.rejects(async () => …)` bắt được |

**Nguyên nhân**: bộ thử dựng dữ liệu riêng, lệch seed thật. Seed thật luôn ghi `system/theo_doi {batBuoc, tuLuc}` và `_u` = giờ máy chủ.

**Sửa**
- Thêm `hoanThienSeed(D, U)` vào `full-dr/du-lieu-pccc.mjs`. Seed Staging, E3 và bộ thử Rules đều dùng **cùng hàm này**.
- DC-W bọc async; lỗi phải được phân loại `LOI_SDK`, không phải `QUYEN`.
- Thêm ca riêng **TCH-DC-C** (thiếu cấu hình → dừng đúng mã, đích trống).
- Không đổi kỳ vọng ca gốc nào.

## 2. Trần 1.000 biểu thức (TCH-W4, E3b, E3c + 33 dòng log, kể cả ca xanh)
**Phân tích log QA**: chỉ có 2 quy tắc thực sự chạm trần – `tasks create` (L449, việc không phải đơn; 42 dòng) và `tasks get` (L444; 3 dòng). Các dòng "evaluation error" đi kèm chỉ là hệ quả: ngân sách biểu thức tính **chung cho cả yêu cầu**, nên khi đã cạn thì mọi quy tắc còn lại đều lỗi.

**Nguyên nhân (tại nguồn sinh Rules)**
- `capv(k)` gọi `defaultsFor(prof())`, dựng bảng quyền mặc định của hồ sơ **mỗi lần** được gọi.
- `cap(k)` gọi `capv` **2 lần**.
- `scopeOk(v, p)` tham chiếu `v` ở **5 vế**. Ca bị từ chối phải đi hết cả 5 vế, nên `capv` bị đánh giá lại tới 5 lần.
- `taskRead` gọi `cap` 5 lần, cộng `capP`.
- Kết quả: đúng các ca **bị từ chối** (người ngoài công trình, thiếu người giao, u-kt đọc việc) cạn ngân sách trước khi ra `false`.

**Sửa (không nới quyền)** – `firestore.rules.tpl` và `tools/gen-rules.mjs`:
1. Bộ sinh thay mọi lời gọi `cap*('khóa')` bằng `cap*('khóa', <mặc định RIÊNG của khóa đó theo hồ sơ>)`, lấy từ `perm-model.js`. Ví dụ: `(prof() in ['bgd','kt'] ? true : '')`.
2. `capv(k, d) = grants.get(k, d)`, không còn dựng bảng mặc định.
3. `cap(k, d) = active() && capv(k, d) in [true, 'all']`, chỉ đánh giá một lần.
4. `scopesFor(p)` là danh sách phạm vi được chấp nhận trên công trình p; `capP`/`capR` dùng `capv(...) in scopesFor(p)`, chỉ tham chiếu một lần.
5. Sinh lại cả 4 biến thể: chính, q1r, bảo trì, chốt sổ.

Chi tiết và bằng chứng tương đương: RULES-1000-REPORT.md.

## 3. P1 – mất bằng chứng tài chính mà bộ đếm vẫn trả 0
**Tái hiện** (BC-02, BC-03; giữ bản cũ tại `tai-chinh/cu/doi-chieu-gia-tri-2b3f661.mjs`):
- Chỉ chép báo cáo + nhật ký, không có `.luu-tru.enc`: bản cũ `soChoXuLy` = **0**.
- Thiếu `receipts/*`: bản cũ = **0**.

**Nguyên nhân**: trạng thái "xong" chỉ được suy ra từ nhật ký xử lý (đề xuất → duyệt → áp dụng thành công). Không có bước nào đọc lại kho lưu trữ hay chứng từ. Ngoài ra, khi `D` rỗng thì 56 giá trị đã chuyển không được kiểm.

**Sửa**: tách **trạng thái duyệt** khỏi **trạng thái xác minh**, và thêm cổng xác minh bằng chứng (`tai-chinh/xac-minh-lib.mjs`). Chi tiết: FINANCIAL-EVIDENCE-REPORT.md.

## 4. Chi phí xác minh hằng ngày
Việc `hang-ngay` của Backup Manager vẫn chạy **kiểm theo nhóm** (đọc khoảng 1 lượt / tài liệu mỗi đêm). Vì vậy dự báo "xác minh gia tăng" của 2.3.5.2 chưa đúng với lịch thật.

**Sửa**: thêm `sao-luu.mjs --kieu xac-minh-gia-tang` và đặt vào lịch `hang-ngay`, ngay sau sao lưu gia tăng. Kiểm thử XL-01..04.
