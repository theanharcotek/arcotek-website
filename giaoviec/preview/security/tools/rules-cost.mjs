// GĐ 2.3.5.3 – ƯỚC TÍNH TĨNH chi phí biểu thức của Firestore Rules (trần 1.000 biểu thức / yêu cầu). KHÔNG thay Emulator.
// Mô hình THẬN TRỌNG (xấu nhất, khớp hiện tượng QA 2.3.5.2: chỉ ca BỊ TỪ CHỐI vượt trần):
//   · đối số hàm người dùng đánh giá THEO TÊN (mỗi lần tham chiếu tham số = đánh giá lại biểu thức đối số)
//   · && / || tính CẢ HAI vế (ca bị từ chối phải đi hết các vế) · a ? b : c = a + max(b, c) · hằng / trường = 1 nút
//   · tổng theo yêu cầu = tổng mọi quy tắc allow cùng phương thức khớp đường dẫn (Firestore đánh giá hết khi bị từ chối)
// node tools/rules-cost.mjs [tệp rules] [--so-sanh tệp-cũ] [--json ra.json] [--tran 1000]
import { readFileSync, writeFileSync } from 'node:fs';
const A = process.argv.slice(2), opt = k => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : null; };
const TEP = A[0] && !A[0].startsWith('--') ? A[0] : new URL('../firestore.rules', import.meta.url).pathname, CU = opt('--so-sanh'), TRAN = +(opt('--tran') || 1000);
function tok(s) { const T = []; let i = 0; const re = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'])*'|"(?:\\.|[^"])*"|\d+(?:\.\d+)?|[A-Za-z_$][\w$]*|==|!=|<=|>=|&&|\|\||[()[\]{},.:;?!<>+\-*/%=]/y;
  while (i < s.length) { re.lastIndex = i; const m = re.exec(s); if (!m) throw Error('token lỗi tại ' + s.slice(i, i + 30)); i = re.lastIndex; const t = m[0]; if (/^\s|^\/\/|^\/\*/.test(t)) continue; T.push(t); } return T; }
// biểu thức đường dẫn /databases/$(database)/documents/x/$(y) → nút 'path' với các phần nội suy
function parseExpr(T) { let p = 0; const pk = () => T[p], nx = () => T[p++], ex = t => { if (T[p] !== t) throw Error(`cần '${t}' gặp '${T[p]}' (${T.slice(p - 5, p + 5).join(' ')})`); p++; };
  const BP = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4, in: 4, is: 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };
  function prim() { const t = nx();
    if (t === '(') { const e = expr(0); ex(')'); return e; }
    if (t === '!' || t === '-') return { k: 'un', a: postfix(prim()) };
    if (t === '[') { const el = []; while (pk() !== ']') { el.push(expr(0)); if (pk() === ',') nx(); } ex(']'); return { k: 'list', el }; }
    if (t === '{') { const el = []; while (pk() !== '}') { el.push(expr(0)); ex(':'); el.push(expr(0)); if (pk() === ',') nx(); } ex('}'); return { k: 'map', el }; }
    if (t === '/') { const parts = []; p--; while (pk() === '/') { nx(); if (pk() === '$') { nx(); ex('('); parts.push(expr(0)); ex(')'); } else nx(); } return { k: 'path', parts }; }
    if (/^['"\d]/.test(t) || t === 'true' || t === 'false' || t === 'null') return { k: 'lit' };
    return { k: 'id', n: t }; }
  function postfix(e) { for (;;) { if (pk() === '.') { nx(); const n = nx(); e = { k: 'mem', o: e, n }; } else if (pk() === '[') { nx(); const i = expr(0); ex(']'); e = { k: 'idx', o: e, i }; }
      else if (pk() === '(') { nx(); const a = []; while (pk() !== ')') { a.push(expr(0)); if (pk() === ',') nx(); } ex(')'); e = { k: 'call', f: e, a }; } else return e; } }
  function expr(mn) { let l = postfix(prim());
    for (;;) { const t = pk(); if (t === '?' && mn === 0) { nx(); const a = expr(0); ex(':'); const b = expr(0); l = { k: 'tern', c: l, a, b }; continue; }
      const b = BP[t]; if (!b || b <= mn - 1 || b < mn) return l; nx(); const r = expr(b + 1); l = { k: 'bin', op: t, l, r }; } }
  const e = expr(0); return { e, p }; }
function doc(src) { const F = {}, R = []; const L = src.split('\n');
  // hàm: function ten(a, b) { [let x = ...;]* return ...; }
  const reF = /function\s+(\w+)\s*\(([^)]*)\)\s*\{/g; let m;
  while ((m = reF.exec(src))) { let i = reF.lastIndex, d = 1; for (; i < src.length && d; i++) { if (src[i] === '{') d++; else if (src[i] === '}') d--; }
    const body = src.slice(reF.lastIndex, i - 1).replace(/\/\/[^\n]*/g, ""), lets = [], stm = body.split(/;\s*(?=let\b|return\b)/);
    let ret = null; for (const s of stm) { const t = s.trim().replace(/;\s*$/, ''); if (t.startsWith('let ')) { const [, n, e] = t.match(/^let\s+(\w+)\s*=\s*([\s\S]*)$/); lets.push([n, parseExpr(tok(e)).e]); } else if (t.startsWith('return')) ret = parseExpr(tok(t.slice(6))).e; }
    F[m[1]] = { a: m[2].split(',').map(x => x.trim()).filter(Boolean), lets, ret }; }
  // quy tắc allow: dòng + khối match chứa
  const stack = []; let depth = 0;
  for (let n = 0; n < L.length; n++) { const l = L[n].replace(/\/\/.*$/, '');
    const mm = l.match(/match\s+(\S+)\s*\{/); if (mm) stack.push({ path: mm[1], d: depth });
    const am = l.match(/allow\s+([\w, ]+?)\s*:\s*if\s+/); if (am) { let txt = l.slice(l.indexOf(am[0]) + am[0].length), k = n; while (!/;\s*$/.test(txt.replace(/\/\/.*$/, '').trimEnd()) && k < L.length - 1) { k++; txt += ' ' + L[k].replace(/\/\/.*$/, ''); }
      txt = txt.replace(/;\s*$/, '').replace(/;[^;]*$/, m2 => m2.includes('allow') ? '' : m2); R.push({ dong: n + 1, pt: am[1].split(',').map(x => x.trim()), khop: stack.map(x => x.path).join(''), e: parseExpr(tok(txt.replace(/;\s*$/, ''))).e }); }
    for (const c of l.replace(/match\s+\S+/, '').replace(/'[^']*'/g, "''")) { if (c === '{') depth++; else if (c === '}') { depth--; while (stack.length && stack[stack.length - 1].d >= depth) stack.pop(); } } }
  return { F, R }; }
function cost(F) { const memo = new Map();
  const c = (e, env, sau = 0) => { if (sau > 60) return 0;
    switch (e.k) {
      case 'lit': return 1;
      case 'id': { const b = env && env[e.n]; if (b) return b.tinh ? b.gia : c(b.e, b.env, sau + 1); return 1; }
      case 'mem': return 1 + c(e.o, env, sau);
      case 'idx': return 1 + c(e.o, env, sau) + c(e.i, env, sau);
      case 'un': return 1 + c(e.a, env, sau);
      case 'list': case 'map': return 1 + e.el.reduce((s, x) => s + c(x, env, sau), 0);
      case 'path': return 1 + e.parts.reduce((s, x) => s + c(x, env, sau), 0);
      case 'tern': return c(e.c, env, sau) + Math.max(c(e.a, env, sau), c(e.b, env, sau));
      case 'bin': return 1 + c(e.l, env, sau) + c(e.r, env, sau);
      case 'call': { if (e.f.k === 'id' && F[e.f.n]) { const f = F[e.f.n], env2 = {}; f.a.forEach((n, i) => env2[n] = { e: e.a[i] || { k: 'lit' }, env });
          let s = 1; for (const [n, x] of f.lets) { const g = c(x, env2, sau + 1); s += g; env2[n] = { tinh: true, gia: 1 }; } return s + c(f.ret, env2, sau + 1); }
        return 1 + (e.f.k === 'mem' ? c(e.f.o, env, sau) : 0) + e.a.reduce((s, x) => s + c(x, env, sau), 0); } }
    return 1; };
  return e => c(e, null); }
function phanTich(tep) { const { F, R } = doc(readFileSync(tep, 'utf8')), C = cost(F); const rs = R.map(r => ({ ...r, gia: C(r.e) }));
  const nhom = {}; for (const r of rs) for (const pt0 of r.pt) { const pts = pt0 === 'write' ? ['create', 'update', 'delete'] : pt0 === 'read' ? ['get', 'list'] : [pt0];
      for (const pt of pts) { const k = r.khop + ' ' + pt; (nhom[k] ||= { khop: r.khop, pt, gia: 0, dong: [] }); nhom[k].gia += r.gia; nhom[k].dong.push(r.dong); } }
  return { rs, nhom: Object.values(nhom).sort((a, b) => b.gia - a.gia) }; }
const moi = phanTich(TEP), cu = CU ? phanTich(CU) : null;
const tim = (X, khop, pt) => X && X.nhom.find(x => x.khop === khop && x.pt === pt);
console.log(`ƯỚC TÍNH TĨNH (gọi theo tên, xấu nhất) – ${TEP.split('/').pop()}${CU ? ' so với ' + CU.split('/').slice(-2).join('/') : ''} · trần ${TRAN}`);
console.log('Yêu cầu (khớp + phương thức)'.padEnd(58) + (CU ? 'CŨ'.padStart(8) : '') + 'MỚI'.padStart(8) + '  dòng');
for (const x of moi.nhom.slice(0, 25)) { const o = tim(cu, x.khop, x.pt); console.log((x.khop + ' ' + x.pt).slice(0, 57).padEnd(58) + (CU ? String(o ? o.gia : '-').padStart(8) : '') + String(x.gia).padStart(8) + '  ' + x.dong.join(',') + (x.gia > TRAN * 0.5 ? '  ⚠ >50% trần' : '')); }
const vuot = moi.nhom.filter(x => x.gia > TRAN), canh = moi.nhom.filter(x => x.gia > TRAN * 0.5);
console.log(`TỔNG: ${moi.nhom.length} cặp (đường dẫn, phương thức) · max ${moi.nhom[0].gia}${cu ? ' (cũ ' + cu.nhom[0].gia + ')' : ''} · > trần: ${vuot.length} · > 50% trần: ${canh.length}`);
const dq = opt('--dong'); if (dq) for (const n of dq.split(',').map(Number)) { const a = moi.rs.find(r => r.dong === n); const b = cu && cu.rs.find(r => r.dong === n); console.log(`  dòng ${n}: mới ${a ? a.gia : '-'}${b ? ' · cũ (cùng số dòng) ' + b.gia : ''}`); }
const j = opt('--json'); if (j) writeFileSync(j, JSON.stringify({ tep: TEP, tran: TRAN, moi: moi.nhom, cu: cu && cu.nhom }, null, 1));
// Mã thoát: mô hình xấu nhất KHÔNG dự đoán được trần thật (QA 2.3.5.2: project_costs/entries create cũ = 5558 theo mô hình nhưng KHÔNG chạm trần; tasks create/get cũ 1977/2756 CÓ chạm).
// → 1 khi: có cặp (đường dẫn, phương thức) TĂNG so với bản cũ, hoặc 2 điểm nóng QA ghi nhận (tasks create, tasks get) giảm < 50%. Cặp > trần theo mô hình: CẢNH BÁO, cần Emulator xác nhận.
let ma = 0; if (cu) { const tang = moi.nhom.filter(x => { const o = tim(cu, x.khop, x.pt); return o && x.gia > o.gia; }); if (tang.length) { ma = 1; console.log('TĂNG so với bản cũ: ' + tang.map(x => x.khop + ' ' + x.pt).join('; ')); }
  for (const pt of ['create', 'get']) { const k = '/databases/{database}/documents/tasks/{tid}', a = tim(moi, k, pt), b = tim(cu, k, pt); if (a && b) { const giam = 1 - a.gia / b.gia; console.log(`Điểm nóng QA tasks ${pt}: ${b.gia} → ${a.gia} (giảm ${Math.round(giam * 100)}%)`); if (giam < 0.5) ma = 1; } } }
if (vuot.length) console.log('CẢNH BÁO (mô hình xấu nhất, cần Emulator xác nhận): ' + vuot.map(x => `${x.khop.replace('/databases/{database}/documents', '')} ${x.pt} ${x.gia}`).join('; '));
process.exit(ma);
