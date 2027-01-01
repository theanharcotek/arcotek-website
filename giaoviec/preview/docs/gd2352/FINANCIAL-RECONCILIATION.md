# Đối soát tài chính – GĐ 2.3.5.2

## 1. 81 giá trị của bản sao GĐ 2.3.5
Công cụ: `tai-chinh/doi-chieu-gia-tri.mjs`. Kiểm thử FIN-01..14: **14/14 PASS MÔ PHỎNG**. Bản LEGACY chạy bằng CLI: 18/18 (Firestore giả lập + Auth Emulator thật).

| Nhóm | Số lượng | Nội dung |
|---|---:|---|
| A. Đã chuyển chính xác | 56 | items value/avg ×32, projects contract ×6, stock_moves amount ×18; khớp băm tại đích |
| B. Đã tồn tại ở đích, trùng khớp | 0 | (trong bản sao 2.3.5; MIX-02 kiểm riêng) |
| C. Xung đột | 0 | (MIX-03 kiểm riêng) |
| D. Chưa xác định nơi nhận | 0 | |
| E. Lịch sử cần lưu trữ | 7 | giá danh mục của vật tư chưa từng nhập |
| F. Tính lại được từ chứng từ gốc | 18 | giá dòng đơn mua ×9, giá danh mục ×9; khớp đơn giá trên phiếu nhận (vùng `kho.op`/`kho.price`) |
| G. Không hợp lệ cần phê duyệt | 0 | (lương / trường lạ sẽ vào G) |

25 giá trị chưa có nơi nhận (E 7 + F 18):
- truy xuất được từ báo cáo mã hóa bằng khóa hợp lệ; sai khóa thì báo `SAI_KHOA`, không tự bỏ qua;
- chỉ hiện giá trị cho người có quyền miền tương ứng (kho, kế toán, BGĐ); thiết kế, QLCT, kỹ thuật, thi công chỉ thấy `***`;
- mỗi giá trị có mã, đường dẫn gốc và đề xuất nơi nhận.

Quy trình xử lý từng giá trị:
1. **Đề xuất** – người có quyền xem miền đó.
2. **Duyệt** – Ban giám đốc, **khác** người đề xuất.
3. **Áp dụng** – ghi vùng riêng có kiểm trùng (khác giá trị thì không ghi đè), hoặc lưu trữ mã hóa, hoặc ghi bằng chứng tính lại.

Nhật ký mã hóa chỉ nối thêm, ghi người, giờ, lý do, kết quả. Không đưa tiền về vùng chung: nơi nhận ngoài `project_fin`, `project_budget`, `project_costs`, `project_findocs`, `item_costs`, `stock_move_costs` bị từ chối.

"Sạch" chỉ được xác nhận khi số giá trị chờ = 0. Biên bản ghi `giaTriChoXuLy`; còn giá trị chờ thì auth-cli trả mã 15.

**Kết quả trên dữ liệu giả: 25/25 đã xử lý, có phê duyệt; còn 0.** Trên dữ liệu thật: chưa thực hiện (chưa có quyết định và dữ liệu thật).

Khôi phục thủ công: `doi-chieu-gia-tri.mjs danh-sach` → `de-xuat` → `duyet` → `ap-dung` (xem HUONG-DAN-KHOI-PHUC-KHAN-CAP.md, mục 5).

## 2. 20 chỉ tiêu nghiệp vụ (từng dòng + tổng)
Công cụ: `tai-chinh/doi-soat-nghiep-vu.mjs`. Kiểm thử NV-01..06: **6/6 PASS MÔ PHỎNG**.

Các chỉ tiêu: HĐ, phụ lục, dự toán ban đầu, dự toán điều chỉnh, cam kết, thực tế, đã thanh toán, công nợ, tạm ứng, hoàn ứng, giá nhập, bình quân gia quyền, giá vốn xuất, SL tồn, giá trị tồn, hoàn trả, lợi nhuận, tỷ suất, bút toán đảo, phân bổ theo công trình và khoản mục.

Quy tắc so:
- VND so chính xác sau `Math.round` về đồng. Lệch 0,4 đồng → khớp; lệch 0,6 đồng → lệch (NV-04).
- Bình quân so đến 4 chữ số thập phân.
- **Hai sai lệch bù trừ nhau → FAIL** dù tổng vẫn khớp (NV-03).
- Sau kiểm kê cây, sao lưu và khôi phục phạm vi đã xác minh: 203 dòng khớp từng dòng (NV-06).

Dữ liệu giả bổ sung để đủ chỉ tiêu: 1 phụ lục HĐ, 1 phiếu hoàn trả vật tư.
