import { CAPDEF, PROFILES as PROF_N, PROFILE_CAPS, FIN_CAPS, isFinProfile, capValue, capCheck, RESTRICTED_CAPS, isRestrictedProfile, FIN_FORM_TYPES, isFinForm, FIN_DOC_FOLDERS } from './perm-model.js';
import * as CFG from './firebase-config.js';
import { ic } from './icons.js';
import { receiptCore, RCV_MSG } from './receipt-core.js';
import { PROJECT_STATUS, projectStatusInfo } from './project-status.js';
import { taskMembers } from './task-core.js';
const { firebaseConfig, LOGIN_DOMAIN } = CFG;
const UPLOAD_URL = CFG.UPLOAD_URL || '';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, createUserWithEmailAndPassword,
  sendPasswordResetEmail, updatePassword, reauthenticateWithCredential, EmailAuthProvider,
  setPersistence, inMemoryPersistence,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore, doc, getDoc as _getDoc, setDoc as _setDoc, updateDoc as _updateDoc, deleteDoc, collection, query, where,
  onSnapshot as _onSnapshot, getDocs as _getDocs, startAfter, startAt, endAt, getCountFromServer as _getCount, writeBatch as _writeBatch, runTransaction as _runTransaction, increment, deleteField, orderBy, limit, arrayUnion, arrayRemove,
  getDocFromServer as _getDocSrv, serverTimestamp, FieldPath,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

/* ===== GĐ 2.3.4.1 – DẤU THAY ĐỔI MÁY CHỦ (P0-01) =====
   MỌI lệnh tạo / sửa đi qua các hàm bọc dưới đây và tự ghi _u = serverTimestamp() (giờ máy chủ). Rules bắt buộc _u == request.time,
   nên không có thay đổi nào "lọt" khỏi sao lưu gia tăng (truy vấn _u > mốc). Lệnh xóa không cần dấu (đã có nhật ký xóa _xoa). */
const dau = d => (d && typeof d === 'object' && !Array.isArray(d)) ? { ...d, _u: serverTimestamp() } : d;
const isPath = a => typeof a === 'string' || a instanceof FieldPath;
const setDoc = (r, d, o) => o === undefined ? _setDoc(r, dau(d)) : _setDoc(r, dau(d), o);
const updateDoc = (r, a, ...x) => isPath(a) ? _updateDoc(r, a, ...x, '_u', serverTimestamp()) : _updateDoc(r, dau(a));
const wrapW = w => { const o = {
  set: (r, d, op) => { op === undefined ? w.set(r, dau(d)) : w.set(r, dau(d), op); return o; },
  update: (r, a, ...x) => { isPath(a) ? w.update(r, a, ...x, '_u', serverTimestamp()) : w.update(r, dau(a)); return o; },
  delete: r => { w.delete(r); return o; } }; return o; };
const writeBatch = d => { const w = _writeBatch(d), o = wrapW(w); o.commit = () => w.commit(); return o; };
const runTransaction = (d, fn, opt) => _runTransaction(d, tx => { const o = wrapW(tx); o.get = r => tx.get(r); return fn(o); }, opt);

/* ===== GĐ 2.3.3 – ĐO LƯỢT ĐỌC PHÍA MÁY KHÁCH (ước tính, phiên hiện tại) =====
   Đếm tài liệu thực nhận từ máy chủ: listener = số thay đổi (bỏ qua bản từ bộ nhớ đệm), truy vấn = số tài liệu (tối thiểu 1), đếm = 1 / 1.000.
   KHÔNG gồm lượt đọc do Rules (get/exists trong Rules) và lượt đọc của Apps Script / script quản trị → con số THẤP HƠN thực tế; số thật xem Firebase Console. */
const METER = { start: Date.now(), reads: 0, by: {} };
const meter = (k, n) => { if (!n) return; METER.reads += n; METER.by[k] = (METER.by[k] || 0) + n; };
const kOf = r => (r && (r._query ? r._query.path : r._path || r.path)) ? String((r._query && r._query.path) || r.path || '').split('/').filter((x, i) => i % 2 === 0).join('/') || '?' : '?';
const onSnapshot = (r, next, err) => _onSnapshot(r, snap => { try { if (!snap.metadata || !snap.metadata.fromCache) meter(kOf(r), typeof snap.docChanges === 'function' ? Math.max(1, snap.docChanges().length) : 1); } catch {} next(snap); }, err);
const getDocs = async r => { const sn = await _getDocs(r); meter(kOf(r), Math.max(1, sn.docs.length)); return sn; };
const getDoc = async r => { const sn = await _getDoc(r); meter(kOf(r), 1); return sn; };
const getDocFromServer = async r => { const sn = await _getDocSrv(r); meter(kOf(r), 1); return sn; };
const getCountFromServer = async r => { const sn = await _getCount(r); meter('đếm ' + kOf(r), Math.max(1, Math.ceil((sn.data().count || 0) / 1000))); return sn; };
/* ================= helpers ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const clone = o => JSON.parse(JSON.stringify(o));
function rid(n = 10, A = 'abcdefghijkmnpqrstuvwxyz23456789') {
  const r = crypto.getRandomValues(new Uint8Array(n)); let s = '';
  for (const x of r) s += A[x % A.length]; return s;
}
function ymd(d = new Date()) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function parseD(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(s, n, work) {
  const dt = parseD(s); n = Math.round(+n || 0);
  if (!work || n < 0) { dt.setDate(dt.getDate() + n); return ymd(dt); }
  const H = typeof S !== 'undefined' && S.holiCfg && S.holiCfg.skip !== false ? S.holiSet : null;
  while (n > 0) { dt.setDate(dt.getDate() + 1); const w = dt.getDay(); if (w !== 0 && w !== 6 && !(H && H.has(ymd(dt)))) n--; }
  return ymd(dt);
}
const diffDays = (a, b) => Math.round((parseD(b) - parseD(a)) / 86400000);
function fmtD(s) { if (!s) return '—'; const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; }
function fmtT(ts) { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 2800); }
const toEmail = x => { x = (x || '').trim().toLowerCase(); return x.includes('@') ? x : `${x}@${LOGIN_DOMAIN}`; };
const initials = n => (n || '?').trim().split(/\s+/).slice(-1)[0].slice(0, 1).toUpperCase();
const LOGO = '/assets/img/logo-white.svg', LOGO_DARK = '/assets/img/logo-full.svg';

const ERR = {
  'auth/invalid-credential': 'Sai tên đăng nhập hoặc mật khẩu.',
  'auth/wrong-password': 'Sai tên đăng nhập hoặc mật khẩu.',
  'auth/user-not-found': 'Sai tên đăng nhập hoặc mật khẩu.',
  'auth/invalid-email': 'Tên đăng nhập / email không hợp lệ.',
  'auth/too-many-requests': 'Đăng nhập sai quá nhiều lần, vui lòng thử lại sau ít phút.',
  'auth/network-request-failed': 'Không có kết nối mạng.',
  'auth/email-already-in-use': 'Tên đăng nhập / email này đã có tài khoản.',
  'auth/weak-password': 'Mật khẩu cần ít nhất 6 ký tự.',
  'auth/requires-recent-login': 'Vui lòng đăng nhập lại rồi thử lại.',
  'permission-denied': 'Bạn không có quyền thực hiện thao tác này.',
  'unavailable': 'Mất kết nối máy chủ, vui lòng thử lại.',
};
// GĐ 2.3.4 – XÓA KÈM NHẬT KÝ XÓA: tài liệu bị xóa + _xoa/{đường dẫn} ghi trong CÙNG một lô (Rules bắt buộc – thiếu là bị từ chối).
// Sao lưu gia tăng đọc _xoa để biết tài liệu đã bị xóa hợp lệ → khôi phục KHÔNG hồi sinh dữ liệu đã xóa. ver tăng mỗi lần xóa (xóa – tạo lại – xóa).
async function xoaCoNhatKy(ref) {
  const p = ref.path, b = writeBatch(db);
  b.delete(ref);
  b.set(doc(db, '_xoa', p.replace(/\//g, '~')), { path: p, col: p.split('/')[0], by: S.me.uid, deletedAt: serverTimestamp(), ver: increment(1) }, { merge: true });
  await b.commit();
}
const errMsg = e => (e && e.code === 'permission-denied' && typeof S !== 'undefined' && S.maint && S.maint.active ? 'Hệ thống đang bảo trì / chốt sổ – chỉ đọc. Thao tác ghi tạm khóa.' : ERR[e && e.code] || (e && e.message) || 'Có lỗi xảy ra.');

/* ================= constants ================= */
const BUILTIN = [
  { id: 'b-thamdinh', name: 'Thẩm định thiết kế PCCC', builtin: true, steps: [
    { name: 'Tiếp nhận hồ sơ', days: 1 }, { name: 'Kiểm tra thành phần hồ sơ', days: 1 },
    { name: 'Lập bảng đối chiếu', days: 3 }, { name: 'Dự thảo văn bản kiến nghị / báo cáo', days: 2 },
    { name: 'Trình lãnh đạo ký', days: 1 }, { name: 'Trả kết quả', days: 1 }] },
  { id: 'b-thicong', name: 'Thi công lắp đặt hệ thống PCCC', builtin: true, steps: [
    { name: 'Khảo sát hiện trạng', days: 2 }, { name: 'Chuẩn bị vật tư, thiết bị', days: 5 },
    { name: 'Thi công lắp đặt', days: 15 }, { name: 'Chạy thử, nghiệm thu nội bộ', days: 3 },
    { name: 'Bàn giao, hồ sơ hoàn công', days: 2 }] },
  { id: 'b-thietke', name: 'Thiết kế PCCC', builtin: true, steps: [
    { name: 'Khảo sát, nhận hồ sơ kiến trúc', days: 2 }, { name: 'Thiết kế cơ sở / bản vẽ', days: 7 },
    { name: 'Thuyết minh, tính toán', days: 3 }, { name: 'Kiểm tra nội bộ', days: 2 }, { name: 'Nộp hồ sơ thẩm duyệt', days: 1 }] },
  { id: 'b-baotri', name: 'Bảo trì, bảo dưỡng định kỳ', builtin: true, steps: [
    { name: 'Lập kế hoạch bảo trì', days: 1 }, { name: 'Kiểm tra hệ thống', days: 2 },
    { name: 'Khắc phục lỗi, thay thế', days: 3 }, { name: 'Lập biên bản, báo cáo', days: 1 }] },
  { id: 'b-chung', name: 'Công việc chung', builtin: true, steps: [
    { name: 'Tiếp nhận', days: 1 }, { name: 'Thực hiện', days: 5 }, { name: 'Báo cáo kết quả', days: 1 }] },
];
const PRIO = { normal: 'Bình thường', urgent: 'Gấp', hot: 'Hỏa tốc' };
const ST = { doing: 'Đang xử lý', soon: 'Sắp đến hạn', late: 'Quá hạn', done: 'Hoàn thành' };
const ROLE = { admin: 'Quản trị', manager: 'Quản lý', staff: 'Nhân viên' };
const ICON = {
  up: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m6 15 6-6 6 6"/></svg>',
  down: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m6 9 6 6 6-6"/></svg>',
  x: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M6 6l12 12M18 6 6 18"/></svg>',
};

/* ================= state ================= */
const S = {
  me: null, users: {}, tasks: [], templates: [], items: {}, moves: [], chats: {}, reads: {}, loaded: false, saver: true,   // GĐ 2.3.4.1: tiết kiệm mặc định BẬT
  route: 'dash', param: '', f: { st: 'all', q: '', scope: 'mine', user: 'all', prio: 'all', time: 'all', proj: 'all', page: 1 }, lookupQ: '', drawer: null, dirtyNew: false,
  profUnsub: null, dataUnsubs: [], dataRole: null, settingUp: false,
};
/* Quyền chỉ suy ra từ perm-model.js (profile + grants). role/ketoan/fin/kho cũ không còn quyết định quyền. */
const cap = (k, p) => !!S.me && capCheck(S.me, k, p, S.me.uid);
const capAny = k => { if (!S.me) return false; const v = capValue(S.me, k); if (v === 'pm' || v === 'site') return Object.values(S.projects || {}).some(p => capCheck(S.me, k, p, S.me.uid)); return !!v; };
const capAll = k => { const v = S.me ? capValue(S.me, k) : ''; return v === true || v === 'all'; };
const isAdmin = () => cap('sys.users');                         // quản trị tài khoản
const isMgr = () => capAny('task.assign') || cap('task.assignInternal');   // người giao việc (công trình hoặc nội bộ)
const ROLE_OF = u => { const p = (u && u.profile) || ''; return p === 'sysadmin' ? 'admin' : ['bgd', 'qlct'].includes(p) ? 'manager' : 'staff'; };
const uname = (uid, fb) => (S.users[uid] && S.users[uid].name) || fb || '—';
const activeUsers = () => Object.values(S.users).filter(u => u.active).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
const allTemplates = () => [...BUILTIN, ...S.templates];
const getTask = id => S.tasks.find(t => t.id === id);

/* GĐ 2.3.5 – NHÃN MÔI TRƯỜNG: mọi project KHÁC production (Staging / demo- Emulator) hiện dải cam "MÔI TRƯỜNG THỬ NGHIỆM" + tiền tố tiêu đề, để không nhầm với nghiệp vụ thật. */
const PROJECT_PRODUCTION = 'arcotek-giaoviec';
const laThuNghiem = () => !!(firebaseConfig && firebaseConfig.projectId && firebaseConfig.projectId !== PROJECT_PRODUCTION);
function envBanner() { if (!laThuNghiem()) return; const b = document.createElement('div'); b.id = 'envBanner';
  b.style.cssText = 'position:sticky;top:0;z-index:170;background:repeating-linear-gradient(45deg,#F97316,#F97316 14px,#EA580C 14px,#EA580C 28px);color:#fff;padding:5px 12px;font:700 13px "Be Vietnam Pro",system-ui;text-align:center;letter-spacing:.3px';
  b.textContent = `MÔI TRƯỜNG THỬ NGHIỆM – ${firebaseConfig.projectId} – dữ liệu giả, không dùng cho nghiệp vụ thật`; document.body.prepend(b); document.title = '[THỬ NGHIỆM] ' + document.title; }

/* ================= firebase ================= */
const configured = firebaseConfig && firebaseConfig.apiKey && !/DAN_API_KEY/.test(firebaseConfig.apiKey);
let app, auth, db;
if (!configured) {
  $('#root').innerHTML = `<div class="auth"><div class="box"><div class="lg"><img src="${LOGO_DARK}" alt="ARCOTEK" onerror="this.remove()"></div>
    <h1>Chưa cấu hình Firebase</h1><p class="c">Mở file <b>giaoviec/firebase-config.js</b> và dán cấu hình Web app của project Firebase vào, rồi tải lại trang.</p></div></div>`;
} else {
  app = initializeApp(firebaseConfig);
  envBanner();
  auth = getAuth(app);
  db = getFirestore(app);
  onAuthStateChanged(auth, onAuth);
}

const permSig = p => JSON.stringify([p.profile || '', p.grants || {}, p.active !== false]);
function stopData() { S.dataUnsubs.forEach(u => { try { u(); } catch {} }); S.dataUnsubs = []; S.dataRole = null; S.loaded = false; }
function stopAll() { stopData(); if (S.profUnsub) { S.profUnsub(); S.profUnsub = null; } S.me = null; S.users = {}; S.tasks = []; S.templates = []; S.items = {}; S.moves = []; S.chats = {}; S.reads = {}; closeRoom(); closeDrawer(); S.f = { st: 'all', q: '', scope: 'mine', user: 'all', prio: 'all', time: 'all', page: 1 }; S.view = S.sort = S.cols = null; }

async function onAuth(u) {
  stopAll();
  if (!u) {
    let setupDone = true;
    try { setupDone = (await getDoc(doc(db, 'meta', 'setup'))).exists(); } catch { setupDone = true; }
    return setupDone ? viewLogin() : viewSetup();
  }
  authScreen('<p class="c" style="margin:0">Đang tải tài khoản…</p>');
  S.profUnsub = onSnapshot(doc(db, 'users', u.uid), snap => {
    const p = snap.exists() ? snap.data() : null;
    if (!p || !p.active) {
      stopData(); S.me = null;
      if (S.settingUp) return;
      return authScreen(`<h1>${p ? 'Tài khoản đã bị khóa' : 'Tài khoản chưa được kích hoạt'}</h1>
        <p class="c">Vui lòng liên hệ quản trị viên ARCOTEK.</p><button class="btn" style="width:100%" id="lo">Đăng xuất</button>`, b => $('#lo', b).onclick = () => signOut(auth));
    }
    const first = !S.me;
    S.me = { ...p, uid: u.uid, email: u.email };
    // quyền đổi (profile / grants) → đăng ký lại dữ liệu theo quyền mới, bỏ dữ liệu cũ
    if (S.dataRole !== permSig(p)) startData();
    if (first) { buildShell(); route(); } else { buildHeader(); rerender(); }
  }, e => authScreen(`<h1>Không tải được tài khoản</h1><p class="c">${esc(errMsg(e))}</p><button class="btn" style="width:100%" id="lo">Đăng xuất</button>`, b => $('#lo', b).onclick = () => signOut(auth)));
}

/** Cờ bảo trì / chốt sổ (1 lượt đọc khi vào, làm mới khi bấm): giao diện báo CHỈ ĐỌC; Rules máy chủ vẫn là nơi chặn thật */
function maintBanner() { let b = document.getElementById('mtBanner'); if (!(S.maint && S.maint.active)) { b && b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'mtBanner'; b.style.cssText = 'position:sticky;top:0;z-index:150;background:#FDF0E7;color:#7A2E00;border-bottom:1px solid #E8B48A;padding:6px 12px;font:600 13px "Be Vietnam Pro",system-ui;text-align:center'; document.body.prepend(b); }
  b.textContent = `Hệ thống đang ${S.maint.mode === 'chot-so' ? 'CHỐT SỔ' : 'BẢO TRÌ'} – chỉ đọc. Thao tác ghi (kho, việc, chi phí, tải tệp) tạm khóa.`; }
function loadMaint() { setTimeout(() => { try { apMucTaiNguyen(); } catch {} }, 8000); getDoc(doc(db, 'system', 'bao_tri')).then(x => { S.maint = x.exists() && x.data().active ? x.data() : null; maintBanner(); }).catch(() => {});
  getDoc(doc(db, 'system', 'tiet_kiem')).then(x => { const v = !(x.exists() && x.data().on === false); if (v !== S.saver) { S.saver = v; if (S.me) startData(); } }).catch(() => {}); }   // GĐ 2.3.4.1: tiết kiệm MẶC ĐỊNH BẬT (chỉ tắt khi system/tiet_kiem.on === false)
/* GĐ 2.3.4.1 – NHIỀU TAB: chế độ tiết kiệm chỉ để MỘT tab / trình duyệt nghe dữ liệu (tab mở sau nhận quyền, tab cũ tạm dừng đồng bộ, bấm để dùng lại) → không nhân đôi lượt đọc. */
const TAB_ID = Math.random().toString(36).slice(2); let tabBC = null; try { tabBC = new BroadcastChannel('arcotek-giaoviec-tab'); } catch {}
function tabTakeover() { if (tabBC && S.me && S.saver) try { tabBC.postMessage({ t: 'takeover', uid: S.me.uid, tab: TAB_ID }); } catch {} }
function tabPausedBanner(on) { let b = document.getElementById('tabBanner'); if (!on) { b && b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'tabBanner'; b.style.cssText = 'position:sticky;top:0;z-index:160;background:#EEF4FF;color:#1E3A8A;border-bottom:1px solid #BFD3F5;padding:6px 12px;font:600 13px "Be Vietnam Pro",system-ui;text-align:center'; document.body.prepend(b); }
  b.innerHTML = 'Ứng dụng đang dùng ở tab khác – tab này TẠM DỪNG đồng bộ để tiết kiệm lượt đọc. <button class="btn xs" id="tabUse" type="button">Dùng tab này</button>';
  b.querySelector('#tabUse').onclick = () => { S.tabPaused = false; tabPausedBanner(false); startData(); }; }
if (tabBC) tabBC.onmessage = e => { const m = e.data || {}; if (m.t === 'takeover' && m.tab !== TAB_ID && S.me && m.uid === S.me.uid && S.saver && !S.tabPaused) { S.tabPaused = true; stopData(); tabPausedBanner(true); } };
function startData() {
  stopData(); S.dataRole = permSig(S.me); loadMaint(); tabTakeover();
  let got = 0; const need = 3;   // GĐ 2.3.3: danh mục vật tư + phiếu kho tải THEO PHÂN HỆ (lazyData), không tải lúc đăng nhập
  const ready = () => { if (++got >= need && !S.loaded) { S.loaded = true; METER.loginReads = METER.reads; rerender(true); } };   // GĐ 2.3.4: lượt đọc lúc đăng nhập (đo phiên này) cho ước tính
  const onErr = e => { toast(errMsg(e)); ready(); };
  let f1 = false, f2 = false, f3 = false, f4 = false, f5 = false;
  S.dataUnsubs.push(onSnapshot(collection(db, 'users'), snap => {
    S.users = {}; snap.docs.forEach(d => S.users[d.id] = { ...d.data(), uid: d.id });
    if (!f1) { f1 = true; ready(); } else rerender();
  }, onErr));
  S.dataUnsubs.push(onSnapshot(collection(db, 'templates'), snap => {
    S.templates = snap.docs.map(d => ({ ...d.data(), id: d.id }));
    if (!f2) { f2 = true; ready(); } else if (S.route === 'tpl') render();
    const sel = $('#tplSel'); if (sel) fillTplSelect(sel, sel.value);
  }, onErr));
  // GĐ 2.3.3 – tải THEO PHÂN HỆ: danh mục vật tư (đến 2.000 mã) và phiếu kho chỉ mở listener khi vào Kho / Công trình / Đối soát / đơn có vật tư,
  // HỦY khi rời các trang đó → không tốn lượt đọc cho người không dùng kho. Trang phiếu kho 50 (con trỏ, "Tải thêm").
  const LZ = S._lazy = { items: { un: null, ok: false, w: [] }, moves: { un: null, ok: false, w: [] } }; let mvLast = null, mvOld = []; const ML = 50;
  const lzDone = k => { const z = LZ[k]; if (!z.ok) { z.ok = true; z.w.splice(0).forEach(f => f()); } rerender(); };
  S._ensure = k => new Promise(res => { const z = LZ[k]; if (z.ok) return res(); z.w.push(res); if (z.un) return;
    if (k === 'items') { z.un = 'dang-tai'; itemsLoad(z); }
    else z.un = onSnapshot(query(collection(db, 'stock_moves'), orderBy('createdAt', 'desc'), limit(ML)), snap => {
      const top = snap.docs.map(d => ({ ...d.data(), id: d.id })); if (!mvOld.length) { mvLast = snap.docs[snap.docs.length - 1] || null; S.moveMore = snap.docs.length >= ML; }
      const ids = new Set(top.map(x => x.id)); S.moves = [...top, ...mvOld.filter(x => !ids.has(x.id))]; lzDone('moves'); }, e => { onErr(e); lzDone('moves'); }); });
  // GĐ 2.3.4 – DANH MỤC VẬT TƯ QUA ẢNH CHỤP: catalog/vattu (+ vattu-1..k) do script quản trị (lam-moi-danh-muc.mjs, chạy trên máy công ty) dựng từ items,
  // CHỈ các trường hiển thị (mã, tên, quy cách, ĐVT, nhóm, tồn, tồn tối thiểu) – KHÔNG có giá; máy khách không ghi được (Rules). Mở Kho: đọc 1 + k tài liệu
  // ảnh chụp + listener CHỈ các mã đổi sau ảnh chụp (updatedAt > at) thay vì đọc cả 2.000 mã. Ảnh chụp thiếu / cũ quá 48 giờ → quay về listener toàn bộ (đúng nhưng tốn).
  const CAT_MAX_AGE = 48 * 3600e3, CAT_SKEW = 10 * 60e3;
  async function itemsLoad(z) {
    let meta = null; try { const ms = await getDoc(doc(db, 'catalog', 'vattu')); meta = ms.exists() ? ms.data() : null; } catch { meta = null; }
    if (z.un !== 'dang-tai') return;                                     // đã rời trang trong lúc tải
    const fresh = meta && typeof meta.at === 'number' && Date.now() - meta.at < CAT_MAX_AGE && meta.parts > 0 && meta.parts <= 10;
    if (!fresh) { S.catalogMode = meta ? 'cu' : 'khong-co'; z.un = onSnapshot(collection(db, 'items'), snap => { S.items = {}; snap.docs.forEach(d => S.items[d.id] = { ...d.data(), uid: d.id }); lzDone('items'); }, e => { onErr(e); lzDone('items'); }); return; }
    let base = {};
    try { const ps = await Promise.all(Array.from({ length: meta.parts }, (_, i) => getDoc(doc(db, 'catalog', 'vattu-' + (i + 1))))); ps.forEach(x => { if (x.exists()) Object.assign(base, x.data().items || {}); }); }
    catch (e) { S.catalogMode = 'loi'; z.un = onSnapshot(collection(db, 'items'), snap => { S.items = {}; snap.docs.forEach(d => S.items[d.id] = { ...d.data(), uid: d.id }); lzDone('items'); }, e2 => { onErr(e2); lzDone('items'); }); return; }
    if (z.un !== 'dang-tai') return;
    if (Object.keys(base).length !== meta.n) S.catalogWarn = `Ảnh chụp danh mục có ${Object.keys(base).length}/${meta.n} mã`;
    S.catalogMode = 'anh-chup'; S.catalogAt = meta.at;
    z.un = onSnapshot(query(collection(db, 'items'), where('updatedAt', '>', meta.at - CAT_SKEW)), snap => {
      const m = {}; for (const [id, v] of Object.entries(base)) m[id] = { ...v, uid: id }; snap.docs.forEach(d => m[d.id] = { ...d.data(), uid: d.id }); S.items = m; lzDone('items'); }, e => { onErr(e); lzDone('items'); });
  }
  S._release = k => { const z = LZ[k]; if (z.un) { if (typeof z.un === 'function') z.un(); z.un = null; z.ok = false; } };
  S._subMoves = async () => { if (!mvLast) return; const sn = await getDocs(query(collection(db, 'stock_moves'), orderBy('createdAt', 'desc'), startAfter(mvLast), limit(ML)));
    mvOld = [...mvOld, ...sn.docs.map(d => ({ ...d.data(), id: d.id }))]; mvLast = sn.docs[sn.docs.length - 1] || mvLast; S.moveMore = sn.docs.length >= ML; const ids = new Set(); S.moves = [...S.moves, ...mvOld].filter(x => !ids.has(x.id) && ids.add(x.id)); rerender(); };
  S.dataUnsubs.push(() => { S._release('items'); S._release('moves'); mvOld = []; mvLast = null; });
  let own = [], kt = [], pt = {}, fa = [], older = [];
  const mergeTasks = () => { const m = new Map(); [...(S._found || []), ...older, ...kt, ...fa, ...Object.values(pt).flat(), ...own].forEach(t => m.set(t.id, t)); S.tasks = [...m.values()]; };
  S._merge = mergeTasks;
  // Quản lý CT (không phải BGĐ): chỉ đọc việc của CT mình tham gia – truy vấn theo projectId (≤30 mỗi lần)
  S._ptSubs = {}; const ptSync = () => { const tv = S.me ? capValue(S.me, 'task.view') : ''; if (tv === 'all' && cap('form.viewAll')) return; if (!['all', 'assigned', 'site'].includes(tv)) return; const ids = Object.keys(S.projects || {}).filter(id => tv !== 'site' || capCheck(S.me, 'task.view', S.projects[id], S.me.uid)).sort(), want = {}; for (let i = 0; i < ids.length; i += 30) want[ids.slice(i, i + 30).join(',')] = ids.slice(i, i + 30);
    for (const k in S._ptSubs) if (!want[k]) { S._ptSubs[k](); delete S._ptSubs[k]; delete pt[k]; }
    for (const k in want) if (!S._ptSubs[k]) S._ptSubs[k] = onSnapshot(query(collection(db, 'tasks'), where('projectId', 'in', want[k]), orderBy('updatedAt', 'desc'), limit(S.ptLim || 50)), sn => { pt[k] = sn.docs.map(d => ({ ...clone(d.data()), id: d.id })); mergeTasks(); rerender(); }, () => {}); };
  S.dataUnsubs.push(() => { for (const k in S._ptSubs) S._ptSubs[k](); S._ptSubs = {}; });
  if (cap('kho.op') && !cap('form.viewAll')) {          // thủ kho: đơn mua / xuất vật tư
    S.dataUnsubs.push(onSnapshot(query(collection(db, 'tasks'), where('formType', 'in', ['mua', 'vattu']), orderBy('updatedAt', 'desc'), limit(S.formLim || 50)), snap => {   // GĐ 2.3.3: trang 50 (trước: toàn bộ đơn)
      kt = snap.docs.map(d => ({ ...clone(d.data()), id: d.id })); mergeTasks(); rerender();
    }, () => {}));
  }
  if (cap('form.viewAll') && !capAll('task.view')) {     // xem mọi đơn từ (không gồm công việc)
    S.dataUnsubs.push(onSnapshot(query(collection(db, 'tasks'), where('kind', '==', 'form'), limit(S.formLim || 50)), snap => {
      fa = snap.docs.map(d => ({ ...clone(d.data()), id: d.id })); mergeTasks(); rerender();
    }, () => {}));
  } else if (cap('form.viewFin')) {                       // GĐ 2.3: kế toán – chỉ đơn tài chính + công tác có chi phí; KHÔNG đơn nghỉ phép
    let f1 = [], f2 = []; const mg = () => { fa = [...f1, ...f2]; mergeTasks(); rerender(); };
    S.dataUnsubs.push(onSnapshot(query(collection(db, 'tasks'), where('kind', '==', 'form'), where('formType', 'in', FIN_FORM_TYPES), limit(S.formLim || 50)), snap => { f1 = snap.docs.map(d => ({ ...clone(d.data()), id: d.id })); mg(); }, () => {}));
    S.dataUnsubs.push(onSnapshot(query(collection(db, 'tasks'), where('kind', '==', 'form'), where('formType', '==', 'congtac'), where('hasCost', '==', true), limit(S.formLim || 50)), snap => { f2 = snap.docs.map(d => ({ ...clone(d.data()), id: d.id })); mg(); }, () => {}));
  }
  // IV. Phân trang: tải theo trang (mới cập nhật trước), "Tải thêm" tăng S.taskLim → listener được tạo lại
  //     (chỉ listener này được tạo lại; các listener khác giữ nguyên → không đọc lại toàn bộ)
  //     Trang đầu: listener (cập nhật trực tiếp). "Tải thêm": đọc MỘT LẦN trang kế tiếp bằng startAfter → chỉ tính phí phần mới.
  let ownUn = null, ownLast = null; const TL = 50;   // GĐ 2.3.4.1: giữ 50 dòng / trang cả khi tiết kiệm (mặc định BẬT) – không bắt người dùng bấm "Tải thêm" nhiều hơn    // GĐ 2.3.3: trang 50 (tiết kiệm: 30), con trỏ startAfter, "Tải thêm"
  const ownQ = (...x) => capAll('task.view') && cap('form.viewAll') ? query(collection(db, 'tasks'), orderBy('updatedAt', 'desc'), ...x) : query(collection(db, 'tasks'), where('memberUids', 'array-contains', S.me.uid), orderBy('updatedAt', 'desc'), ...x);
  ownUn = onSnapshot(ownQ(limit(TL)), snap => {
    own = snap.docs.map(d => ({ ...clone(d.data()), id: d.id })); if (!older.length) { ownLast = snap.docs[snap.docs.length - 1] || null; S.taskMore = snap.docs.length >= TL; } mergeTasks();
    if (!f3) { f3 = true; ready(); } else rerender();
  }, onErr);
  S._subOwn = async () => { if (!ownLast) return; const sn = await getDocs(ownQ(startAfter(ownLast), limit(TL)));
    older = [...older, ...sn.docs.map(d => ({ ...clone(d.data()), id: d.id, _older: 1 }))]; ownLast = sn.docs[sn.docs.length - 1] || ownLast; S.taskMore = sn.docs.length >= TL; mergeTasks(); rerender(); };
  S.dataUnsubs.push(() => ownUn && ownUn());
  // GĐ 2.3.4.1 – công trình: chỉ phạm vi được xem; chế độ tiết kiệm (mặc định BẬT) chỉ nghe công trình ĐANG MỞ, công trình đã đóng / hủy tải KHI CẦN (prjClosed).
  // Mã trạng thái lạ vẫn nằm trong nhóm "đang mở" (not-in) → luôn hiển thị kèm cảnh báo. Tài liệu THIẾU trường status: chạy chuan-hoa-trang-thai.mjs trước khi bật (xem STAGING-PLAN).
  const pScope = PFULL() ? [] : [where('memberUids', 'array-contains', S.me.uid)], P_CLOSED = ['done', 'cancel'];
  S.prjQ = { scope: pScope, closed: P_CLOSED };
  S.dataUnsubs.push(onSnapshot(query(collection(db, 'projects'), ...pScope, ...(S.saver ? [where('status', 'not-in', P_CLOSED)] : [])), snap => { S.projects = {}; snap.docs.forEach(d => S.projects[d.id] = { ...d.data(), id: d.id });
    if (S.prjClosed) Object.assign(S.projects, S.prjClosed); S.prjOpenOnly = !!S.saver; finSubs(); ptSync(); rerender(); }, () => { S.projects = {}; }));
  S.dataUnsubs.push(finStop);
  S.dataUnsubs.push(onSnapshot(doc(db, 'meta', 'holidays'), snap => { S.holiCfg = snap.exists() ? snap.data() : { skip: true, days: [] }; S.holiSet = new Set((S.holiCfg.days || []).map(x => x.d)); if (S.route === 'settings' || S.route === 'cal') render(); }, () => {}));
  chatSubscribe();
}

/* ================= auth screens ================= */
function authScreen(inner, mount) {
  $('#root').innerHTML = `<div class="auth"><div class="box"><div class="lg"><img src="${LOGO_DARK}" alt="ARCOTEK" onerror="this.remove()"></div>${inner}</div></div>`;
  mount && mount($('#root'));
}
function viewLogin() {
  authScreen(`<h1>Hệ thống giao việc</h1><p class="c">Đăng nhập bằng tài khoản được cấp</p>
    <form id="lf" class="grid">
      <div><label class="f">Tên đăng nhập hoặc email</label><input class="in" name="u" autocomplete="username" autocapitalize="none" required></div>
      <div><label class="f">Mật khẩu</label><input class="in" type="password" name="p" autocomplete="current-password" required></div>
      <div class="err" id="le"></div>
      <button class="btn" type="submit" style="width:100%">Đăng nhập</button>
      <p class="hint" style="text-align:center;margin:0">Quên mật khẩu? Liên hệ quản trị viên để được cấp lại.</p>
    </form>`, r => {
    const f = $('#lf', r); f.u.focus();
    f.onsubmit = async e => {
      e.preventDefault(); $('#le').textContent = ''; const b = f.querySelector('button'); b.disabled = true;
      try { await signInWithEmailAndPassword(auth, toEmail(f.u.value), f.p.value); }
      catch (err) { $('#le').textContent = errMsg(err); b.disabled = false; }
    };
  });
}
function viewSetup() {
  authScreen(`<h1>Thiết lập lần đầu</h1><p class="c">Tạo tài khoản <b>quản trị</b> đầu tiên. Bước này chỉ làm một lần.</p>
    <form id="sf" class="grid">
      <div><label class="f">Họ tên</label><input class="in" name="n" required></div>
      <div><label class="f">Tên đăng nhập hoặc email</label><input class="in" name="u" autocapitalize="none" required><div class="hint">Gõ tên không có @ sẽ thành <i>tên@${esc(LOGIN_DOMAIN)}</i></div></div>
      <div><label class="f">Mật khẩu (≥ 6 ký tự)</label><input class="in" type="password" name="p" minlength="6" required></div>
      <div class="err" id="se"></div>
      <button class="btn" type="submit" style="width:100%">Tạo tài khoản quản trị</button>
    </form>`, r => {
    const f = $('#sf', r);
    f.onsubmit = async e => {
      e.preventDefault(); $('#se').textContent = ''; const b = f.querySelector('button'); b.disabled = true;
      const name = f.n.value.trim(); if (!name) { $('#se').textContent = 'Nhập họ tên.'; b.disabled = false; return; }
      S.settingUp = true;
      try {
        const cred = await createUserWithEmailAndPassword(auth, toEmail(f.u.value), f.p.value);
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', cred.user.uid), { name, email: cred.user.email, role: 'admin', active: true, unit: 'Ban giám đốc', createdAt: Date.now() });
        batch.set(doc(db, 'meta', 'setup'), { by: cred.user.uid, at: Date.now() });
        await batch.commit();
        S.settingUp = false;
      } catch (err) {
        S.settingUp = false;
        const el = $('#se');
        if (el) { el.textContent = errMsg(err); b.disabled = false; }
        else { toast('Thiết lập chưa xong: ' + errMsg(err)); if (auth.currentUser) signOut(auth); }
      }
    };
  });
}

/* ================= shell & routing ================= */
function toggleMenu(force) {
  const ex = $('.menu'); if (ex || force === false) { ex && ex.remove(); return; }
  const m = document.createElement('div'); m.className = 'menu';
  m.innerHTML = `<div class="mh"><b>${esc(S.me.name)}</b>${esc(S.me.email)}<br>${esc(PROF_N[profOf(S.me)])}${S.me.unit ? ' · ' + esc(S.me.unit) : ''}</div>
    <button data-m="pw">Đổi mật khẩu</button><button data-m="out" style="color:var(--late)">Đăng xuất</button>`;
  $('.top').appendChild(m);
  m.onclick = e => e.stopPropagation();
  $('[data-m=pw]', m).onclick = () => { toggleMenu(false); pwDialog(); };
  $('[data-m=out]', m).onclick = () => { toggleMenu(false); signOut(auth); location.hash = ''; };
}
document.addEventListener('click', () => toggleMenu(false));

const HASH = { 'tong-quan': 'dash', 'viec-cua-toi': 'list', 'cong-trinh': 'prj', 'cong-trinh-moi': 'prjnew', 'lich-lam-viec': 'cal', 'bao-cao': 'report', 'cai-dat': 'settings', 'giao-viec': 'new', 'tra-cuu': 'lookup', 'mau-quy-trinh': 'tpl', 'tai-khoan': 'users', 'don-tu': 'forms', 'kho': 'kho', 'chat': 'chat' };
function parseHash() {
  const h = (location.hash || '').replace(/^#/, '');
  if (h.startsWith('hs-')) return ['detail', h.slice(3)];
  if (h.startsWith('ct-')) return ['prjd', h.slice(3)];
  if (h.startsWith('sua-ct-')) return ['prjnew', h.slice(7)];
  if (h.startsWith('don-moi-')) return ['formnew', h.slice(8)];
  if (h.startsWith('in-')) return ['print', h.slice(3)];
  if (h.startsWith('pk-')) return ['movep', h.slice(3)];
  if (h.startsWith('chat-')) return ['chat', h.slice(5)];
  return [HASH[h] || 'dash', ''];
}
function go(h) { if (location.hash === '#' + h) route(); else location.hash = h; }
function markNav() {
  const r = S.route === 'prjd' || S.route === 'prjnew' ? 'prj' : S.route === 'movep' ? 'kho' : ['formnew', 'print'].includes(S.route) || (S.route === 'detail' && isForm(getTask(S.param))) ? 'forms' : S.route === 'detail' ? 'list' : S.route;
  $$('#nav a, #bnav [data-r]').forEach(a => a.classList.toggle('on', a.dataset.r === r));
  setCrumb();
  updateBadge();
}
function updateBadge() { const b = $('#navBadge'); if (!b || !S.me) return; const n = myPending().length; b.textContent = n; b.hidden = !n; updateChatBadge(); syncBell(); }
function route() {
  if (!S.me) return;
  let [r, p] = parseHash();
  if ((r === 'new' && !isMgr()) || (r === 'users' && !isAdmin()) || (r === 'report' && !isMgr()) || (r === 'settings' && !isAdmin() && !canRecon())) r = 'list';
  if (r === 'prjnew' && !p && !isMgr()) r = 'prj';
  if (r !== 'prjd' && S._pcUnsub) { S._pcUnsub(); S._pcUnsub = null; }
  if (r === 'prjd' && p !== S.param) S.pdtab = 'ov';
  if (S.route === 'new' && S.dirtyNew && r !== 'new') {
    const target = location.hash; history.replaceState(null, '', '#giao-viec');
    confirmBox('Rời trang giao việc?', 'Thông tin bạn đã nhập chưa được giao. Rời trang sẽ mất các thay đổi (bấm “Lưu nháp” nếu muốn giữ lại).', 'Rời trang', true).then(ok => { if (ok) { S.dirtyNew = false; if (target === location.hash) route(); else location.hash = target; } });
    return;
  }
  closeDrawer(); ddClose(); sbMobile(false); tip.hide();
  if (r !== 'chat') closeRoom();
  if (r === 'chat' && S.route === 'chat' && $('.chatwrap')) { S.param = p; $('.chatwrap').classList.toggle('inroom', !!p); markNav(); drawChatList(); openRoom(p); return; }
  S.route = r; S.param = p; lazyData(r); markNav(); render(); window.scrollTo(0, 0);
}
/** GĐ 2.3.3: mở / hủy listener theo phân hệ đang xem (vật tư + phiếu kho) */
const LAZY_ROUTES = { items: ['kho', 'settings', 'detail', 'forms', 'new'], moves: ['kho', 'prjd', 'settings', 'report'] };   // trang công trình dùng tên vật tư ngay trên phiếu → không tải cả danh mục
function lazyData(r) { if (!S._ensure) return; for (const [k, rs] of Object.entries(LAZY_ROUTES)) { if (rs.includes(r)) S._ensure(k); else S._release(k); } }
window.addEventListener('hashchange', route);
function rerender(force) { if (S.me) { updateBadge(); if (S.route === 'chat' && !force) { drawChatList(); drawRoomHead(); return; } if (force || ['dash', 'list', 'detail', 'lookup', 'users', 'forms', 'print', 'kho', 'movep', 'tpl', 'prj', 'prjd', 'cal', 'report'].includes(S.route)) render(); } }
function render() {
  const a = $('#app'); if (!a) return;
  if (S.me && S.loaded) finSubs();
  if (!S.loaded) { a.innerHTML = '<div class="skwrap"><div class="sk" style="width:30%;height:22px"></div><div class="sk" style="width:18%"></div><div class="skrow">' + '<div class="sk" style="height:76px"></div>'.repeat(5) + '</div><div class="sk" style="height:260px"></div></div>'; return; }
  const keepY = ['dash', 'list', 'detail', 'forms', 'kho', 'lookup', 'users', 'tpl', 'prj', 'prjd', 'cal', 'report', 'settings'].includes(S.route) && a.dataset.r === S.route ? scrollY : 0;
  const ae = document.activeElement, aeId = ae && ae.id && a.contains(ae) ? ae.id : '', sel = aeId && 'selectionStart' in ae ? [ae.selectionStart, ae.selectionEnd] : null;
  a.dataset.r = S.route;
  ({ prj: vPrj, prjnew: vPrjForm, prjd: vPrjD, cal: vCal, report: vReport, settings: vSettings, dash: vDash, list: vList, new: vNew, lookup: vLookup, tpl: vTpl, detail: vDetail, users: vUsers, forms: vForms, formnew: vFormNew, print: vPrint, kho: vKho, movep: vMovePrint, chat: vChat })[S.route](a);
  markNav();
  if (keepY) scrollTo(0, keepY);
  if (aeId) { const n = document.getElementById(aeId); if (n) { n.focus({ preventScroll: true }); if (sel) try { n.setSelectionRange(sel[0], sel[1]); } catch {} } }
  if (S.drawer && ['dash', 'list', 'prjd', 'cal'].includes(S.route)) drawDrawer();
}

/* ================= UI v2 – nền tảng dùng chung ================= */
const LSK = k => 'gv2-' + (S.me ? S.me.uid : '') + '-' + k;
const lsGet = (k, d) => { try { const v = localStorage.getItem(LSK(k)); return v == null ? d : JSON.parse(v); } catch { return d; } };
const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(LSK(k)); else localStorage.setItem(LSK(k), JSON.stringify(v)); } catch {} };
const AVC = ['#1C5FB8', '#0F766E', '#B45309', '#7C3AED', '#BE123C', '#4D7C0F', '#0369A1', '#9333EA', '#C2410C', '#0E7490'];
const avColor = uid => { let h = 0; for (const c of String(uid || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return AVC[h % AVC.length]; };
const ini2 = n => { const p = (n || '?').trim().split(/\s+/); return ((p.length > 1 ? p[p.length - 2][0] : '') + p[p.length - 1][0]).toUpperCase(); };
const avatar = (uid, name, cls = '') => `<span class="uav ${cls}" style="background:${avColor(uid)}" title="${esc(name || '')}">${esc(ini2(name))}</span>`;
const person = (uid, name, cls = 'xs') => `<span class="person">${avatar(uid, name, cls)}<span>${esc(name || '—')}</span></span>`;
const isWide = () => !matchMedia('(max-width:900px)').matches;
const WD = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const STC = { doing: '#2563EB', soon: '#D97706', late: '#DC2626', done: '#15803D' };
const fmtDs = s => s ? s.slice(8) + '/' + s.slice(5, 7) : '—';
const relT = ts => { const m = Math.round((Date.now() - ts) / 60000); if (m < 1) return 'Vừa xong'; if (m < 60) return m + ' phút trước'; const h = Math.round(m / 60); if (h < 24) return h + ' giờ trước'; const d = Math.round(h / 24); return d === 1 ? 'Hôm qua' : d < 30 ? d + ' ngày trước' : fmtD(ymd(new Date(ts))); };
const tip = (() => { let el; return { show(t, x, y) { el = el || Object.assign(document.createElement('div'), { className: 'tip' }); el.textContent = t; document.body.appendChild(el); el.style.left = x + 'px'; el.style.top = y + 'px'; el.classList.add('show'); }, hide() { el && el.classList.remove('show'); } }; })();
document.addEventListener('mouseover', e => {
  const el = e.target.closest && e.target.closest('[data-tip]'); if (!el || !isWide()) return;
  const inSb = el.closest('.sb'); if (inSb && !$('#shell.mini')) return;
  const r = el.getBoundingClientRect();
  tip.show(el.dataset.tip, inSb ? r.right + 10 : Math.min(innerWidth - 220, Math.max(8, r.left + r.width / 2 - 40)), inSb ? r.top + r.height / 2 - 13 : r.bottom + 8);
});
document.addEventListener('mouseout', e => { if (e.target.closest && e.target.closest('[data-tip]')) tip.hide(); });
document.addEventListener('click', () => tip.hide(), true);
function ddOpen(anchor, html, cls = '', align = 'right') {
  ddClose(); const r = anchor.getBoundingClientRect(), d = document.createElement('div');
  d.className = 'dd ' + cls; d.id = 'dd'; d.innerHTML = html; document.body.appendChild(d);
  const w = d.offsetWidth; d.style.top = (r.bottom + scrollY + 6) + 'px';
  d.style.left = Math.max(8, Math.min(innerWidth - w - 8, align === 'right' ? r.right - w : r.left)) + 'px';
  setTimeout(() => document.addEventListener('click', ddOut), 0); return d;
}
function ddOut(e) { if (!e.target.closest('#dd')) ddClose(); }
function ddClose() { const d = $('#dd'); d && d.remove(); document.removeEventListener('click', ddOut); }

/* ================= UI v2 – khung: sidebar + topbar ================= */
const CRUMB = { prj: ['Công trình'], prjnew: ['Công trình', 'Tạo / sửa công trình'], prjd: ['Công trình', 'Chi tiết'], cal: ['Lịch làm việc'], report: ['Báo cáo'], settings: ['Cài đặt'], dash: ['Tổng quan'], list: ['Công việc'], new: ['Giao việc mới'], tpl: ['Mẫu quy trình'], forms: ['Đơn từ'], formnew: ['Đơn từ', 'Tạo đơn'], kho: ['Quản lý kho'], movep: ['Quản lý kho', 'Phiếu kho'], chat: ['Tin nhắn'], lookup: ['Tra cứu'], users: ['Tài khoản'], detail: ['Công việc', 'Chi tiết'], print: ['Đơn từ', 'Bản in'] };
const NAVDEF = () => [
  ['Tổng quan', [['tong-quan', 'dash', 'layout-dashboard', 'Tổng quan'], ['lich-lam-viec', 'cal', 'calendar-days', 'Lịch làm việc'], isMgr() && ['bao-cao', 'report', 'chart-gantt', 'Báo cáo']]],
  ['Dự án', [['cong-trinh', 'prj', 'building-2', 'Công trình'], ['viec-cua-toi', 'list', 'list-checks', 'Công việc'], isMgr() && ['giao-viec', 'new', 'square-plus', 'Giao việc mới'], ['mau-quy-trinh', 'tpl', 'workflow', 'Mẫu quy trình']]],
  ['Điều hành', [['don-tu', 'forms', 'file-text', 'Đơn từ', 'navBadge'], ['kho', 'kho', 'warehouse', 'Quản lý kho']]],
  ['Trao đổi', [['chat', 'chat', 'message-square', 'Tin nhắn', 'chatBadge']]],
  ['Hệ thống', [['tra-cuu', 'lookup', 'search', 'Tra cứu'], isAdmin() && ['tai-khoan', 'users', 'users', 'Tài khoản'], (isAdmin() || canRecon()) && ['cai-dat', 'settings', 'settings', isAdmin() ? 'Cài đặt' : 'Đối soát']]],
];
/* 3 thuộc tính độc lập: trạng thái xử lý (proc) · thời hạn (dl) · ưu tiên (pr).
   grp = nhóm KHÔNG trùng lặp dùng cho biểu đồ tỷ trọng (tổng = 100%). */
function attrs(t) {
  const i = info(t), done = i.st === 'done';
  const dl = done ? null : i.left === null ? 'ok' : i.left < 0 ? 'late' : i.left <= 2 ? 'soon' : 'ok';
  const grp = done ? (i.onTime === false ? 'donelate' : 'doneok') : dl;
  return { i, done, dl, pr: t.priority || 'normal', grp, lateDone: done && i.onTime === false };
}
const GRP = { doneok: ['Hoàn thành đúng hạn', '#15803D'], donelate: ['Hoàn thành trễ', '#86B49A'], ok: ['Đang xử lý – trong hạn', '#2563EB'], soon: ['Sắp đến hạn', '#D97706'], late: ['Quá hạn', '#DC2626'] };
const ST_OPT = [['all', 'Mọi trạng thái'], ['doing', 'Đang xử lý (chưa xong)'], ['soon', 'Sắp đến hạn (≤ 2 ngày)'], ['late', 'Quá hạn'], ['done', 'Hoàn thành'], ['donelate', 'Hoàn thành trễ']];
const matchSt = (a, st) => st === 'all' || (st === 'doing' ? !a.done : st === 'soon' ? a.dl === 'soon' : st === 'late' ? a.dl === 'late' : st === 'done' ? a.done : st === 'donelate' ? a.lateDone : true);
function buildShell() {
  S.f.scope = isMgr() ? lsGet('scope', 'all') : 'mine';
  $('#root').innerHTML = `<div class="shell ${lsGet('mini', false) ? 'mini' : ''}" id="shell">
    <aside class="sb" id="sb">
      <a class="sb-brand" href="#tong-quan"><img src="${LOGO}" alt="ARCOTEK" onerror="this.style.display='none'"><div><b>ARCOTEK</b><span>Quản lý công việc</span></div></a>
      <nav class="sb-nav" id="nav"></nav>
      <div class="sb-me" id="sbMe"></div>
    </aside>
    <div class="main"><header class="top" id="hdr"></header><main id="app" class="content"></main></div>
  </div><nav class="bnav" id="bnav"></nav>`;
  buildHeader();
}
function buildHeader() {
  if (!$('#hdr')) return;
  const N = NAVDEF();
  const col = lsGet('navcol', {});
  $('#nav').innerHTML = N.map(([sec, it]) => `<div class="sb-grp ${col[sec] ? 'col' : ''}"><button type="button" class="sb-sec" data-sec="${sec}" aria-expanded="${!col[sec]}">${sec}${ic('chevron-down', 14)}</button><div class="sb-items">` + it.filter(Boolean).map(([h, r, icn, l, bid]) =>
    `<a href="#${h}" data-r="${r}" data-tip="${l}">${ic(icn, 19)}<span class="lb">${l}</span>${bid ? `<span class="nbadge" id="${bid}" hidden></span>` : ''}</a>`).join('') + '</div></div>').join('');
  $$('#nav [data-sec]').forEach(b => b.onclick = () => { const c = lsGet('navcol', {}); c[b.dataset.sec] = !c[b.dataset.sec]; lsSet('navcol', c); b.parentNode.classList.toggle('col', !!c[b.dataset.sec]); b.setAttribute('aria-expanded', !c[b.dataset.sec]); });
  $('#sbMe').innerHTML = `${avatar(S.me.uid, S.me.name, 'lg')}<div class="sbw"><b>${esc(S.me.name)}</b><span>${esc(S.me.position || PROF_N[profOf(S.me)] || '')}${S.me.unit ? ' · ' + esc(S.me.unit) : ''}</span></div>
    <button class="ib sm" type="button" id="sbOut" data-tip="Đăng xuất" aria-label="Đăng xuất">${ic('log-out', 17)}</button>`;
  $('#hdr').innerHTML = `<button class="ib" id="sbToggle" type="button" aria-label="Thu gọn / mở menu" data-tip="Thu gọn / mở rộng menu">${ic('panel-left')}</button>
    <div class="crumb" id="crumb"></div>
    <div class="qs"><button type="button" id="qsBtn" aria-label="Tìm nhanh">${ic('search', 16)}<span>Tìm nhanh toàn hệ thống…</span><kbd>Ctrl K</kbd></button></div>
    ${isMgr() ? `<a class="btn hide-s" id="topNew" href="#giao-viec">${ic('plus', 16)}Giao việc</a>` : ''}
    <button class="ib bell" id="bellBtn" type="button" aria-label="Thông báo" data-tip="Thông báo">${ic('bell')}<span class="bn" id="bellN" hidden></span></button>
    <button id="whoBtn" type="button" class="whob" aria-label="Tài khoản">${avatar(S.me.uid, S.me.name)}</button>`;
  $('#bnav').innerHTML = `<a href="#tong-quan" data-r="dash">${ic('layout-dashboard', 21)}<span>Tổng quan</span></a><a href="#viec-cua-toi" data-r="list">${ic('list-checks', 21)}<span>Công việc</span></a>
    ${isMgr() ? `<a href="#giao-viec" data-r="new" class="fab" aria-label="Giao việc mới">${ic('plus', 22)}</a>` : `<a href="#don-tu" data-r="forms">${ic('file-text', 21)}<span>Đơn từ</span><i class="bc" id="formsBadgeM" hidden></i></a>`}
    <a href="#chat" data-r="chat">${ic('message-square', 21)}<span>Tin nhắn</span><i class="bc" id="chatBadgeM" hidden></i></a>
    <button type="button" id="bMenu">${ic('menu', 21)}<span>Menu</span></button>`;
  $('#whoBtn').onclick = e => { e.stopPropagation(); toggleMenu(); };
  $('#sbOut').onclick = () => { signOut(auth); location.hash = ''; };
  $('#sbToggle').onclick = () => { if (isWide()) { const m = !$('#shell').classList.contains('mini'); $('#shell').classList.toggle('mini', m); lsSet('mini', m); } else sbMobile(); };
  $('#bMenu').onclick = () => sbMobile();
  $('#qsBtn').onclick = cmdk;
  $('#bellBtn').onclick = e => { e.stopPropagation(); bellMenu(e.currentTarget); };
  if (window.__afterHeader) window.__afterHeader();
  markNav();
}
function sbMobile(force) {
  const sb = $('#sb'); if (!sb) return; const open = force ?? !sb.classList.contains('open');
  sb.classList.toggle('open', open); const o = $('.sbo'); o && o.remove();
  if (open) { const ov = document.createElement('div'); ov.className = 'ovl sbo'; ov.onclick = () => sbMobile(false); document.body.appendChild(ov); }
}
function setCrumb() {
  const c = $('#crumb'); if (!c) return;
  const k = S.route === 'detail' && isForm(getTask(S.param)) ? ['Đơn từ', 'Chi tiết đơn'] : CRUMB[S.route] || [''];
  const href = { 'Công việc': '#viec-cua-toi', 'Đơn từ': '#don-tu', 'Quản lý kho': '#kho', 'Công trình': '#cong-trinh' };
  c.innerHTML = k.length > 1 ? `<a class="c1" href="${href[k[0]] || '#'}">${k[0]}</a>${ic('chevron-right', 14)}<b>${k[1]}</b>` : `<b>${k[0]}</b>`;
  const nb = $('#topNew'); if (nb) nb.hidden = S.route === 'new';
}
function bellData() {
  const pend = myPending(), unread = Object.values(S.chats || {}).filter(chatUnread);
  const late = S.tasks.filter(t => !isForm(t) && isMine(t) && info(t).st === 'late');
  const turn = S.tasks.filter(t => !isForm(t) && info(t).st !== 'done' && (info(t).cur || {}).ownerUid === S.me.uid && t.assigneeUid !== S.me.uid);
  return { pend, unread, late, turn, n: pend.length + unread.length + late.length };
}
function syncBell() {
  if (!S.me) return; const b = $('#bellN'); if (!b) return;
  const d = bellData(); b.textContent = d.n > 99 ? '99+' : d.n; b.hidden = !d.n;
  const cm = $('#chatBadgeM'), cb = $('#chatBadge'); if (cm && cb) { cm.textContent = cb.textContent; cm.hidden = cb.hidden; }
  const fm = $('#formsBadgeM'), fb = $('#navBadge'); if (fm && fb) { fm.textContent = fb.textContent; fm.hidden = fb.hidden; }
}
function bellMenu(btn) {
  if ($('#dd.bellpop')) return ddClose();
  const d = bellData();
  const it = (href, icn, color, title, sub, key) => `<a href="${href}" ${key ? `data-k="${key}"` : ''}>${ic(icn, 18)}<div><b>${title}</b><small>${sub}</small></div></a>`;
  const dd = ddOpen(btn, `<h4>Thông báo</h4>
    ${d.pend.length ? it('#don-tu', 'file-pen-line', 'warn', `${d.pend.length} đơn đang chờ bạn duyệt`, esc(d.pend.slice(0, 3).map(t => (FORMS[t.formType] || {}).name || t.title).join(' · '))) : ''}
    ${d.unread.length ? it('#chat', 'message-square', 'blue', `${d.unread.length} cuộc trò chuyện có tin mới`, esc(d.unread.slice(0, 3).map(chatName).join(' · '))) : ''}
    ${d.late.length ? it('#viec-cua-toi', 'triangle-alert', 'bad', `${d.late.length} công việc của bạn quá hạn`, esc(d.late.slice(0, 3).map(t => t.code).join(', ')), 'late') : ''}
    ${d.turn.length ? it('#viec-cua-toi', 'corner-up-left', 'blue', `${d.turn.length} công việc đến lượt bạn xử lý`, esc(d.turn.slice(0, 3).map(t => t.code).join(', ')), 'turn') : ''}
    ${!d.n && !d.turn.length ? `<div class="empty sm">${ic('inbox', 28)}<b>Không có thông báo mới</b></div>` : ''}`, 'bellpop');
  $$('a', dd).forEach(a => a.onclick = () => { ddClose(); if (a.dataset.k === 'late') { S.f.st = 'late'; S.f.scope = 'mine'; } if (a.dataset.k === 'turn') { S.f.st = 'all'; S.f.scope = 'mine'; } });
}
function cmdk() {
  if ($('.cmdk')) return;
  const o = document.createElement('div'); o.className = 'ovl'; const m = document.createElement('div'); m.className = 'cmdk'; m.setAttribute('role', 'dialog');
  m.innerHTML = `<div class="kin">${ic('search', 18)}<input id="kq" placeholder="Tìm công việc, đơn theo mã, tên, người thực hiện… hoặc đi đến trang" autocomplete="off"></div><div class="res" id="kr"></div><div class="ft"><span><kbd>↑</kbd> <kbd>↓</kbd> chọn</span><span><kbd>Enter</kbd> mở</span><span><kbd>Esc</kbd> đóng</span></div>`;
  document.body.append(o, m); let idx = 0, items = [];
  const close = () => { o.remove(); m.remove(); document.removeEventListener('keydown', key, true); };
  const pages = [['tong-quan', 'layout-dashboard', 'Tổng quan'], ['viec-cua-toi', 'list-checks', 'Công việc'], isMgr() && ['giao-viec', 'square-plus', 'Giao việc mới'], ['mau-quy-trinh', 'workflow', 'Mẫu quy trình'], ['don-tu', 'file-text', 'Đơn từ'], ['kho', 'warehouse', 'Quản lý kho'], ['chat', 'message-square', 'Tin nhắn'], ['tra-cuu', 'search', 'Tra cứu'], isAdmin() && ['tai-khoan', 'users', 'Tài khoản']].filter(Boolean);
  const draw = () => {
    const q = $('#kq').value.trim().toLowerCase();
    const pg = pages.filter(p => !q || p[2].toLowerCase().includes(q)).slice(0, q ? 5 : 9);
    const ts = q ? S.tasks.filter(t => [t.code, t.title, uname(t.assigneeUid, t.assigneeName)].join(' ').toLowerCase().includes(q)).slice(0, 10) : [];
    items = [...pg.map(p => ({ go: () => go(p[0]), html: `${ic(p[1], 17)}<span>${p[2]}</span>` })), ...ts.map(t => ({ go: () => isForm(t) ? go('hs-' + t.id) : openTask(t.id), html: `<span class="kc">${esc(t.code)}</span><span>${esc(isForm(t) ? ((FORMS[t.formType] || {}).name || t.title) : t.title)}</span>${isForm(t) ? `<span class="b2 b-gray">Đơn</span>` : stB(info(t))}` }))];
    idx = Math.min(idx, Math.max(0, items.length - 1));
    $('#kr').innerHTML = (pg.length ? '<h4>Trang</h4>' : '') + items.slice(0, pg.length).map((x, k) => `<a href="#" data-k="${k}" class="${k === idx ? 'on' : ''}">${x.html}</a>`).join('')
      + (ts.length ? '<h4>Công việc & đơn</h4>' : '') + items.slice(pg.length).map((x, k) => `<a href="#" data-k="${k + pg.length}" class="${k + pg.length === idx ? 'on' : ''}">${x.html}</a>`).join('')
      || '<div class="empty sm">Không tìm thấy kết quả</div>';
    $$('#kr a').forEach(a => a.onclick = e => { e.preventDefault(); close(); items[+a.dataset.k].go(); });
  };
  const key = e => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    else if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); idx = (idx + 1) % items.length; draw(); }
    else if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); idx = (idx - 1 + items.length) % items.length; draw(); }
    else if (e.key === 'Enter') { e.preventDefault(); const x = items[idx]; close(); x && x.go(); }
  };
  document.addEventListener('keydown', key, true); o.onclick = close; $('#kq').oninput = () => { idx = 0; draw(); }; draw(); $('#kq').focus();
}
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && S.me) { e.preventDefault(); cmdk(); return; }
  if (e.key === 'Escape' && $('#modal').hidden && !$('.cmdk')) { if ($('#dd')) ddClose(); else if ($('#drawer')) closeDrawer(); else if ($('#sb.open')) sbMobile(false); }
});

/* ================= UI v2 – badge, bộ lọc, danh sách ================= */
const stB = i => { if (i.st !== 'done') return '<span class="b2 b-doing">Đang xử lý</span>'; return i.onTime === false ? '<span class="b2 b-dlate">Hoàn thành trễ</span>' : '<span class="b2 b-done">Hoàn thành</span>'; };
const prB = p => p === 'hot' ? '<span class="b2 nd p-hot">Hỏa tốc</span>' : p === 'urgent' ? '<span class="b2 nd p-urgent">Gấp</span>' : '<span class="b2 nd p-normal">Bình thường</span>';
const prBi = p => p === 'hot' || p === 'urgent' ? prB(p) + ' ' : '';
const dueHint = i => i.st === 'done' ? '' : i.left === null ? '' : i.left < 0 ? `<small class="c-late">Trễ ${-i.left} ngày</small>` : i.left <= 2 ? `<small class="c-soon">${i.left === 0 ? 'Hạn hôm nay' : 'Còn ' + i.left + ' ngày'}</small>` : '';
const progH = i => { const a = i.st === 'done' ? 'done' : i.left !== null && i.left < 0 ? 'late' : i.left !== null && i.left <= 2 ? 'soon' : 'ok'; return `<span class="pg2"><span class="bar2 ${a}"><i style="width:${i.pct}%"></i></span><b>${i.pct}%</b></span>`; };
const PRI_ORD = { hot: 0, urgent: 1, normal: 2 }, ST_ORD = { late: 0, soon: 1, doing: 2, done: 3 };
const TIME_OPT = [['all', 'Mọi thời gian'], ['7', 'Giao trong 7 ngày'], ['30', 'Giao trong 30 ngày'], ['90', 'Giao trong 90 ngày']];
function scopedF() {
  return scoped().filter(t => S.f.time === 'all' || !t.start || diffDays(t.start, ymd()) <= +S.f.time)
    .filter(t => !isMgr() || S.f.user === 'all' || t.assigneeUid === S.f.user || (t.steps || []).some(s => s.ownerUid === S.f.user))
    .filter(t => !S.f.proj || S.f.proj === 'all' || (S.f.proj === '-' ? !t.projectId : t.projectId === S.f.proj));
}
function listRows(base) {
  const q = (S.f.q || '').trim().toLowerCase(), st = S.f.st;
  const rows = base.map(t => { const a = attrs(t); return { t, i: a.i, a }; })
    .filter(x => matchSt(x.a, st))
    .filter(x => S.f.prio === 'all' || (S.f.prio === 'gap' ? x.a.pr !== 'normal' : x.a.pr === S.f.prio))
    .filter(x => !q || [x.t.code, x.t.title, uname(x.t.assigneeUid, x.t.assigneeName), x.t.unit, projName(x.t), x.i.cur && x.i.cur.name].join(' ').toLowerCase().includes(q));
  const so = S.sort || { k: 'def', d: 1 }, d = so.d;
  const val = ({ t, i }) => ({ code: t.code, title: t.title, assignee: uname(t.assigneeUid, t.assigneeName), pct: i.pct, start: t.start || '', due: t.due || '9', prio: PRI_ORD[t.priority || 'normal'], st: ST_ORD[i.st], step: i.cur ? i.cur.name : '~' })[so.k];
  if (so.k === 'def') rows.sort((a, b) => { const ad = a.i.st === 'done', bd = b.i.st === 'done'; if (ad !== bd) return ad ? 1 : -1; if (ad) return (b.t.completedAt || 0) - (a.t.completedAt || 0); return (a.t.due || '9').localeCompare(b.t.due || '9'); });
  else rows.sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'string' ? x.localeCompare(y, 'vi') : x - y) * d; });
  return rows;
}
const TCOLS = [['code', 'Mã', 138], ['title', 'Tên công việc', 0], ['assignee', 'Người thực hiện', 168], ['step', 'Bước đang xử lý', 200, 'step'], ['pct', 'Tiến độ', 150], ['start', 'Ngày giao', 106, 'start'], ['due', 'Hạn hoàn thành', 122], ['prio', 'Ưu tiên', 108, 'prio'], ['st', 'Trạng thái', 140], ['acts', '', 74]];
const PAGE = 50;
function drawList(card, base, getBase = scopedF) {
  S.view = S.view || lsGet('view', 'list'); S.sort = S.sort || lsGet('sort', { k: 'def', d: 1 }); S.cols = S.cols || lsGet('cols2', { step: 'auto', start: false, prio: false });
  const rows = listRows(base), pages = Math.max(1, Math.ceil(rows.length / PAGE)); S.f.page = Math.min(S.f.page || 1, pages);
  const pageRows = S.view === 'list' ? rows.slice((S.f.page - 1) * PAGE, S.f.page * PAGE) : rows;
  const cw = card.clientWidth || ($('#app') ? $('#app').clientWidth : 1200), showStep = S.cols.step === 'auto' ? cw >= 1180 : !!S.cols.step;
  S._compact = cw < 1040;
  const cols = TCOLS.filter(c => !c[3] || (c[3] === 'step' ? showStep : S.cols[c[3]])).filter(c => !(S._compact && c[0] === 'acts')).map(c => S._compact && c[0] === 'assignee' ? ['assignee', 'Người TH', 80] : S._compact && c[0] === 'pct' ? ['pct', 'Tiến độ', 116] : S._compact && c[0] === 'code' ? ['code', 'Mã', 122] : c);
  const minW = cols.reduce((s, c) => s + (c[2] || (S._compact ? 230 : 280)), 0);
  S._showStep = showStep;
  const projs = projList();
  const nf = [S.f.st !== 'all', isMgr() && S.f.user !== 'all', S.f.prio !== 'all', S.f.time !== 'all', S.f.proj && S.f.proj !== 'all'].filter(Boolean).length;
  card.innerHTML = `<div class="tb">
      <div class="sbox">${ic('search', 16)}<input class="in sm" id="q" type="search" placeholder="Lọc trong danh sách: mã, tên, người thực hiện…" value="${esc(S.f.q)}" aria-label="Lọc trong danh sách"></div>
      <button class="btn ghost sm fbtn ${nf ? 'on' : ''}" id="fBtn" type="button" aria-haspopup="true">${ic('list-filter', 16)}Bộ lọc${nf ? `<span class="fc">${nf}</span>` : ''}</button>
      ${nf ? `<button class="btn ghost sm" id="fClr" type="button" data-tip="Xóa bộ lọc">${ic('x', 15)}<span class="hide-m">Xóa lọc</span></button>` : ''}
      <span class="grow"></span>
      <div class="seg" id="vw">${[['list', 'list', 'Danh sách'], ['kanban', 'columns-3', 'Bảng'], ['gantt', 'chart-gantt', 'Tiến độ']].map(([k, icn, l]) => `<button type="button" data-v="${k}" class="${S.view === k ? 'on' : ''}" aria-label="${l}">${ic(icn, 16)}<span class="hide-l">${l}</span></button>`).join('')}</div>
      <button class="btn ghost sm hide-xs" id="colBtn" type="button" data-tip="Ẩn / hiện cột" aria-label="Ẩn / hiện cột">${ic('columns-2', 16)}</button>
      <button class="btn ghost sm" id="copyRep" type="button" data-tip="Sao chép báo cáo theo bộ lọc hiện tại">${ic('clipboard-copy', 16)}<span class="hide-l">Sao chép báo cáo</span></button>
    </div><div id="lv"></div>`;
  const lv = $('#lv', card);
  if (!rows.length) lv.innerHTML = `<div class="empty">${ic('inbox', 30)}<b>${base.length ? 'Không có công việc phù hợp' : 'Chưa có công việc nào'}</b>${base.length ? 'Thử bỏ bớt bộ lọc hoặc từ khóa.' : 'Khi được giao việc, công việc sẽ hiện ở đây.'}</div>`;
  else if (S.view === 'kanban') lv.innerHTML = kanbanH(rows);
  else if (S.view === 'gantt') lv.innerHTML = ganttH(rows);
  else lv.innerHTML = `<div class="tw"><table class="tbl2" style="min-width:${minW}px"><thead><tr>${cols.map(([k, l, w]) => `<th style="width:${w ? w + 'px' : 'auto'}" class="${k !== 'acts' ? 's' : ''} ${S.sort.k === k ? 'sorted' : ''}" data-k="${k}">${l}${k !== 'acts' ? `<span class="ar">${S.sort.k === k ? (S.sort.d > 0 ? '↑' : '↓') : '↕'}</span>` : ''}</th>`).join('')}</tr></thead>
    <tbody>${pageRows.map(x => rowH(x, cols)).join('')}</tbody></table></div>
    <div class="mcards">${pageRows.map(mcardH).join('')}</div>
    <div class="tfoot"><span>Hiển thị <b>${pageRows.length}</b> / ${rows.length} công việc${rows.length !== base.length ? ` (lọc từ ${base.length})` : ''}</span>${S.taskMore ? `<button class="btn ghost sm" id="tMore" type="button" title="Mỗi lần tải thêm 100 công việc cũ hơn (đọc một lần, không theo dõi trực tiếp)">Tải thêm công việc cũ hơn</button>` : ''}${pages > 1 ? `<div class="pgn"><button class="ib sm" id="pPrev" ${S.f.page <= 1 ? 'disabled' : ''} aria-label="Trang trước">${ic('chevron-left', 16)}</button><span>Trang ${S.f.page} / ${pages}</span><button class="ib sm" id="pNext" ${S.f.page >= pages ? 'disabled' : ''} aria-label="Trang sau">${ic('chevron-right', 16)}</button></div>` : ''}</div>`;
  const redraw = () => { const y = scrollY; drawList(card, getBase(), getBase); scrollTo(0, y); };
  const q = $('#q', card); q.oninput = () => { S.f.q = q.value; S.f.page = 1;
    // GĐ 2.3.3: tìm thêm TRÊN MÁY CHỦ sau 500 ms ngừng gõ (mã / đầu tên, có / không dấu) – tránh mỗi phím một lượt truy vấn; tắt khi tiết kiệm
    clearTimeout(S._sqT); const qv = q.value.trim(); if (qv.length >= (S.saver ? 3 : 2) && S.taskMore) S._sqT = setTimeout(() => serverSearch(qv).then(() => { if (S.f.q.trim() === qv) rerender(); }).catch(() => {}), S.saver ? 900 : 500);   /* GĐ 2.3.4.1: tiết kiệm mặc định BẬT → vẫn tìm máy chủ (≥ 3 ký tự, chờ 0,9 s) */ const p = q.selectionStart; redraw(); const n = $('#q', card); n.focus(); n.setSelectionRange(p, p); };
  $('#fBtn', card).onclick = e => {
    e.stopPropagation(); if ($('#dd.fpanel')) return ddClose();
    const sel = (id, val, opts, label) => `<label class="fl"><span>${label}</span><select class="in sm" id="${id}">${opts.map(([k, l]) => `<option value="${k}" ${String(val) === String(k) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
    const d = ddOpen(e.currentTarget, `<h4>Bộ lọc công việc</h4>
      ${sel('fSt', S.f.st, ST_OPT, 'Trạng thái / thời hạn')}
      ${isMgr() ? sel('fUs', S.f.user, [['all', 'Mọi người thực hiện'], ...activeUsers().map(u => [u.uid, esc(u.name)])], 'Người thực hiện / phụ trách bước') : ''}
      ${sel('fPr', S.f.prio, [['all', 'Mọi mức ưu tiên'], ['gap', 'Gấp + Hỏa tốc'], ...Object.entries(PRIO)], 'Mức độ ưu tiên')}
      ${sel('fTi', S.f.time, TIME_OPT, 'Thời gian giao')}
      ${projs.length ? sel('fPj', S.f.proj || 'all', [['all', 'Mọi công trình'], ['-', 'Không gắn công trình (gồm dữ liệu cũ)'], ...projs.map(p => [esc(p.id), esc(p.code + ' – ' + p.name)])], 'Công trình') : ''}
      <div class="fact"><button class="btn ghost sm" type="button" id="fReset">Xóa bộ lọc</button><button class="btn sm" type="button" id="fDone">Xong</button></div>`, 'fpanel', 'left');
    [['fSt', 'st'], ['fUs', 'user'], ['fPr', 'prio'], ['fTi', 'time'], ['fPj', 'proj']].forEach(([id, k]) => { const el = $('#' + id, d); if (el) el.onchange = () => { S.f[k] = el.value; S.f.page = 1; redraw(); $('#fBtn').click(); }; });
    $('#fReset', d).onclick = () => { Object.assign(S.f, { st: 'all', user: 'all', prio: 'all', time: 'all', proj: 'all', page: 1 }); ddClose(); redraw(); };
    $('#fDone', d).onclick = () => ddClose();
  };
  $('#fClr', card) && ($('#fClr', card).onclick = () => { Object.assign(S.f, { st: 'all', user: 'all', prio: 'all', time: 'all', proj: 'all', page: 1 }); redraw(); });
  $$('#vw button', card).forEach(b => b.onclick = () => { S.view = b.dataset.v; lsSet('view', S.view); redraw(); });
  $$('th.s', card).forEach(th => th.onclick = () => { const k = th.dataset.k; S.sort = S.sort.k === k ? (S.sort.d > 0 ? { k, d: -1 } : { k: 'def', d: 1 }) : { k, d: 1 }; lsSet('sort', S.sort); redraw(); });
  $$('[data-open]', card).forEach(x => { x.onclick = e => { if (e.target.closest('a,button')) return; openTask(x.dataset.open); }; x.onkeydown = e => { if (e.key === 'Enter') openTask(x.dataset.open); }; });
  $$('[data-op]', card).forEach(b => b.onclick = e => { e.stopPropagation(); openTask(b.dataset.op); });
  $('#tMore', card) && ($('#tMore', card).onclick = e => { e.target.disabled = true; S._subOwn && S._subOwn().catch(err => toast(errMsg(err))); });
  $('#pPrev', card) && ($('#pPrev', card).onclick = () => { S.f.page--; redraw(); card.scrollIntoView({ block: 'start' }); });
  $('#pNext', card) && ($('#pNext', card).onclick = () => { S.f.page++; redraw(); card.scrollIntoView({ block: 'start' }); });
  $('#copyRep', card).onclick = () => copyReport(rows);
  $('#colBtn', card).onclick = e => {
    e.stopPropagation(); const d = ddOpen(e.currentTarget, `<h4>Hiển thị cột</h4>${[['step', 'Bước đang xử lý'], ['start', 'Ngày giao'], ['prio', 'Mức độ ưu tiên']].map(([k, l]) => `<label class="it"><input type="checkbox" data-c="${k}" ${(k === 'step' ? S._showStep : S.cols[k]) ? 'checked' : ''}> ${l}</label>`).join('')}<div class="hint" style="padding:4px 9px">Cột “Bước” tự ẩn khi màn hình hẹp, tên bước hiện dưới tên công việc.</div>`);
    $$('input', d).forEach(x => x.onchange = () => { S.cols[x.dataset.c] = x.checked; lsSet('cols2', S.cols); const y = scrollY; drawList(card, getBase(), getBase); scrollTo(0, y); });
  };
}
function rowH({ t, i }, cols) {
  const an = uname(t.assigneeUid, t.assigneeName), C = {
    code: `<td class="code2">${esc(t.code)}</td>`,
    title: `<td class="ttl2" title="${esc(t.title)}"><span class="tl1">${!S.cols.prio ? prBi(t.priority) : ''}<span>${esc(t.title)}</span></span><small>${!S._showStep ? (i.cur ? `Bước ${i.curIdx + 1}/${i.total}: ${esc(i.cur.name)}` : 'Đã xong các bước') + ' · ' : ''}${projName(t) ? esc(projName(t)) + ' · ' : ''}Giao bởi ${esc(uname(t.assignerUid, t.assignerName))}</small></td>`,
    assignee: `<td>${S._compact ? avatar(t.assigneeUid, an) : person(t.assigneeUid, an)}</td>`,
    step: `<td class="stp" title="${esc(i.cur ? i.cur.name : '')}">${i.cur ? `<span class="tl1"><span>${esc(i.cur.name)}</span></span><small>Bước ${i.curIdx + 1}/${i.total}${i.cur.ownerUid && i.cur.ownerUid !== t.assigneeUid ? ' · ' + esc(uname(i.cur.ownerUid, i.cur.ownerName)) : ''}${i.stepLate && i.st !== 'late' ? ' · <b class="c-late">bước trễ</b>' : ''}</small>` : '<span class="c-ok">Đã xong các bước</span>'}</td>`,
    pct: `<td>${progH(i)}</td>`, start: `<td class="num">${fmtD(t.start)}</td>`,
    due: `<td class="num due2">${fmtD(t.due)}${dueHint(i)}</td>`, prio: `<td>${prB(t.priority || 'normal')}</td>`, st: `<td class="stc">${stB(i)}</td>`,
    acts: `<td><span class="acts2"><a class="ib sm ${chatUnread(S.chats['task_' + t.id]) ? 'dot' : ''}" href="#chat-task_${esc(t.id)}" data-tip="Chat công việc" aria-label="Chat công việc">${ic('message-square', 16)}</a><button class="ib sm" type="button" data-op="${esc(t.id)}" data-tip="Xem chi tiết" aria-label="Xem chi tiết">${ic('panel-right-open', 16)}</button></span></td>`,
  };
  return `<tr data-open="${esc(t.id)}" tabindex="0" class="${S.drawer === t.id ? 'sel' : ''} ${i.st === 'late' ? 'rlate' : ''}">${cols.map(c => C[c[0]]).join('')}</tr>`;
}
const mcardH = ({ t, i }) => `<div class="mc" data-open="${esc(t.id)}" tabindex="0"><div class="r"><span class="code2">${esc(t.code)}</span>${prBi(t.priority)}<span class="sp"></span>${stB(i)}</div><b>${esc(t.title)}</b>
  <div class="r">${person(t.assigneeUid, uname(t.assigneeUid, t.assigneeName))}<span class="sp"></span><span class="nw">${fmtD(t.due)}</span></div>
  ${progH(i)}<div class="r sm">${i.cur ? `Bước ${i.curIdx + 1}/${i.total}: ${esc(i.cur.name)}` : 'Đã xong các bước'}<span class="sp"></span>${dueHint(i)}</div></div>`;
function kanbanH(rows) {
  const COLK = [['ok', 'Đang xử lý – trong hạn', 'b-doing'], ['soon', 'Sắp đến hạn', 'b-soon'], ['late', 'Quá hạn', 'b-late'], ['done', 'Hoàn thành', 'b-done']];
  return `<div class="kb">${COLK.map(([k, l, cls]) => { const lst = rows.filter(x => (x.a.done ? 'done' : x.a.dl) === k); return `<div class="kb-col"><div class="kb-h"><span class="b2 ${cls}">${l}</span><span class="n">${lst.length}</span></div><div class="kb-b">${lst.map(({ t, i }) =>
    `<div class="kc" data-open="${esc(t.id)}" tabindex="0"><div class="r"><span class="code2">${esc(t.code)}</span><span class="sp"></span>${prBi(t.priority)}${i.onTime === false ? '<span class="b2 nd b-dlate">Trễ</span>' : ''}</div><b>${esc(t.title)}</b>${progH(i)}<div class="r">${avatar(t.assigneeUid, uname(t.assigneeUid, t.assigneeName), 'xs')}<span class="ell">${i.cur ? esc(i.cur.name) : 'Hoàn thành'}</span><span class="sp"></span><b class="nw ${k === 'late' ? 'c-late' : k === 'soon' ? 'c-soon' : ''}">${k === 'late' ? 'Trễ ' + -i.left + 'n' : fmtDs(t.due)}</b></div></div>`).join('') || '<div class="kb-empty">Không có</div>'}</div></div>`; }).join('')}</div>`;
}
function ganttH(rows) {
  const today = ymd(), list = rows.filter(x => x.t.start && x.t.due);
  if (!list.length) return '<div class="empty">Chưa có dữ liệu ngày để vẽ tiến độ.</div>';
  let from = list.reduce((m, x) => x.t.start < m ? x.t.start : m, today), to = list.reduce((m, x) => x.t.due > m ? x.t.due : m, today);
  if (diffDays(from, today) > 60) from = addDays(today, -60); if (diffDays(from, to) > 150) to = addDays(from, 150);
  const n = diffDays(from, to) + 2, W = 100 / n, days = Array.from({ length: n }, (_, k) => addDays(from, k));
  const pos = d => Math.max(0, Math.min(n, diffDays(from, d)));
  return `<div class="gt"><div class="gt-in" style="min-width:${300 + n * 24}px">
    <div class="gt-h"><div class="lab">Công việc</div><div class="gt-days" style="grid-template-columns:repeat(${n},1fr)">${days.map(d => { const w = parseD(d).getDay(); return `<div class="${w === 0 || w === 6 ? 'we' : ''} ${d === today ? 'td' : ''}"><span>${['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][w]}</span><span>${d.slice(8)}/${d.slice(5, 7)}</span></div>`; }).join('')}</div></div>
    ${list.map(({ t, i }) => { let prev = t.start; const segs = (t.steps || []).map((s, k) => { const len = Math.max(.4, diffDays(prev, s.due || prev) + (k === 0 ? 1 : 0)); prev = s.due || prev; const c = s.status === 'done' ? '#15803D' : k === i.curIdx ? (i.st === 'late' || i.stepLate ? '#DC2626' : '#185ABD') : '#B9C6D6'; return `<i style="flex:${len};background:${c}" title="${esc(s.name)} – hạn ${fmtD(s.due)}"></i>`; }).join('');
      const l = pos(t.start), r = pos(addDays(t.due, 1));
      return `<div class="gt-r" data-open="${esc(t.id)}" tabindex="0"><div class="lab">${avatar(t.assigneeUid, uname(t.assigneeUid, t.assigneeName), 'xs')}<span title="${esc(t.title)}">${esc(t.title)}</span></div><div class="gt-track">${days.map((d, k) => { const w = parseD(d).getDay(); return w === 0 || w === 6 ? `<span class="gt-we" style="left:${k * W}%;width:${W}%"></span>` : ''; }).join('')}<span class="gt-today" style="left:${(pos(today) + .5) * W}%"></span>${r > l ? `<div class="gt-bar" style="left:${l * W}%;width:${(r - l) * W}%">${segs}</div>` : ''}</div></div>`; }).join('')}
  </div></div>`;
}
async function copyReport(rows) {
  rows = rows || listRows(scopedF());
  const lines = [`BÁO CÁO TIẾN ĐỘ CÔNG VIỆC – ARCOTEK – ${fmtD(ymd())}`, ''];
  rows.forEach(({ t, i }, k) => {
    lines.push(`${k + 1}. [${t.code}] ${t.title}`);
    lines.push(`   - Người thực hiện: ${uname(t.assigneeUid, t.assigneeName)} | Hạn: ${fmtD(t.due)} | ${ST[i.st]} (${i.pct}%)${i.st === 'late' ? ` – trễ ${-i.left} ngày` : ''}`);
    if (i.cur) lines.push(`   - Đang ở bước ${i.curIdx + 1}/${i.total}: ${i.cur.name}${i.stepLate ? ' (trễ hạn bước)' : ''}`);
    const last = (t.log || []).find(l => l.type === 'report');
    if (last) lines.push(`   - Báo cáo gần nhất (${fmtT(last.t)}, ${last.by}): ${last.text}`);
  });
  try { await navigator.clipboard.writeText(lines.join('\n')); toast(`Đã sao chép báo cáo ${rows.length} công việc — dán vào Zalo/email.`); }
  catch { openModal(`<h3>Báo cáo tiến độ</h3><textarea class="in" style="min-height:300px">${esc(lines.join('\n'))}</textarea><div class="mact"><button class="btn" data-x>Đóng</button></div>`, b => b.querySelector('[data-x]').onclick = closeModal); }
}

/* ================= UI v2 – Dashboard & Công việc ================= */
const scopeSeg = () => isMgr() ? `<div class="seg" id="scope">${[['mine', 'Việc của tôi'], ['given', 'Việc tôi giao'], ['all', 'Tất cả']].map(([k, l]) => `<button type="button" data-s="${k}" class="${S.f.scope === k ? 'on' : ''}">${l}</button>`).join('')}</div>` : '';
function wireScope(a, redraw) { $$('#scope button', a).forEach(b => b.onclick = () => { S.f.scope = b.dataset.s; lsSet('scope', S.f.scope); S.f.page = 1; $$('#scope button', a).forEach(x => x.classList.toggle('on', x === b)); redraw(); }); }
function vDash(a) {
  const now = new Date();
  a.innerHTML = `<div class="ph"><div><h1>Xin chào, ${esc(S.me.name)}</h1><div class="sub">${WD[now.getDay()]}, ngày ${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}${isMgr() ? '' : ' · Công việc của bạn'}</div></div>
      <div class="tools">${isMgr() ? scopeSeg() : ''}<select class="in sm" id="dTime" aria-label="Thời gian">${TIME_OPT.map(([k, l]) => `<option value="${k}" ${S.f.time === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        ${isMgr() ? `<select class="in sm" id="dUser" aria-label="Nhân viên"><option value="all">Tất cả nhân viên</option>${activeUsers().map(u => `<option value="${esc(u.uid)}" ${S.f.user === u.uid ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>` : ''}</div></div>
    <div class="srvk" id="srvk"></div>
    <div class="kpis" id="kpis"></div>
    <div class="dgrid" id="dg"></div>`;
  // Số liệu trên MÁY CHỦ (toàn bộ dữ liệu được phép xem) – khác với các ô bên dưới (tính trên công việc đã tải)
  const sk = $('#srvk'), paint = c => { sk.innerHTML = `<div class="hint" style="margin:-4px 0 10px">${ic('list-checks', 13)} Trên máy chủ (${esc(c.scope)}): <b>${c.total}</b> công việc · đang làm <b>${c.open}</b> · quá hạn <b style="color:var(--bad)">${c.overdue}</b>. Các ô bên dưới tính trên <b>${S.tasks.length}</b> công việc đã tải gần nhất${S.taskMore ? ' (còn dữ liệu cũ hơn chưa tải)' : ''}. Cập nhật lúc ${new Date(c.at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} · <a href="#" id="srvR">Làm mới</a></div>`;
    const rb = $('#srvR', sk); rb && (rb.onclick = e => { e.preventDefault(); S._cnt = null; sk.innerHTML = '<div class="hint" style="margin:-4px 0 10px">Đang đếm trên máy chủ…</div>'; serverCounts().then(c2 => { S._cnt = c2; paint(c2); }).catch(err => toast(errMsg(err))); }); };
  // GĐ 2.3.3: số đếm máy chủ giữ 10 phút (chế độ tiết kiệm: 30 phút); làm mới thủ công khi cần → không đếm lại mỗi lần mở Tổng quan
  if (S._cnt && Date.now() - S._cnt.at < ((S.resMuc || 0) >= 80 ? 60 : S.saver ? 30 : 10) * 60e3) paint(S._cnt); else serverCounts().then(c => { S._cnt = c; if (document.body.contains(sk)) paint(c); }).catch(() => { sk.innerHTML = `<div class="hint" style="margin:-4px 0 10px">Các ô bên dưới tính trên ${S.tasks.length} công việc đã tải gần nhất.</div>`; });
  $('#dTime').onchange = e => { S.f.time = e.target.value; drawDash(); };
  $('#dUser') && ($('#dUser').onchange = e => { S.f.user = e.target.value; drawDash(); });
  wireScope(a, drawDash);
  drawDash();
}
function drawKpis() {
  const base = scopedF(), A = base.map(attrs), cnt = { all: A.length, doing: A.filter(x => !x.done).length, soon: A.filter(x => x.dl === 'soon').length, late: A.filter(x => x.dl === 'late').length, done: A.filter(x => x.done).length, donelate: A.filter(x => x.lateDone).length };
  const K = [['all', 'Tổng công việc', 'layers', ''], ['doing', 'Đang xử lý', 'loader', 'Tất cả việc chưa hoàn thành'], ['soon', 'Sắp đến hạn', 'clock-alert', 'Còn ≤ 2 ngày'], ['late', 'Quá hạn', 'triangle-alert', 'Chưa xong, đã qua hạn'], ['done', 'Hoàn thành', 'circle-check-big', cnt.donelate ? `${cnt.donelate} việc hoàn thành trễ` : 'Tất cả đúng hạn']];
  const box = $('#kpis'); if (!box) return { cnt, A };
  box.innerHTML = K.map(([k, l, icn, sub]) => `<button type="button" class="kpi k-${k}" data-k="${k}" data-tip="${sub ? esc(sub) + ' · ' : ''}Bấm để xem danh sách"><span class="ki">${ic(icn, 20)}</span><b>${cnt[k]}</b><span>${l}</span></button>`).join('');
  $$('.kpi', box).forEach(b => b.onclick = () => { S.f.st = b.dataset.k === 'all' ? 'all' : b.dataset.k; S.f.page = 1; tip.hide(); go('viec-cua-toi'); });
  return { cnt, A };
}
function drawDash() {
  if (!$('#kpis')) return;
  const { cnt, A } = drawKpis(), tot = A.length || 1, G = Object.keys(GRP), gc = {}; G.forEach(k => gc[k] = A.filter(x => x.grp === k).length);
  let acc = 0; const R = 50, C = 2 * Math.PI * R;
  const arcs = G.map(k => { const f = gc[k] / tot, s = f ? `<circle r="${R}" cx="64" cy="64" fill="none" stroke="${GRP[k][1]}" stroke-width="15" stroke-dasharray="${f * C} ${C}" stroke-dashoffset="${-acc * C}"><title>${GRP[k][0]}: ${gc[k]}</title></circle>` : ''; acc += f; return s; }).join('');
  const pcts = G.map(k => Math.round(gc[k] / tot * 1000) / 10); const diff = Math.round((100 - pcts.reduce((s, x) => s + x, 0)) * 10) / 10; if (A.length) { const mi = pcts.indexOf(Math.max(...pcts)); pcts[mi] = Math.round((pcts[mi] + diff) * 10) / 10; }
  const donut = `<div class="card"><div class="ch"><h3>Tỷ lệ hoàn thành</h3><span class="hint">${A.length} việc · mỗi việc thuộc 1 nhóm</span></div><div class="donut-w"><div class="donut"><svg viewBox="0 0 128 128"><circle r="${R}" cx="64" cy="64" fill="none" stroke="#EEF2F6" stroke-width="15"/>${arcs}</svg><div class="c"><b>${A.length ? Math.round(cnt.done / tot * 100) : 0}%</b><span>hoàn thành</span></div></div>
    <div class="lg2">${G.map((k, n) => `<div><i style="background:${GRP[k][1]}"></i><span>${GRP[k][0]}</span><b>${gc[k]}</b><small>${A.length ? pcts[n].toLocaleString('vi-VN') : 0}%</small></div>`).join('')}</div></div></div>`;
  const X = A.map(a => ({ t: scopedF ? null : null, a })); // placeholder
  const base = scopedF().map(t => { const a = attrs(t); return { t, a, i: a.i }; });
  const trow = (x, right) => `<li data-open="${esc(x.t.id)}" tabindex="0"><span class="code2">${esc(x.t.code)}</span><span class="t" title="${esc(x.t.title)}">${prBi(x.t.priority)}${esc(x.t.title)}</span>${avatar(x.t.assigneeUid, uname(x.t.assigneeUid, x.t.assigneeName), 'xs')}<span class="st2">${x.i.cur ? esc(x.i.cur.name) : ''}</span><span class="r">${right}</span></li>`;
  // Hàng 2 trái
  let left2;
  if (isMgr()) {
    const per = activeUsers().map(u => { const m = base.filter(x => x.t.assigneeUid === u.uid), c = {}; G.forEach(k => c[k] = m.filter(x => x.a.grp === k).length); return { u, c, n: m.length, open: m.filter(x => !x.a.done).length, late: c.late }; }).filter(x => x.n).sort((a, b) => b.open - a.open || b.late - a.late);
    const mx = Math.max(1, ...per.map(x => x.n));
    left2 = `<div class="card"><div class="ch"><h3>Khối lượng công việc theo nhân viên</h3><span class="hint">Người thực hiện chính · bấm để lọc</span></div>
      ${per.length ? `<div class="wl"><div class="wl-r wl-hd"><span>Nhân viên</span><span>Phân bổ trạng thái</span><span>Đang xử lý</span><span>Quá hạn</span><span>Tổng</span></div>${per.map(x => `<div class="wl-r" data-user="${esc(x.u.uid)}" tabindex="0"><span class="person">${avatar(x.u.uid, x.u.name, 'xs')}<span>${esc(x.u.name)}</span></span><span class="stkw"><span class="stk" style="width:${Math.max(6, x.n / mx * 100)}%">${G.map(k => x.c[k] ? `<i style="width:${x.c[k] / x.n * 100}%;background:${GRP[k][1]}" title="${GRP[k][0]}: ${x.c[k]}"></i>` : '').join('')}</span></span><b>${x.open}</b><b class="${x.late ? 'c-late' : 'mut'}">${x.late}</b><b class="mut">${x.n}</b></div>`).join('')}</div>
      <div class="wl-leg">${G.map(k => `<span><i style="background:${GRP[k][1]}"></i>${GRP[k][0]}</span>`).join('')}</div>` : `<div class="empty sm">Chưa có dữ liệu</div>`}</div>`;
  } else {
    const today = ymd(), mine = base.filter(x => !x.a.done && x.i.cur && (x.i.cur.ownerUid || x.t.assigneeUid) === S.me.uid).sort((a, b) => (a.i.cur.due || '9').localeCompare(b.i.cur.due || '9'));
    const todo = mine.filter(x => (x.i.cur.due || '9') <= addDays(today, 1)), rest = mine.length - todo.length;
    left2 = `<div class="card"><div class="ch"><h3>Việc cần thực hiện hôm nay</h3><span class="b2 nd b-gray">${todo.length}</span></div>
      ${todo.length ? `<ul class="tlist">${todo.map(x => trow(x, x.i.cur.due < today ? `<span class="c-late">Bước trễ ${diffDays(x.i.cur.due, today)} ngày</span>` : x.i.cur.due === today ? '<span class="c-soon">Hạn bước hôm nay</span>' : `<span>Hạn bước ${fmtDs(x.i.cur.due)}</span>`)).join('')}</ul>` : `<div class="empty sm">${ic('circle-check-big', 24)}<b>Không có bước nào đến hạn hôm nay</b>${rest ? `Còn ${rest} bước của bạn ở các ngày sau.` : ''}</div>`}</div>`;
  }
  // Hàng 3: ưu tiên + đơn chờ duyệt
  const PT = { late: ['Quá hạn', base.filter(x => x.a.dl === 'late')], soon: ['Sắp đến hạn', base.filter(x => x.a.dl === 'soon')], gap: ['Gấp & Hỏa tốc', base.filter(x => !x.a.done && x.a.pr !== 'normal')], step: ['Bước trễ hạn', base.filter(x => !x.a.done && x.i.stepLate && x.a.dl !== 'late')] };
  S.ptab = S.ptab && PT[S.ptab] ? S.ptab : (PT.late[1].length ? 'late' : PT.soon[1].length ? 'soon' : 'gap');
  const plist = PT[S.ptab][1].sort((a, b) => PRI_ORD[a.a.pr] - PRI_ORD[b.a.pr] || (a.t.due || '9').localeCompare(b.t.due || '9'));
  const prio = `<div class="card" id="prioCard"><div class="ch tabs-h"><h3>Công việc cần ưu tiên</h3><div class="tabs2">${Object.entries(PT).map(([k, [l, arr]]) => `<button type="button" data-pt="${k}" class="${S.ptab === k ? 'on' : ''}">${l}<span class="tcn ${k === 'late' && arr.length ? 'red' : ''}">${arr.length}</span></button>`).join('')}</div></div>
    ${plist.length ? `<ul class="tlist">${plist.slice(0, 7).map(x => trow(x, x.a.dl === 'late' ? `<span class="c-late">Trễ ${-x.i.left} ngày</span>` : x.a.dl === 'soon' ? `<span class="c-soon">${x.i.left === 0 ? 'Hạn hôm nay' : 'Còn ' + x.i.left + ' ngày'}</span>` : `<span>Hạn ${fmtD(x.t.due)}</span>`)).join('')}</ul>${plist.length > 7 ? `<a class="more-l" href="#viec-cua-toi" id="prioMore">Xem tất cả ${plist.length} việc ${ic('chevron-right', 14)}</a>` : ''}` : `<div class="empty sm">${ic('circle-check-big', 24)}<b>Không có việc ${PT[S.ptab][0].toLowerCase()}</b></div>`}</div>`;
  const pend = myPending().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  const forms = `<div class="card"><div class="ch"><h3>Đơn từ chờ tôi phê duyệt</h3><span class="b2 nd ${pend.length ? 'b-soon' : 'b-gray'}">${pend.length}</span></div>
    ${pend.length ? `<ul class="flist2">${pend.slice(0, 5).map(t => { const F = FORMS[t.formType] || {}; return `<li><a href="#hs-${esc(t.id)}"><span class="fti">${ic(F.lic || 'file-text', 17)}</span><span class="fb"><b>${esc(F.name || t.title)}</b><small>${esc(uname(t.assigneeUid, t.assigneeName))} · ${esc(F.sub ? F.sub(t.form?.data || {}) : '')}</small></span><span class="fr">${relT(t.createdAt)}${prBi(t.priority)}</span></a></li>`; }).join('')}</ul>${pend.length > 5 ? `<a class="more-l" href="#don-tu">Xem tất cả ${pend.length} đơn ${ic('chevron-right', 14)}</a>` : ''}` : `<div class="empty sm">${ic('inbox', 24)}<b>Không có đơn nào chờ bạn duyệt</b></div>`}</div>`;
  // Hàng 4: tiến độ công trình hoặc việc đang thực hiện
  const PL = projList().filter(p => ['active', 'plan', 'paused'].includes(p.status));
  let row4;
  if (PL.length) {
    const P = PL.map(p => ({ p, s: projStats(p) })).sort((a, b) => ({ overdue: 0, risk: 1, ok: 2 })[a.s.st] - ({ overdue: 0, risk: 1, ok: 2 })[b.s.st] || b.s.gap - a.s.gap);
    row4 = `<div class="card"><div class="ch"><h3>Tiến độ công trình</h3><span class="hint">${P.length} công trình đang thực hiện · tiến độ theo trọng số khối lượng</span><a class="btn ghost sm" href="#cong-trinh" style="margin-left:8px">Tất cả</a></div><div class="ptbl"><div class="pr ph2"><span>Công trình</span><span>Công việc</span><span>Tiến độ thực tế / kế hoạch</span><span>Quá hạn</span><span>Hạn hoàn thành</span></div>${P.slice(0, S.pAll ? 99 : 6).map(({ p, s }) => `<div class="pr" data-proj="${esc(p.id)}" tabindex="0"><span class="pn" title="${esc(p.name)}">${ic('building-2', 15)}<span>${esc(p.name)}</span>${pRisk(s)}</span><span class="mut">${s.done}/${s.total} xong</span><span>${progH({ pct: s.pct, st: 'doing', left: s.st === 'overdue' ? -1 : s.st === 'risk' ? 1 : 9 })}<small class="mut">KH ${s.plan}%</small></span><span class="${s.late ? 'c-late' : 'mut'}"><b>${s.late}</b></span><span class="num ${s.st === 'overdue' ? 'c-late' : 'mut'}">${fmtD((p.dates || {}).end)}</span></div>`).join('')}</div>${P.length > 6 ? `<button class="more-l" type="button" id="pMore">${S.pAll ? 'Thu gọn' : `Xem tất cả ${P.length} công trình`} ${ic(S.pAll ? 'chevrons-up' : 'chevron-down', 14)}</button>` : ''}</div>`;
  } else {
    const run = base.filter(x => !x.a.done).sort((a, b) => b.i.pct - a.i.pct).slice(0, 6);
    row4 = `<div class="card"><div class="ch"><h3>Tiến độ công việc đang thực hiện</h3></div>${run.length ? `<ul class="tlist">${run.map(x => trow(x, progH(x.i))).join('')}</ul>` : '<div class="empty sm"><b>Không có việc đang thực hiện</b></div>'}</div>`;
  }
  // Hàng 5: hoạt động
  const LT = { report: 'báo cáo tiến độ', done: 'hoàn thành bước', return: 'trả lại bước', create: 'giao việc', edit: 'chỉnh sửa' }, LF = { create: 'gửi', done: 'duyệt bước', return: 'từ chối' };
  const acts = base.flatMap(x => (x.t.log || []).map(l => ({ l, t: x.t }))).sort((a, b) => b.l.t - a.l.t).slice(0, S.actAll ? 20 : 5);
  const act = `<div class="card"><div class="ch"><h3>Hoạt động gần đây</h3></div><ul class="act2">${acts.map(({ l, t }) => `<li data-open="${esc(t.id)}" tabindex="0">${avatar(l.byUid, l.by, 'xs')}<div><b>${esc(l.by || '')}</b> ${LT[l.type] || 'ghi chú'}${l.step ? ` “${esc(l.step)}”` : ''}${l.type === 'report' && l.pct != null ? ` (${l.pct}%)` : ''} · <span class="code2">${esc(t.code)}</span> <span class="mut">${esc(t.title)}</span></div><time>${relT(l.t)}</time></li>`).join('') || '<div class="empty sm"><b>Chưa có hoạt động</b></div>'}</ul>
    ${base.some(x => (x.t.log || []).length) ? `<button class="more-l" type="button" id="actMore">${S.actAll ? 'Thu gọn' : 'Xem thêm'} ${ic(S.actAll ? 'chevrons-up' : 'chevron-down', 14)}</button>` : ''}</div>`;
  $('#dg').innerHTML = `<div class="drow r6535">${left2}${donut}</div><div class="drow r6535">${prio}${forms}</div><div class="drow">${row4}</div><div class="drow">${act}</div>`;
  const dg = $('#dg');
  $$('[data-open]', dg).forEach(x => { x.onclick = () => openTask(x.dataset.open); x.onkeydown = e => { if (e.key === 'Enter') openTask(x.dataset.open); }; });
  $$('[data-pt]', dg).forEach(b => b.onclick = () => { S.ptab = b.dataset.pt; drawDash(); });
  $$('[data-user]', dg).forEach(r => r.onclick = () => { S.f.user = r.dataset.user; S.f.st = 'all'; go('viec-cua-toi'); });
  $$('[data-proj]', dg).forEach(r => r.onclick = () => go('ct-' + r.dataset.proj));
  $('#prioMore') && ($('#prioMore').onclick = e => { e.preventDefault(); if (S.ptab === 'gap') { S.f.prio = 'gap'; S.f.st = 'doing'; } else if (S.ptab === 'step') S.f.st = 'doing'; else S.f.st = S.ptab; go('viec-cua-toi'); });
  $('#actMore') && ($('#actMore').onclick = () => { S.actAll = !S.actAll; drawDash(); });
  $('#pMore') && ($('#pMore').onclick = () => { S.pAll = !S.pAll; drawDash(); });
}
function vList(a) {
  a.innerHTML = `<div class="ph"><div><h1>Công việc</h1><div class="sub">Theo dõi, lọc và cập nhật tiến độ công việc</div></div><div class="tools">${scopeSeg()}</div></div><div class="card list-card" id="listCard"></div>`;
  wireScope(a, () => drawList($('#listCard'), scopedF()));
  drawList($('#listCard'), scopedF());
}

/* ================= UI v2 – Drawer chi tiết ================= */
function openTask(id) {
  const t = getTask(id); if (!t) return;
  if (isForm(t) || !isWide() && false) { go('hs-' + id); return; }
  S.drawer = id; drawDrawer();
  $$('.tbl2 tr').forEach(r => r.classList.toggle('sel', r.dataset.open === id));
}
function drawDrawer() {
  const t = getTask(S.drawer); if (!t) { closeDrawer(); return; }
  let d = $('#drawer'), keep = 0;
  if (d) keep = d.querySelector('.dw-b').scrollTop;
  else {
    const o = document.createElement('div'); o.className = 'ovl dwo'; o.onclick = () => closeDrawer();
    d = document.createElement('aside'); d.id = 'drawer'; d.className = 'drawer'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    document.body.append(o, d); document.body.classList.add('noscroll2');
  }
  d.innerHTML = `<div class="dw-top"><span class="hint">Chi tiết công việc</span><span class="sp"></span>
    <button class="ib sm" type="button" id="dwLink" data-tip="Sao chép liên kết" aria-label="Sao chép liên kết">${ic('link', 17)}</button>
    <a class="ib sm" href="#hs-${esc(t.id)}" data-tip="Mở toàn trang" aria-label="Mở toàn trang">${ic('maximize-2', 17)}</a>
    <button class="ib sm" type="button" id="dwX" data-tip="Đóng (Esc)" aria-label="Đóng">${ic('x', 18)}</button></div><div class="dw-b"></div>`;
  const b = d.querySelector('.dw-b'); vDetail(b, t.id, true); b.scrollTop = keep;
  $('#dwX').onclick = () => closeDrawer();
  $('#dwLink').onclick = async () => { const u = location.origin + location.pathname + '#hs-' + t.id; try { await navigator.clipboard.writeText(u); toast('Đã sao chép liên kết công việc'); } catch { toast(u); } };
}
function closeDrawer() {
  const d = $('#drawer'); d && d.remove(); const o = $('.dwo'); o && o.remove(); document.body.classList.remove('noscroll2');
  S.drawer = null; $$('.tbl2 tr.sel').forEach(r => r.classList.remove('sel'));
}

/* ================= UI v2 – Giao việc mới ================= */
const TPL_ICON = { 'b-thamdinh': 'file-check-2', 'b-thicong': 'hard-hat', 'b-thietke': 'drafting-compass', 'b-baotri': 'wrench', 'b-chung': 'clipboard-list' };
const TPL_TINT = { 'b-thamdinh': ['#EEF2FF', '#4338CA'], 'b-thicong': ['#FFF4E5', '#B45309'], 'b-thietke': ['#E8F0FC', '#185ABD'], 'b-baotri': ['#E8F5EC', '#15803D'], 'b-chung': ['#F1F5F9', '#475569'] };
const tplTint = tp => TPL_TINT[tp.id] || [['#F3E8FF', '#7C3AED'], ['#E0F2FE', '#0369A1'], ['#FCE7F3', '#BE185D'], ['#ECFDF5', '#047857']][[...String(tp.id)].reduce((h, c) => h + c.charCodeAt(0), 0) % 4];
/* Ngày lễ cố định (dương lịch) – chỉ dùng để CẢNH BÁO, chưa thay đổi quy tắc tính hạn */
const HOLI = { '01-01': 'Tết Dương lịch', '04-30': 'ngày lễ 30/4', '05-01': 'ngày Quốc tế Lao động 1/5', '09-02': 'Quốc khánh 2/9', '09-01': 'kỳ nghỉ Quốc khánh' };
const holidayName = d => { if (!d) return ''; const c = S.holiCfg && (S.holiCfg.days || []).find(x => x.d === d); return c ? c.n : HOLI[d.slice(5)] || ''; };
/* Ô ngày dd/mm/yyyy: thay hiển thị của mọi input[type=date] (giữ input gốc để lưu ISO, không đổi dữ liệu) */
function upgradeDates(root = document) {
  $$('input[type=date]:not([data-dmy])', root).forEach(inp => {
    inp.dataset.dmy = '1';
    const w = document.createElement('span'); w.className = 'dmyw'; inp.parentNode.insertBefore(w, inp);
    const t = document.createElement('input'); t.type = 'text'; t.className = (inp.className || 'in') + ' dmy'; t.placeholder = 'dd/mm/yyyy'; t.inputMode = 'numeric'; t.maxLength = 10; t.autocomplete = 'off';
    if (inp.id) { t.id = inp.id + '_t'; const l = document.querySelector(`label[for="${inp.id}"]`); l && l.setAttribute('for', t.id); }
    t.setAttribute('aria-label', inp.getAttribute('aria-label') || 'Ngày (dd/mm/yyyy)');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ib sm dmyb'; b.tabIndex = -1; b.setAttribute('aria-label', 'Chọn ngày'); b.innerHTML = ic('calendar', 16);
    w.append(t, b, inp); inp.classList.add('dmyh'); inp.tabIndex = -1;
    const show = () => { t.value = inp.value ? fmtD(inp.value) : ''; t.classList.remove('err'); };
    show();
    const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    Object.defineProperty(inp, 'value', { get() { return desc.get.call(this); }, set(v) { desc.set.call(this, v); show(); }, configurable: true });
    inp.addEventListener('change', show);
    t.addEventListener('input', () => { let v = t.value.replace(/[^\d]/g, '').slice(0, 8); if (v.length > 4) v = v.slice(0, 2) + '/' + v.slice(2, 4) + '/' + v.slice(4); else if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2); t.value = v; });
    t.addEventListener('change', () => {
      const m = t.value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (!t.value) { desc.set.call(inp, ''); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); return; }
      if (!m) { t.classList.add('err'); toast('Ngày cần có dạng dd/mm/yyyy, ví dụ 05/01/2027.'); return; }
      const iso = `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`, d = parseD(iso);
      if (d.getDate() !== +m[1] || d.getMonth() + 1 !== +m[2]) { t.classList.add('err'); toast('Ngày không hợp lệ.'); return; }
      desc.set.call(inp, iso); t.value = fmtD(iso); t.classList.remove('err');
      inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
    });
    b.onclick = () => { try { inp.showPicker(); } catch { t.focus(); } };
  });
}
new MutationObserver(ms => { if (ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && (n.matches?.('input[type=date]:not([data-dmy])') || n.querySelector?.('input[type=date]:not([data-dmy])'))))) upgradeDates(document); }).observe(document.documentElement, { childList: true, subtree: true });
function vNew(a) {
  const draft = lsGet('draft', null), useId = S.useTpl || 'b-chung'; S.useTpl = null;
  const tpl0 = allTemplates().find(x => x.id === useId) || BUILTIN[4];
  const rows = tpl0.steps.map(s => ({ id: rid(6), name: s.name, ownerUid: '', days: s.days, status: 'pending' }));
  let curTpl = tpl0.id;
  a.innerHTML = `<div class="ph"><div><h1>Giao việc mới</h1><div class="sub">Điền thông tin, chọn quy trình – hệ thống tự tính hạn từng bước</div></div></div>
    ${draft ? `<div class="note" id="draftNote">${ic('save', 16)}<span>Có bản nháp “${esc(draft.title || 'Chưa đặt tên')}” lưu lúc ${fmtT(draft.at)} trên máy này.</span><button class="btn ghost sm" type="button" id="dRestore">Khôi phục</button><button class="btn ghost sm" type="button" id="dDrop">Bỏ nháp</button></div>` : ''}
    <form id="fNew" class="nf" novalidate>
      <div class="nf-main">
        <div class="card"><div class="ch"><h3>Thông tin công việc</h3></div><div class="cbody">
          <div class="fg"><label class="f" for="nProj">Thuộc công trình</label>${projPick('nProj', S.newProj || '')}</div>
          <div class="fg"><label class="f" for="nTitle">Tên công việc <span class="req">*</span></label><input class="in" id="nTitle" name="title" maxlength="200" placeholder="VD: Thi công hệ thống sprinkler nhà xưởng ABC"><div class="ferr" id="eTitle"></div></div>
          <div class="fg"><label class="f" for="nDesc">Nội dung, yêu cầu</label><textarea class="in" id="nDesc" name="desc" placeholder="Mô tả yêu cầu, phạm vi, kết quả cần nộp, lưu ý cho người thực hiện…"></textarea></div>
          ${filePicker()}
        </div></div>
        <div class="card"><div class="ch"><h3>Quy trình xử lý</h3><span class="hint" id="stCnt"></span></div><div class="cbody">
          <label class="f">Chọn mẫu quy trình</label>
          <div class="chips" id="tpls">${allTemplates().map(tp => `<button type="button" data-t="${esc(tp.id)}" class="${tp.id === curTpl ? 'on' : ''}">${ic(TPL_ICON[tp.id] || 'workflow', 15)}${esc(tp.name)}</button>`).join('')}</div>
          <div id="se"></div>
          <div class="ferr" id="eSteps"></div>
          <div class="tlv" id="tlv"></div><div class="tlv-l" id="tlvL"></div><div class="warn2" id="tWarn"></div>
          <button type="button" class="btn ghost sm" id="saveTpl" style="margin-top:12px">${ic('save', 16)}Lưu quy trình này làm mẫu</button>
        </div></div>
      </div>
      <aside class="nf-side"><div class="card">
        <div class="ch"><h3>Phân công & thời hạn</h3></div><div class="cbody">
          <div class="fg"><label class="f" for="nAss">Người thực hiện chính <span class="req">*</span></label><select class="in" id="nAss" name="assignee">${userOptions('', '— Chọn người thực hiện —')}</select><div class="ferr" id="eAss"></div><div class="aload" id="assLoad"></div></div>
          <div class="fg"><label class="f">Người phối hợp <span class="hint" style="font-weight:400">(được xem, báo cáo, nhận thông báo)</span></label>${coPick('nCo')}</div>
          <div class="fg"><label class="f">Mức độ ưu tiên</label><input type="hidden" name="priority" value="normal"><div class="prio" id="prio">${[['normal', 'Bình thường'], ['urgent', 'Gấp'], ['hot', 'Hỏa tốc']].map(([k, l]) => `<button type="button" data-p="${k}" class="p-${k} ${k === 'normal' ? 'on' : ''}">${l}</button>`).join('')}</div></div>
          <div class="fg"><label class="f" for="nStart">Ngày giao / bắt đầu</label><input class="in" type="date" id="nStart" name="start" value="${ymd()}"><div class="hint" id="startTxt"></div></div>
          <div class="fg"><label class="sw"><input type="checkbox" name="workdays" checked><span>Chỉ tính ngày làm việc (bỏ Thứ Bảy, Chủ nhật)</span></label></div>
        </div>
        <div class="sum"><dl id="sum"></dl></div>
      </div></aside>
    </form>
    <div class="actbar"><span class="st" id="nSt">${ic('info', 16)}Chưa có thay đổi</span><a class="btn ghost" href="#viec-cua-toi">Hủy</a><button class="btn ghost" type="button" id="nDraft">${ic('save', 16)}<span class="hide-xs">Lưu nháp</span></button><button class="btn" type="submit" form="fNew" id="nSubmit">${ic('send', 16)}Giao việc</button></div>`;
  const f = $('#fNew'), getStart = () => f.start.value || ymd(), getWork = () => f.workdays.checked;
  const seBox = $('#se'), ed = stepEditor(seBox, rows, getStart, getWork);
  const dues = () => { let d = getStart(); return validSteps(rows).map(r => (d = addDays(d, r.days, getWork()))); };
  const pal = ['#0B203B', '#185ABD', '#2F74D0', '#5B93DD', '#8AB2E8', '#3A5A80', '#1F4E8C'];
  function sum() {
    const vs = validSteps(rows), dl = dues(), due = dl[dl.length - 1] || getStart(), tot = vs.reduce((s, r) => s + (+r.days || 0), 0);
    $('#stCnt').textContent = `${vs.length} bước`;
    $('#tlv').innerHTML = vs.map((r, k) => `<i style="flex:${Math.max(+r.days || 0, .35)};background:${pal[k % pal.length]}" data-tip="Bước ${k + 1}: ${esc(r.name)} · ${r.days} ngày · hạn ${fmtD(dl[k])}">${k + 1}</i>`).join('');
    $('#tlvL').innerHTML = `<span>Bắt đầu ${fmtD(getStart())}</span><span>Hoàn thành ${fmtD(due)}</span>`;
    const w = []; if (rows.some(r => (r.name || '').trim() && !(+r.days > 0))) w.push('Có bước 0 ngày – hạn bước trùng với bước trước.');
    if (diffDays(getStart(), ymd()) > 30) w.push('Ngày bắt đầu đã cách hôm nay hơn 30 ngày.');
    if (diffDays(ymd(), getStart()) > 180) w.push('Ngày bắt đầu xa hơn 6 tháng tới.');
    const sw = parseD(getStart()).getDay(); if (getWork() && (sw === 0 || sw === 6)) w.push(`Ngày bắt đầu là ${WD[sw]} – các bước vẫn tính từ ngày làm việc kế tiếp.`);
    vs.forEach((r, k) => { const h = holidayName(dl[k]); if (h) w.push(`Hạn bước ${k + 1} (${fmtD(dl[k])}) rơi vào ${h}. Hệ thống chưa có cấu hình ngày lễ nên chưa tự lùi hạn – hãy chỉnh số ngày nếu cần.`); });
    $('#tWarn').innerHTML = w.map(x => `<div>${ic('triangle-alert', 14)}${x}</div>`).join('');
    const sd = parseD(getStart()); $('#startTxt').textContent = `${WD[sd.getDay()]}, ${fmtD(getStart())}`;
    const an = f.assignee.value ? uname(f.assignee.value) : '';
    const pj = findProj(($('#nProj') || {}).value || '');
    $('#sum').innerHTML = `${pj ? `<dt>Công trình</dt><dd>${esc(pj.code)}</dd>` : ''}<dt>Người thực hiện</dt><dd>${an ? esc(an) : '<span class="hint">Chưa chọn</span>'}</dd><dt>Ưu tiên</dt><dd>${prB(f.priority.value)}</dd><dt>Tổng số bước</dt><dd>${vs.length}</dd><dt>Tổng thời gian</dt><dd>${tot} ngày${getWork() ? ' làm việc' : ''}</dd><dt>Số ngày lịch</dt><dd>${diffDays(getStart(), due)} ngày</dd><dt>Hạn hoàn thành</dt><dd class="big">${fmtD(due)}</dd>`;
  }
  let stepsEdited = false;
  seBox.addEventListener('duechange', sum); seBox.addEventListener('input', () => { stepsEdited = true; dirty(); setTimeout(sum, 0); }); seBox.addEventListener('change', () => { stepsEdited = true; }); seBox.addEventListener('click', e => { if (e.target.closest('[data-a]')) { stepsEdited = true; dirty(); setTimeout(sum, 0); } });
  const dirty = () => { S.dirtyNew = true; $('#nSt').innerHTML = `${ic('circle-alert', 16)}Có thay đổi chưa lưu`; $('#nSt').className = 'st warn'; };
  f.addEventListener('input', dirty); f.addEventListener('change', () => { dirty(); sum(); });
  f.start.onchange = () => { ed.updDue(); sum(); }; f.workdays.onchange = () => { ed.updDue(); sum(); };
  const wload = () => { const u = f.assignee.value, el = $('#assLoad'); if (!el) return; if (!u) { el.innerHTML = ''; return; } const ts = S.tasks.filter(t => !isForm(t) && (t.assigneeUid === u || (t.steps || []).some(s => s.ownerUid === u))).map(attrs).filter(x => !x.done); el.innerHTML = `${ic('activity', 14)} Đang xử lý <b>${ts.length}</b> việc · Sắp đến hạn <b class="${ts.some(x => x.dl === 'soon') ? 'c-soon' : ''}">${ts.filter(x => x.dl === 'soon').length}</b> · Quá hạn <b class="${ts.some(x => x.dl === 'late') ? 'c-late' : ''}">${ts.filter(x => x.dl === 'late').length}</b>`; };
  f.assignee.onchange = () => { $('#eAss').textContent = ''; f.assignee.classList.remove('err'); sum(); wload(); };
  f.title.oninput = () => { if (f.title.value.trim()) { $('#eTitle').textContent = ''; f.title.classList.remove('err'); } };
  $$('#prio button').forEach(b => b.onclick = () => { f.priority.value = b.dataset.p; $$('#prio button').forEach(x => x.classList.toggle('on', x === b)); dirty(); sum(); });
  const loadTpl = id => { const tp = allTemplates().find(x => x.id === id); if (!tp) return; curTpl = id; rows.length = 0; tp.steps.forEach(s => rows.push({ id: rid(6), name: s.name, ownerUid: '', days: s.days, status: 'pending' })); ed.redraw(); $$('#tpls button').forEach(x => x.classList.toggle('on', x.dataset.t === id)); sum(); };
  $$('#tpls button').forEach(b => b.onclick = async () => {
    if (b.dataset.t === curTpl) return;
    if ((stepsEdited || rows.some(r => r.ownerUid)) && !await confirmBox('Thay quy trình?', 'Bạn đã chỉnh sửa các bước của quy trình hiện tại. Đổi sang mẫu mới sẽ ghi đè toàn bộ các bước, kể cả người phụ trách đã chỉ định.', 'Ghi đè bằng mẫu mới', true)) return;
    loadTpl(b.dataset.t); stepsEdited = false; dirty();
  });
  $('#saveTpl').onclick = () => saveTemplateDialog(validSteps(rows));
  const getPicked = wirePicker(f);
  wireCo($('#nCo'));
  const projChk = () => { const v = $('#nProj').value.trim(), p = findProj(v), h = $('#nProjH');
    if (!v) { h.innerHTML = 'Việc nội bộ – không gắn công trình.'; h.className = 'hint'; return null; }
    if (!p) { h.innerHTML = ic('circle-alert', 13) + ' Không tìm thấy công trình. Chọn trong danh sách gợi ý.'; h.className = 'ferr'; return undefined; }
    const lead = (p.team || {}).lead || (p.team || {}).pm; h.innerHTML = `${ic('check', 13)} ${esc(p.client || '')} · phụ trách ${esc(uname(lead))} · ${teamUids(p).length} nhân sự`; h.className = 'hint ok'; return p; };
  $('#nProj').addEventListener('change', () => { const p = projChk(); if (p) { const tm = teamUids(p); if (!f.assignee.value) { const ld = (p.team || {}).lead; if (ld && S.users[ld]) { f.assignee.value = ld; wload(); } } $$('#nCo input').forEach(x => { if (tm.includes(x.value) && x.value !== f.assignee.value && !x.checked && [].concat((p.team || {}).co || []).includes(x.value)) { x.checked = true; x.closest('.mchip').classList.add('on'); } }); sum(); } });
  $('#nProj').addEventListener('input', () => { if (findProj($('#nProj').value)) $('#nProj').dispatchEvent(new Event('change')); });
  if (S.newProj) { S.newProj = null; setTimeout(() => $('#nProj').dispatchEvent(new Event('change')), 0); } else projChk();
  const restore = d => { f.title.value = d.title || ''; f.desc.value = d.desc || ''; f.assignee.value = d.assignee || ''; f.start.value = d.start || ymd(); f.workdays.checked = d.workdays !== false; f.priority.value = d.priority || 'normal'; $$('#prio button').forEach(x => x.classList.toggle('on', x.dataset.p === f.priority.value)); rows.length = 0; (d.rows || []).forEach(r => rows.push({ ...r, id: rid(6), status: 'pending' })); curTpl = d.tpl || ''; $$('#tpls button').forEach(x => x.classList.toggle('on', x.dataset.t === curTpl)); ed.redraw(); sum(); };
  $('#dRestore') && ($('#dRestore').onclick = () => { restore(draft); stepsEdited = true; wload(); $('#draftNote').remove(); dirty(); toast('Đã khôi phục bản nháp.'); });
  $('#dDrop') && ($('#dDrop').onclick = () => { lsSet('draft', null); $('#draftNote').remove(); });
  $('#nDraft').onclick = () => { lsSet('draft', { at: Date.now(), title: f.title.value, desc: f.desc.value, assignee: f.assignee.value, start: f.start.value, workdays: f.workdays.checked, priority: f.priority.value, tpl: curTpl, rows: rows.map(r => ({ name: r.name, ownerUid: r.ownerUid, days: r.days })) }); S.dirtyNew = false; $('#nSt').className = 'st ok'; $('#nSt').innerHTML = `${ic('circle-check', 16)}Đã lưu nháp lúc ${pad(new Date().getHours())}:${pad(new Date().getMinutes())} (trên máy này)`; toast('Đã lưu nháp.'); };
  let busy = false;
  f.onsubmit = async e => {
    e.preventDefault(); if (busy) return;
    const title = f.title.value.trim(), assigneeUid = f.assignee.value, steps = validSteps(rows);
    let bad = null;
    if (!title) { $('#eTitle').innerHTML = ic('circle-alert', 14) + 'Nhập tên công việc.'; f.title.classList.add('err'); bad = bad || f.title; }
    if (!assigneeUid) { $('#eAss').innerHTML = ic('circle-alert', 14) + 'Chọn người thực hiện chính.'; f.assignee.classList.add('err'); bad = bad || f.assignee; }
    $('#eSteps').innerHTML = steps.length ? '' : ic('circle-alert', 14) + 'Quy trình cần ít nhất 1 bước có tên.'; if (!steps.length) bad = bad || seBox;
    const proj = projChk(); if (proj === undefined) bad = bad || $('#nProj');
    // GĐ 2.3.1: việc nội bộ (không gắn công trình) cần quyền riêng; việc thuộc công trình cần task.assign của công trình đó
    if (proj === null && !cap('task.assignInternal') && !bad) { toast('Bạn chỉ được giao việc trong công trình mình phụ trách – chọn công trình.'); $('#nProj') && $('#nProj').focus(); return; }
    if (proj && !cap('task.assign', proj) && !bad) { toast('Bạn không có quyền giao việc trong công trình này.'); return; }
    if (bad) { bad.scrollIntoView({ behavior: 'smooth', block: 'center' }); bad.focus && bad.focus({ preventScroll: true }); toast('Vui lòng kiểm tra các trường được đánh dấu.'); return; }
    const coUids = coVal($('#nCo')).filter(u => u !== assigneeUid);
    const t = {
      ...(proj ? { projectId: proj.id, project: proj.name } : {}), ...(coUids.length ? { coUids } : {}),
      code: newCode(), title, titleN: nrm(title), completedAt: null, desc: f.desc.value.trim(),
      assignerUid: S.me.uid, assignerName: S.me.name, assigneeUid, assigneeName: uname(assigneeUid),
      unit: (S.users[assigneeUid] || {}).unit || '', priority: f.priority.value,
      start: getStart(), workdays: getWork(), createdAt: Date.now(), updatedAt: Date.now(),
      steps: packSteps(steps.map(s => ({ ...s, status: 'pending', pct: 0 }))),
      log: [logEntry('create', `Giao việc cho ${uname(assigneeUid)}. Quy trình ${steps.length} bước.`)],
    };
    recompute(t); t.baseline = { start: t.start, due: t.due, at: Date.now() };
    const id = rid(14), btn = $('#nSubmit'); busy = true; btn.disabled = true; btn.innerHTML = '<span class="spin"></span>Đang giao việc…';
    try { await setDoc(doc(db, 'tasks', id), t);
      if (t.projectId) { const pj = getP(t.projectId) || {}, add = t.memberUids.filter(u => !(pj.memberUids || []).includes(u)); if (add.length) await updateDoc(doc(db, 'projects', t.projectId), { memberUids: arrayUnion(...add), extraUids: arrayUnion(...add) }).catch(() => {}); } }
    catch (err) { toast(errMsg(err)); busy = false; btn.disabled = false; btn.innerHTML = `${ic('send', 16)}Giao việc`; return; }
    S.dirtyNew = false; lsSet('draft', null);
    const picked = getPicked();
    if (picked.length) {
      try {
        const files = await uploadAll(id, picked, btn); btn.textContent = 'Đang lưu…';
        await mutateTask(id, x => { x.log = (x.log || []).map(l => l.type === 'create' ? { ...l, files: [...(l.files || []), ...files] } : l); }, ['log', 'updatedAt']);
      } catch (err) {
        toast(`Đã giao việc ${t.code} nhưng chưa đính kèm được file: ${err.message || errMsg(err)} – có thể đính kèm lại khi báo cáo.`);
        go('viec-cua-toi'); setTimeout(() => openTask(id), 300); notify(id, 'assign'); return;
      }
    }
    toast(`Đã giao việc · Mã ${t.code}`); go('viec-cua-toi'); setTimeout(() => openTask(id), 300); notify(id, 'assign');
  };
  S.dirtyNew = false; sum();
}
window.addEventListener('beforeunload', e => { if (S.route === 'new' && S.dirtyNew) { e.preventDefault(); e.returnValue = ''; } });

/* ================= UI v2 – Mẫu quy trình ================= */
function vTpl(a) {
  const w = isMgr(), q = (S.tplQ || '').trim().toLowerCase(), fav = lsGet('fav', []);
  const list = allTemplates().filter(tp => !q || [tp.name, ...tp.steps.map(s => s.name)].join(' ').toLowerCase().includes(q))
    .sort((x, y) => (fav.includes(y.id) - fav.includes(x.id)));
  a.innerHTML = `<div class="ph"><div><h1>Mẫu quy trình</h1><div class="sub">Chọn mẫu khi giao việc · đánh dấu sao để đưa mẫu hay dùng lên đầu</div></div>
      <div class="tools"><div class="sbox">${ic('search', 16)}<input class="in sm" id="tQ" type="search" placeholder="Lọc mẫu, tên bước…" value="${esc(S.tplQ || '')}"></div>${w ? `<button class="btn" type="button" id="nTpl">${ic('plus', 16)}Tạo mẫu mới</button>` : ''}</div></div>
    <div class="tpls2">${list.map(tp => { const tot = tp.steps.reduce((s, x) => s + (+x.days || 0), 0), [bg, fg] = tplTint(tp), f = fav.includes(tp.id); return `<div class="card tc" style="--tbg:${bg};--tfg:${fg}">
      <div class="tc-h"><span class="tci">${ic(TPL_ICON[tp.id] || 'workflow', 20)}</span><div class="tch"><h3 title="${esc(tp.name)}">${esc(tp.name)}</h3><div class="hint">${tp.steps.length} bước · ${tot} ngày làm việc · <span class="tlb">${tp.builtin ? 'Có sẵn' : 'Tùy chỉnh'}</span></div></div>
        <button class="ib sm star ${f ? 'on' : ''}" type="button" data-fav="${esc(tp.id)}" aria-pressed="${f}" data-tip="${f ? 'Bỏ yêu thích' : 'Đánh dấu yêu thích'}">${ic('star', 17)}</button></div>
      <ol class="vtl">${tp.steps.map((s, k) => `<li><span class="n">${k + 1}</span><span class="nm" title="${esc(s.name)}">${esc(s.name)}</span><span class="d">${s.days} ngày</span></li>`).join('')}</ol>
      <div class="tc-f">${w ? `<button class="btn sm" type="button" data-use="${esc(tp.id)}">${ic('send', 15)}Sử dụng mẫu</button>` : ''}<button class="btn ghost sm" type="button" data-view="${esc(tp.id)}">${ic('eye', 15)}Chi tiết</button><span class="sp"></span>${w ? `<button class="ib sm" type="button" data-menu="${esc(tp.id)}" aria-label="Thêm thao tác" data-tip="Nhân bản, sửa, xóa">${ic('ellipsis', 18)}</button>` : ''}</div>
    </div>`; }).join('') || `<div class="card empty">${ic('search', 28)}<b>Không tìm thấy mẫu phù hợp</b></div>`}</div>`;
  const tq = $('#tQ'); tq.oninput = () => { S.tplQ = tq.value; const p = tq.selectionStart; vTpl(a); const n = $('#tQ'); n.focus(); n.setSelectionRange(p, p); };
  $('#nTpl') && ($('#nTpl').onclick = () => tplDialog());
  $$('[data-fav]', a).forEach(b => b.onclick = () => { const id = b.dataset.fav, f2 = lsGet('fav', []); lsSet('fav', f2.includes(id) ? f2.filter(x => x !== id) : [...f2, id]); tip.hide(); vTpl(a); });
  $$('[data-use]', a).forEach(b => b.onclick = () => { S.useTpl = b.dataset.use; go('giao-viec'); });
  $$('[data-view]', a).forEach(b => b.onclick = () => {
    const tp = allTemplates().find(x => x.id === b.dataset.view); let d = ymd();
    openModal(`<h3>${esc(tp.name)}</h3><p class="hint">${tp.steps.length} bước · ${tp.steps.reduce((s, x) => s + (+x.days || 0), 0)} ngày làm việc · hạn dự kiến nếu bắt đầu hôm nay (${fmtD(ymd())}), bỏ Thứ Bảy, Chủ nhật</p>
      <table class="tblm"><thead><tr><th>#</th><th>Bước</th><th class="r">Số ngày</th><th class="r">Hạn dự kiến</th></tr></thead><tbody>${tp.steps.map((s, k) => `<tr><td>${k + 1}</td><td>${esc(s.name)}</td><td class="r">${s.days}</td><td class="r">${fmtD(d = addDays(d, s.days, true))}</td></tr>`).join('')}</tbody></table>
      <div class="mact"><button class="btn ghost" data-x>Đóng</button>${w ? `<button class="btn" data-ok>${ic('send', 15)}Sử dụng mẫu</button>` : ''}</div>`, m => { m.classList.add('wide'); m.querySelector('[data-x]').onclick = closeModal; const ok = m.querySelector('[data-ok]'); ok && (ok.onclick = () => { closeModal(); S.useTpl = tp.id; go('giao-viec'); }); });
  });
  $$('[data-menu]', a).forEach(b => b.onclick = e => {
    e.stopPropagation(); const tp = allTemplates().find(x => x.id === b.dataset.menu);
    const d = ddOpen(b, `<button class="it" data-m="copy">${ic('copy', 16)}Nhân bản thành mẫu mới</button>${tp.builtin ? '<div class="hint" style="padding:4px 9px 6px">Mẫu có sẵn không sửa / xóa được.</div>' : `<button class="it" data-m="edit">${ic('pencil', 16)}Sửa mẫu</button><button class="it danger" data-m="del">${ic('trash-2', 16)}Xóa mẫu</button>`}`);
    $$('[data-m]', d).forEach(x => x.onclick = async () => {
      ddClose(); const m = x.dataset.m;
      if (m === 'copy') tplDialog(null, tp);
      if (m === 'edit') tplDialog(tp);
      if (m === 'del' && await confirmBox('Xóa mẫu?', `Xóa mẫu "${tp.name}"? Các việc đã giao không bị ảnh hưởng.`, 'Xóa', true)) { try { await xoaCoNhatKy(doc(db, 'templates', tp.id)); toast('Đã xóa mẫu.'); } catch (err) { toast(errMsg(err)); } }
    });
  });
}
function tplDialog(tp, from) {
  const src = tp || from, rows = src ? src.steps.map(s => ({ id: rid(6), name: s.name, days: s.days, status: 'pending' })) : [{ id: rid(6), name: '', days: 1, status: 'pending' }];
  openModal(`<h3>${tp ? 'Sửa mẫu quy trình' : from ? 'Sao chép mẫu quy trình' : 'Tạo mẫu quy trình'}</h3>
    <div class="grid" style="margin-top:12px"><div><label class="f">Tên mẫu</label><input class="in" id="tN" value="${esc(tp ? tp.name : from ? from.name + ' (bản sao)' : '')}" placeholder="VD: Nghiệm thu hệ thống PCCC"></div><div id="tSe"></div></div>
    <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Lưu mẫu</button></div>`, b => {
    b.classList.add('wide'); stepEditor(b.querySelector('#tSe'), rows, () => ymd(), () => true, false);
    b.querySelector('#tN').focus(); b.querySelector('[data-x]').onclick = closeModal;
    const ok = b.querySelector('[data-ok]');
    ok.onclick = async () => {
      const name = b.querySelector('#tN').value.trim(), steps = validSteps(rows);
      if (!name) { toast('Nhập tên mẫu.'); return; } if (!steps.length) { toast('Cần ít nhất 1 bước.'); return; }
      ok.disabled = true; const data = { name, steps: steps.map(s => ({ name: s.name, days: +s.days || 0 })) };
      try { if (tp) await updateDoc(doc(db, 'templates', tp.id), data); else await setDoc(doc(db, 'templates', rid(10)), { ...data, createdAt: Date.now(), by: S.me.uid }); closeModal(); toast(tp ? 'Đã lưu mẫu.' : 'Đã tạo mẫu mới.'); }
      catch (err) { ok.disabled = false; toast(errMsg(err)); }
    };
  });
}

/* ================= QUẢN LÝ CÔNG TRÌNH (Project-based) ================= */
const SVC = { tkpccc: 'Tư vấn thiết kế PCCC', tkxd: 'Tư vấn thiết kế xây dựng', hspccc: 'Tư vấn hồ sơ PCCC', tcpccc: 'Thi công hệ thống PCCC', tcxd: 'Thi công xây dựng', tb: 'Cung cấp thiết bị', nt: 'Tư vấn nghiệm thu', bt: 'Bảo trì, bảo dưỡng', ct: 'Cải tạo hệ thống', khac: 'Dịch vụ khác' };
// GĐ 2.3.4.1: trạng thái công trình lấy từ NGUỒN DUY NHẤT project-status.js; mã lạ hiển thị an toàn "Không xác định (mã)" + cảnh báo, KHÔNG tự đổi.
const PST = Object.fromEntries(Object.entries(PROJECT_STATUS).map(([k, v]) => [k, [v.label, v.cls]]));
const pstL = p => projectStatusInfo(p && p.status).label, pstC = p => projectStatusInfo(p && p.status).cls;
const pstWarn = p => projectStatusInfo(p && p.status).known ? '' : `<div class="note warn" role="alert">${ic('triangle-alert', 15)} Trạng thái công trình <b>${esc(String(p.status ?? '(trống)'))}</b> không thuộc danh mục chuẩn – hệ thống KHÔNG tự đổi. Người có quyền sửa công trình chọn lại trạng thái đúng.</div>`;
const TEAM = [['pm', 'Quản lý công trình', 1], ['lead', 'Phụ trách chính', 1], ['design', 'Thiết kế'], ['docs', 'Hồ sơ'], ['super', 'Giám sát'], ['build', 'Thi công'], ['co', 'Phối hợp']];
/* ================= PHÂN QUYỀN TÀI CHÍNH (GĐ 2.1) =================
   Quyền tài chính tách khỏi quyền quản trị kỹ thuật (role admin).
   Mỗi người có 1 "hồ sơ quyền" (profile) + ngoại lệ (finx). Phạm vi: 'all' | 'assigned' (CT mình tham gia) | '' (không).
   Dữ liệu tài chính nằm ở collection riêng; client chỉ ĐĂNG KÝ ĐỌC khi có quyền, Rules chặn ở backend. */
const FMAP = { contract: 'fin.contract.view', estimate: 'fin.estimate.view', costprice: 'kho.price', actual: 'fin.actual.view', debt: 'fin.debt.view', profit: 'fin.profit.view', findocs: 'fin.docs.view', finexport: 'fin.export' };
const FINK = Object.entries({ contract: 'Giá trị hợp đồng', estimate: 'Dự toán', costprice: 'Giá nhập vật tư', actual: 'Chi phí thực tế', debt: 'Công nợ', profit: 'Lợi nhuận', findocs: 'Tài liệu tài chính', finexport: 'Xuất báo cáo tài chính' });
const PROFILES = Object.fromEntries(Object.entries(PROF_N).map(([k, n]) => [k, { n }]));
const profOf = u => (u && PROF_N[u.profile]) ? u.profile : 'tc';   // thiếu profile → quyền tối thiểu (mặc định từ chối)
const canF = (k, p) => cap(FMAP[k], p);
const anyF = k => capAny(FMAP[k]);
const allF = k => capAll(FMAP[k]);
const isFin = () => FIN_CAPS.some(k => capAny(k));
const finTab = p => ['contract', 'estimate', 'actual', 'debt', 'profit'].some(k => canF(k, p));
const canApproveBud = p => cap('fin.estimate.approve', p);
const PFULL = () => capAll('proj.view');
const SCOPE_L = { all: 'Tất cả CT', assigned: 'CT tham gia', pm: 'CT mình là PM', own: 'Của mình', true: 'Có' };

/* ---------- đăng ký đọc dữ liệu tài chính theo quyền ---------- */
function finSubs() {
  // GĐ 2.2: chỉ tải dữ liệu tài chính CHI TIẾT của công trình ĐANG MỞ (không đăng ký hàng loạt khi đăng nhập)
  S.finUnsubs = S.finUnsubs || {}; const want = {};
  const p = ['prjd', 'prjnew'].includes(S.route) && S.param ? getP(S.param) : null;
  if (p) {
    if (canF('contract', p) || canF('debt', p)) want['project_fin/' + p.id] = ['pfin', p.id];
    if (canF('estimate', p)) { want['project_budget/' + p.id] = ['pbud', p.id]; want['adj:' + p.id] = ['padj', p.id]; }
    if (canF('actual', p)) { want['cost:' + p.id] = ['pcost', p.id]; want['rcv:' + p.id] = ['receipts', p.id]; }
    if (canF('debt', p)) want['tx:' + p.id] = ['fintx', p.id];
    if (canF('findocs', p)) want['project_findocs/' + p.id] = ['pfdoc', p.id];
  }
  if (cap('kho.price')) { want['item_costs'] = ['icost']; want['meta/costing'] = ['costCfg', 'x']; }
  for (const k in S.finUnsubs) if (!want[k]) { try { S.finUnsubs[k](); } catch {} delete S.finUnsubs[k]; }
  const err = () => {};
  for (const k in want) if (!S.finUnsubs[k]) {
    const [store, pid] = want[k]; S[store] = S[store] || {};
    S.finUnsubs[k] = store === 'pcost' ? onSnapshot(collection(db, 'project_costs', pid, 'entries'), sn => { S.pcost[pid] = sn.docs.map(d => ({ ...d.data(), id: d.id })); rerender(); }, err)
      : store === 'padj' ? onSnapshot(collection(db, 'project_budget', pid, 'adjustments'), sn => { S.padj[pid] = sn.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => (a.at || 0) - (b.at || 0)); rerender(); }, err)
      : store === 'receipts' ? onSnapshot(query(collection(db, 'receipts'), where('projectId', '==', pid)), sn => { sn.docs.forEach(d => S.receipts[d.id] = { ...d.data(), id: d.id }); rerender(); }, err)
      : store === 'fintx' ? onSnapshot(query(collection(db, 'fin_tx'), where('projectId', '==', pid)), sn => { sn.docs.forEach(d => S.fintx[d.id] = { ...d.data(), id: d.id }); rerender(); }, err)
      : store === 'costCfg' ? onSnapshot(doc(db, 'meta', 'costing'), sn => { S.costCfg = sn.exists() ? sn.data() : { method: 'avg' }; rerender(); }, err)
      : !pid ? onSnapshot(collection(db, k), sn => { S[store] = {}; sn.docs.forEach(d => S[store][d.id] = d.data()); rerender(); }, err)
      : onSnapshot(doc(db, ...k.split('/')), sn => { S[store][pid] = sn.exists() ? sn.data() : null; rerender(); }, err);
  }
}
function finStop() { for (const k in S.finUnsubs || {}) { try { S.finUnsubs[k](); } catch {} } S.finUnsubs = {}; S.pfin = {}; S.pbud = {}; S.padj = {}; S.pcost = {}; S.pfdoc = {}; S.icost = {}; S.mcost = {}; S.receipts = {}; S.fintx = {}; }
const ipr = id => { const c = (S.icost || {})[id] || {}; return +c.avg || +c.price || 0; };   // đơn giá bình quân hiện hành
const ival = (id, q) => { const c = (S.icost || {})[id]; return c && c.value !== undefined ? +c.value : (q || 0) * ipr(id); };
const mpr = (mid, iid) => { const c = (S.mcost || {})[mid]; const x = c && (c.lines || c.items || []).find(y => y.itemId === iid); return x ? +(x.pIn || x.pOut || x.price) || 0 : 0; };

/* ---------- dự toán ---------- */
const BCATS = [['vt', 'Chi phí vật tư'], ['nc', 'Chi phí nhân công'], ['tk', 'Chi phí thiết kế'], ['tp', 'Chi phí thuê thầu phụ'], ['vc', 'Chi phí vận chuyển'], ['mm', 'Chi phí máy móc, thiết bị'], ['ql', 'Chi phí quản lý'], ['ct', 'Chi phí công tác'], ['dp', 'Chi phí dự phòng'], ['khac', 'Chi phí khác']];
const BCAT_N = Object.fromEntries(BCATS);
const DEF_TH = [80, 90, 100];
const PF = p => ((S.pfin || {})[p.id]) || {};
const contracts = p => PF(p).contracts || [];
const contractTotal = p => contracts(p).reduce((s, c) => s + (+c.total || 0), 0);
const contractPre = p => contracts(p).reduce((s, c) => s + (+c.preTax || 0), 0);
const paidTotal = p => contracts(p).reduce((s, c) => s + (c.pays || []).reduce((x, y) => x + (y.paid ? +y.amount || 0 : 0), 0), 0);
function budLines(B) {
  const L = (B && B.lines) || {};
  const ids = Object.keys(L).length ? Object.keys(L) : BCATS.map(c => c[0]);
  return ids.map(id => ({ id, ...(L[id] || { name: BCAT_N[id] || id, cat: id }), order: (L[id] || {}).order ?? BCATS.findIndex(c => c[0] === id) })).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
}
function budCalc(p) {
  const B = (S.pbud || {})[p.id] || null, adj = (S.padj || {})[p.id] || [], th = (B && B.thresholds) || DEF_TH, base = (B && B.base) || {};
  const lines = budLines(B), ids = new Set(lines.map(l => l.id));
  const entries = ((S.pcost || {})[p.id] || []).filter(e => e.confirmed !== false && e.kind !== 'commit'), act = {};
  entries.forEach(e => { const k = ids.has(e.cat) ? e.cat : 'khac'; act[k] = (act[k] || 0) + (+e.amount || 0); });
  const rows = lines.map(l => {
    const b = +(B && B.locked ? base[l.id] : (base[l.id] ?? 0)) || 0, ad = adj.filter(x => x.lineId === l.id && x.status === 'approved').reduce((s, x) => s + (+x.amount || 0), 0);
    const pend = adj.filter(x => x.lineId === l.id && x.status === 'pending').reduce((s, x) => s + (+x.amount || 0), 0), cur = b + ad, a = act[l.id] || 0;
    return { ...l, base: b, adj: ad, pend, cur, act: a, diff: cur - a, use: cur > 0 ? a / cur * 100 : a > 0 ? 999 : 0 };
  });
  const T = k => rows.reduce((s, r) => s + (r[k] || 0), 0);
  const actAll = entries.reduce((s, e) => s + (+e.amount || 0), 0);
  return { B, rows, th, adj, locked: !!(B && B.locked), base: T('base'), adjT: T('adj'), cur: T('cur'), act: actAll, left: T('cur') - actAll, over: rows.reduce((s, r) => s + Math.max(0, r.act - r.cur), 0), entries, pendN: adj.filter(x => x.status === 'pending').length };
}
const thLevel = (use, th) => { let lv = -1; (th || DEF_TH).forEach((t, i) => { if (use >= t) lv = i; }); return lv; };
const budAlerts = bc => bc.rows.filter(r => r.cur > 0 && thLevel(r.use, bc.th) >= 0).map(r => ({ r, lv: thLevel(r.use, bc.th), t: bc.th[thLevel(r.use, bc.th)] }));
const fmtShort = v => { const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1e9 ? s + (a / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + ' tỷ' : a >= 1e6 ? s + (a / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' triệu' : fmtMoney(v); };
const pctS = v => v >= 999 ? 'Chưa có dự toán' : (Math.round(v * 10) / 10).toLocaleString('vi-VN') + '%';
const useBar = (use, th) => { const lv = thLevel(use, th), c = lv >= 2 ? 'var(--bad)' : lv === 1 ? '#EA580C' : lv === 0 ? 'var(--warn)' : 'var(--ok)'; return `<span class="ubar"><i style="width:${Math.min(100, use)}%;background:${c}"></i></span><b style="color:${c}">${pctS(use)}</b>`; };
const canEditBud = p => cap('fin.estimate.edit', p);
const canEditCost = p => cap('fin.actual.edit', p);
const canConfirmCost = p => cap('fin.actual.confirm', p);
const SRC_L = { px: 'Phiếu xuất kho', pn: 'Phiếu hoàn trả kho', tt: 'Đề nghị thanh toán', mua: 'Mua giao thẳng (cũ)', po: 'Đơn mua giao thẳng', rcv: 'Xác nhận thực nhận', po_close: 'Đóng đơn mua', reversal: 'Bút toán đảo', manual: 'Nhập tay' };

/* ---------- ghi nhận chi phí thực tế (id cố định theo chứng từ gốc → không thể trùng) ---------- */
async function postCost(pid, eid, e) { try { await setDoc(doc(db, 'project_costs', pid, 'entries', eid), { ...e, at: Date.now(), by: S.me.uid }); } catch (err) { console.warn('postCost', err); toast('Chưa ghi được chi phí công trình: ' + errMsg(err)); } }
/* ================= SỔ CHI PHÍ & SỔ QUỸ / CÔNG NỢ (GĐ 2.2) =================
   project_costs/{pid}/entries/{eid}: kind 'commit' (cam kết) | 'actual' (chi phí thực tế) – chỉ THÊM, không sửa số tiền, không xóa.
   Sai thì ĐẢO: dòng 'r_<eid>' amount = −gốc, có lý do. Id theo chứng từ gốc → không ghi trùng.
   fin_tx/{id}: thanh toán / tạm ứng / hoàn ứng / nộp lại – KHÔNG phải chi phí; dùng tính công nợ và tạm ứng.
   receipts/{id}: xác nhận thực nhận hàng mua giao thẳng (nhiều lần, giao thiếu, trả hàng, đổi giá). */
const catOf = name => (BCATS.find(c => c[1] === name) || ['khac'])[0];
/** Phân bổ của 1 chứng từ: [{projectId, cat, amount}]. Tổng phân bổ không được vượt giá trị chứng từ. */
function allocOf(t) {
  const d = (t.form || {}).data || {}, total = +t.form.total || 0;
  const al = Array.isArray(d.alloc) && d.alloc.length ? d.alloc : d.projectId ? [{ projectId: d.projectId, cat: t.formType === 'mua' ? 'vt' : catOf(d.loaichi), amount: total }] : [];
  const sum = al.reduce((s, x) => s + (+x.amount || 0), 0);
  if (sum > total + 0.5) throw new Error(`Tổng phân bổ ${fmtMoney(sum)} vượt giá trị chứng từ ${fmtMoney(total)}.`);
  return al;
}
/** FW-4: chuẩn hóa phân bổ khi TẠO đơn – số nguyên đồng, mỗi dòng > 0, 'cum' cộng dồn (Rules kiểm dòng cuối ≤ giá trị chứng từ) */
function allocBuild(rows, total) {
  const L = (rows || []).map(r => ({ projectId: r.projectId, cat: r.cat, amount: Math.round(+r.amount || 0) })).filter(r => r.projectId && r.cat && r.amount > 0);
  if (L.length > 10) throw new Error('Tối đa 10 dòng phân bổ cho một chứng từ.');
  let c = 0; L.forEach(r => { c += r.amount; r.cum = c; });
  if (c > Math.round(total)) throw new Error(`Tổng phân bổ ${fmtMoney(c)} vượt giá trị chứng từ ${fmtMoney(total)}.`);
  return L;
}
const ALLOC_TYPES = ['mua', 'thanhtoan'];
const ENTRY = (pid, eid, e) => setDoc(doc(db, 'project_costs', pid, 'entries', eid), { confirmed: true, at: Date.now(), by: S.me.uid, date: ymd(), ...e });
/** FW-1/FW-2: mọi bút toán, sổ quỹ, sổ theo dõi nhận hàng sinh ra khi đơn được duyệt bước cuối.
    Được ghi TRONG CÙNG giao dịch duyệt (mutateTask) → hoặc đủ cả đơn + bút toán, hoặc không có gì.
    Id cố định theo đơn → ghi lại / thử lại không trùng; Rules chỉ cho tạo mới và kiểm số tiền khớp đơn. */
function postingOps(t) {
  const d = (t.form || {}).data || {}, total = +t.form.total || 0, base = { ref: t.id, refCode: t.code }, now = Date.now(), me = S.me.uid, ops = [];
  const E = (pid, eid, e) => ops.push([doc(db, 'project_costs', pid, 'entries', eid), { confirmed: true, at: now, by: me, date: ymd(), ...base, ...e }]);
  if (t.formType === 'mua') {
    // GĐ 2.3.1: không tạo sổ theo dõi khi duyệt – từng dòng po_track/{po}/lines/{i} được tạo ở lần nhận đầu tiên (ord lấy đúng từ đơn)
    if (d.nhanhang === 'Giao thẳng công trình' && Array.isArray(d.alloc))
      d.alloc.forEach((a, n) => E(a.projectId, `c_${t.id}_${n}`, { kind: 'commit', cat: a.cat, amount: a.amount, src: 'po', desc: 'Cam kết mua giao thẳng' }));
  }
  if (t.formType === 'tamung') ops.push([doc(db, 'fin_tx', 'adv_' + t.id), { ...base, type: 'advance', amount: +d.sotien || 0, person: t.assigneeUid, projectId: d.projectId || null, at: now, by: me }]);
  if (t.formType === 'thanhtoan') {
    const po = d.refpo || '', adv = d.refadv || '';
    ops.push([doc(db, 'fin_tx', 'pay_' + t.id), { ...base, type: 'payment', amount: total, refPo: po || null, refAdv: adv || null, payee: d.nguoinhan || '', projectId: d.projectId || null, at: now, by: me }]);
    if (adv && +d.datamung) ops.push([doc(db, 'fin_tx', 'set_' + t.id), { ...base, type: 'settle', amount: +d.datamung, refAdv: adv, person: t.assigneeUid, projectId: d.projectId || null, at: now, by: me }]);
    // thanh toán cho đơn mua: KHÔNG ghi chi phí (đã ghi khi xuất kho / thực nhận) – chỉ giảm công nợ
    if (!po && Array.isArray(d.alloc)) d.alloc.forEach((a, n) => E(a.projectId, `tt_${t.id}_${n}`, { kind: 'actual', cat: a.cat, amount: a.amount, src: 'tt', desc: d.noidung || 'Đề nghị thanh toán' }));
  }
  return ops;
}
/** D-03 / FW-1: ghi bổ sung các bút toán còn thiếu của 1 đơn đã duyệt (kế toán). Đọc trước trong giao dịch → bỏ qua cái đã có. */
async function repostForm(t) {
  const ops = postingOps(t); let n = 0;
  await runTransaction(db, async tx => {
    const ex = []; for (const [r] of ops) ex.push((await tx.get(r)).exists());
    ops.forEach(([r, d], i) => { if (!ex[i]) { tx.set(r, d); n++; } });
  });
  return n;
}
/** Giữ tương thích: luồng cũ gọi sau khi duyệt – nay chỉ kiểm tra, không ghi rời rạc */
async function onFormApproved(t) { return t; }
/* ===== NHẬN HÀNG THEO ĐƠN MUA – THEO TỪNG DÒNG (GĐ 2.3.1, hỗ trợ ≥ 100 dòng) =====
   1) Tạo phiếu nhận receipts/{rid} (trạng thái 'dang-ghi', lưu kế hoạch các dòng).
   2) MỖI dòng 1 giao dịch: tạo receipts/{rid}/lines/{i} + cộng lũy kế po_track/{po}/lines/{i} [+ bút toán rcv_{rid}_{i} nếu giao thẳng].
      Giao dịch đọc lũy kế hiện tại → nhiều người nhận cùng dòng: Firestore tự thử lại, Rules kiểm lũy kế mới = cũ + SL, ≤ SL đặt + vượt đã duyệt.
   3) Đủ các dòng → 'xong'. Mất kết nối giữa chừng → phiếu còn 'dang-ghi', mở lại "Tiếp tục ghi" (dòng đã ghi được bỏ qua, không ghi trùng). */
const trRef = (po, i) => doc(db, 'po_track', po, 'lines', String(i));
const ordOf = (po, i) => { const r = ((po.form.data || {}).items || [])[i] || {}; return typeof r.sl === 'number' ? r.sl : +parseQ(String(r.sl ?? '')) || 0; };
/* GĐ 2.3.3: toàn bộ ghi dòng / đóng phiếu / duyệt vượt dùng chung receipt-core.js với bộ kiểm thử Emulator (cùng một mã).
   Lỗi được phân loại và XÁC MINH bằng dữ liệu được phép đọc; chỉ thử lại có giới hạn khi dữ liệu vẫn cho phép (mã thao tác cố định). */
const RC = () => receiptCore({ db, doc, getDoc, getDocServer: getDocFromServer, runTransaction, updateDoc, setDoc, serverTimestamp, q3, ymd,
  uid: () => S.me.uid, ordOf, nameOf: (po, i) => (((po.form.data || {}).items || [])[i] || {}).ten || ('Dòng ' + (i + 1)),
  canRecv: (ud, mode, pid) => mode === 'site' ? capCheck(ud, 'fin.actual.confirm', getP(pid), S.me.uid) || capCheck(ud, 'fin.actual.edit', getP(pid), S.me.uid) : capCheck(ud, 'kho.op', null, S.me.uid),
  canApprove: ud => capCheck(ud, 'fin.estimate.approve', null, S.me.uid) });
const rcvErr = e => { if (!e || !e.rcv) return e; const m = e.message + (e.done != null ? ` (đã ghi ${e.done}/${e.total} dòng${e.closed === 'huy' ? ' – phiếu rỗng đã tự hủy, lịch sử được giữ' : e.done ? ' – phiếu còn "đang ghi": bấm "Tiếp tục ghi" hoặc "Đóng phần đã nhận"' : ''})` : '');
  return Object.assign(new Error(m), { code: e.code, rcvCode: e.code }); };
async function applyRcvLine(po, rid, mode, pid, l) { return RC().lineSafe(po, rid, { mode, projectId: pid }, l); }
async function runReceipt(po, rid, hdr, onProg) { try { return await RC().run(po, rid, hdr, { onProg }); } catch (e) { throw rcvErr(e); } }
/** Nhận hàng (giao thẳng: mode 'site' – ghi chi phí theo dòng; nhập kho: mode 'kho' – chi phí ghi khi xuất kho) */
async function postReceipt(po, lines, note, mode = 'site', onProg) {
  const d = po.form.data, pid = mode === 'site' ? d.projectId : null;
  if (mode === 'site') { if (!pid) throw new Error('Đơn mua chưa gắn công trình.'); if (!cap('fin.actual.confirm', getP(pid)) && !cap('fin.actual.edit', getP(pid))) throw new Error('Bạn không có quyền xác nhận thực nhận.'); }
  else if (!cap('kho.op')) throw new Error('Chỉ Thủ kho / BGĐ nhập kho theo đơn mua.');
  const plan = lines.filter(l => +l.qty).map(l => ({ i: l.i, qty: +l.qty, ...(mode === 'site' ? { price: Math.round(+l.price || 0) } : {}) }));
  if (!plan.length) throw new Error('Chưa nhập số lượng thực nhận.');
  // kiểm trước ở giao diện bằng dữ liệu máy chủ (máy chủ kiểm lại từng dòng) – tránh tạo phiếu chắc chắn bị từ chối
  const sn = await getDocs(collection(db, 'po_track', po.id, 'lines')), cur = {}; sn.docs.forEach(x => cur[+x.id] = x.data());
  for (const l of plan) { const t = cur[l.i] || { ord: ordOf(po, l.i), rcv: 0, extra: 0 }; if (q3(t.rcv + l.qty) > t.ord + t.extra + 1e-9) throw new Error(`"${(d.items[l.i] || {}).ten}": vượt 100% SL đặt (+ phần vượt đã duyệt). Gửi "Đề nghị nhận vượt".`); }
  const rid = rid14(), hdr = await RC().create(po, rid, plan, { mode, pid, note, extra: { date: ymd() } });
  await runReceipt(po, rid, hdr, onProg);
  return { id: rid, total: hdr.total };
}
const rid14 = () => rid(14);
async function resumeReceipt(po, r) { if (r.by !== S.me.uid) throw new Error(RCV_MSG['khong-phai-nguoi-lap']); await runReceipt(po, r.id, r); }
/** Đóng phiếu dở: người lập (một phần / hủy) hoặc BGĐ khi phiếu "đang ghi" quá 24 giờ. Máy chủ kiểm khớp số dòng đã ghi. */
async function closeReceipt(r, reason) {
  const st = (r.nDone || 0) > 0 ? 'mot-phan' : 'huy';
  if (!reason || reason.trim().length < 5) throw new Error('Nhập lý do đóng phiếu (ít nhất 5 ký tự).');
  try { return await RC().close(r.id, st, reason.trim()); } catch (e) { throw rcvErr(e); }
}
/** Quyết định 6: đề nghị nhận vượt THEO DÒNG (phải có lý do) → BGĐ duyệt → cộng 'extra' vào đúng dòng trong cùng giao dịch */
async function requestOver(po, line, qty, reason) {
  if (!reason || reason.trim().length < 5) throw new Error('Nhập lý do nhận vượt (ít nhất 5 ký tự).');
  if (!(qty > 0)) throw new Error('SL vượt phải lớn hơn 0.');
  const id = rid(14); await setDoc(doc(db, 'po_over', id), { poId: po.id, poCode: po.code, line, qty, reason: reason.trim(), status: 'pending', by: S.me.uid, byName: S.me.name, at: Date.now() }); return id;
}
async function decideOver(ov, ok, note, po) {
  if (!cap('fin.estimate.approve')) throw new Error('Chỉ Ban giám đốc duyệt nhận vượt.');
  if (ov.by === S.me.uid) throw new Error('Không tự duyệt đề nghị của mình.');
  try { await RC().decideOver(ov, ok, note, po || S.tasks.find(t => t.id === ov.poId)); }
  catch (e) { if (e.code === 'da-xu-ly' && e.seen && e.seen.over) throw new Error(`Đề nghị đã được ${uname(e.seen.over.aBy) || 'người khác'} ${e.seen.over.status === 'approved' ? 'duyệt' : 'xử lý'}.`); throw rcvErr(e); }
}
/** Giá trị đã thực nhận của 1 phiếu = tổng dòng đã ghi (máy chủ đếm totDone); phiếu cũ trước 2.3.3 dùng total khi đã xong */
const rcvVal = r => typeof r.totDone === 'number' ? r.totDone : (r.status === 'xong' ? r.total : 0);
const RCV_ST = { 'dang-ghi': ['Đang ghi dở', 'b-soon'], xong: ['Hoàn tất', 'b-done'], 'mot-phan': ['Đóng một phần', 'b-gray'], huy: ['Đã hủy', 'b-over'] };
const rcvOf = poId => Object.values(S.receipts || {}).filter(r => r.poId === poId);
/** Hủy / đóng đơn mua: giải phóng phần cam kết chưa nhận (bút toán cam kết âm), không xóa gì. */
async function closePO(po, reason) {
  const d = po.form.data, pid = d.projectId, recv = rcvOf(po.id).reduce((s, r) => s + rcvVal(r), 0), commit = allocOf(po).reduce((s, a) => s + (+a.amount || 0), 0), rel = commit - Math.max(0, recv);
  if (rel > 0) await ENTRY(pid, `cx_${po.id}`, { kind: 'commit', cat: 'vt', amount: -rel, src: 'po_close', ref: po.id, refCode: po.code, desc: 'Đóng đơn mua – giải phóng cam kết chưa nhận: ' + (reason || '') });
}
/** Đảo một bút toán (không sửa, không xóa bản gốc) */
async function reverseEntry(pid, e, reason) {
  if (!reason) throw new Error('Nhập lý do đảo bút toán.');
  if (e.id.startsWith('r_')) throw new Error('Không đảo một bút toán đảo.');
  await ENTRY(pid, 'r_' + e.id, { kind: e.kind || 'actual', cat: e.cat, amount: -(+e.amount || 0), src: 'reversal', ref: e.id, refCode: e.refCode || '', desc: 'Đảo: ' + (e.desc || '') + ' – ' + reason });
}
/** Tổng hợp tách bạch 7 chỉ tiêu cho 1 công trình (chỉ từ dữ liệu người dùng được đọc) */
function finSummary(p) {
  const E = ((S.pcost || {})[p.id] || []).filter(e => e.confirmed !== false);
  const commitGross = E.filter(e => e.kind === 'commit').reduce((s, e) => s + (+e.amount || 0), 0);
  const actual = E.filter(e => (e.kind || 'actual') === 'actual').reduce((s, e) => s + (+e.amount || 0), 0);
  const rcvByPo = {}; E.filter(e => e.src === 'rcv' && e.refOf).forEach(e => rcvByPo[e.refOf] = (rcvByPo[e.refOf] || 0) + (+e.amount || 0));   // từ bút toán theo dòng (máy chủ kiểm số tiền)
  const commitOpen = Math.max(0, commitGross - Object.values(rcvByPo).reduce((s, v) => s + Math.max(0, v), 0));   // cam kết còn lại = cam kết − đã thực nhận
  const tx = Object.values(S.fintx || {}).filter(x => x.projectId === p.id), sum = ty => tx.filter(x => x.type === ty).reduce((s, x) => s + (+x.amount || 0), 0);
  const paid = sum('payment'), adv = sum('advance'), settled = sum('settle') + sum('refund');
  const payPo = {}; tx.filter(x => x.type === 'payment').forEach(x => { const po = x.refPo && (S.tasks.some(y => y.id === x.refPo) || ((S.receipts || {}) && Object.values(S.receipts).some(r => r.poId === x.refPo))) ? x.refPo : ((S.doclinks || {})[x.ref] || {}).refPo || x.refPo; if (po) payPo[po] = (payPo[po] || 0) + x.amount; });
  const ap = Object.keys({ ...rcvByPo, ...payPo }).reduce((s, k) => s + (rcvByPo[k] || 0) - (payPo[k] || 0), 0);
  return { estimate: budCalc(p).cur, commitOpen, actual, paid, ap, adv, settled, advOpen: Math.max(0, adv - settled) };
}

/* ---------- Tab Dự toán & chi phí ---------- */
function pFin(box, p) {
  if (!finTab(p)) { box.innerHTML = `<div class="card empty">${ic('lock', 26)}<b>Bạn không có quyền xem tài chính công trình này.</b></div>`; return; }
  const cC = canF('contract', p), cE = canF('estimate', p), cA = canF('actual', p), cD = canF('debt', p), cP = canF('profit', p) && cC && cE && cA, cX = canF('finexport', p);
  const bc = budCalc(p), pre = contractPre(p), m = v => fmtMoney(v), al = cE && cA ? budAlerts(bc) : [];
  const profitPlan = pre - bc.cur, rate = pre ? profitPlan / pre * 100 : 0, profitAct = pre - bc.act;
  const K = [cC && ['Giá trị HĐ trước thuế', pre, 'receipt', 'all'], cE && ['Tổng dự toán hiện hành', bc.cur, 'calculator', 'doing', bc.adjT ? `Ban đầu ${fmtShort(bc.base)} · điều chỉnh ${bc.adjT > 0 ? '+' : ''}${fmtShort(bc.adjT)}` : 'Chưa có điều chỉnh'],
    cP && ['Lợi nhuận dự kiến', profitPlan, 'trending-up', profitPlan >= 0 ? 'done' : 'late', `Tỷ suất ${pre ? rate.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '%' : '—'}`],
    cA && ['Tổng chi phí thực tế', bc.act, 'layers', 'soon', cE && bc.cur ? `Đã dùng ${pctS(bc.act / bc.cur * 100)} ngân sách` : ''],
    cE && cA && ['Ngân sách còn lại', bc.left, 'piggy-bank', bc.left >= 0 ? 'done' : 'late'], cE && cA && ['Chi phí vượt dự toán', bc.over, 'triangle-alert', bc.over ? 'late' : 'done', bc.over ? `${bc.rows.filter(r => r.act > r.cur).length} khoản mục vượt` : 'Không có khoản vượt']].filter(Boolean);
  const cols = [['Khoản mục', 0], ['Dự toán ban đầu', 124, cE], ['Điều chỉnh đã duyệt', 132, cE], ['Dự toán hiện hành', 128, cE], ['Chi phí thực tế', 124, cA], ['Chênh lệch', 124, cE && cA], ['Tỷ lệ sử dụng', 140, cE && cA], ['Ghi chú', 120, cE]].filter(c => c[2] !== false && c[2] !== undefined ? c[2] : c[1] === 0);
  const editBase = cE && canEditBud(p) && !bc.locked;
  box.innerHTML = `<div class="kpis k${Math.min(6, K.length)} sm2">${K.map(([l, v, icn, k, sub]) => `<div class="kpi k-${k} nb"><span class="ki">${ic(icn, 18)}</span><b class="money2" title="${m(v)}">${fmtShort(v)}</b><span>${l}${sub ? `<small class="ksub">${sub}</small>` : ''}</span></div>`).join('')}</div>
    ${cA || cD ? (() => { const f = finSummary(p), C7 = [cE && ['Dự toán hiện hành', f.estimate], cA && ['Cam kết còn lại', f.commitOpen, 'Mua giao thẳng đã duyệt, chưa thực nhận'], cA && ['Chi phí thực tế', f.actual], cD && ['Đã thanh toán', f.paid], cD && ['Công nợ phải trả NCC', f.ap, 'Thực nhận − đã thanh toán theo đơn mua'], cD && ['Tạm ứng đã chi', f.adv], cD && ['Đã hoàn ứng / nộp lại', f.settled, f.advOpen ? 'Còn ' + fmtMoney(f.advOpen) + ' chưa quyết toán' : '']].filter(Boolean); return `<div class="card fin7"><div class="ch"><h3>7 chỉ tiêu tách bạch</h3><span class="hint">Không cộng lẫn: cam kết, thanh toán, tạm ứng không phải chi phí thực tế</span></div><div class="f7">${C7.map(([l, v, h]) => `<div><span>${l}</span><b>${fmtMoney(v)}</b>${h ? `<small>${h}</small>` : ''}</div>`).join('')}${cE && cA ? `<div class="hl"><span>Dự kiến tổng chi (thực tế + cam kết)</span><b>${fmtMoney(f.actual + f.commitOpen)}</b><small>${f.estimate ? pctS((f.actual + f.commitOpen) / f.estimate * 100) + ' dự toán' : ''}</small></div>` : ''}</div></div>`; })() : ''}
    ${al.length ? `<div class="card alert2 ${al.some(x => x.lv >= 2) ? 'bad' : ''}">${ic('triangle-alert', 18)}<div><b>Cảnh báo ngân sách</b><ul>${al.sort((a, b) => b.r.use - a.r.use).map(x => `<li><b>${esc(x.r.name)}</b> đã dùng ${pctS(x.r.use)} dự toán hiện hành (ngưỡng ${x.t}%)${x.r.act > x.r.cur ? ` – <span class="c-late">vượt ${m(x.r.act - x.r.cur)}</span>` : ''}</li>`).join('')}</ul></div></div>` : ''}
    ${cE || cA ? `<div class="card list-card"><div class="ch wrap2"><h3>${cE ? 'Dự toán chi phí theo khoản mục' : 'Chi phí thực tế theo khoản mục'}</h3>
        ${cE ? (bc.locked ? `<span class="b2 nd b-done">${ic('lock', 12)} Dự toán ban đầu đã chốt ${fmtD(ymd(new Date(bc.B.locked.at)))} · ${esc(uname(bc.B.locked.by))}</span>` : '<span class="b2 nd b-soon">Dự toán ban đầu chưa chốt</span>') : ''}<div class="chtools">
        ${cE && canEditBud(p) ? `${!bc.locked ? `<button class="btn sm" id="bLock" type="button">${ic('lock', 15)}Chốt dự toán ban đầu</button>` : `<button class="btn sm" id="bAdj" type="button">${ic('file-pen-line', 15)}Đề nghị điều chỉnh</button>`}<button class="btn ghost sm" id="bAddL" type="button">${ic('plus', 15)}Thêm khoản mục</button><button class="btn ghost sm" id="bTh" type="button">${ic('bell', 15)}Ngưỡng cảnh báo: ${bc.th.join(' / ')}%</button>` : ''}
        ${cX ? `<button class="btn ghost sm" id="bCsv" type="button">${ic('file-spreadsheet', 15)}Xuất CSV</button>` : ''}</div></div>
      ${editBase ? `<div class="hint" style="padding:0 16px 8px">Nhập giá trị dự toán ban đầu rồi bấm <b>Chốt dự toán ban đầu</b>. Sau khi chốt, giá trị ban đầu không sửa được nữa – mọi thay đổi phải qua <b>đề nghị điều chỉnh</b> và được Ban giám đốc duyệt.</div>` : ''}
      <div class="tw nomax"><table class="tbl2 bud" style="min-width:${cols.reduce((s, c) => s + c[1], 0) + 190}px"><thead><tr>${cols.map(([l, w], i) => `<th class="${i ? 'r' : ''}" ${w ? `style="width:${w}px"` : ''}>${l}</th>`).join('')}</tr></thead><tbody>
      ${bc.rows.map(r => `<tr class="${cE && cA && r.act > r.cur && r.cur >= 0 && r.act ? 'rlate' : ''}"><td class="ttl2"><b>${esc(r.name)}</b>${r.custom ? '<small>Khoản mục tùy chỉnh</small>' : ''}${r.pend ? `<small class="c-soon">Chờ duyệt điều chỉnh ${r.pend > 0 ? '+' : ''}${m(r.pend)}</small>` : ''}</td>
        ${cE ? `<td class="num r">${editBase ? `<input class="in sm num r" data-base="${esc(r.id)}" inputmode="numeric" value="${r.base ? r.base.toLocaleString('vi-VN') : ''}" placeholder="0">` : r.base ? m(r.base) : '<span class="mut">—</span>'}</td><td class="num r ${r.adj > 0 ? 'c-soon' : r.adj < 0 ? 'c-ok' : 'mut'}">${r.adj ? (r.adj > 0 ? '+' : '') + m(r.adj) : '—'}</td><td class="num r"><b>${r.cur ? m(r.cur) : '<span class="mut">—</span>'}</b></td>` : ''}
        ${cA ? `<td class="num r">${r.act ? m(r.act) : '<span class="mut">—</span>'}</td>` : ''}
        ${cE && cA ? `<td class="num r ${r.diff < 0 ? 'c-late' : ''}">${r.cur || r.act ? (r.diff < 0 ? '−' : '') + m(Math.abs(r.diff)) : '<span class="mut">—</span>'}</td><td>${r.cur || r.act ? useBar(r.use, bc.th) : '<span class="mut">—</span>'}</td>` : ''}
        ${cE ? `<td class="sm">${canEditBud(p) ? `<input class="in sm" data-note="${esc(r.id)}" value="${esc(r.note || '')}" placeholder="—">` : esc(r.note || '')}</td>` : ''}</tr>`).join('')}</tbody>
      <tfoot><tr><td><b>Tổng cộng</b></td>${cE ? `<td class="num r"><b>${m(bc.base)}</b></td><td class="num r"><b>${bc.adjT ? (bc.adjT > 0 ? '+' : '') + m(bc.adjT) : '—'}</b></td><td class="num r"><b>${m(bc.cur)}</b></td>` : ''}${cA ? `<td class="num r"><b>${m(bc.act)}</b></td>` : ''}${cE && cA ? `<td class="num r ${bc.left < 0 ? 'c-late' : ''}"><b>${(bc.left < 0 ? '−' : '') + m(Math.abs(bc.left))}</b></td><td>${bc.cur ? useBar(bc.act / bc.cur * 100, bc.th) : ''}</td>` : ''}${cE ? '<td></td>' : ''}</tr></tfoot></table></div>
      ${editBase ? `<div class="mact" style="padding:10px 16px;margin:0"><button class="btn ghost sm" id="bSaveBase" type="button">${ic('save', 15)}Lưu nháp dự toán</button></div>` : ''}</div>` : ''}
    ${cE ? `<div class="card list-card"><div class="ch"><h3>Lịch sử điều chỉnh dự toán</h3><span class="hint">Không xóa, không ghi đè · dự toán ban đầu luôn được giữ nguyên</span>${bc.pendN ? `<span class="b2 nd b-soon">${bc.pendN} chờ duyệt</span>` : ''}</div>
      ${bc.adj.length ? `<div class="tw"><table class="tbl2" style="min-width:980px"><thead><tr><th style="width:150px">Thời điểm</th><th style="width:190px">Khoản mục</th><th class="r" style="width:140px">Điều chỉnh</th><th>Lý do</th><th style="width:150px">Người đề nghị</th><th style="width:200px">Trạng thái</th></tr></thead><tbody>
        ${bc.adj.slice().reverse().map(x => `<tr><td class="num">${fmtT(x.at)}</td><td>${esc((bc.rows.find(r => r.id === x.lineId) || {}).name || x.lineId)}</td><td class="num r ${x.amount > 0 ? 'c-soon' : 'c-ok'}"><b>${x.amount > 0 ? '+' : '−'}${m(Math.abs(x.amount))}</b></td><td class="ttl2">${esc(x.reason || '')}${x.dNote ? `<small>Ghi chú duyệt: ${esc(x.dNote)}</small>` : ''}</td><td>${esc(uname(x.by))}</td>
          <td>${x.status === 'approved' ? `<span class="b2 b-done">Đã duyệt</span><small class="mut"> ${esc(uname(x.dBy))} · ${fmtDs(ymd(new Date(x.dAt)))}</small>` : x.status === 'rejected' ? `<span class="b2 b-late">Từ chối</span><small class="mut"> ${esc(uname(x.dBy))}</small>` : canApproveBud() && x.by !== S.me.uid ? `<button class="btn green sm" data-apr="${esc(x.id)}">Duyệt</button> <button class="btn dghost sm" data-rej="${esc(x.id)}">Từ chối</button>` : `<span class="b2 b-soon">Chờ duyệt</span>${x.by === S.me.uid && canApproveBud() ? '<small class="mut"> (không tự duyệt đề nghị của mình)</small>' : ''}`}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty sm"><b>Chưa có điều chỉnh</b>${bc.locked ? '' : 'Chốt dự toán ban đầu trước, sau đó mọi thay đổi đi qua đề nghị điều chỉnh.'}</div>`}</div>` : ''}
    ${cA ? `<div class="card list-card"><div class="ch"><h3>Chi tiết chi phí thực tế</h3><span class="hint">Mỗi chứng từ gốc chỉ ghi nhận 1 lần</span><span class="sp"></span>${canEditCost(p) ? `<button class="btn ghost sm" id="cAdd2" type="button">${ic('plus', 14)}Ghi nhận chi phí</button>` : ''}</div>
      ${bc.entries.length || ((S.pcost || {})[p.id] || []).length ? `<div class="tw"><table class="tbl2" style="min-width:960px"><thead><tr><th style="width:104px">Ngày</th><th style="width:180px">Khoản mục</th><th>Nội dung</th><th style="width:210px">Nguồn</th><th class="r" style="width:140px">Số tiền</th><th style="width:170px">Trạng thái</th></tr></thead><tbody>
        ${((S.pcost || {})[p.id] || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(e => `<tr><td class="num">${fmtD(e.date)}</td><td>${esc((bc.rows.find(r => r.id === e.cat) || {}).name || BCAT_N[e.cat] || 'Chi phí khác')}</td><td class="ttl2">${e.kind === 'commit' ? '<span class="b2 nd b-soon">Cam kết</span> ' : ''}${esc(e.desc || '')}</td><td>${SRC_L[e.src] || e.src}${e.refCode ? ` <span class="code2">${esc(e.refCode)}</span>` : ''}</td><td class="num r ${e.amount < 0 ? 'c-ok' : ''}">${e.amount < 0 ? '−' : ''}${m(Math.abs(e.amount))}</td><td>${e.confirmed === false ? (canConfirmCost(p) ? `<button class="btn ghost sm" data-conf="${esc(e.id)}">Xác nhận</button>` : '<span class="b2 b-soon">Chờ xác nhận</span>') : `<span class="b2 b-done">Đã xác nhận</span>${canConfirmCost(p) && !e.id.startsWith('r_') && !((S.pcost || {})[p.id] || []).some(x => x.id === 'r_' + e.id) ? ` <button class="btn ghost xs" data-rev="${esc(e.id)}" title="Đảo bút toán (không xóa)">Đảo</button>` : ((S.pcost || {})[p.id] || []).some(x => x.id === 'r_' + e.id) ? ' <span class="b2 nd b-gray">Đã đảo</span>' : ''}`}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty sm"><b>Chưa có chi phí thực tế</b></div>'}
      <details class="rules2"><summary>${ic('info', 14)} Nguyên tắc không tính trùng chi phí</summary><ul>
        <li><b>Vật tư qua kho</b>: chỉ tính khi <b>xuất kho</b> cho công trình (theo giá nhập), trừ phần <b>hoàn trả</b>. Đề nghị mua hàng và phiếu nhập kho <b>không</b> tính – đó là hàng vào kho, chưa phải chi phí công trình.</li>
        <li><b>Mua giao thẳng công trình</b> (không qua kho): tính 1 lần khi đề nghị mua được duyệt.</li>
        <li><b>Đề nghị thanh toán</b>: tính theo khoản mục đã chọn khi được duyệt xong. Nếu thanh toán cho một đề nghị mua hàng (ô "Thanh toán cho đề nghị mua hàng số") thì <b>không tính</b> – chi phí đã ghi nhận ở xuất kho / mua giao thẳng.</li>
        <li><b>Tạm ứng</b> không phải chi phí. Chỉ khi quyết toán bằng đề nghị thanh toán mới ghi nhận.</li>
        <li><b>Đề nghị đi công tác</b> chỉ là dự trù, không tính; chi phí thật ghi nhận qua thanh toán / hoàn ứng.</li>
        <li>Mỗi dòng chi phí có mã cố định theo chứng từ gốc (vd <code>px_&lt;mã phiếu&gt;</code>, <code>tt_&lt;mã đơn&gt;</code>) nên ghi lại nhiều lần cũng không sinh dòng trùng.</li></ul></details></div>` : ''}
    ${cC || cD ? finContracts(p, cC, cD) : ''}
    ${cP ? `<div class="card"><div class="ch"><h3>Lợi nhuận</h3></div><div class="cbody kvs">${kv('Giá trị HĐ trước thuế', m(pre))}${kv('Dự toán hiện hành', m(bc.cur))}${kv('Lợi nhuận dự kiến', `<span class="${profitPlan >= 0 ? 'c-ok' : 'c-late'}">${m(profitPlan)} (${pre ? rate.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '%' : '—'})</span>`)}${kv('Chi phí thực tế đến nay', m(bc.act))}${kv('Lợi nhuận tạm tính (HĐ − chi phí thực tế)', `<span class="${profitAct >= 0 ? 'c-ok' : 'c-late'}">${m(profitAct)}</span>`)}</div></div>` : ''}`;
  wireFin(box, p, bc);
}
function finContracts(p, cC, cD) {
  const m = v => fmtMoney(v), fs = projForms(p.id), okF = t => fstat(t).k === 'ok';
  const adv = fs.filter(t => t.formType === 'tamung' && okF(t)).reduce((s, t) => s + (+(t.form.data || {}).sotien || 0), 0), settled = fs.filter(t => t.formType === 'thanhtoan' && okF(t)).reduce((s, t) => s + (+(t.form.data || {}).datamung || 0), 0);
  const debt = fs.filter(t => t.formType === 'mua' && okF(t) && (t.form.data || {}).thanhtoan === 'Công nợ').reduce((s, t) => s + (t.form.total || 0), 0);
  const ct = contractTotal(p), paid = paidTotal(p);
  return `${cD ? `<div class="card"><div class="ch"><h3>Công nợ phải thu (khách hàng)</h3></div><div class="cbody kvs">${kv('Tổng giá trị HĐ (gồm VAT)', m(ct))}${kv('Đã thu', m(paid))}${kv('Còn phải thu', `<span class="c-soon">${m(ct - paid)}</span>`)}${kv('Quá hạn thu', `<span class="c-late">${m(contracts(p).reduce((s, c) => s + (c.pays || []).filter(y => !y.paid && y.due && y.due < ymd()).reduce((x, y) => x + (+y.amount || 0), 0), 0))}</span>`)}</div></div>
</div>` : ''}
    ${cC ? `<div class="card list-card"><div class="ch"><h3>Hợp đồng & đợt thanh toán</h3>${canEditP(p) ? `<a class="btn ghost sm" href="#sua-ct-${esc(p.id)}">${ic('pencil', 14)}Sửa</a>` : ''}</div>${contracts(p).length ? `<div class="tw"><table class="tbl2" style="min-width:900px"><thead><tr><th style="width:190px">Hợp đồng / phụ lục</th><th>Đợt thanh toán</th><th class="r" style="width:70px">%</th><th class="r" style="width:150px">Số tiền</th><th style="width:118px">Hạn thu</th><th style="width:150px">Trạng thái</th></tr></thead><tbody>
      ${contracts(p).flatMap(c => [`<tr class="grp"><td colspan="3"><b>${esc(c.kind || 'Hợp đồng')} ${esc(c.no || '')}</b> <span class="mut">· ký ${fmtD(c.date)}</span></td><td class="num r"><b>${m(c.total)}</b></td><td colspan="2" class="mut">Trước thuế ${m(c.preTax)} · VAT ${c.vat || 0}%</td></tr>`, ...(c.pays || []).map(y => `<tr><td></td><td>${esc(y.name)}</td><td class="num r">${y.pct || ''}</td><td class="num r">${m(y.amount)}</td><td class="num">${fmtD(y.due)}</td><td>${y.paid ? `<span class="b2 b-done">Đã thu ${fmtDs(y.paidAt)}</span>` : y.due && y.due < ymd() ? '<span class="b2 b-late">Quá hạn thu</span>' : '<span class="b2 b-gray">Chưa thu</span>'}</td></tr>`)]).join('')}</tbody></table></div>` : '<div class="empty sm"><b>Chưa có hợp đồng</b>Công trình vẫn được theo dõi bình thường.</div>'}</div>` : ''}`;
}
function wireFin(box, p, bc) {
  const B = bc.B || {}, ref = doc(db, 'project_budget', p.id);
  const curLines = () => { const L = {}; budLines(B).forEach(l => { const { id, ...rest } = l; L[id] = rest; }); return L; };
  const readBase = () => { const base = { ...(B.base || {}) }; $$('[data-base]', box).forEach(x => base[x.dataset.base] = parseMoney(x.value)); return base; };
  $$('[data-base]', box).forEach(x => x.onchange = () => { const n = parseMoney(x.value); x.value = n ? n.toLocaleString('vi-VN') : ''; });
  $$('[data-note]', box).forEach(x => x.onchange = async () => { const L = curLines(); L[x.dataset.note] = { ...L[x.dataset.note], note: x.value.trim() }; try { await setDoc(ref, { ...B, lines: L, ...(B.locked ? {} : { base: readBase() }) }); } catch (err) { toast(errMsg(err)); } });
  $('#bSaveBase') && ($('#bSaveBase').onclick = async () => { try { await setDoc(ref, { ...B, lines: curLines(), base: readBase(), thresholds: bc.th, updatedAt: Date.now(), updatedBy: S.me.uid }); toast('Đã lưu nháp dự toán.'); } catch (err) { toast(errMsg(err)); } });
  $('#bLock') && ($('#bLock').onclick = () => { const base = readBase(), tot = Object.values(base).reduce((s, v) => s + (+v || 0), 0);
    if (!tot) { toast('Nhập giá trị dự toán ban đầu trước khi chốt.'); return; }
    openModal(`<h3>Chốt dự toán ban đầu?</h3><p>Tổng dự toán ban đầu: <b>${fmtMoney(tot)}</b>.</p><p class="hint">Sau khi chốt, giá trị ban đầu được khóa vĩnh viễn (Firestore Rules cũng chặn sửa). Mọi thay đổi về sau phải lập <b>đề nghị điều chỉnh</b> và được Ban giám đốc duyệt.</p><div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>${ic('lock', 15)}Chốt dự toán</button></div>`, b => {
      b.querySelector('[data-x]').onclick = closeModal;
      b.querySelector('[data-ok]').onclick = async () => { try { await setDoc(ref, { ...B, lines: curLines(), base, thresholds: bc.th, locked: { at: Date.now(), by: S.me.uid } }); closeModal(); toast('Đã chốt dự toán ban đầu.'); } catch (err) { toast(errMsg(err)); } }; }); });
  $('#bAdj') && ($('#bAdj').onclick = () => openModal(`<h3>Đề nghị điều chỉnh dự toán</h3><div class="grid" style="margin-top:12px"><div><label class="f">Khoản mục</label><select class="in" id="aL">${bc.rows.map(r => `<option value="${esc(r.id)}">${esc(r.name)} – hiện hành ${fmtMoney(r.cur)}</option>`).join('')}</select></div>
      <div class="grid g2"><div><label class="f">Tăng / giảm</label><select class="in" id="aS"><option value="1">Tăng (+)</option><option value="-1">Giảm (−)</option></select></div><div><label class="f">Số tiền (đ)</label><input class="in num" id="aA" inputmode="numeric"></div></div>
      <div><label class="f">Lý do <span class="req">*</span></label><textarea class="in" id="aR" placeholder="VD: Phát sinh thêm 2 tầng hầm theo phụ lục 01"></textarea></div><p class="hint">Đề nghị chỉ có hiệu lực sau khi Ban giám đốc duyệt. Người đề nghị không tự duyệt được.</p></div><div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Gửi đề nghị</button></div>`, b => {
    b.querySelector('[data-x]').onclick = closeModal; const A = b.querySelector('#aA'); A.oninput = () => { const n = parseMoney(A.value); A.value = n ? n.toLocaleString('vi-VN') : ''; };
    b.querySelector('[data-ok]').onclick = async () => { const amount = parseMoney(A.value) * +b.querySelector('#aS').value, reason = b.querySelector('#aR').value.trim(); if (!amount || !reason) { toast('Nhập số tiền và lý do.'); return; }
      try { await setDoc(doc(db, 'project_budget', p.id, 'adjustments', rid(12)), { lineId: b.querySelector('#aL').value, amount, reason, by: S.me.uid, at: Date.now(), status: 'pending' }); closeModal(); toast('Đã gửi đề nghị điều chỉnh.'); } catch (err) { toast(errMsg(err)); } }; }));
  const decide = (id, ok) => openModal(`<h3>${ok ? 'Duyệt' : 'Từ chối'} điều chỉnh</h3><div style="margin-top:10px"><label class="f">Ghi chú</label><input class="in" id="dN"></div><div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn ${ok ? 'green' : 'danger'}" data-ok>${ok ? 'Duyệt' : 'Từ chối'}</button></div>`, b => {
    b.querySelector('[data-x]').onclick = closeModal;
    b.querySelector('[data-ok]').onclick = async () => { try { await updateDoc(doc(db, 'project_budget', p.id, 'adjustments', id), { status: ok ? 'approved' : 'rejected', dBy: S.me.uid, dAt: Date.now(), dNote: b.querySelector('#dN').value.trim() }); closeModal(); } catch (err) { toast(errMsg(err)); } }; });
  $$('[data-apr]', box).forEach(x => x.onclick = () => decide(x.dataset.apr, true));
  $$('[data-rej]', box).forEach(x => x.onclick = () => decide(x.dataset.rej, false));
  $('#bAddL') && ($('#bAddL').onclick = () => openModal(`<h3>Thêm khoản mục tùy chỉnh</h3><div class="grid" style="margin-top:12px"><div><label class="f">Tên khoản mục</label><input class="in" id="nL" placeholder="VD: Chi phí kiểm định thiết bị"></div>${bc.locked ? '<p class="hint">Dự toán ban đầu đã chốt: khoản mục mới có dự toán ban đầu = 0, giá trị được đưa vào bằng đề nghị điều chỉnh.</p>' : ''}</div><div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Thêm</button></div>`, b => {
    b.querySelector('[data-x]').onclick = closeModal;
    b.querySelector('[data-ok]').onclick = async () => { const n = b.querySelector('#nL').value.trim(); if (!n) return; const L = curLines(), id = 'c_' + rid(6); L[id] = { name: n, cat: 'khac', custom: true, order: 50 + Object.keys(L).length };
      try { await setDoc(ref, { ...B, lines: L, ...(B.locked ? {} : { base: readBase() }), thresholds: bc.th }); closeModal(); } catch (err) { toast(errMsg(err)); } }; }));
  $('#bTh') && ($('#bTh').onclick = () => openModal(`<h3>Ngưỡng cảnh báo sử dụng ngân sách</h3><p class="hint">Cảnh báo khi chi phí thực tế của một khoản mục đạt các mức (% dự toán hiện hành).</p><div class="grid g3" style="margin-top:10px">${[0, 1, 2].map(i => `<div><label class="f">Mức ${i + 1}</label><input class="in num" data-t="${i}" inputmode="numeric" value="${bc.th[i] ?? ''}"></div>`).join('')}</div><div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Lưu</button></div>`, b => {
    b.querySelector('[data-x]').onclick = closeModal;
    b.querySelector('[data-ok]').onclick = async () => { const th = $$('[data-t]', b).map(x => +x.value).filter(v => v > 0 && v <= 300).sort((a, c) => a - c); if (!th.length) { toast('Nhập ít nhất 1 mức.'); return; }
      try { await setDoc(ref, { ...B, lines: curLines(), ...(B.locked ? {} : { base: readBase() }), thresholds: th }); closeModal(); } catch (err) { toast(errMsg(err)); } }; }));
  $('#bCsv') && ($('#bCsv').onclick = () => { const L = [['Khoản mục', 'Dự toán ban đầu', 'Điều chỉnh đã duyệt', 'Dự toán hiện hành', 'Chi phí thực tế', 'Chênh lệch', 'Tỷ lệ sử dụng (%)', 'Ghi chú'], ...bc.rows.map(r => [r.name, r.base, r.adj, r.cur, r.act, r.diff, r.use >= 999 ? '' : Math.round(r.use * 10) / 10, r.note || ''])];
    const csv = '\ufeff' + L.map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n'); const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); el.download = `du-toan-${p.code}.csv`; document.body.appendChild(el); el.click(); setTimeout(() => el.remove(), 500); });
  $$('[data-rev]', box).forEach(x => x.onclick = () => { const e = ((S.pcost || {})[p.id] || []).find(y => y.id === x.dataset.rev); openModal(`<h3>Đảo bút toán</h3><p>${esc(e.desc || '')} · <b>${fmtMoney(e.amount)}</b></p><p class="hint">Không sửa / xóa bút toán gốc. Hệ thống ghi một bút toán âm bằng đúng số tiền, kèm lý do.</p><div><label class="f">Lý do <span class="req">*</span></label><input class="in" id="rvW"></div><div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn danger" data-ok>Đảo bút toán</button></div>`, b => { b.querySelector('[data-x]').onclick = closeModal; b.querySelector('[data-ok]').onclick = async () => { try { await reverseEntry(p.id, e, b.querySelector('#rvW').value.trim()); closeModal(); toast('Đã đảo bút toán.'); } catch (err) { toast(err.message || errMsg(err)); } }; }); });
  $$('[data-conf]', box).forEach(x => x.onclick = async () => { try { await updateDoc(doc(db, 'project_costs', p.id, 'entries', x.dataset.conf), { confirmed: true, cBy: S.me.uid, cAt: Date.now() }); } catch (err) { toast(errMsg(err)); } });
  $('#cAdd2') && ($('#cAdd2').onclick = () => openModal(`<h3>Ghi nhận chi phí thực tế</h3><div class="grid" style="margin-top:12px"><div class="grid g2"><div><label class="f">Khoản mục</label><select class="in" id="xT">${bc.rows.filter(r => r.id !== 'vt').map(r => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select></div><div><label class="f">Ngày</label><input class="in" type="date" id="xD" value="${ymd()}"></div></div><div><label class="f">Nội dung</label><input class="in" id="xN"></div><div><label class="f">Số tiền (đ)</label><input class="in num" id="xA" inputmode="numeric"></div><p class="hint">Vật tư không nhập tay ở đây – được ghi tự động từ phiếu xuất kho / mua giao thẳng để tránh trùng. Không ghi các khoản đã có đề nghị thanh toán.</p></div><div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Lưu</button></div>`, b => {
    b.querySelector('[data-x]').onclick = closeModal; const A = b.querySelector('#xA'); A.oninput = () => { const n = parseMoney(A.value); A.value = n ? n.toLocaleString('vi-VN') : ''; };
    b.querySelector('[data-ok]').onclick = async () => { const amount = parseMoney(A.value); if (!amount) { toast('Nhập số tiền.'); return; } await postCost(p.id, 'm_' + rid(10), { cat: b.querySelector('#xT').value, date: b.querySelector('#xD').value, desc: b.querySelector('#xN').value.trim(), amount, src: 'manual', kind: 'actual', confirmed: canConfirmCost(p) }); closeModal(); }; }));
}

const DOCF = ['01. Hợp đồng và báo giá', '02. Hồ sơ pháp lý', '03. Hồ sơ kiến trúc', '04. Hồ sơ thiết kế PCCC', '05. Hồ sơ thẩm duyệt, thẩm định', '06. Hồ sơ thi công', '07. Hồ sơ vật tư, thiết bị', '08. Hồ sơ nghiệm thu', '09. Hồ sơ hoàn công', '10. Hồ sơ thanh toán', '11. Hồ sơ bảo hành', '12. Tài liệu khác'];
// GĐ 2.3.4.1: công trình đã đóng chưa tải (chế độ tiết kiệm) → đọc ĐÚNG 1 tài liệu khi cần hiển thị, có bộ nhớ đệm
const getP = id => { const p = (S.projects || {})[id];
  if (!p && id && S.prjOpenOnly && !(S._pFetch || (S._pFetch = new Set())).has(id)) { S._pFetch.add(id);
    getDoc(doc(db, 'projects', id)).then(x => { if (x.exists()) { (S.prjClosed || (S.prjClosed = {}))[id] = { ...x.data(), id }; S.projects[id] = S.prjClosed[id]; rerender(); } }).catch(() => {}); }
  return p; };
async function loadClosedProjects(btn) { if (btn) btn.disabled = true;
  try { const sn = await getDocs(query(collection(db, 'projects'), ...S.prjQ.scope, where('status', 'in', S.prjQ.closed))); S.prjClosed = S.prjClosed || {};
    sn.docs.forEach(d => { S.prjClosed[d.id] = { ...d.data(), id: d.id }; S.projects[d.id] = S.prjClosed[d.id]; }); S.prjClosedAll = true; toast(`Đã tải ${sn.size} công trình đã đóng / hủy (${Math.max(1, sn.size)} lượt đọc).`); rerender(); }
  catch (e) { toast(errMsg(e)); if (btn) btn.disabled = false; } }
const projName = t => { const p = getP(t && (t.projectId || (t.form && t.form.data && t.form.data.projectId))); return p ? p.name : (t && t.project) || ''; };
const teamUids = p => [...new Set(TEAM.flatMap(([k]) => [].concat((p.team || {})[k] || [])).filter(Boolean))];
const canSeeP = p => PFULL() || (p.memberUids || teamUids(p)).includes(S.me.uid);
const canEditP = p => cap('proj.edit', p);
const canTeamP = p => cap('proj.team', p);
const projList = () => Object.values(S.projects || {}).filter(canSeeP).sort((a, b) => (b.code || '').localeCompare(a.code || ''));
const projTasks = pid => S.tasks.filter(t => !isForm(t) && t.projectId === pid);
const projForms = pid => S.tasks.filter(t => isForm(t) && t.form && t.form.data && t.form.data.projectId === pid);
const projMoves = pid => S.moves.filter(m => m.projectId === pid);
const projOpts = (sel = '') => `<datalist id="dlProj">${projList().filter(p => p.status !== 'cancel').map(p => `<option value="${esc(p.code + ' – ' + p.name)}">${esc(p.client || '')}</option>`).join('')}</datalist>`;
const findProj = s => { s = (s || '').trim(); if (!s) return null; const code = s.split(' – ')[0].trim().toUpperCase(); return Object.values(S.projects || {}).find(p => (p.code || '').toUpperCase() === code || p.name === s || p.code + ' – ' + p.name === s) || null; };
const projLabel = p => p ? p.code + ' – ' + p.name : '';
const projPick = (id, pid, ph = 'Gõ mã hoặc tên công trình… (bỏ trống nếu là việc nội bộ)') => `<div class="ppick"><span class="ppi">${ic('building-2', 16)}</span><input class="in" id="${id}" list="dlProj" autocomplete="off" placeholder="${ph}" value="${esc(projLabel(getP(pid)))}">${projOpts()}</div><div class="hint" id="${id}H"></div>`;
const coPick = (id, sel = [], excl = []) => `<div class="msel sm" id="${id}">${activeUsers().filter(u => !excl.includes(u.uid)).map(u => `<label class="mchip ${sel.includes(u.uid) ? 'on' : ''}"><input type="checkbox" value="${esc(u.uid)}" ${sel.includes(u.uid) ? 'checked' : ''}>${avatar(u.uid, u.name, 'xs')}${esc(u.name)}</label>`).join('')}</div>`;
const coVal = box => $$('input:checked', box).map(x => x.value);
const wireCo = box => $$('input', box).forEach(x => x.onchange = () => x.closest('.mchip').classList.toggle('on', x.checked));
/* Tiến độ tổng thể: trung bình CÓ TRỌNG SỐ theo khối lượng kế hoạch (tổng số ngày các bước) của từng công việc.
   Tiến độ kế hoạch: tỷ lệ thời gian đã trôi qua của mỗi công việc (theo ngày bắt đầu → hạn), cũng lấy trọng số như trên. */
function projStats(p, method) {
  method = method || p.method || 'weight';
  const ts = projTasks(p.id).map(t => { const a = attrs(t), w = (t.steps || []).reduce((s, x) => s + (+x.days || 0), 0) || 1; let plan = 0; if (t.start && t.due) { const tot = Math.max(1, diffDays(t.start, t.due)), el = diffDays(t.start, ymd()); plan = Math.max(0, Math.min(100, Math.round(el / tot * 100))); } return { t, a, w: method === 'equal' ? 1 : w, plan }; });
  const W = ts.reduce((s, x) => s + x.w, 0) || 1;
  const pct = ts.length ? Math.round(ts.reduce((s, x) => s + x.a.i.pct * x.w, 0) / W) : 0;
  const plan = ts.length ? Math.round(ts.reduce((s, x) => s + (x.a.done ? 100 : x.plan) * x.w, 0) / W) : 0;
  const late = ts.filter(x => x.a.dl === 'late').length, done = ts.filter(x => x.a.done).length;
  const today = ymd(), end = (p.dates || {}).end;
  const st = p.status === 'active' || p.status === 'plan' ? (end && end < today ? 'overdue' : (late || plan - pct >= 15) ? 'risk' : 'ok') : p.status;
  const left = end ? diffDays(today, end) : null;
  return { ts, pct, plan, late, done, total: ts.length, st, left, gap: plan - pct };
}
const pRisk = s => s.st === 'overdue' ? '<span class="b2 b-late">Quá hạn</span>' : s.st === 'risk' ? '<span class="b2 b-soon">Nguy cơ chậm</span>' : '';
const avGroup = (uids, max = 4) => `<span class="avg">${uids.slice(0, max).map(u => avatar(u, uname(u), 'xs')).join('')}${uids.length > max ? `<span class="uav xs more">+${uids.length - max}</span>` : ''}</span>`;
const svcText = p => (p.services || []).map(k => SVC[k]).filter(Boolean);

/* ---------- Danh sách công trình ---------- */
function vPrj(a) {
  S.pf = S.pf || { q: '', client: '', pm: '', svc: '', st: '', area: '', time: 'all', view: lsGet('pview', 'list') };
  const all = projList(), st = Object.fromEntries(all.map(p => [p.id, projStats(p)]));
  const K = { all: all.length, active: all.filter(p => p.status === 'active').length, risk: all.filter(p => st[p.id].st === 'risk').length, overdue: all.filter(p => st[p.id].st === 'overdue').length, done: all.filter(p => p.status === 'done').length, warranty: all.filter(p => p.status === 'warranty').length };
  const f = S.pf, uniq = arr => [...new Set(arr.filter(Boolean))].sort((x, y) => x.localeCompare(y, 'vi'));
  const q = f.q.trim().toLowerCase();
  const rows = all.filter(p => !q || [p.code, p.name, p.client, p.owner].join(' ').toLowerCase().includes(q))
    .filter(p => !f.client || p.client === f.client).filter(p => !f.pm || (p.team || {}).pm === f.pm || (p.team || {}).lead === f.pm)
    .filter(p => !f.svc || (p.services || []).includes(f.svc)).filter(p => !f.area || p.area === f.area)
    .filter(p => !f.st || (['risk', 'overdue'].includes(f.st) ? st[p.id].st === f.st : p.status === f.st))
    .filter(p => f.time === 'all' || ((p.dates || {}).start || '') >= addDays(ymd(), -(+f.time)));
  const nf = ['client', 'pm', 'svc', 'st', 'area'].filter(k => f[k]).length + (f.time !== 'all' ? 1 : 0);
  a.innerHTML = `<div class="ph"><div><h1>Công trình</h1><div class="sub">Trung tâm liên kết công việc, vật tư, đơn từ, tài liệu và chi phí theo từng công trình</div></div>
      ${isMgr() ? `<div class="tools"><a class="btn" href="#cong-trinh-moi">${ic('plus', 16)}Tạo công trình</a></div>` : ''}</div>
    <div class="kpis k6">${[['all', 'Tổng công trình', 'building-2', ''], ['active', 'Đang thực hiện', 'loader', 'active'], ['risk', 'Nguy cơ chậm tiến độ', 'clock-alert', 'risk'], ['overdue', 'Đã quá hạn', 'triangle-alert', 'overdue'], ['done', 'Đã hoàn thành', 'circle-check-big', 'done'], ['warranty', 'Đang bảo hành', 'shield-check', 'warranty']].map(([k, l, icn, fv]) => `<button type="button" class="kpi k-${{ all: 'all', active: 'doing', risk: 'soon', overdue: 'late', done: 'done', warranty: 'wty' }[k]} ${f.st === fv && fv ? 'on' : ''}" data-pk="${fv}"><span class="ki">${ic(icn, 20)}</span><b>${K[k]}</b><span>${l}</span></button>`).join('')}</div>
    <div class="card list-card"><div class="tb">
      <div class="sbox">${ic('search', 16)}<input class="in sm" id="pq" type="search" placeholder="Lọc theo mã, tên công trình, khách hàng…" value="${esc(f.q)}"></div>
      <button class="btn ghost sm fbtn ${nf ? 'on' : ''}" id="pfBtn" type="button">${ic('list-filter', 16)}Bộ lọc${nf ? `<span class="fc">${nf}</span>` : ''}</button>
      ${nf ? `<button class="btn ghost sm" id="pfClr" type="button">${ic('x', 15)}<span class="hide-m">Xóa lọc</span></button>` : ''}
      <span class="grow"></span>
      <div class="seg" id="pvw">${[['list', 'list', 'Danh sách'], ['cards', 'layout-grid', 'Thẻ'], ['timeline', 'chart-gantt', 'Timeline']].map(([k, icn, l]) => `<button type="button" data-v="${k}" class="${f.view === k ? 'on' : ''}" aria-label="${l}">${ic(icn, 16)}<span class="hide-l">${l}</span></button>`).join('')}</div>
    </div><div id="plv"></div></div>`;
  const lv = $('#plv'), fin = anyF('contract');
  if (!rows.length) lv.innerHTML = `<div class="empty">${ic('building-2', 30)}<b>${all.length ? 'Không có công trình phù hợp' : 'Chưa có công trình nào'}</b></div>`;
  else if (f.view === 'cards') lv.innerHTML = `<div class="pcards">${rows.map(p => { const s = st[p.id]; return `<a class="pcard" href="#ct-${esc(p.id)}"><div class="r"><span class="code2">${esc(p.code)}</span><span class="sp"></span>${pRisk(s)}<span class="b2 ${pstC(p)}">${pstL(p)}</span></div><b>${esc(p.name)}</b><div class="mut sm">${esc(p.client || '')}${p.area ? ' · ' + esc(p.area) : ''}</div>
      <div class="svcs">${svcText(p).slice(0, 3).map(x => `<span class="chip2">${esc(x)}</span>`).join('')}${svcText(p).length > 3 ? `<span class="chip2">+${svcText(p).length - 3}</span>` : ''}</div>
      ${progH({ pct: s.pct, st: p.status === 'done' ? 'done' : 'doing', left: s.st === 'overdue' ? -1 : s.st === 'risk' ? 1 : 9 })}<div class="r sm"><span>${s.done}/${s.total} việc xong</span>${s.late ? `<span class="c-late">· ${s.late} quá hạn</span>` : ''}<span class="sp"></span>${avGroup(teamUids(p))}</div>
      <div class="r sm mut">${ic('calendar-days', 14)} ${fmtD((p.dates || {}).start)} → ${fmtD((p.dates || {}).end)}${s.left !== null && !['done', 'warranty', 'cancel'].includes(p.status) ? ` · <b class="${s.left < 0 ? 'c-late' : s.left <= 14 ? 'c-soon' : ''}">${s.left < 0 ? 'trễ ' + -s.left + ' ngày' : 'còn ' + s.left + ' ngày'}</b>` : ''}</div></a>`; }).join('')}</div>`;
  else if (f.view === 'timeline') lv.innerHTML = prjTimeline(rows, st);
  else {
    const cp = (lv.clientWidth || 1200) < 1320;
    const cols = [['code', 'Mã', 128], ['name', 'Tên công trình', 0], !cp && ['client', 'Khách hàng', 170], !cp && ['svc', 'Loại dịch vụ', 150], ['lead', cp ? 'Phụ trách / nhân sự' : 'Phụ trách', cp ? 170 : 150], !cp && ['team', 'Nhân sự', 104], ['pct', 'Tiến độ', 136], !cp && ['start', 'Bắt đầu', 100], ['due', cp ? 'Thời gian' : 'Hạn hoàn thành', cp ? 128 : 118], ['st', 'Trạng thái', 128], fin && ['val', 'Giá trị HĐ', 150], ['act', '', 40]].filter(Boolean);
    const mw = cols.reduce((s, c) => s + c[2], 0) + 230;
    lv.innerHTML = `<div class="tw"><table class="tbl2" style="min-width:${mw}px"><thead><tr>${cols.map(([k, l, w]) => `<th class="${k === 'val' ? 'r' : ''}" ${w ? `style="width:${w}px"` : ''}>${l}</th>`).join('')}</tr></thead><tbody>
    ${rows.map(p => { const s = st[p.id], lead = (p.team || {}).lead || (p.team || {}).pm, sv = svcText(p), d = p.dates || {}; const C = {
      code: `<td class="code2">${esc(p.code)}</td>`,
      name: `<td class="ttl2" title="${esc(p.name)}"><span class="tl1"><span>${esc(p.name)}</span></span><small>${cp ? esc(p.client || '') + (sv.length ? ' · ' + esc(sv[0]) + (sv.length > 1 ? ` +${sv.length - 1}` : '') : '') : esc(p.area || '') + (p.owner && p.owner !== p.client ? ' · CĐT: ' + esc(p.owner) : '')}</small></td>`,
      client: `<td class="ttl2" title="${esc(p.client || '')}"><span class="tl1"><span>${esc(p.client || '—')}</span></span></td>`,
      svc: `<td class="ttl2" title="${esc(sv.join(', '))}"><span class="tl1"><span>${esc(sv[0] || '—')}</span></span>${sv.length > 1 ? `<small>+${sv.length - 1} dịch vụ khác</small>` : ''}</td>`,
      lead: `<td>${lead ? person(lead, uname(lead)) : '—'}${cp ? `<div style="margin-top:4px">${avGroup(teamUids(p), 5)}</div>` : ''}</td>`,
      team: `<td>${avGroup(teamUids(p), 3)}</td>`,
      pct: `<td>${progH({ pct: s.pct, st: p.status === 'done' ? 'done' : 'doing', left: s.st === 'overdue' ? -1 : s.st === 'risk' ? 1 : 9 })}<small class="mut">KH ${s.plan}%${s.gap >= 15 && p.status === 'active' ? ` · <b class="c-soon">chậm ${s.gap}%</b>` : ''}</small></td>`,
      start: `<td class="num">${fmtD(d.start)}</td>`,
      due: `<td class="num due2">${fmtD(d.end)}${s.left !== null && ['active', 'plan'].includes(p.status) && (s.left < 0 || s.left <= 14) ? (s.left < 0 ? `<small class="c-late">Trễ ${-s.left} ngày</small>` : `<small class="c-soon">Còn ${s.left} ngày</small>`) : cp ? `<small class="mut">từ ${fmtDs(d.start)}</small>` : ''}</td>`,
      st: `<td class="stc"><span class="b2 ${pstC(p)}">${pstL(p)}</span>${pRisk(s) ? '<br>' + pRisk(s) : ''}</td>`,
      val: `<td class="num r">${!canF('contract', p) ? '<span class="mut">—</span>' : contractTotal(p) ? fmtMoney(contractTotal(p)) : '<span class="mut">Chưa có HĐ</span>'}</td>`,
      act: `<td><a class="ib sm" href="#ct-${esc(p.id)}" aria-label="Mở công trình">${ic('chevron-right', 16)}</a></td>` };
      return `<tr data-href="#ct-${esc(p.id)}" tabindex="0" class="${s.st === 'overdue' ? 'rlate' : ''}">${cols.map(c => C[c[0]]).join('')}</tr>`; }).join('')}</tbody></table></div>
    <div class="mcards">${rows.map(p => { const s = st[p.id]; return `<a class="mc" href="#ct-${esc(p.id)}"><div class="r"><span class="code2">${esc(p.code)}</span><span class="sp"></span><span class="b2 ${pstC(p)}">${pstL(p)}</span></div><b>${esc(p.name)}</b><div class="r sm">${esc(p.client || '')}</div>${progH({ pct: s.pct, st: 'doing', left: s.st === 'overdue' ? -1 : 9 })}<div class="r sm">${pRisk(s)}<span class="sp"></span>Hạn ${fmtD((p.dates || {}).end)}</div></a>`; }).join('')}</div>
    <div class="tfoot"><span>${rows.length} / ${all.length} công trình</span></div>`;
  }
  $$('tr[data-href]', lv).forEach(r => { r.onclick = e => { if (!e.target.closest('a')) go(r.dataset.href.slice(1)); }; r.onkeydown = e => { if (e.key === 'Enter') go(r.dataset.href.slice(1)); }; });
  $$('[data-open]', lv).forEach(x => x.onclick = () => go('ct-' + x.dataset.open));
  if (S.prjOpenOnly && !S.prjClosedAll) { lv.insertAdjacentHTML('beforeend', `<div class="hint" style="margin-top:8px">${ic('folder-down', 14)} Chế độ tiết kiệm: đang hiển thị công trình <b>đang mở</b>. Công trình đã hoàn thành / hủy chưa tải. <button class="btn xs ghost" id="pClosed" type="button">Tải công trình đã đóng</button></div>`);
    $('#pClosed', lv).onclick = e => loadClosedProjects(e.target); }
  const re = () => vPrj(a);
  $$('[data-pk]', a).forEach(b => b.onclick = () => { f.st = f.st === b.dataset.pk ? '' : b.dataset.pk; re(); });
  $('#pq').oninput = e => { f.q = e.target.value; const p = e.target.selectionStart; re(); const n = $('#pq'); n.focus(); n.setSelectionRange(p, p); };
  $$('#pvw button').forEach(b => b.onclick = () => { f.view = b.dataset.v; lsSet('pview', f.view); re(); });
  $('#pfClr') && ($('#pfClr').onclick = () => { Object.assign(f, { client: '', pm: '', svc: '', st: '', area: '', time: 'all' }); re(); });
  $('#pfBtn').onclick = e => {
    e.stopPropagation(); if ($('#dd.fpanel')) return ddClose();
    const sel = (id, val, opts, label) => `<label class="fl"><span>${label}</span><select class="in sm" id="${id}">${opts.map(([k, l]) => `<option value="${esc(k)}" ${val === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
    const d = ddOpen(e.currentTarget, `<h4>Bộ lọc công trình</h4>
      ${sel('pfC', f.client, [['', 'Mọi khách hàng'], ...uniq(all.map(p => p.client)).map(x => [x, x])], 'Khách hàng')}
      ${sel('pfM', f.pm, [['', 'Mọi người phụ trách'], ...activeUsers().map(u => [u.uid, u.name])], 'Người phụ trách / quản lý')}
      ${sel('pfS', f.svc, [['', 'Mọi loại dịch vụ'], ...Object.entries(SVC)], 'Loại dịch vụ')}
      ${sel('pfT', f.st, [['', 'Mọi trạng thái'], ...Object.entries(PST).map(([k, v]) => [k, v[0]]), ['risk', 'Nguy cơ chậm tiến độ'], ['overdue', 'Đã quá hạn']], 'Trạng thái')}
      ${sel('pfA', f.area, [['', 'Mọi khu vực'], ...uniq(all.map(p => p.area)).map(x => [x, x])], 'Khu vực')}
      ${sel('pfI', f.time, [['all', 'Mọi thời gian'], ['90', 'Bắt đầu trong 3 tháng'], ['180', 'Bắt đầu trong 6 tháng'], ['365', 'Bắt đầu trong 12 tháng']], 'Thời gian')}
      <div class="fact"><button class="btn ghost sm" type="button" id="pfR">Xóa bộ lọc</button><button class="btn sm" type="button" id="pfD">Xong</button></div>`, 'fpanel', 'left');
    [['pfC', 'client'], ['pfM', 'pm'], ['pfS', 'svc'], ['pfT', 'st'], ['pfA', 'area'], ['pfI', 'time']].forEach(([id, k]) => { $('#' + id, d).onchange = ev => { f[k] = ev.target.value; ddClose(); re(); $('#pfBtn').click(); }; });
    $('#pfR', d).onclick = () => { Object.assign(f, { client: '', pm: '', svc: '', st: '', area: '', time: 'all' }); ddClose(); re(); };
    $('#pfD', d).onclick = ddClose;
  };
}
function prjTimeline(rows, st) {
  const ds = rows.flatMap(p => [(p.dates || {}).start, (p.dates || {}).end, (p.dates || {}).wEnd]).filter(Boolean).concat(ymd()).sort();
  let from = ds[0].slice(0, 8) + '01', to = ds[ds.length - 1]; if (diffDays(from, to) > 730) to = addDays(from, 730);
  const months = []; for (let d = from; d <= to; d = (() => { const x = parseD(d); x.setMonth(x.getMonth() + 1); return ymd(x); })()) months.push(d);
  const n = diffDays(from, addDays(months[months.length - 1], 31)), W = 100 / n, pos = d => Math.max(0, Math.min(n, diffDays(from, d)));
  return `<div class="gt"><div class="gt-in" style="min-width:${300 + months.length * 80}px"><div class="gt-h"><div class="lab">Công trình</div><div class="gt-days" style="grid-template-columns:repeat(${months.length},1fr)">${months.map(m => `<div><span>${m.slice(5, 7)}/${m.slice(0, 4)}</span></div>`).join('')}</div></div>
    ${rows.map(p => { const d = p.dates || {}, s = st[p.id], l = pos(d.start || ymd()), r = pos(d.end || d.start || ymd()), w = d.wStart && d.wEnd ? `<span class="gt-wty" style="left:${pos(d.wStart) * W}%;width:${(pos(d.wEnd) - pos(d.wStart)) * W}%" title="Bảo hành ${fmtD(d.wStart)} → ${fmtD(d.wEnd)}"></span>` : '';
      return `<div class="gt-r" data-open="${esc(p.id)}" tabindex="0"><div class="lab"><span class="code2">${esc(p.code)}</span><span title="${esc(p.name)}">${esc(p.name)}</span></div><div class="gt-track"><span class="gt-today" style="left:${(pos(ymd()) + .5) * W}%"></span>${w}<div class="gt-bar pb ${s.st}" style="left:${l * W}%;width:${Math.max(.6, (r - l) * W)}%" title="${esc(p.name)}: ${fmtD(d.start)} → ${fmtD(d.end)} · ${s.pct}% (KH ${s.plan}%)"><i style="width:${s.pct}%"></i></div></div></div>`; }).join('')}
  </div></div>`;
}

/* ---------- Tạo / sửa công trình ---------- */
function nextProjCode() { const y = new Date().getFullYear(), n = Object.values(S.projects || {}).filter(p => (p.code || '').startsWith(`ACT-${y}-`)).map(p => +p.code.slice(9) || 0); return `ACT-${y}-${pad3((n.length ? Math.max(...n) : 0) + 1)}`; }
const pad3 = n => String(n).padStart(3, '0');
/** Cấp mã công trình bằng transaction trên meta/counters → 2 người tạo cùng lúc không bị trùng mã */
async function allocProjCode() {
  const y = new Date().getFullYear(), ref = doc(db, 'meta', 'counters'); let code;
  await runTransaction(db, async tx => { const sn = await tx.get(ref), c = sn.exists() ? sn.data() : {}, used = Object.values(S.projects || {}).filter(p => (p.code || '').startsWith(`ACT-${y}-`)).map(p => +p.code.slice(9) || 0);
    const n = Math.max(+(c['proj' + y] || 0), ...used, 0) + 1; code = `ACT-${y}-${pad3(n)}`; if (sn.exists()) tx.update(ref, { ['proj' + y]: n }); else tx.set(ref, { ['proj' + y]: n }); });
  return code;
}
function vPrjForm(a) {
  const p0 = S.param ? getP(S.param) : null; if (S.param && (!p0 || !canEditP(p0))) { a.innerHTML = `<div class="card empty"><b>Không tìm thấy công trình hoặc bạn không có quyền sửa.</b></div>`; return; }
  const p = p0 ? clone(p0) : { code: nextProjCode(), status: 'plan', services: [], team: {}, dates: { recv: ymd() } };
  const fin = p0 ? cap('fin.contract.edit', p0) : capAll('fin.contract.edit'), us = activeUsers();
  p.contracts = fin && p0 ? clone(contracts(p0)) : [];
  const teamRO = p0 ? !canTeamP(p0) : !cap('proj.create');
  const uSel = (k, multi) => multi ? `<div class="msel" data-team="${k}">${us.map(u => `<label class="mchip ${[].concat(p.team[k] || []).includes(u.uid) ? 'on' : ''}"><input type="checkbox" value="${esc(u.uid)}" ${[].concat(p.team[k] || []).includes(u.uid) ? 'checked' : ''}>${avatar(u.uid, u.name, 'xs')}${esc(u.name)}</label>`).join('')}</div>` : `<select class="in" data-team="${k}"><option value="">— Chọn —</option>${us.map(u => `<option value="${esc(u.uid)}" ${p.team[k] === u.uid ? 'selected' : ''}>${esc(u.name)}${u.position ? ' – ' + esc(u.position) : u.unit ? ' – ' + esc(u.unit) : ''}</option>`).join('')}</select>`;
  const inp = (k, l, o = {}) => `<div class="fg ${o.full ? 'full' : ''}"><label class="f" for="p_${k}">${l}${o.req ? ' <span class="req">*</span>' : ''}</label>${o.ta ? `<textarea class="in" id="p_${k}" data-k="${k}">${esc(p[k] || '')}</textarea>` : `<input class="in" id="p_${k}" data-k="${k}" value="${esc(p[k] || '')}" ${o.ph ? `placeholder="${o.ph}"` : ''} ${o.list ? `list="${o.list}"` : ''}>`}${o.req ? `<div class="ferr" id="e_${k}"></div>` : ''}</div>`;
  const dt = (k, l) => `<div class="fg"><label class="f" for="d_${k}">${l}</label><input class="in" type="date" id="d_${k}" data-d="${k}" value="${esc((p.dates || {})[k] || '')}"></div>`;
  const clients = [...new Set(Object.values(S.projects || {}).flatMap(x => [x.client, x.owner]).filter(Boolean))];
  a.innerHTML = `<div class="ph"><div><h1>${p0 ? 'Sửa công trình' : 'Tạo công trình'}</h1><div class="sub">${esc(p.code)} · Thông tin nhập một lần, tự kế thừa sang công việc, đơn từ, kho và chat</div></div></div>
    <datalist id="dlCli">${clients.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
    <form id="pForm" class="pform" novalidate>
      <div class="card"><div class="ch"><h3>1. Thông tin chung</h3><span class="hint">Mã công trình ${p0 ? '' : 'dự kiến'}: <b>${esc(p.code)}</b>${p0 ? '' : ' (cấp chính thức khi lưu, không trùng)'}</span></div><div class="cbody g2f">
        ${inp('name', 'Tên công trình', { req: 1, full: 1, ph: 'VD: Nhà xưởng Amata – lô C4' })}${inp('address', 'Địa chỉ', { full: 1 })}${inp('kcn', 'Khu công nghiệp')}${inp('area', 'Khu vực (tỉnh / thành)', { ph: 'VD: Đồng Nai' })}
        ${inp('owner', 'Chủ đầu tư', { list: 'dlCli' })}${inp('client', 'Khách hàng ký hợp đồng', { list: 'dlCli', ph: 'Có thể là tổng thầu' })}
        <div class="fg full hint" style="margin-top:-6px">Chủ đầu tư và khách hàng ký hợp đồng có thể khác nhau khi ARCOTEK làm việc qua tổng thầu / nhà thầu khác.</div>
        ${inp('contact', 'Người liên hệ')}${inp('phone', 'Số điện thoại')}${inp('email', 'Email')}
        <div class="fg"><label class="f">Trạng thái</label><select class="in" id="p_status">${projectStatusInfo(p.status).known || p.status === undefined ? '' : `<option value="${esc(p.status)}" selected>${esc(pstL(p))} – giữ nguyên</option>`}${Object.entries(PST).map(([k, v]) => `<option value="${k}" ${p.status === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></div>
        ${inp('note', 'Ghi chú', { ta: 1, full: 1 })}</div></div>
      <div class="card"><div class="ch"><h3>2. Loại dịch vụ</h3><span class="hint">Chọn được nhiều loại</span></div><div class="cbody"><div class="msel" id="pSvc">${Object.entries(SVC).map(([k, v]) => `<label class="mchip ${(p.services || []).includes(k) ? 'on' : ''}"><input type="checkbox" value="${k}" ${(p.services || []).includes(k) ? 'checked' : ''}>${esc(v)}</label>`).join('')}</div></div></div>
      <div class="card ${teamRO ? 'ro2' : ''}"><div class="ch"><h3>3. Nhân sự</h3><span class="hint">${teamRO ? ic('lock', 12) + ' Chỉ BGĐ hoặc PM của công trình được thay đổi nhân sự' : 'Lấy từ danh sách tài khoản – không nhập lại'}</span></div><div class="cbody g2f" ${teamRO ? 'inert' : ''}>
        ${TEAM.map(([k, l, one]) => `<div class="fg ${one ? '' : 'full'}"><label class="f">${l}</label>${uSel(k, !one)}</div>`).join('')}</div></div>
      <div class="card"><div class="ch"><h3>4. Thời gian</h3></div><div class="cbody g3f">${dt('recv', 'Ngày tiếp nhận')}${dt('start', 'Ngày bắt đầu')}${dt('end', 'Ngày hoàn thành dự kiến')}${dt('actualEnd', 'Ngày hoàn thành thực tế')}${dt('wStart', 'Bắt đầu bảo hành')}${dt('wEnd', 'Kết thúc bảo hành')}</div></div>
      ${fin ? `<div class="card"><div class="ch"><h3>${ic('lock', 15)} 5. Hợp đồng & thanh toán</h3><span class="hint">Chỉ người có quyền tài chính mới thấy · không bắt buộc</span></div><div class="cbody" id="pCon"></div></div>` : ''}
    </form>
    <div class="actbar"><span class="st">${ic('info', 16)}${p0 ? 'Đang sửa ' + esc(p.code) : 'Công trình mới'}</span><a class="btn ghost" href="${p0 ? '#ct-' + esc(p0.id) : '#cong-trinh'}">Hủy</a><button class="btn" type="button" id="pSave">${ic('save', 16)}${p0 ? 'Lưu thay đổi' : 'Tạo công trình'}</button></div>`;
  $$('.msel input', a).forEach(x => x.onchange = () => x.closest('.mchip').classList.toggle('on', x.checked));
  const drawCon = () => {
    const box = $('#pCon'); if (!box) return;
    box.innerHTML = (p.contracts || []).map((c, i) => `<div class="con" data-ci="${i}"><div class="g4f">
        <div class="fg"><label class="f">Loại</label><select class="in" data-c="kind"><option ${c.kind !== 'Phụ lục' ? 'selected' : ''}>Hợp đồng</option><option ${c.kind === 'Phụ lục' ? 'selected' : ''}>Phụ lục</option></select></div>
        <div class="fg"><label class="f">Số hợp đồng / phụ lục</label><input class="in" data-c="no" value="${esc(c.no || '')}"></div><div class="fg"><label class="f">Ngày ký</label><input class="in" type="date" data-c="date" value="${esc(c.date || '')}"></div>
        <div class="fg"><label class="f">Giá trị trước thuế (đ)</label><input class="in num" data-c="preTax" inputmode="numeric" value="${c.preTax ? (+c.preTax).toLocaleString('vi-VN') : ''}"></div>
        <div class="fg"><label class="f">Thuế GTGT (%)</label><input class="in num" data-c="vat" inputmode="numeric" value="${c.vat ?? 8}"></div><div class="fg"><label class="f">Tổng giá trị</label><div class="calcv" data-tot>${fmtMoney(c.total || 0)}</div></div>
        <div class="fg"><label class="f">Đã thu</label><div class="calcv">${fmtMoney((c.pays || []).reduce((s, y) => s + (y.paid ? +y.amount || 0 : 0), 0))}</div></div><div class="fg"><label class="f">&nbsp;</label><button type="button" class="btn dghost sm" data-del>${ic('trash-2', 15)}Xóa</button></div></div>
      <div class="pays"><div class="hint" style="margin-bottom:6px">Các đợt thanh toán</div>${(c.pays || []).map((y, j) => `<div class="pay" data-pj="${j}"><input class="in sm" data-y="name" value="${esc(y.name || '')}" placeholder="Tên đợt"><input class="in sm num" data-y="pct" value="${y.pct || ''}" placeholder="%" style="width:70px"><span class="calcv sm">${fmtMoney(y.amount || 0)}</span><input class="in sm" type="date" data-y="due" value="${esc(y.due || '')}"><label class="chk sm"><input type="checkbox" data-y="paid" ${y.paid ? 'checked' : ''}> Đã thu</label><button type="button" class="ib sm" data-ydel aria-label="Xóa đợt">${ic('x', 14)}</button></div>`).join('')}<button type="button" class="btn ghost sm" data-yadd>${ic('plus', 14)}Thêm đợt</button></div></div>`).join('')
      + `<button type="button" class="btn ghost sm" id="cAdd">${ic('plus', 15)}Thêm hợp đồng / phụ lục</button>`;
    const calc = c => { c.total = Math.round((+c.preTax || 0) * (1 + (+c.vat || 0) / 100)); (c.pays || []).forEach(y => y.amount = Math.round(c.total * (+y.pct || 0) / 100)); };
    $$('.con', box).forEach(el => { const c = p.contracts[+el.dataset.ci];
      $$('[data-c]', el).forEach(x => x.onchange = () => { const k = x.dataset.c; c[k] = k === 'preTax' ? parseMoney(x.value) : k === 'vat' ? +x.value || 0 : x.value; calc(c); drawCon(); });
      $$('[data-y]', el).forEach(x => x.onchange = () => { const y = c.pays[+x.closest('.pay').dataset.pj], k = x.dataset.y; y[k] = k === 'paid' ? x.checked : k === 'pct' ? +x.value || 0 : x.value; if (k === 'paid') y.paidAt = x.checked ? ymd() : ''; calc(c); drawCon(); });
      el.querySelector('[data-del]').onclick = () => { p.contracts.splice(+el.dataset.ci, 1); drawCon(); };
      el.querySelector('[data-yadd]').onclick = () => { (c.pays = c.pays || []).push({ name: 'Đợt ' + (c.pays.length + 1), pct: 0, amount: 0 }); drawCon(); };
      $$('[data-ydel]', el).forEach(x => x.onclick = () => { c.pays.splice(+x.closest('.pay').dataset.pj, 1); calc(c); drawCon(); }); });
    $('#cAdd').onclick = () => { (p.contracts = p.contracts || []).push({ kind: p.contracts.length ? 'Phụ lục' : 'Hợp đồng', vat: 8, pays: [] }); drawCon(); };
  };
  drawCon();
  let busy = false;
  $('#pSave').onclick = async () => {
    if (busy) return;
    $$('[data-k]', a).forEach(x => p[x.dataset.k] = x.value.trim());
    p.status = $('#p_status').value; p.services = $$('#pSvc input:checked').map(x => x.value);
    p.dates = p.dates || {}; $$('[data-d]', a).forEach(x => { if (x.value) p.dates[x.dataset.d] = x.value; else delete p.dates[x.dataset.d]; });
    TEAM.forEach(([k, , one]) => { const el = a.querySelector(`[data-team="${k}"]`); p.team[k] = one ? el.value : $$('input:checked', el).map(x => x.value); });
    if (!p.name) { $('#e_name').innerHTML = ic('circle-alert', 14) + 'Nhập tên công trình.'; $('#p_name').classList.add('err'); $('#p_name').focus(); return; }
    if (p.dates.start && p.dates.end && p.dates.end < p.dates.start) { toast('Ngày hoàn thành dự kiến phải sau ngày bắt đầu.'); return; }
    p.memberUids = [...new Set([...teamUids(p), ...((p0 && p0.extraUids) || [])])]; p.updatedAt = Date.now(); p.updatedBy = S.me.uid;
    const id = p0 ? p0.id : rid(12); if (!p0) { p.createdAt = Date.now(); p.createdBy = S.me.uid; }
    if (teamRO && p0) { p.team = clone(p0.team || {}); p.memberUids = [...(p0.memberUids || [])]; }
    const con = p.contracts; delete p.contracts; delete p.id; busy = true; $('#pSave').disabled = true;
    try {
      if (!p0) { p.code = await allocProjCode(); if (!PFULL() && !p.memberUids.includes(S.me.uid)) { p.memberUids.push(S.me.uid); p.extraUids = [...(p.extraUids || []), S.me.uid]; } }
      await setDoc(doc(db, 'projects', id), p);
      // GĐ 2.3.4.1: công trình đã đóng không nằm trong listener (chế độ tiết kiệm) → cập nhật bộ nhớ đệm tại chỗ để giao diện hiển thị ngay dữ liệu vừa lưu
      if (S.prjOpenOnly && ['done', 'cancel'].includes(p.status)) { (S.prjClosed || (S.prjClosed = {}))[id] = { ...(p0 || {}), ...p, id }; S.projects[id] = S.prjClosed[id]; } else if (S.prjClosed) delete S.prjClosed[id];
      if (fin) await setDoc(doc(db, 'project_fin', id), { contracts: con, updatedAt: Date.now(), updatedBy: S.me.uid });
      if (p0 && p0.name !== p.name && S.chats['prj_' + id]) await updateDoc(doc(db, 'chats', 'prj_' + id), { name: p.code + ' · ' + p.name }).catch(() => {});
      toast(p0 ? 'Đã lưu công trình.' : `Đã tạo công trình ${p.code}`); go('ct-' + id); }
    catch (err) { busy = false; $('#pSave').disabled = false; toast(errMsg(err)); }
  };
}
/* ---------- Chi tiết công trình ---------- */
const PTABS = [['ov', 'Tổng quan', 'layout-dashboard'], ['tasks', 'Công việc', 'list-checks'], ['gantt', 'Tiến độ', 'chart-gantt'], ['mat', 'Vật tư', 'package'], ['fin', 'Dự toán & chi phí', 'wallet', 1], ['docs', 'Hồ sơ & tài liệu', 'folder-open'], ['chat', 'Trao đổi', 'message-square'], ['wty', 'Bảo hành & bảo trì', 'shield-check']];
function vPrjD(a) {
  const p = getP(S.param);
  if (!p || !canSeeP(p)) { a.innerHTML = `<div class="card empty">${ic('building-2', 28)}<b>Không tìm thấy công trình hoặc bạn không có quyền xem.</b><a class="btn ghost sm" href="#cong-trinh" style="margin-top:8px">Danh sách công trình</a></div>`; return; }
  const s = projStats(p), tabs = PTABS.filter(t => !t[3] || finTab(p));
  S.pdtab = tabs.some(t => t[0] === S.pdtab) ? S.pdtab : 'ov';
  const lead = (p.team || {}).lead || (p.team || {}).pm, team = teamUids(p);
  a.innerHTML = `${pstWarn(p)}<div class="card phd"><div class="phd1"><span class="tci big">${ic('building-2', 24)}</span><div class="phm"><div class="r"><span class="code2">${esc(p.code)}</span><span class="b2 ${pstC(p)}">${pstL(p)}</span>${pRisk(s)}</div><h1>${esc(p.name)}</h1>
      <div class="mut sm">${esc(p.client || '')}${p.address ? ' · ' + esc(p.address) : ''}</div></div>
      <div class="phact">${cap('task.assign', p) ? `<button class="btn" type="button" id="pNewTask">${ic('plus', 16)}Giao việc</button>` : ''}<button class="btn ghost" type="button" id="pChat">${ic('message-square', 16)}Nhắn tin</button>${canEditP(p) ? `<a class="btn ghost" href="#sua-ct-${esc(p.id)}">${ic('pencil', 16)}Chỉnh sửa</a>` : ''}</div></div>
    <div class="phd2"><div><span class="mut">Tiến độ tổng thể</span>${progH({ pct: s.pct, st: p.status === 'done' ? 'done' : 'doing', left: s.st === 'overdue' ? -1 : s.st === 'risk' ? 1 : 9 })}<small class="mut">Kế hoạch ${s.plan}% · ${p.method === 'equal' ? 'bình quân' : 'theo trọng số khối lượng'}</small></div>
      <div><span class="mut">Phụ trách</span>${lead ? person(lead, uname(lead)) : '—'}</div><div><span class="mut">Nhân sự (${team.length})</span>${avGroup(team, 6)}</div>
      <div><span class="mut">Thời gian</span><b>${fmtD((p.dates || {}).start)} → ${fmtD((p.dates || {}).end)}</b>${s.left !== null && ['active', 'plan'].includes(p.status) ? `<small class="${s.left < 0 ? 'c-late' : s.left <= 14 ? 'c-soon' : 'mut'}">${s.left < 0 ? 'Trễ ' + -s.left + ' ngày' : 'Còn ' + s.left + ' ngày'}</small>` : ''}</div>
      <div><span class="mut">Công việc</span><b>${s.done}/${s.total} xong</b>${s.late ? `<small class="c-late">${s.late} quá hạn</small>` : ''}</div></div>
    <div class="tabs2 ptabs">${tabs.map(([k, l, icn]) => `<button type="button" data-t="${k}" class="${S.pdtab === k ? 'on' : ''}">${ic(icn, 15)}${l}</button>`).join('')}</div></div>
  <div id="ptb"></div>`;
  $$('.ptabs button', a).forEach(b => b.onclick = () => { S.pdtab = b.dataset.t; vPrjD(a); });
  $('#pNewTask') && ($('#pNewTask').onclick = () => { S.newProj = p.id; go('giao-viec'); });
  $('#pChat').onclick = () => openProjChat(p);
  ({ ov: pOv, tasks: pTasks, gantt: pGantt, mat: pMat, fin: pFin, docs: pDocs, chat: pChatTab, wty: pWty })[S.pdtab]($('#ptb'), p, s);
}
async function openProjChat(p) {
  const id = 'prj_' + p.id;
  if (!S.chats[id]) { try { await setDoc(doc(db, 'chats', id), { type: 'group', name: p.code + ' · ' + p.name, projectId: p.id, memberUids: [...new Set([...teamUids(p), S.me.uid])], createdBy: S.me.uid, createdAt: Date.now(), lastAt: 0 }); } catch (err) { toast(errMsg(err)); return; } }
  go('chat-' + id);
}
const kv = (k, v) => v ? `<div class="kv"><span>${k}</span><b>${v}</b></div>` : '';
function pOv(box, p, s) {
  const fin = finTab(p), forms = projForms(p.id), pend = forms.filter(t => fstat(t).k === 'wait');
  const pri = s.ts.filter(x => !x.a.done && (x.a.dl !== 'ok' || x.a.pr !== 'normal')).sort((a, b) => ({ late: 0, soon: 1, ok: 2 })[a.a.dl] - ({ late: 0, soon: 1, ok: 2 })[b.a.dl]).slice(0, 6);
  const LT = { report: 'báo cáo tiến độ', done: 'hoàn thành bước', return: 'trả lại bước', create: 'giao việc', edit: 'chỉnh sửa' }, LF = { create: 'gửi', done: 'duyệt bước', return: 'từ chối' };
  const acts = [...s.ts.flatMap(x => (x.t.log || []).map(l => ({ l, t: x.t }))), ...forms.flatMap(t => (t.log || []).map(l => ({ l, t })))].sort((a, b) => b.l.t - a.l.t).slice(0, 6);
  const ct = contractTotal(p), paid = paidTotal(p);
  box.innerHTML = `<div class="drow r6535"><div class="dgrid">
      <div class="kpis k4 sm2">${[['Tổng công việc', s.total, 'layers', 'all'], ['Hoàn thành', s.done, 'circle-check-big', 'done'], ['Quá hạn', s.late, 'triangle-alert', 'late'], ['Đơn chờ duyệt', pend.length, 'file-pen-line', 'soon']].map(([l, n, icn, k]) => `<div class="kpi k-${k} nb"><span class="ki">${ic(icn, 18)}</span><b>${n}</b><span>${l}</span></div>`).join('')}</div>
      <div class="card"><div class="ch"><h3>Công việc cần ưu tiên</h3><button class="btn ghost sm" type="button" data-go="tasks">Tất cả công việc</button></div>${pri.length ? `<ul class="tlist">${pri.map(x => `<li data-open="${esc(x.t.id)}" tabindex="0"><span class="code2">${esc(x.t.code)}</span><span class="t">${prBi(x.t.priority)}${esc(x.t.title)}</span>${avatar(x.t.assigneeUid, uname(x.t.assigneeUid, x.t.assigneeName), 'xs')}<span class="st2">${x.a.i.cur ? esc(x.a.i.cur.name) : ''}</span><span class="r">${x.a.dl === 'late' ? `<span class="c-late">Trễ ${-x.a.i.left} ngày</span>` : x.a.dl === 'soon' ? `<span class="c-soon">Còn ${x.a.i.left} ngày</span>` : 'Hạn ' + fmtDs(x.t.due)}</span></li>`).join('')}</ul>` : `<div class="empty sm">${ic('circle-check-big', 22)}<b>Không có việc cần ưu tiên</b></div>`}</div>
      <div class="card"><div class="ch"><h3>Hoạt động gần đây</h3></div><ul class="act2">${acts.map(({ l, t }) => `<li ${isForm(t) ? `data-href="#hs-${esc(t.id)}"` : `data-open="${esc(t.id)}"`} tabindex="0">${avatar(l.byUid, l.by, 'xs')}<div><b>${esc(l.by || '')}</b> ${(isForm(t) ? LF[l.type] : 0) || LT[l.type] || 'cập nhật'}${l.step ? ` “${esc(l.step)}”` : ''} · <span class="code2">${esc(t.code)}</span> <span class="mut">${esc(isForm(t) ? (FORMS[t.formType] || {}).name || '' : t.title)}</span></div><time>${relT(l.t)}</time></li>`).join('') || '<div class="empty sm"><b>Chưa có hoạt động</b></div>'}</ul></div>
    </div><div class="dgrid">
      <div class="card"><div class="ch"><h3>Thông tin công trình</h3></div><div class="cbody kvs">${kv('Mã', esc(p.code))}${kv('Địa chỉ', esc(p.address || ''))}${kv('Khu công nghiệp', esc(p.kcn || ''))}${kv('Khu vực', esc(p.area || ''))}${kv('Loại dịch vụ', svcText(p).map(esc).join('<br>'))}${kv('Ngày tiếp nhận', fmtD((p.dates || {}).recv))}${kv('Bảo hành', (p.dates || {}).wStart ? fmtD(p.dates.wStart) + ' → ' + fmtD(p.dates.wEnd) : '')}</div></div>
      <div class="card"><div class="ch"><h3>Khách hàng</h3></div><div class="cbody kvs">${kv('Chủ đầu tư', esc(p.owner || ''))}${kv('Khách hàng ký HĐ', esc(p.client || ''))}${kv('Người liên hệ', esc(p.contact || ''))}${kv('Điện thoại', esc(p.phone || ''))}${kv('Email', esc(p.email || ''))}</div></div>
      ${pend.length ? `<div class="card"><div class="ch"><h3>Đơn từ chờ duyệt</h3><span class="b2 nd b-soon">${pend.length}</span></div><ul class="flist2">${pend.map(t => { const F = FORMS[t.formType] || {}; return `<li><a href="#hs-${esc(t.id)}"><span class="fti">${ic(F.lic || 'file-text', 16)}</span><span class="fb"><b>${esc(F.name || '')}</b><small>${esc(uname(t.assigneeUid, t.assigneeName))} · chờ ${esc(uname((fstat(t).i.cur || {}).ownerUid))}</small></span></a></li>`; }).join('')}</ul></div>` : ''}
      ${fin ? `<div class="card"><div class="ch"><h3>${ic('lock', 14)} Tóm tắt tài chính</h3><button class="btn ghost sm" type="button" data-go="fin">Chi tiết</button></div><div class="cbody kvs">${canF('contract', p) ? kv('Giá trị hợp đồng', ct ? fmtMoney(ct) : '<span class="mut">Chưa có hợp đồng</span>') : ''}${canF('debt', p) && ct ? kv('Đã thu', fmtMoney(paid)) + kv('Còn phải thu', `<span class="c-soon">${fmtMoney(ct - paid)}</span>`) : ''}${canF('estimate', p) ? kv('Dự toán hiện hành', fmtMoney(budCalc(p).cur)) : ''}${canF('actual', p) ? kv('Chi phí thực tế', fmtMoney(budCalc(p).act)) : ''}${canF('estimate', p) && canF('actual', p) && budAlerts(budCalc(p)).length ? `<p class="c-late sm" style="margin:8px 0 0">${ic('triangle-alert', 13)} ${budAlerts(budCalc(p)).length} khoản mục chạm ngưỡng cảnh báo ngân sách</p>` : ''}</div></div>` : ''}
    </div></div>`;
  wireP(box);
}
function wireP(box) {
  $$('[data-open]', box).forEach(x => { x.onclick = () => openTask(x.dataset.open); x.onkeydown = e => { if (e.key === 'Enter') openTask(x.dataset.open); }; });
  $$('[data-href]', box).forEach(x => x.onclick = () => go(x.dataset.href.slice(1)));
  $$('[data-go]', box).forEach(x => x.onclick = () => { S.pdtab = x.dataset.go; render(); });
}
function pTasks(box, p) {
  box.innerHTML = `<div class="card list-card" id="listCard"></div>`;
  drawList($('#listCard'), projTasks(p.id), () => projTasks(p.id));
  const tb = $('#listCard .tb'); if (tb && isMgr()) tb.insertAdjacentHTML('beforeend', `<button class="btn sm" type="button" id="ptNew">${ic('plus', 15)}<span class="hide-m">Giao việc cho công trình</span></button>`);
  $('#ptNew') && ($('#ptNew').onclick = () => { S.newProj = p.id; go('giao-viec'); });
}
/* ---------- Gantt: phụ thuộc, kéo thả, xem trước ảnh hưởng ---------- */
const DEPT = { FS: 'Kết thúc → Bắt đầu (FS)', SS: 'Bắt đầu → Bắt đầu (SS)', FF: 'Kết thúc → Kết thúc (FF)', SF: 'Bắt đầu → Kết thúc (SF)' };
/** ràng buộc của 1 liên kết: [trường của việc sau, ngày sớm nhất] */
function depReq(pred, dep) {
  const lag = +dep.lag || 0;
  switch (dep.type || 'FS') { case 'SS': return ['start', addDays(pred.start, lag)]; case 'FF': return ['due', addDays(pred.due, lag)]; case 'SF': return ['due', addDays(pred.start, lag)]; default: return ['start', addDays(pred.due, 1 + lag)]; }
}
function wouldCycle(succId, predId, T) {
  if (succId === predId) return true;
  const seen = new Set(), st = [predId];
  while (st.length) { const id = st.pop(); if (id === succId) return true; if (seen.has(id)) continue; seen.add(id); ((T[id] || {}).deps || []).forEach(d => st.push(d.id)); }
  return false;
}
function depConflicts(list) {
  const T = Object.fromEntries(list.map(t => [t.id, t])), out = [];
  list.forEach(t => (t.deps || []).forEach(d => { const p = T[d.id]; if (!p || !p.start || !p.due || !t.start || !t.due) return; const [f, min] = depReq(p, d); if (t[f] < min) out.push({ t, p, d, f, min, by: diffDays(t[f], min) }); }));
  return out;
}
/** Lan truyền thay đổi: chỉ đẩy lùi việc sau khi vi phạm ràng buộc; việc đã xong không dời */
function propagate(list, seed) {
  const T = Object.fromEntries(list.map(t => [t.id, t])), ch = new Map([...seed].map(([id, v]) => [id, simDates(T[id], v.start, v.due)])), blocked = [], q = [...seed.keys()];
  const cur = id => ch.get(id) || { start: T[id].start, due: T[id].due };
  let guard = 0;
  while (q.length && guard++ < 2000) {
    const pid = q.shift();
    list.filter(t => (t.deps || []).some(d => d.id === pid)).forEach(t => {
      const d = t.deps.find(x => x.id === pid), c = cur(t.id), [f, min] = depReq(cur(pid), d);
      if (c[f] >= min) return;
      if (info(t).st === 'done') { blocked.push({ t, why: 'Đã hoàn thành – không dời' }); return; }
      const dur = diffDays(c.start, c.due), n = f === 'start' ? { start: min, due: addDays(min, dur) } : { start: addDays(min, -dur), due: min };
      ch.set(t.id, simDates(t, n.start, n.due)); q.push(t.id);
    });
  }
  return { ch, blocked };
}
function setTaskDates(t, start, due) {
  t.start = start; recompute(t);
  const open = (t.steps || []).filter(s => s.status !== 'done'), last = open[open.length - 1] || (t.steps || [])[t.steps.length - 1];
  if (!last) { t.due = due; return; }
  let g = 0;
  while (t.due < due && g++ < 400) { last.days = (+last.days || 0) + 1; recompute(t); }
  while (t.due > due && (+last.days || 0) > 1 && g++ < 800) { last.days = +last.days - 1; recompute(t); if (t.due < due) { last.days = +last.days + 1; recompute(t); break; } }
}
/** Mô phỏng kết quả thật (tính cả ngày làm việc) trước khi ghi */
const simDates = (t, start, due) => { const c = clone(t); setTaskDates(c, start, due); return { start: c.start, due: c.due }; };
function ganttApply(p, list, ch, blocked, title) {
  const T = Object.fromEntries(list.map(t => [t.id, t])), rows = [...ch.entries()], end = (p.dates || {}).end;
  const late = rows.filter(([, v]) => end && v.due > end);
  openModal(`<h3>${title || 'Xem trước ảnh hưởng thay đổi tiến độ'}</h3>
    <p class="hint">Các việc có hạn đã giao cho nhân viên sẽ <b>chỉ thay đổi khi bạn xác nhận</b>. Bỏ chọn việc nào thì việc đó giữ nguyên (khi đó sẽ còn cảnh báo xung đột).</p>
    <div class="tw" style="margin-top:8px"><table class="tbl2 sm0"><thead><tr><th style="width:34px"></th><th>Công việc</th><th style="width:170px">Hiện tại</th><th style="width:170px">Sau thay đổi</th><th class="r" style="width:80px">Lệch</th></tr></thead><tbody>
    ${rows.map(([id, v], i) => { const t = T[id], dd = diffDays(t.due, v.due); return `<tr><td><input type="checkbox" data-ap="${esc(id)}" checked></td><td class="ttl2"><b>${esc(t.title)}</b><small>${esc(uname(t.assigneeUid, t.assigneeName))}${i === 0 ? ' · việc bạn đang điều chỉnh' : ' · việc phụ thuộc'}${t.baseline ? ' · gốc ' + fmtDs(t.baseline.due) : ''}</small></td><td class="num">${fmtDs(t.start)} → ${fmtDs(t.due)}</td><td class="num"><b>${fmtDs(v.start)} → ${fmtDs(v.due)}</b></td><td class="num r ${dd > 0 ? 'c-late' : dd < 0 ? 'c-ok' : ''}">${dd > 0 ? '+' : ''}${dd} ngày</td></tr>`; }).join('')}
    ${blocked.map(b => `<tr class="off"><td></td><td class="ttl2"><b>${esc(b.t.title)}</b><small class="c-late">${esc(b.why)}</small></td><td class="num">${fmtDs(b.t.start)} → ${fmtDs(b.t.due)}</td><td colspan="2" class="mut">Không thay đổi</td></tr>`).join('')}</tbody></table></div>
    ${late.length ? `<p class="c-late sm" style="margin-top:8px">${ic('triangle-alert', 14)} ${late.length} việc sẽ vượt ngày hoàn thành dự kiến của công trình (${fmtD(end)}).</p>` : ''}
    <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>${ic('check', 15)}Xác nhận cập nhật</button></div>`, b => {
    b.querySelector('[data-x]').onclick = () => { closeModal(); render(); };
    b.querySelector('[data-ok]').onclick = async () => {
      const pick = $$('[data-ap]', b).filter(x => x.checked).map(x => x.dataset.ap); if (!pick.length) { closeModal(); render(); return; }
      b.querySelector('[data-ok]').disabled = true;
      try {
        for (const id of pick) { const v = ch.get(id), t0 = T[id];
          await mutateTask(id, t => { const od = t.due; setTaskDates(t, v.start, v.due); t.log = [logEntry('edit', `Điều chỉnh tiến độ trên Gantt: ${fmtDs(t0.start)}→${fmtDs(od)} thành ${fmtDs(t.start)}→${fmtDs(t.due)}`), ...(t.log || [])]; t.updatedAt = Date.now(); }, ['start', 'steps', 'due', 'log', 'updatedAt']); }
        closeModal(); toast(`Đã cập nhật ${pick.length} công việc.`);
      } catch (err) { toast(errMsg(err)); b.querySelector('[data-ok]').disabled = false; }
    };
  });
}
function depDialog(p, t, list) {
  const T = Object.fromEntries(list.map(x => [x.id, x])), deps = clone(t.deps || []);
  const draw = b => {
    const opts = list.filter(x => x.id !== t.id && !deps.some(d => d.id === x.id));
    b.querySelector('#dpBody').innerHTML = `${deps.length ? deps.map((d, i) => `<div class="dprow"><span class="ttl2"><b>${esc((T[d.id] || {}).title || 'Công việc đã xóa / ngoài công trình')}</b><small>${T[d.id] ? fmtDs(T[d.id].start) + ' → ' + fmtDs(T[d.id].due) : ''}</small></span>
        <select class="in sm" data-dt="${i}">${Object.entries(DEPT).map(([k, l]) => `<option value="${k}" ${(d.type || 'FS') === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <label class="lag">Chờ <input class="in sm num" data-dl="${i}" value="${d.lag || 0}" inputmode="numeric"> ngày</label><button class="ib sm" data-dd="${i}" aria-label="Bỏ liên kết">${ic('x', 15)}</button></div>`).join('') : '<div class="hint">Chưa có công việc tiền nhiệm.</div>'}
      <div class="dprow add"><select class="in sm" id="dpNew"><option value="">+ Chọn công việc tiền nhiệm…</option>${opts.map(x => { const cyc = wouldCycle(t.id, x.id, T); return `<option value="${esc(x.id)}" ${cyc ? 'disabled' : ''}>${esc(x.title)}${cyc ? ' (tạo vòng lặp – không cho phép)' : ''}</option>`; }).join('')}</select></div>`;
    $$('[data-dt]', b).forEach(x => x.onchange = () => deps[+x.dataset.dt].type = x.value);
    $$('[data-dl]', b).forEach(x => x.onchange = () => deps[+x.dataset.dl].lag = parseInt(x.value, 10) || 0);
    $$('[data-dd]', b).forEach(x => x.onclick = () => { deps.splice(+x.dataset.dd, 1); draw(b); });
    b.querySelector('#dpNew').onchange = e => { const id = e.target.value; if (!id) return; if (wouldCycle(t.id, id, T)) { toast('Liên kết này tạo vòng lặp phụ thuộc.'); return; } deps.push({ id, type: 'FS', lag: 0 }); draw(b); };
  };
  openModal(`<h3>Liên kết phụ thuộc</h3><div class="sub2">${esc(t.title)}</div><p class="hint">Mặc định <b>FS</b>: việc này bắt đầu sau khi việc tiền nhiệm kết thúc. “Chờ” là số ngày nghỉ giữa hai việc (có thể âm để làm gối đầu).</p>
    <div id="dpBody" class="dpbody"></div><label class="chk" style="margin-top:10px"><input type="checkbox" id="dpMs" ${t.milestone ? 'checked' : ''}> Đánh dấu là <b>mốc quan trọng</b></label>
    <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Lưu</button></div>`, b => {
    draw(b); b.querySelector('[data-x]').onclick = closeModal;
    b.querySelector('[data-ok]').onclick = async () => {
      const ms = b.querySelector('#dpMs').checked;
      try { await mutateTask(t.id, x => { x.deps = deps; x.milestone = ms; x.updatedAt = Date.now(); }, ['deps', 'milestone', 'updatedAt']); closeModal();
        const nl = list.map(x => x.id === t.id ? { ...x, deps } : x), cf = depConflicts(nl).filter(c => c.t.id === t.id);
        if (cf.length) { const c = cf.reduce((a, z) => z.by > a.by ? z : a), dur = diffDays(t.start, t.due), n = c.f === 'start' ? { start: c.min, due: addDays(c.min, dur) } : { start: addDays(c.min, -dur), due: c.min };
          const r = propagate(nl, new Map([[t.id, n]])); setTimeout(() => ganttApply(p, nl, r.ch, r.blocked, 'Liên kết mới làm phát sinh xung đột – đề xuất dời tiến độ'), 50); }
        else toast('Đã lưu liên kết.');
      } catch (err) { toast(errMsg(err)); }
    };
  });
}
function pGantt(box, p, s) {
  S.gscale = S.gscale || 'day'; const px = { day: 30, week: 9, month: 3.2 }[S.gscale], RH = 40, HH = 44;
  const list = s.ts.map(x => x.t).filter(t => t.start && t.due), ts = s.ts.filter(x => x.t.start && x.t.due).sort((a, b) => a.t.start.localeCompare(b.t.start) || a.t.due.localeCompare(b.t.due)), d0 = p.dates || {};
  const edit = cap('task.schedule', p) && !coarse(), idx = Object.fromEntries(ts.map((r, i) => [r.t.id, i])), cf = depConflicts(list), cfSet = new Set(cf.map(c => c.t.id + '<' + c.p.id));
  const all = [d0.start, d0.end, ...ts.flatMap(x => [x.t.start, x.t.due, x.t.baseline && x.t.baseline.start, x.t.baseline && x.t.baseline.due]), ymd()].filter(Boolean).sort();
  const from = addDays(all[0], -3), to = addDays(all[all.length - 1], 7), n = diffDays(from, to), Wt = n * px, H = HH + ts.length * RH;
  const x = d => diffDays(from, d) * px, xe = d => x(addDays(d, 1));
  let hdr = ''; if (S.gscale === 'day') for (let k = 0; k < n; k++) { const d = addDays(from, k), w = parseD(d).getDay(); hdr += `<span style="left:${k * px}px;width:${px}px" class="${w === 0 || w === 6 ? 'we' : ''} ${d === ymd() ? 'td' : ''} ${holidayName(d) ? 'hol' : ''}">${d.slice(8)}<br><small>${['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][w]}</small></span>`; }
  else if (S.gscale === 'week') { let d = from; while (parseD(d).getDay() !== 1) d = addDays(d, 1); for (; d < to; d = addDays(d, 7)) hdr += `<span style="left:${x(d)}px;width:${7 * px}px">${fmtDs(d)}</span>`; }
  else { let d = from.slice(0, 8) + '01'; while (d < to) { const t = parseD(d); t.setMonth(t.getMonth() + 1); const nx = ymd(t); hdr += `<span style="left:${Math.max(0, x(d))}px;width:${diffDays(d, nx) * px}px">${d.slice(5, 7)}/${d.slice(0, 4)}</span>`; d = nx; } }
  const ms = [[d0.start, 'Khởi công'], [d0.end, 'Hoàn thành dự kiến'], [d0.wStart, 'Bắt đầu bảo hành'], ...(canF('contract', p) ? contracts(p).flatMap(c => (c.pays || []).filter(y => y.due).map(y => [y.due, 'Thanh toán: ' + y.name])) : [])].filter(m => m[0] && m[0] >= from && m[0] <= to);
  const slip = ts.filter(r => r.t.baseline && r.t.due > r.t.baseline.due), slipD = slip.reduce((a, r) => a + diffDays(r.t.baseline.due, r.t.due), 0);
  const yc = i => HH + i * RH + RH / 2;
  const arrows = ts.flatMap((r, si) => (r.t.deps || []).filter(d => idx[d.id] !== undefined).map(d => {
    const pi = idx[d.id], P = ts[pi].t, ty = d.type || 'FS', x1 = ty === 'FS' || ty === 'FF' ? xe(P.due) : x(P.start), x2 = ty === 'FS' || ty === 'SS' ? x(r.t.start) : xe(r.t.due), y1 = yc(pi), y2 = yc(si), bad = cfSet.has(r.t.id + '<' + d.id);
    const path = x2 - 10 >= x1 + 8 ? `M${x1} ${y1} H${x1 + 8} V${y2} H${x2 - 2}` : `M${x1} ${y1} H${x1 + 8} V${y1 + (y2 > y1 ? RH / 2 : -RH / 2)} H${x2 - 12} V${y2} H${x2 - 2}`;
    return `<path d="${path}" class="${bad ? 'bad' : ''}" marker-end="url(#${bad ? 'arB' : 'arG'})"><title>${esc(P.title)} → ${esc(r.t.title)} · ${DEPT[ty]}${d.lag ? ' · chờ ' + d.lag + ' ngày' : ''}</title></path>`;
  })).join('');
  box.innerHTML = `<div class="card"><div class="ch"><h3>Tiến độ công trình</h3><span class="sp"></span>
      <div class="seg" id="gs">${[['day', 'Ngày'], ['week', 'Tuần'], ['month', 'Tháng']].map(([k, l]) => `<button type="button" data-g="${k}" class="${S.gscale === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${canEditP(p) ? `<select class="in sm" id="gm" aria-label="Phương pháp tính" style="width:auto;min-width:240px"><option value="weight" ${p.method !== 'equal' ? 'selected' : ''}>Tính theo trọng số khối lượng</option><option value="equal" ${p.method === 'equal' ? 'selected' : ''}>Tính bình quân</option></select>` : ''}</div>
    <div class="pg-sum"><div><b>${s.pct}%</b><span>Thực tế</span></div><div><b>${s.plan}%</b><span>Kế hoạch đến hôm nay</span></div><div><b class="${s.gap >= 15 ? 'c-late' : s.gap > 0 ? 'c-soon' : 'c-ok'}">${s.gap > 0 ? 'Chậm ' + s.gap + '%' : s.gap < 0 ? 'Vượt ' + -s.gap + '%' : 'Đúng kế hoạch'}</b><span>Chênh lệch</span></div>
      <div><b class="${slip.length ? 'c-soon' : 'c-ok'}">${slip.length ? slip.length + ' việc' : 'Không'}</b><span>Trễ so với kế hoạch gốc${slip.length ? ` (tổng ${slipD} ngày)` : ''}</span></div><div><b class="${cf.length ? 'c-late' : 'c-ok'}">${cf.length || 'Không'}</b><span>Xung đột phụ thuộc</span></div></div>
    ${cf.length ? `<div class="alert2 bad in">${ic('triangle-alert', 16)}<div><b>Xung đột tiến độ</b><ul>${cf.slice(0, 6).map(c => `<li><b>${esc(c.t.title)}</b> phải ${c.f === 'start' ? 'bắt đầu' : 'kết thúc'} từ ${fmtD(c.min)} (sau “${esc(c.p.title)}”, ${c.d.type || 'FS'}${c.d.lag ? ', chờ ' + c.d.lag + ' ngày' : ''}) nhưng đang là ${fmtD(c.t[c.f])} – sớm ${c.by} ngày.${edit ? ` <a href="#" data-fix="${esc(c.t.id)}">Xem đề xuất dời</a>` : ''}</li>`).join('')}</ul></div></div>` : ''}
    ${ts.length ? `<div class="pgt"><div class="pgt-l"><div class="pgt-hd">Công việc</div>${ts.map(r => `<div class="pgt-row" data-open="${esc(r.t.id)}" tabindex="0">${avatar(r.t.assigneeUid, uname(r.t.assigneeUid, r.t.assigneeName), 'xs')}<span title="${esc(r.t.title)}">${r.t.milestone ? ic('flag', 13, 'c-soon') + ' ' : ''}${esc(r.t.title.replace(' – ' + p.name, ''))}</span>${(r.t.deps || []).length ? `<small class="dpn" title="${(r.t.deps || []).length} việc tiền nhiệm">${ic('link', 12)}${r.t.deps.length}</small>` : ''}${edit ? `<button class="ib xs" data-dep="${esc(r.t.id)}" aria-label="Liên kết phụ thuộc" title="Liên kết phụ thuộc / mốc">${ic('link', 14)}</button>` : ''}</div>`).join('')}</div>
      <div class="pgt-r"><div class="pgt-c" style="width:${Wt}px;height:${H}px"><div class="pgt-hd sc ${S.gscale}">${hdr}</div>
        <span class="gt-today" style="left:${x(ymd()) + px / 2}px"></span>${ms.map(m => `<span class="pms" style="left:${x(m[0]) + px / 2}px" data-tip="${esc(m[1])}: ${fmtD(m[0])}"></span>`).join('')}
        ${ts.map((r, i) => { const l = x(r.t.start), w = Math.max(px, xe(r.t.due) - l), bl = r.t.baseline; const done = r.a.done, ca = done && r.t.completedAt ? ymd(new Date(r.t.completedAt)) : null;
          return `<div class="pgt-row" style="top:${HH + i * RH}px">${bl ? `<i class="pbl" style="left:${x(bl.start)}px;width:${Math.max(px, xe(bl.due) - x(bl.start))}px" data-tip="Kế hoạch gốc: ${fmtD(bl.start)} → ${fmtD(bl.due)}"></i>` : ''}
            <div class="pbar ${done ? 'done' : r.a.dl} ${edit && !done ? 'dr' : ''}" data-id="${esc(r.t.id)}" style="left:${l}px;width:${w}px" data-tip="${esc(r.t.title)} · ${fmtD(r.t.start)} → ${fmtD(r.t.due)} · thực tế ${r.a.i.pct}% / kế hoạch ${done ? 100 : r.plan}%${bl && bl.due !== r.t.due ? ' · gốc ' + fmtD(bl.due) : ''}${edit && !done ? ' · kéo để dời, kéo mép phải để đổi hạn' : ''}"><i style="width:${r.a.i.pct}%"></i><em style="left:${done ? 100 : r.plan}%"></em>${edit && !done ? '<b class="rh"></b>' : ''}</div>
            ${r.t.milestone ? `<span class="tms" style="left:${xe(r.t.due) - 6}px" data-tip="Mốc: ${esc(r.t.title)} – ${fmtD(r.t.due)}"></span>` : ''}${ca && ca > r.t.due ? `<span class="pca" style="left:${xe(ca) - 2}px" data-tip="Hoàn thành thực tế ${fmtD(ca)} (trễ ${diffDays(r.t.due, ca)} ngày)"></span>` : ''}</div>`; }).join('')}
        <svg class="pdeps" width="${Wt}" height="${H}"><defs><marker id="arG" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="#64748B"/></marker><marker id="arB" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="#DC2626"/></marker></defs>${arrows}</svg></div></div></div>
      <div class="gleg"><span><i class="lg-bar"></i>Kế hoạch hiện hành</span><span><i class="lg-fill"></i>Tiến độ thực tế</span><span><i class="lg-bl"></i>Kế hoạch gốc</span><span><i class="lg-em"></i>Kế hoạch đến hôm nay</span><span><i class="lg-ms"></i>Mốc</span><span><i class="lg-ar"></i>Phụ thuộc</span><span><i class="lg-td"></i>Hôm nay</span>${edit ? '<span class="mut">Kéo thanh để dời · kéo mép phải để đổi hạn · luôn xem trước ảnh hưởng trước khi lưu</span>' : coarse() && cap('task.schedule', p) ? '<span class="mut">Điều chỉnh bằng kéo thả dùng trên máy tính</span>' : ''}</div>` : `<div class="empty sm"><b>Công trình chưa có công việc có ngày bắt đầu / hạn</b></div>`}</div>`;
  $$('#gs button', box).forEach(b => b.onclick = () => { S.gscale = b.dataset.g; render(); });
  $('#gm') && ($('#gm').onchange = async e => { try { await updateDoc(doc(db, 'projects', p.id), { method: e.target.value }); } catch (err) { toast(errMsg(err)); } });
  $$('.pgt-l [data-open]', box).forEach(el => { el.onclick = e => { if (e.target.closest('[data-dep]')) return; openTask(el.dataset.open); }; });
  $$('[data-dep]', box).forEach(b => b.onclick = e => { e.stopPropagation(); depDialog(p, list.find(t => t.id === b.dataset.dep), list); });
  $$('[data-fix]', box).forEach(a2 => a2.onclick = e => { e.preventDefault(); const c = cf.filter(z => z.t.id === a2.dataset.fix).reduce((a, z) => z.by > a.by ? z : a), dur = diffDays(c.t.start, c.t.due), nn = c.f === 'start' ? { start: c.min, due: addDays(c.min, dur) } : { start: addDays(c.min, -dur), due: c.min }; const r = propagate(list, new Map([[c.t.id, nn]])); ganttApply(p, list, r.ch, r.blocked, 'Đề xuất dời tiến độ để hết xung đột'); });
  if (edit) $$('.pbar.dr', box).forEach(bar => bar.onpointerdown = e => {
    if (e.button !== 0) return; e.preventDefault(); tip.hide && tip.hide();
    const t = list.find(z => z.id === bar.dataset.id), mode = e.target.classList.contains('rh') ? 'resize' : 'move', x0 = e.clientX, l0 = bar.offsetLeft, w0 = bar.offsetWidth; let dd = 0;
    bar.setPointerCapture(e.pointerId); bar.classList.add('drag');
    const lab = document.createElement('span'); lab.className = 'drlab'; bar.appendChild(lab);
    bar.onpointermove = ev => { dd = Math.round((ev.clientX - x0) / px); if (mode === 'move') bar.style.left = l0 + dd * px + 'px'; else bar.style.width = Math.max(px, w0 + dd * px) + 'px';
      const ns = mode === 'move' ? addDays(t.start, dd) : t.start, nd = mode === 'move' ? addDays(t.due, dd) : (addDays(t.due, dd) < t.start ? t.start : addDays(t.due, dd)); lab.textContent = `${fmtDs(ns)} → ${fmtDs(nd)}${dd ? ` (${dd > 0 ? '+' : ''}${dd})` : ''}`; };
    bar.onpointerup = () => { bar.onpointermove = bar.onpointerup = null; bar.classList.remove('drag'); lab.remove();
      if (!dd) { bar.style.left = l0 + 'px'; bar.style.width = w0 + 'px'; return; }
      const nv = mode === 'move' ? { start: addDays(t.start, dd), due: addDays(t.due, dd) } : { start: t.start, due: addDays(t.due, dd) < t.start ? t.start : addDays(t.due, dd) };
      const r = propagate(list, new Map([[t.id, nv]])); ganttApply(p, list, r.ch, r.blocked); };
  });
  const rr = $('.pgt-r', box); if (rr) rr.scrollLeft = Math.max(0, x(ymd()) - rr.clientWidth / 2);
}
function matCalc(p) {
  const M = {}, key = (name, spec) => (name || '').trim().toLowerCase() + '|' + (spec || '').trim().toLowerCase();
  const get = (name, spec, unit) => { const k = key(name, spec); return M[k] = M[k] || { name, spec: spec || '', unit: unit || '', est: 0, req: 0, ok: 0, out: 0, ret: 0, price: 0 }; };
  (p.matPlan || []).forEach(b => { const it = findItem(b.name), m = get(b.name, b.spec, b.unit); m.est += +b.qty || 0; m.price = it ? ipr(it.uid) : 0; });
  projForms(p.id).filter(t => ['mua', 'vattu'].includes(t.formType) && !t.rejected && !t.cancelled).forEach(t => (t.form.data.items || []).forEach(r => { const it = findItem(r.ten), m = get(it ? it.name : r.ten, it ? it.spec : r.qc, it ? it.unit : r.dvt); if (t.formType === 'mua') { m.req += +r.sl || 0; if (fstat(t).k === 'ok') m.ok += +r.sl || 0; } }));
  projMoves(p.id).forEach(mv => (mv.items || []).forEach(x => { const it = S.items[x.itemId], m = get(it ? it.name : x.name, it ? it.spec : x.spec, x.unit); if (mv.type === 'out') m.out += +x.qty || 0; if (mv.type === 'in' && mv.ret) m.ret += +x.qty || 0; m.price = m.price || (it ? ipr(it.uid) : 0); }));
  return Object.values(M).map(m => ({ ...m, short: Math.max(0, m.est - (m.out - m.ret)) })).sort((a, b) => b.short - a.short || a.name.localeCompare(b.name, 'vi'));
}
function pMat(box, p) {
  const rows = matCalc(p), fin = anyF('costprice'), sum = k => rows.reduce((s, m) => s + m[k] * (m.price || 0), 0);
  box.innerHTML = `<div class="card list-card"><div class="ch"><h3>Vật tư công trình</h3><span class="hint">Tổng hợp từ dự toán, đề nghị mua, phiếu xuất / hoàn trả kho có gắn công trình</span><span class="sp"></span>
      <a class="btn ghost sm" href="#don-moi-mua" data-pre="1">${ic('shopping-cart', 15)}Đề nghị mua hàng</a><a class="btn ghost sm" href="#don-moi-vattu" data-pre="1">${ic('package-open', 15)}Đề nghị xuất vật tư</a></div>
    ${rows.length ? `<div class="tw"><table class="tbl2" style="min-width:${fin ? 1080 : 900}px"><thead><tr><th>Vật tư / quy cách</th><th style="width:64px">ĐVT</th><th class="r" style="width:86px">Dự toán</th><th class="r" style="width:100px">Đề nghị mua</th><th class="r" style="width:86px">Đã duyệt</th><th class="r" style="width:86px">Đã xuất</th><th class="r" style="width:86px">Hoàn trả</th><th class="r" style="width:90px">Còn thiếu</th>${fin ? '<th class="r" style="width:136px">Giá trị đã dùng</th>' : ''}</tr></thead><tbody>
      ${rows.map(m => `<tr><td class="ttl2"><b>${esc(m.name)}</b>${m.spec ? `<small>${esc(m.spec)}</small>` : ''}</td><td>${esc(m.unit)}</td><td class="num r">${m.est ? fmtQ(m.est) : '<span class="mut">—</span>'}</td><td class="num r">${m.req ? fmtQ(m.req) : '<span class="mut">—</span>'}</td><td class="num r">${m.ok ? fmtQ(m.ok) : '<span class="mut">—</span>'}</td><td class="num r"><b>${m.out ? fmtQ(m.out) : '<span class="mut">—</span>'}</b></td><td class="num r">${m.ret ? fmtQ(m.ret) : '<span class="mut">—</span>'}</td><td class="num r">${m.short ? `<b class="c-late">${fmtQ(m.short)}</b>` : m.est ? '<span class="c-ok">Đủ</span>' : '<span class="mut">—</span>'}</td>${fin ? `<td class="num r">${m.price && m.out - m.ret ? fmtMoney((m.out - m.ret) * m.price) : '<span class="mut">—</span>'}</td>` : ''}</tr>`).join('')}</tbody>
      ${fin ? `<tfoot><tr><td colspan="8" class="r"><b>Giá trị vật tư đã sử dụng (xuất − hoàn trả, theo giá nhập)</b></td><td class="num r"><b>${fmtMoney(sum('out') - sum('ret'))}</b></td></tr></tfoot>` : ''}</table></div>` : `<div class="empty sm">${ic('package', 26)}<b>Chưa có vật tư nào gắn với công trình</b></div>`}</div>`;
  $$('[data-pre]', box).forEach(x => x.onclick = () => { S.formPre = { projectId: p.id }; });
}
/* Chi phí: KHÔNG tính trùng – vật tư lấy theo phiếu XUẤT kho (giá nhập), không cộng đề nghị mua / phiếu nhập;
   đề nghị thanh toán chỉ tính các chi phí ngoài kho; tạm ứng chưa quyết toán không phải chi phí. */
function pDocs(box, p) {
  const fromTasks = projTasks(p.id).flatMap(t => (t.log || []).flatMap(l => (l.files || []).map(f => ({ ...f, folder: /bản vẽ|ban-ve|dwg|thiết kế/i.test(f.name + t.title) ? DOCF[3] : /nghiệm thu/i.test(t.title) ? DOCF[7] : DOCF[5], by: l.by, at: l.t, src: t.code, ver: 1 }))));
  const fromForms = projForms(p.id).flatMap(t => (t.log || []).flatMap(l => (l.files || []).map(f => ({ ...f, folder: ['thanhtoan', 'tamung'].includes(t.formType) ? DOCF[9] : DOCF[6], by: l.by, at: l.t, src: t.code, ver: 1 }))));
  // GĐ 2.3.5.1 – P0: hồ sơ HĐ / thanh toán nằm ở project_findocs (fin.docs.view), KHÔNG ở projects.docs (mọi thành viên công trình đọc được)
  const finOK = canF('findocs', p), finDocs = finOK ? (((S.pfdoc || {})[p.id] || {}).docs || []).map(d => ({ ...d, src: 'Tài chính' })) : [];
  const docs = [...(p.docs || []).filter(d => finOK || !FIN_DOC_FOLDERS.includes(d.folder)).map(d => ({ ...d, src: 'Công trình' })), ...finDocs, ...fromTasks, ...fromForms.filter(d => finOK || !FIN_DOC_FOLDERS.includes(d.folder))];
  S.pdf = S.pdf || { folder: '', q: '' }; if (!finOK && FIN_DOC_FOLDERS.includes(S.pdf.folder)) S.pdf.folder = '';
  const q = S.pdf.q.trim().toLowerCase(), list = docs.filter(d => (!S.pdf.folder || d.folder === S.pdf.folder) && (!q || [d.name, d.by, d.src].join(' ').toLowerCase().includes(q))).sort((a, b) => (b.at || 0) - (a.at || 0));
  box.innerHTML = `<div class="card docs"><div class="dtree"><div class="dth">Thư mục hồ sơ</div><a href="#" data-f="" class="${!S.pdf.folder ? 'on' : ''}">${ic('folder-open', 16)}<span>Tất cả tài liệu</span><b>${docs.length}</b></a>${DOCF.filter(fd => finOK || !FIN_DOC_FOLDERS.includes(fd)).map(fd => { const n = docs.filter(d => d.folder === fd).length; return `<a href="#" data-f="${esc(fd)}" class="${S.pdf.folder === fd ? 'on' : ''} ${n ? '' : 'emp'}">${ic('folder-open', 16)}<span>${esc(fd)}</span><b>${n || ''}</b></a>`; }).join('')}
      ${p.driveUrl ? `<a href="${esc(p.driveUrl)}" target="_blank" rel="noopener" class="dlink">${ic('external-link', 15)}<span>Thư mục Google Drive</span></a>` : ''}</div>
    <div class="dmain"><div class="tb"><div class="sbox">${ic('search', 16)}<input class="in sm" id="dq" type="search" placeholder="Tìm tài liệu, người cập nhật, mã việc…" value="${esc(S.pdf.q)}"></div><span class="grow"></span>${canEditP(p) ? `<label class="btn sm" style="cursor:pointer"><input type="file" id="dUp" multiple hidden>${ic('cloud-upload', 15)}Tải lên${S.pdf.folder ? ' vào thư mục' : ''}</label>` : ''}</div>
      ${list.length ? `<div class="tw"><table class="tbl2" style="min-width:760px"><thead><tr><th>Tên tài liệu</th><th style="width:70px">Phiên bản</th><th style="width:90px">Dung lượng</th><th style="width:170px">Người cập nhật</th><th style="width:110px">Ngày</th><th style="width:120px">Nguồn</th><th style="width:44px"></th></tr></thead><tbody>${list.map(d => `<tr><td class="ttl2"><span class="tl1">${fileIcon(d.mime || '')}<span>${esc(d.name)}</span></span><small>${esc(d.folder || '')}</small></td><td>v${d.ver || 1}</td><td class="num">${d.size ? fmtSize(d.size) : ''}</td><td>${esc(d.by || '')}</td><td class="num">${d.at ? fmtD(ymd(new Date(d.at))) : ''}</td><td class="code2">${esc(d.src || '')}</td><td>${d.url && d.url !== '#' ? `<a class="ib sm" href="${esc(d.url)}" target="_blank" rel="noopener" aria-label="Mở">${ic('download', 15)}</a>` : ''}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty sm">${ic('folder-open', 26)}<b>Thư mục trống</b></div>`}
      <p class="hint" style="padding:8px 14px">File đính kèm trong công việc và đơn từ của công trình tự hiện ở đây (không sao chép file). Phân quyền xem/tải theo nhân sự công trình. Phiên bản tăng khi tải lên file trùng tên.</p></div></div>`;
  $$('[data-f]', box).forEach(x => x.onclick = e => { e.preventDefault(); S.pdf.folder = x.dataset.f; pDocs(box, p); });
  const dq = $('#dq', box); dq.oninput = () => { S.pdf.q = dq.value; const pp = dq.selectionStart; pDocs(box, p); const n = $('#dq'); n.focus(); n.setSelectionRange(pp, pp); };
  const up = $('#dUp', box); up && (up.onchange = async () => {
    const files = [...up.files]; if (!files.length) return; const folder = S.pdf.folder || DOCF[11], laTC = FIN_DOC_FOLDERS.includes(folder);
    if (laTC && !cap('fin.docs.edit', p)) { toast('Thư mục tài chính – cần quyền sửa tài liệu tài chính.'); up.value = ''; return; }
    const cu = laTC ? (((S.pfdoc || {})[p.id] || {}).docs || []) : (p.docs || []);
    try { toast('Đang tải lên…'); const out = []; for (const f of files) { const j = await uploadFile({ projectId: p.id }, f); const same = cu.filter(d => d.name === j.name && d.folder === folder); out.push({ ...j, folder, by: S.me.name, at: Date.now(), ver: same.length + 1 }); }
      if (laTC) await setDoc(doc(db, 'project_findocs', p.id), { docs: [...cu, ...out] }, { merge: true });
      else await updateDoc(doc(db, 'projects', p.id), { docs: [...(p.docs || []), ...out] });
      toast(`Đã tải lên ${out.length} tài liệu.`); } catch (err) { toast(err.message || errMsg(err)); }
  });
}
function pChatTab(box, p) {
  const id = 'prj_' + p.id, c = S.chats[id];
  box.innerHTML = `<div class="drow r6535"><div class="card"><div class="ch"><h3>Nhóm chat công trình</h3><span class="sp"></span><button class="btn sm" type="button" id="pcOpen">${ic('message-square', 15)}${c ? 'Mở phòng chat' : 'Tạo nhóm chat công trình'}</button></div><div id="pcMsgs" class="pcm">${c ? '<div class="empty sm">Đang tải…</div>' : `<div class="empty sm">${ic('users', 24)}<b>Chưa có nhóm chat</b>Thành viên tự lấy theo nhân sự công trình (${teamUids(p).length} người).</div>`}</div></div>
    <div class="dgrid"><div class="card"><div class="ch"><h3>Thành viên</h3></div><div class="cbody">${teamUids(p).map(u => `<div class="mrow">${person(u, uname(u))}<span class="mut sm">${TEAM.filter(([k]) => [].concat((p.team || {})[k] || []).includes(u)).map(t => t[1]).join(', ')}</span></div>`).join('')}</div></div>
      <div class="card"><div class="ch"><h3>Tin ghim & tài liệu đã chia sẻ</h3></div><div class="cbody" id="pcSide"><span class="mut sm">—</span></div></div></div></div>`;
  $('#pcOpen').onclick = () => openProjChat(p);
  if (!c) return;
  if (S._pcUnsub) S._pcUnsub();
  S._pcUnsub = onSnapshot(query(collection(db, 'chats', id, 'messages'), orderBy('t', 'desc'), limit(30)), snap => {
    const ms = snap.docs.map(d => ({ ...d.data(), id: d.id })).reverse(), mb = $('#pcMsgs'); if (!mb) { S._pcUnsub && S._pcUnsub(); return; }
    mb.innerHTML = ms.slice(-8).map(m => `<div class="pcmsg ${m.uid === S.me.uid ? 'me' : ''}">${avatar(m.uid, uname(m.uid, m.name), 'xs')}<div><b>${esc(uname(m.uid, m.name))}</b> <time>${relT(m.t)}</time><div>${m.deleted ? '<i class="mut">Đã thu hồi</i>' : esc(m.text || '') + ((m.files || []).length ? ` <span class="mut">${ic('paperclip', 12)} ${m.files.length} tệp</span>` : '')}</div></div></div>`).join('') || '<div class="empty sm"><b>Chưa có tin nhắn</b></div>';
    const files = ms.flatMap(m => (m.files || []).map(f => ({ ...f, by: uname(m.uid, m.name) }))), pins = (S.chats[id] || {}).pins || [];
    $('#pcSide').innerHTML = (pins.length ? pins.map(x => `<div class="mrow">${ic('pin', 14)}<span class="sm"><b>${esc(x.name)}:</b> ${esc(x.text)}</span></div>`).join('') : '') + (files.length ? files.slice(-8).reverse().map(f => `<div class="mrow">${fileIcon(f.mime || '')}<span class="sm">${esc(f.name)}<br><span class="mut">${esc(f.by)}</span></span></div>`).join('') : (pins.length ? '' : '<span class="mut sm">Chưa có tin ghim hoặc tài liệu.</span>'));
  }, () => {});
}
function pWty(box, p) {
  const d = p.dates || {}, today = ymd(), left = d.wEnd ? diffDays(today, d.wEnd) : null;
  const mt = projTasks(p.id).filter(t => /bảo trì|bảo dưỡng|kiểm tra định kỳ/i.test(t.title)).map(t => ({ date: t.due, note: t.title, done: info(t).st === 'done', task: t.id, who: uname(t.assigneeUid, t.assigneeName) }));
  const plan = [...(p.maint || []).map(m => ({ ...m, who: uname(m.by) })), ...mt].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const up = plan.filter(m => !m.done && m.date >= today), soon = up.filter(m => diffDays(today, m.date) <= 14);
  box.innerHTML = `<div class="kpis k4 sm2"><div class="kpi k-wty nb"><span class="ki">${ic('shield-check', 18)}</span><b>${d.wEnd ? (left >= 0 ? left + ' ngày' : 'Hết hạn') : '—'}</b><span>${d.wEnd ? 'Bảo hành đến ' + fmtD(d.wEnd) : 'Chưa nhập thời gian bảo hành'}</span></div>
      <div class="kpi k-doing nb"><span class="ki">${ic('calendar-days', 18)}</span><b>${up.length}</b><span>Lịch bảo trì sắp tới</span></div><div class="kpi k-soon nb"><span class="ki">${ic('bell', 18)}</span><b>${soon.length}</b><span>Cần nhắc trong 14 ngày</span></div>
      <div class="kpi k-late nb"><span class="ki">${ic('wrench', 18)}</span><b>${(p.repairs || []).filter(r => r.status !== 'done').length}</b><span>Yêu cầu sửa chữa đang mở</span></div></div>
    <div class="drow r6535"><div class="card list-card"><div class="ch"><h3>Lịch & lịch sử bảo trì</h3>${canEditP(p) ? `<button class="btn ghost sm" type="button" id="mAdd">${ic('plus', 14)}Thêm lịch</button>` : ''}</div>${plan.length ? `<div class="tw"><table class="tbl2 sm0"><thead><tr><th style="width:116px">Ngày</th><th>Nội dung</th><th style="width:150px">Phụ trách</th><th style="width:150px">Trạng thái</th></tr></thead><tbody>${plan.map(m => `<tr ${m.task ? `data-open="${esc(m.task)}"` : ''}><td class="num">${fmtD(m.date)}</td><td class="ttl2">${esc(m.note || '')}${m.report ? `<small>${ic('paperclip', 11)} ${esc(m.report)}</small>` : ''}</td><td>${esc(m.who || '')}</td><td>${m.done ? '<span class="b2 b-done">Đã thực hiện</span>' : m.date < today ? '<span class="b2 b-late">Quá hạn</span>' : diffDays(today, m.date) <= 14 ? `<span class="b2 b-soon">Còn ${diffDays(today, m.date)} ngày</span>` : '<span class="b2 b-gray">Kế hoạch</span>'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty sm"><b>Chưa có lịch bảo trì</b></div>'}</div>
      <div class="card list-card"><div class="ch"><h3>Yêu cầu sửa chữa</h3>${canEditP(p) ? `<button class="btn ghost sm" type="button" id="rAdd">${ic('plus', 14)}Thêm</button>` : ''}</div>${(p.repairs || []).length ? `<ul class="flist2">${(p.repairs || []).map(r => `<li><a><span class="fti ${r.status === 'done' ? '' : 'warn'}">${ic('wrench', 16)}</span><span class="fb"><b>${esc(r.desc)}</b><small>${fmtD(r.date)} · ${esc(uname(r.by))}${''}</small></span><span class="fr">${r.status === 'done' ? '<span class="b2 b-done">Đã xử lý</span>' : '<span class="b2 b-soon">Đang xử lý</span>'}</span></a></li>`).join('')}</ul>` : '<div class="empty sm"><b>Chưa có yêu cầu</b></div>'}</div></div>`;
  wireP(box);
  const addM = (title, fields, onSave) => openModal(`<h3>${title}</h3><div class="grid" style="margin-top:12px">${fields}</div><div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Lưu</button></div>`, b => { b.querySelector('[data-x]').onclick = closeModal; b.querySelector('[data-ok]').onclick = () => onSave(b); });
  $('#mAdd') && ($('#mAdd').onclick = () => addM('Thêm lịch bảo trì', `<div><label class="f">Ngày</label><input class="in" type="date" id="mD"></div><div><label class="f">Nội dung</label><input class="in" id="mN" placeholder="VD: Bảo trì định kỳ quý 1"></div>`, async b => { const m = { date: b.querySelector('#mD').value, note: b.querySelector('#mN').value.trim(), by: S.me.uid, done: false }; if (!m.date || !m.note) { toast('Nhập ngày và nội dung.'); return; } try { await updateDoc(doc(db, 'projects', p.id), { maint: [...(p.maint || []), m] }); closeModal(); } catch (err) { toast(errMsg(err)); } }));
  $('#rAdd') && ($('#rAdd').onclick = () => addM('Thêm yêu cầu sửa chữa', `<div><label class="f">Nội dung</label><input class="in" id="rN"></div>`, async b => { const r = { date: ymd(), desc: b.querySelector('#rN').value.trim(), by: S.me.uid, status: 'open', cost: b.querySelector('#rC') ? parseMoney(b.querySelector('#rC').value) : 0 }; if (!r.desc) { toast('Nhập nội dung.'); return; } try { await updateDoc(doc(db, 'projects', p.id), { repairs: [...(p.repairs || []), r] }); closeModal(); } catch (err) { toast(errMsg(err)); } }));
}
/* ================= LỊCH LÀM VIỆC ================= */
function vCal(a) {
  S.cal = S.cal || { m: ymd().slice(0, 7), mine: !isMgr(), kinds: { task: true, step: true, prj: true, form: true } };
  const c = S.cal, first = c.m + '-01', d0 = parseD(first), startW = (d0.getDay() + 6) % 7, gridStart = addDays(first, -startW), today = ymd();
  const ev = {}; const add = (d, e) => { if (d) (ev[d] = ev[d] || []).push(e); };
  const tasks = (c.mine ? S.tasks.filter(t => !isForm(t) && isMine(t)) : scoped());
  if (c.kinds.task) tasks.forEach(t => { const a2 = attrs(t); add(t.due, { k: a2.done ? 'done' : a2.dl, l: t.title, open: t.id, ic: 'flag' }); });
  if (c.kinds.step) tasks.forEach(t => { const i = info(t); if (i.cur && i.cur.due && i.cur.due !== t.due && (!c.mine || (i.cur.ownerUid || t.assigneeUid) === S.me.uid)) add(i.cur.due, { k: i.stepLate ? 'late' : 'step', l: 'Bước: ' + i.cur.name + ' – ' + t.title, open: t.id, ic: 'list-ordered' }); });
  if (c.kinds.prj) projList().forEach(p => { const d = p.dates || {}; add(d.start, { k: 'prj', l: 'Khởi công: ' + p.name, href: 'ct-' + p.id, ic: 'building-2' }); add(d.end, { k: 'prj', l: 'Hạn hoàn thành: ' + p.name, href: 'ct-' + p.id, ic: 'building-2' }); (p.maint || []).filter(m => !m.done).forEach(m => add(m.date, { k: 'prj', l: 'Bảo trì: ' + p.name, href: 'ct-' + p.id, ic: 'wrench' })); });
  if (c.kinds.form) S.tasks.filter(t => isForm(t) && fstat(t).k !== 'cancel' && fstat(t).k !== 'reject').forEach(t => { const dd = t.form.data || {}; if (t.formType === 'nghi' && dd.tu) for (let x = dd.tu; x <= (dd.den || dd.tu); x = addDays(x, 1)) add(x, { k: 'leave', l: 'Nghỉ: ' + uname(t.assigneeUid, t.assigneeName), href: 'hs-' + t.id, ic: 'calendar-days' }); if (t.formType === 'congtac' && dd.tu) add(dd.tu, { k: 'leave', l: 'Công tác: ' + uname(t.assigneeUid, t.assigneeName) + ' – ' + (dd.diadiem || ''), href: 'hs-' + t.id, ic: 'briefcase-business' }); });
  const days = Array.from({ length: 42 }, (_, k) => addDays(gridStart, k)), mLabel = `Tháng ${+c.m.slice(5)}/${c.m.slice(0, 4)}`;
  const shift = n => { const x = parseD(first); x.setMonth(x.getMonth() + n); c.m = ymd(x).slice(0, 7); vCal(a); };
  a.innerHTML = `<div class="ph"><div><h1>Lịch làm việc</h1><div class="sub">Hạn công việc, hạn từng bước, mốc công trình, lịch nghỉ / công tác và ngày lễ</div></div>
      <div class="tools">${isMgr() ? `<div class="seg" id="cMine"><button type="button" data-m="0" class="${!c.mine ? 'on' : ''}">Toàn bộ</button><button type="button" data-m="1" class="${c.mine ? 'on' : ''}">Của tôi</button></div>` : ''}
        <button class="ib" id="cPrev" aria-label="Tháng trước">${ic('chevron-left')}</button><b class="mlab">${mLabel}</b><button class="ib" id="cNext" aria-label="Tháng sau">${ic('chevron-right')}</button><button class="btn ghost sm" id="cToday">Hôm nay</button></div></div>
    <div class="card"><div class="calf">${[['task', 'Hạn công việc'], ['step', 'Hạn bước'], ['prj', 'Mốc công trình'], ['form', 'Nghỉ phép / công tác']].map(([k, l]) => `<label class="chk sm"><input type="checkbox" data-k="${k}" ${c.kinds[k] ? 'checked' : ''}> ${l}</label>`).join('')}<span class="sp"></span><span class="cleg"><i class="late"></i>Quá hạn<i class="soon"></i>Sắp đến hạn<i class="ok"></i>Trong hạn<i class="done"></i>Hoàn thành<i class="prj"></i>Công trình<i class="leave"></i>Nghỉ / công tác</span></div>
      <div class="calg"><div class="calh">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(x => `<span>${x}</span>`).join('')}</div><div class="cald">${days.map(d => { const e = ev[d] || [], w = parseD(d).getDay(), h = holidayName(d); return `<div class="cd ${d.slice(0, 7) !== c.m ? 'out' : ''} ${w === 0 || w === 6 ? 'we' : ''} ${d === today ? 'td' : ''} ${h ? 'hol' : ''}"><div class="cdn"><b>${+d.slice(8)}</b>${h ? `<small title="${esc(h)}">${esc(h)}</small>` : ''}</div>${e.slice(0, 4).map(x => `<a href="#" class="ce ${x.k}" ${x.open ? `data-open="${esc(x.open)}"` : `data-href="${esc(x.href)}"`} title="${esc(x.l)}">${ic(x.ic, 11)}<span>${esc(x.l)}</span></a>`).join('')}${e.length > 4 ? `<a href="#" class="ce more" data-day="${d}">+${e.length - 4} mục</a>` : ''}</div>`; }).join('')}</div></div>
      <div class="cal-ag">${days.filter(d => d.slice(0, 7) === c.m && (ev[d] || []).length).map(d => `<div class="agd"><b>${WD[parseD(d).getDay()]}, ${fmtD(d)}${holidayName(d) ? ' · ' + esc(holidayName(d)) : ''}</b>${ev[d].map(x => `<a href="#" class="ce ${x.k}" ${x.open ? `data-open="${esc(x.open)}"` : `data-href="${esc(x.href)}"`}>${ic(x.ic, 12)}<span>${esc(x.l)}</span></a>`).join('')}</div>`).join('') || '<div class="empty sm"><b>Không có sự kiện trong tháng</b></div>'}</div></div>`;
  $('#cPrev').onclick = () => shift(-1); $('#cNext').onclick = () => shift(1); $('#cToday').onclick = () => { c.m = ymd().slice(0, 7); vCal(a); };
  $$('#cMine button').forEach(b => b.onclick = () => { c.mine = b.dataset.m === '1'; vCal(a); });
  $$('.calf input').forEach(x => x.onchange = () => { c.kinds[x.dataset.k] = x.checked; vCal(a); });
  $$('[data-open]', a).forEach(x => x.onclick = e => { e.preventDefault(); openTask(x.dataset.open); });
  $$('[data-href]', a).forEach(x => x.onclick = e => { e.preventDefault(); go(x.dataset.href); });
  $$('[data-day]', a).forEach(x => x.onclick = e => { e.preventDefault(); const d = x.dataset.day; openModal(`<h3>${WD[parseD(d).getDay()]}, ${fmtD(d)}</h3><div class="cal-ag" style="display:block;margin-top:10px">${ev[d].map((y, k) => `<a href="#" class="ce ${y.k}" data-i="${k}">${ic(y.ic, 12)}<span>${esc(y.l)}</span></a>`).join('')}</div><div class="mact"><button class="btn ghost" data-x>Đóng</button></div>`, b => { b.querySelector('[data-x]').onclick = closeModal; $$('[data-i]', b).forEach(z => z.onclick = ev2 => { ev2.preventDefault(); closeModal(); const y = ev[d][+z.dataset.i]; y.open ? openTask(y.open) : go(y.href); }); }); });
}

/* ================= BÁO CÁO ================= */
function vReport(a) {
  if (!isMgr()) { a.innerHTML = '<div class="card empty"><b>Chỉ Quản lý / Quản trị xem được báo cáo.</b></div>'; return; }
  const today = ymd(), now = new Date();
  S.rp = S.rp || { p: 'month', from: today.slice(0, 8) + '01', to: today, by: 'user' };
  const r = S.rp, P = { month: ['Tháng này', today.slice(0, 8) + '01', today], last: ['Tháng trước', ymd(new Date(now.getFullYear(), now.getMonth() - 1, 1)), ymd(new Date(now.getFullYear(), now.getMonth(), 0))], quarter: ['Quý này', ymd(new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1)), today], year: ['Năm nay', now.getFullYear() + '-01-01', today] };
  if (P[r.p]) { r.from = P[r.p][1]; r.to = P[r.p][2]; }
  const T = S.tasks.filter(t => !isForm(t)), inR = d => d && d >= r.from && d <= r.to;
  const row = list => { const A = list.map(t => ({ t, a: attrs(t) })), comp = A.filter(x => x.a.done && x.t.completedAt && inR(ymd(new Date(x.t.completedAt)))); return { given: A.filter(x => inR(x.t.start)).length, comp: comp.length, ontime: comp.filter(x => !x.a.lateDone).length, late: comp.filter(x => x.a.lateDone).length, open: A.filter(x => !x.a.done).length, overdue: A.filter(x => x.a.dl === 'late').length }; };
  const groups = r.by === 'user' ? activeUsers().map(u => ({ k: u.uid, n: u.name, sub: u.position || u.unit || '', av: avatar(u.uid, u.name, 'xs'), ...row(T.filter(t => t.assigneeUid === u.uid)) }))
    : r.by === 'proj' ? [...projList().map(p => ({ k: p.id, n: p.name, sub: p.code, av: `<span class="fti sm">${ic('building-2', 14)}</span>`, ...row(projTasks(p.id)) })), { k: '-', n: 'Công việc nội bộ (không thuộc công trình)', sub: '', av: `<span class="fti sm">${ic('briefcase-business', 14)}</span>`, ...row(T.filter(t => !t.projectId)) }]
    : [...new Set(activeUsers().map(u => u.unit || 'Khác'))].map(un => ({ k: un, n: un, sub: '', av: `<span class="fti sm">${ic('users', 14)}</span>`, ...row(T.filter(t => ((S.users[t.assigneeUid] || {}).unit || 'Khác') === un)) }));
  const rows = groups.filter(g => g.given || g.comp || g.open), tot = rows.reduce((s, g) => { ['given', 'comp', 'ontime', 'late', 'open', 'overdue'].forEach(k => s[k] += g[k]); return s; }, { given: 0, comp: 0, ontime: 0, late: 0, open: 0, overdue: 0 });
  const pctOn = g => g.comp ? Math.round(g.ontime / g.comp * 100) : null, mx = Math.max(1, ...rows.map(g => g.comp + g.open));
  a.innerHTML = `<div class="ph"><div><h1>Báo cáo</h1><div class="sub">Từ ${fmtD(r.from)} đến ${fmtD(r.to)} · tính trên công việc (không gồm đơn từ)</div></div>
      <div class="tools"><div class="seg" id="rpP">${Object.entries(P).map(([k, v]) => `<button type="button" data-p="${k}" class="${r.p === k ? 'on' : ''}">${v[0]}</button>`).join('')}<button type="button" data-p="custom" class="${r.p === 'custom' ? 'on' : ''}">Tùy chọn</button></div>
        ${r.p === 'custom' ? `<input class="in sm" type="date" id="rpF" value="${r.from}" style="width:150px"><input class="in sm" type="date" id="rpT" value="${r.to}" style="width:150px">` : ''}</div></div>
    <div class="kpis k6 sm2">${[['Giao trong kỳ', tot.given, 'square-plus', 'all'], ['Hoàn thành trong kỳ', tot.comp, 'circle-check-big', 'done'], ['Đúng hạn', tot.comp ? Math.round(tot.ontime / tot.comp * 100) + '%' : '—', 'check', 'done'], ['Hoàn thành trễ', tot.late, 'clock-alert', 'soon'], ['Đang xử lý', tot.open, 'loader', 'doing'], ['Đang quá hạn', tot.overdue, 'triangle-alert', 'late']].map(([l, v, icn, k]) => `<div class="kpi k-${k} nb"><span class="ki">${ic(icn, 18)}</span><b>${v}</b><span>${l}</span></div>`).join('')}</div>
    <div class="card list-card"><div class="tb"><div class="seg" id="rpB">${[['user', 'Theo nhân viên'], ['proj', 'Theo công trình'], ['unit', 'Theo bộ phận']].map(([k, l]) => `<button type="button" data-b="${k}" class="${r.by === k ? 'on' : ''}">${l}</button>`).join('')}</div><span class="grow"></span><button class="btn ghost sm" id="rpCopy">${ic('clipboard-copy', 15)}Sao chép</button><button class="btn ghost sm" id="rpCsv">${ic('file-spreadsheet', 15)}Xuất Excel (CSV)</button></div>
      <div class="tw"><table class="tbl2" style="min-width:980px"><thead><tr><th>${{ user: 'Nhân viên', proj: 'Công trình', unit: 'Bộ phận' }[r.by]}</th><th class="r" style="width:96px">Giao trong kỳ</th><th class="r" style="width:110px">Hoàn thành</th><th class="r" style="width:90px">Đúng hạn</th><th class="r" style="width:90px">Trễ hạn</th><th class="r" style="width:90px">Đang xử lý</th><th class="r" style="width:90px">Quá hạn</th><th style="width:200px">Khối lượng</th></tr></thead><tbody>
      ${rows.map(g => `<tr><td><span class="person">${g.av}<span>${esc(g.n)}${g.sub ? ` <small class="mut">${esc(g.sub)}</small>` : ''}</span></span></td><td class="num r">${g.given}</td><td class="num r"><b>${g.comp}</b></td><td class="num r">${pctOn(g) === null ? '<span class="mut">—</span>' : `<b class="${pctOn(g) >= 80 ? 'c-ok' : pctOn(g) >= 50 ? 'c-soon' : 'c-late'}">${pctOn(g)}%</b>`}</td><td class="num r ${g.late ? 'c-soon' : 'mut'}">${g.late}</td><td class="num r">${g.open}</td><td class="num r ${g.overdue ? 'c-late' : 'mut'}"><b>${g.overdue}</b></td><td><span class="stk2" style="width:${(g.comp + g.open) / mx * 100}%"><i style="flex:${g.comp};background:#15803D" title="Hoàn thành ${g.comp}"></i><i style="flex:${g.open - g.overdue};background:#2563EB" title="Đang xử lý ${g.open - g.overdue}"></i><i style="flex:${g.overdue};background:#DC2626" title="Quá hạn ${g.overdue}"></i></span></td></tr>`).join('') || '<tr><td colspan="8"><div class="empty sm"><b>Không có dữ liệu trong kỳ</b></div></td></tr>'}</tbody>
      <tfoot><tr><td><b>Tổng</b></td><td class="num r"><b>${tot.given}</b></td><td class="num r"><b>${tot.comp}</b></td><td class="num r"><b>${tot.comp ? Math.round(tot.ontime / tot.comp * 100) + '%' : '—'}</b></td><td class="num r"><b>${tot.late}</b></td><td class="num r"><b>${tot.open}</b></td><td class="num r"><b>${tot.overdue}</b></td><td></td></tr></tfoot></table></div></div>`;
  $$('#rpP button').forEach(b => b.onclick = () => { r.p = b.dataset.p; vReport(a); });
  $$('#rpB button').forEach(b => b.onclick = () => { r.by = b.dataset.b; vReport(a); });
  $('#rpF') && ($('#rpF').onchange = e => { r.from = e.target.value; vReport(a); }); $('#rpT') && ($('#rpT').onchange = e => { r.to = e.target.value; vReport(a); });
  const lines = () => [[{ user: 'Nhân viên', proj: 'Công trình', unit: 'Bộ phận' }[r.by], 'Giao trong kỳ', 'Hoàn thành', 'Đúng hạn (%)', 'Trễ hạn', 'Đang xử lý', 'Quá hạn'], ...rows.map(g => [g.n, g.given, g.comp, pctOn(g) ?? '', g.late, g.open, g.overdue])];
  $('#rpCopy').onclick = async () => { const t = `BÁO CÁO CÔNG VIỆC ${fmtD(r.from)} – ${fmtD(r.to)}\n` + lines().map(l => l.join('\t')).join('\n'); try { await navigator.clipboard.writeText(t); toast('Đã sao chép báo cáo.'); } catch { toast('Không sao chép được.'); } };
  $('#rpCsv').onclick = () => { const csv = '\ufeff' + lines().map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n'); const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); el.download = `bao-cao-${r.from}-${r.to}.csv`; document.body.appendChild(el); el.click(); setTimeout(() => el.remove(), 500); };
}

/* ================= CÀI ĐẶT ================= */
const canRecon = () => capAny('fin.actual.confirm') || cap('kho.price');
const canRes = () => ['bgd', 'sysadmin'].includes(profOf(S.me));
/* ===== TÀI NGUYÊN HỆ THỐNG (GĐ 2.3.3) – giữ trong gói Spark miễn phí =====
   Mỗi số liệu GHI RÕ NGUỒN: THẬT (đếm trên máy chủ / Drive trả về) · ƯỚC TÍNH (mô hình) · ĐO PHIÊN NÀY (máy khách, thấp hơn thực tế) · CHƯA XÁC ĐỊNH.
   Hạn mức Spark (Firestore, mỗi ngày): 50.000 lượt đọc · 20.000 lượt ghi · 20.000 lượt xóa · 1 GiB lưu trữ. Mục tiêu nội bộ: < 25.000 đọc, < 10.000 ghi / ngày
   (dự phòng ≥ 30% hạn mức). KHÔNG tự nâng gói; vượt hạn mức trong ngày → Firestore từ chối đến 0 giờ (giờ Thái Bình Dương). */
const QUOTA = { reads: 50000, writes: 20000, deletes: 20000, storeGiB: 1 }, TARGET = { reads: 25000, writes: 10000 };
// GĐ 2.3.4 – ƯỚC TÍNH theo cùng cấu trúc mô hình performance/du-bao-han-muc.mjs (23 khoản, rút gọn): chi phí đăng nhập lấy từ CHÍNH phiên này (đo phiên),
// nhân số phiên, tải lại trang, nhiều tab, kết nối lại; cộng đọc do Rules, cập nhật nhận về, tin nhắn, sao lưu gia tăng. Luôn ghi nhãn ƯỚC TÍNH – không phải số thật.
// GĐ 2.3.4.1: kết nối lại – theo tài liệu Firebase, listener mất kết nối > 30 phút bị tính như truy vấn MỚI (đọc lại toàn bộ kết quả). Chưa có số đo thực tế
// → GIẢ ĐỊNH THẬN TRỌNG: mỗi người 1 lần / ngày (ketNoiLai = 1.0, KHÔNG dùng 15% mặc định như GĐ 2.3.4). Sửa theo số thật trên Console sau 7–14 ngày thử nội bộ.
const RES_G = { phien: 2.6, taiLai: 0.5, tab: 0.2, ketNoiLai: 1.0, ghi: 20, rules: 4, nhan: 2, tinNhan: 20, saoLuu: 160, xoa: 3, kbTaiLieu: 1.5 };
const QUOTA_EGRESS_GIB_THANG = 10;
/** Thời điểm đặt lại hạn mức kế tiếp = 0 giờ giờ Thái Bình Dương (America/Los_Angeles), hiển thị theo giờ Việt Nam. */
function quotaReset() { const now = new Date(), pt = new Date(now.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })), diff = now - pt;
  const next = new Date(pt); next.setHours(24, 0, 0, 0); const at = new Date(+next + diff); return { at, vn: at.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }), conLaiPhut: Math.round((at - now) / 60e3) }; }
function resEstimate(nUsers, saver) {
  const login = Math.max(METER.loginReads || 0, 80), ses = Math.max(1, RES_G.phien - (saver ? 1 : 0)), perSes = login * (1 + RES_G.taiLai + RES_G.tab + RES_G.ketNoiLai) + (saver ? 40 : 90);
  const writes = nUsers * (RES_G.ghi + RES_G.tinNhan), reads = Math.round(nUsers * ses * perSes + writes * (RES_G.rules + RES_G.nhan) + nUsers * RES_G.tinNhan * 2 + writes + RES_G.saoLuu);
  return { reads, writes, note: `${nUsers} người, ~${ses} phiên/ngày, đăng nhập ≈ ${login} đọc (đo phiên này)${saver ? ', tiết kiệm' : ''}` };
}
/** GĐ 2.3.4 – CỔNG THAO TÁC NẶNG (đối soát toàn bộ, đếm tài liệu…): mức ƯỚC TÍNH ≥ 80% → hỏi xác nhận kèm số lượt đọc ước tính; ≥ 90% → chỉ BGĐ / quản trị được chạy.
 *  KHÔNG bao giờ bỏ ghi chi phí, nhật ký, kiểm quyền hay kiểm toàn vẹn – chỉ hoãn thao tác không thiết yếu. */
async function heavyGate(estReads, label) {
  const users = Object.values(S.users || {}).filter(u => u.active !== false).length || 1, p = Math.max(Math.round((resEstimate(users, S.saver).reads + estReads) / QUOTA.reads * 100), (S.resPct || 0) + Math.round(estReads / QUOTA.reads * 100));
  if (p >= 90 && !canRes()) { toast(`Hệ thống đang ở mức ƯỚC TÍNH ${p}% hạn mức đọc – "${label}" tạm hoãn, liên hệ Ban giám đốc.`); return false; }
  if (p >= 80) return confirmBox('Thao tác tốn hạn mức', `"${label}" ước tính ~${estReads.toLocaleString('vi-VN')} lượt đọc. Mức ƯỚC TÍNH sau thao tác: ${p}% hạn mức đọc / ngày${p >= 90 ? ' (NGUY CƠ GIÁN ĐOẠN)' : ''}. Tiếp tục?`, 'Tiếp tục', p >= 90);
  return true;
}
const LBL = { that: ['THẬT', 'b-done'], uoc: ['ƯỚC TÍNH', 'b-soon'], phien: ['ĐO PHIÊN NÀY', 'b-gray'], chua: ['CHƯA XÁC ĐỊNH', 'b-over'] };
const tag = k => `<span class="b2 ${LBL[k][1]}" style="font-size:11px">${LBL[k][0]}</span>`;
/** Mức cảnh báo theo % hạn mức ngày: 60 theo dõi · 80 cảnh báo · 90 nguy cơ gián đoạn */
const resLevel = p => p >= 90 ? ['c-over', 'NGUY CƠ GIÁN ĐOẠN (≥ 90%) – bật chế độ tiết kiệm ngay, hạn chế báo cáo / đối soát', 90] : p >= 80 ? ['c-over', 'Cảnh báo 80% – bật tiết kiệm', 80] : p >= 60 ? ['c-soon', 'Theo dõi (≥ 60%)', 60] : ['c-ok', 'Trong mục tiêu', 0];
/* GĐ 2.3.5 – BỘ QUẢN LÝ TÀI NGUYÊN 4 MỨC (theo % hạn mức đọc / ngày, lấy số LỚN hơn giữa ước tính phía máy khách và sổ ngân sách máy sao lưu nếu đọc được).
 *  < 60: bình thường · 60–80: cảnh báo quản trị, hạn chế tải lịch sử (chỉ công trình đang mở) · 80–90: bật tiết kiệm tại máy, giãn làm mới số đếm 60 phút, hoãn tác vụ nền
 *  > 90: dải cảnh báo cho mọi người, thao tác nặng chỉ BGĐ/quản trị (heavyGate). KHÔNG BAO GIỜ: xóa dữ liệu, tắt kiểm quyền / nhật ký / kiểm toàn vẹn, tự nâng gói trả phí.
 *  Số liệu là ƯỚC TÍNH (không phải số tính phí) – luôn ghi nhãn. */
const RES_MUC = [[90, 'TRÊN 90%: ưu tiên thao tác nghiệp vụ quan trọng; báo cáo / đối soát / đếm toàn bộ tạm hoãn (trừ BGĐ / quản trị)'], [80, '80–90%: đã bật tiết kiệm tại máy, giảm làm mới số đếm, hoãn tác vụ nền không cấp bách'],
  [60, '60–80%: cảnh báo quản trị, chỉ tải công trình đang mở (hạn chế lịch sử)'], [0, 'Dưới 60%: hoạt động bình thường']];
function mucTaiNguyen(pct) { return (RES_MUC.find(([m]) => pct >= m) || RES_MUC[3])[0]; }
function apMucTaiNguyen(pctNgoai = 0) {   // pctNgoai: số từ nguồn khác (sổ máy sao lưu / kiểm thử) – lấy số LỚN hơn
  const users = Object.values(S.users || {}).filter(u => u.active !== false).length || 7, uoc = Math.round(resEstimate(users, S.saver).reads / QUOTA.reads * 100);
  const ap = pct => { const m = mucTaiNguyen(pct), cu = S.resMuc || 0; S.resMuc = m; S.resPct = pct;
    if (m >= 60 && !S.saver) { S.saver = true; S.saverTuDong = true; if (S.me) startData(); }   // chỉ BẬT tiết kiệm tại máy này (không ghi system/tiet_kiem, không tắt gì)
    resBanner(m, pct); if (m !== cu && m >= 80 && canRes()) toast(`Tài nguyên ƯỚC TÍNH ${pct}% hạn mức đọc – ${RES_MUC.find(x => x[0] === m)[1]}`); };
  ap(Math.max(uoc, pctNgoai));
  if (canRes()) getDoc(doc(db, 'system', 'sao_luu')).then(x => { const n = x.exists() && x.data().nganSachSaoLuu; if (n && n.daDung != null) ap(Math.max(uoc, pctNgoai, Math.round(n.daDung / QUOTA.reads * 100))); }).catch(() => {});
}
function resBanner(m, pct) { let b = document.getElementById('resBanner'); if (m < 90) { b && b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'resBanner'; b.style.cssText = 'position:sticky;top:0;z-index:155;background:#FEF2F2;color:#991B1B;border-bottom:1px solid #FCA5A5;padding:6px 12px;font:600 13px "Be Vietnam Pro",system-ui;text-align:center'; document.body.prepend(b); }
  b.textContent = `Hạn mức đọc miễn phí hôm nay ƯỚC TÍNH ${pct}% – hệ thống ưu tiên thao tác nghiệp vụ; báo cáo / đối soát tạm hoãn. Không có dữ liệu nào bị xóa.`; }
function drawRes(box) {
  const users = Object.values(S.users || {}).filter(u => u.active !== false).length, E = resEstimate(users, S.saver), pct = v => Math.round(v / QUOTA.reads * 100);
  const [cl, msg] = resLevel(pct(E.reads)), mins = Math.max(1, (Date.now() - METER.start) / 60e3);
  box.innerHTML = `<div class="cbody">
    <p class="hint">Gói <b>Spark miễn phí</b>: 50.000 đọc · 20.000 ghi · 20.000 xóa · 1 GiB / ngày. Mục tiêu: &lt; 25.000 đọc, &lt; 10.000 ghi (dự phòng ≥ 30%). Hệ thống <b>không</b> tự nâng gói; vượt hạn mức → Firestore tạm từ chối tới đầu ngày hạn mức kế tiếp (0 giờ giờ Thái Bình Dương ≈ 14–15 giờ Việt Nam).</p>
    <div class="tw"><table class="tbl2 sm0"><thead><tr><th>Chỉ tiêu</th><th class="r">Giá trị</th><th>Nguồn</th><th>Ghi chú</th></tr></thead><tbody>
      <tr><td>Lượt đọc / ngày (dự báo, ${esc(E.note)})</td><td class="num r">${E.reads.toLocaleString('vi-VN')}</td><td>${tag('uoc')}</td><td class="${cl}">${pct(E.reads)}% hạn mức · ${esc(msg)}</td></tr>
      <tr><td>Lượt ghi / ngày (dự báo)</td><td class="num r">${E.writes.toLocaleString('vi-VN')}</td><td>${tag('uoc')}</td><td>${Math.round(E.writes / QUOTA.writes * 100)}% hạn mức</td></tr>
      <tr><td>Lượt đọc của trình duyệt này từ lúc mở (${Math.round(mins)} phút)</td><td class="num r">${METER.reads.toLocaleString('vi-VN')}</td><td>${tag('phien')}</td><td>Chưa gồm đọc do Rules / Apps Script / script quản trị. Nhiều nhất: ${esc(Object.entries(METER.by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => k + ' ' + v).join(', ') || '—')}</td></tr>
      <tr><td>Lượt xóa / ngày (dự báo)</td><td class="num r">${(users * RES_G.xoa).toLocaleString('vi-VN')}</td><td>${tag('uoc')}</td><td>${Math.round(users * RES_G.xoa / QUOTA.deletes * 100)}% hạn mức 20.000 · không tự xóa lịch sử</td></tr>
      <tr><td>Dự phòng còn lại (đọc)</td><td class="num r">${Math.max(0, 100 - pct(E.reads))}%</td><td>${tag('uoc')}</td><td>${(QUOTA.reads - E.reads).toLocaleString('vi-VN')} lượt cho sao lưu / đối soát / sự cố</td></tr>
      <tr><td>Mức tiết kiệm tự động (4 mức)</td><td class="num r">${S.resMuc != null ? (S.resPct || 0) + '%' : '—'}</td><td>${tag('uoc')}</td><td>${esc((RES_MUC.find(x => x[0] === (S.resMuc || 0)) || RES_MUC[3])[1])}${S.saverTuDong ? ' · tiết kiệm được BẬT TỰ ĐỘNG tại máy này' : ''} · không xóa dữ liệu, không tắt bảo mật, không nâng gói</td></tr>
      <tr><td>Băng thông ra (egress) / tháng</td><td class="num r">~${(E.reads * RES_G.kbTaiLieu * 30 / 2 ** 20).toFixed(2)} GiB</td><td>${tag('uoc')}</td><td>~${RES_G.kbTaiLieu} KiB / lượt đọc · hạn mức ${QUOTA_EGRESS_GIB_THANG} GiB / tháng (${Math.round(E.reads * RES_G.kbTaiLieu * 30 / 2 ** 20 / QUOTA_EGRESS_GIB_THANG * 100)}%)</td></tr>
      <tr><td>Dung lượng lưu trữ Firestore</td><td class="num r">—</td><td>${tag('chua')}</td><td>Hạn mức 1 GiB – xem Console (Usage → Storage) hoặc bấm "Đếm số tài liệu" để ước tính</td></tr>
      <tr><td>Đặt lại hạn mức ngày</td><td class="num r">${quotaReset().vn}</td><td>${tag('that')}</td><td>0 giờ giờ Thái Bình Dương (= 14:00 hoặc 15:00 giờ Việt Nam tùy giờ mùa hè Mỹ) · còn ~${Math.floor(quotaReset().conLaiPhut / 60)} giờ ${quotaReset().conLaiPhut % 60} phút</td></tr>
      <tr><td>Lượt đọc / ghi / xóa thực tế trong ngày</td><td class="num r">—</td><td>${tag('chua')}</td><td>Chỉ Firebase Console có số thật (xem hướng dẫn bên dưới)</td></tr>
      <tbody id="resCnt"><tr><td colspan="4"><button class="btn xs" id="resCount">Đếm số tài liệu trên máy chủ</button> <span class="hint">(~1 lượt đọc / 1.000 tài liệu mỗi loại)</span></td></tr></tbody>
      <tbody id="resDrv"><tr><td>Dung lượng Google Drive</td><td class="num r">—</td><td>${tag('chua')}</td><td><button class="btn xs ghost" id="resDrive">Hỏi Apps Script</button></td></tr></tbody>
      <tbody id="resBk"></tbody>
    </tbody></table></div>
    <div class="mrow" style="margin-top:10px"><span><b>Chế độ tiết kiệm</b>: ${S.saver ? '<span class="b2 b-soon">ĐANG BẬT</span>' : 'tắt'} – số đếm Tổng quan giữ 30 phút, chỉ nghe công trình đang mở (công trình đã đóng tải khi cần), một tab / trình duyệt đồng bộ, tìm máy chủ khi gõ ≥ 3 ký tự, không tải trước. Ưu tiên giữ: đăng nhập, giao việc, báo cáo, duyệt đơn, kho, tài chính, đối soát.</span>
      <button class="btn xs" id="resSaver">${S.saver ? 'Tắt tiết kiệm' : 'Bật tiết kiệm'}</button></div>
    <div id="resAl" class="hint" style="margin-top:8px"></div>
    <details style="margin-top:10px"><summary><b>Đối chiếu số thật trên Firebase Console</b></summary><ol class="hint">
      <li>console.firebase.google.com → dự án → <b>Firestore Database</b> → thẻ <b>Usage</b>: số đọc / ghi / xóa theo ngày (giờ Thái Bình Dương).</li>
      <li>So với dòng "Lượt đọc / ngày (dự báo)" ở trên; lệch &gt; 30% → báo người quản trị để chỉnh mô hình ước tính.</li>
      <li>Thẻ <b>Usage</b> → <b>Storage</b>: dung lượng lưu trữ (≤ 1 GiB miễn phí).</li>
      <li>Google Drive của tài khoản lưu tệp → Bộ nhớ: dung lượng đã dùng / hạn mức.</li>
      <li>Ghi số liệu vào nhật ký vận hành hằng tuần (ngày, đọc, ghi, xóa, dung lượng).</li></ol></details></div>`;
  $('#resCount', box).onclick = async e => { if (!await heavyGate(60, 'Đếm số tài liệu trên máy chủ')) return; e.target.disabled = true; const C = ['users', 'projects', 'tasks', 'items', 'stock_moves', 'receipts', 'chats', 'po_over', 'perm_audit'], rows = [];
    for (const c of C) { try { rows.push([c, (await getCountFromServer(collection(db, c))).data().count]); } catch { rows.push([c, null]); } }
    $('#resCnt', box).innerHTML = rows.map(([c, n]) => `<tr><td>Số tài liệu ${esc(c)}</td><td class="num r">${n == null ? '—' : n.toLocaleString('vi-VN')}</td><td>${n == null ? tag('chua') : tag('that')}</td><td>${n == null ? 'không có quyền đếm' : 'đếm trên máy chủ lúc ' + new Date().toLocaleTimeString('vi-VN')}</td></tr>`).join(''); };
  $('#resDrive', box).onclick = async e => { e.target.disabled = true; try { if (!UPLOAD_URL) throw new Error('Chưa cấu hình Apps Script lưu tệp'); const j = await callScript({ action: 'quota' });
      $('#resDrv', box).innerHTML = `<tr><td>Dung lượng Google Drive (tài khoản lưu tệp)</td><td class="num r">${(j.used / 2 ** 30).toFixed(2)} / ${j.limit ? (j.limit / 2 ** 30).toFixed(0) + ' GiB' : 'không giới hạn'}</td><td>${tag('that')}</td><td>${j.limit ? Math.round(j.used / j.limit * 100) + '%' : ''} · thư mục hệ thống ${((j.root || 0) / 2 ** 20).toFixed(0)} MiB</td></tr>`; }
    catch (err) { $('#resDrv', box).innerHTML = `<tr><td>Dung lượng Google Drive</td><td class="num r">—</td><td>${tag('chua')}</td><td>${esc(err.message || errMsg(err))}</td></tr>`; } };
  $('#resSaver', box).onclick = async () => { try { await setDoc(doc(db, 'system', 'tiet_kiem'), { on: !S.saver, by: S.me.uid, byTs: serverTimestamp() }); S.saver = !S.saver; toast(S.saver ? 'Đã bật chế độ tiết kiệm.' : 'Đã tắt chế độ tiết kiệm.'); drawRes(box); } catch (err) { toast(errMsg(err)); } };
  Promise.all([getDoc(doc(db, 'system', 'sao_luu')).catch(() => null), getDoc(doc(db, 'system', 'canh_bao')).catch(() => null)]).then(async ([bk, al]) => {
    const b = bk && bk.exists() ? bk.data() : null;
    $('#resBk', box).innerHTML = (b && b.xacMinhDiem ? `<tr><td>Mức xác minh điểm phục hồi</td><td class="num r">${(+b.xacMinhDiem.VERIFIED || 0)} đầy đủ · ${(+b.xacMinhDiem.VERIFIED_NHOM || 0)} theo nhóm</td><td>${tag('that')}</td><td>ĐẦY ĐỦ = kiểm kê cây độc lập (gồm cha ảo) · THEO NHÓM = mọi collection đã biết, chưa phủ nhóm con mới tạo ngoài ứng dụng · ${(+b.xacMinhDiem.INCOMPLETE || 0)} điểm THIẾU (không dùng)</td></tr>` : '') + `<tr><td>Sao lưu gần nhất</td><td class="num r">${b ? fmtT(b.lastAt) : '—'}</td><td>${b ? tag('that') : tag('chua')}</td><td>${b ? `${esc(b.kind || '')} · ${(+b.docs || 0).toLocaleString('vi-VN')} tài liệu · ${esc(b.status || '')} · toàn bộ gần nhất ${fmtT(b.lastFullAt)}` : 'Chưa có bản sao lưu ghi nhận (script sao-luu.mjs ghi system/sao_luu)'}</td></tr>`;
    const L = al && al.exists() ? al.data().list || [] : [], lvlNow = pct(E.reads) >= 90 ? 90 : pct(E.reads) >= 80 ? 80 : pct(E.reads) >= 60 ? 60 : 0;
    if (lvlNow && (!L.length || L[0].lvl !== lvlNow || Date.now() - L[0].at > 864e5)) { const nl = [{ at: Date.now(), lvl: lvlNow, reads: E.reads, src: 'uoc-tinh' }, ...L].slice(0, 20);
      try { await setDoc(doc(db, 'system', 'canh_bao'), { list: nl, by: S.me.uid, byTs: serverTimestamp() }); L.splice(0, L.length, ...nl); } catch {} }
    $('#resAl', box).innerHTML = '<b>Lịch sử cảnh báo</b>: ' + (L.length ? L.map(x => `${fmtT(x.at)} – mức ${x.lvl}% (${(+x.reads).toLocaleString('vi-VN')} đọc, ${x.src === 'uoc-tinh' ? 'ước tính' : x.src})`).join(' · ') : 'chưa có');
  });
}
/* ===== SAO LƯU VÀ KHÔI PHỤC (GĐ 2.3.4.1) – chỉ BGĐ / quản trị xem. Số liệu do script sao lưu trên MÁY CÔNG TY ghi vào system/sao_luu (máy khách không ghi được).
   Giao diện KHÔNG có nút khôi phục CSDL thật: khôi phục chỉ bằng script khoi-phuc.mjs vào Staging / Emulator rồi đối soát (người dùng thông thường không thể khôi phục). */
const BK_CANH_BAO = { incrGio: 24, fullNgay: 7, thuKhoiPhucNgay: 30, diaConPct: 15 };
function bkWarnings(b, now = Date.now()) { const w = [], h = x => x ? (now - x) / 36e5 : Infinity;
  if (!b) return [['c-over', 'Chưa có dữ liệu sao lưu – chưa chạy script sao lưu trên máy công ty, hoặc script không ghi được trạng thái']];
  if (h(b.lastIncrAt || b.lastAt) > BK_CANH_BAO.incrGio) w.push(['c-over', `Quá ${BK_CANH_BAO.incrGio} giờ chưa có bản gia tăng`]);
  if (h(b.lastFullAt) > BK_CANH_BAO.fullNgay * 24) w.push(['c-over', `Chu kỳ toàn bộ quá hạn (> ${BK_CANH_BAO.fullNgay} ngày)`]);
  if (/XÁC MINH|LỖI/.test(b.status || '')) w.push(['c-over', `Bản sao lưu lỗi: ${b.status}${b.loi ? ' – ' + b.loi : ''}`]);
  if (b.chuKy && /lỗi/i.test(b.chuKy.trangThai || '')) w.push(['c-over', 'Chu kỳ toàn bộ thiếu phần / không xác minh được']);
  if (/thieu-lien-ket|thieu-ban|nen-truoc/.test(b.loi || '')) w.push(['c-over', 'Chuỗi sao lưu bị gãy – cần chu kỳ toàn bộ mới']);
  if (h(b.lastRestoreTestAt) > BK_CANH_BAO.thuKhoiPhucNgay * 24) w.push(['c-soon', `Quá ${BK_CANH_BAO.thuKhoiPhucNgay} ngày chưa diễn tập khôi phục`]);
  // GĐ 2.3.4.2: trạng thái chuẩn của chu kỳ + phạm vi (quét cấu trúc) + chu kỳ không tiến triển
  if (b.status === 'INCOMPLETE' || (b.chuKy && b.chuKy.trangThai === 'INCOMPLETE')) w.push(['c-over', 'Chu kỳ toàn bộ CHƯA ĐẦY ĐỦ (INCOMPLETE) – có dữ liệu mới ngoài phạm vi, không dùng làm nền khôi phục; chạy chu kỳ mới']);
  if (b.chuKy && b.chuKy.khongTienTrien) w.push(['c-over', 'Chu kỳ toàn bộ KHÔNG TIẾN TRIỂN – ngân sách mỗi lần chạy quá nhỏ']);
  if (b.trangThaiChuan === 'COMPLETE_WITH_WARNINGS') w.push(['c-soon', 'Chu kỳ gần nhất hoàn tất CÓ CẢNH BÁO (phạm vi chưa chứng minh / dữ liệu ngoài sơ đồ / thiếu _u) – xem báo cáo trên máy sao lưu']);
  if (!b.cauTruc || h(b.cauTruc.at) > 30 * 24) w.push(['c-soon', 'Chưa quét cấu trúc dữ liệu trong 30 ngày – phạm vi sao lưu chưa được chứng minh']);
  else if (b.cauTruc.ngoaiSoDo) w.push(['c-soon', `Quét cấu trúc phát hiện ${b.cauTruc.ngoaiSoDo} nhóm dữ liệu ngoài sơ đồ – cần cập nhật sơ đồ sao lưu + Rules`]);
  if (b.oDia && b.oDia.total && b.oDia.free / b.oDia.total * 100 < BK_CANH_BAO.diaConPct) w.push(['c-soon', `Ổ đĩa sao lưu gần đầy (còn ${Math.round(b.oDia.free / b.oDia.total * 100)}%)`]);
  // GĐ 2.3.4.3: điểm phục hồi ĐÃ XÁC MINH theo đường dẫn (kiểm kê cây gồm cha ảo) – RPO tính theo điểm này, không theo lần chạy gần nhất
  const xm = b.xacMinhDiem && b.xacMinhDiem.phienBan === 3 ? b.xacMinhDiem : null;
  // GĐ 2.3.5 – hai mức: THEO NHÓM (hằng ngày) hoặc ĐẦY ĐỦ; lấy mốc mới hơn cho RPO đã xác minh 24 giờ; mức ĐẦY ĐỦ cảnh báo riêng khi > 8 ngày
  const mocXm = xm ? Math.max(xm.mocTotCuoiMs || 0, xm.mocTotNhomMs || 0) : 0;
  if (!xm || !mocXm) w.push(['c-over', 'Chưa có điểm phục hồi ĐÃ XÁC MINH theo đường dẫn (kiểm kê cây gồm cha ảo) – chạy 09-QUET-CAU-TRUC sau chu kỳ toàn bộ']);
  else if (h(mocXm) > 24) w.push(['c-over', `Quá 24 giờ chưa có điểm phục hồi đã xác minh (hiện ${Math.round(h(mocXm))} giờ)`]);
  if (xm && xm.mocTotNhomMs && !xm.mocTotCuoiMs) w.push(['c-soon', 'Chưa có điểm XÁC MINH ĐẦY ĐỦ (kiểm kê cây) – mới có mức theo nhóm; chạy kiểm kê cây Chủ nhật']);
  else if (xm && xm.mocTotCuoiMs && h(xm.mocTotCuoiMs) > 8 * 24) w.push(['c-over', `Điểm XÁC MINH ĐẦY ĐỦ (kiểm kê cây) đã ${Math.round(h(xm.mocTotCuoiMs) / 24)} ngày – quá hạn tuần`]);
  if (xm && xm.INCOMPLETE) w.push(['c-over', `${xm.INCOMPLETE} điểm khôi phục THIẾU DỮ LIỆU so với kiểm kê – không dùng; chạy chu kỳ toàn bộ mới`]);
  if (b.chuaBaoVe) w.push(['c-over', `Điểm mới nhất thiếu ${b.chuaBaoVe} tài liệu / nhóm so với kiểm kê – dữ liệu có nguy cơ chưa được sao lưu`]);
  if (b.chuKy && b.chuKy.trangThai === 'PAUSED' && h(b.byTs && b.byTs.toMillis ? b.byTs.toMillis() : b.lastAt) > 48) w.push(['c-soon', 'Chu kỳ toàn bộ bị gián đoạn / tạm dừng quá 48 giờ – kiểm tra máy sao lưu (05-TIEP-TUC-SAO-LUU)']);
  if (b.lastRestoreTest && b.lastRestoreTest.exit) w.push(['c-over', `Khôi phục thử gần nhất THẤT BẠI (mã ${b.lastRestoreTest.exit})`]);
  if (b.cauTruc && b.cauTruc.chaKhongTonTai) w.push(['c-soon', `Kiểm kê thấy ${b.cauTruc.chaKhongTonTai} tài liệu cha không tồn tại còn dữ liệu con – đã kiểm kê và sao lưu nhánh con; nên rà soát nguồn tạo dữ liệu`]);
  return w; }
function drawBackup(box) {
  box.innerHTML = '<div class="cbody"><div class="hint">Đang đọc trạng thái sao lưu (1 lượt đọc)…</div></div>';
  getDoc(doc(db, 'system', 'sao_luu')).then(x => { const b = x.exists() ? x.data() : null, W = bkWarnings(b), t = v => v ? fmtT(v) : '—', c = b && b.chuKy;
    const row = (k, v, src, note = '') => `<tr><td>${k}</td><td class="num r">${v}</td><td>${tag(src)}</td><td>${note}</td></tr>`;
    box.innerHTML = `<div class="cbody">
      ${W.length ? `<div class="note warn" role="alert">${ic('triangle-alert', 15)} <b>${W.length} cảnh báo:</b> ${W.map(([cl, m]) => `<span class="${cl}">${esc(m)}</span>`).join(' · ')}</div>` : `<div class="note">${ic('circle-check', 15)} Không có cảnh báo sao lưu.</div>`}
      <div class="tw"><table class="tbl2 sm0"><thead><tr><th>Chỉ tiêu</th><th class="r">Giá trị</th><th>Nguồn</th><th>Ghi chú</th></tr></thead><tbody>
      ${row('Sao lưu thành công gần nhất', t(b && b.lastAt), b ? 'that' : 'chua', b ? esc(`${b.kind || ''} · ${(+b.docs || 0).toLocaleString('vi-VN')} tài liệu · ${b.reads || 0} lượt đọc · ${b.status || ''}`) : 'chưa có')}
      ${row('Chu kỳ toàn bộ hoàn tất (đã xác minh) gần nhất', t(b && b.lastFullAt), b && b.lastFullAt ? 'that' : 'chua')}
      ${row('Bản gia tăng gần nhất', t(b && b.lastIncrAt), b && b.lastIncrAt ? 'that' : 'chua')}
      ${(() => { const xm = b && b.xacMinhDiem && b.xacMinhDiem.phienBan === 3 ? b.xacMinhDiem : null, tuoi = xm && xm.mocTotCuoiMs ? (Date.now() - xm.mocTotCuoiMs) / 36e5 : null, lich = b && (b.lastIncrAt || b.lastAt) ? (Date.now() - (b.lastIncrAt || b.lastAt)) / 36e5 : null;
        return row('Điểm phục hồi ĐÃ XÁC MINH gần nhất (theo đường dẫn, gồm cha ảo)', xm && xm.mocTotCuoiMs ? t(xm.mocTotCuoiMs) : '—', xm ? 'that' : 'chua', xm ? esc(`${xm.totCuoi || ''} · ${xm.VERIFIED} đã xác minh · ${xm.INCOMPLETE} thiếu dữ liệu · ${xm.UNVERIFIED} chưa xác minh`) : 'chưa có kết quả kiểm kê phiên bản 3')
          + row('Tuổi điểm phục hồi đã xác minh (RPO hiện tại)', tuoi == null ? '—' : tuoi.toFixed(1) + ' giờ', tuoi == null ? 'chua' : 'that', tuoi == null ? '' : tuoi <= 24 ? '<span class="c-ok">Đạt mục tiêu ≤ 24 giờ</span>' : '<span class="c-over">Chưa đạt mục tiêu ≤ 24 giờ</span>')
          + row('Số điểm chưa xác minh / tài liệu chưa bảo vệ', xm ? `${xm.UNVERIFIED} / ${b.chuaBaoVe || 0}` : '—', xm ? 'that' : 'chua', 'chưa xác minh = chưa có kiểm kê sau mốc; chưa bảo vệ = có ở nguồn nhưng thiếu trong điểm mới nhất')
          + row('Lịch tự động', lich == null ? '—' : lich <= 26 ? 'đang chạy' : 'CÓ THỂ ĐÃ DỪNG', lich == null ? 'chua' : 'uoc', lich == null ? '' : `bản gia tăng cuối cách ${lich.toFixed(0)} giờ (máy sao lưu phải bật vào giờ chạy)`)
          + row('RTO (thời gian phục hồi)', '≤ 4 giờ (mục tiêu)', 'uoc', 'ƯỚC TÍNH – số đo chỉ có sau diễn tập trên Emulator / Staging')
          + row('Tổng số bản sao lưu', b && b.soBan != null ? b.soBan : '—', b && b.soBan != null ? 'that' : 'chua')
          + row('Ổ đĩa máy sao lưu còn trống', b && b.oDia && b.oDia.free ? (b.oDia.free / 2 ** 30).toFixed(1) + ' GiB' : '—', b && b.oDia ? 'that' : 'chua')
          + row('Ngân sách đọc dành cho sao lưu hôm nay', b && b.nganSachSaoLuu ? `${(+b.nganSachSaoLuu.daDung).toLocaleString('vi-VN')} / ${(+b.nganSachSaoLuu.gioiHan).toLocaleString('vi-VN')}` : '—', b && b.nganSachSaoLuu ? 'uoc' : 'chua', 'bộ đếm phía máy sao lưu – KHÔNG phải số chính thức của Firebase; dự phòng cho nhân viên ' + (b && b.nganSachSaoLuu ? (+b.nganSachSaoLuu.duPhong).toLocaleString('vi-VN') : '—')); })()}
      ${row('Diễn tập khôi phục gần nhất', t(b && b.lastRestoreTestAt), b && b.lastRestoreTestAt ? 'that' : 'chua', b && b.lastRestoreTest ? esc(`mã ${b.lastRestoreTest.exit} · mốc ${b.lastRestoreTest.moc || ''} · đối soát ${b.lastRestoreTest.saiLech ?? '?'} sai lệch`) : 'chưa ghi nhận')}
      ${row('Mốc khôi phục được (điểm mới nhất)', b && b.moc ? esc(b.moc) : '—', b && b.moc ? 'that' : 'chua')}
      ${row('Chu kỳ đang chạy', c ? esc(c.id || '') : '—', c ? 'that' : 'chua', c ? esc(`${c.trangThai || ''} · phần đã xong ${c.phanXong ?? '?'} / dự kiến ~${c.phanDuKien ?? '?'}`) : '')}
      ${row('Dung lượng bộ sao lưu', b && b.dungLuong ? (b.dungLuong / 2 ** 20).toFixed(1) + ' MiB' : '—', b && b.dungLuong ? 'that' : 'chua')}
      ${row('Mã hóa', b ? (b.maHoa ? 'AES-256-GCM' : 'KHÔNG mã hóa') : '—', b ? 'that' : 'chua', 'Khóa do chủ doanh nghiệp giữ, không lưu cùng bản sao')}
      ${row('Toàn vẹn (SHA-256 + xác minh chu kỳ)', b ? esc(b.status || '—') : '—', b ? 'that' : 'chua')}
      ${row('Lỗi đang mở', b && b.loi ? esc(b.loi) : 'không', b ? 'that' : 'chua')}
      </tbody></table></div>
      <details style="margin-top:10px"><summary><b>Khôi phục dữ liệu</b> (chỉ quản trị, KHÔNG thực hiện trên giao diện)</summary><ol class="hint">
        <li>Khôi phục chỉ chạy bằng <code>khoi-phuc.mjs</code> trên máy công ty, vào project <b>Staging / Emulator</b> – mặc định chạy thử, script từ chối production.</li>
        <li>Sau khôi phục: <code>doi-soat-sau-khoi-phuc.mjs</code> so với nguồn độc lập; sai lệch tài chính / kho KHÔNG tự sửa.</li>
        <li>Diễn tập ≥ 1 lần / tháng; ghi kết quả bằng <code>sao-luu.mjs --ghi-dien-tap &lt;báo cáo&gt;</code>.</li></ol></details>
      ${window.__pvRestoreSim ? `<div class="mrow" style="margin-top:10px"><span class="b2 b-soon">BẢN XEM TRƯỚC</span><button class="btn xs" id="bkSim" type="button">Mô phỏng khôi phục (dữ liệu giả lập)</button><span class="hint" id="bkSimR"></span></div>` : ''}
    </div>`;
    const sim = $('#bkSim', box); if (sim) sim.onclick = () => { $('#bkSimR', box).textContent = window.__pvRestoreSim(); };
  }).catch(e => { box.innerHTML = `<div class="cbody"><div class="note warn">${esc(errMsg(e))}</div></div>`; });
}
function vSettings(a) {
  const SET = cap('sys.settings');
  if (!SET && !canRecon()) { a.innerHTML = '<div class="card empty"><b>Bạn không có quyền vào Cài đặt.</b></div>'; return; }
  if (!SET) S.stab = 'recon';
  S.stab = S.stab || 'holi';
  const H = S.holiCfg || { skip: true, days: [] };
  a.innerHTML = `<div class="ph"><div><h1>${SET ? 'Cài đặt' : 'Đối soát'}</h1><div class="sub">${SET ? 'Cấu hình dùng chung cho toàn hệ thống' : 'Đối chiếu tồn kho, sổ giá, chứng từ và bút toán'}</div></div></div>
    <div class="card list-card"><div class="ch tabs-h"><div class="tabs2">${[SET && ['holi', 'Ngày nghỉ lễ'], SET && ['perm', 'Ma trận phân quyền'], cap('kho.config') && ['cost', 'Tính giá xuất kho'], cap('sys.audit') && ['audit', 'Nhật ký phân quyền'], SET && ['migr', 'Dữ liệu cũ chưa gắn công trình'], canRecon() && ['recon', 'Đối soát'], canRes() && ['res', 'Tài nguyên hệ thống'], canRes() && ['bk', 'Sao lưu và khôi phục']].filter(Boolean).map(([k, l]) => `<button type="button" data-st="${k}" class="${S.stab === k ? 'on' : ''}">${l}</button>`).join('')}</div></div><div id="stb"></div></div>`;
  $$('[data-st]', a).forEach(b => b.onclick = () => { S.stab = b.dataset.st; vSettings(a); });
  const box = $('#stb');
  if (S.stab === 'perm') {
    // Ma trận sinh TRỰC TIẾP từ perm-model.js – cùng nguồn với kiểm tra quyền và Firestore Rules
    const R = Object.keys(PROF_N), V = v => v === true ? 'Có' : v === 'all' ? 'T' : v === 'assigned' ? 'CT' : v === 'pm' ? 'PM' : v === 'site' ? 'HT' : v === 'own' ? 'M' : '—';
    const cls = v => v === true || v === 'all' ? 'pa' : v === 'assigned' || v === 'pm' || v === 'site' ? 'pc' : v === 'own' ? 'pm' : 'pn';
    box.innerHTML = `<div class="cbody"><p class="hint" style="margin-top:0"><b>T</b> = toàn bộ · <b>CT</b> = công trình mình tham gia · <b>PM</b> = công trình mình là Quản lý công trình · <b>HT</b> = công trình mình là PM hoặc Chỉ huy trưởng (điều hành hiện trường) · <b>M</b> = của mình · <b>—</b> = không. ${ic('lock', 11)} = quyền tài chính. Bảng này sinh trực tiếp từ <code>perm-model.js</code> – cùng nguồn với kiểm tra quyền trên giao diện và Firestore Rules. Ngoại lệ từng người sửa trong Tài khoản.</p></div>
      <div class="tw nomax"><table class="tbl2 perm2" style="min-width:1160px"><thead><tr><th>Quyền</th>${R.map(r => `<th class="c" style="width:92px">${esc(PROF_N[r])}</th>`).join('')}</tr></thead><tbody>
      ${[...new Set(CAPDEF.map(c => c[1]))].map(g => `<tr class="grp"><td colspan="${R.length + 1}"><b>${esc(g)}</b></td></tr>` + CAPDEF.filter(c => c[1] === g).map(([k, , l, , f]) => `<tr><td>${esc(l)}${f ? ' ' + ic('lock', 11) : ''}<small class="mut" style="display:block">${k}</small></td>${R.map(r => { const v = (PROFILE_CAPS[r] || {})[k]; return `<td class="pmc ${cls(v)}">${V(v)}</td>`; }).join('')}</tr>`).join('')).join('')}</tbody></table></div>`;
    return;
  }
  if (S.stab === 'cost') {
    const c = S.costCfg || { method: 'avg' }, used = S.moves.length > 0;
    box.innerHTML = `<div class="cbody"><p class="hint" style="margin-top:0">Phương pháp tính đơn giá xuất kho, áp dụng cho mọi phiếu xuất và kiểm kê thiếu. <b>Chốt trước khi vận hành.</b> Đổi phương pháp không tính lại các phiếu đã lập (giá trị lịch sử giữ nguyên), mọi thay đổi được ghi nhật ký.</p>
      ${Object.entries(COST_METHODS).map(([k, l]) => `<label class="chk" style="margin:8px 0"><input type="radio" name="cm" value="${k}" ${c.method === k ? 'checked' : ''}> <b>${l}</b>${k === 'avg' ? ' – sau mỗi lần nhập: đơn giá BQ = (giá trị tồn + giá trị nhập) / (SL tồn + SL nhập); xuất theo đơn giá BQ tại thời điểm lập phiếu' : ' – dễ làm sai lệch giá trị tồn, chỉ dùng để đối chiếu'}</label>`).join('')}
      <label class="chk" style="margin:8px 0;opacity:.6"><input type="radio" disabled> <b>Nhập trước – xuất trước (FIFO)</b> – đã thiết kế (INVENTORY-COSTING.md), chưa cài đặt</label>
      ${used ? `<div class="alert2 in" style="margin:10px 0">${ic('triangle-alert', 16)}<div>Đã có ${S.moves.length} phiếu kho. Đổi phương pháp lúc này chỉ áp dụng cho phiếu mới; cần kế toán xác nhận và có lý do.</div></div>` : ''}
      <div class="grid g2" style="max-width:640px"><div><label class="f">Lý do</label><input class="in" id="cmWhy" placeholder="VD: Theo quyết định của Giám đốc ngày…"></div></div>
      <div class="mact" style="justify-content:flex-start"><button class="btn" id="cmSave">${ic('save', 15)}Lưu phương pháp</button></div>
      ${(c.history || []).length ? `<div class="hint">Lịch sử: ${(c.history || []).map(h => `${fmtT(h.at)} ${esc(uname(h.by))}: ${esc(COST_METHODS[h.from] || h.from || '—')} → ${esc(COST_METHODS[h.to])}${h.why ? ' (' + esc(h.why) + ')' : ''}`).join(' · ')}</div>` : ''}</div>`;
    $('#cmSave').onclick = async () => { const v = (box.querySelector('[name=cm]:checked') || {}).value, why = $('#cmWhy').value.trim(); if (!v || v === c.method) { toast('Chưa thay đổi.'); return; } if (used && !why) { toast('Nhập lý do thay đổi.'); return; }
      try { await setDoc(doc(db, 'meta', 'costing'), { method: v, setBy: S.me.uid, setAt: Date.now(), history: [...(c.history || []), { at: Date.now(), by: S.me.uid, from: c.method || 'avg', to: v, why }] }); toast('Đã lưu phương pháp tính giá.'); } catch (err) { toast(errMsg(err)); } };
    return;
  }
  if (S.stab === 'recon') { drawRecon(box); return; }
  if (S.stab === 'res') { drawRes(box); return; }
  if (S.stab === 'bk') { drawBackup(box); return; }
  if (S.stab === 'audit') {
    box.innerHTML = '<div class="empty sm">Đang tải…</div>';
    getDocs(query(collection(db, 'perm_audit'), orderBy('at', 'desc'), limit(100))).then(sn => { const L = sn.docs.map(d => d.data()), A = { create: 'Cấp tài khoản', change: 'Đổi quyền', lock: 'Khóa', unlock: 'Mở khóa' };
      const diff = (a2, b2) => { if (!a2) return 'Hồ sơ ' + esc(PROF_N[b2.profile] || b2.profile); const out = []; if (a2.profile !== b2.profile) out.push(`Hồ sơ: ${esc(PROF_N[a2.profile] || a2.profile)} → <b>${esc(PROF_N[b2.profile] || b2.profile)}</b>`); const ks = new Set([...Object.keys(a2.grants || {}), ...Object.keys(b2.grants || {})]); ks.forEach(k => { const x = (a2.grants || {})[k], y = (b2.grants || {})[k]; if (JSON.stringify(x) !== JSON.stringify(y)) out.push(`<code>${k}</code>: ${x === undefined ? 'theo hồ sơ' : esc(String(x) || 'không')} → <b>${y === undefined ? 'theo hồ sơ' : esc(String(y) || 'không')}</b>`); }); if (a2.active !== b2.active) out.push(b2.active ? 'Mở khóa' : '<b class="c-late">Khóa tài khoản</b>'); return out.join('<br>') || '—'; };
      box.innerHTML = `<div class="cbody"><p class="hint" style="margin-top:0">Mọi thay đổi hồ sơ quyền, ngoại lệ quyền, khóa / mở khóa đều phải ghi kèm một dòng nhật ký trong cùng giao dịch (Rules bắt buộc). Nhật ký chỉ thêm, không sửa, không xóa.</p></div>${L.length ? `<div class="tw"><table class="tbl2" style="min-width:900px"><thead><tr><th style="width:140px">Thời điểm</th><th style="width:150px">Người thực hiện</th><th style="width:150px">Tài khoản</th><th style="width:110px">Thao tác</th><th>Thay đổi</th><th style="width:200px">Lý do</th></tr></thead><tbody>${L.map(x => `<tr><td class="num">${fmtT(x.at)}</td><td>${esc(uname(x.by))}</td><td>${esc(x.targetName || uname(x.target))}</td><td>${A[x.action] || x.action}</td><td class="sm">${diff(x.before, x.after)}</td><td class="sm">${esc(x.reason || '')}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty sm"><b>Chưa có thay đổi quyền</b></div>'}`; }).catch(err => { box.innerHTML = `<div class="empty sm"><b>${esc(errMsg(err))}</b></div>`; });
    return;
  }
  if (S.stab === 'migr') {
    const norm = x => (x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();
    const P = Object.values(S.projects || {}), match = name => { const n = norm(name); return P.find(p => norm(p.name) === n) || P.find(p => n && (norm(p.name).includes(n) || n.includes(norm(p.name)))); };
    const legacy = [...S.tasks.filter(t => !isForm(t) && !t.projectId && t.project).map(t => ({ k: 'Công việc', code: t.code, txt: t.project, href: null, open: t.id })),
      ...S.tasks.filter(t => isForm(t) && !(t.form.data || {}).projectId && (t.form.data || {}).congtrinh).map(t => ({ k: 'Đơn từ', code: t.code, txt: t.form.data.congtrinh, href: 'hs-' + t.id })),
      ...S.moves.filter(m => !m.projectId && m.congtrinh).map(m => ({ k: 'Phiếu kho', code: m.code, txt: m.congtrinh, href: 'pk-' + m.id }))].map(x => ({ ...x, m: match(x.txt) }));
    const ok = legacy.filter(x => x.m).length;
    box.innerHTML = `<div class="cbody"><p class="hint" style="margin-top:0">Bản chạy thử (<b>chỉ đọc</b>): liệt kê bản ghi cũ có ghi tên công trình bằng chữ nhưng chưa có <code>projectId</code>, và gợi ý công trình khớp theo tên. Bản ghi cũ vẫn hiển thị bình thường (dùng tên đã lưu) và được xếp vào "Không gắn công trình" cho đến khi chuyển đổi. <b>Việc ghi projectId vào dữ liệu thật chỉ thực hiện khi bạn duyệt</b>, sau khi đã sao lưu.</p>
      <div class="kpis k3 sm2"><div class="kpi k-all nb"><span class="ki">${ic('layers', 18)}</span><b>${legacy.length}</b><span>Bản ghi cũ chưa gắn</span></div><div class="kpi k-done nb"><span class="ki">${ic('check', 18)}</span><b>${ok}</b><span>Tự khớp được</span></div><div class="kpi k-late nb"><span class="ki">${ic('circle-alert', 18)}</span><b>${legacy.length - ok}</b><span>Cần xử lý tay</span></div></div></div>
      ${legacy.length ? `<div class="tw"><table class="tbl2" style="min-width:820px"><thead><tr><th style="width:110px">Loại</th><th style="width:160px">Mã</th><th>Tên công trình đã ghi</th><th>Gợi ý khớp</th></tr></thead><tbody>${legacy.map(x => `<tr ${x.open ? `data-open="${esc(x.open)}"` : `data-href="#${esc(x.href)}"`}><td>${x.k}</td><td class="code2">${esc(x.code || '')}</td><td>${esc(x.txt)}</td><td>${x.m ? `<span class="c-ok">${ic('check', 13)} ${esc(x.m.code)} – ${esc(x.m.name)}</span>` : '<span class="c-late">Không khớp – cần chọn tay</span>'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty sm"><b>Không có dữ liệu cũ cần chuyển đổi</b></div>'}
      <div class="mact" style="padding:12px 16px;margin:0"><button class="btn" disabled title="Chỉ chạy khi được duyệt">${ic('lock', 15)}Ghi projectId vào dữ liệu thật (chưa bật)</button></div>`;
    $$('[data-open]', box).forEach(x => x.onclick = () => openTask(x.dataset.open)); $$('[data-href]', box).forEach(x => x.onclick = () => go(x.dataset.href.slice(1)));
    return;
  }
  const yr = new Date().getFullYear(), days = (H.days || []).slice().sort((x, y) => x.d.localeCompare(y.d));
  box.innerHTML = `<div class="cbody"><label class="sw"><input type="checkbox" id="hSkip" ${H.skip !== false ? 'checked' : ''}><span><b>Tự lùi hạn qua ngày nghỉ lễ</b> khi tính “chỉ ngày làm việc”. Áp dụng cho việc giao mới và khi sửa quy trình; việc đã giao không tự đổi hạn.</span></label>
      <div class="hrow"><input class="in sm" type="date" id="hD" style="width:160px"><input class="in sm" id="hN" placeholder="Tên ngày lễ" style="max-width:260px"><button class="btn sm" type="button" id="hAdd">${ic('plus', 15)}Thêm</button><button class="btn ghost sm" type="button" id="hDef">${ic('rotate-ccw', 15)}Nạp ngày lễ ${yr}–${yr + 1} theo quy định</button></div></div>
    ${days.length ? `<div class="tw"><table class="tbl2" style="min-width:600px"><thead><tr><th style="width:130px">Ngày</th><th style="width:110px">Thứ</th><th>Tên ngày lễ</th><th style="width:60px"></th></tr></thead><tbody>${days.map((x, k) => `<tr class="${x.d < ymd() ? 'off' : ''}"><td class="num">${fmtD(x.d)}</td><td>${WD[parseD(x.d).getDay()]}</td><td>${esc(x.n)}</td><td><button class="ib sm" data-hdel="${esc(x.d)}" aria-label="Xóa">${ic('trash-2', 15)}</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty sm"><b>Chưa cấu hình ngày lễ</b>Bấm “Nạp ngày lễ theo quy định” để thêm nhanh.</div>'}
    <p class="hint" style="padding:8px 16px">Ngày Tết âm lịch và Giỗ Tổ lấy theo lịch dương tương ứng – hãy đối chiếu thông báo nghỉ lễ chính thức hằng năm và chỉnh lại nếu cần.</p>`;
  const save = async v => { const nx = { ...H, ...v }; try { await setDoc(doc(db, 'meta', 'holidays'), nx); } catch (err) { toast(errMsg(err)); } };
  $('#hSkip').onchange = e => save({ skip: e.target.checked });
  $('#hAdd').onclick = () => { const d = $('#hD').value, n = $('#hN').value.trim(); if (!d || !n) { toast('Chọn ngày và nhập tên.'); return; } save({ days: [...(H.days || []).filter(x => x.d !== d), { d, n }] }); };
  $('#hDef').onclick = () => { const add = defaultHolidays(yr).concat(defaultHolidays(yr + 1)); const m = new Map((H.days || []).map(x => [x.d, x])); add.forEach(x => m.set(x.d, x)); save({ days: [...m.values()] }); toast('Đã nạp ngày lễ.'); };
  $$('[data-hdel]', box).forEach(b => b.onclick = () => save({ days: (H.days || []).filter(x => x.d !== b.dataset.hdel) }));
}
/* Ngày lễ theo Bộ luật Lao động: Tết DL, Tết ÂL (5 ngày), Giỗ Tổ, 30/4, 1/5, Quốc khánh (2 ngày) */
const LUNAR = { 2025: ['2025-01-29', '2025-04-07'], 2026: ['2026-02-17', '2026-04-26'], 2027: ['2027-02-06', '2027-04-16'], 2028: ['2028-01-26', '2028-04-04'], 2029: ['2029-02-13', '2029-04-23'], 2030: ['2030-02-03', '2030-04-12'] };
function defaultHolidays(y) {
  const out = [{ d: `${y}-01-01`, n: 'Tết Dương lịch' }, { d: `${y}-04-30`, n: 'Ngày Giải phóng miền Nam' }, { d: `${y}-05-01`, n: 'Quốc tế Lao động' }, { d: `${y}-09-01`, n: 'Nghỉ lễ Quốc khánh' }, { d: `${y}-09-02`, n: 'Quốc khánh' }];
  const L = LUNAR[y]; if (L) { for (let k = -1; k <= 3; k++) out.push({ d: addDays(L[0], k, false), n: k < 0 ? 'Tết Nguyên đán (30 Tết)' : `Tết Nguyên đán (mùng ${k + 1})` }); out.push({ d: L[1], n: 'Giỗ Tổ Hùng Vương' }); }
  return out;
}

/* ================= task logic ================= */
function info(t) {
  const steps = t.steps || []; const total = steps.length;
  const doneN = steps.filter(s => s.status === 'done').length;
  const curIdx = steps.findIndex(s => s.status !== 'done');
  const cur = curIdx >= 0 ? steps[curIdx] : null;
  const pct = total ? Math.round(((doneN + (cur ? (+cur.pct || 0) / 100 : 0)) / total) * 100) : 0;
  const td = ymd(); const left = t.due ? diffDays(td, t.due) : null;
  let st;
  if (total && doneN === total) st = 'done';
  else if (left !== null && left < 0) st = 'late';
  else if (left !== null && left <= 2) st = 'soon';
  else st = 'doing';
  const stepLate = !!(cur && cur.due && cur.due < td);
  const onTime = st === 'done' && t.completedAt && t.due ? ymd(new Date(t.completedAt)) <= t.due : null;
  return { total, doneN, curIdx, cur, pct, st, left, stepLate, onTime };
}
function recompute(t) {
  let d = t.start || ymd();
  (t.steps || []).forEach(s => { d = addDays(d, s.days, t.workdays); s.due = d; });
  t.due = t.steps && t.steps.length ? t.steps[t.steps.length - 1].due : t.start;
  t.memberUids = taskMembers(t);   // GĐ 2.3.5.1: hàm dùng chung (task-core.js) – cùng nguồn với dữ liệu thử / diễn tập
}
function newCode() {
  const d = new Date();
  return 'GV' + String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + rid(4, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
}
const isMine = t => t.assigneeUid === S.me.uid || (t.steps || []).some(s => s.ownerUid === S.me.uid) || (t.coUids || []).includes(S.me.uid);
const canAct = t => isMgr() || (t.memberUids || []).includes(S.me.uid);

const STAFF_KEYS = ['steps', 'log', 'completedAt', 'updatedAt'];
async function mutateTask(id, fn, keys = STAFF_KEYS, extra) {
  const ref = doc(db, 'tasks', id);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref); if (!snap.exists()) throw new Error('Công việc không còn tồn tại.');
    const t = clone(snap.data()); fn(t);
    t.updatedAt = Date.now();
    if (t.log) t.log = t.log.slice(0, 300);
    const upd = {}; keys.forEach(k => upd[k] = t[k] === undefined ? (k === 'completedAt' ? null : deleteField()) : t[k]);
    tx.update(ref, upd);
    if (extra) extra(tx, { ...t, id });                 // ghi kèm (bút toán khi duyệt xong) – cùng giao dịch
  });
}
const logEntry = (type, text, extra = {}) => ({ id: rid(6), t: Date.now(), byUid: S.me.uid, by: S.me.name, type, text, ...extra });

/* ================= file upload (Google Drive via Apps Script) ================= */
const fmtSize = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
async function prepFile(f) {
  if (/^image\/(jpeg|png|webp|heic)$/.test(f.type) && f.size > 1.5e6) {
    try {
      const bmp = await createImageBitmap(f);
      const sc = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
      if (b && b.size < f.size) return { blob: b, name: f.name.replace(/\.\w+$/, '') + '.jpg', type: 'image/jpeg' };
    } catch {}
  }
  return { blob: f, name: f.name, type: f.type || 'application/octet-stream' };
}
const toB64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('Không đọc được file.')); r.readAsDataURL(blob); });
const SMALL_MAX = 20 * 1024 * 1024;          // ≤ 20 MB: gửi 1 lần qua script
const BIG_MAX = 2 * 1024 * 1024 * 1024;       // tối đa 2 GB/file
const CHUNK = 8 * 1024 * 1024;                // 8 MB mỗi phần (bội số 256 KB)
async function callScript(body) {
  const idToken = await auth.currentUser.getIdToken();
  const res = await fetch(UPLOAD_URL, { method: 'POST', body: JSON.stringify({ ...body, idToken }) });
  let j; try { j = await res.json(); } catch { throw new Error('Máy chủ lưu file không phản hồi.'); }
  if (j.error) throw new Error(j.error);
  return j;
}
function putChunk(url, blob, start, total, onProg) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('PUT', url);
    if (blob) x.setRequestHeader('Content-Range', `bytes ${start}-${start + blob.size - 1}/${total}`);
    else x.setRequestHeader('Content-Range', `bytes */${total}`);
    if (blob && onProg) x.upload.onprogress = e => onProg(start + e.loaded);
    x.onload = () => {
      if (x.status === 200 || x.status === 201) { try { resolve({ done: true, file: JSON.parse(x.responseText) }); } catch { reject(new Error('Phản hồi Drive không hợp lệ.')); } }
      else if (x.status === 308) { const r = x.getResponseHeader('Range'); resolve({ done: false, next: r ? +r.split('-')[1] + 1 : 0 }); }
      else reject(Object.assign(new Error('Drive báo lỗi ' + x.status), { status: x.status }));
    };
    x.onerror = () => reject(Object.assign(new Error('Mất kết nối mạng.'), { net: true }));
    x.send(blob || null);
  });
}
async function bigUpload(tg, p, onProg) {
  const { uploadUrl } = await callScript({ action: 'start', ...tg, name: p.name, mime: p.type, size: p.blob.size });
  const total = p.blob.size; let pos = 0, fails = 0, file = null;
  while (!file) {
    try {
      const r = await putChunk(uploadUrl, p.blob.slice(pos, Math.min(pos + CHUNK, total)), pos, total, onProg);
      if (r.done) file = r.file; else pos = r.next;
      fails = 0; onProg(pos);
    } catch (err) {
      if (err.status && err.status < 500) throw err;
      if (++fails > 6) throw new Error('Mạng không ổn định, tải file thất bại.');
      await new Promise(r => setTimeout(r, 1500 * fails));
      try { const q = await putChunk(uploadUrl, null, 0, total); if (q.done) file = q.file; else pos = q.next; } catch {}
    }
  }
  return await callScript({ action: 'finish', ...tg, fileId: file.id });
}
async function uploadFile(target, f, onProg = () => {}) {
  const tg = typeof target === 'string' ? { taskId: target } : target;
  const p = await prepFile(f);
  if (p.blob.size > BIG_MAX) throw new Error(`"${f.name}" vượt quá 2 GB.`);
  if (p.blob.size > SMALL_MAX) {
    const j = await bigUpload(tg, p, b => onProg(b / p.blob.size));
    return { id: j.id, name: j.name, size: j.size, mime: j.mime, url: j.url };
  }
  onProg(0.3);
  const j = await callScript({ ...tg, name: p.name, mime: p.type, data: await toB64(p.blob) });
  onProg(1);
  return { id: j.id, name: j.name, size: j.size, mime: j.mime, url: j.url, ...(j.thumb ? { thumb: j.thumb } : {}) };
}
const fileKind = m => /^image\//.test(m) ? 'img' : /pdf/.test(m) ? 'pdf' : /sheet|excel|csv/.test(m) ? 'xls' : /word|document/.test(m) ? 'doc' : /dwg|dxf|acad/.test(m) ? 'cad' : /^audio|^video/.test(m) ? 'med' : 'oth';
const fileIcon = m => `<span class="fki k-${fileKind(m || '')}">${ic('file-text', 14)}</span>`;
const dlUrl = id => `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download`;
const DL_ICON = ic('download', 16);
const fileRow = (f, sub = '') => `<div class="file"><a class="fopen" href="${esc(f.url)}" target="_blank" rel="noopener" title="Xem file"><span>${fileIcon(f.mime || '')}</span><span class="fn">${esc(f.name)}${sub}</span><span class="fs">${fmtSize(f.size || 0)}</span></a>${f.id ? `<a class="fdl" href="${dlUrl(f.id)}" target="_blank" rel="noopener" title="Tải về">${DL_ICON}<span>Tải về</span></a>` : ''}</div>`;
const filesHTML = fs => (fs && fs.length) ? `<div class="files">${fs.map(f => fileRow(f)).join('')}</div>` : '';
const BIG_DL = 95 * 1024 * 1024; // Drive hỏi xác nhận quét virus với file > ~100 MB
function downloadAll(files) {
  const small = files.filter(f => f.id && (f.size || 0) <= BIG_DL), big = files.filter(f => f.id && (f.size || 0) > BIG_DL);
  small.forEach((f, i) => setTimeout(() => {
    const ifr = document.createElement('iframe'); ifr.style.display = 'none'; ifr.src = dlUrl(f.id);
    document.body.appendChild(ifr); setTimeout(() => ifr.remove(), 120000);
  }, i * 1500));
  let msg = small.length ? `Đang tải ${small.length} file… Nếu trình duyệt hỏi "tải nhiều file", hãy bấm Cho phép.` : '';
  if (big.length) msg += ` ${big.length} file trên 100 MB cần bấm "Tải về" riêng hoặc tải cả thư mục Drive.`;
  toast(msg.trim());
}
async function openFolder(taskId) {
  const w = window.open('', '_blank');
  try {
    const j = await callScript({ action: 'folder', taskId });
    if (w) w.location = j.url; else location.href = j.url;
  } catch (err) { if (w) w.close(); toast(err.message || 'Không mở được thư mục.'); }
}
function filePicker() {
  if (!UPLOAD_URL) return '';
  return `<div class="fg"><label class="f">File đính kèm <span class="hint" style="font-weight:400">· ảnh, PDF, bản vẽ, video… tối đa 2 GB/file</span></label>
    <label class="drop" id="mDrop"><input type="file" id="mF" multiple hidden>${ic('cloud-upload', 24)}<span>Kéo thả file vào đây hoặc <b>chọn file</b></span></label>
    <div id="mFL" class="flist"></div></div>`;
}
function wirePicker(b) {
  const inp = b.querySelector('#mF'); if (!inp) return () => [];
  const picked = [], drop = b.querySelector('#mDrop');
  const draw = () => { b.querySelector('#mFL').innerHTML = picked.map((f, i) => `<div class="fchip">${fileIcon(f.type)}<span class="fn"><b>${esc(f.name)}</b><small>${fmtSize(f.size)}${f.type ? ' · ' + esc(f.type.split('/').pop()) : ''}</small></span><button type="button" class="ib sm" data-rm="${i}" aria-label="Bỏ file" data-tip="Bỏ file">${ic('x', 16)}</button></div>`).join(''); $$('[data-rm]', b).forEach(x => x.onclick = () => { picked.splice(+x.dataset.rm, 1); draw(); }); };
  const add = list => { [...list].forEach(f => { if (f.size > 2 * 1024 ** 3) toast(`“${f.name}” vượt quá 2 GB.`); else picked.push(f); }); draw(); b.dispatchEvent(new Event('input', { bubbles: true })); };
  inp.onchange = () => { add(inp.files); inp.value = ''; };
  if (drop) { ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); })); ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); })); drop.addEventListener('drop', e => add(e.dataTransfer.files)); }
  return () => picked;
}
async function notify(taskId, type, extra = {}) {
  if (!UPLOAD_URL) return;
  try {
    const idToken = await auth.currentUser.getIdToken();
    const r = await fetch(UPLOAD_URL, { method: 'POST', body: JSON.stringify({ ...extra, action: 'notify', type, idToken, taskId }) });
    const j = await r.json();
    if (j.sent) setTimeout(() => toast(`Đã gửi email thông báo cho ${j.sent} người.`), 1500);
  } catch {}
}
async function uploadAll(taskId, list, btn) {
  const out = [];
  const guard = e => { e.preventDefault(); e.returnValue = ''; };
  window.addEventListener('beforeunload', guard);
  try {
    for (let i = 0; i < list.length; i++) {
      const pre = list.length > 1 ? `file ${i + 1}/${list.length}: ` : '';
      btn.textContent = `Đang tải ${pre}0%`;
      out.push(await uploadFile(taskId, list[i], fr => { btn.textContent = `Đang tải ${pre}${Math.min(100, Math.floor(fr * 100))}%`; }));
    }
  } finally { window.removeEventListener('beforeunload', guard); }
  return out;
}

/* ================= shared UI bits ================= */
function stBadge(i) {
  if (i.st === 'done') return `<span class="badge st-done">${i.onTime === false ? 'Hoàn thành (trễ hạn)' : 'Hoàn thành'}</span>`;
  return `<span class="badge st-${i.st}">${ST[i.st]}</span>`;
}
const prioBadge = p => p === 'hot' ? '<span class="badge pr-hot">Hỏa tốc</span>' : p === 'urgent' ? '<span class="badge pr-gap">Gấp</span>' : '';
const barCls = i => i.st === 'done' ? 'done' : i.st === 'late' ? 'late' : '';
function leftText(i) {
  if (i.st === 'done') return 'Đã hoàn thành';
  if (i.left === null) return '';
  if (i.left < 0) return `Quá hạn ${-i.left} ngày`;
  if (i.left === 0) return 'Hết hạn hôm nay';
  return `Còn ${i.left} ngày`;
}
function stepperHTML(t, i) {
  return `<ol class="stepper">${(t.steps || []).map((s, k) => {
    const c = s.status === 'done' ? 'done' : k === i.curIdx ? 'cur' + (i.stepLate ? ' late' : '') : '';
    return `<li class="${c}"><span class="dot">${s.status === 'done' ? ic('check', 15) : k + 1}</span><span class="lbl">${esc(s.name)}</span></li>`;
  }).join('')}</ol>`;
}
const userOptions = (sel, empty) => (empty ? `<option value="">${empty}</option>` : '') +
  activeUsers().map(u => `<option value="${esc(u.uid)}" ${u.uid === sel ? 'selected' : ''}>${esc(u.name)}${u.unit ? ' – ' + esc(u.unit) : ''}</option>`).join('');

/* ================= LIST (lọc phạm vi) ================= */
function scoped() {
  const sc = isMgr() ? S.f.scope : 'mine';
  return S.tasks.filter(t => !isForm(t)).filter(t => sc === 'all' ? true : sc === 'given' ? t.assignerUid === S.me.uid : isMine(t));
}

/* ================= STEP EDITOR ================= */
function stepEditor(box, rows, getStart, getWork, withOwner = true) {
  const dueList = () => { let d = getStart() || ymd(); return rows.map(r => (d = addDays(d, r.days, getWork()))); };
  function updDue() {
    const dl = dueList();
    $$('.se-row', box).forEach((el, k) => { const x = el.querySelector('.due b'); if (x) x.textContent = fmtD(dl[k]); });
    box.dispatchEvent(new CustomEvent('duechange', { detail: dl[dl.length - 1] }));
  }
  function draw() {
    const dl = dueList();
    box.innerHTML = `
      <div class="se-head"><span>#</span><span>Tên bước xử lý</span><span>${withOwner ? 'Người phụ trách' : ''}</span><span>Số ngày</span><span>Hạn bước</span><span></span></div>
      <div class="se">${rows.map((r, k) => `
        <div class="se-row${r.status === 'done' ? ' locked' : ''}" data-k="${k}">
          <span class="no" title="Kéo để đổi thứ tự">${ic('grip-vertical', 14)}<b>${k + 1}</b></span>
          <input class="in nm" data-fld="name" placeholder="Tên bước" value="${esc(r.name)}">
          ${withOwner ? `<select class="in ow" data-fld="ownerUid" title="Để trống = người thực hiện chính">${userOptions(r.ownerUid, 'Theo người thực hiện')}</select>` : '<span class="ow"></span>'}
          <input class="in dy" data-fld="days" type="number" min="0" inputmode="numeric" value="${esc(r.days)}" title="Số ngày xử lý">
          <span class="due">${r.status === 'done' ? 'Đã xong' : 'Hạn'}<b>${fmtD(dl[k])}</b></span>
          <span class="tools">
            <button type="button" class="ib" data-a="up" title="Lên" ${k === 0 ? 'disabled' : ''}>${ICON.up}</button>
            <button type="button" class="ib" data-a="down" title="Xuống" ${k === rows.length - 1 ? 'disabled' : ''}>${ICON.down}</button>
            <button type="button" class="ib del" data-a="del" title="Xóa bước" ${r.status === 'done' ? 'disabled' : ''}>${ICON.x}</button>
          </span>
        </div>`).join('')}
      </div>
      <button type="button" class="btn ghost sm" data-a="add" style="margin-top:10px">+ Thêm bước</button>`;
    $$('.se-row .in', box).forEach(inp => {
      const ev = inp.tagName === 'SELECT' ? 'onchange' : 'oninput';
      inp[ev] = () => {
        const k = +inp.closest('.se-row').dataset.k, f = inp.dataset.fld;
        rows[k][f] = f === 'days' ? Math.max(0, parseInt(inp.value || '0', 10) || 0) : inp.value;
        if (f === 'days') updDue();
      };
    });
    $$('.se-row', box).forEach(row => {
      const h = row.querySelector('.no'); if (!h || row.classList.contains('locked')) return;
      h.onmousedown = () => { row.draggable = true; }; row.ondragend = () => { row.draggable = false; row.classList.remove('drag'); $$('.se-row', box).forEach(x => x.classList.remove('over')); };
      row.ondragstart = e => { row.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', row.dataset.k); };
      row.ondragover = e => { e.preventDefault(); row.classList.add('over'); }; row.ondragleave = () => row.classList.remove('over');
      row.ondrop = e => { e.preventDefault(); const from = +e.dataTransfer.getData('text/plain'), to = +row.dataset.k; if (isNaN(from) || from === to) return; const [m] = rows.splice(from, 1); rows.splice(to, 0, m); draw(); box.dispatchEvent(new Event('input', { bubbles: true })); };
    });
    $$('[data-a]', box).forEach(b => b.onclick = () => {
      const a = b.dataset.a, row = b.closest('.se-row'), k = row ? +row.dataset.k : -1;
      if (a === 'add') rows.push({ id: rid(6), name: '', ownerUid: '', days: 1, status: 'pending' });
      if (a === 'del') rows.splice(k, 1);
      if (a === 'up' && k > 0) [rows[k - 1], rows[k]] = [rows[k], rows[k - 1]];
      if (a === 'down' && k < rows.length - 1) [rows[k + 1], rows[k]] = [rows[k], rows[k + 1]];
      draw(); if (a === 'add') { const l = $$('.se-row .nm', box).pop(); l && l.focus(); }
    });
    updDue();
  }
  draw();
  return { redraw: draw, updDue };
}
function fillTplSelect(sel, val) {
  sel.innerHTML = '<option value="">— Chọn mẫu quy trình —</option>' + allTemplates().map(t => `<option value="${esc(t.id)}">${esc(t.name)}${t.builtin ? '' : ' (mẫu riêng)'}</option>`).join('');
  sel.value = val || '';
}
const validSteps = rows => rows.map(r => ({ ...r, name: (r.name || '').trim() })).filter(r => r.name);
const packSteps = steps => steps.map(s => ({
  id: s.id || rid(6), name: s.name, ownerUid: s.ownerUid || '', ownerName: s.ownerUid ? uname(s.ownerUid) : '',
  days: +s.days || 0, status: s.status || 'pending', pct: +s.pct || 0,
  ...(s.doneAt ? { doneAt: s.doneAt, doneBy: s.doneBy || '' } : {}),
}));

function saveTemplateDialog(steps) {
  if (!steps.length) { toast('Quy trình đang trống.'); return; }
  openModal(`<h3>Lưu làm mẫu quy trình</h3>
    <label class="f" style="margin-top:12px">Tên mẫu</label><input class="in" id="tplName" placeholder="VD: Nghiệm thu PCCC">
    <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Lưu mẫu</button></div>`, b => {
    b.querySelector('[data-x]').onclick = closeModal; b.querySelector('#tplName').focus();
    b.querySelector('[data-ok]').onclick = async () => {
      const name = b.querySelector('#tplName').value.trim(); if (!name) { toast('Nhập tên mẫu.'); return; }
      closeModal();
      try { await setDoc(doc(db, 'templates', rid(10)), { name, steps: steps.map(s => ({ name: s.name, days: +s.days || 0 })), createdAt: Date.now(), by: S.me.uid }); toast('Đã lưu mẫu quy trình.'); }
      catch (err) { toast(errMsg(err)); }
    };
  });
}

/* ================= DETAIL ================= */
function vDetail(a, id = S.param, inDrawer = false) {
  const t = getTask(id);
  if (isForm(t)) return vFormDetail(a, t);
  if (!t) { a.innerHTML = `<div class="crumb"><a href="#viec-cua-toi">← Công việc</a></div><div class="card empty">Không tìm thấy công việc này, hoặc bạn không có quyền xem.</div>`; return; }
  const i = info(t), act = canAct(t), mgr = isMgr();
  const LOGT = { report: 'Báo cáo', done: 'Hoàn thành bước', return: 'Trả lại', create: 'Giao việc', edit: 'Chỉnh sửa' };
  a.innerHTML = `
    ${inDrawer ? '' : '<div class="crumb"><a href="#viec-cua-toi">← Công việc</a> / Chi tiết</div>'}
    <div class="card dhead ${inDrawer ? 'in-dw' : ''}">
      <div class="row1"><span class="code">${esc(t.code)}</span><button class="ib sm" id="cpCode" type="button" data-tip="Sao chép mã" aria-label="Sao chép mã">${ic('copy', 15)}</button>${stB(i)}${t.priority && t.priority !== 'normal' ? prB(t.priority) : ''}${i.st === 'late' ? `<span class="b2 nd b-late">Trễ ${-i.left} ngày</span>` : ''}</div>
      <h1>${esc(t.title)}</h1>
      ${t.desc ? `<p class="desc">${esc(t.desc)}</p>` : ''}
      <div class="info">
        <div><div class="k">Người giao</div><div class="v">${esc(uname(t.assignerUid, t.assignerName))}</div></div>
        <div><div class="k">Người thực hiện</div><div class="v">${esc(uname(t.assigneeUid, t.assigneeName))}${t.unit ? ` <span style="font-weight:400;color:var(--mut)">· ${esc(t.unit)}</span>` : ''}</div></div>
        <div><div class="k">Ngày giao</div><div class="v">${fmtD(t.start)}</div></div>
        <div><div class="k">Hạn hoàn thành</div><div class="v" style="color:${i.st === 'late' ? 'var(--late)' : 'inherit'}">${fmtD(t.due)} <span style="font-weight:400;color:var(--mut);font-size:13px">· ${leftText(i)}</span></div></div>
      </div>
      <div class="prog"><div class="bar ${barCls(i)}"><i style="width:${i.pct}%"></i></div><span class="p">${i.pct}%</span></div>
      ${act ? `<div class="actions">
        ${i.cur ? `<button class="btn" id="aRep">Báo cáo tiến độ</button><button class="btn green" id="aDone">Hoàn thành bước ${i.curIdx + 1}</button>` : ''}
        ${i.doneN > 0 ? '<button class="btn warn" id="aBack">Trả lại bước trước</button>' : ''}
        ${mgr ? '<button class="btn ghost" id="aEdit">Chỉnh sửa / quy trình</button><button class="btn dghost" id="aDel">Xóa</button>' : ''}
        <a class="btn ghost chatbtn ${chatUnread(S.chats['task_' + t.id]) ? 'dot' : ''}" id="taskChatBtn" data-tid="${esc(t.id)}" href="#chat-task_${esc(t.id)}">${ic('message-square', 16)}Chat công việc</a>
      </div>` : `<div class="actions"><a class="btn ghost chatbtn" id="taskChatBtn" data-tid="${esc(t.id)}" href="#chat-task_${esc(t.id)}">${ic('message-square', 16)}Chat công việc</a></div>`}
    </div>
    <div class="cols">
      <div class="card pad">
        <div class="sec-h"><h3>Quá trình xử lý</h3><span class="hint">${i.doneN}/${i.total} bước hoàn thành</span></div>
        ${stepperHTML(t, i)}
        <ol class="tl" style="margin-top:14px">${(t.steps || []).map((s, k) => {
          const isCur = k === i.curIdx, late = s.status !== 'done' && s.due && s.due < ymd();
          const cls = s.status === 'done' ? 'done' : isCur ? 'cur' + (late ? ' late' : '') : '';
          const badge = s.status === 'done' ? '<span class="badge st-done">Đã hoàn thành</span>' : isCur ? `<span class="badge ${late ? 'st-late' : 'st-doing'}">${late ? 'Đang xử lý – trễ hạn' : 'Đang xử lý'}</span>` : '<span class="badge st-pend">Chờ xử lý</span>';
          const owner = s.ownerUid ? uname(s.ownerUid, s.ownerName) : uname(t.assigneeUid, t.assigneeName);
          return `<li class="${cls}"><span class="n">${s.status === 'done' ? ic('check', 15) : k + 1}</span><div class="b">
            <div class="h"><b>${esc(s.name)}</b>${badge}</div>
            <div class="m">Phụ trách: ${esc(owner)} · ${s.days} ngày · Hạn ${fmtD(s.due)}${s.status === 'done' && s.doneAt ? ` · Xong ${fmtT(s.doneAt)}${s.doneBy ? ' bởi ' + esc(s.doneBy) : ''}` : ''}</div>
            ${isCur ? `<div class="mini"><div class="bar ${late ? 'late' : ''}"><i style="width:${+s.pct || 0}%"></i></div><span class="hint" style="margin:0">${+s.pct || 0}%</span></div>` : ''}
          </div></li>`;
        }).join('')}</ol>
      </div>
      <div class="card pad">
        <div class="sec-h"><h3>Nhật ký báo cáo</h3><span class="hint">${(t.log || []).length} mục</span></div>
        <ul class="log">${(t.log || []).map(l => `<li>
          <div class="lh"><span class="tag ${esc(l.type)}">${LOGT[l.type] || 'Ghi chú'}</span><b>${esc(l.by || '')}</b><span>${fmtT(l.t)}</span></div>
          ${l.step ? `<div class="hint" style="margin:2px 0 0">Bước: ${esc(l.step)}${l.type === 'report' && l.pct != null ? ` · ${l.pct}%` : ''}</div>` : ''}
          ${l.text ? `<div class="lt">${esc(l.text)}</div>` : ''}
          ${filesHTML(l.files)}
        </li>`).join('') || '<li class="hint">Chưa có báo cáo.</li>'}</ul>
      </div>
    </div>
    ${(() => { const all = (t.log || []).flatMap(l => (l.files || []).map(f => ({ ...f, by: l.by, t: l.t, step: l.step }))); return `<div class="card pad" style="margin-top:16px">
      <div class="sec-h"><h3>Tài liệu đính kèm <span class="hint" style="font-weight:400">· ${all.length} file</span></h3>${all.length ? `<div class="dlbar"><button class="btn sm" id="dlAll" type="button">${DL_ICON} Tải tất cả</button>${UPLOAD_URL ? '<button class="btn ghost sm" id="dlFolder" type="button">Thư mục Drive (.zip)</button>' : ''}</div>` : ''}</div>
      ${all.length ? `<div class="files">${all.map(f => fileRow(f, `<small>${esc(f.by || '')} · ${fmtT(f.t)}${f.step ? ' · ' + esc(f.step) : ''}</small>`)).join('')}</div>` : `<p class="hint" style="margin:0">Chưa có file nào.${UPLOAD_URL && act && i.cur ? ' Đính kèm file khi bấm "Báo cáo tiến độ".' : ''}</p>`}
    </div>`; })()}`;
  const allFiles = (t.log || []).flatMap(l => l.files || []);
  $('#dlAll') && ($('#dlAll').onclick = () => downloadAll(allFiles));
  $('#dlFolder') && ($('#dlFolder').onclick = () => openFolder(t.id));
  $('#cpCode').onclick = async () => { try { await navigator.clipboard.writeText(t.code); toast('Đã sao chép mã ' + t.code); } catch { toast('Mã: ' + t.code); } };
  if (!act) return;
  $('#aRep') && ($('#aRep').onclick = () => reportDialog(t.id, false));
  $('#aDone') && ($('#aDone').onclick = () => reportDialog(t.id, true));
  $('#aBack') && ($('#aBack').onclick = () => returnDialog(t.id));
  $('#aEdit') && ($('#aEdit').onclick = () => editDialog(t.id));
  $('#aDel') && ($('#aDel').onclick = async () => {
    const succ = S.tasks.filter(x => (x.deps || []).some(d => d.id === t.id));
    if (succ.length) { toast(`Không xóa được: ${succ.length} công việc đang phụ thuộc vào việc này (${succ.slice(0, 2).map(x => x.code).join(', ')}). Bỏ liên kết trước.`); return; }
    if (await confirmBox('Xóa công việc?', `Công việc ${t.code} và toàn bộ nhật ký sẽ bị xóa vĩnh viễn.`, 'Xóa', true)) {
      try { await xoaCoNhatKy(doc(db, 'tasks', t.id)); toast('Đã xóa công việc.'); go('viec-cua-toi'); } catch (err) { toast(errMsg(err)); }
    }
  });
}

function reportDialog(id, completing) {
  const t0 = getTask(id); if (!t0) return; const i0 = info(t0); const cur = i0.cur; if (!cur) return;
  openModal(`<h3>${completing ? 'Hoàn thành bước' : 'Báo cáo tiến độ'}</h3>
    <p class="hint">Bước ${i0.curIdx + 1}/${i0.total}: <b>${esc(cur.name)}</b> · Hạn ${fmtD(cur.due)} · Người báo cáo: <b>${esc(S.me.name)}</b></p>
    <div class="grid" style="margin-top:12px">
      <div><label class="f">Nội dung ${completing ? '(tùy chọn)' : '<span class="req">*</span>'}</label><textarea class="in" id="mTx" placeholder="${completing ? 'Kết quả, ghi chú khi hoàn thành' : 'Đã làm được gì, vướng mắc, kế hoạch tiếp theo…'}"></textarea></div>
      ${completing ? '' : `<div><label class="f">Mức độ hoàn thành bước: <span id="pv">${+cur.pct || 0}%</span></label><input type="range" id="mPct" min="0" max="100" step="5" value="${+cur.pct || 0}" style="width:100%"></div>
      <label class="chk"><input type="checkbox" id="mDone"> Đánh dấu hoàn thành bước này, chuyển bước tiếp theo</label>`}
      ${filePicker()}
    </div>
    <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn ${completing ? 'green' : ''}" data-ok>${completing ? 'Xác nhận hoàn thành' : 'Gửi báo cáo'}</button></div>`, b => {
    b.querySelector('[data-x]').onclick = closeModal;
    const pr = b.querySelector('#mPct'); if (pr) pr.oninput = () => b.querySelector('#pv').textContent = pr.value + '%';
    b.querySelector('#mTx').focus();
    const getPicked = wirePicker(b);
    b.querySelector('[data-ok]').onclick = async e => {
      const text = b.querySelector('#mTx').value.trim();
      const done = completing || b.querySelector('#mDone').checked;
      const picked = getPicked();
      if (!completing && !text && !done && !picked.length) { toast('Vui lòng nhập nội dung báo cáo.'); return; }
      const btn = e.target, label = btn.textContent; btn.disabled = true;
      try {
        let files = [];
        if (picked.length) {
          try { files = await uploadAll(id, picked, btn); }
          catch (err) { btn.disabled = false; btn.textContent = label; toast(err.message || 'Tải file thất bại.'); return; }
          btn.textContent = 'Đang lưu…';
        }
        let finished = false;
        await mutateTask(id, t => {
          const k = t.steps.findIndex(s => s.status !== 'done'); if (k < 0) return;
          const s = t.steps[k]; const now = Date.now(); t.log = t.log || [];
          const fx = files.length ? { files } : {};
          const repHere = !completing && (text || !done || files.length);
          if (repHere) {
            s.pct = done ? 100 : +pr.value;
            t.log.unshift(logEntry('report', text, { step: s.name, pct: s.pct, ...fx }));
          }
          if (done) {
            s.status = 'done'; s.pct = 100; s.doneAt = now; s.doneBy = S.me.name;
            t.log.unshift({ ...logEntry('done', completing ? text : '', { step: s.name, ...(repHere ? {} : fx) }), t: now + 1 });
            if (t.steps.every(x => x.status === 'done')) { t.completedAt = now; finished = true; }
          }
        });
        closeModal(); toast(done ? (finished ? 'Công việc đã hoàn thành!' : 'Đã chuyển sang bước tiếp theo.') : 'Đã gửi báo cáo.');
        if (done) notify(id, finished ? 'done' : 'next');
      } catch (err) { btn.disabled = false; btn.textContent = label; toast(errMsg(err)); }
    };
  });
}
function returnDialog(id) {
  const t0 = getTask(id); if (!t0) return;
  const last = t0.steps.map((s, k) => [s, k]).filter(([s]) => s.status === 'done').pop(); if (!last) return;
  openModal(`<h3>Trả lại bước trước</h3><p class="hint">Bước <b>${esc(last[0].name)}</b> sẽ chuyển về trạng thái đang xử lý.</p>
    <div style="margin-top:12px"><label class="f">Lý do trả lại <span class="req">*</span></label><textarea class="in" id="mTx" placeholder="Nội dung cần bổ sung, chỉnh sửa…"></textarea></div>
    <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn warn" data-ok>Trả lại</button></div>`, b => {
    b.querySelector('[data-x]').onclick = closeModal;
    b.querySelector('[data-ok]').onclick = async e => {
      const text = b.querySelector('#mTx').value.trim(); if (!text) { toast('Vui lòng nhập lý do.'); return; }
      e.target.disabled = true;
      try {
        await mutateTask(id, t => {
          const k = t.steps.map(s => s.status).lastIndexOf('done'); if (k < 0) return;
          const s = t.steps[k]; s.status = 'pending'; s.pct = 50; delete s.doneAt; delete s.doneBy; delete t.completedAt;
          t.log = [logEntry('return', text, { step: s.name }), ...(t.log || [])];
        });
        closeModal(); toast('Đã trả lại bước ' + last[0].name);
      } catch (err) { e.target.disabled = false; toast(errMsg(err)); }
    };
  });
}
function editDialog(id) {
  const t0 = clone(getTask(id)); if (!t0) return;
  const rows = t0.steps.map(s => ({ ...s }));
  openModal(`<h3>Chỉnh sửa công việc</h3><p class="hint">Các bước đã hoàn thành được giữ nguyên trạng thái.</p>
    <div class="grid" style="margin-top:12px">
      <div><label class="f">Thuộc công trình</label>${projPick('eJ', t0.projectId || '')}</div>
      <div><label class="f">Tên công việc</label><input class="in" id="eT" value="${esc(t0.title)}"></div>
      <div><label class="f">Nội dung, yêu cầu</label><textarea class="in" id="eD">${esc(t0.desc || '')}</textarea></div>
      <div class="grid g3">
        <div><label class="f">Người thực hiện</label><select class="in" id="eA">${userOptions(t0.assigneeUid)}</select></div>
        <div><label class="f">Mức độ</label><select class="in" id="eP">${Object.entries(PRIO).map(([k, v]) => `<option value="${k}" ${t0.priority === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div><label class="f">Ngày bắt đầu</label><input class="in" type="date" id="eS" value="${esc(t0.start)}"></div>
      </div>
      <div><label class="f">Người phối hợp</label>${coPick('eCo', t0.coUids || [])}</div>
      <label class="chk"><input type="checkbox" id="eW" ${t0.workdays ? 'checked' : ''}> Chỉ tính ngày làm việc</label>
      <div><label class="f">Quy trình xử lý · Hạn hoàn thành: <span id="eDue"></span></label><div id="eSe"></div></div>
    </div>
    <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Lưu thay đổi</button></div>`, b => {
    b.classList.add('wide');
    const se = b.querySelector('#eSe');
    se.addEventListener('duechange', e => b.querySelector('#eDue').textContent = fmtD(e.detail));
    const ed = stepEditor(se, rows, () => b.querySelector('#eS').value || ymd(), () => b.querySelector('#eW').checked);
    b.querySelector('#eS').onchange = ed.updDue; b.querySelector('#eW').onchange = ed.updDue;
    b.querySelector('[data-x]').onclick = closeModal; wireCo(b.querySelector('#eCo'));
    b.querySelector('[data-ok]').onclick = async e => {
      const jv = b.querySelector('#eJ').value.trim(), pj = findProj(jv); if (jv && !pj) { toast('Không tìm thấy công trình – chọn trong danh sách gợi ý.'); return; }
      const steps = validSteps(rows); if (!steps.length) { toast('Quy trình cần ít nhất 1 bước.'); return; }
      const title = b.querySelector('#eT').value.trim(); if (!title) { toast('Nhập tên công việc.'); return; }
      const v = { title, desc: b.querySelector('#eD').value.trim(), assigneeUid: b.querySelector('#eA').value, priority: b.querySelector('#eP').value, start: b.querySelector('#eS').value, workdays: b.querySelector('#eW').checked };
      e.target.disabled = true;
      try {
        await mutateTask(id, t => {
          Object.assign(t, v); if (!t.start) t.start = ymd();
          if (pj) { t.projectId = pj.id; t.project = pj.name; } else { delete t.projectId; delete t.project; }
          const co = coVal(b.querySelector('#eCo')).filter(u => u !== t.assigneeUid); if (co.length) t.coUids = co; else delete t.coUids;
          t.assigneeName = uname(t.assigneeUid, t.assigneeName); t.unit = (S.users[t.assigneeUid] || {}).unit || t.unit || '';
          // keep live step status from server where step ids match
          const live = Object.fromEntries((t.steps || []).map(s => [s.id, s]));
          t.steps = packSteps(steps.map(s => { const l = live[s.id]; return l ? { ...s, status: l.status, pct: l.pct, doneAt: l.doneAt, doneBy: l.doneBy } : { ...s, status: 'pending', pct: 0 }; }));
          if (t.steps.every(x => x.status === 'done')) t.completedAt = t.completedAt || Date.now(); else delete t.completedAt;
          recompute(t);
          t.log = [logEntry('edit', `Cập nhật thông tin / quy trình (${t.steps.length} bước, hạn ${fmtD(t.due)}).`), ...(t.log || [])];
        }, ['title', 'desc', 'assigneeUid', 'assigneeName', 'unit', 'priority', 'start', 'workdays', 'steps', 'due', 'memberUids', 'log', 'completedAt', 'updatedAt', 'projectId', 'project', 'coUids']);
        closeModal(); toast('Đã lưu thay đổi.');
        if (v.assigneeUid && v.assigneeUid !== t0.assigneeUid) notify(id, 'assign');
      } catch (err) { e.target.disabled = false; toast(errMsg(err)); }
    };
  });
}

/* ================= LOOKUP ================= */
/* ===== TÌM KIẾM PHÍA MÁY CHỦ (GĐ 2.3.1) – trên TOÀN BỘ dữ liệu người dùng được phép đọc, không tải cả database =====
   Theo mã (tiền tố, VD "GV2601", "DT2512-AB") và theo đầu tên (không dấu). Mỗi truy vấn giới hạn 20 kết quả và luôn
   kèm điều kiện phạm vi khớp Rules (memberUids / projectId / nhóm đơn tài chính / đơn kho). Tên chứa từ ở giữa: chưa hỗ trợ. */
const nrm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
async function serverSearch(q0) {
  const q = q0.trim(); if (q.length < 2) return [];
  const QC = q.toUpperCase(), QT = nrm(q), C = collection(db, 'tasks'), L = limit(20), out = new Map(), qs = [];
  const rng = (f, v) => [orderBy(f), startAt(v), endAt(v + '\uf8ff'), L];
  if (capAll('task.view') && cap('form.viewAll')) { qs.push(query(C, ...rng('code', QC)), query(C, ...rng('titleN', QT))); }
  else {
    qs.push(query(C, where('memberUids', 'array-contains', S.me.uid), ...rng('code', QC)), query(C, where('memberUids', 'array-contains', S.me.uid), ...rng('titleN', QT)));
    const tv = capValue(S.me, 'task.view'), pids = Object.keys(S.projects || {}).filter(id => tv === 'all' || (['assigned', 'site'].includes(tv) && capCheck(S.me, 'task.view', S.projects[id], S.me.uid)));
    for (let i = 0; i < pids.length; i += 30) { const ch = pids.slice(i, i + 30); qs.push(query(C, where('projectId', 'in', ch), ...rng('code', QC)), query(C, where('projectId', 'in', ch), ...rng('titleN', QT))); }
    if (cap('form.viewFin')) qs.push(query(C, where('kind', '==', 'form'), where('formType', 'in', FIN_FORM_TYPES), ...rng('code', QC)), query(C, where('kind', '==', 'form'), where('formType', '==', 'congtac'), where('hasCost', '==', true), ...rng('code', QC)));
    if (cap('kho.op')) qs.push(query(C, where('formType', 'in', ['mua', 'vattu']), ...rng('code', QC)));
  }
  const res = await Promise.allSettled(qs.map(x => getDocs(x)));
  res.forEach(r => r.status === 'fulfilled' && r.value.docs.forEach(d => out.set(d.id, { ...clone(d.data()), id: d.id })));
  const found = [...out.values()].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 50);
  S._found = [...new Map([...(S._found || []), ...found].map(t => [t.id, t])).values()].slice(-200); S._merge && S._merge();
  return found;
}
/** Số liệu Dashboard tính TRÊN MÁY CHỦ (đếm, không tải tài liệu) cho toàn bộ việc người dùng được thấy theo memberUids / toàn công ty */
async function serverCounts() {
  const C = collection(db, 'tasks'), all = capAll('task.view') && cap('form.viewAll'), base = all ? [] : [where('memberUids', 'array-contains', S.me.uid)], today = ymd();
  const n = async (...w) => (await getCountFromServer(query(C, ...base, ...w))).data().count;
  const [open, overdue, total] = await Promise.all([n(where('completedAt', '==', null)), n(where('completedAt', '==', null), where('due', '<', today)), n()]);
  return { open, overdue, total, scope: all ? 'toàn công ty' : 'việc bạn tham gia', at: Date.now() };
}
function vLookup(a) {
  a.innerHTML = `
    <div class="lk"><div class="card">
      <h2 class="pg">Tra cứu tiến độ công việc</h2>
      <p class="sub" style="margin:0">Nhập mã công việc được cấp khi giao việc.</p>
      <form id="lkF"><input class="in" id="lkQ" placeholder="Mã (VD: GV261119-K7QM, GV2511) hoặc đầu tên công việc" value="${esc(S.lookupQ)}" autocapitalize="characters"><button class="btn" type="submit">Tra cứu</button></form>
    </div></div><div class="lk-res" id="lkR"></div>`;
  const draw = () => {
    const q = S.lookupQ.trim().toUpperCase(), box = $('#lkR'); if (!q) { box.innerHTML = ''; return; }
    let t = S.tasks.find(x => (x.code || '').toUpperCase() === q);
    if (!t) { box.innerHTML = '<div class="card empty">Đang tìm trên máy chủ…</div>';
      serverSearch(S.lookupQ).then(list => { const ex = list.find(x => (x.code || '').toUpperCase() === q);
        if (ex) { S.lookupQ = ex.code; draw(); return; }
        box.innerHTML = list.length ? `<div class="card list-card"><div class="ch"><h3>${list.length} kết quả trên toàn bộ dữ liệu bạn được xem</h3></div><div class="cbody sm">${list.map(x => `<a class="mrow" href="#hs-${esc(x.id)}"><span><span class="code">${esc(x.code || '')}</span> ${esc(x.title || '')}</span><span class="hint">${fmtD(x.due || x.start)}</span></a>`).join('')}</div></div>`
          : `<div class="card empty">Không tìm thấy <b>${esc(S.lookupQ)}</b> trong phạm vi bạn được xem (đã tìm trên máy chủ theo mã và đầu tên).</div>`;
      }).catch(err => { box.innerHTML = `<div class="card empty">${esc(errMsg(err))}</div>`; });
      return; }
    const i = info(t);
    box.innerHTML = `<div class="card pad">
      <div class="row1"><span class="code">${esc(t.code)}</span>${stBadge(i)}</div>
      <div class="ttl">${esc(t.title)}</div>
      <div class="meta" style="margin-bottom:14px"><span>Thực hiện: <b>${esc(uname(t.assigneeUid, t.assigneeName))}</b></span><span>Hạn: <b>${fmtD(t.due)}</b> · ${leftText(i)}</span><span>Tiến độ: <b>${i.pct}%</b></span></div>
      ${stepperHTML(t, i)}
      <div style="margin-top:14px;text-align:right"><a class="btn ghost" href="#hs-${esc(t.id)}">Xem chi tiết →</a></div></div>`;
  };
  $('#lkF').onsubmit = e => { e.preventDefault(); S.lookupQ = $('#lkQ').value; draw(); };
  draw();
}

/* ================= USERS (admin) ================= */
let secAuth = null;
async function getSecAuth() {
  if (secAuth) return secAuth;
  const sec = initializeApp(firebaseConfig, 'secondary');
  secAuth = getAuth(sec); await setPersistence(secAuth, inMemoryPersistence);
  return secAuth;
}
function vUsers(a) {
  S.f.uq = S.f.uq || ''; S.f.uunit = S.f.uunit || ''; S.f.urole = S.f.urole || '';
  const all = Object.values(S.users), units = [...new Set(all.map(u => u.unit).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'vi'));
  a.innerHTML = `<div class="ph"><div><h1>Tài khoản</h1><div class="sub">${all.filter(u => u.active).length} tài khoản đang hoạt động · Quản lý: giao việc & xem tất cả · Nhân viên: chỉ thấy và báo cáo việc của mình</div></div>
      <div class="tools"><button class="btn" id="nU" type="button">${ic('user-plus', 16)}Cấp tài khoản</button></div></div>
    <div class="card list-card"><div class="tb"><div class="sbox">${ic('search', 16)}<input class="in sm" id="uq" type="search" placeholder="Tìm tên, email…" value="${esc(S.f.uq)}"></div>
      <select class="in sm" id="uu" aria-label="Bộ phận"><option value="">Mọi bộ phận</option>${units.map(x => `<option ${S.f.uunit === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
      <select class="in sm" id="ur" aria-label="Vai trò"><option value="">Mọi vai trò</option>${Object.entries(PROF_N).map(([k, v]) => `<option value="${k}" ${S.f.urole === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div><div id="ul"></div></div>`;
  const draw = () => {
    const q = S.f.uq.trim().toLowerCase();
    const list = all.filter(u => (!q || (u.name + ' ' + u.email).toLowerCase().includes(q)) && (!S.f.uunit || u.unit === S.f.uunit) && (!S.f.urole || profOf(u) === S.f.urole))
      .sort((x, y) => (y.active - x.active) || x.name.localeCompare(y.name, 'vi'));
    const work = uid => { const ts = S.tasks.filter(t => !isForm(t) && (t.assigneeUid === uid || (t.steps || []).some(s => s.ownerUid === uid))).map(attrs); return { open: ts.filter(x => !x.done).length, late: ts.filter(x => x.dl === 'late').length }; };
    const RB = { admin: 'b-late', manager: 'b-doing', staff: 'b-gray' };
    $('#ul').innerHTML = list.length ? `<div class="tw"><table class="tbl2 utbl" style="min-width:1060px"><thead><tr><th>Nhân viên</th><th style="width:200px">Email / tên đăng nhập</th><th style="width:140px">Bộ phận</th><th style="width:100px">Vai trò</th><th style="width:112px">Quyền bổ sung</th><th style="width:90px" class="r">Đang xử lý</th><th style="width:76px" class="r">Quá hạn</th><th style="width:112px">Trạng thái</th><th style="width:52px"></th></tr></thead><tbody>
      ${list.map(u => { const w = work(u.uid); return `<tr class="${u.active ? '' : 'off'}"><td><span class="person">${avatar(u.uid, u.name, 'sm')}<span class="ttl2"><b>${esc(u.name)}</b>${u.position ? `<small>${esc(u.position)}</small>` : ''}</span></span></td><td class="mut">${esc(u.email || '')}</td><td>${esc(u.unit || '—')}${isFin() || isAdmin() ? ` <span class="b2 nd ${FIN_CAPS.some(k => capValue(u, k)) ? 'b-wty' : 'b-gray'}">${esc(PROFILES[profOf(u)].n)}</span>` : ''}</td><td><span class="b2 nd ${RB[ROLE_OF(u)] || 'b-gray'}">${esc(PROF_N[profOf(u)])}</span></td><td>${u.kho ? `<span class="b2 nd b-done">${ic('warehouse', 13)} Thủ kho</span>` : '<span class="mut">—</span>'}</td>
        <td class="num r"><b>${w.open}</b></td><td class="num r"><b class="${w.late ? 'c-late' : 'mut'}">${w.late}</b></td><td>${u.active ? '<span class="b2 b-done">Hoạt động</span>' : `<span class="b2 b-gray">${ic('lock', 12)} Đã khóa</span>`}</td>
        <td class="r"><button class="ib sm" data-ed="${esc(u.uid)}" data-tip="Sửa tài khoản" aria-label="Sửa">${ic('pencil', 16)}</button></td></tr>`; }).join('')}</tbody></table></div>
      <div class="mcards">${list.map(u => { const w = work(u.uid); return `<div class="mc" data-ed="${esc(u.uid)}"><div class="r">${person(u.uid, u.name, '')}<span class="sp"></span><span class="b2 nd ${RB[ROLE_OF(u)] || 'b-gray'}">${esc(PROF_N[profOf(u)])}</span></div><div class="r sm">${esc(u.email || '')} · ${esc(u.unit || '—')}${u.kho ? ' · Thủ kho' : ''}</div><div class="r sm">Đang xử lý <b>${w.open}</b> · Quá hạn <b class="${w.late ? 'c-late' : ''}">${w.late}</b><span class="sp"></span>${u.active ? '' : '<span class="b2 b-gray">Đã khóa</span>'}</div></div>`; }).join('')}</div>
      <div class="tfoot"><span>${list.length} tài khoản</span></div>` : `<div class="empty sm"><b>Không có tài khoản phù hợp</b></div>`;
    $$('[data-ed]', $('#ul')).forEach(b => b.onclick = () => editUserDialog(b.dataset.ed));
  };
  $('#nU').onclick = newUserDialog;
  $('#uq').oninput = e => { S.f.uq = e.target.value; draw(); };
  $('#uu').onchange = e => { S.f.uunit = e.target.value; draw(); };
  $('#ur').onchange = e => { S.f.urole = e.target.value; draw(); };
  draw();
}
const profSelect = (cur, dis) => `<select class="in" id="uPf" ${dis ? 'disabled' : ''}>${Object.entries(PROF_N).map(([k, n]) => `<option value="${k}" ${cur === k ? 'selected' : ''} ${isFinProfile(k) && !cap('sys.grantFin') && cur !== k ? 'disabled' : ''}>${n}${isFinProfile(k) ? ' (có tài chính)' : ''}</option>`).join('')}</select>`;
const roleSelect = r => `<select class="in" id="uR">${Object.entries(ROLE).map(([k, v]) => `<option value="${k}" ${r === k ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
function newUserDialog() {
  openModal(`<h3>Cấp tài khoản mới</h3>
    <div class="grid" style="margin-top:12px">
      <div><label class="f">Họ tên <span class="req">*</span></label><input class="in" id="uN"></div>
      <div><label class="f">Tên đăng nhập hoặc email <span class="req">*</span></label><input class="in" id="uE" autocapitalize="none">
        <div class="hint">Gõ <b>linh</b> → đăng nhập bằng <i>linh@${esc(LOGIN_DOMAIN)}</i>. Nên dùng email thật nếu muốn tự đặt lại mật khẩu qua email.</div></div>
      <div><label class="f">Mật khẩu ban đầu <span class="req">*</span></label><input class="in" id="uP" value="${rid(8, 'abcdefghjkmnpqrstuvwxyz23456789')}"><div class="hint">Gửi cho nhân viên; họ có thể tự đổi sau khi đăng nhập.</div></div>
      <div class="grid g2"><div><label class="f">Hồ sơ quyền</label>${profSelect('tc')}<div class="hint">${cap('sys.grantFin') ? '' : 'Hồ sơ có quyền tài chính (BGĐ, Quản lý CT, Kế toán, Thủ kho) chỉ Ban giám đốc gán.'}</div></div><div><label class="f">Bộ phận</label><input class="in" id="uU" placeholder="VD: Thiết kế, Thi công"></div></div>
      <div><label class="f">Chức vụ</label><input class="in" id="uPo" placeholder="VD: Kỹ sư thiết kế, Đội trưởng thi công"></div>
    </div>
    <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Tạo tài khoản</button></div>`, b => {
    b.querySelector('[data-x]').onclick = closeModal; b.querySelector('#uN').focus();
    b.querySelector('[data-ok]').onclick = async e => {
      const name = b.querySelector('#uN').value.trim(), login = b.querySelector('#uE').value.trim(), pw = b.querySelector('#uP').value;
      if (!name || !login) { toast('Nhập họ tên và tên đăng nhập.'); return; }
      if (pw.length < 6) { toast('Mật khẩu cần ít nhất 6 ký tự.'); return; }
      const email = toEmail(login); e.target.disabled = true;
      try {
        const sa = await getSecAuth();
        const cred = await createUserWithEmailAndPassword(sa, email, pw);
        const uid = cred.user.uid; await signOut(sa);
        const pf0 = b.querySelector('#uPf').value; if (isFinProfile(pf0) && !cap('sys.grantFin')) throw new Error('Chỉ Ban giám đốc gán hồ sơ có quyền tài chính.');
        const aid = rid(16), bt = writeBatch(db); bt.set(doc(db, 'perm_audit', aid), { target: uid, targetName: name, by: S.me.uid, at: Date.now(), action: 'create', before: null, after: { profile: pf0, grants: {}, active: true }, reason: 'Cấp tài khoản mới' });
        bt.set(doc(db, 'users', uid), { name, email, profile: pf0, grants: {}, role: ROLE_OF({ profile: pf0 }), permAuditId: aid, unit: b.querySelector('#uU').value.trim(), position: b.querySelector('#uPo').value.trim(), active: true, createdAt: Date.now(), createdBy: S.me.uid });
        await bt.commit();
        closeModal();
        const msg = `Tài khoản hệ thống giao việc ARCOTEK\nTrang: ${location.origin}${location.pathname}\nĐăng nhập: ${login.includes('@') ? email : login}\nMật khẩu: ${pw}`;
        openModal(`<h3>Đã tạo tài khoản</h3><p class="hint">Gửi thông tin này cho ${esc(name)} (qua Zalo):</p>
          <textarea class="in" id="cpT" style="min-height:120px">${esc(msg)}</textarea>
          <div class="mact"><button class="btn ghost" data-x>Đóng</button><button class="btn" data-c>Sao chép</button></div>`, b2 => {
          b2.querySelector('[data-x]').onclick = closeModal;
          b2.querySelector('[data-c]').onclick = async () => { try { await navigator.clipboard.writeText(msg); toast('Đã sao chép.'); } catch { b2.querySelector('#cpT').select(); } };
        });
      } catch (err) { e.target.disabled = false; toast(errMsg(err)); }
    };
  });
}
function editUserDialog(uid) {
  const u = S.users[uid]; if (!u) return;
  const self = uid === S.me.uid, grantFin = cap('sys.grantFin') && !self, pf = profOf(u), g = { ...(u.grants || {}) };
  // Quản trị kỹ thuật không được sửa tài khoản đang có quyền tài chính (tránh nâng / hạ quyền BGĐ, kế toán)
  const lockedForMe = !grantFin && (isFinProfile(pf) || FIN_CAPS.some(k => g[k]));
  const val = v => v === true ? 'true' : v || '';
  const optsFor = t => t === 'flag' ? [['true', 'Có'], ['', 'Không']] : [['all', 'Tất cả CT'], ['assigned', 'CT tham gia'], ['pm', 'CT mình là PM'], ['site', 'CT mình là PM / Chỉ huy trưởng'], ['own', 'Của mình'], ['', 'Không']];
  const row = ([k, , l, t, isF]) => { const def = (PROFILE_CAPS[pf] || {})[k], can = !self && (isF ? grantFin : (grantFin || (isAdmin() && !lockedForMe)));
    return `<tr><td>${esc(l)}${isF ? ' ' + ic('lock', 11) : ''}<small class="mut" style="display:block">${k}</small></td><td class="mut">${def === undefined || def === '' ? 'Không' : SCOPE_L[String(def)] || def}</td><td><select class="in sm" data-g="${k}" ${can ? '' : 'disabled'}><option value="__" ${!(k in g) ? 'selected' : ''}>Theo hồ sơ</option>${optsFor(t).map(([v, n]) => `<option value="${v}" ${k in g && val(g[k]) === v ? 'selected' : ''}>${n}</option>`).join('')}</select></td></tr>`; };
  const groups = [...new Set(CAPDEF.map(c => c[1]))];
  openModal(`<h3>Sửa tài khoản</h3><p class="hint">${esc(u.email)}</p>
    ${lockedForMe ? `<div class="alert2 in" style="margin:8px 0">${ic('lock', 16)}<div>Tài khoản này có quyền tài chính – chỉ Ban giám đốc được sửa quyền hoặc khóa.</div></div>` : ''}
    <div class="grid" style="margin-top:12px">
      <div><label class="f">Họ tên</label><input class="in" id="uN" value="${esc(u.name)}"></div>
      <div class="grid g2"><div><label class="f">Hồ sơ quyền</label>${profSelect(pf, self || lockedForMe || !(grantFin || isAdmin()))}</div><div><label class="f">Bộ phận</label><input class="in" id="uU" value="${esc(u.unit || '')}"></div></div>
      <div><label class="f">Chức vụ</label><input class="in" id="uPo" value="${esc(u.position || '')}"></div>
      <details class="rules2" style="border:1px solid var(--line);border-radius:10px"><summary>${ic('shield-check', 14)} Quyền chi tiết (ngoại lệ so với hồ sơ)</summary>
        <div class="tw nomax" style="margin-top:8px"><table class="tbl2 sm0 fxt"><thead><tr><th>Quyền</th><th style="width:110px">Theo hồ sơ</th><th style="width:160px">Ngoại lệ</th></tr></thead><tbody>
        ${groups.map(gr => `<tr class="grp"><td colspan="3"><b>${esc(gr)}</b></td></tr>` + CAPDEF.filter(c => c[1] === gr).map(row).join('')).join('')}</tbody></table></div>
        <p class="hint">${ic('lock', 11)} = quyền tài chính – chỉ Ban giám đốc cấp. Không ai tự sửa quyền của mình.</p></details>
      ${self ? '' : `<label class="chk"><input type="checkbox" id="uA" ${u.active === false ? 'checked' : ''} ${lockedForMe ? 'disabled' : ''}> Khóa tài khoản (mất mọi quyền ngay)</label>`}
      <div><label class="f">Lý do thay đổi quyền <span class="hint">(ghi vào nhật ký)</span></label><input class="in" id="uWhy" placeholder="VD: Chuyển sang phụ trách công trình Amata"></div>
      <div><button class="btn ghost sm" id="uRs" type="button">Gửi email đặt lại mật khẩu</button></div>
    </div>
    <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Lưu</button></div>`, b => {
    b.querySelector('[data-x]').onclick = closeModal;
    b.querySelector('#uRs').onclick = async () => { try { await sendPasswordResetEmail(auth, u.email); toast('Đã gửi email đặt lại mật khẩu tới ' + u.email); } catch (err) { toast(errMsg(err)); } };
    b.querySelector('[data-ok]').onclick = async e => {
      const upd = { name: b.querySelector('#uN').value.trim() || u.name, unit: b.querySelector('#uU').value.trim(), position: b.querySelector('#uPo').value.trim() };
      const pfSel = b.querySelector('#uPf'), ng = { ...g };
      $$('[data-g]', b).filter(x => !x.disabled).forEach(x => { if (x.value === '__') delete ng[x.dataset.g]; else ng[x.dataset.g] = x.value === 'true' ? true : x.value; });
      const lockBox = b.querySelector('#uA'), nProf = pfSel.disabled ? pf : pfSel.value, nActive = !lockBox || lockBox.disabled ? u.active !== false : !lockBox.checked;
      if (isFinProfile(nProf) && nProf !== pf && !grantFin) { toast('Chỉ Ban giám đốc gán hồ sơ có quyền tài chính.'); return; }
      const changed = nProf !== pf || JSON.stringify(ng) !== JSON.stringify(g) || nActive !== (u.active !== false);
      e.target.disabled = true;
      try {
        const bt = writeBatch(db);
        if (changed) { const aid = rid(16); Object.assign(upd, { profile: nProf, grants: ng, active: nActive, role: ROLE_OF({ profile: nProf }), permAuditId: aid });
          bt.set(doc(db, 'perm_audit', aid), { target: uid, targetName: u.name, by: S.me.uid, at: Date.now(), action: nActive !== (u.active !== false) ? (nActive ? 'unlock' : 'lock') : 'change', before: { profile: pf, grants: g, active: u.active !== false }, after: { profile: nProf, grants: ng, active: nActive }, reason: b.querySelector('#uWhy').value.trim() }); }
        bt.update(doc(db, 'users', uid), upd); await bt.commit(); closeModal(); toast(changed ? 'Đã lưu và ghi nhật ký thay đổi quyền.' : 'Đã lưu.');
      } catch (err) { e.target.disabled = false; toast(errMsg(err)); }
    };
  });
}
function pwDialog() {
  openModal(`<h3>Đổi mật khẩu</h3>
    <div class="grid" style="margin-top:12px">
      <div><label class="f">Mật khẩu hiện tại</label><input class="in" type="password" id="p0" autocomplete="current-password"></div>
      <div><label class="f">Mật khẩu mới (≥ 6 ký tự)</label><input class="in" type="password" id="p1" autocomplete="new-password"></div>
      <div><label class="f">Nhập lại mật khẩu mới</label><input class="in" type="password" id="p2" autocomplete="new-password"></div>
    </div>
    <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Đổi mật khẩu</button></div>`, b => {
    b.querySelector('[data-x]').onclick = closeModal; b.querySelector('#p0').focus();
    b.querySelector('[data-ok]').onclick = async e => {
      const p0 = b.querySelector('#p0').value, p1 = b.querySelector('#p1').value, p2 = b.querySelector('#p2').value;
      if (p1.length < 6) { toast('Mật khẩu mới cần ít nhất 6 ký tự.'); return; }
      if (p1 !== p2) { toast('Mật khẩu nhập lại không khớp.'); return; }
      e.target.disabled = true;
      try {
        await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, p0));
        await updatePassword(auth.currentUser, p1); closeModal(); toast('Đã đổi mật khẩu.');
      } catch (err) { e.target.disabled = false; toast(errMsg(err)); }
    };
  });
}

/* ================= ĐƠN TỪ – ĐỀ XUẤT (biểu mẫu + luồng duyệt) ================= */
const COMPANY = { name: 'CÔNG TY TNHH XÂY DỰNG KỸ THUẬT ARCOTEK', addr: 'Số 100, đường Đồng Khởi, phường Trảng Dài, thành phố Đồng Nai' };
const PAY = ['Chuyển khoản', 'Tiền mặt'];
const COLS = {
  mua: [{ k: 'ten', l: 'Tên hàng hóa / quy cách', t: 'text', w: '38%' }, { k: 'dvt', l: 'ĐVT', t: 'text', w: '9%' }, { k: 'sl', l: 'SL', t: 'num', w: '9%' }, { k: 'gia', l: 'Đơn giá', t: 'money', w: '17%' }, { k: 'tt', l: 'Thành tiền', t: 'calc', w: '17%' }],
  vattu: [{ k: 'ten', l: 'Tên vật tư', t: 'text', w: '36%' }, { k: 'qc', l: 'Quy cách / mã', t: 'text', w: '26%' }, { k: 'dvt', l: 'ĐVT', t: 'text', w: '12%' }, { k: 'sl', l: 'SL', t: 'num', w: '12%' }],
  chungtu: [{ k: 'nd', l: 'Nội dung chi', t: 'text', w: '40%' }, { k: 'so', l: 'Số HĐ / chứng từ', t: 'text', w: '18%' }, { k: 'ngay', l: 'Ngày', t: 'date', w: '16%' }, { k: 'tien', l: 'Số tiền', t: 'money', w: '18%' }],
};
/** Giao diện phân bổ 1 chứng từ cho nhiều công trình / khoản mục (FW-4). rows: [{projectId, cat, amount}] */
function allocEditor(box, rows, getTotal, defCat) {
  const projs = Object.values(S.projects || {}).filter(p => p.status !== 'huy').sort((a, b) => (a.code || '').localeCompare(b.code || ''));
  const dc = () => typeof defCat === 'function' ? defCat() : defCat;
  const draw = () => {
    const tot = getTotal(), sum = rows.reduce((s, r) => s + (Math.round(+r.amount) || 0), 0), left = tot - sum;
    box.innerHTML = `<div class="itbl-wrap"><table class="itbl edit"><thead><tr><th style="width:4%">#</th><th style="width:44%">Công trình</th><th style="width:26%">Khoản mục</th><th style="width:20%" class="num">Số tiền</th><th></th></tr></thead><tbody>
      ${rows.map((r, i) => `<tr><td class="no">${i + 1}</td>
        <td data-l="Công trình"><select class="in" data-ai="${i}" data-af="projectId"><option value="">— Chọn —</option>${projs.map(p => `<option value="${esc(p.id)}" ${r.projectId === p.id ? 'selected' : ''}>${esc(p.code || '')} · ${esc(p.name || '')}</option>`).join('')}</select></td>
        <td data-l="Khoản mục"><select class="in" data-ai="${i}" data-af="cat">${BCATS.map(([k, l]) => `<option value="${k}" ${r.cat === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></td>
        <td data-l="Số tiền"><input class="in num" data-ai="${i}" data-af="amount" inputmode="numeric" value="${r.amount ? (+r.amount).toLocaleString('vi-VN') : ''}"></td>
        <td class="tdel"><button type="button" class="ib del" data-adel="${i}">${ICON.x}</button></td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="3" class="num">Tổng phân bổ / giá trị chứng từ</td><td class="num"><b style="color:${left < 0 ? 'var(--bad)' : 'inherit'}">${fmtMoney(sum)}</b> / ${fmtMoney(tot)}</td><td></td></tr>
      ${left < 0 ? `<tr><td colspan="5" class="num" style="color:var(--bad)">Vượt ${fmtMoney(-left)} – giảm số tiền phân bổ</td></tr>` : rows.length && left > 0 ? `<tr><td colspan="5" class="num hint">Còn ${fmtMoney(left)} chưa phân bổ (không ghi vào chi phí công trình)</td></tr>` : ''}</tfoot></table></div>
      ${rows.length < 10 ? '<button type="button" class="btn ghost sm" data-aadd style="margin-top:8px">+ Thêm dòng phân bổ</button>' : '<div class="hint">Tối đa 10 dòng.</div>'}`;
    $$('[data-ai]', box).forEach(el => { const r = rows[+el.dataset.ai], k = el.dataset.af;
      el.onchange = el.oninput = () => { if (k === 'amount') { const n = parseMoney(el.value); r.amount = n; el.value = n ? n.toLocaleString('vi-VN') : ''; } else r[k] = el.value; if (el.tagName === 'SELECT' || k !== 'amount') draw(); else { const ft = box.querySelector('tfoot b'); if (ft) { const s2 = rows.reduce((s, x) => s + (Math.round(+x.amount) || 0), 0); ft.textContent = fmtMoney(s2); ft.style.color = s2 > getTotal() ? 'var(--bad)' : 'inherit'; } } };
      if (k === 'amount') el.onblur = draw; });
    $$('[data-adel]', box).forEach(x => x.onclick = () => { rows.splice(+x.dataset.adel, 1); draw(); });
    const ad = box.querySelector('[data-aadd]'); if (ad) ad.onclick = () => { const tot2 = getTotal(), s2 = rows.reduce((s, x) => s + (+x.amount || 0), 0); rows.push({ projectId: '', cat: dc() || 'khac', amount: Math.max(0, tot2 - s2) }); draw(); };
  };
  draw();
}
const FORMS = {
  mua: {
    name: 'Đề nghị mua hàng', icon: ic('shopping-cart', 20), lic: 'shopping-cart', desc: 'Mua vật tư, thiết bị, dụng cụ, văn phòng phẩm. Kèm ảnh báo giá / hóa đơn.',
    steps: ['Trưởng bộ phận duyệt', 'Giám đốc duyệt', 'Kế toán thanh toán'],
    fields: [
      { k: 'congtrinh', l: 'Công trình / mục đích sử dụng', t: 'text', req: 1, ph: 'VD: Nhà xưởng ABC – KCN Amata' },
      { k: 'ncc', l: 'Nhà cung cấp đề xuất', t: 'text', ph: 'Tên cửa hàng / công ty, SĐT' },
      { k: 'items', l: 'Danh sách hàng cần mua', t: 'items', cols: 'mua', req: 1, full: 1 },
      { k: 'canngay', l: 'Cần có trước ngày', t: 'date' },
      { k: 'thanhtoan', l: 'Hình thức thanh toán', t: 'select', o: ['Chuyển khoản', 'Tiền mặt', 'Công nợ'] },
      { k: 'nhanhang', l: 'Nhận hàng', t: 'select', o: ['Nhập kho', 'Giao thẳng công trình'] },
      { k: 'alloc', l: 'Phân bổ cho công trình / khoản mục (mua giao thẳng)', t: 'alloc', full: 1 },
      { k: 'lydo', l: 'Lý do / ghi chú', t: 'textarea', full: 1 },
    ],
    files: 'Ảnh báo giá / hóa đơn', total: d => sumItems(d.items, 'mua'),
    sub: d => `${(d.items || []).length} mặt hàng · ${fmtMoney(sumItems(d.items, 'mua'))}`,
  },
  nghi: {
    name: 'Đơn xin nghỉ phép', icon: ic('calendar-days', 20), lic: 'calendar-days', desc: 'Nghỉ phép năm, nghỉ ốm, việc riêng… Tự tính số ngày nghỉ.',
    steps: ['Trưởng bộ phận duyệt', 'Giám đốc duyệt'],
    fields: [
      { k: 'loai', l: 'Loại nghỉ', t: 'select', req: 1, o: ['Nghỉ phép năm', 'Nghỉ ốm', 'Nghỉ việc riêng có lương (cưới, tang…)', 'Nghỉ không lương', 'Khác'] },
      { k: 'songay', l: 'Số ngày nghỉ (không tính Chủ nhật)', t: 'calc', f: d => leaveDays(d) ? leaveDays(d) + ' ngày' : '—' },
      { k: 'tu', l: 'Từ ngày', t: 'date', req: 1 }, { k: 'tubuoi', l: 'Bắt đầu từ buổi', t: 'select', o: ['Sáng', 'Chiều'] },
      { k: 'den', l: 'Đến hết ngày', t: 'date', req: 1 }, { k: 'denbuoi', l: 'Đến hết buổi', t: 'select', o: ['Chiều', 'Sáng'] },
      { k: 'lydo', l: 'Lý do', t: 'textarea', req: 1, full: 1 },
      { k: 'bangiao', l: 'Người nhận bàn giao công việc', t: 'user' },
      { k: 'lienhe', l: 'SĐT liên hệ khi nghỉ', t: 'text', ph: '09xx xxx xxx' },
    ],
    files: 'Giấy tờ kèm theo (giấy khám bệnh, thiệp cưới…)',
    check: d => (d.tu && d.den && d.den < d.tu) ? '"Đến ngày" phải sau "Từ ngày".' : (leaveDays(d) <= 0 ? 'Số ngày nghỉ không hợp lệ.' : ''),
    sub: d => `${fmtD(d.tu)} → ${fmtD(d.den)} · ${leaveDays(d)} ngày`,
  },
  tamung: {
    name: 'Đề nghị tạm ứng', icon: ic('wallet', 20), lic: 'wallet', desc: 'Tạm ứng tiền mua vật tư, chi phí công trình, công tác…',
    steps: ['Trưởng bộ phận duyệt', 'Giám đốc duyệt', 'Kế toán chi tiền'],
    fields: [
      { k: 'sotien', l: 'Số tiền đề nghị tạm ứng', t: 'money', req: 1 },
      { k: 'bangchu', l: 'Bằng chữ', t: 'calc', f: d => d.sotien ? docSo(d.sotien) : '—' },
      { k: 'mucdich', l: 'Mục đích tạm ứng', t: 'textarea', req: 1, full: 1 },
      { k: 'congtrinh', l: 'Công trình', t: 'text' },
      { k: 'hanhoan', l: 'Hạn hoàn ứng / quyết toán', t: 'date' },
      { k: 'hinhthuc', l: 'Hình thức nhận', t: 'select', o: PAY },
      { k: 'stk', l: 'Số tài khoản nhận (nếu chuyển khoản)', t: 'text', ph: 'Số TK – Ngân hàng – Tên chủ TK' },
    ],
    total: d => +d.sotien || 0, sub: d => fmtMoney(d.sotien),
  },
  thanhtoan: {
    name: 'Đề nghị thanh toán / hoàn ứng', icon: ic('receipt', 20), lic: 'receipt', desc: 'Thanh toán chi phí đã chi, quyết toán tạm ứng. Kèm ảnh hóa đơn, chứng từ.',
    steps: ['Trưởng bộ phận duyệt', 'Giám đốc duyệt', 'Kế toán thanh toán'],
    fields: [
      { k: 'noidung', l: 'Nội dung thanh toán', t: 'text', req: 1, ph: 'VD: Hoàn ứng mua vật tư công trình ABC' },
      { k: 'congtrinh', l: 'Công trình', t: 'text' },
      { k: 'items', l: 'Bảng kê chứng từ', t: 'items', cols: 'chungtu', req: 1, full: 1 },
      { k: 'loaichi', l: 'Khoản mục chi phí công trình', t: 'select', o: BCATS.filter(c => c[0] !== 'vt' && c[0] !== 'dp').map(c => c[1]) },
      { k: 'alloc', l: 'Phân bổ chi phí cho công trình / khoản mục', t: 'alloc', full: 1 },
      { k: 'refpo', l: 'Thanh toán cho đề nghị mua hàng (nếu có)', t: 'ref', ref: 'mua', ph: 'Không – chi phí trực tiếp' },
      { k: 'refadv', l: 'Hoàn ứng cho đề nghị tạm ứng (nếu có)', t: 'ref', ref: 'tamung', ph: 'Không' },
      { k: 'datamung', l: 'Số tiền đã tạm ứng (nếu có)', t: 'money' },
      { k: 'chenhlech', l: 'Còn phải thanh toán / (hoàn lại)', t: 'calc', f: d => { const x = sumItems(d.items, 'chungtu') - (+d.datamung || 0); return x >= 0 ? fmtMoney(x) : `(${fmtMoney(-x)}) – nộp lại công ty`; } },
      { k: 'hinhthuc', l: 'Hình thức nhận', t: 'select', o: PAY },
      { k: 'stk', l: 'Số tài khoản nhận (nếu chuyển khoản)', t: 'text', ph: 'Số TK – Ngân hàng – Tên chủ TK' },
    ],
    files: 'Ảnh hóa đơn, chứng từ', filesReq: 1, total: d => sumItems(d.items, 'chungtu'),
    sub: d => `${(d.items || []).length} chứng từ · ${fmtMoney(sumItems(d.items, 'chungtu'))}`,
  },
  vattu: {
    name: 'Đề nghị xuất vật tư', icon: ic('package-open', 20), lic: 'package-open', desc: 'Xuất vật tư, thiết bị PCCC từ kho cho công trình.',
    steps: ['Chỉ huy trưởng / TBP duyệt', 'Thủ kho xuất kho'],
    fields: [
      { k: 'congtrinh', l: 'Công trình nhận', t: 'text', req: 1 },
      { k: 'ngaynhan', l: 'Ngày cần nhận', t: 'date', req: 1 },
      { k: 'items', l: 'Danh sách vật tư', t: 'items', cols: 'vattu', req: 1, full: 1 },
      { k: 'nguoinhan', l: 'Người nhận tại công trình', t: 'text' },
      { k: 'ghichu', l: 'Ghi chú (giao tận nơi, phương tiện…)', t: 'textarea', full: 1 },
    ],
    sub: d => `${d.congtrinh || ''} · ${(d.items || []).length} loại vật tư`,
  },
  congtac: {
    name: 'Đề nghị đi công tác', icon: ic('briefcase-business', 20), lic: 'briefcase-business', desc: 'Đi khảo sát, thi công, nghiệm thu ngoài tỉnh / xa văn phòng.',
    steps: ['Trưởng bộ phận duyệt', 'Giám đốc duyệt'],
    fields: [
      { k: 'diadiem', l: 'Nơi công tác', t: 'text', req: 1 },
      { k: 'nguoidi', l: 'Người đi cùng', t: 'text', ph: 'Họ tên những người đi cùng' },
      { k: 'tu', l: 'Từ ngày', t: 'date', req: 1 }, { k: 'den', l: 'Đến ngày', t: 'date', req: 1 },
      { k: 'mucdich', l: 'Mục đích, nội dung công việc', t: 'textarea', req: 1, full: 1 },
      { k: 'phuongtien', l: 'Phương tiện', t: 'select', o: ['Xe công ty', 'Xe cá nhân', 'Xe khách / taxi', 'Máy bay', 'Khác'] },
      { k: 'chiphi', l: 'Dự trù chi phí', t: 'money' },
    ],
    check: d => (d.tu && d.den && d.den < d.tu) ? '"Đến ngày" phải sau "Từ ngày".' : '',
    total: d => +d.chiphi || 0, sub: d => `${d.diadiem || ''} · ${fmtD(d.tu)} → ${fmtD(d.den)}`,
  },
};
const FORM_ORDER = ['mua', 'nghi', 'tamung', 'thanhtoan', 'vattu', 'congtac'];
const FORM_KEYS = ['steps', 'log', 'completedAt', 'updatedAt', 'rejected', 'cancelled'];

/* ---------- helpers ---------- */
const fmtMoney = n => (Math.round(+n || 0)).toLocaleString('vi-VN') + ' đ';
const parseMoney = s => +String(s || '').replace(/[^\d]/g, '') || 0;
const lineTotal = (r, c) => c === 'mua' ? (+r.sl || 0) * (+r.gia || 0) : c === 'chungtu' ? (+r.tien || 0) : 0;
const sumItems = (rows, c) => (rows || []).reduce((s, r) => s + lineTotal(r, c), 0);
function leaveDays(d) {
  if (!d.tu || !d.den || d.den < d.tu) return 0;
  let n = 0; for (let x = d.tu; x <= d.den; x = addDays(x, 1)) if (parseD(x).getDay() !== 0) n += 2;
  if (parseD(d.tu).getDay() !== 0 && d.tubuoi === 'Chiều') n -= 1;
  if (parseD(d.den).getDay() !== 0 && d.denbuoi === 'Sáng') n -= 1;
  return Math.max(0, n) / 2;
}
function docSo(num) {
  num = Math.round(+num || 0); if (!num) return 'Không đồng';
  const ch = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const doc3 = (x, full) => {
    const t = Math.floor(x / 100), c = Math.floor(x % 100 / 10), d = x % 10, s = [];
    if (full || t) s.push(ch[t] + ' trăm');
    if (c > 1) { s.push(ch[c] + ' mươi'); if (d === 1) s.push('mốt'); else if (d === 4) s.push('tư'); else if (d === 5) s.push('lăm'); else if (d) s.push(ch[d]); }
    else if (c === 1) { s.push('mười'); if (d === 5) s.push('lăm'); else if (d) s.push(ch[d]); }
    else if (d) { if (full || t) s.push('lẻ'); s.push(ch[d]); }
    return s.join(' ');
  };
  const g = []; for (let x = num; x > 0; x = Math.floor(x / 1000)) g.push(x % 1000);
  const unit = i => i === 0 ? '' : i % 3 === 1 ? ' nghìn' : i % 3 === 2 ? ' triệu' : ' tỷ';
  const parts = [];
  for (let i = g.length - 1; i >= 0; i--) { if (!g[i]) { if (i % 3 === 0 && i > 0 && parts.length) parts.push('tỷ'); continue; } parts.push(doc3(g[i], i < g.length - 1) + unit(i)); }
  const s = parts.join(' ').replace(/\s+/g, ' ').replace(/(tỷ )+tỷ/g, 'tỷ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1) + ' đồng';
}
const isForm = t => t && t.kind === 'form';
function fstat(t) {
  const i = info(t);
  if (t.cancelled) return { k: 'cancel', l: 'Đã hủy', c: 'st-pend', i };
  if (t.rejected) return { k: 'reject', l: 'Bị từ chối', c: 'st-late', i };
  if (i.st === 'done') return { k: 'ok', l: 'Đã duyệt', c: 'st-done', i };
  return { k: 'wait', l: `Chờ duyệt ${i.curIdx + 1}/${i.total}`, c: 'st-soon', i };
}
const fClosed = t => !!(t.cancelled || t.rejected || info(t).st === 'done');
const myPending = () => S.tasks.filter(t => isForm(t) && !fClosed(t) && (info(t).cur || {}).ownerUid === S.me.uid);
function fieldText(f, d) {
  if (f.t === 'alloc') return (d.alloc || []).map(a => `${projName({ projectId: a.projectId }) || a.projectId}: ${fmtMoney(a.amount)}`).join('; ');
  const v = d[f.k];
  if (f.t === 'calc') return f.f(d);
  if (f.t === 'money') return v ? fmtMoney(v) : '';
  if (f.t === 'date') return v ? fmtD(v) : '';
  if (f.t === 'ref') { const x = v && S.tasks.find(y => y.id === v); return v ? (x ? x.code : 'Chứng từ ' + v.slice(0, 6) + '… (ngoài phạm vi xem)') : ''; }
  if (f.t === 'user') return v ? uname(v) : '';
  return v == null ? '' : String(v);
}
function itemsText(rows, c) {
  const cols = COLS[c];
  return (rows || []).map((r, i) => `${i + 1}. ` + cols.filter(x => x.t !== 'calc').map(x => x.t === 'money' ? fmtMoney(r[x.k]) : x.t === 'date' ? fmtD(r[x.k]) : (r[x.k] || '')).filter(Boolean).join(' · ') + (c === 'mua' ? ` = ${fmtMoney(lineTotal(r, c))}` : '')).join('\n') +
    (c !== 'vattu' && rows && rows.length ? `\nTổng cộng: ${fmtMoney(sumItems(rows, c))}` : '');
}
function formSummary(type, d) {
  const F = FORMS[type];
  return F.fields.map(f => ({ k: f.l, v: f.t === 'items' ? itemsText(d[f.k], f.cols) : fieldText(f, d) })).filter(x => x.v && x.v !== '—');
}

/* ---------- ITEMS TABLE ---------- */
function itemsEditor(box, rows, c, onChange) {
  const cols = COLS[c];
  if (!rows.length) rows.push({});
  function cell(col, r, i) {
    if (col.t === 'calc') return `<td class="num tcalc" data-l="${col.l}" data-calc="${i}">${fmtMoney(lineTotal(r, c))}</td>`;
    const val = col.t === 'money' ? (r[col.k] ? (+r[col.k]).toLocaleString('vi-VN') : '') : esc(r[col.k] || '');
    const type = col.t === 'date' ? 'date' : 'text', im = col.t === 'num' || col.t === 'money' ? 'decimal' : 'text';
    return `<td data-l="${col.l}" class="c-${col.k}"><input ${c === 'vattu' && col.k === 'ten' ? 'list="dlItems" ' : ''}class="in ${col.t === 'money' || col.t === 'num' ? 'num' : ''}" data-i="${i}" data-c="${col.k}" data-t="${col.t}" type="${type}" inputmode="${im}" value="${val}" placeholder="${col.t === 'text' ? esc(col.l) : ''}"></td>`;
  }
  function draw() {
    const hasTotal = c !== 'vattu';
    box.innerHTML = `<div class="itbl-wrap"><table class="itbl edit it-${c}"><thead><tr><th style="width:4%">#</th>${cols.map(col => `<th style="width:${col.w}">${col.l}</th>`).join('')}<th style="width:5%"></th></tr></thead>
      <tbody>${rows.map((r, i) => `<tr><td class="no">${i + 1}</td>${cols.map(col => cell(col, r, i)).join('')}<td class="tdel"><button type="button" class="ib del" data-del="${i}" title="Xóa dòng">${ICON.x}</button></td></tr>`).join('')}</tbody>
      ${hasTotal ? `<tfoot><tr><td colspan="${cols.length}" class="num"><b>Tổng cộng</b></td><td colspan="2" class="num"><b id="itTotal">${fmtMoney(sumItems(rows, c))}</b></td></tr></tfoot>` : ''}</table></div>
      <button type="button" class="btn ghost sm" data-add style="margin-top:8px">+ Thêm dòng</button>`;
    $$('input', box).forEach(inp => inp.oninput = () => {
      const r = rows[+inp.dataset.i], t = inp.dataset.t;
      if (t === 'money') { const n = parseMoney(inp.value); r[inp.dataset.c] = n; inp.value = n ? n.toLocaleString('vi-VN') : ''; }
      else if (t === 'num') { r[inp.dataset.c] = inp.value.replace(',', '.'); }
      else r[inp.dataset.c] = inp.value;
      if (c === 'vattu' && inp.dataset.c === 'ten') {
        const it = findItem(inp.value); r.itemId = it ? it.uid : '';
        if (it) { const tr = inp.closest('tr'); r.dvt = it.unit || ''; r.qc = r.qc || it.spec || ''; const u = tr.querySelector('[data-c="dvt"]'), q = tr.querySelector('[data-c="qc"]'); if (u) u.value = r.dvt; if (q && !q.value) q.value = r.qc; inp.title = `Tồn kho: ${fmtQ(it.qty)} ${it.unit || ''}`; }
      }
      const cc = box.querySelector(`[data-calc="${inp.dataset.i}"]`); if (cc) cc.textContent = fmtMoney(lineTotal(r, c));
      const tt = box.querySelector('#itTotal'); if (tt) tt.textContent = fmtMoney(sumItems(rows, c));
      onChange && onChange();
    });
    $$('[data-del]', box).forEach(b => b.onclick = () => { rows.splice(+b.dataset.del, 1); if (!rows.length) rows.push({}); draw(); onChange && onChange(); });
    box.querySelector('[data-add]').onclick = () => { rows.push({}); draw(); const l = $$('tbody tr', box).pop(); l && l.querySelector('input').focus(); };
  }
  draw();
}

/* ---------- LIST ---------- */
function vForms(a) {
  const pend = myPending(), approver = isMgr() || pend.length > 0;
  if (!S.f.fscope) S.f.fscope = approver ? 'pending' : 'mine';
  const all = S.tasks.filter(isForm);
  const cnt = { pending: pend.length, mine: all.filter(t => t.assigneeUid === S.me.uid).length, wait: all.filter(t => fstat(t).k === 'wait').length, ok: all.filter(t => fstat(t).k === 'ok').length, reject: all.filter(t => fstat(t).k === 'reject').length, all: all.length };
  const tabs = [['pending', 'Chờ tôi duyệt'], ['mine', 'Đơn của tôi'], ['wait', 'Đang chờ duyệt'], ['ok', 'Đã phê duyệt'], ['reject', 'Bị từ chối'], ...(isMgr() ? [['all', 'Tất cả']] : [])];
  a.innerHTML = `<div class="ph"><div><h1>Đơn từ – Đề xuất</h1><div class="sub">Chọn loại đơn để tạo mới. Đơn chuyển lần lượt tới người duyệt từng bước.</div></div></div>
    <div class="ftypes">${FORM_ORDER.map(k => `<a class="ftype" href="#don-moi-${k}" data-tip="${esc(FORMS[k].desc)}"><span class="fti">${ic(FORMS[k].lic, 20)}</span><span><b>${FORMS[k].name}</b><small>Tạo đơn mới</small></span></a>`).join('')}</div>
    <div class="card list-card"><div class="ch tabs-h"><div class="tabs2">${tabs.map(([k, l]) => `<button type="button" data-fs="${k}" class="${S.f.fscope === k ? 'on' : ''}">${l}<span class="tcn ${k === 'pending' && cnt.pending ? 'red' : ''}">${cnt[k]}</span></button>`).join('')}</div></div>
      <div class="tb"><div class="sbox">${ic('search', 16)}<input class="in sm" id="fq" type="search" placeholder="Lọc theo mã đơn, người đề nghị, nội dung…" value="${esc(S.f.fq || '')}"></div>
        <select class="in sm" id="ft" aria-label="Loại đơn"><option value="">Tất cả loại đơn</option>${FORM_ORDER.map(k => `<option value="${k}" ${S.f.ftype === k ? 'selected' : ''}>${FORMS[k].name}</option>`).join('')}</select></div>
      <div id="fitems"></div></div>`;
  $$('[data-fs]', a).forEach(b => b.onclick = () => { S.f.fscope = b.dataset.fs; vForms(a); });
  $('#fq').oninput = e => { S.f.fq = e.target.value; drawForms(); };
  $('#ft').onchange = e => { S.f.ftype = e.target.value; drawForms(); };
  drawForms();
}
function drawForms() {
  const box = $('#fitems'); if (!box) return;
  const q = (S.f.fq || '').trim().toLowerCase(), sc = S.f.fscope, pend = myPending();
  const rows = S.tasks.filter(isForm)
    .filter(t => sc === 'all' ? true : sc === 'pending' ? pend.includes(t) : sc === 'mine' ? t.assigneeUid === S.me.uid : fstat(t).k === sc)
    .filter(t => !S.f.ftype || t.formType === S.f.ftype)
    .filter(t => !q || [t.code, t.title, uname(t.assigneeUid, t.assigneeName), ...(t.form?.summary || []).map(x => x.v)].join(' ').toLowerCase().includes(q))
    .sort((x, y) => (y.createdAt || 0) - (x.createdAt || 0));
  if (!rows.length) { box.innerHTML = `<div class="empty sm">${ic('inbox', 26)}<b>${sc === 'pending' ? 'Không có đơn nào đang chờ bạn duyệt' : 'Không có đơn phù hợp'}</b></div>`; return; }
  const BC = { wait: 'b-soon', ok: 'b-done', reject: 'b-late', cancel: 'b-gray' };
  const prog = (t, s) => `<span class="apv">${(t.steps || []).map((st, k) => `<i class="${st.status === 'done' ? 'd' : s.k === 'reject' && k === s.i.curIdx ? 'x' : s.k === 'wait' && k === s.i.curIdx ? 'c' : ''}" title="${esc(st.name)} – ${esc(uname(st.ownerUid, st.ownerName))}${st.status === 'done' ? ' (đã duyệt)' : ''}"></i>`).join('')}</span>`;
  box.innerHTML = `<div class="tw"><table class="tbl2 ftbl2" style="min-width:1000px"><thead><tr><th style="width:140px">Mã đơn</th><th>Loại đơn / nội dung</th><th style="width:176px">Người đề nghị</th><th style="width:108px">Ngày gửi</th><th style="width:196px">Tiến trình duyệt</th><th style="width:140px">Trạng thái</th></tr></thead><tbody>
    ${rows.map(t => { const s = fstat(t), F = FORMS[t.formType] || {}, cur = s.i.cur; return `<tr data-href="#hs-${esc(t.id)}" tabindex="0"><td class="code2">${esc(t.code)}</td><td class="ttl2" title="${esc(F.sub ? F.sub(t.form?.data || {}) : '')}"><span class="tl1"><span class="fti sm">${ic(F.lic || 'file-text', 15)}</span>${prBi(t.priority)}<span>${esc(F.name || t.title)}</span></span><small>${esc(F.sub ? F.sub(t.form?.data || {}) : '')}</small></td>
      <td>${person(t.assigneeUid, uname(t.assigneeUid, t.assigneeName))}</td>
      <td class="num">${fmtD(ymd(new Date(t.createdAt)))}<small class="mut">${pad(new Date(t.createdAt).getHours())}:${pad(new Date(t.createdAt).getMinutes())}</small></td>
      <td>${prog(t, s)}<small class="mut">${s.k === 'wait' && cur ? 'Chờ: ' + esc(uname(cur.ownerUid, cur.ownerName)) : s.k === 'reject' ? 'Từ chối bởi ' + esc((t.rejected || {}).by || '') : s.k === 'ok' ? 'Đã duyệt đủ ' + s.i.total + ' bước' : ''}</small></td>
      <td class="stc"><span class="b2 ${BC[s.k]}">${s.l}</span></td></tr>`; }).join('')}</tbody></table></div>
    <div class="mcards">${rows.map(t => { const s = fstat(t), F = FORMS[t.formType] || {}; return `<a class="mc" href="#hs-${esc(t.id)}"><div class="r"><span class="code2">${esc(t.code)}</span><span class="sp"></span><span class="b2 ${BC[s.k]}">${s.l}</span></div><b>${esc(F.name || t.title)}</b><div class="r">${person(t.assigneeUid, uname(t.assigneeUid, t.assigneeName))}<span class="sp"></span>${fmtD(ymd(new Date(t.createdAt)))}</div><div class="r sm">${esc(F.sub ? F.sub(t.form?.data || {}) : '')}</div>${prog(t, s)}</a>`; }).join('')}</div>`;
  $$('tr[data-href]', box).forEach(r => { r.onclick = () => go(r.dataset.href.slice(1)); r.onkeydown = e => { if (e.key === 'Enter') go(r.dataset.href.slice(1)); }; });
}

/* ---------- NEW FORM ---------- */
const PFORMS = ['mua', 'vattu', 'tamung', 'thanhtoan', 'congtac'];
function vFormNew(a) {
  const type = S.param, F = FORMS[type];
  if (!F) { go('don-tu'); return; }
  const data = { items: [] };
  let saved = []; try { saved = JSON.parse(localStorage.getItem('gv_appr_' + type) || '[]'); } catch {}
  const others = activeUsers().filter(u => u.uid !== S.me.uid);
  const fieldHTML = f => {
    const req = f.req ? ' <span class="req">*</span>' : '';
    const lab = `<label class="f">${f.l}${req}</label>`;
    let inp = '';
    if (f.t === 'text') inp = `<input class="in" data-k="${f.k}" placeholder="${esc(f.ph || '')}">`;
    else if (f.t === 'textarea') inp = `<textarea class="in" data-k="${f.k}" placeholder="${esc(f.ph || '')}"></textarea>`;
    else if (f.t === 'date') inp = `<input class="in" type="date" data-k="${f.k}">`;
    else if (f.t === 'money') inp = `<div class="money"><input class="in num" data-k="${f.k}" data-t="money" inputmode="numeric" placeholder="0"><span>đ</span></div>`;
    else if (f.t === 'ref') inp = `<select class="in" data-k="${f.k}"><option value="">— ${esc(f.ph || 'Không')} —</option>${S.tasks.filter(x => isForm(x) && x.formType === f.ref && fstat(x).k === 'ok' && (f.ref !== 'tamung' || x.assigneeUid === S.me.uid)).sort((a2, b2) => (b2.createdAt || 0) - (a2.createdAt || 0)).slice(0, 200).map(x => `<option value="${esc(x.id)}">${esc(x.code)} · ${esc(((x.form.data || {}).noidung || (x.form.data || {}).lydo || (x.form.data || {}).congtrinh || '').slice(0, 60))} · ${fmtMoney(x.form.total || +(x.form.data || {}).sotien || 0)}</option>`).join('')}</select><div class="hint">Liên kết bằng mã chứng từ (ID) – không nhập tay số đơn</div>`;
    else if (f.t === 'select') inp = `<select class="in" data-k="${f.k}">${f.req ? '<option value="">— Chọn —</option>' : ''}${f.o.map(o => `<option>${esc(o)}</option>`).join('')}</select>`;
    else if (f.t === 'user') inp = `<select class="in" data-k="${f.k}">${userOptions('', '— Chọn người —')}</select>`;
    else if (f.t === 'calc') inp = `<div class="calcv" data-calc-k="${f.k}">—</div>`;
    else if (f.t === 'items') inp = `<div data-items="${f.k}"></div>`;
    else if (f.t === 'alloc') inp = `<div data-alloc="${f.k}"></div><div class="hint">Một chứng từ có thể chia cho nhiều công trình và nhiều khoản mục. Để trống = toàn bộ cho công trình đã chọn ở trên. Tổng phân bổ không được vượt giá trị chứng từ (máy chủ kiểm tra lại).</div>`;
    return `<div class="${f.full ? 'ffull' : ''}">${lab}${inp}</div>`;
  };
  a.innerHTML = `
    ${type === 'vattu' ? itemsDatalist() : ''}<div class="crumb"><a href="#don-tu">← Đơn từ</a> / Tạo đơn mới</div>
    <h2 class="pg">${F.icon} ${F.name}</h2><p class="sub">${F.desc}</p>
    <form id="fForm" class="grid" novalidate>
      <div class="card pad">
        <div class="ginfo"><div><span>Người đề nghị</span><b>${esc(S.me.name)}</b></div><div><span>Bộ phận</span><b>${esc(S.me.unit || '—')}</b></div><div><span>Ngày lập</span><b>${fmtD(ymd())}</b></div>
          <div><span>Mức độ</span><select class="in" id="fPrio"><option value="normal">Bình thường</option><option value="urgent">Gấp</option><option value="hot">Hỏa tốc</option></select></div></div>
        ${PFORMS.includes(type) ? `<div class="fg" style="margin:14px 0 4px"><label class="f">Thuộc công trình${type === 'vattu' ? ' <span class="req">*</span>' : ''}</label>${projPick('fProj', (S.formPre || {}).projectId || '', 'Gõ mã hoặc tên công trình…')}</div>` : ''}
        <div class="fgrid2">${F.fields.map(fieldHTML).join('')}</div>
        ${UPLOAD_URL ? `<div style="margin-top:14px"><label class="f">${F.files || 'Đính kèm file'}${F.filesReq ? ' <span class="req">*</span>' : ''}</label>
          <label class="btn ghost sm" style="cursor:pointer"><input type="file" id="mF" multiple hidden accept="${F.filesReq || F.files?.includes('Ảnh') ? 'image/*,application/pdf,.doc,.docx,.xls,.xlsx' : ''}">${ic('camera', 16)}Chụp / chọn file</label>
          <div id="mFL" class="hint"></div></div>` : ''}
      </div>
      <div class="card pad">
        <div class="sec-h"><h3>Người duyệt</h3><span class="hint">Đơn đi lần lượt từ trên xuống. Để trống bước nào thì bỏ qua bước đó.</span></div>
        <div class="appr">${F.steps.map((n, i) => `<div class="apr"><span class="no">${i + 1}</span><span class="an">${esc(n)}</span>
          <select class="in" data-appr="${i}"><option value="">— Bỏ qua bước này —</option>${others.map(u => `<option value="${esc(u.uid)}" ${saved[i] === u.uid ? 'selected' : ''}>${esc(u.name)}${u.unit ? ' – ' + esc(u.unit) : ''} (${esc(PROF_N[profOf(u)])})</option>`).join('')}</select></div>`).join('')}</div>
      </div>
      <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap"><a class="btn ghost" href="#don-tu">Hủy</a><button class="btn" type="submit">Gửi đơn</button></div>
    </form>`;
  const f = $('#fForm');
  const read = () => {
    $$('[data-k]', f).forEach(el => { data[el.dataset.k] = el.dataset.t === 'money' ? parseMoney(el.value) : el.value.trim(); });
    $$('[data-calc-k]', f).forEach(el => { const fd = F.fields.find(x => x.k === el.dataset.calcK); el.textContent = fd.f(data); });
  };
  $$('[data-k]', f).forEach(el => {
    el.addEventListener('input', () => { if (el.dataset.t === 'money') { const n = parseMoney(el.value); el.value = n ? n.toLocaleString('vi-VN') : ''; } read(); });
    el.addEventListener('change', read);
  });
  $$('[data-items]', f).forEach(box => { const fd = F.fields.find(x => x.k === box.dataset.items); data[fd.k] = []; itemsEditor(box, data[fd.k], fd.cols, read); });
  const allocRows = []; $$('[data-alloc]', f).forEach(box => allocEditor(box, allocRows, () => (F.total ? F.total(data) : 0), type === 'mua' ? 'vt' : () => catOf(data.loaichi)));
  const getPicked = wirePicker(f);
  const fpj = $('#fProj'), ctIn = f.querySelector('[data-k="congtrinh"]');
  const fpChk = () => { if (!fpj) return null; const v = fpj.value.trim(), p = findProj(v), h = $('#fProjH'); if (!v) { h.textContent = ''; return null; } if (!p) { h.innerHTML = ic('circle-alert', 13) + ' Không tìm thấy công trình – chọn trong gợi ý.'; h.className = 'ferr'; return undefined; } h.innerHTML = `${ic('check', 13)} ${esc(p.client || '')}`; h.className = 'hint ok'; if (ctIn && (!ctIn.value || ctIn.dataset.auto)) { ctIn.value = p.name; ctIn.dataset.auto = 1; } return p; };
  if (fpj) { fpj.addEventListener('change', () => { fpChk(); read(); }); fpj.addEventListener('input', () => { if (findProj(fpj.value)) { fpChk(); read(); } }); fpChk(); }
  S.formPre = null;
  read();
  f.onsubmit = async e => {
    e.preventDefault(); read();
    const fp = fpChk(); if (fp === undefined) { toast('Công trình chưa đúng – chọn trong danh sách gợi ý.'); fpj.focus(); return; }
    if (type === 'vattu' && !fp) { toast('Chọn công trình nhận vật tư.'); fpj.focus(); return; }
    if (fp) { data.projectId = fp.id; data.projectCode = fp.code; if (!data.congtrinh) data.congtrinh = fp.name; }
    for (const fd of F.fields) {
      if (!fd.req) continue;
      if (fd.t === 'items') { data[fd.k] = (data[fd.k] || []).filter(r => Object.values(r).some(v => String(v).trim())); if (!data[fd.k].length) { toast(`Vui lòng nhập "${fd.l}".`); return; } }
      else if (!data[fd.k]) { toast(`Vui lòng nhập "${fd.l}".`); const el = f.querySelector(`[data-k="${fd.k}"]`); el && el.focus(); return; }
    }
    for (const fd of F.fields) if (fd.t === 'items') data[fd.k] = (data[fd.k] || []).filter(r => Object.values(r).some(v => String(v).trim()));
    // số lượng / đơn giá lưu dạng SỐ (Rules so khớp SL đặt với sổ theo dõi nhận hàng)
    for (const fd of F.fields) if (fd.t === 'items') (data[fd.k] || []).forEach(r => (COLS[fd.cols] || []).forEach(c => { if (c.t === 'num' && r[c.k] !== undefined && r[c.k] !== '') r[c.k] = +parseQ(String(r[c.k])) || 0; if (c.t === 'money' && typeof r[c.k] === 'string') r[c.k] = parseMoney(r[c.k]); }));
    if (ALLOC_TYPES.includes(type)) {
      const tot = F.total ? F.total(data) : 0, needs = type === 'thanhtoan' ? !data.refpo : data.nhanhang === 'Giao thẳng công trình';
      try {
        const rows = allocRows.filter(r => r.projectId || +r.amount);
        data.alloc = !needs ? [] : rows.length ? allocBuild(rows, tot) : fp ? allocBuild([{ projectId: fp.id, cat: type === 'mua' ? 'vt' : catOf(data.loaichi), amount: tot }], tot) : [];
      } catch (err) { toast(err.message); return; }
      if (type === 'mua' && needs && !data.alloc.length) { toast('Mua giao thẳng công trình: chọn công trình (hoặc nhập phân bổ).'); return; }
    }
    const msg = F.check && F.check(data); if (msg) { toast(msg); return; }
    const picked = getPicked();
    if (F.filesReq && UPLOAD_URL && !picked.length) { toast(`Vui lòng đính kèm ${F.files.toLowerCase()}.`); return; }
    const appr = $$('[data-appr]', f).map(s => s.value);
    if (!appr.some(Boolean)) { toast('Chọn ít nhất 1 người duyệt.'); return; }
    try { localStorage.setItem('gv_appr_' + type, JSON.stringify(appr)); } catch {}
    const steps = F.steps.map((n, i) => ({ n, u: appr[i] })).filter(x => x.u);
    const t = {
      kind: 'form', formType: type, code: 'DT' + newCode().slice(2), title: `${F.name} – ${S.me.name}`, titleN: nrm(`${F.name} – ${S.me.name} ${data.noidung || data.congtrinh || data.lydo || ''}`), completedAt: null, desc: '',
      assignerUid: S.me.uid, assignerName: S.me.name, assigneeUid: S.me.uid, assigneeName: S.me.name, unit: S.me.unit || '',
      priority: $('#fPrio').value, start: ymd(), workdays: true, createdAt: Date.now(), updatedAt: Date.now(),
      form: { type, data: clone(data), summary: formSummary(type, data), total: F.total ? F.total(data) : 0 },
      ...(type === 'congtac' ? { hasCost: (F.total ? F.total(data) : 0) > 0 } : {}),
      steps: packSteps(steps.map(x => ({ name: x.n, ownerUid: x.u, days: 1, status: 'pending', pct: 0 }))),
      log: [logEntry('create', `Gửi ${F.name.toLowerCase()}.`)],
    };
    recompute(t);
    const id = rid(14), btn = f.querySelector('[type=submit]'), label = btn.textContent; btn.disabled = true;
    try { await setDoc(doc(db, 'tasks', id), t); }
    catch (err) { toast(errMsg(err)); btn.disabled = false; return; }
    if (picked.length) {
      try {
        const files = await uploadAll(id, picked, btn);
        btn.textContent = 'Đang lưu…';
        await mutateTask(id, x => { x.log = (x.log || []).map(l => l.type === 'create' ? { ...l, files } : l); }, ['log', 'updatedAt']);
      } catch (err) { btn.textContent = label; toast(`Đã gửi đơn nhưng chưa đính kèm được file: ${err.message || errMsg(err)} – có thể bổ sung sau.`); }
    }
    toast(`Đã gửi đơn · Mã ${t.code}`); go('hs-' + id); notify(id, 'next');
  };
}

/* ---------- DETAIL ---------- */
function formContentHTML(t) {
  const F = FORMS[t.formType] || { fields: [] }, d = (t.form && t.form.data) || {};
  const rowsHTML = F.fields.map(f => {
    if (f.t === 'alloc') { const al = d.alloc || []; if (!al.length) return '';
      return `<tr><td class="fk">${f.l}</td><td class="fv">${al.map(a => `${esc(projName({ projectId: a.projectId }) || a.projectId)} · ${esc(BCAT_N[a.cat] || a.cat)} · <b>${fmtMoney(a.amount)}</b>`).join('<br>')}</td></tr>`; }
    if (f.t === 'items') {
      const cols = COLS[f.cols], rows = d[f.k] || [];
      return `<tr><td colspan="2" class="fit"><div class="fk">${f.l}</div><div class="itbl-wrap"><table class="itbl view"><thead><tr><th>#</th>${cols.map(c => `<th>${c.l}</th>`).join('')}</tr></thead><tbody>
        ${rows.map((r, i) => `<tr><td class="no">${i + 1}</td>${cols.map(c => `<td class="${['money', 'calc', 'num'].includes(c.t) ? 'num' : ''}">${c.t === 'calc' ? fmtMoney(lineTotal(r, f.cols)) : c.t === 'money' ? fmtMoney(r[c.k]) : c.t === 'date' ? fmtD(r[c.k]) : esc(r[c.k] || '')}</td>`).join('')}</tr>`).join('')}</tbody>
        ${f.cols !== 'vattu' ? `<tfoot><tr><td colspan="${cols.length}" class="num"><b>Tổng cộng</b></td><td class="num"><b>${fmtMoney(sumItems(rows, f.cols))}</b></td></tr><tr><td colspan="${cols.length + 1}" class="num"><i>Bằng chữ: ${docSo(sumItems(rows, f.cols))}</i></td></tr></tfoot>` : ''}</table></div></td></tr>`;
    }
    const v = fieldText(f, d); if (!v || v === '—') return '';
    return `<tr><td class="fk">${f.l}</td><td class="fv">${esc(v)}</td></tr>`;
  }).join('');
  return `<table class="ftbl">${rowsHTML}</table>`;
}
/* Mua giao thẳng: lịch sử thực nhận, xác nhận nhận hàng (nhiều lần / thiếu / trả lại / đổi giá), đóng đơn */
function drawPoRcv(box, t) {
  const d = t.form.data, p = getP(d.projectId), can = p && (cap('fin.actual.confirm', p) || cap('fin.actual.edit', p));
  if (!p || !(cap('fin.actual.view', p) || can)) { box.innerHTML = `<div class="hint">${ic('lock', 12)} Thông tin thực nhận chỉ hiện với người có quyền chi phí của công trình.</div>`; return; }
  Promise.all([getDocs(query(collection(db, 'receipts'), where('poId', '==', t.id), where('mode', '==', 'site'), where('projectId', '==', d.projectId))), getDocs(collection(db, 'po_track', t.id, 'lines'))]).then(([sn, tsn]) => {
    const R = sn.docs.map(x => ({ ...x.data(), id: x.id })).sort((a2, b2) => a2.at - b2.at); R.forEach(r => (S.receipts = S.receipts || {})[r.id] = r);
    const got = {}; tsn.docs.forEach(x => got[+x.id] = x.data().rcv);              // lũy kế đã ghi (theo dòng, máy chủ kiểm)
    const items = (d.items || []).map((r, i) => ({ i, ten: r.ten, dvt: r.dvt, sl: +parseQ(String(r.sl ?? '')) || 0, gia: +r.gia || 0, got: got[i] || 0 }));
    const totRcv = R.reduce((s2, r) => s2 + rcvVal(r), 0);
    box.innerHTML = `<div class="card list-card" style="margin-top:12px"><div class="ch"><h3>Thực nhận hàng (mua giao thẳng)</h3><span class="hint">Chi phí vật tư công trình chỉ ghi khi xác nhận thực nhận</span><span class="sp"></span>${can ? `<button class="btn sm" id="rcvAdd">${ic('package-check', 15)}Xác nhận thực nhận</button><button class="btn ghost sm" id="poClose">Đóng đơn / hủy phần còn lại</button>` : ''}</div>
      <div class="tw"><table class="tbl2 sm0"><thead><tr><th>Vật tư</th><th class="r" style="width:90px">Đặt</th><th class="r" style="width:110px">Đã nhận</th><th class="r" style="width:100px">Còn thiếu</th></tr></thead><tbody>${items.map(x => `<tr><td>${esc(x.ten)}</td><td class="num r">${fmtQ(x.sl)} ${esc(x.dvt || '')}</td><td class="num r">${fmtQ(x.got)}</td><td class="num r ${x.sl - x.got > 0 ? 'c-soon' : 'c-ok'}">${fmtQ(Math.max(0, x.sl - x.got))}</td></tr>`).join('')}</tbody></table></div>
      ${R.length ? `<div class="cbody sm">${R.map(r => `<div class="mrow"><span>${fmtT(r.at)} · ${esc(uname(r.by))} · <span class="b2 ${(RCV_ST[r.status] || RCV_ST.xong)[1]}">${(RCV_ST[r.status] || RCV_ST.xong)[0]}</span>${r.plan ? ` ${r.nDone ?? (r.status === 'xong' ? r.plan.length : 0)}/${r.plan.length} dòng` : ''}${r.note ? ' · ' + esc(r.note) : ''}${r.closeReason ? ' · ' + esc(r.closeReason) : ''}</span><b class="${rcvVal(r) < 0 ? 'c-ok' : ''}">${fmtMoney(rcvVal(r))}</b></div>`).join('')}<div class="mrow"><span><b>Tổng giá trị đã thực nhận</b></span><b>${fmtMoney(totRcv)}</b></div></div>` : '<div class="empty sm"><b>Chưa xác nhận thực nhận lần nào</b></div>'}</div>`;
    $('#rcvAdd') && ($('#rcvAdd').onclick = () => openModal(`<h3>Xác nhận thực nhận</h3><p class="hint">Nhập số lượng thực nhận lần này (số âm = trả lại nhà cung cấp) và đơn giá thực tế (nếu khác giá đặt).</p>
      <div class="tw"><table class="tbl2 sm0"><thead><tr><th>Vật tư</th><th class="r" style="width:90px">Còn thiếu</th><th style="width:110px">SL nhận</th><th style="width:140px">Đơn giá</th></tr></thead><tbody>${items.map(x => `<tr><td>${esc(x.ten)}</td><td class="num r">${fmtQ(Math.max(0, x.sl - x.got))}</td><td><input class="in sm num" data-rq="${x.i}" inputmode="decimal" value="${Math.max(0, x.sl - x.got) || ''}"></td><td><input class="in sm num" data-rp="${x.i}" inputmode="numeric" value="${x.gia ? x.gia.toLocaleString('vi-VN') : ''}"></td></tr>`).join('')}</tbody></table></div>
      <div style="margin-top:8px"><label class="f">Ghi chú (số biên bản giao nhận…)</label><input class="in" id="rcvN"></div><div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Xác nhận</button></div>`, b => {
      b.querySelector('[data-x]').onclick = closeModal;
      b.querySelector('[data-ok]').onclick = async e => { const L = items.map(x => ({ i: x.i, qty: parseFloat(String(b.querySelector(`[data-rq="${x.i}"]`).value).replace(',', '.')) || 0, price: parseMoney(b.querySelector(`[data-rp="${x.i}"]`).value) }));
        e.target.disabled = true; try { const r = await postReceipt(t, L, b.querySelector('#rcvN').value.trim()); closeModal(); toast('Đã ghi nhận chi phí thực nhận ' + fmtMoney(r.total)); drawPoRcv(box, t); } catch (err) { e.target.disabled = false; toast(err.message || errMsg(err)); } }; }));
    $('#poClose') && ($('#poClose').onclick = () => openModal(`<h3>Đóng đơn mua</h3><p class="hint">Phần cam kết chưa nhận sẽ được giải phóng bằng một bút toán cam kết âm. Không xóa đơn, không xóa bút toán.</p><div><label class="f">Lý do</label><input class="in" id="pcW" placeholder="VD: NCC giao thiếu, hủy phần còn lại"></div><div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Đóng đơn</button></div>`, b => {
      b.querySelector('[data-x]').onclick = closeModal; b.querySelector('[data-ok]').onclick = async () => { try { await closePO(t, b.querySelector('#pcW').value.trim()); closeModal(); toast('Đã đóng đơn.'); } catch (err) { toast(err.message || errMsg(err)); } }; }));
  }).catch(err => { box.innerHTML = `<div class="hint">${esc(errMsg(err))}</div>`; });
}
/** Nhận hàng theo đơn mua (cả nhập kho và giao thẳng): lũy kế theo dòng; phiếu đang ghi dở; đề nghị nhận vượt theo dòng; BGĐ duyệt */
function drawPoTrack(box, t) {
  const d = t.form.data || {}, it = d.items || [], canReq = cap('kho.op') || capAny('fin.actual.confirm') || capAny('fin.actual.edit'), isB = cap('fin.estimate.approve'), site = d.nhanhang === 'Giao thẳng công trình';
  const rq = site ? (d.projectId && capAny('fin.actual.view') ? query(collection(db, 'receipts'), where('poId', '==', t.id), where('mode', '==', 'site'), where('projectId', '==', d.projectId)) : null)
    : (cap('kho.op') || cap('kho.price') ? query(collection(db, 'receipts'), where('poId', '==', t.id), where('mode', '==', 'kho')) : null);
  Promise.all([getDocs(collection(db, 'po_track', t.id, 'lines')), getDocs(query(collection(db, 'po_over'), where('poId', '==', t.id))), rq ? getDocs(rq).catch(() => ({ docs: [] })) : { docs: [] }]).then(([ts, os, rs]) => {
    const tr = {}; ts.docs.forEach(x => tr[+x.id] = x.data());
    const L = it.map((r, i) => ({ i, ten: r.ten || 'Dòng ' + (i + 1), ...(tr[i] || { ord: ordOf(t, i), rcv: 0, extra: 0 }) }));
    const ovs = os.docs.map(x => ({ ...x.data(), id: x.id })).sort((a2, b2) => b2.at - a2.at), RS = rs.docs.map(x => ({ ...x.data(), id: x.id })).sort((a2, b2) => b2.at - a2.at);
    const pend = RS.filter(r => r.status === 'dang-ghi'), noMv = RS.filter(r => r.mode === 'kho' && ['xong', 'mot-phan'].includes(r.status) && !r.stockMoveId);
    const stale = r => r.ts && typeof r.ts.toMillis === 'function' ? Date.now() - r.ts.toMillis() > 24 * 3600e3 : Date.now() - (r.at || 0) > 24 * 3600e3;
    const OS = { pending: ['Chờ BGĐ duyệt', 'b-soon'], approved: ['Đã duyệt', 'b-done'], rejected: ['Từ chối', 'b-over'] };
    box.innerHTML = `<div class="card list-card" style="margin-top:12px"><div class="ch"><h3>Nhận hàng theo đơn mua</h3><span class="hint">${site ? 'Giao thẳng công trình' : 'Nhập kho – phiếu nhập chọn đơn mua này'} · ${it.length} dòng · tối đa 100% SL đặt, vượt phải được BGĐ duyệt</span><span class="sp"></span>${canReq ? '<button class="btn ghost sm" id="ovReq">Đề nghị nhận vượt</button>' : ''}</div>
      <div class="tw"><table class="tbl2 sm0"><thead><tr><th>Hàng</th><th class="r" style="width:90px">Đặt</th><th class="r" style="width:100px">Vượt đã duyệt</th><th class="r" style="width:100px">Đã nhận</th><th class="r" style="width:100px">Còn được nhận</th></tr></thead><tbody>
        ${L.map(x => `<tr><td>${esc(x.ten)}</td><td class="num r">${fmtQ(x.ord)}</td><td class="num r">${x.extra ? fmtQ(x.extra) : '—'}</td><td class="num r">${fmtQ(x.rcv)}</td><td class="num r">${fmtQ(Math.max(0, x.ord + x.extra - x.rcv))}</td></tr>`).join('')}</tbody></table></div>
      ${pend.length ? `<div class="cbody sm">${pend.map(r => `<div class="mrow"><span><span class="b2 b-soon">Đang ghi dở</span> ${fmtT(r.at)} · ${esc(uname(r.by))} · đã ghi ${r.nDone || 0}/${r.plan.length} dòng${stale(r) ? ' · <b class="c-over">quá 24 giờ</b>' : ''}</span><span>${r.by === S.me.uid ? `<button class="btn xs" data-rres="${r.id}">Tiếp tục ghi</button> <button class="btn xs ghost" data-rcl="${r.id}">${r.nDone ? 'Đóng phần đã nhận' : 'Hủy phiếu'}</button>` : isB && stale(r) ? `<button class="btn xs ghost" data-rcl="${r.id}">Đóng phiếu quá hạn</button>` : ''}</span></div>`).join('')}</div>` : ''}
      ${noMv.length && cap('kho.op') ? `<div class="cbody sm">${noMv.map(r => `<div class="mrow"><span><span class="b2 b-soon">Đã nhận, chưa lập phiếu kho</span> ${fmtT(r.at)} · ${r.plan.length} dòng</span><button class="btn xs" data-rmv="${r.id}">Lập phiếu nhập kho</button></div>`).join('')}</div>` : ''}
      ${ovs.length ? `<div class="cbody sm">${ovs.map(o => `<div class="mrow"><span><span class="b2 ${OS[o.status][1]}">${OS[o.status][0]}</span> ${fmtT(o.at)} · ${esc(o.byName || uname(o.by))} · ${esc((it[o.line] || {}).ten || '#' + (o.line + 1))} +${fmtQ(o.qty)} · Lý do: ${esc(o.reason)}${o.aBy ? ' · ' + esc(uname(o.aBy)) : ''}</span>${o.status === 'pending' && isB && o.by !== S.me.uid ? `<span><button class="btn xs green" data-ova="${o.id}">Duyệt</button> <button class="btn xs ghost" data-ovr="${o.id}">Từ chối</button></span>` : ''}</div>`).join('')}</div>` : ''}</div>`;
    $$('[data-rres]', box).forEach(b => b.onclick = async () => { const t0 = b.textContent; b.disabled = true; b.textContent = 'Đang ghi… (tối đa ~20 giây)'; try { await resumeReceipt(t, pend.find(r => r.id === b.dataset.rres)); toast('Đã ghi tiếp đủ các dòng.'); drawPoTrack(box, t); } catch (err) { b.disabled = false; b.textContent = t0; toast(err.message || errMsg(err)); } });   // GĐ 2.3.4: có thời hạn – không quay vô hạn
    $$('[data-rcl]', box).forEach(b => b.onclick = () => { const r = pend.find(x => x.id === b.dataset.rcl);
      openModal(`<h3>${r.nDone ? 'Đóng phần đã nhận' : 'Hủy phiếu nhận'}</h3><p class="hint">${r.nDone ? `Giữ ${r.nDone}/${r.plan.length} dòng đã ghi (chi phí + lũy kế), dừng các dòng còn lại.` : 'Phiếu chưa ghi dòng nào: hủy để không còn phiếu rỗng. Lịch sử được giữ.'} Không xóa dữ liệu.</p><label class="f">Lý do <span class="req">*</span></label><input class="in" id="rclW"><div class="mact"><button class="btn ghost" data-x>Thôi</button><button class="btn" data-ok>Xác nhận</button></div>`, m => {
        m.querySelector('[data-x]').onclick = closeModal; m.querySelector('[data-ok]').onclick = async e => { e.target.disabled = true; try { await closeReceipt(r, m.querySelector('#rclW').value); closeModal(); toast('Đã đóng phiếu.'); drawPoTrack(box, t); } catch (err) { e.target.disabled = false; toast(err.message || errMsg(err)); } }; }); });
    $$('[data-rmv]', box).forEach(b => b.onclick = () => { const r = noMv.find(x => x.id === b.dataset.rmv); stockDialog('in', { rcvId: r.id, poId: t.id, ncc: d.ncc || '', lines: r.plan.filter((l, k) => r.status === 'xong' || k < (r.nDone || 0)).map(l => ({ name: it[l.i].ten || '', unit: it[l.i].dvt || '', qty: String(l.qty), price: +it[l.i].gia || 0, poLine: l.i })) }, () => drawPoTrack(box, t)); });
    $('#ovReq', box) && ($('#ovReq', box).onclick = () => openModal(`<h3>Đề nghị nhận vượt số lượng đặt</h3><p class="hint">Chọn dòng, SL VƯỢT và lý do. Ban giám đốc duyệt (người đề nghị không tự duyệt).</p>
      <div class="grid g3"><div><label class="f">Dòng hàng</label><select class="in" id="ovL">${L.map(x => `<option value="${x.i}">${x.i + 1}. ${esc(x.ten)} (đặt ${fmtQ(x.ord)})</option>`).join('')}</select></div><div><label class="f">SL vượt</label><input class="in num" id="ovQ" inputmode="decimal"></div></div>
      <div style="margin-top:8px"><label class="f">Lý do <span class="req">*</span></label><textarea class="in" id="ovW" placeholder="VD: thực tế thi công cần thêm 20 m ống do đổi tuyến"></textarea></div><div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Gửi đề nghị</button></div>`, b => {
      b.querySelector('[data-x]').onclick = closeModal;
      b.querySelector('[data-ok]').onclick = async e => { e.target.disabled = true; try { await requestOver(t, +b.querySelector('#ovL').value, +parseQ(b.querySelector('#ovQ').value || '0') || 0, b.querySelector('#ovW').value); closeModal(); toast('Đã gửi đề nghị nhận vượt.'); drawPoTrack(box, t); } catch (err) { e.target.disabled = false; toast(err.message || errMsg(err)); } }; }));
    $$('[data-ova],[data-ovr]', box).forEach(x => x.onclick = async () => { const ok = !!x.dataset.ova, o = ovs.find(y => y.id === (x.dataset.ova || x.dataset.ovr)); x.disabled = true;
      try { await decideOver(o, ok, '', t); toast(ok ? 'Đã duyệt nhận vượt.' : 'Đã từ chối.'); drawPoTrack(box, t); } catch (err) { x.disabled = false; toast(err.message || errMsg(err)); } });
  }).catch(err => { box.innerHTML = `<div class="hint">${esc(errMsg(err))}</div>`; });
}
/* ================= ĐỐI SOÁT (GĐ 2.3: D-01..D-04, D-07, FW-5, ghi bổ sung FW-1) =================
   Chạy theo yêu cầu (không mở listener); đọc toàn bộ phiếu kho / sổ giá / bút toán của các CT người dùng được xem. */
async function reconLoad() {
  if (S._ensure) await Promise.all([S._ensure('items'), S._ensure('moves')]);   // GĐ 2.3.3: dữ liệu theo phân hệ – nạp trước khi đối soát
  const X = { moves: [], mcost: {}, icost: {}, entries: {}, fintx: {}, receipts: {}, track: {}, links: {}, reads: 0 }, G = async (q, f) => { const sn = await getDocs(q); X.reads += sn.docs.length || 1; sn.docs.forEach(f); };
  const tasks = []; if (cap('kho.price')) {
    await G(query(collection(db, 'stock_moves'), orderBy('createdAt', 'asc')), d => X.moves.push({ ...d.data(), id: d.id }));
    await G(collection(db, 'stock_move_costs'), d => X.mcost[d.id] = d.data()); await G(collection(db, 'item_costs'), d => X.icost[d.id] = d.data()); }
  if (capAny('fin.actual.view')) for (const p of Object.values(S.projects || {})) if (cap('fin.actual.view', p)) { X.entries[p.id] = []; await G(collection(db, 'project_costs', p.id, 'entries'), d => X.entries[p.id].push({ ...d.data(), id: d.id })); }
  if (capAny('fin.debt.view')) { try { await G(collection(db, 'fin_tx'), d => X.fintx[d.id] = d.data()); X.fintxOk = true; } catch {} try { await G(collection(db, 'doc_links'), d => X.links[d.id] = d.data()); } catch {} }
  X.rcv = [];   // phiếu nhận hàng (D-08 dở dang, D-09 nhận kho ↔ phiếu nhập kho)
  for (const p of Object.values(S.projects || {})) if (cap('fin.actual.view', p)) try { await G(query(collection(db, 'receipts'), where('mode', '==', 'site'), where('projectId', '==', p.id)), d => X.rcv.push({ ...d.data(), id: d.id })); } catch {}
  if (cap('kho.op') || cap('kho.price')) try { await G(query(collection(db, 'receipts'), where('mode', '==', 'kho')), d => X.rcv.push({ ...d.data(), id: d.id })); } catch {}
  // D-11: lũy kế theo dòng của các đơn có phiếu nhận + SL từng dòng phiếu (đọc theo yêu cầu, chỉ khi bấm Đối soát)
  X.rlines = {}; X.rlinesOk = {};
  for (const po of [...new Set(X.rcv.map(r => r.poId))]) try { X.track[po] = {}; await G(collection(db, 'po_track', po, 'lines'), d => X.track[po][d.id] = d.data());
    for (const r of X.rcv.filter(x => x.poId === po)) { X.rlines[r.id] = {}; await G(collection(db, 'receipts', r.id, 'lines'), d => X.rlines[r.id][d.id] = +d.data().qty || 0); } X.rlinesOk[po] = true; } catch {}
  return X;
}
function reconRun(X) {
  const out = {}, add = (k, row) => (out[k] = out[k] || []).push(row), num = v => +v || 0;
  // D-01 số lượng & D-02 giá trị: chuỗi sổ giá liên tục, tồn cuối = items / item_costs
  if (cap('kho.price')) {
    const last = {};
    X.moves.forEach(m => { const L = (X.mcost[m.id] || {}).lines || []; if (!X.mcost[m.id]) add('D02', [m.code, 'Phiếu không có sổ giá']);
      L.forEach(l => { const pv = last[l.itemId]; if (pv && (Math.abs(pv.q - num(l.qOpen)) > 1e-6 || Math.abs(pv.v - num(l.vOpen)) > 1)) add('D02', [m.code, `${(S.items[l.itemId] || {}).name || l.itemId}: tồn đầu ${fmtQ(l.qOpen)} / ${fmtMoney(l.vOpen)} ≠ tồn cuối phiếu trước ${fmtQ(pv.q)} / ${fmtMoney(pv.v)}`]);
        last[l.itemId] = { q: q3(num(l.qOpen) + num(l.qIn) - num(l.qOut)), v: num(l.vOpen) + num(l.vIn) - num(l.vOut) }; }); });
    Object.values(S.items).forEach(it => { const lq = last[it.uid], c = X.icost[it.uid];
      if (lq && Math.abs(lq.q - num(it.qty)) > 1e-6) add('D01', [it.code || it.name, `Tồn danh mục ${fmtQ(it.qty)} ≠ tồn theo sổ kho ${fmtQ(lq.q)}`]);
      if (c && Math.abs(num(c.qty) - num(it.qty)) > 1e-6) add('D01', [it.code || it.name, `SL sổ giá ${fmtQ(c.qty)} ≠ tồn danh mục ${fmtQ(it.qty)}`]);
      if (c && lq && Math.abs(num(c.value) - lq.v) > 1) add('D02', [it.code || it.name, `Giá trị tồn ${fmtMoney(c.value)} ≠ theo sổ kho ${fmtMoney(lq.v)}`]);
      if (c && num(c.qty) === 0 && Math.abs(num(c.value)) > 0.5) add('D02', [it.code || it.name, `Tồn 0 nhưng còn giá trị ${fmtMoney(c.value)}`]); });
  }
  // D-04 phiếu xuất / hoàn trả ↔ chi phí công trình
  const E = {}; Object.entries(X.entries).forEach(([pid, L]) => L.forEach(e => E[pid + '/' + e.id] = e));
  if (cap('kho.price')) X.moves.filter(m => m.projectId && (m.type === 'out' || m.ret)).forEach(m => { if (!(m.projectId in X.entries)) return;
    const eid = (m.type === 'out' ? 'px_' : 'pn_') + m.id, e = E[m.projectId + '/' + eid], v = num((X.mcost[m.id] || {}).total) * (m.type === 'out' ? 1 : -1);
    if (!e) add('D04', [m.code, `Thiếu bút toán ${eid}`]); else if (Math.abs(num(e.amount) - v) > 1) add('D04', [m.code, `Bút toán ${fmtMoney(e.amount)} ≠ giá trị phiếu ${fmtMoney(v)}`]); });
  // D-03 chứng từ đã duyệt ↔ bút toán / sổ quỹ (thiếu, lệch, trùng)
  const forms = S.tasks.filter(t => isForm(t) && ['mua', 'tamung', 'thanhtoan'].includes(t.formType) && fstat(t).k === 'ok');
  forms.forEach(t => { let ops; try { ops = postingOps(t); } catch (err) { add('D03', [t.code, err.message, t.id]); return; }
    ops.forEach(([r, d]) => { const path = r.path, seg = path.split('/');
      if (seg[0] === 'fin_tx') { if (!X.fintxOk) return; const x = X.fintx[seg[1]]; if (!x) add('D03', [t.code, `Thiếu sổ quỹ ${seg[1]}`, t.id]); else if (Math.abs(num(x.amount) - num(d.amount)) > 0.5) add('D03', [t.code, `${seg[1]}: ${fmtMoney(x.amount)} ≠ ${fmtMoney(d.amount)}`, t.id]); return; }
      if (seg[0] === 'project_costs') { if (!(seg[1] in X.entries)) return; const e = E[seg[1] + '/' + seg[3]]; if (!e) add('D03', [t.code, `Thiếu bút toán ${seg[3]}`, t.id]); else if (Math.abs(num(e.amount) - num(d.amount)) > 0.5) add('D03', [t.code, `${seg[3]}: ${fmtMoney(e.amount)} ≠ ${fmtMoney(d.amount)}`, t.id]); } });
    const exp = new Set(ops.map(([r]) => r.path.split('/').pop()));
    Object.values(X.entries).flat().filter(e => e.ref === t.id && /^(c|tt)_/.test(e.id) && !exp.has(e.id)).forEach(e => add('D03', [t.code, `Bút toán thừa / trùng ${e.id} (${fmtMoney(e.amount)}) – xử lý bằng bút toán đảo`, '']));
    if (t.formType === 'thanhtoan' && !(t.form.data || {}).alloc && (t.form.data || {}).projectId && !(t.form.data || {}).refpo) add('D03', [t.code, 'Đơn cũ không có phân bổ – kế toán ghi bút toán nhập tay (m_) có tham chiếu đơn', '']); });
  // D-08 phiếu nhận ghi dở · D-09 phiếu nhận kho ↔ phiếu nhập kho
  (X.rcv || []).filter(r => r.status === 'dang-ghi' && Date.now() - r.at > 10 * 60e3).forEach(r => add('D08', [r.poCode || r.poId, `Phiếu nhận ${r.id} của ${uname(r.by)} còn "đang ghi" (${r.nDone || 0}/${r.plan.length} dòng)${Date.now() - r.at > 24 * 3600e3 ? ' – QUÁ 24 GIỜ: BGĐ đóng phiếu (một phần / hủy)' : ' – người lập bấm "Tiếp tục ghi" hoặc "Đóng phần đã nhận"'}`, '']));
  // D-10 (GĐ 2.3.3) đầu phiếu ↔ bút toán theo dòng (giao thẳng), kể cả phiếu có lượt bị từ chối / đóng một phần / hủy
  (X.rcv || []).filter(r => r.mode === 'site' && typeof r.nDone === 'number' && r.projectId in X.entries).forEach(r => {
    const es = X.entries[r.projectId].filter(e => e.id.startsWith('rcv_' + r.id + '_')), sum = es.reduce((s2, e) => s2 + num(e.amount), 0);
    if (es.length !== r.nDone) add('D10', [r.poCode || r.poId, `Phiếu ${r.id}: đầu phiếu ghi ${r.nDone} dòng ≠ ${es.length} bút toán theo dòng`, '']);
    if (Math.abs(sum - num(r.totDone)) > 0.5) add('D10', [r.poCode || r.poId, `Phiếu ${r.id}: tổng dòng ${fmtMoney(r.totDone)} ≠ tổng bút toán ${fmtMoney(sum)}`, '']);
    if (r.status === 'xong' && r.nDone !== r.plan.length) add('D10', [r.poCode || r.poId, `Phiếu ${r.id} "hoàn tất" nhưng chỉ ${r.nDone}/${r.plan.length} dòng`, '']);
    if (r.status === 'huy' && r.nDone) add('D10', [r.poCode || r.poId, `Phiếu ${r.id} "đã hủy" nhưng có ${r.nDone} dòng`, '']); });
  // D-11 lũy kế đơn mua ↔ tổng SL các dòng đã ghi (mọi phiếu của đơn, mọi trạng thái)
  Object.entries(X.track || {}).forEach(([po, L]) => Object.entries(L).forEach(([i, t]) => { const want = (X.rcv || []).filter(r => r.poId === po).reduce((s2, r) => s2 + ((X.rlines[r.id] || {})[i] || 0), 0);
    if (X.rlinesOk[po] && Math.abs(num(t.rcv) - want) > 1e-6) add('D11', [po, `Dòng ${+i + 1}: lũy kế ${fmtQ(t.rcv)} ≠ tổng các dòng phiếu ${fmtQ(want)}`, '']); }));
  (X.rcv || []).filter(r => r.mode === 'kho' && ['xong', 'mot-phan'].includes(r.status)).forEach(r => { if (!r.stockMoveId) { add('D09', [r.poCode || r.poId, `Phiếu nhận ${r.id} đã nhận nhưng chưa lập phiếu nhập kho`, '']); return; }
    const m = X.moves.find(x => x.id === r.stockMoveId); if (!m) { if (cap('kho.price')) add('D09', [r.poCode, `Không thấy phiếu kho ${r.stockMoveId}`, '']); return; }
    const want = {}; r.plan.filter((l, k) => r.status === 'xong' || k < (r.nDone || 0)).forEach(l => want[l.i] = q3((want[l.i] || 0) + l.qty)); const got = m.poLines || {};
    const diff = Object.keys({ ...want, ...got }).filter(k => Math.abs((want[k] || 0) - (+got[k] || 0)) > 1e-9); if (diff.length) add('D09', [r.poCode, `Phiếu kho ${m.code} lệch SL so với phiếu nhận ở dòng ${diff.map(k => +k + 1).join(', ')}`, '']); });
  // FW-5 chứng từ cũ tham chiếu gõ tay
  forms.filter(t => t.formType === 'thanhtoan' && (t.form.data || {}).refpo && !S.tasks.some(y => y.id === t.form.data.refpo) && !X.links[t.id]).forEach(t => add('FW5', [t.code, `Tham chiếu "${t.form.data.refpo}" không phải mã chứng từ`, t.id]));
  return out;
}
/* ===== CHỐT SỔ + SỐ DƯ ĐẦU KỲ (GĐ 2.3.3) =====
   1) BGĐ lập ĐỢT CHỐT (Rules chính, trước khi khóa ghi): mốc chốt, khung giờ ký, 3 người ký được chỉ định (khác nhau, đúng hồ sơ, đang hoạt động), số mã tối đa.
   2) Bật cờ bảo trì → dán Rules bảo trì (chỉ đọc) → kiểm kê → dán Rules CHỐT SỔ (chỉ đọc + lập / ký số dư đợt đang mở).
   3) Kế toán được chỉ định lập số dư (id = id đợt) → Thủ kho ký SỐ LƯỢNG → Kế toán ký GIÁ TRỊ → BGĐ PHÊ DUYỆT. Thời điểm ký = thời gian máy chủ.
   Nội dung bất biến; chữ ký gắn băm nội dung + SHA-256 biên bản đã ký. Băm tính giống script chuyển đổi (obHashes). */
const sha256hex = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', typeof buf === 'string' ? new TextEncoder().encode(buf) : buf))].map(b => b.toString(16).padStart(2, '0')).join('');
async function obHash(ob) { const ids = Object.keys(ob.items || {}).sort();
  return { hash: await sha256hex(JSON.stringify({ cutoff: ob.cutoff, items: ids.map(id => [id, ob.items[id].qty, ob.items[id].value]) })), hashQty: await sha256hex(JSON.stringify({ cutoff: ob.cutoff, items: ids.map(id => [id, ob.items[id].qty]) })) }; }
const OB_ROLE = { kho: ['kho', 'Thủ kho – ký SỐ LƯỢNG'], ketoan: ['kt', 'Kế toán – ký GIÁ TRỊ'], bgd: ['bgd', 'Ban giám đốc – PHÊ DUYỆT'] };
const OB_ORDER = ['kho', 'ketoan', 'bgd'];
const tsMs = v => v == null ? 0 : typeof v === 'number' ? v : typeof v.toMillis === 'function' ? v.toMillis() : (v.seconds != null ? v.seconds * 1000 + Math.floor((v.nanoseconds || 0) / 1e6) : +new Date(v));
/** Kiểm tra trước R3: người ký có hồ sơ đúng, đang hoạt động, 3 người khác nhau; liệt kê tài khoản cũ chưa có hồ sơ quyền */
function preR3(signers) {
  const errs = [], need = { kho: 'kho', ketoan: 'kt', bgd: 'bgd' };
  for (const [r, pf] of Object.entries(need)) { const u = S.users[(signers || {})[r]];
    if (!u) errs.push(`${OB_ROLE[r][0]}: chưa chọn / không có tài khoản`); else if (u.profile !== pf) errs.push(`${OB_ROLE[r][0]}: ${u.name} có hồ sơ "${u.profile || 'CHƯA CÓ (tài khoản cũ)'}", cần "${pf}"`); else if (u.active !== true) errs.push(`${OB_ROLE[r][0]}: ${u.name} đang bị khóa`); }
  if (signers && new Set(Object.values(signers)).size !== 3) errs.push('3 vai trò phải là 3 người khác nhau');
  const noProf = Object.values(S.users).filter(u => u.active !== false && !u.profile).map(u => u.name || u.uid);
  return { errs, noProf };
}
async function csCreate(o) {
  if (profOf(S.me) !== 'bgd') throw new Error('Chỉ Ban giám đốc lập đợt chốt sổ.');
  if (S._ensure) await S._ensure('items');   // GĐ 2.3.4: maxItems phải tính trên danh mục ĐẦY ĐỦ (tải theo phân hệ có thể chưa nạp) – lỗi làm Kế toán không lập được số dư
  const P = preR3(o.signers); if (P.errs.length) throw new Error('Chưa đủ điều kiện: ' + P.errs.join('; '));
  if (!(o.cutoff <= o.openFrom && o.openFrom < o.openUntil && o.openUntil - o.openFrom <= 3 * 864e5)) throw new Error('Mốc chốt ≤ giờ bắt đầu ký < giờ kết thúc, khung ký tối đa 3 ngày.');
  const id = 'CS' + ymd().replace(/-/g, '') + rid(4);
  await setDoc(doc(db, 'chot_so', id), { cutoff: o.cutoff, openFrom: o.openFrom, openUntil: o.openUntil, signers: o.signers, maxItems: Math.max(1, Object.keys(S.items).length), status: 'mo', createdBy: S.me.uid, createdTs: serverTimestamp(), note: o.note || '' });
  return id;
}
async function maintSet(active, mode) { await setDoc(doc(db, 'system', 'bao_tri'), { active, since: Date.now(), by: S.me.uid, byTs: serverTimestamp(), mode: mode || 'bao-tri' }); S.maint = active ? { active, mode } : null; maintBanner(); }
async function obCreate(json, cs, note) {
  if (S._ensure) await S._ensure('items');
  if (profOf(S.me) !== 'kt' || cs.signers.ketoan !== S.me.uid) throw new Error('Chỉ Kế toán được chỉ định trong đợt chốt lập số dư.');
  const now = Date.now(); if (cs.status !== 'mo' || now < cs.openFrom || now > cs.openUntil) throw new Error('Ngoài khung giờ ký của đợt chốt.');
  const src = JSON.parse(json), items = {};
  for (const [id, v] of Object.entries(src.items || {})) { if (!S.items[id]) throw new Error('Mã không có trong danh mục: ' + id); const qty = +v.qty, value = Math.round(+v.value);
    if (!(qty >= 0) || !(value >= 0) || v.value === null || v.value === '') throw new Error(`Mã ${id}: thiếu SL hoặc giá trị`); items[id] = { qty, value }; }
  const miss = Object.keys(S.items).filter(id => !items[id]); if (miss.length) throw new Error(`Thiếu ${miss.length} mã trong tệp (VD: ${miss.slice(0, 3).join(', ')})`);
  if (Object.keys(items).length > cs.maxItems) throw new Error(`Vượt số mã tối đa của đợt (${cs.maxItems}).`);
  const ob = { cutoff: cs.cutoff, items, status: 'cho-ky', createdBy: S.me.uid, note: note || '' }; Object.assign(ob, await obHash(ob));
  await setDoc(doc(db, 'opening_balance', cs.id), { ...ob, createdTs: serverTimestamp() }); return cs.id;
}
async function obSign(id, ob, role, file, cs, sg) {
  const [pf] = OB_ROLE[role]; if (profOf(S.me) !== pf || (cs && cs.signers[role] !== S.me.uid)) throw new Error('Bạn không phải người được chỉ định ký vai trò này.');
  const k = OB_ORDER.indexOf(role); for (const r of OB_ORDER.slice(0, k)) if (!(sg || {})[r]) throw new Error(`Chưa đến lượt: cần ${OB_ROLE[r][0]} ký trước (thứ tự Thủ kho → Kế toán → BGĐ).`);
  for (const r of OB_ORDER.slice(k + 1)) if ((sg || {})[r]) throw new Error('Thứ tự ký không hợp lệ.');
  if (!file) throw new Error('Chọn tệp biên bản đã ký (ảnh / PDF) để lấy bằng chứng SHA-256.');
  const H = await obHash(ob); if (H.hash !== ob.hash || H.hashQty !== ob.hashQty) throw new Error('Nội dung số dư không khớp băm – không ký.');
  await setDoc(doc(db, 'opening_balance', id, 'sign', role), { uid: S.me.uid, hash: role === 'kho' ? ob.hashQty : ob.hash, at: serverTimestamp(), evidenceSha: await sha256hex(await file.arrayBuffer()), note: file.name });
}
function drawOpening(el) {
  Promise.all([getDocs(collection(db, 'chot_so')), getDocs(collection(db, 'opening_balance')).catch(() => ({ docs: [] })), getDoc(doc(db, 'system', 'bao_tri')).catch(() => null)]).then(async ([csn, sn, mt]) => {
    const CS = csn.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => tsMs(b.createdTs) - tsMs(a.createdTs)), OB = {};
    for (const d of sn.docs) { const sg = {}; for (const r of OB_ORDER) { const g = await getDoc(doc(db, 'opening_balance', d.id, 'sign', r)); if (g.exists()) sg[r] = g.data(); } OB[d.id] = { id: d.id, ...d.data(), sg }; }
    const me = profOf(S.me), M = mt && mt.exists() ? mt.data() : null, P = preR3(null);
    el.innerHTML = `<div class="card" style="margin-bottom:10px"><div class="ch"><h3 style="font-size:14px">Chốt sổ &amp; số dư đầu kỳ (trước chuyển đổi)</h3><span class="sp"></span>
        ${me === 'bgd' ? `<button class="btn xs ghost" id="mtTog">${M && M.active ? 'Tắt cờ bảo trì' : 'Bật cờ bảo trì'}</button> <button class="btn xs" id="csNew">Lập đợt chốt</button>` : ''}</div>
      <p class="hint" style="padding:0 14px">Cờ bảo trì: <b>${M && M.active ? 'ĐANG BẬT (' + esc(M.mode || '') + ')' : 'tắt'}</b>. Quy trình: BGĐ lập đợt chốt + bật cờ → dán Rules <b>bảo trì</b> (chỉ đọc) → kiểm kê → dán Rules <b>chốt sổ</b> → Kế toán lập số dư → <b>Thủ kho → Kế toán → BGĐ</b> ký (thời gian máy chủ, đúng người được chỉ định) → dán lại Rules bảo trì để chuyển đổi.</p>
      ${P.noProf.length ? `<p class="hint c-over" style="padding:0 14px">${ic('alert-triangle', 13)} ${P.noProf.length} tài khoản chưa có hồ sơ quyền (tài khoản cũ): ${esc(P.noProf.slice(0, 6).join(', '))}${P.noProf.length > 6 ? '…' : ''} – gán hồ sơ TRƯỚC khi khóa ghi, nếu không sẽ không ký / không thao tác được.</p>` : ''}
      ${CS.length ? CS.map(c => { const o = OB[c.id], open = c.status === 'mo' && Date.now() >= c.openFrom && Date.now() <= c.openUntil, pr = preR3(c.signers);
        const tot = o ? Object.values(o.items || {}).reduce((s2, x) => s2 + x.value, 0) : 0;
        return `<div class="mrow" style="flex-wrap:wrap;gap:6px"><span><b>${esc(c.id)}</b> · ${c.status === 'mo' ? (open ? '<span class="b2 b-done">đang trong giờ ký</span>' : '<span class="b2 b-soon">ngoài giờ ký</span>') : '<span class="b2 b-gray">đã kết thúc</span>'} · chốt ${fmtT(c.cutoff)} · ký ${fmtT(c.openFrom)} → ${fmtT(c.openUntil)}
            · ${OB_ORDER.map(r => esc(OB_ROLE[r][0] + ': ' + uname(c.signers[r]))).join(' · ')}${pr.errs.length ? ` · <b class="c-over">${esc(pr.errs.join('; '))}</b>` : ''}
            ${o ? `<br>Số dư: ${Object.keys(o.items || {}).length} mã · ${fmtMoney(tot)} · băm ${esc(o.hash.slice(0, 10))}…` : ''}</span>
          <span>${!o ? (open && me === 'kt' && c.signers.ketoan === S.me.uid ? `<button class="btn xs" data-obn="${c.id}">Lập số dư từ tệp mẫu</button>` : '<span class="hint">chưa lập số dư</span>')
            : OB_ORDER.map((r, k) => o.sg[r] ? `<span class="b2 b-done" title="${esc(uname(o.sg[r].uid))} · ${fmtT(tsMs(o.sg[r].at))}">${esc(OB_ROLE[r][0])} ✓</span>`
              : (open && c.signers[r] === S.me.uid && OB_ORDER.slice(0, k).every(x => o.sg[x])) ? `<label class="btn xs">${esc(OB_ROLE[r][1])}<input type="file" hidden data-obs="${c.id}" data-role="${r}"></label>`
              : `<span class="b2 b-soon">${esc(OB_ROLE[r][0])} chờ</span>`).join(' ')}
            ${me === 'bgd' && c.status === 'mo' ? ` <button class="btn xs ghost" data-csend="${c.id}">Kết thúc đợt</button>` : ''}</span></div>`; }).join('') : '<div class="empty sm">Chưa có đợt chốt sổ.</div>'}</div>`;
    $$('[data-obs]', el).forEach(inp => inp.onchange = async () => { const c = CS.find(x => x.id === inp.dataset.obs), o = OB[c.id]; try { await obSign(o.id, o, inp.dataset.role, inp.files[0], c, o.sg); toast('Đã ký.'); drawOpening(el); } catch (err) { toast(err.code === 'permission-denied' ? 'Máy chủ từ chối: kiểm tra Rules chốt sổ đã dán, khung giờ, thứ tự và người được chỉ định.' : err.message || errMsg(err)); } });
    $$('[data-csend]', el).forEach(b => b.onclick = async () => { try { await updateDoc(doc(db, 'chot_so', b.dataset.csend), { status: 'dong', closedBy: S.me.uid, closedTs: serverTimestamp() }); drawOpening(el); } catch (err) { toast(errMsg(err)); } });
    $('#mtTog', el) && ($('#mtTog', el).onclick = async () => { try { await maintSet(!(M && M.active), 'chot-so'); toast(M && M.active ? 'Đã tắt cờ bảo trì.' : 'Đã bật cờ bảo trì – giao diện chuyển chỉ đọc, Apps Script ngừng nhận tệp.'); drawOpening(el); } catch (err) { toast(errMsg(err)); } });
    $$('[data-obn]', el).forEach(b => b.onclick = () => { const c = CS.find(x => x.id === b.dataset.obn); openModal(`<h3>Lập số dư đầu kỳ – đợt ${esc(c.id)}</h3><p class="hint">Tệp JSON theo mẫu (migrate-2.3.mjs --lap-mau-so-du) đã điền đủ SL và GIÁ TRỊ cho mọi mã. Mốc chốt lấy theo đợt: ${fmtT(c.cutoff)}.</p>
      <label class="f">Tệp số dư (.json)</label><input type="file" class="in" id="obF" accept=".json"><label class="f" style="margin-top:8px">Ghi chú</label><input class="in" id="obN">
      <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Lập</button></div>`, m => { m.querySelector('[data-x]').onclick = closeModal;
      m.querySelector('[data-ok]').onclick = async e => { const f = m.querySelector('#obF').files[0]; if (!f) { toast('Chọn tệp số dư.'); return; }
        e.target.disabled = true; try { await obCreate(await f.text(), c, m.querySelector('#obN').value); closeModal(); toast('Đã lập số dư – chờ Thủ kho ký số lượng.'); drawOpening(el); } catch (err) { e.target.disabled = false; toast(err.message || errMsg(err)); } }; }); });
    $('#csNew', el) && ($('#csNew', el).onclick = () => { const opt = pf => Object.values(S.users).filter(u => u.active !== false && u.profile === pf).map(u => `<option value="${u.uid}">${esc(u.name || u.uid)}</option>`).join('');
      openModal(`<h3>Lập đợt chốt sổ</h3><p class="hint">Lập TRƯỚC khi khóa ghi. Ba người ký phải khác nhau và đúng hồ sơ; khung ký tối đa 3 ngày. Không sửa được sau khi lập.</p>
        <div class="grid g3"><div><label class="f">Mốc chốt sổ (giờ khóa ghi kho)</label><input type="datetime-local" class="in" id="csC"></div><div><label class="f">Bắt đầu ký</label><input type="datetime-local" class="in" id="csF"></div><div><label class="f">Kết thúc ký</label><input type="datetime-local" class="in" id="csU"></div></div>
        <div class="grid g3" style="margin-top:8px"><div><label class="f">Thủ kho</label><select class="in" id="csK">${opt('kho')}</select></div><div><label class="f">Kế toán</label><select class="in" id="csT">${opt('kt')}</select></div><div><label class="f">Ban giám đốc</label><select class="in" id="csB">${opt('bgd')}</select></div></div>
        <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Lập đợt</button></div>`, m => { m.querySelector('[data-x]').onclick = closeModal;
        m.querySelector('[data-ok]').onclick = async e => { const v = k => new Date(m.querySelector(k).value).getTime(); e.target.disabled = true;
          try { const id = await csCreate({ cutoff: v('#csC'), openFrom: v('#csF'), openUntil: v('#csU'), signers: { kho: m.querySelector('#csK').value, ketoan: m.querySelector('#csT').value, bgd: m.querySelector('#csB').value } }); closeModal(); toast('Đã lập đợt chốt ' + id); drawOpening(el); }
          catch (err) { e.target.disabled = false; toast(err.message || errMsg(err)); } }; }); });
  }).catch(err => { el.innerHTML = `<div class="hint">${esc(errMsg(err))}</div>`; });
}
function drawRecon(box) {
  const T = [['D01', 'D-01 Số lượng tồn kho (danh mục ↔ sổ kho ↔ sổ giá)'], ['D02', 'D-02 Giá trị tồn kho ↔ sổ giá (chuỗi tồn đầu / tồn cuối)'], ['D03', 'D-03 Chứng từ đã duyệt ↔ bút toán / sổ quỹ'], ['D04', 'D-04 Phiếu xuất / hoàn trả ↔ chi phí công trình'], ['D08', 'D-08 Phiếu nhận hàng ghi dở'], ['D09', 'D-09 Phiếu nhận kho ↔ phiếu nhập kho'], ['D10', 'D-10 Đầu phiếu nhận ↔ dòng ↔ bút toán (kể cả phiếu bị từ chối / một phần / hủy)'], ['D11', 'D-11 Lũy kế đơn mua ↔ tổng SL các dòng phiếu'], ['FW5', 'FW-5 Chứng từ cũ chưa có ID liên kết']];
  box.innerHTML = `<div class="cbody"><p class="hint" style="margin-top:0">Đối soát chạy khi bấm nút, chỉ trên dữ liệu bạn được xem. Mỗi lần chạy đọc toàn bộ phiếu kho, sổ giá và bút toán của các công trình trong phạm vi (xem FIREBASE-COST-ESTIMATE). D-07 (trước / sau chuyển đổi): tải "Ảnh chụp số liệu" trước và sau, so bằng <code>tools/doi-soat-migration.mjs</code>.</p>
    <div id="obBox"></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" id="rcRun">${ic('list-checks', 15)} Chạy đối soát</button><button class="btn ghost sm" id="rcSnap">Tải ảnh chụp số liệu (D-07)</button></div><div id="rcOut" style="margin-top:12px"></div></div>`;
  let X = null; drawOpening($('#obBox', box));
  $('#rcRun', box).onclick = async e => { const est = Math.max(500, (Object.keys(S.items || {}).length || 0) + (S.moves || []).length * 20); if (!await heavyGate(est, 'Chạy đối soát toàn bộ')) return; e.target.disabled = true; $('#rcOut', box).innerHTML = '<div class="hint">Đang tải dữ liệu…</div>';
    try { X = await reconLoad(); const r = reconRun(X); S.doclinks = X.links;
      $('#rcOut', box).innerHTML = `<p class="hint">Đã đọc ${X.reads} tài liệu · ${fmtT(Date.now())}</p>` + T.map(([k, l]) => { const rows = r[k] || [];
        return `<div class="card" style="margin-bottom:10px"><div class="ch"><h3 style="font-size:14px">${l}</h3><span class="sp"></span><span class="b2 ${rows.length ? 'b-over' : 'b-done'}">${rows.length ? rows.length + ' chênh lệch' : 'Khớp'}</span></div>
        ${rows.length ? `<div class="tw"><table class="tbl2 sm0"><tbody>${rows.slice(0, 100).map(x => `<tr><td style="width:140px">${esc(x[0])}</td><td>${esc(x[1])}</td><td style="width:150px">${k === 'D03' && x[2] && capAny('fin.actual.edit') ? `<button class="btn xs" data-rep="${esc(x[2])}">Ghi bổ sung</button>` : k === 'FW5' ? `<button class="btn xs" data-lnk="${esc(x[2])}">Liên kết đơn mua</button>` : ''}</td></tr>`).join('')}</tbody></table></div>${rows.length > 100 ? `<p class="hint">… và ${rows.length - 100} dòng</p>` : ''}` : ''}</div>`; }).join('');
      $$('[data-rep]', box).forEach(b => b.onclick = async () => { const t = S.tasks.find(y => y.id === b.dataset.rep); b.disabled = true; try { const n = await repostForm(t); toast(n ? `Đã ghi bổ sung ${n} mục.` : 'Không còn mục thiếu.'); $('#rcRun', box).click(); } catch (err) { b.disabled = false; toast(err.message || errMsg(err)); } });
      $$('[data-lnk]', box).forEach(b => b.onclick = () => { const t = S.tasks.find(y => y.id === b.dataset.lnk), pos = S.tasks.filter(y => isForm(y) && y.formType === 'mua' && fstat(y).k === 'ok');
        openModal(`<h3>Liên kết chứng từ cũ</h3><p class="hint">${esc(t.code)} ghi tham chiếu gõ tay "<b>${esc(t.form.data.refpo)}</b>". Chọn đơn mua đúng. Liên kết chỉ tạo mới, lưu người và lý do, không sửa đơn gốc.</p>
          <select class="in" id="lkP"><option value="">— Chọn đơn mua —</option>${pos.map(y => `<option value="${esc(y.id)}">${esc(y.code)} · ${esc((y.form.data.ncc || y.form.data.congtrinh || '').slice(0, 50))} · ${fmtMoney(y.form.total)}</option>`).join('')}</select>
          <div style="margin-top:8px"><label class="f">Căn cứ đối chiếu <span class="req">*</span></label><input class="in" id="lkN" placeholder="VD: khớp số hóa đơn 0001234, cùng NCC, cùng số tiền"></div><div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Lưu liên kết</button></div>`, m => {
          m.querySelector('[data-x]').onclick = closeModal; m.querySelector('[data-ok]').onclick = async () => { const po = m.querySelector('#lkP').value, note = m.querySelector('#lkN').value.trim(); if (!po || note.length < 5) { toast('Chọn đơn mua và nhập căn cứ (≥ 5 ký tự).'); return; }
            try { await setDoc(doc(db, 'doc_links', t.id), { refPo: po, oldRef: t.form.data.refpo, note, by: S.me.uid, at: Date.now() }); closeModal(); toast('Đã liên kết.'); $('#rcRun', box).click(); } catch (err) { toast(errMsg(err)); } }; }); });
    } catch (err) { $('#rcOut', box).innerHTML = `<div class="hint">${esc(errMsg(err))}</div>`; } finally { e.target.disabled = false; } };
  $('#rcSnap', box).onclick = async e => { e.target.disabled = true;
    try { const Y = X || await reconLoad(), sum = (o, f) => Object.values(o).reduce((s2, x) => s2 + (+f(x) || 0), 0);
      const snap = { at: new Date().toISOString(), by: S.me.uid, scope: S.me.profile, counts: { items: Object.keys(S.items).length, stock_moves: Y.moves.length, stock_move_costs: Object.keys(Y.mcost).length, item_costs: Object.keys(Y.icost).length, entries: Object.values(Y.entries).flat().length, fin_tx: Object.keys(Y.fintx).length, receipts: (Y.rcv || []).length, forms_done: S.tasks.filter(t => isForm(t) && fstat(t).k === 'ok').length },
        sums: { item_qty: sum(S.items, x => x.qty), item_value: sum(Y.icost, x => x.value), entries_actual: Object.values(Y.entries).flat().filter(x => (x.kind || 'actual') === 'actual').reduce((s2, x) => s2 + (+x.amount || 0), 0), entries_commit: Object.values(Y.entries).flat().filter(x => x.kind === 'commit').reduce((s2, x) => s2 + (+x.amount || 0), 0), fin_tx: sum(Y.fintx, x => x.amount) },
        perItem: Object.fromEntries(Object.values(S.items).map(it => [it.uid, [+it.qty || 0, Math.round(+(Y.icost[it.uid] || {}).value || 0)]])),
        perProject: Object.fromEntries(Object.entries(Y.entries).map(([pid, L]) => [pid, [L.length, L.reduce((s2, x) => s2 + (+x.amount || 0), 0)]])) };
      const a2 = document.createElement('a'); a2.href = URL.createObjectURL(new Blob([JSON.stringify(snap, null, 1)], { type: 'application/json' })); a2.download = `anh-chup-so-lieu-${ymd()}.json`; a2.click(); toast('Đã tải ảnh chụp số liệu.');
    } catch (err) { toast(errMsg(err)); } finally { e.target.disabled = false; } };
}
function vFormDetail(a, t) {
  const s = fstat(t), i = s.i, F = FORMS[t.formType] || { name: t.title, icon: '' };
  const me = S.me.uid, closed = fClosed(t), cur = i.cur;
  // Không tự duyệt đơn của mình: người lập chỉ thao tác ở bước đầu (gửi / gửi lại)
  const canApprove = !closed && cur && cur.ownerUid === me && (i.curIdx === 0 || t.assigneeUid !== me);
  const isReq = t.assigneeUid === me;
  const files = (t.log || []).flatMap(l => (l.files || []).map(f => ({ ...f, by: l.by, t: l.t })));
  const LOGT = { create: 'Gửi đơn', approve: 'Đã duyệt', done: 'Đã duyệt', reject: 'Từ chối', comment: 'Trao đổi', report: 'Trao đổi', cancel: 'Hủy đơn', return: 'Trả lại', edit: 'Chỉnh sửa' };
  a.innerHTML = `
    <div class="crumb"><a href="#don-tu">← Đơn từ</a> / Chi tiết đơn</div>
    <div class="card dhead">
      <div class="row1"><span class="code">${esc(t.code)}</span><span class="badge ${s.c}">${s.l}</span>${prioBadge(t.priority)}</div>
      <h1>${F.icon} ${esc(F.name)}</h1>
      <div class="info">
        <div><div class="k">Người đề nghị</div><div class="v">${esc(uname(t.assigneeUid, t.assigneeName))}</div></div>
        <div><div class="k">Bộ phận</div><div class="v">${esc(t.unit || '—')}</div></div>
        <div><div class="k">Ngày gửi</div><div class="v">${fmtT(t.createdAt)}</div></div>
        <div><div class="k">${s.k === 'wait' ? 'Đang chờ duyệt' : 'Trạng thái'}</div><div class="v">${s.k === 'wait' && cur ? esc(uname(cur.ownerUid, cur.ownerName)) : s.l}</div></div>
        ${(t.form.data || {}).projectId || (t.form.data || {}).congtrinh ? (() => { const d = t.form.data, pj = getP(d.projectId); return `<div><div class="k">Công trình</div><div class="v">${pj ? `<a href="#ct-${esc(pj.id)}">${esc(pj.code)} – ${esc(pj.name)}</a>${d.congtrinh && d.congtrinh !== pj.name ? `<small class="mut" style="display:block">Tên khi lập đơn: ${esc(d.congtrinh)}</small>` : ''}` : esc(d.congtrinh || '') + (d.projectId ? ' <small class="mut">(ngoài phạm vi xem)</small>' : ' <small class="mut">(dữ liệu cũ – chưa gắn)</small>')}</div></div>`; })() : ''}
      </div>
      ${t.formType === 'mua' && (t.form.data || {}).nhanhang === 'Giao thẳng công trình' && s.k === 'ok' && (t.form.data || {}).projectId ? '<div id="poRcv" class="porcv"></div>' : ''}
      ${t.formType === 'mua' && s.k === 'ok' ? '<div id="poTrk" class="porcv"></div>' : ''}
      ${t.rejected ? `<div class="alert bad"><b>Từ chối bởi ${esc(t.rejected.by)}</b> (${fmtT(t.rejected.at)}): ${esc(t.rejected.reason)}</div>` : ''}
      ${movesOfTask(t.id).map(m => `<div class="alert ok">${m.type === 'in' ? ic('arrow-down-to-line', 15) + ' Đã nhập kho' : ic('arrow-up-from-line', 15) + ' Đã xuất kho'}: <a href="#pk-${esc(m.id)}">${esc(m.code)}</a> · ${fmtD(m.date)} · ${(m.items || []).length} vật tư · ${esc(m.by || '')}</div>`).join('')}
      ${t.cancelled ? `<div class="alert">Đơn đã được ${esc(t.cancelled.by)} hủy lúc ${fmtT(t.cancelled.at)}.</div>` : ''}
      <div class="actions">
        ${canApprove && t.formType === 'vattu' && i.curIdx === t.steps.length - 1 && isKho() ? `<button class="btn green" id="fExp">${ic('check', 16)}Duyệt & xuất kho</button><button class="btn dghost" id="fNo">${ic('x', 16)}Từ chối</button><button class="btn warn" id="fAsk">Yêu cầu bổ sung</button>` : canApprove ? `<button class="btn green" id="fOk">${ic('check', 16)}Duyệt</button><button class="btn dghost" id="fNo">${ic('x', 16)}Từ chối</button><button class="btn warn" id="fAsk">Yêu cầu bổ sung</button>` : ''}
        ${!closed && isReq ? `<button class="btn ghost" id="fAdd">Bổ sung / trao đổi</button><button class="btn dghost" id="fCancel">Hủy đơn</button>` : ''}
        ${!closed && !isReq && !canApprove && (isMgr() || (t.memberUids || []).includes(me)) ? `<button class="btn ghost" id="fAdd">Trao đổi</button>` : ''}
        ${t.formType === 'mua' && s.k === 'ok' && isKho() && !movesOfTask(t.id).some(m => m.type === 'in') ? '<button class="btn green" id="fImp">' + ic('arrow-down-to-line', 16) + 'Nhập kho từ đơn này</button>' : ''}
        <a class="btn ghost chatbtn ${chatUnread(S.chats['task_' + t.id]) ? 'dot' : ''}" id="taskChatBtn" data-tid="${esc(t.id)}" href="#chat-task_${esc(t.id)}">${ic('message-square', 16)}Chat về đơn</a>
        <a class="btn ghost" href="#in-${esc(t.id)}">${ic('printer', 16)}In / Lưu PDF</a>
        ${isAdmin() && ['cancel', 'reject'].includes(s.k) ? '<button class="btn dghost" id="fDel">Xóa</button>' : ''}
      </div>
    </div>
    <div class="cols">
      <div class="card pad"><div class="sec-h"><h3>Nội dung đơn</h3></div>${formContentHTML(t)}</div>
      <div>
        <div class="card pad">
          <div class="sec-h"><h3>Quy trình duyệt</h3><span class="hint">${i.doneN}/${i.total} bước</span></div>
          <ol class="tl">${(t.steps || []).map((st, k) => {
            const isCur = k === i.curIdx && !closed, rej = t.rejected && k === i.curIdx;
            const cls = st.status === 'done' ? 'done' : rej ? 'cur late' : isCur ? 'cur' : '';
            const badge = st.status === 'done' ? '<span class="badge st-done">Đã duyệt</span>' : rej ? '<span class="badge st-late">Từ chối</span>' : isCur ? '<span class="badge st-soon">Đang chờ</span>' : '<span class="badge st-pend">Chưa tới</span>';
            return `<li class="${cls}"><span class="n">${st.status === 'done' ? ic('check', 15) : rej ? ic('x', 15) : k + 1}</span><div class="b"><div class="h"><b>${esc(st.name)}</b>${badge}</div>
              <div class="m">${esc(uname(st.ownerUid, st.ownerName))}${st.doneAt ? ' · ' + fmtT(st.doneAt) : ''}</div></div></li>`;
          }).join('')}</ol>
        </div>
        <div class="card pad" style="margin-top:16px">
          <div class="sec-h"><h3>Lịch sử & trao đổi</h3><span class="hint">${(t.log || []).length} mục</span></div>
          <ul class="log">${(t.log || []).map(l => `<li>
            <div class="lh"><span class="tag ${esc(l.type)}">${LOGT[l.type] || 'Ghi chú'}</span><b>${esc(l.by || '')}</b><span>${fmtT(l.t)}</span></div>
            ${l.step ? `<div class="hint" style="margin:2px 0 0">Bước: ${esc(l.step)}</div>` : ''}
            ${l.text ? `<div class="lt">${esc(l.text)}</div>` : ''}${filesHTML(l.files)}</li>`).join('')}</ul>
        </div>
      </div>
    </div>
    <div class="card pad" style="margin-top:16px">
      <div class="sec-h"><h3>Tài liệu đính kèm <span class="hint" style="font-weight:400">· ${files.length} file</span></h3>${files.length ? `<div class="dlbar"><button class="btn sm" id="dlAll" type="button">${DL_ICON} Tải tất cả</button>${UPLOAD_URL ? '<button class="btn ghost sm" id="dlFolder" type="button">Thư mục Drive (.zip)</button>' : ''}</div>` : ''}</div>
      ${files.length ? `<div class="files">${files.map(f => fileRow(f, `<small>${esc(f.by || '')} · ${fmtT(f.t)}</small>`)).join('')}</div>` : '<p class="hint" style="margin:0">Chưa có file nào.</p>'}
    </div>`;
  $('#dlAll') && ($('#dlAll').onclick = () => downloadAll(files));
  $('#dlFolder') && ($('#dlFolder').onclick = () => openFolder(t.id));
  $('#fOk') && ($('#fOk').onclick = () => formActDialog(t.id, 'approve'));
  $('#poRcv') && drawPoRcv($('#poRcv'), t);
  $('#poTrk') && drawPoTrack($('#poTrk'), t);
  $('#fExp') && ($('#fExp').onclick = () => exportFromForm(t));
  $('#fImp') && ($('#fImp').onclick = () => importFromForm(t));
  $('#fNo') && ($('#fNo').onclick = () => formActDialog(t.id, 'reject'));
  $('#fAsk') && ($('#fAsk').onclick = () => formActDialog(t.id, 'ask'));
  $('#fAdd') && ($('#fAdd').onclick = () => formActDialog(t.id, 'comment'));
  $('#fCancel') && ($('#fCancel').onclick = async () => {
    if (!await confirmBox('Hủy đơn?', `Đơn ${t.code} sẽ dừng lại và không được duyệt tiếp.`, 'Hủy đơn', true)) return;
    try { await mutateTask(t.id, x => { x.cancelled = { by: S.me.name, byUid: S.me.uid, at: Date.now() }; x.log = [logEntry('cancel', 'Người đề nghị hủy đơn.'), ...(x.log || [])]; }, FORM_KEYS); toast('Đã hủy đơn.'); }
    catch (err) { toast(errMsg(err)); }
  });
  $('#fDel') && ($('#fDel').onclick = async () => {
    if (!await confirmBox('Xóa đơn?', `Đơn ${t.code} và lịch sử duyệt sẽ bị xóa vĩnh viễn.`, 'Xóa', true)) return;
    try { await xoaCoNhatKy(doc(db, 'tasks', t.id)); toast('Đã xóa đơn.'); go('don-tu'); } catch (err) { toast(errMsg(err)); }
  });
}
function formActDialog(id, kind) {
  const t0 = getTask(id); if (!t0) return; const cur = info(t0).cur;
  const C = {
    approve: { h: 'Duyệt đơn', p: cur ? `Bước: <b>${esc(cur.name)}</b>` : '', lab: 'Ý kiến (tùy chọn)', req: 0, btn: 'Duyệt', cls: 'green' },
    reject: { h: 'Từ chối đơn', p: 'Đơn sẽ dừng lại và báo cho người đề nghị.', lab: 'Lý do từ chối', req: 1, btn: 'Từ chối', cls: 'danger' },
    ask: { h: 'Yêu cầu bổ sung', p: 'Đơn vẫn chờ bạn duyệt; người đề nghị sẽ nhận email để bổ sung.', lab: 'Nội dung cần bổ sung', req: 1, btn: 'Gửi yêu cầu', cls: '' },
    comment: { h: 'Bổ sung / trao đổi', p: 'Người đang duyệt sẽ nhận email.', lab: 'Nội dung', req: 0, btn: 'Gửi', cls: '' },
  }[kind];
  openModal(`<h3>${C.h}</h3><p class="hint">${C.p}</p>
    <div class="grid" style="margin-top:12px"><div><label class="f">${C.lab}${C.req ? ' <span class="req">*</span>' : ''}</label><textarea class="in" id="mTx"></textarea></div>
    ${kind === 'comment' || kind === 'ask' ? filePicker() : ''}</div>
    <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn ${C.cls}" data-ok>${C.btn}</button></div>`, b => {
    b.querySelector('[data-x]').onclick = closeModal; b.querySelector('#mTx').focus();
    const getPicked = wirePicker(b);
    b.querySelector('[data-ok]').onclick = async e => {
      const text = b.querySelector('#mTx').value.trim(), picked = getPicked();
      if (C.req && !text) { toast(`Vui lòng nhập ${C.lab.toLowerCase()}.`); return; }
      if (kind === 'comment' && !text && !picked.length) { toast('Nhập nội dung hoặc chọn file.'); return; }
      const btn = e.target, label = btn.textContent; btn.disabled = true;
      try {
        let files = [];
        if (picked.length) { try { files = await uploadAll(id, picked, btn); } catch (err) { btn.disabled = false; btn.textContent = label; toast(err.message || 'Tải file thất bại.'); return; } }
        let finished = false, posted = 0;
        const doMutate = withPost => mutateTask(id, t => {
          if (t.cancelled || t.rejected) throw new Error('Đơn đã đóng.');
          const k = t.steps.findIndex(s => s.status !== 'done'), s = t.steps[k], now = Date.now();
          const fx = files.length ? { files } : {};
          if (kind === 'approve') {
            if (!s) throw new Error('Đơn đã duyệt xong.');
            s.status = 'done'; s.pct = 100; s.doneAt = now; s.doneBy = S.me.name;
            t.log = [logEntry('approve', text, { step: s.name }), ...(t.log || [])];
            if (t.steps.every(x => x.status === 'done')) { t.completedAt = now; finished = true; }
          } else if (kind === 'reject') {
            t.rejected = { by: S.me.name, byUid: S.me.uid, at: now, reason: text, step: s ? s.name : '' };
            t.log = [logEntry('reject', text, { step: s ? s.name : '' }), ...(t.log || [])];
          } else {
            t.log = [logEntry('comment', (kind === 'ask' ? 'Yêu cầu bổ sung: ' : '') + text, fx), ...(t.log || [])];
          }
        }, FORM_KEYS, withPost ? (tx, t) => { if (finished) { const ops = postingOps(t); ops.forEach(([r, d]) => tx.set(r, d)); posted = ops.length; } } : undefined);
        try { await doMutate(kind === 'approve'); }
        catch (err) {
          // Mất kết nối → không có gì được ghi, bấm duyệt lại an toàn. Thiếu quyền ghi bút toán → duyệt đơn trước, kế toán ghi bổ sung (D-03).
          if (kind === 'approve' && err.code === 'permission-denied') { finished = false; posted = -1; await doMutate(false); }
          else throw err;
        }
        if (posted === -1 && finished) toast('Đơn đã duyệt; bút toán chưa ghi được – kế toán ghi bổ sung tại Cài đặt › Đối soát.');
        closeModal();
        toast(kind === 'approve' ? (finished ? 'Đơn đã được duyệt đầy đủ.' : 'Đã duyệt, chuyển bước tiếp theo.') : kind === 'reject' ? 'Đã từ chối đơn.' : 'Đã gửi.');
        if (kind === 'approve') notify(id, finished ? 'done' : 'next');
        else if (kind === 'reject') notify(id, 'reject');
        else notify(id, 'comment', { to: kind === 'ask' || t0.assigneeUid !== S.me.uid ? 'requester' : 'approver' });
      } catch (err) { btn.disabled = false; btn.textContent = label; toast(err.message && !err.code ? err.message : errMsg(err)); }
    };
  });
}

/* ---------- PRINT ---------- */
function vPrint(a) {
  const t = getTask(S.param);
  if (!t || !isForm(t)) { a.innerHTML = '<div class="card empty">Không tìm thấy đơn.</div>'; return; }
  const F = FORMS[t.formType] || { name: t.title }, s = fstat(t), cd = new Date(t.createdAt);
  const sign = [{ r: 'Người đề nghị', n: uname(t.assigneeUid, t.assigneeName), at: t.createdAt, ok: true }]
    .concat((t.steps || []).map((st, k) => ({ r: st.name, n: uname(st.ownerUid, st.ownerName), at: st.doneAt, ok: st.status === 'done', rej: t.rejected && k === s.i.curIdx })));
  a.innerHTML = `
    <div class="noprint ptool"><a class="btn ghost" href="#hs-${esc(t.id)}">← Quay lại đơn</a><button class="btn" id="pGo">${ic('printer', 16)}In / Lưu PDF</button>
      <span class="hint">Trong hộp thoại in, chọn máy in <b>"Lưu dưới dạng PDF"</b> để xuất file PDF.</span></div>
    <div class="sheet">
      <div class="shead"><div><b>${COMPANY.name}</b><br><span>${COMPANY.addr}</span></div>
        <div class="c"><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br><u>Độc lập – Tự do – Hạnh phúc</u></div></div>
      <div class="sno">Số: ${esc(t.code)}</div>
      <h1 class="stitle">${esc(F.name.toUpperCase())}</h1>
      <p class="sto"><i>Kính gửi: Ban Giám đốc Công ty TNHH Xây dựng Kỹ thuật Arcotek</i></p>
      <table class="ftbl print">
        <tr><td class="fk">Người đề nghị</td><td class="fv">${esc(uname(t.assigneeUid, t.assigneeName))}</td></tr>
        <tr><td class="fk">Bộ phận</td><td class="fv">${esc(t.unit || '—')}</td></tr>
      </table>
      ${formContentHTML(t)}
      ${s.k === 'reject' ? `<p class="sres bad">ĐƠN BỊ TỪ CHỐI – ${esc(t.rejected.by)}: ${esc(t.rejected.reason)}</p>` : s.k === 'cancel' ? '<p class="sres bad">ĐƠN ĐÃ HỦY</p>' : s.k === 'ok' ? '<p class="sres ok">ĐÃ DUYỆT</p>' : ''}
      <p class="sdate"><i>Đồng Nai, ngày ${pad(cd.getDate())} tháng ${pad(cd.getMonth() + 1)} năm ${cd.getFullYear()}</i></p>
      <div class="signs" style="grid-template-columns:repeat(${Math.min(sign.length, 4)},1fr)">${sign.map(x => `<div><b>${esc(x.r.toUpperCase())}</b>
        <div class="sig ${x.ok ? 'ok' : x.rej ? 'bad' : ''}">${x.ok ? `${ic('check', 14)} ${x === sign[0] ? 'Đã gửi' : 'Đã duyệt'} điện tử<br><small>${fmtT(x.at)}</small>` : x.rej ? ic('x', 14) + ' Từ chối' : ''}</div><span>${esc(x.n)}</span></div>`).join('')}</div>
      <p class="sfoot">Đơn lập trên Hệ thống giao việc ARCOTEK – arcotek.vn/giaoviec · Mã ${esc(t.code)}</p>
    </div>`;
  $('#pGo').onclick = () => window.print();
}

/* ================= KHO VẬT TƯ ================= */
const MV = { in: { l: 'Nhập kho', c: 'st-done', p: 'PN', t: 'PHIẾU NHẬP KHO' }, out: { l: 'Xuất kho', c: 'st-doing', p: 'PX', t: 'PHIẾU XUẤT KHO' }, adjust: { l: 'Kiểm kê', c: 'st-soon', p: 'KK', t: 'BIÊN BẢN ĐIỀU CHỈNH TỒN KHO' } };
// GĐ 2.1: thao tác kho chỉ cho Thủ kho (cờ kho) và Ban giám đốc – người lập phiếu phải có quyền giá nhập để ghi đúng chi phí công trình
const isKho = () => cap('kho.op');
const fmtQ = n => { n = Math.round((+n || 0) * 1000) / 1000; return n.toLocaleString('vi-VN', { maximumFractionDigits: 3 }); };
const parseQ = s => { const n = parseFloat(String(s || '').replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
const itemList = () => Object.values(S.items).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'vi'));
const findItem = name => { const n = (name || '').trim().toLowerCase(); return itemList().find(i => (i.name || '').trim().toLowerCase() === n || (i.code || '').toLowerCase() === n); };
const itemLabel = i => `${i.name}${i.spec ? ' – ' + i.spec : ''}`;
const lowStock = i => (+i.min || 0) > 0 && (+i.qty || 0) <= (+i.min || 0);
const movesOfTask = id => S.moves.filter(m => m.refTask === id);
const itemsDatalist = () => `<datalist id="dlItems">${itemList().map(i => `<option value="${esc(i.name)}">${esc((i.code || '') + (i.spec ? ' · ' + i.spec : '') + ' · tồn ' + fmtQ(i.qty) + ' ' + (i.unit || ''))}</option>`).join('')}</datalist>`;

/** Ghi phiếu kho và cập nhật tồn trong 1 giao dịch. lines: [{itemId?, name, spec, unit, qty, price}] */
/* ---------- Tính giá xuất kho (GĐ 2.2) ----------
   Phương pháp cấu hình tại meta/costing.method: 'avg' (bình quân gia quyền sau mỗi lần nhập – mặc định)
   hoặc 'last' (giá nhập gần nhất – chỉ để đối chiếu, không khuyến nghị). FIFO: thiết kế, chưa cài đặt.
   Mỗi phiếu lưu sổ kho đầy đủ trong stock_move_costs (tồn đầu → nhập → xuất → tồn cuối, giá trị từng bước).
   Giá trị lịch sử không bao giờ tính lại khi có giá nhập mới. */
const COST_METHODS = { avg: 'Bình quân gia quyền sau mỗi lần nhập', last: 'Giá nhập gần nhất (chỉ để đối chiếu)' };
const r0 = v => Math.round(v);              // làm tròn đến đồng
const q3 = v => Math.round(v * 1000) / 1000; // số lượng 3 chữ số thập phân
async function saveMove(m, lines) {
  if (S._ensure) await S._ensure('items');   // GĐ 2.3.3: danh mục tải theo phân hệ – bảo đảm có trước khi ghi phiếu
  if (!cap('kho.op')) throw new Error('Bạn không có quyền nhập / xuất / kiểm kê kho.');
  if (!cap('kho.price')) throw new Error('Người lập phiếu kho cần quyền xem giá nhập để tính giá trị xuất kho.');
  for (const l of lines) {
    if (l.itemId && S.items[l.itemId]) continue;
    const ex = findItem(l.name); if (ex) { l.itemId = ex.uid; continue; }
    if (m.type !== 'in' || m.ret) throw new Error(`"${l.name}" chưa có trong danh mục kho.`);
    if (!l.unit) throw new Error(`Nhập đơn vị tính cho vật tư mới "${l.name}".`);
    const id = rid(12);
    await setDoc(doc(db, 'items', id), { code: 'VT' + rid(4, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'), name: l.name.trim(), spec: l.spec || '', unit: l.unit, group: '', min: 0, qty: 0, createdAt: Date.now(), updatedAt: Date.now() });
    l.itemId = id;
  }
  if (m.ret && !m.retOf) throw new Error('Phiếu hoàn trả phải chọn phiếu xuất gốc.');
  const id = rid(14), now = Date.now();
  const move = { ...m, code: MV[m.type].p + newCode().slice(2), createdAt: now, byUid: S.me.uid, by: S.me.name,
    items: lines.map(l => ({ itemId: l.itemId, name: l.name, spec: l.spec || '', unit: l.unit || '', qty: q3(+l.qty) })) };
  move.itemIds = [...new Set(move.items.map(x => x.itemId))];
  if (move.items.some(x => !(x.qty > 0) && m.type !== 'adjust')) throw new Error('Số lượng phải lớn hơn 0.');
  let ledger;
  await runTransaction(db, async tx => {
    const cfgSn = await tx.get(doc(db, 'meta', 'costing')), method = (cfgSn.exists() && cfgSn.data().method) || 'avg';
    const it = {}, ic0 = {};
    for (const iid of move.itemIds) { it[iid] = await tx.get(doc(db, 'items', iid)); ic0[iid] = await tx.get(doc(db, 'item_costs', iid)); if (!it[iid].exists()) throw new Error('Vật tư không còn trong danh mục.'); }
    let orig = null, origRef = null;
    if (m.ret) { origRef = doc(db, 'stock_move_costs', m.retOf); orig = await tx.get(origRef); if (!orig.exists()) throw new Error('Không tìm thấy giá của phiếu xuất gốc.'); }
    // FW-3 (2.3.1): phiếu nhập theo đơn mua gắn 1 phiếu nhận 'kho' đã hoàn tất (SL đã qua lũy kế theo dòng); mỗi phiếu nhận 1 phiếu kho
    let rcRef = null;
    if (m.poId) { if (m.type !== 'in' || m.ret || !m.rcvId) throw new Error('Phiếu nhập theo đơn mua phải gắn phiếu nhận hàng.'); rcRef = doc(db, 'receipts', m.rcvId); const rs = await tx.get(rcRef);
      if (!rs.exists() || rs.data().status !== 'xong' || rs.data().mode !== 'kho' || rs.data().poId !== m.poId) throw new Error('Phiếu nhận hàng chưa hoàn tất.'); if (rs.data().stockMoveId) throw new Error('Phiếu nhận này đã lập phiếu kho.'); }
    // trạng thái hiện tại từng vật tư (số lượng lấy từ items – nguồn tồn kho; giá trị lấy từ item_costs)
    const st = {}; move.itemIds.forEach(iid => { const c = ic0[iid].exists() ? ic0[iid].data() : {}, q = +it[iid].data().qty || 0;
      st[iid] = { q, v: c.value !== undefined ? +c.value : r0(q * (+c.avg || +c.price || 0)), last: +c.last || +c.price || 0 };
      if (c.qty !== undefined && Math.abs(+c.qty - q) > 0.0005) console.warn('Lệch SL giữa items và item_costs', iid, q, c.qty); });
    const out = [], short = [], retUsed = orig ? { ...(orig.data().returned || {}) } : null;
    move.items.forEach((x, k) => {
      const s0 = st[x.itemId], avg = s0.q > 0 ? s0.v / s0.q : s0.last, L = { itemId: x.itemId, qOpen: q3(s0.q), vOpen: r0(s0.v), qIn: 0, vIn: 0, pIn: 0, qOut: 0, pOut: 0, vOut: 0, round: 0 };
      let dir = m.type === 'out' ? -1 : m.type === 'in' ? 1 : Math.sign(x.qty), q = Math.abs(x.qty);
      if (dir > 0) {
        let p;
        if (m.ret) { const ol = (orig.data().lines || []).find(y => y.itemId === x.itemId); if (!ol) throw new Error(`"${x.name}" không có trong phiếu xuất gốc.`);
          const left = q3(ol.qOut - (retUsed[x.itemId] || 0)); if (q > left + 1e-9) throw new Error(`"${x.name}": chỉ còn hoàn trả tối đa ${fmtQ(left)} (đã xuất ${fmtQ(ol.qOut)}).`);
          retUsed[x.itemId] = q3((retUsed[x.itemId] || 0) + q); p = ol.pOut; }
        else if (m.type === 'adjust') p = avg;                       // thừa kiểm kê: theo đơn giá bình quân hiện hành
        else { p = +lines[k].price || 0; if (!(p > 0)) throw new Error(`Nhập đơn giá cho "${x.name}".`); }
        L.qIn = q; L.pIn = p; L.vIn = r0(q * p); s0.q = q3(s0.q + q); s0.v = s0.v + L.vIn; if (!m.ret && m.type === 'in') s0.last = p;
      } else {
        if (q > s0.q + 1e-9) { short.push(`${x.name}: tồn ${fmtQ(s0.q)}, cần ${fmtQ(q)}`); return; }   // chặn tồn âm
        const p = method === 'last' ? s0.last : avg; let v = r0(q * p);
        if (q3(s0.q - q) === 0 || v > s0.v) { L.round = s0.v - v; v = r0(s0.v); }  // xuất hết: lấy toàn bộ giá trị còn lại → hết chênh lệch làm tròn
        L.qOut = q; L.pOut = q > 0 ? v / q : p; L.vOut = v; s0.q = q3(s0.q - q); s0.v = s0.v - v;
      }
      L.qClose = s0.q; L.vClose = r0(s0.v); L.avgClose = s0.q > 0 ? s0.v / s0.q : 0; out.push(L);
    });
    if (short.length) throw new Error('Không đủ hàng trong kho (không cho tồn âm):\n' + short.join('\n'));
    const total = out.reduce((s, L) => s + L.vIn + L.vOut, 0);
    ledger = { method, lines: out, total, at: now, by: S.me.uid, ...(m.retOf ? { retOf: m.retOf } : {}) };
    tx.set(doc(db, 'stock_moves', id), move);
    tx.set(doc(db, 'stock_move_costs', id), ledger);
    if (rcRef) tx.update(rcRef, { stockMoveId: id });
    if (orig) tx.update(origRef, { returned: retUsed });
    for (const iid of move.itemIds) { const s0 = st[iid];
      tx.update(doc(db, 'items', iid), { qty: s0.q, updatedAt: now });
      tx.set(doc(db, 'item_costs', iid), { qty: s0.q, value: r0(s0.v), avg: s0.q > 0 ? s0.v / s0.q : 0, last: s0.last, method, updatedAt: now, by: S.me.uid }); }
    // Chi phí vật tư công trình ghi CÙNG giao dịch → không có phiếu kho mà thiếu chi phí, không trùng (id theo phiếu)
    if (m.projectId && (m.type === 'out' || m.ret)) tx.set(doc(db, 'project_costs', m.projectId, 'entries', (m.type === 'out' ? 'px_' : 'pn_') + id),
      { kind: 'actual', cat: 'vt', amount: (m.type === 'out' ? 1 : -1) * total, src: m.type === 'out' ? 'px' : 'pn', ref: id, refCode: move.code, ...(m.retOf ? { refOf: m.retOf } : {}), date: m.date || ymd(), desc: (m.type === 'out' ? 'Xuất kho: ' : 'Hoàn trả kho: ') + move.items.slice(0, 3).map(x => x.name).join(', ') + (move.items.length > 3 ? '…' : ''), confirmed: true, at: now, by: S.me.uid });
  });
  return { id, code: move.code, ledger };
}
/* ---------- PAGE ---------- */
function vKho(a) {
  const items = itemList(), low = items.filter(lowStock), val = items.reduce((s, i) => s + ival(i.uid, +i.qty || 0), 0), cP = anyF('costprice');
  const month = ymd().slice(0, 7), mCount = S.moves.filter(m => (m.date || '').startsWith(month)).length;
  S.f.ktab = S.f.ktab || 'ton';
  a.innerHTML = `
    <div class="ph"><div><h1>Quản lý kho</h1><div class="sub">Tồn kho tự cập nhật theo phiếu nhập, phiếu xuất và kiểm kê.${isKho() ? '' : ' Bạn chỉ có quyền xem – muốn lấy vật tư hãy gửi <a href="#don-moi-vattu">Đề nghị xuất vật tư</a>.'}</div></div>
      ${isKho() ? `<div class="tools"><button class="btn green" id="kIn" type="button">${ic('arrow-down-to-line', 16)}Nhập kho</button><button class="btn" id="kOut" type="button">${ic('arrow-up-from-line', 16)}Xuất kho</button><button class="btn ghost" id="kNew" type="button">${ic('plus', 16)}Vật tư mới</button></div>` : ''}</div>
    <div class="kpis ${cP ? 'k4' : 'k3'}">
      <button type="button" class="kpi k-all" id="kAll"><span class="ki">${ic('boxes', 20)}</span><b>${items.length}</b><span>Mã vật tư</span></button>
      <button type="button" class="kpi k-late" id="kLow"><span class="ki">${ic('triangle-alert', 20)}</span><b>${low.length + items.filter(i => (+i.qty || 0) <= 0 && !lowStock(i)).length}</b><span>Sắp hết / hết hàng</span></button>
      ${cP ? `<div class="kpi k-done nb"><span class="ki">${ic('wallet', 20)}</span><b class="money2">${fmtMoney(val)}</b><span>Giá trị tồn (${(S.costCfg || {}).method === 'last' ? 'giá nhập gần nhất' : 'bình quân gia quyền'})</span></div>` : ''}
      <button type="button" class="kpi k-doing" id="kMv"><span class="ki">${ic('clipboard-list', 20)}</span><b>${mCount}</b><span>Phiếu trong tháng</span></button>
    </div>
    ${isKho() ? (() => { const pend = S.tasks.filter(t => isForm(t) && t.formType === 'mua' && fstat(t).k === 'ok' && !movesOfTask(t.id).some(m => m.type === 'in')); return pend.length ? `<div class="card pad kpend"><div class="sec-h"><h3>${ic('arrow-down-to-line', 17)} Đơn mua đã duyệt – chờ nhập kho (${pend.length})</h3></div>
      ${pend.map(t => `<div class="kprow"><div><a href="#hs-${esc(t.id)}" class="code">${esc(t.code)}</a> <b>${esc(t.assigneeName)}</b> · ${esc(FORMS.mua.sub(t.form?.data || {}))}<div class="hint" style="margin:0">${esc(t.form?.data?.congtrinh || '')}${t.form?.data?.ncc ? ' · NCC: ' + esc(t.form.data.ncc) : ''}</div></div><button class="btn green sm" data-imp="${esc(t.id)}">Nhập kho</button></div>`).join('')}</div>` : ''; })() : ''}
    <div class="seg" style="margin-bottom:12px">${[['ton', 'Tồn kho'], ['phieu', 'Phiếu nhập / xuất']].map(([k, l]) => `<button type="button" data-kt="${k}" class="${S.f.ktab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div id="kBody"></div>`;
  $$('[data-kt]', a).forEach(b => b.onclick = () => { S.f.ktab = b.dataset.kt; vKho(a); });
  $('#kLow').onclick = () => { S.f.ktab = 'ton'; S.f.kfil = 'low'; vKho(a); };
  $('#kAll').onclick = () => { S.f.ktab = 'ton'; S.f.kfil = ''; vKho(a); };
  $('#kMv').onclick = () => { S.f.ktab = 'phieu'; vKho(a); };
  $('#kIn') && ($('#kIn').onclick = () => stockDialog('in'));
  $('#kOut') && ($('#kOut').onclick = () => stockDialog('out'));
  $('#kNew') && ($('#kNew').onclick = () => itemDialog(null));
  $$('[data-imp]', a).forEach(b => b.onclick = () => importFromForm(getTask(b.dataset.imp)));
  S.f.ktab === 'ton' ? drawTon() : drawPhieu();
}
function drawTon() {
  const box = $('#kBody'); if (!box) return;
  const groups = [...new Set(itemList().map(i => i.group).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'vi'));
  const projs = projList().filter(p => S.moves.some(m => m.projectId === p.id));
  box.innerHTML = `<div class="card list-card"><div class="tb"><div class="sbox">${ic('search', 16)}<input class="in sm" id="kq" type="search" placeholder="Lọc mã, tên, quy cách…" value="${esc(S.f.kq || '')}"></div>
    <div class="seg" id="kf">${[['', 'Tất cả'], ['ok', 'Còn hàng'], ['low', 'Sắp hết'], ['zero', 'Hết hàng']].map(([k, l]) => `<button type="button" data-kf="${k}" class="${(S.f.kfil || '') === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${groups.length ? `<select class="in sm" id="kg" aria-label="Nhóm vật tư"><option value="">Mọi nhóm</option>${groups.map(g => `<option ${S.f.kgrp === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>` : ''}
    ${projs.length ? `<select class="in sm" id="kp" aria-label="Công trình"><option value="">Mọi công trình</option>${projs.map(p => `<option value="${esc(p.id)}" ${S.f.kproj === p.id ? 'selected' : ''}>${esc(p.code + ' – ' + p.name)}</option>`).join('')}</select>` : ''}
    <span class="grow"></span><button class="btn ghost sm" id="kCsv" type="button">${ic('file-spreadsheet', 16)}Xuất Excel</button></div><div id="kTbl"></div></div>`;
  const draw = () => {
    const q = (S.f.kq || '').trim().toLowerCase();
    const rows = itemList().filter(i => !q || [i.code, i.name, i.spec, i.group].join(' ').toLowerCase().includes(q))
      .filter(i => S.f.kfil === 'low' ? lowStock(i) && (+i.qty || 0) > 0 : S.f.kfil === 'zero' ? (+i.qty || 0) <= 0 : S.f.kfil === 'ok' ? (+i.qty || 0) > 0 && !lowStock(i) : true)
      .filter(i => !S.f.kgrp || i.group === S.f.kgrp)
      .filter(i => !S.f.kproj || S.moves.some(m => m.type === 'out' && m.projectId === S.f.kproj && (m.itemIds || []).includes(i.uid)));
    $('#kTbl').innerHTML = rows.length ? `<div><div class="tw"><table class="tbl2 ktbl2" style="min-width:1040px"><thead><tr><th style="width:90px">Mã</th><th>Tên vật tư / quy cách</th><th style="width:136px">Nhóm</th><th style="width:62px">ĐVT</th><th class="r" style="width:80px">Tồn</th><th class="r" style="width:84px">Tối thiểu</th><th style="width:106px">Tình trạng</th>${anyF('costprice') ? '<th class="r" style="width:110px">Giá nhập</th><th class="r" style="width:128px">Giá trị</th>' : ''}</tr></thead><tbody>
      ${rows.map(i => `<tr data-it="${esc(i.uid)}" class="${(+i.qty || 0) <= 0 ? 'zero' : lowStock(i) ? 'low' : ''}"><td class="code2">${esc(i.code || '')}</td><td class="ttl2" title="${esc(i.name)}${i.spec ? ' – ' + esc(i.spec) : ''}"><b>${esc(i.name)}</b>${i.spec ? `<small>${esc(i.spec)}</small>` : ''}</td><td class="mut">${esc(i.group || '')}</td><td>${esc(i.unit || '')}</td>
        <td class="num r"><b>${fmtQ(i.qty)}</b></td><td class="num r mut">${i.min ? fmtQ(i.min) : ''}</td><td>${(+i.qty || 0) <= 0 ? '<span class="b2 b-late">Hết hàng</span>' : lowStock(i) ? '<span class="b2 b-soon">Sắp hết</span>' : '<span class="b2 b-done">Còn hàng</span>'}</td>${anyF('costprice') ? `<td class="num r">${ipr(i.uid) ? fmtMoney(ipr(i.uid)) : ''}</td><td class="num r">${ival(i.uid, +i.qty || 0) ? fmtMoney(ival(i.uid, +i.qty || 0)) : ''}</td>` : ''}</tr>`).join('')}</tbody></table></div></div>`
      : `<div class="card empty">${itemList().length ? 'Không có vật tư phù hợp.' : 'Kho chưa có vật tư nào.' + (isKho() ? ' Bấm <b>+ Nhập kho</b> để nhập lần đầu (vật tư mới được thêm vào danh mục tự động).' : '')}</div>`;
    $$('[data-it]').forEach(r => r.onclick = () => itemDialog(r.dataset.it));
  };
  $('#kq').oninput = e => { S.f.kq = e.target.value; draw(); };
  $$('#kf button').forEach(b => b.onclick = () => { S.f.kfil = b.dataset.kf; $$('#kf button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  $('#kg') && ($('#kg').onchange = e => { S.f.kgrp = e.target.value; draw(); });
  $('#kp') && ($('#kp').onchange = e => { S.f.kproj = e.target.value; draw(); });
  $('#kCsv').onclick = () => {
    const head = ['Mã', 'Tên vật tư', 'Quy cách', 'Nhóm', 'ĐVT', 'Tồn', 'Tối thiểu', 'Giá nhập gần nhất', 'Giá trị tồn'];
    const lines = itemList().map(i => [i.code, i.name, i.spec, i.group, i.unit, i.qty || 0, i.min || 0, ...(anyF('costprice') ? [Math.round(ipr(i.uid)), ival(i.uid, +i.qty || 0)] : [])]);
    const csv = '﻿' + [head, ...lines].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const aEl = document.createElement('a'); aEl.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    aEl.download = `ton-kho-ARCOTEK-${ymd()}.csv`; document.body.appendChild(aEl); aEl.click(); setTimeout(() => { URL.revokeObjectURL(aEl.href); aEl.remove(); }, 1000);
  };
  draw();
}
function drawPhieu() {
  const box = $('#kBody'); if (!box) return;
  box.innerHTML = `<div class="card list-card"><div class="tb"><div class="sbox">${ic('search', 16)}<input class="in sm" id="pq" type="search" placeholder="Lọc số phiếu, công trình, nhà cung cấp, vật tư…" value="${esc(S.f.pq || '')}"></div>
    <select class="in sm" id="pt" aria-label="Loại phiếu"><option value="">Tất cả phiếu</option>${Object.entries(MV).map(([k, v]) => `<option value="${k}" ${S.f.pt === k ? 'selected' : ''}>${v.l}</option>`).join('')}</select></div><div id="pList"></div></div>`;
  const draw = () => {
    const q = (S.f.pq || '').trim().toLowerCase();
    const rows = S.moves.filter(m => !S.f.pt || m.type === S.f.pt)
      .filter(m => !q || [m.code, m.congtrinh, m.ncc, m.nguoinhan, m.note, ...(m.items || []).map(x => x.name)].join(' ').toLowerCase().includes(q));
    const MB = { in: 'b-done', out: 'b-doing', adjust: 'b-soon' };
    $('#pList').innerHTML = rows.length ? `<div class="tw"><table class="tbl2"><thead><tr><th style="width:150px">Số phiếu</th><th style="width:110px">Loại</th><th style="width:110px">Ngày</th><th>Công trình / NCC / ghi chú</th><th>Vật tư</th><th class="r" style="width:140px">Tổng tiền</th><th style="width:150px">Người lập</th></tr></thead><tbody>${rows.map(m => `<tr data-href="#pk-${esc(m.id)}" tabindex="0"><td class="code2">${esc(m.code)}</td><td><span class="b2 ${MB[m.type]}">${MV[m.type].l}</span></td><td class="num">${fmtD(m.date)}</td><td class="ttl2">${esc(m.congtrinh || m.ncc || m.note || '')}${m.refCode ? `<small>Từ đơn ${esc(m.refCode)}</small>` : ''}</td><td class="ttl2 mut" title="${esc((m.items || []).map(x => x.name).join(', '))}">${(m.items || []).length} dòng: ${esc((m.items || []).slice(0, 2).map(x => x.name).join(', '))}${(m.items || []).length > 2 ? '…' : ''}</td><td class="num r">${m.total ? fmtMoney(m.total) : ''}</td><td>${person(m.byUid, m.by || '')}</td></tr>`).join('')}</tbody></table></div>
      <div class="mcards">${rows.map(m => `<a class="mc" href="#pk-${esc(m.id)}"><div class="r"><span class="code2">${esc(m.code)}</span><span class="sp"></span><span class="b2 ${MB[m.type]}">${MV[m.type].l}</span></div><b>${esc(m.congtrinh || m.ncc || m.note || MV[m.type].l)}</b><div class="r sm">${fmtD(m.date)} · ${(m.items || []).length} dòng${m.total ? ' · ' + fmtMoney(m.total) : ''}</div></a>`).join('')}</div>`
      : '<div class="empty sm"><b>Chưa có phiếu nào</b></div>';
    $$('#pList tr[data-href]').forEach(r => r.onclick = () => go(r.dataset.href.slice(1)));
    if (S.moveMore) { const mb = document.createElement('div'); mb.className = 'tfoot'; mb.innerHTML = `<span>Đang hiển thị ${S.moves.length} phiếu mới nhất</span><button class="btn ghost sm" id="mvMore" type="button">Tải thêm phiếu cũ hơn</button>`; $('#pList').appendChild(mb); $('#mvMore').onclick = e => { e.target.disabled = true; S._subMoves && S._subMoves().catch(err => toast(errMsg(err))); }; }
  };
  $('#pq').oninput = e => { S.f.pq = e.target.value; draw(); };
  $('#pt').onchange = e => { S.f.pt = e.target.value; draw(); };
  draw();
}

/* ---------- STOCK DIALOG (nhập / xuất) ---------- */
function stockDialog(type, pre = {}, onDone) {
  if (S._ensure && !S._lazy.items.ok) { S._ensure('items').then(() => stockDialog(type, pre, onDone)); return; }   // mở hộp thoại khi đã có danh mục
  const IN = type === 'in';
  const lines = (pre.lines && pre.lines.length ? pre.lines : [{}]).map(l => ({ ...l }));
  const pctV = pre.projectId && getP(pre.projectId) ? projLabel(getP(pre.projectId)) : pre.congtrinh || '';
  openModal(`<h3>${IN ? ic('arrow-down-to-line', 18) + ' Phiếu nhập kho' : ic('arrow-up-from-line', 18) + ' Phiếu xuất kho'}${pre.refCode ? ` <span class="hint">– từ đơn ${esc(pre.refCode)}</span>` : ''}</h3>
    <div class="grid" style="margin-top:12px">
      <div class="grid g3">
        <div><label class="f">Ngày ${IN ? 'nhập' : 'xuất'}</label><input class="in" type="date" id="sDate" value="${ymd()}"></div>
        <div><label class="f">${IN ? 'Nhà cung cấp' : 'Công trình nhận'}${IN ? '' : ' <span class="req">*</span>'}</label><input class="in" id="sA" ${IN ? '' : 'list="dlProj" placeholder="Gõ mã / tên công trình"'} value="${esc(IN ? pre.ncc || '' : pctV)}"></div>
        <div><label class="f">${IN ? 'Cho công trình (nếu có)' : 'Người nhận'}</label><input class="in" id="sB" ${IN ? 'list="dlProj" placeholder="Gõ mã / tên công trình"' : ''} value="${esc(IN ? pctV : pre.nguoinhan || '')}"></div>
      </div>${projOpts()}
      ${IN ? `<div id="sPoW"><label class="f">Theo đơn mua (nhập kho) <span class="hint" style="font-weight:400">– chọn để đối chiếu SL đặt, chặn nhận vượt 100%</span></label><select class="in" id="sPo"><option value="">— Không theo đơn mua —</option>${S.tasks.filter(x => isForm(x) && x.formType === 'mua' && fstat(x).k === 'ok' && (x.form.data || {}).nhanhang !== 'Giao thẳng công trình').sort((a, c) => (c.createdAt || 0) - (a.createdAt || 0)).slice(0, 200).map(x => `<option value="${esc(x.id)}" ${pre.poId === x.id ? 'selected' : ''}>${esc(x.code)} · ${esc(((x.form.data || {}).ncc || (x.form.data || {}).congtrinh || '').slice(0, 50))}</option>`).join('')}</select></div>` : ''}
      ${IN ? `<label class="chk"><input type="checkbox" id="sRet" ${pre.ret ? 'checked' : ''} onchange="this.closest('.modal').querySelector('#sRetW').hidden=!this.checked"> Vật tư <b>hoàn trả</b> từ công trình về kho (giảm chi phí vật tư của công trình theo đơn giá của phiếu xuất gốc)</label>
        <div id="sRetW" hidden><label class="f">Phiếu xuất gốc <span class="req">*</span></label><select class="in" id="sRetOf"><option value="">— Chọn phiếu xuất cho công trình —</option>${S.moves.filter(x => x.type === 'out' && x.projectId).sort((a, c) => (c.createdAt || 0) - (a.createdAt || 0)).slice(0, 200).map(x => `<option value="${esc(x.id)}" data-p="${esc(x.projectId)}">${esc(x.code)} · ${fmtDs(x.date)} · ${esc(projName({ projectId: x.projectId }) || x.congtrinh || '')}</option>`).join('')}</select></div>` : ''}
      <div><label class="f">Danh sách vật tư <span class="hint" style="font-weight:400">– gõ tên để chọn từ danh mục${IN ? '; tên mới sẽ được thêm vào danh mục' : ''}</span></label><div id="sLines"></div></div>
      <div><label class="f">Ghi chú</label><input class="in" id="sNote" value="${esc(pre.note || '')}"></div>
    </div>${itemsDatalist()}
    <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn ${IN ? 'green' : ''}" data-ok>${IN ? 'Lưu phiếu nhập' : 'Lưu phiếu xuất'}</button></div>`, b => {
    b.classList.add('wide');
    const box = b.querySelector('#sLines');
    const sync = (l, name) => { const it = findItem(name); l.itemId = it ? it.uid : null; if (it) { l.unit = it.unit; l.spec = l.spec || it.spec; if (IN && !l.price && ipr(it.uid)) l.price = ipr(it.uid); } };
    lines.forEach(l => { if (!l.itemId || !S.items[l.itemId]) sync(l, l.name); });
    const draw = () => {
      box.innerHTML = `<div class="itbl-wrap"><table class="itbl edit it-kho"><thead><tr><th style="width:4%">#</th><th style="width:34%">Vật tư</th><th style="width:10%">ĐVT</th><th style="width:12%" class="num">Tồn hiện tại</th><th style="width:12%" class="num">SL ${IN ? 'nhập' : 'xuất'}</th>${IN ? '<th style="width:14%" class="num">Đơn giá</th><th style="width:14%" class="num">Thành tiền</th>' : ''}<th style="width:4%"></th></tr></thead><tbody>
        ${lines.map((l, i) => { const it = l.itemId && S.items[l.itemId]; return `<tr>
          <td class="no">${i + 1}</td>
          <td data-l="Vật tư" class="c-ten"><input class="in" data-i="${i}" data-f="name" list="dlItems" value="${esc(l.name || '')}" placeholder="Tên vật tư">${!it && l.name ? `<span class="newtag">${IN ? 'mới' : 'chưa có'}</span>` : ''}</td>
          <td data-l="ĐVT"><input class="in" data-i="${i}" data-f="unit" value="${esc(l.unit || '')}" ${it ? 'readonly' : ''}></td>
          <td data-l="Tồn" class="num tcalc">${it ? fmtQ(it.qty) : '—'}</td>
          <td data-l="SL"><input class="in num" data-i="${i}" data-f="qty" inputmode="decimal" value="${l.qty ?? ''}"></td>
          ${IN ? `<td data-l="Đơn giá"><input class="in num" data-i="${i}" data-f="price" inputmode="numeric" value="${l.price ? (+l.price).toLocaleString('vi-VN') : ''}"></td><td data-l="Thành tiền" class="num tcalc" data-tt="${i}">${fmtMoney((+l.qty || 0) * (+l.price || 0))}</td>` : ''}
          <td class="tdel"><button type="button" class="ib del" data-del="${i}">${ICON.x}</button></td></tr>`; }).join('')}</tbody>
        ${IN ? `<tfoot><tr><td colspan="6" class="num"><b>Tổng cộng</b></td><td colspan="2" class="num"><b id="sTot">${fmtMoney(lines.reduce((s, l) => s + (+l.qty || 0) * (+l.price || 0), 0))}</b></td></tr></tfoot>` : ''}</table></div>
        <button type="button" class="btn ghost sm" data-add style="margin-top:8px">+ Thêm dòng</button>`;
      $$('input', box).forEach(inp => {
        const l = lines[+inp.dataset.i], f = inp.dataset.f;
        inp.oninput = () => {
          if (f === 'price') { const n = parseMoney(inp.value); l.price = n; inp.value = n ? n.toLocaleString('vi-VN') : ''; }
          else if (f === 'qty') l.qty = inp.value;
          else l[f] = inp.value;
          if (IN) { const tt = box.querySelector(`[data-tt="${inp.dataset.i}"]`); if (tt) tt.textContent = fmtMoney((+parseQ(l.qty)) * (+l.price || 0)); const st = box.querySelector('#sTot'); if (st) st.textContent = fmtMoney(lines.reduce((s, x) => s + parseQ(x.qty) * (+x.price || 0), 0)); }
        };
        if (f === 'name') inp.onchange = () => { sync(l, inp.value); draw(); };
      });
      $$('[data-del]', box).forEach(x => x.onclick = () => { lines.splice(+x.dataset.del, 1); if (!lines.length) lines.push({}); draw(); });
      box.querySelector('[data-add]').onclick = () => { lines.push({}); draw(); $$('tbody tr', box).pop().querySelector('input').focus(); };
    };
    draw();
    let poSel = null;   // { po, tr } – phiếu nhập theo đơn mua
    const sPo = b.querySelector('#sPo');
    if (sPo) sPo.onchange = async () => {
      poSel = null; if (!sPo.value) return; const po = S.tasks.find(x => x.id === sPo.value); if (!po) return;
      try { const tsn = await getDocs(collection(db, 'po_track', po.id, 'lines')), it = po.form.data.items || [], tl = {}; tsn.docs.forEach(x => tl[+x.id] = x.data());
        const tr = { ord: it.map((r, i) => (tl[i] || {}).ord ?? ordOf(po, i)), rcv: it.map((r, i) => (tl[i] || {}).rcv || 0), extra: it.map((r, i) => (tl[i] || {}).extra || 0) }; poSel = { po, tr };
        lines.length = 0; it.forEach((r, i) => { const left = q3(tr.ord[i] + tr.extra[i] - tr.rcv[i]); if (left > 0) { const l = { name: r.ten || '', unit: r.dvt || '', qty: String(left), price: +r.gia || 0, poLine: i }; sync(l, l.name); l.price = +r.gia || l.price; lines.push(l); } });
        if (!lines.length) { lines.push({}); toast('Đơn mua đã nhận đủ 100% – muốn nhận thêm cần đề nghị nhận vượt.'); }
        const nc = b.querySelector('#sA'); if (nc && !nc.value) nc.value = po.form.data.ncc || ''; draw();
      } catch (err) { toast(errMsg(err)); }
    };
    if (sPo && pre.poId && !pre.rcvId) sPo.onchange();
    if (pre.rcvId && sPo) { sPo.value = pre.poId; sPo.disabled = true; }
    b.querySelector('[data-x]').onclick = closeModal;
    b.querySelector('[data-ok]').onclick = async e => {
      const ls = lines.map(l => ({ ...l, name: (l.name || '').trim(), unit: (l.unit || '').trim(), qty: parseQ(l.qty) })).filter(l => l.name);
      if (poSel) { const bad2 = ls.find(l => l.poLine === undefined); if (bad2) { toast(`"${bad2.name}" không thuộc đơn mua đã chọn – bỏ dòng này hoặc lập phiếu riêng.`); return; }
        const dq = poSel.tr.ord.map(() => 0); ls.forEach(l => dq[l.poLine] = q3(dq[l.poLine] + l.qty));
        const over = dq.map((q, i) => q3(poSel.tr.rcv[i] + q) - (poSel.tr.ord[i] + poSel.tr.extra[i])).findIndex(x => x > 1e-9);
        if (over >= 0) { toast(`"${(poSel.po.form.data.items[over] || {}).ten}": vượt 100% SL đặt (+ phần vượt đã duyệt). Gửi "Đề nghị nhận vượt" trong chi tiết đơn mua.`); return; } }
      if (!ls.length) { toast('Nhập ít nhất 1 vật tư.'); return; }
      const bad = ls.find(l => !(l.qty > 0)); if (bad) { toast(`Số lượng của "${bad.name}" phải lớn hơn 0.`); return; }
      const A = b.querySelector('#sA').value.trim(), B = b.querySelector('#sB').value.trim();
      if (!IN && !A) { toast('Nhập công trình nhận.'); return; }
      const ret = IN && b.querySelector('#sRet').checked, retOf = ret ? b.querySelector('#sRetOf').value : '', om = retOf ? S.moves.find(x => x.id === retOf) : null;
      const ctv = IN ? B : A, pj = om ? getP(om.projectId) : findProj(ctv);
      if (ret && !om) { toast('Phiếu hoàn trả phải chọn phiếu xuất gốc.'); return; }
      if (poSel && ret) { toast('Phiếu hoàn trả không chọn đơn mua.'); return; }
      const poL = poSel ? ls.reduce((m2, l) => (m2[l.poLine] = q3((m2[l.poLine] || 0) + l.qty), m2), {}) : null;
      const m = { ...(poSel || pre.rcvId ? { poId: (poSel ? poSel.po.id : pre.poId), poCode: (poSel ? poSel.po.code : ''), poLines: poL || ls.reduce((m2, l) => (m2[l.poLine] = q3((m2[l.poLine] || 0) + l.qty), m2), {}), ...(pre.rcvId ? { rcvId: pre.rcvId } : {}) } : {}), ...(pj ? { projectId: pj.id } : (om ? { projectId: om.projectId } : {})), ...(ret ? { ret: true, retOf } : {}), type, date: b.querySelector('#sDate').value || ymd(), note: b.querySelector('#sNote').value.trim(), ...(IN ? { ncc: A, congtrinh: pj ? pj.name : B } : { congtrinh: pj ? pj.name : A, nguoinhan: B }), ...(pre.refTask ? { refTask: pre.refTask, refCode: pre.refCode } : {}) };
      const btn = e.target; btn.disabled = true; btn.textContent = 'Đang lưu…';
      try {
        if (poSel && !m.rcvId) { btn.textContent = 'Đang ghi nhận theo đơn mua…'; const rc = await postReceipt(poSel.po, Object.entries(poL).map(([i, q]) => ({ i: +i, qty: q })), m.note, 'kho', (n, N) => { btn.textContent = `Ghi nhận ${n}/${N} dòng…`; }); m.rcvId = rc.id; }
        const r = await saveMove(m, ls); closeModal(); toast(`Đã lưu ${MV[type].l.toLowerCase()} ${r.code}.`); onDone && onDone(r); }
      catch (err) { btn.disabled = false; btn.textContent = IN ? 'Lưu phiếu nhập' : 'Lưu phiếu xuất'; toast(err.code ? errMsg(err) : err.message); }
    };
  });
}

/* ---------- ITEM DIALOG ---------- */
function itemDialog(id) {
  if (S._ensure && !S._lazy.items.ok) { S._ensure('items').then(() => itemDialog(id)); return; }
  const it = id ? S.items[id] : null, w = isKho();
  const hist = it ? S.moves.filter(m => (m.itemIds || []).includes(id)).slice(0, 30) : [];
  openModal(`<h3>${it ? esc(it.name) : 'Vật tư mới'}</h3>${it ? `<p class="hint">Tồn hiện tại: <b style="font-size:16px;color:var(--tx)">${fmtQ(it.qty)} ${esc(it.unit || '')}</b>${lowStock(it) ? ' · <span style="color:var(--late)">dưới mức tối thiểu</span>' : ''}</p>` : ''}
    <div class="grid" style="margin-top:12px">
      <div class="grid g3"><div><label class="f">Mã vật tư</label><input class="in" id="iCode" value="${esc(it ? it.code || '' : 'VT' + rid(4, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'))}" ${w ? '' : 'disabled'}></div>
        <div style="grid-column:span 2"><label class="f">Tên vật tư <span class="req">*</span></label><input class="in" id="iName" value="${esc(it ? it.name : '')}" ${w ? '' : 'disabled'}></div></div>
      <div class="grid g3"><div><label class="f">Quy cách / model</label><input class="in" id="iSpec" value="${esc(it ? it.spec || '' : '')}" ${w ? '' : 'disabled'}></div>
        <div><label class="f">Đơn vị tính <span class="req">*</span></label><input class="in" id="iUnit" value="${esc(it ? it.unit || '' : '')}" placeholder="cái, bình, m, bộ…" ${w ? '' : 'disabled'}></div>
        <div><label class="f">Tồn tối thiểu (cảnh báo)</label><input class="in num" id="iMin" inputmode="decimal" value="${it && it.min ? it.min : ''}" ${w ? '' : 'disabled'}></div></div>
      <div><label class="f">Nhóm</label><input class="in" id="iGroup" list="dlGroups" value="${esc(it ? it.group || '' : '')}" placeholder="VD: Bình chữa cháy, Sprinkler, Báo cháy, Ống & phụ kiện" ${w ? '' : 'disabled'}>
        <datalist id="dlGroups">${[...new Set(itemList().map(i => i.group).filter(Boolean))].map(g => `<option value="${esc(g)}">`).join('')}</datalist></div>
      ${it && w ? `<div class="kk"><b>Kiểm kê</b> – nhập số tồn thực tế để điều chỉnh:<div class="kkrow"><input class="in num" id="iReal" inputmode="decimal" placeholder="${fmtQ(it.qty)}"><input class="in" id="iWhy" placeholder="Lý do (hư hỏng, thất thoát, đếm lại…)"><button class="btn warn sm" id="iAdj" type="button">Điều chỉnh</button></div></div>` : ''}
      ${it ? `<div><label class="f">Lịch sử nhập/xuất gần đây</label>${hist.length ? `<ul class="log">${hist.map(m => { const q = (m.items || []).filter(x => x.itemId === id).reduce((s, x) => s + x.qty, 0); return `<li><div class="lh"><span class="badge ${MV[m.type].c}">${MV[m.type].l}</span><a href="#pk-${esc(m.id)}">${esc(m.code)}</a><span>${fmtD(m.date)}</span><b>${m.type === 'out' ? '−' : q < 0 ? '' : '+'}${fmtQ(q)} ${esc(it.unit || '')}</b><span>${esc(m.congtrinh || m.ncc || m.note || '')}</span></div></li>`; }).join('')}</ul>` : '<p class="hint" style="margin:0">Chưa có phiếu nào.</p>'}</div>` : ''}
    </div>
    <div class="mact">${it && isAdmin() ? '<button class="btn dghost" id="iDel" style="margin-right:auto">Xóa vật tư</button>' : ''}<button class="btn ghost" data-x>Đóng</button>${w ? '<button class="btn" data-ok>Lưu</button>' : ''}</div>`, b => {
    b.classList.add('wide');
    b.querySelector('[data-x]').onclick = closeModal;
    const ok = b.querySelector('[data-ok]');
    ok && (ok.onclick = async () => {
      const v = { code: b.querySelector('#iCode').value.trim(), name: b.querySelector('#iName').value.trim(), spec: b.querySelector('#iSpec').value.trim(), unit: b.querySelector('#iUnit').value.trim(), min: parseQ(b.querySelector('#iMin').value), group: b.querySelector('#iGroup').value.trim(), updatedAt: Date.now() };
      if (!v.name || !v.unit) { toast('Nhập tên và đơn vị tính.'); return; }
      const dup = findItem(v.name); if (dup && dup.uid !== id) { toast('Đã có vật tư cùng tên trong danh mục.'); return; }
      try { if (it) await updateDoc(doc(db, 'items', id), v); else await setDoc(doc(db, 'items', rid(12)), { ...v, qty: 0, createdAt: Date.now() }); closeModal(); toast('Đã lưu vật tư.'); }
      catch (err) { toast(errMsg(err)); }
    });
    const adj = b.querySelector('#iAdj');
    adj && (adj.onclick = async () => {
      const raw = b.querySelector('#iReal').value; if (raw === '') { toast('Nhập số tồn thực tế.'); return; }
      const real = parseQ(raw), why = b.querySelector('#iWhy').value.trim(), d = Math.round((real - (+it.qty || 0)) * 1000) / 1000;
      if (!d) { toast('Tồn thực tế bằng tồn trên hệ thống, không cần điều chỉnh.'); return; }
      if (!why) { toast('Nhập lý do điều chỉnh.'); return; }
      adj.disabled = true;
      try { const r = await saveMove({ type: 'adjust', date: ymd(), note: `Kiểm kê ${it.name}: ${fmtQ(it.qty)} → ${fmtQ(real)}. ${why}` }, [{ itemId: id, name: it.name, spec: it.spec, unit: it.unit, qty: d, price: 0 }]); closeModal(); toast(`Đã điều chỉnh tồn (${r.code}).`); }
      catch (err) { adj.disabled = false; toast(err.code ? errMsg(err) : err.message); }
    });
    const del = b.querySelector('#iDel');
    del && (del.onclick = async () => {
      if ((+it.qty || 0) !== 0) { toast('Chỉ xóa được vật tư có tồn = 0. Hãy kiểm kê về 0 trước.'); return; }
      if (!await confirmBox('Xóa vật tư?', `Xóa "${it.name}" khỏi danh mục? Các phiếu cũ vẫn giữ nguyên.`, 'Xóa', true)) return;
      try { await xoaCoNhatKy(doc(db, 'items', id)); toast('Đã xóa vật tư.'); } catch (err) { toast(errMsg(err)); }
    });
  });
}

/* ---------- PRINT PHIẾU KHO ---------- */
function vMovePrint(a) {
  const m = S.moves.find(x => x.id === S.param);
  if (!m) { a.innerHTML = `<div class="crumb"><a href="#kho">← Kho</a></div><div class="card empty">${S.loaded ? 'Không tìm thấy phiếu.' : 'Đang tải…'}</div>`; return; }
  if (cap('kho.price') && !(S.mcost || {})[m.id] && !(S._mcReq || {})[m.id]) { (S._mcReq = S._mcReq || {})[m.id] = 1; getDoc(doc(db, 'stock_move_costs', m.id)).then(sn => { if (sn.exists()) { S.mcost = S.mcost || {}; S.mcost[m.id] = sn.data(); render(); } }).catch(() => {}); }
  const T = MV[m.type], d = parseD(m.date || ymd()), IN = m.type === 'in', mc = (S.mcost || {})[m.id], price = IN && !!mc && mc.total > 0; m.items.forEach(x => x.price = mpr(m.id, x.itemId)); m.total = mc ? mc.total : 0;
  const signs = IN ? ['Người lập phiếu', 'Người giao hàng', 'Thủ kho', 'Kế toán'] : m.type === 'out' ? ['Người lập phiếu', 'Người nhận hàng', 'Thủ kho', 'Kế toán'] : ['Người lập', 'Thủ kho', 'Kế toán'];
  a.innerHTML = `
    <div class="noprint ptool"><a class="btn ghost" href="#kho">← Kho</a>${m.refTask ? `<a class="btn ghost" href="#hs-${esc(m.refTask)}">Xem đơn ${esc(m.refCode || '')}</a>` : ''}<button class="btn" id="pGo">${ic('printer', 16)}In / Lưu PDF</button></div>
    <div class="sheet">
      <div class="shead"><div><b>${COMPANY.name}</b><br><span>${COMPANY.addr}</span></div><div class="c" style="text-align:right">Số: <b>${esc(m.code)}</b><br>${m.refCode ? 'Theo đơn: ' + esc(m.refCode) : ''}</div></div>
      <h1 class="stitle">${T.t}</h1>
      <p class="sto"><i>Ngày ${pad(d.getDate())} tháng ${pad(d.getMonth() + 1)} năm ${d.getFullYear()}</i></p>
      <table class="ftbl print">
        ${IN ? `<tr><td class="fk">Nhà cung cấp</td><td class="fv">${esc(m.ncc || '—')}</td></tr>` : ''}
        ${m.congtrinh ? `<tr><td class="fk">${IN ? 'Cho công trình' : 'Công trình nhận'}</td><td class="fv">${esc(m.congtrinh)}</td></tr>` : ''}
        ${m.nguoinhan ? `<tr><td class="fk">Người nhận</td><td class="fv">${esc(m.nguoinhan)}</td></tr>` : ''}
        ${m.note ? `<tr><td class="fk">Ghi chú</td><td class="fv">${esc(m.note)}</td></tr>` : ''}
      </table>
      <div class="itbl-wrap" style="margin-top:10px"><table class="itbl view"><thead><tr><th>#</th><th>Tên vật tư</th><th>Quy cách</th><th>ĐVT</th><th class="num">Số lượng</th>${price ? '<th class="num">Đơn giá</th><th class="num">Thành tiền</th>' : ''}</tr></thead><tbody>
        ${m.items.map((x, i) => `<tr><td class="no">${i + 1}</td><td>${esc(x.name)}</td><td>${esc(x.spec || '')}</td><td>${esc(x.unit || '')}</td><td class="num">${fmtQ(x.qty)}</td>${price ? `<td class="num">${fmtMoney(x.price)}</td><td class="num">${fmtMoney(x.qty * x.price)}</td>` : ''}</tr>`).join('')}</tbody>
        ${price ? `<tfoot><tr><td colspan="6" class="num"><b>Tổng cộng</b></td><td class="num"><b>${fmtMoney(m.total)}</b></td></tr><tr><td colspan="7" class="num"><i>Bằng chữ: ${docSo(m.total)}</i></td></tr></tfoot>` : ''}</table></div>
      <div class="signs" style="grid-template-columns:repeat(${signs.length},1fr);margin-top:22px">${signs.map((s, i) => `<div><b>${s.toUpperCase()}</b><div class="sig">${i === 0 ? `<small>(đã lập trên hệ thống)<br>${fmtT(m.createdAt)}</small>` : '<small>(Ký, ghi rõ họ tên)</small>'}</div><span>${i === 0 ? esc(m.by || '') : ''}</span></div>`).join('')}</div>
      <p class="sfoot">Phiếu lập trên Hệ thống giao việc ARCOTEK – arcotek.vn/giaoviec · ${esc(m.code)}</p>
    </div>`;
  $('#pGo').onclick = () => window.print();
}

/* ---------- NỐI VỚI ĐƠN TỪ ---------- */
function exportFromForm(t) {
  const d = (t.form && t.form.data) || {};
  const lines = (d.items || []).map(r => { const it = (r.itemId && S.items[r.itemId]) || findItem(r.ten); return { itemId: it ? it.uid : null, name: it ? it.name : (r.ten || ''), spec: r.qc || (it && it.spec) || '', unit: it ? it.unit : (r.dvt || ''), qty: parseQ(r.sl) }; });
  stockDialog('out', { lines, projectId: d.projectId, congtrinh: d.congtrinh, nguoinhan: d.nguoinhan, note: `Theo đề nghị xuất vật tư ${t.code} của ${t.assigneeName}`, refTask: t.id, refCode: t.code }, async r => {
    try {
      let finished = false;
      await mutateTask(t.id, x => {
        const k = x.steps.findIndex(s => s.status !== 'done'), s = x.steps[k], now = Date.now(); if (!s) return;
        s.status = 'done'; s.pct = 100; s.doneAt = now; s.doneBy = S.me.name;
        x.log = [logEntry('approve', `Đã xuất kho – phiếu ${r.code}.`, { step: s.name }), ...(x.log || [])];
        if (x.steps.every(y => y.status === 'done')) { x.completedAt = now; finished = true; }
      }, FORM_KEYS);
      notify(t.id, finished ? 'done' : 'next');
    } catch (err) { toast('Đã xuất kho nhưng chưa cập nhật được đơn: ' + errMsg(err)); }
  });
}
function importFromForm(t) {
  const d = (t.form && t.form.data) || {};
  const lines = (d.items || []).map(r => { const it = findItem(r.ten); return { itemId: it ? it.uid : null, name: it ? it.name : (r.ten || ''), unit: it ? it.unit : (r.dvt || ''), qty: parseQ(r.sl), price: +r.gia || 0 }; });
  stockDialog('in', { lines, ncc: d.ncc, projectId: d.projectId, congtrinh: d.congtrinh, note: `Nhập theo đề nghị mua hàng ${t.code}`, refTask: t.id, refCode: t.code });
}

/* ================= CHAT ================= */
const CHAT_TITLE = 'Giao việc – ARCOTEK';
const coarse = () => window.matchMedia && matchMedia('(pointer:coarse)').matches;
const dmId = (a, b) => 'dm_' + [a, b].sort().join('_');
const chatUnread = c => !!c && (c.lastAt || 0) > (S.reads[c.id] || 0) && c.lastBy && c.lastBy !== S.me.uid;
const chatList = () => Object.values(S.chats).sort((a, b) => (a.id === 'all' ? -1 : b.id === 'all' ? 1 : (b.lastAt || 0) - (a.lastAt || 0)));
function chatName(c) {
  if (!c) return '';
  if (c.type === 'all') return 'Cả công ty';
  if (c.type === 'dm') { const o = (c.memberUids || []).find(u => u !== S.me.uid); return uname(o, 'Người dùng'); }
  if (c.type === 'task') { const t = getTask(c.taskId); return t ? `${t.code} – ${isForm(t) ? (FORMS[t.formType] || {}).name || t.title : t.title}` : (c.name || 'Công việc'); }
  return c.name || 'Nhóm';
}
function chatAvatar(c) {
  if (c.type === 'all') return '<span class="cav all">' + ic('building-2', 19) + '</span>';
  if (c.type === 'task') return '<span class="cav task">' + ic('clipboard-list', 19) + '</span>';
  if (c.type === 'group') return '<span class="cav grp">' + ic('users', 19) + '</span>';
  const o = (c.memberUids || []).find(u => u !== S.me.uid); return avatar(o, chatName(c), 'lg');
}
const shortT = ts => { if (!ts) return ''; const d = new Date(ts); return ymd(d) === ymd() ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; };
const linkify = s => esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');

/* ---------- data ---------- */
let chatMine = {}, chatAllDoc = null, chatSeen = null, chatAllCreating = false;
function chatSubscribe() {
  chatMine = {}; chatAllDoc = null; chatSeen = null; S.chats = {}; S.reads = {};
  S.dataUnsubs.push(onSnapshot(query(collection(db, 'chats'), where('memberUids', 'array-contains', S.me.uid)), snap => {
    chatMine = {}; snap.docs.forEach(d => chatMine[d.id] = { ...d.data(), id: d.id }); chatMerge();
  }, () => {}));
  S.dataUnsubs.push(onSnapshot(doc(db, 'chats', 'all'), snap => {
    if (snap.exists()) chatAllDoc = { ...snap.data(), id: 'all' };
    else if (!chatAllCreating) { chatAllCreating = true; setDoc(doc(db, 'chats', 'all'), { type: 'all', name: 'Cả công ty', createdBy: S.me.uid, createdAt: Date.now(), lastAt: 0 }).catch(() => {}); }
    chatMerge();
  }, () => {}));
  S.dataUnsubs.push(onSnapshot(doc(db, 'reads', S.me.uid), snap => { S.reads = (snap.exists() && snap.data()) || {}; chatChanged(false); }, () => {}));
}
function chatMerge() { S.chats = { ...(chatAllDoc ? { all: chatAllDoc } : {}), ...chatMine }; chatChanged(true); }
function chatChanged(fromChats) {
  // thông báo tin mới (khi đang ở tab khác / không mở đúng phòng)
  if (fromChats) {
    const now = {}; Object.values(S.chats).forEach(c => now[c.id] = c.lastAt || 0);
    if (chatSeen) Object.values(S.chats).forEach(c => {
      if ((c.lastAt || 0) > (chatSeen[c.id] || 0) && c.lastBy !== S.me.uid && (document.hidden || !(S.route === 'chat' && S.param === c.id))) chatNotify(c);
    });
    chatSeen = now;
  }
  updateChatBadge();
  if (S.route === 'chat') { drawChatList(); drawRoomHead(); }
  const tb = $('#taskChatBtn'); if (tb) tb.classList.toggle('dot', chatUnread(S.chats['task_' + tb.dataset.tid]));
}
function updateChatBadge() {
  const n = Object.values(S.chats).filter(chatUnread).length;
  const b = $('#chatBadge'); if (b) { b.textContent = n; b.hidden = !n; }
  document.title = (laThuNghiem() ? '[THỬ NGHIỆM] ' : '') + (n ? `(${n}) ` : '') + CHAT_TITLE;
  syncBell();
}
function chatNotify(c) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const at = (c.lastMention || []).includes(S.me.uid);
    const n = new Notification(`${at ? '[Nhắc đến bạn] ' : ''}${c.type === 'dm' ? '' : chatName(c) + ' · '}${c.lastName || ''}${at ? ' nhắc đến bạn' : ''}`, { body: c.lastText || '', icon: '/assets/img/logo.png', tag: c.id });
    n.onclick = () => { window.focus(); go('chat-' + c.id); n.close(); };
  } catch {}
}
async function markRead(id) {
  const c = S.chats[id]; if (!c) return;
  if ((S.reads[id] || 0) >= (c.lastAt || 0) && S.reads[id]) return;
  S.reads = { ...S.reads, [id]: Date.now() }; updateChatBadge();
  try { await setDoc(doc(db, 'reads', S.me.uid), { [id]: Date.now() }, { merge: true }); } catch {}
}
async function ensureChat(id, tpl) {
  if (S.chats[id]) return S.chats[id];
  const ref = doc(db, 'chats', id), snap = await getDoc(ref);
  if (snap.exists()) { const c = { ...snap.data(), id }; S.chats[id] = c; return c; }
  const c = { ...tpl, createdBy: S.me.uid, createdAt: Date.now(), lastAt: 0 };
  await setDoc(ref, c); S.chats[id] = { ...c, id }; return S.chats[id];
}
function chatTemplateFor(id) {
  if (id === 'all') return { type: 'all', name: 'Cả công ty' };
  if (id.startsWith('dm_')) { const [a, b] = id.slice(3).split('_'); return { type: 'dm', name: '', memberUids: [a, b] }; }
  if (id.startsWith('task_')) { const t = getTask(id.slice(5)); if (!t) return null; return { type: 'task', taskId: t.id, name: `${t.code} – ${t.title}`, memberUids: [...new Set([...(t.memberUids || []), S.me.uid])] }; }
  return null;
}

/* ---------- page ---------- */
const EMOJI = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const room = { id: null, unsub: null, liveUnsub: null, timer: null, msgs: [], pend: [], first: true, lim: 30, live: {}, reply: null, edit: null, q: '', panel: '', rec: null, typedAt: 0, keepBottom: null };
function closeRoom() {
  [room.unsub, room.liveUnsub].forEach(u => { if (u) { try { u(); } catch {} } });
  if (room.timer) clearInterval(room.timer);
  if (room.rec) { try { room.rec.cancel(); } catch {} }
  if (room.id && room.typedAt && S.me) setLive(room.id, { ['t_' + S.me.uid]: 0 });
  Object.assign(room, { pinsKey: null, unsub: null, liveUnsub: null, timer: null, id: null, msgs: [], live: {}, reply: null, edit: null, q: '', panel: '', rec: null, typedAt: 0, lim: 200 });
}
const liveRef = id => doc(db, 'chats', id, 'state', 'live');
function setLive(id, data) { if (!S.me) return; setDoc(liveRef(id), data, { merge: true }).catch(() => {}); }
function chatMembers(c) {
  if (!c) return [];
  if (c.type === 'all') return activeUsers().map(u => u.uid);
  let ids = [...(c.memberUids || [])];
  if (c.type === 'task') { const t = getTask(c.taskId); if (t) ids = [...new Set([...ids, ...(t.memberUids || [])])]; }
  return ids.filter(u => S.users[u] && S.users[u].active !== false);
}
function vChat(a) {
  a.innerHTML = `<div class="chatwrap ${S.param ? 'inroom' : ''}">
    <aside class="clist card">
      <div class="clhead"><b>Tin nhắn</b><div><button class="btn ghost sm" id="cDm" type="button" title="Nhắn riêng">${ic('square-pen', 16)}Nhắn riêng</button><button class="btn sm" id="cGrp" type="button">+ Nhóm</button></div></div>
      <div class="sbox">${ic('search', 16)}<input class="in sm" id="cSearch" type="search" placeholder="Lọc cuộc trò chuyện…" value="${esc(S.f.cq || '')}"></div>
      ${('Notification' in window) && Notification.permission === 'default' ? '<button class="cnotif" id="cNotif" type="button">' + ic('bell', 15) + ' Bật thông báo khi có tin nhắn mới</button>' : ''}
      <div id="cItems" class="citems"></div>
    </aside>
    <section class="croom card" id="cRoom"></section>
  </div>`;
  $('#cSearch').oninput = e => { S.f.cq = e.target.value; drawChatList(); };
  $('#cDm').onclick = dmDialog; $('#cGrp').onclick = () => groupDialog(null);
  $('#cNotif') && ($('#cNotif').onclick = async () => { try { await Notification.requestPermission(); } catch {} $('#cNotif').remove(); });
  drawChatList();
  openRoom(S.param);
}
function drawChatList() {
  const box = $('#cItems'); if (!box) return;
  const q = (S.f.cq || '').trim().toLowerCase();
  const rows = chatList().filter(c => !q || chatName(c).toLowerCase().includes(q)).filter(c => c.type !== 'task' || c.lastAt || c.id === S.param);
  box.innerHTML = rows.map(c => {
    const un = chatUnread(c), at = un && (c.lastMention || []).includes(S.me.uid);
    const who = c.lastBy === S.me.uid ? 'Bạn: ' : (c.type !== 'dm' && c.lastName ? c.lastName.split(' ').slice(-1)[0] + ': ' : '');
    return `<a class="citem ${c.id === S.param ? 'on' : ''} ${un ? 'un' : ''}" href="#chat-${esc(c.id)}">${chatAvatar(c)}
      <span class="cmid"><b>${esc(chatName(c))}</b><span>${c.lastAt ? esc(who + (c.lastText || '')) : '<i>Chưa có tin nhắn</i>'}</span></span>
      <span class="cside"><small>${shortT(c.lastAt)}</small>${at ? '<i class="uat" title="Nhắc đến bạn">@</i>' : un ? '<i class="udot"></i>' : ''}</span></a>`;
  }).join('') || '<div class="empty" style="padding:24px 10px">Chưa có cuộc trò chuyện.</div>';
}
/* GĐ 2.3.3: listener CHỈ 30 tin mới nhất; tin cũ hơn tải MỘT LẦN theo trang 30 (con trỏ startAfter) → chỉ tính phí phần mới, không đọc lại */
function subMsgs(id, more) {
  if (more && room.oldest) { getDocs(query(collection(db, 'chats', id, 'messages'), orderBy('t', 'desc'), startAfter(room.oldest), limit(30))).then(sn => { if (room.id !== id) return;
      room.older = [...sn.docs.map(d => ({ ...d.data(), id: d.id })).reverse(), ...(room.older || [])]; room.oldest = sn.docs[sn.docs.length - 1] || room.oldest; room.noMore = sn.docs.length < 30;
      room.msgs = [...room.older, ...room.top]; room.lim = room.msgs.length + (room.noMore ? 1 : 0); drawMsgs(); }).catch(err => toast(errMsg(err))); return; }
  if (room.unsub) { try { room.unsub(); } catch {} }
  room.older = []; room.top = []; room.oldest = null; room.noMore = false;
  room.unsub = onSnapshot(query(collection(db, 'chats', id, 'messages'), orderBy('t', 'desc'), limit(30)), snap => {
    if (room.id !== id) return;
    room.top = snap.docs.map(d => ({ ...d.data(), id: d.id })).reverse(); if (!room.oldest) { room.oldest = snap.docs[snap.docs.length - 1] || null; room.noMore = snap.docs.length < 30; }
    room.msgs = [...room.older, ...room.top]; room.lim = room.msgs.length + (room.noMore ? 1 : 0);
    drawMsgs(); if (!document.hidden) markRead(id);
  }, err => { const m = $('#cMsgs'); if (m) m.innerHTML = `<div class="empty">${esc(errMsg(err))}</div>`; });
}
async function openRoom(id) {
  const box = $('#cRoom'); if (!box) return;
  if (!id) { closeRoom(); box.innerHTML = '<div class="cempty">' + ic('message-square', 40) + '<b>Chọn một cuộc trò chuyện</b><span>hoặc bấm “Nhắn riêng” / “+ Nhóm” để bắt đầu</span></div>'; return; }
  if (room.id === id && room.unsub) { drawRoomHead(); drawMsgs(true); return; }
  closeRoom(); room.id = id; room.first = true; room.pend = [];
  box.innerHTML = `<div class="rhead" id="rHead"></div>
    <div class="rsearch" id="rSearch" hidden><input class="in" id="rQ" type="search" placeholder="Tìm tin nhắn, tên file…"><button type="button" class="btn ghost sm" id="rFiles">${ic('image', 16)}Ảnh & file</button><button type="button" class="ib" id="rSx" title="Đóng">${ic('x', 17)}</button></div>
    <div class="cpins" id="cPins"></div>
    <div class="cmsgs" id="cMsgs"><div class="empty">Đang tải…</div></div>
    <div class="ctyping" id="cTyping"></div>
    <div class="cbar" id="cBar"></div>
    <div class="cpend" id="cPend"></div>
    <div class="cment" id="cMent" hidden></div>
    <form class="ccomp" id="cComp"><label class="ib catt" data-tip="Đính kèm file"><input type="file" id="cFile" multiple hidden>${ic('paperclip', 19)}</label><label class="ib catt" data-tip="Gửi ảnh"><input type="file" id="cImg" accept="image/*" multiple hidden>${ic('image', 19)}</label>
      <textarea class="in" id="cText" rows="1" placeholder="Tin nhắn… (@ gọi tên)" title="${coarse() ? '' : 'Enter để gửi, Shift+Enter xuống dòng'}"></textarea>
      <button class="ib catt" type="button" id="cMic" title="Ghi âm tin nhắn thoại">${ic('mic', 19)}</button>
      <button class="btn csend" type="submit" id="cSend" aria-label="Gửi">${ic('send', 17)}<span>Gửi</span></button></form>`;
  let c = S.chats[id];
  try {
    if (!c) { const tpl = chatTemplateFor(id); if (!tpl) throw new Error('Không tìm thấy cuộc trò chuyện.'); c = await ensureChat(id, tpl); }
  } catch (err) { if (room.id === id) box.innerHTML = `<div class="cempty"><b>Không mở được cuộc trò chuyện</b><span>${esc(err.code ? errMsg(err) : err.message)}</span><a class="btn ghost sm" href="#chat">← Danh sách</a></div>`; return; }
  if (room.id !== id) return;
  drawRoomHead(); drawChatList();
  subMsgs(id);
  room.liveUnsub = onSnapshot(liveRef(id), snap => { if (room.id !== id) return; room.live = (snap.exists() && snap.data()) || {}; drawLive(); }, () => {});
  room.timer = setInterval(drawLive, 3000);
  wireRoom(id);
  wireComposer(id);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.route === 'chat' && room.id) markRead(room.id); });
function drawRoomHead() {
  const h = $('#rHead'), c = S.chats[room.id]; if (!h || !c) return;
  const t = c.type === 'task' ? getTask(c.taskId) : null;
  const sub = c.type === 'all' ? `${activeUsers().length} thành viên` : c.type === 'group' ? `${(c.memberUids || []).length} thành viên` : c.type === 'dm' ? esc(((S.users[(c.memberUids || []).find(u => u !== S.me.uid)] || {}).unit) || 'Tin nhắn riêng') : t ? `${esc(uname(t.assigneeUid, t.assigneeName))} · ${isForm(t) ? fstat(t).l : ST[info(t).st]}` : '';
  h.innerHTML = `<a class="ib rback" href="#chat" title="Danh sách">←</a>${chatAvatar(c)}<div class="rti"><b>${esc(chatName(c))}</b><span>${sub}</span></div>
    <button class="ib" id="rFind" type="button" title="Tìm trong cuộc trò chuyện">${ic('search', 18)}</button>
    ${t ? `<a class="btn ghost sm" href="#hs-${esc(t.id)}">Mở ${isForm(t) ? 'đơn' : 'việc'}</a>` : ''}
    ${c.type === 'group' ? '<button class="btn ghost sm" id="rMem" type="button">Thành viên</button>' : ''}`;
  $('#rMem') && ($('#rMem').onclick = () => groupDialog(room.id));
  $('#rFind').onclick = () => { const s = $('#rSearch'); s.hidden = !s.hidden; if (s.hidden) { room.q = ''; room.panel = ''; $('#rQ').value = ''; drawMsgs(true); } else $('#rQ').focus(); };
  drawPins();
}
function drawPins() {
  const box = $('#cPins'), c = S.chats[room.id]; if (!box || !c) return;
  const pins = c.pins || [];
  const key = JSON.stringify(pins.map(p => p.id)); if (room.pinsKey != null && room.pinsKey !== key && room.msgs.length) { room.pinsKey = key; drawMsgs(); } room.pinsKey = key;
  box.innerHTML = pins.map(p => `<div class="cpin"><span class="pi">${ic('pin', 15)}</span><a href="#" data-jump="${esc(p.id)}"><b>${esc(p.name || '')}:</b> ${esc(p.text || '')}</a><button type="button" class="ib" data-unpin="${esc(p.id)}" title="Bỏ ghim">${ic('x', 14)}</button></div>`).join('');
}
/* tô sáng @tên */
function richText(text, c) {
  let h = linkify(text);
  const names = chatMembers(c).map(u => S.users[u] && S.users[u].name).filter(Boolean).sort((a, b) => b.length - a.length);
  ['Tất cả', ...names].forEach(n => { const e = '@' + esc(n); if (h.includes(e)) h = h.split(e).join(`<span class="cmen${n === S.me.name || n === 'Tất cả' ? ' me' : ''}">${e}</span>`); });
  return h;
}
const audioSrc = f => `https://drive.google.com/uc?export=download&id=${encodeURIComponent(f.id)}`;
function msgFiles(m) {
  return (m.files || []).map(f => {
    if (/^audio\//.test(f.mime || '') && f.id) return `<div class="cvoice"><span>${ic('mic', 15)} ${m.voice ? fmtDur(m.voice) : ''}</span><audio controls preload="none" src="${audioSrc(f)}"></audio><a href="${esc(f.url)}" target="_blank" rel="noopener" title="Mở trên Drive">${ic('external-link', 15)}</a></div>`;
    if (/^image\//.test(f.mime || '') && (f.id || f.thumb)) return `<a class="cimg" href="${esc(f.url)}" target="_blank" rel="noopener"><img loading="lazy" src="${f.thumb ? esc(f.thumb) : 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(f.id) + '&sz=w480'}" alt="${esc(f.name)}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'Ảnh: ${esc(f.name).replace(/'/g, '')}'}))"></a>`;
    return fileRow(f);
  }).join('');
}
const fmtDur = s => `${Math.floor(s / 60)}:${pad(Math.round(s % 60))}`;
const msgPreview = m => m.deleted ? 'Tin nhắn đã thu hồi' : m.text ? m.text.slice(0, 120) : m.voice ? 'Tin nhắn thoại' : (m.files || []).length ? 'Tệp: ' + m.files.map(f => f.name).join(', ').slice(0, 100) : '';
function drawMsgs(keep) {
  const box = $('#cMsgs'); if (!box) return;
  if (room.q.trim() || room.panel) return drawSearch();
  const fromBottom = box.scrollHeight - box.scrollTop;
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  const c = S.chats[room.id] || {};
  if (!room.msgs.length) { box.innerHTML = `<div class="cempty sm"><span>Chưa có tin nhắn. Hãy gửi tin nhắn đầu tiên.</span></div>`; drawLive(); return; }
  let html = room.msgs.length >= room.lim ? '<div class="cmore"><button type="button" class="btn ghost sm" data-more>Xem tin nhắn cũ hơn</button></div>' : '';
  let lastDay = '', prev = null;
  const pinned = new Set((c.pins || []).map(p => p.id));
  room.msgs.forEach(m => {
    const day = ymd(new Date(m.t || Date.now()));
    if (day !== lastDay) { html += `<div class="cday"><span>${day === ymd() ? 'Hôm nay' : fmtD(day)}</span></div>`; lastDay = day; prev = null; }
    const mine = m.uid === S.me.uid, cont = prev && prev.uid === m.uid && (m.t - prev.t) < 5 * 60000 && !m.reply;
    const rp = m.reply && !m.deleted ? `<div class="crep" data-jump="${esc(m.reply.id)}"><b>↩ ${esc(m.reply.name || '')}</b><span>${esc(m.reply.text || '')}</span></div>` : '';
    const body = m.deleted ? '<i class="cdel">Tin nhắn đã được thu hồi</i>' : rp + (m.text ? `<div class="ctx">${richText(m.text, c)}</div>` : '') + msgFiles(m);
    const rx = {}; Object.entries(m.react || {}).forEach(([u, e]) => { (rx[e] = rx[e] || []).push(u); });
    const rxHtml = !m.deleted && Object.keys(rx).length ? `<div class="crx">${Object.entries(rx).map(([e, us]) => `<button type="button" class="${us.includes(S.me.uid) ? 'on' : ''}" data-rx="${e}" title="${esc(us.map(u => uname(u)).join(', '))}">${e} ${us.length}</button>`).join('')}</div>` : '';
    const acts = m.deleted ? '' : `<div class="cact"><button type="button" data-a="reply" title="Trả lời">${ic('corner-up-left', 15)}</button><button type="button" data-a="react" title="Cảm xúc">${ic('smile', 15)}</button>${mine && m.text && !m.voice ? '<button type="button" data-a="edit" title="Sửa">' + ic('pencil', 15) + '</button>' : ''}<button type="button" data-a="pin" title="${pinned.has(m.id) ? 'Bỏ ghim' : 'Ghim'}">${ic('pin', 15)}</button>${mine ? '<button type="button" data-a="recall" title="Thu hồi">' + ic('trash-2', 15) + '</button>' : ''}</div>`;
    html += `<div class="cmsg ${mine ? 'me' : ''} ${cont ? 'cont' : ''} ${pinned.has(m.id) ? 'pinned' : ''}" data-mid="${esc(m.id)}">
      ${!mine && !cont ? avatar(m.uid, uname(m.uid, m.name)) : !mine ? '<span class="avsp"></span>' : ''}
      <div class="cbw">${!mine && !cont && c.type !== 'dm' ? `<div class="cname">${esc(uname(m.uid, m.name))}</div>` : ''}
        <div class="crow">${acts}<div class="cb">${body}<span class="ctime">${pinned.has(m.id) ? ic('pin', 11) + ' ' : ''}${m.edited && !m.deleted ? 'đã sửa · ' : ''}${pad(new Date(m.t).getHours())}:${pad(new Date(m.t).getMinutes())}</span></div></div>${rxHtml}</div></div>`;
    prev = m;
  });
  html += '<div class="cseen" id="cSeen"></div>';
  box.innerHTML = html;
  drawLive();
  if (room.keepBottom != null) { box.scrollTop = box.scrollHeight - room.keepBottom; room.keepBottom = null; }
  else if (room.first || nearBottom || keep) { box.scrollTop = box.scrollHeight; room.first = false; }
  else box.scrollTop = box.scrollHeight - fromBottom;
  $$('img', box).forEach(im => im.addEventListener('load', () => { if (box.scrollHeight - box.scrollTop - box.clientHeight < 400) box.scrollTop = box.scrollHeight; }, { once: true }));
}
function drawSearch() {
  const box = $('#cMsgs'), q = room.q.trim().toLowerCase(), c = S.chats[room.id] || {};
  const more = room.msgs.length >= room.lim ? `<div class="cmore"><span class="hint">Đang tìm trong ${room.msgs.length} tin gần nhất.</span> <button type="button" class="btn ghost sm" data-more>Tải thêm tin cũ</button></div>` : '';
  if (room.panel === 'files') {
    const all = room.msgs.filter(m => !m.deleted).flatMap(m => (m.files || []).map(f => ({ f, m }))).reverse().filter(x => !q || x.f.name.toLowerCase().includes(q));
    const imgs = all.filter(x => /^image\//.test(x.f.mime || '') && (x.f.id || x.f.thumb)), others = all.filter(x => !imgs.includes(x));
    box.innerHTML = `<div class="sres">${more}<div class="shd">${ic('image', 15)} Ảnh (${imgs.length})</div><div class="sgrid">${imgs.map(x => `<a href="${esc(x.f.url)}" target="_blank" rel="noopener" title="${esc(x.f.name)} · ${esc(uname(x.m.uid, x.m.name))}"><img loading="lazy" src="${x.f.thumb ? esc(x.f.thumb) : 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(x.f.id) + '&sz=w240'}" alt=""></a>`).join('') || '<span class="hint">Chưa có ảnh.</span>'}</div>
      <div class="shd">${ic('paperclip', 15)} File & ghi âm (${others.length})</div>${others.map(x => `<div class="srow"><div class="smeta">${esc(uname(x.m.uid, x.m.name))} · ${fmtD(ymd(new Date(x.m.t)))}</div>${fileRow(x.f)}</div>`).join('') || '<span class="hint">Chưa có file.</span>'}</div>`;
    return;
  }
  const hits = room.msgs.filter(m => !m.deleted && ((m.text || '').toLowerCase().includes(q) || (m.files || []).some(f => f.name.toLowerCase().includes(q)) || uname(m.uid, m.name).toLowerCase().includes(q))).reverse();
  const mark = s => { const e = esc(s), i = s.toLowerCase().indexOf(q); return i < 0 ? e : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length)); };
  box.innerHTML = `<div class="sres">${more}<div class="shd">${hits.length} kết quả cho “${esc(room.q.trim())}”</div>${hits.map(m => `<a href="#" class="srow" data-jump="${esc(m.id)}"><div class="smeta"><b>${esc(uname(m.uid, m.name))}</b> · ${fmtD(ymd(new Date(m.t)))} ${pad(new Date(m.t).getHours())}:${pad(new Date(m.t).getMinutes())}</div><div>${mark(msgPreview(m))}</div></a>`).join('')}</div>`;
}
function drawLive() {
  if (!room.id) return;
  const c = S.chats[room.id] || {}, now = Date.now(), L = room.live || {};
  const ty = $('#cTyping');
  if (ty) {
    const who = Object.keys(L).filter(k => k.startsWith('t_') && L[k] > now - 7000).map(k => k.slice(2)).filter(u => u !== S.me.uid).map(u => uname(u).split(' ').slice(-1)[0]);
    ty.innerHTML = who.length ? `<span class="tdots"><i></i><i></i><i></i></span> ${esc(who.slice(0, 3).join(', '))}${who.length > 3 ? ` và ${who.length - 3} người` : ''} đang soạn tin…` : '';
  }
  const sb = $('#cSeen'), last = [...room.msgs].reverse().find(m => !m.deleted);
  if (sb && last) {
    const seen = Object.keys(L).filter(k => k.startsWith('s_') && L[k] >= last.t).map(k => k.slice(2)).filter(u => u !== S.me.uid && u !== last.uid);
    if (c.type === 'dm') sb.innerHTML = last.uid === S.me.uid ? (seen.length ? ic('check', 13) + ' Đã xem' : ic('check', 13) + ' Đã gửi') : '';
    else sb.innerHTML = seen.length ? `<span title="${esc(seen.map(u => uname(u)).join(', '))}">Đã xem: ${seen.slice(0, 6).map(u => avatar(u, uname(u), 'xs')).join('')}${seen.length > 6 ? ` +${seen.length - 6}` : ''}</span>` : (last.uid === S.me.uid ? ic('check', 13) + ' Đã gửi' : '');
    sb.classList.toggle('me', last.uid === S.me.uid);
  }
  // đánh dấu mình đã xem
  if (last && !document.hidden && S.route === 'chat' && (L['s_' + S.me.uid] || 0) < last.t && !room.q && !room.panel) {
    room.live = { ...L, ['s_' + S.me.uid]: Date.now() };
    setLive(room.id, { ['s_' + S.me.uid]: Date.now() });
  }
}
function jumpTo(mid) {
  const go2 = () => {
    const el = $(`#cMsgs [data-mid="${CSS.escape(mid)}"]`);
    if (!el) { toast('Tin nhắn này quá cũ, bấm “Xem tin nhắn cũ hơn” để tải thêm.'); return; }
    el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1800);
  };
  if (room.q || room.panel) { room.q = ''; room.panel = ''; $('#rQ').value = ''; $('#rSearch').hidden = true; drawMsgs(true); setTimeout(go2, 50); } else go2();
}
async function togglePin(m) {
  const c = S.chats[room.id]; let pins = (c.pins || []).slice();
  if (pins.some(p => p.id === m.id)) pins = pins.filter(p => p.id !== m.id);
  else { pins.unshift({ id: m.id, name: uname(m.uid, m.name), text: msgPreview(m).slice(0, 100), by: S.me.uid, t: Date.now() }); pins = pins.slice(0, 3); }
  try { await updateDoc(doc(db, 'chats', room.id), { pins }); toast(pins.some(p => p.id === m.id) ? 'Đã ghim tin nhắn.' : 'Đã bỏ ghim.'); } catch (err) { toast(errMsg(err)); }
}
function wireRoom(id) {
  const box = $('#cMsgs');
  $('#rQ').oninput = e => { room.q = e.target.value; drawMsgs(true); };
  $('#rFiles').onclick = () => { room.panel = room.panel ? '' : 'files'; $('#rFiles').classList.toggle('on', !!room.panel); drawMsgs(true); };
  $('#rSx').onclick = () => $('#rFind').click();
  $('#cPins').onclick = e => {
    const j = e.target.closest('[data-jump]'), u = e.target.closest('[data-unpin]');
    if (j) { e.preventDefault(); jumpTo(j.dataset.jump); }
    if (u) { const p = (S.chats[id].pins || []).find(x => x.id === u.dataset.unpin); p && togglePin({ id: p.id }); }
  };
  box.onclick = async e => {
    const t = e.target;
    if (t.closest('[data-more]')) { room.keepBottom = box.scrollHeight - box.scrollTop; subMsgs(id, true); return; }
    const j = t.closest('[data-jump]'); if (j) { e.preventDefault(); jumpTo(j.dataset.jump); return; }
    const el = t.closest('.cmsg'); if (!el) return;
    const m = room.msgs.find(x => x.id === el.dataset.mid); if (!m) return;
    const rx = t.closest('[data-rx]'); if (rx) { react(m, rx.dataset.rx); return; }
    const em = t.closest('[data-emo]'); if (em) { el.querySelector('.cemo')?.remove(); react(m, em.dataset.emo); return; }
    const a = t.closest('[data-a]');
    if (!a) { if (coarse() && t.closest('.cb') && !t.closest('a,audio')) { $$('.cmsg.act', box).forEach(x => x !== el && x.classList.remove('act')); el.classList.toggle('act'); } return; }
    el.classList.remove('act');
    const act = a.dataset.a;
    if (act === 'reply') { room.edit = null; room.reply = { id: m.id, name: uname(m.uid, m.name), text: msgPreview(m).slice(0, 120) }; drawBar(); $('#cText').focus(); }
    else if (act === 'edit') { room.reply = null; room.edit = m; $('#cText').value = m.text; $('#cText').dispatchEvent(new Event('input')); drawBar(); $('#cText').focus(); }
    else if (act === 'pin') togglePin(m);
    else if (act === 'react') {
      $$('.cemo', box).forEach(x => x.remove());
      el.querySelector('.cbw').insertAdjacentHTML('beforeend', `<div class="cemo">${EMOJI.map(x => `<button type="button" data-emo="${x}">${x}</button>`).join('')}</div>`);
    } else if (act === 'recall') {
      if (!await confirmBox('Thu hồi tin nhắn?', 'Mọi người sẽ thấy "Tin nhắn đã được thu hồi".', 'Thu hồi', true)) return;
      try {
        await updateDoc(doc(db, 'chats', id, 'messages', m.id), { deleted: true, text: '', files: [] });
        const c = S.chats[id]; if ((c.pins || []).some(p => p.id === m.id)) togglePin(m);
      } catch (err) { toast(errMsg(err)); }
    }
  };
}
async function react(m, e) {
  const k = 'react.' + S.me.uid, cur = (m.react || {})[S.me.uid];
  try { await updateDoc(doc(db, 'chats', room.id, 'messages', m.id), { [k]: cur === e ? deleteField() : e }); } catch (err) { toast(errMsg(err)); }
}
function drawBar() {
  const b = $('#cBar'); if (!b) return;
  const r = room.reply, ed = room.edit;
  b.innerHTML = r ? `<div class="cbarin"><span>${ic('corner-up-left', 14)} Trả lời <b>${esc(r.name)}</b>: ${esc(r.text)}</span><button type="button" class="ib" id="cBx">${ic('x', 15)}</button></div>`
    : ed ? `<div class="cbarin"><span>${ic('pencil', 14)} Đang sửa tin nhắn</span><button type="button" class="ib" id="cBx">${ic('x', 15)}</button></div>` : '';
  $('#cBx') && ($('#cBx').onclick = () => { if (room.edit) { $('#cText').value = ''; $('#cText').dispatchEvent(new Event('input')); } room.reply = null; room.edit = null; drawBar(); });
}
function wireComposer(id) {
  const f = $('#cComp'), ta = $('#cText'), fi = $('#cFile'), mb = $('#cMent');
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; };
  let mList = [], mIdx = 0;
  const closeMent = () => { mb.hidden = true; mList = []; };
  const mentQuery = () => { const pre = ta.value.slice(0, ta.selectionStart), mm = pre.match(/(^|\s)@([^@\n]{0,25})$/); return mm ? mm[2] : null; };
  const showMent = () => {
    const c = S.chats[id]; if (!c || c.type === 'dm') return closeMent();
    const q = mentQuery(); if (q == null) return closeMent();
    const ql = q.toLowerCase();
    mList = [...(c.type !== 'dm' ? [{ uid: '*', name: 'Tất cả', sub: 'Gọi cả nhóm' }] : []), ...chatMembers(c).filter(u => u !== S.me.uid).map(u => ({ uid: u, name: S.users[u].name, sub: S.users[u].unit || '' }))]
      .filter(x => x.name.toLowerCase().includes(ql)).slice(0, 7);
    if (!mList.length) return closeMent();
    mIdx = Math.min(mIdx, mList.length - 1);
    mb.innerHTML = mList.map((x, i) => `<a href="#" class="${i === mIdx ? 'on' : ''}" data-mi="${i}">${x.uid === '*' ? '<span class="uav xs" style="background:#58677C">@</span>' : avatar(x.uid, x.name, 'xs')}<b>${esc(x.name)}</b><small>${esc(x.sub)}</small></a>`).join('');
    mb.hidden = false;
  };
  const pickMent = i => {
    const x = mList[i]; if (!x) return;
    const pos = ta.selectionStart, pre = ta.value.slice(0, pos), q = mentQuery();
    const start = pre.length - q.length - 1;
    ta.value = ta.value.slice(0, start) + '@' + x.name + ' ' + ta.value.slice(pos);
    const np = start + x.name.length + 2; ta.setSelectionRange(np, np); ta.focus(); closeMent(); grow();
  };
  mb.onmousedown = e => { const a = e.target.closest('[data-mi]'); if (a) { e.preventDefault(); pickMent(+a.dataset.mi); } };
  ta.addEventListener('input', () => {
    grow(); mIdx = 0; showMent();
    const now = Date.now();
    if (ta.value.trim() && now - room.typedAt > 3000) { room.typedAt = now; setLive(id, { ['t_' + S.me.uid]: now }); }
  });
  ta.addEventListener('blur', () => setTimeout(closeMent, 150));
  ta.addEventListener('keydown', e => {
    if (!mb.hidden && mList.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); mIdx = (mIdx + 1) % mList.length; showMent(); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); mIdx = (mIdx - 1 + mList.length) % mList.length; showMent(); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pickMent(mIdx); return; }
      if (e.key === 'Escape') { closeMent(); return; }
    }
    if (e.key === 'Escape' && (room.reply || room.edit)) { $('#cBx')?.click(); return; }
    if (e.key === 'Enter' && !e.shiftKey && !coarse()) { e.preventDefault(); f.requestSubmit(); }
  });
  const drawPend = () => { $('#cPend').innerHTML = room.pend.map((p, i) => `<span class="pchip">${fileIcon(p.type)} ${esc(p.name)} <small>${fmtSize(p.size)}</small><a href="#" data-rp="${i}">${ic('x', 12)}</a></span>`).join(''); $$('[data-rp]').forEach(a => a.onclick = e => { e.preventDefault(); room.pend.splice(+a.dataset.rp, 1); drawPend(); }); };
  fi.onchange = () => { [...fi.files].forEach(x => room.pend.push(x)); fi.value = ''; drawPend(); };
  const fimg = $('#cImg'); if (fimg) fimg.onchange = () => { [...fimg.files].forEach(x => room.pend.push(x)); fimg.value = ''; drawPend(); };
  const roomEl = $('#cRoom'); if (roomEl && !roomEl.dataset.dnd) { roomEl.dataset.dnd = '1';
    roomEl.addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); roomEl.classList.add('dnd'); } });
    roomEl.addEventListener('dragleave', e => { if (e.target === roomEl) roomEl.classList.remove('dnd'); });
    roomEl.addEventListener('drop', e => { if (!e.dataTransfer?.files?.length) return; e.preventDefault(); roomEl.classList.remove('dnd'); [...e.dataTransfer.files].forEach(x => room.pend.push(x)); drawPend(); }); }
  ta.addEventListener('paste', e => { const fs = [...(e.clipboardData?.files || [])]; if (fs.length) { e.preventDefault(); fs.forEach(x => room.pend.push(x.name === 'image.png' ? new File([x], `anh-${Date.now()}.png`, { type: x.type }) : x)); drawPend(); } });
  if (!UPLOAD_URL) { $$('.catt').forEach(x => x.style.display = 'none'); }
  if (!(navigator.mediaDevices && window.MediaRecorder)) $('#cMic').style.display = 'none';
  $('#cMic').onclick = () => startRec(id);
  f.onsubmit = async e => {
    e.preventDefault();
    const text = ta.value.trim(), list = room.pend.slice();
    if (room.edit) {
      if (!text) { toast('Tin nhắn không được để trống – dùng “Thu hồi” nếu muốn xóa.'); return; }
      try { await updateDoc(doc(db, 'chats', id, 'messages', room.edit.id), { text, edited: Date.now(), mentions: findMentions(id, text) }); room.edit = null; drawBar(); ta.value = ''; grow(); } catch (err) { toast(errMsg(err)); }
      return;
    }
    if (!text && !list.length) return;
    const btn = $('#cSend'); btn.disabled = true;
    try {
      let files = [];
      if (list.length) files = await uploadAll({ chatId: id }, list, btn);
      await sendMsg(id, text, files, room.reply ? { reply: room.reply } : {});
      ta.value = ''; grow(); room.pend = []; drawPend(); room.reply = null; drawBar();
    } catch (err) { toast(err.code ? errMsg(err) : (err.message || 'Gửi thất bại.')); }
    finally { btn.disabled = false; btn.innerHTML = `${ic('send', 17)}<span>Gửi</span>`; if (!coarse()) ta.focus(); }
  };
  drawBar();
  if (!coarse()) ta.focus();
}
function findMentions(id, text) {
  const c = S.chats[id]; if (!c || c.type === 'dm' || !text.includes('@')) return [];
  const mem = chatMembers(c).filter(u => u !== S.me.uid);
  if (text.includes('@Tất cả')) return mem;
  return mem.filter(u => text.includes('@' + S.users[u].name));
}
/* ---------- ghi âm ---------- */
async function startRec(id) {
  if (room.rec) return;
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch { toast('Không dùng được micro. Hãy cho phép trình duyệt truy cập micro.'); return; }
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
  const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined), chunks = [], t0 = Date.now();
  let cancelled = false;
  mr.ondataavailable = e => e.data.size && chunks.push(e.data);
  const comp = $('#cComp'), saved = comp.innerHTML;
  comp.classList.add('rec');
  comp.innerHTML = `<div class="crec"><i class="rdot"></i><b id="recT">0:00</b><span>Đang ghi âm…</span><button type="button" class="btn ghost sm" id="recX">Hủy</button><button type="button" class="btn sm" id="recS">Gửi</button></div>`;
  const tick = setInterval(() => { const s = (Date.now() - t0) / 1000; const el = $('#recT'); if (el) el.textContent = fmtDur(s); if (s >= 300) stop(); }, 250);
  const restore = () => { clearInterval(tick); stream.getTracks().forEach(t => t.stop()); room.rec = null; if (room.id === id && $('#cComp')) { comp.classList.remove('rec'); comp.innerHTML = saved; wireComposer(id); } };
  const stop = () => { if (mr.state !== 'inactive') mr.stop(); };
  mr.onstop = async () => {
    const dur = (Date.now() - t0) / 1000;
    if (cancelled || dur < 0.8) { restore(); if (!cancelled) toast('Bản ghi quá ngắn.'); return; }
    const mime = (mr.mimeType || type || 'audio/webm').split(';')[0];
    const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
    const file = new File(chunks, `ghi-am-${ymd()}-${Date.now() % 100000}.${ext}`, { type: mime });
    const btn = $('#recS'); if (btn) btn.disabled = true; $('#recX') && ($('#recX').disabled = true);
    try { const files = await uploadAll({ chatId: id }, [file], btn || document.createElement('b')); await sendMsg(id, '', files, { voice: Math.round(dur) }); }
    catch (err) { toast(err.code ? errMsg(err) : (err.message || 'Gửi ghi âm thất bại.')); }
    restore();
  };
  room.rec = { cancel: () => { cancelled = true; stop(); } };
  $('#recX').onclick = () => room.rec && room.rec.cancel();
  $('#recS').onclick = stop;
  mr.start(1000);
}
async function sendMsg(id, text, files, extra = {}) {
  const c = S.chats[id], now = Date.now(), b = writeBatch(db);
  const mentions = findMentions(id, text);
  b.set(doc(db, 'chats', id, 'messages', rid(18)), { uid: S.me.uid, name: S.me.name, text, files: files || [], t: now, ...(mentions.length ? { mentions } : {}), ...extra });
  const upd = { lastAt: now, lastBy: S.me.uid, lastName: S.me.name, lastMention: mentions, lastText: text ? text.slice(0, 140) : extra.voice ? 'Tin nhắn thoại' : 'Tệp: ' + files.map(x => x.name).join(', ').slice(0, 120) };
  if (c && c.type === 'task' && !(c.memberUids || []).includes(S.me.uid)) upd.memberUids = arrayUnion(S.me.uid);
  b.update(doc(db, 'chats', id), upd);
  await b.commit();
  S.reads = { ...S.reads, [id]: now + 1 };
  setDoc(doc(db, 'reads', S.me.uid), { [id]: now + 1 }, { merge: true }).catch(() => {});
  if (room.typedAt) { room.typedAt = 0; setLive(id, { ['t_' + S.me.uid]: 0, ['s_' + S.me.uid]: now + 1 }); }
}

/* ---------- dialogs ---------- */
function dmDialog() {
  const us = activeUsers().filter(u => u.uid !== S.me.uid);
  openModal(`<h3>Nhắn riêng</h3><input class="in" id="dmQ" placeholder="Tìm tên…" style="margin-top:10px">
    <div class="ulist" id="dmL" style="margin-top:10px;max-height:55vh;overflow:auto"></div><div class="mact"><button class="btn ghost" data-x>Đóng</button></div>`, b => {
    const draw = () => { const q = b.querySelector('#dmQ').value.trim().toLowerCase(); b.querySelector('#dmL').innerHTML = us.filter(u => !q || (u.name + ' ' + (u.unit || '')).toLowerCase().includes(q)).map(u => `<a class="card urow" href="#chat-${esc(dmId(S.me.uid, u.uid))}" style="text-decoration:none;color:inherit">${avatar(u.uid, u.name, 'lg')}<div class="ui"><b>${esc(u.name)}</b><span>${esc(u.unit || ROLE[u.role] || '')}</span></div>${chatUnread(S.chats[dmId(S.me.uid, u.uid)]) ? '<i class="udot"></i>' : ''}</a>`).join('') || '<p class="hint">Không có ai.</p>'; $$('a', b).forEach(a => a.addEventListener('click', closeModal)); };
    b.querySelector('#dmQ').oninput = draw; b.querySelector('[data-x]').onclick = closeModal; draw(); b.querySelector('#dmQ').focus();
  });
}
function groupDialog(id) {
  const c = id ? S.chats[id] : null, canEdit = !c || c.createdBy === S.me.uid || isAdmin();
  const sel = new Set(c ? c.memberUids : [S.me.uid]);
  const us = activeUsers();
  openModal(`<h3>${c ? 'Nhóm: ' + esc(c.name) : 'Tạo nhóm chat'}</h3>
    <div class="grid" style="margin-top:12px">
      <div><label class="f">Tên nhóm</label><input class="in" id="gN" value="${esc(c ? c.name : '')}" placeholder="VD: Đội thi công Amata, Phòng thiết kế" ${canEdit ? '' : 'disabled'}></div>
      <div><label class="f">Thành viên <span class="hint" id="gCnt" style="font-weight:400"></span></label><div class="gmem">${us.map(u => `<label class="chk"><input type="checkbox" value="${esc(u.uid)}" ${sel.has(u.uid) ? 'checked' : ''} ${!canEdit || u.uid === S.me.uid && !c ? 'disabled' : ''}> ${esc(u.name)} <span class="hint" style="margin:0">${esc(u.unit || '')}</span></label>`).join('')}</div></div>
    </div>
    <div class="mact">${c && !canEdit ? '<button class="btn dghost" id="gLeave" style="margin-right:auto">Rời nhóm</button>' : ''}${c && canEdit ? '<button class="btn dghost" id="gDel" style="margin-right:auto">Xóa nhóm</button>' : ''}<button class="btn ghost" data-x>Đóng</button>${canEdit ? `<button class="btn" data-ok>${c ? 'Lưu' : 'Tạo nhóm'}</button>` : ''}</div>`, b => {
    const cnt = () => b.querySelector('#gCnt').textContent = `(${$$('.gmem input:checked', b).length} người)`; cnt();
    $$('.gmem input', b).forEach(x => x.onchange = cnt);
    b.querySelector('[data-x]').onclick = closeModal;
    const ok = b.querySelector('[data-ok]');
    ok && (ok.onclick = async () => {
      const name = b.querySelector('#gN').value.trim(), mem = [...new Set([...$$('.gmem input:checked', b).map(x => x.value), ...(c ? [] : [S.me.uid])])];
      if (!name) { toast('Nhập tên nhóm.'); return; } if (mem.length < 2) { toast('Chọn ít nhất 1 thành viên khác.'); return; }
      try {
        if (c) { await updateDoc(doc(db, 'chats', id), { name, memberUids: mem }); closeModal(); toast('Đã lưu nhóm.'); }
        else { const nid = 'grp_' + rid(12); await setDoc(doc(db, 'chats', nid), { type: 'group', name, memberUids: mem, createdBy: S.me.uid, createdAt: Date.now(), lastAt: 0 }); closeModal(); go('chat-' + nid); }
      } catch (err) { toast(errMsg(err)); }
    });
    const lv = b.querySelector('#gLeave');
    lv && (lv.onclick = async () => { if (!await confirmBox('Rời nhóm?', `Bạn sẽ không nhận tin nhắn của nhóm "${c.name}" nữa.`, 'Rời nhóm', true)) return; try { await updateDoc(doc(db, 'chats', id), { memberUids: arrayRemove(S.me.uid) }); go('chat'); } catch (err) { toast(errMsg(err)); } });
    const dl = b.querySelector('#gDel');
    dl && (dl.onclick = async () => { if (!await confirmBox('Xóa nhóm?', `Nhóm "${c.name}" sẽ biến mất khỏi danh sách của mọi người.`, 'Xóa nhóm', true)) return; try { await xoaCoNhatKy(doc(db, 'chats', id)); go('chat'); } catch (err) { toast(errMsg(err)); } });
  });
}

/* ================= modal ================= */
function openModal(html, mount) {
  const m = $('#modal'), b = m.querySelector('.mbox');
  b.className = 'mbox'; b.innerHTML = html; m.hidden = false; document.body.classList.add('noscroll');
  mount && mount(b);
}
function closeModal() { $('#modal').hidden = true; document.body.classList.remove('noscroll'); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
function confirmBox(title, msg, ok, danger) {
  return new Promise(res => openModal(`<h3>${esc(title)}</h3><p>${esc(msg)}</p><div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn ${danger ? 'danger' : ''}" data-ok>${esc(ok)}</button></div>`, b => {
    b.querySelector('[data-x]').onclick = () => { closeModal(); res(false); };
    b.querySelector('[data-ok]').onclick = () => { closeModal(); res(true); };
  }));
}
