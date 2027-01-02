rules_version = '2';
// =====================================================================
// BẢN NHÁP GIAI ĐOẠN 2.3.1 (nền RC2 → 2.3 → sửa theo kiểm thử độc lập; GĐ 2.3.4: nhật ký xóa _xoa) – SINH TỰ ĐỘNG TỪ perm-model.js (đừng sửa tay khối CAPS)
//   node tools/gen-rules.mjs   →   firestore.rules
// CHƯA đưa lên Firebase thật. Kiểm thử bằng Firestore Emulator (project demo-arcotek).
// Nguyên tắc: mặc định TỪ CHỐI; chỉ profile + grants quyết định quyền (role/ketoan/fin/kho/finx bị bỏ qua).
// =====================================================================
service cloud.firestore {
  match /databases/{database}/documents {

    // ---------- Mô hình quyền (sinh tự động) ----------
    function profiles() { return /*@@PROFILES@@*/; }
    function defaultsFor(p) { return /*@@DEFAULTS@@*/; }
    function finCaps() { return /*@@FINCAPS@@*/; }
    function finProfiles() { return /*@@FINPROFILES@@*/; }
    // finCaps()/finProfiles(): nhóm quyền CHỈ BGĐ (sys.grantFin) được cấp = quyền tài chính + kho.op (GĐ 2.3, quyết định 5)
    function finFormTypes() { return /*@@FINFORMS@@*/; }

    // ---------- Người dùng hiện tại ----------
    function signedIn() { return request.auth != null; }
    function uref(uid) { return /databases/$(database)/documents/users/$(uid); }
    function me() { return get(uref(request.auth.uid)).data; }
    function active() { return signedIn() && exists(uref(request.auth.uid)) && me().get('active', false) == true; }
    function prof() { return exists(uref(request.auth.uid)) ? me().get('profile', 'tc') : ''; }   // GĐ 2.3.5.4: không hồ sơ → '' (không khớp hồ sơ nào) thay vì lỗi đánh giá
    // Giá trị quyền: ngoại lệ (grants) ghi đè hồ sơ; không có = '' (từ chối). Tài khoản khóa → active() false → mọi quyền bị từ chối.
    // GĐ 2.3.5.3 – TRẦN 1.000 BIỂU THỨC (QA 2.3.5.2: tasks create @L449, get @L444): capv KHÔNG dựng bảng mặc định của MỌI hồ sơ mỗi lần gọi nữa.
    // Bộ sinh (tools/gen-rules.mjs) thay MỌI lời gọi cap*('khóa') bằng cap*('khóa', <mặc định của RIÊNG khóa đó theo hồ sơ>) lấy từ perm-model.js.
    // Tương đương logic: grants ghi đè; không có grant → mặc định hồ sơ; không có → '' (từ chối). defaultsFor() giữ lại để đối chiếu (tools/rules-cost.mjs).
    function capv(k, d) { return exists(uref(request.auth.uid)) ? me().get('grants', {}).get(k, d) : ''; }   // GĐ 2.3.5.4: không hồ sơ → '' (không phạm vi nào) thay vì lỗi đánh giá
    function isMember(p) { return request.auth.uid in p.get('memberUids', []); }
    // GĐ 2.3 (quyết định 4): 'pm' = chỉ Quản lý công trình; 'site' = PM hoặc Chỉ huy trưởng (team.lead)
    function isPmOf(p) { return request.auth.uid == p.get('team', {}).get('pm', ''); }
    function isSiteOf(p) { return request.auth.uid in [p.get('team', {}).get('pm', ''), p.get('team', {}).get('lead', '')]; }
    function scopeOk(v, p) { return v == true || v == 'all' || (v == 'assigned' && isMember(p)) || (v == 'pm' && isPmOf(p)) || (v == 'site' && isSiteOf(p)); }
    // GĐ 2.3.5.3: tập giá trị phạm vi ĐƯỢC chấp nhận trên công trình p – mỗi giá trị quyền chỉ được tham chiếu MỘT lần (v in scopesFor(p)),
    // tránh đánh giá lại capv() ở từng vế của scopeOk (ca bị từ chối phải đi hết mọi vế). scopeOk(v, p) ≡ v in scopesFor(p).
    // GĐ 2.3.5.4 (QA 2.3.5.3, P1): Rules KHÔNG hỗ trợ list + list (Emulator 1.19.8: 'Unsupported operation error. Received: list + list') → dùng List.concat().
    function scopesFor(p) { return [true, 'all'].concat(isMember(p) ? ['assigned'] : []).concat(isPmOf(p) ? ['pm'] : []).concat(isSiteOf(p) ? ['site'] : []); }
    function proj(pid) { return get(/databases/$(database)/documents/projects/$(pid)).data; }
    function projExists(pid) { return exists(/databases/$(database)/documents/projects/$(pid)); }
    function cap(k, d) { return active() && capv(k, d) in [true, 'all']; }
    function capP(k, d, pid) { return active() && projExists(pid) && capv(k, d) in scopesFor(proj(pid)); }
    function capR(k, d) { return active() && capv(k, d) in scopesFor(resource.data); }            // trên chính document công trình
    // GĐ 2.3.4.1 – DẤU THAY ĐỔI MÁY CHỦ: mọi lệnh tạo / sửa của máy khách PHẢI ghi _u = request.time (serverTimestamp) – Rules chèn
    // stamped() vào MỌI quy tắc create / update / write khi sinh bản chính, bảo trì, chốt sổ (KHÔNG chèn ở Q1-R – giao diện cũ không ghi _u,
    // khi đó sao lưu gia tăng bị khóa, chỉ sao lưu toàn bộ). _u được loại khỏi mọi phép kiểm "chỉ được đổi các trường…".
    function stamped() { return request.resource.data.get('_u', null) == request.time; }   // GĐ 2.3.5.4: truy cập an toàn (thiếu _u → false thay vì lỗi đánh giá)
    function dkeys() { return request.resource.data.keys().removeAll(['_u']); }
    function changed() { return request.resource.data.diff(resource.data).affectedKeys().difference(['_u'].toSet()); }
    function onlyKeys(ks) { return changed().hasOnly(ks); }

    // ---------- Tài khoản & nhật ký phân quyền ----------
    function permKeys() { return ['profile', 'grants', 'active', 'role', 'permAuditId']; }
    function touchesFin(d) { return d.get('profile', 'tc') in finProfiles() || d.get('grants', {}).keys().hasAny(finCaps()); }
    function auditOk(uid) {
      let a = existsAfter(/databases/$(database)/documents/perm_audit/$(request.resource.data.permAuditId)) ? getAfter(/databases/$(database)/documents/perm_audit/$(request.resource.data.permAuditId)).data : {};
      // GĐ 2.3.5.4: truy cập an toàn – nhật ký thiếu trường → từ chối sạch (không lỗi đánh giá)
      return a.get('target', null) == uid && a.get('by', null) == request.auth.uid && a.get('after', {}).get('profile', null) == request.resource.data.profile
        && a.get('after', {}).get('grants', null) == request.resource.data.grants && a.get('after', {}).get('active', null) == request.resource.data.active;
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
    // GĐ 2.3.4.1: trạng thái công trình chỉ nhận mã thuộc danh mục chuẩn (sinh từ giaoviec/project-status.js); tài liệu cũ mang mã lạ vẫn sửa được trường khác
    function prjStatusOk() { return !('status' in request.resource.data) || request.resource.data.status in /*@@PSTATUS@@*/ || (resource != null && !changed().hasAny(['status'])); }
    // GĐ 2.3.5.1 – P0: danh sách sinh từ perm-model.js FIN_PUBLIC_KEYS (một nguồn cho Rules / seed / nhập liệu / sao lưu / khôi phục)
    function noFinFields() { return !request.resource.data.keys().hasAny(/*@@FINKEYS:projects@@*/); }
    match /projects/{pid} {
      allow get, list: if capR('proj.view');          // người phạm vi 'assigned' phải truy vấn where('memberUids','array-contains',uid)
      allow create: if cap('proj.create') && noFinFields() && prjStatusOk() && (capv('proj.view') == 'all' || request.auth.uid in request.resource.data.memberUids);
      allow update: if noFinFields() && prjStatusOk() && (
          (capR('proj.edit') && !changed().hasAny(['team', 'memberUids', 'extraUids']))
          || capR('proj.team')
          // người giao việc chỉ được THÊM người tham gia (không bớt, không đổi nhân sự)
          || (capR('task.assign') && onlyKeys(['memberUids', 'extraUids'])
              && request.resource.data.get('memberUids', null) is list && request.resource.data.get('memberUids', null).hasAll(resource.data.get('memberUids', []))
              && request.resource.data.get('extraUids', null) is list && request.resource.data.get('extraUids', null).hasAll(resource.data.get('extraUids', [])))
        );
      allow delete: if false;                          // không xóa công trình – dùng trạng thái "Hủy"
    }

    // ---------- Tài chính công trình ----------
    match /project_fin/{pid} {
      allow read: if capP('fin.contract.view', pid) || capP('fin.debt.view', pid);
      allow create, update: if capP('fin.contract.edit', pid);
      allow delete: if capP('fin.contract.edit', pid) && tomb('project_fin~' + pid);
    }
    match /project_findocs/{pid} {
      allow read: if capP('fin.docs.view', pid);
      allow create, update: if capP('fin.docs.edit', pid);
      allow delete: if capP('fin.docs.edit', pid) && tomb('project_findocs~' + pid);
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
    function rlEntryOk(pid, eid) {
      let rid = eid.split('_')[1];
      let i = eid.split('_')[2];
      let h = get(/databases/$(database)/documents/receipts/$(rid)).data;
      return h.mode == 'site' && h.projectId == pid && h.by == request.auth.uid && request.resource.data.kind == 'actual'
        && !exists(rlPath(rid, i)) && existsAfter(rlPath(rid, i))
        && request.resource.data.amount == getAfter(rlPath(rid, i)).data.qty * getAfter(rlPath(rid, i)).data.price;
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
          // thực nhận giao thẳng theo dòng: dòng phiếu nhận tạo MỚI cùng giao dịch; số tiền = SL × đơn giá của đúng dòng đó
          || (eid.matches('^rcv_[A-Za-z0-9]+_[0-9]+$') && rlEntryOk(pid, eid))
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
    // ===== NHẬN HÀNG THEO ĐƠN MUA – GĐ 2.3.1: THEO TỪNG DÒNG (hỗ trợ ≥ 100 dòng) =====
    // Mỗi dòng nhận là 1 giao dịch nhỏ: receipts/{rid}/lines/{i} (tạo mới) + po_track/{poId}/lines/{i} (cộng lũy kế)
    // [+ project_costs .../rcv_{rid}_{i} nếu giao thẳng]. Số biểu thức / truy cập tài liệu KHÔNG phụ thuộc số dòng của đơn.
    function rcvHdr(rid) { return get(/databases/$(database)/documents/receipts/$(rid)).data; }
    function rlPath(rid, i) { return /databases/$(database)/documents/receipts/$(rid)/lines/$(i); }
    function trPath(po, i) { return /databases/$(database)/documents/po_track/$(po)/lines/$(i); }
    function rcvProgressOk(rid) {
      let o = resource.data;
      let n = request.resource.data;
      return active() && o.by == request.auth.uid && o.status == 'dang-ghi' && onlyKeys(['nDone', 'totDone', 'lastLine', 'lastAt'])
        && n.lastLine is int && n.nDone == o.nDone + 1 && n.nDone <= o.plan.size()
        && !exists(rlPath(rid, string(n.lastLine))) && existsAfter(rlPath(rid, string(n.lastLine)))
        && n.totDone == o.totDone + (o.mode == 'site' ? getAfter(rlPath(rid, string(n.lastLine))).data.qty * getAfter(rlPath(rid, string(n.lastLine))).data.price : 0);
    }
    function rcvCloseOk() {
      let o = resource.data;
      let n = request.resource.data;
      return o.status == 'dang-ghi' && n.closedBy == request.auth.uid && n.closeTs == request.time
        && ((n.status == 'xong' && o.nDone == o.plan.size() && onlyKeys(['status', 'doneAt', 'nLines', 'closedAt', 'closedBy', 'closeTs']))
          || (n.status in ['mot-phan', 'huy'] && n.closeReason is string && n.closeReason.size() >= 5
              && onlyKeys(['status', 'closeReason', 'closedAt', 'closedBy', 'closeTs'])
              && ((n.status == 'mot-phan' && o.nDone > 0 && o.nDone < o.plan.size()) || (n.status == 'huy' && o.nDone == 0))));
    }
    function canRecvMode(mode, pid) {
      return (mode == 'site' && (capP('fin.actual.confirm', pid) || capP('fin.actual.edit', pid))) || (mode == 'kho' && cap('kho.op'));
    }
    match /receipts/{rid} {
      allow read: if (resource.data.mode == 'site' && capP('fin.actual.view', resource.data.projectId)) || (resource.data.mode == 'kho' && (cap('kho.op') || cap('kho.price')));
      allow create: if active() && request.resource.data.by == request.auth.uid && request.resource.data.status == 'dang-ghi'
        && rid.matches('^[A-Za-z0-9]+$') && request.resource.data.mode in ['site', 'kho']
        && formDone(form(request.resource.data.poId)) && form(request.resource.data.poId).formType == 'mua'
        && ((request.resource.data.mode == 'site' && form(request.resource.data.poId).form.data.get('nhanhang', '') == 'Giao thẳng công trình'
              && form(request.resource.data.poId).form.data.get('projectId', '') == request.resource.data.projectId)
            || (request.resource.data.mode == 'kho' && form(request.resource.data.poId).form.data.get('nhanhang', '') != 'Giao thẳng công trình'))
        && canRecvMode(request.resource.data.mode, request.resource.data.get('projectId', ''))
        // GĐ 2.3.3: vòng đời phiếu – tiến độ đếm phía máy chủ, mốc thời gian máy chủ để giới hạn phiếu "đang ghi"
        && request.resource.data.nDone == 0 && request.resource.data.totDone == 0 && request.resource.data.ts == request.time
        && request.resource.data.plan is list && request.resource.data.plan.size() > 0 && request.resource.data.plan.size() <= 500;
      // (a) tiến độ: chỉ cùng giao dịch tạo MỚI đúng dòng lastLine; nDone +1; totDone + SL × đơn giá của dòng đó
      // (b) người lập đóng phiếu: xong (đủ dòng) · mot-phan (có dòng, có lý do) · huy (0 dòng, có lý do) – khớp nDone, giữ lịch sử
      // (c) BGĐ đóng phiếu "đang ghi" quá 24 giờ (người lập mất quyền / bỏ dở) – cùng điều kiện khớp nDone
      // (d) gắn phiếu nhập kho (1 lần, cùng giao dịch tạo phiếu kho có rcvId = rid)
      allow update: if rcvProgressOk(rid) || (active() && resource.data.by == request.auth.uid && rcvCloseOk())
        || (cap('fin.estimate.approve') && request.time > resource.data.ts + duration.value(24, 'h') && rcvCloseOk())
        || (active() && resource.data.by == request.auth.uid && resource.data.mode == 'kho' && resource.data.status in ['xong', 'mot-phan']
            && resource.data.get('stockMoveId', null) == null && onlyKeys(['stockMoveId'])
            && getAfter(/databases/$(database)/documents/stock_moves/$(request.resource.data.stockMoveId)).data.rcvId == rid);
      allow delete: if false;
      match /lines/{i} {
        allow read: if (rcvHdr(rid).mode == 'site' && capP('fin.actual.view', rcvHdr(rid).projectId)) || (rcvHdr(rid).mode == 'kho' && (cap('kho.op') || cap('kho.price')));
        allow create: if active() && rcvHdr(rid).by == request.auth.uid && rcvHdr(rid).status == 'dang-ghi'
          && i.matches('^[0-9]+$') && request.resource.data.qty is number && request.resource.data.qty != 0
          && dkeys().hasOnly(['qty', 'price', 'at'])
          && (rcvHdr(rid).mode == 'kho' || (request.resource.data.price is number && request.resource.data.price >= 0
                && existsAfter(/databases/$(database)/documents/project_costs/$(rcvHdr(rid).projectId)/entries/$('rcv_' + rid + '_' + i))))
          && getAfter(trPath(rcvHdr(rid).poId, i)).data.last == rid + '_' + i
          // GĐ 2.3.3: cùng giao dịch cập nhật tiến độ đầu phiếu đúng dòng này
          && getAfter(/databases/$(database)/documents/receipts/$(rid)).data.lastLine == int(i)
          && getAfter(/databases/$(database)/documents/receipts/$(rid)).data.nDone == rcvHdr(rid).nDone + 1;
        allow update, delete: if false;
      }
    }
    // Lũy kế theo dòng đơn mua: ord (SL đặt, lấy đúng từ đơn), rcv (đã nhận), extra (vượt đã được BGĐ duyệt), last (nguồn gần nhất)
    function trOk(po, i, o, nw, q) { return nw.rcv == o.rcv + q && nw.rcv >= 0 && nw.rcv <= nw.ord + nw.extra; }
    match /po_track/{po}/lines/{i} {
      allow read: if active();
      allow create: if active() && i.matches('^[0-9]+$') && dkeys().hasOnly(['ord', 'rcv', 'extra', 'last', 'at'])
        && formDone(form(po)) && form(po).formType == 'mua' && int(i) < form(po).form.data.items.size()
        && request.resource.data.ord == form(po).form.data.items[int(i)].sl && request.resource.data.ord is number
        && trSrcOk(po, i, {'rcv': 0, 'extra': 0}, request.resource.data);   // dòng tạo lần đầu: lũy kế trước = 0
      allow update: if active() && onlyKeys(['rcv', 'extra', 'last', 'at']) && request.resource.data.ord == resource.data.ord
        && trSrcOk(po, i, resource.data, request.resource.data);
      allow delete: if false;
    }
    // Nguồn thay đổi lũy kế: dòng phiếu nhận MỚI trong cùng giao dịch, hoặc đề nghị vượt chuyển pending → approved trong cùng giao dịch
    function trSrcOk(po, i, o, nw) {
      let parts = nw.get('last', '').split('_');
      return (nw.get('last', '').matches('^[A-Za-z0-9]+_[0-9]+$') && parts[1] == i
          && rcvHdr(parts[0]).poId == po && !exists(rlPath(parts[0], i)) && existsAfter(rlPath(parts[0], i))
          && nw.extra == o.extra && trOk(po, i, o, nw, getAfter(rlPath(parts[0], i)).data.qty))
        || (nw.get('last', '').matches('^ov_[A-Za-z0-9]+$') && nw.rcv == o.rcv
          && get(/databases/$(database)/documents/po_over/$(parts[1])).data.status == 'pending'
          && getAfter(/databases/$(database)/documents/po_over/$(parts[1])).data.status == 'approved'
          && get(/databases/$(database)/documents/po_over/$(parts[1])).data.poId == po
          && get(/databases/$(database)/documents/po_over/$(parts[1])).data.line == int(i)
          && nw.extra == o.extra + get(/databases/$(database)/documents/po_over/$(parts[1])).data.qty);
    }
    // Đề nghị nhận vượt (theo dòng): phải có lý do; chỉ BGĐ duyệt; không tự duyệt
    match /po_over/{oid} {
      allow read: if active();
      allow create: if active() && request.resource.data.by == request.auth.uid && request.resource.data.status == 'pending'
        && !request.resource.data.keys().hasAny(/*@@FINKEYS:po_over@@*/)
        && request.resource.data.reason is string && request.resource.data.reason.size() >= 5
        && request.resource.data.qty is number && request.resource.data.qty > 0 && request.resource.data.line is int
        && (cap('kho.op') || capv('fin.actual.confirm') != '' || capv('fin.actual.edit') != '')
        && formDone(form(request.resource.data.poId)) && request.resource.data.line < form(request.resource.data.poId).form.data.items.size();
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
    // ===== CHỐT SỔ + SỐ DƯ ĐẦU KỲ (GĐ 2.3.3) =====
    // Đợt chốt chot_so/{id} do BGĐ lập TRƯỚC khi khóa ghi (Rules chính): mốc chốt, khung giờ ký, 3 người ký (Thủ kho / Kế toán / BGĐ,
    // khác nhau, đúng hồ sơ, đang hoạt động), số mã tối đa. Số dư opening_balance/{id} có id = id đợt chốt (1 bản / đợt).
    // Lập số dư và KÝ chỉ được trong chế độ CHỐT SỔ (firestore.rules.chotso = bảo trì chỉ đọc + đúng khối /*CS*/ dưới đây);
    // ở Rules chính và Rules bảo trì các thao tác này bị từ chối → không mở ghi nghiệp vụ để ký, kho vẫn khóa suốt thời gian ký.
    // Thứ tự bắt buộc Thủ kho (số lượng) → Kế toán (giá trị) → BGĐ (phê duyệt); thời điểm ký = thời gian máy chủ (at == request.time).
    function csDoc(id) { return get(/databases/$(database)/documents/chot_so/$(id)).data; }
    function csOpen(id) { return exists(/databases/$(database)/documents/chot_so/$(id)) && csDoc(id).status == 'mo'
      && request.time.toMillis() >= csDoc(id).openFrom && request.time.toMillis() <= csDoc(id).openUntil; }
    function uprof(u) { return get(/databases/$(database)/documents/users/$(u)).data; }
    function signerOk(u, p) { return exists(/databases/$(database)/documents/users/$(u)) && uprof(u).get('profile', '') == p && uprof(u).get('active', false) == true; }
    function obDoc(ob) { return get(/databases/$(database)/documents/opening_balance/$(ob)).data; }
    function obSign(ob, r) { return /databases/$(database)/documents/opening_balance/$(ob)/sign/$(r); }
    match /chot_so/{id} {
      allow read: if active();
      allow create: if active() && prof() == 'bgd' && id.matches('^[A-Za-z0-9]{4,40}$')
        && dkeys().hasOnly(['cutoff', 'openFrom', 'openUntil', 'signers', 'maxItems', 'status', 'createdBy', 'createdTs', 'note'])
        && request.resource.data.status == 'mo' && request.resource.data.createdBy == request.auth.uid && request.resource.data.createdTs == request.time
        && request.resource.data.cutoff is int && request.resource.data.openFrom is int && request.resource.data.openUntil is int
        && request.resource.data.cutoff <= request.resource.data.openFrom && request.resource.data.openFrom < request.resource.data.openUntil
        && request.resource.data.openUntil - request.resource.data.openFrom <= 259200000
        && request.resource.data.maxItems is int && request.resource.data.maxItems > 0 && request.resource.data.maxItems <= 5000
        && request.resource.data.signers.keys().hasOnly(['kho', 'ketoan', 'bgd'])
        && request.resource.data.signers.kho != request.resource.data.signers.ketoan && request.resource.data.signers.kho != request.resource.data.signers.bgd
        && request.resource.data.signers.ketoan != request.resource.data.signers.bgd
        && signerOk(request.resource.data.signers.kho, 'kho') && signerOk(request.resource.data.signers.ketoan, 'kt') && signerOk(request.resource.data.signers.bgd, 'bgd')
        && !exists(/databases/$(database)/documents/opening_balance/$(id));
      // kết thúc đợt (sau chuyển đổi, Rules chính) – không sửa nội dung đợt
      allow update: if active() && prof() == 'bgd' && resource.data.status == 'mo' && request.resource.data.status == 'dong'
        && onlyKeys(['status', 'closedBy', 'closedTs']) && request.resource.data.closedBy == request.auth.uid && request.resource.data.closedTs == request.time;
      allow delete: if false;
    }
    match /opening_balance/{ob} {
      allow read: if cap('fin.actual.view') || capv('fin.actual.view') != '' || cap('kho.op') || prof() == 'bgd';
      allow create: if /*CS*/ false && csOpen(ob) && active() && prof() == 'kt' && request.auth.uid == csDoc(ob).signers.ketoan
        && request.resource.data.createdBy == request.auth.uid && request.resource.data.createdTs == request.time && request.resource.data.status == 'cho-ky'
        && dkeys().hasOnly(['cutoff', 'items', 'hash', 'hashQty', 'status', 'createdBy', 'createdTs', 'at', 'note'])
        && request.resource.data.hash.matches('^[0-9a-f]{64}$') && request.resource.data.hashQty.matches('^[0-9a-f]{64}$')
        && request.resource.data.cutoff == csDoc(ob).cutoff && request.resource.data.items is map
        && request.resource.data.items.size() > 0 && request.resource.data.items.size() <= csDoc(ob).maxItems;
      allow update, delete: if false;
      match /sign/{role} {
        allow read: if cap('fin.actual.view') || capv('fin.actual.view') != '' || cap('kho.op') || prof() == 'bgd';
        allow create: if /*CS*/ false && csOpen(ob) && active() && role in ['kho', 'ketoan', 'bgd'] && obDoc(ob).status == 'cho-ky'
          && dkeys().hasOnly(['uid', 'hash', 'at', 'evidenceSha', 'note'])
          && request.resource.data.uid == request.auth.uid && request.auth.uid == csDoc(ob).signers[role]
          && request.resource.data.at == request.time && request.resource.data.evidenceSha.matches('^[0-9a-f]{64}$')
          && ((role == 'kho' && prof() == 'kho' && request.resource.data.hash == obDoc(ob).hashQty
                && !exists(obSign(ob, 'ketoan')) && !exists(obSign(ob, 'bgd')))
            || (role == 'ketoan' && prof() == 'kt' && request.resource.data.hash == obDoc(ob).hash
                && exists(obSign(ob, 'kho')) && get(obSign(ob, 'kho')).data.at < request.time && get(obSign(ob, 'kho')).data.uid != request.auth.uid)
            || (role == 'bgd' && prof() == 'bgd' && request.resource.data.hash == obDoc(ob).hash
                && exists(obSign(ob, 'kho')) && exists(obSign(ob, 'ketoan')) && get(obSign(ob, 'ketoan')).data.at < request.time
                && get(obSign(ob, 'kho')).data.uid != request.auth.uid && get(obSign(ob, 'ketoan')).data.uid != request.auth.uid));
        allow update, delete: if false;
      }
    }
    // Cờ bảo trì: BGĐ bật TRƯỚC khi dán Rules bảo trì / chốt sổ (giao diện chuyển chỉ đọc, Apps Script từ chối tải lên / gửi thư);
    // tắt SAU khi dán Rules mới. Trong chế độ bảo trì / chốt sổ cờ không đổi được (mọi ghi bị chặn).
    // GĐ 2.3.3 – tiet_kiem: chế độ tiết kiệm hạn mức (BGĐ / quản trị kỹ thuật); canh_bao: lịch sử cảnh báo hạn mức (≤ 20 mục);
    // sao_luu: trạng thái sao lưu – CHỈ script quản trị ghi (máy khách không ghi được).
    match /system/{k} {
      allow read: if active();
      allow write: if active() && request.resource.data.by == request.auth.uid && request.resource.data.byTs == request.time && (
          (k == 'bao_tri' && prof() == 'bgd' && dkeys().hasOnly(['active', 'since', 'by', 'byTs', 'note', 'mode']) && request.resource.data.active is bool)
          || (k == 'tiet_kiem' && prof() in ['bgd', 'sysadmin'] && dkeys().hasOnly(['on', 'by', 'byTs', 'note']) && request.resource.data.on is bool)
          || (k == 'canh_bao' && prof() in ['bgd', 'sysadmin'] && dkeys().hasOnly(['list', 'by', 'byTs']) && request.resource.data.list is list && request.resource.data.list.size() <= 20));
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
      allow create, update: if cap('kho.op') && !request.resource.data.keys().hasAny(/*@@FINKEYS:items@@*/);
      allow delete: if false;
    }
    match /stock_moves/{id} {
      allow read: if active();
      allow create: if cap('kho.op') && cap('kho.price') && request.resource.data.byUid == request.auth.uid
        && !request.resource.data.keys().hasAny(/*@@FINKEYS:stock_moves@@*/)
        && existsAfter(/databases/$(database)/documents/stock_move_costs/$(id))             // luôn có sổ giá đi kèm
        // FW-3 (2.3.1): phiếu nhập theo đơn mua phải gắn 1 phiếu nhận hàng 'kho' đã hoàn tất (SL đã qua lũy kế theo dòng),
        // mỗi phiếu nhận chỉ gắn 1 phiếu kho (receipts.stockMoveId ghi cùng giao dịch)
        && (request.resource.data.get('poId', null) == null
            || (request.resource.data.type == 'in' && exists(/databases/$(database)/documents/receipts/$(request.resource.data.rcvId)) && rcvHdr(request.resource.data.rcvId).mode == 'kho' && rcvHdr(request.resource.data.rcvId).status == 'xong'
                && rcvHdr(request.resource.data.rcvId).poId == request.resource.data.poId
                && getAfter(/databases/$(database)/documents/receipts/$(request.resource.data.rcvId)).data.stockMoveId == id));
      allow update, delete: if false;                                                   // chứng từ kho bất biến
    }
    match /item_costs/{id} {
      allow read: if cap('kho.price');
      allow create, update: if cap('kho.op') && cap('kho.price');
      allow delete: if cap('kho.op') && cap('kho.price') && tomb('item_costs~' + id);
    }
    match /stock_move_costs/{id} {
      allow read: if cap('kho.price');
      allow create: if cap('kho.op') && cap('kho.price') && existsAfter(/databases/$(database)/documents/stock_moves/$(id));
      allow update: if cap('kho.op') && cap('kho.price') && onlyKeys(['returned']);       // chỉ cập nhật SL đã hoàn trả
      allow delete: if false;
    }
    // GĐ 2.3.4 – ẢNH CHỤP DANH MỤC VẬT TƯ (chỉ trường hiển thị, KHÔNG giá) – CHỈ script quản trị (Admin) ghi; mọi người đang hoạt động được đọc
    match /catalog/{id} {
      allow read: if active();
      allow write: if false;
    }
    match /meta/costing {
      allow read: if cap('kho.price');
      allow create, update: if cap('kho.config');
      allow delete: if cap('kho.config') && tomb('meta~costing');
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
    // GĐ 2.3.5.4: thành viên kiểm TRƯỚC (rẻ, thường đúng); gộp 2 vế form.viewFin (cap đánh giá 1 lần). Giữ dạng tuyển (KHÔNG ba ngôi) để truy vấn danh sách
    // vẫn chứng minh được khi bộ lọc không cố định 'kind' (vd BGĐ đếm toàn công ty). Tương đương logic: tools/rules-vi-phan.mjs.
    function taskRead(t) {
      return request.auth.uid in t.get('memberUids', [])
        || (cap('form.viewAll') && (cap('task.view') || t.get('kind', '') == 'form'))
        // GĐ 2.3 (quyết định 2): kế toán chỉ xem đơn tài chính; công tác chỉ khi có chi phí; không xem đơn nghỉ phép
        || (cap('form.viewFin') && t.get('kind', '') == 'form' && (t.get('formType', '') in finFormTypes() || (t.get('formType', '') == 'congtac' && t.get('hasCost', false) == true)))
        || (t.get('kind', '') != 'form' && t.get('projectId', null) != null && capP('task.view', t.get('projectId', null)))
        || (cap('kho.op') && t.get('formType', '') in ['mua', 'vattu']);
    }
    match /tasks/{tid} {
      allow read: if active() && taskRead(resource.data);
      // GĐ 2.3.5.4: MỘT quy tắc tạo – kiểm chung (đăng nhập, thành viên, active) rồi BA NGÔI tách nhánh: ĐƠN → formCreateOk (gồm allocOk);
      // VIỆC → không trường tiền ∧ (nội bộ: task.assignInternal | có công trình: capP(task.assign, công trình)). Chỉ MỘT nhánh được đánh giá.
      // Không bỏ điều kiện nào của 2 quy tắc 2.3.5.2 (tương đương: tools/rules-vi-phan.mjs). Truy cập trường an toàn (.get có mặc định).
      allow create: if request.auth != null && request.auth.uid in request.resource.data.get('memberUids', []) && active()
        && (request.resource.data.get('kind', '') == 'form'
          ? formCreateOk(request.resource.data)
          : (!request.resource.data.keys().hasAny(/*@@FINKEYS:tasks@@*/)
            && (request.resource.data.get('projectId', null) == null
              ? cap('task.assignInternal')
              : capP('task.assign', request.resource.data.get('projectId', null)))));
      allow update: if active() && (
          // [ĐỐI CHIẾU VỚI BẢN ĐANG CHẠY] thành viên cập nhật tiến độ / duyệt bước
          (request.auth.uid in resource.data.get('memberUids', []) && onlyKeys(['steps', 'log', 'completedAt', 'updatedAt', 'rejected', 'cancelled']))
          || (resource.data.get('kind', '') != 'form' && resource.data.get('projectId', null) != null && capP('task.schedule', resource.data.projectId))
        )
        && !(resource.data.get('kind', '') == 'form' && resource.data.get('completedAt', null) != null
             && changed().hasAny(['form', 'steps', 'assigneeUid', 'memberUids']));          // đơn đã duyệt bất biến
      allow delete: if cap('task.delete') && (resource.data.get('kind', '') != 'form'
        || resource.data.get('rejected', null) != null || resource.data.get('cancelled', null) != null) && tomb('tasks~' + tid);
    }
    match /templates/{id} { allow read: if active(); allow create, update: if cap('tpl.edit'); allow delete: if cap('tpl.edit') && tomb('templates~' + id); }

    // ---------- Hệ thống ----------
    match /meta/holidays { allow read: if active(); allow create, update: if cap('sys.settings'); allow delete: if cap('sys.settings') && tomb('meta~holidays'); }
    // GĐ 2.3.4 – NHẬT KÝ XÓA (tombstone có phiên bản) phục vụ sao lưu gia tăng / khôi phục không "hồi sinh" dữ liệu đã xóa hợp lệ.
    // Mọi lệnh xóa của máy khách PHẢI ghi _xoa/{đường dẫn, '/' → '~'} TRONG CÙNG lô ghi: path, col, by = người xóa, deletedAt = giờ máy chủ, ver = increment(1).
    // Tombstone chỉ hợp lệ khi tài liệu tồn tại trước lô ghi VÀ không còn sau lô ghi (không thể tạo tombstone giả để che dữ liệu).
    // Máy khách không đọc / không xóa được nhật ký xóa; script sao lưu (Admin) đọc. Quyền xóa của từng collection không đổi.
    function tomb(k) {
      return existsAfter(/databases/$(database)/documents/_xoa/$(k))
        && getAfter(/databases/$(database)/documents/_xoa/$(k)).data.deletedAt == request.time;
    }
    match /_xoa/{k} {
      allow read: if false;
      allow create, update: if active() && dkeys().hasOnly(['path', 'col', 'by', 'deletedAt', 'ver'])
        && request.resource.data.by == request.auth.uid && request.resource.data.deletedAt == request.time
        && request.resource.data.path is string && k == request.resource.data.path.replace('/', '~')
        && request.resource.data.col == request.resource.data.path.split('/')[0]
        && request.resource.data.ver == (resource == null ? 1 : resource.data.ver + 1)
        && exists(path('/databases/' + database + '/documents/' + request.resource.data.path))
        && !existsAfter(path('/databases/' + database + '/documents/' + request.resource.data.path));
      allow delete: if false;
    }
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
              && request.resource.data.get('memberUids', null) is list && resource.data.get('memberUids', null) is list && request.resource.data.get('memberUids', null).hasAll(resource.data.get('memberUids', null))
              && request.resource.data.memberUids.size() == resource.data.memberUids.size() + 1)
          || (resource.data.type == 'group' && (resource.data.createdBy == request.auth.uid || cap('sys.users'))
              && changed().hasOnly(['name', 'memberUids']))
          || (resource.data.type == 'group' && changed().hasOnly(['memberUids'])
              && request.resource.data.get('memberUids', null) is list && resource.data.get('memberUids', null) is list && request.resource.data.get('memberUids', null).toSet() == resource.data.get('memberUids', null).toSet().difference([request.auth.uid].toSet())));
      allow delete: if (cap('sys.users') || (active() && resource.data.type == 'group' && resource.data.createdBy == request.auth.uid)) && tomb('chats~' + cid);
      match /messages/{mid} {
        allow read: if active() && chatOk(get(/databases/$(database)/documents/chats/$(cid)).data);
        allow create: if active() && request.resource.data.uid == request.auth.uid
          && request.resource.data.text.size() <= 5000
          && chatOk(getAfter(/databases/$(database)/documents/chats/$(cid)).data);
        allow update: if active() && resource.data.uid == request.auth.uid && changed().hasOnly(['text', 'files', 'deleted']);
        allow delete: if cap('sys.users') && tomb('chats~' + cid + '~messages~' + mid);
      }
    }
    match /reads/{uid} {
      allow read, write: if signedIn() && request.auth.uid == uid;
    }
    // [ĐỐI CHIẾU VỚI BẢN ĐANG CHẠY] meta/setup, state – chưa có bản sao trong kho mã; chép nguyên văn từ Console khi ghép (STAGING-PLAN §2).
  }
}
