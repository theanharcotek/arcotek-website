// SEED MÔI TRƯỜNG THỬ NGHIỆM (Emulator hoặc Firebase Staging ĐÃ ĐƯỢC CHỦ DOANH NGHIỆP DUYỆT) – GĐ 2.3.5.
//   node staging-235/seed-staging.mjs --project <demo-…|arcotek-giaoviec-staging> --kho-lien-ket <thư mục ngoài repo> [--quy-mo nho|A] [--ghi --xac-nhan <gõ lại project>]
// Mặc định CHẠY THỬ (chỉ in kế hoạch). Ghi cần --ghi + gõ lại đúng project ID. TỪ CHỐI production và mọi project không khớp danh sách cho phép.
// Tạo: dữ liệu PCCC giả liên kết đầy đủ (công trình, việc, dự toán, PO, nhập / xuất kho, tạm ứng / hoàn ứng / thanh toán, chứng từ, tin nhắn) + 7 tài khoản thử + 1 tài khoản kỹ thuật
// (đủ 8 hồ sơ quyền). KHÔNG có mật khẩu mặc định: tài khoản tạo KHÔNG mật khẩu, liên kết đặt mật khẩu từng người ghi vào tệp MÃ HÓA (--kho-lien-ket, ngoài repo);
// email dạng @arcotek.test (không gửi thư thật). Không thay đổi phân quyền gốc (hồ sơ theo perm-model).
import { initializeApp, applicationDefault } from 'firebase-admin/app'; import { getAuth } from 'firebase-admin/auth'; import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { resolve, join } from 'node:path'; import { taoDuLieu, NHAN_SU, hoanThienSeed } from '../full-dr/du-lieu-pccc.mjs'; import { luuKiemKe } from '../auth/auth-lib.mjs';
export const CHO_PHEP = /^(demo-[a-z0-9-]+|arcotek-giaoviec-staging|staging-[a-z0-9-]+)$/, CAM = ['arcotek-giaoviec'];
export function kiemProject(p, { laEmu = false } = {}) { if (!p || CAM.includes(p)) return `TỪ CHỐI: "${p}" là PRODUCTION`; if (!CHO_PHEP.test(p)) return `TỪ CHỐI: "${p}" không thuộc danh sách thử nghiệm cho phép (demo-*, arcotek-giaoviec-staging, staging-*)`;
  if (!laEmu && p.startsWith('demo-')) return 'TỪ CHỐI: project demo-* chỉ dùng với Emulator (đặt FIRESTORE_EMULATOR_HOST)'; return null; }
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
if (process.argv[1] && process.argv[1].endsWith('seed-staging.mjs')) {
  const P = arg('--project'), laEmu = !!process.env.FIRESTORE_EMULATOR_HOST, loi = kiemProject(P, { laEmu }); if (loi) { console.error(loi); process.exit(2); }
  const ghi = process.argv.includes('--ghi'); if (ghi && arg('--xac-nhan') !== P) { console.error('Cần --xac-nhan ' + P + ' (gõ lại đúng project ID) để ghi'); process.exit(2); }
  const { docs, tep } = taoDuLieu({ quyMo: arg('--quy-mo') || 'nho' });
  console.log(`MÔI TRƯỜNG THỬ NGHIỆM: ${P} (${laEmu ? 'Emulator' : 'Firebase Staging'}) · ${docs.size} tài liệu giả · ${NHAN_SU.length} tài khoản thử (${NHAN_SU.map(u => u.hoSo).join(', ')}) · ${tep.length} tệp mẫu (tải lên Drive thử bằng Apps Script Staging – không tự tải)`);
  if (!ghi) { console.log('CHẠY THỬ – chưa ghi gì. Thêm --ghi --xac-nhan ' + P); process.exit(0); }
  const kho = arg('--kho-lien-ket') ? resolve(arg('--kho-lien-ket')) : null, mk = process.env.ARCOTEK_KHOA_AUTH; if (!kho || !mk) { console.error('Cần --kho-lien-ket <thư mục ngoài repo> và ARCOTEK_KHOA_AUTH (≥ 12 ký tự) để lưu liên kết đặt mật khẩu MÃ HÓA'); process.exit(2); }
  const app = initializeApp(laEmu ? { projectId: P } : { projectId: P, credential: applicationDefault() }), db = getFirestore(app), au = getAuth(app), U = () => FieldValue.serverTimestamp();
  if ((await db.collection('users').limit(1).get()).size) { console.error('TỪ CHỐI: project đã có dữ liệu users – seed chỉ chạy trên môi trường TRỐNG'); process.exit(3); }
  const S = hoanThienSeed(docs, U);   // GĐ 2.3.5.3: cùng hàm với bộ thử Rules (theo_doi + _u máy chủ)
  await db.doc('system/theo_doi').set(S.get('system/theo_doi')); await db.doc('system/moi_truong').set({ loai: 'THU_NGHIEM', nhan: 'MÔI TRƯỜNG THỬ NGHIỆM', taoLuc: U(), _u: U() });
  { const { finLeaks } = await import('../../../security/model/perm-model.js'), rr = [...docs].flatMap(([p, d]) => finLeaks(p, d).map(k => p + '#' + k)); if (rr.length) { console.error('TỪ CHỐI SEED (P0 2.3.5.1): trường tài chính trong tài liệu chung: ' + rr.slice(0, 5).join(', ')); process.exit(13); } }
  let b = db.batch(), n = 0; for (const [p, d] of S) { if (p === 'system/theo_doi') continue; b.set(db.doc(p), d); if (++n % 400 === 0) { await b.commit(); b = db.batch(); } } await b.commit();
  const lk = []; for (const u of NHAN_SU) { await au.createUser({ uid: u.uid, email: u.email, displayName: u.ten, emailVerified: false }); lk.push({ uid: u.uid, email: u.email, hoSo: u.hoSo, link: await au.generatePasswordResetLink(u.email) }); }
  const f = luuKiemKe({ soTaiKhoan: 0, taiKhoan: [], datLaiMatKhau: lk, project: P }, join(kho, `lien-ket-dat-mat-khau-${P}.enc`), mk).tep;
  console.log(`ĐÃ SEED ${docs.size} tài liệu + ${lk.length} tài khoản (không mật khẩu). Liên kết đặt mật khẩu: tệp MÃ HÓA ${f} – trao từng người qua kênh riêng.`); }
