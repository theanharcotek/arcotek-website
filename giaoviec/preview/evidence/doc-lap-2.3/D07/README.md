# Đối soát D-07 • Bản sửa thử riêng

Đã chạy migrate-2.3.mjs của gói staging trên Firestore Emulator ở localhost:8088 với demo-arcotek và dữ liệu nhỏ tự tạo. Thực hiện cả chạy thử và ghi vào Emulator. Tạo 1 tài khoản, 1 công trình, 1 vật tư tồn 10 đơn vị × 50.000 đ, 1 phiếu nhập và 1 đề nghị mua. Chuyển đổi thực hiện 8 thao tác. Không sử dụng dữ liệu khách hàng. Không thử việc khôi phục hệ thống thật.

Hai thay đổi độc lập sau lần chuyển đổi chuẩn:
- value.json giảm riêng giá trị tồn từ 500.000 xuống 400.000 đ, giữ số lượng 10.
- nested.json khôi phục đúng giá trị tồn rồi thay người phụ trách trong projects/p.team.pm từ u sang v, giữ số lượng tài liệu.

Bản gốc trả ĐẠT ở cả hai tình huống. Kiểm tra cũ bỏ qua giá trị tồn kho theo từng mã. Cách tuần tự hóa đối tượng chỉ dùng tên trường cấp đầu nên bỏ sót dữ liệu lồng bên trong.

Bản sửa bổ sung đối chiếu từng mã, kiểm ID cũ và sự hiện diện trường giá cũ, tuần tự hóa khóa theo từng cấp. before/ và after/ là kết quả hai lần chạy độc lập. Dùng bản sửa phải tạo lại cả hai ảnh chụp v2. Không dùng chéo bản. Lệnh kiểm lại 3 tình huống từ dữ liệu đi kèm, không cần Firebase: node D07/check.mjs từ thư mục gốc gói.

Bản sửa có phạm vi giới hạn. Không thay đổi cách tính số dư ban đầu của script chuyển đổi. Giá nhập gần nhất nhân tồn không đủ chứng minh giá trị tồn đầu kỳ theo bình quân. Cần chủ kho và kế toán xác nhận số dư nguồn. Còn cần đối soát các trường được phép thay đổi trong từng chứng từ, số tiền từng phiếu, số lô, dữ liệu thiếu giá, chuyển đổi dở dang và kiểu dữ liệu Firestore đặc biệt. Chỉ dùng demo.mjs trên Emulator trống, tách biệt. Để tái tạo, chép demo.mjs sang thư mục scripts của gói staging có firebase-admin, đặt FIRESTORE_EMULATOR_HOST=127.0.0.1:8088. Chạy node demo.mjs seed, chuyển đổi dữ liệu demo bằng script gốc trên cùng Emulator, sau đó node demo.mjs verify để tạo hai tình huống. Bước verify thay đổi mẫu trong Emulator.
