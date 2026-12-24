# Phân hệ Quản lý công trình – giai đoạn 2.1 / 2.2

> **Trạng thái hiện hành: GĐ 2.3.1 – NO-GO.** Kết luận, kết quả kiểm thử và rủi ro hiện hành nằm ở **GD2.3.1-BAO-CAO.md**. Các mục gắn nhãn **[LỊCH SỬ …]** chỉ để đối chiếu, **không còn hiệu lực** nếu mâu thuẫn với bản 2.3.1.

## GĐ 2.3 (preview, chưa triển khai)
Tích hợp RC2; chốt 9 quyết định nghiệp vụ; FW-1..FW-5, D-01..D-04, D-07; giao diện phân bổ chứng từ cho nhiều công trình / khoản mục; nhận hàng theo đơn mua (≤ 100%, vượt phải BGĐ duyệt); phân trang công việc / lịch sử kho; đo lượt đọc mô phỏng; chuẩn bị Staging. Không thêm phân hệ mới. Xem GD2.3-SO-SANH.md.


> Trạng thái: **bản xem trước với dữ liệu giả lập**, nhánh `ui-v2`. Chưa merge, chưa đổi database thật, Firestore Rules, Apps Script; chưa lên production.
> Tài liệu liên quan: PHAN-QUYEN · PERMISSION-COMPLIANCE · DATABASE-SCHEMA · FIRESTORE-RULES-DRAFT · INVENTORY-COSTING · FINANCIAL-WORKFLOW · DATA-INTEGRITY · SECURITY-REPORT · FIREBASE-COST-ESTIMATE · TEST-CHECKLIST · DEPLOYMENT-PLAN · ROLLBACK-PLAN · PRODUCTION-READINESS.

## [LỊCH SỬ 2.2] 0. Giai đoạn 2.2 – thay đổi chính (không thêm phân hệ mới)
- **Quyền**: một mô hình duy nhất (`perm-model.js`); Rules sinh tự động; nhật ký thay đổi quyền; quản trị kỹ thuật không còn leo thang quyền tài chính được.
- **Kho**: giá xuất bình quân gia quyền sau mỗi lần nhập (cấu hình được); sổ kho đủ tồn đầu → tồn cuối; hoàn trả theo phiếu xuất gốc; chặn tồn âm; xử lý làm tròn.
- **Chi phí**: tách dự toán / cam kết / thực tế / đã thanh toán / công nợ / tạm ứng / hoàn ứng; mua giao thẳng duyệt = cam kết, thực nhận = chi phí; thanh toán liên kết bằng ID; đảo bút toán thay vì sửa / xóa.
- **Hiệu năng**: chỉ tải tài chính của công trình đang mở.
- Giao diện chỉ bổ sung tối thiểu để kiểm thử: khối "Thực nhận hàng" trong chi tiết đơn mua giao thẳng, nút "Đảo" bút toán, thẻ 7 chỉ tiêu, cài đặt tính giá, nhật ký phân quyền.

## 1. Nguyên tắc

Công trình là trục liên kết. Công việc, đơn từ, phiếu kho, chi phí, tài liệu và tin nhắn **chỉ gắn `projectId`**, không sao chép dữ liệu. Dữ liệu tài chính nằm ở collection riêng, chỉ người có quyền mới tải về trình duyệt (xem PHAN-QUYEN).

## [LỊCH SỬ 2.1] 2. Dự toán chi phí (mới ở 2.1)

Tab **Dự toán & chi phí** của từng công trình.

- **10 khoản mục chuẩn**: vật tư, nhân công, thiết kế, thuê thầu phụ, vận chuyển, máy móc thiết bị, quản lý, công tác, dự phòng, khác. Có thể **thêm khoản mục tùy chỉnh**.
- **Mỗi khoản mục gồm**: dự toán ban đầu · điều chỉnh đã duyệt · dự toán hiện hành · chi phí thực tế · chênh lệch · tỷ lệ sử dụng (thanh màu theo ngưỡng) · ghi chú.
- **Tự tổng hợp**: giá trị HĐ trước thuế, tổng dự toán hiện hành (kèm ban đầu và điều chỉnh), lợi nhuận và tỷ suất dự kiến, tổng chi phí thực tế, ngân sách còn lại, chi phí vượt dự toán.
- **Cảnh báo** khi khoản mục dùng 80% / 90% / 100% dự toán; ngưỡng cấu hình được theo từng công trình. Cảnh báo hiện ở tab Dự toán, ở thẻ tài chính trong Tổng quan công trình và thành nhãn "Ngân sách" trong danh sách công trình (chỉ người có quyền thấy).
- **Không ghi đè dự toán ban đầu**:
  - Nhập dự toán ban đầu rồi bấm **Chốt dự toán ban đầu**. Sau đó giá trị ban đầu bị khóa, Rules cũng chặn sửa.
  - Mọi thay đổi về sau đi qua **Đề nghị điều chỉnh** (khoản mục, ± số tiền, lý do), được **Ban giám đốc duyệt**. Người đề nghị không tự duyệt.
  - **Lịch sử điều chỉnh** lưu đủ người đề nghị, thời điểm, lý do, người duyệt và ghi chú duyệt; chỉ thêm, không sửa, không xóa.
- **Chi phí thực tế** có bảng chi tiết kèm nguồn chứng từ: phiếu xuất kho, phiếu hoàn trả, đề nghị thanh toán, mua giao thẳng, nhập tay. Dòng do Quản lý CT nhập tay sẽ chờ Kế toán xác nhận.
- **Không tính trùng** giữa đề nghị mua, tạm ứng, thanh toán và xuất kho (bảng dưới là bản 2.1; bản 2.2 xem FINANCIAL-WORKFLOW – mua giao thẳng nay ghi **cam kết** khi duyệt và **chi phí** khi thực nhận):

| Chứng từ | Có tính chi phí công trình? |
|---|---|
| Đề nghị mua hàng (nhập kho) / phiếu nhập kho | Không – hàng vào kho |
| **Phiếu xuất kho cho công trình** | **Có** – SL × giá nhập (khoản Vật tư) |
| Phiếu hoàn trả từ công trình | Có – số âm |
| Đề nghị mua "Giao thẳng công trình" | Có – khi duyệt xong |
| Đề nghị tạm ứng | Không – chỉ theo dõi tạm ứng chưa quyết toán |
| **Đề nghị thanh toán / hoàn ứng** | **Có** – theo khoản mục chọn trong đơn, khi duyệt xong |
| Thanh toán cho một đơn mua (ghi số đơn mua) | Không – đã tính ở xuất kho / mua giao thẳng |
| Đề nghị đi công tác | Không – chỉ là dự trù |

  Mỗi dòng chi phí có id cố định theo chứng từ gốc (`px_<phiếu>`, `tt_<đơn>`…), nên một chứng từ không thể ghi nhận hai lần.
- Đề nghị mua có thêm ô **Nhận hàng** (Nhập kho / Giao thẳng công trình). Đề nghị thanh toán có thêm **Khoản mục chi phí** và **Thanh toán cho đề nghị mua hàng số**.

## [LỊCH SỬ 2.1] 3. Gantt (mới ở 2.1)

- **Liên kết phụ thuộc** FS (mặc định), SS, FF, SF, có **thời gian chờ** (số ngày, có thể âm để gối đầu). Mở bằng biểu tượng liên kết ở từng dòng; chọn **công việc tiền nhiệm**.
- **Ngăn liên kết vòng**: lựa chọn gây vòng bị khóa ngay trong danh sách.
- **Đường nối phụ thuộc** vẽ trên biểu đồ; liên kết vi phạm hiện màu đỏ nét đứt.
- **Cảnh báo xung đột tiến độ** kèm liên kết "Xem đề xuất dời".
- **Kéo thả**: kéo thanh để dời, kéo mép phải để đổi hạn (chỉ trên máy tính, chỉ người có quyền sửa công trình).
- **Xem trước ảnh hưởng** trước khi lưu: bảng các việc sẽ thay đổi (hiện tại → sau thay đổi, lệch bao nhiêu ngày), việc đã hoàn thành không bị dời, cảnh báo nếu vượt ngày hoàn thành công trình.
- **Xác nhận trước khi cập nhật**: có thể bỏ chọn từng việc phụ thuộc. Hạn đã giao **không bao giờ tự đổi** khi chưa có xác nhận của người có quyền. Mỗi lần dời đều ghi nhật ký của công việc.
- **Kế hoạch gốc so với thực tế**: vạch xám là kế hoạch gốc (ghi khi giao việc), thanh nhạt là kế hoạch hiện hành, phần đậm là tiến độ thực tế. Có vạch kế hoạch đến hôm nay, vạch đỏ đánh dấu ngày hoàn thành trễ. Phần tóm tắt cho biết số việc trễ so với kế hoạch gốc.
- **Mốc quan trọng**: đánh dấu công việc là mốc (hình thoi cam). Mốc của công trình (khởi công, hoàn thành, bảo hành, đợt thanh toán nếu có quyền) cũng hiện trên biểu đồ.
- Khi tính ngày làm việc, kết quả trong bảng xem trước **trùng với kết quả lưu thật**.

## 4. Rà soát liên kết dữ liệu

| Kiểm tra | Kết quả / xử lý ở 2.1 |
|---|---|
| Nhập một lần, dùng nhiều nơi | Nhân sự lấy từ tài khoản; công trình chọn theo mã ở giao việc, 5 mẫu đơn, phiếu kho; chi phí vật tư tự sinh từ phiếu xuất; chi phí thanh toán tự sinh khi duyệt |
| Không tạo bản ghi trùng | Mã công trình cấp bằng transaction (`meta/counters`); dòng chi phí có id theo chứng từ gốc; phòng chat công trình có id cố định `prj_<id>` |
| Đổi tên công trình | Mọi nơi hiển thị theo ID nên tên mới cập nhật ngay; phòng chat đổi tên theo; đơn đã duyệt hiện thêm "Tên khi lập đơn" |
| Chứng từ đã duyệt | Đơn đã duyệt: không còn nút Xóa, Rules cấm sửa nội dung; phiếu kho không sửa / xóa; lịch sử điều chỉnh dự toán không xóa |
| Xóa công trình | Không có chức năng xóa (Rules cấm). Dùng trạng thái "Hủy" để giữ mọi liên kết |
| Xóa công việc | Chặn nếu có công việc khác đang phụ thuộc vào nó |
| Mẫu quy trình | Chỉ là khuôn để tạo bước; công việc lưu bản sao các bước, sửa mẫu không ảnh hưởng việc đã giao |
| Tài khoản | Khóa tài khoản không xóa; tên người cũ vẫn hiện trong lịch sử |
| Tin nhắn | Phòng chat công trình gắn `projectId`; thành viên lấy theo nhân sự công trình |
| Dữ liệu cũ chưa có projectId | Vẫn hiển thị bằng tên đã lưu, xếp vào "Không gắn công trình (gồm dữ liệu cũ)". Màn **Cài đặt → Dữ liệu cũ chưa gắn công trình** chạy thử (chỉ đọc) và gợi ý khớp theo tên |
| Người được giao việc ngoài nhân sự công trình | Tự thêm vào `extraUids`/`memberUids` của công trình để xem được công trình đó (đúng với Rules) |

## 5. Thay đổi hành vi so với bản đang chạy (cần anh duyệt)
1. Quản trị (admin) **không còn** mặc định xem tài chính, không duyệt thay đơn, không đọc đơn từ của người khác.
2. Quản lý công trình chỉ thấy công trình và công việc của công trình mình tham gia (trước đây manager thấy tất cả).
3. Nhập / xuất / kiểm kê kho chỉ còn Thủ kho và BGĐ (trước đây mọi quản lý đều làm được), để người lập phiếu luôn có giá nhập khi ghi chi phí công trình.
4. Cột giá nhập và giá trị tồn trong kho chỉ hiện với người có quyền giá nhập.
5. Đơn đã duyệt không xóa được; chỉ xóa đơn đã hủy hoặc bị từ chối.

## 6. Cách xem thử
Nút **"Xem trước"** trên thanh trên cùng chuyển giữa 8 vai trò: BGĐ (+ quản trị), Quản trị hệ thống, Quản lý công trình, NV thiết kế, NV hồ sơ, NV thi công, Kế toán, Thủ kho.
Gợi ý xem:
- **ACT-2026-006 (Chung cư Biên Hòa Center)**: có phụ lục, điều chỉnh dự toán, khoản mục tùy chỉnh.
- **ACT-2026-002 (Kho lạnh Tân Phú)**: có cảnh báo ngân sách, xung đột Gantt, đề nghị chờ duyệt.
- **ACT-2026-005 (Nhà máy Sonadezi)**: dự toán chưa chốt, thử nhập và chốt.
