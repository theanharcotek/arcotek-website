# Kế hoạch Staging (sau khi Emulator đạt)

> GĐ 2.3.4.3 · nhánh `gd-2343` (từ `f0b3b24`, phiên bản đã kiểm thử độc lập) · ngày 31/12/2026 · **NO-GO production** · Firestore Emulator: **CHƯA CHẠY** ở môi trường Claude (tải bị chặn HTTP 403).

1. Điều kiện vào: `qa-emulator/p0-p1-emulator.mjs` 10/10, `sao-luu-emulator.sh` 37/37, Rules 1.044 ca + độ phủ, `run-drill.sh` R0–R5 + R9 đạt, ca âm tính R5 → R9 giữ khóa – **trên bản 2.3.4.3**, không cộng kết quả cũ.
2. Project Staging Spark riêng, dữ liệu GIẢ quy mô A (~15.000 tài liệu) + nhánh cha ảo cố ý + nhóm ngoài sơ đồ.
3. Chạy 7 ngày lịch đầy đủ (BAT 10 trên máy thử): ghi sổ ngân sách, Console Usage (đọc / ghi / xóa / lưu trữ) mỗi ngày → đối chiếu dự báo 07 (lệch > 30% → chỉnh mô hình).
4. Diễn tập: khôi phục vào Emulator từ bản trên ổ ngoài (DR-32 thật), đo RTO; khôi phục một phần vào project Staging thứ 2 (giới hạn 20.000 ghi / ngày).
5. Kiểm 8 vai trò sau khôi phục bằng Rules (DR-30 thật).
6. Báo cáo: PASS Staging tách riêng PASS Emulator / mô phỏng.
