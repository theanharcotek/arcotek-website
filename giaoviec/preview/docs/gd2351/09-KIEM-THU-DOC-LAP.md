# 09 – Hướng dẫn kiểm thử độc lập

Yêu cầu: Node 22, `npm ci` trong `giaoviec/preview/security` và `giaoviec/preview/staging/scripts`. Với Emulator cần thêm Java 21+.

## 1. Không cần Emulator
```
bash CHAY-KIEM-THU-2351.sh            (Linux)
CHAY-KIEM-THU-2351.bat                (Windows)
```
Lệnh này chạy `staging/scripts/chay-hoi-quy-2351.sh`. Kỳ vọng: mọi dòng trong `TOM-TAT.txt` có **mã 0**.

| Dòng | Kỳ vọng |
|---|---|
| `tai-chinh-p0` | 21/21 |
| `tu-kiem-bo-chay` | 8/8 |
| `full-dr-sim` | 22/22 |
| `kich-ban-200` | 37/37 |
| các bộ cũ | giữ nguyên số của 2.3.5 |

Giao diện (cần Chrome + Playwright, bản xem trước dựng bằng `pvbuild.sh`): `python3 tests/flows2351.py`. Kỳ vọng 8/8.

## 2. Emulator
Không dùng kết quả mô phỏng thay cho phần này.
```
bash CHAY-KIEM-THU-2351.sh emulator   (= qa-emulator/chay-e-2351.sh TAT-CA)
CHAY-KIEM-THU-2351.bat emulator
```
| Pha | Lệnh (bộ chạy tự sinh cấu hình) | Kỳ vọng |
|---|---|---|
| E1 | `security/chay-kiem-thu.sh`, gồm nhóm mới `tai-chinh-p0` (26 ca) | 1.044 + 26 ca đạt |
| E2 | `qa-emulator/p0-p1-emulator.mjs` | mọi dòng ĐẠT |
| E3 ×2 | `full-dr-emulator.mjs --pha nguon`, rồi **Emulator mới** `--pha dich` (lần 1, lần 2 độc lập) | `bien-ban-emulator.json` mọi dòng ĐẠT, gồm: thứ tự Firestore → quét tài chính → Auth; QLCT giao việc ghi được; đối chứng thiếu người giao bị từ chối; REST `aud = demo-arcotek-dich` |
| E4 | `auth-emulator.mjs` với `--project demo-auth-dich` | mọi dòng ĐẠT, gồm "đúng UID + đúng project" |
| E5 | seed Staging 2 lần | lần 1 mã 0, lần 2 mã 3 |
| KB200 | `kich-ban-200.mjs` | 37/37 |

## 3. Gửi lại
- Thư mục `staging/scripts/lan-chay-2351/<lần chạy>/`: `ma-thoat.tsv`, `rules-sha256.txt`, `commit.txt`, log từng pha, `canh-bao-1000-bieu-thuc.txt`, `SHA256SUMS`.
- `security/lan-chay/…`.
- `TOM-TAT.txt`.

Dòng KHÔNG ĐẠT ghi nguyên văn. **Không sửa kỳ vọng.**
