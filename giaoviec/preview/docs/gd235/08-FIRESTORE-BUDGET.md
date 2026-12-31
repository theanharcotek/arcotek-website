# 08 – Ngân sách Firestore và kiến trúc xác minh (GĐ 2.3.5)

## 1. Bài toán
Kiểm kê cây đầy đủ (bắt cha ảo, nhóm con mới) tốn ≈ 2 lượt đọc / tài liệu. Ở quy mô A (14.631 tài liệu): ngày thường + gia tăng + kiểm kê = **40.583** lượt > mục tiêu 35.000. Chia nhỏ nhiều ngày thì điểm "đã xác minh" quá cũ. Không được bỏ xác minh hay quay lại lỗi P0.

## 2. Phương án D đã chọn và triển khai
- **Hằng ngày (T2–T6):** gia tăng + **kiểm theo nhóm** (`sao-luu.mjs --kieu kiem-nhom`, thư viện `kiemNhom`): đọc **mọi collection ID đã biết** bằng `collectionGroup(id)` theo `__name__`, **không lọc `_u`** → bắt cả tài liệu sửa / tạo ngoài ứng dụng; `collectionGroup` trả cả tài liệu dưới **cha ảo**; collection gốc mới được phát hiện bằng `ListCollectionIds` gốc (1 lượt). Đo trên giả lập: **1,06 lượt / tài liệu** (kiểm kê cây 2,02) – KN-06.
- **Thứ Bảy:** chu kỳ toàn bộ (≈ 1,03 / tài liệu).
- **Chủ nhật:** kiểm kê cây đầy đủ (≈ 2 / tài liệu) → điểm **ĐÃ XÁC MINH ĐẦY ĐỦ**.
- Mức xác minh tách bạch: `VERIFIED` (đầy đủ) · `VERIFIED_NHOM` (theo nhóm) · `UNVERIFIED` · `INCOMPLETE`. Kết luận mạnh hơn không bị mức yếu hơn ghi đè; cổng khôi phục chấp nhận `VERIFIED_NHOM` nhưng **ghi rõ mức** trên báo cáo; `INCOMPLETE` luôn bị chặn.
- **Giới hạn còn lại (ghi rõ):** collection ID **mới** dưới tài liệu con, tạo bởi Admin SDK / Apps Script / chuyển đổi giữa hai lần kiểm kê cây, không được mức theo nhóm thấy → bắt được ở kiểm kê Chủ nhật (KN-03). Người dùng thường không tạo được (Rules).

## 3. Bằng chứng (PASS MÔ PHỎNG – `kiem-nhom-tests.mjs` 7/7)
KN-01 ngày thường → VERIFIED_NHOM, khôi phục mã 0 (cả cha ảo) · KN-02 **ca âm tính**: quản trị sửa thẳng tài liệu nhưng giữ `_u` cũ (gia tăng không thấy) → INCOMPLETE, chặn khôi phục; tài liệu mới không dấu được gia tăng lấy nhờ đếm số lượng · KN-03 nhóm con mới: theo nhóm không thấy (đúng giới hạn), kiểm kê cây bắt → INCOMPLETE · KN-04 collection gốc mới được phát hiện · KN-05 ngân sách 25 / lần không vượt, tạm dừng – tiếp tục = chạy liền · KN-06 chi phí 52% kiểm kê cây · KN-07 CLI đầu-cuối.

## 4. So sánh 4 phương án

| Quy mô | PA | Đọc ngày thường (gồm sao lưu + xác minh) | Đọc ngày cao điểm | Ghi/ngày | Xóa/ngày | RPO nghiệp vụ | RPO đã xác minh | Phát hiện thiếu | Cha ảo | Quản trị sửa tay | Mất nhật ký | Độ phức tạp | Chi phí |
|---|---|---:|---:|---:|---:|---|---|---|---|---|---|---|---|
| A | A Gia tăng hằng ngày + kiểm kê cây luân phiên | 32.000 | 32.000 | 386 | 2 | ≤ 24 giờ | ≈ 3 ngày (đầy đủ) | Có (theo chu kỳ) | Có | Phát hiện chậm (theo chu kỳ) | Không áp dụng | Thấp (đã có) | 0 đ nếu trong hạn mức |
| A | B Nhật ký thay đổi + kiểm kê cây hằng tuần | 11.709 | 18.473 | 772 | 2 | ≤ 24 giờ | ≤ 24 giờ mức NHẬT KÝ; đầy đủ ≤ 7–8 ngày | Chỉ với đường ghi có ghi nhật ký | Chỉ khi kiểm kê tuần | KHÔNG thấy (Console / Admin SDK không ghi nhật ký) tới kiểm kê tuần | Cao – mất bản ghi = điểm sai mà vẫn "đạt" | Cao – sửa mọi đường ghi (app, Apps Script, script) + Rules bắt buộc ghép cặp | Ghi ×2 |
| A | C Tách hoạt động / lưu trữ + kiểm theo nhóm phần hoạt động | 26.830 | 33.214 | 386 | 2 | ≤ 24 giờ | ≤ 24 giờ (theo nhóm, phần hoạt động) + lưu trữ đóng băng xác minh bằng SHA | Có (phần hoạt động); lưu trữ: đối chiếu SHA định kỳ | Khi kiểm kê tuần | Có ở phần hoạt động | Không áp dụng | Cao – CẦN CHUYỂN ĐỔI DỮ LIỆU (cần chủ doanh nghiệp duyệt) | 0 đ; tốn công chuyển đổi |
| A | D CHỌN – kiểm theo nhóm hằng ngày + toàn bộ T7 + kiểm kê cây CN | 26.830 | 33.214 | 386 | 2 | ≤ 24 giờ | ≤ 24 giờ mức THEO NHÓM; đầy đủ (cây) ≤ 7 ngày | Có – độc lập với _u (bắt cả sửa tay giữ _u cũ, KN-02) | Có với nhóm đã biết (collectionGroup); nhóm con MỚI: kiểm kê CN | Có (trong ngày) | Không phụ thuộc nhật ký | Trung bình (đã làm + bộ thử) | 0 đ nếu trong hạn mức |
| B | A Gia tăng hằng ngày + kiểm kê cây luân phiên | 32.000 | 32.000 | 386 | 2 | ≤ 24 giờ | ≈ 10 ngày (đầy đủ) | Có (theo chu kỳ) | Có | Phát hiện chậm (theo chu kỳ) | Không áp dụng | Thấp (đã có) | 0 đ nếu trong hạn mức |
| B | B Nhật ký thay đổi + kiểm kê cây hằng tuần | 14.722 | 22.801 | 772 | 2 | ≤ 24 giờ | ≤ 24 giờ mức NHẬT KÝ; đầy đủ ≤ 7–8 ngày | Chỉ với đường ghi có ghi nhật ký | Chỉ khi kiểm kê tuần | KHÔNG thấy (Console / Admin SDK không ghi nhật ký) tới kiểm kê tuần | Cao – mất bản ghi = điểm sai mà vẫn "đạt" | Cao – sửa mọi đường ghi (app, Apps Script, script) + Rules bắt buộc ghép cặp | Ghi ×2 |
| B | C Tách hoạt động / lưu trữ + kiểm theo nhóm phần hoạt động | 30.387 | 38.086 | 386 | 2 | ≤ 24 giờ | ≤ 24 giờ (theo nhóm, phần hoạt động) + lưu trữ đóng băng xác minh bằng SHA | Có (phần hoạt động); lưu trữ: đối chiếu SHA định kỳ | Khi kiểm kê tuần | Có ở phần hoạt động | Không áp dụng | Cao – CẦN CHUYỂN ĐỔI DỮ LIỆU (cần chủ doanh nghiệp duyệt) | 0 đ; tốn công chuyển đổi |
| B | D CHỌN – kiểm theo nhóm hằng ngày + toàn bộ T7 + kiểm kê cây CN | 32.000 | 35.000 | 386 | 2 | ≤ 24 giờ | theo nhóm ≈ 5 ngày; đầy đủ ≥ 9 ngày | Có – độc lập với _u (bắt cả sửa tay giữ _u cũ, KN-02) | Có với nhóm đã biết (collectionGroup); nhóm con MỚI: kiểm kê CN | Có (trong ngày) | Không phụ thuộc nhật ký | Trung bình (đã làm + bộ thử) | 0 đ nếu trong hạn mức |
| C | A Gia tăng hằng ngày + kiểm kê cây luân phiên | 32.000 | 38.332 | 386 | 2 | ≤ 24 giờ | ≈ 92 ngày (đầy đủ) | Có (theo chu kỳ) | Có | Phát hiện chậm (theo chu kỳ) | Không áp dụng | Thấp (đã có) | 0 đ nếu trong hạn mức |
| C | B Nhật ký thay đổi + kiểm kê cây hằng tuần | 26.208 | 39.100 | 772 | 2 | ≤ 24 giờ | ≤ 24 giờ mức NHẬT KÝ; đầy đủ ≤ 7–8 ngày | Chỉ với đường ghi có ghi nhật ký | Chỉ khi kiểm kê tuần | KHÔNG thấy (Console / Admin SDK không ghi nhật ký) tới kiểm kê tuần | Cao – mất bản ghi = điểm sai mà vẫn "đạt" | Cao – sửa mọi đường ghi (app, Apps Script, script) + Rules bắt buộc ghép cặp | Ghi ×2 |
| C | C Tách hoạt động / lưu trữ + kiểm theo nhóm phần hoạt động | 32.000 | 44.512 | 386 | 2 | ≤ 24 giờ | ≈ 5 ngày | Có (phần hoạt động); lưu trữ: đối chiếu SHA định kỳ | Khi kiểm kê tuần | Có ở phần hoạt động | Không áp dụng | Cao – CẦN CHUYỂN ĐỔI DỮ LIỆU (cần chủ doanh nghiệp duyệt) | 0 đ; tốn công chuyển đổi |
| C | D CHỌN – kiểm theo nhóm hằng ngày + toàn bộ T7 + kiểm kê cây CN | 32.000 | 38.332 | 386 | 2 | ≤ 24 giờ | theo nhóm ≈ 48 ngày; đầy đủ ≥ 91 ngày | Có – độc lập với _u (bắt cả sửa tay giữ _u cũ, KN-02) | Có với nhóm đã biết (collectionGroup); nhóm con MỚI: kiểm kê CN | Có (trong ngày) | Không phụ thuộc nhật ký | Trung bình (đã làm + bộ thử) | 0 đ nếu trong hạn mức |

## 4. Phương án D theo ngày trong tuần (lượt đọc)

| Quy mô | T2–T6 thường | T2–T6 cao điểm | Thứ Bảy (toàn bộ) | Chủ nhật (kiểm kê cây, tải CN 30%) | CN nếu làm việc bình thường | Kết luận |
|---|---:|---:|---:|---:|---:|---|
| A | 26.830 | 33.214 | 26.391 | 33.035 | 40.583 | ĐẠT mục tiêu ≤ 35.000; RPO đã xác minh (theo nhóm) ≤ 24 giờ |
| B | 32.000 | 35.000 | 92.326 | 156.117 | 165.774 | KHÔNG đạt xác minh hằng ngày trên Spark – phải luân phiên (RPO xác minh > 24 giờ) hoặc chủ doanh nghiệp quyết định |
| C | 32.000 | 38.332 | 313.731 | 567.173 | 584.870 | KHÔNG đạt xác minh hằng ngày trên Spark – phải luân phiên (RPO xác minh > 24 giờ) hoặc chủ doanh nghiệp quyết định |

## 4. Kết luận trung thực

- **Quy mô A (hiện tại): chọn D.** Ngày thường ≈ 26.830 đọc (≤ 35.000), cao điểm ≈ 33.214. Mỗi tối có điểm **ĐÃ XÁC MINH THEO NHÓM** (không phải đầy đủ); điểm **XÁC MINH ĐẦY ĐỦ** (kiểm kê cây, gồm cha ảo và nhóm con mới) hằng tuần.
- **RPO đã xác minh ĐẦY ĐỦ ≤ 24 giờ KHÔNG đạt được trên Spark** nếu hiểu "đầy đủ" là kiểm kê cây hằng ngày: quy mô A cần 40.583 đọc/ngày (> 35.000). Mức đạt được: theo nhóm ≤ 24 giờ, đầy đủ ≤ 7 ngày. Giới hạn còn lại của mức theo nhóm: nhóm con có ID MỚI tạo ngoài ứng dụng (Admin SDK / Apps Script / chuyển đổi) giữa hai lần kiểm kê cây.
- **B (nhật ký thay đổi)** rẻ nhất về đọc nhưng **không** bắt được sửa qua Console / Admin SDK và cần sửa Apps Script thật → không chọn ở giai đoạn này.
- **C (tách lưu trữ)** là cách duy nhất giữ xác minh hằng ngày ở quy mô B/C, nhưng cần **chuyển đổi dữ liệu** → đưa vào danh sách chủ doanh nghiệp quyết định khi dữ liệu tới quy mô B.
- Quy mô B, C với D: xác minh theo nhóm phải luân phiên nhiều ngày (xem bảng) — báo cáo là KHÔNG ĐẠT RPO xác minh 24 giờ.


## 5. Chế độ tiết kiệm tài nguyên trong ứng dụng (4 mức)
| Mức (ƯỚC TÍNH % hạn mức đọc / ngày) | Hành vi |
|---|---|
| < 60% | bình thường |
| 60–80% | cảnh báo quản trị; bật tiết kiệm tại máy (chỉ tải công trình đang mở – hạn chế lịch sử) |
| 80–90% | thêm: giãn làm mới số đếm tổng quan 60 phút; thao tác nặng hỏi xác nhận kèm số lượt ước tính; tác vụ sao lưu dùng ngân sách còn lại → tạm dừng an toàn (mã 7 / 11) |
| > 90% | dải cảnh báo cho mọi người; báo cáo / đối soát / đếm toàn bộ chỉ BGĐ / quản trị; ưu tiên thao tác nghiệp vụ |
Không bao giờ: xóa dữ liệu, tắt kiểm quyền / nhật ký / kiểm toàn vẹn, tự nâng gói. Số liệu là **ƯỚC TÍNH** (lấy số lớn hơn giữa ước tính máy khách và sổ ngân sách máy sao lưu), luôn gắn nhãn – không phải số tính phí. Kiểm: flows235 W02 (PASS MÔ PHỎNG, Chrome thật + Firestore giả lập).

## 6. Nguồn số liệu
[TGL] trình duyệt giả lập 2.3.4.2 (nội suy) · [MP] giả lập 2.3.5 · [UT] ước tính. **Chưa có** số Emulator, Staging hay Firebase Console. Chạy lại: `node performance/du-bao-235.mjs`.
