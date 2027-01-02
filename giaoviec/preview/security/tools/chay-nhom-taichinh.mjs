// GĐ 2.3.5.4 – chạy MỘT nhóm ca tài chính (rules.taichinh.test.mjs) theo mẫu tên, ghi TAP ra tệp – tránh trích dẫn mẫu có '|' qua cmd.exe / bash.
//   node tools/chay-nhom-taichinh.mjs <1-4> <tệp TAP ra>     (chạy TRONG emulators:exec; mã thoát = mã của node --test)
import { spawnSync } from 'node:child_process'; import { openSync, closeSync } from 'node:fs';
export const NHOM_TC = { 1: '^TCH-(M-|L|W)', 2: '^TCH-(R-|DC-)', 3: '^TCH-(E3|CP-|SD-M-)', 4: '^TCH-SD-R-' };
if (process.argv[1] && process.argv[1].endsWith('chay-nhom-taichinh.mjs')) { const n = process.argv[2], out = process.argv[3];
  if (!NHOM_TC[n] || !out) { console.error('Dùng: node tools/chay-nhom-taichinh.mjs <1-4> <tệp TAP>'); process.exit(2); }
  const fd = openSync(out, 'w'); const r = spawnSync(process.execPath, ['--test', '--test-concurrency=1', '--test-reporter=tap', '--test-name-pattern=' + NHOM_TC[n], 'rules.taichinh.test.mjs'], { cwd: new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), stdio: ['ignore', fd, 'inherit'] });
  closeSync(fd); process.exit(r.status ?? 1); }
