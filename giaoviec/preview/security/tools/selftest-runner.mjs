// Tự kiểm bộ chạy (không cần Emulator thật): giả lập Emulator bằng 1 máy chủ HTTP cục bộ trả "Ok".
// Kỳ vọng: canary → mã 1; không có Emulator → mã 3; tệp kiểm thử thiếu → mã 2; quá thời gian → mã 4;
// GĐ 2.3.3: thiếu / sai bằng chứng độ phủ → mã 6; mất ca gốc / kỳ vọng đổi chưa khai báo → mã 2.
import { spawn } from 'node:child_process'; import http from 'node:http'; import { writeFileSync, rmSync, mkdirSync } from 'node:fs';
// GĐ 2.3.3: máy chủ giả trả báo cáo độ phủ theo chế độ 'cov' để thử kiểm bằng chứng (HTTP, trang lỗi, sai Rules)
import { readFileSync } from 'node:fs';
let cov = 'tot'; const RULES = readFileSync('firestore.rules', 'utf8'), MAINT = readFileSync('firestore.rules.maint', 'utf8');
const srv = http.createServer((q, r) => {
  if (q.url.includes(':ruleCoverage.html')) { if (cov === 'html500') { r.statusCode = 500; return r.end('lỗi'); } return r.end(cov === 'heap' ? '<html><body>INTERNAL: java.lang.OutOfMemoryError: Java heap space</body></html>' + ' '.repeat(2000) : '<html><body>rules_version ' + 'x'.repeat(3000) + '</body></html>'); }
  if (q.url.includes(':ruleCoverage')) return r.end(JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: cov === 'sairules' ? MAINT : RULES }] }, report: {} }));
  r.end('Ok'); }).listen(0); await new Promise(r => srv.on('listening', r)); const port = srv.address().port;
// spawn bất đồng bộ (spawnSync sẽ khóa vòng lặp sự kiện → máy chủ giả không trả lời được)
const run = (args, env = {}) => new Promise(res => { const c = spawn(process.execPath, ['tools/run-suites.mjs', ...args], { env: { ...process.env, ...env }, stdio: 'ignore' }); c.on('exit', code => res(code)); });
const results = [];
const T = async (name, args, env, want) => { const st = await run(args, env); results.push([name, st, want, st === want]); };
await T('Canary (1 lỗi, 1 bỏ qua)', ['--canary'], { FIRESTORE_EMULATOR_HOST: '127.0.0.1:' + port }, 1);
await T('Emulator chưa khởi động', [], { FIRESTORE_EMULATOR_HOST: '127.0.0.1:1' }, 3);
mkdirSync('canary/hang', { recursive: true }); writeFileSync('canary/hang/x.mjs', '');
await T('Quá thời gian (canary, giới hạn 1 ms)', ['--canary'], { FIRESTORE_EMULATOR_HOST: '127.0.0.1:' + port, SUITE_TIMEOUT_MS: '1' }, 4);
await T('Sai số phép thử kỳ vọng', ['--canary'], { FIRESTORE_EMULATOR_HOST: '127.0.0.1:' + port, CANARY_EXPECT: '7' }, 2);
await T('Thiếu tệp kiểm thử', ['--canary'], { FIRESTORE_EMULATOR_HOST: '127.0.0.1:' + port, CANARY_FILE: 'canary/khong-co.test.mjs' }, 2);
writeFileSync('canary/cut.test.mjs', "import { test } from 'node:test'; test('bị ngắt', () => { process.exit(0); });");
await T('Bộ kiểm thử bị ngắt giữa chừng (thoát sớm, không có tổng hợp)', ['--canary'], { FIRESTORE_EMULATOR_HOST: '127.0.0.1:' + port, CANARY_FILE: 'canary/cut.test.mjs', CANARY_EXPECT: '1' }, 2);
rmSync('canary/cut.test.mjs', { force: true });
writeFileSync('canary/pass.test.mjs', "import { test } from 'node:test'; test('canary đạt', () => {});");
const E = x => ({ FIRESTORE_EMULATOR_HOST: '127.0.0.1:' + port, CANARY_FILE: 'canary/pass.test.mjs', CANARY_EXPECT: '1', ...x });
cov = 'tot'; await T('Đạt + bằng chứng độ phủ hợp lệ (HTTP 200, HTML, JSON đúng Rules)', ['--canary-cov'], E(), 0);
cov = 'html500'; await T('Đạt nhưng HTML độ phủ HTTP 500 → thiếu bằng chứng', ['--canary-cov'], E(), 6);
cov = 'heap'; await T('Đạt nhưng HTML độ phủ là trang lỗi Java heap → thiếu bằng chứng', ['--canary-cov'], E(), 6);
cov = 'sairules'; await T('Đạt nhưng JSON độ phủ là của Rules khác → sai bằng chứng', ['--canary-cov'], E(), 6);
cov = 'tot'; writeFileSync('canary/base.json', JSON.stringify({ ca: [{ bo: 'canary', ma: 'canary', vai: '', ky_vong: '' }, { bo: 'canary', ma: 'mat', vai: '', ky_vong: '' }] }));
await T('Mất ca gốc (so theo mã + vai trò) → mã 2', ['--canary-cov'], E({ BASELINE_FILE: 'canary/base.json' }), 2);
writeFileSync('canary/doi.test.mjs', "import { test } from 'node:test'; test('Z01 u1 · thử → chặn', () => {});");
writeFileSync('canary/base2.json', JSON.stringify({ ca: [{ bo: 'canary', ma: 'Z01', vai: 'u1', ky_vong: 'cho phép' }] }));
await T('Kỳ vọng đổi KHÔNG khai báo → mã 2', ['--canary-cov'], E({ BASELINE_FILE: 'canary/base2.json', CANARY_FILE: 'canary/doi.test.mjs', CHANGES_FILE: 'canary/khong-co.json' }), 2);
writeFileSync('canary/doi.json', JSON.stringify({ doi: [{ bo: 'canary', ma: 'Z01', vai: 'u1', truoc: 'cho phép', sau: 'chặn' }] }));
await T('Kỳ vọng đổi ĐÃ khai báo → đạt', ['--canary-cov'], E({ BASELINE_FILE: 'canary/base2.json', CANARY_FILE: 'canary/doi.test.mjs', CHANGES_FILE: 'canary/doi.json' }), 0);
for (const f of ['pass.test.mjs', 'doi.test.mjs', 'base.json', 'base2.json', 'doi.json']) rmSync('canary/' + f, { force: true });
rmSync('bang-chung/canary.rule-coverage.html', { force: true }); rmSync('bang-chung/canary.rule-coverage.json', { force: true });
srv.close(); rmSync('canary/hang', { recursive: true, force: true }); rmSync('canary.tap', { force: true }); rmSync('ket-qua-tong-hop.json', { force: true });
for (const [n, st, w, ok] of results) console.log((ok ? 'ĐẠT ' : 'SAI  ') + n + ` → mã ${st} (kỳ vọng ${w})`);
process.exit(results.every(r => r[3]) ? 0 : 1);
