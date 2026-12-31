# Ngân sách đọc Firestore – GĐ 2.3.4.3

> GĐ 2.3.4.3 · nhánh `gd-2343` (từ `f0b3b24`, phiên bản đã kiểm thử độc lập) · ngày 31/12/2026 · **NO-GO production** · Firestore Emulator: **CHƯA CHẠY** ở môi trường Claude (tải bị chặn HTTP 403).

## Nguyên tắc

1. **Kiểm trước khi gửi**: mọi trang có cỡ ≤ ngân sách còn lại; thao tác cố định (mốc, cổng, liệt kê gốc, đếm) kiểm trước.
2. **Ghi sau khi gửi**: số trả về thật; tách `doDuoc` / `uocTinh` / `chuaXacDinh`.
3. **Ngân sách theo lần** (`--ngan-sach`), **theo ngày** (`--ngan-sach-ngay`, ngày hạn mức giờ Thái Bình Dương), **dự phòng** (`--du-phong`, mặc định BAT 3.000) cho nhân viên.
4. **Đặt chỗ** trong sổ ngày (khóa tệp) – nhiều tiến trình không tiêu trùng; `--so-ngan-sach` dùng chung sổ cho nhiều thư mục.
5. **Checkpoint**: chu kỳ (phần + bắt kịp), kiểm kê (tiến độ + từng trang), khôi phục (tiến độ + khóa). Không đọc lại phần đã xong.
6. Ngân sách quá nhỏ → PAUSED, mã 11, không vòng lặp.

## Rà soát từng API

| API | Trước | Sau |
|---|---|---|
| `listDocuments()` (SDK) | không giới hạn, tự phân trang tới hết | KHÔNG còn dùng; thay bằng RPC `ListDocuments` có `pageSize` ≤ còn lại |
| `listCollections()` | 1 lượt, không kiểm trước | RPC `ListCollectionIds` có trang; gửi khi còn ≥ 1 |
| `collectionGroup().limit(n)` | n ≤ còn lại (đã có) | giữ; lọc tài liệu gốc trùng tên |
| `count()` | ⌈n/1.000⌉, có thể vượt | `limit(1000)` / `limit(201)` → 1 lượt |
| `get()` mốc / cổng | không kiểm trước ở gia tăng | `can(n)` trước |
| đối soát / khôi phục đích | `listDocuments` không giới hạn | duyệt cây phân trang có ngân sách |
| `onSnapshot` (ứng dụng) | – | không dùng trong công cụ sao lưu; ứng dụng giữ quy tắc phân trang / ngắt listener của GĐ trước |
| transaction / retry | – | lỗi giữa chừng: sổ vẫn ghi lượt đã tiêu (thoatLoi), lần chạy sau tiếp tục |

## Số đo / ước tính / chưa xác định

Sổ `so-luot-doc.json` mỗi lần ghi: `luot`, `doDocLap` (bọc phương thức SDK + RPC thô), `theoLoai`, `datCho`, `chuaDoDuoc`. Màn hình ứng dụng gắn nhãn ƯỚC TÍNH, không hiển thị như số chính thức Firebase.
