// Hỗ trợ GHÉP Rules đang chạy (bản sao chép từ Console, chỉ đọc) với mẫu 2.3.1 – KHÔNG tự xuất bản lên Firebase.
//   node tools/merge-running-rules.mjs rules-dang-chay.txt  → in báo cáo + ghi firestore.rules.tpl.merged
// - Liệt kê các khối match/{...} có trong bản đang chạy mà mẫu CHƯA có → chép NGUYÊN VĂN vào khu [ĐỐI CHIẾU VỚI BẢN ĐANG CHẠY].
// - Hàm trùng tên với mẫu → đổi tên bản cũ thành <tên>_old (không ghi đè mù), báo lại để người duyệt xem.
// - Khối có trong cả hai → GIỮ bản 2.3.1, ghi vào báo cáo để đối chiếu tay. Hàm cũ isMgr/isAdmin/isKho → cảnh báo phải chuyển sang cap().
import { readFileSync, writeFileSync } from 'node:fs';
const run = readFileSync(process.argv[2], 'utf8'), tpl = readFileSync('firestore.rules.tpl', 'utf8');
// Phân tích khối match lồng nhau, giữ ĐƯỜNG DẪN ĐẦY ĐỦ (cha + con) để không chép khối con ra sai cấp
function parse(src, start = 0, end = src.length, parent = '') { const out = []; const re = /match\s+(\/(?:[^\s{]|\{[^}]*\})+)\s*\{/g; re.lastIndex = start; let m;
  while ((m = re.exec(src)) && m.index < end) { let d = 0, i = re.lastIndex - 1; for (; i < end; i++) { if (src[i] === '{') d++; else if (src[i] === '}' && --d === 0) break; }
    const full = parent + m[1], node = { path: full, own: m[1], text: src.slice(m.index, i + 1), kids: parse(src, re.lastIndex, i, full) }; out.push(node); re.lastIndex = i + 1; }
  return out; }
const flat = ns => ns.flatMap(n => [n, ...flat(n.kids)]);
const docsOf = src => { const r = parse(src); const root = r.find(n => n.own === '/databases/{database}/documents'); return root ? root.kids : r; };
function blocks(src) { return docsOf(src); }
const norm = p => p.replace(/\{[^}]+\}/g, '{*}');
const fnNames = src => [...src.matchAll(/function\s+([A-Za-z0-9_]+)\s*\(/g)].map(x => x[1]);
const tplPaths = new Set(flat(blocks(tpl)).map(b => norm(b.path))), tplFns = new Set(fnNames(tpl));
const top = blocks(run);
const add = [], same = [], warn = [];
const manual = [];
for (const b of top) { if (!tplPaths.has(norm(b.path))) { add.push(b); continue; } same.push(b.path);
  for (const k of flat(b.kids)) if (!tplPaths.has(norm(k.path))) manual.push(k.path); }   // khối con mới nằm trong khối mẫu đã có → đối chiếu TAY
let extra = add.map(b => b.text).join('\n'); const clash = fnNames(run).filter(f => tplFns.has(f));
for (const f of new Set(clash)) extra = extra.replace(new RegExp('\\b' + f + '\\s*\\(', 'g'), f + '_old(');
const oldFns = [...run.matchAll(/function\s+([A-Za-z0-9_]+)\s*\([^)]*\)\s*\{[^}]*\}/g)].filter(m => extra.includes(m[1] + '_old(') || extra.includes(m[1] + '(')).map(m => m[0].replace(new RegExp('function\\s+' + m[1]), 'function ' + (clash.includes(m[1]) ? m[1] + '_old' : m[1])));
for (const k of ['isMgr', 'isAdmin', 'isKho', 'role']) if (extra.includes(k)) warn.push(`Khối chép sang còn dùng "${k}" – phải chuyển sang cap()/capP() trước khi dùng`);
const merged = tpl.replace(/(\s*\/\/ \[ĐỐI CHIẾU VỚI BẢN ĐANG CHẠY\][^\n]*)/, `$1\n    // ---- CHÉP NGUYÊN VĂN TỪ BẢN ĐANG CHẠY (${new Date().toISOString().slice(0, 10)}) ----\n    ${oldFns.join('\n    ')}\n    ${extra.split('\n').join('\n    ')}\n`);
writeFileSync('firestore.rules.tpl.merged', merged);
console.log('Khối giữ bản 2.3.1 (đối chiếu tay):', same.join(', ') || '—');
console.log('Khối chép nguyên văn từ bản đang chạy:', add.map(b => b.path).join(', ') || '—');
console.log('Khối CON chỉ có ở bản đang chạy, nằm trong khối mẫu đã có – PHẢI chép tay vào đúng chỗ:', manual.join(', ') || '—');
console.log('Hàm trùng tên → đổi thành _old:', [...new Set(clash)].join(', ') || '—');
warn.forEach(w => console.log('CẢNH BÁO:', w));
console.log('Đã ghi firestore.rules.tpl.merged. Bước tiếp: xem lại → đổi tên thành firestore.rules.tpl → npm run gen → npm test (Emulator).');
