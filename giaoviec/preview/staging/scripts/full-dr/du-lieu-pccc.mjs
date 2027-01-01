// DỮ LIỆU NGHIỆP VỤ GIẢ THEO LĨNH VỰC ARCOTEK (PCCC) – GĐ 2.3.5.1. Dùng cho diễn tập mất toàn bộ hệ thống và seed Staging. KHÔNG có thông tin khách hàng thật.
// ĐÚNG MÔ HÌNH ỨNG DỤNG (P0 2.3.5.1): tài liệu CHUNG (projects, items, catalog, stock_moves, po_track lines, tasks không phải đơn) KHÔNG chứa tiền.
//   Giá trị HĐ + đợt thanh toán → project_fin.contracts · dự toán → project_budget · chi phí → project_costs · giá nhập / bình quân / giá trị tồn → item_costs
//   sổ giá từng phiếu kho → stock_move_costs · hồ sơ HĐ / thanh toán → project_findocs · đơn mua / tạm ứng / thanh toán → tasks (kind form, Rules đọc riêng) + fin_tx.
// Công việc dùng CÙNG hàm thành viên với ứng dụng (giaoviec/task-core.js → security/model/task-core.js). Cuối hàm tự quét: còn trường tài chính sai chỗ → báo lỗi.
import { taskMembers } from '../../../security/model/task-core.js';
import { finLeaks, FIN_DOC_FOLDERS } from '../../../security/model/perm-model.js';
export const NHAN_SU = [
  { uid: 'u-bgd', email: 'giamdoc@arcotek.test', ten: 'Nguyễn Văn Giám (BGĐ – THỬ)', hoSo: 'bgd' }, { uid: 'u-qlct', email: 'quanly@arcotek.test', ten: 'Trần Quản Lý (QLCT – THỬ)', hoSo: 'qlct' },
  { uid: 'u-kt', email: 'ketoan@arcotek.test', ten: 'Lê Kế Toán (THỬ)', hoSo: 'kt' }, { uid: 'u-kho', email: 'thukho@arcotek.test', ten: 'Phạm Thủ Kho (THỬ)', hoSo: 'kho' },
  { uid: 'u-tk', email: 'thietke@arcotek.test', ten: 'Hoàng Thiết Kế (THỬ)', hoSo: 'tk' }, { uid: 'u-tc', email: 'thicong@arcotek.test', ten: 'Vũ Thi Công (THỬ)', hoSo: 'tc' },
  { uid: 'u-hs', email: 'hoso@arcotek.test', ten: 'Đặng Hồ Sơ / Bảo trì (THỬ)', hoSo: 'hs' }, { uid: 'u-sys', email: 'kythuat@arcotek.test', ten: 'Tài khoản kỹ thuật (THỬ)', hoSo: 'sysadmin', kyThuat: true } ];
const LOAI_CT = ['Thiết kế hệ thống PCCC nhà xưởng', 'Thi công hệ thống sprinkler', 'Thi công hệ thống báo cháy', 'Bảo trì hệ thống chữa cháy', 'Lập hồ sơ nghiệm thu PCCC', 'Cung cấp vật tư PCCC', 'Thẩm tra hồ sơ thiết kế', 'Lập hồ sơ hoàn công'];
const VAT_TU = [['DP-K80', 'Đầu phun sprinkler K80 68°C', 'cái', 85000], ['ONG-50', 'Ống thép tráng kẽm DN50', 'm', 210000], ['ONG-100', 'Ống thép DN100', 'm', 520000], ['VAN-100', 'Van cổng DN100', 'cái', 2400000],
  ['DB-KHOI', 'Đầu báo khói quang', 'cái', 380000], ['DB-NHIET', 'Đầu báo nhiệt gia tăng', 'cái', 290000], ['TT-8K', 'Tủ trung tâm báo cháy 8 kênh', 'bộ', 9800000], ['NUT-AN', 'Nút ấn báo cháy', 'cái', 160000],
  ['CHUONG', 'Chuông báo cháy 24V', 'cái', 210000], ['BINH-4', 'Bình bột ABC 4kg', 'bình', 320000], ['BINH-CO2', 'Bình CO2 5kg', 'bình', 890000], ['DEN-EXIT', 'Đèn EXIT 1 mặt', 'bộ', 260000],
  ['DEN-SC', 'Đèn chiếu sáng sự cố', 'bộ', 240000], ['CAP-CC', 'Cáp chống cháy 2x1.5', 'm', 32000], ['BOM-CC', 'Bơm chữa cháy 30kW', 'bộ', 98000000], ['TU-HN', 'Tủ họng nước vách tường', 'bộ', 1850000]];
export const DOCF = ['01. Hợp đồng và báo giá', '02. Hồ sơ pháp lý', '03. Hồ sơ kiến trúc', '04. Hồ sơ thiết kế PCCC', '05. Hồ sơ thẩm duyệt, thẩm định', '06. Hồ sơ thi công', '07. Hồ sơ vật tư, thiết bị', '08. Hồ sơ nghiệm thu', '09. Hồ sơ hoàn công', '10. Hồ sơ thanh toán', '11. Hồ sơ bảo hành', '12. Tài liệu khác'];
const rnd = seed => () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const ten = uid => (NHAN_SU.find(u => u.uid === uid) || {}).ten || uid;
/** Công việc đúng cấu trúc ứng dụng (giao việc) – memberUids từ task-core. */
export function taoViec({ id, projectId, project, title, assignerUid, assigneeUid, coUids = [], buoc, t0, xong = 0, i = 0 }) {
  const steps = buoc.map((b, k) => ({ id: `s${k}`, name: b.name, ownerUid: b.ownerUid || assigneeUid, ownerName: ten(b.ownerUid || assigneeUid), days: b.days || 2, status: k < xong ? 'done' : k === xong ? 'doing' : 'pending', pct: k < xong ? 100 : k === xong ? 40 : 0, ...(k < xong ? { doneAt: t0 + (k + 1) * 864e5, doneBy: b.ownerUid || assigneeUid } : {}) }));
  const log = [{ id: `l0`, t: t0, byUid: assignerUid, by: ten(assignerUid), type: 'create', text: `Giao việc cho ${ten(assigneeUid)}. Quy trình ${steps.length} bước.` }];
  steps.forEach((s, k) => { if (k < xong) log.push({ id: `l${k + 1}`, t: s.doneAt, byUid: s.ownerUid, by: s.ownerName, type: 'step', text: `Hoàn thành bước "${s.name}" (100%)` }); else if (k === xong) log.push({ id: `l${k + 1}`, t: t0 + (k + 1) * 864e5 - 36e5, byUid: s.ownerUid, by: s.ownerName, type: 'progress', text: `Báo cáo tiến độ "${s.name}": 40%` }); });
  const t = { ...(projectId ? { projectId, project } : {}), ...(coUids.length ? { coUids } : {}), code: 'CV' + String(1000 + i), title, titleN: title.toLowerCase(), desc: '', completedAt: xong >= steps.length ? t0 + steps.length * 864e5 : null,
    assignerUid, assignerName: ten(assignerUid), assigneeUid, assigneeName: ten(assigneeUid), unit: '', priority: i % 3 ? 'normal' : 'high', start: new Date(t0).toISOString().slice(0, 10), workdays: true,
    createdAt: t0, updatedAt: t0 + xong * 864e5, steps, log, files: [] };
  t.memberUids = taskMembers(t); return [id, t]; }
/** Đơn từ (kind form) – Rules đọc theo taskRead (người tham gia, form.viewFin với đơn tài chính). */
export function taoDon({ id, formType, by, duyet, total = 0, data = {}, projectId = null, t0, xong = true, i = 0 }) {
  const steps = [{ id: 's0', name: 'Lập đơn', ownerUid: by, status: 'done', pct: 100, doneAt: t0, doneBy: by }, { id: 's1', name: 'Duyệt', ownerUid: duyet, status: xong ? 'done' : 'doing', pct: xong ? 100 : 0, ...(xong ? { doneAt: t0 + 36e5, doneBy: duyet } : {}) }];
  const t = { kind: 'form', formType, ...(projectId ? { projectId } : {}), code: 'DT' + String(500 + i), title: `Đơn ${formType} ${id}`, titleN: `don ${formType}`, assignerUid: by, assigneeUid: duyet, createdAt: t0, updatedAt: t0 + 36e5,
    completedAt: xong ? t0 + 36e5 : null, form: { total, data: { ...data, ...(projectId ? { projectId } : {}) } }, steps,
    log: [{ id: 'l0', t: t0, byUid: by, by: ten(by), type: 'create', text: 'Lập đơn' }, ...(xong ? [{ id: 'l1', t: t0 + 36e5, byUid: duyet, by: ten(duyet), type: 'approve', text: 'Duyệt đơn' }] : [])] };
  t.memberUids = taskMembers(t); return [id, t]; }
export function taoDuLieu({ quyMo = 'nho', hat = 2027 } = {}) {
  const Q = { nho: { ct: 6, viec: 36, chat: 4, tin: 12, tep: 18 }, A: { ct: 30, viec: 500, chat: 30, tin: 160, tep: 120 } }[quyMo] || quyMo, r = rnd(hat), D = new Map(), tep = [], set = (p, d) => D.set(p, d);
  const T0 = Date.parse('2027-01-02T01:00:00Z'), t = n => T0 + n * 36e5;
  for (const u of NHAN_SU) set('users/' + u.uid, { name: u.ten, email: u.email, profile: u.hoSo, active: true, dept: u.hoSo, ...(u.uid === 'u-qlct' ? { grants: { 'fin.actual.view': 'assigned' }, permAuditId: 'pa-qlct' } : {}) });
  set('perm_audit/pa-qlct', { by: 'u-bgd', target: 'u-qlct', grant: 'fin.actual.view', scope: 'assigned', at: t(0) });
  set('users/u-nghi', { name: 'Nhân viên đã nghỉ (THỬ)', email: 'danghi@arcotek.test', profile: 'tc', active: false, dept: 'tc' });
  set('system/tiet_kiem', { on: true }); set('system/bao_tri', { active: false }); set('templates/tpl-nghiem-thu', { name: 'Quy trình nghiệm thu PCCC', steps: ['Lập hồ sơ', 'Kiểm tra nội bộ', 'Trình thẩm định', 'Nghiệm thu'] });
  set('meta/costing', { method: 'avg', setBy: 'u-bgd', setAt: t(0), history: [{ at: t(0), by: 'u-bgd', from: 'last', to: 'avg' }] });
  // vật tư: items (SL, CHUNG) · item_costs (giá, RIÊNG kho.price) · catalog (ảnh chụp hiển thị, KHÔNG giá)
  const kho = Object.fromEntries(VAT_TU.map(([ma]) => [ma, { qty: 0, value: 0, last: 0 }]));
  VAT_TU.forEach(([ma, tn, dvt]) => set('items/' + ma, { code: ma, name: tn, spec: '', unit: dvt, group: 'PCCC', min: 5, qty: 0, createdAt: t(0), updatedAt: t(0) }));
  const ids = []; for (let i = 1; i <= Q.ct; i++) { const id = `ACT-2027-${String(i).padStart(3, '0')}`, loai = LOAI_CT[(i - 1) % LOAI_CT.length], dt = Math.round((150 + r() * 850) * 1e6); ids.push(id);
    set('projects/' + id, { code: id, name: `${loai} – Nhà máy THỬ ${i}`, client: `Công ty giả lập ${i}`, status: i % 7 === 0 ? 'done' : 'active', services: ['PCCC'], memberUids: ['u-qlct', 'u-tk', 'u-tc', 'u-hs'], team: { pm: 'u-qlct', lead: 'u-tc', co: ['u-tk', 'u-hs'] }, docs: [], createdAt: t(0), createdBy: 'u-bgd' });
    const pre = Math.round(dt / 1.08), pays = [{ name: 'Tạm ứng 30%', amount: Math.round(dt * 0.3), paid: true }, { name: 'Đợt 2 – 50%', amount: Math.round(dt * 0.5), paid: i % 2 === 0 }, { name: 'Quyết toán 20%', amount: dt - Math.round(dt * 0.3) - Math.round(dt * 0.5), paid: false }];
    set('project_fin/' + id, { contracts: [{ kind: 'Hợp đồng', no: `HĐ-${id}`, date: '2027-01-02', preTax: pre, total: dt, pays }, ...(i === 1 ? [{ kind: 'Phụ lục', no: `PL01-${id}`, date: '2027-01-09', preTax: 18518519, total: 20000000, pays: [] }] : [])], debt: pays.filter(x => !x.paid).reduce((s, x) => s + x.amount, 0), updatedBy: 'u-kt' });
    set('project_budget/' + id, { base: { vt: Math.round(dt * 0.5), nc: Math.round(dt * 0.22) }, amount: Math.round(dt * 0.72), lockedBy: 'u-bgd', locked: true });
    set(`project_budget/${id}/adjustments/adj1`, { amount: Math.round(dt * 0.03), reason: 'Bổ sung đầu phun khu kho', by: 'u-qlct', approvedBy: 'u-bgd', status: 'approved', at: t(5) });
    set('project_findocs/' + id, { docs: [] });
    set(`project_costs/${id}/entries/ck1`, { amount: Math.round(dt * 0.25), kind: 'cam-ket', by: 'u-kt', note: 'Cam kết hợp đồng thầu phụ' });
    set(`project_costs/${id}/entries/tt1`, { amount: Math.round(dt * 0.18), kind: 'thuc-te', by: 'u-kt', note: 'Chi phí nhân công tháng 1' }); }
  // công việc (giao việc + tiến độ + lịch sử) – cùng hàm với ứng dụng
  const BUOC = [['Khảo sát', 'u-tc'], ['Thiết kế', 'u-tk'], ['Trình thẩm định', 'u-hs'], ['Thi công', 'u-tc'], ['Nghiệm thu', 'u-hs']];
  for (let i = 1; i <= Q.viec; i++) { const p = ids[i % ids.length], nb = 2 + (i % 3), buoc = Array.from({ length: nb }, (_, k) => ({ name: BUOC[(i + k) % 5][0], ownerUid: BUOC[(i + k) % 5][1] }));
    const [id, x] = taoViec({ id: `viec-${i}`, projectId: p, project: `Công trình ${p}`, title: `${buoc[0].name} – ${p}`, assignerUid: 'u-qlct', assigneeUid: buoc[0].ownerUid, coUids: i % 4 ? [] : ['u-hs'], buoc, t0: t(24 * (i % 20)), xong: i % (nb + 1), i });
    set('tasks/' + id, x); }
  // đơn mua (form) + lũy kế theo dòng + phiếu nhận (giá chỉ trong dòng phiếu – Rules đọc kho.op / fin.actual.view) + phiếu kho (không giá) + sổ giá (riêng)
  let soPhieu = 0; for (let po = 1; po <= Math.max(3, Math.round(Q.ct / 2)); po++) { const poId = `PO${2027000 + po}`, p = ids[po % ids.length], site = po % 3 === 0, lines = [0, 1, 2].map(j => VAT_TU[(po * 3 + j) % VAT_TU.length]);
    const [, don] = taoDon({ id: poId, formType: 'mua', by: 'u-tc', duyet: 'u-bgd', total: lines.reduce((s, l) => s + 40 * l[3], 0), data: { nhanhang: site ? 'Giao thẳng công trình' : 'Nhập kho', items: lines.map(l => ({ ma: l[0], ten: l[1], sl: 40, gia: l[3] })) }, projectId: site ? p : null, t0: t(2), i: po });
    set('tasks/' + poId, don); lines.forEach((_, j) => set(`po_track/${poId}/lines/${j}`, { ord: 40, rcv: 0, extra: 0, last: '', at: t(3) }));
    for (let lan = 0; lan < 2; lan++) { const rid = `PN${poId}${lan + 1}`; soPhieu++; let tot = 0; const mvLines = [], led = [];
      lines.forEach(([ma, tn, dvt, gia], j) => { const q = lan === 0 ? 25 : 15 + (j === 1 ? -3 : 0) + (j === 2 ? 2 : 0); set(`receipts/${rid}/lines/${j}`, { qty: q, price: gia, at: t(4 + lan) });
        const tr = D.get(`po_track/${poId}/lines/${j}`); tr.rcv += q; tr.last = `${rid}_${j}`; if (j === 2 && lan === 1) { tr.extra = 2; set(`po_over/ov${poId}`, { poId, poCode: poId, line: 2, qty: 2, reason: 'Nhận vượt 2 đơn vị theo thực tế', status: 'approved', by: 'u-kho', aBy: 'u-bgd', at: t(5) }); }
        if (site) { tot += q * gia; set(`project_costs/${p}/entries/rcv_${rid}_${j}`, { amount: q * gia, kind: 'thuc-te', src: 'receipt' }); }
        else { const k = kho[ma]; k.qty += q; k.value += q * gia; k.last = gia; mvLines.push({ itemId: ma, name: tn, spec: '', unit: dvt, qty: q }); led.push({ itemId: ma, qIn: q, pIn: gia, vIn: q * gia, qOut: 0, pOut: 0, vOut: 0, qClose: k.qty, vClose: k.value, avgClose: k.value / k.qty }); } });
      set('receipts/' + rid, { poId, projectId: site ? p : null, mode: site ? 'site' : 'kho', nDone: 3, totDone: site ? tot : 0, status: 'xong', by: 'u-kho', lastLine: 2, ...(site ? {} : { stockMoveId: 'NK' + rid }) });
      if (!site) { set('stock_moves/NK' + rid, { type: 'in', code: 'NK' + rid, poId, rcvId: rid, createdAt: t(4 + lan), byUid: 'u-kho', by: ten('u-kho'), items: mvLines, itemIds: mvLines.map(x => x.itemId) });
        set('stock_move_costs/NK' + rid, { method: 'avg', lines: led, total: led.reduce((s, x) => s + x.vIn, 0), at: t(4 + lan), by: 'u-kho' }); } } }
  // xuất kho cho công trình (bình quân gia quyền) + hoàn trả 1 phần
  for (const [ma, k] of Object.entries(kho)) if (k.qty) { const x = Math.min(10, k.qty), avg = k.value / k.qty, v = Math.round(x * avg), tn = VAT_TU.find(y => y[0] === ma);
    set(`stock_moves/XK-${ma}`, { type: 'out', code: 'XK-' + ma, projectId: ids[0], createdAt: t(8), byUid: 'u-kho', by: ten('u-kho'), items: [{ itemId: ma, name: tn[1], spec: '', unit: tn[2], qty: x }], itemIds: [ma] });
    set(`stock_move_costs/XK-${ma}`, { method: 'avg', lines: [{ itemId: ma, qIn: 0, pIn: 0, vIn: 0, qOut: x, pOut: v / x, vOut: v, qClose: k.qty - x, vClose: k.value - v }], total: v, at: t(8), by: 'u-kho' });
    k.value -= v; k.qty -= x;
    if (ma === 'DB-KHOI') { const r = 2, vr = Math.round(r * (v / x));   // hoàn trả 2 đơn vị từ công trình về kho theo giá vốn đã xuất (GĐ 2.3.5.2: đối soát "giá trị vật tư hoàn trả")
      set(`stock_moves/HT-${ma}`, { type: 'return', code: 'HT-' + ma, projectId: ids[0], refMove: 'XK-' + ma, createdAt: t(8.5), byUid: 'u-kho', by: ten('u-kho'), items: [{ itemId: ma, name: tn[1], spec: '', unit: tn[2], qty: r }], itemIds: [ma] });
      k.qty += r; k.value += vr; set(`stock_move_costs/HT-${ma}`, { method: 'avg', lines: [{ itemId: ma, qIn: r, pIn: vr / r, vIn: vr, qOut: 0, pOut: 0, vOut: 0, qClose: k.qty, vClose: k.value }], total: vr, at: t(8.5), by: 'u-kho', loai: 'hoan-tra' }); } }
  for (const [ma, k] of Object.entries(kho)) { D.get('items/' + ma).qty = k.qty; set('item_costs/' + ma, { qty: k.qty, value: Math.round(k.value), avg: k.qty ? k.value / k.qty : 0, last: k.last || VAT_TU.find(y => y[0] === ma)[3], method: 'avg', updatedAt: t(8), by: 'u-kho' }); }
  const parts = {}; for (const [p, d] of D) if (p.startsWith('items/')) parts[p.slice(6)] = { code: d.code, name: d.name, spec: d.spec, unit: d.unit, group: d.group, qty: d.qty, min: d.min, updatedAt: d.updatedAt };
  set('catalog/vattu', { at: t(9), parts: 1, n: Object.keys(parts).length, ver: 1, by: 'script' }); set('catalog/vattu-1', { items: parts, at: t(9) });   // cùng dạng lam-moi-danh-muc.mjs (FIELDS, không giá)
  // đơn từ tài chính: tạm ứng → hoàn ứng → thanh toán phân bổ nhiều công trình → đảo bút toán
  const don = (id, o) => { const [k, v] = taoDon({ id, ...o, t0: t(10), i: soPhieu++ }); set('tasks/' + k, v); };
  don('TU001', { formType: 'tamung', by: 'u-tc', duyet: 'u-bgd', total: 20e6, projectId: ids[0], data: { lydo: 'Tạm ứng mua vật tư lẻ' } }); set('fin_tx/TU001', { kind: 'tam-ung', amount: 20e6, uid: 'u-tc', projectId: ids[0], approvedBy: 'u-bgd', src: 'TU001' });
  don('HU001', { formType: 'thanhtoan', by: 'u-tc', duyet: 'u-kt', total: 18.5e6, projectId: ids[0], data: { ref: 'TU001', loai: 'hoan-ung' } }); set('fin_tx/HU001', { kind: 'hoan-ung', amount: 18.5e6, uid: 'u-tc', ref: 'TU001', projectId: ids[0], src: 'HU001' });
  don('TT001', { formType: 'thanhtoan', by: 'u-kt', duyet: 'u-bgd', total: 45e6, data: { alloc: [{ projectId: ids[0], cat: 'vt', amount: 30e6, cum: 30e6 }, { projectId: ids[1], cat: 'nc', amount: 15e6, cum: 45e6 }] } });
  set('fin_tx/TT001', { kind: 'thanh-toan', amount: 45e6, alloc: [{ projectId: ids[0], amount: 30e6 }, { projectId: ids[1], amount: 15e6 }], approvedBy: 'u-bgd', src: 'TT001', projectId: ids[0] });
  set('fin_tx/TT002', { kind: 'thanh-toan', amount: 12e6, projectId: ids[2], src: 'TT002' }); set('fin_tx/TT002-DAO', { kind: 'dao-but-toan', amount: -12e6, reverse: 'TT002', projectId: ids[2], src: 'TT002-DAO' });
  don('NP001', { formType: 'nghiphep', by: 'u-tk', duyet: 'u-qlct', data: { tu: '2027-01-10', den: '2027-01-11' } });
  set('doc_links/L-001', { from: 'fin_tx/TT001', to: 'tasks/' + `PO${2027001}` });
  set('opening_balance/OB2027', { status: 'da-ky', amount: 125e6 }); for (const r0 of ['kho', 'ketoan', 'bgd']) set(`opening_balance/OB2027/sign/${r0}`, { by: { kho: 'u-kho', ketoan: 'u-kt', bgd: 'u-bgd' }[r0] });
  // trao đổi
  for (let c = 1; c <= Q.chat; c++) { set(`chats/grp_${c}`, { type: 'group', name: `Nhóm công trình ${ids[c % ids.length]}`, projectId: ids[c % ids.length], memberUids: ['u-qlct', 'u-tk', 'u-tc', 'u-kho'], createdBy: 'u-qlct', createdAt: t(1), lastAt: t(Q.tin) });
    for (let m = 1; m <= Q.tin; m++) set(`chats/grp_${c}/messages/m${m}`, { by: ['u-qlct', 'u-tk', 'u-tc'][m % 3], text: `Tin nhắn thử ${m}: kiểm tra tiến độ lắp đặt`, at: t(m), att: [] }); }
  // tệp đính kèm (DWG, DXF, PDF, DOCX, XLSX, ZIP, JPG, MP4 + 1 Google Sheet); hồ sơ HĐ / thanh toán → project_findocs; 1 tệp nhiều tham chiếu
  const LOAI = [['dwg', 'image/vnd.dwg', 60000], ['dxf', 'image/vnd.dxf', 20000], ['pdf', 'application/pdf', 30000], ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 15000],
    ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 12000], ['zip', 'application/zip', 40000], ['jpg', 'image/jpeg', 50000], ['mp4', 'video/mp4', 90000]];
  for (let i = 1; i <= Q.tep; i++) { const [duoi, mime, n] = LOAI[i % LOAI.length], p = ids[i % ids.length], loai = ['Ban-ve-sprinkler', 'Ban-ve-bao-chay', 'Ho-so-nghiem-thu', 'Hop-dong', 'Du-toan', 'Ho-so-thanh-toan', 'Anh-thi-cong', 'Video-cong-trinh'][i % 8];
    const tenTep = `${loai}-${p}-${i}.${duoi}`, noiDung = Buffer.from(Array.from({ length: n }, (_, k) => (k * 31 + i * 7) & 255)), tc = [];
    const folder = loai === 'Hop-dong' ? DOCF[0] : loai === 'Ho-so-thanh-toan' ? DOCF[9] : loai.startsWith('Ban-ve') ? DOCF[3] : loai === 'Ho-so-nghiem-thu' ? DOCF[7] : DOCF[5];
    if (FIN_DOC_FOLDERS.includes(folder)) tc.push(['project_findocs/' + p, 'docs']);
    else if (i % 3 === 0) tc.push(['tasks/viec-' + (i % Q.viec || 1), 'files']); else if (i % 3 === 1) tc.push(['projects/' + p, 'docs']); else tc.push([`receipts/${[...D.keys()].find(k => /^receipts\/[^/]+$/.test(k)).split('/')[1]}`, 'files']);
    if (i === 6) tc.push(['chats/grp_1/messages/m1', 'att']);
    tep.push({ i, ten: tenTep, mime, noiDung, thuMuc: p, folder, thamChieu: tc }); }
  tep.push({ i: 0, ten: 'Bang-theo-doi-tien-do', mime: 'application/vnd.google-apps.spreadsheet', noiDung: 'Hạng mục,Tiến độ\nSprinkler,80%', thuMuc: ids[0], folder: DOCF[5], thamChieu: [['projects/' + ids[0], 'docs']], googleDoc: true });
  // cha ảo: chứng từ dưới dòng phiếu đã xóa
  set(`receipts/PNPO${2027001}1/lines/da-xoa/evidence/hd-001`, { note: 'Hóa đơn giấy đã scan – dòng phiếu đã xóa', by: 'u-kho' });
  const roRi = [...D].flatMap(([p, d]) => finLeaks(p, d).map(k => p + '#' + k)); if (roRi.length) throw Error('DỮ LIỆU THỬ VI PHẠM P0 (tiền trong tài liệu chung): ' + roRi.slice(0, 5).join(', '));
  return { docs: D, nhanSu: NHAN_SU, tep, soPhieu, duAn: ids }; }
/** Gắn tệp (sau khi tải lên Drive và có id) vào tài liệu dưới dạng {id,name,size,mime,url,folder}. Tạo project_findocs nếu cần. */
export function ganTep(D, tep) { for (const f of tep) for (const [path, truong] of f.thamChieu) { if (!D.has(path) && path.startsWith('project_findocs/')) D.set(path, { docs: [] }); const d = D.get(path); if (!d) continue;
  const o = { id: f.id, name: f.ten, size: f.googleDoc ? 0 : f.noiDung.length, mime: f.mime, url: `https://drive.google.com/file/d/${f.id}/view`, ...(truong === 'docs' ? { folder: f.folder, by: 'Dữ liệu thử', at: 0, ver: 1 } : {}) };
  d[truong] = [...(d[truong] || []), o]; } }
/** Chỉ tiêu đối chiếu nghiệp vụ (kho, giá vốn, tài chính, lợi nhuận, tệp). */
export function chiTieu(S) { const sum = (re, f) => [...S.entries()].filter(([p]) => re.test(p)).reduce((s, [, d]) => s + (+f(d) || 0), 0);
  const hd = sum(/^project_fin\/[^/]+$/, d => (d.contracts || []).reduce((s, c) => s + (+c.total || 0), 0)), tt = sum(/^project_costs\/[^/]+\/entries\//, d => d.kind === 'thuc-te' ? d.amount : 0);
  return { taiLieu: S.size, soLuongVatTu: sum(/^items\/[^/]+$/, d => d.qty), giaTriTonKho: sum(/^item_costs\/[^/]+$/, d => d.value), giaNhapGanNhat: sum(/^item_costs\/[^/]+$/, d => d.last),
    giaVonXuat: sum(/^stock_move_costs\/[^/]+$/, d => (d.lines || []).reduce((s, l) => s + (+l.vOut || 0), 0)), giaTriNhap: sum(/^stock_move_costs\/[^/]+$/, d => (d.lines || []).reduce((s, l) => s + (+l.vIn || 0), 0)),
    giaTriHopDong: hd, duToan: sum(/^project_budget\/[^/]+$/, d => d.amount) + sum(/^project_budget\/[^/]+\/adjustments\//, d => d.amount),
    camKet: sum(/^project_costs\/[^/]+\/entries\//, d => d.kind === 'cam-ket' ? d.amount : 0), thucTe: tt, loiNhuanGop: hd - tt,
    daThanhToan: sum(/^fin_tx\//, d => ['thanh-toan', 'dao-but-toan'].includes(d.kind) ? d.amount : 0), congNo: sum(/^project_fin\//, d => d.debt), tamUng: sum(/^fin_tx\//, d => d.kind === 'tam-ung' ? d.amount : 0),
    hoanUng: sum(/^fin_tx\//, d => d.kind === 'hoan-ung' ? d.amount : 0), soDonDuyet: [...S.entries()].filter(([p, d]) => /^tasks\//.test(p) && d.kind === 'form' && d.completedAt).length,
    soBuocTienDo: sum(/^tasks\//, d => (d.log || []).length), soTepThamChieu: new Set([...S.values()].flatMap(d => ['files', 'docs', 'att'].flatMap(k => Array.isArray(d && d[k]) ? d[k].map(x => x.id) : []))).size }; }
/** GĐ 2.3.5.3 – HOÀN THIỆN SEED giống đúng seed thật (staging-235/seed-staging.mjs, full-dr-emulator.mjs): cổng theo dõi system/theo_doi
 *  (batBuoc = true, tuLuc = giờ máy chủ) + _u = giờ máy chủ trên MỌI tài liệu. U = hàm trả serverTimestamp() của SDK đang dùng (Admin hoặc máy khách).
 *  Bộ thử Rules (rules.taichinh.test.mjs) dùng CÙNG hàm này để dữ liệu thử không lệch seed (QA 2.3.5.2: TCH-R/DC-R/DC-T dừng vì thiếu theo_doi). */
export function hoanThienSeed(D, U) { const M = new Map([['system/theo_doi', { batBuoc: true, tuLuc: U(), _u: U() }]]);
  for (const [p, d] of D) if (p !== 'system/theo_doi') M.set(p, { ...d, _u: U() }); return M; }
