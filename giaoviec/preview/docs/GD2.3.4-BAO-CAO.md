# BÁO CÁO GIAI ĐOẠN 2.3.4 – ỔN ĐỊNH, AN TOÀN DỮ LIỆU, VẬN HÀNH MIỄN PHÍ

**Kết luận: NO-GO** (giữ nguyên). Đã sửa toàn bộ lỗi do kiểm thử độc lập 2.3.3 phát hiện và 1 lỗi mới; mọi bộ mô phỏng đạt; **chưa có bằng chứng Emulator** của phiên bản này (môi trường Claude không tải được Firestore Emulator – lỗi 403). Không merge, không triển khai, không bật Blaze, không chạm dữ liệu / Rules / Drive / Apps Script thật.

## 1. Đã phát hiện những lỗi nào?

1. **Sao lưu – khôi phục làm hồi sinh dữ liệu đã xóa** (P0): vật tư a0001 đã xóa xuất hiện lại, 200 thay vì 199, script vẫn báo thành công.
2. 17 phép thử chốt sổ đều hỏng, diễn tập R0 và M4 trình duyệt hỏng: cách lấy dữ liệu mẫu bằng quyền quản trị trả về rỗng.
3. **Nhận hàng treo vô hạn khi mất mạng** (M9): màn hình quay mãi.
4. Phép thử M4 "đạt sai" (dùng hai kết nối Firestore khác nhau); giới hạn thử lại web và kiểm thử lệch nhau.
5. Script sao lưu dùng biến trước khi khai báo; đường dẫn Rules sai.
6. Bộ chạy kiểm thử: từ chối báo cáo độ phủ hợp lệ; Emulator hết bộ nhớ khi chạy 808 ca một lượt.
7. Công thức dự báo tài nguyên: khoản "kết nối lại" luôn bằng 0.
8. **Lỗi mới do bộ thử GĐ 2.3.4 tìm ra:** Ban giám đốc lập đợt chốt sổ khi danh mục vật tư chưa tải → giới hạn số mã sai → Kế toán không lập được số dư đầu kỳ.
9. Ghi nhận (không phải lỗi mới): nút "Xóa vật tư" trên giao diện vẫn bị Rules chặn như trước.

## 2. Đã sửa những lỗi nào?

Tất cả lỗi 1–8 (chi tiết, nguyên nhân, commit: INDEPENDENT-TEST-REVIEW.md). Điểm chính:
- **Nhật ký xóa** bắt buộc qua Rules + sao lưu dùng giờ máy chủ + **2 chế độ khôi phục** (vào CSDL trống đúng thời điểm / bổ sung vào CSDL đang chạy) + **xung đột phải có phê duyệt**, không tự chọn phiên bản + đối soát từng tài liệu sau khôi phục.
- Nhận hàng: mọi bước có **thời hạn**; phân biệt mất mạng / mất quyền / hết số lượng / người khác đã duyệt / xung đột / đã ghi nhưng mất phản hồi / chưa xác định; không tự ghi lại khi chưa xác minh.
- Bộ chạy kiểm thử chạy **theo nhóm**, mỗi nhóm một Emulator riêng.
- Tối ưu: **Mở Kho từ 2.030 xuống 5 lượt đọc** (ảnh chụp danh mục không có giá).

## 3. Có lỗi nào ảnh hưởng đến tiền, kho, công trình hoặc chứng từ không?

- Lỗi sao lưu (1) **có thể** ảnh hưởng kho và chứng từ **nếu phải khôi phục**: vật tư / việc / chứng từ đã xóa sẽ quay lại. Chưa từng chạy trên dữ liệu thật → **chưa gây hại**; đã sửa.
- Lỗi treo (3): **không** làm sai tiền / kho (mã thao tác cố định chống ghi trùng đã có từ 2.3.3) nhưng làm người dùng bối rối, dễ thao tác lại.
- Lỗi đợt chốt (8): chặn việc lập số dư đầu kỳ (không làm sai số, nhưng làm hỏng quy trình chốt sổ); đã sửa.
- Các lỗi còn lại thuộc bộ kiểm thử / công cụ, không ảnh hưởng dữ liệu.

## 4. Đã kiểm thử thực sự những gì?

Trên **bản xem trước** (mã web thật, trình duyệt Chrome thật, Firestore + Rules mô phỏng): 8 bộ luồng (≈ 460 kiểm tra) đều đạt, gồm giao diện "Tiếp tục ghi" khi mất mạng (báo sau ~30 ms, nút bật lại, có mạng ghi đủ 3/3 dòng). Các **lệnh sao lưu / khôi phục thật** (sao-luu.mjs, khoi-phuc.mjs, xoa-quan-tri.mjs) chạy đầu-cuối kịch bản 200 vật tư: 26/26 kiểm tra đạt (trên Firebase Admin giả lập – xem mục 5). Tự kiểm bộ chạy kiểm thử 17/17; kiểm tĩnh Rules / mô hình quyền / bản sao mã web; liệt kê và chia nhóm 1.022 phép thử Emulator.

## 5. Những gì mới chỉ được mô phỏng?

Toàn bộ mục 4 là **PASS MÔ PHỎNG** hoặc **PASS TRÌNH DUYỆT trên bản xem trước** – không phải Firebase thật. Riêng sao lưu: logic chạy trên Firestore giả lập (đồng hồ máy chủ, phiên bản tài liệu); lõi nhận hàng: 15 ca trên Firestore giả lập có giao dịch.

## 6. Những gì chưa kiểm thử được?

1.022 phép thử trên Firestore Emulator (987 cũ + 35 mới), lặp M1–M4 ×10, M4 trình duyệt, diễn tập R0–R5 + R9, kịch bản 200 vật tư trên Emulator, Drive / Apps Script thật (tệp 10 MB – 2 GB), số liệu Firebase Console thật, Staging. Tất cả đã đóng gói để chạy độc lập bằng **một tệp BAT** cho mỗi phần.

## 7. Lượt đọc / ngày trước và sau tối ưu (DỰ BÁO, 7 người, ngày xấu nhất)

| Dữ liệu | Trước (2.3.3) | Sau (2.3.4) |
|---|---|---|
| Hiện tại | 11.223 | 11.061 |
| ¼ quy mô tối đa | 26.071 | **22.917** |
| Tối đa | 52.572 | **42.094** (tiết kiệm: 32.985) |

(Cùng mô hình mới cho cả hai cột để so công bằng. Mô hình cũ báo 34.986 ở dữ liệu tối đa nhưng bỏ sót kết nối lại, ngày sao lưu, ngày đối soát, ngày cao điểm.)

## 8. Với 7 người dùng, khả năng vận hành miễn phí như thế nào?

- Dữ liệu như hiện nay và đến khoảng **¼ quy mô tối đa** (~12.000 tài liệu): **ĐẠT** mục tiêu ≤ 25.000 đọc / ngày ở mọi loại ngày (kể cả ngày sao lưu toàn bộ chia 2 phần) – dùng 22–46% hạn mức miễn phí.
- Dữ liệu **tối đa** (~48.000 tài liệu trong bản xem trước): **CHƯA ĐẠT mục tiêu** – vẫn dưới hạn mức 50.000 ở ngày thường nhưng ngày đối soát ~42.000 (84%), rủi ro bị khóa trong ngày nếu có thêm việc bất thường.
- Ghi / xóa / lưu trữ / băng thông: rất thấp (≤ 5% hạn mức), không phải điểm nghẽn.

## 9. Khi tăng lên 10, 20, 30, 50 người

| Người | Dữ liệu hiện tại | ¼ tối đa | Tối đa |
|---|---|---|---|
| 10 | đạt (≤ 15.700) | vượt mục tiêu ngày cao điểm (32.600); tiết kiệm đạt (21.500) | vượt hạn mức (57.700) |
| 20 | vượt mục tiêu (31.000); tiết kiệm đạt | vượt hạn mức (64.900) | vượt hạn mức |
| 30 | sát hạn mức (46.400) | vượt hạn mức | vượt hạn mức |
| 50 | vượt hạn mức | vượt hạn mức | vượt hạn mức |

Số người tối đa khuyến nghị (mọi loại ngày ≤ 25.000): dữ liệu hiện tại **16** (tiết kiệm 21) · ¼ tối đa **7** (11) · tối đa **2** (3). Vượt mức này cần tối ưu tiếp hoặc gói trả phí (không thuộc phạm vi).

## 10. Còn rủi ro nào trước khi đưa vào sử dụng?

1. Chưa có bằng chứng Emulator / Staging của phiên bản này.
2. Dữ liệu lớn: mỗi lần đăng nhập đọc toàn bộ danh sách công trình (500 công trình ≈ 512 lượt) – cần tối ưu khi số công trình tăng.
3. Đối soát toàn bộ tốn lượt đọc lớn ở dữ liệu tối đa.
4. Sao lưu: xóa tay trên Firebase Console không để lại nhật ký – phải dùng script quản trị (quy định vận hành).
5. Rules mới và mã web mới phải đưa lên **cùng lúc** (mã cũ xóa không kèm nhật ký sẽ bị chặn); chế độ quay lui Q1 cũng bị ảnh hưởng khi xóa việc.
6. Drive / Apps Script với tệp lớn chưa đo; thư thông báo giới hạn 100 người nhận / ngày (tài khoản gmail).
7. Lịch sao lưu cần một máy công ty luôn bật và người chịu trách nhiệm giữ khóa mã hóa.

## 11. Tôi cần quyết định hoặc cung cấp thêm những gì?

1. **Chạy bộ kiểm thử độc lập** trên máy Windows có Java 11+ và Node 18+: `security/chay-kiem-thu.bat`, `staging/scripts/sao-luu-emulator.bat`, `staging/scripts/run-drill.bat` → gửi lại thư mục `lan-chay/`, `ket-qua-tong-hop.json`, `lap-dong-thoi/`, `drill-ket-qua/`, nhật ký.
2. Quyết định nút **"Xóa vật tư"**: giữ chặn (như hiện tại) hay đổi thành "Ngừng sử dụng".
3. Đồng ý cho bước tiếp theo **tối ưu danh sách công trình** (chỉ công trình đang hoạt động) và **đối soát theo công trình / khoảng ngày** – thay đổi cách dùng màn hình.
4. Chọn **máy công ty** chạy sao lưu ban đêm, người giữ **cụm mật khẩu mã hóa** sao lưu.
5. Cung cấp (khi có Staging) số liệu thật từ Firebase Console 7 ngày và số lượng thực tế: công trình, việc, chứng từ, mã vật tư, tin nhắn.
6. Tài khoản lưu tệp là gmail.com hay Google Workspace (giới hạn thư 100 hay 1.500 người nhận / ngày).

## 12. Đề xuất bước tiếp theo

1. Chạy kiểm thử độc lập GĐ 2.3.4 (mục 11.1). Nếu tất cả đạt → đủ điều kiện 1–9 của nghiệm thu.
2. GĐ 2.3.5 (không thêm phân hệ mới): listener chỉ công trình đang hoạt động, đối soát theo phạm vi, tạm dừng listener khi tab ẩn lâu – để 7 người đạt mục tiêu cả ở dữ liệu tối đa.
3. Sau đó mới đề xuất diễn tập Staging (Spark miễn phí, project riêng): đo số thật, diễn tập khôi phục A / B, đo Drive tệp lớn.

---

Tài liệu đi kèm: GD2.3.4-SO-SANH · INDEPENDENT-TEST-REVIEW · TEST-CHECKLIST (32 nhóm) · SECURITY-REPORT · PHAN-QUYEN · DATABASE-SCHEMA · FIRESTORE-RULES-DRAFT · SAO-LUU-KHOI-PHUC · RECEIPT-ARCHITECTURE · FREE-TIER-PLAN · PERFORMANCE-REPORT · RESOURCE-BUDGET · STAGING-PLAN · DEPLOYMENT-PLAN · ROLLBACK-PLAN · PRODUCTION-READINESS.
