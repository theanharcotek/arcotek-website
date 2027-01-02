// GĐ 2.3.5.4 – BỘ THÔNG DỊCH ĐỘC LẬP cho tập con ngôn ngữ Firestore Security Rules mà ARCOTEK dùng (KHÔNG thay Emulator).
// Mục đích: (1) đối chiếu vi phân Rules cũ ↔ mới trên hàng nghìn yêu cầu sinh từ dữ liệu giả (cùng mô hình quyền);
//           (2) bắt lỗi kiểu mà Emulator báo (vd 'Unsupported operation error. Received: list + list' – lỗi của GĐ 2.3.5.3);
//           (3) đếm số biểu thức thực sự đánh giá theo ngữ nghĩa ngắn mạch (đo từng yêu cầu), ghi lỗi đánh giá theo quy tắc.
// Ngữ nghĩa theo tài liệu Rules: && / || ngắn mạch và "chịu lỗi" (error || true = true, error && false = false); đối số hàm đánh giá trước (theo giá trị);
// truy cập thuộc tính thiếu / trên null = LỖI; '+' chỉ cho int, float, string, duration/timestamp – list + list = LỖI; get() tài liệu thiếu = LỖI khi lấy .data.
export class LoiDanhGia extends Error { constructor(m) { super(m); this.name = 'LoiDanhGia'; } }
export class TS { constructor(ms) { this.ms = ms; } } export class DUR { constructor(ms) { this.ms = ms; } } export class PATH { constructor(s) { this.s = s; } }
export class RSET { constructor(a) { this.a = []; for (const x of a) if (!this.a.some(y => bang(x, y))) this.a.push(x); } has(x) { return this.a.some(y => bang(x, y)); } }
export class MDIFF { constructor(a, b) { this.a = a; this.b = b; } }
const loi = m => { throw new LoiDanhGia(m); };
const laMap = v => v !== null && typeof v === 'object' && v.constructor === Object;
const kieu = v => v === null ? 'null' : typeof v === 'boolean' ? 'bool' : typeof v === 'number' ? (Number.isInteger(v) ? 'int' : 'float') : typeof v === 'string' ? 'string' : Array.isArray(v) ? 'list' : v instanceof TS ? 'timestamp' : v instanceof DUR ? 'duration' : v instanceof PATH ? 'path' : v instanceof RSET ? 'set' : v instanceof MDIFF ? 'mapdiff' : laMap(v) ? 'map' : 'unknown';
export function bang(a, b) { const ka = kieu(a), kb = kieu(b); if ((ka === 'int' || ka === 'float') && (kb === 'int' || kb === 'float')) return a === b; if (ka !== kb) return false;
  if (ka === 'list') return a.length === b.length && a.every((x, i) => bang(x, b[i])); if (ka === 'map') { const x = Object.keys(a), y = Object.keys(b); return x.length === y.length && x.every(k => k in b && bang(a[k], b[k])); }
  if (ka === 'timestamp' || ka === 'duration') return a.ms === b.ms; if (ka === 'path') return a.s === b.s; if (ka === 'set') return a.a.length === b.a.length && a.a.every(x => b.has(x)); return a === b; }
// ---------- từ tố + phân tích ----------
function tok(s) { const T = []; let i = 0; const re = /\s+|\/\/[^\n]*|\/\*(?!@@)[\s\S]*?\*\/|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\d+\.\d+|\d+|[A-Za-z_][\w]*|==|!=|<=|>=|&&|\|\||[()[\]{},.:;?!<>+\-*/%=$]/y;
  while (i < s.length) { re.lastIndex = i; const m = re.exec(s); if (!m) throw Error('từ tố lỗi gần: ' + s.slice(i, i + 40)); i = re.lastIndex; const t = m[0]; if (/^\s|^\/\/|^\/\*/.test(t)) continue; T.push(t); } return T; }
function unq(t) { return t.slice(1, -1).replace(/\\(.)/g, (m, c) => c === 'n' ? '\n' : c); }
class P { constructor(T) { this.T = T; this.p = 0; } pk(o = 0) { return this.T[this.p + o]; } nx() { return this.T[this.p++]; } ex(t) { if (this.T[this.p] !== t) throw Error(`cần '${t}' gặp '${this.T[this.p]}' quanh: ${this.T.slice(this.p - 6, this.p + 6).join(' ')}`); this.p++; }
  expr() { return this.tern(); }
  tern() { const c = this.bin(0); if (this.pk() === '?') { this.nx(); const a = this.expr(); this.ex(':'); const b = this.expr(); return { k: 'tern', c, a, b }; } return c; }
  bin(mn) { const BP = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4, in: 4, is: 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 }; let l = this.un();
    for (;;) { const t = this.pk(), b = BP[t]; if (!b || b <= mn) return l; this.nx(); if (t === 'is') { const ty = this.nx(); l = { k: 'is', a: l, ty }; continue; } const r = this.bin(b); l = { k: 'bin', op: t, l, r }; } }
  un() { const t = this.pk(); if (t === '!') { this.nx(); return { k: 'not', a: this.un() }; } if (t === '-') { this.nx(); return { k: 'neg', a: this.un() }; } return this.post(this.prim()); }
  prim() { const t = this.nx();
    if (t === '(') { const e = this.expr(); this.ex(')'); return e; }
    if (t === '[') { const el = []; while (this.pk() !== ']') { el.push(this.expr()); if (this.pk() === ',') this.nx(); } this.ex(']'); return { k: 'list', el }; }
    if (t === '{') { const el = []; while (this.pk() !== '}') { const kk = this.expr(); this.ex(':'); el.push([kk, this.expr()]); if (this.pk() === ',') this.nx(); } this.ex('}'); return { k: 'map', el }; }
    if (t === '/') { const parts = []; this.p--; while (this.pk() === '/') { this.nx(); if (this.pk() === '$') { this.nx(); this.ex('('); parts.push({ e: this.expr() }); this.ex(')'); } else parts.push({ s: this.nx() }); } return { k: 'path', parts }; }
    if (/^['"]/.test(t)) return { k: 'lit', v: unq(t) }; if (/^\d/.test(t)) return { k: 'lit', v: Number(t) }; if (t === 'true' || t === 'false') return { k: 'lit', v: t === 'true' }; if (t === 'null') return { k: 'lit', v: null };
    return { k: 'id', n: t }; }
  post(e) { for (;;) { if (this.pk() === '.') { this.nx(); e = { k: 'mem', o: e, n: this.nx() }; } else if (this.pk() === '[') { this.nx(); const i = this.expr(); this.ex(']'); e = { k: 'idx', o: e, i }; }
      else if (this.pk() === '(') { this.nx(); const a = []; while (this.pk() !== ')') { a.push(this.expr()); if (this.pk() === ',') this.nx(); } this.ex(')'); e = { k: 'call', f: e, a }; } else return e; } }
  // khối: match / function / allow
  khoi(matchPath) { const B = { path: matchPath, fns: {}, allows: [], con: [] };
    while (this.pk() !== '}') { const t = this.nx();
      if (t === 'function') { const n = this.nx(); this.ex('('); const a = []; while (this.pk() !== ')') { a.push(this.nx()); if (this.pk() === ',') this.nx(); } this.ex(')'); this.ex('{'); const lets = [];
        while (this.pk() === 'let') { this.nx(); const v = this.nx(); this.ex('='); lets.push([v, this.expr()]); this.ex(';'); } this.ex('return'); const ret = this.expr(); if (this.pk() === ';') this.nx(); this.ex('}'); B.fns[n] = { a, lets, ret }; continue; }
      if (t === 'allow') { const pt = []; while (this.pk() !== ':') { pt.push(this.nx()); if (this.pk() === ',') this.nx(); } this.ex(':'); this.ex('if'); const dong = this.dong[this.p] || 0; const e = this.expr(); this.ex(';'); B.allows.push({ pt, e, dong }); continue; }
      if (t === 'match') { const path = this.nx(); this.ex('{'); B.con.push(this.khoi(path)); this.ex('}'); continue; }
      throw Error('câu lệnh lạ: ' + t + ' ' + this.T.slice(this.p, this.p + 8).join(' ')); }
    return B; } }
export function phanTichRules(src) {
  // tách đường dẫn match thành 1 từ tố (chứa {x}) trước khi tách từ tố
  const giu = []; src = src.replace(/\bmatch\s+(\/[^\s{]*(?:\{[^}]*\}[^\s{]*)*)\s*\{/g, (m, p) => { giu.push(p); return `match __P${giu.length - 1}__ {`; });
  src = src.replace(/^\s*rules_version\s*=\s*'2';/m, '');
  // số dòng cho từng từ tố 'if' của allow
  const dongCua = []; { const re = /\ballow\b[^:]*:\s*if\b/g; let m; while ((m = re.exec(src))) dongCua.push(src.slice(0, m.index).split('\n').length); }
  const T = tok(src).map(t => /^__P\d+__$/.test(t) ? giu[+t.slice(3, -2)] : t); const p = new P(T); p.dong = {};
  let k = 0; for (let i = 0; i < T.length; i++) if (T[i] === 'if' && T[i - 1] === ':') p.dong[i + 1] = dongCua[k++];
  p.ex('service'); p.nx(); p.nx(); p.nx(); p.ex('{'); const goc = p.khoi(''); p.ex('}'); return goc; }
// ---------- đánh giá ----------
const chuoiDuongDan = p => p.s.replace(/^\/databases\/[^/]+\/documents\//, '');
export function danhGia(goc, { db, sau = null, req, res, tran = 1e9 }) {   // db/sau: Map(đường dẫn → dữ liệu) trước / sau ghi
  let dem = 0; const cham = () => { if (++dem > tran) loi('maximum of ' + tran + ' expressions'); };
  const taiLieu = (M, p) => { const s = chuoiDuongDan(p); return M.has(s) ? { data: M.get(s), id: s.split('/').pop(), __name__: p } : null; };
  const GLOBAL = { request: req, resource: res, database: '(default)' };
  function goi(fn, args, scope) { const env = { __cha: scope }; fn.a.forEach((n, i) => env[n] = args[i]); for (const [n, e] of fn.lets) env[n] = ev(e, env); return ev(fn.ret, env); }
  function tim(env, n) { for (let e = env; e; e = e.__cha) if (Object.prototype.hasOwnProperty.call(e, n)) return e[n]; if (n in GLOBAL) return GLOBAL[n]; return loi('Property ' + n + ' is undefined'); }
  function timHam(env, n) { for (let e = env; e; e = e.__cha) if (e.__fns && e.__fns[n]) return [e.__fns[n], e]; return [null, null]; }
  function phuongThuc(o, n, a) { const k = kieu(o);
    if (k === 'map') { if (n === 'get') { if (Array.isArray(a[0])) { let v = o; for (const x of a[0]) { if (!laMap(v) || !(x in v)) return a[1]; v = v[x]; } return v; } return a[0] in o ? o[a[0]] : a[1]; }
      if (n === 'keys') return Object.keys(o); if (n === 'values') return Object.values(o); if (n === 'size') return Object.keys(o).length; if (n === 'diff') return new MDIFF(a[0], o); }
    if (k === 'mapdiff') { const A = o.a || {}, B = o.b || {}; if (n === 'affectedKeys') return new RSET([...new Set([...Object.keys(A), ...Object.keys(B)])].filter(x => !(x in A) || !(x in B) || !bang(A[x], B[x])));
      if (n === 'changedKeys') return new RSET(Object.keys(B).filter(x => x in A && !bang(A[x], B[x]))); if (n === 'addedKeys') return new RSET(Object.keys(B).filter(x => !(x in A))); if (n === 'removedKeys') return new RSET(Object.keys(A).filter(x => !(x in B))); }
    if (k === 'list') { if (n === 'size') return o.length; if (n === 'hasAny') return a[0].some(x => o.some(y => bang(x, y))); if (n === 'hasAll') return a[0].every(x => o.some(y => bang(x, y))); if (n === 'hasOnly') return o.every(x => a[0].some(y => bang(x, y)));
      if (n === 'toSet') return new RSET(o); if (n === 'removeAll') return o.filter(x => !a[0].some(y => bang(x, y))); if (n === 'concat') { if (!Array.isArray(a[0])) loi('concat: đối số không phải list'); return o.concat(a[0]); } if (n === 'join') return o.join(a[0]); }
    if (k === 'set') { if (n === 'size') return o.a.length; if (n === 'hasAny') return (Array.isArray(a[0]) ? a[0] : a[0].a).some(x => o.has(x)); if (n === 'hasAll') return (Array.isArray(a[0]) ? a[0] : a[0].a).every(x => o.has(x));
      if (n === 'hasOnly') return o.a.every(x => (Array.isArray(a[0]) ? a[0] : a[0].a).some(y => bang(x, y))); if (n === 'difference') return new RSET(o.a.filter(x => !a[0].has(x))); if (n === 'union') return new RSET([...o.a, ...a[0].a]); if (n === 'intersection') return new RSET(o.a.filter(x => a[0].has(x))); }
    if (k === 'string') { if (n === 'size') return o.length; if (n === 'matches') { if (typeof a[0] !== 'string') loi('matches: cần string'); return new RegExp('^(?:' + a[0] + ')$').test(o); } if (n === 'split') return o.split(new RegExp(a[0]));
      if (n === 'replace') return o.replace(new RegExp(a[0], 'g'), a[1]); if (n === 'lower') return o.toLowerCase(); if (n === 'upper') return o.toUpperCase(); if (n === 'trim') return o.trim(); }
    if (k === 'timestamp') { if (n === 'toMillis') return o.ms; }
    return loi(`Function not found error: Name: [${n}] trên kiểu ${k}`); }
  function ev(e, env) { cham();
    switch (e.k) {
      case 'lit': return e.v;
      case 'id': return tim(env, e.n);
      case 'list': return e.el.map(x => ev(x, env));
      case 'map': { const o = {}; for (const [kk, v] of e.el) o[ev(kk, env)] = ev(v, env); return o; }
      case 'path': return new PATH('/' + e.parts.map(x => x.s !== undefined ? x.s : String(ev(x.e, env))).join('/'));
      case 'not': { const v = ev(e.a, env); if (typeof v !== 'boolean') loi('! trên kiểu ' + kieu(v)); return !v; }
      case 'neg': { const v = ev(e.a, env); if (typeof v !== 'number') loi('- trên kiểu ' + kieu(v)); return -v; }
      case 'tern': { const c = ev(e.c, env); if (typeof c !== 'boolean') loi('điều kiện ba ngôi không phải bool'); return c ? ev(e.a, env) : ev(e.b, env); }
      case 'is': { const v = ev(e.a, env), k = kieu(v); return e.ty === 'number' ? (k === 'int' || k === 'float') : k === e.ty; }
      case 'mem': { if (e.o.k === 'id' && e.o.n === 'duration' && !timHam(env, 'duration')[0]) return { __ns: 'duration', n: e.n };
        const o = ev(e.o, env); if (o === null || o === undefined) loi('Null value error. (.' + e.n + ')');
        if (laMap(o)) { if (!(e.n in o)) loi('Property ' + e.n + ' is undefined on object.'); return o[e.n]; } return loi('. trên kiểu ' + kieu(o)); }
      case 'idx': { const o = ev(e.o, env), i = ev(e.i, env); if (Array.isArray(o)) { if (!Number.isInteger(i) || i < 0 || i >= o.length) loi('Index out of range'); return o[i]; } if (laMap(o)) { if (!(i in o)) loi('Property ' + i + ' is undefined on object.'); return o[i]; } return loi('[] trên kiểu ' + kieu(o)); }
      case 'call': { if (e.f.k === 'id') { const n = e.f.n, [fn, sc] = timHam(env, n);
          if (fn) return goi(fn, e.a.map(x => ev(x, env)), sc);
          const a = e.a.map(x => ev(x, env));
          if (n === 'get' || n === 'getAfter') { const M = n === 'get' ? db : (sau || db), d = taiLieu(M, a[0]); return d; }   // null nếu thiếu → .data trên null = lỗi
          if (n === 'exists' || n === 'existsAfter') return !!taiLieu(n === 'exists' ? db : (sau || db), a[0]);
          if (n === 'string') return typeof a[0] === 'string' ? a[0] : a[0] === null ? 'null' : String(a[0]);
          if (n === 'int') { const v = typeof a[0] === 'string' ? Number(a[0]) : a[0]; if (!Number.isFinite(v)) loi('int(): không đổi được'); return Math.trunc(v); }
          if (n === 'float') return Number(a[0]);
          return loi('Function not found error: Name: [' + n + ']'); }
        if (e.f.k === 'mem') { const o = ev(e.f.o, env), a = e.a.map(x => ev(x, env)); if (o && o.__ns === 'duration') { if (e.f.n === 'value') { const u = { w: 6048e5, d: 864e5, h: 36e5, m: 6e4, s: 1e3, ms: 1, ns: 1e-6 }[a[1]]; return new DUR(a[0] * u); } loi('duration.' + e.f.n); }
          if (o && o.__ns) loi('namespace'); return phuongThuc(o, e.f.n, a); }
        return loi('gọi không hợp lệ'); }
      case 'bin': { const op = e.op;
        if (op === '&&' || op === '||') { let l, le = null; try { l = ev(e.l, env); if (typeof l !== 'boolean') loi(op + ' trên kiểu ' + kieu(l)); } catch (x) { if (!(x instanceof LoiDanhGia) || /maximum of/.test(x.message)) throw x; le = x; }
          if (!le) { if (op === '&&' && !l) return false; if (op === '||' && l) return true; const r = ev(e.r, env); if (typeof r !== 'boolean') loi(op + ' trên kiểu ' + kieu(r)); return r; }
          const r = ev(e.r, env); if (op === '&&' && r === false) return false; if (op === '||' && r === true) return true; throw le; }
        const l = ev(e.l, env), r = ev(e.r, env), kl = kieu(l), kr = kieu(r), so = x => x === 'int' || x === 'float';
        switch (op) {
          case '==': return bang(l, r); case '!=': return !bang(l, r);
          case 'in': if (kr === 'list') return r.some(x => bang(l, x)); if (kr === 'map') return typeof l === 'string' && l in r; if (kr === 'set') return r.has(l); return loi(`in: vế phải kiểu ${kr}`);
          case '<': case '<=': case '>': case '>=': { let a, b; if (so(kl) && so(kr)) { a = l; b = r; } else if (kl === 'timestamp' && kr === 'timestamp') { a = l.ms; b = r.ms; } else if (kl === 'string' && kr === 'string') { a = l; b = r; } else loi(`So sánh ${kl} ${op} ${kr}`);
            return op === '<' ? a < b : op === '<=' ? a <= b : op === '>' ? a > b : a >= b; }
          case '+': if (so(kl) && so(kr)) return l + r; if (kl === 'string' && kr === 'string') return l + r; if (kl === 'timestamp' && kr === 'duration') return new TS(l.ms + r.ms); if (kl === 'duration' && kr === 'timestamp') return new TS(l.ms + r.ms); if (kl === 'duration' && kr === 'duration') return new DUR(l.ms + r.ms);
            return loi(`Unsupported operation error. Received: ${kl} + ${kr}. Expected: int + int, float + float, string + string, duration + duration, duration + timestamp, timestamp + duration.`);
          case '-': if (so(kl) && so(kr)) return l - r; if (kl === 'timestamp' && kr === 'duration') return new TS(l.ms - r.ms); if (kl === 'timestamp' && kr === 'timestamp') return new DUR(l.ms - r.ms); return loi(`Unsupported operation error. Received: ${kl} - ${kr}.`);
          case '*': if (so(kl) && so(kr)) return l * r; return loi(`Unsupported operation error. Received: ${kl} * ${kr}.`);
          case '/': if (so(kl) && so(kr)) { if (r === 0) loi('chia 0'); return Number.isInteger(l) && Number.isInteger(r) ? Math.trunc(l / r) : l / r; } return loi(`${kl} / ${kr}`);
          case '%': if (Number.isInteger(l) && Number.isInteger(r)) return l % r; return loi(`${kl} % ${kr}`); }
        return loi('toán tử ' + op); } }
    return loi('nút ' + e.k); }
  return { ev, goi, dem: () => dem, datDem: v => { dem = v; } };
}
/** Các (khối match, allow) khớp đường dẫn tài liệu (không gồm /databases/...). Trả [{ allow, env(fns + biến đường dẫn) }]. */
export function khop(goc, duongDan) { const seg = duongDan.split('/'), out = [];
  function di(B, i, env) { const env2 = { __cha: env, __fns: B.fns };
    for (const a of B.allows) if (i === seg.length) out.push({ a, env: env2 });
    for (const C of B.con) { const ps = C.path.split('/').filter(Boolean); if (C.path.startsWith('/databases/')) { di(C, i, { ...env2, database: '(default)', __cha: env2 }); continue; }
      if (i + ps.length > seg.length) continue; const e3 = { __cha: env2 }; let ok = true; ps.forEach((x, j) => { const m = x.match(/^\{(\w+)\}$/); if (m) e3[m[1]] = seg[i + j]; else if (x !== seg[i + j]) ok = false; }); if (ok) di(C, i + ps.length, e3); } }
  di(goc, 0, null); return out; }
const PT = { get: ['get', 'read'], list: ['list', 'read'], create: ['create', 'write'], update: ['update', 'write'], delete: ['delete', 'write'] };
/** Quyết định một yêu cầu: { choPhep, ketQua:[{dong, kq:true|false|'loi', loi, bieuThuc}], bieuThuc } – giống thông điệp Emulator ("false for 'create' @ L…"). */
export function quyetDinh(goc, { db, sau, phuongThuc, duongDan, req, res, tran = 1000 }) { const Khop = khop(goc, duongDan).filter(x => x.a.pt.some(p => PT[phuongThuc].includes(p))), kq = []; let tong = 0, choPhep = false;
  const E = danhGia(goc, { db, sau, req, res, tran: 1e9 });
  for (const { a, env } of Khop) { E.datDem(0); let v, l = null; try { v = E.ev(a.e, env); if (typeof v !== 'boolean') { l = 'không phải bool'; v = 'loi'; } } catch (x) { if (!(x instanceof LoiDanhGia)) throw x; v = 'loi'; l = x.message; }
    const n = E.dem(); tong += n; kq.push({ dong: a.dong, kq: v, loi: l, bieuThuc: n }); if (v === true) { choPhep = true; break; } }
  return { choPhep: choPhep && tong <= tran, vuotTran: tong > tran, ketQua: kq, bieuThuc: tong }; }
