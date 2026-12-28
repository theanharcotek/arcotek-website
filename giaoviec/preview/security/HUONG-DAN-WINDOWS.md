# HƯỚNG DẪN CHẠY KIỂM THỬ ĐỘC LẬP TRÊN WINDOWS – GĐ 2.3.4

Chỉ dùng project giả `demo-arcotek-*` trên Firestore Emulator chạy tại máy – **không** kết nối dự án thật, **không** cần mật khẩu / khóa / đăng nhập Firebase.

## Cần cài

1. Node.js 18 hoặc mới hơn (nodejs.org, bản LTS).
2. Java 11 hoặc mới hơn (Temurin / Microsoft OpenJDK) – Emulator chạy bằng Java.
3. Internet lần đầu (npm tải thư viện theo `package-lock.json`, firebase-tools tải Emulator).

## Chạy

1. Giải nén `ARCOTEK-GD2.3.4-security-tests.zip` vào thư mục **trống** (đường dẫn không dấu càng tốt, ví dụ `D:\kiemthu234`).
2. Bấm đúp `chay-kiem-thu.bat`. Bộ chạy sẽ:
   - `npm ci` (lần đầu), kiểm Rules / PermModel.gs / bản sao mã web khớp mô hình quyền;
   - kiểm tĩnh (không còn dùng giá trị trả về của `withSecurityRulesDisabled`), kiểm chia nhóm, 15 ca đơn vị lõi nhận hàng;
   - tự kiểm bộ chạy (17 ca: phải bắt được lỗi có chủ đích, bỏ qua, ngắt, quá thời gian, thiếu tệp, độ phủ sai, chia nhóm…);
   - chạy **1.022 phép thử theo 14 nhóm** (mỗi nhóm tự bật 1 Emulator riêng, project riêng) + lặp M1–M4 ×10 (+ M4 trình duyệt nếu đã cài `browser\`).
3. Kết quả cuối: `KET QUA: TAT CA DAT` (mã 0) hoặc `KHONG DAT - ma N` (1 phép thử lỗi · 2 thiếu / trùng / sai số ca / mất ca gốc / đổi kỳ vọng · 4 quá thời gian · 5 lỗi khác · 6 thiếu bằng chứng độ phủ).
4. Gửi lại: thư mục `lan-chay\` (mỗi nhóm: TAP, độ phủ HTML + JSON, `ket-qua-nhom.json`, `emulator.log`), `ket-qua-tong-hop.json`, `lap-dong-thoi\`, `ket-qua-kiem-thu.txt`.

Linux / macOS: `bash chay-kiem-thu.sh` (cùng các bước).

## Tùy chọn

- `set GROUP_SIZE=80` trước khi chạy nếu máy ít RAM (nhóm nhỏ hơn).
- `set NO_REPEAT=1` để bỏ lặp M1–M4 (chỉ khi chạy thử nhanh – kết quả nghiệm thu PHẢI có lặp).
- M4 trình duyệt: `cd browser`, `npm ci`, `npx playwright install chromium`, rồi chạy lại `chay-kiem-thu.bat`.

## Sao lưu / khôi phục và diễn tập (gói staging)

- `scripts\sao-luu-emulator.bat`: kịch bản bắt buộc 200 vật tư bằng các lệnh thật → phải `26/26 ĐẠT`, mã 0.
- `scripts\run-drill.bat`: diễn tập R0–R5 + R9.
