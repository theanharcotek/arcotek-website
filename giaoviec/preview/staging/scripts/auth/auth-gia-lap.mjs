// FIREBASE AUTHENTICATION GIẢ LẬP – GĐ 2.3.5 (tập con API admin.auth() mà công cụ dùng). Kết quả kiểm thử = PASS MÔ PHỎNG, không thay Auth Emulator / Auth thật.
// listUsers (phân trang), getUser, getUserByEmail, importUsers (kiểm trùng uid / email như Auth thật), updateUser, generatePasswordResetLink, dangNhap (mô phỏng: cần chưa khóa và
// có mật khẩu: băm được nhập HOẶC người dùng đã tự đặt qua liên kết đặt lại). Không có mật khẩu mặc định.
import { randomBytes } from 'node:crypto';
const loi = (code, m) => Object.assign(Error(m), { code });
export function taoAuthGiaLap() { const U = new Map(), link = new Map();
  const ra = u => ({ ...u, providerData: (u.providerData || []).map(p => ({ ...p })), metadata: { creationTime: u.taoLuc, lastSignInTime: u.dangNhapCuoi || null } });
  return { U,
    async listUsers(max = 1000, token) { const all = [...U.values()].sort((a, b) => a.uid < b.uid ? -1 : 1), from = token ? +token : 0; return { users: all.slice(from, from + max).map(ra), pageToken: from + max < all.length ? String(from + max) : undefined }; },
    async getUser(uid) { const u = U.get(uid); if (!u) throw loi('auth/user-not-found', 'There is no user record corresponding to the provided identifier.'); return ra(u); },
    async getUserByEmail(e) { const u = [...U.values()].find(x => x.email === e); if (!u) throw loi('auth/user-not-found', 'no user'); return ra(u); },
    async importUsers(ds, opt) { const errors = []; ds.forEach((u, index) => {
        if (U.has(u.uid)) return errors.push({ index, error: { code: 'auth/uid-already-exists', message: 'uid đã tồn tại' } });
        if (u.email && [...U.values()].some(x => x.email === u.email)) return errors.push({ index, error: { code: 'auth/email-already-exists', message: 'email đã tồn tại' } });
        if (u.passwordHash && !(opt && opt.hash)) return errors.push({ index, error: { code: 'auth/missing-hash-algorithm', message: 'thiếu cấu hình băm' } });
        U.set(u.uid, { uid: u.uid, email: u.email, displayName: u.displayName, disabled: !!u.disabled, emailVerified: !!u.emailVerified, customClaims: u.customClaims || null, providerData: [...(u.providerData || []), ...(u.email ? [{ providerId: 'password', uid: u.email, email: u.email }] : [])],
          passwordHash: u.passwordHash ? Buffer.from(u.passwordHash).toString('base64') : undefined, passwordSalt: u.passwordSalt ? Buffer.from(u.passwordSalt).toString('base64') : undefined, coMatKhau: !!u.passwordHash, taoLuc: new Date().toUTCString() }); });
      return { successCount: ds.length - errors.length, failureCount: errors.length, errors }; },
    async updateUser(uid, p) { const u = U.get(uid); if (!u) throw loi('auth/user-not-found', 'no user'); Object.assign(u, p); return ra(u); },
    async generatePasswordResetLink(email) { const u = [...U.values()].find(x => x.email === email); if (!u) throw loi('auth/user-not-found', 'no user'); const c = randomBytes(8).toString('hex'); link.set(c, u.uid);
      return `https://staging.arcotek.test/__/auth/action?mode=resetPassword&oobCode=${c}`; },
    // ---- mô phỏng người dùng ----
    datMatKhauQuaLienKet(url, matKhau) { const c = new URL(url).searchParams.get('oobCode'), uid = link.get(c); if (!uid) throw loi('auth/invalid-action-code', 'liên kết không hợp lệ'); link.delete(c); const u = U.get(uid); u.coMatKhau = true; u._mk = matKhau; },
    dangNhap(email, matKhau) { const u = [...U.values()].find(x => x.email === email); if (!u) return { ok: false, loi: 'không có tài khoản' }; if (u.disabled) return { ok: false, loi: 'tài khoản bị khóa' };
      if (!u.coMatKhau) return { ok: false, loi: 'chưa có mật khẩu – dùng liên kết đặt lại' }; if (u._mk !== undefined && u._mk !== matKhau) return { ok: false, loi: 'sai mật khẩu' }; u.dangNhapCuoi = new Date().toUTCString(); return { ok: true, uid: u.uid }; },
    tao(u) { U.set(u.uid, { providerData: u.email ? [{ providerId: 'password', uid: u.email, email: u.email }] : [], taoLuc: new Date().toUTCString(), coMatKhau: true, passwordHash: 'aGFzaA==', passwordSalt: 'c2FsdA==', ...u }); } }; }
