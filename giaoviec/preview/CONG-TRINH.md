# Phân hệ Quản lý công trình – Phân tích, kế hoạch tích hợp và thay đổi cần duyệt

> Trạng thái: **chỉ có bản xem trước (preview) với dữ liệu mô phỏng**, nằm trên nhánh `ui-v2`.
> Chưa sửa database thật, chưa đổi backend / Firestore Rules / Apps Script, chưa đưa lên production.

## 1. Phân tích & hướng tích hợp

**Nguyên tắc:** Công trình là "trục" liên kết. Mọi bản ghi khác (công việc, đơn từ, phiếu kho, tài liệu, chat) chỉ **gắn `projectId`**. Không sao chép dữ liệu nên không bị trùng.

| Phân hệ hiện có | Cách liên kết | Ghi chú |
|---|---|---|
| Công việc (`tasks`) | thêm `projectId` + `project` (tên lưu lại để hiển thị) + `coUids` (người phối hợp) | Tab "Công việc" của công trình dùng lại đúng component danh sách, chỉ lọc theo `projectId`. Giao việc từ công trình sẽ tự chọn sẵn công trình, gợi ý người phụ trách và người phối hợp. |
| Đơn từ (`tasks` kind=form) | `form.data.projectId`, `projectCode`; `congtrinh` vẫn lưu tên (bản chụp lịch sử) | Gắn vào các mẫu: mua hàng, xuất vật tư (bắt buộc), tạm ứng, thanh toán, công tác. Đơn đã duyệt giữ nguyên tên công trình tại thời điểm duyệt. |
| Kho (`stock_moves`) | `projectId`; phiếu nhập có thêm cờ `ret:true` = hoàn trả từ công trình | Bộ lọc công trình trong Kho chuyển sang lọc theo ID. |
| Chat | phòng `prj_<projectId>`, thành viên = nhân sự công trình | Tạo khi bấm "Nhắn tin" / "Tạo nhóm chat công trình". |
| Tài liệu | file trong công việc / đơn của công trình tự hiện ở tab Hồ sơ; file tải lên trực tiếp lưu ở `projects.docs` | 12 thư mục chuẩn; số phiên bản tăng khi trùng tên. |
| Tổng quan | khối "Tiến độ công trình" lấy theo `projectId`, có cảnh báo nguy cơ chậm / quá hạn | |

**Cách tính tiến độ (đã thể hiện trong preview):**
- Trọng số của mỗi công việc = tổng số ngày kế hoạch của các bước. Ví dụ việc 27 ngày nặng gấp 9 lần việc 3 ngày. Không coi mọi việc nặng như nhau.
- Tiến độ thực tế = trung bình có trọng số của % từng việc.
- Tiến độ kế hoạch đến hôm nay = phần thời gian đã trôi qua của từng việc (việc đã xong tính 100%), cũng tính có trọng số.
- **Nguy cơ chậm**: có việc quá hạn, hoặc kế hoạch vượt thực tế từ 15% trở lên. **Quá hạn**: đã qua ngày hoàn thành dự kiến mà chưa xong.
- Có thể chuyển một công trình sang tính bình quân. Đề xuất sau này thêm trường "khối lượng / giá trị" cho từng công việc để tính chính xác hơn.

**Chi phí – quy tắc không tính trùng:**
- Vật tư = phiếu **xuất** kho trừ phiếu **hoàn trả**, tính theo giá nhập. Đề nghị mua và phiếu nhập không cộng vào chi phí công trình (chúng chỉ là luồng mua vào kho).
- Đề nghị thanh toán đã duyệt = chi phí ngoài kho. Công tác = đề nghị công tác đã duyệt. Nhân công / thầu phụ / vận chuyển / khác do kế toán ghi nhận; chỉ dòng "đã xác nhận" mới được tính.
- Tạm ứng **không** phải chi phí. Chỉ theo dõi phần "chưa quyết toán" = tạm ứng đã chi − số đã hoàn ứng trên các đề nghị thanh toán.
- Doanh thu ghi nhận = các đợt thanh toán đã ghi nhận, quy về giá trước thuế. Lợi nhuận thực tế = doanh thu ghi nhận − chi phí đã xác nhận.
- Mua hàng hình thức "Công nợ" đã duyệt được tính vào công nợ nhà cung cấp.

## 2. Bản xem trước – có gì để trải nghiệm

- **Menu mới, gom thành nhóm và thu gọn được**: Tổng quan (Tổng quan, Lịch làm việc, Báo cáo) · Dự án (Công trình, Công việc, Giao việc mới, Mẫu quy trình) · Điều hành (Đơn từ, Kho) · Trao đổi · Hệ thống (Tra cứu, Tài khoản, Cài đặt).
- **Danh sách công trình**: 6 KPI; bộ lọc theo khách hàng, phụ trách, dịch vụ, trạng thái, khu vực, thời gian; 3 kiểu xem (danh sách, thẻ, timeline có dải bảo hành). Cột giá trị HĐ chỉ hiện với người có quyền tài chính.
- **Tạo / sửa công trình**: mã tự sinh dạng ACT-2026-013. Phân biệt chủ đầu tư và khách hàng ký hợp đồng. Chọn nhiều dịch vụ. Gán nhân sự theo 7 vai trò từ tài khoản sẵn có. Nhập 6 mốc ngày. Hợp đồng và phụ lục có các đợt thanh toán (tự tính tiền theo %), hợp đồng không bắt buộc.
- **Chi tiết công trình – 8 tab**: Tổng quan, Công việc, Tiến độ (Gantt ngày/tuần/tháng có kế hoạch, thực tế, vạch hôm nay, mốc ◆), Vật tư (dự toán / đề nghị mua / đã duyệt / đã xuất / hoàn trả / còn thiếu), Chi phí & công nợ (tab này ẩn hẳn với người không có quyền), Hồ sơ (12 thư mục), Trao đổi, Bảo hành & bảo trì.
- **Liên kết**: chọn công trình (gõ mã hoặc tên) trong Giao việc mới, Sửa công việc, các mẫu đơn và phiếu nhập/xuất kho. Thêm **Người phối hợp** cho công việc.
- **Lịch làm việc** (dạng tháng; trên điện thoại chuyển sang danh sách), **Báo cáo** (theo nhân viên / công trình / bộ phận; sao chép hoặc xuất CSV), **Cài đặt** (ngày nghỉ lễ có nạp sẵn Tết âm lịch và Giỗ Tổ, tự lùi hạn qua ngày lễ; bảng phân quyền đề xuất).
- **Chức vụ** và cờ **Kế toán** trong tài khoản.
- Đổi vai xem thử bằng nút "Xem trước" trên thanh trên cùng: Quản trị, Quản lý (có quyền tài chính), Nhân viên thi công, Nhân viên thiết kế, Kế toán – thủ kho.

## 3. Thay đổi Database / API / Phân quyền (chờ duyệt, CHƯA thực hiện)

### 3.1 Collection mới
**`projects/{id}`**
```
code, name, status(plan|active|paused|done|warranty|cancel), services[],
client, owner, contact, phone, email, address, kcn, area, note,
team{ pm, lead, design[], docs[], super[], build[], co[] }, memberUids[],
dates{ recv, start, end, actualEnd, wStart, wEnd }, method('weight'|'equal'),
docs[] {name,url,id,size,mime,folder,ver,by,at}, maint[], repairs[], driveUrl,
createdAt, createdBy, updatedAt, updatedBy
```
**`projects/{id}/private/finance`** (tách riêng để Rules chặn được ở backend)
```
contracts[] {kind,no,date,preTax,vat,total,pays[]{name,pct,amount,due,paid,paidAt,recognized}},
budget[] (dự toán vật tư có đơn giá), estCost{vt,nc,tp,vc,ct,khac}, costs[]
```
> Trong preview các trường tài chính đang nằm chung trong `projects` cho đơn giản. Khi làm thật **bắt buộc tách** sang `private/finance`, vì Firestore không chặn được từng trường riêng khi đọc.

**`meta/holidays`**: `{ skip: bool, days: [{d:'YYYY-MM-DD', n:'Tên'}] }`

### 3.2 Trường bổ sung (không xóa / đổi trường cũ – tương thích ngược)
- `tasks`: `projectId?`, `project?` (tên chụp lại), `coUids?[]`; `memberUids` sẽ gồm thêm `coUids`.
- `tasks.form.data`: `projectId?`, `projectCode?`.
- `stock_moves`: `projectId?`, `ret?`.
- `users`: `position?`, `ketoan?`, `fin?` (quản lý được xem tài chính).
- `chats`: phòng `prj_<id>` có `projectId`.

### 3.3 Firestore Rules (bản nháp)
```
function me() { return get(/databases/$(database)/documents/users/$(request.auth.uid)).data; }
function isAdmin() { return me().role == 'admin'; }
function isMgr() { return me().role in ['admin','manager']; }
function isFin() { return isAdmin() || me().ketoan == true || me().fin == true; }

match /projects/{pid} {
  allow read: if isMgr() || isFin() || request.auth.uid in resource.data.memberUids;
  allow create: if isMgr();
  allow update: if isMgr() || request.auth.uid in [resource.data.team.pm, resource.data.team.lead];
  allow delete: if isAdmin();
  match /private/{doc} {
    allow read, write: if isFin();
  }
}
match /meta/holidays { allow read: if signedIn(); allow write: if isAdmin(); }
```
- Rules của `tasks` đang dùng `memberUids` sẵn, chỉ cần client ghi thêm `coUids` vào `memberUids` (hàm `recompute` đã làm).
- Rules của `stock_moves`: giữ như cũ (thủ kho ghi). Phiếu `ret` vẫn là phiếu nhập.

### 3.4 Apps Script
- Nhận thêm tham số `projectId` khi tải file → lưu vào thư mục Drive `Công trình/<mã> – <tên>/<thư mục hồ sơ>`.
- Email thông báo: thêm dòng "Công trình: ACT-…".

### 3.5 Phân quyền đề xuất cho 8 vai trò
| Vai trò | Xem CT | Tạo | Sửa | Duyệt | Xóa | Xuất | Giá trị HĐ | Chi phí | Lợi nhuận |
|---|---|---|---|---|---|---|---|---|---|
| Quản trị hệ thống | Tất cả | Tất cả | Tất cả | Tất cả | Tất cả | Có | Có | Có | Có |
| Ban giám đốc | Tất cả | Tất cả | Tất cả | Tất cả | CT, mẫu | Có | Có | Có | Có |
| Quản lý công trình | CT được giao | Việc, đơn trong CT | CT được giao | Bước được giao | Không | CT được giao | Nếu được cấp | CT được giao | Không |
| NV thiết kế | CT tham gia | Báo cáo, đơn của mình | Việc của mình | Bước được giao | Không | Không | Không | Không | Không |
| NV hồ sơ | CT tham gia | Báo cáo, tài liệu, đơn | Việc của mình | Bước được giao | Không | Không | Không | Không | Không |
| NV thi công | CT tham gia | Báo cáo, đề nghị vật tư | Việc của mình | Bước được giao | Không | Không | Không | Không | Không |
| Kế toán | Tất cả (tài chính) | Thanh toán, công nợ | Chứng từ tài chính | Bước kế toán | Không | Có | Có | Có | Không |
| Thủ kho | Kho, vật tư CT | Phiếu nhập/xuất | Phiếu kho | Bước thủ kho | Không | Kho | Không | Giá trị kho | Không |

Áp dụng trên hệ thống hiện tại (3 vai trò + cờ): Quản trị = `admin`; Ban giám đốc / Quản lý CT = `manager` (+`fin` nếu được xem tài chính); nhân viên = `staff`; Kế toán = cờ `ketoan`; Thủ kho = cờ `kho`. Không cần đổi cấu trúc vai trò.

## 4. Các bước triển khai thật (khi được duyệt)
1. Sao lưu Firestore (export) trước khi làm.
2. Đưa Rules mới lên (chỉ thêm, không bớt quyền cũ), kiểm tra bằng Rules Playground với từng vai trò.
3. Tạo `meta/holidays`, nhập công trình thật (có thể nhập tay qua form).
4. Script chuyển đổi (chỉ chạy khi được duyệt): ghép `tasks.project` / `congtrinh` dạng chữ sang `projectId` theo tên. Chạy thử trên bản sao, báo cáo các dòng không khớp để xử lý tay.
5. Cập nhật Apps Script (phiên bản mới) cho thư mục công trình.
6. Đưa giao diện lên, theo dõi 1 tuần, sau đó mới tách hẳn dữ liệu tài chính.

## 5. Còn mở / hạn chế của preview
- Liên kết phụ thuộc giữa các công việc trên Gantt chưa có trong dữ liệu (đề xuất thêm `dependsOn`).
- Chưa nhập được dự toán chi phí theo khoản mục trên form công trình (đang có sẵn trong dữ liệu mẫu).
- Quyền xem tài liệu theo từng thư mục mới ở mức "nhân sự công trình".
- Ngày Tết âm lịch nạp sẵn cho 2025–2030, cần đối chiếu thông báo nghỉ lễ chính thức hằng năm.
