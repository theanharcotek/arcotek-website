# Hướng dẫn cho bên kiểm thử độc lập

> GĐ 2.3.4.3 · nhánh `gd-2343` (từ `f0b3b24`, phiên bản đã kiểm thử độc lập) · ngày 31/12/2026 · **NO-GO production** · Firestore Emulator: **CHƯA CHẠY** ở môi trường Claude (tải bị chặn HTTP 403).

## Gói `ARCOTEK-GD2.3.4.3-independent-QA.zip`

Tự đủ: mã nguồn app (`giaoviec/`), toàn bộ `preview/staging` (scripts, apps-script Code.gs / PermModel.gs / appsscript.json, firestore.indexes.json, package-lock), `preview/security` (Rules chính, Q1-R, bảo trì, chốt sổ, mẫu .tpl, mô hình quyền, bộ thử, lockfile), `staging/rules` (bản sao Rules cho `run-drill.sh`), bộ thử P0 / P1 / DR / hồi quy, kết quả mô phỏng, tài liệu. Không cần ghép tệp từ gói cũ.

## Thứ tự chạy (Emulator mới, trống cho MỖI bước)

```
cd giaoviec/preview/staging/scripts && npm ci
FIRESTORE_EMULATOR_HOST=127.0.0.1:8094 node qa-emulator/p0-p1-emulator.mjs --thu-muc ./qa-out      # P0 cli/control/deep + chưa biết nhánh + quota + RPC thật
# các tệp cli.mjs / control.mjs / deep.mjs / quota.mjs gốc của bên kiểm thử: chép vào thư mục này và chạy như trước (mỗi tệp một Emulator trống)
bash sao-luu-emulator.sh          # 200 vật tư
bash run-drill.sh                 # R0–R5 + R9 (Rules lấy từ ../rules hoặc ../../security)
cd ../../security && bash chay-kiem-thu.sh   # 1.044 ca + độ phủ (JAVA_TOOL_OPTIONS mặc định -Xmx4g -Xss16m)
```

Lưu ý: `quet-cau-truc` nay là kiểm kê cây; trong cli.mjs gốc, `exec()` chấp nhận mã 0 / 6 / 7 – kiểm kê có thể trả **9** (điểm INCOMPLETE) khi bản sao không chứa nhánh – đó là kết quả **mong đợi** cho kịch bản "bản sao lập khi chưa biết nhánh", không phải lỗi lệnh.

## N100 – độ phủ HTTP 500

Phân tích: chức năng N100 đạt 1/1; cả HTML (1.441 byte) và JSON (63 byte) trả 500 ba lần → lỗi phía bộ dựng báo cáo của Emulator, không phải Rules từ chối. Phiên N100 chỉ có 1 ca nên không do số ca; nghi do biểu thức Rules lồng sâu (100 dòng) làm tràn ngăn xếp / bộ nhớ khi dựng cây độ phủ. Đã làm: (1) bộ chạy lưu **nội dung phản hồi lỗi** (≤ 800 ký tự) + `JAVA_TOOL_OPTIONS` vào `ket-qua-nhom.json` để biết tên ngoại lệ Java; (2) mặc định `-Xss16m` cho JVM Emulator. Đề nghị chạy lại N100 với `-Xss16m -Xmx4g`, và nếu vẫn 500 thì thử Emulator mới hơn. 5 phiên N100 tách riêng (`rules.n100.test.mjs`) vẫn giữ tên riêng, KHÔNG thay thế ca gốc. Độ phủ thiếu vẫn ghi **MISSING COVERAGE**. **Chưa giải quyết.**

## Những gì Claude chưa chạy

Emulator (mọi phần), Staging, Windows thật, Drive, DPAPI, R0–R9, độ phủ Rules.
