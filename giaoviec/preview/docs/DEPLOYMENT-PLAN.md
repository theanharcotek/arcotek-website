> **GĐ 2.3.4.3 (31/12/2026): tài liệu này đã được thay thế bởi bộ tài liệu `docs/gd2343/` (01–18).** Khi có chỗ mâu thuẫn – đặc biệt: "quét cấu trúc" nay là **kiểm kê cây** (cha ảo, ≈ 2 lượt / tài liệu), trạng thái VERIFIED chỉ có sau kiểm kê theo đường dẫn phiên bản 3, kết quả xác minh kiểu cũ coi như CHƯA XÁC MINH, BAT mới đánh số 01–12, hạn mức kiểm lại 31/12/2026 – thì theo tài liệu mới.

# DEPLOYMENT-PLAN – Kế hoạch triển khai (bản sửa giai đoạn 2.2)

> **Trạng thái hiện hành: GĐ 2.3.3 – NO-GO.** Kết luận, kết quả kiểm thử và rủi ro hiện hành nằm ở **GD2.3.3-BAO-CAO.md**. Các mục gắn nhãn **[LỊCH SỬ …]** chỉ để đối chiếu, **không còn hiệu lực** nếu mâu thuẫn với bản 2.3.3.

## GĐ 2.3.1 – bổ sung
- Trước chuyển đổi chính thức: **biên bản số dư đầu kỳ** do thủ kho kiểm đếm và kế toán đối chiếu, 2 người khác nhau ký; tệp `so-du-dau-ky.json` có 2 xác nhận; script từ chối nếu thiếu.
- Chuyển đổi chạy lại được (lần sau không ghi thêm), bị ngắt không để thực thể dở dang; ảnh chụp "trước" chỉ tạo ở lần chạy đầu.
- Kiểm thử trước khi mở lại: `npm test` (4 bộ, bộ chạy chặt) trên đúng SHA bản ghép.

## [LỊCH SỬ 2.3 – xem 2.3.1] GĐ 2.3 – bổ sung theo quyết định 7–9
- **Không bật Blaze** ở bước này (QĐ 7). Kế hoạch triển khai giữ nguyên cửa sổ bảo trì liền mạch của 2.2, **chỉ thực hiện sau khi** diễn tập trên Staging đạt (STAGING-PLAN §4, §6).
- **Người giữ bản sao lưu: chủ sở hữu doanh nghiệp** (QĐ 8); bản sao mã hóa AES-256, mật khẩu tách riêng; bản dự phòng thứ hai trên ổ ngoài; sổ SHA-256.
- **Chỉ bảo trì ngoài giờ** (QĐ 9), báo trước ≥ 1 ngày.
- Thứ tự mới: (1) Emulator đạt trên đúng SHA bản ghép → (2) Staging: chuyển đổi chạy thử + ghi thật + D-07 đạt → kiểm theo vai trò → Apps Script thử nghiệm → diễn tập Q1/Q3 → (3) mới lập lịch bảo trì production.
- Bước chuyển đổi production dùng `staging/scripts/migrate-2.3.mjs`; script hiện **từ chối** project production (cần cờ riêng, sẽ chỉ mở ở GĐ triển khai được duyệt).


> **Chỉ thực hiện khi anh duyệt.** Hiện chưa merge, chưa deploy, chưa bật billing, chưa migration, chưa đổi Rules hay Apps Script thật.
> Không ghi mật khẩu, token, khóa bí mật vào tài liệu hay repo.

## [LỊCH SỬ 2.1] Thay đổi so với bản 2.1
- **Bỏ giai đoạn chuyển tiếp 1–3 ngày.** Giá nhập được chuyển, kiểm tra và khóa trong **cùng một cửa sổ bảo trì**. Không có thời điểm nào giá nằm ở nơi người không được phép đọc mà ứng dụng mới đã chạy.
- Thêm bước tạm ngừng ghi, đối soát số lượng / giá trị, kiểm tra Apps Script và Drive, kiểm thử theo vai trò trước khi mở lại.
- Bản sao lưu được lưu **riêng**, kiểm soát quyền truy cập.

## 0. Điều kiện tiên quyết (Go / No-Go)
| # | Điều kiện | Ai | Trạng thái |
|---|---|---|---|
| G1 | Bộ test Emulator 362/362 PASS (`preview/security`, chạy trên máy anh) | Anh / Claude khi được mở mạng | CHƯA |
| G2 | Rules đã ghép với bản đang chạy, Emulator PASS lại | Claude | CHƯA |
| G3 | Staging: TEST-CHECKLIST theo 8 vai trò, ghi **PASS Staging** | Anh + Claude | CHƯA |
| G4 | Diễn tập migration và rollback trên staging (đo thời gian) | Claude | CHƯA |
| G5 | Gán `profile` cho từng tài khoản thật (bảng gán do anh duyệt) | Anh | CHƯA |
| G6 | Apps Script bản kiểm tra quyền chạy trên staging; danh sách file Drive chia sẻ công khai đã rà | Anh + Claude | CHƯA |
| G7 | Chốt các quyết định trong PRODUCTION-READINESS mục 4 | Anh | CHƯA |
| G8 | Thông báo nhân viên lịch bảo trì (dự kiến 2–3 giờ, ngoài giờ làm việc) | Anh | CHƯA |

## 1. Chuẩn bị (trước ngày triển khai)
1. **Staging**: dự án Firebase riêng `arcotek-giaoviec-staging` (gói Spark); bản web staging; **bản sao** Apps Script với thư mục Drive riêng; 8 tài khoản thử nghiệm (email giả, mật khẩu do anh đặt).
2. **Script migration** (chạy trên máy anh bằng quyền quản trị dự án; trong repo **không** có khóa):
   - `migrate-prices` – chuyển giá vật tư.
   - `migrate-profiles` – gán hồ sơ quyền.
   - `migrate-projectid` – gắn công trình cho dữ liệu cũ.
   - `reconcile` – đối soát.

   Mọi script có chế độ `--dry-run` (chỉ in thay đổi), ghi log JSON, và in số bản ghi + tổng giá trị + mã băm trước / sau.
3. Diễn tập toàn bộ mục 3 trên staging với bản sao dữ liệu thật. Bản sao dữ liệu trên staging được **giới hạn người truy cập** và **xóa sau diễn tập**.

## 2. Sao lưu (ngày triển khai, trước khi đụng dữ liệu)
1. Sao lưu Firestore:
   - Gói Blaze: `gcloud firestore export gs://<bucket-sao-luu-rieng>/giaoviec-<ngày>`.
   - Gói Spark: script đọc toàn bộ collection ra JSON trên máy anh.
2. Nơi lưu bản sao lưu:
   - Bucket hoặc thư mục **riêng**, chỉ tài khoản chủ sở hữu truy cập.
   - Không chia sẻ công khai, không đặt trong repo.
   - Mã hóa ổ đĩa nếu lưu trên máy tính.
3. Lưu bản Rules đang chạy (`rules-production-<ngày>.txt`), số phiên bản Apps Script đang triển khai, commit hiện tại của nhánh chính.
4. Kiểm tra bản sao lưu đọc được: đếm số document mỗi collection, khớp với Console.

## 3. Cửa sổ bảo trì (thực hiện liền mạch)
| Bước | Việc | Điều kiện qua bước |
|---|---|---|
| 3.1 | **Tạm ngừng ghi**: dán Rules "bảo trì" (đọc giữ như cũ, **chặn mọi ghi** trừ tài khoản thực hiện migration); hiện thông báo bảo trì trên web | Không còn ghi mới (kiểm tra Usage) |
| 3.2 | **Chạy thử migration** trên production: `--dry-run`, xem log | Log không có lỗi, số bản ghi khớp dự kiến |
| 3.3 | **Chuyển đổi**: `migrate-prices` (tạo `item_costs`, `stock_move_costs` từ giá cũ, **xóa** `price`/`total` khỏi `items`/`stock_moves` ngay trong bước này); `migrate-profiles`; `migrate-projectid` (chỉ các dòng đã duyệt) | Script báo hoàn tất |
| 3.4 | **Đối soát**: số vật tư, Σ SL tồn, Σ giá trị tồn (= Σ qty × giá cũ), số phiếu kho, Σ giá trị phiếu; không còn document `items`/`stock_moves` có trường giá; mọi user có `profile` hợp lệ | Chênh lệch = 0 |
| 3.5 | **Áp dụng bảo vệ**: dán Rules 2.2 đã ghép (bản đã PASS Emulator và staging); đưa giao diện mới lên (merge PR) | Publish thành công |
| 3.6 | **Apps Script và Drive**: triển khai phiên bản kiểm tra quyền; khóa chia sẻ công khai file tài chính | Thử tải file bằng tài khoản không có quyền → bị từ chối |
| 3.7 | **Kiểm thử theo vai trò** trên production (8 tài khoản thử nghiệm thật, dữ liệu thử đánh dấu `TEST`): đọc / ghi theo TEST-CHECKLIST mục 2–3, thử đọc giá bằng tài khoản nhân viên qua DevTools | Tất cả đạt |
| 3.8 | **Mở lại hệ thống**: bỏ thông báo bảo trì; xóa dữ liệu thử (đảo bút toán thử) | Smoke test 15 phút đạt |

Nếu một bước không qua → dừng, giữ Rules bảo trì, xử lý hoặc quay lui theo ROLLBACK-PLAN. **Không mở lại hệ thống khi bảo mật tài chính chưa được áp dụng.**

## 4. Sau triển khai
- Theo dõi 7 ngày: lỗi `permission-denied` (log trình duyệt và phản hồi người dùng), lượt đọc / ghi (Usage), đối soát D-01, D-03 hằng ngày.
- Sau 30 ngày ổn định: hủy bản sao dữ liệu trên staging; giữ bản sao lưu production theo chính sách (khuyến nghị 12 tháng).

## 5. Phân trang công việc (trước khi lên 50 người)
Làm trước khi số việc vượt ~3.000 hoặc người dùng vượt ~20 (FIREBASE-COST-ESTIMATE).

## GĐ 2.3.3 – bổ sung
Thứ tự dán Rules khi triển khai thật (sau khi Staging đạt): Rules chính hiện hành → BGĐ lập đợt chốt + bật cờ → **bảo trì** → kiểm kê → **chốt sổ** → lập + ký → **bảo trì** → chuyển đổi → đối soát → **Rules 2.3.3 chính** → tắt cờ, kết thúc đợt. Mỗi bước có bằng chứng (drill-ket-qua/). Không tự triển khai.

---

## GĐ 2.3.4 – điều kiện bổ sung trước khi triển khai (vẫn NO-GO)

- Dán Rules mới (nhật ký xóa + catalog) **cùng lúc** với mã web mới: mã web cũ xóa không kèm nhật ký sẽ bị Rules mới từ chối (xóa việc / mẫu / nhóm chat). Thứ tự: bật cờ bảo trì → Rules bảo trì → đưa mã web → Rules mới → tắt cờ.
- Trước ngày đưa lên: chạy `lam-moi-danh-muc.mjs --kieu full --ghi` (nếu chưa có ảnh chụp, web tự dùng cách đọc cũ – không lỗi).
- Cài lịch sao lưu trên máy công ty (SAO-LUU-KHOI-PHUC §6) và diễn tập khôi phục đạt trước khi bỏ hệ thống cũ.
