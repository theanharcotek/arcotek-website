// Chạy các bộ kiểm thử Rules TRONG firebase emulators:exec và quyết định ĐẠT / KHÔNG ĐẠT một cách chặt chẽ.
// Phát hiện: test thất bại, test bị bỏ qua / todo, bị hủy (ngắt giữa chừng), quá thời gian, thiếu kết quả / thiếu tệp,
// số phép thử khác số kỳ vọng, Emulator chưa khởi động. Báo cáo độ phủ lưu RIÊNG và KHÔNG che mã lỗi của bước kiểm thử.
// Mã thoát: 0 đạt · 1 có phép thử không đạt · 2 sai số lượng / thiếu kết quả · 3 Emulator chưa khởi động · 4 quá thời gian · 5 lỗi khác
import { spawnSync } from 'node:child_process';
import { writeFileSync, existsSync, readFileSync, mkdirSync } from 'node:fs';
const SUITES = [   // [tệp kiểm thử, tệp kết quả TAP, số phép thử kỳ vọng, Rules]
  ['rules.test.mjs', 'ket-qua-kiem-thu.tap', 592, 'firestore.rules'],
  ['rules.q1r.test.mjs', 'ket-qua-q1r.tap', 72, 'firestore.rules.q1r'],
  ['rules.maint.test.mjs', 'ket-qua-bao-tri.tap', 48, 'firestore.rules.maint'],
  ['rules.concurrency.test.mjs', 'ket-qua-dong-thoi.tap', 3, 'firestore.rules'],
];
const ONLY = process.argv.includes('--canary') ? [[process.env.CANARY_FILE || 'canary/canary.test.mjs', 'canary.tap', +(process.env.CANARY_EXPECT || 3), 'firestore.rules']] : SUITES;
const TIMEOUT_MS = +(process.env.SUITE_TIMEOUT_MS || 30 * 60e3), host = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const out = { at: new Date().toISOString(), host, suites: [], exit: 0 };
const fail = (code, msg) => { out.exit = out.exit || code; console.error('KHÔNG ĐẠT: ' + msg); };
// 1) Emulator phải đang chạy
try { const r = await fetch(`http://${host}/`); if (!r.ok) throw Error('HTTP ' + r.status); }
catch (e) { fail(3, `Emulator chưa khởi động tại ${host} (${e.message})`); writeFileSync('ket-qua-tong-hop.json', JSON.stringify(out, null, 1)); process.exit(3); }
for (const [file, tap, expect, rules] of ONLY) {
  const s = { file, tap, expect, rules, ok: false };
  if (!existsSync(file) || !existsSync(rules)) { s.error = 'thiếu tệp'; fail(2, `${file}: thiếu tệp ${!existsSync(file) ? file : rules}`); out.suites.push(s); continue; }
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-timeout=120000', file], { encoding: 'utf8', timeout: TIMEOUT_MS, maxBuffer: 256 * 1024 * 1024, env: { ...process.env, FIRESTORE_EMULATOR_HOST: host } });
  writeFileSync(tap, (r.stdout || '') + (r.stderr ? '\n# STDERR\n' + r.stderr.split('\n').map(l => '# ' + l).join('\n') : ''));
  s.exitCode = r.status; s.signal = r.signal;
  if (r.error && r.error.code === 'ETIMEDOUT' || r.signal === 'SIGTERM') { s.error = 'quá thời gian'; fail(4, `${file}: quá thời gian ${TIMEOUT_MS / 60e3} phút`); out.suites.push(s); continue; }
  const num = k => { const m = (r.stdout || '').match(new RegExp('^# ' + k + ' (\\d+)$', 'm')); return m ? +m[1] : null; };
  Object.assign(s, { tests: num('tests'), pass: num('pass'), fail: num('fail'), cancelled: num('cancelled'), skipped: num('skipped'), todo: num('todo') });
  const plan = (r.stdout || '').match(/^1\.\.(\d+)$/m), notOk = ((r.stdout || '').match(/^not ok \d+/mg) || []).length;
  // Tiến trình con thoát sớm (process.exit, sập) → node --test báo CẢ TỆP là 1 phép thử "ok <tên tệp>": coi là bị ngắt
  const base = file.split('/').pop(), fileLevel = new RegExp('^(not )?ok \\d+ - (\\S*/)?' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'm').test(r.stdout || '');
  if (fileLevel) { s.error = 'tệp kiểm thử kết thúc bất thường (không có kết quả từng phép thử)'; fail(2, `${file}: ${s.error}`); }
  else if (s.tests === null || !plan) { s.error = 'thiếu kết quả tổng hợp (bị ngắt giữa chừng?)'; fail(2, `${file}: ${s.error}`); }
  else if (+plan[1] !== s.tests) { s.error = `kế hoạch ${plan[1]} ≠ số đã chạy ${s.tests}`; fail(2, `${file}: ${s.error}`); }
  else if (s.tests !== expect) { s.error = `số phép thử ${s.tests} ≠ kỳ vọng ${expect}`; fail(2, `${file}: ${s.error}`); }
  if (s.fail || notOk) fail(1, `${file}: ${s.fail ?? notOk} phép thử thất bại`);
  if (s.cancelled) fail(1, `${file}: ${s.cancelled} phép thử bị hủy / ngắt`);
  if (s.skipped || s.todo) fail(1, `${file}: ${s.skipped} bỏ qua, ${s.todo} todo – không được tính là đạt`);
  if (r.status !== 0 && !out.exit) fail(5, `${file}: node --test trả mã ${r.status}`);
  s.ok = !s.error && !s.fail && !notOk && !s.cancelled && !s.skipped && !s.todo && r.status === 0 && s.pass === expect;
  console.log(`${s.ok ? 'ĐẠT' : 'KHÔNG ĐẠT'}  ${file}: ${s.pass}/${expect} đạt, ${s.fail} lỗi, ${s.skipped} bỏ qua, ${s.cancelled} hủy`);
  out.suites.push(s);
}
// 2) Độ phủ Rules – lưu riêng; lỗi lưu độ phủ chỉ cảnh báo, KHÔNG đổi kết quả kiểm thử
if (!process.argv.includes('--canary')) try {
  mkdirSync('bang-chung', { recursive: true });
  for (const [ext, url] of [['html', `http://${host}/emulator/v1/projects/demo-arcotek:ruleCoverage.html`], ['json', `http://${host}/emulator/v1/projects/demo-arcotek:ruleCoverage`]]) { const r = await fetch(url); writeFileSync(`bang-chung/rule-coverage.${ext}`, await r.text()); }
  out.coverage = 'bang-chung/rule-coverage.html';
} catch (e) { out.coverageError = e.message; console.warn('Cảnh báo: không lưu được độ phủ – ' + e.message); }
writeFileSync('ket-qua-tong-hop.json', JSON.stringify(out, null, 1));
console.log(out.exit ? `KẾT LUẬN: KHÔNG ĐẠT (mã ${out.exit}) – xem ket-qua-tong-hop.json` : 'KẾT LUẬN: TẤT CẢ BỘ KIỂM THỬ ĐẠT');
process.exit(out.exit);
