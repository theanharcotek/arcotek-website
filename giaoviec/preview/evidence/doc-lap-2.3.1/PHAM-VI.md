# ARCOTEK 2.3.1 • Phạm vi kiểm tra

Ngày 24/12/2026. Dùng dữ liệu tổng hợp trên demo-arcotek. Không truy cập Arcotek thật, không triển khai, không đụng tài khoản hay chi phí dịch vụ.

## Cách chạy

- Đối chiếu SHA-256 của hai ZIP độc lập với hai bản trong gói bàn giao. Các cặp trùng nhau. Đã kiểm manifest của bộ Rules và đối chiếu mã sinh tự động.
- Linux, Node 24.24.0, Java 21, Firestore Emulator JAR cục bộ, mã băm ở kiem-tra/SHA256.txt. Đã cài bằng npm ci ngoại tuyến theo lockfile, bỏ qua scripts. Dùng Java trực tiếp ở 127.0.0.1 cổng 8080 và chạy node tools/run-suites.mjs. Không chạy Windows BAT. Kết quả gốc tách khỏi thử nghiệm bổ sung.
- Gói security-tests riêng thiếu tệp ../staging/apps-script/PermModel.gs mà gen-gs.mjs cần. Xem kiem-tra/standalone.log. Thư mục goi-doc-lap bổ sung đúng đường dẫn từ ZIP Staging, bỏ thư mục bằng chứng 2.3 cũ để tránh nhầm. Giữ nguyên Rules và test. npm run check và 6 ca tự kiểm đạt. Khi chạy lại cần giải nén toàn bộ và giữ hai thư mục con cạnh nhau.
- Báo cáo độ phủ do runner lấy một lần sau bộ cuối. Không coi là bằng chứng độ phủ riêng từng bộ.
- Apps Script chạy 14/14 bằng dịch vụ giả lập. Chưa thử Google thật, tải 2 GB, gửi thư hoặc quyền Drive. Không có mã đầy đủ của web để xác nhận giao diện thực tế, hạn mức đọc hoặc luồng đầu cuối.

## Chuyển đổi D07

Thử riêng trên Emulator cổng 8088 bằng Firebase Admin với bộ mẫu nhỏ và mã gốc. D07/run.sh ghi quy trình trong môi trường thử. Dòng “GHI THẬT” do CLI in khi áp dụng trên demo-arcotek. Không dùng các tệp mẫu này cho dữ liệu thật.

- Không có số dư đầu kỳ bị chặn với mã 3. Có dữ liệu mẫu thì kế hoạch gồm 4 thực thể, 7 thao tác. Lần áp dụng đầu ghi 7, lần thứ hai ghi 0. Đối soát đạt.
- Đổi giá trị tồn từ 500.000 thành 400.000 và giữ nguyên số lượng, đối soát báo lệch. Khôi phục số tiền rồi đổi trường team.pm, đối soát cũng báo lệch. Xem D07/demo.log.
- Kiểm tra riêng checkOpening cho thấy UID bị thiếu, rỗng hoặc có khoảng trắng vẫn được chấp nhận ở một số trường hợp. Bản đề xuất bo-sung/uid.patch kiểm định dạng. Đã thử lại 5 đầu vào và 12 ca mô phỏng D07. Chưa chạy bản vá này trong đợt chuyển đổi trên Emulator. Cần đối chiếu danh tính, vai trò và xác nhận thực tế độc lập với nội dung JSON.
- Kiểm kê sau khi chốt phiếu và khóa ghi tại mốc cắt sổ. Thủ kho ký số lượng, kế toán ký giá trị, hai người khác nhau. Đề xuất BGĐ duyệt biên bản và xử lý chênh lệch trước chuyển đổi.
