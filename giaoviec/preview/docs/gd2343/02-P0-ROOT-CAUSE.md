# P0 – Mất dữ liệu nhưng báo khôi phục thành công: nguyên nhân gốc và cách sửa

> GĐ 2.3.4.3 · nhánh `gd-2343` (từ `f0b3b24`, phiên bản đã kiểm thử độc lập) · ngày 31/12/2026 · **NO-GO production** · Firestore Emulator: **CHƯA CHẠY** ở môi trường Claude (tải bị chặn HTTP 403).

## Hiện tượng (QA sau vá 2342, Emulator 1.19.8)

`receipts/r/lines/ghost/evidence/f1` tồn tại, tài liệu cha `receipts/r/lines/ghost` đã xóa (hoặc chưa từng tạo). Quét trước → sao lưu toàn bộ → quét sau → khôi phục A: cả 4 lệnh mã 0, điểm VERIFIED, đối soát 0 sai lệch, nhưng đích **thiếu f1**. Giữ cha → đủ.

## Nguyên nhân gốc (đã tái hiện trên giả lập: `nhat-ky/p0-truoc-sua.txt`, 20/29 ca FAIL trên `f0b3b24`)

1. **Phát hiện cấu trúc chỉ đi qua tài liệu CÓ THẬT.** `quetCauTruc` lấy tài liệu của nhóm đã biết (`lines`) bằng `collectionGroup('lines')` rồi gọi `listCollections()` trên từng tài liệu trả về. `collectionGroup` không trả tài liệu không tồn tại → không ai gọi `listCollections` trên `ghost` → nhóm `evidence` (và mọi cấp dưới) **vô hình**. Nhánh `listDocuments` (thấy cha ảo) chỉ áp cho collection gốc nhỏ và cho thể hiện của nhóm NGOÀI sơ đồ đã thấy – không áp cho nhóm trong sơ đồ.
2. **Sao lưu, xác minh và đối soát cùng chung điểm mù.** Kế hoạch sao lưu lấy phạm vi từ chứng nhận quét → không có `evidence`. `xacMinhPhamVi` so MẪU trong chứng nhận với MẪU của bản sao → cả hai đều thiếu `evidence` → VERIFIED. Đối soát sau khôi phục so ĐÍCH với KẾ HOẠCH (đã thiếu) → 0 sai lệch.
3. **Xác minh theo mẫu, không theo đường dẫn.** Không có bước nào chứng minh "mọi tài liệu có tại mốc ở nguồn đều có trong bản sao".
4. Phát hiện thêm khi viết P0-08: collection gốc trùng tên nhóm con (`evidence/e4`) bị `collectionGroup` trả lần nữa → trùng tài liệu → chu kỳ lỗi xác minh. Đã sửa (`locNhom`).

## Cách sửa (sao-luu-lib.mjs)

- **Kiểm kê cây độc lập** (thay quét cấu trúc, giữ tên lệnh): duyệt từ gốc bằng RPC `ListDocuments(showMissing=true)` **có phân trang thật** (`pageSize`, `pageToken`) cho MỌI collection ở MỌI cấp, và `ListCollectionIds` cho MỌI tài liệu trả về – **kể cả tài liệu không tồn tại**. Không dùng `collectionGroup`, không dùng sơ đồ → thuật toán khác hẳn sao lưu (sao lưu: `collectionGroup` + `_u`). Mỗi mục ghi `[đường dẫn, tồn tại, createTime, updateTime]`, lưu bền từng trang, tiếp tục được.
- **Kiểm theo đường dẫn tại mốc P** (`kiemTheoDuongDan`): mọi tài liệu kiểm kê thấy, tạo ≤ P, phải có trong trạng thái bản sao; nếu sửa lần cuối ≤ P thì `updateTime` phải trùng (Firestore đổi `updateTime` ở mọi lần ghi → trùng `updateTime` ⇔ trùng nội dung tại mốc). Thiếu / khác → **INCOMPLETE**.
- **Cổng trước khi ghi** (`restoreRun`): VERIFIED theo mẫu không đủ; phải có kiểm kê phiên bản 3 và kiểm theo đường dẫn đạt. INCOMPLETE → mã 3, **đích không bị chạm**. Chứng nhận / kết quả xác minh kiểu cũ → UNVERIFIED (mã 3 trừ khi xác nhận khôi phục thử).
- **Lớp 3 sau khôi phục**: đích (duyệt cây) so với KIỂM KÊ NGUỒN (không phải kế hoạch) → tài liệu có tại mốc mà đích thiếu → `thieu-so-voi-kiem-ke-nguon`, mã 6.
- **Vô hiệu chứng nhận cũ**: `danhGiaCauTruc`, `don-dep`, `bao-cao`, `kiem-tra-phuc-hoi`, màn hình ứng dụng chỉ coi là "đã xác minh" khi `phienBan === 3`. Bản sao cũ KHÔNG bị xóa; báo "cần xác minh lại".
- Bản sao lập khi chưa biết nhánh: kiểm kê sau mốc cho **INCOMPLETE** (mã 9) – không tạo cảm giác an toàn giả.

## Tính nhất quán tại mốc và giới hạn còn lại

Kiểm kê có thể kéo dài nhiều lần / nhiều ngày; lập luận theo từng tài liệu vẫn đúng vì mỗi mục mang `createTime` / `updateTime` của chính nó. Giới hạn: tài liệu bị **xóa ngoài ứng dụng** giữa mốc P và lúc kiểm kê đi qua nó không thể chứng minh đã có trong bản sao (xóa qua ứng dụng có nhật ký `_xoa`). Ghi rõ trong 04-BACKUP-ARCHITECTURE.

## Bằng chứng

| Ca | Trên f0b3b24 (trước sửa) | Sau sửa | Thực tế sau sửa |
|---|---|---|---|
| P0-01 | PASS MÔ PHỎNG | PASS MÔ PHỎNG | VERIFIED, mã 0, đích 5 tài liệu, lớp 3 kiểm 5 |
| P0-02 | FAIL | PASS MÔ PHỎNG | VERIFIED, mã 0, đích 4 tài liệu, lớp 3 kiểm 4; kiểm kê trước: cha ảo 1 |
| P0-02b | FAIL | PASS MÔ PHỎNG | INCOMPLETE, mã 3, đích 0 tài liệu – PHẠM VI KHÔNG ĐỦ – dữ liệu tồn tại tại mốc nhưng NGOÀI phạm vi chuỗi sao lưu: receip |
| P0-03 | FAIL | PASS MÔ PHỎNG | VERIFIED, mã 0, đích 4 tài liệu, lớp 3 kiểm 4 |
| P0-03b | FAIL | PASS MÔ PHỎNG | VERIFIED, mã 0, đích 4 tài liệu, lớp 3 kiểm 4 |
| P0-04 | FAIL | PASS MÔ PHỎNG | VERIFIED, mã 0, đích 4 tài liệu, lớp 3 kiểm 4; cha ảo 2 |
| P0-05 | PASS MÔ PHỎNG | PASS MÔ PHỎNG | VERIFIED, mã 0, đích 7 tài liệu, lớp 3 kiểm 7 |
| P0-06 | PASS MÔ PHỎNG | PASS MÔ PHỎNG | VERIFIED, mã 0, đích 11 tài liệu, lớp 3 kiểm 11 |
| P0-07 | PASS MÔ PHỎNG | PASS MÔ PHỎNG | VERIFIED, mã 0, đích 4 tài liệu, lớp 3 kiểm 4 |
| P0-08 | FAIL | PASS MÔ PHỎNG | VERIFIED, mã 0, đích 7 tài liệu, lớp 3 kiểm 7 |
| P0-09 | PASS MÔ PHỎNG | PASS MÔ PHỎNG | VERIFIED, mã 0, đích 4 tài liệu, lớp 3 kiểm 4 |
| P0-10 | PASS MÔ PHỎNG | PASS MÔ PHỎNG | VERIFIED, mã 0, đích 34 tài liệu, lớp 3 kiểm 34 |
| P0-11 | FAIL | PASS MÔ PHỎNG | INCOMPLETE, mã 3, đích 0 tài liệu |
| P0-12 | PASS MÔ PHỎNG | PASS MÔ PHỎNG | VERIFIED, mã 0, đích 5 tài liệu, lớp 3 kiểm 5 |
| P0-13 | FAIL | PASS MÔ PHỎNG | VERIFIED, mã 0, đích 8 tài liệu, lớp 3 kiểm 8 |
| P0-14 | FAIL | PASS MÔ PHỎNG | VERIFIED, mã 0, đích 5 tài liệu, lớp 3 kiểm 5 |
| P0-15 | FAIL | PASS MÔ PHỎNG | VERIFIED, mã 0, đích 7 tài liệu, lớp 3 kiểm 7, chuỗi 4 bản |
| P0-16 | FAIL | PASS MÔ PHỎNG | 1 lần mất điện, tiếp tục → 44 tài liệu, 1 cha ảo = chạy liền |
| P0-17 | FAIL | PASS MÔ PHỎNG | VERIFIED, mã 0, đích 34 tài liệu, lớp 3 kiểm 34 |
| P0-18 | FAIL | PASS MÔ PHỎNG | mã 6: receipts/r/lines/zero thieu |
| P0-19 | FAIL | PASS MÔ PHỎNG | receipts/r/lines/b thieu; receipts/r/lines/c thua |
| P0-20 | FAIL | PASS MÔ PHỎNG | receipts/r/lines/a khac-kieu |
| P0-21 | FAIL | PASS MÔ PHỎNG | UNVERIFIED, mã 3, đích 0 tài liệu – ĐIỂM CHƯA XÁC MINH PHẠM VI TẠI MỐC – kết quả xác minh kiểu cũ (chỉ theo mẫu, ≤ 2.3.4 |
| P0-22 | PASS MÔ PHỎNG | PASS MÔ PHỎNG | INCOMPLETE, mã 3, đích 0 tài liệu |
| P0-23 | FAIL | PASS MÔ PHỎNG | 7 lần, tối đa 25 lượt/lần; giữa chừng: chặn mã 3; xong: VERIFIED, mã 0, đích 84 tài liệu, lớp 3 kiểm 84 |
| P0-24 | FAIL | PASS MÔ PHỎNG | mã 6: receipts/r/lines/ghost/evidence/f1 thieu |
| P0-25a | FAIL | PASS MÔ PHỎNG | deep: --kieu quet-cau-truc → 6 / --kieu full → 0 / --kieu quet-cau-truc → 6 / khoi-phuc → 0; đích có f1=true |
| P0-25b | PASS MÔ PHỎNG | PASS MÔ PHỎNG | control: --kieu quet-cau-truc → 6 / --kieu full → 0 / --kieu quet-cau-truc → 6 / khoi-phuc → 0; đích có f1=true |
| P0-25c | FAIL | PASS MÔ PHỎNG | deepnone: --kieu quet-cau-truc → 6 / --kieu full → 0 / --kieu quet-cau-truc → 6 / khoi-phuc → 0; đích có f1=true |

