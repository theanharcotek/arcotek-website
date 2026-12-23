# FIRESTORE RULES – BẢN NHÁP (giai đoạn 2.1)

> **CHƯA cập nhật lên Firebase.** File gốc: `giaoviec/preview/security/firestore.rules`.
> Trạng thái kiểm thử trên Firestore Emulator: **CHƯA KIỂM THỬ**, vì môi trường làm việc không tải được emulator. Cùng logic đã được mô phỏng và kiểm thử trên bản xem trước (88/88 PASS, xem PHAN-QUYEN mục 5).

## 1. Thay đổi so với Rules đang chạy

| # | Nội dung | Mục đích |
|---|---|---|
| 1 | Thêm hàm `prof()`, `fin(k)`, `canFin(k, pid)`, `fullProjects()` | Quyền tài chính theo hồ sơ + ngoại lệ, phạm vi công trình |
| 2 | `isAdmin()` **không còn** mở quyền đọc tài chính | Tách quản trị kỹ thuật khỏi tài chính |
| 3 | `users`: Quản trị không sửa được `profile/finx/ketoan/fin`; chỉ BGĐ sửa, không tự sửa cho mình | Không tự cấp quyền |
| 4 | Thêm `projects`, `project_fin`, `project_budget(+adjustments)`, `project_costs/entries`, `project_findocs` | Tách tài chính |
| 5 | Dự toán đã chốt: `base` và `locked` bất biến; điều chỉnh chỉ thêm, duyệt một lần, không tự duyệt, không xóa | Không ghi đè dự toán ban đầu |
| 6 | Chi phí thực tế: id theo chứng từ (`px_`, `pn_`, `tt_`, `mua_`, `m_`), chỉ tạo mới, không xóa | Không trùng, không sửa lịch sử |
| 7 | `items` / `stock_moves` cấm trường giá; thêm `item_costs`, `stock_move_costs` | Giá nhập chỉ cho người có quyền |
| 8 | `stock_moves` không sửa / xóa sau khi lập | Chứng từ kho bất biến |
| 9 | `tasks`: Quản lý CT chỉ đọc việc của CT mình tham gia; đơn từ chỉ thành viên đơn và BGĐ đọc; đơn đã duyệt không sửa nội dung; xóa đơn chỉ khi đã hủy hoặc bị từ chối | Phạm vi công trình, chứng từ bất biến |
| 10 | `projects` không cho xóa | Không mất dữ liệu liên quan |

## 2. Những điểm cần kiểm tra kỹ trên Emulator trước khi dùng thật

1. **Truy vấn danh sách `tasks` theo `projectId in [...]`.** Rule `taskReadable` dùng `get()` vào công trình theo `resource.data.projectId`. Firestore đánh giá rule cho truy vấn danh sách dựa trên điều kiện của truy vấn, nên có thể **từ chối cả truy vấn**. Nếu vậy, phương án thay thế là ghi `pm`, `lead` của công trình vào `tasks.memberUids` khi giao việc (và cập nhật khi đổi PM), rồi chỉ truy vấn theo `memberUids`.
2. **Truy vấn `projects` không lọc** của người không có quyền xem toàn bộ sẽ bị từ chối. Ứng dụng đã đổi sang `where('memberUids', 'array-contains', uid)` cho những người này.
3. **Chi phí `get()`.** Mỗi lần đánh giá rule gọi `get(users/uid)` và có thể `get(projects/pid)`, mỗi lượt tính thêm một lần đọc. Firestore giới hạn 10 lượt `get()` cho mỗi yêu cầu, rule hiện dùng tối đa 3.
4. Các khối đánh dấu **[GIỮ NGUYÊN]** (tasks của nhân viên, templates, meta/setup, chat, reads) phải chép lại **đúng bản đang chạy**. Bản nháp chỉ thể hiện ý; workspace không có bản đầy đủ của Rules hiện tại.

## 3. Bộ kiểm thử Emulator đã chuẩn bị (`preview/security/`)
- `firestore.rules`: bản nháp.
- `rules.test.mjs`: 16 thao tác × 8 vai trò = 128 phép thử, gồm đọc HĐ / dự toán / chi phí / giá nhập, tự cấp quyền, tự duyệt, sửa dự toán đã chốt, xóa lịch sử, ghi đè chi phí kho, xóa công trình, ghi giá vào items, đọc và sửa đơn đã duyệt.
- Cách chạy (trên máy có Node 18+ và Java 11+; chỉ dùng project giả `demo-arcotek`, không kết nối dự án thật):
  ```
  cd giaoviec/preview/security
  npm install
  npm test
  ```

## 4. Apps Script (chưa thay đổi)
Kiến trúc hiện tại: trình duyệt gửi `idToken` tới Apps Script để tải file lên Drive và gửi email.
Đề xuất khi triển khai thật:
1. Apps Script **xác minh idToken** (Identity Toolkit `accounts:lookup`) và đọc `users/{uid}` qua Firestore REST bằng tài khoản dịch vụ của chính script, rồi mới xử lý.
2. Nhận `projectId` + `folder`. Nếu `folder` thuộc nhóm tài chính (01. Hợp đồng và báo giá, Chứng từ thanh toán), chỉ chấp nhận khi người dùng có quyền `findocs` cho công trình đó. File lưu vào thư mục Drive riêng, **không** chia sẻ "bất kỳ ai có liên kết".
3. **Cần kiểm tra:** cách script hiện đang đặt quyền chia sẻ file. Nếu đang là "bất kỳ ai có liên kết" thì link tài liệu tài chính lọt ra ngoài sẽ mở được mà không cần đăng nhập.
4. Email thông báo không chứa số tiền.

## 5. Toàn văn bản nháp

```
rules_version = '2';
// =====================================================================
// BẢN NHÁP – GIAI ĐOẠN 2.1 – CHƯA ĐƯA LÊN FIREBASE
// Phải đối chiếu với Rules đang chạy (Firebase Console → Firestore → Rules)
// trước khi thay. Các khối đánh dấu [GIỮ NGUYÊN] cần chép lại đúng bản đang chạy.
// Chưa kiểm thử trên Firestore Emulator (môi trường làm việc không tải được emulator).
// =====================================================================
service cloud.firestore {
  match /databases/{database}/documents {

    // ---------- Hàm chung ----------
    function signedIn() { return request.auth != null; }
    function meDoc() { return get(/databases/$(database)/documents/users/$(request.auth.uid)).data; }
    function active() { return signedIn() && exists(/databases/$(database)/documents/users/$(request.auth.uid)) && meDoc().get('active', true) == true; }
    function role() { return meDoc().get('role', 'staff'); }
    function isAdmin() { return active() && role() == 'admin'; }            // quản trị KỸ THUẬT – không kèm tài chính
    function isMgr() { return active() && role() in ['admin', 'manager']; }
    function isKho() { return active() && meDoc().get('kho', false) == true; }
    function prof() { return meDoc().get('profile', 'tc'); }
    function isBgd() { return active() && prof() == 'bgd'; }
    function isKt() { return active() && prof() == 'kt'; }

    // Quyền tài chính: mặc định theo hồ sơ + ngoại lệ finx. Trả về 'all' | 'assigned' | ''
    function defFin(k) {
      return prof() == 'bgd' ? 'all'
        : prof() == 'kt' ? (k == 'profit' ? '' : 'all')
        : prof() == 'qlct' ? (k in ['estimate', 'actual'] ? 'assigned' : '')
        : prof() == 'kho' ? (k == 'costprice' ? 'all' : '')
        : '';
    }
    function fin(k) { return meDoc().get('finx', {}).get(k, defFin(k)); }
    function proj(pid) { return get(/databases/$(database)/documents/projects/$(pid)).data; }
    function projMember(pid) { return exists(/databases/$(database)/documents/projects/$(pid)) && request.auth.uid in proj(pid).get('memberUids', []); }
    function canFin(k, pid) { return active() && (fin(k) == 'all' || (fin(k) == 'assigned' && projMember(pid))); }
    function fullProjects() { return active() && (prof() in ['bgd', 'sysadmin'] || isKho() || fin('contract') == 'all' || fin('estimate') == 'all' || fin('actual') == 'all' || fin('debt') == 'all'); }
    function isPm(pid) { return isMgr() && request.auth.uid in [proj(pid).get('team', {}).get('pm', ''), proj(pid).get('team', {}).get('lead', '')]; }
    function onlyKeys(ks) { return request.resource.data.diff(resource.data).affectedKeys().hasOnly(ks); }

    // ---------- Tài khoản ----------
    match /users/{uid} {
      allow read: if active();
      allow create: if isAdmin();
      // Quản trị kỹ thuật sửa thông tin & vai trò, KHÔNG được đụng quyền tài chính
      allow update: if (isAdmin() && !request.resource.data.diff(resource.data).affectedKeys().hasAny(['profile', 'finx', 'ketoan', 'fin']))
        // Chỉ Ban giám đốc cấp / thu hồi quyền tài chính, và không cho chính mình
        || (isBgd() && uid != request.auth.uid)
        // Người dùng tự sửa vài trường vô hại
        || (active() && uid == request.auth.uid && onlyKeys(['name', 'lastSeen']));
      allow delete: if false;
    }

    // ---------- Công trình (thông tin chung, KHÔNG có số tiền) ----------
    match /projects/{pid} {
      allow get: if fullProjects() || (active() && request.auth.uid in resource.data.get('memberUids', []));
      // Truy vấn danh sách: người không xem toàn bộ phải lọc where('memberUids','array-contains',uid)
      allow list: if fullProjects() || (active() && request.auth.uid in resource.data.get('memberUids', []));
      allow create: if isMgr() && !request.resource.data.keys().hasAny(['contracts', 'budget', 'estCost', 'costs']);
      allow update: if !request.resource.data.keys().hasAny(['contracts', 'budget', 'estCost', 'costs'])
        && (isBgd() || isPm(pid)
          // người giao việc được thêm thành viên tham gia
          || (isMgr() && onlyKeys(['memberUids', 'extraUids'])
              && request.resource.data.memberUids.hasAll(resource.data.get('memberUids', []))));
      allow delete: if false;   // không xóa công trình – dùng trạng thái "Hủy"
    }

    // ---------- Tài chính công trình (tách riêng) ----------
    match /project_fin/{pid} {               // hợp đồng, đợt thanh toán (giá trị HĐ, phải thu)
      allow read: if canFin('contract', pid) || canFin('debt', pid);
      allow write: if canFin('contract', pid) && (isBgd() || isKt() || isPm(pid));
    }
    match /project_findocs/{pid} {           // danh mục tài liệu tài chính
      allow read: if canFin('findocs', pid);
      allow write: if canFin('findocs', pid) && (isBgd() || isKt());
    }
    match /project_budget/{pid} {            // dự toán
      allow read: if canFin('estimate', pid);
      allow create: if canFin('estimate', pid) && (isBgd() || isKt() || isPm(pid));
      allow update: if canFin('estimate', pid) && (isBgd() || isKt() || isPm(pid))
        // đã chốt → không sửa giá trị ban đầu và thông tin chốt
        && (resource.data.get('locked', null) == null
            || (request.resource.data.base == resource.data.base && request.resource.data.locked == resource.data.locked));
      allow delete: if false;
      match /adjustments/{aid} {             // lịch sử điều chỉnh: chỉ thêm, không xóa, không sửa nội dung
        allow read: if canFin('estimate', pid);
        allow create: if canFin('estimate', pid) && request.resource.data.by == request.auth.uid
          && request.resource.data.status == 'pending' && request.resource.data.amount is number;
        allow update: if canFin('estimate', pid) && (isBgd() || meDoc().get('finx', {}).get('approve', false) == true)
          && resource.data.status == 'pending' && resource.data.by != request.auth.uid
          && onlyKeys(['status', 'dBy', 'dAt', 'dNote']) && request.resource.data.status in ['approved', 'rejected']
          && request.resource.data.dBy == request.auth.uid;
        allow delete: if false;
      }
    }
    match /project_costs/{pid}/entries/{eid} {   // chi phí thực tế – id cố định theo chứng từ gốc
      allow read: if canFin('actual', pid);
      // từ phiếu kho: chỉ người có quyền giá nhập, chỉ tạo mới (không ghi đè)
      allow create: if (eid.matches('^(px|pn)_.*') && active() && fin('costprice') == 'all')
        || (eid.matches('^(tt|mua)_.*') && canFin('actual', pid))
        || (eid.matches('^m_.*') && canFin('actual', pid) && (isBgd() || isKt() || isPm(pid)));
      allow update: if canFin('actual', pid) && (isBgd() || isKt()) && onlyKeys(['confirmed', 'cBy', 'cAt', 'cat', 'desc']);
      allow delete: if false;
    }

    // ---------- Kho ----------
    match /items/{id} {                        // KHÔNG chứa giá
      allow read: if active();
      allow write: if isKho() && !request.resource.data.keys().hasAny(['price']);
    }
    match /stock_moves/{id} {                  // KHÔNG chứa giá
      allow read: if active();
      allow create: if isKho() && request.resource.data.byUid == request.auth.uid
        && !request.resource.data.keys().hasAny(['total']);
      allow update, delete: if false;          // chứng từ kho không sửa / xóa
    }
    match /item_costs/{id} { allow read, write: if active() && fin('costprice') == 'all'; }
    match /stock_move_costs/{id} {
      allow read: if active() && fin('costprice') == 'all';
      allow create: if active() && fin('costprice') == 'all';
      allow update, delete: if false;
    }

    // ---------- Công việc & đơn từ ----------
    function taskReadable(t) {
      return isBgd() || request.auth.uid in t.get('memberUids', [])
        // việc thường (không phải đơn) của công trình mình tham gia / quản trị kỹ thuật
        || (t.get('kind', '') != 'form' && t.get('projectId', null) != null && isMgr()
            && (fullProjects() || projMember(t.projectId)))
        || (isKho() && t.get('formType', '') in ['mua', 'vattu']);
    }
    match /tasks/{tid} {
      allow read: if active() && taskReadable(resource.data);
      allow create: if active() && (isMgr() || request.resource.data.get('kind', '') == 'form')
        && request.auth.uid in request.resource.data.memberUids;
      allow update: if active() && (
          // [GIỮ NGUYÊN] luật hiện tại của nhân viên / người duyệt – thay bằng bản đang chạy
          (request.auth.uid in resource.data.get('memberUids', []) && onlyKeys(['steps', 'log', 'completedAt', 'updatedAt', 'rejected', 'cancelled']))
          // quản lý sửa việc thường (không phải đơn đã duyệt)
          || (isMgr() && resource.data.get('kind', '') != 'form' && taskReadable(resource.data))
        )
        // đơn đã duyệt xong: không cho sửa nội dung đơn
        && !(resource.data.get('kind', '') == 'form' && resource.data.get('completedAt', null) != null
             && request.resource.data.diff(resource.data).affectedKeys().hasAny(['form', 'steps', 'assigneeUid']));
      // không xóa đơn đã duyệt; việc còn việc khác phụ thuộc thì giao diện chặn
      allow delete: if isAdmin() && (resource.data.get('kind', '') != 'form'
        || resource.data.get('rejected', null) != null || resource.data.get('cancelled', null) != null);
    }
    match /templates/{id} { allow read: if active(); allow write: if isMgr(); }   // [GIỮ NGUYÊN]

    // ---------- Hệ thống ----------
    match /meta/holidays { allow read: if active(); allow write: if isAdmin() || isBgd(); }
    match /meta/counters { allow read: if active(); allow create, update: if isMgr(); }
    match /meta/setup { allow read: if true; allow create: if signedIn() && !exists(/databases/$(database)/documents/meta/setup); } // [GIỮ NGUYÊN]

    // ---------- Chat ---------- [GIỮ NGUYÊN khối chats/{cid}, messages, reads của bản đang chạy]
    // Bổ sung: nhóm chat công trình prj_<pid> là type 'group', thành viên = nhân sự công trình.
  }
}

```
