# Báo cáo sao lưu – khôi phục GĐ 2.3.4.3

> GĐ 2.3.4.3 · nhánh `gd-2343` (từ `f0b3b24`, phiên bản đã kiểm thử độc lập) · ngày 31/12/2026 · **NO-GO production** · Firestore Emulator: **CHƯA CHẠY** ở môi trường Claude (tải bị chặn HTTP 403).

## Kết quả hồi quy (PASS MÔ PHỎNG, chạy lại toàn bộ trên mã `gd-2343`)

| Bộ | Kết quả |
|---|---|
| sao-luu-2343-p0-tests (mới) | 29/29 |
| sao-luu-2343-p1-tests (mới, đủ ma trận) | 11/11 |
| dr-tests DR-01…32 (mới) | 32 PASS MÔ PHỎNG · 0 FAIL · 1 CHƯA KIỂM THỬ |
| sao-luu-tests | 28/28 |
| sao-luu-2341-tests | 47/47 |
| sao-luu-2342-tests (đủ, ma trận 56 tổ hợp) | 27/27 |
| sao-luu-sua-loi-tests (8 ca sau vá + bổ sung: SIGKILL, khóa hết hạn, 2 tiến trình, đổi chủ khóa, ghi chen, chuỗi thiếu, hỏng tệp, chế độ B giữ dữ liệu mới) | 16/16 |
| kich-ban-200 (lệnh thật, firebase-admin giả lập) | 37/37 |
| d07-tests | 38/38 |
| danh-muc-tests | 4/4 |

Không bộ thử cũ nào bị đổi kỳ vọng trong GĐ này. (Ngoại lệ có chủ đích duy nhất ở giao diện: P01 của flows2342 – xem 11-TEST-CHECKLIST.)

## Thay đổi hành vi người dùng cần biết

- `--kieu quet-cau-truc` nay là **kiểm kê cây** (chậm hơn, ≈ 2 lượt / tài liệu) và tự xác minh từng điểm theo đường dẫn; mã 9 = có điểm THIẾU DỮ LIỆU.
- Khôi phục cần thư mục `quet-cau-truc` đi kèm bản sao (chép cả thư mục khi chuyển máy).
- Chế độ B: tài liệu đã xóa hợp lệ chỉ khôi phục khi phê duyệt ghi rõ bản + updateTime.

## Bằng chứng

`ket-qua/` trong gói backup-tests: TXT + JSON từng bộ, `dr-bang-chung/DR-xx.json`, `p0-truoc-sua.*` (trên `f0b3b24`).
