// GĐ 2.3.5.3 – CHỨNG MINH TƯƠNG ĐƯƠNG LOGIC giữa Rules 2.3.5.2 (baseline/rules-2352/*) và Rules tối ưu trần 1.000 biểu thức (firestore.rules*):
//   (1) CẤU TRÚC: bỏ đối số mặc định cap*('khóa', <mặc định>) và thay scopesFor → scopeOk trên bản mới ⇒ phải TRÙNG KHÍT bản cũ (ngoài 4 hàm cap*/capv + chú thích)
//   (2) MẶC ĐỊNH: với MỌI khóa xuất hiện × MỌI hồ sơ, biểu thức mặc định sinh ra = defaultsFor(hồ sơ)[khóa] của bản cũ (hoặc '')
//   (3) PHẠM VI: v in scopesFor(p) ≡ scopeOk(v, p) trên toàn bộ giá trị v × (thành viên, PM, chỉ huy) – vét cạn
// Thoát 0 = tương đương; 1 = khác (in chi tiết). Chạy: node tools/rules-tuong-duong.mjs [--json tệp]
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('..', import.meta.url), doc = f => readFileSync(new URL(f, here), 'utf8');
const BIEN = ['', '.chotso', '.maint', '.q1r'], loi = [], kq = {};
// --dot-bien N: tự kiểm bộ so (đối chứng âm) – 1: nới mặc định form.viewAll cho 'tk'; 2: bỏ một điều kiện thành viên; 3: đổi 'assigned' thành 'all' trong scopesFor
const DB = +(process.argv[process.argv.indexOf('--dot-bien') + 1] || 0) * (process.argv.includes('--dot-bien') ? 1 : 0);
const DOT_BIEN = s => DB === 1 ? s.replace("cap('form.viewAll', (prof() in ['bgd'] ? true", "cap('form.viewAll', (prof() in ['bgd', 'tk'] ? true")
  : DB === 2 ? s.replace("&& request.auth.uid in request.resource.data.memberUids && active()", "&& active()") : DB === 3 ? s.replace("(isMember(p) ? ['assigned'] : [])", "['assigned']") : s;
// tách đối số mặc định (ngoặc cân bằng) sau cap*('khóa',
function boMacDinh(s) { let out = '', i = 0; const re = /\b(capP|capR|cap|capv)\('([\w.]+)', /g; let m;
  while ((m = re.exec(s))) { out += s.slice(i, m.index) + m[1] + "('" + m[2] + "'"; let j = re.lastIndex, d = 0;
    if (s[j] === "'") { j = s.indexOf("'", j + 1) + 1; } else { for (; j < s.length; j++) { if (s[j] === '(') d++; else if (s[j] === ')') { d--; if (d === 0) { j++; break; } } } }
    const sau = s.slice(j); if (sau.startsWith(', ')) { i = j + 2; out += ', '; } else i = j; re.lastIndex = i; }
  return out + s.slice(i); }
const macDinhCua = s => { const M = new Map(), re = /\b(?:capP|capR|cap|capv)\('([\w.]+)', (''|\(prof\(\) in [^;]*?: ''\))/g; let m; while ((m = re.exec(s))) M.set(m[1], m[2]); return M; };
const bangCu = s => { const m = s.match(/function defaultsFor\(p\) \{ return ([\s\S]*?)\{\}; \}/); const T = {}; for (const x of m[1].matchAll(/p == '(\w+)' \? (\{[^}]*\}) :/g)) T[x[1]] = Function('return ' + x[2])(); return T; };
const evalMacDinh = (e, p) => e === "''" ? '' : Function('prof', 'return ' + e.replace(/prof\(\) in (\[[^\]]*\])/g, '$1.includes(prof())'))(() => p);
const CHUAN_HAM = ["function capv(k, d) { return me().get('grants', {}).get(k, d); }", "function cap(k, d) { return active() && capv(k, d) in [true, 'all']; }",
  "function capP(k, d, pid) { return active() && projExists(pid) && capv(k, d) in scopesFor(proj(pid)); }", "function capR(k, d) { return active() && capv(k, d) in scopesFor(resource.data); }",
  "function scopesFor(p) { return [true, 'all'] + (isMember(p) ? ['assigned'] : []) + (isPmOf(p) ? ['pm'] : []) + (isSiteOf(p) ? ['site'] : []); }"];
const CHUAN = s => s.split('\n').filter(l => !/^\s*\/\//.test(l)).map(l => l.replace(/\s+\/\/.*$/, '').trim()).filter(Boolean)
  .filter(l => !/^function (capv|cap|capP|capR|scopesFor)\(/.test(l)).join('\n')
  .replace(/capv\(k\), proj\(pid\)/g, '').replace(/ in scopesFor\(([^)]*\)?)\)/g, ' in scopesFor($1)');
for (const b of BIEN) { const cu = doc('baseline/rules-2352/firestore.rules' + b), moi = DOT_BIEN(doc('firestore.rules' + b)), r = { cauTruc: null, macDinh: 0, khoa: 0 };
  // (1) cấu trúc
  const a = CHUAN(cu).split('\n'), c = CHUAN(boMacDinh(moi)).split('\n'); const khac = [];
  for (let i = 0; i < Math.max(a.length, c.length); i++) if (a[i] !== c[i]) { khac.push({ dong: i, cu: (a[i] || '').slice(0, 160), moi: (c[i] || '').slice(0, 160) }); if (khac.length > 5) break; }
  r.cauTruc = khac.length ? 'KHÁC' : 'TRÙNG'; if (khac.length) loi.push({ bien: 'firestore.rules' + b, loai: 'cau-truc', khac });
  // (1b) 5 hàm đã đổi phải đúng NGUYÊN VĂN dạng đã chứng minh (mô hình vét cạn ở (3) chỉ đúng khi văn bản Rules khớp)
  for (const f of CHUAN_HAM) if (!moi.includes(f)) loi.push({ bien: 'firestore.rules' + b, loai: 'ham-da-doi', can: f });
  // (2) mặc định từng khóa × hồ sơ
  const T = bangCu(cu), D = macDinhCua(moi); r.khoa = D.size;
  for (const [k, e] of D) for (const p of Object.keys(T)) { const vCu = T[p][k] === undefined ? '' : T[p][k], vMoi = evalMacDinh(e, p); r.macDinh++; if (vCu !== vMoi) loi.push({ bien: 'firestore.rules' + b, loai: 'mac-dinh', khoa: k, hoSo: p, cu: vCu, moi: vMoi }); }
  // hồ sơ KHÔNG có trong bảng (vd 'tc' mặc định khi thiếu profile, hồ sơ lạ) → cũ: {} → '' ; mới: phải ''
  for (const [k, e] of D) if (evalMacDinh(e, 'ho-so-la') !== '') loi.push({ bien: b, loai: 'ho-so-la', khoa: k });
  kq['firestore.rules' + b] = r; }
// (3) phạm vi vét cạn
const scopeOk = (v, m, pm, s) => v === true || v === 'all' || (v === 'assigned' && m) || (v === 'pm' && pm) || (v === 'site' && s);
const scopesFor = (m, pm, s) => [true, 'all', ...(m ? ['assigned'] : []), ...(pm ? ['pm'] : []), ...(s ? ['site'] : [])];
let nPV = 0; for (const v of [true, false, 'all', 'assigned', 'pm', 'site', 'own', '', 'x', 1, null]) for (const m of [0, 1]) for (const pm of [0, 1]) for (const s of [0, 1]) { nPV++; if (!!scopeOk(v, m, pm, s) !== scopesFor(m, pm, s).includes(v)) loi.push({ loai: 'pham-vi', v, m, pm, s }); }
// isSiteOf ⊇ isPmOf trong Rules (pm ∈ [pm, lead]) – ca pm=1,s=0 không xảy ra nhưng vẫn được vét cạn
for (const [f, r] of Object.entries(kq)) console.log(`${f}: cấu trúc ${r.cauTruc} · ${r.khoa} khóa quyền × ${Object.keys(bangCu(doc('baseline/rules-2352/' + f))).length} hồ sơ = ${r.macDinh} phép so mặc định`);
console.log(`Phạm vi: ${nPV} tổ hợp (v × thành viên × PM × chỉ huy)`); console.log(loi.length ? 'KHÁC: ' + JSON.stringify(loi.slice(0, 8), null, 1) : 'TỔNG: TƯƠNG ĐƯƠNG LOGIC (4 biến thể) – không nới quyền');
const j = process.argv.indexOf('--json'); if (j > 0) writeFileSync(process.argv[j + 1], JSON.stringify({ kq, nPhamVi: nPV, loi }, null, 1));
process.exit(loi.length ? 1 : 0);
