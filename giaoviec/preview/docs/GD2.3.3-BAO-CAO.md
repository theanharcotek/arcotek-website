# GĐ 2.3.3 – Khắc phục M1–M3, vòng đời phiếu, chốt sổ R1–R3, vận hành miễn phí · Báo cáo hiện hành

> **Kết luận: NO-GO.** Nhánh `ui-v2`, dựa trên commit `6046122`. Không merge, không deploy, không bật Blaze / billing, không chạm Firebase / Drive / Apps Script thật.
> Tài liệu này thay `GD2.3.2-BAO-CAO.md`. Kết quả 2.3.2 **không** dùng để kết luận cho 2.3.3. Chưa chọn commit quay lui, chưa chọn ngày diễn tập.

## 1. Kết quả kiểm thử độc lập bản 2.3.2 – ghi riêng, không gộp
| Lượt | Chính | Q1-R | Bảo trì | Đồng thời | Tổng | Ca lỗi |
|---|---:|---:|---:|---:|---:|---|
| 1 | 696/696 | 104/104 | 48/48 | 1/4 | **849/852** | M1, M2, M3 (Rules từ chối 1 / 4 / 4 lượt) |
| 2 | 696/696 | 104/104 | 48/48 | 1/4 | **849/852** | M1, M2, M3 (Rules từ chối 2 / 4 / 10 lượt) |

Lần 1 HTML độ phủ bộ chính là trang lỗi Java heap (JSON đọc được). Thử bổ sung của người rà soát (diag-1..3): số liệu khớp nhưng helper để lại đầu phiếu "đang ghi" (M1: 4, M3: 8 / 6 / 11). R3 trên Rules bảo trì: không lập được số dư. Rules chính + `checkOpening` chấp nhận Kế toán ký trước Thủ kho. D07 đạt nhưng chữ ký tạo bằng Admin.

## 2. Nguyên nhân M1–M3 (đối chiếu luồng web, nhật ký lỗi của người rà soát)
- Lỗi `permission-denied` xảy ra khi **giao dịch gửi lên sau khi dữ liệu đã đổi**: Emulator / Firestore đánh giá Rules trên trạng thái **mới** trước khi báo xung đột phiên bản. M1: lượt đọc lũy kế 25, người khác đã lên 30 → Rules thấy `rcv > ord` → từ chối (không phải xung đột). M2: 4 BGĐ đọc đề nghị "pending", một người duyệt trước → Rules thấy `status != 'pending'` (L243 "false for update"). M3: dòng 2 đặt 5, nhiều lượt đọc cùng lúc.
- Rules **đúng**: chặn vượt số lượng và duyệt hai lần. Lỗi nằm ở cách máy khách diễn giải: helper (và web 2.3.2) coi mọi từ chối là lỗi, không xác minh, không thử lại, và để đầu phiếu rỗng ở trạng thái "đang ghi".
- **Không nới quyền.** Rules không bỏ điều kiện nào; chỉ thêm vòng đời phiếu (mục 3).

## 3. Thay đổi mã
### 3.1 `receipt-core.js` – một mã cho web và kiểm thử Emulator
`giaoviec/receipt-core.js` (web nhập trực tiếp) = `security/model/receipt-core.js` (kiểm thử) – `tools/sync-models.mjs --check` so từng byte (SHA-256 `0aebf45d…`).
- Mỗi dòng = 1 giao dịch: tạo dòng phiếu (mã thao tác cố định `receipts/{rid}/lines/{i}`), cộng lũy kế, bút toán `rcv_{rid}_{i}`, **cập nhật tiến độ đầu phiếu** (`nDone`, `totDone`, `lastLine`).
- Lỗi → **xác minh bằng dữ liệu được phép đọc** (đọc từ máy chủ): tài khoản còn hoạt động / còn quyền? dòng đã ghi chưa (cùng SL / giá)? phiếu còn mở? đúng người lập? lũy kế còn chỗ? đề nghị còn chờ?

| Mã | Nghĩa | Thử lại? |
|---|---|---|
| `het-so-luong` | Đủ SL đặt (+ vượt đã duyệt) | Không |
| `da-xu-ly` | Người khác đã duyệt / từ chối đề nghị (kèm người duyệt) | Không |
| `da-ghi` | Dòng đã có (thử lại sau mất mạng) → coi là thành công | — |
| `dong-da-ghi-khac` | Dòng đã có nhưng SL / giá khác → báo lệch | Không |
| `phieu-da-dong` · `khong-phai-nguoi-lap` | Phiếu đã đóng · không phải người lập | Không |
| `mat-quyen` | Tài khoản bị khóa / mất quyền (đọc lại tài khoản bị chặn hoặc thiếu quyền) | Không |
| `mat-mang` | `unavailable` / ngoại tuyến | Không tự ghi; "Tiếp tục ghi" khi có mạng |
| `xung-dot` | Dữ liệu vẫn cho phép, hết lượt thử lại (web 5 lần, có giãn cách) | Có giới hạn |
| `khong-xac-minh` | Không đọc lại được để xác minh | **Không ghi lại** |
| `rules-khong-giai-thich` | Rules từ chối dù dữ liệu cho phép → **lỗi thật**, phải báo | Không |

### 3.2 Vòng đời phiếu nhận (Rules + web + đối soát)
- Đầu phiếu: `nDone = 0`, `totDone = 0`, `ts = thời gian máy chủ`, kế hoạch 1–500 dòng. Mỗi dòng mới phải cập nhật đầu phiếu **cùng giao dịch** (Rules kiểm `nDone + 1`, `lastLine`, `totDone + SL × giá` của đúng dòng đó).
- Đóng: `xong` (đủ dòng) · `mot-phan` (có dòng, có lý do ≥ 5 ký tự) · `huy` (0 dòng, có lý do). Rules kiểm khớp `nDone`; không xóa phiếu, không mở lại.
- **Bị từ chối ngay dòng đầu** (hết SL) → tự `huy` có lý do, giữ lịch sử. **Nhận một phần** → giữ "đang ghi", người lập chọn "Tiếp tục ghi" hoặc "Đóng phần đã nhận". Phiếu "đang ghi" **quá 24 giờ** (người lập bỏ dở / mất quyền) → BGĐ đóng (một phần / hủy) – vẫn phải khớp `nDone`.
- Đối soát mới: **D-10** đầu phiếu ↔ dòng ↔ bút toán (số dòng, tổng tiền, trạng thái) kể cả phiếu bị từ chối / một phần / hủy; **D-11** lũy kế đơn mua ↔ tổng SL các dòng phiếu. D-08 báo phiếu quá 24 giờ.

### 3.3 Chốt sổ R1–R3 – kho khóa suốt thời gian ký
- Rules **bảo trì** giữ nguyên chỉ đọc. Thêm chế độ **chốt sổ** `firestore.rules.chotso` = bảo trì + **đúng 2 khối** (lập số dư, ký) – sinh tự động, `gen-rules --chotso --check` bảo đảm chỉ khác 2 khối đó.
- **Đợt chốt** `chot_so/{id}` (BGĐ lập ở Rules chính, TRƯỚC khi khóa): mốc chốt, khung giờ ký (≤ 3 ngày), 3 người ký **được chỉ định** (khác nhau, đúng hồ sơ `kho` / `kt` / `bgd`, đang hoạt động), số mã tối đa. Số dư `opening_balance/{id}` có id = id đợt (1 bản / đợt).
- Thứ tự **Thủ kho → Kế toán → BGĐ** ở Rules (`at == request.time`, chữ ký trước phải có và sớm hơn), giao diện (chỉ hiện nút đúng lượt), script `checkOpening` (thời điểm máy chủ tăng ngặt, đúng người được chỉ định, trong khung giờ, người lập = Kế toán được chỉ định, có đợt chốt, khớp mốc chốt, bằng chứng biên bản đối chiếu tệp đã quét `--bang-chung`).
- **Tài khoản cũ chưa có hồ sơ** (chỉ `role`): Rules coi là quyền tối thiểu → không lập đợt / không ký được; `kiem-tra-truoc-R3.mjs` và màn Đối soát liệt kê để gán hồ sơ **trước** khi khóa. Rules chính **không** cho lập / ký số dư (kỳ vọng đổi O01, O03, O05, O06, O09 – đã khai báo).
- Cờ `system/bao_tri`: giao diện chuyển chỉ đọc (dải thông báo), Apps Script từ chối tải lên / gửi thư (không đọc được cờ → khóa).

### 3.4 Vận hành miễn phí (Spark) – xem `VAN-HANH-MIEN-PHI.md`
Tải theo phân hệ (danh mục vật tư, phiếu kho), trang 50 (tiết kiệm 30), chat 30 tin + tải thêm một lần, tìm máy chủ sau 500 ms, Dashboard đếm máy chủ có giờ cập nhật + làm mới, đơn kho trang 50, đo lượt đọc phía máy khách, màn **Tài nguyên hệ thống** (THẬT / ƯỚC TÍNH / ĐO PHIÊN NÀY / CHƯA XÁC ĐỊNH, cảnh báo 60 / 80 / 90%, lịch sử cảnh báo, chế độ tiết kiệm), Drive theo mã công trình + 12 loại hồ sơ, sao lưu gia tăng / toàn bộ chia phần + khôi phục giữ giao dịch sau mốc.

## 4. Kết quả kiểm thử bản 2.3.3 – theo loại
| Bộ | Kết quả | Loại |
|---|---|---|
| Rules chính 808 (696 gốc + 112 mới: X24–X28, K01–K09) | **CHƯA CHẠY** | Emulator |
| Q1-R 104 · Bảo trì 48 | **CHƯA CHẠY** | Emulator |
| Đồng thời 10 (M1–M4 gốc, M5–M10 mới) dùng `receipt-core` của web | **CHƯA CHẠY** | Emulator |
| Chốt sổ 17 (H01–H08, H10 × 8 vai trò, H11) | **CHƯA CHẠY** | Emulator |
| Lặp M1–M4 × 10 (dữ liệu mới mỗi lần, lưu hết) | **CHƯA CHẠY** | Emulator |
| M4 trình duyệt thật (mất mạng + tải lại) | **CHƯA CHẠY** (trang thử nạp được SDK + lõi: đã kiểm) | Emulator + Chromium |
| Diễn tập R0 → R5 (+ R9) liên tục, ký qua SDK máy khách | **CHƯA CHẠY** | Emulator |
| Sao lưu → khôi phục trên Emulator | **CHƯA CHẠY** | Emulator |
| Tự kiểm bộ chạy (13 tình huống, gồm thiếu / sai bằng chứng độ phủ, mất ca gốc, kỳ vọng đổi) | **13/13** | Node, Emulator giả |
| Đối chiếu ca gốc: 852/852 khóa (mã + vai trò) còn, 6 kỳ vọng đổi đúng danh sách | **ĐẠT** (chạy khô, không Emulator) | Tĩnh |
| D-07 + chốt sổ `d07-tests.mjs` (23 cũ + S11–S16) | **29/29** | Firestore giả lập |
| Sao lưu / khôi phục `sao-luu-tests.mjs` | **10/10** | Firestore giả lập |
| Apps Script `selftest.mjs` (khóa khi chốt sổ, thư mục CT, dung lượng) | **28/28** | Google giả lập |
| Luồng 2.3.3 `flows233.py` (tự hủy, một phần + nút giao diện, hai phiên, mất mạng, mất quyền, D-10 / D-11, bảo trì) | **8/8** | Bản xem trước |
| Chốt sổ giao diện `flows232.py` (đợt chốt, thứ tự sai bị chặn ở Rules mô phỏng + giao diện, tải lại trang) | **9/9** | Bản xem trước |
| Tài nguyên hệ thống `tai-nguyen233.py` (phân quyền, nhãn nguồn, 60 / 80 / 90%, tiết kiệm, tải theo phân hệ) | **12/12** | Bản xem trước |
| Hồi quy `flows23` / `flows` / `search231` | **23/23 · 26/26 · 12/12** | Bản xem trước |
| Ma trận quyền `rules_matrix.py` | **360/360** | Bản xem trước |

**Lý do CHƯA CHẠY:** môi trường của Claude không tải được Firestore Emulator (`storage.googleapis.com` bị chặn, kiểm lại 28/12/2026). Gói tự chạy kèm hướng dẫn Windows / Linux / macOS.

## 5. Bộ chạy
- 5 bộ, kỳ vọng 808 / 104 / 48 / 10 / 17; so **852 ca gốc** theo mã + vai trò (`baseline/ca-goc-2.3.2.json` lấy từ TAP lần 2 của người rà soát); mất ca → mã 2; kỳ vọng đổi phải có trong `baseline/ky-vong-doi-2.3.3.json`.
- Độ phủ: mỗi bộ project riêng; kiểm **HTTP 200**, HTML không phải trang lỗi (Java heap / INTERNAL), JSON đọc được và `rules.files[0].content` **trùng byte** Rules của bộ; thiếu / sai → **mã 6** (báo riêng, không che lỗi phép thử).
- Ghi TÊN ca lỗi từng bộ; mỗi lần chạy lưu `lan-chay/<thời điểm>/` (không cộng dồn); lặp M1–M4 × 10 lưu `lap-dong-thoi/lan-XX.tap` + `tong-hop.json` (mọi lần, kể cả lần không đạt); BAT đặt `JAVA_TOOL_OPTIONS=-Xmx4g`.

## 6. Hiệu năng / hạn mức – số đo MÔ PHỎNG (bản xem trước) + dự báo
Chi tiết: `performance/ket-qua-do-tai.json`, `performance/du-bao.md`. Không có số đo thật.
| Quy mô dữ liệu | 7 người / ngày | 10 người | 20 người | Kết luận |
|---|---:|---:|---:|---|
| Hiện tại (minh họa) | ~3.900 đọc | ~5.600 | ~11.100 | Đạt mục tiêu < 25.000 |
| ¼ tối đa | ~14.700 | ~19.300 | ~34.500 | Đạt đến ~12 người |
| Tối đa (20.000 việc, 500 CT, 2.000 mã, 50.000 tin) | ~35.000 | ~44.800 | ~77.500 | **Không đạt mục tiêu miễn phí** |

Giới hạn ở quy mô tối đa và phương án (không giảm phân quyền / độ chính xác): (1) listener công trình đọc cả 500 CT → chỉ CT đang hoạt động (cần trường trạng thái / lưu trữ CT đã xong); (2) mở Kho đọc 2.000 mã → bản chụp danh mục chia 4 tài liệu; (3) sao lưu toàn bộ chia 7 phần + lưu trữ tin nhắn / việc cũ sang Drive (JSON); (4) đối soát theo công trình thay vì toàn bộ. Nếu vẫn vượt: Blaze (có phí) – **cần chủ hệ thống quyết định**, Claude không tự bật.

## 7. Điểm còn chặn (NO-GO)
1. Toàn bộ kiểm thử Emulator (5 bộ, lặp × 10, trình duyệt, diễn tập R0–R5, sao lưu / khôi phục) **chưa chạy**.
2. Rules mới (vòng đời phiếu, chốt sổ, cờ hệ thống) **chưa được biên dịch** bởi Emulator thật – có thể còn lỗi cú pháp / giới hạn truy cập tài liệu chỉ lộ khi chạy.
3. Windows BAT, Apps Script thật, Drive thật, tải tệp lớn (chưa khẳng định 2 GB), gửi thư, số đo hạn mức thật: chưa thử.
4. Quy mô tối đa vượt mục tiêu miễn phí (mục 6). Chưa chọn commit quay lui, ngày diễn tập. Chưa triển khai Staging / production.
