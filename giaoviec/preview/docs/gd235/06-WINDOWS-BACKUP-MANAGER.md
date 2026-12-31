# 06 – ARCOTEK Backup & Recovery Manager trên Windows (GĐ 2.3.5)

## 1. Thành phần (thư mục `staging/scripts/quan-ly/`)
| Tệp | Vai trò |
|---|---|
| `dieu-phoi.mjs` | Bộ điều phối: khóa **một** tiến trình ghi / kho (nhịp tim 30 s, thu hồi khóa của tiến trình đã chết), kiểm tra trước, giới hạn thời gian từng bước, lịch sử, **chạy bù** lịch bị bỏ lỡ |
| `du-phong.mjs` | Bản sao dự phòng độc lập (ổ ngoài / NAS / thư mục SharePoint–OneDrive đồng bộ) + kiểm SHA-256 từng tệp, phát hiện đồng bộ dở, tệp 0 byte, xung đột |
| `trang-thai.mjs` | Tổng hợp trạng thái (0 lượt đọc Firestore) |
| `giao-dien.mjs` | Giao diện web tiếng Việt, **chỉ 127.0.0.1** |
| `tao-lich.mjs` | Sinh XML Task Scheduler (không cài) |
| `moi-truong.mjs`, `cai-dat.mjs`, `cau-hinh-mau.json` | Kiểm tra môi trường, tạo cấu hình |
| `windows/01…15-*.bat`, `_chay-viec.bat`, `_moi-truong.bat` | Bộ BAT cho người không biết lập trình |

Bộ BAT 01–12 cũ (`staging/scripts/windows/`) **giữ nguyên** để tương thích.

## 2. Lịch (giờ Việt Nam – máy đặt múi giờ UTC+7)
| Tác vụ | Giờ | Nội dung | Đọc Firestore ước tính (quy mô A) |
|---|---|---|---|
| 1 Thứ Hai–Sáu | 18:30 | gia tăng Firestore → Drive thay đổi → tài khoản (nếu bật) → **kiểm theo nhóm** → bản dự phòng | ≈ 16.000 (cộng nghiệp vụ ≈ 26.800) |
| 2 Thứ Bảy | 18:30 | Drive → tài khoản → **toàn bộ** Firestore (chia nhỏ theo ngân sách) → dự phòng | ≈ 15.600 |
| 3 Chủ nhật | 18:30 | **kiểm kê cây đầy đủ** → kiểm kê Drive → dọn dẹp **chạy thử** → dự phòng | ≈ 29.800 |
| 4 Ngày cuối tháng | 21:00 | khôi phục thử **ngoại tuyến** mọi điểm + kiểm SHA Drive + dự phòng | 0 |
| 5 Khi đăng nhập / khởi động + 07:50 | – | **chạy bù** việc đến hạn chưa xong (cửa sổ 3 ngày, cuối tháng 10 ngày) | tùy việc |

So với lịch đề xuất ban đầu: giữ 18:30; bước "19:00 xác minh" thành **bước nối tiếp** ngay sau gia tăng (không chạy theo giờ cố định để tránh chồng). Diễn tập trên **Emulator** cuối tháng là BAT 14 (chạy tay, cần Emulator) – tác vụ tự động cuối tháng là khôi phục thử ngoại tuyến (không cần Java).

## 3. Xử lý tình huống
| Tình huống | Cách xử lý | Bằng chứng |
|---|---|---|
| Máy tắt / ngủ đúng giờ | XML: `StartWhenAvailable`, `WakeToRun`; tác vụ 5 chạy bù khi bật máy | QL-04, QL-08 (mô phỏng) |
| Khởi động lại / mất điện / cập nhật Windows | khóa có nhịp tim → khóa cũ của tiến trình chết được thu hồi; mốc Firestore / Drive chỉ ghi khi xong → chạy lại tiếp tục | QL-01, DRV-05, DR cũ |
| Mất mạng | kiểm tra trước (mã 24), ghi lịch sử → chạy bù | QL-02 |
| Ổ ngoài chưa cắm | mã 20 (kho) / cảnh báo (dự phòng); **không tạo thư mục giả** trên ổ khác | QL-02, QL-06 |
| Ổ đầy | mã 22 (ngưỡng GB + %) | QL-02 |
| Không quyền ghi | mã 21 | QL-02 |
| Sai khóa / token hết hạn | khóa: mã 23 / `SAI_KHOA` (3); token Drive: lỗi `TOKEN` → dừng, ghi lịch sử | QL-02, DRV-07 |
| Tác vụ trước chưa xong | khóa: chờ tối đa `choKhoaPhut` rồi mã 10; XML `IgnoreNew` | QL-01 |
| Chạy quá giờ | SIGTERM → SIGKILL sau 10 s, mã 25 | QL-03 |
| Đồng hồ máy bị lùi | mã 27 (lịch sử có lần chạy ở "tương lai") | QL-02 |

## 4. Lưu giữ (7 ngày / 4 tuần / 6 tháng / 1 năm)
`don-dep-sao-luu.mjs` (theo **điểm khôi phục**, giữ mọi phụ thuộc chuỗi, khôi phục thử trong bộ nhớ trước khi xóa, ghim `GIU`, mã xác nhận theo kế hoạch). GĐ 2.3.5 thêm mốc **năm**, giữ điểm xác minh theo nhóm mới nhất, và ở chế độ tự động (`--tu-dong`) **không xóa gì nếu chưa có điểm ĐÃ XÁC MINH được giữ**. Lịch Chủ nhật chỉ **chạy thử**; xóa thật cần người được phép gõ mã kế hoạch. Thư mục `DRIVE/ AUTH/ QUAN-LY/ nhat-ky/` không bao giờ bị xét.

## 5. Giao diện
Mở bằng BAT 12. Hiển thị đủ 18 chỉ tiêu yêu cầu (trạng thái máy, lần gần nhất / thành công, điểm xác minh đầy đủ và theo nhóm, khôi phục thử, Firestore / Drive / Auth / dự phòng, dung lượng, ổ đĩa, tệp chưa sao lưu / lỗi, tài liệu chưa bảo vệ, RPO thực tế, RTO (đo được hoặc **ƯỚC TÍNH** ghi rõ), ngân sách đọc còn lại, lịch). Nút: sao lưu ngay / toàn bộ / gia tăng, kiểm tra bản sao, tiếp tục (chạy bù), khôi phục thử, lịch sử, xuất báo cáo, kiểm tra thiết bị dự phòng. **Không có nút khôi phục đè production.** Bảo vệ: mã truy cập ngẫu nhiên (lưu ngoài kho), cookie HttpOnly SameSite=Strict, kiểm `Host` (chống DNS rebinding), `Origin`, tiêu đề `X-ARCOTEK`, danh sách việc cho phép.

## 6. Bảo mật
- Khóa giải mã: cụm mật khẩu ≥ 16 ký tự, lưu **DPAPI** (`%LOCALAPPDATA%\ARCOTEK\sao-luu-khoa.dpapi`, chỉ đúng tài khoản Windows giải mã được) – **không** nằm trong kho; bản giấy cất két (xem 12-SECURITY-REPORT, 19-HUONG-DAN).
- Cấu hình JSON ngoài kho; bộ điều phối **từ chối** cấu hình có trường khóa / mật khẩu / token.
- BAT 02 khóa quyền NTFS thư mục kho (chỉ tài khoản hiện tại + Administrators) sau khi gõ `DONG Y`.
- Tài khoản dịch vụ / OAuth: tệp ngoài repo, chỉ người quản trị đọc; không vào ZIP.

## 7. Kết quả
`quan-ly/quan-ly-tests.mjs` **10/10 PASS MÔ PHỎNG** trên Linux (Firestore + Drive giả lập, đường dẫn có dấu + khoảng trắng). **CHƯA kiểm thử trên Windows thật**: Task Scheduler (import XML, chạy khi bỏ lỡ, đánh thức), DPAPI, ACL NTFS, ngủ / cập nhật Windows, BAT chạy thực tế. Không cài lịch trên máy thật trong giai đoạn phát triển.
