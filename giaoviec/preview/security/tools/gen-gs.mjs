// Sinh apps-script/PermModel.gs từ perm-model.js (một nguồn quyền cho cả Apps Script thử nghiệm)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), src = readFileSync(join(here, '..', 'model', 'perm-model.js'), 'utf8');
const body = src.replace(/export const /g, 'const ').replace(/export function /g, 'function ');
const out = '// SINH TỰ ĐỘNG từ perm-model.js bằng security/tools/gen-gs.mjs – không sửa tay\nvar PermModel = (function () {\n' + body + '\nreturn { CAPDEF: CAPDEF, PROFILE_CAPS: PROFILE_CAPS, capValue: capValue, capCheck: capCheck, RESTRICTED_CAPS: RESTRICTED_CAPS };\n})();\n';
const target = join(here, '..', '..', 'staging', 'apps-script', 'PermModel.gs');
if (process.argv.includes('--check')) { const cur = readFileSync(target, 'utf8'); if (cur !== out) { console.error('PermModel.gs CHƯA khớp perm-model.js'); process.exit(1); } console.log('PermModel.gs khớp perm-model.js'); }
else { writeFileSync(target, out); console.log('Đã sinh PermModel.gs'); }
