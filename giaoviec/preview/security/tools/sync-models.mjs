// Đồng bộ / kiểm tra bản sao mô hình dùng chung: model/perm-model.js và model/receipt-core.js = bản trong giaoviec/ (mã web).
// Trong kho mã: --check so từng byte với ../../<tệp>. Trong gói độc lập (không có mã web bên cạnh): in SHA-256 để đối chiếu SHA256SUMS.txt.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'; import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..'), web = join(root, '..', '..');
let bad = 0;
for (const f of ['perm-model.js', 'receipt-core.js', 'project-status.js', 'task-core.js']) {
  const mine = join(root, 'model', f), src = join(web, f);
  if (!existsSync(mine)) { console.error('Thiếu model/' + f); bad++; continue; }
  const sha = createHash('sha256').update(readFileSync(mine)).digest('hex');
  if (!existsSync(src)) { console.log(`model/${f}: gói độc lập (không có mã web cạnh bên) – SHA-256 ${sha}`); continue; }
  if (process.argv.includes('--check')) { if (readFileSync(src, 'utf8') !== readFileSync(mine, 'utf8')) { console.error(`model/${f} KHÁC giaoviec/${f} – chạy node tools/sync-models.mjs`); bad++; } else console.log(`model/${f} khớp mã web (SHA-256 ${sha})`); }
  else { writeFileSync(mine, readFileSync(src)); console.log('Đã chép giaoviec/' + f + ' → model/' + f); }
}
process.exit(bad ? 1 : 0);
