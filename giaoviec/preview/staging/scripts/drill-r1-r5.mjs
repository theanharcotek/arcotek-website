// DIỄN TẬP LIÊN TỤC R0 → R5 (+ R9 mở lại) TRÊN CÙNG MỘT BỘ DỮ LIỆU EMULATOR – GĐ 2.3.3. CHỈ Emulator, project demo-*.
//   1) firebase emulators:start --only firestore --project demo-arcotek-drill   (hoặc dùng run-drill.sh / run-drill.bat)
//   2) FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node drill-seed.mjs --project demo-arcotek-drill
//   3) FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node drill-r1-r5.mjs --project demo-arcotek-drill [--rules-dir ../../security]
// Quyền quản trị CHỈ dùng cho: tạo dữ liệu mẫu (bước riêng), đổi Rules của Emulator, chạy script chuyển đổi / đối soát (như thực tế).
// Đợt chốt, cờ bảo trì, số dư, 3 chữ ký: qua SDK MÁY KHÁCH với tài khoản đúng vai trò – Rules quyết định. Không có chữ ký nào tạo bằng Admin.
// Mỗi bước ghi bằng chứng vào drill-ket-qua/<thời điểm>/ (JSON từng bước, nhật ký, kế hoạch ban đầu + từng lượt, CSV đối soát từng mã).
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc as setDoc0, updateDoc as updateDoc0, collection, serverTimestamp } from 'firebase/firestore';
// GĐ 2.3.4.2 (P0-07): mọi lệnh ghi máy khách mang _u = giờ máy chủ NHƯ app.js (Rules bắt buộc stamped()). Trước đây thiếu → Rules từ chối vì THIẾU _u,
// không phải vì khóa bảo trì → bằng chứng "bị chặn" ở R1/R3/R4/R5 không chứng minh được khóa và R0/R3/R9 thất bại (QA 2.3.4.1, drill.log).
const setDoc = (r, d, o) => o ? setDoc0(r, { ...d, _u: serverTimestamp() }, o) : setDoc0(r, { ...d, _u: serverTimestamp() });
const updateDoc = (r, d) => updateDoc0(r, { ...d, _u: serverTimestamp() });
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, copyFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process'; import { createHash } from 'node:crypto'; import vm from 'node:vm';
import { dirname, join, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
import { obHashes } from './migrate-lib.mjs';
const here = dirname(fileURLToPath(import.meta.url)), arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const host = process.env.FIRESTORE_EMULATOR_HOST; if (!host) { console.error('Chỉ chạy trên Emulator (FIRESTORE_EMULATOR_HOST)'); process.exit(2); }
const P = arg('--project') || 'demo-arcotek-drill'; if (!P.startsWith('demo-')) { console.error('Project diễn tập phải bắt đầu bằng demo-'); process.exit(2); }
const RD = resolve(arg('--rules-dir') || [join(here, '..', '..', 'security'), join(here, '..', 'rules')].find(d => existsSync(join(d, 'firestore.rules.chotso'))) || '.');
const RULES = { main: readFileSync(join(RD, 'firestore.rules'), 'utf8'), maint: readFileSync(join(RD, 'firestore.rules.maint'), 'utf8'), chotso: readFileSync(join(RD, 'firestore.rules.chotso'), 'utf8') };
const OUT = resolve('drill-ket-qua', new Date().toISOString().replace(/[:.]/g, '-')); mkdirSync(join(OUT, 'bang-chung'), { recursive: true });
const [hh, pp] = host.split(':'), env = await initializeTestEnvironment({ projectId: P, firestore: { rules: RULES.main, host: hh, port: +pp } });
const C = u => env.authenticatedContext(u).firestore();
const R = { project: P, rulesDir: RD, rulesSha: Object.fromEntries(Object.entries(RULES).map(([k, v]) => [k, createHash('sha256').update(v).digest('hex')])), buoc: [], loi: [] };
const step = (id, ten, data) => { const x = { id, ten, at: new Date().toISOString(), ...data }; R.buoc.push(x); writeFileSync(join(OUT, `buoc-${id}.json`), JSON.stringify(x, null, 1)); console.log(`[${id}] ${ten}: ${data.dat === false ? 'KHÔNG ĐẠT' : 'đạt'}`); if (data.dat === false) R.loi.push(id + ': ' + ten); return x; };
const tryW = async (label, f) => { try { await f(); return { label, ketQua: 'cho-phep' }; } catch (e) { return { label, ketQua: e.code === 'permission-denied' || /PERMISSION_DENIED/.test(e.message) ? 'bi-chan' : 'loi:' + (e.code || e.message).slice(0, 80) }; } };
async function setRules(name) { const r = await fetch(`http://${host}/emulator/v1/projects/${P}:securityRules`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: RULES[name] }] } }) });
  if (!r.ok) throw Error('Không đổi được Rules Emulator: HTTP ' + r.status + ' ' + (await r.text()).slice(0, 200)); await new Promise(z => setTimeout(z, 300)); R.rulesHienHanh = name; }
// Chứng minh KHÓA: mọi vai trò thử ghi kho / nghiệp vụ / tài khoản / cờ / đợt chốt → phải bị chặn; kênh Apps Script phải từ chối tải lên / gửi thư
async function lockProof(stage) {
  const roles = ['b1', 'k2', 'k1', 'u10', 'u8', 'u3'], rows = [];
  for (const u of roles) { const db = C(u), k = stage + u;
    for (const [label, f] of [
      ['Lập phiếu kho', () => setDoc(doc(db, 'stock_moves', 'L' + k), { type: 'in', byUid: u, createdAt: Date.now(), items: [] })],
      ['Sửa tồn danh mục', () => updateDoc(doc(db, 'items', 'a0000'), { qty: 11 })],
      ['Giao việc', () => setDoc(doc(db, 'tasks', 'L' + k), { title: 'x', memberUids: [u] })],
      ['Sửa việc', () => updateDoc(doc(db, 'tasks', 't1'), { title: 'đổi' })],
      ['Lập phiếu nhận hàng', () => setDoc(doc(db, 'receipts', 'L' + k), { poId: 'f1', mode: 'site', projectId: 'p1', by: u, status: 'dang-ghi', plan: [{ i: 0, qty: 1, price: 1 }], nDone: 0, totDone: 0, ts: serverTimestamp() })],
      ['Ghi chi phí', () => setDoc(doc(db, 'project_costs', 'p1', 'entries', 'm_L' + k), { kind: 'actual', cat: 'vt', amount: 1, by: u, confirmed: false })],
      ['Sửa tài khoản', () => updateDoc(doc(db, 'users', u), { name: 'đổi' })],
      ['Nhắn tin', () => setDoc(doc(db, 'chats', 'L' + k), { members: [u] })],
      ['Đổi cờ bảo trì', () => setDoc(doc(db, 'system', 'bao_tri'), { active: false, by: u, byTs: serverTimestamp() })],
      ['Lập đợt chốt mới', () => setDoc(doc(db, 'chot_so', 'L' + k), { cutoff: 1, openFrom: 2, openUntil: 3, signers: { kho: 'k1', ketoan: 'k2', bgd: 'b1' }, maxItems: 1, status: 'mo', createdBy: u, createdTs: serverTimestamp() })],
    ]) rows.push({ vai: u, ...(await tryW(label, f)) }); }
  const apps = appsScriptCheck();
  const open = rows.filter(r => r.ketQua !== 'bi-chan');
  return { thuGhi: rows.length, biChan: rows.length - open.length, khongBiChan: open, appsScript: apps, dat: !open.length && apps.every(a => a.dat) };
}
// Kênh Apps Script: chạy ĐÚNG Code.gs (vm) – đọc cờ system/bao_tri từ Emulator (REST) rồi quyết định; dịch vụ Google khác giả lập
function syncGet(url) { const r = spawnSync(process.execPath, ['-e', `fetch(${JSON.stringify(url)},{headers:{Authorization:'Bearer owner'}}).then(async r=>process.stdout.write(JSON.stringify({s:r.status,t:await r.text()})))`], { encoding: 'utf8' }); return JSON.parse(r.stdout || '{"s":0,"t":""}'); }
function appsScriptCheck() {
  const dir = [join(here, '..', 'apps-script'), join(here, 'apps-script')].find(d => existsSync(join(d, 'Code.gs'))); if (!dir) return [{ hanhDong: 'thiếu Code.gs', dat: false }];
  const props = { FIREBASE_PROJECT_ID: P, FIREBASE_API_KEY: 'k', DRIVE_ROOT_ID: 'root', FIRESTORE_REST_BASE: `http://${host}/v1/` }, sent = [];
  const folder = () => ({ getFoldersByName: () => ({ hasNext: () => false }), createFolder: () => folder(), createFile: () => { sent.push('file'); return { getId: () => 'F', getName: () => 'x', getSize: () => 1, getMimeType: () => 'x', setSharing() {} }; }, getFiles: () => ({ hasNext: () => false }) });
  const ctx = { console, PropertiesService: { getScriptProperties: () => ({ getProperties: () => props }) },
    UrlFetchApp: { fetch: (url, o) => { if (url.includes('accounts:lookup')) return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ users: [{ localId: 'k2' }] }) };
      if (url.includes('uploadType=resumable')) { sent.push('init'); return { getResponseCode: () => 200, getHeaders: () => ({ Location: 'https://up/x' }), getContentText: () => '' }; }
      const r = syncGet(url); return { getResponseCode: () => r.s, getContentText: () => r.t }; } },
    DriveApp: { Access: { PRIVATE: 'P' }, Permission: { NONE: 'N' }, getFolderById: () => folder() }, Utilities: { getUuid: () => 'S1', base64Decode: s => Buffer.from(s, 'base64'), newBlob: (b, m, n) => ({ b, m, n }) },
    ScriptApp: { getOAuthToken: () => 't' }, CacheService: { getScriptCache: () => ({ put() {}, get: () => null }) }, MailApp: { sendEmail: () => sent.push('mail'), getRemainingDailyQuota: () => 99 },
    ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'j' } }, SpreadsheetApp: {} };
  vm.createContext(ctx); vm.runInContext(readFileSync(join(dir, 'PermModel.gs'), 'utf8') + '\n' + readFileSync(join(dir, 'Code.gs'), 'utf8') + '\nthis.handle_ = handle_;', ctx);
  const data = Buffer.from('x').toString('base64'), out = [];
  for (const [hanhDong, b] of [['upload', { name: 'a', data }], ['init', { action: 'init', name: 'b.pdf', size: 1024 }], ['notify', { action: 'notify', to: ['u3'] }]]) {
    let r; try { r = ctx.handle_({ idToken: 'k2', taskId: 'f1', ...b }); } catch (e) { r = { error: e.message }; }
    out.push({ hanhDong, ketQua: r.error || 'OK', dat: !!r.error && /bảo trì|chốt sổ|trạng thái bảo trì/.test(r.error) }); }
  out.push({ hanhDong: 'không phát sinh tệp / thư', ketQua: sent.join(',') || 'không có', dat: !sent.length });
  return out;
}
const node = (args, extraEnv = {}) => { const r = spawnSync(process.execPath, [join(here, args[0]), ...args.slice(1)], { cwd: OUT, encoding: 'utf8', env: { ...process.env, ...extraEnv } }); return { ma: r.status, ra: (r.stdout || '') + (r.stderr || '') }; };
try {
  // ---------- R0: điều kiện + đợt chốt + cờ bảo trì (Rules chính, SDK máy khách) ----------
  await setRules('main');
  let seedOk = 0; await env.withSecurityRulesDisabled(async ctx => { seedOk = (await getDocs(collection(ctx.firestore(), 'items'))).size; });   // withSecurityRulesDisabled() trả về Promise<void> (không trả kết quả callback) – lấy kết quả qua biến ngoài.
  if (!seedOk) throw Error('Chưa có dữ liệu mẫu – chạy drill-seed.mjs trước');
  const T = Date.now(), DOT = 'CSDRILL' + T.toString(36).toUpperCase(), cutoff = T;
  const csBad = await tryW('Đợt chốt có người ký sai hồ sơ (Thủ kho = NV thi công)', () => setDoc(doc(C('b1'), 'chot_so', DOT + 'X'), { cutoff, openFrom: T, openUntil: T + 3 * 3600e3, signers: { kho: 'u3', ketoan: 'k2', bgd: 'b1' }, maxItems: 5000, status: 'mo', createdBy: 'b1', createdTs: serverTimestamp() }));
  const csLegacy = await tryW('Đợt chốt có người ký là tài khoản cũ chưa có hồ sơ', () => setDoc(doc(C('b1'), 'chot_so', DOT + 'Y'), { cutoff, openFrom: T, openUntil: T + 3 * 3600e3, signers: { kho: 'old1', ketoan: 'k2', bgd: 'b1' }, maxItems: 5000, status: 'mo', createdBy: 'b1', createdTs: serverTimestamp() }));
  const csOk = await tryW('BGĐ lập đợt chốt (Thủ kho k1, Kế toán k2, BGĐ b1)', () => setDoc(doc(C('b1'), 'chot_so', DOT), { cutoff, openFrom: T, openUntil: T + 3 * 3600e3, signers: { kho: 'k1', ketoan: 'k2', bgd: 'b1' }, maxItems: 5000, status: 'mo', createdBy: 'b1', createdTs: serverTimestamp() }));
  const flag = await tryW('BGĐ bật cờ bảo trì (chốt sổ)', () => setDoc(doc(C('b1'), 'system', 'bao_tri'), { active: true, since: Date.now(), by: 'b1', byTs: serverTimestamp(), mode: 'chot-so' }));
  const pre = node(['kiem-tra-truoc-R3.mjs', '--project', P, '--dot', DOT]);
  step('R0', 'Điều kiện trước khóa ghi: đợt chốt + cờ bảo trì + kiểm tra người ký / tài khoản cũ', { dat: csBad.ketQua === 'bi-chan' && csLegacy.ketQua === 'bi-chan' && csOk.ketQua === 'cho-phep' && flag.ketQua === 'cho-phep' && pre.ma === 0, thao: [csBad, csLegacy, csOk, flag], kiemTraTruocR3: { ma: pre.ma, ra: pre.ra.slice(0, 3000) }, dot: DOT });
  // ---------- R1: khóa ghi (Rules bảo trì) ----------
  await setRules('maint');
  step('R1', 'Khóa ghi – Rules bảo trì: mọi ghi kho / nghiệp vụ / Apps Script bị chặn', await lockProof('R1'));
  // ---------- R2: kiểm kê (chỉ đọc) + tệp mẫu số dư ----------
  const read = await tryW('Thủ kho đọc danh mục khi đang khóa', () => getDocs(collection(C('k1'), 'items')));
  const tpl = node(['migrate-2.3.mjs', '--project', P, '--lap-mau-so-du']); const tplF = join(OUT, `so-du-dau-ky-${P}.json`);
  const tj = JSON.parse(readFileSync(tplF, 'utf8')), items = {}; for (const [id, v] of Object.entries(tj.items)) items[id] = { qty: v.qty, value: Math.round(v.qty * (v.goiY_giaNhapGanNhat || 1000) * 0.96) };   // giá trị kế toán đã đối chiếu (giả lập, ≠ giá gợi ý)
  writeFileSync(join(OUT, 'so-du-da-dien.json'), JSON.stringify({ items }, null, 1));
  const bien = 'BIÊN BẢN KIỂM KÊ – ' + DOT + '\nTổng mã: ' + Object.keys(items).length + '\n'; writeFileSync(join(OUT, 'bang-chung', 'bien-ban-kiem-ke.txt'), bien);
  const EV = createHash('sha256').update(bien).digest('hex');
  step('R2', 'Kiểm kê khi kho vẫn khóa: đọc được, xuất mẫu, điền giá trị đã đối chiếu, biên bản có SHA-256', { dat: read.ketQua === 'cho-phep' && tpl.ma === 0, doc: read, mau: { ma: tpl.ma, soMa: Object.keys(items).length }, bienBanSha: EV });
  // ---------- R3: chốt sổ (Rules chốt sổ) – lập + ký qua SDK máy khách ----------
  await setRules('chotso');
  const ob = { cutoff, items, status: 'cho-ky', createdBy: 'k2', note: 'diễn tập' }; Object.assign(ob, obHashes(ob));
  const sg = (u, role, o = {}) => setDoc(doc(C(u), 'opening_balance', DOT, 'sign', role), { uid: u, hash: role === 'kho' ? ob.hashQty : ob.hash, at: serverTimestamp(), evidenceSha: EV, ...o });
  const t3 = [];
  t3.push(['BGĐ lập số dư (không phải Kế toán được chỉ định)', await tryW('', () => setDoc(doc(C('b1'), 'opening_balance', DOT), { ...ob, createdBy: 'b1', createdTs: serverTimestamp() })), 'bi-chan']);
  t3.push(['Kế toán lập số dư', await tryW('', () => setDoc(doc(C('k2'), 'opening_balance', DOT), { ...ob, createdTs: serverTimestamp() })), 'cho-phep']);
  t3.push(['Kế toán ký TRƯỚC Thủ kho', await tryW('', () => sg('k2', 'ketoan')), 'bi-chan']);
  t3.push(['BGĐ ký TRƯỚC Thủ kho / Kế toán', await tryW('', () => sg('b1', 'bgd')), 'bi-chan']);
  t3.push(['Thủ kho KHÔNG được chỉ định (k1b) ký', await tryW('', () => sg('k1b', 'kho')), 'bi-chan']);
  t3.push(['Thủ kho ký với thời điểm tự khai', await tryW('', () => sg('k1', 'kho', { at: Date.now() })), 'bi-chan']);
  t3.push(['Thủ kho (k1) ký SỐ LƯỢNG', await tryW('', () => sg('k1', 'kho')), 'cho-phep']);
  t3.push(['Thủ kho ký lại', await tryW('', () => sg('k1', 'kho')), 'bi-chan']);
  t3.push(['BGĐ ký trước Kế toán', await tryW('', () => sg('b1', 'bgd')), 'bi-chan']);
  t3.push(['Kế toán (k2) ký GIÁ TRỊ', await tryW('', () => sg('k2', 'ketoan')), 'cho-phep']);
  t3.push(['BGĐ (b1) PHÊ DUYỆT', await tryW('', () => sg('b1', 'bgd')), 'cho-phep']);
  t3.push(['Sửa số dư sau khi ký', await tryW('', () => updateDoc(doc(C('k2'), 'opening_balance', DOT), { note: 'sửa' })), 'bi-chan']);
  const signs = {}; for (const r of ['kho', 'ketoan', 'bgd']) signs[r] = (await getDoc(doc(C('b1'), 'opening_balance', DOT, 'sign', r))).data();
  const order = signs.kho && signs.ketoan && signs.bgd && signs.kho.at.toMillis() < signs.ketoan.at.toMillis() && signs.ketoan.at.toMillis() < signs.bgd.at.toMillis();
  const lock3 = await lockProof('R3');
  step('R3', 'Chốt sổ: lập số dư + ký Thủ kho → Kế toán → BGĐ qua SDK máy khách, thứ tự sai bị chặn, nghiệp vụ vẫn khóa', { dat: t3.every(([, r, w]) => r.ketQua === w) && order && lock3.dat,
    thao: t3.map(([ten, r, w]) => ({ ten, ketQua: r.ketQua, kyVong: w, dat: r.ketQua === w })), thuTuThoiGianMayChu: order ? ['kho', 'ketoan', 'bgd'].map(r => ({ r, uid: signs[r].uid, at: signs[r].at.toDate().toISOString() })) : 'SAI', khoa: lock3 });
  // ---------- R4: chuyển đổi (Rules bảo trì) – ngắt, chạy tiếp, chạy lại 0 ----------
  await setRules('maint');
  const ev = join(OUT, 'bang-chung'), base = ['migrate-2.3.mjs', '--project', P, '--so-du-id', DOT, '--bang-chung', ev];
  const r4a = node(base), r4b = node([...base, '--apply'], { MIGRATE_FAIL_AT_BATCH: '1' }), r4c = node([...base, '--apply']), r4d = node([...base, '--apply']);
  const zero = /: 0 thực thể, 0 thao tác/.test(r4d.ra), kh0 = existsSync(join(OUT, `ke-hoach-ban-dau-${P}.json`)) ? JSON.parse(readFileSync(join(OUT, `ke-hoach-ban-dau-${P}.json`), 'utf8')) : null;
  const lock4 = await lockProof('R4');
  step('R4', 'Chuyển đổi khi vẫn khóa: chạy thử → ngắt có chủ đích → chạy tiếp → chạy lại 0 thao tác; kế hoạch ban đầu + từng lượt được lưu', { dat: r4a.ma === 0 && r4b.ma === 4 && r4c.ma === 0 && r4d.ma === 0 && zero && !!kh0 && kh0.thaoTac > 0 && lock4.dat,
    luot: [['chạy thử', r4a], ['ghi – ngắt trước lô 1', r4b], ['ghi – chạy tiếp', r4c], ['ghi – chạy lại', r4d]].map(([t, r]) => ({ t, ma: r.ma, ra: r.ra.slice(-1200) })), keHoachBanDau: kh0 && { thucThe: kh0.thucThe, thaoTac: kh0.thaoTac },
    tepKeHoach: readdirSync(OUT).filter(f => /^ke-hoach-luot-/.test(f)), khoa: lock4 });
  // ---------- R5: đối soát từng mã (vẫn khóa) ----------
  const r5 = node(['doi-soat-migration.mjs', `snapshot-truoc-${P}.json`, `snapshot-sau-${P}.json`, `so-du-da-ky-${P}.json`]);
  const lock5 = await lockProof('R5');
  step('R5', 'Đối soát D-07 từng mã (SL + giá trị = số dư đã ký), chữ ký, nội dung, tổng; kho vẫn khóa', { dat: r5.ma === 0 && lock5.dat, ma: r5.ma, ra: r5.ra.slice(-4000), csv: `snapshot-sau-${P}.doi-soat.csv`, khoa: lock5 });
  // ---------- R9: mở lại (Rules chính) – CHỈ KHI R0–R5 ĐỀU ĐẠT ----------
  // GĐ 2.3.4.2 (P0-07): trước đây R9 chạy vô điều kiện sau R5 → mở lại hệ thống dù đối soát lệch. Nay: có bước lỗi → GIỮ Rules bảo trì, chứng minh vẫn khóa, R9 = KHÔNG THỰC HIỆN.
  const duDieuKien = ['R0', 'R1', 'R2', 'R3', 'R4', 'R5'].every(id => R.buoc.some(b => b.id === id && b.dat !== false)) && !R.loi.length;
  if (!duDieuKien) { const giu = await lockProof('R9-giu');
    step('R9', 'KHÔNG THỰC HIỆN mở lại – giữ khóa vì có bước R0–R5 không đạt (' + R.loi.join('; ') + ')', { khongThucHien: true, rulesHienHanh: R.rulesHienHanh, khoa: giu, dat: giu.dat });
    R.loi.push('R9: không mở lại (giữ khóa) do bước trước không đạt'); throw Object.assign(Error('giu-khoa'), { giuKhoa: true }); }
  await setRules('main');
  const e1 = await tryW('BGĐ kết thúc đợt chốt', () => updateDoc(doc(C('b1'), 'chot_so', DOT), { status: 'dong', closedBy: 'b1', closedTs: serverTimestamp() }));
  const e2 = await tryW('BGĐ tắt cờ bảo trì', () => setDoc(doc(C('b1'), 'system', 'bao_tri'), { active: false, since: Date.now(), by: 'b1', byTs: serverTimestamp(), mode: 'mo-lai' }));
  const e3 = await tryW('Ký thêm sau khi mở lại (Rules chính)', () => sg('k1', 'kho'));
  step('R9', 'Mở lại: kết thúc đợt chốt, tắt cờ; không ký được ở Rules chính', { dat: e1.ketQua === 'cho-phep' && e2.ketQua === 'cho-phep' && e3.ketQua === 'bi-chan', thao: [e1, e2, e3] });
} catch (e) { if (!e.giuKhoa) { R.loi.push('Dừng: ' + e.message); console.error(e); } }
// Dọn dữ liệu giả là bước RIÊNG (don-du-lieu-dien-tap.mjs), không gắn với mở lại: diễn tập có thể chạy lại liên tục trên cùng dữ liệu để xem bằng chứng.
R.dat = !R.loi.length; writeFileSync(join(OUT, 'tong-hop.json'), JSON.stringify(R, null, 1));
await env.cleanup();
console.log(`DIỄN TẬP R0–R5 (+R9): ${R.dat ? 'ĐẠT' : 'KHÔNG ĐẠT – ' + R.loi.join('; ')} · bằng chứng: ${OUT}`);
process.exit(R.dat ? 0 : 1);
