// Chạy lặp M1–M4 (đồng thời) N lần (mặc định 10), MỖI lần trên project giả mới (dữ liệu mới) – lưu TOÀN BỘ kết quả, không chọn lần đạt.
// Mỗi lần: TAP đầy đủ (gồm lý do từng lượt + trạng thái trước / sau) → lap-dong-thoi/lan-XX.tap; tổng hợp → lap-dong-thoi/tong-hop.json.
// Mã thoát: 0 mọi lần đạt · 1 có lần không đạt · 2 thiếu kết quả / sai số ca · 3 Emulator chưa chạy
import { spawnSync } from 'node:child_process'; import { writeFileSync, mkdirSync } from 'node:fs';
const N = +(process.env.REPEAT_N || process.argv[2] || 10), host = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080', stamp = Date.now().toString(36);
try { const r = await fetch(`http://${host}/`); if (!r.ok) throw Error('HTTP ' + r.status); } catch (e) { console.error('Emulator chưa khởi động: ' + e.message); process.exit(3); }
mkdirSync('lap-dong-thoi', { recursive: true }); const runs = []; let exit = 0;
for (let n = 1; n <= N; n++) {
  const project = `demo-arcotek-lap-${stamp}-${n}`, r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-timeout=180000', '--test-name-pattern=^M[1-4] ', 'rules.concurrency.test.mjs'], { encoding: 'utf8', timeout: 20 * 60e3, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, FIRESTORE_EMULATOR_HOST: host, TEST_PROJECT: project } });
  const tap = (r.stdout || '') + (r.stderr ? '\n# STDERR\n' + r.stderr.split('\n').map(l => '# ' + l).join('\n') : ''), f = `lap-dong-thoi/lan-${String(n).padStart(2, '0')}.tap`; writeFileSync(f, tap);
  const rows = [...tap.matchAll(/^(not ok|ok) \d+ - (M[1-4]) .*$/mg)].map(m => ({ ca: m[2], ok: m[1] === 'ok' }));
  const tally = [...tap.matchAll(/^# (M[1-4]) Kết quả từng lượt: (\{.*\})$/mg)].map(m => ({ ca: m[1], ...JSON.parse(m[2]) }));
  const run = { lan: n, project, ma: r.status, tap: f, ca: rows, ketQuaLuot: tally, dat: rows.length === 4 && rows.every(x => x.ok) && r.status === 0 };
  if (rows.length !== 4) { run.loi = `chỉ có ${rows.length}/4 ca`; exit = exit || 2; } else if (!run.dat) exit = exit || 1;
  runs.push(run); console.log(`Lần ${n}/${N}: ${run.dat ? 'ĐẠT' : 'KHÔNG ĐẠT'} · ` + rows.map(x => x.ca + (x.ok ? '✓' : '✗')).join(' ') + ' · ' + tally.map(t => t.ca + JSON.stringify(Object.fromEntries(Object.entries(t).filter(([k]) => k !== 'ca')))).join(' '));
}
const sum = { at: new Date().toISOString(), soLan: N, dat: runs.filter(r => r.dat).length, khongDat: runs.filter(r => !r.dat).map(r => r.lan), runs, exit };
writeFileSync('lap-dong-thoi/tong-hop.json', JSON.stringify(sum, null, 1));
console.log(`LẶP M1–M4: ${sum.dat}/${N} lần đạt${sum.khongDat.length ? ' · lần không đạt: ' + sum.khongDat.join(', ') : ''} (đã lưu đủ ${N} TAP trong lap-dong-thoi/)`);
process.exit(exit);
