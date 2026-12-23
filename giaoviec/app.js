import * as CFG from './firebase-config.js';
import { ic } from './icons.js';
const { firebaseConfig, LOGIN_DOMAIN } = CFG;
const UPLOAD_URL = CFG.UPLOAD_URL || '';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, createUserWithEmailAndPassword,
  sendPasswordResetEmail, updatePassword, reauthenticateWithCredential, EmailAuthProvider,
  setPersistence, inMemoryPersistence,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, collection, query, where,
  onSnapshot, writeBatch, runTransaction, deleteField, orderBy, limit, arrayUnion, arrayRemove,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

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
  const dt = parseD(s); n = Math.max(0, Math.round(+n || 0));
  if (!work) { dt.setDate(dt.getDate() + n); return ymd(dt); }
  while (n > 0) { dt.setDate(dt.getDate() + 1); const w = dt.getDay(); if (w !== 0 && w !== 6) n--; }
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
const errMsg = e => ERR[e && e.code] || (e && e.message) || 'Có lỗi xảy ra.';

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
  me: null, users: {}, tasks: [], templates: [], items: {}, moves: [], chats: {}, reads: {}, loaded: false,
  route: 'dash', param: '', f: { st: 'all', q: '', scope: 'mine', user: 'all', prio: 'all', time: 'all', proj: 'all', page: 1 }, lookupQ: '', drawer: null, dirtyNew: false,
  profUnsub: null, dataUnsubs: [], dataRole: null, settingUp: false,
};
const isAdmin = () => S.me && S.me.role === 'admin';
const isMgr = () => S.me && (S.me.role === 'admin' || S.me.role === 'manager');
const uname = (uid, fb) => (S.users[uid] && S.users[uid].name) || fb || '—';
const activeUsers = () => Object.values(S.users).filter(u => u.active).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
const allTemplates = () => [...BUILTIN, ...S.templates];
const getTask = id => S.tasks.find(t => t.id === id);

/* ================= firebase ================= */
const configured = firebaseConfig && firebaseConfig.apiKey && !/DAN_API_KEY/.test(firebaseConfig.apiKey);
let app, auth, db;
if (!configured) {
  $('#root').innerHTML = `<div class="auth"><div class="box"><div class="lg"><img src="${LOGO_DARK}" alt="ARCOTEK" onerror="this.remove()"></div>
    <h1>Chưa cấu hình Firebase</h1><p class="c">Mở file <b>giaoviec/firebase-config.js</b> và dán cấu hình Web app của project Firebase vào, rồi tải lại trang.</p></div></div>`;
} else {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  onAuthStateChanged(auth, onAuth);
}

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
    if (S.dataRole !== p.role) startData();
    if (first) { buildShell(); route(); } else { buildHeader(); rerender(); }
  }, e => authScreen(`<h1>Không tải được tài khoản</h1><p class="c">${esc(errMsg(e))}</p><button class="btn" style="width:100%" id="lo">Đăng xuất</button>`, b => $('#lo', b).onclick = () => signOut(auth)));
}

function startData() {
  stopData(); S.dataRole = S.me.role;
  let got = 0; const need = 5;
  const ready = () => { if (++got >= need && !S.loaded) { S.loaded = true; rerender(true); } };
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
  S.dataUnsubs.push(onSnapshot(collection(db, 'items'), snap => {
    S.items = {}; snap.docs.forEach(d => S.items[d.id] = { ...d.data(), uid: d.id });
    if (!f4) { f4 = true; ready(); } else rerender();
  }, onErr));
  S.dataUnsubs.push(onSnapshot(query(collection(db, 'stock_moves'), orderBy('createdAt', 'desc'), limit(500)), snap => {
    S.moves = snap.docs.map(d => ({ ...d.data(), id: d.id }));
    if (!f5) { f5 = true; ready(); } else rerender();
  }, onErr));
  let own = [], kt = [];
  const mergeTasks = () => { const m = new Map(); [...kt, ...own].forEach(t => m.set(t.id, t)); S.tasks = [...m.values()]; };
  if (!isMgr() && S.me.kho) {
    S.dataUnsubs.push(onSnapshot(query(collection(db, 'tasks'), where('formType', 'in', ['mua', 'vattu'])), snap => {
      kt = snap.docs.map(d => ({ ...clone(d.data()), id: d.id })); mergeTasks(); rerender();
    }, () => {}));
  }
  const q = isMgr() ? collection(db, 'tasks') : query(collection(db, 'tasks'), where('memberUids', 'array-contains', S.me.uid));
  S.dataUnsubs.push(onSnapshot(q, snap => {
    own = snap.docs.map(d => ({ ...clone(d.data()), id: d.id })); mergeTasks();
    if (!f3) { f3 = true; ready(); } else rerender();
  }, onErr));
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
  m.innerHTML = `<div class="mh"><b>${esc(S.me.name)}</b>${esc(S.me.email)}<br>${ROLE[S.me.role]}${S.me.unit ? ' · ' + esc(S.me.unit) : ''}</div>
    <button data-m="pw">Đổi mật khẩu</button><button data-m="out" style="color:var(--late)">Đăng xuất</button>`;
  $('.top').appendChild(m);
  m.onclick = e => e.stopPropagation();
  $('[data-m=pw]', m).onclick = () => { toggleMenu(false); pwDialog(); };
  $('[data-m=out]', m).onclick = () => { toggleMenu(false); signOut(auth); location.hash = ''; };
}
document.addEventListener('click', () => toggleMenu(false));

const HASH = { 'tong-quan': 'dash', 'viec-cua-toi': 'list', 'giao-viec': 'new', 'tra-cuu': 'lookup', 'mau-quy-trinh': 'tpl', 'tai-khoan': 'users', 'don-tu': 'forms', 'kho': 'kho', 'chat': 'chat' };
function parseHash() {
  const h = (location.hash || '').replace(/^#/, '');
  if (h.startsWith('hs-')) return ['detail', h.slice(3)];
  if (h.startsWith('don-moi-')) return ['formnew', h.slice(8)];
  if (h.startsWith('in-')) return ['print', h.slice(3)];
  if (h.startsWith('pk-')) return ['movep', h.slice(3)];
  if (h.startsWith('chat-')) return ['chat', h.slice(5)];
  return [HASH[h] || 'dash', ''];
}
function go(h) { if (location.hash === '#' + h) route(); else location.hash = h; }
function markNav() {
  const r = S.route === 'movep' ? 'kho' : ['formnew', 'print'].includes(S.route) || (S.route === 'detail' && isForm(getTask(S.param))) ? 'forms' : S.route === 'detail' ? 'list' : S.route;
  $$('#nav a, #bnav [data-r]').forEach(a => a.classList.toggle('on', a.dataset.r === r));
  setCrumb();
  updateBadge();
}
function updateBadge() { const b = $('#navBadge'); if (!b || !S.me) return; const n = myPending().length; b.textContent = n; b.hidden = !n; updateChatBadge(); syncBell(); }
function route() {
  if (!S.me) return;
  let [r, p] = parseHash();
  if ((r === 'new' && !isMgr()) || (r === 'users' && !isAdmin())) r = 'list';
  if (S.route === 'new' && S.dirtyNew && r !== 'new') {
    const target = location.hash; history.replaceState(null, '', '#giao-viec');
    confirmBox('Rời trang giao việc?', 'Thông tin bạn đã nhập chưa được giao. Rời trang sẽ mất các thay đổi (bấm “Lưu nháp” nếu muốn giữ lại).', 'Rời trang', true).then(ok => { if (ok) { S.dirtyNew = false; if (target === location.hash) route(); else location.hash = target; } });
    return;
  }
  closeDrawer(); ddClose(); sbMobile(false); tip.hide();
  if (r !== 'chat') closeRoom();
  if (r === 'chat' && S.route === 'chat' && $('.chatwrap')) { S.param = p; $('.chatwrap').classList.toggle('inroom', !!p); markNav(); drawChatList(); openRoom(p); return; }
  S.route = r; S.param = p; markNav(); render(); window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
function rerender(force) { if (S.me) { updateBadge(); if (S.route === 'chat' && !force) { drawChatList(); drawRoomHead(); return; } if (force || ['dash', 'list', 'detail', 'lookup', 'users', 'forms', 'print', 'kho', 'movep', 'tpl'].includes(S.route)) render(); } }
function render() {
  const a = $('#app'); if (!a) return;
  if (!S.loaded) { a.innerHTML = '<div class="skwrap"><div class="sk" style="width:30%;height:22px"></div><div class="sk" style="width:18%"></div><div class="skrow">' + '<div class="sk" style="height:76px"></div>'.repeat(5) + '</div><div class="sk" style="height:260px"></div></div>'; return; }
  const keepY = ['dash', 'list', 'detail', 'forms', 'kho', 'lookup', 'users', 'tpl'].includes(S.route) && a.dataset.r === S.route ? scrollY : 0;
  const ae = document.activeElement, aeId = ae && ae.id && a.contains(ae) ? ae.id : '', sel = aeId && 'selectionStart' in ae ? [ae.selectionStart, ae.selectionEnd] : null;
  a.dataset.r = S.route;
  ({ dash: vDash, list: vList, new: vNew, lookup: vLookup, tpl: vTpl, detail: vDetail, users: vUsers, forms: vForms, formnew: vFormNew, print: vPrint, kho: vKho, movep: vMovePrint, chat: vChat })[S.route](a);
  markNav();
  if (keepY) scrollTo(0, keepY);
  if (aeId) { const n = document.getElementById(aeId); if (n) { n.focus({ preventScroll: true }); if (sel) try { n.setSelectionRange(sel[0], sel[1]); } catch {} } }
  if (S.drawer && (S.route === 'dash' || S.route === 'list')) drawDrawer();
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
const CRUMB = { dash: ['Tổng quan'], list: ['Công việc'], new: ['Giao việc mới'], tpl: ['Mẫu quy trình'], forms: ['Đơn từ'], formnew: ['Đơn từ', 'Tạo đơn'], kho: ['Quản lý kho'], movep: ['Quản lý kho', 'Phiếu kho'], chat: ['Tin nhắn'], lookup: ['Tra cứu'], users: ['Tài khoản'], detail: ['Công việc', 'Chi tiết'], print: ['Đơn từ', 'Bản in'] };
const NAVDEF = () => [
  ['Làm việc', [['tong-quan', 'dash', 'layout-dashboard', 'Tổng quan'], ['viec-cua-toi', 'list', 'list-checks', 'Công việc']]],
  ['Điều hành', [isMgr() && ['giao-viec', 'new', 'square-plus', 'Giao việc mới'], ['mau-quy-trinh', 'tpl', 'workflow', 'Mẫu quy trình'], ['don-tu', 'forms', 'file-text', 'Đơn từ', 'navBadge'], ['kho', 'kho', 'warehouse', 'Quản lý kho']]],
  ['Trao đổi', [['chat', 'chat', 'message-square', 'Tin nhắn', 'chatBadge']]],
  ['Quản lý', [['tra-cuu', 'lookup', 'search', 'Tra cứu'], isAdmin() && ['tai-khoan', 'users', 'users', 'Tài khoản']]],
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
  $('#nav').innerHTML = N.map(([sec, it]) => `<div class="sb-sec">${sec}</div>` + it.filter(Boolean).map(([h, r, icn, l, bid]) =>
    `<a href="#${h}" data-r="${r}" data-tip="${l}">${ic(icn, 19)}<span class="lb">${l}</span>${bid ? `<span class="nbadge" id="${bid}" hidden></span>` : ''}</a>`).join('')).join('');
  $('#sbMe').innerHTML = `${avatar(S.me.uid, S.me.name, 'lg')}<div class="sbw"><b>${esc(S.me.name)}</b><span>${ROLE[S.me.role] || ''}${S.me.unit ? ' · ' + esc(S.me.unit) : ''}</span></div>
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
  const href = { 'Công việc': '#viec-cua-toi', 'Đơn từ': '#don-tu', 'Quản lý kho': '#kho' };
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
    .filter(t => !S.f.proj || S.f.proj === 'all' || (t.project || '') === S.f.proj);
}
function listRows(base) {
  const q = (S.f.q || '').trim().toLowerCase(), st = S.f.st;
  const rows = base.map(t => { const a = attrs(t); return { t, i: a.i, a }; })
    .filter(x => matchSt(x.a, st))
    .filter(x => S.f.prio === 'all' || (S.f.prio === 'gap' ? x.a.pr !== 'normal' : x.a.pr === S.f.prio))
    .filter(x => !q || [x.t.code, x.t.title, uname(x.t.assigneeUid, x.t.assigneeName), x.t.unit, x.t.project, x.i.cur && x.i.cur.name].join(' ').toLowerCase().includes(q));
  const so = S.sort || { k: 'def', d: 1 }, d = so.d;
  const val = ({ t, i }) => ({ code: t.code, title: t.title, assignee: uname(t.assigneeUid, t.assigneeName), pct: i.pct, start: t.start || '', due: t.due || '9', prio: PRI_ORD[t.priority || 'normal'], st: ST_ORD[i.st], step: i.cur ? i.cur.name : '~' })[so.k];
  if (so.k === 'def') rows.sort((a, b) => { const ad = a.i.st === 'done', bd = b.i.st === 'done'; if (ad !== bd) return ad ? 1 : -1; if (ad) return (b.t.completedAt || 0) - (a.t.completedAt || 0); return (a.t.due || '9').localeCompare(b.t.due || '9'); });
  else rows.sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'string' ? x.localeCompare(y, 'vi') : x - y) * d; });
  return rows;
}
const TCOLS = [['code', 'Mã', 138], ['title', 'Tên công việc', 0], ['assignee', 'Người thực hiện', 168], ['step', 'Bước đang xử lý', 200, 'step'], ['pct', 'Tiến độ', 150], ['start', 'Ngày giao', 106, 'start'], ['due', 'Hạn hoàn thành', 122], ['prio', 'Ưu tiên', 108, 'prio'], ['st', 'Trạng thái', 140], ['acts', '', 74]];
const PAGE = 50;
function drawList(card, base) {
  S.view = S.view || lsGet('view', 'list'); S.sort = S.sort || lsGet('sort', { k: 'def', d: 1 }); S.cols = S.cols || lsGet('cols2', { step: 'auto', start: false, prio: false });
  const rows = listRows(base), pages = Math.max(1, Math.ceil(rows.length / PAGE)); S.f.page = Math.min(S.f.page || 1, pages);
  const pageRows = S.view === 'list' ? rows.slice((S.f.page - 1) * PAGE, S.f.page * PAGE) : rows;
  const cw = card.clientWidth || ($('#app') ? $('#app').clientWidth : 1200), showStep = S.cols.step === 'auto' ? cw >= 1180 : !!S.cols.step;
  S._compact = cw < 1040;
  const cols = TCOLS.filter(c => !c[3] || (c[3] === 'step' ? showStep : S.cols[c[3]])).filter(c => !(S._compact && c[0] === 'acts')).map(c => S._compact && c[0] === 'assignee' ? ['assignee', 'Người TH', 80] : S._compact && c[0] === 'pct' ? ['pct', 'Tiến độ', 116] : S._compact && c[0] === 'code' ? ['code', 'Mã', 122] : c);
  const minW = cols.reduce((s, c) => s + (c[2] || (S._compact ? 230 : 280)), 0);
  S._showStep = showStep;
  const projs = [...new Set(S.tasks.map(t => t.project).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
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
    <div class="tfoot"><span>Hiển thị <b>${pageRows.length}</b> / ${rows.length} công việc${rows.length !== base.length ? ` (lọc từ ${base.length})` : ''}</span>${pages > 1 ? `<div class="pgn"><button class="ib sm" id="pPrev" ${S.f.page <= 1 ? 'disabled' : ''} aria-label="Trang trước">${ic('chevron-left', 16)}</button><span>Trang ${S.f.page} / ${pages}</span><button class="ib sm" id="pNext" ${S.f.page >= pages ? 'disabled' : ''} aria-label="Trang sau">${ic('chevron-right', 16)}</button></div>` : ''}</div>`;
  const redraw = () => { const y = scrollY; drawList(card, scopedF()); scrollTo(0, y); };
  const q = $('#q', card); q.oninput = () => { S.f.q = q.value; S.f.page = 1; const p = q.selectionStart; redraw(); const n = $('#q', card); n.focus(); n.setSelectionRange(p, p); };
  $('#fBtn', card).onclick = e => {
    e.stopPropagation(); if ($('#dd.fpanel')) return ddClose();
    const sel = (id, val, opts, label) => `<label class="fl"><span>${label}</span><select class="in sm" id="${id}">${opts.map(([k, l]) => `<option value="${k}" ${String(val) === String(k) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
    const d = ddOpen(e.currentTarget, `<h4>Bộ lọc công việc</h4>
      ${sel('fSt', S.f.st, ST_OPT, 'Trạng thái / thời hạn')}
      ${isMgr() ? sel('fUs', S.f.user, [['all', 'Mọi người thực hiện'], ...activeUsers().map(u => [u.uid, esc(u.name)])], 'Người thực hiện / phụ trách bước') : ''}
      ${sel('fPr', S.f.prio, [['all', 'Mọi mức ưu tiên'], ['gap', 'Gấp + Hỏa tốc'], ...Object.entries(PRIO)], 'Mức độ ưu tiên')}
      ${sel('fTi', S.f.time, TIME_OPT, 'Thời gian giao')}
      ${projs.length ? sel('fPj', S.f.proj || 'all', [['all', 'Mọi công trình'], ...projs.map(p => [esc(p), esc(p)])], 'Công trình') : ''}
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
  $('#pPrev', card) && ($('#pPrev', card).onclick = () => { S.f.page--; redraw(); card.scrollIntoView({ block: 'start' }); });
  $('#pNext', card) && ($('#pNext', card).onclick = () => { S.f.page++; redraw(); card.scrollIntoView({ block: 'start' }); });
  $('#copyRep', card).onclick = () => copyReport(rows);
  $('#colBtn', card).onclick = e => {
    e.stopPropagation(); const d = ddOpen(e.currentTarget, `<h4>Hiển thị cột</h4>${[['step', 'Bước đang xử lý'], ['start', 'Ngày giao'], ['prio', 'Mức độ ưu tiên']].map(([k, l]) => `<label class="it"><input type="checkbox" data-c="${k}" ${(k === 'step' ? S._showStep : S.cols[k]) ? 'checked' : ''}> ${l}</label>`).join('')}<div class="hint" style="padding:4px 9px">Cột “Bước” tự ẩn khi màn hình hẹp, tên bước hiện dưới tên công việc.</div>`);
    $$('input', d).forEach(x => x.onchange = () => { S.cols[x.dataset.c] = x.checked; lsSet('cols2', S.cols); const y = scrollY; drawList(card, scopedF()); scrollTo(0, y); });
  };
}
function rowH({ t, i }, cols) {
  const an = uname(t.assigneeUid, t.assigneeName), C = {
    code: `<td class="code2">${esc(t.code)}</td>`,
    title: `<td class="ttl2" title="${esc(t.title)}"><span class="tl1">${!S.cols.prio ? prBi(t.priority) : ''}<span>${esc(t.title)}</span></span><small>${!S._showStep ? (i.cur ? `Bước ${i.curIdx + 1}/${i.total}: ${esc(i.cur.name)}` : 'Đã xong các bước') + ' · ' : ''}${t.project ? esc(t.project) + ' · ' : ''}Giao bởi ${esc(uname(t.assignerUid, t.assignerName))}</small></td>`,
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
    <div class="kpis" id="kpis"></div>
    <div class="dgrid" id="dg"></div>`;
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
  const projs = {}; base.forEach(x => { if (x.t.project) (projs[x.t.project] = projs[x.t.project] || []).push(x); });
  let row4;
  if (Object.keys(projs).length) {
    const P = Object.entries(projs).map(([n, arr]) => ({ n, arr, done: arr.filter(x => x.a.done).length, late: arr.filter(x => x.a.dl === 'late').length, pct: Math.round(arr.reduce((s, x) => s + x.i.pct, 0) / arr.length), due: arr.reduce((m, x) => x.t.due > m ? x.t.due : m, '') })).sort((a, b) => b.late - a.late || a.pct - b.pct);
    row4 = `<div class="card"><div class="ch"><h3>Tiến độ công trình</h3><span class="hint">${P.length} công trình · tiến độ = trung bình các việc</span></div><div class="ptbl"><div class="pr ph2"><span>Công trình</span><span>Công việc</span><span>Tiến độ</span><span>Quá hạn</span><span>Hạn cuối</span></div>${P.slice(0, S.pAll ? 99 : 6).map(p => `<div class="pr" data-proj="${esc(p.n)}" tabindex="0"><span class="pn" title="${esc(p.n)}">${ic('hard-hat', 15)}<span>${esc(p.n)}</span></span><span class="mut">${p.done}/${p.arr.length} xong</span><span>${progH({ pct: p.pct, st: p.done === p.arr.length ? 'done' : 'doing', left: p.late ? -1 : 9 })}</span><span class="${p.late ? 'c-late' : 'mut'}"><b>${p.late}</b></span><span class="num mut">${fmtD(p.due)}</span></div>`).join('')}</div>${P.length > 6 ? `<button class="more-l" type="button" id="pMore">${S.pAll ? 'Thu gọn' : `Xem tất cả ${P.length} công trình`} ${ic(S.pAll ? 'chevrons-up' : 'chevron-down', 14)}</button>` : ''}</div>`;
  } else {
    const run = base.filter(x => !x.a.done).sort((a, b) => b.i.pct - a.i.pct).slice(0, 6);
    row4 = `<div class="card"><div class="ch"><h3>Tiến độ công việc đang thực hiện</h3></div>${run.length ? `<ul class="tlist">${run.map(x => trow(x, progH(x.i))).join('')}</ul>` : '<div class="empty sm"><b>Không có việc đang thực hiện</b></div>'}</div>`;
  }
  // Hàng 5: hoạt động
  const LT = { report: 'báo cáo tiến độ', done: 'hoàn thành bước', return: 'trả lại bước', create: 'giao việc', edit: 'chỉnh sửa' };
  const acts = base.flatMap(x => (x.t.log || []).map(l => ({ l, t: x.t }))).sort((a, b) => b.l.t - a.l.t).slice(0, S.actAll ? 20 : 5);
  const act = `<div class="card"><div class="ch"><h3>Hoạt động gần đây</h3></div><ul class="act2">${acts.map(({ l, t }) => `<li data-open="${esc(t.id)}" tabindex="0">${avatar(l.byUid, l.by, 'xs')}<div><b>${esc(l.by || '')}</b> ${LT[l.type] || 'ghi chú'}${l.step ? ` “${esc(l.step)}”` : ''}${l.type === 'report' && l.pct != null ? ` (${l.pct}%)` : ''} · <span class="code2">${esc(t.code)}</span> <span class="mut">${esc(t.title)}</span></div><time>${relT(l.t)}</time></li>`).join('') || '<div class="empty sm"><b>Chưa có hoạt động</b></div>'}</ul>
    ${base.some(x => (x.t.log || []).length) ? `<button class="more-l" type="button" id="actMore">${S.actAll ? 'Thu gọn' : 'Xem thêm'} ${ic(S.actAll ? 'chevrons-up' : 'chevron-down', 14)}</button>` : ''}</div>`;
  $('#dg').innerHTML = `<div class="drow r6535">${left2}${donut}</div><div class="drow r6535">${prio}${forms}</div><div class="drow">${row4}</div><div class="drow">${act}</div>`;
  const dg = $('#dg');
  $$('[data-open]', dg).forEach(x => { x.onclick = () => openTask(x.dataset.open); x.onkeydown = e => { if (e.key === 'Enter') openTask(x.dataset.open); }; });
  $$('[data-pt]', dg).forEach(b => b.onclick = () => { S.ptab = b.dataset.pt; drawDash(); });
  $$('[data-user]', dg).forEach(r => r.onclick = () => { S.f.user = r.dataset.user; S.f.st = 'all'; go('viec-cua-toi'); });
  $$('[data-proj]', dg).forEach(r => r.onclick = () => { S.f.proj = r.dataset.proj; S.f.st = 'all'; go('viec-cua-toi'); });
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
const holidayName = d => d ? HOLI[d.slice(5)] || '' : '';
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
    $('#sum').innerHTML = `<dt>Người thực hiện</dt><dd>${an ? esc(an) : '<span class="hint">Chưa chọn</span>'}</dd><dt>Ưu tiên</dt><dd>${prB(f.priority.value)}</dd><dt>Tổng số bước</dt><dd>${vs.length}</dd><dt>Tổng thời gian</dt><dd>${tot} ngày${getWork() ? ' làm việc' : ''}</dd><dt>Số ngày lịch</dt><dd>${diffDays(getStart(), due)} ngày</dd><dt>Hạn hoàn thành</dt><dd class="big">${fmtD(due)}</dd>`;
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
    if (bad) { bad.scrollIntoView({ behavior: 'smooth', block: 'center' }); bad.focus && bad.focus({ preventScroll: true }); toast('Vui lòng kiểm tra các trường được đánh dấu.'); return; }
    const t = {
      code: newCode(), title, desc: f.desc.value.trim(),
      assignerUid: S.me.uid, assignerName: S.me.name, assigneeUid, assigneeName: uname(assigneeUid),
      unit: (S.users[assigneeUid] || {}).unit || '', priority: f.priority.value,
      start: getStart(), workdays: getWork(), createdAt: Date.now(), updatedAt: Date.now(),
      steps: packSteps(steps.map(s => ({ ...s, status: 'pending', pct: 0 }))),
      log: [logEntry('create', `Giao việc cho ${uname(assigneeUid)}. Quy trình ${steps.length} bước.`)],
    };
    recompute(t);
    const id = rid(14), btn = $('#nSubmit'); busy = true; btn.disabled = true; btn.innerHTML = '<span class="spin"></span>Đang giao việc…';
    try { await setDoc(doc(db, 'tasks', id), t); }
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
      if (m === 'del' && await confirmBox('Xóa mẫu?', `Xóa mẫu "${tp.name}"? Các việc đã giao không bị ảnh hưởng.`, 'Xóa', true)) { try { await deleteDoc(doc(db, 'templates', tp.id)); toast('Đã xóa mẫu.'); } catch (err) { toast(errMsg(err)); } }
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
  t.memberUids = [...new Set([t.assignerUid, t.assigneeUid, ...(t.steps || []).map(s => s.ownerUid)].filter(Boolean))];
}
function newCode() {
  const d = new Date();
  return 'GV' + String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + rid(4, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
}
const isMine = t => t.assigneeUid === S.me.uid || (t.steps || []).some(s => s.ownerUid === S.me.uid);
const canAct = t => isMgr() || (t.memberUids || []).includes(S.me.uid);

const STAFF_KEYS = ['steps', 'log', 'completedAt', 'updatedAt'];
async function mutateTask(id, fn, keys = STAFF_KEYS) {
  const ref = doc(db, 'tasks', id);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref); if (!snap.exists()) throw new Error('Công việc không còn tồn tại.');
    const t = clone(snap.data()); fn(t);
    t.updatedAt = Date.now();
    if (t.log) t.log = t.log.slice(0, 300);
    const upd = {}; keys.forEach(k => upd[k] = t[k] === undefined ? deleteField() : t[k]);
    tx.update(ref, upd);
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
    if (await confirmBox('Xóa công việc?', `Công việc ${t.code} và toàn bộ nhật ký sẽ bị xóa vĩnh viễn.`, 'Xóa', true)) {
      try { await deleteDoc(doc(db, 'tasks', t.id)); toast('Đã xóa công việc.'); go('viec-cua-toi'); } catch (err) { toast(errMsg(err)); }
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
      <div><label class="f">Tên công việc</label><input class="in" id="eT" value="${esc(t0.title)}"></div>
      <div><label class="f">Nội dung, yêu cầu</label><textarea class="in" id="eD">${esc(t0.desc || '')}</textarea></div>
      <div class="grid g3">
        <div><label class="f">Người thực hiện</label><select class="in" id="eA">${userOptions(t0.assigneeUid)}</select></div>
        <div><label class="f">Mức độ</label><select class="in" id="eP">${Object.entries(PRIO).map(([k, v]) => `<option value="${k}" ${t0.priority === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div><label class="f">Ngày bắt đầu</label><input class="in" type="date" id="eS" value="${esc(t0.start)}"></div>
      </div>
      <label class="chk"><input type="checkbox" id="eW" ${t0.workdays ? 'checked' : ''}> Chỉ tính ngày làm việc</label>
      <div><label class="f">Quy trình xử lý · Hạn hoàn thành: <span id="eDue"></span></label><div id="eSe"></div></div>
    </div>
    <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Lưu thay đổi</button></div>`, b => {
    b.classList.add('wide');
    const se = b.querySelector('#eSe');
    se.addEventListener('duechange', e => b.querySelector('#eDue').textContent = fmtD(e.detail));
    const ed = stepEditor(se, rows, () => b.querySelector('#eS').value || ymd(), () => b.querySelector('#eW').checked);
    b.querySelector('#eS').onchange = ed.updDue; b.querySelector('#eW').onchange = ed.updDue;
    b.querySelector('[data-x]').onclick = closeModal;
    b.querySelector('[data-ok]').onclick = async e => {
      const steps = validSteps(rows); if (!steps.length) { toast('Quy trình cần ít nhất 1 bước.'); return; }
      const title = b.querySelector('#eT').value.trim(); if (!title) { toast('Nhập tên công việc.'); return; }
      const v = { title, desc: b.querySelector('#eD').value.trim(), assigneeUid: b.querySelector('#eA').value, priority: b.querySelector('#eP').value, start: b.querySelector('#eS').value, workdays: b.querySelector('#eW').checked };
      e.target.disabled = true;
      try {
        await mutateTask(id, t => {
          Object.assign(t, v); if (!t.start) t.start = ymd();
          t.assigneeName = uname(t.assigneeUid, t.assigneeName); t.unit = (S.users[t.assigneeUid] || {}).unit || t.unit || '';
          // keep live step status from server where step ids match
          const live = Object.fromEntries((t.steps || []).map(s => [s.id, s]));
          t.steps = packSteps(steps.map(s => { const l = live[s.id]; return l ? { ...s, status: l.status, pct: l.pct, doneAt: l.doneAt, doneBy: l.doneBy } : { ...s, status: 'pending', pct: 0 }; }));
          if (t.steps.every(x => x.status === 'done')) t.completedAt = t.completedAt || Date.now(); else delete t.completedAt;
          recompute(t);
          t.log = [logEntry('edit', `Cập nhật thông tin / quy trình (${t.steps.length} bước, hạn ${fmtD(t.due)}).`), ...(t.log || [])];
        }, ['title', 'desc', 'assigneeUid', 'assigneeName', 'unit', 'priority', 'start', 'workdays', 'steps', 'due', 'memberUids', 'log', 'completedAt', 'updatedAt']);
        closeModal(); toast('Đã lưu thay đổi.');
        if (v.assigneeUid && v.assigneeUid !== t0.assigneeUid) notify(id, 'assign');
      } catch (err) { e.target.disabled = false; toast(errMsg(err)); }
    };
  });
}

/* ================= LOOKUP ================= */
function vLookup(a) {
  a.innerHTML = `
    <div class="lk"><div class="card">
      <h2 class="pg">Tra cứu tiến độ công việc</h2>
      <p class="sub" style="margin:0">Nhập mã công việc được cấp khi giao việc.</p>
      <form id="lkF"><input class="in" id="lkQ" placeholder="VD: GV261119-K7QM" value="${esc(S.lookupQ)}" autocapitalize="characters"><button class="btn" type="submit">Tra cứu</button></form>
    </div></div><div class="lk-res" id="lkR"></div>`;
  const draw = () => {
    const q = S.lookupQ.trim().toUpperCase(), box = $('#lkR'); if (!q) { box.innerHTML = ''; return; }
    const t = S.tasks.find(x => (x.code || '').toUpperCase() === q);
    if (!t) { box.innerHTML = `<div class="card empty">Không tìm thấy công việc mã <b>${esc(q)}</b> trong phạm vi bạn được xem.</div>`; return; }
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
      <select class="in sm" id="ur" aria-label="Vai trò"><option value="">Mọi vai trò</option>${Object.entries(ROLE).map(([k, v]) => `<option value="${k}" ${S.f.urole === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div><div id="ul"></div></div>`;
  const draw = () => {
    const q = S.f.uq.trim().toLowerCase();
    const list = all.filter(u => (!q || (u.name + ' ' + u.email).toLowerCase().includes(q)) && (!S.f.uunit || u.unit === S.f.uunit) && (!S.f.urole || u.role === S.f.urole))
      .sort((x, y) => (y.active - x.active) || x.name.localeCompare(y.name, 'vi'));
    const work = uid => { const ts = S.tasks.filter(t => !isForm(t) && (t.assigneeUid === uid || (t.steps || []).some(s => s.ownerUid === uid))).map(attrs); return { open: ts.filter(x => !x.done).length, late: ts.filter(x => x.dl === 'late').length }; };
    const RB = { admin: 'b-late', manager: 'b-doing', staff: 'b-gray' };
    $('#ul').innerHTML = list.length ? `<div class="tw"><table class="tbl2 utbl" style="min-width:1060px"><thead><tr><th>Nhân viên</th><th style="width:200px">Email / tên đăng nhập</th><th style="width:140px">Bộ phận</th><th style="width:100px">Vai trò</th><th style="width:112px">Quyền bổ sung</th><th style="width:90px" class="r">Đang xử lý</th><th style="width:76px" class="r">Quá hạn</th><th style="width:112px">Trạng thái</th><th style="width:52px"></th></tr></thead><tbody>
      ${list.map(u => { const w = work(u.uid); return `<tr class="${u.active ? '' : 'off'}"><td>${person(u.uid, u.name, '')}</td><td class="mut">${esc(u.email || '')}</td><td>${esc(u.unit || '—')}</td><td><span class="b2 nd ${RB[u.role] || 'b-gray'}">${ROLE[u.role] || u.role}</span></td><td>${u.kho ? `<span class="b2 nd b-done">${ic('warehouse', 13)} Thủ kho</span>` : '<span class="mut">—</span>'}</td>
        <td class="num r"><b>${w.open}</b></td><td class="num r"><b class="${w.late ? 'c-late' : 'mut'}">${w.late}</b></td><td>${u.active ? '<span class="b2 b-done">Hoạt động</span>' : `<span class="b2 b-gray">${ic('lock', 12)} Đã khóa</span>`}</td>
        <td class="r"><button class="ib sm" data-ed="${esc(u.uid)}" data-tip="Sửa tài khoản" aria-label="Sửa">${ic('pencil', 16)}</button></td></tr>`; }).join('')}</tbody></table></div>
      <div class="mcards">${list.map(u => { const w = work(u.uid); return `<div class="mc" data-ed="${esc(u.uid)}"><div class="r">${person(u.uid, u.name, '')}<span class="sp"></span><span class="b2 nd ${RB[u.role] || 'b-gray'}">${ROLE[u.role] || u.role}</span></div><div class="r sm">${esc(u.email || '')} · ${esc(u.unit || '—')}${u.kho ? ' · Thủ kho' : ''}</div><div class="r sm">Đang xử lý <b>${w.open}</b> · Quá hạn <b class="${w.late ? 'c-late' : ''}">${w.late}</b><span class="sp"></span>${u.active ? '' : '<span class="b2 b-gray">Đã khóa</span>'}</div></div>`; }).join('')}</div>
      <div class="tfoot"><span>${list.length} tài khoản</span></div>` : `<div class="empty sm"><b>Không có tài khoản phù hợp</b></div>`;
    $$('[data-ed]', $('#ul')).forEach(b => b.onclick = () => editUserDialog(b.dataset.ed));
  };
  $('#nU').onclick = newUserDialog;
  $('#uq').oninput = e => { S.f.uq = e.target.value; draw(); };
  $('#uu').onchange = e => { S.f.uunit = e.target.value; draw(); };
  $('#ur').onchange = e => { S.f.urole = e.target.value; draw(); };
  draw();
}
const roleSelect = r => `<select class="in" id="uR">${Object.entries(ROLE).map(([k, v]) => `<option value="${k}" ${r === k ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
function newUserDialog() {
  openModal(`<h3>Cấp tài khoản mới</h3>
    <div class="grid" style="margin-top:12px">
      <div><label class="f">Họ tên <span class="req">*</span></label><input class="in" id="uN"></div>
      <div><label class="f">Tên đăng nhập hoặc email <span class="req">*</span></label><input class="in" id="uE" autocapitalize="none">
        <div class="hint">Gõ <b>linh</b> → đăng nhập bằng <i>linh@${esc(LOGIN_DOMAIN)}</i>. Nên dùng email thật nếu muốn tự đặt lại mật khẩu qua email.</div></div>
      <div><label class="f">Mật khẩu ban đầu <span class="req">*</span></label><input class="in" id="uP" value="${rid(8, 'abcdefghjkmnpqrstuvwxyz23456789')}"><div class="hint">Gửi cho nhân viên; họ có thể tự đổi sau khi đăng nhập.</div></div>
      <div class="grid g2"><div><label class="f">Vai trò</label>${roleSelect('staff')}</div><div><label class="f">Bộ phận</label><input class="in" id="uU" placeholder="VD: Thiết kế, Thi công"></div></div>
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
        await setDoc(doc(db, 'users', uid), { name, email, role: b.querySelector('#uR').value, unit: b.querySelector('#uU').value.trim(), active: true, createdAt: Date.now(), createdBy: S.me.uid });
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
  const u = S.users[uid]; if (!u) return; const self = uid === S.me.uid;
  openModal(`<h3>Sửa tài khoản</h3><p class="hint">${esc(u.email)}</p>
    <div class="grid" style="margin-top:12px">
      <div><label class="f">Họ tên</label><input class="in" id="uN" value="${esc(u.name)}"></div>
      <div class="grid g2"><div><label class="f">Vai trò</label>${self ? `<input class="in" value="${ROLE[u.role]}" disabled>` : roleSelect(u.role)}</div><div><label class="f">Bộ phận</label><input class="in" id="uU" value="${esc(u.unit || '')}"></div></div>
      <label class="chk"><input type="checkbox" id="uK" ${u.kho ? 'checked' : ''}> Thủ kho (được nhập, xuất kho và kiểm kê)</label>
      ${self ? '' : `<label class="chk"><input type="checkbox" id="uA" ${u.active ? '' : 'checked'}> Khóa tài khoản (không đăng nhập, không xem được dữ liệu)</label>`}
      <div><button class="btn ghost sm" id="uRs" type="button">Gửi email đặt lại mật khẩu</button><div class="hint">Chỉ dùng được khi tài khoản là email thật.</div></div>
    </div>
    <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn" data-ok>Lưu</button></div>`, b => {
    b.querySelector('[data-x]').onclick = closeModal;
    b.querySelector('#uRs').onclick = async () => { try { await sendPasswordResetEmail(auth, u.email); toast('Đã gửi email đặt lại mật khẩu tới ' + u.email); } catch (err) { toast(errMsg(err)); } };
    b.querySelector('[data-ok]').onclick = async e => {
      const upd = { name: b.querySelector('#uN').value.trim() || u.name, unit: b.querySelector('#uU').value.trim(), kho: b.querySelector('#uK').checked };
      if (!self) { upd.role = b.querySelector('#uR').value; upd.active = !b.querySelector('#uA').checked; }
      e.target.disabled = true;
      try { await updateDoc(doc(db, 'users', uid), upd); closeModal(); toast('Đã lưu.'); } catch (err) { e.target.disabled = false; toast(errMsg(err)); }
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
  const v = d[f.k];
  if (f.t === 'calc') return f.f(d);
  if (f.t === 'money') return v ? fmtMoney(v) : '';
  if (f.t === 'date') return v ? fmtD(v) : '';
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
    else if (f.t === 'select') inp = `<select class="in" data-k="${f.k}">${f.req ? '<option value="">— Chọn —</option>' : ''}${f.o.map(o => `<option>${esc(o)}</option>`).join('')}</select>`;
    else if (f.t === 'user') inp = `<select class="in" data-k="${f.k}">${userOptions('', '— Chọn người —')}</select>`;
    else if (f.t === 'calc') inp = `<div class="calcv" data-calc-k="${f.k}">—</div>`;
    else if (f.t === 'items') inp = `<div data-items="${f.k}"></div>`;
    return `<div class="${f.full ? 'ffull' : ''}">${lab}${inp}</div>`;
  };
  a.innerHTML = `
    ${type === 'vattu' ? itemsDatalist() : ''}<div class="crumb"><a href="#don-tu">← Đơn từ</a> / Tạo đơn mới</div>
    <h2 class="pg">${F.icon} ${F.name}</h2><p class="sub">${F.desc}</p>
    <form id="fForm" class="grid" novalidate>
      <div class="card pad">
        <div class="ginfo"><div><span>Người đề nghị</span><b>${esc(S.me.name)}</b></div><div><span>Bộ phận</span><b>${esc(S.me.unit || '—')}</b></div><div><span>Ngày lập</span><b>${fmtD(ymd())}</b></div>
          <div><span>Mức độ</span><select class="in" id="fPrio"><option value="normal">Bình thường</option><option value="urgent">Gấp</option><option value="hot">Hỏa tốc</option></select></div></div>
        <div class="fgrid2">${F.fields.map(fieldHTML).join('')}</div>
        ${UPLOAD_URL ? `<div style="margin-top:14px"><label class="f">${F.files || 'Đính kèm file'}${F.filesReq ? ' <span class="req">*</span>' : ''}</label>
          <label class="btn ghost sm" style="cursor:pointer"><input type="file" id="mF" multiple hidden accept="${F.filesReq || F.files?.includes('Ảnh') ? 'image/*,application/pdf,.doc,.docx,.xls,.xlsx' : ''}">${ic('camera', 16)}Chụp / chọn file</label>
          <div id="mFL" class="hint"></div></div>` : ''}
      </div>
      <div class="card pad">
        <div class="sec-h"><h3>Người duyệt</h3><span class="hint">Đơn đi lần lượt từ trên xuống. Để trống bước nào thì bỏ qua bước đó.</span></div>
        <div class="appr">${F.steps.map((n, i) => `<div class="apr"><span class="no">${i + 1}</span><span class="an">${esc(n)}</span>
          <select class="in" data-appr="${i}"><option value="">— Bỏ qua bước này —</option>${others.map(u => `<option value="${esc(u.uid)}" ${saved[i] === u.uid ? 'selected' : ''}>${esc(u.name)}${u.unit ? ' – ' + esc(u.unit) : ''} (${ROLE[u.role] || ''})</option>`).join('')}</select></div>`).join('')}</div>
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
  const getPicked = wirePicker(f);
  read();
  f.onsubmit = async e => {
    e.preventDefault(); read();
    for (const fd of F.fields) {
      if (!fd.req) continue;
      if (fd.t === 'items') { data[fd.k] = (data[fd.k] || []).filter(r => Object.values(r).some(v => String(v).trim())); if (!data[fd.k].length) { toast(`Vui lòng nhập "${fd.l}".`); return; } }
      else if (!data[fd.k]) { toast(`Vui lòng nhập "${fd.l}".`); const el = f.querySelector(`[data-k="${fd.k}"]`); el && el.focus(); return; }
    }
    for (const fd of F.fields) if (fd.t === 'items') data[fd.k] = (data[fd.k] || []).filter(r => Object.values(r).some(v => String(v).trim()));
    const msg = F.check && F.check(data); if (msg) { toast(msg); return; }
    const picked = getPicked();
    if (F.filesReq && UPLOAD_URL && !picked.length) { toast(`Vui lòng đính kèm ${F.files.toLowerCase()}.`); return; }
    const appr = $$('[data-appr]', f).map(s => s.value);
    if (!appr.some(Boolean)) { toast('Chọn ít nhất 1 người duyệt.'); return; }
    try { localStorage.setItem('gv_appr_' + type, JSON.stringify(appr)); } catch {}
    const steps = F.steps.map((n, i) => ({ n, u: appr[i] })).filter(x => x.u);
    const t = {
      kind: 'form', formType: type, code: 'DT' + newCode().slice(2), title: `${F.name} – ${S.me.name}`, desc: '',
      assignerUid: S.me.uid, assignerName: S.me.name, assigneeUid: S.me.uid, assigneeName: S.me.name, unit: S.me.unit || '',
      priority: $('#fPrio').value, start: ymd(), workdays: true, createdAt: Date.now(), updatedAt: Date.now(),
      form: { type, data: clone(data), summary: formSummary(type, data), total: F.total ? F.total(data) : 0 },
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
function vFormDetail(a, t) {
  const s = fstat(t), i = s.i, F = FORMS[t.formType] || { name: t.title, icon: '' };
  const me = S.me.uid, closed = fClosed(t), cur = i.cur;
  const canApprove = !closed && cur && (cur.ownerUid === me || isAdmin());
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
      </div>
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
        ${isMgr() ? '<button class="btn dghost" id="fDel">Xóa</button>' : ''}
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
    try { await deleteDoc(doc(db, 'tasks', t.id)); toast('Đã xóa đơn.'); go('don-tu'); } catch (err) { toast(errMsg(err)); }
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
        let finished = false;
        await mutateTask(id, t => {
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
        }, FORM_KEYS);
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
        <div class="sig ${x.ok ? 'ok' : x.rej ? 'bad' : ''}">${x.ok ? `✓ ${x === sign[0] ? 'Đã gửi' : 'Đã duyệt'} điện tử<br><small>${fmtT(x.at)}</small>` : x.rej ? '✗ Từ chối' : ''}</div><span>${esc(x.n)}</span></div>`).join('')}</div>
      <p class="sfoot">Đơn lập trên Hệ thống giao việc ARCOTEK – arcotek.vn/giaoviec · Mã ${esc(t.code)}</p>
    </div>`;
  $('#pGo').onclick = () => window.print();
}

/* ================= KHO VẬT TƯ ================= */
const MV = { in: { l: 'Nhập kho', c: 'st-done', p: 'PN', t: 'PHIẾU NHẬP KHO' }, out: { l: 'Xuất kho', c: 'st-doing', p: 'PX', t: 'PHIẾU XUẤT KHO' }, adjust: { l: 'Kiểm kê', c: 'st-soon', p: 'KK', t: 'BIÊN BẢN ĐIỀU CHỈNH TỒN KHO' } };
const isKho = () => S.me && (S.me.role === 'admin' || S.me.role === 'manager' || S.me.kho === true);
const fmtQ = n => { n = Math.round((+n || 0) * 1000) / 1000; return n.toLocaleString('vi-VN', { maximumFractionDigits: 3 }); };
const parseQ = s => { const n = parseFloat(String(s || '').replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
const itemList = () => Object.values(S.items).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'vi'));
const findItem = name => { const n = (name || '').trim().toLowerCase(); return itemList().find(i => (i.name || '').trim().toLowerCase() === n || (i.code || '').toLowerCase() === n); };
const itemLabel = i => `${i.name}${i.spec ? ' – ' + i.spec : ''}`;
const lowStock = i => (+i.min || 0) > 0 && (+i.qty || 0) <= (+i.min || 0);
const movesOfTask = id => S.moves.filter(m => m.refTask === id);
const itemsDatalist = () => `<datalist id="dlItems">${itemList().map(i => `<option value="${esc(i.name)}">${esc((i.code || '') + (i.spec ? ' · ' + i.spec : '') + ' · tồn ' + fmtQ(i.qty) + ' ' + (i.unit || ''))}</option>`).join('')}</datalist>`;

/** Ghi phiếu kho và cập nhật tồn trong 1 giao dịch. lines: [{itemId?, name, spec, unit, qty, price}] */
async function saveMove(m, lines) {
  // vật tư mới (chưa có trong danh mục) → tạo trước
  for (const l of lines) {
    if (l.itemId && S.items[l.itemId]) continue;
    const ex = findItem(l.name); if (ex) { l.itemId = ex.uid; continue; }
    if (m.type !== 'in') throw new Error(`"${l.name}" chưa có trong danh mục kho.`);
    if (!l.unit) throw new Error(`Nhập đơn vị tính cho vật tư mới "${l.name}".`);
    const id = rid(12);
    await setDoc(doc(db, 'items', id), { code: 'VT' + rid(4, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'), name: l.name.trim(), spec: l.spec || '', unit: l.unit, group: '', min: 0, qty: 0, price: 0, createdAt: Date.now(), updatedAt: Date.now() });
    l.itemId = id;
  }
  const id = rid(14), now = Date.now();
  const move = {
    ...m, code: MV[m.type].p + newCode().slice(2), createdAt: now, byUid: S.me.uid, by: S.me.name,
    items: lines.map(l => ({ itemId: l.itemId, name: l.name, spec: l.spec || '', unit: l.unit || '', qty: +l.qty, price: +l.price || 0 })),
  };
  move.itemIds = [...new Set(move.items.map(x => x.itemId))];
  move.total = move.items.reduce((s, x) => s + x.qty * x.price, 0);
  await runTransaction(db, async tx => {
    const snaps = {}; for (const iid of move.itemIds) snaps[iid] = await tx.get(doc(db, 'items', iid));
    const delta = {}; move.items.forEach(x => delta[x.itemId] = (delta[x.itemId] || 0) + (m.type === 'out' ? -x.qty : x.qty));
    const short = [];
    for (const iid of move.itemIds) {
      if (!snaps[iid].exists()) throw new Error('Vật tư không còn trong danh mục.');
      const cur = +snaps[iid].data().qty || 0, nq = Math.round((cur + delta[iid]) * 1000) / 1000;
      if (m.type === 'out' && nq < 0) short.push(`${snaps[iid].data().name}: tồn ${fmtQ(cur)}, cần ${fmtQ(-delta[iid])}`);
    }
    if (short.length) throw new Error('Không đủ hàng trong kho:\n' + short.join('\n'));
    tx.set(doc(db, 'stock_moves', id), move);
    for (const iid of move.itemIds) {
      const cur = +snaps[iid].data().qty || 0, upd = { qty: Math.round((cur + delta[iid]) * 1000) / 1000, updatedAt: now };
      if (m.type === 'in') { const p = move.items.filter(x => x.itemId === iid && x.price).pop(); if (p) upd.price = p.price; }
      tx.update(doc(db, 'items', iid), upd);
    }
  });
  return { id, code: move.code };
}

/* ---------- PAGE ---------- */
function vKho(a) {
  const items = itemList(), low = items.filter(lowStock), val = items.reduce((s, i) => s + (+i.qty || 0) * (+i.price || 0), 0);
  const month = ymd().slice(0, 7), mCount = S.moves.filter(m => (m.date || '').startsWith(month)).length;
  S.f.ktab = S.f.ktab || 'ton';
  a.innerHTML = `
    <div class="ph"><div><h1>Quản lý kho</h1><div class="sub">Tồn kho tự cập nhật theo phiếu nhập, phiếu xuất và kiểm kê.${isKho() ? '' : ' Bạn chỉ có quyền xem – muốn lấy vật tư hãy gửi <a href="#don-moi-vattu">Đề nghị xuất vật tư</a>.'}</div></div>
      ${isKho() ? `<div class="tools"><button class="btn green" id="kIn" type="button">${ic('arrow-down-to-line', 16)}Nhập kho</button><button class="btn" id="kOut" type="button">${ic('arrow-up-from-line', 16)}Xuất kho</button><button class="btn ghost" id="kNew" type="button">${ic('plus', 16)}Vật tư mới</button></div>` : ''}</div>
    <div class="kpis k4">
      <button type="button" class="kpi k-all" id="kAll"><span class="ki">${ic('boxes', 20)}</span><b>${items.length}</b><span>Mã vật tư</span></button>
      <button type="button" class="kpi k-late" id="kLow"><span class="ki">${ic('triangle-alert', 20)}</span><b>${low.length + items.filter(i => (+i.qty || 0) <= 0 && !lowStock(i)).length}</b><span>Sắp hết / hết hàng</span></button>
      <div class="kpi k-done nb"><span class="ki">${ic('wallet', 20)}</span><b class="money2">${fmtMoney(val)}</b><span>Giá trị tồn (giá nhập gần nhất)</span></div>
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
  const projs = [...new Set(S.moves.filter(m => m.type === 'out' && m.congtrinh).map(m => m.congtrinh))].sort((x, y) => x.localeCompare(y, 'vi'));
  box.innerHTML = `<div class="card list-card"><div class="tb"><div class="sbox">${ic('search', 16)}<input class="in sm" id="kq" type="search" placeholder="Lọc mã, tên, quy cách…" value="${esc(S.f.kq || '')}"></div>
    <div class="seg" id="kf">${[['', 'Tất cả'], ['ok', 'Còn hàng'], ['low', 'Sắp hết'], ['zero', 'Hết hàng']].map(([k, l]) => `<button type="button" data-kf="${k}" class="${(S.f.kfil || '') === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${groups.length ? `<select class="in sm" id="kg" aria-label="Nhóm vật tư"><option value="">Mọi nhóm</option>${groups.map(g => `<option ${S.f.kgrp === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>` : ''}
    ${projs.length ? `<select class="in sm" id="kp" aria-label="Công trình"><option value="">Mọi công trình</option>${projs.map(g => `<option ${S.f.kproj === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>` : ''}
    <span class="grow"></span><button class="btn ghost sm" id="kCsv" type="button">${ic('file-spreadsheet', 16)}Xuất Excel</button></div><div id="kTbl"></div></div>`;
  const draw = () => {
    const q = (S.f.kq || '').trim().toLowerCase();
    const rows = itemList().filter(i => !q || [i.code, i.name, i.spec, i.group].join(' ').toLowerCase().includes(q))
      .filter(i => S.f.kfil === 'low' ? lowStock(i) && (+i.qty || 0) > 0 : S.f.kfil === 'zero' ? (+i.qty || 0) <= 0 : S.f.kfil === 'ok' ? (+i.qty || 0) > 0 && !lowStock(i) : true)
      .filter(i => !S.f.kgrp || i.group === S.f.kgrp)
      .filter(i => !S.f.kproj || S.moves.some(m => m.type === 'out' && m.congtrinh === S.f.kproj && (m.itemIds || []).includes(i.uid)));
    $('#kTbl').innerHTML = rows.length ? `<div><div class="tw"><table class="tbl2 ktbl2" style="min-width:1040px"><thead><tr><th style="width:90px">Mã</th><th>Tên vật tư / quy cách</th><th style="width:136px">Nhóm</th><th style="width:62px">ĐVT</th><th class="r" style="width:80px">Tồn</th><th class="r" style="width:84px">Tối thiểu</th><th style="width:106px">Tình trạng</th><th class="r" style="width:110px">Giá nhập</th><th class="r" style="width:128px">Giá trị</th></tr></thead><tbody>
      ${rows.map(i => `<tr data-it="${esc(i.uid)}" class="${(+i.qty || 0) <= 0 ? 'zero' : lowStock(i) ? 'low' : ''}"><td class="code2">${esc(i.code || '')}</td><td class="ttl2" title="${esc(i.name)}${i.spec ? ' – ' + esc(i.spec) : ''}"><b>${esc(i.name)}</b>${i.spec ? `<small>${esc(i.spec)}</small>` : ''}</td><td class="mut">${esc(i.group || '')}</td><td>${esc(i.unit || '')}</td>
        <td class="num r"><b>${fmtQ(i.qty)}</b></td><td class="num r mut">${i.min ? fmtQ(i.min) : ''}</td><td>${(+i.qty || 0) <= 0 ? '<span class="b2 b-late">Hết hàng</span>' : lowStock(i) ? '<span class="b2 b-soon">Sắp hết</span>' : '<span class="b2 b-done">Còn hàng</span>'}</td><td class="num r">${i.price ? fmtMoney(i.price) : ''}</td><td class="num r">${i.price ? fmtMoney((+i.qty || 0) * i.price) : ''}</td></tr>`).join('')}</tbody></table></div></div>`
      : `<div class="card empty">${itemList().length ? 'Không có vật tư phù hợp.' : 'Kho chưa có vật tư nào.' + (isKho() ? ' Bấm <b>+ Nhập kho</b> để nhập lần đầu (vật tư mới được thêm vào danh mục tự động).' : '')}</div>`;
    $$('[data-it]').forEach(r => r.onclick = () => itemDialog(r.dataset.it));
  };
  $('#kq').oninput = e => { S.f.kq = e.target.value; draw(); };
  $$('#kf button').forEach(b => b.onclick = () => { S.f.kfil = b.dataset.kf; $$('#kf button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  $('#kg') && ($('#kg').onchange = e => { S.f.kgrp = e.target.value; draw(); });
  $('#kp') && ($('#kp').onchange = e => { S.f.kproj = e.target.value; draw(); });
  $('#kCsv').onclick = () => {
    const head = ['Mã', 'Tên vật tư', 'Quy cách', 'Nhóm', 'ĐVT', 'Tồn', 'Tối thiểu', 'Giá nhập gần nhất', 'Giá trị tồn'];
    const lines = itemList().map(i => [i.code, i.name, i.spec, i.group, i.unit, i.qty || 0, i.min || 0, i.price || 0, (+i.qty || 0) * (+i.price || 0)]);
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
  };
  $('#pq').oninput = e => { S.f.pq = e.target.value; draw(); };
  $('#pt').onchange = e => { S.f.pt = e.target.value; draw(); };
  draw();
}

/* ---------- STOCK DIALOG (nhập / xuất) ---------- */
function stockDialog(type, pre = {}, onDone) {
  const IN = type === 'in';
  const lines = (pre.lines && pre.lines.length ? pre.lines : [{}]).map(l => ({ ...l }));
  openModal(`<h3>${IN ? ic('arrow-down-to-line', 18) + ' Phiếu nhập kho' : ic('arrow-up-from-line', 18) + ' Phiếu xuất kho'}${pre.refCode ? ` <span class="hint">– từ đơn ${esc(pre.refCode)}</span>` : ''}</h3>
    <div class="grid" style="margin-top:12px">
      <div class="grid g3">
        <div><label class="f">Ngày ${IN ? 'nhập' : 'xuất'}</label><input class="in" type="date" id="sDate" value="${ymd()}"></div>
        <div><label class="f">${IN ? 'Nhà cung cấp' : 'Công trình nhận'}${IN ? '' : ' <span class="req">*</span>'}</label><input class="in" id="sA" value="${esc(IN ? pre.ncc || '' : pre.congtrinh || '')}"></div>
        <div><label class="f">${IN ? 'Cho công trình (nếu có)' : 'Người nhận'}</label><input class="in" id="sB" value="${esc(IN ? pre.congtrinh || '' : pre.nguoinhan || '')}"></div>
      </div>
      <div><label class="f">Danh sách vật tư <span class="hint" style="font-weight:400">– gõ tên để chọn từ danh mục${IN ? '; tên mới sẽ được thêm vào danh mục' : ''}</span></label><div id="sLines"></div></div>
      <div><label class="f">Ghi chú</label><input class="in" id="sNote" value="${esc(pre.note || '')}"></div>
    </div>${itemsDatalist()}
    <div class="mact"><button class="btn ghost" data-x>Hủy</button><button class="btn ${IN ? 'green' : ''}" data-ok>${IN ? 'Lưu phiếu nhập' : 'Lưu phiếu xuất'}</button></div>`, b => {
    b.classList.add('wide');
    const box = b.querySelector('#sLines');
    const sync = (l, name) => { const it = findItem(name); l.itemId = it ? it.uid : null; if (it) { l.unit = it.unit; l.spec = l.spec || it.spec; if (IN && !l.price && it.price) l.price = it.price; } };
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
    b.querySelector('[data-x]').onclick = closeModal;
    b.querySelector('[data-ok]').onclick = async e => {
      const ls = lines.map(l => ({ ...l, name: (l.name || '').trim(), unit: (l.unit || '').trim(), qty: parseQ(l.qty) })).filter(l => l.name);
      if (!ls.length) { toast('Nhập ít nhất 1 vật tư.'); return; }
      const bad = ls.find(l => !(l.qty > 0)); if (bad) { toast(`Số lượng của "${bad.name}" phải lớn hơn 0.`); return; }
      const A = b.querySelector('#sA').value.trim(), B = b.querySelector('#sB').value.trim();
      if (!IN && !A) { toast('Nhập công trình nhận.'); return; }
      const m = { type, date: b.querySelector('#sDate').value || ymd(), note: b.querySelector('#sNote').value.trim(), ...(IN ? { ncc: A, congtrinh: B } : { congtrinh: A, nguoinhan: B }), ...(pre.refTask ? { refTask: pre.refTask, refCode: pre.refCode } : {}) };
      const btn = e.target; btn.disabled = true; btn.textContent = 'Đang lưu…';
      try { const r = await saveMove(m, ls); closeModal(); toast(`Đã lưu ${MV[type].l.toLowerCase()} ${r.code}.`); onDone && onDone(r); }
      catch (err) { btn.disabled = false; btn.textContent = IN ? 'Lưu phiếu nhập' : 'Lưu phiếu xuất'; toast(err.code ? errMsg(err) : err.message); }
    };
  });
}

/* ---------- ITEM DIALOG ---------- */
function itemDialog(id) {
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
      try { if (it) await updateDoc(doc(db, 'items', id), v); else await setDoc(doc(db, 'items', rid(12)), { ...v, qty: 0, price: 0, createdAt: Date.now() }); closeModal(); toast('Đã lưu vật tư.'); }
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
      try { await deleteDoc(doc(db, 'items', id)); toast('Đã xóa vật tư.'); } catch (err) { toast(errMsg(err)); }
    });
  });
}

/* ---------- PRINT PHIẾU KHO ---------- */
function vMovePrint(a) {
  const m = S.moves.find(x => x.id === S.param);
  if (!m) { a.innerHTML = `<div class="crumb"><a href="#kho">← Kho</a></div><div class="card empty">${S.loaded ? 'Không tìm thấy phiếu.' : 'Đang tải…'}</div>`; return; }
  const T = MV[m.type], d = parseD(m.date || ymd()), IN = m.type === 'in', price = IN && m.items.some(x => x.price);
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
  stockDialog('out', { lines, congtrinh: d.congtrinh, nguoinhan: d.nguoinhan, note: `Theo đề nghị xuất vật tư ${t.code} của ${t.assigneeName}`, refTask: t.id, refCode: t.code }, async r => {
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
  stockDialog('in', { lines, ncc: d.ncc, congtrinh: d.congtrinh, note: `Nhập theo đề nghị mua hàng ${t.code}`, refTask: t.id, refCode: t.code });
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
  document.title = (n ? `(${n}) ` : '') + CHAT_TITLE;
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
const room = { id: null, unsub: null, liveUnsub: null, timer: null, msgs: [], pend: [], first: true, lim: 200, live: {}, reply: null, edit: null, q: '', panel: '', rec: null, typedAt: 0, keepBottom: null };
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
function subMsgs(id) {
  if (room.unsub) { try { room.unsub(); } catch {} }
  room.unsub = onSnapshot(query(collection(db, 'chats', id, 'messages'), orderBy('t', 'desc'), limit(room.lim)), snap => {
    if (room.id !== id) return;
    room.msgs = snap.docs.map(d => ({ ...d.data(), id: d.id })).reverse();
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
    if (t.closest('[data-more]')) { room.keepBottom = box.scrollHeight - box.scrollTop; room.lim += 200; subMsgs(id); return; }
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
    dl && (dl.onclick = async () => { if (!await confirmBox('Xóa nhóm?', `Nhóm "${c.name}" sẽ biến mất khỏi danh sách của mọi người.`, 'Xóa nhóm', true)) return; try { await deleteDoc(doc(db, 'chats', id)); go('chat'); } catch (err) { toast(errMsg(err)); } });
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
