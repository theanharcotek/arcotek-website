# So sánh GĐ 2.3.4.1 → GĐ 2.3.4.2

| Hạng mục | GĐ 2.3.4.1 (commit 1d3e1a6) | GĐ 2.3.4.2 |
|---|---|---|
| Ghim GIU | Chỉ giữ thư mục ghim → **xóa nền** (QA) | Bản ghim = điểm bắt buộc + toàn bộ phụ thuộc; lỗi bất kỳ → chặn cả kế hoạch |
| CLI dọn dẹp | Xóa sau khi so mã kế hoạch | + khóa đồng thời, vân tay kho, khôi phục thử từng điểm từ tệp còn lại, kiểm lại trước xóa, thư mục thử nghiệm |
| Phạm vi chu kỳ | Sơ đồ cứng + collection gốc; nhóm con lạ **bỏ sót im lặng** | Quét cấu trúc + chứng nhận 30 ngày; nhóm lạ được chép đủ + cảnh báo; 6 trạng thái chuẩn |
| Bắt kịp | 1 lần, `Infinity` → **198 lượt** với ngân sách 25 | Nhiều vòng, phân trang, checkpoint mỗi trang, PAUSED; tối đa 25 / 25 |
| Ngân sách tối thiểu | Không có → có thể không tiến triển | 2 lượt / bước; nhỏ hơn → PAUSED ngay, báo rõ |
| Dựng chuỗi khôi phục | Theo thời gian (báo gãy giả khi chu kỳ dài ngày) | Theo liên kết `prev`, kiểm thứ tự toàn danh sách |
| Sổ đăng ký sơ đồ | Thiếu `chats/*/state` | Khai báo `boQua` có lý do; S05 đối chiếu mã app |
| Đối soát chuyển đổi | v3 băm cả `_u` → lệch 454 tài liệu | v4: bỏ `_u` cấp gốc, kiểm `_u` riêng, bút toán từng tài liệu |
| Diễn tập R0–R5 | Ghi thiếu `_u`; R9 luôn chạy | Ghi có `_u`; R9 chỉ khi R0–R5 đạt; dọn dữ liệu tách riêng |
| Bộ chạy Rules | Độ phủ cùng tiến trình; nặng chỉ N100; cổng 8080 cố định | Lưu chức năng trước, độ phủ tiến trình riêng; N015/020/030/050/100 riêng; cổng theo biến; 6 phán quyết |
| Dữ liệu đo | A = demo, B / D nội suy, E 22 tin nhắn | A–E đo trực tiếp, đúng số, phòng chat trước tin |
| Phông chữ khi đo | Google Fonts (lỗi tải) | Phông hệ thống |
| Dự báo | 13 tình huống | 14 tình huống + T14 có điều tiết, tính chi phí quét cấu trúc |
| Windows | `sao-luu-emulator.bat`, hướng dẫn chung | 8 BAT + khóa DPAPI + báo cáo tiếng Việt + cảnh báo + hướng dẫn khi máy hỏng |
| Số ca sao lưu mô phỏng | 28 + 47 + 35 | 28 + 47 + **27** + 35; D07 29 → **38** |
