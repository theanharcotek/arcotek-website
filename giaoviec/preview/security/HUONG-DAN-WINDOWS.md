# Hướng dẫn chạy kiểm thử Firestore Rules trên Windows

Bộ kiểm thử chạy **Firestore Rules bản nháp giai đoạn 2.3** trên **Firebase Emulator** (máy chủ Firestore giả lập chạy ngay trên máy anh).

- Chỉ dùng project giả `demo-arcotek` và dữ liệu giả lập.
- **Không** kết nối dự án Firebase thật.
- **Không** cần đăng nhập Google, **không** cần bật billing.
- Trong thư mục **không có** mật khẩu, token hay khóa bí mật nào.

## 1. Cài đặt (một lần)
1. **Node.js 18 trở lên** (bản LTS): https://nodejs.org → tải bản Windows Installer, cài mặc định.
2. **Java 11 trở lên** (Firebase Emulator cần Java): https://adoptium.net → tải *Temurin 17 LTS* (.msi). Khi cài, tích chọn **Set JAVA_HOME** và **Add to PATH**.
3. Mở **Command Prompt** mới và kiểm tra:
   ```
   node -v
   java -version
   ```

## 2. Chạy kiểm thử
**Cách nhanh:** giải nén ZIP, rồi bấm đúp `chay-kiem-thu.bat`.

**Hoặc** chạy từng lệnh trong Command Prompt:
```
cd đường-dẫn\security
npm ci
npm test
```
- `npm ci` cài thư viện đúng phiên bản trong `package-lock.json`.
- Lần đầu, Emulator tự tải về khoảng 60 MB vào `%USERPROFILE%\.cache\firebase\emulators`.
- Windows Firewall có thể hỏi quyền cho Java → chọn **Private networks** (Emulator chỉ chạy nội bộ ở cổng 8080).

## 3. Đọc kết quả
- Mỗi dòng có dạng: `✔ W13 u8 · Sửa dự toán ban đầu đã chốt → chặn`
  - `✔` = đạt đúng kỳ vọng.
  - `✖` = **không đạt**.
- Tổng cộng 362 phép thử: 45 thao tác × 8 vai trò, cộng 2 phép thử tài khoản khóa / chưa đăng nhập.
- Kết quả được lưu vào `ket-qua-kiem-thu.txt`. Gửi file này để ghi vào TEST-CHECKLIST dưới mục **PASS Emulator / FAIL**.

## 4. Lỗi thường gặp
| Thông báo | Cách xử lý |
|---|---|
| `java is not recognized` | Cài lại Java, nhớ tích Add to PATH, rồi mở cửa sổ lệnh mới |
| `Port 8080 is not open` / đang bị dùng | Tắt chương trình đang dùng cổng 8080, hoặc sửa `firebase.json` → `"port": 8081` và sửa `port: 8080` trong `rules.test.mjs` |
| `firestore.rules CHƯA khớp perm-model.js` | Chạy `npm run gen` để sinh lại Rules từ mô hình quyền |
| Lỗi mạng khi `npm ci` | Kiểm tra Internet / proxy công ty |

## 5. Các file trong thư mục
| File | Vai trò |
|---|---|
| `model/perm-model.js` | Mô hình quyền – **nguồn duy nhất** (bản sao của `giaoviec/perm-model.js`) |
| `firestore.rules.tpl` | Khung Rules |
| `tools/gen-rules.mjs` | Sinh `firestore.rules` từ mô hình quyền |
| `firestore.rules` | Rules bản nháp đã sinh (CHƯA đưa lên Firebase thật) |
| `rules.test.mjs` | Bộ kiểm thử |
| `firebase.json` | Cấu hình Emulator (chỉ Firestore, cổng 8080) |
| `package.json`, `package-lock.json` | Thư viện, phiên bản khóa cố định |
| `chay-kiem-thu.bat` | Chạy một chạm trên Windows |

## [LỊCH SỬ 2.3] Bổ sung GĐ 2.3
- `chay-kiem-thu.bat` chạy **hai bộ**: `rules.test.mjs` (525 phép thử, Rules 2.3) và `rules.q1r.test.mjs` (56 phép thử, Rules quay lui Q1-R), rồi lưu báo cáo độ phủ `bang-chung\rule-coverage.html`.
- Gửi lại 3 tệp: `ket-qua-kiem-thu.tap`, `ket-qua-q1r.tap`, `bang-chung\rule-coverage.html` (+ `ket-qua-kiem-thu.txt` nếu có lỗi).
- Trên Linux / macOS: `npm ci --ignore-scripts --no-audit --no-fund && npm run check && npm run test:report`.
- Kiểm tra SHA-256 trước khi chạy: `certutil -hashfile firestore.rules SHA256` phải ra `41ca7b9b7dadbee5d219fded7a2a1ac95ca6b315638d1f83956e7e649fb187a8`.

## [LỊCH SỬ] GĐ 2.3.1
- `chay-kiem-thu.bat`: (1) kiểm Rules khớp mô hình, (2) **tự kiểm bộ chạy** – phải bắt được lỗi có chủ đích, bỏ qua, ngắt, quá giờ, thiếu tệp, Emulator chưa chạy; không đạt thì DỪNG, (3) chạy 4 bộ: chính 592, Q1-R 72, bảo trì 48, đồng thời 3.
- Kết luận chỉ "ĐẠT" khi mọi bộ đủ đúng số phép thử, 0 lỗi, 0 bỏ qua, 0 hủy, có đủ tệp. Mã thoát: 1 lỗi phép thử · 2 sai số / thiếu kết quả / bị ngắt · 3 Emulator chưa chạy · 4 quá giờ · 5 lỗi khác.
- Gửi lại: `ket-qua-tong-hop.json`, 4 tệp `.tap`, `bang-chung\rule-coverage.html`, `ket-qua-kiem-thu.txt`.
- SHA-256 `firestore.rules` 2.3.1: `b173f1853d02ed14cf103c01b4495f54b2d9ca1ff1004a3a0e2192e210af1633` (xem `SHA256SUMS.txt`).

## [LỊCH SỬ] GĐ 2.3.2
1. Giải nén **toàn bộ** `ARCOTEK-GD2.3.2-security-tests.zip` vào một thư mục sạch (VD `C:\arcotek-test`). Gói đã kèm `staging-apps-script\PermModel.gs` và `COMMIT.txt`, không cần gói Staging bên cạnh.
2. Cài Node.js 18+ và Java 11+ (Temurin). Mạng phải tải được Firestore Emulator lần đầu (từ `storage.googleapis.com`).
3. Bấm đúp `chay-kiem-thu.bat`. Thứ tự: `npm ci` → `npm run check` (Rules + PermModel.gs khớp mô hình quyền) → tự kiểm bộ chạy (6 tình huống) → Emulator + 4 bộ.
4. Kỳ vọng: chính **696** · Q1-R **104** · bảo trì **48** · đồng thời **4** = 852 (715 ca cũ 2.3.1 + 137 ca mới 2.3.2). Thiếu ca cũ → mã 2.
5. Gửi lại: `ket-qua-tong-hop.json` (có commit, SHA-256, mã thoát, ca cũ / mới từng bộ), 4 tệp `.tap`, `bang-chung\chinh|q1r|bao-tri|dong-thoi.rule-coverage.html`, `ket-qua-kiem-thu.txt`.
6. Chạy không cần bấm phím (máy chủ CI): `set CI=1` trước khi chạy BAT.
- SHA-256 `firestore.rules` 2.3.2: `0fc7fe4504f2f2359da330f98a77350f846ad7cd53e36b135e1c63530c292fc5` (đối chiếu `SHA256SUMS.txt`; `certutil -hashfile firestore.rules SHA256`).
- Linux / macOS: `npm ci --ignore-scripts --no-audit --no-fund && npm test`.

## GĐ 2.3.3 (hiện hành) – Windows / Linux / macOS
1. Giải nén **toàn bộ** `ARCOTEK-GD2.3.3-security-tests.zip` vào thư mục sạch. Cần Node.js 18+ (khuyên 20/22), Java 11+ (Temurin 21), mạng tải được Firestore Emulator lần đầu.
2. **Windows**: bấm đúp `chay-kiem-thu.bat` (đặt `CI=1` để không dừng chờ phím; BAT tự đặt `JAVA_TOOL_OPTIONS=-Xmx4g`).
   **Linux / macOS**: `export JAVA_TOOL_OPTIONS=-Xmx4g && npm ci --ignore-scripts --no-audit --no-fund && npm test`.
3. Kỳ vọng: chính **808** · Q1-R **104** · bảo trì **48** · đồng thời **10** · chốt sổ **17**; 852 ca gốc còn đủ; 6 kỳ vọng đổi đúng `baseline/ky-vong-doi-2.3.3.json`; sau đó **lặp M1–M4 × 10**.
4. Mã thoát: 0 đạt · 1 có ca lỗi · 2 sai số ca / mất ca gốc / kỳ vọng đổi chưa khai báo · 3 Emulator chưa chạy · 4 quá giờ · 5 khác · **6 phép thử đạt nhưng thiếu / sai bằng chứng độ phủ**.
5. M4 trong trình duyệt (tùy chọn): `cd browser && npm ci && npx playwright install chromium && cd ..` rồi chạy lại (BAT tự bật khi có `browser\node_modules`; Linux/macOS: `RUN_BROWSER=1 npm test`).
6. Gửi lại: `ket-qua-tong-hop.json`, 5 tệp `.tap`, `bang-chung\`, `lap-dong-thoi\` (10 TAP + tong-hop.json), `lan-chay\`, `ket-qua-trinh-duyet.json` (nếu chạy), `ket-qua-kiem-thu.txt`.
