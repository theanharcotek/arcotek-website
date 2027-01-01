// ARCOTEK FULL DISASTER RECOVERY TEST – bản EMULATOR THẬT (GĐ 2.3.5). Firestore Emulator + Auth Emulator + Rules thật (security/firestore.rules) + SDK máy khách.
// Drive: adapter GIẢ LẬP trên đĩa (chưa có Drive thử thật) → phần tệp ghi "PASS MÔ PHỎNG". CHƯA CHẠY trong môi trường Claude (tải Emulator bị chặn 403).
// Cách chạy đúng kịch bản "dừng hẳn nguồn → Emulator MỚI": full-dr/chay-full-dr-emulator.sh (2 phiên emulators:exec riêng). Hoặc 1 phiên:
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8197 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9197 node full-dr/full-dr-emulator.mjs --thu-muc <dir> [--pha nguon|dich|tat-ca]
// pha nguon: dựng hệ thống + kiểm kê + toàn bộ + gia tăng + kiểm theo nhóm + kiểm kê cây + tài khoản + Drive + cấu hình → <dir>. pha dich: Emulator TRỐNG → khôi phục + đối chiếu +
// đăng nhập 8 tài khoản qua REST + SDK máy khách đọc theo Rules + nghiệp vụ lại + khôi phục lần hai → <dir>/bien-ban-emulator.json. tat-ca (1 phiên): giữa hai pha XÓA SẠCH nguồn qua REST Emulator.
// Chỉ project demo-*. Mã thoát 0 = mọi phép kiểm ĐẠT.
import { spawnSync } from 'node:child_process'; import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs'; import { join, dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const HERE = dirname(fileURLToPath(import.meta.url)), SC = join(HERE, '..'), REPO = join(SC, '..', '..'), arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const FH = process.env.FIRESTORE_EMULATOR_HOST, AH = process.env.FIREBASE_AUTH_EMULATOR_HOST; if (!FH || !AH) { console.error('Cần FIRESTORE_EMULATOR_HOST và FIREBASE_AUTH_EMULATOR_HOST (Emulator trống)'); process.exit(2); }
const DIR = resolve(arg('--thu-muc') || join(process.cwd(), 'full-dr-emulator-out')), PHA = arg('--pha') || 'tat-ca', NG = 'demo-arcotek-nguon', DI = 'demo-arcotek-dich', KHOA = 'khoa-dien-tap-emulator-2027-arcotek';
// GĐ 2.3.5.2: biên bản RIÊNG cho từng pha (bien-ban-emulator-nguon.json / -dich.json / -tat-ca.json); đã tồn tại → dừng (không ghi đè biên bản cũ).
const TEP_BB = join(DIR, `bien-ban-emulator-${PHA}.json`); if (existsSync(TEP_BB)) { console.error('Biên bản pha ' + PHA + ' đã có tại ' + TEP_BB + ' – dùng thư mục mới cho mỗi lần chạy'); process.exit(21); }
const T_BAT_DAU = new Date().toISOString();
function ghiBienBan() { mkdirSync(DIR, { recursive: true }); const dat = KQ.filter(x => x.dat).length; writeFileSync(TEP_BB, JSON.stringify({ luc: new Date().toISOString(), batDau: T_BAT_DAU, moiTruong: `Firestore Emulator ${FH} + Auth Emulator ${AH}; Drive GIẢ LẬP`, pha: PHA, project: PHA === 'nguon' ? NG : PHA === 'dich' ? DI : NG + '→' + DI, dat, tong: KQ.length, ket_qua: KQ }, null, 1)); }
const KHO = join(DIR, 'Kho sao lưu'); mkdirSync(KHO, { recursive: true });
const KQ = [], kiem = (ten, dk, ct = '') => { KQ.push({ ten, dat: !!dk, ct: String(ct).slice(0, 400) }); console.log((dk ? 'ĐẠT       ' : 'KHÔNG ĐẠT ') + ten + (ct ? ' | ' + String(ct).slice(0, 300) : '')); };
const env = { ...process.env, SAO_LUU_KHOA: KHOA, ARCOTEK_KHOA_AUTH: KHOA, ARCOTEK_KHOA_DRIVE: KHOA };
const cli = (file, a, nhan = file) => { const t = Date.now(), r = spawnSync(process.execPath, [join(SC, file), ...a], { encoding: 'utf8', env, cwd: DIR }); writeFileSync(join(DIR, `log-${nhan.replace(/\W+/g, '-')}-${t}.txt`), (r.stdout || '') + (r.stderr || '')); return { ma: r.status, ms: Date.now() - t, out: (r.stdout || '') + (r.stderr || '') }; };
const sha = x => createHash('sha256').update(x).digest('hex');
const { initializeApp } = await import('firebase-admin/app'), { getFirestore, FieldValue, Timestamp, GeoPoint } = await import('firebase-admin/firestore'), { getAuth } = await import('firebase-admin/auth');
const app = p => initializeApp({ projectId: p }, p), U = () => FieldValue.serverTimestamp();
const norm = x => x instanceof Timestamp ? ['ts', x.seconds, x.nanoseconds] : x instanceof GeoPoint ? ['geo', x.latitude, x.longitude] : Buffer.isBuffer(x) ? ['b', x.toString('hex')] : x && x.firestore && x.path ? ['ref', x.path] : Array.isArray(x) ? x.map(norm) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, norm(x[k])])) : x;
/** Kiểm kê độc lập qua listDocuments (gồm cha ảo) – không dùng thư viện sao lưu. */
async function kiemKe(db) { const rows = {}, q = [...await db.listCollections()]; while (q.length) { const c = q.shift(); for (const ref of await c.listDocuments()) { const s = await ref.get(); if (s.exists) { const { _u, ...d } = s.data(); rows[ref.path] = norm(d); } q.push(...await ref.listCollections()); } } return rows; }
const tong = rows => { const s = (re, f) => Object.entries(rows).filter(([p]) => re.test(p)).reduce((a, [, d]) => a + (+f(d) || 0), 0);
  return { taiLieu: Object.keys(rows).length, soLuongVatTu: s(/^items\/[^/]+$/, d => d.qty), giaTriTonKho: s(/^item_costs\/[^/]+$/, d => d.value), giaVonXuat: s(/^stock_move_costs\/[^/]+$/, d => (d.lines || []).reduce((a, l) => a + (+l.vOut || 0), 0)), giaTriHopDong: s(/^project_fin\/[^/]+$/, d => (d.contracts || []).reduce((a, c) => a + (+c.total || 0), 0)), duToan: s(/^project_budget\//, d => d.amount), camKet: s(/^project_costs\//, d => d.kind === 'cam-ket' ? d.amount : 0),
    thucTe: s(/^project_costs\//, d => d.kind === 'thuc-te' ? d.amount : 0), daThanhToan: s(/^fin_tx\//, d => ['thanh-toan', 'dao-but-toan'].includes(d.kind) ? d.amount : 0), congNo: s(/^project_fin\//, d => d.debt), tamUng: s(/^fin_tx\//, d => d.kind === 'tam-ung' ? d.amount : 0), hoanUng: s(/^fin_tx\//, d => d.kind === 'hoan-ung' ? d.amount : 0) }; };
async function xoaSachNguon() { await fetch(`http://${FH}/emulator/v1/projects/${NG}/databases/(default)/documents`, { method: 'DELETE' }); await fetch(`http://${AH}/emulator/v1/projects/${NG}/accounts`, { method: 'DELETE' }); }

if (PHA === 'nguon' || PHA === 'tat-ca') {
  const { taoDuLieu, ganTep, NHAN_SU, hoanThienSeed } = await import('./du-lieu-pccc.mjs'), DR = await import('../drive/drive-lib.mjs'), { taoDriveGiaLap } = await import('../drive/drive-gia-lap.mjs');
  const a = app(NG), db = getFirestore(a), au = getAuth(a), { docs, tep } = taoDuLieu({ quyMo: 'nho' });
  const drv = taoDriveGiaLap({ thuMucDia: join(DIR, 'drive-nguon') }), goc = drv.goc('ARCOTEK-THU-NGHIEM'), tm = {};
  for (const f of tep) { tm[f.thuMuc] = tm[f.thuMuc] || drv.thuMuc(f.thuMuc, goc); f.id = f.googleDoc ? drv.themDoc(f.ten, tm[f.thuMuc], f.noiDung, f.mime) : drv.them(f.ten, tm[f.thuMuc], f.noiDung, f.mime); }
  ganTep(docs, tep); const S = hoanThienSeed(docs, U); await db.doc('system/theo_doi').set(S.get('system/theo_doi'));   // GĐ 2.3.5.3: cùng hàm seed với bộ thử Rules
  let b = db.batch(), n = 0; for (const [p, d] of S) { if (p === 'system/theo_doi') continue; b.set(db.doc(p), d); if (++n % 400 === 0) { await b.commit(); b = db.batch(); } } await b.commit();
  for (const u of NHAN_SU) await au.createUser({ uid: u.uid, email: u.email, displayName: u.ten, password: 'NguonCu-' + u.uid + '-2027', emailVerified: true });
  await au.createUser({ uid: 'u-nghi', email: 'danghi@arcotek.test', displayName: 'Đã nghỉ', disabled: true });
  const sl = (k, ok = [0]) => { const r = cli('sao-luu.mjs', ['--project', NG, '--kieu', k, '--thu-muc', KHO], 'sao-luu-' + k); kiem(`sao-luu ${k} (mã ${r.ma}, ${r.ms} ms)`, ok.includes(r.ma), r.out.split('\n').slice(-3).join(' ')); return r; };
  const truoc = await kiemKe(db); writeFileSync(join(DIR, 'kiem-ke-truoc-su-co.json'), JSON.stringify(truoc));
  sl('quet-cau-truc', [0, 6]); sl('full'); sl('quet-cau-truc', [0, 6]);
  { const { taoViec } = await import('./du-lieu-pccc.mjs'), [, t] = taoViec({ id: 'viec-moi-sau-toan-bo', projectId: 'ACT-2027-001', project: 'CT 1', title: 'Việc phát sinh sau bản toàn bộ', assignerUid: 'u-qlct', assigneeUid: 'u-tc', buoc: [{ name: 'Thi công' }], t0: Date.now() }); await db.doc('tasks/viec-moi-sau-toan-bo').set({ ...t, _u: U() }); }
  await db.doc('fin_tx/TT-003').set({ kind: 'thanh-toan', amount: 7.5e6, projectId: 'ACT-2027-003', _u: U() }); await new Promise(r => setTimeout(r, 1500));
  const moc = await kiemKe(db); writeFileSync(join(DIR, 'nguon-tai-moc.json'), JSON.stringify(moc)); writeFileSync(join(DIR, 'chi-tieu-moc.json'), JSON.stringify(tong(moc)));
  sl('incr'); sl('kiem-nhom', [0, 6]); sl('quet-cau-truc', [0, 6]);
  await db.doc('system/sao_luu').set({ lastAt: Date.now(), by: 'script' }, { merge: true });   // vận hành – sau mốc
  const ra = cli('auth/auth-cli.mjs', ['kiem-ke', '--project', NG, '--kho', KHO], 'auth-kiem-ke'); kiem('kiểm kê tài khoản mã hóa', [0, 6].includes(ra.ma), ra.out.split('\n').pop());
  const K = DR.moKho(KHO, KHOA), rD = await DR.saoLuuDrive(drv, K, { goc, thamChieu: DR.timThamChieu(docs) });
  kiem('sao lưu Drive (GIẢ LẬP)', rD.loi.length === 0 && rD.taiMoi === tep.length, `mới ${rD.taiMoi}/${tep.length}`);
  writeFileSync(join(DIR, 'tep-nguon.json'), JSON.stringify(tep.filter(f => !f.googleDoc).map(f => ({ id: f.id, ten: f.ten, sha: sha(f.noiDung), size: f.noiDung.length }))));
  mkdirSync(join(KHO, 'CONFIG'), { recursive: true }); const cf = ['security/firestore.rules', 'security/firebase.json'].map(r => { const b0 = readFileSync(join(REPO, r)); writeFileSync(join(KHO, 'CONFIG', r.replace('/', '__')), b0); return { r, sha: sha(b0) }; });
  writeFileSync(join(KHO, 'CONFIG', 'manifest.json'), JSON.stringify(cf));
  if (PHA === 'tat-ca') { await xoaSachNguon(); const con = await kiemKe(db), tk = (await au.listUsers()).users.length; kiem('NGUỒN ĐÃ BỊ HỦY (CSDL + tài khoản)', !Object.keys(con).length && tk === 0, `${Object.keys(con).length} tài liệu, ${tk} tài khoản còn lại`); }
}
if (PHA === 'dich' || PHA === 'tat-ca') {
  const DR = await import('../drive/drive-lib.mjs'), { taoDriveGiaLap } = await import('../drive/drive-gia-lap.mjs'), { NHAN_SU } = await import('./du-lieu-pccc.mjs'), { kiemNoiTai } = await import('../doi-soat-lib.mjs');
  const a = app(DI), db = getFirestore(a), au = getAuth(a), conFs = Object.keys(await kiemKe(db)).length, conTk = (await au.listUsers()).users.length, conGoc = (await db.listCollections()).length;
  kiem('đích TRỐNG trước khi khôi phục (kiểm kê cây + collection gốc + tài khoản)', !conFs && !conTk && !conGoc, `${conFs} tài liệu, ${conGoc} collection gốc, ${conTk} tài khoản`);
  if (conFs || conTk || conGoc) { ghiBienBan(); console.error('ĐÍCH KHÔNG TRỐNG – DỪNG, không khôi phục, không tái sử dụng dữ liệu cũ'); process.exit(1); }
  const tepAu = readdirSync(join(KHO, 'AUTH')).filter(f => /^tai-khoan-\d{4}-\d\d-\d\d\.enc$/.test(f)).sort().pop();
  // GĐ 2.3.5.1: THỨ TỰ BẮT BUỘC Firestore → quét tài chính → Auth (auth-cli tự quét lại). Auth khi Firestore đích còn TRỐNG: không có gì để kiểm → được; thứ tự vẫn Firestore trước.
  const r2 = cli('khoi-phuc.mjs', ['--project', DI, '--thu-muc', KHO, '--che-do', 'A', '--khac-project', '--ghi'], 'khoi-phuc-fs'); kiem('khôi phục Firestore (mã 0)', r2.ma === 0, r2.out.split('\n').slice(-2).join(' '));
  const rq = cli('tai-chinh/tach-tai-chinh.mjs', ['danh-dau', '--project', DI], 'tai-chinh-danh-dau'); kiem('quét tài chính sau khôi phục: 0 trường sai chỗ (mã 0)', rq.ma === 0, rq.out.split('\n').slice(-2).join(' '));
  const r1 = cli('auth/auth-cli.mjs', ['khoi-phuc', '--project', DI, '--tep', join(KHO, 'AUTH', tepAu), '--ghi'], 'auth-khoi-phuc'); kiem('khôi phục tài khoản (Auth Emulator, giữ UID)', r1.ma === 0, r1.out.split('\n').pop());
  const K = DR.moKho(KHO, KHOA), KK = JSON.parse(readFileSync(K.kiemKe, 'utf8')), drvD = taoDriveGiaLap({ thuMucDia: join(DIR, 'drive-dich') }), gocD = drvD.goc('ARCOTEK-KHOI-PHUC');
  const rd = await DR.khoiPhucDrive(drvD, K, { ids: DR.chonTep(KK, { tatCa: true }), thuMucDich: gocD, bangAnhXa: join(DIR, 'anh-xa-id.json') }); kiem('khôi phục tệp (Drive GIẢ LẬP)', rd.loi.length === 0, `${rd.daTai} tệp`);
  const sau0 = new Map(); for (const [p, d] of Object.entries(await kiemKe(db))) sau0.set(p, (await db.doc(p).get()).data());
  const lk = await DR.capNhatLienKet(db, sau0, rd.anhXa, { duAn: DI, ghi: true }); kiem('cập nhật liên kết File ID trên CSDL phục hồi cô lập', lk.conCu.length === 0, `${lk.soCho} chỗ / ${lk.soDoc} tài liệu`);
  const cfOk = JSON.parse(readFileSync(join(KHO, 'CONFIG', 'manifest.json'), 'utf8')).every(x => sha(readFileSync(join(KHO, 'CONFIG', x.r.replace('/', '__')))) === x.sha); kiem('cấu hình + Rules đúng SHA-256', cfOk);
  // ĐỐI CHIẾU tại mốc (đổi ngược id tệp)
  const moc = JSON.parse(readFileSync(join(DIR, 'nguon-tai-moc.json'), 'utf8')), inv = Object.fromEntries(Object.entries(rd.anhXa.tep).map(([o, v]) => [v.idMoi, o])), re = new RegExp(Object.keys(inv).join('|') || '(?!)', 'g');
  const dich = Object.fromEntries(Object.entries(await kiemKe(db)).map(([p, d]) => [p, JSON.parse(JSON.stringify(d).replace(re, m => inv[m]))]));
  const bo = p => /^system\/sao_luu$|^_khoa_khoi_phuc/.test(p), thieu = Object.keys(moc).filter(p => !bo(p) && !(p in dich)), thua = Object.keys(dich).filter(p => !bo(p) && !(p in moc)), khac = Object.keys(moc).filter(p => !bo(p) && p in dich && JSON.stringify(moc[p]) !== JSON.stringify(dich[p]));
  kiem('ĐỐI CHIẾU từng đường dẫn + nội dung + kiểu (0 thiếu / thừa / khác)', !thieu.length && !thua.length && !khac.length, JSON.stringify({ thieu: thieu.slice(0, 3), thua: thua.slice(0, 3), khac: khac.slice(0, 3) }));
  // GĐ 2.3.5.3: ĐỐI CHIẾU HAI CHIỀU theo NHÓM (tài khoản, phân quyền, công trình, công việc, kho, đơn từ, tài chính, liên kết, trao đổi, lịch sử, tệp) – thiếu / thừa / khác
  { const { doiChieuHaiChieu, tomTat } = await import('../doi-chieu-hai-chieu.mjs'), tkD = (await au.listUsers()).users.map(u => ({ uid: u.uid, disabled: u.disabled }));
    const tkN = [...NHAN_SU.map(u => ({ uid: u.uid, disabled: false })), { uid: 'u-nghi', disabled: true }], dc = doiChieuHaiChieu(moc, dich, { bo, taiKhoan: { nguon: tkN, dich: tkD } });
    writeFileSync(join(DIR, 'doi-chieu-hai-chieu.json'), JSON.stringify(dc, null, 1)); kiem('ĐỐI CHIẾU HAI CHIỀU theo nhóm + tài khoản + tệp + liên kết (0 thiếu / thừa / khác)', dc.dat, tomTat(dc)); }
  const C0 = JSON.parse(readFileSync(join(DIR, 'chi-tieu-moc.json'), 'utf8')), C1 = tong(dich), lech = Object.keys(C0).filter(k => k !== 'taiLieu' && C0[k] !== C1[k]); kiem('chỉ tiêu tài chính / kho khớp', !lech.length, lech.join());
  const noiTai = kiemNoiTai(new Map([...sau0])); kiem('đối soát nghiệp vụ nội tại (B-01..B-08)', !noiTai.length, JSON.stringify(noiTai.slice(0, 2)));
  const tepNguon = JSON.parse(readFileSync(join(DIR, 'tep-nguon.json'), 'utf8')); let tepDat = 0; for (const f of tepNguon) { const v = rd.anhXa.tep[f.id]; if (!v) continue; const m = await drvD.meta(v.idMoi), b0 = await drvD.taiKhoang(v.idMoi, 0, +m.size - 1); if (sha(b0) === f.sha && b0.length === f.size) tepDat++; }
  kiem('tệp: số lượng / dung lượng / SHA-256', tepDat === tepNguon.length, `${tepDat}/${tepNguon.length}`);
  // ĐĂNG NHẬP qua REST Auth Emulator: đặt mật khẩu bằng mã đặt lại (oobCode), rồi signInWithPassword
  const API = `http://${AH}/identitytoolkit.googleapis.com/v1`, oob = async () => (await (await fetch(`http://${AH}/emulator/v1/projects/${DI}/oobCodes`)).json()).oobCodes || [];
  let dn = 0; const token = {}, saiDuAn = [];
  for (const u of NHAN_SU) { const thu0 = await (await fetch(`${API}/accounts:signInWithPassword?key=fake`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: u.email, password: '123456', returnSecureToken: true }) })).json();
    await au.generatePasswordResetLink(u.email); const c = (await oob()).filter(x => x.email === u.email && x.requestType === 'PASSWORD_RESET').pop();
    if (c) await fetch(`${API}/accounts:resetPassword?key=fake`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ oobCode: c.oobCode, newPassword: 'Rieng-' + u.uid + '-2027!' }) });
    const s = await (await fetch(`${API}/accounts:signInWithPassword?key=fake`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: u.email, password: 'Rieng-' + u.uid + '-2027!', returnSecureToken: true }) })).json();
    const pl = s.idToken ? JSON.parse(Buffer.from(s.idToken.split('.')[1], 'base64url').toString()) : {}; if (s.idToken && (pl.aud !== DI || pl.user_id !== u.uid)) saiDuAn.push(`${u.uid}: aud ${pl.aud}`);   // chỉ đọc aud/user_id, KHÔNG ghi token
    if (s.idToken && !thu0.idToken && pl.aud === DI) { dn++; token[u.uid] = 'Rieng-' + u.uid + '-2027!'; } }
  kiem('REST Auth: mọi phiên thuộc đúng project đích ' + DI + ' (kiểm aud + user_id)', !saiDuAn.length, saiDuAn.join('; '));
  const nghi = await (await fetch(`${API}/accounts:signInWithPassword?key=fake`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'danghi@arcotek.test', password: 'x', returnSecureToken: true }) })).json();
  kiem('đăng nhập 8 tài khoản sau phục hồi (không mật khẩu mặc định); tài khoản nghỉ việc bị chặn', dn === 8 && !nghi.idToken, `${dn}/8`);
  // SDK MÁY KHÁCH + RULES THẬT: đúng quyền / ngoài quyền
  const { initializeApp: iaC } = await import('firebase/app'), { getAuth: gaC, connectAuthEmulator, signInWithEmailAndPassword, signOut } = await import('firebase/auth'), { getFirestore: gfC, connectFirestoreEmulator, doc: dC, getDoc: gdC, setDoc: sdC, serverTimestamp: stC } = await import('firebase/firestore');
  const ca = iaC({ projectId: DI, apiKey: 'fake' }, 'client'), cAuth = gaC(ca), cDb = gfC(ca); connectAuthEmulator(cAuth, 'http://' + AH, { disableWarnings: true }); const [h, p] = FH.split(':'); connectFirestoreEmulator(cDb, h, +p);
  const thu = async (uid, path) => { const u = NHAN_SU.find(x => x.uid === uid); await signInWithEmailAndPassword(cAuth, u.email, token[uid]); try { await gdC(dC(cDb, path)); return 'doc'; } catch (e) { return e.code; } finally { await signOut(cAuth); } };
  const ca1 = await thu('u-tk', 'users/u-tk'), ca2 = await thu('u-tk', 'project_fin/ACT-2027-001'), ca3 = await thu('u-bgd', 'project_fin/ACT-2027-001'), ca4 = await thu('u-qlct', 'tasks/viec-1');
  kiem('Rules thật sau phục hồi: tk đọc hồ sơ mình; tk KHÔNG đọc tài chính; BGĐ đọc tài chính; QLCT đọc việc CT được giao', ca1 === 'doc' && ca2 === 'permission-denied' && ca3 === 'doc' && ca4 === 'doc', JSON.stringify({ ca1, ca2, ca3, ca4 }));
  // NGHIỆP VỤ LẠI qua SDK máy khách + Rules: QLCT tạo việc (dấu _u máy chủ)
  // E3 (2.3.5.1): việc tạo bằng CÙNG hàm dựng dữ liệu của app (taskMembers) – có người giao + người nhận → ghi được; thiếu người giao → bị từ chối. Không nới Rules.
  { const { taoViec } = await import('./du-lieu-pccc.mjs'), u = NHAN_SU.find(x => x.uid === 'u-qlct'), cred = await signInWithEmailAndPassword(cAuth, u.email, token['u-qlct']);
    const tk = await cred.user.getIdTokenResult(); kiem('phiên đăng nhập đúng UID + đúng project đích (không ghi token)', cred.user.uid === 'u-qlct' && tk.claims.aud === DI && tk.claims.user_id === 'u-qlct', `uid ${cred.user.uid} · aud ${tk.claims.aud}`);
    const [, t] = taoViec({ id: 'sau-khoi-phuc-1', projectId: 'ACT-2027-001', project: 'CT 1', title: 'Kiểm tra lại áp lực bơm', assignerUid: 'u-qlct', assigneeUid: 'u-tk', buoc: [{ name: 'Thiết kế' }], t0: Date.now() });
    let kq, kq2; try { await sdC(dC(cDb, 'tasks/sau-khoi-phuc-1'), { ...t, _u: stC() }); kq = 'ghi được'; } catch (e) { kq = e.code; }
    try { await sdC(dC(cDb, 'tasks/sau-khoi-phuc-2'), { ...t, memberUids: ['u-tk'], _u: stC() }); kq2 = 'ghi được'; } catch (e) { kq2 = e.code; }
    await signOut(cAuth);
    kiem('nghiệp vụ lại qua SDK máy khách + Rules: QLCT giao việc (memberUids = người giao + người nhận)', kq === 'ghi được', kq);
    kiem('đối chứng: cùng việc THIẾU người giao trong memberUids → từ chối', kq2 === 'permission-denied', kq2); }
  // KHÔI PHỤC LẦN HAI: phải từ chối / không ghi
  const truoc = JSON.stringify(await kiemKe(db)), r3 = cli('khoi-phuc.mjs', ['--project', DI, '--thu-muc', KHO, '--che-do', 'A', '--khac-project', '--ghi'], 'khoi-phuc-lan-2');
  kiem('khôi phục lần hai: không ghi đè, không ghi trùng', r3.ma !== 0 && JSON.stringify(await kiemKe(db)) === truoc, 'mã ' + r3.ma);
}
const dat = KQ.filter(x => x.dat).length; ghiBienBan();
console.log(`\nTỔNG ${dat}/${KQ.length} – ${dat === KQ.length ? 'PASS EMULATOR (phần tệp: PASS MÔ PHỎNG)' : 'CÓ PHÉP KIỂM KHÔNG ĐẠT'} · biên bản: ${TEP_BB}`); process.exit(dat === KQ.length ? 0 : 1);
