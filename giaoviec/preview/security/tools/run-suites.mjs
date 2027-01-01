// Chạy các bộ kiểm thử Rules và quyết định ĐẠT / KHÔNG ĐẠT chặt chẽ – GĐ 2.3.4 (chạy THEO NHÓM, chống tràn bộ nhớ Emulator).
// • Liệt kê tên phép thử KHÔNG cần Emulator (tools/liet-ke) → so số lượng kỳ vọng TRƯỚC khi chạy.
// • Chia mỗi bộ thành nhóm ≤ GROUP_SIZE (mặc định 120); mỗi nhóm 1 project giả riêng demo-arcotek-<bộ>-n<k>.
//   Mặc định mỗi nhóm chạy trong 1 Emulator RIÊNG (firebase emulators:exec) – bộ nhớ không cộng dồn. Nếu đã ở trong emulators:exec
//   (FIRESTORE_EMULATOR_HOST có sẵn) thì dùng Emulator đó (chế độ "sẵn có").
// • Mỗi nhóm lưu: project, commit, SHA-256 Rules + tệp kiểm thử, danh sách ca, TAP, mã thoát, độ phủ HTML + JSON, giờ bắt đầu / kết thúc.
// • Tổng hợp: không thiếu / không trùng / không thừa ca, không bỏ qua / todo / hủy, không mất lỗi, không đổi kỳ vọng chưa khai báo
//   (so 852 ca gốc 2.3.2 + 987 ca của 2.3.3 theo mã + vai trò + kỳ vọng). 987 phép thử cũ và phép thử mới GĐ 2.3.4 ĐẾM RIÊNG.
// • Độ phủ: HTTP 200; HTML có tiêu đề "Firestore Rule Coverage Report" (chấp nhận <!DOCTYPE html> không có <html>), không phải trang lỗi;
//   JSON đọc được và rules.files[0].content TRÙNG BYTE tệp Rules của bộ.
// Mã thoát: 0 đạt · 1 có phép thử không đạt / bỏ qua / hủy · 2 sai số lượng / thiếu / trùng / mất ca gốc / kỳ vọng đổi chưa khai báo
//           · 3 Emulator chưa khởi động (chế độ sẵn có) · 4 quá thời gian · 5 lỗi khác · 6 phép thử đạt nhưng THIẾU / SAI bằng chứng độ phủ
import { spawnSync } from 'node:child_process';
import { writeFileSync, existsSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { listTests, patternFor, chunk, groupsFor, GROUP_OPTS, execGroup, keyOf, sha, phanQuyet } from './nhom-lib.mjs';
const OLD = [   // [tệp, khóa bộ, số phép thử, Rules] – 987 phép thử của GĐ 2.3.3 (852 ca gốc 2.3.2 + 135 ca mới 2.3.3)
  ['rules.test.mjs', 'chinh', 808, 'firestore.rules'], ['rules.q1r.test.mjs', 'q1r', 104, 'firestore.rules.q1r'], ['rules.maint.test.mjs', 'bao-tri', 48, 'firestore.rules.maint'],
  ['rules.concurrency.test.mjs', 'dong-thoi', 10, 'firestore.rules'], ['rules.chotso.test.mjs', 'chot-so', 17, 'firestore.rules.chotso'] ];
const NEW234 = [ ['rules.xoa.test.mjs', 'xoa', 18, 'firestore.rules'], ['rules.ketnoi.test.mjs', 'ket-noi', 9, 'firestore.rules'], ['rules.danhmuc.test.mjs', 'danh-muc', 9, 'firestore.rules'] ];   // ket-noi: K01–K08 (2.3.4) + K09 kiểm phạm vi (2.3.4.1)
const NEW2341 = [ ['rules.theodoi.test.mjs', 'theo-doi', 12, 'firestore.rules'], ['rules.trangthai.test.mjs', 'trang-thai', 4, 'firestore.rules'], ['rules.n100.test.mjs', 'n100-phien', 5, 'firestore.rules'] ];   // n100-phien: độ phủ N100 chia 5 phiên (mỗi phiên 1 nhóm)   // GĐ 2.3.4.1: dấu thay đổi máy chủ _u (P0-01)
const NEW2351 = [ ['rules.taichinh.test.mjs', 'tai-chinh-p0', 50, 'firestore.rules'] ];   // 2.3.5.3: 29 ca gốc (2.3.5.2) + 21 ca mới TCH-DC-C, TCH-CP-*, TCH-SD-* (báo riêng). Trước: 2.3.5.2: 26 ca gốc + 3 ca đối chứng mới TCH-DC-* (kiem-ket-qua.mjs báo RIÊNG, không cộng vào 26)   // GĐ 2.3.5.1: P0 rò rỉ tài chính (8 vai trò trước/sau khôi phục, tái hiện + chuyển đổi dữ liệu cũ, ghi) + E3 memberUids
const CANARY = process.argv.includes('--canary'), CANARY_COV = process.argv.includes('--canary-cov'), CAN = CANARY || CANARY_COV;
const SUITES = CAN ? [[process.env.CANARY_FILE || 'canary/canary.test.mjs', 'canary', +(process.env.CANARY_EXPECT || 3), process.env.CANARY_RULES || 'firestore.rules', 'canary']]
  : [...OLD.map(s => [...s, 'cu']), ...NEW234.map(s => [...s, 'moi234']), ...NEW2341.map(s => [...s, 'moi2341']), ...NEW2351.map(s => [...s, 'moi2351'])];
const BASE232 = process.env.BASELINE_FILE || 'baseline/ca-goc-2.3.2.json', CH233 = process.env.CHANGES_FILE || 'baseline/ky-vong-doi-2.3.3.json';
const BASE233 = CAN ? null : 'baseline/ca-goc-2.3.3.json', CH234 = 'baseline/ky-vong-doi-2.3.4.json';
const GROUP = +(process.env.GROUP_SIZE || 120), TIMEOUT_MS = +(process.env.SUITE_TIMEOUT_MS || 30 * 60e3);
const MODE = process.env.FIRESTORE_EMULATOR_HOST || CAN ? 'san-co' : 'moi-nhom', host = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const commit = (() => { if (process.env.GIT_COMMIT) return process.env.GIT_COMMIT; try { const r = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }); if (r.status === 0) return r.stdout.trim(); } catch {} return existsSync('COMMIT.txt') ? readFileSync('COMMIT.txt', 'utf8').trim() : null; })();
const stamp = new Date().toISOString().replace(/[:.]/g, '-'), runDir = CAN ? 'lan-chay-canary/' + stamp : 'lan-chay/' + stamp;
const out = { at: new Date().toISOString(), mode: MODE, groupSize: GROUP, host, node: process.version, platform: process.platform, commit, runDir, sha256: {}, suites: [], exit: 0, evidence: 'du' };
const fail = (code, msg) => { out.exit = out.exit || code; console.error('KHÔNG ĐẠT: ' + msg); };
const save = () => { mkdirSync(runDir, { recursive: true }); writeFileSync(join(runDir, 'ket-qua-tong-hop.json'), JSON.stringify(out, null, 1)); writeFileSync('ket-qua-tong-hop.json', JSON.stringify(out, null, 1)); };
for (const f of ['firestore.rules', 'firestore.rules.q1r', 'firestore.rules.maint', 'firestore.rules.chotso', 'firestore.rules.tpl', 'model/perm-model.js', 'model/receipt-core.js', 'package-lock.json', 'tools/run-suites.mjs', 'tools/nhom-lib.mjs', BASE232, CH233, BASE233, CH234, ...SUITES.map(x => x[0])].filter(Boolean)) out.sha256[f] = sha(f);
const J = f => f && existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
const base232 = !CAN || process.env.BASELINE_FILE ? (J(BASE232) || {}).ca || null : [], ch233 = (J(CH233) || {}).doi || [];
const base233 = BASE233 ? (J(BASE233) || {}).ca || null : [], ch234 = (J(CH234) || {}).doi || [];
if (base232 === null) fail(2, 'thiếu tệp ca gốc ' + BASE232); if (base233 === null) fail(2, 'thiếu tệp ca 2.3.3 ' + BASE233);
if (MODE === 'san-co') { try { const r = await fetch(`http://${host}/`); if (!r.ok) throw Error('HTTP ' + r.status); } catch (e) { fail(3, `Emulator chưa khởi động tại ${host} (${e.message})`); save(); process.exit(3); } }
const seen = new Map();
for (const [file, key, expect, rules, nhom] of SUITES) {
  const s = { file, key, nhom, expect, rules, sha256Rules: sha(rules), sha256Test: sha(file), groups: [], ok: false, caLoi: [], mat: [], trung: [], thua: [] };
  out.suites.push(s);
  if (!existsSync(file) || !existsSync(rules)) { s.error = 'thiếu tệp'; fail(2, `${file}: thiếu tệp ${!existsSync(file) ? file : rules}`); save(); continue; }
  let names; try { names = listTests(file); } catch (e) { s.error = e.message; fail(2, `${file}: ${e.message}`); save(); continue; }
  s.listed = names.length; if (names.length !== expect) { s.error = `liệt kê ${names.length} phép thử ≠ kỳ vọng ${expect}`; fail(2, `${file}: ${s.error}`); }
  if (new Set(names).size !== names.length) { s.error = 'tên phép thử trùng nhau'; fail(2, `${file}: ${s.error}`); }
  const go = GROUP_OPTS[file] || {}, groupsX = CAN ? chunk(names, Math.max(1, +(process.env.GROUP_SIZE || 1000))).map(g => ({ names: g, nang: false })) : groupsFor(names, go.size || GROUP, go), groups = groupsX.map(g => g.names);
  for (const [i, gn] of groups.entries()) {
    const nang = groupsX[i].nang, n = i + 1, project = `demo-arcotek-${key}-n${n}`.slice(0, 30), dir = join(runDir, `${key}-n${n}${nang ? '-nang' : ''}`);
    const spec = { file, key, n, rules, project, names: gn, pattern: patternFor(gn, names), dir, timeoutMs: TIMEOUT_MS, commit, noCoverage: key === 'canary' && !CANARY_COV };
    let g;
    if (MODE === 'san-co') g = await execGroup(spec, host);
    else { mkdirSync(dir, { recursive: true }); const sp = join(dir, 'spec.json'); writeFileSync(sp, JSON.stringify(spec));
      const r = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['firebase', 'emulators:exec', '--only', 'firestore', '--project', project, `node tools/chay-nhom.mjs "${sp}"`],
        { encoding: 'utf8', timeout: TIMEOUT_MS + 5 * 60e3, maxBuffer: 256 * 1024 * 1024, shell: process.platform === 'win32', env: { ...process.env, JAVA_TOOL_OPTIONS: nang ? '-Xmx' + (process.env.JAVA_HEAP_NANG || '6g') : (process.env.JAVA_TOOL_OPTIONS || '-Xmx4g') } });   // nhóm nặng: heap lớn hơn, 1 ca / nhóm
      writeFileSync(join(dir, 'emulator.log'), (r.stdout || '') + (r.stderr || ''));
      g = J(join(dir, 'ket-qua-nhom.json')) || (J(join(dir, 'ket-qua-chuc-nang.json')) && { ...J(join(dir, 'ket-qua-chuc-nang.json')), doPhu: { ok: false, loi: ['Emulator / tiến trình độ phủ dừng sau khi đã lưu kết quả chức năng (mã ' + r.status + ')'] } }) || { ...spec, rows: [], loiChay: 'không có ket-qua-nhom.json (Emulator không khởi động / bị ngắt) – mã ' + r.status, maThoat: r.status }; }
    const rec = { n, nang, project, ca: gn.length, batDau: g.batDau, ketThuc: g.ketThuc, maThoat: g.maThoat, tap: g.tap, tests: g.tests, pass: g.pass, fail: g.fail, skipped: g.skipped, todo: g.todo, cancelled: g.cancelled,
      sha256Rules: g.sha256Rules, sha256Test: g.sha256Test, tapSha: g.tapSha || null, commit, phanQuyet: phanQuyet(g), doPhu: g.doPhu ? { ok: g.doPhu.ok, loi: g.doPhu.loi, html: g.doPhu.html, json: g.doPhu.json, htmlBytes: g.doPhu.htmlBytes, rulesSha: g.doPhu.rulesSha } : null };
    s.groups.push(rec);
    if (g.loiChay) { s.error = s.error || g.loiChay; fail(2, `${file} nhóm ${n}: ${g.loiChay}`); }
    else if (g.quaThoiGian) { s.error = s.error || 'quá thời gian'; fail(4, `${file} nhóm ${n}: quá thời gian`); }
    else if (g.loiCapTep) { s.error = s.error || 'tệp kiểm thử kết thúc bất thường'; fail(2, `${file} nhóm ${n}: tệp kiểm thử kết thúc bất thường (không có kết quả từng phép thử)`); }
    else if (g.tests === null || !g.coKeHoach) { s.error = s.error || 'thiếu kết quả tổng hợp'; fail(2, `${file} nhóm ${n}: thiếu kết quả tổng hợp (bị ngắt giữa chừng?)`); }
    else if (g.keHoach !== g.tests || g.tests !== gn.length) { s.error = s.error || `nhóm ${n}: chạy ${g.tests}/${gn.length}`; fail(2, `${file} nhóm ${n}: kế hoạch ${g.keHoach}, chạy ${g.tests}, nhóm có ${gn.length} ca`); }
    if (g.cancelled) fail(1, `${file} nhóm ${n}: ${g.cancelled} phép thử bị hủy`);
    if (g.skipped || g.todo) fail(1, `${file} nhóm ${n}: ${g.skipped} bỏ qua, ${g.todo} todo – không được tính là đạt`);
    if (g.maThoat !== 0 && !g.fail && !out.exit) fail(5, `${file} nhóm ${n}: node --test trả mã ${g.maThoat}`);
    (out.phanQuyet = out.phanQuyet || {})[rec.phanQuyet.chucNang] = (out.phanQuyet[rec.phanQuyet.chucNang] || 0) + gn.length; out.phanQuyet[rec.phanQuyet.doPhu + ' (nhóm)'] = (out.phanQuyet[rec.phanQuyet.doPhu + ' (nhóm)'] || 0) + 1;
    if (rec.doPhu && !rec.doPhu.ok) { out.evidence = 'thieu'; console.error(`THIẾU / SAI BẰNG CHỨNG ${key}-n${n}: ${rec.doPhu.loi.join('; ')}`); }
    for (const row of g.rows || []) { if (!gn.includes(row.ten)) s.thua.push(row.ten); if (seen.has(key + '|' + row.ten)) s.trung.push(row.ten); seen.set(key + '|' + row.ten, row);
      if (!row.ok) s.caLoi.push(row.ten); }
    console.log(`  ${key} nhóm ${n}/${groups.length} (${project}): ${g.pass ?? '?'}/${gn.length} đạt, ${g.fail ?? '?'} lỗi, mã ${g.maThoat} · ${rec.phanQuyet.chucNang} · ${rec.phanQuyet.doPhu}`);
    save();
  }
  s.mat = names.filter(nm => !seen.has(key + '|' + nm));
  if (s.mat.length) { s.error = s.error || `thiếu ${s.mat.length} ca`; fail(2, `${file}: thiếu kết quả ${s.mat.length} ca (${s.mat.slice(0, 3).join(' | ')})`); }
  if (s.trung.length) { s.error = s.error || 'trùng ca'; fail(2, `${file}: ${s.trung.length} ca chạy hai lần`); }
  if (s.thua.length) { s.error = s.error || 'thừa ca'; fail(2, `${file}: ${s.thua.length} ca không thuộc nhóm`); }
  if (s.caLoi.length) fail(1, `${file}: ${s.caLoi.length} phép thử thất bại`);
  s.pass = names.filter(nm => (seen.get(key + '|' + nm) || {}).ok && !(seen.get(key + '|' + nm) || {}).skip).length;
  // so ca gốc 2.3.2 (852) + ca 2.3.3 (987) theo mã + vai trò + kỳ vọng
  const cmp = (base, changes, label) => { if (!base) return null; const mine = base.filter(c => c.bo === key); const r = { expect: mine.length, ran: 0, pass: 0, mat: [], doiKhaiBao: [], doiChuaKhaiBao: [] };
    const now = new Map(); for (const nm of names) { const kk = keyOf(key, nm); const row = seen.get(key + '|' + nm); now.set(kk.k, { exp: kk.exp, ok: row ? row.ok : false, ran: !!row }); }
    for (const c of mine) { const k = `${c.bo}|${c.ma}|${c.vai}`, x = now.get(k); if (!x) { r.mat.push(k); continue; } if (x.ran) r.ran++; if (x.ok) r.pass++;
      if (c.ky_vong && x.exp !== c.ky_vong) { const ok = changes.some(d => d.bo === c.bo && d.ma === c.ma && d.vai === c.vai && d.truoc === c.ky_vong && d.sau === x.exp); (ok ? r.doiKhaiBao : r.doiChuaKhaiBao).push(`${k}: ${c.ky_vong} → ${x.exp}`); } }
    if (r.mat.length) { s.error = s.error || `mất ${r.mat.length} ca ${label}`; fail(2, `${file}: mất ca ${label} ${r.mat.slice(0, 5).join(', ')}`); }
    if (r.doiChuaKhaiBao.length) { s.error = s.error || 'kỳ vọng đổi chưa khai báo'; fail(2, `${file}: kỳ vọng đổi chưa khai báo (${label}) ${r.doiChuaKhaiBao.join('; ')}`); }
    return r; };
  s.goc232 = cmp(base232, ch233, 'gốc 2.3.2'); s.ca233 = nhom === 'cu' ? cmp(base233, ch234, '2.3.3') : null;
  s.ok = !s.error && !s.caLoi.length && s.pass === expect && s.groups.every(g => g.maThoat === 0 && !g.skipped && !g.todo && !g.cancelled);
  console.log(`${s.ok ? 'ĐẠT' : 'KHÔNG ĐẠT'}  ${file} [${nhom}]: ${s.pass}/${expect} đạt trong ${s.groups.length} nhóm${s.goc232 ? ` · ca gốc 2.3.2 ${s.goc232.pass}/${s.goc232.expect}` : ''}${s.ca233 ? ` · ca 2.3.3 ${s.ca233.pass}/${s.ca233.expect}` : ''}`);
  if (s.caLoi.length) console.log('   Ca lỗi: ' + s.caLoi.slice(0, 20).join(' | '));
  save();
}
if (!CAN) { const pick = f => out.suites.filter(f), sum = (a, f) => a.reduce((t, x) => t + (f(x) || 0), 0), cu = pick(x => x.nhom === 'cu'), moi = pick(x => x.nhom === 'moi234');
  out.totals = { cu987: { pass: sum(cu, x => x.pass), expect: sum(cu, x => x.expect) }, moi234: { pass: sum(moi, x => x.pass), expect: sum(moi, x => x.expect) }, moi2341: { pass: sum(pick(x => x.nhom === 'moi2341'), x => x.pass), expect: sum(pick(x => x.nhom === 'moi2341'), x => x.expect) },
    goc232: { pass: sum(cu, x => x.goc232 && x.goc232.pass), expect: sum(cu, x => x.goc232 && x.goc232.expect) }, ca233: { pass: sum(cu, x => x.ca233 && x.ca233.pass), expect: sum(cu, x => x.ca233 && x.ca233.expect) },
    nhom: sum(out.suites, x => x.groups.length), kyVongDoi: out.suites.flatMap(x => x.goc232 ? x.goc232.doiKhaiBao : []), caLoi: out.suites.flatMap(x => x.caLoi.map(n => x.file + ': ' + n)) };
  console.log(`TỔNG: 987 phép thử cũ ${out.totals.cu987.pass}/${out.totals.cu987.expect} · mới GĐ 2.3.4 ${out.totals.moi234.pass}/${out.totals.moi234.expect} (gồm K09 của 2.3.4.1) · mới GĐ 2.3.4.1 ${out.totals.moi2341.pass}/${out.totals.moi2341.expect} · ca gốc 2.3.2 ${out.totals.goc232.pass}/${out.totals.goc232.expect} · ${out.totals.nhom} nhóm · commit ${commit || 'không rõ'}`); }
// Lặp M1–M4 ≥ 10 lần (bỏ qua bằng NO_REPEAT=1) và M4 trình duyệt (RUN_BROWSER=1) – cần Emulator: chạy trong 1 emulators:exec riêng ở chế độ "mỗi nhóm"
const inEmu = cmd => MODE === 'san-co' ? spawnSync(process.execPath, cmd, { encoding: 'utf8', timeout: 4 * 3600e3, maxBuffer: 64 * 1024 * 1024, env: process.env })
  : spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['firebase', 'emulators:exec', '--only', 'firestore', '--project', 'demo-arcotek-lap', 'node ' + cmd.join(' ')], { encoding: 'utf8', timeout: 4 * 3600e3, maxBuffer: 64 * 1024 * 1024, shell: process.platform === 'win32', env: process.env });
if (!CAN && !process.env.NO_REPEAT) { const rr = inEmu(['tools/repeat-concurrency.mjs']); process.stdout.write(rr.stdout || ''); out.lapDongThoi = { ma: rr.status, tongHop: 'lap-dong-thoi/tong-hop.json' };
  if (rr.status !== 0) fail(rr.status === 2 ? 2 : 1, `lặp M1–M4: mã ${rr.status} (xem lap-dong-thoi/tong-hop.json)`); }
if (!CAN) { if (process.env.RUN_BROWSER === '1') { const rb = inEmu(['browser/m4-browser.mjs']); process.stdout.write(rb.stdout || ''); out.trinhDuyet = { ma: rb.status, ketQua: 'ket-qua-trinh-duyet.json' }; if (rb.status !== 0) fail(1, 'M4 trình duyệt: mã ' + rb.status); }
  else { out.trinhDuyet = 'CHƯA CHẠY – cài browser/ rồi đặt RUN_BROWSER=1'; console.log('M4 trình duyệt: CHƯA CHẠY (đặt RUN_BROWSER=1 sau khi cài browser/)'); } }
// GĐ 2.3.4.1: TÁCH LOẠI KẾT QUẢ – lỗi xuất độ phủ KHÔNG che kết quả chức năng và ngược lại; mỗi loại báo riêng
if (!CAN) { const pick = ks => out.suites.filter(x => ks.includes(x.key)), tot = a => ({ dat: a.reduce((t, x) => t + (x.pass || 0), 0), kyVong: a.reduce((t, x) => t + x.expect, 0), bo: a.map(x => x.key) });
  const G = out.suites.flatMap(x => x.groups.map(g => ({ bo: x.key, n: g.n, nang: !!g.nang, doPhu: g.doPhu })));
  out.phanLoai = { quyenRules: tot(pick(['chinh', 'q1r', 'bao-tri', 'chot-so', 'xoa', 'danh-muc', 'theo-doi', 'trang-thai'])), chucNangTichHop: tot(pick(['dong-thoi', 'ket-noi', 'n100-phien'])),
    doPhu: { nhomDu: G.filter(g => g.doPhu && g.doPhu.ok).length, nhomThieu: G.filter(g => g.doPhu && !g.doPhu.ok).map(g => ({ bo: g.bo, nhom: g.n, nang: g.nang, loi: g.doPhu.loi })), ghiChu: 'Nhóm NẶNG (N100 gốc) có thể không xuất được báo cáo do giới hạn bộ nhớ của Emulator – độ phủ thay thế: bộ n100-phien (5 phiên). Không coi là đủ bằng chứng.' },
    lapDongThoi: out.lapDongThoi || 'CHƯA CHẠY', trinhDuyet: out.trinhDuyet || 'CHƯA CHẠY (đặt RUN_BROWSER=1)' };
  console.log(`PHÂN LOẠI: quyền / Rules ${out.phanLoai.quyenRules.dat}/${out.phanLoai.quyenRules.kyVong} · chức năng / tích hợp ${out.phanLoai.chucNangTichHop.dat}/${out.phanLoai.chucNangTichHop.kyVong} · độ phủ ĐỦ ${out.phanLoai.doPhu.nhomDu} nhóm, THIẾU ${out.phanLoai.doPhu.nhomThieu.length} nhóm${out.phanLoai.doPhu.nhomThieu.length ? ' (' + out.phanLoai.doPhu.nhomThieu.map(g => g.bo + '-n' + g.nhom + (g.nang ? ' nặng' : '')).join(', ') + ')' : ''} · trình duyệt: ${typeof out.phanLoai.trinhDuyet === 'string' ? out.phanLoai.trinhDuyet : 'mã ' + out.phanLoai.trinhDuyet.ma}`); save(); }
if (!out.exit && out.evidence !== 'du') { out.exit = 6; console.error('KHÔNG ĐẠT: phép thử đạt nhưng THIẾU / SAI bằng chứng độ phủ (mã 6)'); }
save();
console.log(out.exit ? `KẾT LUẬN: KHÔNG ĐẠT (mã ${out.exit}) – xem ${runDir}/ket-qua-tong-hop.json` : 'KẾT LUẬN: TẤT CẢ BỘ KIỂM THỬ ĐẠT, đủ bằng chứng độ phủ');
process.exit(out.exit);
