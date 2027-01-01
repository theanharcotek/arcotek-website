# Trần 1.000 biểu thức – tối ưu Rules tại nguồn (GĐ 2.3.5.3)

## Bằng chứng không nới quyền
`node security/tools/rules-tuong-duong.mjs` so Rules mới với bản 2.3.5.2 (`security/baseline/rules-2352/*`): **TƯƠNG ĐƯƠNG LOGIC**.

1. **Cấu trúc**: bỏ đối số mặc định và 5 hàm đã đổi khỏi bản mới thì phần còn lại **trùng khít** bản cũ, ở cả 4 biến thể.
2. **Mặc định**: 30 khóa quyền × 8 hồ sơ = 240 phép so mỗi biến thể. Biểu thức sinh ra bằng đúng `defaultsFor(hồ sơ)[khóa]` của bản cũ; hồ sơ lạ → `''`.
3. **Phạm vi**: `v in scopesFor(p)` ≡ `scopeOk(v, p)`, vét cạn 88 tổ hợp (giá trị × thành viên × PM × chỉ huy).
4. **5 hàm đã đổi** phải khớp đúng nguyên văn dạng đã chứng minh.

**Đối chứng âm** (`--dot-bien 1|2|3`): nới mặc định cho `tk`, bỏ điều kiện thành viên, đổi phạm vi `assigned` → cả 3 đều bị phát hiện, mã 1.

## Ước tính chi phí (mô hình tĩnh)
Công cụ: `security/tools/rules-cost.mjs`. Giả định xấu nhất: đối số đánh giá theo tên, `&&`/`||` tính cả hai vế. Đây là mô hình, **không thay Emulator**.

| Yêu cầu | 2.3.5.2 | 2.3.5.3 |
|---|---:|---:|
| tasks create (tổng 2 quy tắc) | 1.977 | 983 |
| – trong đó quy tắc việc (L449 cũ, nơi vượt trần) | 1.349 | 355 |
| tasks get (L444 cũ, nơi vượt trần) | 2.756 | 721 |
| Lớn nhất toàn bộ 151 cặp (đường dẫn, phương thức) | 5.558 | 1.305 |

Không cặp nào **tăng** so với bản cũ.

Mô hình **không dự đoán được trần thật**: `project_costs/entries` create (5.558) và `chats` update (3.355) ở bản cũ **không** chạm trần trong log QA. Vì vậy 2 cặp còn > 1.000 theo mô hình (1.305 và 1.042) chỉ được ghi là **CẢNH BÁO – cần Emulator xác nhận**.

## Kiểm thử bổ sung – chạy trên Emulator, báo riêng, không cộng vào 1.073 ca gốc
| Ca | Nội dung |
|---|---|
| TCH-CP-W4 | cùng việc, chỉ khác trường `budget` |
| TCH-CP-E3b | chỉ khác có / thiếu người giao trong `memberUids` |
| TCH-CP-P | chỉ khác công trình QLCT là / không là thành viên – đúng nhánh `capP(task.assign)` từng vượt trần |
| TCH-CP-E3c | cùng u-kt, chỉ khác có / không trong `memberUids` |
| TCH-SD-M/R ×16 | tìm kiếm, Dashboard, xuất dữ liệu × 8 vai trò, trước và sau phục hồi |
| TCH-DC-C | thiếu cấu hình theo dõi |

**Phân loại lỗi** (`security/lib/phan-loai-loi.mjs`):

| Loại | Chấp nhận là "bị chặn"? |
|---|---|
| `VUOT_TRAN_1000` | không – ca FAIL |
| `LOI_SDK` | không |
| `KET_NOI` | không |
| `QUYEN` | có |
| `QUYEN_LOI_DANH_GIA` | có, ghi riêng |

**Soát log**: `kiem-ket-qua.mjs` quét mọi `*.log` và `*.tap` của lần chạy, **kể cả ca xanh**. Chỉ một dòng "maximum of 1000 expressions" là pha đó FAIL. Tự kiểm T13 xác nhận hành vi này.

Tìm kiếm / Dashboard / xuất ở chế độ mô phỏng: 144/144 (8 vai trò × 9 truy vấn × trước / sau phục hồi bằng đúng cơ chế sao lưu).

**Trạng thái trên Emulator: CHƯA KIỂM THỬ.**
