# Danh mục kiểm thử nghiệm thu – GĐ 2.3.5.2

Nhãn: PASS EMULATOR · PASS MÔ PHỎNG · PASS STAGING · PASS WINDOWS THẬT · PASS DRIVE THẬT · FAIL · CHƯA KIỂM THỬ.

| Mã | Nội dung | Lệnh | Kết quả 2.3.5.2 (Claude) |
|---|---|---|---|
| E1 | 1.070 ca Rules gốc + 3 ca mới (TCH-DC-*), báo riêng | `chay-e-2352.sh E1` | **CHƯA KIỂM THỬ** |
| E2 | P0/P1 sao lưu | `… E2` | **CHƯA KIỂM THỬ** |
| E3 | 2 lần diễn tập độc lập, biên bản theo pha | `… E3` | **CHƯA KIỂM THỬ** |
| E4 | Authentication (`demo-auth-dich`) | `… E4` | **CHƯA KIỂM THỬ** |
| E5 | Seed Staging 2 lần (0 rồi 3) | `… E5` | PASS MÔ PHỎNG (Firestore giả lập + Auth Emulator thật); Emulator: CHƯA KIỂM THỬ |
| KB200 | 200 vật tư | `… KB200` / hồi quy | PASS MÔ PHỎNG 37/37; Emulator: CHƯA KIỂM THỬ |
| MIX | Chuyển đổi hỗn hợp, 18 ca | `node tai-chinh/mix-tests.mjs [--emulator]` | PASS MÔ PHỎNG 18/18; Emulator: CHƯA KIỂM THỬ |
| FIN | 81 giá trị + xử lý / phê duyệt | `node tai-chinh/gia-tri-tests.mjs` | PASS MÔ PHỎNG 14/14 |
| NV | 20 chỉ tiêu từng dòng | `node tai-chinh/nghiep-vu-tests.mjs` | PASS MÔ PHỎNG 6/6 |
| QUYỀN | Mô hình quyền | `node tai-chinh/quyen-tests.mjs` | PASS MÔ PHỎNG 8/8 |
| DR | Phục hồi thảm họa | `node full-dr/full-dr-sim.mjs`, `dr-tests` | PASS MÔ PHỎNG 22/22 + 32/33 (1 chưa kiểm thử, có từ trước) |
| KHÓA | Mất khóa / mất máy | `node khoa-tests.mjs` | PASS MÔ PHỎNG 8/8 |
| XM | Xác minh nhiều ngày | `node xac-minh-tests.mjs` | PASS MÔ PHỎNG 7/7 |
| LƯU TRỮ | Đóng băng (nguyên mẫu) | `node luu-tru/luu-tru-tests.mjs` | PASS MÔ PHỎNG 6/6 |
| FREE | Hạn mức 7 người | `node performance/du-bao-2352.mjs` | DỰ BÁO (không phải đo) |
| LEGACY | Phục hồi dữ liệu 2.3.5 | `qa-emulator/legacy-emulator.mjs` | PASS MÔ PHỎNG 18/18 (Firestore giả lập + Auth Emulator thật); Emulator: CHƯA KIỂM THỬ |
| RUNNER | Tự kiểm bộ chạy, 11 tình huống + đối chứng | `bash qa-emulator/tu-kiem-bo-chay-2352.sh` | PASS MÔ PHỎNG 13/13 |
| REGRESSION | Hồi quy toàn bộ | `bash chay-hoi-quy-2352.sh` | 35/35 bộ mã 0; giao diện flows2351 8/8, flows235 4/4 (chạy lại trên bản 2.3.5.2) |
| WINDOWS | BAT | `CHAY-KIEM-THU-2352.bat` | **CHƯA KIỂM THỬ** trên Windows thật |
| DRIVE / STAGING | | | **CHƯA KIỂM THỬ** |

Tiêu chí E1: 1.070/1.070 ca gốc đạt, 3/3 ca mới đạt; 0 skipped, 0 cancelled, 0 todo, 0 missing. Kiểm bởi `kiem-ket-qua.mjs` (đọc từng TAP, không cộng ca đối chứng vào ca gốc).
