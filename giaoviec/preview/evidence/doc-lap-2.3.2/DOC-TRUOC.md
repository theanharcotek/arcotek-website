# ARCOTEK 2.3.2 • Kiểm thử độc lập • 28/12/2026

**NO-GO.** Chưa đạt điều kiện R0. Chưa nên bắt đầu R1 hoặc chọn bản quay lui. Không có thay đổi trên hệ thống thật.

| Lượt | Chính | Q1-R | Bảo trì | Đồng thời | Tổng | Ca lỗi |
|---|---:|---:|---:|---:|---:|---|
| 1 | 696/696 | 104/104 | 48/48 | 1/4 | **849/852** | M1, M2, M3 |
| 2 | 696/696 | 104/104 | 48/48 | 1/4 | **849/852** | M1, M2, M3 |

Hai lượt chạy trọn bộ theo gói có SHA commit 6046122. Không cộng gộp. Đọc ket-qua-tong-hop.json và ket-qua-dong-thoi.tap trong từng lượt. Dùng báo cáo độ phủ HTML lần 2. Các báo cáo gốc khi giải nén khá lớn, chỉ cần đọc tệp văn bản để xem kết luận.

## Việc cần sửa trước khi diễn tập

1. **M1–M3** kiểm tra nhận đồng thời trên một dòng, duyệt nhận vượt và nhận xen kẽ hai dòng. Có lượt bị trả permission-denied. Chưa đủ căn cứ kết luận nguyên nhân là phân quyền sai hay trạng thái giao dịch thay đổi trong lúc xử lý. Thử bổ sung cho thấy lũy kế và bút toán khớp trong mẫu nhưng có đầu phiếu dở. Xem PHAM-VI.md và bo-sung/diag-*.tap. Không nới quyền để làm xanh phép thử.
2. **R1 chặn R3.** Sau khi áp dụng bảo trì chỉ đọc, kế toán không thể lập số dư. Đã tái hiện permission-denied ở bước tạo. Không mở lại toàn bộ quyền ghi trong lúc kiểm kê. Cần quy trình ký riêng khi kho vẫn khóa.
3. **Thứ tự ký.** Với Rules chính, ký Kế toán → Thủ kho → BGĐ vẫn thành công và checkOpening trả về danh sách lỗi rỗng. Kế hoạch yêu cầu Thủ kho → Kế toán → BGĐ. Xem bo-sung/R3.log và signoff.log.
4. **D07 đạt 6 bước riêng**, kể cả ngắt và tiếp tục, nhưng dữ liệu ký tạo sẵn qua Admin. Phải thử lại quy trình từ khóa ghi đến ký bằng tài khoản người dùng rồi chuyển đổi và đối soát trên cùng tập dữ liệu.

Gửi ZIP kèm nội dung PROMPT-CLAUDE.txt cho Claude. Chỉ yêu cầu chỉnh nhánh thử nghiệm, chưa triển khai thật. Chưa cần cung cấp mật khẩu, tài khoản đám mây hoặc khóa dịch vụ.

