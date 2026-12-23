# PRODUCTION-READINESS – Đánh giá sẵn sàng triển khai (giai đoạn 2.2)

## Kết luận: **NO-GO** (chưa đủ điều kiện lên production)

Lý do chính: chưa có kết quả **Firestore Emulator** và **Staging**; Apps Script và quyền Drive chưa được kiểm soát; chưa có bản Rules đầy đủ đang chạy để ghép. Toàn bộ kết quả hiện có là **mô phỏng**.

## 1. Bảng điều kiện

| # | Hạng mục | Tiêu chí đạt | Hiện trạng | Kết quả |
|---|---|---|---|---|
| 1 | Mô hình quyền thống nhất | 1 nguồn; giao diện + Rules sinh từ cùng mô hình | `perm-model.js`, `gen-rules --check` | ✅ Đạt (mô phỏng) |
| 2 | Ma trận phân quyền | Đối chiếu đủ 31 quyền × 8 vai trò | 248 dòng; 168 có phép thử mô phỏng PASS; 40 chưa có phép thử riêng; 40 khoảng trống đã biết | ⚠️ Một phần |
| 3 | Rules trên Emulator | 362/362 PASS | Chưa chạy (môi trường bị chặn) | ❌ |
| 4 | Ghép Rules với bản đang chạy | Không mất khối chat / setup / reads | Chưa có bản đang chạy đầy đủ | ❌ |
| 5 | Apps Script kiểm tra quyền + Drive không công khai | Thử tải file tài chính bằng tài khoản không quyền → từ chối | Chưa thực hiện (không được sửa Apps Script thật) | ❌ |
| 6 | Giá vốn bình quân gia quyền | Công thức, lịch sử bất biến, hoàn trả, tồn âm, làm tròn | K01–K10 PASS mô phỏng | ✅ Đạt (mô phỏng) |
| 7 | Tồn đầu kỳ từ dữ liệu thật | Đối soát chênh lệch = 0 | Thiết kế, chưa chạy | ❌ |
| 8 | Luồng chi phí tách 7 chỉ tiêu, mua giao thẳng, đảo | C01–C10 PASS mô phỏng | Phần dữ liệu xong; **chưa có giao diện phân bổ nhiều dòng** | ⚠️ Một phần |
| 9 | Đối soát chứng từ ↔ bút toán (D-02, D-03) | Màn đối soát cho kế toán | Thiết kế | ❌ |
| 10 | Khả năng mở rộng | Không tải toàn bộ `tasks` | Tài chính lazy đã làm; **phân trang `tasks` chưa làm** | ⚠️ (đạt ở quy mô hiện tại) |
| 11 | Kế hoạch triển khai | Cửa sổ bảo trì, không có giai đoạn lộ giá | Đã sửa | ✅ (tài liệu) |
| 12 | Kế hoạch quay lui | Không tái lộ lỗ hổng, không mất giao dịch mới | Đã sửa; Rules tương thích Q1-R chưa soạn | ⚠️ |
| 13 | Diễn tập migration + rollback trên staging | Đo thời gian, đối soát | Chưa | ❌ |
| 14 | Kiểm thử theo vai trò trên staging | TEST-CHECKLIST mục 2–3 PASS Staging | Chưa | ❌ |
| 15 | Kiểm thử đồng thời, hiệu năng thật, điện thoại thật | Có số liệu đo | Chưa | ❌ |

## 2. Lộ trình đề xuất tới GO
1. **Anh chạy bộ Emulator** trong ZIP (`chay-kiem-thu.bat`) và gửi `ket-qua-kiem-thu.txt`. Hoặc anh cho phép Claude truy cập host `storage.googleapis.com` (Settings → Capabilities trên claude.ai) để Claude tự chạy.
2. Claude sửa Rules theo kết quả, chạy lại cho tới 100% PASS Emulator.
3. Anh cung cấp **bản Rules đang chạy** (dán từ Firebase Console); Claude ghép và chạy lại Emulator.
4. Tạo **dự án staging** (gói Spark), bản sao Apps Script có kiểm tra quyền, 8 tài khoản thử nghiệm.
5. Diễn tập DEPLOYMENT-PLAN mục 2–3 và ROLLBACK-PLAN trên staging; chạy TEST-CHECKLIST → PASS Staging.
6. Làm các phần còn thiếu ưu tiên: phân trang `tasks`; màn đối soát D-03; Rules tương thích Q1-R; giao diện phân bổ chi phí (nếu cần ngay).
7. Họp Go / No-Go với bảng này.

## 3. Những gì giai đoạn 2.2 **chưa thực hiện được** (báo cáo trung thực)
- Chạy Firestore Emulator: bị chặn tải emulator từ `storage.googleapis.com` trong môi trường làm việc.
- Thay đổi / kiểm tra Apps Script và quyền chia sẻ Drive: không được thay đổi Apps Script thật; không có quyền xem Drive.
- Ghép với Rules đang chạy: workspace không có bản đầy đủ.
- Staging, diễn tập migration / rollback, đo lượt đọc thật, kiểm thử đồng thời, thiết bị thật.
- Giao diện nhập phân bổ nhiều công trình / khoản mục; màn đối soát; phân trang công việc; subcollection cho tài liệu, bảo trì, nhật ký công việc; FIFO.
- Kiểm thử độc lập: các phép thử mô phỏng do cùng người viết mã và kỳ vọng.

## 4. Quyết định cần anh chốt
| # | Quyết định | Đề xuất |
|---|---|---|
| Q1 | Phương pháp tính giá xuất kho | Bình quân gia quyền sau mỗi lần nhập |
| Q2 | Kế toán xem mọi đơn từ (`form.viewAll`) | Đồng ý (cần để xác nhận thực nhận, đối soát) |
| Q3 | Kế toán xem lợi nhuận | Không mặc định; BGĐ cấp ngoại lệ nếu cần |
| Q4 | Chỉ huy trưởng (lead) được đổi nhân sự / dời hạn như PM | Đồng ý (đang thiết kế như vậy) – hoặc chỉ PM |
| Q5 | Hồ sơ Thủ kho chỉ BGĐ gán (vì có giá nhập) | Đồng ý |
| Q6 | Ngưỡng nhận vượt khi thực nhận mua giao thẳng | 110% SL đặt |
| Q7 | Gói Blaze (sao lưu chuẩn, Cloud Functions ghi sổ phía máy chủ) | Cân nhắc sau staging; đặt ngân sách cảnh báo 5 USD / tháng nếu bật |
| Q8 | Ai chạy migration và giữ bản sao lưu | Anh (tài khoản chủ sở hữu), lưu thư mục riêng có mã hóa |
| Q9 | Thời điểm cửa sổ bảo trì | Ngoài giờ làm việc, 2–3 giờ |
