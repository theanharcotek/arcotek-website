# BÁO CÁO GĐ 2.3.5.3 – Đóng lỗi tồn tại (không thêm tính năng)

**Kết luận: NO-GO cho dữ liệu thật. Chưa chuyển Staging.**

Mọi lỗi QA báo đã được **tái hiện trước khi sửa**, sửa tại nguồn và đạt trên mô phỏng. **Chưa có bằng chứng Firestore Emulator**, vì máy Claude bị chặn tải Emulator (storage.googleapis.com 403), nên mọi pha Emulator ghi **CHƯA KIỂM THỬ**.

- Nhánh `gd-2353` từ `2b3f661` (commit trong COMMIT.txt). Không merge, không deploy, không billing, không đụng dịch vụ thật.

## 1. Trước / sau
| Hạng mục | 2.3.5.2 (QA trên Emulator) | 2.3.5.3 (Claude) |
|---|---|---|
| E1 gốc | 1.059/1.073 | bộ thử đã sửa nguyên nhân; **Emulator CHƯA KIỂM THỬ** |
| Tài chính gốc | 15/29 (QA tự vá: 26/29) | TCH-R / DC-R / DC-T: seed thật (theo_doi + `_u`); DC-W bắt lỗi đồng bộ; tái hiện 4/4 |
| Trần 1.000 biểu thức | W4, E3b, E3c FAIL; 33 dòng log (cả ca xanh) | sửa tại nguồn sinh Rules, **tương đương logic** 4 biến thể (đột biến 3/3 bị bắt); ước tính tasks create 1.977 → 983, get 2.756 → 721; soát mọi log = FAIL nếu còn |
| Phân loại lỗi | chỉ permission-denied | SDK / kết nối / quyền / lỗi đánh giá / vượt trần tách riêng |
| Tìm kiếm / Dashboard / xuất | chưa kiểm | 8 vai trò × 9 truy vấn trước / sau phục hồi: mô phỏng 144/144; Emulator 16 ca mới |
| Bằng chứng tài chính | thiếu `.luu-tru.enc` / chứng từ → vẫn 0 | tách duyệt ≠ xác minh; cổng xác minh 56 / 18 / 7 + liên kết; khóa + mã lỗi + đường dẫn + phục hồi từ bản sao độc lập; BC 18/18; LEGACY 26/26 |
| Mất toàn bộ database | E3 ×2 đạt theo bộ chạy; chưa loại trừ tài liệu thừa | đối chiếu **hai chiều theo nhóm** (thiếu / thừa / khác, tài khoản, tệp, liên kết); mô phỏng 2 lần + đối chứng âm 3/3; chạy khô 2 vòng đến đăng nhập 8/8 |
| DR-31 mất tệp Drive | chưa thử | 5/5 (Drive giả lập); bộ DR 33/33, 0 chưa kiểm |
| Xác minh gia tăng | chỉ có thư viện | **lập lịch thật** trong việc hang-ngay (XL 4/4) |
| Spark | A / B / C | 1 / 3 / 5 năm, 2 kịch bản tăng trưởng, đủ đọc / ghi / xóa / dung lượng / truyền ra, lô phục hồi |
| Bộ chạy | 2.3.5.2 | + BANG-CHUNG, DIEN-TAP, CHINH-THUC (độ phủ), LAP (×10); tự kiểm 14/14 |
| Hồi quy | 35/35 | 46/46 bộ mã 0 (45 hồi quy + XL 4/4); giao diện 8/8 + 4/4 |

## 2. Kết luận theo môi trường
| Môi trường | Kết luận |
|---|---|
| Mô phỏng (Firestore giả lập) | ĐẠT mọi bộ đã chạy (46/46 bộ mã 0 (45 hồi quy + XL 4/4); giao diện 8/8 + 4/4) |
| Firestore giả lập + Auth Emulator thật | LEGACY 26/26; E5 (0 rồi 3); E3 chạy khô 2 vòng: nguồn 8/8, đích đạt 23 phép kiểm đầu (gồm đối chiếu hai chiều, đăng nhập 8/8); phần SDK máy khách + Rules cần Emulator thật |
| Firestore Emulator | **CHƯA KIỂM THỬ** (E1 1.073 + 21, E2, E3 ×2, E4, E5, KB200, MIX, LEGACY, BANG-CHUNG, DIEN-TAP, CHINH-THUC, LAP) |
| Staging, Windows thật, Drive thật, Apps Script thật | **CHƯA KIỂM THỬ** |
| Console (số đo hạn mức) | chưa có – mọi con số Spark là dự báo |

## 3. Lỗi còn lại
| Mức | Lỗi |
|---|---|
| P0 | **0** mở trong mã |
| P1 | **2**, chờ Emulator xác nhận: (1) trần 1.000 – bản sửa có bằng chứng tương đương và ước tính nhưng chưa chạy Rules thật; mô hình còn cảnh báo `project_costs/entries` create 1.305 và `chats` update 1.042 (bản cũ cao hơn nhiều mà không chạm trần trong log QA); (2) cổng bằng chứng tài chính mới chạy trên giả lập |
| P2 | **4**: vá chuỗi (để bỏ chu kỳ toàn bộ định kỳ từ năm 1) chưa làm; BAT chưa chạy Windows thật; đóng băng / gỡ khỏi Firestore mới là nguyên mẫu, cần duyệt; Drive thật chưa kiểm |
| P3 | **3**: tên tệp hồ sơ có thể chứa số tiền; Google Docs chỉ khôi phục bản xuất; lưu trữ đóng băng chưa có giao diện |

## 4. Lệnh chạy lại
- `bash CHAY-KIEM-THU-2353.sh` (không cần Emulator)
- `bash CHAY-KIEM-THU-2353.sh emulator` (Java 21+)

Chi tiết: HUONG-DAN-CHAY-LAI.md. Gửi lại thư mục `staging/scripts/lan-chay-2353/<lần chạy>/`.

## 5. Chủ doanh nghiệp cần làm / duyệt
1. Chạy kiểm thử Emulator (hoặc cho phép `storage.googleapis.com` trong claude.ai → Settings → Capabilities để Claude tự chạy).
2. Sau khi Emulator đạt: duyệt tạo Staging Spark và thí điểm 7 ngày có đo Console.
3. Cất bản sao độc lập bằng chứng tài chính (ổ ngoại tuyến / SharePoint) và khóa dự phòng.
4. Quyết định chính sách đóng băng công trình đã hoàn thành (cần cho năm 3–5).
