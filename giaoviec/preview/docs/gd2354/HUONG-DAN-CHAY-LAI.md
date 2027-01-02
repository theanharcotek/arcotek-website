# Lệnh chạy lại GĐ 2.3.5.4

Chuẩn bị: Node 22, `npm ci` trong `giaoviec/preview/security` và trong `giaoviec/preview/staging/scripts`.

## Hồi quy không cần Emulator
- Chạy: `bash CHAY-KIEM-THU-2354.sh` (Windows: `CHAY-KIEM-THU-2354.bat`).
- Kết quả: `giaoviec/preview/ket-qua-hoi-quy-2354/TOM-TAT.txt`.

## Rules
Các lệnh chạy trong `giaoviec/preview/security`:

| Lệnh | Việc làm |
|---|---|
| `npm run gen` | Sinh lại 4 bộ Rules |
| `npm run check` | Kiểm 4 bộ khớp mô hình quyền |
| `npm run test:vi-phan` | Vi phân + 8 đột biến + tái hiện P1 |
| `node tools/rules-vi-phan.mjs --cu baseline/rules-2352/firestore.rules --moi baseline/rules-2353/firestore.rules` | Tái hiện lỗi `list + list` của bản 2353 |
| `node tools/rules-cost.mjs --so-sanh baseline/rules-2353/firestore.rules` | Mô hình tĩnh xấu nhất |

## Emulator (cần Java 21+)
- Chạy tất cả: `bash CHAY-KIEM-THU-2354.sh emulator`
- Chạy một pha, ví dụ `E1`: `bash CHAY-KIEM-THU-2354.sh emulator E1`
- Đảo thứ tự 4 nhóm tài chính: `NHOM_THU_TU=nguoc bash CHAY-KIEM-THU-2354.sh emulator E1`
- Tự kiểm bộ chạy: `bash staging/scripts/qa-emulator/tu-kiem-bo-chay-2354.sh`

## Khôi phục với ngân sách
Lệnh mẫu, chỉ dùng trên Emulator hoặc Staging:
```
node khoi-phuc.mjs --project demo-x --thu-muc sao-luu --che-do A --ghi --khac-project \
  --so-ngan-sach so-ngan-sach --ghi-truoc-su-co <số từ Usage> --doc-truoc-su-co <số từ Usage>
```
- Mã 11 (PAUSED): chạy lại đúng lệnh này vào ngày hạn mức sau (đặt lại 15:00 giờ VN).

## Vá chuỗi
`node va-chuoi.mjs --thu-muc sao-luu [--kiem-thu]`
- 0 lượt đọc Firestore.
- Các bản cũ giữ nguyên, không bị xóa.
