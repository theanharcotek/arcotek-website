# 07 – Sao lưu, khôi phục, quay lui và hướng dẫn triển khai

Tài liệu này là kế hoạch. **Không triển khai khi chưa có phê duyệt.** Mọi lệnh ghi chỉ chạy trên project `demo-*` / `staging-*`. Các script từ chối production.

## Sao lưu (không đổi so với 2.3.5, chỉ thêm lập lịch theo ngân sách)
- Mỗi đêm 18:30: sao lưu gia tăng, rồi kiểm theo nhóm trong phần ngân sách còn lại.
- Thứ Bảy: chu kỳ toàn bộ, tiếp theo là kiểm kê cây (chạy qua nhiều đêm nếu cần).
- Bản sao mã hóa. Có bản dự phòng độc lập (ổ ngoài / thư mục đồng bộ).
- Kiểm kê tài khoản và cấu hình (Rules, chỉ mục) có SHA-256.
- Chỉ báo "hoàn tất" khi manifest `complete` đã được xác minh.

## Khôi phục (thứ tự BẮT BUỘC)
1. Chọn điểm: điểm đã xác minh mới nhất. Nếu bản mới nhất hỏng, công cụ từ chối và dùng điểm trước (DR-06). Ghi lại danh sách dữ liệu mất.
2. Khôi phục **Firestore** vào CSDL **trống, cô lập** (chế độ A):

   ```
   khoi-phuc.mjs --che-do A --khac-project --ghi
   ```

   Nếu bản sao cũ có tiền trong tài liệu chung, công cụ dừng với mã 13. Khi đó chạy lại với `--dich-co-lap` trên `demo-*` / `staging-*`.
3. Quét tài chính: `tach-tai-chinh.mjs quet`. Mã 9 thì chạy `tach --ghi --bao-cao <tệp .enc ngoài repo>` và đối soát cho tới khi mã 0.
4. Khôi phục **tài khoản**: `auth-cli khoi-phuc --ghi`. Công cụ tự quét lại; còn rò rỉ thì từ chối (mã 14).
   - Giữ UID. Không có mật khẩu mặc định; mỗi người đặt lại qua liên kết.
   - Không tự cấp vai trò BGĐ.
5. Khôi phục **tệp Drive** (đổi ID, cập nhật liên kết) và **cấu hình / Rules** (kiểm SHA).
6. Đối soát theo 11 nhóm + chỉ tiêu tài chính / kho. Đăng nhập thử 8 tài khoản. Làm lại nghiệp vụ mẫu.
7. Việc cũ thiếu `memberUids`: chạy `task-thanh-vien.mjs` để báo cáo; có `--ghi` thì bổ sung, chỉ trên đích cô lập.

**Không** khôi phục thẳng vào production bằng một lần bấm. Đưa vào production là quyết định của chủ doanh nghiệp, làm sau khi đích cô lập đã đối soát đạt.

## Triển khai mã (khi được duyệt)
1. Review nhánh `gd-2351` (commit trong `COMMIT.txt`) và đối chiếu bản vá `patch/gd2351-tu-4f0920b.patch`.
2. Chạy `bash CHAY-KIEM-THU-2351.sh` và `bash CHAY-KIEM-THU-2351.sh emulator`. Mọi pha phải mã 0.
3. Chỉ trên Staging:
   - triển khai `firestore.rules` (SHA khớp `rules-sha256.txt`);
   - triển khai web từ nhánh;
   - thí điểm 7 ngày.
4. Production chỉ sau phê duyệt bằng văn bản. **Trước** khi đổi Rules production:
   1. `tach-tai-chinh.mjs quet --project arcotek-giaoviec` (chỉ đọc) để biết dữ liệu thật có tiền trong tài liệu chung hay không.
   2. Nếu có: lập kế hoạch chuyển đổi riêng (sao lưu → khôi phục vào Staging → tách → đối soát → chủ doanh nghiệp duyệt). **Không tự chuyển đổi production.**

## Quay lui
| Tình huống | Cách quay lui |
|---|---|
| Rules mới chặn nhầm nghiệp vụ | Triển khai lại `firestore.rules` bản trước (lưu trong bản sao cấu hình, có SHA). Dữ liệu không đổi. |
| Giao diện lỗi | Triển khai lại web bản trước. Rules 2.3.5.1 vẫn tương thích bản web trước, vì chỉ **chặn ghi** trường tiền vào tài liệu chung; web 2.3.5 không ghi các trường này. Ngoại lệ: tải hồ sơ HĐ lên `projects.docs`, nên kiểm trên Staging. |
| Chuyển đổi dữ liệu sai | Bản sao gốc không bị sửa. Khôi phục lại đích cô lập từ bản gốc và chạy lại. Báo cáo mã hóa giữ mọi giá trị đã gỡ. |
| Khôi phục dở (mất mạng / hết hạn mức) | Chạy lại đúng lệnh. Công cụ tiếp tục từ checkpoint, không ghi trùng (DR-10, FDR-X08). |
