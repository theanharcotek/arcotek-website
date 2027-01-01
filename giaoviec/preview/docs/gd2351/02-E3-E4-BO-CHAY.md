# 02 – E3, E4 và bộ chạy Emulator

## E3 (QA: nguồn 8/8, đích 13/14)
- **Nguyên nhân**: `full-dr-emulator.mjs` dòng 90 tạo việc của QLCT theo dạng cũ (`assignees`, `by`) và **không có `memberUids`**. Rules `tasks.create` đòi `request.auth.uid in memberUids`, nên bị từ chối. Rules đúng, dữ liệu thử sai.
- **Sửa**: mọi chỗ tạo việc trong bộ thử giờ dùng `taoViec()`, hàm này gọi `taskMembers()` trong `giaoviec/task-core.js`. Đây là **cùng hàm** ứng dụng dùng khi tính lại thành viên (`recompute`).
  - `sync-models` chép sang `security/model/task-core.js` và kiểm SHA khớp.
- **Ca đối chứng**, không nới Rules, không xóa ca lỗi:
  - Có người giao + người nhận → ghi được (`TCH-E3a`, full-dr bước "nghiệp vụ lại").
  - **Thiếu người giao** → `permission-denied` (`TCH-E3b`, ca đối chứng mới trong full-dr).
  - Người không phải thành viên không đọc được việc (`TCH-E3c`). Vai trò đối chứng chọn theo `perm-model`, không đoán theo tên.
- **Việc cũ thiếu `memberUids`**: `tai-chinh/task-thanh-vien.mjs`.
  - Chỉ suy ra từ trường UID (`assignerUid`, `assigneeUid`, `coUids`, `steps[].ownerUid`), **không theo tên** (TC-17).
  - Mặc định chỉ báo cáo. Có `--ghi` thì chỉ ghi trên đích cô lập, dùng `arrayUnion` (không bớt thành viên sẵn có).
- **Cảnh báo 1.000 biểu thức**: chỉ xác nhận được khi chạy Emulator. Bộ chạy mới lọc log mọi pha vào `canh-bao-1000-bieu-thuc.txt`. Danh sách `hasAny([...])` thêm vào chỉ là 1 biểu thức mỗi lệnh ghi. Kết luận: **CHƯA CHẠY**.

## E4 (QA: 12/13 với dữ liệu gốc)
- **Nguyên nhân 1**: lệnh cũ `emulators:exec --project demo-auth-nguon`. REST Auth Emulator (`accounts:signInWithPassword`, `resetPassword`) dùng **project mặc định của phiên**, nên phiên đăng nhập thuộc dự án nguồn và kết quả sai.
- **Nguyên nhân 2**: `tasks/t1` thiếu `memberUids` (xem E3).
- **Sửa**:
  - Bộ chạy gọi E4 với `--project demo-auth-dich`.
  - `auth-emulator.mjs` dừng (mã 2) nếu `GCLOUD_PROJECT` không phải `demo-auth-dich`.
  - `tasks/t1` tạo bằng `taoViec` → `memberUids` là [u-qlct, u-tk].
  - Kiểm tra mới: mọi phiên SDK máy khách đúng UID, có `aud = demo-auth-dich` và `user_id` đúng. Chỉ đọc claims, **không ghi token**.
- Trong full-dr, REST đăng nhập cũng kiểm `aud` / `user_id` của từng phiên (chỉ giải mã phần payload, không in token).

## Bộ chạy `qa-emulator/chay-e-2351.sh` / `.bat`
| Lỗi QA | Sửa |
|---|---|
| Rules trỏ ra ngoài thư mục cấu hình (`../../../security/firestore.rules`) | Mỗi lần chạy **sao chép** Rules vào `<lần chạy>/cau-hinh/` cùng `firebase.json` cạnh nó. Kiểm SHA-256 bản sao == nguồn (`rules-sha256.txt`). Lệch thì dừng, mã 20. |
| `\|\| true` nuốt lỗi pha nguồn | Bỏ. Mã thoát thật. E3: **nguồn lỗi → không chạy đích**, ghi mã 99 cho pha đích, bộ chạy trả ≠ 0. BAT cũng vậy (`if not "!RC!"=="0"`). |
| Ghi đè báo cáo | Mỗi lần chạy có thư mục riêng `lan-chay-2351/<giờ>-<pid>/`. Thư mục đã có thì dừng, mã 21. |
| E4 sai project | `--project demo-auth-dich` |
| — | E3 chạy **hai phiên độc lập** (`E3-lan1`, `E3-lan2`). KB200 chạy trên Emulator. `SHA256SUMS` cho mọi tệp kết quả. |

**Tự kiểm bộ chạy** `qa-emulator/tu-kiem-bo-chay.sh` (không cần Emulator): thay lệnh `firebase` bằng lệnh giả.
- Nguồn thoát 42, đích giả "thành công" → bộ chạy trả ≠ 0 và **không gọi** pha đích.
- Hai lần chạy ra hai thư mục; báo cáo lần 1 còn nguyên.
- SHA Rules khớp; Rules nằm trong thư mục cấu hình.
- E4 dùng `demo-auth-dich`.
- Không còn `|| true`. Lần chạy đầu, phép kiểm này đã **bắt được** bản chạy E3 cũ.

Kết quả: **8/8 PASS MÔ PHỎNG**.

`full-dr/chay-full-dr-emulator.sh` / `.bat` giờ chỉ gọi bộ chạy chung.
