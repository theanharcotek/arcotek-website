// LỆNH firebase GIẢ cho tự kiểm bộ chạy chay-e-2352.sh / chay-e-2353.sh – KHÔNG chạy Emulator. Kịch bản qua biến FAKE_KB. Ghi nhật ký lệnh gọi vào GOI_LOG.
import { writeFileSync, appendFileSync, mkdirSync } from 'node:fs'; import { dirname, join } from 'node:path';
import { KY_VONG_E1 } from '../kiem-ket-qua.mjs';
const a = process.argv.slice(2), cmd = a[a.length - 1] || '', KB = process.env.FAKE_KB || 'tot', proj = (a[a.indexOf('--project') + 1] || '');
if (a[0] === '--version') { console.log('13.99.0-gia'); process.exit(0); }
if (process.env.GOI_LOG) appendFileSync(process.env.GOI_LOG, a.join(' ') + '\n');
const sleep = s => new Promise(r => setTimeout(r, s * 1000));
if (KB === 'qua-thoi-gian' || KB === 'ngat') await sleep(6);
if (KB === 'emu-chua-chay') { console.error('Error: Could not start Firestore Emulator, port taken. ECONNREFUSED 127.0.0.1:8197'); process.exit(1); }
console.log('i  firestore: Firestore Emulator logging to firestore-debug.log (cloud-firestore-emulator-v1.19.8-gia)');
let m;
// GĐ 2.3.5.4 – nhóm tài chính: --test-name-pattern="…" rules.taichinh.test.mjs > "…nhomN.tap"
if ((m = cmd.match(/--test-name-pattern="([^"]+)" (\S+) > "([^"]+)"/))) { const pat = new RegExp(m[1]), out = m[3], n = +(out.match(/nhom(\d)\.tap$/) || [0, 0])[1];
  const TEN = [...['bgd', 'qlct', 'kt', 'kho', 'tk', 'tc', 'hs', 'sys'].flatMap(u => [`TCH-M-u-${u}`, `TCH-R-u-${u}`, `TCH-SD-M-u-${u}`, `TCH-SD-R-u-${u}`]), 'TCH-L1', 'TCH-L2', 'TCH-W1', 'TCH-W2', 'TCH-W3', 'TCH-W4', 'TCH-W5',
    'TCH-E3a', 'TCH-E3b', 'TCH-E3c', 'TCH-DC-R', 'TCH-DC-T', 'TCH-DC-W', 'TCH-DC-C', 'TCH-CP-W4', 'TCH-CP-E3b', 'TCH-CP-P', 'TCH-CP-E3c'];
  if (KB === 'thieu-nhom' && n === 3) process.exit(0);   // nhóm 3 không sinh TAP (hết bộ nhớ giả)
  let ds = TEN.filter(t => pat.test(t)); if (KB === 'trung-nhom' && n === 4) ds = [...ds, 'TCH-CP-W4'];
  const l = ['TAP version 13']; let i = 0; for (const t of ds) l.push(`ok ${++i} - ${t}`);
  if (KB === 'loi-danh-gia' && n === 2) l.splice(2, 0, "# PERMISSION_DENIED: evaluation error at L97:24 for 'update' @ L97, false for 'create' @ L96");
  l.push(`1..${i}`, `# tests ${i}`, `# pass ${i}`, '# fail 0', '# cancelled 0', '# skipped 0', '# todo 0'); mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, l.join('\n') + '\n'); process.exit(0); }
if ((m = cmd.match(/--test-reporter=tap (\S+) > "([^"]+)"/))) { const f = m[1], kv = KY_VONG_E1[f]; let n = kv.goc, nm = kv.moi || 0; const l = ['TAP version 13'];
  if (KB === 'thieu-ca' && f === 'rules.test.mjs') n--; let i = 0;
  for (let k = 0; k < n; k++) l.push(`ok ${++i} - ${f === 'rules.taichinh.test.mjs' ? 'TCH-GOC-' : 'CA-'}${k}` + (KB === 'bo-qua' && f === 'rules.xoa.test.mjs' && k === 0 ? ' # SKIP' : ''));
  for (let k = 0; k < nm; k++) l.push(`ok ${++i} - TCH-SD-M-${k}`);
  if (KB === 'tran1000' && f === 'rules.test.mjs') l.splice(3, 0, "# evaluation error at L447:24 for 'create' @ L447, Unable to evaluate the expression as the maximum of 1000 expressions to evaluate has been reached. for 'create' @ L449");
  l.push(`1..${i}`, `# tests ${i}`, `# pass ${i - (KB === 'bo-qua' && f === 'rules.xoa.test.mjs' ? 1 : 0)}`, '# fail 0', '# cancelled 0', `# skipped ${KB === 'bo-qua' && f === 'rules.xoa.test.mjs' ? 1 : 0}`, '# todo 0');
  mkdirSync(dirname(m[2]), { recursive: true }); writeFileSync(m[2], l.join('\n') + '\n'); process.exit(0); }
if ((m = cmd.match(/--pha (nguon|dich) --thu-muc "([^"]+)"/))) { const pha = m[1], out = m[2]; if (pha === 'nguon' && KB === 'nguon42') process.exit(42);
  const kq = pha === 'nguon' ? Array.from({ length: 8 }, (_, i) => ({ ten: 'nguồn ' + i, dat: true })) : [{ ten: 'đích TRỐNG trước khi khôi phục', dat: KB !== 'dich-khong-trong' }, ...Array.from({ length: 17 }, (_, i) => ({ ten: 'đích ' + i, dat: true }))];
  if (!(KB === 'thieu-bao-cao' && pha === 'dich')) { mkdirSync(out, { recursive: true }); writeFileSync(join(out, `bien-ban-emulator-${pha}.json`), JSON.stringify({ pha, dat: kq.filter(x => x.dat).length, tong: kq.length, ket_qua: kq })); }
  process.exit(KB === 'dich-khong-trong' && pha === 'dich' ? 1 : 0); }
if ((m = cmd.match(/seed-staging\.mjs .*?> "([^"]+)E5-seed1\.log"/))) { const run = m[1]; const r1 = KB === 'seed3' ? 3 : 0; writeFileSync(run + 'E5-seed1.rc', r1 + '\n'); if (r1) process.exit(41); writeFileSync(run + 'E5-seed2.rc', '3\n'); process.exit(0); }
if (/auth-emulator\.mjs/.test(cmd)) { if (KB === 'sai-project') { console.error('SAI PROJECT PHIÊN: demo-auth-nguon'); process.exit(2); } console.log('KẾT NỐI project demo-auth-dich · TỔNG 14/14'); process.exit(0); }
if (/mix-tests\.mjs/.test(cmd)) { console.log('MIX (EMULATOR): 18/18'); process.exit(0); }
if ((m = cmd.match(/legacy-emulator\.mjs --thu-muc "([^"]+)"/))) { mkdirSync(m[1], { recursive: true }); writeFileSync(join(m[1], 'bien-ban-legacy.json'), JSON.stringify({ dat: 26, tong: 26, ket_qua: [] })); console.log('LEGACY: 26/26'); process.exit(0); }
if (/bang-chung-emulator\.mjs/.test(cmd)) { console.log('BẰNG CHỨNG (EMULATOR): 6/6'); process.exit(0); }
if (/dien-tap-hai-lan/.test(cmd)) { console.log('DIỄN TẬP HAI LẦN (EMULATOR): 3/3'); process.exit(0); }
if (/run-suites\.mjs|repeat-concurrency\.mjs/.test(cmd)) { console.log('TỔNG: ĐẠT (giả – bộ chính thức / lặp)'); process.exit(0); }
console.log('TỔNG: ĐẠT (giả)'); process.exit(0);
