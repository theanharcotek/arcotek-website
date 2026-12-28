# Phạm vi và cách đọc kết quả • 28/12/2026

Kiểm tra ba gói ARCOTEK 2.3.2. SHA commit do gói cung cấp là 604612276a4ea94a82e67a68774643b6a9c4bf4a. Không có Git đầy đủ để chứng thực HEAD từ xa. Hai ZIP riêng khớp SHA-256 với hai ZIP trong bàn giao. Ba bản Rules và mẫu sinh Rules khớp giữa security-tests và staging-plan. Đã kiểm danh sách mã và vai trò trong 715 ca cũ bằng TAP của 2.3.1 đi kèm. Việc trùng mã không bảo đảm nội dung ca cũ chưa thay đổi.

## Hai lượt chính thức

Linux, Node 24.24.0, Java 21, Firebase CLI 13.29.1, Firestore Emulator 1.19.8, project demo cục bộ. Cài npm ci --ignore-scripts --no-audit --no-fund theo lockfile. GIT_COMMIT lấy từ COMMIT.txt. Chạy npm test hai lần, mỗi lần trên thư mục giải nén riêng với cùng phụ thuộc. Lần đầu chạy song song D07 trên cổng 8088, tách khỏi 8080. Lần hai dùng cùng node_modules, tăng giới hạn bộ nhớ Java từ 1.600 lên 4.800 MiB. Không sửa Rules và test chính thức.

Mỗi thư mục lan-1, lan-2 có ket-qua-tong-hop.json, 4 TAP, mã thoát, nhật ký và bang-chung. HTML bộ chính lần 1 là trang lỗi INTERNAL do Java heap space. Không dùng tệp đó đánh giá độ phủ. JSON lần 1 đọc được. Log kiểm tra đối chiếu nguồn Rules bằng JSON nằm trong kiem-tra/verify-*.log. Chỉ đọc báo cáo độ phủ lớn khi cần.

## Thử bổ sung trên Emulator riêng

- bo-sung/diagnostic.mjs và diagnostic.diff cho biết khác biệt với rules.concurrency.test.mjs. Ba lượt độc lập chuyển kiểm tra lỗi Rules xuống sau kiểm tra dữ liệu, giữ nguyên điều kiện đạt. Ghi thêm kết quả theo từng yêu cầu. Không cộng ca chẩn đoán vào 852 ca.
- M1 có 4 đầu phiếu đang ghi từ yêu cầu bị từ chối trong mỗi lượt. M3 lần lượt có 8, 6, 11. Số này gồm cả từ chối do vượt lượng và do Rules. Dữ liệu kiểm tra sau giao dịch đạt trong cả ba lượt, kể cả lũy kế và số tiền bút toán theo kiểm tra có sẵn. M2 có đúng một lần phê duyệt và chỉ cộng 2 một lần. Test tạo đầu phiếu trước giao dịch, không có bước đóng đầu phiếu ở M1/M3. Cần kiểm tra vòng đời phiếu trên web. Chưa kết luận ứng dụng thật có lỗi tồn phiếu hay sai tiền.
- M4 khởi tạo phiên SDK mới sau 2/5 dòng, thử tiếp tục và kiểm tra kết quả. Không cắt mạng thật, không chạy trình duyệt thật.
- bo-sung/confirm-demo.mjs thực hiện ký bằng 3 tài khoản SDK mô phỏng đúng vai trò và dùng script kiểm tra trên dữ liệu đã ký. Khi thêm phiếu kho sau mốc chốt, script từ chối. R3.mjs chạy với tham số firestore.rules.maint rồi firestore.rules trên Emulator riêng. Thử quy trình vận hành, không triển khai bất kỳ Rules nào lên dịch vụ thật.
- Để tái hiện, đặt các tệp .mjs bổ sung trong s (gói security-tests), thư mục p kế bên chứa gói staging-plan, cả hai đã cài phụ thuộc. Dùng Emulator trống cổng 8094 cho ký, 8095 cho chẩn đoán, FIRESTORE_EMULATOR_HOST tương ứng và TEST_PROJECT=demo-arcotek-diag cho chẩn đoán. Dùng các phiên Emulator sạch giữa các kịch bản.

## D07

Chạy bash d07-emulator.sh trên project demo. Dòng GHI THẬT trong log là chế độ apply của script trên Emulator. Bộ D07 dùng Admin tạo bản ghi ký mẫu và không cấu hình Rules của ứng dụng. Vì vậy D07 đạt không chứng minh tài khoản web ký được trong R3. 450 mã mẫu khớp số dư đã ký, tổng lượng 4.500 và tổng giá trị mẫu 216.101.025 đồng. Kế hoạch có 905 thao tác, ngắt có chủ đích, tiếp tục 505 thao tác, chạy lại 0. Tệp kế hoạch cuối cùng rỗng do ghi đè sau khi đã hoàn tất.

## Giới hạn

D07 mô phỏng 23/23, Apps Script với dịch vụ giả lập 14/14, bộ chạy tự kiểm 6/6. Chưa thử Windows BAT, trình duyệt và thiết bị thật, Drive, gửi thư, tải file lớn, bản ghép Rules đang chạy, khôi phục, lượt đọc thực tế hoặc Staging. Chưa xác nhận bộ web đầy đủ vì gói bàn giao chứa patch. Không tác động hệ thống đang vận hành.
