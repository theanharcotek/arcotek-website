// MA TRẬN QUYỀN TÀI CHÍNH 8 VAI TRÒ (P0 GĐ 2.3.5.1) – đọc TRỰC TIẾP, DANH SÁCH và dữ liệu dùng cho XUẤT BÁO CÁO (Kho CSV: items + item_costs; ngân sách CSV: project_budget + project_costs).
// Kỳ vọng tính từ perm-model.js (capCheck – cùng nguồn sinh Rules). Hai cách chạy:
//   • Emulator (Rules thật, SDK máy khách): truyền docFn(uid) trả { get(path), list(col, where?) } dùng firebase/firestore – kết quả "PASS EMULATOR"
//   • Mô hình (không Rules): kiemMaTranMoHinh(docsMap) – chỉ chứng minh kỳ vọng nhất quán + dữ liệu sạch – "PASS MÔ PHỎNG", KHÔNG thay Emulator.
// Với MỖI tài liệu đọc được: 0 trường tài chính sai chỗ (finLeaks). Người đúng quyền: tài liệu tài chính đọc được và CÓ số liệu. Người không quyền: bị từ chối tài chính, VẪN đọc được thông tin chung.
import { capCheck, finLeaks } from '../../../security/model/perm-model.js';
export const VAI_TRO = ['u-bgd', 'u-qlct', 'u-kt', 'u-kho', 'u-tk', 'u-tc', 'u-hs', 'u-sys'];
/** Danh sách phép kiểm cho một người dùng. user = users/{uid} (có profile, grants, active); P = projects/{pid} (có memberUids, team). */
export function phepKiem(uid, user, P, pid, { rcvKho, rcvSite, siteP, itemId, moveId }) {
  const c = (k, proj = P) => capCheck({ uid, ...user }, k, proj, uid), chung = (ten, path, kieu = 'get', extra = {}) => ({ ten, path, kieu, choPhep: true, chung: true, ...extra });
  const L = [
    // thông tin CHUNG – mọi vai trò đang hoạt động phải đọc được, và dữ liệu phải sạch
    { ten: 'công trình (đọc trực tiếp)', path: 'projects/' + pid, kieu: 'get', choPhep: c('proj.view'), chung: true },
    { ten: 'công trình (danh sách theo thành viên)', path: 'projects', kieu: 'list', where: ['memberUids', 'array-contains', uid], choPhep: true, chung: true },
    chung('vật tư (danh sách – Kho / xuất CSV)', 'items', 'list'), chung('vật tư (đọc trực tiếp)', 'items/' + itemId),
    chung('ảnh chụp danh mục', 'catalog/vattu-1'), chung('phiếu kho (danh sách)', 'stock_moves', 'list'), chung('lũy kế đơn mua (dòng)', 'po_track/PO2027001/lines/0'),
    { ten: 'việc của tôi (danh sách)', path: 'tasks', kieu: 'list', where: ['memberUids', 'array-contains', uid], choPhep: true, chung: true },
    // TÀI CHÍNH – theo đúng quyền
    { ten: 'giá trị HĐ / thanh toán (project_fin)', path: 'project_fin/' + pid, kieu: 'get', choPhep: c('fin.contract.view') || c('fin.debt.view'), canCo: 'contracts' },
    { ten: 'dự toán (project_budget)', path: 'project_budget/' + pid, kieu: 'get', choPhep: c('fin.estimate.view'), canCo: 'amount' },
    { ten: 'chi phí (project_costs – xuất CSV ngân sách)', path: `project_costs/${pid}/entries`, kieu: 'list', choPhep: c('fin.actual.view') },
    { ten: 'hồ sơ HĐ / thanh toán (project_findocs)', path: 'project_findocs/' + pid, kieu: 'get', choPhep: c('fin.docs.view'), canCo: 'docs' },
    { ten: 'giá nhập / bình quân / giá trị tồn (item_costs – đọc)', path: 'item_costs/' + itemId, kieu: 'get', choPhep: c('kho.price'), canCo: 'value' },
    { ten: 'giá vật tư (item_costs – danh sách / xuất CSV)', path: 'item_costs', kieu: 'list', choPhep: c('kho.price') },
    { ten: 'sổ giá phiếu kho (stock_move_costs)', path: 'stock_move_costs/' + moveId, kieu: 'get', choPhep: c('kho.price'), canCo: 'lines' },
    { ten: 'cấu hình giá vốn (meta/costing)', path: 'meta/costing', kieu: 'get', choPhep: c('kho.price') },
    { ten: 'dòng phiếu nhận KHO (có đơn giá)', path: `receipts/${rcvKho}/lines/0`, kieu: 'get', choPhep: c('kho.op') || c('kho.price') },
    { ten: 'dòng phiếu nhận GIAO THẲNG (có đơn giá)', path: `receipts/${rcvSite}/lines/0`, kieu: 'get', choPhep: c('fin.actual.view', siteP) },
  ];
  return L; }
/** Chạy trên Emulator: api(uid) → { get(path) → data|throw, list(col, where) → [{path,data}]|throw }. */
export async function kiemMaTran(api, users, projects, ctx) { const kq = [];
  for (const uid of VAI_TRO) { const u = users[uid]; if (!u) continue; const pid = ctx.pid, P = projects[pid];
    for (const k of phepKiem(uid, u, P, pid, ctx)) { let duoc, docs = [], loi = null;
      try { if (k.kieu === 'get') { const d = await api(uid).get(k.path); docs = d === null ? [] : [{ path: k.path, data: d }]; } else docs = await api(uid).list(k.path, k.where); duoc = true; }
      catch (e) { duoc = false; loi = e.code || e.message; }
      const roRi = docs.flatMap(x => finLeaks(x.path, x.data).map(f => x.path + '#' + f)), thieu = k.canCo && duoc && docs.length && docs[0].data[k.canCo] === undefined;
      const dat = duoc === k.choPhep && !roRi.length && !thieu && !(duoc && k.kieu === 'get' && k.choPhep && !docs.length);
      kq.push({ uid, hoSo: u.profile, ten: k.ten, path: k.path, kieu: k.kieu, kyVong: k.choPhep ? 'ĐỌC ĐƯỢC' : 'TỪ CHỐI', thucTe: duoc ? `đọc được (${docs.length})` : 'từ chối ' + loi, roRi, dat }); } }
  return kq; }
/** Mô hình (không Rules): kiểm kỳ vọng + dữ liệu trên Map. Tài liệu chung đọc được phải sạch; tài liệu tài chính có số liệu cho người đúng quyền. */
export function kiemMaTranMoHinh(D, ctx) { const users = {}, projects = {}; for (const [p, d] of D) { if (/^users\/[^/]+$/.test(p)) users[p.split('/')[1]] = d; if (/^projects\/[^/]+$/.test(p)) projects[p.split('/')[1]] = { id: p.split('/')[1], ...d }; }
  const api = uid => ({ get: async path => { const k = phepKiem(uid, users[uid], projects[ctx.pid], ctx.pid, ctx).find(x => x.path === path); if (k && !k.choPhep) throw Object.assign(Error('mô hình: không quyền'), { code: 'permission-denied' }); return D.has(path) ? D.get(path) : null; },
    list: async (col, where) => { const k = phepKiem(uid, users[uid], projects[ctx.pid], ctx.pid, ctx).find(x => x.path === col); if (k && !k.choPhep) throw Object.assign(Error('mô hình: không quyền'), { code: 'permission-denied' });
      return [...D].filter(([p, d]) => p.startsWith(col + '/') && p.split('/').length === col.split('/').length + 1 && (!where || (d[where[0]] || []).includes(where[2]))).map(([path, data]) => ({ path, data })); } });
  return kiemMaTran(api, users, projects, ctx); }
export const ngucanh = D => { const rk = [...D].find(([p, d]) => /^receipts\/[^/]+$/.test(p) && d.mode === 'kho'), rs = [...D].find(([p, d]) => /^receipts\/[^/]+$/.test(p) && d.mode === 'site'), mv = [...D.keys()].find(p => /^stock_move_costs\//.test(p));
  return { pid: 'ACT-2027-001', rcvKho: rk[0].split('/')[1], rcvSite: rs[0].split('/')[1], siteP: { id: rs[1].projectId, ...D.get('projects/' + rs[1].projectId) }, itemId: 'DB-KHOI', moveId: mv.split('/')[1] }; };
