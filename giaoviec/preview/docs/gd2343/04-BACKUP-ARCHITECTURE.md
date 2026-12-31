# Kiến trúc sao lưu miễn phí – GĐ 2.3.4.3

> GĐ 2.3.4.3 · nhánh `gd-2343` (từ `f0b3b24`, phiên bản đã kiểm thử độc lập) · ngày 31/12/2026 · **NO-GO production** · Firestore Emulator: **CHƯA CHẠY** ở môi trường Claude (tải bị chặn HTTP 403).

## Thành phần (không cần Blaze)

Máy Windows công ty + Node.js + Admin SDK (tài khoản dịch vụ đặt NGOÀI thư mục mã nguồn) → tệp trên ổ cứng (mã hóa AES-256-GCM, khóa dẫn xuất scrypt từ cụm mật khẩu chủ doanh nghiệp giữ) → bản chép ổ ngoài / Drive (thủ công hoặc đồng bộ, không tự cấp quyền dịch vụ thật). Firestore quản lý (backup / PITR / restore) **cần billing** theo tài liệu chính thức → không dùng.

## Ba lớp xác minh

| Lớp | Cơ chế | Độc lập với |
|---|---|---|
| 1 – Kiểm kê nguồn | Duyệt cây `ListDocuments(showMissing)` + `ListCollectionIds`, phân trang, ghi đường dẫn / tồn tại / createTime / updateTime / cha ảo / ngoài sơ đồ; SHA-256 tệp danh sách | sao lưu (collectionGroup + `_u`) |
| 2 – Bản sao | manifest đủ trường, SHA-256 từng tệp, phần liên tục, chuỗi toàn bộ → gia tăng, nhật ký xóa, giải mã, số tài liệu từng phần; kiểm theo đường dẫn ↔ lớp 1 tại mốc | – |
| 3 – Sau khôi phục | đích (duyệt cây) ↔ kế hoạch: thiếu / thừa / khác nội dung / khác kiểu; đích ↔ kiểm kê nguồn (lớp 1) | kế hoạch khôi phục |

Không chỉ so tổng số tài liệu hay tổng tiền (P0-18, P0-19, DR-27).

## Trạng thái chuẩn

| Trạng thái | Ý nghĩa | Dùng khôi phục? |
|---|---|---|
| IN_PROGRESS | chu kỳ / kiểm kê đang chạy | không |
| PAUSED | hết ngân sách lần / ngày, có checkpoint | không |
| INCOMPLETE | kiểm kê sau mốc thấy tài liệu có tại mốc mà bản sao thiếu / khác phiên bản | **không bao giờ** (mã 3) |
| UNVERIFIED | toàn vẹn đạt nhưng chưa có kiểm kê sau mốc (hoặc kết quả kiểu cũ) | chỉ khi xác nhận khôi phục THỬ, ghi rõ không phải bằng chứng |
| VERIFIED | kiểm kê phiên bản 3 sau mốc + phạm vi + theo đường dẫn + toàn vẹn đều đạt | có |
| FAILED | xác minh chu kỳ thất bại | không |
| CORRUPTED | sai SHA / thiếu tệp / sai khóa / chuỗi gãy | không |

Ánh xạ trạng thái cũ: COMPLETE_VERIFIED/COMPLETE_WITH_WARNINGS lúc tạo bản → nay lúc tạo luôn là UNVERIFIED cho tới kiểm kê sau mốc.

## Lịch đề xuất (quy mô A)

- Hằng ngày 18:40: gia tăng. Thứ Bảy 19:10: chu kỳ toàn bộ (chia theo ngân sách, dự phòng 3.000 lượt cho nhân viên). Hằng ngày 20:10: tiếp tục chu kỳ dở + kiểm kê sau mốc khi chu kỳ xong. Ngày 1 hằng tháng: khôi phục thử ngoại tuyến. Hằng ngày 07:50: kiểm tra khả năng phục hồi (cảnh báo máy không chạy đúng lịch).
- 3-2-1: dữ liệu đang chạy (Firestore) · bản trên ổ máy công ty · bản chép ổ ngoài / Drive (chép **cả** thư mục `quet-cau-truc`).
- Lưu giữ 7 ngày / 4 tuần / 6 tháng; giữ đủ chuỗi phụ thuộc; KHÔNG dọn dẹp khi chưa có ít nhất 1 chuỗi VERIFIED đã khôi phục thử thành công (don-dep giữ thêm điểm VERIFIED mới nhất).

## Giới hạn còn lại

- Tài liệu bị xóa **ngoài ứng dụng** giữa mốc và lúc kiểm kê đi qua không chứng minh được (xóa trong ứng dụng có `_xoa`).
- Kiểm kê ≈ 2 lượt / tài liệu → không chạy hằng ngày ở quy mô B, C (07-FREE-TIER).
- Firebase Authentication và nội dung Drive không do công cụ sao lưu (10-DATA-INVENTORY).
