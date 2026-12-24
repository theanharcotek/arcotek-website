// Sinh apps-script/PermModel.gs từ perm-model.js (một nguồn quyền cho cả Apps Script thử nghiệm)
// GĐ 2.3.2: chạy được cả trong kho mã (../../staging/apps-script/PermModel.gs) lẫn gói độc lập giải nén ở thư mục sạch
// (bản kèm theo: staging-apps-script/PermModel.gs). Có thể chỉ định PERMMODEL_GS=<đường dẫn>. Kiểm MỌI bản tìm thấy.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), src = readFileSync(join(here, '..', 'model', 'perm-model.js'), 'utf8');
const body = src.replace(/export const /g, 'const ').replace(/export function /g, 'function ');
const out = '// SINH TỰ ĐỘNG từ perm-model.js bằng security/tools/gen-gs.mjs – không sửa tay\nvar PermModel = (function () {\n' + body + '\nreturn { CAPDEF: CAPDEF, PROFILE_CAPS: PROFILE_CAPS, capValue: capValue, capCheck: capCheck, RESTRICTED_CAPS: RESTRICTED_CAPS };\n})();\n';
const cands = process.env.PERMMODEL_GS ? [resolve(process.env.PERMMODEL_GS)] : [join(here, '..', '..', 'staging', 'apps-script', 'PermModel.gs'), join(here, '..', 'staging-apps-script', 'PermModel.gs')];
const found = cands.filter(p => existsSync(dirname(p)));
if (!found.length) { console.error('KHÔNG TÌM THẤY thư mục chứa PermModel.gs. Đã tìm:\n  ' + cands.join('\n  ') + '\nĐặt PERMMODEL_GS=<đường dẫn> nếu để ở nơi khác.'); process.exit(2); }
if (process.argv.includes('--check')) {
  let bad = 0; for (const p of found) { if (!existsSync(p)) { console.error('Thiếu ' + p); bad++; continue; } if (readFileSync(p, 'utf8').replace(/\r\n/g, '\n') !== out) { console.error('PermModel.gs CHƯA khớp perm-model.js: ' + p); bad++; } else console.log('PermModel.gs khớp perm-model.js: ' + p); }
  process.exit(bad ? 1 : 0);
} else { for (const p of found) { writeFileSync(p, out); console.log('Đã sinh ' + p); } }
