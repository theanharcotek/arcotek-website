# P1 – Vượt ngân sách đọc Firestore: nguyên nhân gốc và cách sửa

> GĐ 2.3.4.3 · nhánh `gd-2343` (từ `f0b3b24`, phiên bản đã kiểm thử độc lập) · ngày 31/12/2026 · **NO-GO production** · Firestore Emulator: **CHƯA CHẠY** ở môi trường Claude (tải bị chặn HTTP 403).

## Hiện tượng (quota.mjs)

80 `notes` dưới 1 phiếu, `quet-cau-truc --ngan-sach 25` nhiều lần: một lần tiêu **88** lượt, trả mã 12 **sau khi** đã tiêu.

## Nguyên nhân gốc

- Nhánh `h.loai === 'col'` của `quetCauTruc` gọi `listDocuments()` của SDK – hàm này **tự phân trang tới hết**, không nhận `pageSize` – khi chỉ còn yêu cầu tối thiểu 2 lượt. Không thể giới hạn trước khi gửi.
- `count()` của collection lớn tính ⌈n / 1.000⌉ lượt nhưng chỉ dành 1 lượt; mốc / cổng / liệt kê gốc không kiểm trước ở bản gia tăng.
- Sổ ngày chỉ cộng sau lần chạy; hai tiến trình cùng ngày có thể cùng tiêu một phần ngân sách.

## Cách sửa

- **RPC phân trang thật**: `lietKeTrang` gọi `ListDocuments` qua lớp gRPC của SDK với `autoPaginate:false`, `pageSize = min(lô, ngân sách còn lại)`, `pageToken` lưu bền → không bao giờ gửi yêu cầu có thể trả quá ngân sách. Đã kiểm hình dạng yêu cầu với SDK thật (`@google-cloud/firestore` 7.11.6) và máy chủ giả (P1-11).
- `ListCollectionIds`: chỉ gửi khi còn ≥ 1 lượt (Firebase tính 1 lượt / yêu cầu liệt kê collection).
- Đếm có giới hạn: `limit(1000).count()` / `limit(201).count()` → đúng 1 lượt. Gia tăng kiểm trước mốc / cổng / liệt kê.
- Ngân sách < 2 lúc bắt đầu → PAUSED không tiến triển (mã 11), không vòng lặp; đã bắt đầu thì 1 lượt / lần vẫn tiến triển.
- **Bộ quản lý ngân sách tập trung** (`ngan-sach.mjs`): theo lần + theo ngày hạn mức (giờ Thái Bình Dương) + dự phòng; **đặt chỗ** trong sổ ngày (khóa tệp) → nhiều tiến trình không tiêu trùng; cập nhật số đã tiêu mỗi giây; tiến trình chết → tính bảo thủ (đã cập nhật + ≤ 1 trang, ghi "chưa xác định"); qua ngày tính vào ngày kết thúc.
- Đối soát đích / khôi phục: duyệt cây phân trang có ngân sách (`--ngan-sach-dich`), hết → PAUSED mã 11.

## Bằng chứng (PASS MÔ PHỎNG – bộ đếm của Firestore giả lập, độc lập với bộ đếm thư viện)

| Ca | Kết quả | Nội dung | Thực tế |
|---|---|---|---|
| P1-01 | PASS MÔ PHỎNG | Tái hiện NGUYÊN VĂN quota.mjs: 80 notes dưới 1 phiếu, quét (kiểm kê) nhiều lần --ngan-sach 25 qua CLI | 7 lệnh, tối đa 25 lượt/lệnh (đo độc lập = sổ), tổng 172, kết thúc mã 6 |
| P1-02 | PASS MÔ PHỎNG | Ma trận 13 mức ngân sách × 13 quy mô (gốc lớn, con lớn, cha ảo, nhiều tầng, ngoài sơ đồ) – kiểm kê nhiều lần chạy | 169 ca, 0 vượt ngân sách, 129 ca hoàn tất đúng số tài liệu, 40 ca dừng đo sau giới hạn lần chạy (tiến triển đều, ghi ước tính lần cần) |
| P1-03 | PASS MÔ PHỎNG | Chu kỳ sao lưu toàn bộ (lập kế hoạch + phần + bắt kịp) với ngân sách 5…500 trên 0…2.000 tài liệu | 23 ca, 0 vượt, tối đa đúng ngân sách; lần chạy (quy mô/ngân sách:lần) 0/5:14 0/10:7 0/25:3 0/100:1 0/500:1 25/5:24 25/10:12 25/25:5… |
| P1-04 | PASS MÔ PHỎNG | Ngân sách 0, 1 và 2: không vòng lặp vô hạn; 0/1 lúc bắt đầu (cần mốc + liệt kê gốc) → PAUSED không tiến triển; sau khi đ | 0 → PAUSED (0 lượt); 1 lúc bắt đầu → PAUSED (0 lượt); 2 rồi 1/lần → 33 lần, xong 12 tài liệu |
| P1-05 | PASS MÔ PHỎNG | Mất mạng (lỗi RPC) ở trang thứ 3 và thứ 7, chạy tiếp | 2 lần mất mạng, tổng 800 lượt (chạy liền 800); cùng 302 tài liệu |
| P1-06 | PASS MÔ PHỎNG | Hai tiến trình đồng thời cùng sổ ngày 100: A đặt 80 → B chỉ được ≤ 20; tổng không vượt | A 80 · B 20 · C 0 (hết ngân sách ngày → PAUSED) |
| P1-07 | PASS MÔ PHỎNG | Hai tiến trình THẬT chạy song song (node con) cùng sổ: tổng đặt chỗ không vượt ngân sách ngày | con 1: 100, con 2: 20, sổ 120/120 |
| P1-08 | PASS MÔ PHỎNG | Mất điện (SIGKILL) khi đang giữ chỗ: lần sau tính BẢO THỦ (đã cập nhật + ≤ 1 trang), ghi "chuaXacDinh" | tiến trình chết sau 123 lượt đã ghi → sổ tính 623 (biên chưa đo 500) |
| P1-09 | PASS MÔ PHỎNG | Chuyển ngày hạn mức: sổ ngày cũ không chặn ngày mới; ghi lại tổng ngày trước | ngày mới: được 100; ngày trước 19.999 được lưu |
| P1-10 | PASS MÔ PHỎNG | CLI: ngân sách NGÀY 60 cho kiểm kê 300 tài liệu – dừng ở 60, lần sau cùng ngày PAUSED không tiến triển (mã 11); lỗi giữa | lần 1 mã 7 (60 lượt), lần 2 mã 11 (0 lượt); ngày 60/60 |
| P1-11 | PASS MÔ PHỎNG | Đường RPC thật của firebase-admin: ListDocuments(showMissing, pageSize, pageToken) + ListCollectionIds qua lớp gRPC của  | 10 lần (≤10 lượt/lần, tối đa 10), 8 yêu cầu ListDocuments (pageSize tối đa 10), 46 ListCollectionIds, cha ảo 1, 44 tài liệu |


Ma trận đầy đủ (169 ca: quy mô × ngân sách, số lần chạy, tối đa / lần, tổng lượt): `ket-qua/p1-sau-sua.json` → `maTran`. Trước sửa: P0-23 trên `f0b3b24` tiêu **88 > 25** đúng như QA.

## Giới hạn ghi rõ

Bộ đếm phía máy khách **không phải hóa đơn Firebase**. Không đo được: lượt đọc do Rules khi ghi, lần thử lại ở tầng gRPC, chi phí phía máy chủ không trả về. Quy ước bảo thủ: 1 lượt / mục ListDocuments (cả mục cha ảo), 1 lượt / yêu cầu ListCollectionIds.
