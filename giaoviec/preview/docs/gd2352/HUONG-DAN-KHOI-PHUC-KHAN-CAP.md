# Hướng dẫn khôi phục khẩn cấp (không cần lập trình viên) – GĐ 2.3.5.2

Tất cả các lệnh chạy trong `giaoviec/preview/staging/scripts`. Thử trước trên project `demo-*` hoặc `staging-*`. **Không bật billing.**

## 0. Chuẩn bị
- Máy có Node 22; kho sao lưu (ổ ngoài hoặc SharePoint).
- Khóa giải mã. Nếu mất máy hoặc mất khóa:

  ```
  KHOA_DU_PHONG_MAT_KHAU=… node khoa-du-phong.mjs khoi-phuc --tep phan1 --phan2 phan2 --ra <tệp ngoài kho>
  ```

  Nạp biến môi trường từ tệp đó; xóa tệp sau khi khôi phục xong.
- Nếu không còn khóa lẫn tệp dự phòng: `node khoa-du-phong.mjs mat-khoa --kho <kho>` liệt kê phần **không thể** giải mã.

## 1. Bật bảo trì
Bật bảo trì (`system/bao_tri`) trên project đích nếu là project đang dùng. Khôi phục vào project mới thì đích phải trống.

## 2. Khôi phục Firestore
```
node khoi-phuc.mjs --project <đích> --thu-muc <kho> --che-do A --khac-project --ghi
```
| Mã | Ý nghĩa | Việc tiếp theo |
|---|---|---|
| 0 | sạch | sang bước 4 |
| 13 | bản sao cũ có tiền trong vùng chung | chạy lại với `--dich-co-lap` trên đích cô lập |
| 9 | đã khôi phục vào đích cô lập nhưng chưa sạch | sang bước 3 |

## 3. Chuyển đổi tài chính (chỉ khi mã 9)
```
node tai-chinh/tach-tai-chinh.mjs tach --project <đích> --ghi --bao-cao <bc.enc> --nhat-ky <nk.enc> --bien-ban <bb.json>
```
| Mã | Ý nghĩa | Việc tiếp theo |
|---|---|---|
| 0 | đạt | sang bước 5 |
| 10 | có xung đột | lập tệp quyết định (`chon dich|nguon`, `boi` ≠ `duyet`, `lyDo`) → chạy lại với `--giai-quyet` |
| 11 | dừng giữa chừng hoặc đối soát FAIL | chạy lại đúng lệnh; nếu vẫn FAIL thì xem đường dẫn lỗi trong log, **không mở hệ thống** |

## 4. Tài khoản
```
node auth/auth-cli.mjs khoi-phuc --project <đích> --tep <kho>/AUTH/tai-khoan-….enc --ghi [--bien-ban-tai-chinh <bb.json>]
```
| Mã | Ý nghĩa |
|---|---|
| 14 | còn tiền trong vùng chung |
| 15 | biên bản thiếu, sai, hoặc còn giá trị chờ |

Sau khi khôi phục: gửi liên kết đặt lại mật khẩu cho từng người qua kênh riêng.

## 5. Giá trị tài chính chưa có nơi nhận
1. `node tai-chinh/doi-chieu-gia-tri.mjs danh-sach --project <đích> --bao-cao <bc.enc> --nguoi <uid kế toán>`
2. Với từng mã:
   1. `de-xuat --nguoi <kế toán> --ma <mã> --cach tinh-lai|luu-tru|chuyen|khong-hop-le --ly-do "…"`
   2. `duyet --nguoi <BGĐ khác người đề xuất> --ma <mã> --ly-do "…"`
   3. `ap-dung --nguoi <kế toán> --ma <mã>`
3. `trang-thai` phải mã 0.
4. Chạy lại bước 3 có `--bien-ban` (sẽ ghi 0 lệnh), rồi bước 4.

## 6. Tệp Drive, Rules, cấu hình
- Tệp: `drive/drive-cli.mjs` khôi phục rồi cập nhật liên kết.
- Rules và chỉ mục: triển khai từ kho CONFIG, kiểm SHA.

## 7. Đối soát và mở lại
- Đối soát 11 nhóm + 20 chỉ tiêu.
- Đăng nhập thử 8 vai trò.
- Tắt bảo trì **chỉ khi** mọi bước đều đạt.
