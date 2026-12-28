# Sao lưu & khôi phục miễn phí – GĐ 2.3.3

Script Node chạy trên **máy công ty** (Admin SDK + đăng nhập ADC của người chạy – `gcloud auth application-default login`). Không đưa khóa vào giao diện / mã / gói ZIP. Không dùng Export có lịch (cần Blaze).

| Lệnh | Việc |
|---|---|
| `node sao-luu.mjs --project <id> --kieu full [--phan k/n] --rules firestore.rules --indexes firestore.indexes.json` | Toàn bộ (hoặc 1 phần k/n khi dữ liệu lớn) |
| `node sao-luu.mjs --project <id> --kieu incr --don-dep` | Gia tăng + dọn bản cũ (7 ngày / 4 tuần / 3 tháng) |
| `node khoi-phuc.mjs --project <staging> --thu-muc sao-luu [--den <bản>] [--ghi] [--ghi-de]` | Khôi phục (mặc định chạy thử; từ chối production) |

- **Giữ đủ**: mọi collection và collection con (cả tài liệu cha "ảo" như `project_costs/{pid}` – dùng `listDocuments`), kiểu Firestore (Timestamp tới nano giây, Reference, GeoPoint, Bytes), đường dẫn / mã liên kết; kèm Rules, indexes, commit mã, phiên bản script.
- **Gia tăng**: tài liệu có mốc thời gian > lần trước (`tasks.updatedAt`, tin nhắn `t`, dòng phiếu / bút toán / lũy kế `at`… qua `collectionGroup`); collection nhỏ không có mốc chép lại; tài liệu **bị xóa** phát hiện ở bản toàn bộ kế tiếp (`manifest.daXoa`) → điểm khôi phục cho thao tác xóa = 1 tuần.
- **Manifest** + `SHA256SUMS`; dấu hoàn tất ghi **sau cùng** (bản dở dang `.dang-ghi` không được dùng). Mã hóa AES-256-GCM khi đặt `SAO_LUU_KHOA` (cụm mật khẩu do chủ doanh nghiệp giữ, không lưu cùng bản sao). Bản thứ hai cất ổ ngoài.
- **Khôi phục không mất giao dịch sau mốc**: tài liệu thiếu → ghi lại; giống → bỏ qua; có mốc thời gian và bản hiện tại mới hơn mốc → **giữ**; khác nhau không có mốc (VD tồn danh mục) → **xung đột, không tự ghi đè**. Luôn khôi phục vào Staging / Emulator, đối soát, rồi mới quyết định.
- **Lượt đọc**: gia tăng ≈ số ghi trong ngày + collection nhỏ; toàn bộ ≈ tổng tài liệu → ở quy mô lớn chia 7 phần (mỗi ngày 1 phần, `--phan k/7`). Lịch gợi ý: gia tăng 21:00 mỗi ngày, toàn bộ (hoặc 1 phần) 21:30.
- Kiểm thử: `sao-luu-tests.mjs` 10/10 (giả lập: kiểu dữ liệu, collection con, gia tăng, phát hiện xóa, SHA, mã hóa, giữ bản, khôi phục rỗng, giữ giao dịch sau mốc, chia phần). Emulator: `sao-luu-emulator.sh` – **chưa chạy**.
