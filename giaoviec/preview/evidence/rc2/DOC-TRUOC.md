# ARCOTEK 2.2 • Bản thử Rules ngày 24/12/2026

**NO-GO cho hệ thống thật.** Đây là bản sửa đề xuất riêng từ ARCOTEK-security-tests-GD2.2(1).zip. Chưa ghép với Rules đang chạy, chưa kiểm thử trên staging. Không thay thế toàn bộ cấu hình đang chạy bằng file trong gói. Không thay đổi nhánh ui-v2.

## Bằng chứng

- Kiểm tra hai gói kiểm thử trong và ngoài ZIP bàn giao cho kết quả SHA-256 trùng nhau. File perm-model.js ở hai nơi cũng trùng nhau.
- Bản gốc qua 64 ca trước khi Emulator báo lỗi nội bộ liên quan đến toán tử điều kiện ở R09. Lượt cô lập bỏ riêng R09 trên bản sao, giữ Rules gốc, kết thúc 336 ca gồm 330 đạt, 6 sai kỳ vọng, rồi phát sinh cùng dạng lỗi tại W33. Đã ngắt các lượt bị kẹt. Không cộng hai lượt với nhau. Đây là kết quả trên Emulator 1.19.8, chưa kết luận hành vi trên dịch vụ thật.
- R11 u7 được phép đọc danh sách chung trái kỳ vọng. W03, W04, W05 (hai vai trò), W06 bị từ chối dù được kỳ vọng cho phép. Log có lỗi vượt 1.000 biểu thức. Xem evidence/original-extract.txt.
- Bản sửa giới hạn quyền đọc toàn bộ đơn theo loại bản ghi, tách điều kiện truy vấn công nợ và giao việc, sinh bảng quyền theo hồ sơ và giảm việc đánh giá lặp khi cập nhật tài khoản. Khi giao việc không gắn công trình, chỉ chấp nhận giá trị quyền khẳng định. Cần duyệt lại chính sách này. Không đổi perm-model.js hoặc kỳ vọng 362 ca gốc.
- R12 vẫn cho kế toán đọc mọi đơn theo yêu cầu trong bộ thử. Nếu chỉ cho xem nhóm đơn tài chính, phải sửa đồng bộ mô hình, giao diện, truy vấn và bộ thử, bao gồm đơn nghỉ phép.
- Ca W15 có trong mô phỏng nhưng thiếu ở bộ Emulator gốc. extra.test.mjs kiểm riêng ba người tạo đề nghị và bị chặn khi tự duyệt. Không tính chung vào 362 ca.
- PASS ở ca yêu cầu từ chối chỉ chứng minh yêu cầu bị từ chối. Nhật ký còn dòng evaluation error, cần đối chiếu nguyên nhân trước khi duyệt. Không suy ra toàn bộ 248 dòng ma trận đã được kiểm chứng.

## Chạy lại tại thư mục vừa giải nén

Chỉ dùng dự án giả demo-arcotek, không có dữ liệu thật. Bộ thử xóa dữ liệu giả trước từng ca. Chạy riêng với Emulator sạch. Môi trường đã thử Node 24.24.0, Java 21, Firestore Emulator 1.19.8. Cài từ lockfile. Phiên chạy tại đây khởi động JAR trực tiếp, chỉ đổi cổng localhost của bản sao runner thành 8085 và 8089. File gói dùng 8080. Chạy tuần tự, không chạy đồng thời trên cùng cổng.

~~~sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm test
npx firebase emulators:exec --only firestore --project demo-arcotek "node --test --test-reporter=tap extra.test.mjs"
~~~

## Gửi Claude

Đối chiếu changes.patch với đúng phiên bản gốc. Trên nhánh thử, tích hợp mẫu Rules và bộ sinh, sinh lại Rules, chạy kiểm tra đồng bộ, chạy lại bộ gốc và bổ sung. Giữ nguyên các phần chat, setup và reads sau khi đối chiếu với bản hiện hành. Ghi riêng kết quả mô phỏng, Emulator và staging cho đúng phiên bản. Không tự triển khai.

Ưu tiên xử lý FW-1, FW-3, FW-4 và D-02, D-03. Đơn đã duyệt phải được đối chiếu với bút toán, xử lý được mất kết nối và thử lại mà không ghi trùng. Ràng buộc tổng phân bổ ở phía máy chủ. Liên kết phiếu nhập với đơn mua. Kiểm tra Apps Script, Drive và diễn tập khôi phục Q1-R trên staging. Giữ NO-GO đến khi có bằng chứng.

## Kết quả bản sửa

Đạt 362/362 và 3/3 bổ sung, 0 bỏ qua. Nhật ký TAP đầy đủ ở evidence. Các lệnh npm trên là hướng dẫn chạy lại với Firebase CLI, chưa thử trên Windows.
