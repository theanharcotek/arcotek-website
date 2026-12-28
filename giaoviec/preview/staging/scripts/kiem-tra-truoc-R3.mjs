// KIỂM TRA TRƯỚC R3 (chỉ ĐỌC, Emulator hoặc Staging – từ chối production). node kiem-tra-truoc-R3.mjs --project <id> --dot <id đợt chốt>
// Đạt khi: đợt chốt tồn tại, đang mở, mốc chốt ≤ giờ ký; 3 người ký khác nhau, ĐÃ CÓ hồ sơ đúng (kho / kt / bgd), đang hoạt động;
// không còn phiếu kho sau mốc chốt; cờ bảo trì đang bật. Liệt kê tài khoản cũ chưa có hồ sơ (role cũ) – phải gán hồ sơ TRƯỚC khi khóa ghi.
// Mã thoát: 0 đạt · 3 chưa đạt (không được bắt đầu R3)
import { initializeApp, applicationDefault } from 'firebase-admin/app'; import { getFirestore } from 'firebase-admin/firestore';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const P = arg('--project'), DOT = arg('--dot');
if (!P || !DOT) { console.error('Thiếu --project / --dot'); process.exit(1); }
if (P === 'arcotek-giaoviec') { console.error('TỪ CHỐI: project production'); process.exit(2); }
initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: P } : { projectId: P, credential: applicationDefault() });
const db = getFirestore(), errs = [], warn = [];
const cs = (await db.doc('chot_so/' + DOT).get()).data();
if (!cs) errs.push('Không có đợt chốt ' + DOT);
else {
  if (cs.status !== 'mo') errs.push('Đợt chốt không ở trạng thái mở');
  if (!(cs.cutoff <= cs.openFrom && cs.openFrom < cs.openUntil)) errs.push('Mốc chốt / khung giờ ký không hợp lệ');
  if (Date.now() > cs.openUntil) errs.push('Đã quá giờ kết thúc ký');
  const need = { kho: 'kho', ketoan: 'kt', bgd: 'bgd' }, ids = Object.values(cs.signers || {});
  if (new Set(ids).size !== 3) errs.push('3 vai trò phải là 3 người khác nhau');
  for (const [r, pf] of Object.entries(need)) { const u = (await db.doc('users/' + (cs.signers || {})[r]).get()).data();
    if (!u) errs.push(`${r}: không có tài khoản ${(cs.signers || {})[r]}`); else { if (!u.profile) errs.push(`${r}: ${(cs.signers || {})[r]} là tài khoản cũ CHƯA có hồ sơ quyền (role "${u.role || ''}")`); else if (u.profile !== pf) errs.push(`${r}: hồ sơ "${u.profile}", cần "${pf}"`); if (u.active !== true) errs.push(`${r}: tài khoản đang khóa`); } }
  const late = (await db.collection('stock_moves').get()).docs.filter(d => (d.data().createdAt || 0) > cs.cutoff).length; if (late) errs.push(`${late} phiếu kho sau mốc chốt – chưa khóa ghi kịp thời`);
  if ((await db.doc('opening_balance/' + DOT).get()).exists) warn.push('Đã có số dư cho đợt này (R3 đã bắt đầu)');
}
const mt = (await db.doc('system/bao_tri').get()).data(); if (!mt || mt.active !== true) errs.push('Cờ bảo trì chưa bật (giao diện / Apps Script chưa chuyển chỉ đọc)');
const legacy = (await db.collection('users').get()).docs.filter(d => !d.data().profile && d.data().active !== false).map(d => d.id);
if (legacy.length) warn.push(`${legacy.length} tài khoản cũ chưa có hồ sơ quyền: ${legacy.slice(0, 10).join(', ')} – sẽ chỉ có quyền tối thiểu cho tới khi chuyển đổi (R4) gán hồ sơ`);
console.log(JSON.stringify({ dot: DOT, dat: !errs.length, loi: errs, canhBao: warn, nguoiKy: cs && cs.signers }, null, 1));
process.exit(errs.length ? 3 : 0);
