> **GĐ 2.3.4.3 (31/12/2026): tài liệu này đã được thay thế bởi bộ tài liệu `docs/gd2343/` (01–18).** Khi có chỗ mâu thuẫn – đặc biệt: "quét cấu trúc" nay là **kiểm kê cây** (cha ảo, ≈ 2 lượt / tài liệu), trạng thái VERIFIED chỉ có sau kiểm kê theo đường dẫn phiên bản 3, kết quả xác minh kiểu cũ coi như CHƯA XÁC MINH, BAT mới đánh số 01–12, hạn mức kiểm lại 31/12/2026 – thì theo tài liệu mới.

# Hướng dẫn sao lưu và khôi phục miễn phí trên máy Windows – GĐ 2.3.4.2

Bộ lệnh nằm ở `staging/scripts/windows/`. Mọi lệnh chạy bằng Node.js trên máy công ty, đọc Firestore bằng tài khoản dịch vụ chỉ đọc, ghi bản sao ra ổ đĩa của máy. Không dùng dịch vụ trả phí, không cần bật Blaze.

> **Chưa dùng cho production.** Chạy trên project Staging (dữ liệu giả) cho tới khi anh/chị duyệt kết quả diễn tập. Công cụ **không tự lập tác vụ trên máy thật** và **không yêu cầu gửi khóa qua chat**.

## 1. Chuẩn bị một lần

| Bước | Việc làm | Ghi chú |
|---|---|---|
| 1 | Cài Node.js 18 trở lên (bản LTS) | `node -v` để kiểm tra |
| 2 | Mở thư mục `staging/scripts`, chạy `npm ci` | Cài đúng phiên bản trong `package-lock.json` |
| 3 | Sửa `windows/cau-hinh.bat`: `PROJECT`, `THU_MUC`, `NGAN_SACH_NGAY`, `NGAN_SACH_LAN` | Thư mục sao lưu nên ở ổ riêng, không phải thư mục đồng bộ OneDrive |
| 4 | Đặt tệp khóa tài khoản dịch vụ **ngoài** thư mục mã nguồn, ví dụ `C:\ARCOTEK-BAO-MAT\`. Khai báo `GOOGLE_APPLICATION_CREDENTIALS` trong `cau-hinh.bat` | Chỉ tài khoản quản trị Windows đọc được thư mục này. Tài khoản dịch vụ chỉ cần quyền đọc Firestore và ghi `system/sao_luu`. |
| 5 | Chạy `windows\tao-khoa.bat` để tạo khóa mã hóa bản sao | Khóa được bảo vệ bằng DPAPI, chỉ đúng tài khoản Windows này giải mã được |
| 6 | **Ghi cụm mật khẩu mã hóa ra giấy hoặc trình quản lý mật khẩu, cất ngoài máy này** | Máy hỏng thì chỉ cụm này mở được bản sao |
| 7 | Tạo `cau-hinh-don-dep.json` trong thư mục sao lưu: `{ "nguoiDuocXoa": ["ten-nguoi-duoc-duyet"] }` | Chỉ người có tên mới xóa thật được |
| 8 | Chạy `windows\kiem-tra-moi-truong.bat` | Phải ra **KẾT LUẬN: MÔI TRƯỜNG ĐẠT** |

## 2. Các lệnh

| Lệnh | Việc làm | Mặc định | Mã thoát |
|---|---|---|---|
| `kiem-tra-moi-truong.bat` | Kiểm tra Node, thư viện, tệp khóa (phải nằm ngoài mã nguồn), khóa mã hóa, ổ đĩa ≥ 5 GiB, tác vụ định kỳ | Chỉ kiểm tra | 0 đạt · 1 còn lỗi |
| `sao-luu-gia-tang.bat` | Sao lưu thay đổi trong ngày (theo dấu `_u`) | Ghi bản sao | 0 · 3 chuỗi gãy / chưa có nền · 7 hết ngân sách |
| `sao-luu-toan-bo.bat` | Chu kỳ toàn bộ **chia nhiều lần** theo ngân sách. Tự quét cấu trúc trước nếu chứng nhận quá 30 ngày | Ghi bản sao | 0 xong · 7 tạm dừng (bình thường) · 6 chưa đầy đủ · 8 xác minh lỗi · 11 ngân sách quá nhỏ |
| `tiep-tuc-sao-luu.bat` | Tiếp tục chu kỳ dở dang, sau khi hết ngân sách, mất điện hoặc mất mạng | Ghi bản sao | như trên |
| `kiem-tra-ban-sao.bat` | Kiểm tra toàn vẹn mọi bản (manifest, SHA-256, chuỗi), lập báo cáo tình trạng | **Không xóa gì** | 0 · 9 có bản lỗi / chuỗi gãy |
| `khoi-phuc-thu.bat` | Khôi phục thử ngoại tuyến trong bộ nhớ: chuỗi, SHA, giải mã, đối soát nghiệp vụ | **Không ghi Firestore, 0 lượt đọc** | 0 · 3 · 6 |
| `doi-soat-du-lieu.bat <đích> <nguồn>` | Đối soát CSDL đã khôi phục (Staging) với nguồn độc lập | Chỉ đọc, không sửa | 0 · 6 có sai lệch |
| `don-dep-thu.bat` | Lập kế hoạch dọn bản cũ theo điểm khôi phục 7 ngày, 4 tuần, 3 tháng | **Chạy thử** | 0 · 9 bị chặn |
| `don-dep-thu.bat /xoa <mã 12 ký tự>` | Xóa đúng kế hoạch vừa xem | Cần người có tên trong cấu hình | 0 · 2 · 3 · 8 · 9 · 10 |

Sau mỗi lần sao lưu, BAT in **báo cáo tình trạng bằng tiếng Việt** (`bao-cao-sao-luu.mjs`).

## 3. Lịch đề xuất (anh/chị tự lập trong Task Scheduler)

| Tác vụ | Thời gian | Lệnh |
|---|---|---|
| ARCOTEK Sao lưu gia tăng | Hằng ngày 15:30 (sau khi hạn mức Firestore đặt lại lúc ~14:00–15:00 giờ VN) | `sao-luu-gia-tang.bat` |
| ARCOTEK Chu kỳ toàn bộ | Chủ nhật và thứ Hai 16:00 | `tiep-tuc-sao-luu.bat` (lập chu kỳ mới khi chưa có, tự tiếp tục khi đang dở) |
| ARCOTEK Kiểm tra bản sao | Thứ Hai 07:30 | `kiem-tra-ban-sao.bat` |
| ARCOTEK Khôi phục thử | Ngày 1 hằng tháng | `khoi-phuc-thu.bat /tat-ca` |
| Dọn dẹp | Thủ công, mỗi tháng 1 lần | `don-dep-thu.bat`, xem báo cáo, rồi `/xoa <mã>` |

Trong Task Scheduler, đặt biến `KHONG_DUNG=1` để BAT không dừng chờ phím. Chọn "Run whether user is logged on or not". Tài khoản chạy phải là tài khoản đã tạo khóa DPAPI.

**Ngày căng tải:** không chạy chu kỳ toàn bộ và đối soát trong ngày có cao điểm. Sao lưu gia tăng vẫn chạy. Xem `FREE-TIER-7-USERS.md`, mục T14.

## 4. Cảnh báo

Báo cáo tình trạng có ba mức: **NGUY HIỂM**, **LỖI**, **CẢNH BÁO**. Mã thoát 20 nghĩa là có cảnh báo.

| Cảnh báo | Điều kiện | Việc cần làm |
|---|---|---|
| Sao lưu thất bại | Lần chạy gần nhất có lỗi | Xem `nhat-ky\*.log` |
| Quá 24 giờ chưa có bản thành công | Bản hoàn tất mới nhất cũ hơn 24 giờ | Chạy `sao-luu-gia-tang.bat`, kiểm tra Task Scheduler |
| Chu kỳ không tiến triển | 3 lần chạy liền không thêm phần nào, hoặc ngân sách nhỏ hơn mức tối thiểu | Tăng `NGAN_SACH_LAN` |
| Ổ đĩa sắp đầy | Còn dưới 5 GiB hoặc dưới 10% | Chạy dọn dẹp, chuyển ổ |
| Chuỗi gãy | Điểm mới nhất không dựng được chuỗi | Chạy chu kỳ toàn bộ mới, giữ bản cũ để điều tra |
| Không khôi phục được | Khôi phục thử không đạt, hoặc quá 31 ngày chưa thử | `khoi-phuc-thu.bat` |
| Chu kỳ chưa đầy đủ (INCOMPLETE) | Chứng nhận cấu trúc mới thấy dữ liệu ngoài kế hoạch | Chạy chu kỳ mới |
| **Máy sao lưu ngừng** | **Giới hạn:** máy tắt hoặc hỏng thì không tự báo được | Màn "Sao lưu và khôi phục" trong ứng dụng đọc `system/sao_luu` và cảnh báo khi quá 24 giờ. Ban giám đốc xem màn này hằng tuần. |

**Ước tính ngày xong chu kỳ** chỉ hiện khi đã có ít nhất 2 lần chạy có tiến triển, cách nhau ít nhất 1 giờ, và biết số phần dự kiến. Ít hơn thì báo "chưa đủ dữ liệu". Không ước tính bằng cách chia cho 1 lần chạy.

## 5. Quản lý khóa

| Khóa | Nơi giữ | Không được |
|---|---|---|
| Tài khoản dịch vụ (JSON) | Thư mục bảo mật ngoài mã nguồn, chỉ quản trị đọc. **Bản dự phòng:** USB mã hóa trong két, hoặc tạo khóa mới từ Console khi cần | Đưa vào ZIP, Git, email, chat |
| Cụm mật khẩu mã hóa bản sao | Trình quản lý mật khẩu của Ban giám đốc, kèm bản giấy trong két | Lưu trong BAT, mã nguồn, nhật ký |
| Tệp DPAPI (`%LOCALAPPDATA%\ARCOTEK\sao-luu-khoa.dpapi`) | Tự sinh, chỉ dùng trên máy này | Sao chép sang máy khác (vô dụng ở đó) |

**Đổi khóa mã hóa:** bản cũ vẫn cần khóa cũ. Giữ khóa cũ tới khi mọi bản mã hóa bằng nó đã được dọn.

## 6. Khi máy sao lưu hỏng

1. Lấy ổ đĩa sao lưu ra, gắn vào máy khác. Thư mục sao lưu là tệp thường, không phụ thuộc máy.
2. Trên máy mới: cài Node.js, chép `staging/scripts`, chạy `npm ci`.
3. Đặt `SAO_LUU_KHOA` bằng cụm mật khẩu đã cất (hoặc chạy `tao-khoa.bat` với **cùng cụm** để tạo tệp DPAPI mới). Đặt `GOOGLE_APPLICATION_CREDENTIALS` (tạo khóa dịch vụ mới nếu khóa cũ mất, rồi thu hồi khóa cũ trên Console).
4. Chạy `kiem-tra-moi-truong.bat`, rồi `kiem-tra-ban-sao.bat`, rồi `khoi-phuc-thu.bat`. Cả ba phải đạt.
5. Chạy `sao-luu-toan-bo.bat` để lập chu kỳ nền mới trên máy mới.
6. Nếu ổ đĩa cũng hỏng: chỉ còn bản dự phòng ngoài máy (nếu có). **Khuyến nghị:** mỗi tuần chép thư mục sao lưu (đã mã hóa) ra ổ ngoài hoặc Google Drive cá nhân của công ty. Chép thủ công; công cụ không tự đẩy dữ liệu tài chính sang kho khác.

## 7. Khôi phục thật

1. Khôi phục vào **Staging hoặc Emulator**: `node khoi-phuc.mjs --project <staging> --thu-muc <thư mục> --che-do A`. Mặc định chạy thử, thêm `--ghi` để ghi.
2. Đối soát: `doi-soat-du-lieu.bat <staging> <nguồn độc lập>`.
3. Ban giám đốc và Kế toán duyệt sai lệch. Không tự sửa tài chính.
4. Đưa vào production theo `ROLLBACK-PLAN.md`. Script từ chối khôi phục thẳng vào `arcotek-giaoviec`.

## 8. Tương thích hệ điều hành

| Hệ điều hành | Trạng thái |
|---|---|
| Linux (Node 22) | Các lệnh Node trong BAT **đã chạy được**, bằng firebase-admin giả lập (bộ thử W01, PASS MÔ PHỎNG) |
| Windows 10/11 | **CHƯA KIỂM THỬ.** BAT, PowerShell DPAPI và Task Scheduler chưa chạy trên máy Windows thật |
| macOS | **CHƯA KIỂM THỬ.** Không có BAT. Dùng lệnh `node` tương đương |

## 9. Sửa lỗi sau kiểm thử độc lập 2.3.4.2 – thay đổi vận hành

- Bản sao lưu mới (gia tăng hay chu kỳ toàn bộ) là **UNVERIFIED** cho tới khi có lần **quét cấu trúc bắt đầu SAU mốc** của nó. `sao-luu-toan-bo.bat` / `tiep-tuc-sao-luu.bat` tự chạy quét xác minh ngay khi chu kỳ xong (chia nhiều lần nếu thiếu ngân sách). Kết quả: `xac-minh-pham-vi.json` trong từng thư mục bản – VERIFIED / INCOMPLETE / UNVERIFIED.
- Báo cáo tiếng Việt có dòng **"Bản tốt cuối ĐÃ XÁC MINH … độ trễ N giờ"**; trễ quá 8 ngày → cảnh báo. Điểm INCOMPLETE → NGUY HIỂM, không dùng để khôi phục.
- Khôi phục thật chỉ từ điểm VERIFIED; `--chap-nhan-chua-xac-minh` chỉ để thử (kết quả ghi rõ không phải bằng chứng).
- Khôi phục có **khóa đích**: lệnh thứ hai cùng đích bị từ chối (mã 10). Máy bị tắt đột ngột giữa chừng → chờ 10 phút hoặc `--go-khoa` (chỉ khi chắc chắn không còn tiến trình nào). Xung đột ghi đồng thời → mã 7, không ghi đè, có tệp tiến độ `khoi-phuc-*-tien-do.json`.
- Sổ lượt đọc ghi tổng TỪNG lệnh (gồm lập kế hoạch, lần lỗi) và số đo độc lập; vượt ngân sách → mã 12.
