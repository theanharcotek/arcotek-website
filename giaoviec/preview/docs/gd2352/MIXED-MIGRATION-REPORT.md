# Báo cáo chuyển đổi dữ liệu hỗn hợp (MIX) – GĐ 2.3.5.2

Tệp: `staging/scripts/tai-chinh/mix-tests.mjs`. Cùng tệp chạy được trên Emulator thật: `--emulator`, với `FIRESTORE_EMULATOR_HOST=127.0.0.1:<cổng>`.

| Môi trường | Kết quả |
|---|---|
| Firestore giả lập | **18/18 PASS MÔ PHỎNG** |
| Emulator | **CHƯA KIỂM THỬ** |
| Giả Admin (chỉ kiểm bộ chuyển Admin SDK, không phải Emulator) | 18/18 |

Mỗi ca có **kiểm kê độc lập trước và sau**: đọc toàn bộ CSDL, đếm hồ sơ theo khóa. Xem `ket-qua-claude/mix.json`.

| Ca | Nội dung | Kỳ vọng / kết quả |
|---|---|---|
| MIX-00 | Tái hiện đúng ca QA (mixed.mjs, cùng API) | existing + legacy, đối soát sạch (bản cũ: chỉ legacy) |
| MIX-01 | Nguồn 1, đích 1, khác ID | giữ cả 2 |
| MIX-02 | Cùng ID, cùng nội dung | 1 bản ghi |
| MIX-03 | Cùng ID, khác metadata | mã 10, CSDL không đổi; sau quyết định 2 người: giữ đích, bản nguồn lưu `_xungDot` |
| MIX-04 / 04b | Cùng tên khác ID; không ID, cùng tên khác dung lượng | giữ cả 2 |
| MIX-05 | 100 + 100 (10 trùng hệt) | 190, không trùng |
| MIX-06 | 12 công trình | đủ, giá trị HĐ cũ vào `legacy` |
| MIX-07 | Thêm hồ sơ vào đích và nguồn giữa đọc và ghi | tiền điều kiện chặn → đọc lại → đủ 4 |
| MIX-08 | Mất mạng ở lô 3 | dừng; chạy lại → đủ, không trùng |
| MIX-09 | Dừng sau 1 lô, tiến trình mới chạy tiếp | đối soát đủ 4 đơn vị |
| MIX-10 | Chạy lại sau thành công | 0 lệnh ghi, CSDL y hệt |
| MIX-11 | Cố tình xóa 1 hồ sơ đích | FAIL `mat-lien-ket-ho-so-co-truoc project_findocs/test1#docs[id:C]` |
| MIX-12 / 12b | Đổi nội dung 1 hồ sơ; đổi legacy; mất trường có trước | FAIL kèm đường dẫn |
| MIX-13 | Đích có hồ sơ tài chính; nguồn có cả thường và tài chính | thường ở lại vùng chung |
| MIX-14 | Đổi thành viên công trình và quyền hồ sơ giữa chừng | giữ thay đổi mới |
| MIX-15 | Bản sao trước 2.3.5.1 (4f0920b) qua kiểm kê cây, sao lưu, khôi phục phạm vi đã xác minh, rồi trộn dữ liệu mới | 65 rò rỉ, 57 chuyển (56 + 1 hồ sơ), 25 chờ, không mất hồ sơ |

Các trường được bảo toàn nguyên vẹn (so từng hồ sơ): File ID, mã công trình, tên, loại, thư mục, dung lượng, MIME, người tải, ngày tạo, ngày cập nhật, phiên bản, mã toàn vẹn, quyền, liên kết chứng từ/công việc, nguồn gốc trước chuyển đổi.
