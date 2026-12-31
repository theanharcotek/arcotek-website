// PHỤC HỒI FIREBASE AUTHENTICATION + PHÂN QUYỀN – GĐ 2.3.5.
// Thông tin ở đâu:  Firebase Authentication: uid, email, tên hiển thị, khóa (disabled), xác minh email, nhà cung cấp đăng nhập, custom claims, mật khẩu băm.
//                   Firestore: users/{uid} (profile = 1 trong 8 hồ sơ quyền, grants = ngoại lệ, active, phòng ban), projects.memberUids / team (công trình được phân công),
//                   perm_audit (nhật ký thay đổi quyền), các trường người duyệt / người tạo (by, uid, approver…) trong dữ liệu nghiệp vụ.
//                   Cấu hình ứng dụng: không chứa danh sách người dùng. Google Workspace / Microsoft 365: không dùng cho đăng nhập ứng dụng (ghi chú nếu dùng Google sign-in).
// Nguyên tắc: dùng API chính thức của Admin SDK (auth.listUsers / auth.importUsers / generatePasswordResetLink). Giữ UID gốc; không được thì ánh xạ cũ → mới
//   và sửa MỌI chỗ tham chiếu trên CSDL phục hồi cô lập. Không lưu mật khẩu rõ; băm mật khẩu (nếu chọn xuất) chỉ nằm trong tệp MÃ HÓA RIÊNG, không vào gói bàn giao / nhật ký.
//   Không tự cấp vai trò Ban giám đốc; không tạo mật khẩu mặc định dùng chung; tài khoản bị khóa trước sự cố vẫn bị khóa; thiếu hồ sơ quyền → từ chối (Rules đã từ chối khi không có users/{uid}.active == true).
import { createCipheriv, createDecipheriv, randomBytes, scryptSync, createHash } from 'node:crypto';
import { writeFileSync, readFileSync, mkdirSync, renameSync } from 'node:fs'; import { dirname } from 'node:path';
export const DU_AN_CAM = ['arcotek-giaoviec'];
export const kiemDuAnDich = duAn => { if (!duAn || DU_AN_CAM.includes(duAn) || !/^(demo-|staging-|arcotek-staging)/.test(duAn)) throw Object.assign(Error(`TỪ CHỐI ghi tài khoản vào dự án "${duAn}" – GĐ này chỉ phục hồi vào Emulator / Staging (demo-*, staging-*)`), { code: 'GHI_DE' }); };
const ma = (pass, obj) => { const salt = randomBytes(16), key = scryptSync(pass, salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 << 20 }), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj)), c.final()]); return Buffer.concat([Buffer.from('ARCAUTH1'), salt, iv, c.getAuthTag(), ct]); };
const giai = (pass, buf) => { if (buf.subarray(0, 8).toString() !== 'ARCAUTH1') throw Error('không phải tệp tài khoản ARCOTEK'); const salt = buf.subarray(8, 24), iv = buf.subarray(24, 36), tag = buf.subarray(36, 52);
  const key = scryptSync(pass, salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 << 20 }), d = createDecipheriv('aes-256-gcm', key, iv); d.setAuthTag(tag);
  try { return JSON.parse(Buffer.concat([d.update(buf.subarray(52)), d.final()]).toString()); } catch { throw Object.assign(Error('SAI cụm mật khẩu hoặc tệp tài khoản bị sửa'), { code: 'SAI_KHOA' }); } };
/** KIỂM KÊ TÀI KHOẢN: Auth (phân trang 1.000) + hồ sơ Firestore. users: Map uid → dữ liệu users/{uid}; projects: Map id → dữ liệu công trình. */
export async function kiemKeTaiKhoan(auth, { users = new Map(), projects = new Map(), kemBam = false } = {}) {
  const ds = []; let tok; do { const r = await auth.listUsers(1000, tok); for (const u of r.users) ds.push(u); tok = r.pageToken; } while (tok);
  const congTrinh = uid => [...projects].filter(([, p]) => (p.memberUids || []).includes(uid) || Object.values(p.team || {}).flat().includes(uid)).map(([id]) => id);
  const tk = ds.map(u => { const h = users.get(u.uid) || null;
    return { uid: u.uid, email: u.email || null, ten: u.displayName || null, khoa: !!u.disabled, xacMinhEmail: !!u.emailVerified, nhaCungCap: (u.providerData || []).map(p => ({ providerId: p.providerId, uid: p.uid, email: p.email || null })),
      claims: u.customClaims || null, taoLuc: u.metadata && u.metadata.creationTime || null, dangNhapCuoi: u.metadata && u.metadata.lastSignInTime || null,
      hoSo: h ? h.profile || null : null, ngoaiLe: h && h.grants ? h.grants : null, hoatDong: h ? h.active === true : false, phongBan: h ? h.dept || h.phongBan || null : null, congTrinh: congTrinh(u.uid), coHoSoFirestore: !!h,
      ...(kemBam && u.passwordHash ? { _bam: { passwordHash: u.passwordHash, passwordSalt: u.passwordSalt || null } } : {}) }; });
  const coAuth = new Set(tk.map(t => t.uid)), thieuAuth = [...users.keys()].filter(uid => !coAuth.has(uid));
  return { luc: new Date().toISOString(), soTaiKhoan: tk.length, taiKhoan: tk, hoSoKhongCoTaiKhoan: thieuAuth, taiKhoanThieuHoSo: tk.filter(t => !t.coHoSoFirestore).map(t => t.uid),
    theoHoSo: tk.reduce((m, t) => (m[t.hoSo || '(thiếu)'] = (m[t.hoSo || '(thiếu)'] || 0) + 1, m), {}), dangKhoa: tk.filter(t => t.khoa || !t.hoatDong).map(t => t.uid) }; }
/** Lưu kiểm kê MÃ HÓA. Băm mật khẩu (nếu có) tách sang tệp mã hóa thứ hai – cả hai không vào gói bàn giao / nhật ký. */
export function luuKiemKe(kk, tep, matKhau) { if (!matKhau || matKhau.length < 12) throw Error('Cần cụm mật khẩu ≥ 12 ký tự'); mkdirSync(dirname(tep), { recursive: true });
  const bam = Object.fromEntries(kk.taiKhoan.filter(t => t._bam).map(t => [t.uid, t._bam])), sach = { ...kk, taiKhoan: kk.taiKhoan.map(({ _bam, ...t }) => t) };
  writeFileSync(tep + '.tmp', ma(matKhau, sach)); renameSync(tep + '.tmp', tep);
  if (Object.keys(bam).length) writeFileSync(tep.replace(/\.enc$/, '') + '-bam-mat-khau.enc', ma(matKhau, bam));
  return { tep, soTaiKhoan: sach.soTaiKhoan, coBam: Object.keys(bam).length, sha256: createHash('sha256').update(readFileSync(tep)).digest('hex') }; }
export const docKiemKe = (tep, matKhau) => giai(matKhau, readFileSync(tep));
export const docBam = (tep, matKhau) => giai(matKhau, readFileSync(tep));
/** KHÔI PHỤC TÀI KHOẢN vào Auth đích (Emulator / Staging). giuUid: dùng importUsers với UID gốc. Không có băm → tài khoản không mật khẩu; tạo liên kết đặt lại mật khẩu
 *  (người dùng tự đặt – không có mật khẩu mặc định). Tài khoản đích đã có cùng UID: KHÔNG ghi đè, chỉ giữ trạng thái khóa chặt hơn. Trùng email khác UID: báo, không gộp.
 *  claims: chỉ giữ claims đã có trong bản sao, loại mọi claim nâng quyền (admin / bgd / role) – quyền ứng dụng nằm ở users/{uid}.profile. */
export async function khoiPhucTaiKhoan(auth, kk, { duAn, bam = null, cauHinhBam = null, giuUid = true, taoUidMoi = () => null } = {}) { kiemDuAnDich(duAn);
  const rep = { daNhap: [], boQuaDaCo: [], trungEmail: [], loi: [], anhXaUid: {}, datLaiMatKhau: [], khoa: [] }, CAM = /^(admin|bgd|role|profile|superuser)$/i;
  const nhap = [];
  for (const t of kk.taiKhoan) { let cu = null; try { cu = await auth.getUser(t.uid); } catch (e) { if (!/not-found|no user/i.test(e.code + e.message)) throw e; }
    if (cu) { rep.boQuaDaCo.push(t.uid); if (t.khoa && !cu.disabled) { await auth.updateUser(t.uid, { disabled: true }); rep.khoa.push(t.uid); } continue; }   // không bao giờ MỞ khóa tài khoản đích
    let trung = null; if (t.email) { try { trung = await auth.getUserByEmail(t.email); } catch {} }
    if (trung) { rep.trungEmail.push({ uid: t.uid, email: t.email, uidDich: trung.uid }); continue; }
    const uid = giuUid ? t.uid : (taoUidMoi(t) || randomBytes(14).toString('base64url')); if (uid !== t.uid) rep.anhXaUid[t.uid] = uid;
    const claims = t.claims ? Object.fromEntries(Object.entries(t.claims).filter(([k]) => !CAM.test(k))) : undefined, b = bam && bam[t.uid];
    nhap.push({ uid, email: t.email || undefined, displayName: t.ten || undefined, disabled: t.khoa, emailVerified: t.xacMinhEmail, ...(claims && Object.keys(claims).length ? { customClaims: claims } : {}),
      providerData: t.nhaCungCap.filter(p => p.providerId !== 'password').map(p => ({ providerId: p.providerId, uid: p.uid, email: p.email || undefined })),
      ...(b && cauHinhBam ? { passwordHash: Buffer.from(b.passwordHash, 'base64'), ...(b.passwordSalt ? { passwordSalt: Buffer.from(b.passwordSalt, 'base64') } : {}) } : {}), _goc: t.uid }); }
  for (let i = 0; i < nhap.length; i += 1000) { const lo = nhap.slice(i, i + 1000), r = await auth.importUsers(lo.map(({ _goc, ...u }) => u), cauHinhBam && lo.some(u => u.passwordHash) ? { hash: cauHinhBam } : undefined);
    const loiIdx = new Set((r.errors || []).map(e => e.index)); (r.errors || []).forEach(e => rep.loi.push({ uid: lo[e.index]._goc, loi: e.error.message || String(e.error) }));
    lo.forEach((u, j) => { if (!loiIdx.has(j)) { rep.daNhap.push(u._goc); if (u.disabled) rep.khoa.push(u.uid); } }); }
  for (const u of nhap) if (!u.passwordHash && u.email && !u.disabled && rep.daNhap.includes(u._goc)) { try { rep.datLaiMatKhau.push({ uid: u.uid, email: u.email, link: await auth.generatePasswordResetLink(u.email) }); } catch (e) { rep.loi.push({ uid: u.uid, loi: 'không tạo được liên kết đặt lại mật khẩu: ' + e.message }); } }
  return rep; }
/** ÁNH XẠ UID trên CSDL phục hồi CÔ LẬP: đổi id tài liệu (users/{uid}), chuỗi bằng đúng UID cũ, KHÓA map bằng UID cũ, phần tử mảng (memberUids) – kể cả lồng sâu.
 *  docs: Map(path → dữ liệu). Trả { sau: Map, doi: [{ path, cho }], dem }. Không sửa nội dung khác; lịch sử duyệt / nhật ký đổi theo đúng ánh xạ (giữ người thực hiện). */
export function anhXaUid(docs, map) { const cu = new Set(Object.keys(map)), doi = [], sau = new Map(); let dem = 0;
  const d = (v, path, cho) => { if (typeof v === 'string') { if (cu.has(v)) { dem++; doi.push({ path, cho }); return map[v]; } return v; }
    if (Array.isArray(v)) return v.map((x, i) => d(x, path, cho + '[' + i + ']'));
    if (v && typeof v === 'object' && v.constructor === Object) return Object.fromEntries(Object.entries(v).map(([k, x]) => { const k2 = cu.has(k) ? (dem++, doi.push({ path, cho: cho + '.{khóa ' + k + '}' }), map[k]) : k; return [k2, d(x, path, cho ? cho + '.' + k : k)]; }));
    return v; };
  for (const [p, x] of docs) { const seg = p.split('/'), p2 = seg.map((s, i) => i % 2 === 1 && cu.has(s) ? (dem++, doi.push({ path: p, cho: '(id tài liệu)' }), map[s]) : s).join('/'); sau.set(p2, d(x, p, '')); }
  const conLai = [], tim = (v, p) => { if (typeof v === 'string') { if (cu.has(v)) conLai.push({ path: p, uidCu: v }); } else if (Array.isArray(v)) v.forEach(x => tim(x, p));
    else if (v && typeof v === 'object' && v.constructor === Object) for (const [k, x] of Object.entries(v)) { if (cu.has(k)) conLai.push({ path: p, uidCu: k }); tim(x, p); } };   // so KHỚP CHÍNH XÁC (không so chuỗi con)
  for (const [p, x] of sau) { p.split('/').forEach((sg, i) => { if (i % 2 === 1 && cu.has(sg)) conLai.push({ path: p, uidCu: sg }); }); tim(x, p); }
  return { sau, doi, dem, conLai }; }
/** ĐỐI SOÁT QUYỀN sau phục hồi (không đọc Auth thật): so hồ sơ quyền / ngoại lệ / khóa / công trình trước ↔ sau theo ánh xạ UID. Tự nâng quyền = sai lệch nghiêm trọng. */
export function doiSoatQuyen(truoc, sau, map = {}) { const loi = [], m = u => map[u] || u;
  for (const t of truoc.taiKhoan) { const s = sau.taiKhoan.find(x => x.uid === m(t.uid)); if (!s) { loi.push({ uid: t.uid, loi: 'mất tài khoản' }); continue; }
    if (s.hoSo !== t.hoSo) loi.push({ uid: t.uid, loi: `đổi hồ sơ ${t.hoSo} → ${s.hoSo}`, nangQuyen: s.hoSo === 'bgd' || s.hoSo === 'sysadmin' });
    if (JSON.stringify(s.ngoaiLe || {}) !== JSON.stringify(t.ngoaiLe || {})) loi.push({ uid: t.uid, loi: 'đổi ngoại lệ quyền', nangQuyen: Object.keys(s.ngoaiLe || {}).some(k => !(k in (t.ngoaiLe || {}))) });
    if ((t.khoa || !t.hoatDong) && !(s.khoa || !s.hoatDong)) loi.push({ uid: t.uid, loi: 'tài khoản bị khóa đã được MỞ', nangQuyen: true });
    if (JSON.stringify([...t.congTrinh].sort()) !== JSON.stringify([...s.congTrinh].map(x => x).sort())) loi.push({ uid: t.uid, loi: 'đổi công trình được phân công' }); }
  for (const s of sau.taiKhoan) if (!truoc.taiKhoan.some(t => m(t.uid) === s.uid)) loi.push({ uid: s.uid, loi: 'tài khoản LẠ không có trong bản sao', nangQuyen: s.hoatDong });
  return { loi, nangQuyen: loi.filter(x => x.nangQuyen).length }; }
