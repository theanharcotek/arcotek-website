// PHỤC HỒI AUTH + QUYỀN TRÊN AUTH EMULATOR + FIRESTORE EMULATOR (Rules thật) – GĐ 2.3.5. CHƯA CHẠY trong môi trường Claude (tải Emulator bị chặn).
//   GĐ 2.3.5.1 (E4): --project PHẢI là demo-auth-dich – REST Auth Emulator (signInWithPassword / resetPassword) dùng project mặc định của phiên; lệnh cũ chọn demo-auth-nguon → kết quả sai.
//   bash qa-emulator/chay-e-2351.sh E4   (hoặc: npx firebase emulators:exec --config <cấu hình sinh theo lần chạy> --project demo-auth-dich --only firestore,auth "node qa-emulator/auth-emulator.mjs")
// Ca: 7 nhân sự + kỹ thuật (8 hồ sơ) · giữ UID · đổi UID + ánh xạ mọi tham chiếu · khóa · thiếu hồ sơ · ngoại lệ · không xem tài chính · khóa giữa chừng · trùng email ·
// nghỉ việc · cấp lại · đăng nhập sau khôi phục · đọc đúng việc · KHÔNG đọc ngoài quyền. Chỉ demo-*. Mã thoát 0 = mọi phép kiểm ĐẠT.
import { initializeApp } from 'firebase-admin/app'; import { getAuth } from 'firebase-admin/auth'; import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import * as A from '../auth/auth-lib.mjs'; import { NHAN_SU, taoViec } from '../full-dr/du-lieu-pccc.mjs';
const DU_AN_PHIEN = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT || ''; if (DU_AN_PHIEN && DU_AN_PHIEN !== 'demo-auth-dich') { console.error(`SAI PROJECT PHIÊN: ${DU_AN_PHIEN} – chạy emulators:exec với --project demo-auth-dich (REST Auth dùng project mặc định)`); process.exit(2); }
const FH = process.env.FIRESTORE_EMULATOR_HOST, AH = process.env.FIREBASE_AUTH_EMULATOR_HOST; if (!FH || !AH) { console.error('Cần Firestore + Auth Emulator'); process.exit(2); }
const KQ = [], kiem = (t, d, c = '') => { KQ.push({ t, d: !!d, c }); console.log((d ? 'ĐẠT       ' : 'KHÔNG ĐẠT ') + t + (c ? ' | ' + String(c).slice(0, 250) : '')); };
const mk = p => { const a = initializeApp({ projectId: p }, p); return { au: getAuth(a), db: getFirestore(a) }; }, U = () => FieldValue.serverTimestamp(), MK = 'cum-mat-khau-auth-emulator-2027';
const N = mk('demo-auth-nguon');
for (const u of NHAN_SU) { await N.au.createUser({ uid: u.uid, email: u.email, displayName: u.ten, password: 'Cu-' + u.uid + '-2027' }); await N.db.doc('users/' + u.uid).set({ name: u.ten, profile: u.hoSo, active: true, _u: U(), ...(u.uid === 'u-qlct' ? { grants: { 'fin.actual.view': 'assigned' } } : {}) }); }
await N.au.setCustomUserClaims('u-qlct', { admin: true, phongBan: 'CT' });
await N.au.createUser({ uid: 'u-nghi', email: 'danghi@arcotek.test', disabled: true }); await N.db.doc('users/u-nghi').set({ name: 'Nghỉ', profile: 'tc', active: false, _u: U() });
await N.au.createUser({ uid: 'u-thieu', email: 'thieuhoso@arcotek.test', password: 'Thieu-2027-hoso' });
await N.db.doc('projects/ACT-2027-001').set({ name: 'CT 1', memberUids: ['u-qlct', 'u-tc', 'u-tk'], team: { pm: 'u-qlct' }, _u: U() }); await N.db.doc('projects/ACT-2027-002').set({ name: 'CT 2', memberUids: ['u-hs'], team: { pm: 'u-bgd' }, _u: U() });
{ const [, t] = taoViec({ id: 't1', projectId: 'ACT-2027-001', project: 'CT 1', title: 'Việc CT1', assignerUid: 'u-qlct', assigneeUid: 'u-tk', buoc: [{ name: 'Thiết kế', ownerUid: 'u-tk' }], t0: 1 }); await N.db.doc('tasks/t1').set({ ...t, _u: U() }); }   // memberUids = [u-qlct, u-tk] từ taskMembers (E4: bản cũ thiếu trường này → 12/13)
await N.db.doc('project_fin/ACT-2027-001').set({ debt: 1e6, paid: 2e6, _u: U() }); await N.db.doc('perm_audit/a1').set({ by: 'u-bgd', target: 'u-qlct', _u: U() });
const docBang = async (db, c) => new Map((await db.collection(c).get()).docs.map(d => [d.id, d.data()]));
const kk = await A.kiemKeTaiKhoan(N.au, { users: await docBang(N.db, 'users'), projects: await docBang(N.db, 'projects') });
kiem('kiểm kê: 10 tài khoản, 8 hồ sơ, phát hiện thiếu hồ sơ', kk.soTaiKhoan === 10 && Object.keys(kk.theoHoSo).filter(x => x !== '(thiếu)').length === 8 && kk.taiKhoanThieuHoSo.includes('u-thieu'), JSON.stringify(kk.theoHoSo));
// 1. Giữ UID – đích trống, có 1 tài khoản bị khóa GIỮA CHỪNG và 1 email trùng
const D = mk('demo-auth-dich'); await D.au.createUser({ uid: 'u-tc', email: 'thicong@arcotek.test', disabled: true }); await D.au.createUser({ uid: 'khac', email: 'ketoan@arcotek.test' });
const r = await A.khoiPhucTaiKhoan(D.au, kk, { duAn: 'demo-auth-dich' });
kiem('giữ UID: nhập đủ phần còn lại', r.daNhap.length === 8 && !Object.keys(r.anhXaUid).length, `nhập ${r.daNhap.length}`);
kiem('khóa giữa chừng ở đích KHÔNG bị mở; nghỉ việc vẫn khóa', (await D.au.getUser('u-tc')).disabled && (await D.au.getUser('u-nghi')).disabled);
kiem('trùng email: không gộp, không ghi đè', r.trungEmail.some(x => x.uid === 'u-kt') && (await D.au.getUser('khac')).email === 'ketoan@arcotek.test');
kiem('claim admin bị loại (không tự nâng quyền)', !((await D.au.getUser('u-qlct')).customClaims || {}).admin);
// 2. Đổi UID + ánh xạ
const D2 = mk('demo-auth-dich2'), r2 = await A.khoiPhucTaiKhoan(D2.au, kk, { duAn: 'demo-auth-dich2', giuUid: false, taoUidMoi: t => 'moi-' + t.uid });
const docs = new Map(); for (const c of ['users', 'projects', 'tasks', 'project_fin', 'perm_audit']) for (const d of (await N.db.collection(c).get()).docs) docs.set(c + '/' + d.id, d.data());
const ax = A.anhXaUid(docs, r2.anhXaUid); kiem('đổi UID: 0 tham chiếu cũ còn lại (id tài liệu, mảng, lồng sâu)', !ax.conLai.length, `${ax.dem} chỗ đổi`);
// 3. Đăng nhập + Rules: ghi dữ liệu đích giữ UID, đặt mật khẩu qua mã đặt lại, đọc bằng SDK máy khách
for (const [p, d] of docs) await D.db.doc(p).set(d);
const API = `http://${AH}/identitytoolkit.googleapis.com/v1`, post = (u, b) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(x => x.json());
const datMk = async (email, pw) => { await D.au.generatePasswordResetLink(email); const o = ((await (await fetch(`http://${AH}/emulator/v1/projects/demo-auth-dich/oobCodes`)).json()).oobCodes || []).filter(x => x.email === email).pop(); if (o) await post(`${API}/accounts:resetPassword?key=fake`, { oobCode: o.oobCode, newPassword: pw }); };
const macDinh = await post(`${API}/accounts:signInWithPassword?key=fake`, { email: 'thietke@arcotek.test', password: 'Cu-u-tk-2027', returnSecureToken: true });
kiem('không đăng nhập được bằng mật khẩu cũ / mặc định trước khi đặt lại (không có băm)', !macDinh.idToken);
for (const u of ['u-tk', 'u-bgd', 'u-qlct', 'u-hs']) await datMk(NHAN_SU.find(x => x.uid === u).email, 'Moi-' + u + '-2027!');
const { initializeApp: ia } = await import('firebase/app'), { getAuth: ga, connectAuthEmulator, signInWithEmailAndPassword: si, signOut } = await import('firebase/auth'), { getFirestore: gf, connectFirestoreEmulator, doc, getDoc } = await import('firebase/firestore');
const c = ia({ projectId: 'demo-auth-dich', apiKey: 'fake' }, 'c'), ca = ga(c), cd = gf(c); connectAuthEmulator(ca, 'http://' + AH, { disableWarnings: true }); const [h, pt] = FH.split(':'); connectFirestoreEmulator(cd, h, +pt);
const phien = []; const doc1 = async (uid, path) => { const cr = await si(ca, NHAN_SU.find(x => x.uid === uid).email, 'Moi-' + uid + '-2027!'), cl = (await cr.user.getIdTokenResult()).claims; phien.push(cr.user.uid === uid && cl.aud === 'demo-auth-dich' && cl.user_id === uid ? 'dung' : `${uid}→${cr.user.uid}@${cl.aud}`); try { await getDoc(doc(cd, path)); return 'doc'; } catch (e) { return e.code; } finally { await signOut(ca); } };
const a1 = await doc1('u-tk', 'tasks/t1'), a2 = await doc1('u-tk', 'project_fin/ACT-2027-001'), a3 = await doc1('u-hs', 'tasks/t1'), a4 = await doc1('u-bgd', 'project_fin/ACT-2027-001');
kiem('đọc đúng việc được giao (tk → tasks/t1)', a1 === 'doc', a1); kiem('KHÔNG đọc tài chính (tk → project_fin)', a2 === 'permission-denied', a2);
kiem('KHÔNG đọc việc ngoài CT (hs → tasks/t1 của CT1)', a3 === 'permission-denied', a3); kiem('BGĐ đọc tài chính', a4 === 'doc', a4);
kiem('mọi phiên SDK máy khách đúng UID + đúng project demo-auth-dich (không ghi token)', phien.length && phien.every(x => x === 'dung'), phien.filter(x => x !== 'dung').join('; '));
// thiếu hồ sơ: tài khoản đăng nhập được nhưng Rules từ chối mọi dữ liệu
await datMk('thieuhoso@arcotek.test', 'Thieu-moi-2027!'); await si(ca, 'thieuhoso@arcotek.test', 'Thieu-moi-2027!'); let t5; try { await getDoc(doc(cd, 'tasks/t1')); t5 = 'doc'; } catch (e) { t5 = e.code; } await signOut(ca);
kiem('thiếu hồ sơ quyền → từ chối mặc định', t5 === 'permission-denied', t5);
const q = A.doiSoatQuyen(kk, await A.kiemKeTaiKhoan(D.au, { users: await docBang(D.db, 'users'), projects: await docBang(D.db, 'projects') }));
kiem('đối soát quyền: 0 nâng quyền (sai lệch chỉ do trùng email u-kt có chủ đích)', q.nangQuyen === 0 && q.loi.every(x => x.uid === 'u-kt' || x.uid === 'khac'), JSON.stringify(q.loi.slice(0, 4)));
const dat = KQ.filter(x => x.d).length; console.log(`\nTỔNG ${dat}/${KQ.length} – ${dat === KQ.length ? 'PASS EMULATOR' : 'CÓ KHÔNG ĐẠT'}`); process.exit(dat === KQ.length ? 0 : 1);
