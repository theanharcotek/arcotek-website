# FIRESTORE RULES – BẢN NHÁP (bản 2.2)

> **CHƯA cập nhật lên Firebase.** Rules được **sinh tự động** từ `perm-model.js`:
> `preview/security/firestore.rules.tpl` + `tools/gen-rules.mjs` → `firestore.rules`.
> Trạng thái: **PASS mô phỏng** (cùng logic trong bản xem trước, 360/360); **Emulator: CHƯA KIỂM THỬ** (môi trường làm việc không tải được emulator). Bộ 362 phép thử Emulator có trong ZIP kèm hướng dẫn Windows.

## 1. Thay đổi so với bản nháp 2.1
| # | Nội dung |
|---|---|
| 1 | Bỏ `isAdmin/isKho/isKt/defFin/finx`; mọi quyền qua `capv(k)` = `grants[k]` hoặc `caps()[profile][k]` (sinh từ mô hình) |
| 2 | `users`: đổi quyền / khóa bắt buộc nhật ký `perm_audit` khớp (`getAfter`); có tài chính → chỉ `sys.grantFin`; không tự đổi; tạo tài khoản hồ sơ có tài chính → chỉ BGĐ (**sửa lỗ hổng leo thang quyền của 2.1**) |
| 3 | `perm_audit`: tạo bởi chính người thực hiện, không sửa / xóa |
| 4 | `projects`: tách sửa thông tin (`proj.edit`) và đổi nhân sự (`proj.team`); người giao việc chỉ được **thêm** thành viên; người xem toàn bộ tạo CT không cần có tên trong CT |
| 5 | `project_costs`: kiểm tra chứng từ nguồn (`existsAfter` phiếu kho / thực nhận; đơn đã duyệt cho `c_`/`tt_`); đảo đúng bằng âm bản gốc; nhập tay chờ xác nhận trừ người có `fin.actual.confirm` |
| 6 | Thêm `receipts`, `fin_tx`, `meta/costing` |
| 7 | `stock_moves` ↔ `stock_move_costs` bắt buộc đi cùng nhau; `stock_move_costs` chỉ được cập nhật `returned` |
| 8 | `items` cấm `price/value/avg` |
| 9 | `tasks`: đọc theo `form.viewAll` / thành viên / `task.view` theo CT / thủ kho với đơn mua–vật tư |

## 2. Cần xác nhận trên Emulator
1. Truy vấn `tasks where projectId in [...]` với rule dùng `get()` theo `resource.data.projectId`.
2. Truy vấn `receipts where projectId == x` / `where poId == x`, và `fin_tx where projectId == x`, với rule dùng `get(projects/...)` theo `resource.data`.
3. `getAfter` trên `perm_audit` khi tạo / sửa user trong cùng batch.
4. So sánh map `a.after.grants == request.resource.data.grants`.
5. Giới hạn 10 lần `get()` / `getAfter()` cho mỗi yêu cầu ở các rule nhiều điều kiện (`project_costs` create, `users` update).

Nếu (1) hoặc (2) bị từ chối: ghi kèm `pm/lead` vào `memberUids` của việc / phiếu khi tạo, và truy vấn theo `memberUids`.

## 3. Các khối phải chép nguyên văn từ bản đang chạy
`meta/setup`, `chats/{cid}`, `messages`, `reads`, `state`, và luật cập nhật tiến độ của thành viên công việc (đánh dấu **[ĐỐI CHIẾU VỚI BẢN ĐANG CHẠY]**).

## 4. Apps Script
Xem SECURITY-REPORT mục 3 (chưa thay đổi Apps Script thật).

## 5. Toàn văn bản nháp (đã sinh)
```
rules_version = '2';
// =====================================================================
// BẢN NHÁP GIAI ĐOẠN 2.2 – SINH TỰ ĐỘNG TỪ perm-model.js (đừng sửa tay khối CAPS)
//   node tools/gen-rules.mjs   →   firestore.rules
// CHƯA đưa lên Firebase thật. Kiểm thử bằng Firestore Emulator (project demo-arcotek).
// Nguyên tắc: mặc định TỪ CHỐI; chỉ profile + grants quyết định quyền (role/ketoan/fin/kho/finx bị bỏ qua).
// =====================================================================
service cloud.firestore {
  match /databases/{database}/documents {

    // ---------- Mô hình quyền (sinh tự động) ----------
    function caps() { return 
      {'sysadmin': {'proj.view': 'all', 'task.view': 'all', 'tpl.edit': true, 'sys.users': true, 'sys.settings': true, 'sys.audit': true, 'report.tasks': 'all'},
      'bgd': {'proj.view': 'all', 'proj.create': true, 'proj.edit': 'all', 'proj.team': 'all', 'task.view': 'all', 'task.assign': 'all', 'task.schedule': 'all', 'task.delete': true, 'tpl.edit': true, 'form.viewAll': true, 'kho.op': true, 'kho.price': true, 'kho.config': true, 'fin.contract.view': 'all', 'fin.contract.edit': 'all', 'fin.estimate.view': 'all', 'fin.estimate.edit': 'all', 'fin.estimate.approve': 'all', 'fin.actual.view': 'all', 'fin.actual.edit': 'all', 'fin.actual.confirm': 'all', 'fin.debt.view': 'all', 'fin.profit.view': 'all', 'fin.docs.view': 'all', 'fin.docs.edit': 'all', 'fin.export': true, 'sys.users': true, 'sys.grantFin': true, 'sys.settings': true, 'sys.audit': true, 'report.tasks': 'all'},
      'qlct': {'proj.view': 'assigned', 'proj.create': true, 'proj.edit': 'pm', 'proj.team': 'pm', 'task.view': 'assigned', 'task.assign': 'assigned', 'task.schedule': 'pm', 'tpl.edit': true, 'fin.estimate.view': 'assigned', 'fin.estimate.edit': 'pm', 'fin.actual.view': 'assigned', 'fin.actual.edit': 'pm', 'report.tasks': 'assigned'},
      'tk': {'proj.view': 'assigned', 'task.view': 'own'},
      'hs': {'proj.view': 'assigned', 'task.view': 'own'},
      'tc': {'proj.view': 'assigned', 'task.view': 'own'},
      'kt': {'proj.view': 'all', 'task.view': 'own', 'form.viewAll': true, 'kho.price': true, 'fin.contract.view': 'all', 'fin.contract.edit': 'all', 'fin.estimate.view': 'all', 'fin.estimate.edit': 'all', 'fin.actual.view': 'all', 'fin.actual.edit': 'all', 'fin.actual.confirm': 'all', 'fin.debt.view': 'all', 'fin.docs.view': 'all', 'fin.docs.edit': 'all', 'fin.export': true},
      'kho': {'proj.view': 'all', 'task.view': 'own', 'kho.op': true, 'kho.price': true}}
    ; }
    function finCaps() { return ['kho.price', 'kho.config', 'fin.contract.view', 'fin.contract.edit', 'fin.estimate.view', 'fin.estimate.edit', 'fin.estimate.approve', 'fin.actual.view', 'fin.actual.edit', 'fin.actual.confirm', 'fin.debt.view', 'fin.profit.view', 'fin.docs.view', 'fin.docs.edit', 'fin.export', 'sys.grantFin']; }
    function finProfiles() { return ['bgd', 'qlct', 'kt', 'kho']; }

    // ---------- Người dùng hiện tại ----------
    function signedIn() { return request.auth != null; }
    function uref(uid) { return /databases/$(database)/documents/users/$(uid); }
    function me() { return get(uref(request.auth.uid)).data; }
    function active() { return signedIn() && exists(uref(request.auth.uid)) && me().get('active', false) == true; }
    function prof() { return me().get('profile', 'tc'); }
    // Giá trị quyền: ngoại lệ (grants) ghi đè hồ sơ; không có = '' (từ chối). Tài khoản khóa → active() false → mọi quyền bị từ chối.
    function capv(k) { return me().get('grants', {}).get(k, caps().get(prof(), {}).get(k, '')); }
    function isMember(p) { return request.auth.uid in p.get('memberUids', []); }
    function isPmOf(p) { return request.auth.uid in [p.get('team', {}).get('pm', ''), p.get('team', {}).get('lead', '')]; }
    function scopeOk(v, p) { return v == true || v == 'all' || (v == 'assigned' && isMember(p)) || (v == 'pm' && isPmOf(p)); }
    function proj(pid) { return get(/databases/$(database)/documents/projects/$(pid)).data; }
    function projExists(pid) { return exists(/databases/$(database)/documents/projects/$(pid)); }
    function cap(k) { return active() && (capv(k) == true || capv(k) == 'all'); }
    function capP(k, pid) { return active() && projExists(pid) && scopeOk(capv(k), proj(pid)); }
    function capR(k) { return active() && scopeOk(capv(k), resource.data); }            // trên chính document công trình
    function changed() { return request.resource.data.diff(resource.data).affectedKeys(); }
    function onlyKeys(ks) { return changed().hasOnly(ks); }

    // ---------- Tài khoản & nhật ký phân quyền ----------
    function permKeys() { return ['profile', 'grants', 'active', 'role', 'permAuditId']; }
    function touchesFin(d) { return d.get('profile', 'tc') in finProfiles() || d.get('grants', {}).keys().hasAny(finCaps()); }
    function auditOk(uid) {
      let a = getAfter(/databases/$(database)/documents/perm_audit/$(request.resource.data.permAuditId)).data;
      return a.target == uid && a.by == request.auth.uid && a.after.profile == request.resource.data.profile
        && a.after.grants == request.resource.data.grants && a.after.active == request.resource.data.active;
    }
    match /users/{uid} {
      allow read: if active();
      allow create: if cap('sys.users') && uid != request.auth.uid && request.resource.data.profile in caps().keys()
        && (!touchesFin(request.resource.data) || cap('sys.grantFin')) && auditOk(uid);
      allow update: if active() && (
          // tự sửa thông tin vô hại của mình
          (uid == request.auth.uid && onlyKeys(['name', 'lastSeen', 'unit', 'position']))
          // quản trị tài khoản: thông tin chung
          || (uid != request.auth.uid && cap('sys.users') && !changed().hasAny(permKeys()) && !touchesFin(resource.data) )
          || (uid != request.auth.uid && cap('sys.grantFin') && !changed().hasAny(permKeys()))
          // đổi quyền / khóa: không tự đổi, phải có nhật ký trong CÙNG giao dịch; có dính tài chính → chỉ sys.grantFin
          || (uid != request.auth.uid && changed().hasAny(permKeys()) && request.resource.data.profile in caps().keys()
              && (cap('sys.grantFin') || (cap('sys.users') && !touchesFin(resource.data) && !touchesFin(request.resource.data)))
              && auditOk(uid))
        );
      allow delete: if false;
    }
    match /perm_audit/{id} {
      allow read: if cap('sys.audit');
      allow create: if active() && request.resource.data.by == request.auth.uid && (cap('sys.users') || cap('sys.grantFin'));
      allow update, delete: if false;
    }

    // ---------- Công trình (không chứa số tiền) ----------
    function noFinFields() { return !request.resource.data.keys().hasAny(['contracts', 'budget', 'estCost', 'costs']); }
    match /projects/{pid} {
      allow get, list: if capR('proj.view');          // người phạm vi 'assigned' phải truy vấn where('memberUids','array-contains',uid)
      allow create: if cap('proj.create') && noFinFields() && (capv('proj.view') == 'all' || request.auth.uid in request.resource.data.memberUids);
      allow update: if noFinFields() && (
          (capR('proj.edit') && !changed().hasAny(['team', 'memberUids', 'extraUids']))
          || capR('proj.team')
          // người giao việc chỉ được THÊM người tham gia (không bớt, không đổi nhân sự)
          || (capR('task.assign') && onlyKeys(['memberUids', 'extraUids'])
              && request.resource.data.memberUids.hasAll(resource.data.get('memberUids', []))
              && request.resource.data.extraUids.hasAll(resource.data.get('extraUids', [])))
        );
      allow delete: if false;                          // không xóa công trình – dùng trạng thái "Hủy"
    }

    // ---------- Tài chính công trình ----------
    match /project_fin/{pid} {
      allow read: if capP('fin.contract.view', pid) || capP('fin.debt.view', pid);
      allow write: if capP('fin.contract.edit', pid);
    }
    match /project_findocs/{pid} {
      allow read: if capP('fin.docs.view', pid);
      allow write: if capP('fin.docs.edit', pid);
    }
    match /project_budget/{pid} {
      allow read: if capP('fin.estimate.view', pid);
      allow create: if capP('fin.estimate.edit', pid);
      allow update: if capP('fin.estimate.edit', pid)
        && (resource.data.get('locked', null) == null
            || (request.resource.data.base == resource.data.base && request.resource.data.locked == resource.data.locked));
      allow delete: if false;
      match /adjustments/{aid} {
        allow read: if capP('fin.estimate.view', pid);
        allow create: if capP('fin.estimate.edit', pid) && request.resource.data.by == request.auth.uid
          && request.resource.data.status == 'pending' && request.resource.data.amount is number;
        allow update: if capP('fin.estimate.approve', pid) && resource.data.status == 'pending'
          && resource.data.by != request.auth.uid                                  // không tự duyệt
          && onlyKeys(['status', 'dBy', 'dAt', 'dNote']) && request.resource.data.status in ['approved', 'rejected']
          && request.resource.data.dBy == request.auth.uid;
        allow delete: if false;
      }
    }
    // Bút toán chi phí: chỉ tạo mới, id theo chứng từ nguồn, nguồn phải tồn tại; không sửa số tiền, không xóa; sai thì đảo (r_<id>)
    function form(fid) { return get(/databases/$(database)/documents/tasks/$(fid)).data; }
    function srcId(eid) { return eid.split('_')[1]; }
    match /project_costs/{pid}/entries/{eid} {
      allow read: if capP('fin.actual.view', pid);
      allow create: if active() && request.resource.data.by == request.auth.uid && request.resource.data.amount is number && (
          // xuất kho / hoàn trả: người thao tác kho, phiếu phải được tạo CÙNG giao dịch
          (eid.matches('^(px|pn)_[A-Za-z0-9]+$') && cap('kho.op') && cap('kho.price')
             && existsAfter(/databases/$(database)/documents/stock_moves/$(srcId(eid)))
             && getAfter(/databases/$(database)/documents/stock_moves/$(srcId(eid))).data.projectId == pid)
          // thực nhận hàng mua giao thẳng: phiếu thực nhận tạo cùng giao dịch, đúng công trình
          || (eid.matches('^rcv_[A-Za-z0-9]+$') && (capP('fin.actual.confirm', pid) || capP('fin.actual.edit', pid))
             && existsAfter(/databases/$(database)/documents/receipts/$(srcId(eid)))
             && getAfter(/databases/$(database)/documents/receipts/$(srcId(eid))).data.projectId == pid)
          // cam kết / thanh toán chi phí trực tiếp: đơn nguồn đã duyệt xong
          || (eid.matches('^(c|tt)_[A-Za-z0-9]+_[0-9]+$') && form(srcId(eid)).get('completedAt', null) != null
             && form(srcId(eid)).get('rejected', null) == null && request.auth.uid in form(srcId(eid)).get('memberUids', []))
          || (eid.matches('^cx_[A-Za-z0-9]+$') && capP('fin.actual.confirm', pid))
          // nhập tay: người ghi nhận được ghi; chỉ người có quyền xác nhận mới ghi "đã xác nhận"
          || (eid.matches('^m_[A-Za-z0-9]+$') && capP('fin.actual.edit', pid)
             && (request.resource.data.confirmed == false || capP('fin.actual.confirm', pid)))
          // đảo: đúng bằng âm bản gốc, mỗi bút toán chỉ đảo 1 lần (id cố định)
          || (eid.matches('^r_.+') && capP('fin.actual.confirm', pid)
             && request.resource.data.amount == -get(/databases/$(database)/documents/project_costs/$(pid)/entries/$(eid.replace('^r_', ''))).data.amount)
        );
      allow update: if capP('fin.actual.confirm', pid) && resource.data.confirmed == false && onlyKeys(['confirmed', 'cBy', 'cAt']);
      allow delete: if false;
    }
    match /receipts/{rid} {
      allow read: if capP('fin.actual.view', resource.data.projectId);
      allow create: if (capP('fin.actual.confirm', request.resource.data.projectId) || capP('fin.actual.edit', request.resource.data.projectId))
        && request.resource.data.by == request.auth.uid
        && existsAfter(/databases/$(database)/documents/project_costs/$(request.resource.data.projectId)/entries/$('rcv_' + rid));
      allow update, delete: if false;
    }
    match /fin_tx/{id} {        // thanh toán / tạm ứng / hoàn ứng – id theo đơn nguồn đã duyệt
      allow read: if resource.data.projectId != null ? capP('fin.debt.view', resource.data.projectId) : cap('fin.debt.view');
      allow create: if active() && request.resource.data.by == request.auth.uid
        && form(srcId(id)).get('completedAt', null) != null && request.auth.uid in form(srcId(id)).get('memberUids', []);
      allow update, delete: if false;
    }

    // ---------- Kho ----------
    match /items/{id} {
      allow read: if active();
      allow create, update: if cap('kho.op') && !request.resource.data.keys().hasAny(['price', 'value', 'avg']);
      allow delete: if false;
    }
    match /stock_moves/{id} {
      allow read: if active();
      allow create: if cap('kho.op') && cap('kho.price') && request.resource.data.byUid == request.auth.uid
        && !request.resource.data.keys().hasAny(['total'])
        && existsAfter(/databases/$(database)/documents/stock_move_costs/$(id));            // luôn có sổ giá đi kèm
      allow update, delete: if false;                                                   // chứng từ kho bất biến
    }
    match /item_costs/{id} {
      allow read: if cap('kho.price');
      allow write: if cap('kho.op') && cap('kho.price');
    }
    match /stock_move_costs/{id} {
      allow read: if cap('kho.price');
      allow create: if cap('kho.op') && cap('kho.price') && existsAfter(/databases/$(database)/documents/stock_moves/$(id));
      allow update: if cap('kho.op') && cap('kho.price') && onlyKeys(['returned']);       // chỉ cập nhật SL đã hoàn trả
      allow delete: if false;
    }
    match /meta/costing {
      allow read: if cap('kho.price');
      allow write: if cap('kho.config');
    }

    // ---------- Công việc & đơn từ ----------
    function taskRead(t) {
      return cap('form.viewAll') || request.auth.uid in t.get('memberUids', [])
        || (t.get('kind', '') != 'form' && t.get('projectId', null) != null && capP('task.view', t.projectId))
        || (cap('kho.op') && t.get('formType', '') in ['mua', 'vattu']);
    }
    match /tasks/{tid} {
      allow read: if active() && taskRead(resource.data);
      allow create: if active() && request.auth.uid in request.resource.data.memberUids
        && (request.resource.data.get('kind', '') == 'form'
            || (request.resource.data.get('projectId', null) == null ? cap('task.assign') || capv('task.assign') != ''
                : capP('task.assign', request.resource.data.projectId)));
      allow update: if active() && (
          // [ĐỐI CHIẾU VỚI BẢN ĐANG CHẠY] thành viên cập nhật tiến độ / duyệt bước
          (request.auth.uid in resource.data.get('memberUids', []) && onlyKeys(['steps', 'log', 'completedAt', 'updatedAt', 'rejected', 'cancelled']))
          || (resource.data.get('kind', '') != 'form' && resource.data.get('projectId', null) != null && capP('task.schedule', resource.data.projectId))
        )
        && !(resource.data.get('kind', '') == 'form' && resource.data.get('completedAt', null) != null
             && changed().hasAny(['form', 'steps', 'assigneeUid', 'memberUids']));          // đơn đã duyệt bất biến
      allow delete: if cap('task.delete') && (resource.data.get('kind', '') != 'form'
        || resource.data.get('rejected', null) != null || resource.data.get('cancelled', null) != null);
    }
    match /templates/{id} { allow read: if active(); allow write: if cap('tpl.edit'); }

    // ---------- Hệ thống ----------
    match /meta/holidays { allow read: if active(); allow write: if cap('sys.settings'); }
    match /meta/counters { allow read: if active(); allow create, update: if cap('proj.create'); }
    // [ĐỐI CHIẾU VỚI BẢN ĐANG CHẠY] meta/setup, chats/{cid}, messages, reads, state – chép lại nguyên văn.
  }
}

```
