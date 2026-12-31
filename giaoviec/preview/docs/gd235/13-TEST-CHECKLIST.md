# 13 – Danh mục kiểm thử (GĐ 2.3.5)

Chạy ở môi trường Claude ngày 01/01/2027 (Node v22.24.0, OpenJDK 21.0.13), nhánh `gd-235`. **Mọi kết quả là PASS MÔ PHỎNG** (Firestore / Auth / Drive giả lập, Chrome thật cho giao diện). Firestore / Auth Emulator: **CHƯA CHẠY** (tải bị chặn 403). Kết quả 2.3.4.3 **không** được cộng vào. Chạy lại: `bash staging/scripts/chay-hoi-quy-235.sh`.

## 1. Bộ mới GĐ 2.3.5
| Bộ | Lệnh | Kết quả |
|---|---|---|
| Đường dẫn tương đối / tuyệt đối / có dấu / khoảng trắng / thư mục khác / BAT (chay.mjs) / Task Scheduler (cwd `/`) / Emulator script | `node duong-dan-tests.mjs` | 7/7 |
| Drive DRV-01..12 | `node drive/drive-tests.mjs` | 12/12 |
| Drive tệp lớn 1 KB → 2 GB | `node drive/drive-file-lon-tests.mjs --toi-da 2G` | 8/8 (trên đĩa cục bộ) |
| Auth AUTH-01..11 | `node auth/auth-tests.mjs` | 11/11 |
| Kiểm theo nhóm KN-01..07 | `node kiem-nhom-tests.mjs` | 7/7 |
| Backup Manager QL-01..11 | `node quan-ly/quan-ly-tests.mjs` | 11/11 |
| Full DR mô phỏng (12 bước + 15 tình huống, 16 ca) | `node full-dr/full-dr-sim.mjs` | 16/16 |
| Staging ST-01..04 | `node staging-235/staging-tests.mjs` | 4/4 |
| Giao diện W01..W04 | `python3 tests/flows235.py` | 4/4 |

## 2. Hồi quy (kỳ vọng không đổi)
| Bộ | Kết quả 2.3.5 |
|---|---|
| P0 2.3.4.3 | 29/29 |
| P1 2.3.4.3 | 11/11 |
| sao-luu-tests | 28/28 |
| sao-luu-2341 | 47/47 |
| sao-luu-2342 (đầy đủ) | 27/27 |
| sao-luu-sua-loi | 16/16 |
| D-07 | 38/38 |
| DR cũ | 32 PASS MÔ PHỎNG · 0 FAIL · 1 CHƯA KIỂM THỬ / 33 (DR-31 như 2.3.4.3) |
| Kịch bản 200 vật tư | 37/37 |
| Danh mục | 4/4 |
| Rules: liệt kê 1.044 ca / 26 nhóm, kiểm admin, lõi 15/15, tự kiểm bộ chạy | đạt (chạy Rules thật cần Emulator – CHƯA CHẠY) |
| flows2343 | 2/2 |
| flows2342 | 7/8 – P01 là thay đổi kỳ vọng **có chủ đích từ 2.3.4.3** (ghi ở docs/gd2343/11-TEST-CHECKLIST) – không đổi trong 2.3.5 |

## 3. Thay đổi bộ thử có giải thích
| Bộ / ca | Thay đổi | Lý do |
|---|---|---|
| QL-05 | tìm bước gia tăng theo **tên** thay vì vị trí 0 | bộ điều phối thêm bước "kiểm kê cây lần đầu" (sửa lỗi phát hiện ở QL-11); kỳ vọng (mã 3 khi chưa có bản toàn bộ) giữ nguyên |
| Bộ cũ (sao-luu-tests C13, 2341 R01–R04, 2342 G01–G15) | **không đổi**; quy tắc mới (7/4/6/1, bắt buộc điểm đã xác minh khi dọn tự động) chỉ bật qua `--tu-dong` + cấu hình | giữ kỳ vọng cũ, thêm quy tắc mới không phá hành vi xóa có xác nhận của người được phép |
| DD-06, DRV-08, KN-02 | sửa **kịch bản thử viết mới trong GĐ này** (thứ tự full→incr; số tệp CT = 8; ca âm tính phải giữ `_u` cũ và collection lớn) | lỗi của bộ thử mới, không phải của mã sản phẩm |

## 4. CHƯA KIỂM THỬ (phải chạy bởi bên kiểm thử độc lập / chủ doanh nghiệp)
Firestore Emulator: P0/P1 (`qa-emulator/p0-p1-emulator.mjs`), full-dr Emulator (`full-dr/chay-full-dr-emulator.sh`), auth-emulator, Rules 1.044 ca (`security/chay-kiem-thu.sh`), tải A/B/C với SDK máy khách + Rules · Firebase Auth thật · Google Drive API thật · Staging · Windows thật (Task Scheduler, DPAPI, NTFS ACL, ngủ / đánh thức, BAT) · Microsoft 365 / SharePoint thật · 7 ngày người dùng thật · RTO đo thật.
