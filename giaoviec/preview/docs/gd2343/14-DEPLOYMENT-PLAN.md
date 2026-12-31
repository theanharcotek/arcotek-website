# Kế hoạch triển khai (chưa thực hiện)

> GĐ 2.3.4.3 · nhánh `gd-2343` (từ `f0b3b24`, phiên bản đã kiểm thử độc lập) · ngày 31/12/2026 · **NO-GO production** · Firestore Emulator: **CHƯA CHẠY** ở môi trường Claude (tải bị chặn HTTP 403).

Không deploy trong GĐ này. Khi chủ doanh nghiệp phê duyệt sau Staging:

1. Đóng băng: sao lưu toàn bộ + kiểm kê production → điểm VERIFIED; chép ổ ngoài.
2. Bật cổng theo dõi `_u` (bat-theo-doi.mjs) theo hướng dẫn GĐ 2.3.4.1 trên Staging trước.
3. Cài bộ công cụ Windows, chạy 01, 09 (kiểm kê production lần đầu có thể mất 1–2 ngày ngân sách ở quy mô A; giữ dự phòng 3.000 lượt).
4. Ứng dụng: màn "Sao lưu và khôi phục" mới chỉ đọc `system/sao_luu` – không đổi Rules.
5. Theo dõi 2 tuần; tiêu chí quay lui ở 15-ROLLBACK-PLAN.
