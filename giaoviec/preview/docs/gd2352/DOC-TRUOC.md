# ĐỌC TRƯỚC – ARCOTEK GĐ 2.3.5.2

**Trạng thái: NO-GO cho dữ liệu thật.**

Lỗi chặn nghiệm thu (P0 mất liên kết hồ sơ khi chuyển đổi dữ liệu hỗn hợp) đã được tái hiện và sửa trong mã. Tuy vậy, mọi kiểm thử cần **Firestore Emulator** vẫn **CHƯA CHẠY** trong môi trường của Claude, vì tải Emulator bị chặn (`storage.googleapis.com` trả 403). Bộ kiểm thử độc lập cần chạy lại trên máy có Java.

- Nhánh `gd-2352`, tạo từ `84bf18f`. Không merge, không deploy, không billing. Không đụng tới database, Rules, Apps Script, Drive hay Staging thật.
- Đầu vào đã đọc:
  - gói `ARCOTEK-QA.zip`: DOC-TRUOC.md, E1.tsv, các tệp TAP, mixed.mjs, recheck.mjs, extra.mjs, w4.patch, legacy.log, local.sh;
  - yêu cầu GĐ 2.3.5.2;
  - prompt ARCOTEK-2352-Claude.txt.

## Nhãn kết quả dùng trong gói
| Nhãn | Nghĩa |
|---|---|
| **PASS MÔ PHỎNG** | Firestore giả lập trong bộ nhớ; lô ghi nguyên tử, tiền điều kiện `lastUpdateTime`, `ALREADY_EXISTS` như thật |
| **PASS MÔ PHỎNG (Firestore giả lập + Auth Emulator thật)** | LEGACY, E5: Auth Emulator chạy thật bằng `firebase-tools` cục bộ, Firestore vẫn giả lập |
| **CHƯA KIỂM THỬ** | Mọi pha cần Firestore Emulator: E1 (1.070 gốc + 3 mới), E2, E3 ×2, E4, E5, KB200, MIX `--emulator`, LEGACY trên Emulator |

Không có PASS EMULATOR, PASS STAGING, PASS WINDOWS THẬT hay PASS DRIVE THẬT nào trong gói này.

## Chạy kiểm thử độc lập
| Việc | Linux | Windows |
|---|---|---|
| Không cần Emulator | `bash CHAY-KIEM-THU-2352.sh` | `CHAY-KIEM-THU-2352.bat` |
| Emulator (Java 21+, không đăng nhập Firebase thật) | `bash CHAY-KIEM-THU-2352.sh emulator` | `CHAY-KIEM-THU-2352.bat emulator` |

Bộ chạy tự kiểm kết quả bằng `kiem-ket-qua.mjs` và ghi `ket-qua-tong-hop.json` (máy đọc được). Gửi lại thư mục `giaoviec/preview/staging/scripts/lan-chay-2352/<lần chạy>/`.

## Đọc tiếp
Đọc `GD2.3.5.2-BAO-CAO.md` trước (có bảng so sánh với 2.3.5.1 và 10 câu trả lời), rồi đến các tệp 05–21.
