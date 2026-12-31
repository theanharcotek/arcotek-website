# 14 – Kế hoạch Staging (GĐ 2.3.5)

## 1. Hai lớp môi trường thử
| Lớp | Dùng cho | Trạng thái |
|---|---|---|
| Firebase Emulator (Firestore + Auth) | kiểm thử tự động, diễn tập mất toàn bộ | công cụ + cấu hình sẵn (`full-dr/firebase.full-dr.json`, `staging-235/firebase.staging.json`); **chưa chạy được trong môi trường Claude** |
| Firebase Staging (Spark, project riêng) | chạy thử 7 người, đo hạn mức thật | **chưa tạo** – cần chủ doanh nghiệp duyệt và tự tạo |

## 2. Yêu cầu cách ly (đã làm)
- Nhãn **MÔI TRƯỜNG THỬ NGHIỆM**: dải cam sọc + `[THỬ NGHIỆM]` trên tiêu đề khi `projectId ≠ arcotek-giaoviec` (app.js `envBanner`; kiểm flows235 W03, staging-tests ST-04).
- CSDL / Auth / Rules / thư mục tệp riêng: project Staging riêng; Rules `staging/rules/firestore.rules`; Apps Script **bản thử** với `DRIVE_ROOT_ID` thư mục thử riêng; email `@arcotek.test` (không gửi thư thật).
- Không dùng credential production; mẫu `firebase-config.staging.mau.js` / `.firebaserc` không có project production (ST-03).
- Chốt chặn project ID trước mọi script ghi: `seed-staging` (ST-01, ST-02), khôi phục Firestore / Drive / tài khoản (12-SECURITY §3).

## 3. Các bước (chủ doanh nghiệp thực hiện phần cần tài khoản)
1. Tạo project Firebase `arcotek-giaoviec-staging` – **gói Spark, không thêm thẻ**. Bật Authentication (Email/Password), Firestore (vị trí giống production).
2. Thêm Web app → dán cấu hình vào bản sao `firebase-config.staging.mau.js` (đặt tên `firebase-config.js` trong thư mục triển khai THỬ, không phải thư mục production).
3. Triển khai Rules Staging: `firebase deploy --only firestore:rules --project staging` (từ `staging/`).
4. Tạo bản Apps Script thử (copy `staging/apps-script`), đặt thư mục Drive thử riêng.
5. Seed: `ARCOTEK_KHOA_AUTH=… GOOGLE_APPLICATION_CREDENTIALS=<ngoài repo> node staging-235/seed-staging.mjs --project arcotek-giaoviec-staging --kho-lien-ket <USB> --ghi --xac-nhan arcotek-giaoviec-staging` → 7 + 1 tài khoản không mật khẩu, liên kết đặt mật khẩu trong tệp mã hóa.
6. Cài Backup Manager trên máy sao lưu với `project = arcotek-giaoviec-staging` (BAT 02) → BAT 01 → BAT 03 → BAT 11.
7. Chạy kế hoạch 7 ngày (15-PILOT-7-DAYS).

## 4. Quay lui Staging
Xóa project Staging (Console) – không ảnh hưởng production. Tệp thử trong thư mục Drive thử: xóa tay sau khi kết thúc.
