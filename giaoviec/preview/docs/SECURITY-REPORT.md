> **GĐ 2.3.4.3 (31/12/2026): tài liệu này đã được thay thế bởi bộ tài liệu `docs/gd2343/` (01–18).** Khi có chỗ mâu thuẫn – đặc biệt: "quét cấu trúc" nay là **kiểm kê cây** (cha ảo, ≈ 2 lượt / tài liệu), trạng thái VERIFIED chỉ có sau kiểm kê theo đường dẫn phiên bản 3, kết quả xác minh kiểu cũ coi như CHƯA XÁC MINH, BAT mới đánh số 01–12, hạn mức kiểm lại 31/12/2026 – thì theo tài liệu mới.

# Báo cáo bảo mật – GĐ 2.3.4.2

## 1. Không thay đổi Rules, không nới lỏng quyền

- `firestore.rules`, `.maint`, `.chotso`, `.q1r` và `firestore.rules.tpl` **không đổi** trong GĐ này. Không có ca kiểm thử nào bị sửa kỳ vọng để đạt.
- Thay đổi trong `security/` chỉ là hạ tầng chạy kiểm thử:
  - Phép thử đọc `FIRESTORE_EMULATOR_HOST` qua `lib/emu-host.mjs`, không cố định cổng 8080. SDK, bộ chạy và công cụ độ phủ dùng cùng một biến.
  - `nhom-lib.mjs`: ca nặng N015 / N020 / N030 / N050 / N100 chạy mỗi ca một phiên riêng. Kết quả chức năng (TAP, SHA-256, mã thoát, JSON) **được lưu trước**. Độ phủ xuất trong **tiến trình riêng** (`tools/lay-do-phu.mjs`).
  - Báo cáo độ phủ phải trùng **nội dung và SHA-256 Rules** của bộ.
  - Phán quyết tách riêng: PASS FUNCTIONAL / FAIL FUNCTIONAL / PASS COVERAGE / MISSING COVERAGE / RUNNER ERROR / NOT TESTED.
- Kiểm ngoại tuyến cách chia nhóm (`tools/kiem-tra-nhom.mjs`): **1.044 ca, 26 nhóm, mỗi ca đúng 1 nhóm**. chinh-n7 cũ (87 ca, bị kill mã 137) nay được tách.

## 2. Kết quả kiểm thử quyền

| Bộ | Kết quả | Môi trường |
|---|---|---|
| 1.044 ca Rules (22 nhóm cũ → 26 nhóm mới) | **Chưa chạy lại trong GĐ này** – Emulator không tải được. Mốc hồi quy: QA 2.3.4.1 chạy **1.044/1.044 đạt** (runner ghi 957 vì mất JSON chinh-n7; split7 chạy lại 87 ca đạt) | Emulator (QA) |
| M1–M4 ×10, M4 trình duyệt | Mốc QA: 10/10, M4 đạt. **Chưa chạy lại** | Emulator (QA) |
| Mô phỏng Rules trên bản xem trước (rules_matrix, H01–H03 `_u` bắt buộc) | Đạt (xem TEST-CHECKLIST) | PASS MÔ PHỎNG |

Gói `ARCOTEK-GD2.3.4.2-security-tests.zip` chạy được ngay: `npm ci && node tools/run-suites.mjs`. Chế độ mỗi nhóm khởi động 1 Emulator riêng.

## 3. Bảo mật sao lưu, khôi phục, dọn dẹp

| Kiểm soát | Trạng thái |
|---|---|
| Không lưu khóa riêng Firebase hoặc mật khẩu mã hóa trong mã nguồn, ZIP, nhật ký | Đúng. BAT đọc khóa từ tệp DPAPI chỉ trong tiến trình. Kiểm tra môi trường báo lỗi nếu tệp khóa tài khoản dịch vụ nằm trong thư mục mã nguồn. Đã quét ZIP (mục 5) |
| Người dùng thường không khôi phục được CSDL | Đúng. Script chạy trên máy công ty bằng tài khoản dịch vụ. `khoi-phuc.mjs` từ chối project production |
| Xóa bản sao | Chỉ người có tên trong `cau-hinh-don-dep.json` (`SAO_LUU_NGUOI`), cần mã xác nhận đúng kế hoạch. Chạy thử là mặc định |
| Dọn dữ liệu diễn tập | Chỉ Emulator và project `demo-*`. Mặc định đếm, không xóa |
| Chữ ký số dư đầu kỳ | Diễn tập ký qua SDK máy khách: Thủ kho → Kế toán → BGĐ, 3 người, đúng hồ sơ. Không có chữ ký tạo bằng Admin |
| Mở lại sau chốt sổ (R9) | Chỉ khi R0–R5 đều đạt. Ngược lại giữ khóa và chứng minh khóa |
| Không tự sửa sai lệch tài chính | Đối soát chỉ đọc, chỉ báo cáo |

## 4. Rủi ro còn lại

- **P1:** Rules cho `meta/setup` và `chats/*/state` chỉ có trên Console, chưa có bản trong Git. Phải chép nguyên văn khi ghép Staging.
- **P1:** `setLive` (trạng thái đang gõ) ghi không qua lớp `_u`. Đúng là dữ liệu tạm, đã loại khỏi sao lưu có chủ đích, nhưng phải xác nhận Rules thật cho phép như vậy.
- **P2:** Tệp DPAPI gắn với tài khoản Windows. Nếu mất cả máy lẫn cụm mật khẩu, bản mã hóa không mở được (xem `WINDOWS-BACKUP-GUIDE.md` §5–6).

## 5. Quét bí mật trong gói bàn giao

Lệnh quét (`build2342.sh`) tìm `private_key`, `BEGIN PRIVATE KEY`, `client_secret`, `AIza…`, `ya29.`, cụm `SAO_LUU_KHOA=` có giá trị thật trong 5 ZIP. Kết quả ghi trong `KIEM-TRA-THU-MUC-SACH.txt`. Chỉ có giá trị giả `khoa-thu-gia-lap`, `apiKey:"preview"`, `FIREBASE_API_KEY: 'k'`.


---

# PHỤ LỤC – nội dung các giai đoạn trước (giữ nguyên)

# SECURITY-REPORT – Báo cáo bảo mật (giai đoạn 2.3)

> **Trạng thái hiện hành: GĐ 2.3.3 – NO-GO.** Kết luận, kết quả kiểm thử và rủi ro hiện hành nằm ở **GD2.3.3-BAO-CAO.md**. Các mục gắn nhãn **[LỊCH SỬ …]** chỉ để đối chiếu, **không còn hiệu lực** nếu mâu thuẫn với bản 2.3.3.

## GĐ 2.3.1 – cập nhật
- Lỗi vượt 1.000 biểu thức ở nhận hàng (15 dòng) → thiết kế lại theo dòng, giữ đủ kiểm soát (RECEIPT-ARCHITECTURE).
- Q1-R không còn nới quyền đọc; thêm chế độ bảo trì.
- `task.assignInternal`: việc nội bộ chỉ BGĐ / Quản lý được cấp; CHT chỉ giao trong công trình mình.
- Tìm kiếm phía máy chủ luôn kèm điều kiện phạm vi khớp Rules (ca S01–S04).
- Apps Script thử nghiệm: thêm tải file lớn theo phần (phiên gắn đúng thư mục đã kiểm quyền), email chỉ tới thành viên còn hoạt động, hàm kiểm quyền chia sẻ Drive; tự kiểm giả lập 14/14 – chưa chạy trên Google thật.
- Bộ chạy kiểm thử không còn che mã lỗi; tự kiểm 6/6 tình huống (lỗi, bỏ qua, ngắt, quá giờ, thiếu tệp, Emulator chưa chạy).

## [LỊCH SỬ 2.3 – xem 2.3.1] GĐ 2.3 – cập nhật
| Mục | Trạng thái |
|---|---|
| Lỗi Emulator của bản 2.2 (R09 toán tử `? :`, vượt 1.000 biểu thức, R11) | Sửa bằng RC2 (người rà soát chạy Emulator 362/362 + 3/3); đã tích hợp nguyên trạng |
| Kế toán xem đơn nghỉ phép / mọi đơn | Sửa (QĐ 2) – mô phỏng G01, G02 đạt; Emulator R12, X01–X03 **chưa chạy** |
| CHT có toàn quyền PM | Sửa (QĐ 4) – mô phỏng G03 đạt; Emulator W33, X18, X19 chưa chạy |
| Quản trị hệ thống cấp `kho.op` / hồ sơ Thủ kho | Chặn (QĐ 5) – mô phỏng G04 đạt; Emulator X04 chưa chạy |
| Người tạo đơn tự ghi bút toán / sai số tiền sau duyệt | Chặn (FW-2) – mô phỏng G09 đạt; Emulator X08–X10 chưa chạy |
| Apps Script không kiểm phạm vi (S-05) | **Bản thử nghiệm** `staging/apps-script` đã viết: xác thực token, đọc bằng token người dùng để Rules quyết định, kiểm `proj.edit` / `fin.docs.*` theo PermModel sinh từ một nguồn, file không chia sẻ công khai, nhật ký; tự kiểm giả lập 10/10. **Chưa triển khai, chưa kiểm trên Google thật**; bản đang chạy chưa đổi |
| Rules quay lui Q1-R | Đã sinh từ cùng mẫu; giữ chặn tài chính; **chưa chạy Emulator** |
| Rủi ro mới | Q1-R cho QLCT đọc toàn bộ `tasks` như hiện trạng (cần BGĐ chấp nhận); đơn mua > 15 dòng không có sổ theo dõi; giới hạn 20 truy cập tài liệu / giao dịch nếu phân bổ trải nhiều công trình và người ghi không phải người duyệt |


> Trạng thái chung: **NO-GO cho production** cho tới khi hoàn tất các mục "Bắt buộc trước triển khai" (mục 4).
> Mọi kết quả kiểm thử dưới đây là **mô phỏng**; chưa có kết quả Emulator / Staging.

## 1. Mô hình đe dọa (tóm tắt)
| Tác nhân | Mục tiêu | Kênh tấn công |
|---|---|---|
| Nhân viên tò mò | Xem giá trị HĐ, giá nhập, lợi nhuận | Mở DevTools, gọi thẳng Firestore bằng SDK với token của mình |
| Quản trị kỹ thuật | Tự cấp hoặc cấp cho người quen quyền tài chính; tạo tài khoản BGĐ | Sửa `users`, tạo user mới |
| Người duyệt | Tự duyệt đề nghị của mình; sửa đơn sau khi duyệt | Gọi thẳng `updateDoc` |
| Người có quyền kho | Sửa giá trị lịch sử, ghi chi phí giả cho công trình | Ghi `stock_move_costs`, `project_costs` |
| Người cũ bị khóa | Tiếp tục đọc dữ liệu bằng phiên đăng nhập cũ | Token còn hạn |
| Người ngoài có link file | Mở tài liệu tài chính trên Drive | Link chia sẻ công khai |

## 2. Kết quả theo hạng mục

| Mã | Hạng mục | Mức | Hiện trạng 2.2 | Bằng chứng | Trạng thái |
|---|---|---|---|---|---|
| S-01 | **Lộ giá nhập trên hệ thống đang chạy**: `items.price`, `stock_moves.items[].price` đọc được với mọi tài khoản | **Nghiêm trọng** (production) | 2.2 chuyển giá sang `item_costs` / `stock_move_costs`; cấm trường giá trong `items` / `stock_moves` | R05, R06, W29 (mô phỏng) | Đã thiết kế + cài trên `ui-v2`; **production vẫn đang lộ** cho tới khi migration |
| S-02 | **Manager đọc mọi đơn từ** (kể cả số tiền thanh toán) trên hệ thống đang chạy | Cao (production) | Chỉ BGĐ (`form.viewAll`) và Kế toán (đề xuất) đọc mọi đơn | R11, R12 | Thiết kế xong; production chưa đổi |
| S-03 | Leo thang quyền: quản trị kỹ thuật tạo tài khoản hồ sơ BGĐ (lỗ hổng trong bản nháp 2.1) | **Nghiêm trọng** | Cần `sys.grantFin`; nhật ký bắt buộc | W07 | Đã sửa trong bản nháp |
| S-04 | Tự cấp quyền / sửa quyền không để lại dấu vết | Cao | `uid != auth.uid`; `perm_audit` bắt buộc qua `getAfter` | W01, W02, P01 | Đã sửa trong bản nháp |
| S-05 | **Apps Script không kiểm tra quyền; file Drive có thể chia sẻ "bất kỳ ai có link"** | **Cao** | Chưa thay đổi (theo yêu cầu không sửa Apps Script thật). Thiết kế ở mục 3 | — | **Chưa thực hiện** |
| S-06 | Tài khoản bị khóa vẫn đọc được bằng phiên cũ | Trung bình | Rules kiểm tra `active == true` ở mọi yêu cầu → token còn hạn cũng bị từ chối | P05 | Đã có |
| S-07 | Lợi nhuận và xuất báo cáo chỉ chặn ở giao diện | Thấp | Lợi nhuận suy ra được từ HĐ + dự toán + chi phí; xuất = dữ liệu đã đọc được | — | Giới hạn đã biết; chỉ cấp đủ ba quyền thành phần cho người được xem lợi nhuận |
| S-08 | Quyền `debt` đọc được giá trị HĐ | Thấp | Cùng document `project_fin` | — | Giới hạn đã biết |
| S-09 | Ghi chi phí giả / sửa chi phí | Cao | Id theo nguồn + Rules kiểm tra nguồn tồn tại; cấm sửa / xóa; chỉ đảo | W17, W20–W25 | Đã có trong bản nháp |
| S-10 | Sửa / xóa chứng từ đã duyệt, phiếu kho, lịch sử dự toán | Cao | Rules cấm | W09, W16, W28, W31, W32 | Đã có trong bản nháp |
| S-11 | Phạm vi truy vấn `tasks` theo `projectId in` có thể bị Firestore từ chối | Trung bình (tính sẵn sàng) | Có phương án dự phòng | — | **CHƯA KIỂM THỬ Emulator** |
| S-12 | Rules các khối chat / reads / meta-setup chưa có bản đầy đủ trong workspace | Trung bình | Phải chép nguyên văn bản đang chạy khi ghép | — | Cần anh cung cấp hoặc cho phép đọc Rules hiện tại |
| S-13 | Tổng phân bổ chi phí chỉ kiểm tra phía trình duyệt | Thấp | Kế toán xác nhận; Cloud Functions nếu bật Blaze | C08 (phía client) | Giới hạn đã biết |
| S-14 | Bộ test / ZIP không chứa thông tin xác thực | — | Chỉ project `demo-arcotek`, dữ liệu giả | Đã quét: không có khóa / token | Đạt |

## 3. Thiết kế Apps Script và Drive (S-05) – **chưa cài đặt**
1. Mọi yêu cầu gửi `idToken`. Script gọi `identitytoolkit accounts:lookup` để xác minh, lấy `uid`, rồi đọc `users/{uid}` qua Firestore REST (bằng quyền của tài khoản chạy script). Kiểm tra `active == true` và quyền theo **cùng mô hình** (sao chép `perm-model.js` sang Apps Script, có kiểm tra phiên bản khớp).
2. Tải lên tài liệu tài chính (thư mục "Hợp đồng và báo giá", "Chứng từ thanh toán"): yêu cầu `fin.docs.edit` với công trình. Tải xuống / xem: script trả file sau khi kiểm tra `fin.docs.view`; **không** trả link Drive công khai.
3. Thư mục Drive:
   - Thư mục tài chính riêng, chỉ tài khoản chạy script có quyền; **tắt chia sẻ "bất kỳ ai có liên kết"**.
   - Rà soát toàn bộ file cũ đang chia sẻ công khai, chuyển về chế độ hạn chế.
   - Ghi lại danh sách đã đổi.
4. Email thông báo không chứa số tiền, không chứa link file tài chính.
5. Ghi nhật ký tải / xem tài liệu tài chính (ai, lúc nào, file nào).

## 4. Bắt buộc trước triển khai (Go / No-Go)
- [ ] Chạy bộ kiểm thử Emulator (`preview/security`) → 362/362 PASS, lưu `ket-qua-kiem-thu.txt`.
- [ ] Lấy bản Rules đang chạy, ghép các khối [ĐỐI CHIẾU], chạy lại Emulator.
- [ ] Kiểm tra quyền chia sẻ file trên Drive; khóa link công khai của file tài chính.
- [ ] Cài Apps Script phiên bản kiểm tra quyền (trên **bản sao** script, môi trường staging trước).
- [ ] Staging: chạy TEST-CHECKLIST với 8 tài khoản thử nghiệm → ghi PASS Staging.
- [ ] Migration giá nhập trong **cửa sổ bảo trì** (DEPLOYMENT-PLAN), không có giai đoạn chuyển tiếp để giá nằm ở nơi ai cũng đọc được.

## 5. Ghi chú về kiểm thử
Rules mô phỏng trong bản xem trước đọc cùng `perm-model.js`, và kỳ vọng của bộ kiểm thử do cùng người viết. Kết quả 360/360 PASS mô phỏng chứng minh **giao diện và mô hình nhất quán**, nhưng **không chứng minh** Firestore Rules thật đúng cú pháp và đúng ngữ nghĩa. Cần kết quả Emulator, và lý tưởng là một người rà soát độc lập.

## GĐ 2.3.3 – bổ sung
- Không nới quyền để xử lý M1–M3: lỗi Rules được **xác minh** bằng dữ liệu được phép đọc; không xác minh được → không ghi lại; từ chối không giải thích được → báo lỗi thật.
- Ký số dư chỉ trong chế độ chốt sổ, đúng người được chỉ định, thời gian máy chủ, thứ tự Thủ kho → Kế toán → BGĐ; tài khoản cũ chưa có hồ sơ không ký được.
- Kênh Apps Script khóa khi bảo trì / chốt sổ (không đọc được cờ → khóa). Sao lưu dùng ADC trên máy công ty, mã hóa AES-256-GCM tùy chọn, khóa không lưu cùng bản sao, không có khóa ở giao diện.
- Dữ liệu tài chính chỉ trong bộ nhớ, xóa khi đăng xuất / đổi quyền.

---

## GĐ 2.3.4 – đánh giá an ninh bổ sung

| Hạng mục | Kết quả | Trạng thái kiểm |
|---|---|---|
| Nhật ký xóa không thể giả (che dữ liệu bằng tombstone giả) | Rules đòi tài liệu tồn tại trước + không còn sau lô, đúng khóa, đúng người, giờ máy chủ | Rules: CHƯA KIỂM THỬ Emulator (18 ca sẵn sàng); mô phỏng G40 PASS |
| Lộ giá qua ảnh chụp danh mục | chỉ script quản trị ghi, danh sách trường cho phép, bộ thử DM1 kiểm không có `price/value/avg` | PASS MÔ PHỎNG; Rules 9 ca CHƯA KIỂM THỬ |
| Khóa sao lưu | chỉ ở biến môi trường `SAO_LUU_KHOA`; không trong mã, manifest, nhật ký, ZIP (C11) | PASS MÔ PHỎNG |
| Khôi phục vào production | `khoi-phuc.mjs` từ chối `arcotek-giaoviec` khi không phải Emulator; `xoa-quan-tri.mjs` từ chối project không phải demo khi thiếu `--xac-nhan-production` | kiểm mã |
| Dữ liệu tài chính đã khóa | chế độ B không bao giờ ghi đè (kể cả có phê duyệt) | PASS MÔ PHỎNG (C12, S200-B) |
| permission-denied bị hiểu nhầm là mất mạng | `fresh()` xác minh bằng hồ sơ người dùng | PASS MÔ PHỎNG (U06, U07, G44) |
| Thao tác nặng khi gần hạn mức | cổng 80 / 90%, không bỏ ghi chép / kiểm quyền | PASS MÔ PHỎNG (G47) |
| Dữ liệu thật / thông tin đăng nhập trong ZIP | không có (kiểm khi đóng gói: không node_modules, không .env, không khóa) | kiểm khi đóng gói |
