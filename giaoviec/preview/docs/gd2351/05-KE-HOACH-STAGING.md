# 05 – Kế hoạch Staging

Tài liệu này là **kế hoạch, chưa thực hiện**. Chỉ thực hiện khi chủ doanh nghiệp duyệt bằng văn bản. Không tạo project, không kết nối dịch vụ thật trước khi có phê duyệt.

## Điều kiện vào Staging
Theo yêu cầu của chủ doanh nghiệp. Trạng thái tính đến lúc bàn giao:

| # | Điều kiện | Trạng thái | Bằng chứng cần |
|---|---|---|---|
| 1 | Không còn lỗi P0 / P1 mở | **CHƯA** – P0 tài chính đã sửa trong mã, nhưng chưa có bằng chứng Emulator | `rules.taichinh.test.mjs` 26/26 trên Emulator |
| 2 | Không tài khoản trái quyền nào đọc được dữ liệu tài chính | **CHƯA CHỨNG MINH** trên Rules thật (mô phỏng 144/144, giao diện 8/8) | TCH-M*, TCH-R*, TCH-L2 |
| 3 | Bộ kiểm thử phân quyền đầy đủ PASS trên Emulator | **CHƯA CHẠY** | E1: 1.044 + 26 ca |
| 4 | Khôi phục vào CSDL trống không thiếu dữ liệu nghiệp vụ | Mô phỏng ĐẠT; Emulator **CHƯA CHẠY** | E3 lần 1 + lần 2 |
| 5 | Không ghi trùng, không lệch tài chính | Mô phỏng ĐẠT (DR-10, FDR-08); Emulator CHƯA CHẠY | E3, KB200 |
| 6 | Nghiệp vụ hoạt động bình thường sau khôi phục | Mô phỏng ĐẠT (FDR-10); Emulator CHƯA CHẠY | E3 bước "nghiệp vụ lại" |
| 7 | Bộ chạy không báo PASS giả | **ĐẠT** (tự kiểm 8/8, không cần Emulator) | `tu-kiem-bo-chay.sh` |
| 8 | Có kế hoạch sao lưu / khôi phục / quay lui | **ĐẠT** (tài liệu) | 07-TRIEN-KHAI-QUAY-LUI |
| 9 | Có kế hoạch thí điểm miễn phí 7 người | **ĐẠT** (tài liệu) | 06-THI-DIEM-7-NGAY |

**Kết luận: chưa đủ điều kiện vào Staging. Giữ NO-GO.**

## Các bước khi được duyệt
1. Chủ doanh nghiệp tạo project `arcotek-giaoviec-staging` (gói Spark, **không** liên kết thẻ) và cấp quyền cho người vận hành. Claude không tạo project.
2. Triển khai `firestore.rules`, có SHA-256 khớp tệp trong gói. Chỉ số theo `staging/firestore.indexes.json`.
3. Bật nhãn **MÔI TRƯỜNG THỬ NGHIỆM**: `system/moi_truong` được seed tự tạo; giao diện hiện dải cam.
4. Seed dữ liệu giả:

   ```
   node staging-235/seed-staging.mjs --project arcotek-giaoviec-staging --kho-lien-ket <ngoài repo> --ghi --xac-nhan arcotek-giaoviec-staging
   ```

   Seed từ chối nếu dữ liệu có tiền trong tài liệu chung (mã 13) và từ chối seed lần hai (mã 3). Mật khẩu: mỗi người tự đặt qua liên kết. Không có mật khẩu mặc định dùng chung.
5. Kiểm tra: `tach-tai-chinh.mjs quet --project arcotek-giaoviec-staging`, kỳ vọng mã 0.
6. Chạy thí điểm 7 ngày (06).
7. Diễn tập khôi phục: sao lưu Staging rồi khôi phục vào Emulator (0 lượt Firestore), đối soát theo nhóm.

## Tiêu chí ra khỏi Staging (điều kiện để xin GO production)
- 7 ngày liên tục, mỗi ngày hạn mức < 25.000 đọc (ngày cao điểm < 35.000), theo **Console Usage**.
- 0 sự cố quyền. 0 lệch tài chính khi đối soát cuối tuần. Ít nhất 1 lần khôi phục thử đạt.
- Chủ doanh nghiệp phê duyệt bằng văn bản. **Claude không tự quyết định đưa vào sử dụng.**
