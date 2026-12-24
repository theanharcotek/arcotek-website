// Tự kiểm bộ chạy (không cần Emulator thật): giả lập Emulator bằng 1 máy chủ HTTP cục bộ trả "Ok".
// Kỳ vọng: canary → mã 1; không có Emulator → mã 3; tệp kiểm thử thiếu → mã 2; quá thời gian → mã 4.
import { spawn } from 'node:child_process'; import http from 'node:http'; import { writeFileSync, rmSync, mkdirSync } from 'node:fs';
const srv = http.createServer((q, r) => r.end('Ok')).listen(0); await new Promise(r => srv.on('listening', r)); const port = srv.address().port;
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
srv.close(); rmSync('canary/hang', { recursive: true, force: true }); rmSync('canary.tap', { force: true }); rmSync('ket-qua-tong-hop.json', { force: true });
for (const [n, st, w, ok] of results) console.log((ok ? 'ĐẠT ' : 'SAI  ') + n + ` → mã ${st} (kỳ vọng ${w})`);
process.exit(results.every(r => r[3]) ? 0 : 1);
