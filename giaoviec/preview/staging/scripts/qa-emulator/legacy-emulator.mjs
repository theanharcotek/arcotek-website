// LEGACY (GĐ 2.3.5.2 → 2.3.5.3: + cổng xác minh bằng chứng, mất kho lưu trữ → khóa → phục hồi từ bản sao độc lập → mở) – KHÔI PHỤC BẢN SAO DỮ LIỆU KIỂU GĐ 2.3.5 (dữ liệu giả 4f0920b: tiền trong tài liệu chung) TRÊN EMULATOR, bằng CLI thật:
//   nguồn demo-legacy-nguon: seed dữ liệu cũ + tài khoản → sao-luu (quét cây, toàn bộ, quét cây) + kiểm kê tài khoản mã hóa
//   đích demo-legacy-dich (TRỐNG): khoi-phuc thường → 13 · cô lập → 9 · auth trước tách → 14 · tach --ghi (hợp nhất, nhật ký, biên bản) → 0 · auth khi còn 25 giá trị chờ → 15
//   · doi-chieu-gia-tri: đề xuất (Kế toán) → BGĐ duyệt → áp dụng cả 25 → trang-thai 0 · tach lần 2 (0 ghi) → biên bản mới → auth → 0 · quét lại → 0.
// Chạy trong emulators:exec (Firestore + Auth) với --project demo-legacy-dich:  node qa-emulator/legacy-emulator.mjs --thu-muc <thư mục lần chạy>
import { spawnSync } from 'node:child_process'; import { mkdirSync, writeFileSync, readdirSync, existsSync, renameSync } from 'node:fs'; import { join, dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const SC = resolve(dirname(fileURLToPath(import.meta.url)), '..'), arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const FH = process.env.FIRESTORE_EMULATOR_HOST, AH = process.env.FIREBASE_AUTH_EMULATOR_HOST; if (!/^(127\.0\.0\.1|localhost):\d+$/.test(FH || '') || !/^(127\.0\.0\.1|localhost):\d+$/.test(AH || '')) { console.error('Cần Firestore + Auth Emulator cục bộ'); process.exit(2); }
const DIR = resolve(arg('--thu-muc') || 'legacy-out'), TEP_BB = join(DIR, 'bien-ban-legacy.json'); if (existsSync(TEP_BB)) { console.error('Đã có biên bản – dùng thư mục mới'); process.exit(21); }
const KHO = join(DIR, 'Kho sao lưu'), BC = join(DIR, 'bao-mat', 'bao-cao-tach.enc'), NK = join(DIR, 'bao-mat', 'nhat-ky-tach.enc'), BB = join(DIR, 'bien-ban-tach.json'); mkdirSync(KHO, { recursive: true });
const NG = 'demo-legacy-nguon', DI = 'demo-legacy-dich', KHOA = 'khoa-dien-tap-legacy-2027', env = { ...process.env, SAO_LUU_KHOA: KHOA, ARCOTEK_KHOA_AUTH: KHOA, ARCOTEK_KHOA_BAO_CAO: KHOA };
const KQ = [], kiem = (ten, dk, ct = '') => { KQ.push({ ten, dat: !!dk, ct: String(ct).slice(0, 300) }); console.log(`${dk ? 'ĐẠT' : 'KHÔNG ĐẠT'}  ${ten}${ct ? ' – ' + String(ct).slice(0, 200) : ''}`); };
const cli = (file, a, nhan) => { const r = spawnSync(process.execPath, [join(SC, file), ...a], { encoding: 'utf8', env, cwd: DIR }); writeFileSync(join(DIR, `log-${nhan}.txt`), (r.stdout || '') + (r.stderr || '')); return { ma: r.status, out: (r.stdout || '') + (r.stderr || '') }; };
const { initializeApp } = await import('firebase-admin/app'), { getFirestore, FieldValue } = await import('firebase-admin/firestore'), { getAuth } = await import('firebase-admin/auth');
const app = p => initializeApp({ projectId: p }, p);
// ---- nguồn: dữ liệu kiểu 2.3.5 ----
{ const { taoDuLieu, NHAN_SU } = await import('../tai-chinh/cu/du-lieu-pccc-4f0920b.mjs'), a = app(NG), db = getFirestore(a), au = getAuth(a);
  await db.doc('system/theo_doi').set({ batBuoc: true, tuLuc: FieldValue.serverTimestamp(), _u: FieldValue.serverTimestamp() });
  let b = db.batch(), n = 0; for (const [p, d] of taoDuLieu({}).docs) { b.set(db.doc(p), { ...d, _u: FieldValue.serverTimestamp() }); if (++n % 400 === 0) { await b.commit(); b = db.batch(); } } await b.commit();
  for (const u of NHAN_SU) await au.createUser({ uid: u.uid, email: u.email, displayName: u.ten, password: 'Cu-' + u.uid + '-2027', emailVerified: true });
  for (const k of ['quet-cau-truc', 'full', 'quet-cau-truc']) { const r = cli('sao-luu.mjs', ['--project', NG, '--kieu', k, '--thu-muc', KHO], 'sao-luu-' + k + '-' + Date.now()); kiem(`nguồn: sao-luu ${k}`, [0, 6].includes(r.ma), 'mã ' + r.ma); }
  const ra = cli('auth/auth-cli.mjs', ['kiem-ke', '--project', NG, '--kho', KHO], 'auth-kiem-ke'); kiem('nguồn: kiểm kê tài khoản mã hóa', [0, 6].includes(ra.ma), 'mã ' + ra.ma); }
// ---- đích ----
const a = app(DI), db = getFirestore(a), au = getAuth(a); kiem('đích TRỐNG trước khôi phục', !(await db.listCollections()).length && !(await au.listUsers()).users.length);
const tepAu = join(KHO, 'AUTH', readdirSync(join(KHO, 'AUTH')).filter(f => /^tai-khoan-.*\.enc$/.test(f) && !/lien-ket|bam/.test(f)).sort().pop());
let r = cli('khoi-phuc.mjs', ['--project', DI, '--thu-muc', KHO, '--che-do', 'A', '--khac-project', '--ghi'], '1-khoi-phuc-thuong'); kiem('khôi phục thường bị chặn (mã 13) – bản sao có tiền trong tài liệu chung', r.ma === 13, 'mã ' + r.ma);
kiem('sau khi bị chặn: đích vẫn TRỐNG', !(await db.listCollections()).length);
r = cli('khoi-phuc.mjs', ['--project', DI, '--thu-muc', KHO, '--che-do', 'A', '--khac-project', '--ghi', '--dich-co-lap'], '2-khoi-phuc-co-lap'); kiem('khôi phục vào đích cô lập → mã 9 (CHƯA SẠCH)', r.ma === 9, 'mã ' + r.ma);
r = cli('auth/auth-cli.mjs', ['khoi-phuc', '--project', DI, '--tep', tepAu, '--ghi'], '3-auth-truoc-tach'); kiem('khôi phục tài khoản TRƯỚC khi tách → mã 14', r.ma === 14 && !(await au.listUsers()).users.length, 'mã ' + r.ma);
r = cli('tai-chinh/tach-tai-chinh.mjs', ['tach', '--project', DI, '--ghi', '--bao-cao', BC, '--nhat-ky', NK, '--bien-ban', BB], '4-tach'); kiem('tách + hợp nhất + đối soát độc lập → mã 0', r.ma === 0, r.out.split('\n').filter(l => /ĐỐI SOÁT|ĐÃ GHI|KẾ HOẠCH/.test(l)).join(' | '));
r = cli('auth/auth-cli.mjs', ['khoi-phuc', '--project', DI, '--tep', tepAu, '--ghi', '--bien-ban-tai-chinh', BB], '5-auth-con-gia-tri-cho'); kiem('khôi phục tài khoản khi còn giá trị chưa xử lý → mã 15', r.ma === 15 && !(await au.listUsers()).users.length, 'mã ' + r.ma + ' ' + r.out.split('\n').filter(l => /biên bản/.test(l)).join(' '));
// ---- xử lý từng giá trị chưa có nơi nhận ----
r = cli('tai-chinh/doi-chieu-gia-tri.mjs', ['danh-sach', '--project', DI, '--bao-cao', BC, '--nguoi', 'u-tk'], '6-danh-sach-tk'); kiem('Thiết kế xem danh sách: giá trị bị ẩn (***)', r.out.includes('***') && !/ = \d{4,}/.test(r.out), r.out.split('\n')[0]);
r = cli('tai-chinh/doi-chieu-gia-tri.mjs', ['danh-sach', '--project', DI, '--bao-cao', BC, '--nguoi', 'u-kt'], '7-danh-sach-kt'); const cho = r.out.split('\n').filter(l => /^\w{12} \[[EFG]\] cho /.test(l)).map(l => ({ ma: l.slice(0, 12), nhom: l[14] }));
kiem('Kế toán xem danh sách: 81 giá trị, 25 chờ xử lý (nhóm E/F)', r.out.startsWith('81 giá trị') && cho.length === 25, r.out.split('\n')[0]);
let loi = 0; for (const x of cho) { const c = x.nhom === 'F' ? 'tinh-lai' : 'luu-tru';
  if (cli('tai-chinh/doi-chieu-gia-tri.mjs', ['de-xuat', '--project', DI, '--bao-cao', BC, '--nguoi', 'u-kt', '--ma', x.ma, '--cach', c, '--ly-do', 'Đối chiếu LEGACY'], 'de-xuat-' + x.ma).ma) loi++;
  if (cli('tai-chinh/doi-chieu-gia-tri.mjs', ['duyet', '--project', DI, '--bao-cao', BC, '--nguoi', 'u-bgd', '--ma', x.ma, '--ly-do', 'Đã kiểm'], 'duyet-' + x.ma).ma) loi++;
  if (cli('tai-chinh/doi-chieu-gia-tri.mjs', ['ap-dung', '--project', DI, '--bao-cao', BC, '--nguoi', 'u-kt', '--ma', x.ma], 'ap-dung-' + x.ma).ma) loi++; }
kiem('xử lý 25 giá trị (đề xuất → BGĐ duyệt → áp dụng) không lỗi', !loi, loi + ' lỗi');
r = cli('tai-chinh/doi-chieu-gia-tri.mjs', ['trang-thai', '--project', DI, '--bao-cao', BC], '8-trang-thai'); kiem('trạng thái: 0 giá trị chờ (mã 0)', r.ma === 0, r.out.split('\n')[0]);
r = cli('tai-chinh/tach-tai-chinh.mjs', ['tach', '--project', DI, '--ghi', '--bao-cao', BC, '--nhat-ky', NK, '--bien-ban', BB], '9-tach-lan-2'); kiem('tách lần 2: 0 lệnh ghi, đối soát vẫn đạt, biên bản mới', r.ma === 0 && /ĐÃ GHI 0 lệnh/.test(r.out), r.out.split('\n').filter(l => /ĐÃ GHI|ĐỐI SOÁT/.test(l)).join(' | '));
// ---- GĐ 2.3.5.3 (P1): cổng xác minh BẰNG CHỨNG – thiếu kho lưu trữ phải KHÓA, phục hồi từ bản sao độc lập rồi mới mở ----
const BS = join(DIR, 'ban-sao-doc-lap'); r = cli('tai-chinh/xac-minh-bang-chung.mjs', ['sao-ban-sao', '--bao-cao', BC, '--thu-muc', BS], '9b-ban-sao'); kiem('lập bản sao độc lập bằng chứng (manifest HMAC)', r.ma === 0, r.out.trim());
r = cli('auth/auth-cli.mjs', ['khoi-phuc', '--project', DI, '--tep', tepAu, '--ghi', '--bien-ban-tai-chinh', BB], '9c-auth-thieu-bao-cao'); kiem('khôi phục tài khoản KHÔNG kèm --bao-cao → mã 16', r.ma === 16 && !(await au.listUsers()).users.length, 'mã ' + r.ma);
renameSync(BC + '.luu-tru.enc', BC + '.luu-tru.enc.mat'); r = cli('auth/auth-cli.mjs', ['khoi-phuc', '--project', DI, '--tep', tepAu, '--ghi', '--bien-ban-tai-chinh', BB, '--bao-cao', BC], '9d-auth-mat-luu-tru');
kiem('MẤT .luu-tru.enc → khôi phục tài khoản bị KHÓA (mã 16, LT_MAT), không tài khoản nào được tạo', r.ma === 16 && /LT_MAT/.test(r.out) && !(await au.listUsers()).users.length, 'mã ' + r.ma);
r = cli('tai-chinh/xac-minh-bang-chung.mjs', ['mo-lai', '--project', DI, '--bao-cao', BC], '9e-mo-lai-thieu'); kiem('mo-lai khi thiếu bằng chứng → mã 16, GIỮ bảo trì', r.ma === 16 && (await db.doc('system/bao_tri').get()).data().active === true, 'mã ' + r.ma);
r = cli('tai-chinh/xac-minh-bang-chung.mjs', ['khoi-phuc-tu-ban-sao', '--bao-cao', BC, '--thu-muc', BS], '9f-phuc-hoi-ban-sao'); kiem('phục hồi bằng chứng từ bản sao độc lập → mã 0', r.ma === 0, r.out.trim());
r = cli('tai-chinh/xac-minh-bang-chung.mjs', ['khoi-phuc-tu-ban-sao', '--bao-cao', BC, '--thu-muc', BS], '9g-phuc-hoi-lai'); kiem('chạy lại phục hồi → 0 tệp chép (không nhân đôi)', r.ma === 0 && /chép 0/.test(r.out), r.out.trim());
r = cli('tai-chinh/xac-minh-bang-chung.mjs', ['kiem', '--project', DI, '--bao-cao', BC, '--json', join(DIR, 'xac-minh-bang-chung.json')], '9h-kiem'); kiem('xác minh bằng chứng: 56 chuyển + 18 tính lại + 7 lưu trữ → mã 0', r.ma === 0 && /chuyển 56\/56 · tính lại theo chứng từ 18\/18 · lưu trữ 7\/7/.test(r.out), r.out.split('\n').slice(0, 2).join(' | '));
r = cli('auth/auth-cli.mjs', ['khoi-phuc', '--project', DI, '--tep', tepAu, '--ghi', '--bien-ban-tai-chinh', BB, '--bao-cao', BC], '10-auth-sau'); kiem('khôi phục tài khoản sau khi xử lý xong → mã 0', r.ma === 0 && (await au.listUsers()).users.length >= 8, 'mã ' + r.ma);
r = cli('tai-chinh/tach-tai-chinh.mjs', ['quet', '--project', DI], '11-quet'); kiem('quét lại: SẠCH (mã 0)', r.ma === 0, 'mã ' + r.ma);
r = cli('tai-chinh/xac-minh-bang-chung.mjs', ['mo-lai', '--project', DI, '--bao-cao', BC], '12-mo-lai'); kiem('mo-lai sau khi đủ bằng chứng → mã 0, tắt bảo trì', r.ma === 0 && (await db.doc('system/bao_tri').get()).data().active === false, 'mã ' + r.ma);
const dat = KQ.filter(x => x.dat).length; writeFileSync(TEP_BB, JSON.stringify({ luc: new Date().toISOString(), moiTruong: `Firestore ${FH} + Auth ${AH}`, nguon: NG, dich: DI, dat, tong: KQ.length, ket_qua: KQ }, null, 1));
console.log(`\nLEGACY: ${dat}/${KQ.length}`); process.exit(dat === KQ.length ? 0 : 1);
