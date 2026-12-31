// Thư viện chạy THEO NHÓM (GĐ 2.3.4) – dùng chung cho run-suites.mjs (điều phối) và chay-nhom.mjs (chạy 1 nhóm trong 1 Emulator riêng).
// Lý do: bộ chính 808 phép thử làm báo cáo độ phủ HTML hàng chục MB → Emulator hết bộ nhớ Java (heap.log GĐ 2.3.3). Chia nhóm ≤ GROUP_SIZE,
// mỗi nhóm 1 project giả riêng (mặc định 1 Emulator riêng) → báo cáo nhỏ, không cộng dồn bộ nhớ.
import { spawnSync } from 'node:child_process';
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
export const UID = /^(u\d+[a-z]*|ulock|k\d|b\d|ux)$/;
export const sha = f => existsSync(f) ? createHash('sha256').update(readFileSync(f)).digest('hex') : null;
export const keyOf = (bo, name) => { const t = name.split(' '), who = t.length > 1 && UID.test(t[1]) ? t[1] : ''; return { k: `${bo}|${t[0]}|${who}`, exp: who && name.includes('→ ') ? name.split('→ ').pop().trim() : '' }; };
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Liệt kê tên phép thử KHÔNG cần Emulator (thay node:test bằng mô-đun ghi tên). Trả mảng tên hoặc ném lỗi. */
export function listTests(file) {
  const r = spawnSync(process.execPath, ['--import', './tools/liet-ke/dang-ky.mjs', file], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120e3 });
  const m = (r.stdout || '').split('@@LIET_KE@@')[1]; if (!m) throw Error(`không liệt kê được phép thử của ${file}: ${(r.stderr || '').split('\n').slice(0, 3).join(' ')}`);
  return JSON.parse(m.split('\n')[0]);
}
/** Biểu thức chọn đúng các phép thử của nhóm theo tiền tố DUY NHẤT (mã ca [+ vai trò]) – ngắn, không phụ thuộc ký tự đặc biệt trong tên. */
export function patternFor(names, all) {
  const pre = n => { const t = n.split(' '); return t.length > 1 && UID.test(t[1]) ? t[0] + ' ' + t[1] : t[0]; };
  const counts = new Map(); for (const n of all) counts.set(pre(n), (counts.get(pre(n)) || 0) + 1);
  const parts = names.map(n => counts.get(pre(n)) === 1 ? esc(pre(n)) + '(?: |$)' : esc(n) + '$');
  return '^(?:' + parts.join('|') + ')';
}
export function chunk(a, n) { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; }
/** GĐ 2.3.4.1 – CHIA NHÓM THEO BỘ NHỚ: ca NẶNG (khớp `nang`, vd N100 – báo cáo độ phủ quá lớn) tách thành nhóm RIÊNG, mỗi ca 1 nhóm, đặt cuối;
 *  ca còn lại chia ≤ G. Trả [{ names, nang }]. Dùng chung cho run-suites và kiem-tra-nhom (kiểm ngoại tuyến cách chia). */
export function groupsFor(names, G, { nang = null } = {}) {
  const heavy = nang ? names.filter(n => nang.test(n)) : [], normal = names.filter(n => !heavy.includes(n));
  return [...chunk(normal, G).map(g => ({ names: g, nang: false })), ...heavy.map(n => ({ names: [n], nang: true }))];
}
/** Cấu hình chia nhóm theo bộ (dùng chung): ca nặng của bộ chính và cỡ nhóm riêng của bộ chia phiên N100. */
// GĐ 2.3.4.2: chinh-n7 (87 ca) bị kill mã 137 khi xuất độ phủ (QA 2.3.4.1 split7.sh) → N015 / N020 / N030 / N050 / N100 mỗi ca 1 PHIÊN RIÊNG.
export const GROUP_OPTS = { 'rules.test.mjs': { nang: /^N(015|020|030|050|100) / }, 'rules.n100.test.mjs': { size: 1 } };
/** Phán quyết TÁCH RIÊNG chức năng / độ phủ / lỗi bộ chạy (GĐ 2.3.4.2 – mục VIII). */
export function phanQuyet(g) {
  if (!g || g.loiChay || g.quaThoiGian || g.loiCapTep || g.tests === null || g.tests === undefined || !g.coKeHoach || g.signal) return { chucNang: 'RUNNER ERROR', doPhu: 'NOT TESTED' };
  const chucNang = g.fail === 0 && g.tests === g.pass && !g.cancelled && !g.skipped && !g.todo ? 'PASS FUNCTIONAL' : 'FAIL FUNCTIONAL';
  const doPhu = g.noCoverage ? 'NOT TESTED' : g.doPhu && g.doPhu.ok ? 'PASS COVERAGE' : 'MISSING COVERAGE';
  return { chucNang, doPhu };
}
/** Kiểm báo cáo độ phủ HTML: HTTP 200, tiêu đề "Firestore Rule Coverage Report" (chấp nhận <!DOCTYPE html> không có thẻ <html>), không phải trang lỗi, không rỗng. */
export function htmlOk(status, t) {
  const loi = [], head = t.slice(0, 4000);
  if (status !== 200) loi.push('HTML HTTP ' + status);
  else { if (!(/^\s*<!DOCTYPE html>/i.test(t) || /<html[\s>]/i.test(head))) loi.push('HTML không bắt đầu bằng <!DOCTYPE html> / <html>');
    if (!/<title>\s*Firestore Rule Coverage Report\s*<\/title>/i.test(head)) loi.push('HTML thiếu tiêu đề "Firestore Rule Coverage Report"');
    if (/INTERNAL|heap space|OutOfMemory|Exception/.test(head)) loi.push('HTML là trang lỗi (INTERNAL / heap / Exception)');
    if (t.length < 1000) loi.push('HTML rỗng / quá ngắn (' + t.length + ' byte)'); }
  return loi;
}
/** Lấy + kiểm bằng chứng độ phủ của 1 project: HTML (htmlOk) + JSON (đọc được, rules.files[0].content TRÙNG BYTE tệp Rules của bộ, có report). */
// Sửa lỗi sau QA 2.3.4.2: N100 gốc (chinh-n12-nang) → Emulator trả HTTP 500 cho cả HTML và JSON độ phủ. Thử lại 3 lần (chờ 5 s / 15 s), ghi mã HTTP TỪNG lần
// (ev.lanThu); GĐ 2.3.4.3: lỗi ≠ 200 lưu NỘI DUNG phản hồi (≤ 800 ký tự – thường là tên ngoại lệ Java như StackOverflowError / OutOfMemoryError) + JAVA_TOOL_OPTIONS đang dùng,
// để phân biệt giới hạn công cụ với lỗi Rules. Vẫn lỗi → MISSING COVERAGE cho đúng nhóm đó. Bằng chứng độ phủ của 5 phiên N100 tách riêng (rules.n100.test.mjs) giữ tên riêng, KHÔNG thay thế.
const layLai = async (url, ev, ten) => { let r, t; for (let i = 0; i < 3; i++) { if (i) await new Promise(z => setTimeout(z, i === 1 ? 5000 : 15000));
  try { r = await fetch(url); t = await r.text(); ev.lanThu.push({ ten, lan: i + 1, http: r.status, bytes: t.length, ...(r.status !== 200 ? { noiDungLoi: t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 800), javaToolOptions: process.env.JAVA_TOOL_OPTIONS || null } : {}) }); if (r.status === 200) break; } catch (e) { ev.lanThu.push({ ten, lan: i + 1, loi: e.message }); r = null; } }
  if (!r) throw Error('không kết nối được'); return { status: r.status, text: () => t }; };
export async function coverage(host, project, rulesFile, dir, tag) {
  const ev = { project, html: null, json: null, ok: false, loi: [], lanThu: [] }, rulesText = readFileSync(rulesFile, 'utf8');
  try { const r = await layLai(`http://${host}/emulator/v1/projects/${project}:ruleCoverage.html`, ev, 'html'), t = r.text(), l = htmlOk(r.status, t);
    if (l.length) ev.loi.push(...l); else { ev.html = join(dir, tag + '.rule-coverage.html'); writeFileSync(ev.html, t); ev.htmlBytes = t.length; ev.htmlSha = createHash('sha256').update(t).digest('hex'); } }
  catch (e) { ev.loi.push('HTML: ' + e.message); }
  try { const r = await layLai(`http://${host}/emulator/v1/projects/${project}:ruleCoverage`, ev, 'json'), t = r.text();
    if (r.status !== 200) ev.loi.push('JSON HTTP ' + r.status);
    else { let j; try { j = JSON.parse(t); } catch { ev.loi.push('JSON không đọc được'); }
      if (j) { const src = j.rules && j.rules.files && j.rules.files[0] && j.rules.files[0].content;
        if (typeof src !== 'string') ev.loi.push('JSON thiếu rules.files[0].content');
        else if (src !== rulesText) ev.loi.push('JSON: Rules trong báo cáo KHÁC ' + rulesFile + ' (sai bộ / sai phiên bản)');
        else if (!j.report) ev.loi.push('JSON thiếu report');
        else { ev.json = join(dir, tag + '.rule-coverage.json'); writeFileSync(ev.json, t); ev.rulesSha = createHash('sha256').update(src).digest('hex'); } } } }
  catch (e) { ev.loi.push('JSON: ' + e.message); }
  ev.ok = !!(ev.html && ev.json && !ev.loi.length); return ev;
}
/** Chạy 1 nhóm trên Emulator `host` (đang chạy). Ghi TAP + ket-qua-nhom.json vào spec.dir. */
export async function execGroup(spec, host) {
  const g = { ...spec, host, batDau: new Date().toISOString(), sha256Rules: sha(spec.rules), sha256Test: sha(spec.file) }; mkdirSync(spec.dir, { recursive: true });
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-timeout=180000', '--test-name-pattern=' + spec.pattern, spec.file],
    { encoding: 'utf8', timeout: spec.timeoutMs, maxBuffer: 256 * 1024 * 1024, env: { ...process.env, FIRESTORE_EMULATOR_HOST: host, TEST_PROJECT: spec.project } });
  const tap = (r.stdout || '') + (r.stderr ? '\n# STDERR\n' + r.stderr.split('\n').map(l => '# ' + l).join('\n') : ''); g.tap = join(spec.dir, 'ket-qua.tap'); writeFileSync(g.tap, tap);
  g.maThoat = r.status; g.signal = r.signal; g.quaThoiGian = !!(r.error && r.error.code === 'ETIMEDOUT') || r.signal === 'SIGTERM';
  const num = k => { const m = (r.stdout || '').match(new RegExp('^# ' + k + ' (\\d+)$', 'm')); return m ? +m[1] : null; };
  Object.assign(g, { tests: num('tests'), pass: num('pass'), fail: num('fail'), cancelled: num('cancelled'), skipped: num('skipped'), todo: num('todo') });
  const base2 = spec.file.split(/[\\/]/).pop();
  g.coKeHoach = /^1\.\.(\d+)$/m.test(r.stdout || ''); g.keHoach = g.coKeHoach ? +(r.stdout.match(/^1\.\.(\d+)$/m)[1]) : null;
  g.loiCapTep = new RegExp('^(not )?ok \\d+ - (\\S*[\\\\/])?' + esc(base2) + '$', 'm').test(r.stdout || '');
  g.rows = [...(r.stdout || '').matchAll(/^(not ok|ok) \d+ - (.*)$/mg)].filter(m => !m[2].endsWith(base2)).map(m => ({ ok: m[1] === 'ok', ten: m[2].replace(/ # (SKIP|TODO).*$/, ''), skip: / # (SKIP|TODO)/.test(m[2]) }));
  g.ketThuc = new Date().toISOString(); g.noCoverage = !!spec.noCoverage;
  // GĐ 2.3.4.2: LƯU KẾT QUẢ CHỨC NĂNG TRƯỚC (TAP + SHA-256 + mã thoát + JSON) rồi mới xuất độ phủ trong TIẾN TRÌNH RIÊNG:
  // nếu bước độ phủ bị kill (137 / hết bộ nhớ / HTTP 500) thì kết quả chức năng vẫn còn nguyên, phán quyết = MISSING COVERAGE, không mất 87 ca như chinh-n7 (QA 2.3.4.1).
  g.tapSha = sha(g.tap); g.phanQuyet = phanQuyet({ ...g, doPhu: null, noCoverage: true }); writeFileSync(join(spec.dir, 'ket-qua-chuc-nang.json'), JSON.stringify({ ...g, rows: g.rows }, null, 1));
  if (!spec.noCoverage && !g.quaThoiGian) {
    const c = spawnSync(process.execPath, [fileURLToPath(new URL('./lay-do-phu.mjs', import.meta.url)), host, spec.project, spec.rules, spec.dir, spec.key + '-n' + spec.n],
      { encoding: 'utf8', timeout: +(process.env.COVERAGE_TIMEOUT_MS || 15 * 60e3), maxBuffer: 16 * 1024 * 1024 });
    try { g.doPhu = JSON.parse(readFileSync(join(spec.dir, 'do-phu.json'), 'utf8')); } catch { g.doPhu = { ok: false, loi: [`tiến trình xuất độ phủ dừng bất thường (mã ${c.status}, tín hiệu ${c.signal || '-'}) – kết quả chức năng đã lưu trước`] }; }
    g.doPhu.maTienTrinh = c.status; g.doPhu.tinHieu = c.signal || null;
    if (g.doPhu.rulesSha && g.doPhu.rulesSha !== g.sha256Rules) { g.doPhu.ok = false; g.doPhu.loi = [...(g.doPhu.loi || []), 'SHA-256 Rules trong báo cáo độ phủ khác Rules của bộ (sai phiên bản)']; } }
  g.phanQuyet = phanQuyet(g);
  writeFileSync(join(spec.dir, 'ket-qua-nhom.json'), JSON.stringify({ ...g, rows: g.rows }, null, 1));
  return g;
}
