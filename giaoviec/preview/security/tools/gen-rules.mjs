// Sinh firestore.rules từ mô hình quyền duy nhất (model/perm-model.js = bản sao của giaoviec/perm-model.js)
//   node tools/gen-rules.mjs            → ghi firestore.rules
//   node tools/gen-rules.mjs --check    → báo lỗi nếu firestore.rules chưa khớp mô hình
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..');
const M = await import('../model/perm-model.js');
const lit = v => v === true ? 'true' : typeof v === 'string' ? `'${v}'` : Array.isArray(v) ? `[${v.map(lit).join(', ')}]` : `{${Object.entries(v).map(([k, x]) => `'${k}': ${lit(x)}`).join(', ')}}`;
const caps = Object.fromEntries(Object.entries(M.PROFILE_CAPS).map(([p, c]) => [p, Object.fromEntries(Object.entries(c).filter(([, v]) => v))]));
const finProfiles = Object.keys(M.PROFILES).filter(M.isFinProfile);
const out = readFileSync(join(root, 'firestore.rules.tpl'), 'utf8')
  .replace('/*@@PROFILES@@*/', lit(Object.keys(caps)))
  .replace('/*@@DEFAULTS@@*/', Object.entries(caps).map(([p, data]) => "p == " + lit(p) + " ? " + lit(data) + " : ").join("\n      ") + "{}")
  .replace('/*@@FINCAPS@@*/', lit(M.FIN_CAPS)).replace('/*@@FINPROFILES@@*/', lit(finProfiles));
const target = join(root, 'firestore.rules');
if (process.argv.includes('--check')) { const cur = existsSync(target) ? readFileSync(target, 'utf8') : ''; if (cur !== out) { console.error('firestore.rules CHƯA khớp perm-model.js – chạy: node tools/gen-rules.mjs'); process.exit(1); } console.log('firestore.rules khớp perm-model.js'); }
else { writeFileSync(target, out); console.log('Đã sinh firestore.rules từ perm-model.js (' + Object.keys(caps).length + ' hồ sơ, ' + M.CAPDEF.length + ' quyền)'); }
