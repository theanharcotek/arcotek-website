# ARCOTEK 2.3 • Kiểm thử độc lập 24/12/2026 • NO-GO

Bộ gốc sẵn có trong ZIP của Claude. Mã kiểm tra của hai gói con trùng khớp bản gửi riêng. Hai bộ Rules trong staging trùng với gói security. perm-model.js và bản sinh cho Apps Script khớp. Không có toàn bộ mã ứng dụng ui-v2 trong gói. Không cập nhật production hay staging.

## Kết quả

- Rules chính SHA-256 41ca7b9b7dadbee5d219fded7a2a1ac95ca6b315638d1f83956e7e649fb187a8. Node 24.24.0, OpenJDK 21, Firestore Emulator 1.19.8, demo-arcotek. Chạy node --test --test-reporter=tap với JAR khởi động trực tiếp, không chạy file BAT. Lưu báo cáo qua tools/save-coverage.mjs trước khi dừng. Ba file gốc cần gửi trong thư mục này là ket-qua-kiem-thu.tap, ket-qua-q1r.tap và rule-coverage.html. Mở HTML sau khi giải nén.
- Chính 522/525. Ba lỗi W15 ở u1, u7, u8 xảy ra sau khi hành vi tự duyệt đã bị chặn. withSecurityRulesDisabled trả Promise<void>. Đọc lại bằng getDoc(ref) với tài khoản đề nghị. Chỉ chạy lại W15 đạt 3/3, không thay Rules. Không coi là một lần chạy toàn bộ đã đạt. Xem W15/correction.patch.
- Có 28 dòng báo giới hạn 1.000 biểu thức trong các ca kỳ vọng chặn X11–X14. Không được dùng việc bị từ chối vì lỗi xử lý để kết luận đúng nghiệp vụ. Xem bộ thử độc lập receipt/ cho kịch bản hợp lệ ở các kích thước khác nhau.
- Q1-R chạy riêng cổng 8082, thay cổng duy nhất. 56/56, 7 vai trò, thiếu hồ sơ nhân viên hồ sơ. Q03 kỳ vọng cho phép u8 và u10 đọc trọn tasks. Không duyệt chính sách quay lui này. Nên chuẩn bị bản quay lui đã thử nghiệm có cùng phạm vi đọc an toàn, hoặc chế độ bảo trì nếu chưa có.
- Apps Script 10/10 trên giả lập. Chưa gọi dịch vụ thật. Chuyển đổi và D07 đã thử dữ liệu mẫu nhỏ, xem D07/README.md.
- Lệnh test:report và BAT ghép lệnh kiểm thử với lệnh lưu độ phủ nên có thể mất mã trả về của bước kiểm thử. Tách riêng mã thoát từng lệnh, xác nhận cả số ca, số lỗi, số bị bỏ qua, thiếu file, timeout và kiểm thử báo lỗi có chủ đích trước khi tin kết luận cuối.
- Tài liệu cần tách phần lịch sử 2.2 khỏi kết luận hiện tại. Phân biệt dashboard tính trên dữ liệu đã tải và trên toàn bộ dữ liệu được phép đọc. Bổ sung kiểm thử tìm mã cũ nằm ngoài trang đã tải và kiểm tra đồng thời.

## Thứ tự làm tiếp

Sửa bộ thử, xử lý giới hạn Rules mà giữ đủ ràng buộc số lượng, bổ sung đối soát, đổi chính sách Q1-R, chạy lại toàn bộ cả hai bộ, ghép Rules hiện hành và chạy lại trên đúng phiên bản. Diễn tập tại staging biệt lập trước khi xét triển khai. Không dùng các file thử làm bản triển khai trực tiếp.

Bộ receipt sử dụng Rules chính, dự án giả demo-arcotek cổng 8084, chạy tuần tự từ thư mục có firestore.rules và các thư viện của gói kiểm thử. BGĐ nhận đúng 100% lượng đặt trong một lần, mỗi dòng 10 đơn vị. Các cỡ 1, 5, 10, 11, 12, 13, 14 đạt. Cỡ 15 thất bại ở giới hạn 1.000 biểu thức. Đây không phải xác nhận rằng 14 dòng luôn an toàn ở mọi luồng.
