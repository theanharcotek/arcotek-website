# 04 – Vận hành miễn phí cho 7 người (Spark)

Nguồn số liệu: `performance/du-bao-2351.mjs` → `du-bao-2351.md` / `.json`. Các nhãn nguồn:
- [TGL]: trình duyệt giả lập 2.3.4.3;
- [MP]: hệ số đo trên Firestore giả lập;
- [UT]: giả định.

**Đây không phải số đo Emulator / Staging / Console.** Hạn mức Spark đã kiểm ngày 31/12/2026: 50.000 đọc, 20.000 ghi, 20.000 xóa mỗi ngày, lưu trữ 1 GiB.

## Sửa so với dự báo D của 2.3.5
1. **Tính theo ngày hạn mức**. Hạn mức đặt lại lúc 0 giờ Pacific, tức 15:00 giờ VN (14:00 mùa hè). Vì vậy bản sao lưu chạy 18:30 thuộc **ngày hạn mức hôm sau**, cùng với buổi sáng hôm sau. Bản 2.3.5 cộng theo ngày dương lịch nên xếp sai.
2. **Cộng thêm**:
   - đọc do Rules `get()` / `exists()`: 10% đọc + 2 cho mỗi lệnh ghi [UT];
   - 1 lượt đăng nhập lại toàn công ty mỗi ngày: 1.073 đọc [TGL].
   - Đối soát sau sao lưu (đọc tệp trên máy) và diễn tập khôi phục (chạy vào Emulator) = 0 lượt Firestore.
   - Chuyển tệp Drive không tính vào Firestore.
3. **Xác minh theo ngân sách mỗi đêm**. Trần lập lịch = mục tiêu − 2.000 (23.000 ngày thường, 33.000 ngày cao điểm). Việc chạy đến trần thì **tạm dừng, lưu tiến độ, đêm sau chạy tiếp**. Mã đã có sẵn khả năng này: kiemNhom / quetCauTruc / chu kỳ; đã kiểm ở FDR-X15 và DR-08.
4. **Kiểm kê cây bắt đầu ngay sau chu kỳ toàn bộ tối thứ Bảy** và được ưu tiên. Một lần kiểm kê cây xong cũng tính là một lần xác minh theo nhóm.
5. Khi tạm dừng, trạng thái Backup Manager (`quan-ly/trang-thai.mjs`) hiện "lần xác minh hoàn tất gần nhất" và "chạy tiếp lúc 18:30 …".
6. Dự phòng khẩn cấp 3.000 đọc không bao giờ được lập lịch vào.

## Kết quả (28 ngày hạn mức, bỏ tuần khởi động)
| Quy mô | Tài liệu | CN làm việc | Cao điểm T4, T5 | Ngày lớn nhất | Kiểm theo nhóm xong | Kiểm kê cây xong | Trần đọc | Xác minh |
|---|---:|---|---|---:|---|---|---|---|
| A (hiện tại) | 14.631 | không | không | 23.000 | ≤ 5 ngày | ≤ 7 ngày | ĐẠT | ĐẠT |
| A | 14.631 | có | không | 23.000 | ≤ 5 ngày | ≤ 7 ngày | ĐẠT | ĐẠT |
| A | 14.631 | không | có | 33.000 | ≤ 5 ngày | ≤ 7 ngày | ĐẠT | ĐẠT |
| A | 14.631 | có | có | 33.000 | ≤ 6 ngày | ≤ 7 ngày | ĐẠT | ĐẠT |
| B (≈ 1 năm) | 75.720 | mọi trường hợp | | ≤ 33.000 | **không xong** | **không xong** | ĐẠT | **KHÔNG** |
| C (≈ 3 năm) | 279.525 | mọi trường hợp | | 29.655–44.178 | không xong | không xong | **KHÔNG** | **KHÔNG** |

Ngày CN làm việc bình thường ở quy mô A (trước đây 40.583) nay ≤ 23.000, vì kiểm kê cây được chia ra các đêm T7 → T4.

Bảng chi tiết từng ngày có trong `du-bao-2351.md`.

## Những gì không hứa
- **Không** hứa "xác minh toàn cây trong 24 giờ". Thực tế đạt được:
  - dữ liệu được sao lưu mỗi đêm (RPO dữ liệu ≤ 24 giờ);
  - xác minh theo nhóm ≤ 5–6 ngày;
  - xác minh đầy đủ ≤ 7 ngày.
- Các số trên đều là **dự báo**. Phải đo lại trên Staging bằng bảng Usage của Console trong thí điểm 7 ngày.

## Khi không miễn phí được (B, C): nguyên nhân, giới hạn, cách miễn phí
| Quy mô | Nguyên nhân | Giới hạn | Cách miễn phí (theo thứ tự) |
|---|---|---|---|
| B | Xác minh đọc lại mọi tài liệu: 80.263 (nhóm), 151.440 (cây) > phần còn lại mỗi đêm | Thời điểm đã xác minh trôi mãi | (1) Tách dữ liệu đã chốt sổ sang lưu trữ đóng băng, xác minh bằng SHA tệp, không đọc lại Firestore – **cần chủ doanh nghiệp duyệt chuyển đổi**. (2) Giãn chu kỳ xác minh và chấp nhận RPO xác minh dài hơn. |
| C | Riêng nghiệp vụ đã 25.282 đọc/ngày [TGL] vì màn hình danh sách đọc theo dữ liệu tích lũy | Vượt 25.000 trước khi tính sao lưu | (1) Như trên. (2) Lưu trữ công trình đã đóng khỏi danh sách mặc định (đã có chế độ tiết kiệm lọc `status not-in` đóng). |

Chỉ đề xuất trả phí khi cả hai cách đều không đạt. Tôi **không** tự nâng gói.

## Cảnh báo và chế độ tiết kiệm (đã có từ 2.3.5)
- Ngưỡng 60% / 80% / 90% của 50.000 (30.000 / 40.000 / 45.000), theo sổ của máy sao lưu và trang Tài nguyên.
- Từ mức 80%: tự bật tiết kiệm tại máy, giảm làm mới số đếm, hoãn tác vụ nền.
- Trên 90%: hoãn báo cáo / đối soát / đếm toàn bộ (trừ BGĐ).
- **Không bao giờ bỏ giao dịch, không xóa dữ liệu.** Sao lưu chỉ báo thành công khi manifest `complete` đã được xác minh (DR-08).
