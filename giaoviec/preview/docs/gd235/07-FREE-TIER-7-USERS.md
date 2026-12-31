# 07 – Vận hành miễn phí cho 7 nhân sự (GĐ 2.3.5)

**Kết luận ngắn:** Ở quy mô hiện tại (A), kiến trúc GĐ 2.3.5 **ước tính** nằm trong hạn mức miễn phí của Firebase Spark, Google Drive / Drive API Standard Tier, Apps Script và Microsoft 365 Business Basic đã có – **chi phí dịch vụ phát sinh thêm dự kiến 0 đ/tháng**. Đây là **dự báo + mô phỏng**, chưa có số đo Staging hay Firebase Console; chỉ khẳng định sau 7–14 ngày chạy thử có số thật.

## 1. Hạn mức chính thức (kiểm 01/01/2027)
| Dịch vụ | Hạn mức liên quan | Nhu cầu ARCOTEK (quy mô A) | Nguồn |
|---|---|---|---|
| Firestore (Spark) | 50.000 đọc · 20.000 ghi · 20.000 xóa / ngày; 1 GiB; 10 GiB truyền ra / tháng; đặt lại 0 giờ giờ Thái Bình Dương | đọc ≈ 26.800 (T2–T6), ≈ 33.000 (CN); ghi ≈ 400–800; xóa < 10; ≈ 0,035 GiB | firebase.google.com/docs/firestore/quotas (kiểm 31/12/2026) |
| Firebase Authentication (Spark) | DAU Tier 1: 3.000 / ngày; đăng nhập 1.600 / phút; liên kết đặt lại mật khẩu 1.500 / ngày; email đặt lại 150 / ngày; tạo tài khoản 100 / giờ / IP | 7–8 người | firebase.google.com/docs/auth/limits |
| Google Drive API (Standard Tier) | 1.000.000 đơn vị / phút / project, 325.000 / người; tải lên 750 GB / người / ngày; 1 TiB / ngày truyền ra (chưa áp dụng). Từ 01/04/2027 tính phí **Scaled Tier**; Standard Tier "không bao giờ phát sinh phí" | vài nghìn đơn vị / ngày | developers.google.com/workspace/drive/api/guides/quotas |
| Google Apps Script (tài khoản thường) | 6 phút / lần chạy; trigger 90 phút / ngày; UrlFetch 20.000 lần / ngày, 50 MB / lần | tải lên / tải xuống tệp của ứng dụng (đã có) – sao lưu tệp KHÔNG dùng Apps Script | developers.google.com/apps-script/guides/services/quotas |
| Microsoft 365 Business Basic | SharePoint: 1 TB / tổ chức + 10 GB / giấy phép; OneDrive 1 TB / người | bản dự phòng mã hóa ≈ vài GB – chục GB | Modern Work Plan Comparison SMB (Microsoft); OneDrive service description |
| Microsoft Graph | không dùng (chỉ đồng bộ thư mục cục bộ bằng ứng dụng OneDrive) | 0 lệnh gọi | learn.microsoft.com/graph/throttling-limits |
| Dung lượng Google Drive (tài khoản chứa hồ sơ) | theo gói của tài khoản Google đang dùng (15 GB miễn phí nếu tài khoản thường) | **CHƯA XÁC NHẬN** – cần chủ doanh nghiệp xem dung lượng thực tế | – |

## 2. Bảng tổng hợp theo quy mô (nguồn: `performance/du-bao-235.mjs`)
| Quy mô | Đọc / ngày (T2–T6 / cao điểm / CN) | Ghi / ngày | Xóa / ngày | Dung lượng Firestore | Chi phí dự kiến | Nguồn số liệu |
|---|---|---|---|---|---|---|
| A (30 CT, 500 việc, 14.631 tài liệu) | 26.830 / 33.214 / 33.035 | 386 / 766 | 2 | ≈ 0,035 GiB | **0 đ** (trong hạn mức) | TGL + MP + UT |
| B (100 CT, 5.000 việc, 75.720 tài liệu) | 32.000* / 35.000* / – | 386 / 766 | 2 | ≈ 0,18 GiB | 0 đ nhưng **không giữ được xác minh hằng ngày** | TGL + MP + UT |
| C (500 CT, 20.000 việc, 279.525 tài liệu) | 32.000* / 38.332* / – | 386 / 766 | 2 | ≈ 0,67 GiB | 0 đ nhưng **cao điểm nghiệp vụ đã > 25.000**, xác minh phải luân phiên | TGL + MP + UT |
\* đã giới hạn phần sao lưu / xác minh theo ngân sách – phần còn lại chuyển sang ngày sau (RPO xác minh > 24 giờ).

## 3. Mục tiêu nội bộ
| Chỉ tiêu | Mục tiêu | Quy mô A (ước tính) | Đạt? |
|---|---|---|---|
| Đọc ngày thường (nghiệp vụ) | ≤ 15.000 | 10.783 | ĐẠT |
| Ghi / xóa ngày thường | ≤ 4.000 / ≤ 500 | 386 / 2 | ĐẠT |
| Đọc ngày cao điểm (nghiệp vụ) | ≤ 25.000 | 17.167 | ĐẠT |
| Tổng ngày sao lưu + xác minh | ≤ 35.000 | 26.830 (T2–T6), 33.214 (cao điểm), 26.391 (T7), 33.035 (CN, tải CN 30%) | ĐẠT (CN làm việc bình thường: 40.583 → bộ ngân sách tự chia kiểm kê sang ngày sau) |
| RPO nghiệp vụ | ≤ 24 giờ | ≤ 24 giờ | ĐẠT (dự kiến) |
| RPO đã xác minh | ≤ 24 giờ | ≤ 24 giờ mức **theo nhóm**; đầy đủ ≤ 7 ngày | ĐẠT một phần – xem 11-RPO-RTO |

## 4. Nguyên tắc tài chính đã tuân thủ
Giữ Spark, không Blaze, không thẻ, không Cloud Functions, không VPS, không gói dùng thử, không tạo nhiều project để né hạn mức, không tự nâng cấp. Mọi số trên màn hình ứng dụng là **ƯỚC TÍNH** có nhãn.

## 5. Việc cần làm để khẳng định "miễn phí"
1. Tạo Staging (chủ doanh nghiệp) → chạy 7 ngày → đọc **Usage** trên Firebase Console mỗi ngày (đọc / ghi / xóa / dung lượng) và so với bảng trên.
2. Xem dung lượng tài khoản Google chứa thư mục hồ sơ Drive và dung lượng SharePoint còn trống.
3. Ghi số thật vào 22-CHI-PHI-VAN-HANH.md.
