# Danh mục kiểm thử – GĐ 2.3.5.3

Nhãn dùng trong bảng: PASS EMULATOR · PASS MÔ PHỎNG · PASS STAGING · PASS WINDOWS THẬT · PASS DRIVE THẬT · FAIL · CHƯA KIỂM THỬ.

| Nhóm | Lệnh | Kết quả (Claude) |
|---|---|---|
| E1 – 1.073 ca gốc + 21 ca mới báo riêng | `chay-e-2353.sh E1` | **CHƯA KIỂM THỬ** |
| E2 | `… E2` | **CHƯA KIỂM THỬ** |
| E3 ×2 (đối chiếu hai chiều) | `… E3` | **CHƯA KIỂM THỬ**; chạy khô: nguồn 8/8, đích đến hết đăng nhập 8/8 |
| E4 | `… E4` | **CHƯA KIỂM THỬ** |
| E5 | `… E5` | PASS MÔ PHỎNG (Firestore giả lập + Auth Emulator thật): lần 1 mã 0, lần 2 mã 3 |
| KB200 | hồi quy | PASS MÔ PHỎNG 37/37 |
| MIX | `tai-chinh/mix-tests.mjs` | PASS MÔ PHỎNG 18/18 |
| LEGACY | `qa-emulator/legacy-emulator.mjs` | PASS MÔ PHỎNG 26/26 (Firestore giả lập + Auth Emulator thật) |
| BANG-CHUNG (P1) | `tai-chinh/bang-chung-tests.mjs` | PASS MÔ PHỎNG 18/18 |
| BANG-CHUNG trên Emulator | `tai-chinh/bang-chung-emulator.mjs` | giả lập 6/6; Emulator **CHƯA KIỂM THỬ** |
| DIEN-TAP 2 lần | `full-dr/dien-tap-hai-lan-mo-phong.mjs` | PASS MÔ PHỎNG 3/3; Emulator **CHƯA KIỂM THỬ** |
| DR | `dr-tests.mjs` + `full-dr/full-dr-sim.mjs` | PASS MÔ PHỎNG 33/33 (0 chưa kiểm) + 22/22 |
| Mất tệp Drive | `full-dr/mat-tep-drive-tests.mjs` | PASS MÔ PHỎNG 5/5 (Drive giả lập) |
| Rules tương đương | `security/tools/rules-tuong-duong.mjs` | TƯƠNG ĐƯƠNG 4 biến thể; đột biến 3/3 bị bắt |
| Chi phí Rules | `security/tools/rules-cost.mjs` | ước tính tĩnh (không phải Emulator) |
| Tìm kiếm / Dashboard / xuất | `qa-emulator/tim-kiem-mo-phong.mjs` | PASS MÔ PHỎNG 144/144; Emulator (TCH-SD-*) **CHƯA KIỂM THỬ** |
| Xác minh gia tăng lập lịch | `quan-ly/xac-minh-lich-tests.mjs` | PASS MÔ PHỎNG 4/4 |
| Bộ chạy tự kiểm | `qa-emulator/tu-kiem-bo-chay-2353.sh` | PASS MÔ PHỎNG 14/14 |
| CHINH-THUC (run-suites, độ phủ) + LAP (M1–M4 ×10) | `chay-e-2353.sh CHINH-THUC LAP` | **CHƯA KIỂM THỬ** |
| Hồi quy | `chay-hoi-quy-2353.sh` | PASS MÔ PHỎNG 46/46 bộ mã 0; giao diện flows2351 8/8, flows235 4/4 |
| Windows / Drive thật / Staging | | **CHƯA KIỂM THỬ** |

Điều kiện E1: 1.073/1.073 ca gốc, 0 skipped / cancelled / todo / missing, và **0 dòng log chạm trần 1.000 ở mọi tệp, kể cả ca xanh**.
