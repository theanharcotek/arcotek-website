# ĐỌC TRƯỚC – Gói kiểm thử độc lập GĐ 2.3.5.4

## Thông tin gói
- Nhánh `gd-2354`, tính từ `761937c`. Commit cuối: xem `COMMIT.txt`.
- Dữ liệu giả, chỉ dùng project `demo-*`.
- Gói KHÔNG chứa khóa thật, mật khẩu, token hay tài khoản dịch vụ.
- Firestore Emulator: **CHƯA CHẠY** ở phía Claude (tải bị chặn 403). Mọi kết quả Claude gửi kèm là PASS MÔ PHỎNG (`ket-qua-claude/`).

## Thứ tự kiểm đề nghị
1. `bash CHAY-KIEM-THU-2354.sh`
   - Hồi quy, không cần Emulator.
   - 50 bộ; riêng `rules-chi-phi` trả mã 1. Đây là cảnh báo của mô hình tĩnh xấu nhất: 2 cặp vượt 1.000.
2. `cd giaoviec/preview/security && npm run test:vi-phan`
   - 4 bộ Rules cho 0 khác quyết định so với baseline 2352.
   - 8/8 đột biến bị phát hiện.
   - Tái hiện được P1.
3. `bash CHAY-KIEM-THU-2354.sh emulator`
   - Cần Java 21+.
   - Chạy E1 (1.094 ca; tài chính chia 4 nhóm), E2–E5, KB200, MIX, LEGACY, BANG-CHUNG, DIEN-TAP, CHINH-THUC, LAP.
   - Kết quả đọc máy được nằm ở `lan-chay-2354/*/ket-qua-tong-hop.json`.
   - Muốn kiểm không phụ thuộc thứ tự: đặt `NHOM_THU_TU=nguoc` hoặc `NHOM_THU_TU=xao`.

## Tài liệu
| Tệp | Nội dung |
|---|---|
| `GD2.3.5.4-BAO-CAO.md` | Báo cáo chính |
| `TEST-CHECKLIST.md` | Danh mục kiểm |
| `HUONG-DAN-CHAY-LAI.md` | Lệnh chạy |
| `TRANG-THAI-EMULATOR.txt` | Trạng thái Emulator |
| `performance/du-bao-2354.md` | Dự báo |
