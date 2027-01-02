# ARCOTEK GĐ 2.3.5.4 – Báo cáo (nhánh `gd-2354` từ `761937c`)

Dữ liệu giả, project `demo-*`, Firebase Spark. Không merge, không deploy, không bật billing, không chạm dịch vụ thật.

**Firestore Emulator: CHƯA CHẠY ĐƯỢC.** Tải Emulator bị chặn (storage.googleapis.com trả 403, đã kiểm lại ở giai đoạn này). Vì vậy:
- Mọi kết quả dưới đây là **PASS MÔ PHỎNG** (bộ thông dịch Rules độc lập, hoặc Firestore/Auth/Drive giả lập).
- E1 (1.094 ca), E2–E5, LAP, CHINH-THUC, BANG-CHUNG trên Emulator và E3 ×2 đều **CHƯA KIỂM THỬ**. Bộ chạy có sẵn trong gói để QA chạy.

## 1. P1 phân quyền

**Nguyên nhân (lỗi của Claude ở 2.3.5.3).** `scopesFor(p)` dùng `list + list`, toán tử này không hợp lệ trong Rules. Bộ kiểm tương đương cũ của tôi chỉ so chuỗi, không có bộ đánh giá nào, nên không bắt được lỗi.

**Cách kiểm mới.** Đã viết bộ thông dịch Rules độc lập (`security/lib/rules-eval.mjs`). Bộ này có ngắn mạch, đếm biểu thức, và báo `list + list` là lỗi như Emulator. Với bộ thông dịch, lỗi của 2353 tái hiện được, khớp QA:
- 5.994 lỗi `list + list`;
- 400 khác quyết định so với bản 2352;
- R01 u1/u7 bị chặn đọc `project_fin`;
- QLCT bị chặn giao việc;
- TC bị chặn đọc công trình (`tools/tai-hien-p1.mjs`).

**Sửa (nguồn `firestore.rules.tpl` và `tools/gen-rules.mjs`; đã sinh lại cả 4 bộ).**
- `scopesFor`: dùng `[true,'all'].concat(...)`.
- Tạo việc: 1 quy tắc. Kiểm chung trước (đăng nhập, là thành viên, active), sau đó dùng ba ngôi:
  - đơn từ → `formCreateOk` (có allocOk);
  - việc thường → chặn trường tiền, rồi ba ngôi tiếp: việc nội bộ → `task.assignInternal`, việc có công trình → `capP('task.assign')`.
- Đọc việc: kiểm thành viên trước, gộp hai nhánh `form.viewFin`.
- Truy cập trường an toàn:
  - đổi `.data.X` thành `.get('X', null)`;
  - thêm kiểm `is list` trước `hasAll` và `toSet`;
  - `prof()` và `capv()` không lỗi khi thiếu hồ sơ;
  - kiểm nhật ký quyền bằng `existsAfter`;
  - kiểm phiếu nhận bằng `exists`.
- Bảo vệ null, giữ nguyên quyết định: create thêm `request.resource != null`; update/delete thêm `resource != null`; mọi quy tắc thêm `request.auth != null`.
- Không bỏ điều kiện quyền nào. Không đổi đáp án của ca kiểm thử nào.

**Kết quả đối chiếu vi phân** (`npm run test:vi-phan`, cùng mô hình quyền, so với baseline 2352 mà QA đã cho đạt):

| Nội dung kiểm | Kết quả |
|---|---|
| 4/4 bộ Rules (chính, q1r, maint, chotso), 64.594 yêu cầu mỗi bộ | 0 khác quyết định, 0 lỗi kiểu, 0 vượt 1.000 |
| Lần chạy rộng hơn: 90.266 yêu cầu | 0 khác quyết định; 0 lỗi đánh giá ở bản mới (bản 2352 có 11.746 lỗi đánh giá trên các lượt set() bị từ chối) |
| Biểu thức lớn nhất đo được, tasks get | 964 → 586 |
| Biểu thức lớn nhất đo được, tasks set() | 416 → 327 |
| Biểu thức lớn nhất đo được, toàn bộ | 688 (projects update) |
| Đột biến độc lập | 8/8 bị phát hiện (bỏ thành viên, đổi nhánh ba ngôi, nới form.viewAll, bỏ phạm vi công trình, …) |

**Vi phân đã bắt một lỗi nới quyền do chính tôi tạo giữa chừng**, trước khi commit. Lúc đó tôi cho `extraUids` mặc định `[]`, khiến TC thêm được người vào công trình chưa có trường `extraUids`, trong khi bản 2352 chặn. Tôi đã sửa để giữ đúng quyết định cũ.

Ghi lại để anh quyết: bản 2352 đang chặn người giao việc thêm người vào những công trình chưa có trường `extraUids`. Có thể đây là hạn chế ngoài ý muốn. Tôi **không** tự nới.

**Cảnh báo còn mở.** Mô hình tĩnh kiểu xấu nhất (`rules-cost`, coi như không ngắn mạch) vẫn báo 2 cặp vượt 1.000:
- `project_costs/*/entries` create: 1.449;
- `chats` update: 1.161.

Bản 2352 cũng bị mô hình này báo vượt (tối đa 5.558) mà vẫn qua QA. Số đo có ngắn mạch cho 2 cặp này chỉ 106 và 267. **Cần Emulator xác nhận.**

## 2. Bản thử nghiệm B
Tôi đọc B như một đề xuất và không áp nguyên trạng. Đã dùng những ý sau của B:
- `TCH-CP-E3c`: `const db = ctx.firestore()` dùng chung cho 2 lệnh ghi fixture;
- quy tắc tạo việc dùng ba ngôi;
- concat.

`TCH-CP-W4` vẫn giữ kỳ vọng `QUYEN`.

Nguyên nhân `QUYEN_LOI_DANH_GIA` khi thêm budget: với `set()` lên tài liệu chưa có, Emulator đánh giá cả quy tắc update. Lúc đó `resource` là null, nên quy tắc update lỗi đánh giá. Cách sửa là bảo vệ null và truy cập trường an toàn như mục 1. Bộ vi phân mô phỏng đúng cách đánh giá create + update này; ở bản mới đo được 0 lỗi đánh giá.

## 3. E1 1.094 ca – bộ chạy (CHƯA chạy trên Emulator)
`qa-emulator/chay-e-2354.sh` / `.bat`:
- Nhóm tài chính (50 ca) chia 4 phiên Emulator riêng: 15 + 12 + 15 + 8 ca. Đã kiểm rằng 4 mẫu tên phủ đủ 50 ca, không trùng.
- Thứ tự các nhóm có thể đảo hoặc xáo.
- Mỗi cấu hình có SHA-256 và commit riêng (`cau-hinh-sha.tsv`).

`kiem-ket-qua.mjs` báo riêng 1.073 ca gốc và 21 ca mới. Các trường hợp sau đều tính là FAIL:
- thiếu TAP của một nhóm;
- một ca xuất hiện ở 2 nhóm;
- thiếu ca;
- bị ngắt;
- vượt 1.000 biểu thức;
- có lỗi đánh giá chưa giải thích. Danh sách miễn trừ đang rỗng.

Tự kiểm bộ chạy: 18/18.

## 4. Cổng bằng chứng và DR (mô phỏng)

| Nội dung | Kết quả |
|---|---|
| BẰNG CHỨNG (6 ca: mất 7 mục lưu trữ, mất 18 chứng từ, mất cả hai, mất 1 dòng, phục hồi độc lập, khóa/mở bảo trì) | 6/6 giả lập |
| Diễn tập hai lần vào đích trống, đối chiếu hai chiều | 3/3 |
| Full-DR | 22/22 |
| Mất tệp Drive (gồm MTD-06 mới) | 6/6 |
| Khóa (KH-03 mất máy giữ khóa, KH-07 mất cả khóa lẫn bản dự phòng) | 8/8 |

E3 ×2 trên Emulator (264 tài liệu / 9 tài khoản / 19 tệp / 40 vị trí ánh xạ): **CHƯA KIỂM THỬ**.

**Lỗi thật mới tìm thấy và đã sửa.** Tệp gốc Google không có định dạng xuất (Form, Apps Script, lối tắt) trước đây bị đánh dấu "đã sao lưu và xác minh" với 0 byte. Nay báo `KHONG_XUAT_DUOC` và không tính là đã sao lưu. Tệp Docs/Sheets gốc chỉ khôi phục được dưới dạng bản xuất Office, mất bình luận và lịch sử.

## 5. Vận hành miễn phí cho 7 người
**Ngân sách ghi thật khi khôi phục** (`khoi-phuc.mjs`, `restoreRun`):
- Trước mỗi lô, kích thước lô không vượt phần ngân sách còn lại (đã trừ lệnh cập nhật khóa và 1 lệnh để dành cho trạng thái tạm dừng).
- Sổ ngân sách đọc, ghi, xóa theo ngày hạn mức America/Los_Angeles, lưu bền qua các lần chạy.
- Đặt chỗ chống chạy song song; thêm khóa đích để chặn giữa các máy.
- Sổ tính cả: phần ứng dụng đã dùng trước sự cố (`--ghi-truoc-su-co`), khóa, tách tài chính (`tach-tai-chinh --so-ngan-sach`), đối soát, tài liệu hệ thống.
- Khi tiếp tục, đọc vị trí từ khóa đích, không đọc lại cả cây.
- Đối soát chạy theo lô và có vị trí bền qua nhiều ngày; dùng đếm tập hợp để phát hiện tài liệu thừa.
- **Đích giữ khóa, không mở lại cho tới khi ghi đủ và đối soát xong.**

Kiểm thử 9/9, gồm:
- hạn mức thấp;
- cạn giữa phiên;
- khởi động lại;
- đổi ngày (cả hai ngày đổi giờ 2027);
- phục hồi 6 ngày;
- sổ khớp với số lệnh ghi đo độc lập.

**Vá chuỗi** (`va-chuoi.mjs`, không nạp firebase-admin): dựng một bản toàn bộ dẫn xuất từ chuỗi bản sao cục bộ, **0 lượt đọc**, có tự đối chiếu.
- Ở quy mô 75.720 tài liệu: gộp 22 bản thành 1 trong 2,9 giây.
- Khôi phục mất 6 ngày hạn mức (N1–N4 mỗi ngày 18.000 ghi; N5 3.899 ghi + 45.000 đọc; N6 30.812 đọc). Đích đủ 75.720 tài liệu, 0 sai lệch.
- Kết quả này khớp mô hình dự báo (6 ngày).

**Dự báo** (`performance/du-bao-2354.md`):

| Thời điểm | Kết luận | Số chính (đọc TB / lớn nhất; khôi phục; RTO) |
|---|---|---|
| Hiện tại (14.631 tài liệu) | ĐẠT | 17.189 / 25.499 đọc; khôi phục 1 ngày |
| 1 năm (75.720) | CÓ ĐIỀU KIỆN (dùng vá chuỗi) | 20.440 / 33.000 đọc; RTO ≈ 6 ngày hạn mức + ~4 giờ thao tác tay |
| 3 năm / 5 năm | KHÔNG ĐẠT nếu không đóng băng | — |
| 3 năm / 5 năm, có đóng băng + gỡ khỏi Firestore | CÓ ĐIỀU KIỆN | Cần anh duyệt riêng |

Số liệu đầy đủ đọc/ghi/xóa/dung lượng/truyền ra/dự phòng nằm trong `performance/du-bao-2354.md`. **Không hứa 0 đồng:** chưa có số đo Console thật.

## Kết luận
- Sửa P1 đã qua kiểm ngữ nghĩa độc lập, nhưng **chưa qua Emulator**, nên chưa thể coi là đã hết P1.
- **Chưa đề nghị Staging.** Chỉ đề nghị sau khi QA chạy `CHAY-KIEM-THU-2354.sh emulator` và đạt E1 1.094/1.094 cùng các pha còn lại.
- Giữ NO-GO cho dữ liệu thật.
