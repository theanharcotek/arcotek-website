// Chạy các bộ kiểm thử Rules TRONG firebase emulators:exec và quyết định ĐẠT / KHÔNG ĐẠT một cách chặt chẽ.
// Phát hiện: test thất bại, test bị bỏ qua / todo, bị hủy (ngắt giữa chừng), quá thời gian, thiếu kết quả / thiếu tệp,
// số phép thử khác số kỳ vọng, Emulator chưa khởi động. Báo cáo độ phủ lưu RIÊNG và KHÔNG che mã lỗi của bước kiểm thử.
// GĐ 2.3.2: mỗi bộ chạy trên project giả riêng (demo-arcotek-<bộ>) → độ phủ Rules lưu RIÊNG sau từng bộ; ghi SHA commit,
// SHA-256 Rules/tệp test, mã thoát từng bộ; tách ca CŨ (GĐ 2.3.1: 715) và ca MỚI (GĐ 2.3.2) theo mã ca trong tên phép thử.
// Mã thoát: 0 đạt · 1 có phép thử không đạt · 2 sai số lượng / thiếu kết quả · 3 Emulator chưa khởi động · 4 quá thời gian · 5 lỗi khác
import { spawnSync } from 'node:child_process';
import { writeFileSync, existsSync, readFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const SUITES = [   // [tệp kiểm thử, tệp kết quả TAP, số phép thử kỳ vọng, Rules, khóa, số ca CŨ (2.3.1), mẫu mã ca MỚI (2.3.2)]
  ['rules.test.mjs', 'ket-qua-kiem-thu.tap', 696, 'firestore.rules', 'chinh', 592, /^(V0[1-4]|O0[1-9]) /],
  ['rules.q1r.test.mjs', 'ket-qua-q1r.tap', 104, 'firestore.rules.q1r', 'q1r', 72, /^V0[1-4] /],
  ['rules.maint.test.mjs', 'ket-qua-bao-tri.tap', 48, 'firestore.rules.maint', 'bao-tri', 48, null],
  ['rules.concurrency.test.mjs', 'ket-qua-dong-thoi.tap', 4, 'firestore.rules', 'dong-thoi', 3, /^M4 /],
];
const ONLY = process.argv.includes('--canary') ? [[process.env.CANARY_FILE || 'canary/canary.test.mjs', 'canary.tap', +(process.env.CANARY_EXPECT || 3), 'firestore.rules', 'canary', null, null]] : SUITES;
const sha = f => existsSync(f) ? createHash('sha256').update(readFileSync(f)).digest('hex') : null;
const commit = (() => { if (process.env.GIT_COMMIT) return process.env.GIT_COMMIT; try { const r = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }); if (r.status === 0) return r.stdout.trim(); } catch {} return existsSync('COMMIT.txt') ? readFileSync('COMMIT.txt', 'utf8').trim() : null; })();
const TIMEOUT_MS = +(process.env.SUITE_TIMEOUT_MS || 30 * 60e3), host = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const out = { at: new Date().toISOString(), host, node: process.version, platform: process.platform, commit, sha256: {}, suites: [], exit: 0 };
for (const f of ['firestore.rules', 'firestore.rules.q1r', 'firestore.rules.maint', 'firestore.rules.tpl', 'model/perm-model.js', 'package-lock.json', 'tools/run-suites.mjs', ...ONLY.map(x => x[0])]) out.sha256[f] = sha(f);
const fail = (code, msg) => { out.exit = out.exit || code; console.error('KHÔNG ĐẠT: ' + msg); };
// 1) Emulator phải đang chạy
try { const r = await fetch(`http://${host}/`); if (!r.ok) throw Error('HTTP ' + r.status); }
catch (e) { fail(3, `Emulator chưa khởi động tại ${host} (${e.message})`); writeFileSync('ket-qua-tong-hop.json', JSON.stringify(out, null, 1)); process.exit(3); }
for (const [file, tap, expect, rules, key, oldN, newRe] of ONLY) {
  const project = 'demo-arcotek-' + key, s = { file, tap, expect, rules, project, sha256Rules: sha(rules), sha256Test: sha(file), ok: false };
  if (!existsSync(file) || !existsSync(rules)) { s.error = 'thiếu tệp'; fail(2, `${file}: thiếu tệp ${!existsSync(file) ? file : rules}`); out.suites.push(s); continue; }
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-timeout=120000', file], { encoding: 'utf8', timeout: TIMEOUT_MS, maxBuffer: 256 * 1024 * 1024, env: { ...process.env, FIRESTORE_EMULATOR_HOST: host, TEST_PROJECT: project } });
  writeFileSync(tap, (r.stdout || '') + (r.stderr ? '\n# STDERR\n' + r.stderr.split('\n').map(l => '# ' + l).join('\n') : ''));
  s.exitCode = r.status; s.signal = r.signal;
  if (r.error && r.error.code === 'ETIMEDOUT' || r.signal === 'SIGTERM') { s.error = 'quá thời gian'; fail(4, `${file}: quá thời gian ${TIMEOUT_MS / 60e3} phút`); out.suites.push(s); continue; }
  const num = k => { const m = (r.stdout || '').match(new RegExp('^# ' + k + ' (\\d+)$', 'm')); return m ? +m[1] : null; };
  Object.assign(s, { tests: num('tests'), pass: num('pass'), fail: num('fail'), cancelled: num('cancelled'), skipped: num('skipped'), todo: num('todo') });
  const plan = (r.stdout || '').match(/^1\.\.(\d+)$/m), notOk = ((r.stdout || '').match(/^not ok \d+/mg) || []).length;
  // Tiến trình con thoát sớm (process.exit, sập) → node --test báo CẢ TỆP là 1 phép thử "ok <tên tệp>": coi là bị ngắt
  const base = file.split(/[\\/]/).pop(), fileLevel = new RegExp('^(not )?ok \\d+ - (\\S*[\\\\/])?' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'm').test(r.stdout || '');
  if (fileLevel) { s.error = 'tệp kiểm thử kết thúc bất thường (không có kết quả từng phép thử)'; fail(2, `${file}: ${s.error}`); }
  else if (s.tests === null || !plan) { s.error = 'thiếu kết quả tổng hợp (bị ngắt giữa chừng?)'; fail(2, `${file}: ${s.error}`); }
  else if (+plan[1] !== s.tests) { s.error = `kế hoạch ${plan[1]} ≠ số đã chạy ${s.tests}`; fail(2, `${file}: ${s.error}`); }
  else if (s.tests !== expect) { s.error = `số phép thử ${s.tests} ≠ kỳ vọng ${expect}`; fail(2, `${file}: ${s.error}`); }
  if (s.fail || notOk) fail(1, `${file}: ${s.fail ?? notOk} phép thử thất bại`);
  if (s.cancelled) fail(1, `${file}: ${s.cancelled} phép thử bị hủy / ngắt`);
  if (s.skipped || s.todo) fail(1, `${file}: ${s.skipped} bỏ qua, ${s.todo} todo – không được tính là đạt`);
  if (r.status !== 0 && !out.exit) fail(5, `${file}: node --test trả mã ${r.status}`);
  s.ok = !s.error && !s.fail && !notOk && !s.cancelled && !s.skipped && !s.todo && r.status === 0 && s.pass === expect;
  // Ca cũ / ca mới: đếm theo mã ca ở đầu tên phép thử (dòng "ok N - <tên>")
  if (oldN !== null) { const rows = [...(r.stdout || '').matchAll(/^(not ok|ok) \d+ - (.*)$/mg)].filter(m => !m[2].includes(base)), isNew = m => newRe && newRe.test(m[2]);
    const N = rows.filter(isNew), O = rows.filter(m => !isNew(m));
    s.old = { expect: oldN, ran: O.length, pass: O.filter(m => m[1] === 'ok').length }; s.new = { expect: expect - oldN, ran: N.length, pass: N.filter(m => m[1] === 'ok').length };
    if (O.length !== oldN) { s.error = s.error || `số ca cũ ${O.length} ≠ ${oldN} (không được bớt ca GĐ 2.3.1)`; fail(2, `${file}: ${s.error}`); s.ok = false; } }
  // Độ phủ Rules của RIÊNG bộ này (project riêng) – lỗi lưu chỉ cảnh báo, không đổi kết quả
  if (key !== 'canary') try { mkdirSync('bang-chung', { recursive: true });
    for (const [ext, url] of [['html', `http://${host}/emulator/v1/projects/${project}:ruleCoverage.html`], ['json', `http://${host}/emulator/v1/projects/${project}:ruleCoverage`]]) { const c = await fetch(url); writeFileSync(`bang-chung/${key}.rule-coverage.${ext}`, await c.text()); }
    s.coverage = `bang-chung/${key}.rule-coverage.html`; } catch (e) { s.coverageError = e.message; console.warn(`Cảnh báo: không lưu được độ phủ bộ ${key} – ${e.message}`); }
  console.log(`${s.ok ? 'ĐẠT' : 'KHÔNG ĐẠT'}  ${file}: ${s.pass}/${expect} đạt, ${s.fail} lỗi, ${s.skipped} bỏ qua, ${s.cancelled} hủy, mã ${r.status}${s.old ? ` · ca cũ ${s.old.pass}/${s.old.expect} · ca mới ${s.new.pass}/${s.new.expect}` : ''}`);
  out.suites.push(s); writeFileSync('ket-qua-tong-hop.json', JSON.stringify(out, null, 1));   // lưu sau TỪNG bộ
}
if (!process.argv.includes('--canary')) { const sum = k => out.suites.reduce((t, x) => t + ((x[k] || {}).pass || 0), 0), exp = k => out.suites.reduce((t, x) => t + ((x[k] || {}).expect || 0), 0);
  out.totals = { old: { pass: sum('old'), expect: exp('old') }, new: { pass: sum('new'), expect: exp('new') }, all: { pass: out.suites.reduce((t, x) => t + (x.pass || 0), 0), expect: out.suites.reduce((t, x) => t + x.expect, 0) } };
  console.log(`TỔNG: ${out.totals.all.pass}/${out.totals.all.expect} · ca cũ 2.3.1: ${out.totals.old.pass}/${out.totals.old.expect} · ca mới 2.3.2: ${out.totals.new.pass}/${out.totals.new.expect} · commit ${commit || 'không rõ'}`); }
writeFileSync('ket-qua-tong-hop.json', JSON.stringify(out, null, 1));
console.log(out.exit ? `KẾT LUẬN: KHÔNG ĐẠT (mã ${out.exit}) – xem ket-qua-tong-hop.json` : 'KẾT LUẬN: TẤT CẢ BỘ KIỂM THỬ ĐẠT');
process.exit(out.exit);
