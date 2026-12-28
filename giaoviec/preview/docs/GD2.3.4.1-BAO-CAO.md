# BÁO CÁO KỸ THUẬT GĐ 2.3.4.1 – Kết luận: **NO-GO** (chưa có bằng chứng Emulator / Staging)

Nhánh `ui-v2`, nền `c95433a` (GĐ 2.3.4). Không merge, không deploy, không bật billing, không đụng dữ liệu / Rules / Apps Script thật.

**Nhãn kết quả:**
- **PASS MÔ PHỎNG**: chạy mã thật trên Firestore / firebase-admin giả lập.
- **PASS TRÌNH DUYỆT**: Chrome thật chạy bản xem trước, Firestore + Rules mô phỏng trong trình duyệt.
- **CHƯA KIỂM THỬ**: chưa chạy được ở đây. Emulator không tải được (lỗi 403 storage.googleapis.com).

## 1. Ba lỗi P0 sao lưu

| P0 | Nguyên nhân | Sửa | Bằng chứng |
|---|---|---|---|
| P0-01 | Gia tăng chọn theo trường nghiệp vụ `receipts.at`. Phiếu tạo hôm qua, nhận dòng hôm nay → bỏ sót đầu phiếu. | Dấu thay đổi máy chủ `_u`, cổng theo dõi, sơ đồ dữ liệu kiểm khớp Rules. | A01 nguyên văn QA: nDone 1, totDone 9.000.000, 1 dòng, lũy kế PO đúng. Đối chứng 2.3.4 cho nDone 0 dù exit 0, đối soát bắt B-01. A02–A19 đạt. |
| P0-02 | `--phan k/n` tính lại danh sách collection mỗi lần chạy. | Chu kỳ có kế hoạch cố định + SHA, con trỏ, ngân sách, bắt kịp, xác minh. | B01 nguyên văn QA: đủ i1 / t1 / f1. Đối chứng 2.3.4: cả 2 phần đều `items`, mất `tasks/t1`. B02–B15 đạt. |
| P0-03 | Dọn dẹp theo từng bản, không theo chuỗi. | Dọn dẹp theo điểm khôi phục, chạy thử mặc định, mã xác nhận, quyền, tự hủy. | R01–R04 (28 / 90 / 180 / 365 ngày): khôi phục TỪNG điểm giữ lại, khớp nguồn + 0 sai lệch nghiệp vụ. R05–R11 đạt. R10 đối chứng 2.3.4. |

**Bộ thử sao lưu:**
- 47/47 phép thử 2.3.4.1 + 28/28 phép thử 2.3.4 (đã chuyển sang API v3), PASS MÔ PHỎNG.
- Kịch bản đầu-cuối bằng lệnh thật: 35/35, PASS MÔ PHỎNG.

**4 phép thử 2.3.4 đổi kỳ vọng, có căn cứ:** D6, D7, C7, C13.
- D6 / D7: chu kỳ toàn bộ giờ có mốc = mốc bắt kịp, nên sửa / tạo giữa chừng được thu lại, không còn xung đột. Riêng bản gia tăng vẫn giữ đúng kỳ vọng cũ, phép thử kiểm cả 2 trường hợp.
- C7: `--phan` đã bỏ, phép thử chuyển sang chu kỳ nhiều lần chạy.
- C13: phép thử chuyển sang `retentionPlan` với điều kiện chặt hơn (mọi điểm phải dựng lại được chuỗi).

**Đối soát nghiệp vụ (`doi-soat-lib`, B-01 … B-12):**
- Kiểm nội tại: đầu phiếu ↔ dòng ↔ lũy kế PO ↔ bút toán, chữ ký số dư, liên kết, nhật ký quyền.
- So với nguồn độc lập: THIẾU / THỪA / KHÁC.
- Không tự sửa.
- D01: cấy 11 loại sai lệch → bắt đủ, dữ liệu không bị đổi.

## 2. Tồn đọng QA khác

- **K01–K08:** đã tích hợp K.patch. Thêm K09 kiểm phạm vi. Rules không nới. CHƯA KIỂM THỬ (Emulator).
- **Timestamp:**
  - So với giá trị đọc lại từ nguồn.
  - Thêm bước thay đổi 1 µs: bắt được, PASS MÔ PHỎNG.
  - Kịch bản 200: 35/35.
- **N100:**
  - Nhóm nặng riêng (heap 6 GiB) + bộ `n100-phien` 5 phiên độ phủ.
  - Kết quả tách loại: quyền / Rules, chức năng / tích hợp, độ phủ, trình duyệt.
  - Lỗi xuất độ phủ vẫn tính THIẾU bằng chứng (mã 6).
  - Chia nhóm kiểm ngoại tuyến ĐẠT (1.044 ca / 22 nhóm). Độ phủ CHƯA KIỂM THỬ.
- **Giao diện dữ liệu lớn:**
  - Nguồn trạng thái duy nhất `project-status.js` + Rules `prjStatusOk()`.
  - Mã lạ hiển thị an toàn.
  - Đo tải 21/21 lần (14 lần đo cũ + 7 nhân sự), **0 lỗi JS**, PASS TRÌNH DUYỆT.
  - Đối chứng bản 2.3.4: 5/21 lần đạt, 74 lỗi JS → bộ đo trả mã 1.
- **Lỗi bộ đo cũ:** bước "Mở tin nhắn" dùng `#tin-nhan` (không tồn tại), nên 2.3.3–2.3.4 chưa từng đo tin nhắn. Đã sửa thành `#chat`.

## 3. Kiểm thử (cùng phiên bản)

| Nhóm | Số ca | Kết quả |
|---|---|---|
| Rules chính / Q1-R / bảo trì / đồng thời / chốt sổ (987 cũ) | 987 | CHƯA KIỂM THỬ (Emulator) |
| Mới 2.3.4: xóa 18, kết nối 8 + K09, danh mục 9 | 36 | CHƯA KIỂM THỬ |
| Mới 2.3.4.1: theo dõi `_u` 12, trạng thái 4, N100 chia phiên 5 | 21 | CHƯA KIỂM THỬ |
| Kiểm ngoại tuyến: check Rules 4 chế độ, chia nhóm 1.044 / 22 nhóm, admin, core-unit 15/15, tự kiểm bộ chạy 17/17 | – | ĐẠT |
| Sao lưu 2.3.4.1 / 2.3.4 / kịch bản đầu-cuối | 47 / 28 / 35 | PASS MÔ PHỎNG |
| danh-muc 4/4, d07 29/29 | 33 | PASS MÔ PHỎNG |
| Bản xem trước: flows 26, flows23 23, flows232 9, flows233 8, flows234 9, **flows2341 11**, t4 16, search231 12, rules_matrix 360 | 474 | PASS TRÌNH DUYỆT |
| Đo tải 21 lần, 0 lỗi JS | 21 | PASS TRÌNH DUYỆT |
| M1–M4 lặp ×10, M4 Chromium, diễn tập R0–R5 | – | CHƯA KIỂM THỬ (Emulator) |

## 4. Hạn mức Spark – 7 người (DỰ BÁO = số đo trình duyệt giả lập + mô phỏng sao lưu + giả định)

Nguồn: `performance/du-bao-2341.md`.

| Quy mô | Thường | Cao điểm | Cao điểm + sao lưu + đối soát |
|---|---|---|---|
| A – khởi đầu | 7.262 | 12.113 | 12.538 |
| B – ~1 năm (nội suy) | 10.075 | 16.250 | 22.193 |
| C – ~2 năm | 13.514 | 21.297 ⚠ | 25.927 ⚠ |
| E – tối đa đề bài | 23.942 ⚠ | 36.112 ⚠ | 54.280 ⚠ (vượt 50.000) |

- **An toàn cho 7 người:** quy mô A và B.
- Ghi < 800 / ngày, xóa < 10 / ngày. Truyền ra ≤ 1,3 GiB / tháng ở quy mô E (< 70% của 10 GiB). Lưu trữ < 0,05 GiB.
- Tối ưu đọc lúc đăng nhập (7 vai trò, quy mô tối đa): giảm 3–16%, ví dụ BGĐ 707 → 636, Chỉ huy trưởng 436 → 365.
- Chưa làm: "việc đang làm trước, việc xong tải khi cần" (đổi truy vấn có rủi ro chỉ mục).
- Đối soát nặng nhất (đọc ~35% CSDL). Ở quy mô C trở lên phải chạy ngày riêng, không trùng cao điểm.
- Quy mô E không phù hợp gói miễn phí nếu không lưu trữ / tách dữ liệu cũ.

## 5. Rủi ro còn lại

1. Toàn bộ Rules (1.044 ca) chưa chạy trên Emulator đúng phiên bản. `stamped()` đổi 51 chỗ Rules.
2. Admin / Console ghi không gắn `_u` thì gia tăng không thấy, chỉ chu kỳ kế tiếp thấy. Đã có quy định + script.
3. Chỉ mục collectionGroup cho `orderBy(__name__)` / `_u` cần xác nhận trên Staging.
4. Số đọc là DỰ BÁO; tần suất mất kết nối và đọc do Rules chưa có số thật.
5. Phải chuẩn hóa trạng thái công trình trước khi bật "chỉ nghe công trình đang mở". Nếu không, công trình thiếu trường `status` sẽ không hiện.
