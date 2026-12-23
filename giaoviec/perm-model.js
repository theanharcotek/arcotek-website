/* =====================================================================
   MÔ HÌNH QUYỀN – NGUỒN DUY NHẤT (GĐ 2.2)
   - Giao diện (app.js), Rules mô phỏng (preview) và Firestore Rules (sinh tự động bằng
     preview/security/tools/gen-rules.mjs) cùng đọc bảng này. Không nơi nào khác quyết định quyền.
   - Quyền của 1 người = PROFILE_CAPS[profile][cap], ghi đè bởi users.grants[cap] (ngoại lệ).
   - Các trường cũ role / ketoan / fin / kho / finx KHÔNG còn được dùng để quyết định quyền
     (chỉ dùng 1 lần khi migration để gán profile + grants).
   - Mặc định TỪ CHỐI: quyền không có trong bảng = không có.
   Giá trị: true (cờ) · 'all' (mọi công trình) · 'assigned' (CT mình có trong memberUids)
            · 'pm' (CT mình là PM / chỉ huy trưởng) · 'own' (của mình / được giao) · '' (không)
   ===================================================================== */
export const CAPDEF = [
  // [mã quyền, nhóm, mô tả, kiểu: 'flag' | 'scope', thuộc tài chính?]
  ['proj.view', 'Công trình', 'Xem thông tin chung công trình', 'scope'],
  ['proj.create', 'Công trình', 'Tạo công trình', 'flag'],
  ['proj.edit', 'Công trình', 'Sửa thông tin, mốc thời gian, trạng thái', 'scope'],
  ['proj.team', 'Công trình', 'Thay đổi nhân sự công trình', 'scope'],
  ['task.view', 'Công việc', 'Xem công việc', 'scope'],
  ['task.assign', 'Công việc', 'Giao việc', 'scope'],
  ['task.schedule', 'Công việc', 'Sửa, dời hạn, liên kết phụ thuộc', 'scope'],
  ['task.delete', 'Công việc', 'Xóa công việc chưa có phụ thuộc', 'flag'],
  ['tpl.edit', 'Công việc', 'Tạo / sửa mẫu quy trình', 'flag'],
  ['form.viewAll', 'Đơn từ', 'Xem mọi đơn từ (kể cả số tiền)', 'flag'],
  ['kho.op', 'Kho', 'Nhập / xuất / kiểm kê', 'flag'],
  ['kho.price', 'Kho', 'Xem giá nhập, giá trị tồn, sổ kho', 'flag', 1],
  ['kho.config', 'Kho', 'Cấu hình phương pháp tính giá xuất', 'flag', 1],
  ['fin.contract.view', 'Tài chính', 'Xem giá trị hợp đồng, đợt thanh toán', 'scope', 1],
  ['fin.contract.edit', 'Tài chính', 'Sửa hợp đồng, đợt thanh toán', 'scope', 1],
  ['fin.estimate.view', 'Tài chính', 'Xem dự toán', 'scope', 1],
  ['fin.estimate.edit', 'Tài chính', 'Lập / chốt dự toán, đề nghị điều chỉnh', 'scope', 1],
  ['fin.estimate.approve', 'Tài chính', 'Duyệt điều chỉnh dự toán', 'scope', 1],
  ['fin.actual.view', 'Tài chính', 'Xem cam kết, chi phí thực tế', 'scope', 1],
  ['fin.actual.edit', 'Tài chính', 'Ghi nhận chi phí (chờ xác nhận)', 'scope', 1],
  ['fin.actual.confirm', 'Tài chính', 'Xác nhận / đảo chi phí, xác nhận thực nhận', 'scope', 1],
  ['fin.debt.view', 'Tài chính', 'Xem công nợ, thanh toán, tạm ứng, hoàn ứng', 'scope', 1],
  ['fin.profit.view', 'Tài chính', 'Xem lợi nhuận', 'scope', 1],
  ['fin.docs.view', 'Tài chính', 'Xem tài liệu tài chính', 'scope', 1],
  ['fin.docs.edit', 'Tài chính', 'Tải lên tài liệu tài chính', 'scope', 1],
  ['fin.export', 'Tài chính', 'Xuất báo cáo tài chính', 'flag', 1],
  ['sys.users', 'Hệ thống', 'Quản lý tài khoản (không gồm quyền tài chính)', 'flag'],
  ['sys.grantFin', 'Hệ thống', 'Cấp / thu hồi quyền tài chính và hồ sơ có tài chính', 'flag', 1],
  ['sys.settings', 'Hệ thống', 'Cài đặt chung (ngày lễ…)', 'flag'],
  ['sys.audit', 'Hệ thống', 'Xem nhật ký thay đổi quyền', 'flag'],
  ['report.tasks', 'Hệ thống', 'Báo cáo công việc (không có số tiền)', 'scope'],
];
export const PROFILES = {
  sysadmin: 'Quản trị hệ thống', bgd: 'Ban giám đốc', qlct: 'Quản lý công trình', tk: 'Nhân viên thiết kế',
  hs: 'Nhân viên hồ sơ', tc: 'Nhân viên thi công', kt: 'Kế toán', kho: 'Thủ kho',
};
const ALL = Object.fromEntries(CAPDEF.map(([k, , , t]) => [k, t === 'flag' ? true : 'all']));
const STAFF = { 'proj.view': 'assigned', 'task.view': 'own' };
export const PROFILE_CAPS = {
  sysadmin: { 'proj.view': 'all', 'task.view': 'all', 'tpl.edit': true, 'sys.users': true, 'sys.settings': true, 'sys.audit': true, 'report.tasks': 'all' },
  bgd: { ...ALL },
  qlct: { 'proj.view': 'assigned', 'proj.create': true, 'proj.edit': 'pm', 'proj.team': 'pm', 'task.view': 'assigned', 'task.assign': 'assigned', 'task.schedule': 'pm', 'tpl.edit': true,
    'fin.estimate.view': 'assigned', 'fin.estimate.edit': 'pm', 'fin.actual.view': 'assigned', 'fin.actual.edit': 'pm', 'report.tasks': 'assigned' },
  tk: { ...STAFF }, hs: { ...STAFF }, tc: { ...STAFF },
  kt: { 'proj.view': 'all', 'task.view': 'own', 'form.viewAll': true, 'kho.price': true, 'fin.contract.view': 'all', 'fin.contract.edit': 'all', 'fin.estimate.view': 'all', 'fin.estimate.edit': 'all',
    'fin.actual.view': 'all', 'fin.actual.edit': 'all', 'fin.actual.confirm': 'all', 'fin.debt.view': 'all', 'fin.docs.view': 'all', 'fin.docs.edit': 'all', 'fin.export': true },
  kho: { 'proj.view': 'all', 'task.view': 'own', 'kho.op': true, 'kho.price': true },
};
/** Hồ sơ có ít nhất 1 quyền tài chính → chỉ người có sys.grantFin được gán */
export const FIN_CAPS = CAPDEF.filter(c => c[4]).map(c => c[0]);
export const isFinProfile = p => FIN_CAPS.some(k => !!(PROFILE_CAPS[p] || {})[k]);
/** Giá trị hiệu lực của 1 quyền (chưa xét phạm vi công trình) */
export function capValue(user, k) {
  if (!user || user.active === false) return '';                 // tài khoản khóa: mất mọi quyền
  const g = user.grants || {};
  const v = k in g ? g[k] : (PROFILE_CAPS[user.profile] || {})[k];
  return v === undefined || v === null ? '' : v;
}
/** Kiểm tra quyền theo phạm vi công trình. p = công trình (có memberUids, team) hoặc undefined */
export function capCheck(user, k, p, uid) {
  const v = capValue(user, k);
  if (v === true || v === 'all') return true;
  if (!v || !p) return false;
  if (v === 'assigned') return (p.memberUids || []).includes(uid);
  if (v === 'pm') { const t = p.team || {}; return [t.pm, t.lead].includes(uid); }
  return false;
}
