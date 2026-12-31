> **GĐ 2.3.4.3 (31/12/2026): tài liệu này đã được thay thế bởi bộ tài liệu `docs/gd2343/` (01–18).** Khi có chỗ mâu thuẫn – đặc biệt: "quét cấu trúc" nay là **kiểm kê cây** (cha ảo, ≈ 2 lượt / tài liệu), trạng thái VERIFIED chỉ có sau kiểm kê theo đường dẫn phiên bản 3, kết quả xác minh kiểu cũ coi như CHƯA XÁC MINH, BAT mới đánh số 01–12, hạn mức kiểm lại 31/12/2026 – thì theo tài liệu mới.

# Vận hành miễn phí cho 7 nhân sự (Firebase Spark) – GĐ 2.3.4.2

## 1. Hạn mức chính thức (đối chiếu lại ngày 29/12/2026)

| Hạn mức Spark | Giá trị | Mục tiêu nội bộ ARCOTEK |
|---|---|---|
| Đọc tài liệu | 50.000 / ngày | Ngày thường < 15.000 · cao điểm < 20.000 · ngày sao lưu hoặc đối soát ≤ 25.000 |
| Ghi tài liệu | 20.000 / ngày | < 5.000 |
| Xóa tài liệu | 20.000 / ngày | < 1.000 |
| Lưu trữ | 1 GiB | < 70% |
| Truyền dữ liệu ra | 10 GiB / tháng | < 70% |

Hạn mức đặt lại khoảng nửa đêm giờ Thái Bình Dương, tức 14:00–15:00 giờ Việt Nam. Sao lưu quản lý (managed backup / PITR) của Firestore **không có trong gói miễn phí**, nên ARCOTEK dùng script tự sao lưu ra máy Windows (xem `WINDOWS-BACKUP-GUIDE.md`).

## 2. Nguồn số liệu – đọc trước khi dùng

| Loại | Nghĩa | Có trong báo cáo này? |
|---|---|---|
| THỰC TẾ | Số trên Firebase Console | **CHƯA CÓ** – chưa chạy Staging thật |
| EMULATOR | Đo trên Firebase Emulator | **CHƯA** – không tải được Emulator |
| TRÌNH DUYỆT GIẢ LẬP | Mã web thật + Firestore giả lập trong trình duyệt, đếm lượt đọc như cách tính phí | **CÓ**: 36 lần đo (7 nhân sự × A–E + nền demo), 0 lỗi JS |
| MÔ PHỎNG | Bộ thử sao lưu chạy mã thật trên Firestore giả lập | CÓ |
| DỰ BÁO | Số đo × giả định hành vi (`du-bao-2342.mjs`, mục GD) | Mọi số ngày dưới đây |

**GĐ 2.3.4.2 sửa dữ liệu đo (QA 2.3.4.1):**

- Quy mô A trước đây dùng demo (308 tài liệu); B, D nội suy; "max" chỉ có 22 tin nhắn vì tin nhắn được tạo trước phòng chat.
- Nay mỗi quy mô **đo trực tiếp**, đúng số lượng từng collection, việc và chứng từ đếm riêng, phòng chat tạo trước tin nhắn. Kiểm bằng `flows2342.py` P02–P06.
- Dữ liệu nền (demo, 274 tài liệu) báo riêng với dữ liệu thêm vào.
- Phiếu kho và bút toán ở A–D bằng ½ số việc. Đây là **giả định**, vì bảng yêu cầu chỉ ghi cho E.

## 3. Số đo đăng nhập (đầu phiên, 7 vai trò)

| Quy mô | Tài liệu (nền + thêm) | BGĐ | QLCT | Kế toán | Thủ kho | KS thiết kế | CHT | NV thi công |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| A | 1.943 | 188 / 317 | 128 / 250 | 184 / 309 | 179 / 275 | 94 / 205 | 138 / 266 | 144 / 281 |
| B | 12.792 | 235 / 370 | 145 / 298 | 227 / 357 | 222 / 347 | 109 / 234 | 152 / 298 | 159 / 305 |
| C | 25.164 | 301 / 437 | 218 / 395 | 290 / 423 | 285 / 414 | 135 / 262 | 178 / 326 | 185 / 354 |
| D | 49.551 | 430 / 566 | 315 / 512 | 412 / 546 | 407 / 536 | 178 / 307 | 273 / 443 | 280 / 451 |
| E | 97.826 | 687 / 824 | 506 / 746 | 654 / 790 | 649 / 781 | 270 / 401 | 416 / 608 | 472 / 684 |

Mỗi ô ghi: đọc khi đăng nhập / tổng đọc cả 9 bước (đăng nhập, tổng quan, danh sách, tải thêm, tìm, mở công trình, kho, rời kho, tin nhắn). Đăng nhập tăng theo số **công trình đang mở**.

## 4. Dự báo 7 người × 14 tình huống (đọc / ngày)

| Tình huống | A | B | C | D | E |
|---|---:|---:|---:|---:|---:|
| T01 Ngày thường | 11.239 | 12.404 | 14.358 | 18.295 ⚠ | 25.844 ⚠ |
| T02 Cao điểm | 17.960 | 19.594 | 22.437 ⚠ | 28.019 ⚠ | 38.736 ⚠ |
| T07 Cao điểm + sao lưu + đối soát (**lịch không cho phép**) | 20.796 | 30.453 ⚠ | 43.773 ⚠ | 70.002 ⚠ | 121.593 ⚠ |
| T14 Ngày căng tải, không điều tiết | 29.813 | 42.023 | 57.806 ⚠ | 89.538 ⚠ | 151.546 ⚠ |
| **T14 có điều tiết** | **23.748** | **25.944** | **29.785** | **37.913** | **53.358 ⚠ vượt Spark** |

Bảng đủ 14 tình huống × 5 quy mô × 4 / 7 / 10 / 20 người nằm trong `performance/du-bao-2342.md` / `.json`. Ghi / ngày khoảng 386 (T14: 1.006), xóa ≈ 2, lưu trữ 0,002–0,115 GiB, truyền 0,4–0,9 GiB / tháng: tất cả **trong mục tiêu** ở mọi quy mô.

So với số QA GĐ 2.3.4.1 (cũng là dự báo):

| | QA A | Nay A | QA B | Nay B | QA E | Nay E |
|---|---:|---:|---:|---:|---:|---:|
| T01 | 11.138 | 11.239 | 12.150 | 12.404 | 23.942 | 25.844 |
| T14 | 28.601 | 29.813 | 35.315 | 42.023 | 100.468 | 151.546 |

Số nay **cao hơn** QA vì ba lý do:

- Quy mô A / B đo thật thay vì demo hoặc nội suy.
- Tin nhắn E thật sự có 50.000 tin.
- Đã tính chi phí **quét cấu trúc** (≈ 2 lượt / tài liệu mỗi 30 ngày, chia vào ngày sao lưu).

Không chỉnh giả định để số đẹp hơn.

## 5. Kết luận theo quy mô (7 người)

| Quy mô | Ngày thường (T01, T08–T12) | Cao điểm T02 | Ngày sao lưu T03 / đối soát T04 | T14 có điều tiết | Kết luận |
|---|---|---|---|---|---|
| A (300 việc) | Đạt | Đạt | Đạt | 23.748, trong Spark | **Miễn phí được, theo lịch tách ngày** |
| B (2.500 việc) | Đạt, trừ T09 (2 tab **tắt** tiết kiệm: 15.883) | Đạt | Đạt (20.430 / 16.893) | 25.944 | **Miễn phí được nếu giữ chế độ tiết kiệm (mặc định BẬT) và tách ngày sao lưu / đối soát** |
| C (5.000 việc) | T01 đạt, T08–T12 vượt 15.000 | 22.437 – vượt mục tiêu 20.000 | T03 26.874 – vượt 25.000 | 29.785 | **Ngưỡng phải hành động:** lưu trữ công trình đã xong, giảm công trình đang mở, chạy chu kỳ toàn bộ 2 tuần / lần |
| D (10.000 việc) | Vượt | Vượt | Vượt | 37.913 – còn trong Spark | Chỉ chạy được khi tối ưu kiến trúc (mục 7) |
| E (20.000 việc) | 25.844 | 38.736 | 74.449 | **53.358 – VƯỢT Spark** | **Không chạy miễn phí được với kiến trúc hiện tại.** Không tự chuyển sang dịch vụ trả phí |

## 6. Lịch vận hành (điều tiết)

1. **Không gộp ngày:** chu kỳ toàn bộ (Chủ nhật / thứ Hai, ngoài giờ), đối soát (ngày khác), không trùng cao điểm. T05 và T07 là tình huống "nếu lỡ trùng", không phải lịch.
2. **Ngày căng tải (T14):** hoãn phần chu kỳ toàn bộ và đối soát sang ngày khác. Sao lưu **gia tăng vẫn chạy**. Giữ chế độ tiết kiệm (gộp tab). Đây là T14ĐT ở bảng trên.
3. Ngân sách sao lưu mặc định 20.000 / ngày (`NGAN_SACH_NGAY`). Ở quy mô C trở lên, hạ xuống 10.000 để chừa phần cho nghiệp vụ. Chu kỳ tự chia nhiều ngày.
4. Màn **Cài đặt → Tài nguyên** cảnh báo khi mức ước tính ≥ 80%. Ở ≥ 90% chỉ BGĐ / quản trị chạy được thao tác nặng (đối soát toàn bộ, đếm). **Không bao giờ** bỏ ghi chi phí, nhật ký, kiểm quyền. Không làm sai số tài chính để tiết kiệm lượt đọc.

## 7. Rà soát 20 mục tối ưu (XI)

| # | Mục | Hiện trạng |
|---|---|---|
| 1–3 | Tải theo màn, hủy listener khi rời / đăng xuất / đổi quyền, không tải toàn bộ khi đăng nhập | Đã có từ GĐ 2.3.3–2.3.4.1. Kho tải ảnh chụp danh mục (G48: 3 lượt thay vì 30); rời Kho đo được 0 lượt |
| 4–6 | Phân trang con trỏ, không offset, tìm kiếm có debounce + giới hạn | TL = 50 / trang, `startAfter`, tìm máy chủ ≥ 3 ký tự, chờ 900 ms |
| 7–8 | Không listener trùng; nhiều tab | BroadcastChannel: chỉ 1 tab chạy listener (H09) |
| 9, 15 | Tài chính chỉ tải khi có quyền và mở đúng công trình | Rules + giao diện (bộ kiểm thử quyền 1.044 ca) |
| 10 | Dashboard | Đếm máy chủ (count, 1 lượt / 1.000) – đo được 0 lượt đọc tài liệu |
| 11 | Không tải toàn bộ lịch sử chat | Tải theo trang khi mở phòng |
| 12 | Hoạt động / lưu trữ | Chế độ tiết kiệm: chỉ công trình đang mở, công trình đã đóng tải khi cần (H07–H08) |
| 13 | Không tự xóa dữ liệu cũ | Giữ nguyên – **không có** tác vụ xóa tự động |
| 14 | Không lưu tài chính lâu dài ở localStorage / cache | Không bật bộ nhớ đệm IndexedDB của Firestore. localStorage chỉ giữ cờ giao diện |
| 16 | Tính đọc do Rules, listener, truy vấn rỗng, kết nối lại, đếm | Có trong dự báo (khoản 05, 06, 16, 17, 18) |
| 17 | Tách lịch | Gia tăng hằng ngày / toàn bộ hằng tuần / quét cấu trúc 30 ngày / đối soát riêng |
| 18–19 | Ưu tiên nghiệp vụ chính khi ngân sách thấp, báo rõ dữ liệu chậm | Cổng thao tác nặng (80% / 90%). Sao lưu dừng ở ngân sách ngày và báo PAUSED |
| 20 | Không làm sai tài chính để tiết kiệm | Đúng |

**Giảm đọc thực chất trong GĐ này** (đều ở phía sao lưu):

- Bắt kịp có ngân sách và không đọc lại phần đã xong. QA đo 198 lượt ở 1 lần chạy; nay tối đa 25 lượt.
- Vòng bắt kịp hội tụ đúng khi dữ liệu không đổi (trước có thể chạy tới 20 vòng).
- Khôi phục thử và kiểm bản sao **ngoại tuyến**, 0 lượt đọc.

**Chưa giảm được:** chi phí đăng nhập tăng theo số công trình đang mở (khoảng 0,6 lượt mỗi công trình mỗi phiên với BGĐ). Phương án cho GĐ sau: phân trang danh sách công trình ở màn đầu và tách "công trình đang mở" khỏi listener đăng nhập. Phương án này đổi giao diện nên cần anh/chị duyệt; **chưa làm**.

## 8. Chưa xác minh

- Số thật trên Console (Staging).
- Lượt đọc do Rules thật (giả định 4 / lệnh ghi).
- Tần suất mất kết nối quá 30 phút ngoài hiện trường.
- Kích thước tài liệu thật (giả định 1.260 byte).
- Chi phí mở phòng chat có tin nhắn: bước "Mở tin nhắn" của bộ đo chỉ mở danh sách phòng, đo được 0 lượt. Dự báo dùng giả định 20 tin / người / ngày.
