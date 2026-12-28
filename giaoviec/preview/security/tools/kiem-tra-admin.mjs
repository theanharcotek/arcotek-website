// Kiểm tra tĩnh (GĐ 2.3.4): withSecurityRulesDisabled() trả về Promise<void>, KHÔNG trả kết quả callback.
// Lỗi GĐ 2.3.3 (17 ca chốt sổ, diễn tập, M4 trình duyệt) do dùng giá trị trả về. Script này chặn tái phát:
// báo lỗi nếu giá trị trả về của withSecurityRulesDisabled bị gán, return, hoặc truy cập thuộc tính.
// Dùng: node tools/kiem-tra-admin.mjs [thư-mục ...]   (mặc định: security + staging/scripts). Thoát 1 nếu có vi phạm.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const roots = process.argv.slice(2).length ? process.argv.slice(2) : [resolve(here, '..'), resolve(here, '..', '..', 'staging', 'scripts')];
const files = [];
const walk = d => { let es; try { es = readdirSync(d); } catch { return; }
  for (const n of es) { if (n === 'node_modules' || n.startsWith('.')) continue; const p = join(d, n); const s = statSync(p);
    if (s.isDirectory()) walk(p); else if (/\.(mjs|js|html)$/.test(n)) files.push(p); } };
roots.forEach(walk);
const BAD = [
  /(?:=|return|\?|:|\(|,)\s*\(?\s*await\s+[\w.]+\.withSecurityRulesDisabled\s*\(/,   // gán / return / truyền giá trị
  /\(\s*await\s+[\w.]+\.withSecurityRulesDisabled\s*\([\s\S]*?\)\s*\)\s*\./,          // (await ...).thuộcTính
  /=>\s*[\w.]+\.withSecurityRulesDisabled\s*\(\s*async\s+\w+\s*=>\s*\w+\s*\(/          // f => env.wSRD(c => f(...)) dùng kết quả
];
const vi = [];
for (const f of files) {
  if (f.endsWith('kiem-tra-admin.mjs')) continue;
  readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
    if (!l.includes('withSecurityRulesDisabled') || /^\s*\/\//.test(l)) return;
    if (/^\s*await\s+[\w.]+\.withSecurityRulesDisabled/.test(l) || /;\s*await\s+[\w.]+\.withSecurityRulesDisabled/.test(l) && !BAD[0].test(l.replace(/^.*?;\s*await/, 'await'))) return;
    if (BAD.some(r => r.test(l))) vi.push(`${f}:${i + 1}: ${l.trim().slice(0, 140)}`);
  });
}
console.log(`Đã quét ${files.length} tệp.`);
if (vi.length) { console.log('VI PHẠM – dùng giá trị trả về của withSecurityRulesDisabled (luôn undefined):'); vi.forEach(v => console.log('  ' + v)); process.exit(1); }
console.log('Không có chỗ nào dùng giá trị trả về của withSecurityRulesDisabled.');
