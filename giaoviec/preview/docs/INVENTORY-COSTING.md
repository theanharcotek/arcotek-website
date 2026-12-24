# INVENTORY-COSTING – Tính giá vật tư xuất kho (giai đoạn 2.3)

> **Trạng thái hiện hành: GĐ 2.3.1 – NO-GO.** Kết luận, kết quả kiểm thử và rủi ro hiện hành nằm ở **GD2.3.1-BAO-CAO.md**. Các mục gắn nhãn **[LỊCH SỬ …]** chỉ để đối chiếu, **không còn hiệu lực** nếu mâu thuẫn với bản 2.3.1.

## GĐ 2.3.1
Giá trị tồn đầu kỳ khi chuyển đổi **không** suy từ giá nhập gần nhất × SL; chỉ lấy từ số dư đã được thủ kho + kế toán xác nhận (DATA-INTEGRITY). Dòng phiếu kho cũ thiếu giá được đánh dấu `priceMissing` trong sổ giá legacy.

## GĐ 2.3
- **Quyết định 1 – đã chốt:** giá xuất kho = **bình quân gia quyền sau mỗi lần nhập** (giữ nguyên thuật toán 2.2). Lựa chọn "giá nhập gần nhất" vẫn còn trong Cài đặt cho tới khi vận hành thật; đề xuất khóa lựa chọn sau khi GO.
- **Phiếu nhập theo đơn mua (FW-3):** phiếu nhập kho chọn đơn mua "Nhập kho" đã duyệt → dòng phiếu gắn dòng đơn (`poLine`), SL cộng vào `po_track` **cùng giao dịch** với phiếu, sổ giá, tồn kho; vượt 100% SL đặt (+ phần vượt BGĐ đã duyệt) bị chặn ở giao diện, giao dịch và Rules.
- **Sổ kho liên tục:** dữ liệu mẫu được dựng lại theo đúng thuật toán (thêm phiếu "Tồn đầu kỳ"); màn Đối soát D-01 / D-02 kiểm tồn đầu phiếu sau = tồn cuối phiếu trước, tồn danh mục = sổ kho = sổ giá.
- Phân trang lịch sử kho: 100 phiếu mới nhất theo dõi trực tiếp; "Tải thêm" đọc 1 lần 100 phiếu cũ hơn.


> Đã cài đặt trên nhánh `ui-v2`, kiểm thử trên bản xem trước (PASS mô phỏng). Chưa áp dụng cho dữ liệu thật.

## 1. Quyết định cần chốt trước khi vận hành
**Cài đặt → Tính giá xuất kho**, chỉ người có quyền `kho.config` (mặc định: Ban giám đốc):

| Phương pháp | Trạng thái | Ghi chú |
|---|---|---|
| **Bình quân gia quyền sau mỗi lần nhập** | **Mặc định, đã cài đặt** | Phù hợp vật tư PCCC nhập nhiều lần với giá dao động |
| Giá nhập gần nhất | Đã cài đặt, chỉ để đối chiếu | Làm giá trị tồn lệch so với thực tế; không khuyến nghị |
| Nhập trước – xuất trước (FIFO) | Thiết kế (mục 6), **chưa cài đặt** | Cần lưu từng lô nhập |

Đổi phương pháp:
- Không tính lại các phiếu đã lập.
- Có lịch sử (người đổi, thời điểm, từ → sang, lý do).
- Đã có phiếu kho thì bắt buộc ghi lý do.
- Thủ kho không đổi được (kiểm thử K10).

## 2. Dữ liệu lưu cho từng dòng phiếu (`stock_move_costs/{moveId}.lines[]`)

| Trường | Ý nghĩa |
|---|---|
| `qOpen`, `vOpen` | Tồn đầu, giá trị tồn đầu (trước phiếu) |
| `qIn`, `pIn`, `vIn` | Số lượng nhập, đơn giá nhập, giá trị nhập |
| `qOut`, `pOut`, `vOut` | Số lượng xuất, **đơn giá xuất tại thời điểm lập phiếu**, giá trị xuất |
| `qClose`, `vClose`, `avgClose` | Tồn cuối, giá trị tồn cuối, đơn giá bình quân sau phiếu |
| `round` | Chênh lệch làm tròn được hấp thụ (khi xuất hết) |

Thông tin chung của phiếu: `method`, `total`, `retOf` (phiếu xuất gốc, với phiếu hoàn trả), `returned` (SL đã hoàn trả theo vật tư, chỉ có ở phiếu xuất), `at`, `by`.

Trạng thái hiện hành của từng vật tư (`item_costs/{itemId}`): `qty`, `value`, `avg`, `last`, `method`, `updatedAt`, `by`. Số lượng chính thức vẫn nằm ở `items.qty` (ai cũng xem được). `item_costs.qty` là bản sao để đối soát; lệch giữa hai nơi sẽ được cảnh báo.

## 3. Công thức

- **Nhập** (q, p): `vIn = round(q × p)`; `qClose = qOpen + q`; `vClose = vOpen + vIn`; `avg = vClose / qClose`.
- **Xuất** (q): `pOut = avg` tại thời điểm lập phiếu (hoặc giá gần nhất nếu chọn phương pháp đó); `vOut = round(q × pOut)`.
  - **Xuất hết** (`qClose = 0`), hoặc `vOut` vượt giá trị còn lại: `vOut = vOpen`, toàn bộ giá trị còn lại đi theo phiếu. `round` ghi phần chênh lệch làm tròn, giá trị tồn về đúng 0 (kiểm thử K09).
- **Hoàn trả từ công trình**: bắt buộc chọn **phiếu xuất gốc**; đơn giá = `pOut` của dòng tương ứng trong phiếu gốc (kiểm thử K06). Số lượng hoàn trả cộng dồn không vượt số đã xuất (kiểm thử K07). `returned` của phiếu gốc được cập nhật trong cùng giao dịch, tránh hai người cùng hoàn trả vượt.
- **Kiểm kê**: thừa → nhập theo đơn giá bình quân hiện hành; thiếu → xuất theo đơn giá bình quân.
- **Làm tròn**: giá trị đến đồng; số lượng 3 chữ số thập phân; đơn giá bình quân lưu không làm tròn để không cộng dồn sai số.

## 4. Bất biến và kiểm soát

| Kiểm soát | Cách thực hiện | Kiểm thử |
|---|---|---|
| Không tồn âm | Giao dịch đọc tồn hiện tại; thiếu thì từ chối cả phiếu | K08 |
| Giá nhập mới không đổi giá trị lịch sử | Phiếu cũ lưu `pOut`/`vOut` cố định; Rules cấm sửa `stock_move_costs` (trừ `returned`) | K05, W28 |
| Phiếu kho luôn có sổ giá | Rules: tạo `stock_moves` cần `existsAfter(stock_move_costs)` và ngược lại | W26, W27 |
| Chi phí vật tư công trình khớp phiếu | Bút toán `px_`/`pn_` ghi cùng giao dịch, số tiền = `total` | K04, K06 |
| Hai người lập phiếu cùng lúc | `runTransaction` đọc `items`, `item_costs` và phiếu gốc; Firestore tự chạy lại khi xung đột | **CHƯA KIỂM THỬ** (mock không mô phỏng tranh chấp) |
| Người lập phiếu phải có quyền giá | `saveMove` yêu cầu `kho.op` + `kho.price`; Rules tương ứng | W27 |

## 5. Tồn đầu khi chuyển đổi dữ liệu thật
Dữ liệu cũ chỉ có `items.price` (giá nhập gần nhất) và `items.qty`. Khi migration:
1. Chốt ngày khóa sổ, tạm dừng nhập / xuất (DEPLOYMENT-PLAN bước 3).
2. Kiểm kê thực tế (khuyến nghị), hoặc chấp nhận số lượng trên hệ thống.
3. Giá trị tồn đầu = `qty × price`, tạo phiếu "Tồn đầu kỳ" (loại `open`) cho từng vật tư, ghi `item_costs` theo bình quân.
4. Đối soát: tổng giá trị tồn đầu = Σ `qty × price` trước chuyển đổi, chênh lệch phải bằng 0.
5. Phiếu kho cũ **không** tính lại giá (giữ nguyên lịch sử); giá cũ được chuyển sang `stock_move_costs` dạng `{ items: [{ itemId, price }] }` và đánh dấu `legacy: true`.

## 6. Thiết kế FIFO (chưa cài đặt)
- `item_lots/{itemId}/lots/{lotId}`: `{ qIn, qLeft, price, inMove, at }`.
- Xuất: lấy lần lượt các lô cũ nhất còn hàng; `pOut` = giá trị các lô / SL; lưu danh sách lô đã dùng trong dòng phiếu.
- Hoàn trả: trả về đúng các lô của phiếu xuất gốc.
- Chi phí đọc / ghi tăng theo số lô; cần giới hạn số lô mở cho mỗi vật tư.

## 7. Kết quả kiểm thử (mô phỏng)

| Mã | Nội dung | Kết quả |
|---|---|---|
| K01 | Nhập 10 @ 60.000: tồn 180 / 8.100.000 → BQ 45.789,47 | PASS mô phỏng |
| K02 | Xuất 3 theo BQ tại thời điểm lập: 137.368 đ | PASS mô phỏng |
| K03 | Đủ trường tồn đầu, nhập, BQ, xuất, tồn cuối | PASS mô phỏng |
| K04 | Chi phí công trình = giá trị xuất, cùng giao dịch | PASS mô phỏng |
| K05 | Giá nhập mới không đổi phiếu cũ | PASS mô phỏng |
| K06 | Hoàn trả theo đơn giá phiếu xuất gốc | PASS mô phỏng |
| K07 | Chặn hoàn trả vượt SL đã xuất | PASS mô phỏng |
| K08 | Chặn tồn âm | PASS mô phỏng |
| K09 | Xuất hết → giá trị tồn = 0 | PASS mô phỏng |
| K10 | Thủ kho không đổi được phương pháp | PASS mô phỏng |
| — | Tranh chấp đồng thời, tồn đầu từ dữ liệu thật, FIFO | CHƯA KIỂM THỬ |
