// DỮ LIỆU NGHIỆP VỤ GIẢ THEO LĨNH VỰC ARCOTEK (PCCC) – GĐ 2.3.5. Dùng cho diễn tập mất toàn bộ hệ thống và seed Staging. KHÔNG có thông tin khách hàng thật.
// taoDuLieu({ quyMo }) → { docs: Map(path → data), nhanSu: [...], tep: [{ id, ten, mime, noiDung, thuMuc, thamChieu }], chiTieu }
// Liên kết đầy đủ: công trình ↔ nhân viên ↔ công việc (nhiều bước) ↔ dự toán / điều chỉnh ↔ mua hàng (PO) ↔ phiếu nhập (dòng, lũy kế) ↔ xuất kho ↔ tạm ứng / hoàn ứng /
// thanh toán (bút toán fin_tx) ↔ công nợ ↔ chứng từ (doc_links) ↔ tệp đính kèm (Drive) ↔ tin nhắn ↔ nhật ký quyền. Nhất quán với doi-soat-lib (B-01..B-08).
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
const rnd = seed => () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
export function taoDuLieu({ quyMo = 'nho', hat = 2027 } = {}) {
  const Q = { nho: { ct: 6, viec: 36, chat: 4, tin: 12, tep: 18 }, A: { ct: 30, viec: 500, chat: 30, tin: 160, tep: 120 } }[quyMo] || quyMo, r = rnd(hat), D = new Map(), tep = [], set = (p, d) => D.set(p, d);
  const T0 = Date.parse('2027-01-02T01:00:00Z'), t = n => T0 + n * 36e5;
  for (const u of NHAN_SU) { set('users/' + u.uid, { name: u.ten, email: u.email, profile: u.hoSo, active: true, dept: u.hoSo, ...(u.uid === 'u-qlct' ? { grants: { 'fin.actual.view': 'assigned' }, permAuditId: 'pa-qlct' } : {}) }); }
  set('perm_audit/pa-qlct', { by: 'u-bgd', target: 'u-qlct', grant: 'fin.actual.view', scope: 'assigned', at: t(0) });
  set('users/u-nghi', { name: 'Nhân viên đã nghỉ (THỬ)', email: 'danghi@arcotek.test', profile: 'tc', active: false, dept: 'tc' });
  set('system/tiet_kiem', { on: true }); set('system/bao_tri', { active: false }); set('templates/tpl-nghiem-thu', { name: 'Quy trình nghiệm thu PCCC', steps: ['Lập hồ sơ', 'Kiểm tra nội bộ', 'Trình thẩm định', 'Nghiệm thu'] });
  VAT_TU.forEach(([ma, ten, dvt, gia]) => { set('catalog/' + ma, { code: ma, name: ten, unit: dvt, price: gia }); set('items/' + ma, { code: ma, name: ten, unit: dvt, qty: 0, avg: 0, value: 0 }); });
  const kho = Object.fromEntries(VAT_TU.map(([ma]) => [ma, { qty: 0, value: 0 }]));
  const thuMuc = { goc: 'ARCOTEK-THU-NGHIEM' };
  for (let i = 1; i <= Q.ct; i++) { const id = `ACT-2027-${String(i).padStart(3, '0')}`, loai = LOAI_CT[(i - 1) % LOAI_CT.length], dt = Math.round((150 + r() * 850) * 1e6);
    set('projects/' + id, { name: `${loai} – Nhà máy THỬ ${i}`, client: `Công ty giả lập ${i}`, status: i % 7 === 0 ? 'done' : 'active', memberUids: ['u-qlct', 'u-tk', 'u-tc', 'u-hs'], team: { pm: 'u-qlct', lead: 'u-tc' }, contract: dt, docs: [] });
    set('project_budget/' + id, { amount: Math.round(dt * 0.72), lockedBy: 'u-bgd', locked: true }); set(`project_budget/${id}/adjustments/adj1`, { amount: Math.round(dt * 0.03), reason: 'Bổ sung đầu phun khu kho', approvedBy: 'u-bgd' });
    set(`project_costs/${id}/entries/ck1`, { amount: Math.round(dt * 0.25), kind: 'cam-ket', by: 'u-kt' });
    set(`project_costs/${id}/entries/tt1`, { amount: Math.round(dt * 0.18), kind: 'thuc-te', by: 'u-kt' });
    set('project_fin/' + id, { debt: Math.round(dt * 0.2), paid: Math.round(dt * 0.3), updatedBy: 'u-kt' }); }
  const ids = [...D.keys()].filter(k => /^projects\//.test(k)).map(k => k.split('/')[1]);
  for (let i = 1; i <= Q.viec; i++) { const p = ids[i % ids.length], buoc = ['Khảo sát', 'Thiết kế', 'Trình thẩm định', 'Thi công', 'Nghiệm thu'];
    set(`tasks/viec-${i}`, { title: `${buoc[i % 5]} – ${p}`, projectId: p, assignees: [['u-tk', 'u-tc', 'u-hs'][i % 3]], by: 'u-qlct', status: i % 4 === 0 ? 'done' : 'doing', prio: i % 3,
      steps: [{ name: 'Thực hiện', doneBy: i % 4 === 0 ? 'u-tk' : null }, { name: 'Duyệt', approver: 'u-qlct' }], due: t(24 * (i % 30)), gantt: { s: i % 20, d: 1 + (i % 5) }, files: [] }); }
  // mua hàng + nhập kho (phiếu theo PO, lũy kế) + xuất kho
  let soPhieu = 0; for (let po = 1; po <= Math.max(3, Math.round(Q.ct / 2)); po++) { const poId = `PO-2027-${String(po).padStart(3, '0')}`, p = ids[po % ids.length], lines = [0, 1, 2].map(j => VAT_TU[(po * 3 + j) % VAT_TU.length]);
    set('po_track/' + poId, { supplier: `Nhà cung cấp THỬ ${po}`, projectId: p, approvedBy: 'u-bgd' });
    lines.forEach(([ma, , , gia], j) => set(`po_track/${poId}/lines/${j}`, { item: ma, qty: 40, price: gia, rcv: 0 }));
    for (let lan = 0; lan < 2; lan++) { const rid = `PN-${poId}-${lan + 1}`, site = po % 3 === 0; soPhieu++; let tot = 0;
      lines.forEach(([ma, , , gia], j) => { const q = lan === 0 ? 25 : 15 + (j === 1 ? -3 : 0) + (j === 2 ? 2 : 0); set(`receipts/${rid}/lines/${j}`, { item: ma, qty: q, price: gia });
        const tr = D.get(`po_track/${poId}/lines/${j}`); tr.rcv += q; if (site) { tot += q * gia; set(`project_costs/${p}/entries/rcv_${rid}_${j}`, { amount: q * gia, kind: 'thuc-te', src: 'receipt' }); }
        else { kho[ma].qty += q; kho[ma].value += q * gia; set(`stock_moves/${rid}-${j}`, { item: ma, qty: q, amount: q * gia, type: 'nhap', receipt: rid }); } });
      set('receipts/' + rid, { poId, projectId: p, mode: site ? 'site' : 'kho', nDone: 3, totDone: site ? tot : 0, status: 'posted', by: 'u-kho', files: [] }); } }
  for (const [ma, k] of Object.entries(kho)) if (k.qty) { const x = Math.min(10, k.qty), avg = k.value / k.qty; set(`stock_moves/XK-${ma}`, { item: ma, qty: -x, amount: -Math.round(x * avg), type: 'xuat', projectId: ids[0] }); k.value -= Math.round(x * avg); k.qty -= x; }
  for (const [ma, k] of Object.entries(kho)) D.set('items/' + ma, { ...D.get('items/' + ma), qty: k.qty, value: k.value, avg: k.qty ? Math.round(k.value / k.qty) : 0 });
  // tạm ứng / hoàn ứng / thanh toán + phân bổ nhiều công trình + đảo bút toán
  set('fin_tx/TU-001', { kind: 'tam-ung', amount: 20e6, uid: 'u-tc', projectId: ids[0], approvedBy: 'u-bgd' }); set('fin_tx/HU-001', { kind: 'hoan-ung', amount: 18.5e6, uid: 'u-tc', ref: 'TU-001', projectId: ids[0] });
  set('fin_tx/TT-001', { kind: 'thanh-toan', amount: 45e6, alloc: [{ projectId: ids[0], amount: 30e6 }, { projectId: ids[1], amount: 15e6 }], approvedBy: 'u-bgd' });
  set('fin_tx/TT-002', { kind: 'thanh-toan', amount: 12e6, projectId: ids[2] }); set('fin_tx/TT-002-DAO', { kind: 'dao-but-toan', amount: -12e6, reverse: 'TT-002', projectId: ids[2] });
  set('doc_links/L-001', { from: 'fin_tx/TT-001', to: 'po_track/PO-2027-001' });
  set('opening_balance/OB-2027', { status: 'da-ky', amount: 125e6 }); for (const r0 of ['kho', 'ketoan', 'bgd']) set(`opening_balance/OB-2027/sign/${r0}`, { by: { kho: 'u-kho', ketoan: 'u-kt', bgd: 'u-bgd' }[r0] });
  // trao đổi
  for (let c = 1; c <= Q.chat; c++) { set(`chats/nhom-${c}`, { title: `Nhóm công trình ${ids[c % ids.length]}`, members: ['u-qlct', 'u-tk', 'u-tc', 'u-kho'] });
    for (let m = 1; m <= Q.tin; m++) set(`chats/nhom-${c}/messages/m${m}`, { by: ['u-qlct', 'u-tk', 'u-tc'][m % 3], text: `Tin nhắn thử ${m}: kiểm tra tiến độ lắp đặt`, at: t(m), att: [] }); }
  // tệp đính kèm: DWG / DXF / PDF / DOCX / XLSX / ZIP / ảnh / video ngắn + 1 Google Sheet; một tệp được NHIỀU đối tượng tham chiếu
  const LOAI = [['dwg', 'image/vnd.dwg', 60000], ['dxf', 'image/vnd.dxf', 20000], ['pdf', 'application/pdf', 30000], ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 15000],
    ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 12000], ['zip', 'application/zip', 40000], ['jpg', 'image/jpeg', 50000], ['mp4', 'video/mp4', 90000]];
  for (let i = 1; i <= Q.tep; i++) { const [duoi, mime, n] = LOAI[i % LOAI.length], p = ids[i % ids.length], ten = `${['Ban-ve-sprinkler', 'Ban-ve-bao-chay', 'Ho-so-nghiem-thu', 'Hop-dong', 'Du-toan', 'Ho-so-thanh-toan', 'Anh-thi-cong', 'Video-cong-trinh'][i % 8]}-${p}-${i}.${duoi}`;
    const noiDung = Buffer.from(Array.from({ length: n }, (_, k) => (k * 31 + i * 7) & 255)); const tc = [];
    if (i % 3 === 0) tc.push(['tasks/viec-' + (i % Q.viec || 1), 'files']); else if (i % 3 === 1) tc.push(['projects/' + p, 'docs']); else tc.push([`receipts/${[...D.keys()].find(k => /^receipts\/[^/]+$/.test(k)).split('/')[1]}`, 'files']);
    if (i === 5) tc.push(['chats/nhom-1/messages/m1', 'att']);   // nhiều tham chiếu
    tep.push({ i, ten, mime, noiDung, thuMuc: p, thamChieu: tc }); }
  tep.push({ i: 0, ten: 'Bang-theo-doi-tien-do', mime: 'application/vnd.google-apps.spreadsheet', noiDung: 'Hạng mục,Tiến độ\nSprinkler,80%', thuMuc: ids[0], thamChieu: [['projects/' + ids[0], 'docs']], googleDoc: true });
  // cha ảo: chứng từ dưới dòng phiếu đã xóa (phải được khôi phục dù không có tài liệu cha)
  set(`receipts/PN-PO-2027-001-1/lines/da-xoa/evidence/hd-001`, { note: 'Hóa đơn giấy đã scan – dòng phiếu đã xóa', by: 'u-kho' });
  return { docs: D, nhanSu: NHAN_SU, tep, thuMuc, soPhieu }; }
/** Gắn tệp (sau khi đã tải lên Drive và có id) vào tài liệu Firestore dưới dạng {id,name,size,mime,url}. */
export function ganTep(D, tep) { for (const f of tep) for (const [path, truong] of f.thamChieu) { const d = D.get(path); if (!d) continue; const o = { id: f.id, name: f.ten, size: f.googleDoc ? 0 : f.noiDung.length, mime: f.mime, url: `https://drive.google.com/file/d/${f.id}/view` };
  d[truong] = [...(d[truong] || []), o]; } }
/** Chỉ tiêu đối chiếu nghiệp vụ (tổng kho, tài chính, tệp). */
export function chiTieu(S) { const sum = (re, f) => [...S.entries()].filter(([p]) => re.test(p)).reduce((s, [, d]) => s + (+f(d) || 0), 0);
  return { taiLieu: S.size, soLuongVatTu: sum(/^items\/[^/]+$/, d => d.qty), giaTriTonKho: sum(/^items\/[^/]+$/, d => d.value), duToan: sum(/^project_budget\/[^/]+$/, d => d.amount) + sum(/^project_budget\/[^/]+\/adjustments\//, d => d.amount),
    camKet: sum(/^project_costs\/[^/]+\/entries\//, d => d.kind === 'cam-ket' ? d.amount : 0), thucTe: sum(/^project_costs\/[^/]+\/entries\//, d => d.kind === 'thuc-te' ? d.amount : 0),
    daThanhToan: sum(/^fin_tx\//, d => ['thanh-toan', 'dao-but-toan'].includes(d.kind) ? d.amount : 0), congNo: sum(/^project_fin\//, d => d.debt), tamUng: sum(/^fin_tx\//, d => d.kind === 'tam-ung' ? d.amount : 0),
    hoanUng: sum(/^fin_tx\//, d => d.kind === 'hoan-ung' ? d.amount : 0), soTepThamChieu: new Set([...S.values()].flatMap(d => ['files', 'docs', 'att'].flatMap(k => Array.isArray(d && d[k]) ? d[k].map(x => x.id) : []))).size }; }
