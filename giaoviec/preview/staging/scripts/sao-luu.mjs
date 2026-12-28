// SAO LƯU Firestore → JSON (miễn phí, chạy trên máy công ty bằng Admin SDK + ADC; Emulator khi diễn tập). KHÔNG chạy trên trình duyệt.
//   node sao-luu.mjs --project <id> --kieu full|incr [--phan k/n] [--thu-muc sao-luu] [--rules ../rules/firestore.rules] [--indexes firestore.indexes.json] [--don-dep]
//   --phan k/n: bản toàn bộ CHIA PHẦN (mỗi ngày 1 phần collection gốc) khi tổng tài liệu lớn hơn ngân sách đọc / ngày của gói Spark (≈ 10.000).
//   Mã hóa: đặt biến môi trường SAO_LUU_KHOA (cụm mật khẩu do chủ doanh nghiệp giữ, KHÔNG lưu cùng bản sao) → data.jsonl.enc (AES-256-GCM).
// Lịch gợi ý (Task Scheduler / cron, ngoài giờ): gia tăng mỗi ngày 21:00; toàn bộ Chủ nhật 21:30 (lượt đọc ≈ tổng số tài liệu – xem FIREBASE-COST-ESTIMATE).
// Kết quả: <thu-muc>/<YYYYMMDD-HHmm>-<kieu>/{data.jsonl[.enc], manifest.json, SHA256SUMS, rules / indexes kèm theo}. manifest.complete = true chỉ ghi SAU CÙNG.
import { initializeApp, applicationDefault } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync, renameSync } from 'node:fs'; import { join } from 'node:path'; import { spawnSync } from 'node:child_process';
import { dump, pack, sha256, retention, VERSION } from './sao-luu-lib.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const P = arg('--project'), KIND = arg('--kieu') || 'incr', DIR = arg('--thu-muc') || 'sao-luu';
if (!P) { console.error('Thiếu --project'); process.exit(1); } if (!['full', 'incr'].includes(KIND)) { console.error('--kieu full | incr'); process.exit(1); }
initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: P } : { projectId: P, credential: applicationDefault() });
const db = getFirestore(); mkdirSync(DIR, { recursive: true });
const list = () => readdirSync(DIR).filter(f => existsSync(join(DIR, f, 'manifest.json'))).map(f => ({ id: f, ...JSON.parse(readFileSync(join(DIR, f, 'manifest.json'), 'utf8')) })).filter(m => m.complete && m.project === P);
const prev = list().sort((a, b) => b.at - a.at)[0], since = KIND === 'incr' ? (prev ? prev.at : 0) : 0;
if (KIND === 'incr' && !prev) { console.error('Chưa có bản sao lưu toàn bộ nào – chạy --kieu full trước'); process.exit(3); }
const at = Date.now(), d = new Date(at), id = (PHAN ? '' : '') + `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}-${KIND}${PHAN ? '-phan' + PHAN.replace('/', 'tren') : ''}`;
const tmp = join(DIR, id + '.dang-ghi'); mkdirSync(tmp, { recursive: true });
const PHAN = arg('--phan'), part = PHAN ? PHAN.split('/').map(Number) : null; if (PHAN && (KIND !== 'full' || !(part[0] >= 1 && part[0] <= part[1]))) { console.error('--phan k/n chỉ dùng với --kieu full, 1 ≤ k ≤ n'); process.exit(1); }
const R = await dump(db, { since, kind: KIND, part }), files = {}, pk = pack(R.docs, process.env.SAO_LUU_KHOA || ''); files[pk.name] = pk.buf;
for (const [k, f] of [['rules', arg('--rules')], ['indexes', arg('--indexes')]]) if (f && existsSync(f)) files[k + '-' + f.split(/[\\/]/).pop()] = readFileSync(f);
let daXoa = null; const lastFull = list().filter(m => m.kind === 'full').sort((a, b) => b.at - a.at)[0];
if (KIND === 'full' && !PHAN && lastFull && lastFull.ids && !lastFull.phan) { const now = new Set(Object.values(R.ids).flat()); daXoa = Object.values(lastFull.ids).flat().filter(p => !now.has(p)); }
for (const [n, b] of Object.entries(files)) writeFileSync(join(tmp, n), b);
const commit = (() => { const r = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : process.env.GIT_COMMIT || null; })();
const M = { version: VERSION, project: P, kind: KIND, ...(PHAN ? { phan: PHAN, cols: R.counts.__cols } : {}), at, since, docs: R.docs.length, counts: R.counts, reads: R.reads, encrypted: !!process.env.SAO_LUU_KHOA, commit, node: process.version,
  sha256: Object.fromEntries(Object.entries(files).map(([n, b]) => [n, sha256(b)])), ...(KIND === 'full' ? { ids: R.ids } : {}), ...(daXoa ? { daXoa } : {}), complete: true };
writeFileSync(join(tmp, 'SHA256SUMS'), Object.entries(M.sha256).map(([n, h]) => `${h}  ${n}`).join('\n') + '\n');
writeFileSync(join(tmp, 'manifest.json'), JSON.stringify(M, null, 1));              // dấu hoàn tất ghi SAU CÙNG
renameSync(tmp, join(DIR, id));
// trạng thái cho màn "Tài nguyên hệ thống" (1 lượt ghi; máy khách không ghi được tài liệu này)
try { const st = (await db.doc('system/sao_luu').get()).data() || {}; await db.doc('system/sao_luu').set({ lastAt: at, kind: KIND, docs: R.docs.length, reads: R.reads, status: 'ĐẠT', lastFullAt: KIND === 'full' ? at : (st.lastFullAt || null), by: 'script', byTs: FieldValue.serverTimestamp() }); } catch (e) { console.warn('Không ghi được system/sao_luu: ' + e.message); }
if (process.argv.includes('--don-dep')) { const r = retention(list().map(m => ({ id: m.id, at: m.at, kind: m.kind }))); for (const x of r.remove) rmSync(join(DIR, x), { recursive: true, force: true }); console.log(`Giữ ${r.keep.length} bản, xóa ${r.remove.length} bản cũ (7 ngày / 4 tuần / 3 tháng).`); }
for (const f of readdirSync(DIR).filter(f => f.endsWith('.dang-ghi'))) console.warn('Bản dở dang (không dùng được, có thể xóa): ' + f);
console.log(`Sao lưu ${KIND} ${id}: ${R.docs.length} tài liệu, ~${R.reads} lượt đọc${daXoa ? `, ${daXoa.length} tài liệu đã xóa so với bản toàn bộ trước` : ''}${M.encrypted ? ', đã mã hóa' : ''}.`);
