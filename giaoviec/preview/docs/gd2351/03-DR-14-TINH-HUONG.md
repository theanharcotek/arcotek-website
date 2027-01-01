# 03 – Diễn tập mất hệ thống: 14 tình huống

**Môi trường**: Firestore, Auth và Drive đều **GIẢ LẬP**; Rules và cấu hình thật trong repo. Kết quả là **PASS MÔ PHỎNG, không phải PASS TOÀN HỆ THỐNG**.

Bản Emulator (`full-dr-emulator.mjs`, hai phiên) có cùng kịch bản chính: **CHƯA CHẠY**.

Bộ: `full-dr/full-dr-sim.mjs` – **22/22 PASS MÔ PHỎNG** (16 ca cũ + 6 ca mới DR-NHOM, DR-06, DR-08, DR-10, DR-13, DR-14).

## Kết quả theo tình huống
| # | Tình huống | Ca | Kết quả |
|---|---|---|---|
| 1 | Mất toàn bộ Firestore | FDR-05..08, DR-NHOM | PASS MÔ PHỎNG |
| 2 | Mất toàn bộ Authentication | FDR-X05, FDR-09 | PASS MÔ PHỎNG |
| 3 | Mất toàn bộ tệp Drive thử nghiệm | FDR-X04 (Drive giả lập) | PASS MÔ PHỎNG |
| 4 | Mất cả ba | FDR-05..08 (nguồn xóa sạch cả ba) | PASS MÔ PHỎNG |
| 5 | Máy sao lưu hỏng | FDR-X01/X02 (khôi phục từ bản dự phòng độc lập) | PASS MÔ PHỎNG |
| 6 | Bản sao mới nhất bị lỗi | DR-06 (sửa 1 byte điểm gia tăng → SHA sai, từ chối → khôi phục từ điểm toàn bộ + **liệt kê dữ liệu mất**), FDR-X03/X07 | PASS MÔ PHỎNG |
| 7 | Bản sao thiếu một phần | FDR-X12/X13 (chuỗi đứt / sai khóa → từ chối) | PASS MÔ PHỎNG |
| 8 | Mất mạng khi sao lưu | DR-08 (đứt sau 2 lô → **không** có manifest hoàn tất → chạy lại xong → khôi phục 0 sai lệch) | PASS MÔ PHỎNG |
| 9 | Mất mạng khi khôi phục | FDR-X08 | PASS MÔ PHỎNG |
| 10 | Hết hạn mức khi khôi phục | DR-10 (lô 3 trả `RESOURCE_EXHAUSTED` → dừng có checkpoint, mã 7 → chạy lại: mã 0, **0 tài liệu ghi 2 lần**), FDR-X15 | PASS MÔ PHỎNG |
| 11 | Khôi phục sang project mới | FDR-05..07 (đích `demo-arcotek-dich`) | PASS MÔ PHỎNG |
| 12 | Khôi phục lần hai | FDR-11a (0 ghi, 0 tệp, 0 tài khoản thêm), FDR-11b (không ghi đè dữ liệu mới) | PASS MÔ PHỎNG |
| 13 | Bản sao phiên bản cũ | DR-13 (bản 4f0920b: 65 tài liệu có tiền → đích cô lập → tách → 0 rò rỉ, bản gốc không đổi) | PASS MÔ PHỎNG |
| 14 | Giao dịch mới sau mốc | DR-14 (mất **đúng** 2 giao dịch ghi sau mốc, được liệt kê theo thời điểm cập nhật > mốc) | PASS MÔ PHỎNG |

## Đối soát theo 11 nhóm nghiệp vụ (DR-NHOM, ngay sau khôi phục toàn bộ)
| Nhóm | Tài liệu tại mốc | Thiếu | Thừa | Khác |
|---|---:|---:|---:|---:|
| Tài khoản / UID (users) + 9 tài khoản Auth | 9 | 0 | 0 | 0 |
| Hồ sơ quyền + ngoại lệ, nhật ký cấp quyền | 1 | 0 | 0 | 0 |
| Công trình / công việc / quy trình (gồm lịch sử giao việc, tiến độ) | 44 | 0 | 0 | 0 |
| Đơn từ / phê duyệt / tạm ứng / hoàn ứng | 7 | 0 | 0 | 0 |
| Danh mục vật tư / tồn kho / phiếu kho / đơn mua | 46 | 0 | 0 | 0 |
| Giá vốn / giá nhập / giá trị tồn | 46 | 0 | 0 | 0 |
| Ngân sách / chi phí / thanh toán / công nợ (lợi nhuận tính lại khớp) | 52 | 0 | 0 | 0 |
| Tin nhắn | 52 | 0 | 0 | 0 |
| Tệp + liên kết (19 tệp, SHA-256 khớp; 40 liên kết File ID đổi, 0 hỏng) | 1 + 19 tệp | 0 | 0 | 0 |
| Cấu hình hệ thống | 3 | 0 | 0 | 0 |
| Rules / cấu hình / chỉ mục (5 tệp) | SHA khớp | – | – | – |

Chỉ tiêu tại mốc và tại đích khớp từng đồng (FDR-08): giá trị tồn 396.580.000 · giá vốn xuất 132.400.000 · giá trị HĐ 3.909.762.511 · thực tế 760.407.252 · công nợ 1.464.283.054 · tạm ứng / hoàn ứng 20.000.000 / 18.500.000.

## Phục hồi được / không phục hồi được
| Thành phần | Phục hồi được? | Điều kiện / giới hạn |
|---|---|---|
| Firestore (mọi nhóm, kể cả cha ảo) | Có – đến mốc sao lưu cuối **đã xác minh** | Đã kiểm trên giả lập; Emulator CHƯA CHẠY |
| Tài khoản + UID + hồ sơ quyền | Có (giữ UID) | **Mật khẩu không phục hồi**: mỗi người đặt lại qua liên kết; không có mật khẩu mặc định. Vai trò BGĐ không tự cấp. |
| Tệp Drive | Có với tệp đã sao lưu (SHA khớp, đổi ID + cập nhật liên kết) | Drive **thật** chưa thử; tệp Google gốc chỉ xuất được dạng chuyển đổi; quyền chia sẻ không tự mở rộng |
| Rules / cấu hình / chỉ mục | Có (bản sao kèm SHA) | Triển khai lại bằng tay theo 07-TRIEN-KHAI-QUAY-LUI |
| Giao dịch sau mốc cuối | **Không** | Được liệt kê (DR-14), phải nhập lại từ chứng từ |
| Bản sao cũ có tiền trong tài liệu chung | Có, sau chuyển đổi | Lợi nhuận / lương cũ không có chỗ an toàn: chỉ trong báo cáo mã hóa |
| Apps Script, Microsoft 365, Windows thật | Chưa kiểm | – |

## Mất tối đa và thời gian
- **Mất dữ liệu tối đa (RPO)**:
  - Sao lưu gia tăng **mỗi đêm**: ≤ 24 giờ nghiệp vụ.
  - Nếu bản mới nhất hỏng (DR-06) thì lùi về điểm trước: ≤ 48 giờ, hoặc ≤ 7 ngày nếu phải lùi về điểm toàn bộ thứ Bảy.
  - **Mức đã xác minh**: theo nhóm ≤ 5–6 ngày; đầy đủ (kiểm kê cây) ≤ 7 ngày ở quy mô A với lịch mới. Xem `04`.
- **Thời gian khôi phục đo được trên giả lập** (261 tài liệu, 19 tệp, 9 tài khoản): khôi phục toàn bộ 1,7 giây (FDR-05..07); đối soát 20 ms.
  - Đây **không phải** thời gian thật. Thời gian thật phụ thuộc mạng, hạn mức ghi 20.000/ngày và thao tác tay (đặt lại mật khẩu, triển khai Rules).
  - Ước tính quy mô A (14.631 tài liệu): Firestore 1 ngày hạn mức; Drive theo dung lượng; tổng **≈ 1 ngày làm việc**. Phải đo trên Emulator / Staging.
