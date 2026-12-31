> **GĐ 2.3.4.3 (31/12/2026): tài liệu này đã được thay thế bởi bộ tài liệu `docs/gd2343/` (01–18).** Khi có chỗ mâu thuẫn – đặc biệt: "quét cấu trúc" nay là **kiểm kê cây** (cha ảo, ≈ 2 lượt / tài liệu), trạng thái VERIFIED chỉ có sau kiểm kê theo đường dẫn phiên bản 3, kết quả xác minh kiểu cũ coi như CHƯA XÁC MINH, BAT mới đánh số 01–12, hạn mức kiểm lại 31/12/2026 – thì theo tài liệu mới.

# SAO LƯU – KHÔI PHỤC MIỄN PHÍ (GĐ 2.3.4.1)

> GĐ 2.3.4.1 sửa 3 lỗi P0 do kiểm thử độc lập GĐ 2.3.4 tìm thấy:
> - P0-01: bản gia tăng bỏ sót cập nhật đầu phiếu.
> - P0-02: bản toàn bộ chia phần mất `tasks/t1` khi có collection mới.
> - P0-03: dọn dẹp giữ phần rời rạc.
>
> Phần GĐ 2.3.4 bên dưới giữ làm lịch sử. Nhưng gia tăng theo trường thời gian nghiệp vụ, `--phan k/n` và `retention()` cũ **đã bỏ**.
> Trạng thái: **PASS MÔ PHỎNG**, gồm:
> - 46 phép thử P0 + 28 phép thử GĐ 2.3.4, chạy mã thật trên Firestore giả lập. Mỗi lỗi P0 có đối chứng: thư viện 2.3.4 trên cùng kịch bản tái hiện đúng lỗi.
> - 35/35 bước kịch bản đầu-cuối bằng các lệnh thật trên firebase-admin giả lập.
>
> **CHƯA KIỂM THỬ trên Firestore Emulator / Staging**: Claude không tải được Emulator, lỗi 403 storage.googleapis.com.

## A. Lệnh hằng ngày (máy công ty, Windows Task Scheduler / cron)

| Việc | Lệnh | Ghi chú |
|---|---|---|
| Bật theo dõi (1 lần khi triển khai) | `node bat-theo-doi.mjs --project <id> --bat --ghi [--xac-nhan-production]` | Sau khi web có `_u` + Rules `stamped()` đã lên. Ngay sau đó chạy chu kỳ toàn bộ mới. |
| Gia tăng | `node sao-luu.mjs --project <id> --kieu incr --ngan-sach-ngay 8000` | Chọn tài liệu theo `_u` > mốc bản trước − 60 s; collection gốc ≤ 200 tài liệu chép đủ; collection gốc lạ chép đủ + cảnh báo. Từ chối nếu cổng chưa bật, hoặc chuỗi dựa trên bản toàn bộ lập trước khi bật. |
| Chu kỳ toàn bộ (mỗi tuần) | `node sao-luu.mjs --project <id> --kieu full --ngan-sach 6000 --ngan-sach-ngay 8000` | Lần đầu lập KẾ HOẠCH CỐ ĐỊNH; mỗi lần chạy đọc tiếp tới hết ngân sách. Mã 7 = tạm dừng, chưa hoàn tất. Mất điện / mạng / hết giờ → chạy lại cùng lệnh, tiếp tục từ phần cuối đã xong. |
| Trạng thái | `node sao-luu.mjs --project <id> --trang-thai` | Không đọc Firestore. |
| Dọn dẹp (chạy thử) | `node don-dep-sao-luu.mjs --project <id>` | Báo cáo giữ / xóa + lý do, dung lượng, phụ thuộc, điểm còn lại. 0 lượt đọc. |
| Dọn dẹp (xóa thật) | `SAO_LUU_NGUOI=<tên> node don-dep-sao-luu.mjs --project <id> --xac-nhan-xoa <12 ký tự mã kế hoạch>` | Người có tên trong `cau-hinh-don-dep.json`. Mã sai / kho đã đổi → từ chối. Kế hoạch làm gãy chuỗi → tự hủy (mã 9). |
| Khôi phục (Staging / Emulator) | `node khoi-phuc.mjs --project <staging> --che-do A --khac-project [--ghi]` | Mặc định chạy thử. Từ chối production. |
| Đối soát nghiệp vụ | `node doi-soat-sau-khoi-phuc.mjs --dich <staging> --nguon <nguồn độc lập>` | Chỉ đọc. Không tự sửa sai lệch. |
| Ghi kết quả diễn tập | `node sao-luu.mjs --project <prod> --ghi-dien-tap khoi-phuc-*.json` | Để màn "Sao lưu và khôi phục" theo dõi hạn diễn tập. |

## B. Chu kỳ toàn bộ (P0-02)

1. **Kế hoạch cố định** `ke-hoach.json` gồm:
   - mã chu kỳ, mốc máy chủ, schema, project;
   - danh sách đơn vị (collection gốc + nhóm collection con) **sắp xếp 1 lần**;
   - ước tính số tài liệu, số phần dự kiến;
   - SHA-256 kế hoạch.

   Kế hoạch bị sửa → dừng (`ke-hoach-bi-sua`).
2. **Phần**: `phan-NNNN.jsonl[.enc]` cộng tệp mô tả `phan-NNNN.json`.
   - Tệp mô tả gồm: mã chu kỳ, SHA kế hoạch, chỉ số, đơn vị, con trỏ đầu / cuối, số tài liệu, SHA-256 và dấu "het" ở phần cuối của đơn vị.
   - Ghi dữ liệu trước, mô tả sau. Phần có dữ liệu mà chưa có mô tả = dở dang → bị bỏ và làm lại.
3. **Phân trang con trỏ** theo `__name__`: 500 tài liệu / lần truy vấn, 5.000 / phần. Không gọi `listCollections` theo từng tài liệu. Collection 20.000 tài liệu tốn 20.118 lượt đọc (QA 2.3.4: 40.001).
4. **Ngân sách đọc**: dừng trước khi vượt (mã 7). Sổ `so-luot-doc.json` tính theo **ngày hạn mức** (0 giờ giờ Thái Bình Dương).
5. **Bắt kịp**: đọc xong mọi phần thì thu mọi tài liệu có `_u` > mốc kế hoạch − 60 s (sửa, tạo, nhật ký xóa), cộng collection gốc mới xuất hiện trong lúc chạy (chép đủ).
   - Mốc khôi phục của chu kỳ = mốc bắt kịp.
   - Tài liệu trong phần có nhật ký xóa mới hơn bị loại.
6. **Xác minh** rồi mới ghi `manifest.json` (dấu hoàn tất). Kiểm:
   - phần liên tục, không trùng;
   - cùng chu kỳ / kế hoạch;
   - con trỏ nối tiếp;
   - đủ đơn vị;
   - SHA từng tệp;
   - giải mã + số tài liệu;
   - không trùng tài liệu giữa các phần;
   - bắt kịp xong.

   `lastFullAt` chỉ cập nhật sau bước này.
7. Gia tăng của chuỗi cũ **vẫn chạy** trong lúc chu kỳ dở dang. Chu kỳ xong thì gia tăng mới nối vào chu kỳ (`prev`).

## C. Dọn dẹp theo điểm khôi phục (P0-03)

- **Điểm khôi phục** = một bản cộng mọi bản nó phụ thuộc:
  - chu kỳ nền + chuỗi gia tăng;
  - nhật ký xóa nằm trong các bản đó;
  - kế hoạch, phần, bắt kịp, manifest, SHA, Rules / indexes kèm theo.

  Chỉ xóa nguyên thư mục bản.
- **Chính sách**: điểm mới nhất của mỗi ngày (7 ngày), mỗi tuần (4 tuần), mỗi tháng (3 tháng), theo giờ Việt Nam. Giữ toàn bộ phụ thuộc của mọi điểm được chọn.
- **Không bao giờ xóa**:
  - điểm mới nhất;
  - chu kỳ đang chạy;
  - chu kỳ chưa xác minh / định dạng cũ;
  - bản hỏng hoặc không xác định được phụ thuộc;
  - bản không khôi phục được (giữ để tra cứu);
  - thư mục có tệp `GIU`.
- **Kiểm an toàn**: sau khi bỏ các bản sẽ xóa, mọi điểm được chọn phải dựng lại được đúng chuỗi. Sai thì tự hủy.

## D. Khung giờ sao lưu (giờ Việt Nam)

- Ngày hạn mức Firestore đặt lại lúc 0 giờ giờ Thái Bình Dương:
  - 15:00 giờ Việt Nam (mùa đông Mỹ, PST);
  - 14:00 giờ Việt Nam (mùa hè Mỹ, PDT).
- Ban đêm **không** có thêm hạn mức. Một ngày hạn mức gồm chiều hôm trước + sáng hôm sau của giờ làm việc.
- **Đề xuất**: chạy **12:00–13:00** (nghỉ trưa, ngay trước khi đặt lại):
  - Gia tăng trước (ưu tiên).
  - Phần chu kỳ chạy sau với ngân sách còn lại của sổ ngày, mặc định ≤ 8.000 / ngày tổng cho sao lưu.
- Lý do chọn khung này:
  - Nếu sao lưu làm cạn hạn mức thì chỉ ảnh hưởng ~1–2 giờ trước khi đặt lại, thay vì cả ngày.
  - Phần lớn mức dùng trong ngày hạn mức đã diễn ra.
- Không chia bình quân chu kỳ toàn bộ cho 7 ngày. Mỗi ngày có phần chu kỳ là một "ngày sao lưu" riêng trong dự báo (T03, T05, T07).

## E. Máy công ty – kế hoạch vận hành

1. **Lịch** (Task Scheduler):
   - 12:05 gia tăng;
   - 12:20 phần chu kỳ (chỉ từ thứ Hai tới khi xong);
   - Chủ nhật dọn dẹp **chạy thử** + gửi báo cáo cho BGĐ duyệt;
   - mỗi tháng diễn tập khôi phục vào Emulator / Staging.
2. **Kiểm toàn vẹn ngay** sau mỗi lần chạy:
   - gia tăng: SHA-256 + manifest;
   - chu kỳ: xác minh trước khi hoàn tất.

   `trang-thai.json` và `system/sao_luu` hiện trên màn hình.
3. **Mã hóa**: `SAO_LUU_KHOA` (AES-256-GCM, scrypt). Cụm mật khẩu do chủ doanh nghiệp giữ:
   - in giấy, cất két;
   - **không** lưu cùng bản sao, không gửi qua chat.
4. **Bản độc lập** (3-2-1):
   - bản chính trên ổ máy công ty;
   - bản 2: OneDrive / SharePoint công ty (chỉ tệp đã mã hóa, xem F);
   - bản 3: 2 ổ USB luân phiên hằng tuần, cất ngoài văn phòng.
5. **Máy công ty hỏng**:
   - Máy mới: cài Node 20 LTS, `git clone`, `npm ci`, `gcloud auth application-default login` bằng tài khoản chủ.
   - Chép thư mục `sao-luu/` từ OneDrive hoặc USB.
   - Chạy `node khoi-phuc.mjs --che-do A … ` chạy thử để kiểm chuỗi.
   - Chạy `node sao-luu.mjs --trang-thai`.
   - Tiếp tục lịch. Chu kỳ dở trên máy hỏng (nếu không chép được) được lập lại từ đầu; gia tăng vẫn nối vào chu kỳ hoàn tất gần nhất.

## F. Đánh giá Microsoft 365 / OneDrive / SharePoint (CHƯA kết nối, chưa ghi dữ liệu thật)

| Tiêu chí | Đánh giá |
|---|---|
| Chi phí | Không phát sinh nếu công ty đã có gói Microsoft 365 Business (OneDrive 1 TB / người). Không mua thêm. |
| Cách dùng | Client đồng bộ OneDrive trên máy công ty đồng bộ thư mục `sao-luu/`. Không cần mã API, không cấp quyền mới cho Firebase. |
| An toàn | Chỉ đồng bộ tệp đã mã hóa (`*.enc`, manifest không chứa dữ liệu). Thư mục thuộc tài khoản CÔNG TY, không phải cá nhân. Không chia sẻ liên kết. |
| Phục hồi | Lịch sử phiên bản + "Khôi phục OneDrive" 30 ngày giúp chống mã độc tống tiền / xóa nhầm. |
| Rủi ro | Đồng bộ nhiều tệp nhỏ chậm; đường dẫn dài (> 400 ký tự); xung đột khi 2 máy cùng ghi (chỉ 1 máy ghi); tài khoản bị khóa / hết hạn gói. |
| Kết luận | Phù hợp làm **bản thứ 2 ngoài máy**. Không thay USB ngoại tuyến. Bật ở GĐ 2.3.5 sau khi chủ doanh nghiệp xác nhận tài khoản công ty. |

---

# [LỊCH SỬ] SAO LƯU – KHÔI PHỤC MIỄN PHÍ (GĐ 2.3.4)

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

## GĐ 2.3.4.2

Ghim GIU giữ đủ phụ thuộc + kế hoạch bị chặn khi có lỗi; quét cấu trúc + 6 trạng thái chu kỳ; bắt kịp có ngân sách, tiếp tục được; bộ BAT Windows. Chi tiết: `BACKUP-RESTORE-REPORT.md`, `WINDOWS-BACKUP-GUIDE.md`.
