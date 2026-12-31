# 21 – Hướng dẫn kiểm thử độc lập (gói ARCOTEK-GD2.3.5-independent-QA.zip)

Gói **tự đủ** (không cần tệp GĐ 2.3.4.3): mã nguồn app + mô hình quyền + Rules (+ template) + Apps Script (`Code.gs`, `PermModel.gs`) + toàn bộ công cụ sao lưu / khôi phục / kiểm kê / ngân sách / đồng thời / Drive / Auth / Backup Manager / full DR + dữ liệu giả + adapter giả lập Drive (M365: không cần adapter – dùng thư mục đồng bộ cục bộ, có bộ thử dự phòng) + bộ thử hồi quy lỗi cũ + `package.json` / `package-lock.json` + tài liệu + kết quả kỳ vọng (`ket-qua-claude/`) + danh sách chưa kiểm thử.

## 0. Chuẩn bị
Node 22 LTS, Java 21+ (Emulator), Python 3 + Playwright (giao diện, tùy chọn). Kiểm `SHA256SUMS-GD2.3.5.txt`.
```bash
unzip ARCOTEK-GD2.3.5-independent-QA.zip -d qa235 && cd qa235/giaoviec/preview/staging/scripts && npm ci
(cd ../../security && npm ci)
```
## 1. Không cần Emulator (so với `ket-qua-claude/TOM-TAT.txt`)
`bash chay-hoi-quy-235.sh /tmp/hq235` – kỳ vọng mọi dòng mã 0 (flows chạy riêng: `cd ../../tests && python3 flows235.py` sau khi dựng bản xem trước).
## 2. Emulator (CHƯA CHẠY ở môi trường Claude – trọng tâm kiểm thử)
| # | Lệnh | Kỳ vọng |
|---|---|---|
| E1 | `cd ../../security && bash chay-kiem-thu.sh` | 1.044 ca đạt |
| E2 | `npx firebase emulators:exec --config full-dr/firebase.full-dr.json --only firestore --project demo-2343 "node qa-emulator/p0-p1-emulator.mjs --thu-muc ./qa-out"` (đường dẫn **tương đối** – lỗi ENOENT 2.3.4.3 đã sửa) | mọi dòng ĐẠT, mã 0 |
| E3 | `bash full-dr/chay-full-dr-emulator.sh ./full-dr-out` | `bien-ban-emulator.json` mọi dòng ĐẠT (danh sách ở 03-FULL-DISASTER-RECOVERY §5) |
| E4 | `npx firebase emulators:exec --config full-dr/firebase.full-dr.json --project demo-auth-nguon --only firestore,auth "node qa-emulator/auth-emulator.mjs"` | mọi dòng ĐẠT |
| E5 | `node staging-235/seed-staging.mjs --project demo-arcotek-staging --kho-lien-ket /tmp/lk --ghi --xac-nhan demo-arcotek-staging` (với Emulator, `ARCOTEK_KHOA_AUTH` ≥ 12 ký tự) | seed 1 lần; lần 2 bị từ chối (mã 3) |
## 3. Windows thật
`quan-ly\windows\01…15` theo 19-HUONG-DAN-CHU-DOANH-NGHIEP với project Emulator / Staging; kiểm: lịch import đủ 5 tác vụ, tắt máy lúc 18:30 → bật lại → tác vụ 5 chạy bù; rút ổ ngoài → cảnh báo; DPAPI; `icacls`.
## 4. Báo cáo lại
Gửi `bien-ban-emulator.json`, thư mục `qa-out`, `full-dr-out`, `security/lan-chay`, ảnh màn hình Backup Manager, nhật ký BAT. Dòng KHÔNG ĐẠT ghi nguyên văn – **không sửa kỳ vọng**.
