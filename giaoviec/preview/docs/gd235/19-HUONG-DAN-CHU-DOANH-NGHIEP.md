# 19 – Hướng dẫn cho chủ doanh nghiệp: sao lưu và phục hồi ARCOTEK

Tài liệu viết cho người **không cần biết lập trình**. Mọi thao tác là bấm đúp tệp `.bat` trong thư mục `quan-ly\windows` hoặc bấm nút trên màn hình quản lý.

> **Lưu ý trạng thái:** bộ công cụ đã chạy đạt trên **môi trường giả lập**; **chưa** chạy trên máy Windows thật của công ty. Trước khi dùng thật, cần bên kiểm thử chạy thử trên Windows và trên môi trường thử nghiệm (Staging).

## Hệ thống được bảo vệ thế nào (quy tắc 3-2-1)
```
  [1] DỮ LIỆU ĐANG DÙNG                [2] MÁY SAO LƯU CỦA CÔNG TY          [3] BẢN DỰ PHÒNG ĐỘC LẬP
  Firebase (công việc, kho, tài chính)  ──►  kho sao lưu ĐÃ MÃ HÓA         ──►  ổ cứng ngoài  và/hoặc
  Google Drive (bản vẽ, hồ sơ, ảnh)          (D:\ARCOTEK SAO LUU)                thư mục SharePoint "99-BACKUP-HE-THONG"
  Tài khoản đăng nhập                         tự chạy mỗi tối 18:30                (chỉ chứa dữ liệu đã mã hóa)
```
Máy chính hỏng → vẫn khôi phục được từ bản dự phòng [3]. Mất khóa giải mã → **không ai** mở được bản sao, kể cả công ty → **giữ khóa cẩn thận**.

## 1. Cài đặt lần đầu (khoảng 30 phút)
1. Cài **Node.js** bản LTS (nodejs.org) trên máy sẽ làm máy sao lưu (nên là máy luôn bật buổi tối).
2. Chép thư mục công cụ vào máy (vd `C:\ARCOTEK\cong-cu`).
3. Bấm đúp **`02-CAI-DAT-BACKUP-MANAGER.bat`**. Máy hỏi:
   - thư mục kho sao lưu (vd `D:\ARCOTEK SAO LUU`),
   - thư mục dự phòng độc lập (ổ cứng ngoài hoặc thư mục SharePoint đồng bộ),
   - mã project (lúc thử nghiệm: `arcotek-giaoviec-staging`).
4. Máy yêu cầu **cụm mật khẩu ≥ 16 ký tự** để mã hóa. **Viết ra 2 tờ giấy**, cất két (anh giữ 1, một người Ban giám đốc giữ 1). Không gửi qua Zalo / email.
5. Gõ `DONG Y` để khóa quyền thư mục kho.
6. Bấm **`01-KIEM-TRA-MOI-TRUONG.bat`** – mọi dòng phải là `[ĐẠT]` (dòng `[CẢNH BÁO]` đọc kỹ).
7. Bấm **`03-SAO-LUU-TOAN-BO.bat`** để có bản đầu tiên.
8. Bấm **`11-CAI-LICH-TU-DONG.bat`**, gõ `DONG Y` → máy tự sao lưu hằng ngày.

## 2. Sao lưu tự động
| Khi nào | Máy làm gì |
|---|---|
| Thứ Hai–Sáu 18:30 | sao lưu phần thay đổi trong ngày + tệp mới trên Drive + kiểm tra bản sao + chép sang dự phòng |
| Thứ Bảy 18:30 | sao lưu toàn bộ |
| Chủ nhật 18:30 | kiểm tra đầy đủ (kiểm kê toàn bộ cấu trúc) + xem trước danh sách bản cũ có thể dọn (**không tự xóa**) |
| Cuối tháng 21:00 | khôi phục thử (trong máy, không chạm hệ thống đang chạy) |
| Khi bật máy | nếu tối qua máy tắt / mất điện → tự chạy bù |

## 3. Kiểm tra bản sao (mỗi tuần 1 lần, 2 phút)
Bấm **`12-XEM-BAO-CAO.bat`** → trình duyệt mở màn hình quản lý (chỉ mở được trên máy này):

![Màn hình quản lý sao lưu](hinh/giao-dien-sao-luu.png)

Nhìn 4 ô: **Trạng thái máy** = "bình thường" (xanh) · **Điểm XÁC MINH gần nhất** trong vòng 24 giờ · **Bản sao dự phòng** = "ĐẠT" · **RPO thực tế** ≤ 24 giờ. Ô nào màu đỏ → xem mục 4.

## 4. Cảnh báo thường gặp và cách xử lý
| Thấy gì | Nghĩa là | Làm gì |
|---|---|---|
| "Có lịch bị bỏ lỡ" | máy tắt đúng giờ | bấm **Tiếp tục / chạy bù tác vụ** |
| "KHÔNG THẤY KHO (ổ ngoài chưa cắm?)" | ổ chứa kho bị rút / đổi ký tự ổ | cắm lại ổ, chạy `08-TIEP-TUC-SAO-LUU.bat` |
| "MẤT MẠNG" | không có Internet lúc sao lưu | không cần làm gì – máy tự chạy bù khi có mạng; hoặc bấm chạy bù |
| "ĐẦY Ổ ĐĨA" | ổ còn ít chỗ | dọn ổ, hoặc nhờ kỹ thuật chạy dọn dẹp bản cũ (cần người có quyền) |
| "THIẾU KHÓA GIẢI MÃ" | máy chưa có khóa / đăng nhập sai tài khoản Windows | đăng nhập đúng tài khoản; nếu đổi máy xem mục 7 |
| "Bản sao dự phòng: LỖI / sai SHA" | bản dự phòng hỏng hoặc bị sửa | **không xóa gì**, báo kỹ thuật; chạy `13-KIEM-TRA-O-DIA.bat` |
| "Điểm THIẾU DỮ LIỆU" | có dữ liệu chưa vào bản sao | chạy `03-SAO-LUU-TOAN-BO.bat` rồi `07-XAC-MINH-BAN-SAO.bat` |
| Dải đỏ trên ứng dụng "Hạn mức đọc … ƯỚC TÍNH 90%" | gần hết lượt đọc miễn phí hôm nay | hạn chế mở báo cáo nặng tới 15 giờ hôm sau (giờ đặt lại hạn mức); dữ liệu **không** bị xóa |

## 5. Khi mất mạng / mất điện
Không cần làm gì. Bản đang sao lưu dở được giữ; lần sau tự làm tiếp từ chỗ dừng.

## 6. Khi máy sao lưu hỏng
Dữ liệu vẫn còn ở bản dự phòng [3]. Làm theo mục 7 trên máy mới.

## 7. Chuyển sang máy tính mới
1. Cài Node.js + chép thư mục công cụ.
2. Chạy `02-CAI-DAT-BACKUP-MANAGER.bat`: thư mục kho = **chép lại từ ổ ngoài / SharePoint** (hoặc trỏ thẳng vào bản dự phòng), nhập **cụm mật khẩu trên tờ giấy**.
3. Chạy `07-XAC-MINH-BAN-SAO.bat` → phải ĐẠT. Rồi `11-CAI-LICH-TU-DONG.bat`.
4. Trên máy cũ (nếu còn chạy): `15-HUY-LICH-TU-DONG.bat`.

## 8. Khôi phục từ ổ cứng ngoài
Cắm ổ → kỹ thuật chạy khôi phục **vào môi trường thử** trước, đối soát xong mới quyết định dùng. Mọi khôi phục vào hệ thống thật đều cần **anh duyệt** – công cụ không có nút ghi đè hệ thống đang chạy.

## 9. Khi mất dữ liệu / mất tài khoản / mất tệp
| Mất gì | Ai làm | Công cụ |
|---|---|---|
| Một vài tệp trên Drive | kỹ thuật | khôi phục tệp theo tệp / công trình / chứng từ vào thư mục mới, kiểm tra rồi chuyển lại |
| Một tài khoản | kỹ thuật | tạo lại đúng UID từ bản kiểm kê; người dùng tự đặt mật khẩu qua liên kết |
| Toàn bộ dữ liệu | kỹ thuật + anh duyệt | quy trình 03-FULL-DISASTER-RECOVERY (khôi phục vào project mới → đối soát → đăng nhập → anh duyệt chuyển dùng) |
Lưu ý: khôi phục toàn bộ dữ liệu vào Firebase miễn phí bị giới hạn **20.000 lượt ghi / ngày** – quy mô hiện tại vừa trong 1 ngày.

## 10. Kiểm tra chi phí phát sinh (mỗi tháng 1 lần)
1. Firebase Console → project → **Usage and billing**: gói phải là **Spark**, không có thẻ.
2. Xem biểu đồ đọc / ghi / xóa: đọc dưới 50.000 / ngày.
3. Google Cloud Console → **Billing**: project **không** liên kết tài khoản thanh toán.
4. Microsoft 365 admin → **Billing**: chỉ có Business Basic như cũ.
Nếu thấy bất kỳ khoản phí nào → báo kỹ thuật, **không** tự bật gói trả phí.
