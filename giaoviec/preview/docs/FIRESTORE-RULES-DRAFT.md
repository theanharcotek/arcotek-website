# FIRESTORE RULES – BẢN NHÁP (bản 2.3)

> **CHƯA cập nhật lên Firebase.** Rules được **sinh tự động** từ `perm-model.js`:
> `preview/security/firestore.rules.tpl` + `tools/gen-rules.mjs` → `firestore.rules`.
> Trạng thái: **PASS mô phỏng** (cùng logic trong bản xem trước, 360/360); **Emulator: CHƯA KIỂM THỬ** (môi trường làm việc không tải được emulator). Bộ 362 phép thử Emulator có trong ZIP kèm hướng dẫn Windows.

## 0. GĐ 2.3
- Nền: RC2 đã chạy Emulator (362/362 + 3/3) – xem GD2.3-TICH-HOP-RC2.md. **Bản 2.3 dưới đây CHƯA chạy Emulator.**
- SHA-256 `firestore.rules` 2.3: `41ca7b9b7dadbee5d219fded7a2a1ac95ca6b315638d1f83956e7e649fb187a8`; Q1-R: `12e76726e6fe4ecba68f88e7bfc9573ce38f78249d94d2210ebfbaa46fbb45b9`.
- Thêm: phạm vi `site`; `form.viewFin`; nhóm cấp hạn chế gồm `kho.op`; phân bổ chi phí kiểm trên đơn (`allocOk`, cộng dồn `cum`, ≤ 10 dòng); bút toán `c_/tt_` khớp đúng dòng phân bổ và chỉ ghi trong giao dịch duyệt bước cuối hoặc bởi người có `fin.actual.edit` (`approvingNow`); `fin_tx` khớp số tiền đơn; `po_track` / `po_over` / `doc_links`; phiếu nhập theo đơn mua; khối chat / messages / reads.
- Không thêm toán tử `? :` mới (tránh lỗi Emulator ở R09 của bản 2.2).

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

## 5. Toàn văn bản nháp 2.3 (đã sinh)

```
rules_version = '2';
// =====================================================================
// BẢN NHÁP GIAI ĐOẠN 2.3 (trên nền RC2 đã chạy Emulator) – SINH TỰ ĐỘNG TỪ perm-model.js (đừng sửa tay khối CAPS)
//   node tools/gen-rules.mjs   →   firestore.rules
// CHƯA đưa lên Firebase thật. Kiểm thử bằng Firestore Emulator (project demo-arcotek).
// Nguyên tắc: mặc định TỪ CHỐI; chỉ profile + grants quyết định quyền (role/ketoan/fin/kho/finx bị bỏ qua).
// =====================================================================
service cloud.firestore {
  match /databases/{database}/documents {

    // ---------- Mô hình quyền (sinh tự động) ----------
    function profiles() { return ['sysadmin', 'bgd', 'qlct', 'tk', 'hs', 'tc', 'kt', 'kho']; }
    function defaultsFor(p) { return p == 'sysadmin' ? {'proj.view': 'all', 'task.view': 'all', 'tpl.edit': true, 'sys.users': true, 'sys.settings': true, 'sys.audit': true, 'report.tasks': 'all'} : 
      p == 'bgd' ? {'proj.view': 'all', 'proj.create': true, 'proj.edit': 'all', 'proj.team': 'all', 'task.view': 'all', 'task.assign': 'all', 'task.schedule': 'all', 'task.delete': true, 'tpl.edit': true, 'form.viewAll': true, 'form.viewFin': true, 'kho.op': true, 'kho.price': true, 'kho.config': true, 'fin.contract.view': 'all', 'fin.contract.edit': 'all', 'fin.estimate.view': 'all', 'fin.estimate.edit': 'all', 'fin.estimate.approve': 'all', 'fin.actual.view': 'all', 'fin.actual.edit': 'all', 'fin.actual.confirm': 'all', 'fin.debt.view': 'all', 'fin.profit.view': 'all', 'fin.docs.view': 'all', 'fin.docs.edit': 'all', 'fin.export': true, 'sys.users': true, 'sys.grantFin': true, 'sys.settings': true, 'sys.audit': true, 'report.tasks': 'all'} : 
      p == 'qlct' ? {'proj.view': 'assigned', 'proj.create': true, 'proj.edit': 'pm', 'proj.team': 'pm', 'task.view': 'assigned', 'task.assign': 'assigned', 'task.schedule': 'site', 'tpl.edit': true, 'fin.estimate.view': 'assigned', 'fin.estimate.edit': 'pm', 'fin.actual.view': 'assigned', 'fin.actual.edit': 'pm', 'report.tasks': 'assigned'} : 
      p == 'tk' ? {'proj.view': 'assigned', 'task.view': 'own'} : 
      p == 'hs' ? {'proj.view': 'assigned', 'task.view': 'own'} : 
      p == 'tc' ? {'proj.view': 'assigned', 'task.view': 'site', 'task.assign': 'site', 'task.schedule': 'site'} : 
      p == 'kt' ? {'proj.view': 'all', 'task.view': 'own', 'form.viewFin': true, 'kho.price': true, 'fin.contract.view': 'all', 'fin.contract.edit': 'all', 'fin.estimate.view': 'all', 'fin.estimate.edit': 'all', 'fin.actual.view': 'all', 'fin.actual.edit': 'all', 'fin.actual.confirm': 'all', 'fin.debt.view': 'all', 'fin.docs.view': 'all', 'fin.docs.edit': 'all', 'fin.export': true} : 
      p == 'kho' ? {'proj.view': 'all', 'task.view': 'own', 'kho.op': true, 'kho.price': true} : {}; }
    function finCaps() { return ['form.viewFin', 'kho.op', 'kho.price', 'kho.config', 'fin.contract.view', 'fin.contract.edit', 'fin.estimate.view', 'fin.estimate.edit', 'fin.estimate.approve', 'fin.actual.view', 'fin.actual.edit', 'fin.actual.confirm', 'fin.debt.view', 'fin.profit.view', 'fin.docs.view', 'fin.docs.edit', 'fin.export', 'sys.grantFin']; }
    function finProfiles() { return ['bgd', 'qlct', 'kt', 'kho']; }
    // finCaps()/finProfiles(): nhóm quyền CHỈ BGĐ (sys.grantFin) được cấp = quyền tài chính + kho.op (GĐ 2.3, quyết định 5)
    function finFormTypes() { return ['mua', 'vattu', 'tamung', 'thanhtoan']; }

    // ---------- Người dùng hiện tại ----------
    function signedIn() { return request.auth != null; }
    function uref(uid) { return /databases/$(database)/documents/users/$(uid); }
    function me() { return get(uref(request.auth.uid)).data; }
    function active() { return signedIn() && exists(uref(request.auth.uid)) && me().get('active', false) == true; }
    function prof() { return me().get('profile', 'tc'); }
    // Giá trị quyền: ngoại lệ (grants) ghi đè hồ sơ; không có = '' (từ chối). Tài khoản khóa → active() false → mọi quyền bị từ chối.
    function capv(k) { return me().get('grants', {}).get(k, defaultsFor(prof()).get(k, '')); }
    function isMember(p) { return request.auth.uid in p.get('memberUids', []); }
    // GĐ 2.3 (quyết định 4): 'pm' = chỉ Quản lý công trình; 'site' = PM hoặc Chỉ huy trưởng (team.lead)
    function isPmOf(p) { return request.auth.uid == p.get('team', {}).get('pm', ''); }
    function isSiteOf(p) { return request.auth.uid in [p.get('team', {}).get('pm', ''), p.get('team', {}).get('lead', '')]; }
    function scopeOk(v, p) { return v == true || v == 'all' || (v == 'assigned' && isMember(p)) || (v == 'pm' && isPmOf(p)) || (v == 'site' && isSiteOf(p)); }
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
      allow create: if cap('sys.users') && uid != request.auth.uid && request.resource.data.profile in profiles()
        && (!touchesFin(request.resource.data) || cap('sys.grantFin')) && auditOk(uid);
      function editOtherUser() {
        let fin = cap('sys.grantFin');
        let authz = changed().hasAny(permKeys());
        return (fin || (cap('sys.users') && !touchesFin(resource.data)
                   && (!authz || !touchesFin(request.resource.data))))
          && (!authz || (request.resource.data.profile in profiles() && auditOk(uid)));
      }
      allow update: if active() && (
          (uid == request.auth.uid && onlyKeys(['name', 'lastSeen', 'unit', 'position']))
          || (uid != request.auth.uid && editOtherUser()));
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
    function formAfter(fid) { return getAfter(/databases/$(database)/documents/tasks/$(fid)).data; }
    function formDone(f) { return f.get('completedAt', null) != null && f.get('rejected', null) == null && f.get('cancelled', null) == null; }
    // Đơn được duyệt bước cuối TRONG giao dịch này (trước: chưa xong, sau: xong) và người ghi là thành viên đơn
    function approvingNow(fid) {
      return get(/databases/$(database)/documents/tasks/$(fid)).data.get('completedAt', null) == null
        && formDone(formAfter(fid)) && request.auth.uid in formAfter(fid).get('memberUids', []);
    }
    function allocEntryOk(pid, eid) {
      let fid = eid.split('_')[1];
      let n = int(eid.split('_')[2]);
      let f = formAfter(fid);
      let al = f.get('form', {}).get('data', {}).get('alloc', []);
      let isC = eid.matches('^c_.*');
      return formDone(f) && n < al.size() && al[n].projectId == pid
        && request.resource.data.amount == al[n].amount && request.resource.data.cat == al[n].cat
        && ((isC && request.resource.data.kind == 'commit') || (!isC && request.resource.data.kind == 'actual'))
        && ((isC && f.formType == 'mua' && f.form.data.get('nhanhang', '') == 'Giao thẳng công trình')
            || (!isC && f.formType == 'thanhtoan' && f.form.data.get('refpo', '') == ''))
        && (approvingNow(fid) || capP('fin.actual.edit', pid));
    }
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
             && !exists(/databases/$(database)/documents/receipts/$(srcId(eid)))
             && existsAfter(/databases/$(database)/documents/receipts/$(srcId(eid)))
             && getAfter(/databases/$(database)/documents/receipts/$(srcId(eid))).data.projectId == pid
             && getAfter(/databases/$(database)/documents/receipts/$(srcId(eid))).data.total == request.resource.data.amount)
          // cam kết / thanh toán chi phí trực tiếp (FW-1, FW-2, FW-4): đúng dòng phân bổ đã kiểm tổng trên đơn;
          // người ghi = người duyệt bước cuối trong CÙNG giao dịch duyệt, hoặc người có quyền ghi nhận chi phí (ghi bổ sung)
          || (eid.matches('^(c|tt)_[A-Za-z0-9]+_[0-9]+$') && allocEntryOk(pid, eid))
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
    // Thực nhận hàng mua giao thẳng (FW-3, quyết định 6): poId bắt buộc; số lượng cộng vào po_track CÙNG giao dịch,
    // po_track chặn vượt 100% SL đặt (+ phần vượt đã được BGĐ duyệt qua po_over)
    match /receipts/{rid} {
      allow read: if capP('fin.actual.view', resource.data.projectId);
      allow create: if (capP('fin.actual.confirm', request.resource.data.projectId) || capP('fin.actual.edit', request.resource.data.projectId))
        && request.resource.data.by == request.auth.uid
        && formDone(form(request.resource.data.poId)) && form(request.resource.data.poId).formType == 'mua'
        && form(request.resource.data.poId).form.data.get('projectId', '') == request.resource.data.projectId
        && getAfter(/databases/$(database)/documents/po_track/$(request.resource.data.poId)).data.lastSrc == 'rc_' + rid
        && existsAfter(/databases/$(database)/documents/project_costs/$(request.resource.data.projectId)/entries/$('rcv_' + rid));
      allow update, delete: if false;
    }
    // Theo dõi nhận hàng theo đơn mua: ord (SL đặt), rcv (đã nhận), extra (vượt đã duyệt) – tối đa 15 dòng
    function poLine(i, o, nw, d) {
      return i >= nw.ord.size()
        || (nw.rcv[i] == o.rcv[i] + d[i] && nw.extra[i] == o.extra[i] && nw.rcv[i] >= 0 && nw.rcv[i] <= nw.ord[i] + nw.extra[i]);
    }
    function poRecvOk(o, nw, d) {
      return d.size() == nw.ord.size() && poLine(0, o, nw, d) && poLine(1, o, nw, d) && poLine(2, o, nw, d) && poLine(3, o, nw, d) && poLine(4, o, nw, d)
        && poLine(5, o, nw, d) && poLine(6, o, nw, d) && poLine(7, o, nw, d) && poLine(8, o, nw, d) && poLine(9, o, nw, d)
        && poLine(10, o, nw, d) && poLine(11, o, nw, d) && poLine(12, o, nw, d) && poLine(13, o, nw, d) && poLine(14, o, nw, d);
    }
    function poExtra(i, o, nw, d) { return i >= nw.ord.size() || (nw.extra[i] == o.extra[i] + d[i] && d[i] >= 0); }
    function poExtraOk(o, nw, d) {
      return d.size() == nw.ord.size() && nw.rcv == o.rcv && poExtra(0, o, nw, d) && poExtra(1, o, nw, d) && poExtra(2, o, nw, d) && poExtra(3, o, nw, d)
        && poExtra(4, o, nw, d) && poExtra(5, o, nw, d) && poExtra(6, o, nw, d) && poExtra(7, o, nw, d) && poExtra(8, o, nw, d) && poExtra(9, o, nw, d)
        && poExtra(10, o, nw, d) && poExtra(11, o, nw, d) && poExtra(12, o, nw, d) && poExtra(13, o, nw, d) && poExtra(14, o, nw, d);
    }
    function poOrdLine(i, d, items) { return i >= d.ord.size() || (d.ord[i] == items[i].sl && d.rcv[i] == 0 && d.extra[i] == 0); }
    function poOrdOk(d, it) {
      return d.ord.size() == it.size() && poOrdLine(0, d, it) && poOrdLine(1, d, it) && poOrdLine(2, d, it) && poOrdLine(3, d, it) && poOrdLine(4, d, it)
        && poOrdLine(5, d, it) && poOrdLine(6, d, it) && poOrdLine(7, d, it) && poOrdLine(8, d, it) && poOrdLine(9, d, it)
        && poOrdLine(10, d, it) && poOrdLine(11, d, it) && poOrdLine(12, d, it) && poOrdLine(13, d, it) && poOrdLine(14, d, it);
    }
    match /po_track/{fid} {
      allow read: if active();
      allow create: if active() && formDone(formAfter(fid)) && formAfter(fid).formType == 'mua'
        && request.resource.data.keys().hasOnly(['ord', 'rcv', 'extra', 'lastSrc', 'at', 'mode'])
        && request.resource.data.ord.size() <= 15 && request.resource.data.rcv.size() == request.resource.data.ord.size()
        && request.resource.data.extra.size() == request.resource.data.ord.size() && request.resource.data.lastSrc == 'init'
        && (
          // tạo cùng giao dịch duyệt, SL đặt phải đúng từng dòng của đơn
          (approvingNow(fid) && poOrdOk(request.resource.data, formAfter(fid).form.data.items))
          // đơn cũ (trước GĐ 2.3, SL lưu dạng chữ): chỉ BGĐ lập sổ theo dõi khi chuyển đổi – đối soát D-07
          || cap('sys.grantFin'));
      allow update: if active() && onlyKeys(['rcv', 'extra', 'lastSrc', 'at']) && (
          // thực nhận giao thẳng: phiếu receipts tạo MỚI trong giao dịch này
          (request.resource.data.lastSrc.matches('^rc_[A-Za-z0-9]+$')
            && !exists(/databases/$(database)/documents/receipts/$(request.resource.data.lastSrc.split('_')[1]))
            && poRecvOk(resource.data, request.resource.data,
                 getAfter(/databases/$(database)/documents/receipts/$(request.resource.data.lastSrc.split('_')[1])).data.dq))
          // nhập kho theo đơn mua: phiếu nhập stock_moves tạo MỚI trong giao dịch này
          || (request.resource.data.lastSrc.matches('^mv_[A-Za-z0-9]+$')
            && !exists(/databases/$(database)/documents/stock_moves/$(request.resource.data.lastSrc.split('_')[1]))
            && poRecvOk(resource.data, request.resource.data,
                 getAfter(/databases/$(database)/documents/stock_moves/$(request.resource.data.lastSrc.split('_')[1])).data.poDq))
          // BGĐ duyệt nhận vượt: po_over chuyển pending → approved trong giao dịch này
          || (request.resource.data.lastSrc.matches('^ov_[A-Za-z0-9]+$')
            && get(/databases/$(database)/documents/po_over/$(request.resource.data.lastSrc.split('_')[1])).data.status == 'pending'
            && getAfter(/databases/$(database)/documents/po_over/$(request.resource.data.lastSrc.split('_')[1])).data.status == 'approved'
            && get(/databases/$(database)/documents/po_over/$(request.resource.data.lastSrc.split('_')[1])).data.poId == fid
            && poExtraOk(resource.data, request.resource.data,
                 get(/databases/$(database)/documents/po_over/$(request.resource.data.lastSrc.split('_')[1])).data.dq)));
      allow delete: if false;
    }
    // Đề nghị nhận vượt SL đặt: phải có lý do; chỉ BGĐ duyệt; không tự duyệt
    match /po_over/{oid} {
      allow read: if active();
      allow create: if active() && request.resource.data.by == request.auth.uid && request.resource.data.status == 'pending'
        && request.resource.data.reason is string && request.resource.data.reason.size() >= 5
        && (cap('kho.op') || cap('fin.actual.confirm') || cap('fin.actual.edit') || capv('fin.actual.confirm') != '' || capv('fin.actual.edit') != '')
        && formDone(form(request.resource.data.poId));
      allow update: if cap('fin.estimate.approve') && resource.data.status == 'pending' && resource.data.by != request.auth.uid
        && onlyKeys(['status', 'aBy', 'aAt', 'aNote']) && request.resource.data.status in ['approved', 'rejected']
        && request.resource.data.aBy == request.auth.uid;
      allow delete: if false;
    }
    match /fin_tx/{id} {        // thanh toán / tạm ứng / hoàn ứng – id theo đơn nguồn đã duyệt
      allow read: if (resource.data.projectId != null && capP('fin.debt.view', resource.data.projectId)) || (resource.data.projectId == null && cap('fin.debt.view'));
      // FW-2: số tiền phải khớp đơn nguồn; người ghi = người duyệt bước cuối trong giao dịch duyệt, hoặc người ghi nhận chi phí
      allow create: if active() && request.resource.data.by == request.auth.uid && formDone(formAfter(srcId(id)))
        && (approvingNow(srcId(id)) || cap('fin.actual.edit')
            || (formAfter(srcId(id)).form.data.get('projectId', null) != null && capP('fin.actual.edit', formAfter(srcId(id)).form.data.projectId)))
        && request.resource.data.get('projectId', null) == formAfter(srcId(id)).form.data.get('projectId', null)
        && ((id.matches('^adv_.*') && formAfter(srcId(id)).formType == 'tamung' && request.resource.data.type == 'advance'
              && request.resource.data.amount == formAfter(srcId(id)).form.data.sotien)
          || (id.matches('^pay_.*') && formAfter(srcId(id)).formType == 'thanhtoan' && request.resource.data.type == 'payment'
              && request.resource.data.amount == formAfter(srcId(id)).form.total)
          || (id.matches('^set_.*') && formAfter(srcId(id)).formType == 'thanhtoan' && request.resource.data.type == 'settle'
              && request.resource.data.amount == formAfter(srcId(id)).form.data.datamung));
      allow update, delete: if false;
    }
    // FW-5: liên kết chứng từ cũ (trước GĐ 2.3, tham chiếu gõ tay) với ID đơn – chỉ tạo mới, có người/lý do
    match /doc_links/{fid} {
      allow read: if cap('fin.debt.view') || capv('fin.debt.view') != '';
      allow create: if (cap('fin.actual.confirm') || cap('fin.actual.edit')) && request.resource.data.by == request.auth.uid
        && request.resource.data.note is string && request.resource.data.note.size() >= 5
        && formDone(form(fid)) && formDone(form(request.resource.data.refPo)) && form(request.resource.data.refPo).formType == 'mua';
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
        && existsAfter(/databases/$(database)/documents/stock_move_costs/$(id))             // luôn có sổ giá đi kèm
        // FW-3: phiếu nhập theo đơn mua → cộng SL vào po_track cùng giao dịch (chặn vượt 100%)
        && (request.resource.data.get('poId', null) == null
            || (request.resource.data.type == 'in'
                && getAfter(/databases/$(database)/documents/po_track/$(request.resource.data.poId)).data.lastSrc == 'mv_' + id));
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
    // FW-4: phân bổ chi phí 1 chứng từ cho nhiều CT / khoản mục – tối đa 10 dòng, mỗi dòng > 0,
    // 'cum' = cộng dồn; dòng cuối cộng dồn ≤ giá trị chứng từ (Rules không có vòng lặp nên kiểm theo cộng dồn)
    function alLine(l, i) { return l.size() <= i || (l[i].amount is number && l[i].amount > 0 && l[i].cum == l[i - 1].cum + l[i].amount && l[i].projectId is string && l[i].cat is string); }
    function allocOk(f) {
      let l = f.get('data', {}).get('alloc', []);
      return l.size() == 0 || (l.size() <= 10 && l[0].amount is number && l[0].amount > 0 && l[0].cum == l[0].amount
        && l[0].projectId is string && l[0].cat is string
        && alLine(l, 1) && alLine(l, 2) && alLine(l, 3) && alLine(l, 4) && alLine(l, 5) && alLine(l, 6) && alLine(l, 7) && alLine(l, 8) && alLine(l, 9)
        && l[l.size() - 1].cum <= f.get('total', 0));
    }
    // đơn công tác: cờ hasCost phải đúng với số tiền (để kế toán thấy đúng các đơn công tác có chi phí)
    function formCreateOk(t) {
      return allocOk(t.get('form', {}))
        && (t.get('formType', '') != 'congtac' || t.get('hasCost', false) == (t.get('form', {}).get('total', 0) > 0));
    }
    function taskRead(t) {
      return (cap('form.viewAll') && (cap('task.view') || t.get('kind', '') == 'form')) || request.auth.uid in t.get('memberUids', [])
        // GĐ 2.3 (quyết định 2): kế toán chỉ xem đơn tài chính; công tác chỉ khi có chi phí; không xem đơn nghỉ phép
        || (cap('form.viewFin') && t.get('kind', '') == 'form' && t.get('formType', '') in finFormTypes())
        || (cap('form.viewFin') && t.get('kind', '') == 'form' && t.get('formType', '') == 'congtac' && t.get('hasCost', false) == true)
        || (t.get('kind', '') != 'form' && t.get('projectId', null) != null && capP('task.view', t.projectId))
        || (cap('kho.op') && t.get('formType', '') in ['mua', 'vattu']);
    }
    match /tasks/{tid} {
      allow read: if active() && taskRead(resource.data);
      allow create: if active() && request.auth.uid in request.resource.data.memberUids
        && (request.resource.data.get('kind', '') != 'form' || formCreateOk(request.resource.data))
        && (request.resource.data.get('kind', '') == 'form'
            || (request.resource.data.get('projectId', null) == null && capv('task.assign') in [true, 'all', 'assigned', 'pm'])
            || (request.resource.data.get('projectId', null) != null && capP('task.assign', request.resource.data.projectId)));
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
    // ---------- Chat (GĐ 2.3: chuyển từ bản đang chạy theo bản ghi phiên triển khai chat; isMgr()/isKho()/isAdmin()
    //            được thay bằng taskRead()/cap() của mô hình quyền) – PHẢI đối chiếu nguyên văn với Rules trên Console trước Staging
    function canTask(tid) {
      return exists(/databases/$(database)/documents/tasks/$(tid))
        && taskRead(get(/databases/$(database)/documents/tasks/$(tid)).data);
    }
    function chatOk(c) {
      return c.type == 'all' || request.auth.uid in c.get('memberUids', [])
        || (c.type == 'task' && canTask(c.taskId));
    }
    match /chats/{cid} {
      allow read: if active() && (resource == null || chatOk(resource.data));
      allow create: if active() && request.resource.data.createdBy == request.auth.uid && chatOk(request.resource.data)
        && ((request.resource.data.type == 'all' && cid == 'all')
          || (request.resource.data.type == 'dm' && request.resource.data.memberUids.size() == 2
              && request.auth.uid in request.resource.data.memberUids)
          || (request.resource.data.type == 'group' && request.auth.uid in request.resource.data.memberUids)
          || (request.resource.data.type == 'task' && cid == 'task_' + request.resource.data.taskId));
      allow update: if active() && chatOk(resource.data) && (
          changed().hasOnly(['lastAt', 'lastText', 'lastBy', 'lastName'])
          || (resource.data.type == 'task' && changed().hasOnly(['lastAt', 'lastText', 'lastBy', 'lastName', 'memberUids'])
              && request.resource.data.memberUids.hasAll(resource.data.memberUids)
              && request.resource.data.memberUids.size() == resource.data.memberUids.size() + 1)
          || (resource.data.type == 'group' && (resource.data.createdBy == request.auth.uid || cap('sys.users'))
              && changed().hasOnly(['name', 'memberUids']))
          || (resource.data.type == 'group' && changed().hasOnly(['memberUids'])
              && request.resource.data.memberUids.toSet() == resource.data.memberUids.toSet().difference([request.auth.uid].toSet())));
      allow delete: if cap('sys.users') || (active() && resource.data.type == 'group' && resource.data.createdBy == request.auth.uid);
      match /messages/{mid} {
        allow read: if active() && chatOk(get(/databases/$(database)/documents/chats/$(cid)).data);
        allow create: if active() && request.resource.data.uid == request.auth.uid
          && request.resource.data.text.size() <= 5000
          && chatOk(getAfter(/databases/$(database)/documents/chats/$(cid)).data);
        allow update: if active() && resource.data.uid == request.auth.uid && changed().hasOnly(['text', 'files', 'deleted']);
        allow delete: if cap('sys.users');
      }
    }
    match /reads/{uid} {
      allow read, write: if signedIn() && request.auth.uid == uid;
    }
    // [ĐỐI CHIẾU VỚI BẢN ĐANG CHẠY] meta/setup, state – chưa có bản sao trong kho mã; chép nguyên văn từ Console khi ghép (STAGING-PLAN §2).
  }
}
```
