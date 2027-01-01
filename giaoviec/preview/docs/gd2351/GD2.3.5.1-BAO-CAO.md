# BÁO CÁO GĐ 2.3.5.1 – Hoàn thiện, nghiệm thu

| Mục | Nội dung |
|---|---|
| Nhánh | `gd-2351`, tạo từ `4f0920b` (commit trong `COMMIT.txt`) |
| Dữ liệu | Chỉ dữ liệu giả |
| Môi trường | Spark, không billing, không merge, không production / Drive thật / Staging thật |
| Trạng thái | **NO-GO** |

## Kết quả

| Hạng mục | Mô phỏng | Emulator |
|---|---|---|
| P0 tài chính – `tai-chinh-tests` | **21/21 PASS MÔ PHỎNG** | — |
| P0 tài chính – `rules.taichinh` (26 ca) | — | **CHƯA CHẠY** |
| P0 tài chính – giao diện 8 vai trò | 8/8 | — |
| E3 memberUids + ca đối chứng | mô hình ĐẠT | **CHƯA CHẠY** |
| E4 đúng project / UID | — | **CHƯA CHẠY** |
| Bộ chạy không báo PASS giả | **8/8** (không cần Emulator) | — |
| DR 14 tình huống + đối soát 11 nhóm | **22/22 PASS MÔ PHỎNG** | **CHƯA CHẠY** |
| Kịch bản 200 vật tư | 37/37 | **CHƯA CHẠY** |
| Hồi quy cũ (giữ nguyên kỳ vọng) | mọi bộ mã 0 | — |
| E1 (1.044 + 26), E2, E3 ×2, E4, E5 | — | **CHƯA CHẠY** |
| Dự báo 7 người A/B/C | A đạt; B không xác minh kịp; C vượt trần | — |

**Vì sao Emulator CHƯA CHẠY**: tải Firebase Emulator từ `storage.googleapis.com` bị chặn (403) trong môi trường của Claude. Hai cách:
- chạy bộ kiểm thử độc lập (`09-KIEM-THU-DOC-LAP.md`);
- cho phép máy chủ `storage.googleapis.com` trong phần cài đặt mạng của Claude, để lần sau tôi tự chạy.

## Điểm chặn còn lại trước Staging
1. Chưa có bằng chứng Emulator cho Rules tài chính và khôi phục (E1–E5, KB200).
2. Chưa quét dữ liệu production (lệnh `quet` chỉ đọc, cần duyệt) để biết có cần chuyển đổi không.
3. Drive thật và Windows thật chưa kiểm.

## Trả lời 5 câu hỏi

**1. Lỗi quyền tài chính đã được khắc phục hoàn toàn chưa?**
Đã sửa đúng nguyên nhân trong mã. Nguyên nhân là dữ liệu tiền nằm trong tài liệu chung (Firestore không chặn được từng trường); Rules đọc không sai.
- Tiền giờ chỉ nằm trong tài liệu riêng có Rules theo quyền.
- Rules chặn máy khách ghi tiền vào tài liệu chung. Danh sách trường có một nguồn duy nhất.
- Bản sao cũ bị chặn khôi phục thẳng; phải chuyển đổi trên đích cô lập. Khôi phục tài khoản tự quét lại.
- Mô phỏng và giao diện đều đạt.

Tuy vậy, **chưa thể gọi là "hoàn toàn"**: 26 ca Rules thật trên Emulator chưa chạy, và dữ liệu production chưa được quét.

**2. Nếu mất toàn bộ hệ thống thì phục hồi được gì?**
| Thành phần | Phục hồi được? |
|---|---|
| Firestore (mọi nhóm, kể cả cha ảo) | Có, đến mốc sao lưu cuối đã xác minh |
| Tài khoản | Có, giữ UID và hồ sơ quyền; **mật khẩu thì không**, mỗi người đặt lại |
| Tệp đã sao lưu | Có (SHA khớp, đổi ID, cập nhật liên kết) |
| Rules / cấu hình | Có (kiểm SHA) |
| Giao dịch sau mốc cuối | **Không**, nhưng được liệt kê chính xác để nhập lại |
| Lợi nhuận / lương trong bản sao cũ | Chỉ còn trong báo cáo mã hóa |

Drive thật, Apps Script, Microsoft 365, Windows thật **chưa kiểm**. Vì vậy không thể tuyên bố phục hồi toàn bộ hệ thống.

**3. Mất dữ liệu tối đa bao nhiêu và phục hồi mất bao lâu?**
- Mất dữ liệu: ≤ 24 giờ nghiệp vụ (sao lưu mỗi đêm). Nếu bản mới nhất hỏng thì lùi về điểm trước: ≤ 48 giờ, tệ nhất ≤ 7 ngày.
- Mức đã xác minh (quy mô A): theo nhóm ≤ 5–6 ngày, đầy đủ ≤ 7 ngày.
- Thời gian: trên giả lập (261 tài liệu) khôi phục toàn bộ mất 1,7 giây. **Đây không phải thời gian thật.** Ước tính quy mô A khoảng 1 ngày làm việc, gồm đặt lại mật khẩu và triển khai Rules. Phải đo trên Emulator / Staging (ngày 7 của thí điểm).

**4. Hệ thống có vận hành miễn phí cho 7 người không?**
- **Quy mô hiện tại (A): có, theo dự báo.** Tính theo ngày hạn mức Pacific, kể cả Rules, đăng nhập lại và ngày Chủ nhật làm việc:
  - mọi ngày ≤ 23.000 đọc (cao điểm ≤ 33.000);
  - luôn giữ 3.000 dự phòng.

  Đổi lại, xác minh không còn xong mỗi đêm.
- **Sau khoảng 1 năm (B):** trần đọc giữ được, nhưng xác minh không bao giờ xong.
- **Sau khoảng 3 năm (C):** riêng nghiệp vụ đã vượt 25.000.
- Cách miễn phí cho B và C: tách dữ liệu đã chốt sổ sang lưu trữ đóng băng. Việc này **cần chủ doanh nghiệp duyệt chuyển đổi**. Tôi không tự nâng gói.
- Đây là **dự báo**, chưa đo trên Console.

**5. Còn những điều kiện nào trước khi sử dụng chính thức?**
1. Chạy Emulator và đạt hết: E1 (1.044 + 26 ca tài chính), E2, E3 hai lần, E4, E5, KB200.
2. Quét production (chỉ đọc). Nếu có tiền trong tài liệu chung thì chuyển đổi qua Staging, có duyệt.
3. Chủ doanh nghiệp duyệt tạo Staging. Thí điểm 7 ngày đạt: Console < 25.000 / 35.000, 0 sự cố quyền, 0 lệch tài chính, khôi phục thử đạt.
4. Kiểm Drive thật (quyền tệp) và BAT / lịch trên Windows thật.
5. Chủ doanh nghiệp phê duyệt bằng văn bản.

Cho đến lúc đó: **NO-GO**.
