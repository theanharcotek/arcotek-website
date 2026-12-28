// Tự kiểm bộ chạy (không cần Emulator thật): giả lập Emulator bằng 1 máy chủ HTTP cục bộ trả "Ok".
// Kỳ vọng: canary → mã 1; không có Emulator → mã 3; tệp kiểm thử thiếu → mã 2; quá thời gian → mã 4;
// GĐ 2.3.3: thiếu / sai bằng chứng độ phủ → mã 6; mất ca gốc / kỳ vọng đổi chưa khai báo → mã 2.
// GĐ 2.3.4: HTML độ phủ dạng <!DOCTYPE html> không có <html> được chấp nhận; chạy theo nhóm + tổng hợp không mất lỗi.
import { spawn } from 'node:child_process'; import http from 'node:http'; import { writeFileSync, rmSync, mkdirSync } from 'node:fs';
// GĐ 2.3.3: máy chủ giả trả báo cáo độ phủ theo chế độ 'cov' để thử kiểm bằng chứng (HTTP, trang lỗi, sai Rules)
import { readFileSync } from 'node:fs';
let cov = 'tot'; const RULES = readFileSync('firestore.rules', 'utf8'), MAINT = readFileSync('firestore.rules.maint', 'utf8');
const srv = http.createServer((q, r) => {
  if (q.url.includes(':ruleCoverage.html')) { if (cov === 'html500') { r.statusCode = 500; return r.end('lỗi'); }
    const T = '<title>Firestore Rule Coverage Report</title>', pad = '<div class="coverage-expr">' + 'x'.repeat(2000) + '</div>';
    if (cov === 'heap') return r.end('<html><body>INTERNAL: java.lang.OutOfMemoryError: Java heap space</body></html>' + ' '.repeat(2000));
    if (cov === 'notitle') return r.end('<!DOCTYPE html>\n<meta charset="utf-8">\n<title>Error</title>' + pad);
    if (cov === 'doctype') return r.end('<!DOCTYPE html>\n<meta charset="utf-8">\n' + T + pad);       // định dạng THẬT của Emulator: không có thẻ <html>
    return r.end('<!DOCTYPE html><html><head><meta charset="utf-8">' + T + '</head><body>' + pad + '</body></html>'); }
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
cov = 'doctype'; await T('GĐ 2.3.4: HTML độ phủ đúng định dạng Emulator (<!DOCTYPE html> + <title>, KHÔNG có <html>) → chấp nhận', ['--canary-cov'], E(), 0);
cov = 'notitle'; await T('GĐ 2.3.4: HTML HTTP 200 nhưng không phải báo cáo độ phủ (sai tiêu đề) → thiếu bằng chứng', ['--canary-cov'], E(), 6);
cov = 'tot'; writeFileSync('canary/pass2.test.mjs', "import { test } from 'node:test'; test('C01 canary 1', () => {}); test('C02 canary 2', () => {}); test('C03 canary 3', () => {});");
await T('GĐ 2.3.4: chạy THEO NHÓM (1 ca / nhóm, 3 project) → tổng hợp đủ 3/3, đủ bằng chứng', ['--canary-cov'], E({ CANARY_FILE: 'canary/pass2.test.mjs', CANARY_EXPECT: '3', GROUP_SIZE: '1' }), 0);
writeFileSync('canary/fail2.test.mjs', "import { test } from 'node:test'; test('C01 canary 1', () => {}); test('C02 canary 2', () => { throw Error('x'); }); test('C03 canary 3', () => {});");
await T('GĐ 2.3.4: lỗi ở nhóm giữa KHÔNG bị mất khi tổng hợp → mã 1', ['--canary-cov'], E({ CANARY_FILE: 'canary/fail2.test.mjs', CANARY_EXPECT: '3', GROUP_SIZE: '1' }), 1);
rmSync('canary/pass2.test.mjs', { force: true }); rmSync('canary/fail2.test.mjs', { force: true });
cov = 'tot'; writeFileSync('canary/base.json', JSON.stringify({ ca: [{ bo: 'canary', ma: 'canary', vai: '', ky_vong: '' }, { bo: 'canary', ma: 'mat', vai: '', ky_vong: '' }] }));
await T('Mất ca gốc (so theo mã + vai trò) → mã 2', ['--canary-cov'], E({ BASELINE_FILE: 'canary/base.json' }), 2);
writeFileSync('canary/doi.test.mjs', "import { test } from 'node:test'; test('Z01 u1 · thử → chặn', () => {});");
writeFileSync('canary/base2.json', JSON.stringify({ ca: [{ bo: 'canary', ma: 'Z01', vai: 'u1', ky_vong: 'cho phép' }] }));
await T('Kỳ vọng đổi KHÔNG khai báo → mã 2', ['--canary-cov'], E({ BASELINE_FILE: 'canary/base2.json', CANARY_FILE: 'canary/doi.test.mjs', CHANGES_FILE: 'canary/khong-co.json' }), 2);
writeFileSync('canary/doi.json', JSON.stringify({ doi: [{ bo: 'canary', ma: 'Z01', vai: 'u1', truoc: 'cho phép', sau: 'chặn' }] }));
await T('Kỳ vọng đổi ĐÃ khai báo → đạt', ['--canary-cov'], E({ BASELINE_FILE: 'canary/base2.json', CANARY_FILE: 'canary/doi.test.mjs', CHANGES_FILE: 'canary/doi.json' }), 0);
for (const f of ['pass.test.mjs', 'doi.test.mjs', 'base.json', 'base2.json', 'doi.json']) rmSync('canary/' + f, { force: true });
rmSync('bang-chung/canary.rule-coverage.html', { force: true }); rmSync('bang-chung/canary.rule-coverage.json', { force: true });
srv.close(); rmSync('canary/hang', { recursive: true, force: true }); rmSync('canary.tap', { force: true }); rmSync('ket-qua-tong-hop.json', { force: true }); rmSync('lan-chay-canary', { recursive: true, force: true });
for (const [n, st, w, ok] of results) console.log((ok ? 'ĐẠT ' : 'SAI  ') + n + ` → mã ${st} (kỳ vọng ${w})`);
process.exit(results.every(r => r[3]) ? 0 : 1);
