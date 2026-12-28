# SAO LƯU – KHÔI PHỤC MIỄN PHÍ (GĐ 2.3.4)

> Thay bản GĐ 2.3.3. Lỗi P0 của 2.3.3 (kiểm thử độc lập, `backup4.log`): kịch bản 200 vật tư làm `items/a0001` đã xóa **xuất hiện lại** ở cả CSDL cũ và CSDL trống (200 thay vì 199) mà script vẫn báo mã 0. Nguyên nhân: bản gia tăng không theo dõi tài liệu bị xóa; khôi phục so phiên bản bằng trường thời gian do **máy khách** ghi (`updatedAt`), không có mốc máy chủ; kiểm tra sau khôi phục chỉ đếm, không đối soát từng tài liệu; `sao-luu.mjs` dùng biến `PHAN` trước khi khai báo; đường dẫn Rules sai trong `sao-luu-emulator.sh`.
>
> Trạng thái kiểm thử: **PASS MÔ PHỎNG** (28/28 phép thử thư viện + 26/26 kiểm tra kịch bản 200 vật tư chạy bằng các LỆNH THẬT trên firebase-admin giả lập). **CHƯA KIỂM THỬ trên Firestore Emulator** (môi trường Claude không tải được Emulator – lỗi 403). Chạy `staging/scripts/sao-luu-emulator.sh` (Linux/macOS) hoặc `sao-luu-emulator.bat` (Windows) để có PASS EMULATOR.

## 1. Nguyên lý mới

| Vấn đề 2.3.3 | Cách làm 2.3.4 |
|---|---|
| Không biết tài liệu nào đã bị xóa | **Nhật ký xóa** `_xoa/{đường dẫn, '/'→'~'}`: `path, col, by, deletedAt (giờ máy chủ), ver (tăng mỗi lần xóa)`. Rules **bắt buộc** mọi lệnh xóa của máy khách ghi nhật ký trong **cùng lô**; nhật ký chỉ hợp lệ khi tài liệu tồn tại trước lô và không còn sau lô (không tạo được nhật ký giả để che dữ liệu); máy khách không đọc / sửa / xóa được nhật ký. Quản trị xóa bằng `xoa-quan-tri.mjs` (cũng ghi nhật ký). |
| So phiên bản bằng trường do máy khách ghi | Mỗi tài liệu sao lưu kèm `updateTime` / `createTime` do **máy chủ** cấp (Admin SDK). |
| Không có mốc thời điểm chuẩn | `markStart` / `markEnd` = `readTime` máy chủ lúc bắt đầu / kết thúc. Trạng thái khôi phục = trạng thái **tại markStart của bản cuối chuỗi**. |
| Bản gia tăng sót tài liệu bị xóa ở collection nhỏ | Collection không có trường mốc thời gian và ≤ 3.000 tài liệu → **chép đủ** mỗi lần gia tăng (`chepDu`) → tài liệu không còn = đã xóa (kể cả xóa không nhật ký, có ghi chú khoảng thời gian). |
| Xóa trong lúc đang sao lưu | Nhật ký xóa đọc **sau cùng** → mọi tài liệu bị xóa sau mốc, trước khi được đọc đều có nhật ký trong chính bản đó → nhận diện "xóa trong lúc sao lưu" → **xung đột**, không tự quyết. |
| Một tệp duy nhất, kiểm thiếu | Chia tệp `data-0001.jsonl[.enc]…` (≤ 5.000 tài liệu / tệp), SHA-256 từng tệp + số tài liệu từng tệp, dấu hoàn tất ghi **sau cùng**. |
| ID theo phút → trùng | ID = `YYYYMMDD-HHmmss-<loại>[-phan]-<6 hex ngẫu nhiên>`; trùng → từ chối ghi đè, từ chối chuỗi. |
| Thiếu liên kết chuỗi | Bản gia tăng có `prev` = bản liền trước; thiếu bản / đảo thứ tự / thiếu phần → **từ chối** (`thieu-lien-ket`, `thieu-phan`). |
| Script báo 0 dù khôi phục sai | **Đối soát sau khôi phục theo từng đường dẫn + nội dung** (JSON giữ kiểu Firestore). Sai bất kỳ tài liệu nào → mã 6. Kịch bản 200 vật tư kiểm độc lập bằng Admin, sai → mã 1. |

## 2. Manifest (mỗi bản)

`id` (duy nhất), `version` (`sao-luu-v2`), `schema` (`arcotek-giaoviec-2.3.4`), `project`, `kind` (`full`/`incr`), `phan` (k/n nếu chia phần), `startedAt`, `endedAt`, `markStart`, `markEnd` (mốc máy chủ, nano giây), `prev` (bản liền trước – bắt buộc với gia tăng), `since`, `commit` (mã ứng dụng), `collections`, `chepDu`, `chiBanToanBo`, `counts`, `docs`, `reads` (lượt đọc của lần sao lưu – đưa vào dự báo hạn mức), `encrypted`, `encryption` (thuật toán – **không** có khóa, không có dấu vân tay khóa), `parts` [{name, docs, sha256}], `sha256` (mọi tệp, kể cả Rules / indexes kèm theo), `complete: true` (ghi sau cùng).

Khóa giải mã: biến môi trường `SAO_LUU_KHOA` (cụm mật khẩu do chủ doanh nghiệp giữ). **Không** có trong mã nguồn, cấu hình công khai, manifest, nhật ký hay ZIP (phép thử C11 kiểm: khóa không xuất hiện trong manifest và tệp dữ liệu).

## 3. Hai chế độ khôi phục (`khoi-phuc.mjs --che-do A|B`, mặc định CHẠY THỬ)

**A – Đúng thời điểm vào CSDL TRỐNG.** Dựng lại chính xác trạng thái tại mốc bản cuối chuỗi: tài liệu có phiên bản ≤ mốc → ghi; tạo sau mốc → không có; xóa (có nhật ký) trước mốc → không có. CSDL đích có tài liệu ngoài kế hoạch → từ chối (mã 3); chỉ cho phép "tiếp tục" lần khôi phục dở của **chính kế hoạch đó** (khôi phục lại nhiều lần cho cùng kết quả).

**B – Bổ sung vào CSDL ĐANG CHẠY.** Không xóa gì; không ghi đè tài liệu đổi sau mốc (`updateTime` / `createTime` hiện tại > mốc → giữ); không hồi sinh tài liệu đã xóa hợp lệ sau phiên bản sao lưu (có nhật ký xóa); không bao giờ ghi đè dữ liệu tài chính / chứng từ đã khóa đang tồn tại (`opening_balance`, `chot_so`, bút toán, phiếu kho, phiếu nhận, lũy kế, nhật ký phân quyền) – kể cả khi có phê duyệt.

**Thiếu căn cứ → XUNG ĐỘT, CHẶN GHI (mã 5).** Lý do: `sua-trong-luc-sao-luu`, `tao-lai-trong-luc-sao-luu`, `xoa-trong-luc-sao-luu`, `mat-khong-co-nhat-ky-xoa`, `khac-ban-sao-luu-nhung-khong-moi-hon-moc`. Xuất `xung-dot-<project>-<chế độ>-<giờ>.json` + `.csv` (đường dẫn, lý do, mọi phiên bản có trong các bản sao lưu). Muốn ghi phải lập **tệp phê duyệt** chỉ rõ từng đường dẫn: `{"<path>": {"quyetDinh": "ghi-ban", "ban": "<id bản>", "updateTime": "<ISO>"}}` hoặc `giu-hien-tai` / `bo-qua`. Hệ thống **không tự chọn phiên bản**.

## 4. Kịch bản bắt buộc 200 vật tư (`kich-ban-200.mjs`)

| Bước | Kiểm (độc lập với thư viện, đọc thẳng CSDL) | Mô phỏng (lệnh thật) |
|---|---|---|
| Mẫu 200 vật tư + việc + phiếu nhận + bút toán + đợt chốt / số dư đã ký | 200 vật tư | ĐẠT |
| Sao lưu toàn bộ (kèm Rules – đường dẫn đúng) | mã 0 | ĐẠT |
| Sửa t1 (giờ máy khách lệch +1 ngày), tạo tnew, xóa a0001 bằng `xoa-quan-tri` | mã 0 | ĐẠT |
| Sao lưu gia tăng; sửa t1 lần nữa ("Sau backup 2") | mã 0 | ĐẠT |
| B vào CSDL cũ (chạy thử, rồi ghi) | **199 vật tư, a0001 không có, tnew giữ, t1 = "Sau backup 2"**, tài chính khóa không đổi | ĐẠT |
| A vào project trống | **199 vật tư, a0001 không có, tnew có, t1 = "sửa sau mốc"** (phiên bản tại mốc), tài chính khóa khớp bản gốc, không trùng dòng phiếu / bút toán, Timestamp giữ nano giây | ĐẠT |
| Khôi phục lại A và B lần 2 | không đổi | ĐẠT |
| Mất a0003 không có nhật ký xóa → B | mã 5, **không tự ghi lại** | ĐẠT |
| Sai khóa | mã 3 | ĐẠT |

Kết quả mô phỏng: **26/26 ĐẠT**, mã thoát 0. Bất kỳ kiểm tra sai → mã 1 (đối chứng S200-X: cố ý ghi lại a0001 sau khôi phục → phát hiện "thừa", mã 6).

## 5. Bộ thử toàn vẹn chuỗi (`sao-luu-tests.mjs`, 28/28 PASS MÔ PHỎNG)

S200-B, S200-A, S200-L (chia 6 tệp + mã hóa), S200-X (đối chứng), S200-R (khôi phục nhiều lần); D1 xóa không nhật ký (collection chép đủ), D2 mất dữ liệu sau sao lưu → xung đột → phê duyệt → ghi lại, D3 xóa hợp lệ sau sao lưu → không hồi sinh, D4 xóa rồi tạo lại cùng ID, D5 xóa – tạo lại – xóa lần 2 (ver = 2), D6 sửa trong lúc sao lưu → xung đột, D7 tạo trong lúc sao lưu → loại khỏi trạng thái tại mốc, D8 xóa trong lúc sao lưu → xung đột, D9 **giới hạn đã biết** (xem §7); C1 chuỗi toàn bộ → gia tăng → gia tăng (trường số + Timestamp), C2 thiếu bản / sai thứ tự, C3 thiếu tệp phần / sửa 1 bit / sai khóa / thiếu khóa, C4 bản dở dang / manifest thiếu trường, C5 hai bản cùng giây (ID khác) + ép trùng ID, C6 gián đoạn khi khôi phục → chạy lại tiếp tục, C7 bản toàn bộ chia 3 phần xen kẽ gia tăng + thiếu phần, C8 A vào CSDL không trống, C9 mặc định chạy thử, C10 giữ kiểu Firestore, C11 manifest đủ trường + không lộ khóa, C12 không ghi đè số dư đã khóa sửa sau mốc, C13 giữ bản 7 ngày / 4 tuần / 3 tháng, C14 lượt đọc sao lưu ghi vào manifest.

## 6. Phương án miễn phí trên MÁY CÔNG TY (đề xuất – chưa triển khai)

1. Máy Windows luôn bật giờ đêm, cài Node 18+, đăng nhập `gcloud auth application-default login` bằng tài khoản quản trị (ADC – không có tệp khóa).
2. Task Scheduler (giờ Việt Nam, **sau** 15:00 – thời điểm đặt lại hạn mức ≈ 0 giờ Thái Bình Dương, để không dồn vào cùng ngày hạn mức với giờ làm việc cao điểm):
   - Hằng ngày 21:00: `node sao-luu.mjs --project arcotek-giaoviec --kieu incr --thu-muc D:\SaoLuu --don-dep` rồi `node lam-moi-danh-muc.mjs --project arcotek-giaoviec --kieu incr --ghi`.
   - Chủ nhật 21:30: `--kieu full` (hoặc `--phan k/n` các đêm liên tiếp nếu dữ liệu lớn – xem RESOURCE-BUDGET) + `lam-moi-danh-muc --kieu full --ghi`.
   - Mỗi tháng (ngày 1): **diễn tập khôi phục** chế độ A vào project Staging / Emulator: `khoi-phuc.mjs --che-do A --khac-project --ghi` → mã phải 0; lưu báo cáo `khoi-phuc-*.json` vào nhật ký vận hành.
3. Mã hóa: đặt `SAO_LUU_KHOA` trong biến môi trường của tác vụ (không ghi vào tệp lệnh); bản sao chép thêm ra ổ cứng rời / Google Drive cá nhân của chủ doanh nghiệp (tệp đã mã hóa).
4. Lượt đọc sao lưu **được tính** trong dự báo hạn mức (khoản 20, 21, 22 – PERFORMANCE-REPORT).
5. Index miễn phí cần tạo trước khi chạy gia tăng trên Firestore thật (collection group, một trường): `messages.t`, `lines.at`, `entries.at` (phạm vi collection group). Emulator không cần.

## 7. Giới hạn đã biết (báo cáo trung thực)

- Collection CÓ trường mốc thời gian (`items`, `tasks`, …): xóa **tay trên Console** (không nhật ký) giữa hai bản sẽ **không** thấy ở bản gia tăng; chỉ bản **toàn bộ** kế tiếp phát hiện (ghi chú `xoa-khong-nhat-ky` có khoảng thời gian; `khoi-phuc --tu-ban-dau` để đối soát lịch sử). Máy khách không xóa được vật tư (Rules), mọi lệnh xóa của máy khách phải có nhật ký → rủi ro chỉ đến từ quản trị. **Quy định vận hành: không xóa tay trên Console; dùng `xoa-quan-tri.mjs`.**
- Bản gia tăng dựa vào trường thời gian do ứng dụng ghi (`updatedAt`, `at`, `t`…) để **chọn** tài liệu đã đổi (so phiên bản luôn dùng giờ máy chủ). Thay đổi không cập nhật trường đó (vd giao diện cũ Q1) chỉ có ở bản toàn bộ kế tiếp; khoảng lùi 10 phút cho lệch giờ máy.
- Collection lớn (> 3.000) không có trường mốc: chỉ ở bản toàn bộ (`chiBanToanBo` trong manifest).
- Chưa chạy trên Emulator / Firestore thật (môi trường Claude bị chặn tải Emulator).
