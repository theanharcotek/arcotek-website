# FINANCIAL-WORKFLOW – Luồng ghi nhận chi phí, thanh toán, công nợ (giai đoạn 2.2)

> **Trạng thái hiện hành: GĐ 2.3.1 – NO-GO.** Kết luận, kết quả kiểm thử và rủi ro hiện hành nằm ở **GD2.3.1-BAO-CAO.md**. Các mục gắn nhãn **[LỊCH SỬ …]** chỉ để đối chiếu, **không còn hiệu lực** nếu mâu thuẫn với bản 2.3.1.

## GĐ 2.3.1 – nhận hàng theo dòng (thay FW-3 / QĐ 6 của 2.3)
Thiết kế và so sánh phương án: **RECEIPT-ARCHITECTURE.md**. Tóm tắt: mỗi dòng nhận là một giao dịch nhỏ, Rules kiểm lũy kế từng dòng (không phụ thuộc số dòng của đơn); phiếu có trạng thái "đang ghi" → "xong", ghi tiếp được khi mất kết nối; đề nghị vượt theo dòng; nhập kho theo đơn mua gắn phiếu nhận. Bút toán thực nhận theo dòng `rcv_{phiếu}_{dòng}`; tổng thực nhận của công trình lấy từ bút toán (số tiền do Rules kiểm), không lấy từ tổng ghi trên phiếu.

## [LỊCH SỬ 2.3 – xem 2.3.1] GĐ 2.3 – hoàn thiện
| Mục | Đã làm (bản xem trước) | Kiểm soát phía máy chủ (Rules 2.3 – chưa chạy Emulator) |
|---|---|---|
| **FW-1** Đơn đã duyệt nhưng mất kết nối trước khi ghi bút toán | Bút toán, sổ quỹ, sổ theo dõi nhận hàng ghi **trong cùng giao dịch** với bước duyệt cuối (`mutateTask` + `postingOps`). Mất kết nối → không có gì được ghi, bấm duyệt lại an toàn. Đơn cũ / thiếu quyền → màn Đối soát D-03 "Ghi bổ sung" (đọc trước, bỏ qua mục đã có) | Id cố định theo đơn; chỉ tạo mới; ghi lại cùng id bị từ chối |
| **FW-2** Thẩm quyền ghi chi phí | Chỉ người duyệt bước cuối (đúng giao dịch duyệt) hoặc người có `fin.actual.edit` của công trình | `approvingNow()`: trước giao dịch đơn chưa xong, sau giao dịch đã xong, người ghi là thành viên đơn; số tiền / khoản mục / công trình khớp đúng dòng phân bổ |
| **FW-3** Phiếu nhập kho ↔ đơn mua | `poId` + `poDq`; thực nhận giao thẳng dùng `receipts.dq` | `po_track` cộng đúng từng dòng, không âm, không vượt `ord + extra`; chống phát lại (nguồn phải được tạo mới trong cùng giao dịch) |
| **FW-4** Tổng phân bổ phía máy chủ | Giao diện phân bổ nhiều công trình / khoản mục khi tạo đơn mua giao thẳng và đề nghị thanh toán | `allocOk()`: ≤ 10 dòng, mỗi dòng > 0, cộng dồn đúng, dòng cuối ≤ giá trị chứng từ |
| **FW-5** Chứng từ cũ chưa có ID liên kết | Đối soát liệt kê đề nghị thanh toán có tham chiếu gõ tay; kế toán chọn đơn mua đúng + căn cứ → `doc_links` | Chỉ tạo mới, có người + căn cứ ≥ 5 ký tự, cả hai đơn đã duyệt |
| **QĐ 6** Nhận tối đa 100% SL đặt | Vượt phải gửi "Đề nghị nhận vượt" có lý do; BGĐ duyệt (không tự duyệt) → cộng `extra` | `po_over` chỉ BGĐ duyệt, người duyệt ≠ người đề nghị; `extra` chỉ tăng đúng `dq` khi đề nghị chuyển pending → approved trong cùng giao dịch |

Giới hạn còn lại: đơn mua > 15 dòng không có sổ theo dõi tự động (phải tách đơn); phân bổ > 10 dòng không hỗ trợ; đơn trước 2.3 không có `alloc` → kế toán ghi bút toán nhập tay (m_) có tham chiếu.


> Phần sổ sách (bút toán, cam kết, thực nhận, thanh toán, đảo) đã cài đặt và kiểm thử trên bản xem trước (PASS mô phỏng).
> **Chưa có giao diện nhập phân bổ nhiều dòng** (nhiều công trình / nhiều khoản mục trên một chứng từ). Dữ liệu và kiểm tra đã hỗ trợ (mục 5), giao diện dự kiến làm ở giai đoạn sau.

## 1. Bảy chỉ tiêu tách bạch

| # | Chỉ tiêu | Nguồn dữ liệu | Có phải chi phí? |
|---|---|---|---|
| 1 | **Dự toán** | `project_budget` (ban đầu + điều chỉnh đã duyệt) | Không – kế hoạch |
| 2 | **Cam kết** | `project_costs` `kind:'commit'` (đơn mua giao thẳng đã duyệt) − đã thực nhận − giải phóng khi đóng đơn | Không – nghĩa vụ sắp phát sinh |
| 3 | **Chi phí thực tế** | `project_costs` `kind:'actual'` (xuất kho, hoàn trả, thực nhận, thanh toán chi phí trực tiếp, nhập tay đã xác nhận, đảo) | **Có** |
| 4 | **Đã thanh toán** | `fin_tx` `type:'payment'` | Không – dòng tiền |
| 5 | **Công nợ phải trả NCC** | Σ thực nhận theo đơn mua − Σ thanh toán liên kết đơn mua đó | Không |
| 6 | **Tạm ứng** | `fin_tx` `type:'advance'` | Không |
| 7 | **Hoàn ứng** | `fin_tx` `type:'settle'` / `'refund'` | Không (chi phí nằm ở dòng thanh toán quyết toán) |

Tab **Dự toán & chi phí** hiển thị 7 chỉ tiêu riêng, kèm "Dự kiến tổng chi = thực tế + cam kết còn lại". Mỗi chỉ tiêu chỉ hiện với người có quyền tương ứng. Kiểm thử C10.

## 2. Mua nhập kho
1. Đề nghị mua (nhận hàng: **Nhập kho**) được duyệt → **không ghi gì** vào công trình.
2. Phiếu nhập kho → tăng tồn, cập nhật giá bình quân (INVENTORY-COSTING). Không phải chi phí công trình.
3. Phiếu xuất cho công trình → bút toán `px_<phiếu>` (actual, khoản Vật tư) = giá trị xuất, **cùng giao dịch** với phiếu.
4. Hoàn trả → bút toán `pn_<phiếu>` âm, theo đơn giá phiếu xuất gốc.
5. Thanh toán cho NCC (chọn đơn mua bằng ID) → `fin_tx pay_<đơn>`, **không** ghi chi phí. Công nợ chỉ có khi đơn mua có thực nhận; với hàng nhập kho, công nợ NCC theo dõi theo đơn mua (xem mục 7, rủi ro FW-3).

## 3. Mua giao thẳng công trình
| Sự kiện | Ghi nhận | Kiểm thử |
|---|---|---|
| Đề nghị mua (nhận hàng: **Giao thẳng công trình**) duyệt xong | Bút toán **cam kết** `c_<đơn>_<n>` theo phân bổ | C01 |
| Xác nhận thực nhận (có thể nhiều lần) | `receipts/{id}` + bút toán **thực tế** `rcv_<id>` = Σ SL thực nhận × đơn giá thực tế | C02 |
| Giao thiếu | Còn thiếu = đặt − đã nhận; cam kết còn lại giảm theo phần đã nhận | (hiển thị) |
| Nhận vượt | Chặn nếu cộng dồn vượt 110% SL đặt | C03 |
| Trả hàng NCC | Thực nhận với SL **âm** → chi phí âm | C04 |
| Thay đổi giá | Đơn giá thực tế nhập khi xác nhận thực nhận (được khác giá đặt) | Dữ liệu mẫu: lần 2 tăng 5% |
| Hủy đơn / đóng phần còn lại | Bút toán cam kết âm `cx_<đơn>` giải phóng phần chưa nhận; **không xóa** đơn hay bút toán | C05 |
| Thanh toán NCC | `fin_tx` liên kết đơn mua bằng ID; giảm công nợ; không ghi chi phí lần 2 | C06 |

## 4. Thanh toán / tạm ứng / hoàn ứng
- **Đề nghị tạm ứng** duyệt xong → `fin_tx adv_<đơn>` (không phải chi phí).
- **Đề nghị thanh toán** duyệt xong:
  - Luôn ghi `fin_tx pay_<đơn>`.
  - Có chọn **đơn mua** (`refpo`): không ghi chi phí.
  - Không chọn đơn mua: ghi chi phí thực tế `tt_<đơn>_<n>` theo phân bổ (khoản mục chọn trong đơn).
  - Có chọn **đơn tạm ứng** (`refadv`) và số đã tạm ứng: ghi `fin_tx set_<đơn>` để giảm tạm ứng chưa quyết toán.
- Liên kết bằng **ID**: ô chọn chỉ liệt kê đơn đã duyệt. Đơn tạm ứng chỉ liệt kê đơn của chính người lập. Không gõ số đơn bằng chữ.
- **Thanh toán nhiều đợt**: nhiều đề nghị thanh toán cùng trỏ một đơn mua; công nợ = thực nhận − Σ các đợt.
- **Gọi lại / duyệt lại không ghi trùng**: id bút toán cố định theo đơn; Rules chỉ cho tạo mới (C07).

## 5. Phân bổ nhiều công trình, nhiều khoản mục
- Dữ liệu: `form.data.alloc = [{ projectId, cat, amount }]`. Không có `alloc` thì mặc định 1 dòng (công trình của đơn, khoản mục đã chọn, toàn bộ giá trị).
- `allocOf()` từ chối khi tổng phân bổ > giá trị chứng từ (C08). Phần chưa phân bổ là chi phí chung chưa gán công trình.
- **Giới hạn:** Rules không cộng được các dòng phân bổ (không có vòng lặp). Kiểm tra tổng nằm ở trình duyệt và ở bước Kế toán xác nhận. Muốn chặn tuyệt đối ở máy chủ cần Cloud Functions (gói Blaze), xem PRODUCTION-READINESS.
- **Giao diện nhập nhiều dòng phân bổ: chưa làm.**

## 6. Điều chỉnh, đảo giao dịch, lịch sử
- Không sửa số tiền, không xóa bút toán đã ghi (Rules W20, W21).
- Sai thì **đảo**: tạo `r_<id gốc>` với số tiền đúng bằng âm bản gốc, có lý do. Mỗi bút toán chỉ đảo được một lần (C09, W22, W23). Sau đó ghi bút toán đúng.
- Bút toán nhập tay của Quản lý CT ở trạng thái **chờ xác nhận**; chỉ người có `fin.actual.confirm` (Kế toán, BGĐ) xác nhận. Sau khi xác nhận chỉ còn cách đảo.
- Điều chỉnh dự toán: subcollection `adjustments`, chỉ thêm, duyệt một lần, không tự duyệt.

## 7. Rủi ro còn lại
| Mã | Rủi ro | Hướng xử lý |
|---|---|---|
| FW-1 | Bút toán do trình duyệt người duyệt ghi sau khi đơn hoàn tất; nếu mất mạng giữa chừng thì đơn đã duyệt nhưng thiếu bút toán | Màn "Đối soát chứng từ ↔ bút toán" cho kế toán (DATA-INTEGRITY D-03); về lâu dài dùng Cloud Functions |
| FW-2 | Người duyệt cuối không có quyền tài chính vẫn ghi được `c_`/`tt_`/`fin_tx` (Rules dựa trên tư cách thành viên đơn) | Chấp nhận vì số tiền đúng bằng đơn họ đã xem; hoặc chuyển bước ghi sổ cho kế toán |
| FW-3 | Công nợ NCC cho hàng **nhập kho** chưa có chứng từ "nhập theo đơn mua" liên kết ID | Bổ sung trường `poId` vào phiếu nhập kho (giai đoạn sau) |
| FW-4 | Tổng phân bổ chỉ kiểm tra phía trình duyệt | Kế toán xác nhận; Cloud Functions |
| FW-5 | Dữ liệu cũ có `refmua` dạng chữ | Migration: khớp theo mã đơn, liệt kê dòng không khớp để xử lý tay |
