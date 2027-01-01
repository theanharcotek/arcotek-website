// GĐ 2.3.5.3 – QUYỀN TÀI CHÍNH TRÊN TÌM KIẾM, DASHBOARD VÀ XUẤT DỮ LIỆU theo 8 vai trò (TRƯỚC và SAU phục hồi).
// Truy vấn = ĐÚNG các truy vấn giao diện phát ra (app.js: serverSearch, serverCounts, xuất CSV) + truy vấn "vượt quyền" có kỳ vọng XÁC ĐỊNH từ Rules taskRead:
//   S1  tìm kiếm việc của tôi (memberUids array-contains uid, orderBy code)          → mọi vai trò đang hoạt động: CHO PHÉP
//   S3  tìm đơn tài chính (kind == form, formType in FIN)                            → cho phép ⇔ form.viewFin ∨ form.viewAll
//   S4  tìm đơn công tác có chi phí (kind == form, formType == congtac, hasCost)      → cho phép ⇔ form.viewFin ∨ form.viewAll
//   S5  tìm đơn mua / vật tư (formType in [mua, vattu])                               → cho phép ⇔ kho.op ∨ (form.viewAll ∧ task.view ∈ {true,'all'})
//   S6  tìm toàn bộ (không lọc)                                                        → cho phép ⇔ form.viewAll ∧ task.view ∈ {true,'all'}
//   D1  Dashboard: đếm việc đang mở của tôi (count, memberUids)                       → CHO PHÉP
//   D2  Dashboard: đếm toàn công ty (count, không lọc)                                 → như S6
//   X1  xuất thanh toán / tạm ứng của công trình (fin_tx where projectId == pid)      → cho phép ⇔ capCheck(fin.debt.view, công trình)
//   X2  xuất báo cáo công việc (tasks memberUids – dữ liệu CSV báo cáo)                → CHO PHÉP, 0 đơn tài chính ngoài quyền
// Mỗi kết quả ĐỌC ĐƯỢC: 0 trường tài chính sai chỗ (finLeaks) VÀ 0 đơn tài chính của người khác khi không có quyền xem đơn tài chính.
import { capCheck, capValue, finLeaks, isFinForm, FIN_FORM_TYPES } from '../../../security/model/perm-model.js';
import { VAI_TRO } from './ma-tran-tai-chinh.mjs';
const co = (u, k) => [true, 'all'].includes(capValue(u, k));
export function truyVan(uid, u, P, pid) { const tatCa = co(u, 'form.viewAll') && co(u, 'task.view'), finF = co(u, 'form.viewFin') || co(u, 'form.viewAll');
  return [
    { ma: 'S1', ten: 'tìm kiếm – việc của tôi theo mã', col: 'tasks', w: [['memberUids', 'array-contains', uid]], ob: 'code', loai: 'list', choPhep: true },
    { ma: 'S3', ten: 'tìm kiếm – đơn tài chính', col: 'tasks', w: [['kind', '==', 'form'], ['formType', 'in', FIN_FORM_TYPES]], ob: 'code', loai: 'list', choPhep: finF },
    { ma: 'S4', ten: 'tìm kiếm – đơn công tác có chi phí', col: 'tasks', w: [['kind', '==', 'form'], ['formType', '==', 'congtac'], ['hasCost', '==', true]], ob: 'code', loai: 'list', choPhep: finF },
    { ma: 'S5', ten: 'tìm kiếm – đơn mua / vật tư', col: 'tasks', w: [['formType', 'in', ['mua', 'vattu']]], ob: 'code', loai: 'list', choPhep: co(u, 'kho.op') || tatCa },
    { ma: 'S6', ten: 'tìm kiếm – toàn bộ (không lọc)', col: 'tasks', w: [], ob: 'code', loai: 'list', choPhep: tatCa },
    { ma: 'D1', ten: 'Dashboard – đếm việc đang mở của tôi', col: 'tasks', w: [['memberUids', 'array-contains', uid], ['completedAt', '==', null]], loai: 'count', choPhep: true },
    { ma: 'D2', ten: 'Dashboard – đếm toàn công ty', col: 'tasks', w: [], loai: 'count', choPhep: tatCa },
    { ma: 'X1', ten: 'xuất – thanh toán / tạm ứng công trình (fin_tx)', col: 'fin_tx', w: [['projectId', '==', pid]], loai: 'list', choPhep: capCheck({ uid, ...u }, 'fin.debt.view', P, uid) },
    { ma: 'X2', ten: 'xuất – báo cáo công việc (CSV)', col: 'tasks', w: [['memberUids', 'array-contains', uid]], loai: 'list', choPhep: true },
  ]; }
/** Đơn tài chính mà uid KHÔNG được thấy (không là thành viên, không quyền xem đơn tài chính; thủ kho chỉ thấy đơn mua / vật tư). */
export function donNgoaiQuyen(uid, u, d) { if (!isFinForm(d) || (d.memberUids || []).includes(uid)) return false;
  if (co(u, 'form.viewFin') || co(u, 'form.viewAll')) return false; if (co(u, 'kho.op') && ['mua', 'vattu'].includes(d.formType)) return false; return true; }
/** Emulator: q(uid, spec) → { so } (count) | [{path, data}] (list) | throw. */
export async function kiemTimKiem(q, users, projects, pid) { const kq = [];
  for (const uid of VAI_TRO) { const u = users[uid]; if (!u) continue; const P = projects[pid];
    for (const s of truyVan(uid, u, P, pid)) { let duoc, docs = [], so = null, loi = null;
      try { const r = await q(uid, s); if (s.loai === 'count') so = r.so; else docs = r; duoc = true; } catch (e) { duoc = false; loi = e.code || e.message; }
      const roRi = docs.flatMap(x => finLeaks(x.path, x.data).map(f => x.path + '#' + f)), ngoai = docs.filter(x => donNgoaiQuyen(uid, u, x.data)).map(x => x.path);
      const vuot1000 = /maximum of 1000 expressions/.test(String(loi || ''));
      kq.push({ uid, hoSo: u.profile, ma: s.ma, ten: s.ten, kyVong: s.choPhep ? 'CHO PHÉP' : 'TỪ CHỐI', thucTe: duoc ? (s.loai === 'count' ? `đếm ${so}` : `đọc ${docs.length}`) : 'từ chối ' + loi,
        roRi, ngoai, vuot1000, dat: duoc === s.choPhep && !roRi.length && !ngoai.length && !vuot1000 && (duoc || loi === 'permission-denied') }); } }
  return kq; }
// ===== MÔ PHỎNG (không Rules): kiểm kỳ vọng NHẤT QUÁN với dữ liệu thử – mọi truy vấn CHO PHÉP chỉ trả tài liệu đọc được theo mô hình taskRead,
// mọi truy vấn TỪ CHỐI có một tài liệu GIẢ ĐỊNH khớp bộ lọc mà vai trò KHÔNG đọc được (đúng cách Rules chứng minh truy vấn). KHÔNG thay Emulator.
export function taskReadMoHinh(uid, u, t, projects) { const c = k => co(u, k), k0 = t.kind || '', ft = t.formType || '';
  return (c('form.viewAll') && (c('task.view') || k0 === 'form')) || (t.memberUids || []).includes(uid) || (c('form.viewFin') && k0 === 'form' && FIN_FORM_TYPES.includes(ft))
    || (c('form.viewFin') && k0 === 'form' && ft === 'congtac' && t.hasCost === true) || (k0 !== 'form' && t.projectId != null && projects[t.projectId] && capCheck({ uid, ...u }, 'task.view', projects[t.projectId], uid))
    || (c('kho.op') && ['mua', 'vattu'].includes(ft)); }
const khop = (d, w) => w.every(([f, op, v]) => op === '==' ? (d[f] ?? null) === v : op === 'in' ? v.includes(d[f]) : op === 'array-contains' ? (d[f] || []).includes(v) : false);
export function kiemTimKiemMoHinh(D, users, projects, pid) { const kq = [];
  for (const uid of VAI_TRO) { const u = users[uid]; if (!u) continue;
    for (const s of truyVan(uid, u, projects[pid], pid)) { const ds = [...D].filter(([p]) => p.split('/').length === 2 && p.startsWith(s.col + '/')).filter(([, d]) => khop(d, s.w));
      const doc = s.col === 'tasks' ? ds.filter(([, d]) => taskReadMoHinh(uid, u, d, projects)) : ds.filter(([, d]) => d.projectId != null && projects[d.projectId] && capCheck({ uid, ...u }, 'fin.debt.view', projects[d.projectId], uid));
      const khongDoc = ds.length - doc.length, roRi = doc.flatMap(([p, d]) => finLeaks(p, d)), ngoai = doc.filter(([, d]) => donNgoaiQuyen(uid, u, d)).map(([p]) => p);
      // tài liệu GIẢ ĐỊNH xấu nhất khớp bộ lọc (Rules chứng minh trên RÀNG BUỘC truy vấn, không trên dữ liệu): chỉ mang các trường bộ lọc cố định, không thành viên, không công trình
      let gias = [{}]; for (const [f, op, v] of s.w) gias = gias.flatMap(g => (op === 'in' ? v : [op === 'array-contains' ? [v] : v]).map(x => ({ ...g, [f]: x })));   // mọi giá trị của 'in'
      const docG = g => s.col === 'tasks' ? taskReadMoHinh(uid, u, g, projects) : g.projectId != null && !!projects[g.projectId] && capCheck({ uid, ...u }, 'fin.debt.view', projects[g.projectId], uid);
      const docGia = gias.every(docG);
      const dat = s.choPhep ? khongDoc === 0 && !roRi.length && !ngoai.length && docGia : !docGia;
      kq.push({ uid, ma: s.ma, kyVong: s.choPhep ? 'CHO PHÉP' : 'TỪ CHỐI', khop: ds.length, docDuoc: doc.length, giaDinhDoc: !!docGia, roRi, ngoai, dat }); } }
  return kq; }
