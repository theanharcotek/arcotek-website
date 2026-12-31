# 11 – RPO / RTO (GĐ 2.3.5)

## 1. Các mức phải phân biệt (đã tách trong mã, giao diện, báo cáo)
| Mức | Định nghĩa | Lấy từ |
|---|---|---|
| Lần sao lưu gần nhất | lần chạy gần nhất (kể cả lỗi) | `QUAN-LY/lich-su.json` |
| Lần sao lưu thành công gần nhất | mã 0 | như trên |
| Điểm đã kiểm checksum | manifest hoàn tất, SHA-256 từng phần, giải mã được | `verifyManifest`, khôi phục thử ngoại tuyến |
| Điểm đã kiểm nhật ký thay đổi | – (phương án B nhật ký thay đổi **không chọn**; thay bằng kiểm theo nhóm độc lập với `_u`) | – |
| Điểm xác minh **theo nhóm** | `VERIFIED_NHOM` – mọi collection ID đã biết, sau mốc | `kiem-nhom` hằng ngày |
| Điểm xác minh **đầy đủ độc lập** | `VERIFIED` – kiểm kê cây (cha ảo, nhóm mới) sau mốc | `quet-cau-truc` CN |
| Điểm đã **diễn tập khôi phục** | khôi phục thử ngoại tuyến đạt / diễn tập Emulator | `dien-tap-gan-nhat.json`, BAT 14 |

## 2. Cam kết được (quy mô A, Spark, kiến trúc D)
| Chỉ tiêu | Mục tiêu | Có thể cam kết | Đo được (môi trường Claude) |
|---|---|---|---|
| RPO nghiệp vụ | ≤ 24 giờ | ≤ 24 giờ (gia tăng 18:30 hằng ngày; T7 toàn bộ; CN – nếu nghỉ – vẫn có kiểm kê cây sau gia tăng T7) | mô phỏng: điểm gia tăng có ngay sau chạy |
| RPO đã xác minh | ≤ 24 giờ | **≤ 24 giờ ở mức theo nhóm** (T2–T6); **mức đầy đủ ≤ 7 ngày** | QL-05: RPO xác minh tính được sau kiem-nhom; KN-01 |
| RTO quy mô A | ≤ 4 giờ | dự kiến ≤ 1 giờ phần Firestore + tài khoản; phần tệp phụ thuộc băng thông | mô phỏng 243 tài liệu + 19 tệp: vài giây (**không đại diện**); QA 2.3.4.3 Emulator: 418 tài liệu khôi phục thành công |

**Trung thực:** RPO "đã xác minh **đầy đủ**" ≤ 24 giờ **không đạt** trên Spark với ngân sách 35.000/ngày (cần ≈ 40.583 lượt/ngày ở quy mô A). Mức đạt được: theo nhóm ≤ 24 giờ + đầy đủ ≤ 7 ngày. Khe hở duy nhất của mức theo nhóm: collection ID mới dưới tài liệu con tạo ngoài ứng dụng (Admin SDK / Apps Script / chuyển đổi) giữa 2 lần kiểm kê cây – quy trình: mọi chuyển đổi dữ liệu phải chạy **kiểm kê cây ngay sau** (ghi trong 16-DEPLOYMENT-PLAN). Không tự bật Blaze để đạt con số.

## 3. RTO ước tính quy mô A (chưa đo thật)
| Bước | Ước tính | Căn cứ |
|---|---|---|
| Chuẩn bị (Node, khóa, Staging / project đích) | 30–60 phút | hướng dẫn 19 |
| Khôi phục tài khoản | < 5 phút | 8 tài khoản |
| Khôi phục Firestore 14.631 tài liệu | 10–30 phút | ghi theo lô 400; 20.000 ghi/ngày Spark → **1 lần khôi phục toàn bộ quy mô A dùng ≈ 73% hạn mức ghi ngày** (quy mô B: 75.720 tài liệu > 20.000 → phải chia **4 ngày** hoặc khôi phục vào Emulator / project tạm) |
| Khôi phục tệp | phụ thuộc dung lượng & mạng (vd 20 GB / 50 Mbps ≈ 1 giờ) | ước tính |
| Đối soát + đăng nhập | 15–30 phút | công cụ tự động |
Hệ quả quan trọng: **khôi phục toàn bộ vào project Spark bị giới hạn bởi 20.000 lượt ghi / ngày** – quy mô A vừa trong 1 ngày; quy mô B trở lên cần kế hoạch nhiều ngày (danh sách chủ doanh nghiệp quyết định).
