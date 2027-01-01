# Hướng dẫn chạy lại kiểm thử – GĐ 2.3.5.3

Giải nén ZIP vào thư mục mới. Chỉ dùng dữ liệu giả, project `demo-*`, Emulator cục bộ. Không đăng nhập Firebase thật.

| Việc | Lệnh |
|---|---|
| Không cần Emulator (Linux) | `bash CHAY-KIEM-THU-2353.sh` → `giaoviec/preview/ket-qua-hoi-quy-2353/TOM-TAT.txt` |
| Emulator (Java 21+), đủ pha | `bash CHAY-KIEM-THU-2353.sh emulator` |
| Chỉ một số pha | `bash CHAY-KIEM-THU-2353.sh emulator E1 E3` |
| Windows | `CHAY-KIEM-THU-2353.bat` / `CHAY-KIEM-THU-2353.bat emulator` |

Pha Emulator: E1 · E2 · E3 ×2 · E4 · E5 · KB200 · MIX · LEGACY · BANG-CHUNG · DIEN-TAP · CHINH-THUC (run-suites, độ phủ) · LAP (M1–M4 ×10).

Kết quả nằm tại `giaoviec/preview/staging/scripts/lan-chay-2353/<giờ>-<pid>/`:
- `ket-qua-tong-hop.json` (máy đọc được, gồm `soatLog`: số dòng log theo loại);
- `ma-thoat.tsv`, `moi-truong.json` (commit, Node, Java, Firebase CLI);
- `sha256-nguon.txt`, `rules-sha256.txt`, `E1/*.tap`, `E1/tai-chinh-log/*.jsonl`;
- báo cáo từng pha, `SHA256SUMS`.

**Tiêu chí đạt**: `ket-qua-tong-hop.json` có `"dat": true`. Mọi dòng "maximum of 1000 expressions" ở bất kỳ log nào đều làm pha FAIL.

**Kiểm nhanh không cần Emulator** (trong `giaoviec/preview/staging/scripts`):
```
node ../../security/tools/rules-tuong-duong.mjs
node ../../security/tools/rules-cost.mjs ../../security/firestore.rules --so-sanh ../../security/baseline/rules-2352/firestore.rules
node tai-chinh/bang-chung-tests.mjs
node full-dr/mat-tep-drive-tests.mjs
bash qa-emulator/tu-kiem-bo-chay-2353.sh
```
