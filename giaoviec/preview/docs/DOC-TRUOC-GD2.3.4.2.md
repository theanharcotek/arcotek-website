# Đọc trước – GĐ 2.3.4.2

Đã đọc `ARCOTEK-2341-QA.zip` (kết quả kiểm thử độc lập GĐ 2.3.4.1) và đối chiếu từng lỗi với mã nguồn tại commit `1d3e1a6` trước khi sửa.

| Tệp QA | Nội dung | Đối chiếu mã nguồn – nguyên năn tự xác minh |
|---|---|---|
| `qa-giu.mjs`, `giu.log` | Ghim GIU bản gia tăng, 12 bản toàn bộ cách 10 ngày → CLI xóa bản toàn bộ nền | `retentionPlan` (sao-luu-lib) chỉ `mark(e.id)` cho bản GIU, không gọi `pick()` → phụ thuộc không được giữ. Tái hiện bằng thư viện 2.3.4.1 (đối chứng trong G01) |
| `qa-extra.mjs`, `extra.log` | Emulator 8094: 150 tasks + `projects/p0/notes/n1` + `receipts/r/lines/a`; ngân sách 25 → bước cuối 198 lượt, `complete:true`, không cảnh báo, thiếu notes | (1) `cycleStep` phần bắt kịp: `readChanged(..., Infinity)` và `readAllUnit` collection mới không ngân sách. (2) `planUnits` chỉ dùng `SO_DO` + gốc → `notes` không bao giờ vào kế hoạch; không có nguồn phạm vi độc lập |
| `doi-chung-1.diff`, `doi-chung-2.diff`, `control.log`, `drill.log` | Diễn tập: thêm `_u` cho setDoc/updateDoc + bỏ `_u` trong `canon()` → R0–R5 + R9 đạt; chỉ diff 1 → R5 lệch 454 tài liệu, R9 vẫn chạy | `drill-r1-r5.mjs` dùng SDK gốc (thiếu `_u` → Rules từ chối, PERMISSION_DENIED "Property _u is undefined"); `snapshot-lib.canon` băm cả `_u`; R9 không có điều kiện |
| `split7.sh`, `check7.log`, `kiem-tra-nhom.json` | chinh-n7 (87 ca) bị kill 137 khi xuất độ phủ → mất JSON; chạy lại tách 5 phiên đạt hết | `execGroup` gọi `coverage()` TRONG cùng tiến trình trước khi ghi `ket-qua-nhom.json`; nhóm nặng chỉ có `^N100` |
| `fail-url.log` (N100 HTTP 500 ở chinh-n8) | Báo cáo độ phủ N100 quá lớn | Như trên – nay độ phủ lỗi chỉ làm MISSING COVERAGE |
| `seed.diff`, `count.json`, `counts.log` | A dùng demo, B nội suy, max chỉ 22 tin nhắn (tạo tin trước phòng chat) | `seed.js` lấy danh sách phòng từ `D` trước khi phòng demo được tạo → `chats.length` = 0 với nhiều quy mô |
| `font.diff` | Google Fonts không tải được khi đo | `index.html` tải `fonts.googleapis.com` |
| `forecast.md`, `alt.tsv`, `forecast-alt.py` | Số dự báo A / B / E (T01 / T02 / T07 / T14) | Dùng làm mốc so sánh (FREE-TIER-7-USERS.md §4) |
| `ket-qua-tong-hop.json`, `run.log` | 1.044/1.044 TAP đạt (runner ghi 957) | Mốc hồi quy Rules |

Kết luận trước khi làm: 4 lỗi P0 mới đều tái hiện được từ mã nguồn; phải sửa tại thư viện / script, không sửa kỳ vọng kiểm thử.
