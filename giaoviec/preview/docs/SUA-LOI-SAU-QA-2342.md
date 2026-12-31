# Sửa lỗi phục hồi sau kiểm thử độc lập 2.3.4.2

- Nhánh `sua-loi-2342`, tách từ `baed070`. Không merge, không deploy, không đụng production hay dịch vụ thật, không bật billing.
- Đầu vào: `ARCOTEK-2342-QA.zip` (chain.mjs, independent.mjs, power.mjs và các nhật ký của bên kiểm thử).

## Bằng chứng trước / sau

Bộ thử mới là `staging/scripts/sao-luu-sua-loi-tests.mjs`, gồm 16 ca tái hiện, chạy trên Firestore giả lập (PASS MÔ PHỎNG).

| Mã sửa | Kết quả | Nhật ký |
|---|---|---|
| Mã cũ (baed070) | **3/16** | `ket-qua/truoc-sua.txt`, `truoc-sua.json` |
| Mã sửa | **16/16** | `ket-qua/sau-sua.txt`, `sau-sua.json` |

- Ba ca đạt cả trên mã cũ:
  - Q2b: đích có collection lạ ở cấp gốc. Mã cũ cũng phát hiện vì `listCollections` thấy collection gốc mới. Mã sửa phát hiện thêm collection lạ ở cấp con, qua duyệt cây.
  - Q3c: tiếp tục sau gián đoạn, có tài liệu khác kiểu.
  - Q3f: SIGKILL rồi chạy tiếp. Khớp với power.log của QA. Mã sửa còn bỏ qua các tài liệu đã có và trùng khớp, thay vì ghi lại.
- **Emulator: CHƯA CHẠY.** Môi trường Claude bị chặn tải Emulator (HTTP 403).
- Bản chạy trên Emulator của cùng các kịch bản: `staging/scripts/qa-emulator/sua-loi-emulator.mjs`, có kết luận tự động, mã thoát 0/1. Script này đã chạy thử bằng firebase-admin giả lập, đạt 8/8. Đó chỉ là kiểm tra script chạy được, **không phải** bằng chứng Emulator.

## 1. Báo đủ khi thiếu dữ liệu (chain.log, ind.log)

**Nguyên nhân:**
- Trạng thái COMPLETE_VERIFIED được suy ra từ một chứng nhận quét cấu trúc "còn hạn 30 ngày" lập **trước** mốc khôi phục.
- Dữ liệu xuất hiện sau lần quét, ví dụ `projects/p0/notes/n` có trước mốc gia tăng, không có nguồn nào kiểm tra.

**Sửa:**
- `xacMinhPhamVi(chuỗi, chứng nhận)`: một điểm chỉ **VERIFIED** khi:
  - lần quét **bắt đầu sau mốc P** (mốc máy chủ của lần quét ≥ P);
  - mọi mẫu collection quét thấy đều được **từng bản trong chuỗi** bao phủ (manifest ghi `phamVi.mau`).
  - Mẫu chỉ có tài liệu tạo sau P thì bỏ qua (chứng nhận ghi `minTao` theo createTime).
  - Thấy mẫu tồn tại tại mốc mà chuỗi không chứa thì **INCOMPLETE**.
- Bản mới tạo mặc định là **UNVERIFIED**.
- `sao-luu.mjs --kieu quet-cau-truc` xác minh lại mọi điểm có mốc ≤ lần quét và ghi `xac-minh-pham-vi.json` vào từng thư mục bản. Bước này tốn 0 lượt đọc.
- Báo cáo ghi rõ **bản tốt cuối đã xác minh** và **độ trễ** của bản đó.
- Chặn dùng điểm chưa xác minh:
  - `restoreRun` và `khoi-phuc.mjs` từ chối điểm INCOMPLETE.
  - Điểm UNVERIFIED cũng bị từ chối, trừ khi dùng `--chap-nhan-chua-xac-minh`. Khi đó kết quả ghi rõ "không phải bằng chứng".
  - Dọn dẹp luôn giữ điểm đã xác minh mới nhất.
- Quét cấu trúc phát hiện được:
  - người ghi ngoài ứng dụng (Admin, không có `_u`);
  - **cha ảo** ở mọi cấp: thêm từng thể hiện collection lạ vào hàng đợi để `listDocuments`;
  - collection con nhiều cấp.
- Bỏ ngưỡng cứng 2.000 tài liệu cho việc kiểm cha ảo. Nay chỉ giới hạn theo ngân sách của một lần quét.
- Collection gốc lớn hơn ngân sách một lần quét thì **chưa kiểm cha ảo**, và điểm không được coi là VERIFIED.

**Đề xuất vận hành trên Spark** (không quét toàn bộ hằng ngày):

| Lớp | Cơ chế | Chi phí |
|---|---|---|
| Quản lý schema tập trung | Sổ đăng ký `SO_DO` duy nhất. S05 đối chiếu tự động với `app.js` và `receipt-core.js`. Mọi thay đổi schema đi kèm cập nhật `SO_DO` (đổi `SO_DO_SHA`) và Rules | 0 |
| Chặn tại giao dịch | Rules mặc định từ chối mọi đường dẫn không khai báo, nên ứng dụng không thể tạo collection lạ. Chỉ người ghi bằng Admin, Console hoặc script mới tạo được | 0 |
| Quét xác minh độc lập có ngân sách | Chạy ngay **sau mỗi chu kỳ toàn bộ** (hằng tuần) và sau mỗi lần nâng cấp, chia nhiều lần, tiếp tục được | ≈ 2 lượt / tài liệu / lần quét |
| Điểm hằng ngày | Là UNVERIFIED cho tới lần quét kế tiếp. Điểm tốt đã xác minh trễ tối đa khoảng 7 ngày cộng thời gian quét | 0 |

**Giới hạn ghi rõ:** tài liệu do người ngoài ứng dụng tạo **và xóa** trong khoảng giữa P và lúc quét thì không chứng minh được.

## 2. Đối soát báo thiếu sai (ind.log, mã 6)

**Nguyên nhân:** `readAllDocs` chỉ đọc theo sơ đồ cứng. Notes đã có ở đích nhưng không được đọc, nên bị báo "thiếu". Ngược lại, collection lạ ở đích cũng bị bỏ sót, vì danh sách đối soát và kế hoạch cùng dùng một sơ đồ.

**Sửa:**
- `readTree` duyệt **cây thật** của đích: `listCollections`, rồi `listDocuments` (gồm cả cha ảo), rồi `listCollections` từng tài liệu, nhiều cấp. Danh mục này độc lập với kế hoạch và sơ đồ.
- Chế độ A dùng `readTree` cả trước khi ghi (đích không trống hoặc có cha ảo thì mã 3) và sau khi ghi.
- Kết quả đối soát phân loại **thiếu / thừa / khác nội dung / khác kiểu**.
- `readAllDocs` nhận thêm các mẫu của chuỗi (`mau`).
- Chi phí của `readTree` khoảng 2–3 lượt / tài liệu, **chỉ áp dụng cho đích khôi phục** (Emulator hoặc Staging).

## 3. Ghi đè ngoài kế hoạch (chain.mjs: 999 bị ghi về 3)

**Nguyên nhân:**
- Chế độ A kiểm tra đích trống một lần rồi ghi bằng `set()`, tức là ghi đè vô điều kiện.
- Không có khóa đích.
- Khi tiếp tục, chương trình ghi lại cả những tài liệu đã có.

**Sửa:**
- **Chế độ A:**
  - Ghi bằng `create()`, lỗi nếu tài liệu đã tồn tại. Điều kiện nằm ngay ở lệnh ghi, lô ghi là nguyên tử.
  - Khi tiếp tục, bỏ qua tài liệu đã có và trùng khớp. Có khác biệt, kể cả chỉ khác kiểu, thì mã 3, không ghi đè.
  - Đích phải là project khác nguồn.
- **Chế độ B sau phê duyệt:** dùng `update()` thay toàn bộ nội dung, kèm **tiền điều kiện `lastUpdateTime`** bằng phiên bản đã đối chiếu lúc lập kế hoạch. Tài liệu chưa có thì dùng `create()`.
- **Khóa đích** `_khoa_khoi_phuc/khoa`:
  - Tạo bằng `create()`. Tiến trình thứ hai gặp khóa thì thoát mã 10.
  - Mỗi lô ghi kèm lệnh cập nhật khóa có tiền điều kiện. Nếu khóa đã bị tiến trình khác tiếp quản, lô của tiến trình cũ thất bại.
  - Khóa của tiến trình đã chết được tiếp quản sau 10 phút, hoặc ngay khi dùng `--go-khoa`.
- **Khi lô ghi gặp xung đột:** không ghi gì của lô đó, dừng lại, **lưu checkpoint** (`khoi-phuc-<project>-<chế độ>-tien-do.json`), trả mã 7. Dữ liệu người khác vừa ghi được giữ nguyên.
- Không dùng Admin SDK để ký thay. Diễn tập vẫn ký bằng ba tài khoản máy khách.

Phép thử:

| Ca | Tình huống |
|---|---|
| Q3a | Có người ghi chen trước commit đầu |
| Q3b | Có người ghi chen giữa các lô, rồi chạy lại |
| Q3c | Tiếp tục sau gián đoạn, có tài liệu khác kiểu |
| Q3d | Hai tiến trình cùng ghi một đích; khóa của tiến trình đã chết |
| Q3e | Chế độ B: tiền điều kiện chặn ghi |
| Q3f | SIGKILL tiến trình con thật rồi chạy tiếp |

## 4. Hạch toán lượt đọc (power.log: kế hoạch 3 + 25, sổ ghi 25)

**Nguyên nhân:** lệnh CLI chỉ ghi `r.reads` của `cycleStep` vào sổ, bỏ sót phần lập kế hoạch. Ngân sách của `cycleStep` cũng không trừ phần lập kế hoạch đã tiêu. Lần chạy lỗi hoặc gián đoạn thì không được ghi sổ.

**Sửa:**
- Ngân sách của `cycleStep` = ngân sách lệnh − số lượt lập kế hoạch.
- Sổ `so-luot-doc.json` ghi **tổng của từng lệnh** (`luot`, kèm `keHoach`) và **số đo độc lập** `doDocLap`.
- `dem-luot-doc.mjs` bọc các phương thức đọc của SDK; lời gọi lồng nhau chỉ tính một lần. Nếu số đo khác sổ thì ghi `lech`. Nếu số đo vượt ngân sách thì thoát mã 12.
- Lần chạy lỗi hoặc gián đoạn vẫn được ghi sổ.
- Sổ ghi rõ phần **chưa đo được**: lượt đọc do Rules khi ghi, lượt đọc khi SDK hoặc máy chủ tự thử lại.
- Phép thử Q4a và Q4b chạy **lệnh CLI thật** bằng firebase-admin giả lập.

## 5. Các mục khác

- **1.044 ca Rules:** giữ nguyên, không đổi kỳ vọng.
- **N100 gốc (chinh-n12-nang):**
  - Bộ chạy thử lại việc xuất độ phủ 3 lần (cách 5 giây rồi 15 giây) và ghi mã HTTP của từng lần.
  - Nếu Emulator vẫn trả 500 thì nhóm này là **MISSING COVERAGE**.
  - Năm phiên N100 tách riêng có độ phủ riêng, **không dùng thay thế**.
  - Bộ chạy vẫn trả mã 6 trung thực khi còn thiếu độ phủ.
- **W01:** dùng ổ đĩa điều khiển được (`SAO_LUU_GIA_LAP_O_DIA`, chỉ khi `SAO_LUU_CHE_DO_THU=1`). Kiểm cả trường hợp đủ chỗ (không cảnh báo) và thiếu chỗ (cảnh báo NGUY HIỂM). Cảnh báo ổ đĩa thấp được giữ nguyên.
- **Kịch bản 200 vật tư:** thêm bước quét xác minh trước khi khôi phục, đúng quy trình mới, đạt 37/37.
- **Các ca đổi kỳ vọng vì yêu cầu thay đổi** (có ghi chú trong tệp): S01, S03, S04, W01 trong `sao-luu-2342-tests.mjs`. Bản mới không còn được COMPLETE_VERIFIED / COMPLETE_WITH_WARNINGS khi chưa có quét sau mốc. Mỗi ca bổ sung bước quét sau mốc để chứng minh VERIFIED hoặc INCOMPLETE.
- **Kiểm lại:**

  | Tình huống | Ca kiểm |
  |---|---|
  | SIGKILL | Q3f |
  | Thiếu phần | G04 |
  | Tệp hỏng | G07 |
  | Mất bản giữa | G05 |
  | GIU | G01–G03 |
  | D-07 | 38/38 |
  | R5 lỗi chặn R9 | Mã diễn tập không đổi so với bản QA đã chạy đạt trên Emulator (negative.log: R5 phát hiện, R9 chặn). **Chưa chạy lại** trên mã sửa |

## Kết luận

**NO-GO cho dùng thử nội bộ.** Có thể chuyển sang **Staging dữ liệu giả** sau khi bên kiểm thử chạy trên Emulator và đạt hết:
- `qa-emulator/sua-loi-emulator.mjs`;
- `power.mjs`;
- run-suites;
- diễn tập kèm ca âm tính.

Lý do: cả 4 lỗi đã sửa và đạt trong mô phỏng, nhưng bằng chứng Emulator của bản sửa chưa có. Chưa đủ căn cứ để kết luận dùng thử cô lập cho 7 người.
