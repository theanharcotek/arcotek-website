// E5 (GĐ 2.3.5.2) – HAI LẦN SEED TRONG CÙNG MỘT PHIÊN EMULATOR, kiểm RIÊNG: lần 1 bắt buộc mã 0 (≠ 0 → dừng, KHÔNG chạy lần 2); lần 2 bắt buộc mã 3.
//   node qa-emulator/e5-hai-lan.mjs <thư mục lần chạy>   → E5-seed1.rc, E5-seed1.log, [E5-seed2.rc, E5-seed2.log]; mã 0 chỉ khi (0, 3)
import { spawnSync } from 'node:child_process'; import { writeFileSync } from 'node:fs'; import { join, dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const RUN = resolve(process.argv[2] || '.'), SC = resolve(dirname(fileURLToPath(import.meta.url)), '..'), P = 'demo-arcotek-staging';
const seed = n => { const r = spawnSync(process.execPath, [join(SC, 'staging-235/seed-staging.mjs'), '--project', P, '--kho-lien-ket', join(RUN, 'E5-lk'), '--ghi', '--xac-nhan', P], { encoding: 'utf8', cwd: SC, env: { ...process.env, ARCOTEK_KHOA_AUTH: process.env.ARCOTEK_KHOA_AUTH || 'khoa-thu-e5-2352-arcotek' } });   // khóa THỬ (dữ liệu giả)
  writeFileSync(join(RUN, `E5-seed${n}.log`), (r.stdout || '') + (r.stderr || '')); writeFileSync(join(RUN, `E5-seed${n}.rc`), String(r.status) + '\n'); return r.status; };
const r1 = seed(1); if (r1 !== 0) { console.error(`E5: seed lần đầu mã ${r1} – FAIL, không chạy lần 2`); process.exit(41); }
const r2 = seed(2); console.log(`E5: lần 1 mã ${r1}, lần 2 mã ${r2} → ${r2 === 3 ? 'ĐẠT' : 'KHÔNG ĐẠT'}`); process.exit(r2 === 3 ? 0 : 42);
