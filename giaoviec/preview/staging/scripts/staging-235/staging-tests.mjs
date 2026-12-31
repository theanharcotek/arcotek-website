// BỘ THỬ CHỐT CHẶN STAGING (GĐ 2.3.5) – không cần mạng / Emulator. PASS MÔ PHỎNG.   node staging-235/staging-tests.mjs
import { spawnSync } from 'node:child_process'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url'; import { readFileSync } from 'node:fs';
import { kiemProject } from './seed-staging.mjs';
const H = dirname(fileURLToPath(import.meta.url)), R = [], T = (id, ten, ok, ct) => R.push([id, ok ? 'PASS MÔ PHỎNG' : 'FAIL', ten, ct]);
const ca = [['arcotek-giaoviec', false, false], ['arcotek-giaoviec', true, false], ['arcotek-giaoviec-staging', false, true], ['demo-arcotek', true, true], ['demo-arcotek', false, false], ['khach-hang-x', false, false], ['staging-thu', false, true], ['', true, false]];
const kq = ca.map(([p, e, mong]) => [p, e, !kiemProject(p, { laEmu: e }) === mong]); T('ST-01', 'Chốt chặn project ID: production / ngoài danh sách / demo-* không Emulator bị từ chối; Staging & demo + Emulator được phép', kq.every(x => x[2]), JSON.stringify(kq.map(x => x[0] + (x[1] ? '(emu)' : '') + ':' + (x[2] ? 'đúng' : 'SAI'))));
const chay = (a, env = {}) => spawnSync(process.execPath, [join(H, 'seed-staging.mjs'), ...a], { encoding: 'utf8', env: { ...process.env, FIRESTORE_EMULATOR_HOST: '', ...env } });
const a = chay(['--project', 'arcotek-giaoviec', '--ghi', '--xac-nhan', 'arcotek-giaoviec']), b = chay(['--project', 'arcotek-giaoviec-staging']), c = chay(['--project', 'arcotek-giaoviec-staging', '--ghi']);
T('ST-02', 'CLI seed: production → mã 2 dù gõ xác nhận; Staging mặc định CHẠY THỬ (mã 0, không ghi); --ghi thiếu xác nhận → mã 2', a.status === 2 && b.status === 0 && /CHẠY THỬ/.test(b.stdout) && c.status === 2, `${a.status}/${b.status}/${c.status}`);
const mau = readFileSync(join(H, 'firebase-config.staging.mau.js'), 'utf8'), rc = readFileSync(join(H, 'firebaserc.staging.mau.json'), 'utf8');
T('ST-03', 'Mẫu cấu hình Staging không chứa project / khóa production; .firebaserc không có alias production', !/projectId:\s*'arcotek-giaoviec'/.test(mau) && !/AIza/.test(mau) && !/"arcotek-giaoviec"/.test(rc), 'ok');
const app = readFileSync(join(H, '..', '..', '..', '..', 'app.js'), 'utf8'); T('ST-04', 'Ứng dụng có nhãn MÔI TRƯỜNG THỬ NGHIỆM theo projectId (kiểm tĩnh; kiểm động: flows235 W03)', /MÔI TRƯỜNG THỬ NGHIỆM/.test(app) && /PROJECT_PRODUCTION = 'arcotek-giaoviec'/.test(app), 'ok');
for (const [id, k, ten, ct] of R) console.log(`${k.padEnd(14)} ${id} ${ten} | ${ct}`); const p = R.filter(r => r[1] !== 'FAIL').length; console.log(`TỔNG ${p}/${R.length}`); process.exit(p === R.length ? 0 : 1);
