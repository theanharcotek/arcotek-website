# Nhận hàng theo đơn mua – thiết kế lại (GĐ 2.3.1)

## 1. Vấn đề phát hiện ở kiểm thử độc lập
Bản 2.3 kiểm lũy kế **tất cả các dòng trong một biểu thức Rules** (`po_track/{po}` chứa mảng `ord/rcv/extra`, mỗi dòng 1 lời gọi `poLine(i)`).
Kết quả trên Emulator 1.19.8: đơn 1–14 dòng đạt, **đơn 15 dòng nhận đúng 100% bị từ chối** do vượt giới hạn 1.000 biểu thức; các ca X11–X14 có 28 dòng cảnh báo vượt giới hạn. Hạ trần xuống 14 dòng không phải giải pháp.

## 2. Yêu cầu
Đơn ≥ 100 dòng · thử các mốc 1, 5, 10, 15, 20, 30, 50, 100 · giao nhiều lần · nhận một phần · duyệt nhận vượt · nhiều người đồng thời · lũy kế chính xác. Không bỏ bất kỳ kiểm soát nào (số lượng, phân quyền, chống ghi trùng, chứng từ).

## 3. So sánh phương án
| Tiêu chí | **A. Lũy kế theo dòng + Rules (chọn)** | B. Cloud Functions (máy chủ) | C. Apps Script làm máy chủ có quyền ghi | D. Giữ mảng, tách nhiều lô |
|---|---|---|---|---|
| Gói Firebase | Spark (miễn phí) | **Blaze** (cần thẻ thanh toán) | Spark | Spark |
| Biểu thức Rules / lần ghi | Hằng số, không phụ thuộc số dòng | Rules đơn giản (chỉ Functions ghi sổ) | Rules đơn giản | Vẫn tăng theo số dòng mỗi lô |
| Số dòng tối đa | Không giới hạn bởi Rules (giới hạn thực tế: 1 giao dịch nhỏ / dòng) | Không giới hạn | Không giới hạn (giới hạn 6 phút / lần chạy) | ~14 / lô, lũy kế khó giữ đúng giữa các lô |
| Kiểm soát lũy kế khi đồng thời | Rules: `rcv mới = rcv cũ + SL dòng`, `≤ đặt + vượt`; giao dịch client tự thử lại | Giao dịch Admin SDK | Giao dịch REST | Kém |
| Nguyên tử cả phiếu | **Không** – từng dòng nguyên tử; phiếu có trạng thái `dang-ghi` → `xong`, ghi tiếp được, đối soát D-08 | Có | Có (giới hạn thời gian) | Không |
| Phụ thuộc bí mật / khóa | Không | Không (môi trường Google quản lý) | Cần tài khoản chủ project cấp quyền cho script (rủi ro tập trung quyền) | Không |
| Chi phí ước tính | 0 đ (mỗi dòng ≈ 3 lượt ghi + 2 lượt đọc) | Functions: miễn phí 2 triệu lượt gọi / tháng; thực tế < 1 USD / tháng ở quy mô hiện tại, **nhưng phải bật Blaze** | 0 đ; hạn mức Apps Script (thời gian chạy / ngày) | 0 đ |
| Độ phức tạp vận hành | Thấp | Trung bình (triển khai Functions, nhật ký, khu vực) | Trung bình – cao | Cao, dễ sai |

**Chọn A cho GĐ 2.3.1** (không cần Blaze, giữ đủ kiểm soát). **B** đề xuất cho giai đoạn sau nếu anh duyệt Blaze: nhận cả phiếu nguyên tử, Rules gọn hơn – chi phí xem mục 6.

## 4. Thiết kế A
```
receipts/{rid}                 phiếu: poId, mode 'site' | 'kho', projectId (giao thẳng), plan[{i, qty, price}], status 'dang-ghi' → 'xong', by, stockMoveId (kho)
receipts/{rid}/lines/{i}       dòng đã ghi: qty (âm = trả NCC), price (giao thẳng) – chỉ tạo mới, không sửa / xóa
po_track/{po}/lines/{i}        lũy kế dòng: ord (lấy đúng từ đơn), rcv, extra (vượt đã duyệt), last (nguồn gần nhất)
po_over/{oid}                  đề nghị vượt theo dòng: poId, line, qty, reason, status, by, aBy
project_costs/{pid}/entries/rcv_{rid}_{i}   chi phí thực nhận theo dòng = qty × price (giao thẳng)
```
Mỗi dòng = 1 giao dịch nhỏ gồm: tạo `receipts/{rid}/lines/{i}` + tạo / cập nhật `po_track/{po}/lines/{i}` [+ bút toán dòng]. Rules ràng buộc **hai chiều**:
- Dòng phiếu chỉ tạo được khi lũy kế dòng được cập nhật **trong cùng giao dịch** với `last = rid_i`; phiếu phải `dang-ghi`, đúng người lập; giao thẳng phải có bút toán dòng.
- Lũy kế chỉ đổi khi dòng phiếu tương ứng **được tạo mới trong cùng giao dịch** (chống phát lại), `rcv mới = rcv cũ + qty`, `0 ≤ rcv ≤ ord + extra`; `ord` không đổi; tạo lần đầu thì `ord` = SL đặt của đúng dòng trên đơn.
- Vượt: `extra` chỉ tăng đúng `qty` khi `po_over` chuyển pending → approved trong cùng giao dịch, đúng dòng, người duyệt là BGĐ khác người đề nghị.
- Bút toán `rcv_{rid}_{i}`: dòng phiếu tạo mới cùng giao dịch, số tiền = qty × price của dòng đó, đúng công trình, đúng người lập.
- Nhập kho theo đơn: phiếu nhận `kho` hoàn tất → phiếu nhập kho mang `rcvId`, phiếu nhận ghi `stockMoveId` cùng giao dịch (mỗi phiếu nhận 1 phiếu kho). Lệch SL phiếu kho ↔ phiếu nhận: đối soát D-09.

Giao dịch phía ứng dụng **đọc lũy kế hiện tại rồi ghi** → hai người nhận cùng dòng: Firestore thử lại giao dịch; Rules từ chối mọi lần ghi dựa trên lũy kế cũ.

## 5. Kết quả kiểm thử của thiết kế A
| Bộ | Kết quả |
|---|---|
| Mô phỏng (bản xem trước) – mốc 1, 5, 10, 15, 20, 30, 50, 100 dòng, giao 2 lần, nhận một phần, chặn vượt dòng cuối (G19) | PASS mô phỏng |
| Mô phỏng – ghi chồng lũy kế cũ bị chặn, đọc lại phát hiện vượt (G20); ngắt giữa phiếu 30 dòng rồi ghi tiếp không trùng (G21); phát lại (G12); nhập kho gắn 1 lần (G14); vượt theo dòng (G13, G13b) | PASS mô phỏng |
| Emulator – N001…N100 (8 mốc), C01 đồng thời 2 người, C02 ngắt giữa chừng, X11–X15, X22, X23, bộ đồng thời M1–M3 | **CHƯA KIỂM THỬ** (môi trường Claude không tải được Emulator) |

Điểm cần Emulator xác nhận: giới hạn truy cập tài liệu (≤ 10 / thao tác, ≤ 20 / giao dịch) với mỗi dòng ~5 tài liệu; hành vi `int()` trên mã dòng; hai giao dịch đồng thời cùng dòng.

## 6. Phương án B (Cloud Functions) – để anh duyệt, CHƯA bật
- Cần: bật Blaze + ngân sách cảnh báo (đề xuất 5 USD / tháng), triển khai 1 hàm `nhanHang` (khu vực asia-southeast1) nhận yêu cầu đã xác thực, chạy giao dịch Admin SDK ghi cả phiếu.
- Chi phí ước tính ở quy mô 50 người: vài nghìn lượt gọi / tháng (trong hạn miễn phí 2 triệu); Firestore đọc / ghi như phương án A; tổng dự kiến **< 1 USD / tháng**. Rủi ro: có thẻ thanh toán → cần cảnh báo ngân sách và giới hạn số phiên bản hàm.
- Lợi ích: phiếu nhận nguyên tử dù 100+ dòng; Rules đơn giản (chỉ máy chủ ghi sổ lũy kế).

## GĐ 2.3.3 – vòng đời phiếu + xử lý lỗi
Xem GD2.3.3-BAO-CAO §3.1–3.2: `receipt-core.js` dùng chung web / kiểm thử; tiến độ đầu phiếu phía máy chủ; phân loại lỗi có xác minh; thử lại có giới hạn với mã thao tác cố định; tự hủy phiếu rỗng; đóng một phần; BGĐ đóng phiếu quá 24 giờ; D-10 / D-11.

---

## GĐ 2.3.4 – Chống treo khi mất mạng (sửa M9) và phân loại lỗi

**Lỗi tìm thấy (kiểm thử độc lập 2.3.3, `diag-timeout.tap`):** M9 quá thời gian 30 giây – khi SDK mất mạng, `runTransaction` **chờ vô hạn** (SDK web không tự báo lỗi), giao diện quay vô hạn; M4 dùng HAI thực thể Firestore trong một giao dịch (lỗi "khác thực thể" bị tính là "Rules chặn" → đạt sai); giới hạn thử lại web (5) ≠ kiểm thử (10).

**Thiết kế mới (`receipt-core.js`, bản sao byte-đúng `security/model/receipt-core.js`, kiểm bằng `sync-models.mjs --check`):**

| # | Cơ chế | Chi tiết |
|---|---|---|
| 1 | `RCV_DEFAULTS` dùng chung | `maxRetry 4`, giao dịch 20 s, đọc 8 s. Web **không** tự đặt; kiểm thử dùng `RCV_DEFAULTS.maxRetry` (chỉ rút ngắn thời hạn, ghi rõ). Phép thử U13 kiểm tĩnh cả hai phía. |
| 2 | Mọi thao tác máy chủ có thời hạn | đọc (`withTimeout`), giao dịch dòng, tạo phiếu, đóng phiếu, duyệt nhận vượt. Không còn vòng quay vô hạn; nút "Tiếp tục ghi" hiển thị "Đang ghi… (tối đa ~20 giây)" rồi bật lại. |
| 3 | Đọc lại đầu phiếu từ máy chủ trước khi chạy / tiếp tục (`fresh`) | 1 lượt đọc: kiểm kết nối + trạng thái mới nhất (đã đóng? đúng người lập?). `permission-denied` **không** bị coi là mất mạng: đọc hồ sơ người dùng để xác minh rồi mới kết luận `mat-quyen`. |
| 4 | Kiểm kết nối + quyền TRƯỚC khi lập phiếu | tránh lệnh ghi xếp hàng ngoại tuyến tự tạo phiếu khi có mạng lại. |
| 5 | Giao dịch quá hạn → đánh dấu hủy → xác minh | giao dịch cũ nếu chạy tiếp khi có mạng sẽ tự dừng **trước khi ghi** (kiểm cờ hủy sau khi đọc). Xác minh trên máy chủ: dòng đã có đúng số lượng → `da-ghi-mat-phan-hoi` (đã ghi nhưng mất phản hồi – coi như xong dòng, không ghi lại); chưa có → `chua-xac-dinh`; không đọc được → `mat-mang`. **Không tự ghi lại** trước khi người dùng bấm "Tiếp tục ghi". |
| 6 | Khóa theo phiếu trong trang | còn giao dịch **đã quá hạn** chưa kết thúc → `dang-xu-ly` (không mở giao dịch thứ hai). Giao dịch bình thường song song (2 phiên / 2 thiết bị) vẫn chạy – an toàn nhờ mã thao tác cố định (M7 / G33 giữ nguyên kỳ vọng). |
| 7 | Mã thao tác cố định + Rules chỉ-tạo-mới | `receipts/{rid}/lines/{i}`, `rcv_{rid}_{i}`: giao dịch cũ "đến muộn" bị máy chủ từ chối / chạy lại thấy dòng đã có → bỏ qua → **không ghi trùng**. |
| 8 | Duyệt nhận vượt mất phản hồi | xác minh thấy **chính mình** đã duyệt (`aBy` = mình, đúng trạng thái) → thành công, không báo nhầm "người khác đã duyệt". |

**Bảy trạng thái lỗi phân biệt:** `mat-mang` (mất mạng) · `mat-quyen` (mất quyền – đã xác minh) · `het-so-luong` (hết số lượng) · `da-xu-ly` (người khác đã duyệt / xử lý) · `xung-dot` (xung đột phiên bản sau `maxRetry` lần) · `da-ghi-mat-phan-hoi` (đã ghi, mất phản hồi) · `chua-xac-dinh` (chưa xác định – không tự ghi lại); cùng các mã cũ (`phieu-da-dong`, `khong-phai-nguoi-lap`, `dong-da-ghi-khac`, `khong-xac-minh`, `rules-khong-giai-thich`, `dang-xu-ly`).

**Kiểm thử:**

| Bộ | Kịch bản | Kết quả |
|---|---|---|
| `tools/core-unit.mjs` (15 ca, Firestore giả lập có giao dịch lạc quan) | mất mạng trước / giữa phiếu, mất phản hồi sau commit, treo khi đọc, treo ở bước gửi ghi (máy chủ nhận muộn), giao dịch cũ chạy sau khi phiên mới hoàn tất, thu hồi quyền trước / giữa giao dịch, duyệt mất phản hồi, 2 thiết bị, 2 người nhận, tải lại / đăng nhập lại, xung đột kéo dài, đồng bộ maxRetry, không thao tác nào chờ vô hạn | **15/15 PASS MÔ PHỎNG** |
| `tests/flows234.py` (Chrome thật, mã web thật, Firestore + Rules mô phỏng) | G42 treo → "chưa xác định" sau 20 s, bấm lại → "đang chờ máy chủ", giao dịch cũ tự dừng; G43 mất phản hồi → xác minh "đã ghi"; G44 tài khoản bị khóa → "mất quyền"; **G46 GIAO DIỆN THẬT**: bấm "Tiếp tục ghi" khi mất mạng → thông báo sau ~30 ms, nút bật lại, có mạng → 3/3 dòng | **PASS MÔ PHỎNG** |
| `rules.ketnoi.test.mjs` K01–K08 (Emulator thật) | như trên + đóng trình duyệt (terminate) giữa phiếu, 2 người nhận + 2 thiết bị (1 mất mạng) | **CHƯA KIỂM THỬ** (cần Emulator) |
| `rules.concurrency.test.mjs` M1–M10 | M4 sửa: một thực thể + khẳng định đúng `permission-denied`; maxRetry = RCV_DEFAULTS | **CHƯA KIỂM THỬ** (cần Emulator) |
| `browser/m4-browser.mjs` | "Tiếp tục ghi" qua `C.fresh` (mọi lỗi đi qua lõi) | **CHƯA KIỂM THỬ** (cần Emulator + Playwright) |

Sau mỗi kịch bản đều đối soát: đầu phiếu, số dòng, SL từng dòng, tổng tiền, lũy kế PO, bút toán, trạng thái, D-10, D-11.
