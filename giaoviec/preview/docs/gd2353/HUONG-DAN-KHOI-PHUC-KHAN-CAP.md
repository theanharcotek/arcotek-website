# Hướng dẫn khôi phục khẩn cấp – GĐ 2.3.5.3 (bổ sung cổng bằng chứng)

Giữ nguyên các bước 0–7 của GĐ 2.3.5.2. Điểm mới là **bước 4a (bắt buộc trước khi mở tài khoản hoặc cho ghi)**.

## 4a. Xác minh bằng chứng tài chính
Chỉ áp dụng khi đích đã qua chuyển đổi tài chính (bản sao cũ).

1. Chạy:
   ```
   node tai-chinh/xac-minh-bang-chung.mjs kiem --project <đích> --bao-cao <bc.enc> --json xac-minh.json
   ```
   - mã 0: đủ bằng chứng (56 chuyển · 18 tính lại theo chứng từ hiện hành · 7 lưu trữ · liên kết).
   - mã 16: thiếu / sai. Mỗi lỗi có mã, đường dẫn và hướng dẫn. Hệ thống **giữ bảo trì**.
2. Nếu mã lỗi là `LT_MAT` / `LT_HONG` / `LT_THIEU_MUC` / `NK_HONG` / `BC_KHONG_GIAI_MA`, phục hồi từ bản sao độc lập (ổ ngoại tuyến / SharePoint):
   ```
   node tai-chinh/xac-minh-bang-chung.mjs khoi-phuc-tu-ban-sao --bao-cao <bc.enc> --thu-muc <bản sao>
   ```
   - mã 17 = bản sao sai HMAC / SHA hoặc lệch (`BS_XUNG_DOT`): **không tự chọn**, lập quyết định 2 người.
   - Chạy lại lệnh `kiem`.
3. `CT_MAT` / `CT_DOI_SO_TIEN` (chứng từ): khôi phục `receipts/*` từ bản sao lưu. Không sửa số tay.
4. Khi `kiem` mã 0:
   - tài khoản: `node auth/auth-cli.mjs khoi-phuc … --bien-ban-tai-chinh <bb.json> --bao-cao <bc.enc> --ghi` (thiếu `--bao-cao` → mã 16);
   - mở ghi (chỉ demo-* / staging-*): `node tai-chinh/xac-minh-bang-chung.mjs mo-lai --project <đích> --bao-cao <bc.enc>`.
   - Với production: chủ doanh nghiệp tự triển khai Rules chính sau khi xem kết quả `kiem`.

## Lập bản sao độc lập định kỳ (sau mỗi lần xử lý giá trị tài chính)
```
node tai-chinh/xac-minh-bang-chung.mjs sao-ban-sao --bao-cao <bc.enc> --thu-muc "<ổ ngoại tuyến>\ARCOTEK-BANG-CHUNG"
```
