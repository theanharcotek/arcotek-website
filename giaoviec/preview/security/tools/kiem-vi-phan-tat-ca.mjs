// GĐ 2.3.5.4 – thay rules-tuong-duong (so chuỗi, KHÔNG bắt được list + list ở 2.3.5.3) bằng kiểm tra NGỮ NGHĨA độc lập:
//   (1) đối chiếu vi phân 4 bộ Rules sinh ra ↔ baseline 2352 (QA đạt) cùng biến thể: phải 0 khác quyết định, 0 lỗi kiểu, 0 vượt 1.000;
//   (2) 8 đột biến độc lập trên bản chính: MỖI đột biến phải bị phát hiện (khác quyết định hoặc lỗi kiểu) – nếu không, bộ kiểm yếu;
//   (3) tái hiện P1 (R01, nhận hàng, QLCT giao việc): bản mới = baseline, bản 2353 lệch.
//   node tools/kiem-vi-phan-tat-ca.mjs [--mau N]
import { spawnSync } from 'node:child_process';
import { DOT_BIEN } from '../lib/dot-bien-rules.mjs';
const A = process.argv.slice(2), MAU = A.includes('--mau') ? A[A.indexOf('--mau') + 1] : '6', cwd = new URL('..', import.meta.url).pathname;
const chay = args => { const r = spawnSync(process.execPath, args, { cwd, encoding: 'utf8', maxBuffer: 64e6 }); return { code: r.status, out: (r.stdout || '') + (r.stderr || '') }; };
let hong = 0; const dong = s => console.log(s);
for (const v of ['', '.q1r', '.maint', '.chotso']) { const r = chay(['tools/rules-vi-phan.mjs', '--cu', 'baseline/rules-2352/firestore.rules' + v, '--moi', 'firestore.rules' + v, '--mau', MAU]);
  const khac = (r.out.match(/KHÁC quyết định: (\d+)/) || [])[1], ok = r.code === 0 && khac === '0'; if (!ok) hong++;
  dong(`${ok ? 'ĐẠT ' : 'HỎNG'} vi phân firestore.rules${v} ↔ baseline 2352${v}: ${r.out.split('\n').slice(1, 3).map(s => s.trim()).join(' · ')}`); }
const SO = DOT_BIEN.length - 1;
for (let n = 1; n <= SO; n++) { const r = chay(['tools/rules-vi-phan.mjs', '--mau', '4', '--dot-bien', String(n)]);
  const khac = +((r.out.match(/KHÁC quyết định: (\d+)/) || [])[1] || 0), kieu = !/lỗi kiểu ở bản mới: 0 /.test(r.out), batDuoc = r.code === 1 && (khac > 0 || kieu);
  if (!batDuoc) hong++; dong(`${batDuoc ? 'ĐẠT ' : 'HỎNG'} đột biến ${n}/${SO} (${DOT_BIEN[n][2]}): ${batDuoc ? 'bị phát hiện – ' + khac + ' khác quyết định' + (kieu ? ' + lỗi kiểu' : '') : 'KHÔNG bị phát hiện (mã ' + r.code + ')'}`); }
const p = chay(['tools/tai-hien-p1.mjs']); if (p.code !== 0) hong++; dong(`${p.code === 0 ? 'ĐẠT ' : 'HỎNG'} tái hiện P1: ${p.out.trim().split('\n').pop()}`);
dong(hong ? `KẾT QUẢ: ${hong} mục HỎNG` : `KẾT QUẢ: ĐẠT – 4/4 biến thể 0 khác quyết định, ${SO}/${SO} đột biến bị phát hiện, P1 tái hiện + đã sửa`);
process.exit(hong ? 1 : 0);
