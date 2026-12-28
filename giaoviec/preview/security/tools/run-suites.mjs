// Chạy các bộ kiểm thử Rules TRONG firebase emulators:exec và quyết định ĐẠT / KHÔNG ĐẠT chặt chẽ (GĐ 2.3.3).
// Phát hiện: test thất bại, bỏ qua / todo, bị hủy, quá thời gian, thiếu tệp / thiếu kết quả, sai số phép thử, Emulator chưa chạy,
// MẤT CA GỐC (so 852 ca gốc GĐ 2.3.2 theo mã + vai trò), KỲ VỌNG ĐỔI không được khai báo, THIẾU / SAI BẰNG CHỨNG ĐỘ PHỦ.
// Mỗi bộ chạy trên project giả riêng (demo-arcotek-<bộ>) → độ phủ riêng; kiểm HTTP 200, HTML không phải trang lỗi,
// JSON đọc được và rules.files[0].content TRÙNG BYTE với tệp Rules của bộ đó. Mỗi lần chạy lưu vào lan-chay/<thời điểm>/ (không cộng dồn).
// Mã thoát: 0 đạt · 1 có phép thử không đạt · 2 sai số lượng / thiếu kết quả / mất ca gốc / kỳ vọng đổi chưa khai báo
//           · 3 Emulator chưa khởi động · 4 quá thời gian · 5 lỗi khác · 6 phép thử đạt nhưng THIẾU / SAI bằng chứng độ phủ
import { spawnSync } from 'node:child_process';
import { writeFileSync, existsSync, readFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const SUITES = [   // [tệp, TAP, số phép thử, Rules, khóa, mẫu nhận diện Rules trong HTML]
  ['rules.test.mjs', 'ket-qua-kiem-thu.tap', 808, 'firestore.rules', 'chinh'],
  ['rules.q1r.test.mjs', 'ket-qua-q1r.tap', 104, 'firestore.rules.q1r', 'q1r'],
  ['rules.maint.test.mjs', 'ket-qua-bao-tri.tap', 48, 'firestore.rules.maint', 'bao-tri'],
  ['rules.concurrency.test.mjs', 'ket-qua-dong-thoi.tap', 10, 'firestore.rules', 'dong-thoi'],
  ['rules.chotso.test.mjs', 'ket-qua-chot-so.tap', 17, 'firestore.rules.chotso', 'chot-so'],
];
const CANARY = process.argv.includes('--canary'), CANARY_COV = process.argv.includes('--canary-cov');
const ONLY = CANARY || CANARY_COV ? [[process.env.CANARY_FILE || 'canary/canary.test.mjs', 'canary.tap', +(process.env.CANARY_EXPECT || 3), process.env.CANARY_RULES || 'firestore.rules', 'canary']] : SUITES;
const BASELINE = process.env.BASELINE_FILE || 'baseline/ca-goc-2.3.2.json', CHANGES = process.env.CHANGES_FILE || 'baseline/ky-vong-doi-2.3.3.json';
const sha = f => existsSync(f) ? createHash('sha256').update(readFileSync(f)).digest('hex') : null;
const commit = (() => { if (process.env.GIT_COMMIT) return process.env.GIT_COMMIT; try { const r = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }); if (r.status === 0) return r.stdout.trim(); } catch {} return existsSync('COMMIT.txt') ? readFileSync('COMMIT.txt', 'utf8').trim() : null; })();
const TIMEOUT_MS = +(process.env.SUITE_TIMEOUT_MS || 30 * 60e3), host = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const stamp = new Date().toISOString().replace(/[:.]/g, '-'), runDir = 'lan-chay/' + stamp;
const out = { at: new Date().toISOString(), host, node: process.version, platform: process.platform, commit, runDir, sha256: {}, suites: [], exit: 0, evidence: 'du' };
const fail = (code, msg) => { out.exit = out.exit || code; console.error('KHÔNG ĐẠT: ' + msg); };
const save = () => { writeFileSync('ket-qua-tong-hop.json', JSON.stringify(out, null, 1)); if (!CANARY && !CANARY_COV) { mkdirSync(runDir, { recursive: true }); writeFileSync(runDir + '/ket-qua-tong-hop.json', JSON.stringify(out, null, 1)); } };
for (const f of ['firestore.rules', 'firestore.rules.q1r', 'firestore.rules.maint', 'firestore.rules.chotso', 'firestore.rules.tpl', 'model/perm-model.js', 'model/receipt-core.js', 'package-lock.json', 'tools/run-suites.mjs', BASELINE, CHANGES, ...ONLY.map(x => x[0])]) out.sha256[f] = sha(f);
// Khóa so sánh: <bộ>|<mã ca>|<vai trò> ; kỳ vọng = phần sau "→ " (cho phép / chặn) nếu có vai trò
const UID = /^(u\d+[a-z]*|ulock|k\d|b\d)$/;
const keyOf = (bo, name) => { const t = name.split(' '), who = t.length > 1 && UID.test(t[1]) ? t[1] : ''; return { k: `${bo}|${t[0]}|${who}`, exp: who && name.includes('→ ') ? name.split('→ ').pop().trim() : '' }; };
const base = !CANARY && !CANARY_COV || process.env.BASELINE_FILE ? (existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')).ca : null) : [];
const changes = existsSync(CHANGES) ? JSON.parse(readFileSync(CHANGES, 'utf8')).doi : [];
// 1) Emulator phải đang chạy
try { const r = await fetch(`http://${host}/`); if (!r.ok) throw Error('HTTP ' + r.status); }
catch (e) { fail(3, `Emulator chưa khởi động tại ${host} (${e.message})`); save(); process.exit(3); }
if (base === null) { fail(2, 'thiếu tệp ca gốc ' + BASELINE); }
const seenKeys = new Map();
// Bằng chứng độ phủ của một project: HTTP 200 + HTML hợp lệ + JSON hợp lệ và đúng nội dung Rules của bộ
async function coverage(project, key, rulesFile) {
  const ev = { project, html: null, json: null, ok: false, loi: [] }, rulesText = readFileSync(rulesFile, 'utf8');
  try { const r = await fetch(`http://${host}/emulator/v1/projects/${project}:ruleCoverage.html`), t = await r.text();
    if (!r.ok) ev.loi.push('HTML HTTP ' + r.status); else if (!/<html/i.test(t) || /INTERNAL|heap space|OutOfMemory|Exception/.test(t.slice(0, 4000)) || t.length < 1000) ev.loi.push('HTML là trang lỗi / rỗng');
    else { ev.html = `bang-chung/${key}.rule-coverage.html`; writeFileSync(ev.html, t); }
  } catch (e) { ev.loi.push('HTML: ' + e.message); }
  try { const r = await fetch(`http://${host}/emulator/v1/projects/${project}:ruleCoverage`), t = await r.text();
    if (!r.ok) ev.loi.push('JSON HTTP ' + r.status);
    else { let j; try { j = JSON.parse(t); } catch { ev.loi.push('JSON không đọc được'); }
      if (j) { const src = j.rules && j.rules.files && j.rules.files[0] && j.rules.files[0].content;
        if (typeof src !== 'string') ev.loi.push('JSON thiếu rules.files[0].content');
        else if (src !== rulesText) ev.loi.push('JSON: Rules trong báo cáo KHÁC ' + rulesFile + ' (sai bộ / sai phiên bản)');
        else if (!j.report) ev.loi.push('JSON thiếu report');
        else { ev.json = `bang-chung/${key}.rule-coverage.json`; writeFileSync(ev.json, t); ev.rulesSha = createHash('sha256').update(src).digest('hex'); } } }
  } catch (e) { ev.loi.push('JSON: ' + e.message); }
  ev.ok = !!(ev.html && ev.json && !ev.loi.length); return ev;
}
mkdirSync('bang-chung', { recursive: true });
for (const [file, tap, expect, rules, key] of ONLY) {
  const project = 'demo-arcotek-' + key, s = { file, tap, expect, rules, project, sha256Rules: sha(rules), sha256Test: sha(file), ok: false, caLoi: [] };
  if (!existsSync(file) || !existsSync(rules)) { s.error = 'thiếu tệp'; fail(2, `${file}: thiếu tệp ${!existsSync(file) ? file : rules}`); out.suites.push(s); save(); continue; }
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-timeout=180000', file], { encoding: 'utf8', timeout: TIMEOUT_MS, maxBuffer: 256 * 1024 * 1024, env: { ...process.env, FIRESTORE_EMULATOR_HOST: host, TEST_PROJECT: project } });
  writeFileSync(tap, (r.stdout || '') + (r.stderr ? '\n# STDERR\n' + r.stderr.split('\n').map(l => '# ' + l).join('\n') : ''));
  s.exitCode = r.status; s.signal = r.signal;
  if (r.error && r.error.code === 'ETIMEDOUT' || r.signal === 'SIGTERM') { s.error = 'quá thời gian'; fail(4, `${file}: quá thời gian ${TIMEOUT_MS / 60e3} phút`); out.suites.push(s); save(); continue; }
  const num = k => { const m = (r.stdout || '').match(new RegExp('^# ' + k + ' (\\d+)$', 'm')); return m ? +m[1] : null; };
  Object.assign(s, { tests: num('tests'), pass: num('pass'), fail: num('fail'), cancelled: num('cancelled'), skipped: num('skipped'), todo: num('todo') });
  const plan = (r.stdout || '').match(/^1\.\.(\d+)$/m), base2 = file.split(/[\\/]/).pop();
  const rows = [...(r.stdout || '').matchAll(/^(not ok|ok) \d+ - (.*)$/mg)].filter(m => !m[2].endsWith(base2));
  s.caLoi = rows.filter(m => m[1] === 'not ok').map(m => m[2]);                                     // ghi lại TÊN ca lỗi của lần chạy này
  const fileLevel = new RegExp('^(not )?ok \\d+ - (\\S*[\\\\/])?' + base2.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'm').test(r.stdout || '');
  if (fileLevel) { s.error = 'tệp kiểm thử kết thúc bất thường (không có kết quả từng phép thử)'; fail(2, `${file}: ${s.error}`); }
  else if (s.tests === null || !plan) { s.error = 'thiếu kết quả tổng hợp (bị ngắt giữa chừng?)'; fail(2, `${file}: ${s.error}`); }
  else if (+plan[1] !== s.tests) { s.error = `kế hoạch ${plan[1]} ≠ số đã chạy ${s.tests}`; fail(2, `${file}: ${s.error}`); }
  else if (s.tests !== expect) { s.error = `số phép thử ${s.tests} ≠ kỳ vọng ${expect}`; fail(2, `${file}: ${s.error}`); }
  if (s.fail || s.caLoi.length) fail(1, `${file}: ${s.fail ?? s.caLoi.length} phép thử thất bại`);
  if (s.cancelled) fail(1, `${file}: ${s.cancelled} phép thử bị hủy / ngắt`);
  if (s.skipped || s.todo) fail(1, `${file}: ${s.skipped} bỏ qua, ${s.todo} todo – không được tính là đạt`);
  if (r.status !== 0 && !out.exit) fail(5, `${file}: node --test trả mã ${r.status}`);
  // So với ca gốc theo mã + vai trò
  const bo = key; for (const m of rows) { const { k, exp } = keyOf(bo, m[2]); seenKeys.set(k, { exp, ok: m[1] === 'ok', ten: m[2] }); }
  if (base) { const mine = base.filter(c => c.bo === bo); s.goc = { expect: mine.length, ran: 0, pass: 0, mat: [], doiKhaiBao: [], doiChuaKhaiBao: [] };
    for (const c of mine) { const k = `${c.bo}|${c.ma}|${c.vai}`, now = seenKeys.get(k);
      if (!now) { s.goc.mat.push(k); continue; } s.goc.ran++; if (now.ok) s.goc.pass++;
      if (c.ky_vong && now.exp !== c.ky_vong) { const ok = changes.some(d => d.bo === c.bo && d.ma === c.ma && d.vai === c.vai && d.truoc === c.ky_vong && d.sau === now.exp); (ok ? s.goc.doiKhaiBao : s.goc.doiChuaKhaiBao).push(`${k}: ${c.ky_vong} → ${now.exp}`); } }
    const keysBase = new Set(mine.map(c => `${c.bo}|${c.ma}|${c.vai}`)); s.moi = rows.map(m => keyOf(bo, m[2])).filter(x => !keysBase.has(x.k)).length;
    s.moiDat = rows.filter(m => !keysBase.has(keyOf(bo, m[2]).k) && m[1] === 'ok').length;
    if (s.goc.mat.length) { s.error = s.error || `mất ${s.goc.mat.length} ca gốc`; fail(2, `${file}: mất ca gốc ${s.goc.mat.slice(0, 5).join(', ')}`); }
    if (s.goc.doiChuaKhaiBao.length) { s.error = s.error || 'kỳ vọng đổi chưa khai báo'; fail(2, `${file}: kỳ vọng đổi chưa khai báo ${s.goc.doiChuaKhaiBao.join('; ')}`); } }
  s.ok = !s.error && !s.fail && !s.caLoi.length && !s.cancelled && !s.skipped && !s.todo && r.status === 0 && s.pass === expect;
  // Độ phủ – bằng chứng RIÊNG, không đổi kết quả phép thử
  if (key !== 'canary' || CANARY_COV) { s.bangChung = await coverage(project, key, rules); if (!s.bangChung.ok) { out.evidence = 'thieu'; console.error(`THIẾU / SAI BẰNG CHỨNG ${key}: ${s.bangChung.loi.join('; ')}`); } }
  console.log(`${s.ok ? 'ĐẠT' : 'KHÔNG ĐẠT'}  ${file}: ${s.pass}/${expect} đạt, ${s.fail} lỗi, ${s.skipped} bỏ qua, ${s.cancelled} hủy, mã ${r.status}${s.goc ? ` · ca gốc ${s.goc.pass}/${s.goc.expect}${s.goc.doiKhaiBao.length ? ` (${s.goc.doiKhaiBao.length} kỳ vọng đổi đã khai báo)` : ''} · ca mới ${s.moiDat}/${s.moi}` : ''}${s.bangChung ? ' · bằng chứng ' + (s.bangChung.ok ? 'đủ' : 'THIẾU') : ''}`);
  if (s.caLoi.length) console.log('   Ca lỗi: ' + s.caLoi.slice(0, 20).join(' | '));
  out.suites.push(s); save();
  if (!CANARY && !CANARY_COV) { mkdirSync(runDir, { recursive: true }); copyFileSync(tap, runDir + '/' + tap); for (const f of [s.bangChung?.html, s.bangChung?.json]) if (f) copyFileSync(f, runDir + '/' + f.split('/').pop()); }
}
if (!CANARY && !CANARY_COV) { const sum = (f) => out.suites.reduce((t, x) => t + (f(x) || 0), 0);
  out.totals = { goc: { pass: sum(x => x.goc && x.goc.pass), expect: sum(x => x.goc && x.goc.expect) }, moi: { pass: sum(x => x.moiDat), expect: sum(x => x.moi) }, all: { pass: sum(x => x.pass), expect: sum(x => x.expect) },
    kyVongDoi: out.suites.flatMap(x => x.goc ? x.goc.doiKhaiBao : []), caLoi: out.suites.flatMap(x => x.caLoi.map(n => x.file + ': ' + n)) };
  console.log(`TỔNG: ${out.totals.all.pass}/${out.totals.all.expect} · ca gốc 2.3.2: ${out.totals.goc.pass}/${out.totals.goc.expect} · ca mới 2.3.3: ${out.totals.moi.pass}/${out.totals.moi.expect} · commit ${commit || 'không rõ'}`); }
// Lặp M1–M4 ≥ 10 lần trên dữ liệu mới (bỏ qua bằng NO_REPEAT=1) – kết quả riêng, mọi lần đều được lưu
if (!CANARY && !CANARY_COV && !process.env.NO_REPEAT) { const rr = spawnSync(process.execPath, ['tools/repeat-concurrency.mjs'], { encoding: 'utf8', timeout: 4 * 3600e3, maxBuffer: 64 * 1024 * 1024, env: process.env });
  process.stdout.write(rr.stdout || ''); out.lapDongThoi = { ma: rr.status, tongHop: 'lap-dong-thoi/tong-hop.json' };
  if (rr.status !== 0) fail(rr.status === 2 ? 2 : 1, `lặp M1–M4: mã ${rr.status} (xem lap-dong-thoi/tong-hop.json)`); }
// M4 trong trình duyệt thật (mất mạng + tải lại trang) – tùy chọn: cài browser/ (npm ci + playwright install chromium) rồi đặt RUN_BROWSER=1
if (!CANARY && !CANARY_COV) { if (process.env.RUN_BROWSER === '1') { const rb = spawnSync(process.execPath, ['browser/m4-browser.mjs'], { encoding: 'utf8', timeout: 20 * 60e3, env: process.env });
    process.stdout.write(rb.stdout || ''); process.stderr.write(rb.stderr || ''); out.trinhDuyet = { ma: rb.status, ketQua: 'ket-qua-trinh-duyet.json' }; if (rb.status !== 0) fail(1, 'M4 trình duyệt: mã ' + rb.status); }
  else { out.trinhDuyet = 'CHƯA CHẠY – cài browser/ rồi đặt RUN_BROWSER=1'; console.log('M4 trình duyệt: CHƯA CHẠY (đặt RUN_BROWSER=1 sau khi cài browser/)'); } }
if (!out.exit && out.evidence !== 'du') { out.exit = 6; console.error('KHÔNG ĐẠT: phép thử đạt nhưng THIẾU / SAI bằng chứng độ phủ (mã 6)'); }
save();
console.log(out.exit ? `KẾT LUẬN: KHÔNG ĐẠT (mã ${out.exit}) – xem ket-qua-tong-hop.json` : 'KẾT LUẬN: TẤT CẢ BỘ KIỂM THỬ ĐẠT, đủ bằng chứng độ phủ');
process.exit(out.exit);
