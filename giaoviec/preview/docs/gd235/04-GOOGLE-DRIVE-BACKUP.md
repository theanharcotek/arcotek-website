# 04 – Sao lưu và phục hồi nội dung Google Drive (GĐ 2.3.5)

## 1. Vấn đề của 2.3.4.3
Bản sao Firestore chỉ chứa **đối tượng tệp** `{id, name, size, mime, url}` trong `tasks.files`, `projects.docs`, phiếu, tin nhắn… Nội dung tệp (bản vẽ DWG, PDF, ảnh, hợp đồng) **chưa** được sao lưu. Mất Drive = mất hồ sơ.

## 2. Kiến trúc đã làm
| Thành phần | Tệp | Ghi chú |
|---|---|---|
| Thư viện | `staging/scripts/drive/drive-lib.mjs` | kiểm kê, sao lưu gia tăng, xác minh, khôi phục, ánh xạ ID, cập nhật liên kết, kiểm tra sau khôi phục |
| Adapter Drive thật | `drive/drive-google.mjs` | Drive API v3 REST, OAuth (tệp `DRIVE_OAUTH_FILE` **ngoài repo**). **CHƯA KIỂM THỬ trên tài khoản thật** |
| Adapter giả lập | `drive/drive-gia-lap.mjs` | đủ hành vi: Changes API, phân trang, Range, tải lên theo phiên, mất quyền, xóa, đổi tên, hỏng nội dung, Google Docs |
| Lệnh | `drive/drive-cli.mjs` | `sao-luu`, `kiem-tra`, `bao-cao` (CSV kiểm kê), `khoi-phuc` (mặc định chạy thử) |
| Bộ thử | `drive/drive-tests.mjs` (DRV-01..12), `drive/drive-file-lon-tests.mjs` (1 KB → 2 GB) | PASS MÔ PHỎNG |

**Vì sao không dùng Apps Script cho sao lưu tệp:** Apps Script giới hạn 6 phút / lần chạy, 90 phút trigger / ngày (tài khoản thường), `UrlFetch` 50 MB / lần gọi; `download_` hiện tại giới hạn 10 MB. Không phù hợp cho tệp lớn → công cụ **Node.js chạy trên máy công ty** (miễn phí).

## 3. Kho nội dung
- Lưu theo **SHA-256 nội dung** (`DRIVE/noi-dung/ab/<sha>.enc`): một tệp được nhiều đối tượng tham chiếu, hoặc trùng nội dung, chỉ lưu **một** bản.
- **Mã hóa AES-256-GCM** theo khối 8 MiB, AAD = `sha#chỉ-số-khối` (chống tráo khối); khóa dẫn xuất **scrypt** từ cụm mật khẩu ≥ 12 ký tự (khuyên ≥ 16), muối trong `kho.json`, tệp kiểm khóa `kiem-tra-khoa.bin` → sai khóa bị từ chối ngay (`SAI_KHOA`).
- Kiểm kê `DRIVE/kiem-ke.json`: ID gốc, ID sau phục hồi, thư mục, cha, tên, đường dẫn tương đối, MIME, dung lượng, thời gian tạo / sửa, version, MD5 gốc (Drive `md5Checksum`), SHA-256 bản sao, mã công trình / công việc / chứng từ, các đối tượng Firestore tham chiếu, quyền (để đối chiếu, **không** để mở lại), lần sao lưu, trạng thái xác minh / phục hồi, lịch sử phiên bản đã thấy.

## 4. Phân loại (lệnh `bao-cao`)
`DANG_DUNG` (đang được sử dụng) · `MO_COI` (không còn liên kết – **không bao giờ tự xóa**) · `MAT` (Firestore tham chiếu nhưng không có trên Drive) · `KHONG_QUYEN` (mất quyền – **không** coi là đã xóa) · `NOI_DUNG_DOI` (cần tải lại) · `CHUA_SAO_LUU` · `CHI_DUONG_DAN` (chỉ có liên kết, không có nội dung) · `DA_XAC_MINH` · `NHIEU_THAM_CHIEU` · `XOA_O_NGUON` (đã xóa ở Drive – **bản sao được giữ**).

## 5. Sao lưu gia tăng
1. Lần đầu: lấy `startPageToken` **trước**, rồi duyệt cây phân trang.
2. Lần sau: Changes API từ mốc; **mốc chỉ ghi khi xử lý xong toàn bộ** (gián đoạn → lần sau làm lại từ mốc cũ, không bỏ sót).
3. Chỉ tải khi: tệp mới, MD5 / version đổi, bản sao hỏng / thiếu. Đổi tên / di chuyển → chỉ cập nhật kiểm kê (không tải lại).
4. `removed` / lỗi truy cập → hỏi lại `meta`: mất quyền → `KHONG_QUYEN`; xóa → `XOA_O_NGUON`; **bản sao không bị xóa**.
5. Tải theo khối 8 MiB bằng HTTP Range; mất mạng → giữ phần đã tải (`.phan` + trạng thái), lần sau tải tiếp; cắt khối dở; so MD5 với Drive.
6. Thử lại có giới hạn (4 lần, lùi dần); lỗi ghi nhật ký; lỗi mạng dừng lần chạy (mã 4) để chạy lại.
7. Duyệt lại toàn bộ định kỳ (`--duyet-lai`) để đối chiếu.

## 6. Google Docs / Sheets / Slides
Không có tệp nhị phân gốc → **xuất** sang `.docx / .xlsx / .pptx` (Drawing → PDF) khi sao lưu. Giới hạn (ghi rõ):
- Xuất qua API tối đa **10 MB** / tệp (quá → ghi lỗi, cần tải tay bằng Google Takeout).
- **Không** giữ lịch sử phiên bản, bình luận, đề xuất chỉnh sửa, người chỉnh sửa, liên kết nội bộ, macro Apps Script gắn kèm.
- Khôi phục thành **tệp Office** (không tự chuyển lại Google Docs). Quyền chia sẻ **không** được mở lại tự động.

## 7. Khôi phục
- Phạm vi: `--tep id[,id]` · `--thu-muc id` · `--cong-trinh ACT-…` · `--cong-viec id` · `--chung-tu id` · `--tat-ca`.
- Luôn vào **thư mục đích MỚI**; từ chối thư mục gốc đang dùng (`GHI_DE`). Tạo lại cây thư mục cần thiết, lưu **bảng ánh xạ** `oldFolderId → newFolderId`, `oldFileId → newFileId` (`DRIVE/anh-xa-id.json`), chạy lại được (bỏ qua tệp đã khôi phục), mỗi tệp tải lên **một lần** dù nhiều tham chiếu.
- Tải lên theo phiên (resumable), từng khối, gửi lại khối lỗi.
- Tệp mới **riêng tư**; không gọi `permissions.create`; không bật "bất kỳ ai có liên kết".
- `capNhatLienKet` sửa liên kết trong Firestore **chỉ trên CSDL phục hồi cô lập** (`demo-*`, `staging-*`); production bị từ chối.
- **Kiểm tra độc lập** (đọc lại từ đích, không dùng kho): mở được, đúng tên, đúng SHA-256, đúng thư mục cha, không có quyền `anyone/domain`, Firestore không còn trỏ ID cũ.

## 8. Phạm vi quyền (tối thiểu)
Sao lưu: `drive.readonly`. Khôi phục: `drive.file` (chỉ thấy tệp do công cụ tạo). Không xin `drive` toàn quyền.

## 9. Kết quả kiểm thử (GĐ 2.3.5, môi trường Claude)
| Bộ | Kết quả | Môi trường |
|---|---|---|
| DRV-01..12 | 12/12 PASS MÔ PHỎNG | Drive giả lập |
| Tệp lớn 1 KB, 1 MB, 10 MB, 50 MB, 100 MB, 500 MB, 1 GB, 2 GB | 8/8 PASS MÔ PHỎNG (ngắt giữa chừng → tải tiếp → xác minh → khôi phục có lỗi mạng → đọc lại SHA; 2 GB: lần 2 chỉ tải 1.024 MiB; RSS đỉnh 261 MB) | Drive giả lập **trên đĩa cục bộ** |
| Drive API thật | **CHƯA KIỂM THỬ** | – |

**Không tuyên bố hỗ trợ 2 GB trên Google Drive thật**: mới chứng minh thuật toán (khối, tiếp tục, bộ nhớ) với tệp 2 GB thật trên đĩa; băng thông, hạn mức và hành vi API thật cần chạy trên Staging (danh sách chủ doanh nghiệp quyết định). Apps Script hiện tại: tải lên tối đa 2 GB qua phiên 8 MB, tải xuống qua Apps Script 10 MB – công cụ Node.js không dùng đường này.

## 10. Hạn mức Drive API (kiểm 01/01/2027)
Theo trang hạn mức Drive API: 1.000.000 đơn vị / phút / project, 325.000 / người dùng; `files.get` 5, `files.get alt=media` 200, `files.list` 100, `changes.list` 100, `files.export` 200, `files.create` 50 đơn vị; giới hạn 1 TiB / ngày (chưa áp dụng); tải lên 750 GB / người / ngày. **Từ 01/04/2027** Google tính phí Drive API ở **Scaled Tier**; Standard Tier (mặc định, không đăng ký) "không bao giờ phát sinh phí", vượt thì bị giới hạn tốc độ. ARCOTEK dùng Standard Tier, project **không liên kết billing** → không phát sinh phí (trang chưa nói rõ trường hợp không có billing – ghi là **suy luận**, cần kiểm lại Console). Nguồn: developers.google.com/workspace/drive/api/guides/quotas.
