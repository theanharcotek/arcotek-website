// SAO LƯU Firestore → tệp JSON (miễn phí, chạy trên máy công ty bằng Admin SDK + ADC; Emulator khi diễn tập). KHÔNG chạy trên trình duyệt. GĐ 2.3.4.
//   node sao-luu.mjs --project <id> --kieu full|incr [--phan k/n] [--thu-muc sao-luu] [--rules ../rules/firestore.rules] [--indexes firestore.indexes.json] [--don-dep]
//   --phan k/n: bản toàn bộ CHIA PHẦN (mỗi lần 1 phần collection gốc) khi tổng tài liệu lớn hơn ngân sách đọc / ngày.
//   Mã hóa: đặt biến môi trường SAO_LUU_KHOA (cụm mật khẩu do chủ doanh nghiệp giữ, KHÔNG lưu cùng bản sao, KHÔNG in ra nhật ký).
// Kết quả: <thu-muc>/<YYYYMMDD-HHmmss>-<kieu>[-phan]-<ngẫu nhiên>/{data-0001.jsonl[.enc] …, manifest.json, SHA256SUMS, rules / indexes}.
// Ghi vào thư mục tạm "<id>.dang-ghi"; manifest (complete = true) ghi SAU CÙNG rồi mới đổi tên → bản dở dang không bao giờ được dùng.
// Mã thoát: 0 đạt · 1 tham số sai · 3 chưa có bản toàn bộ (khi chạy gia tăng) / trùng ID · 4 lỗi đọc / ghi.
import { initializeApp, applicationDefault } from 'firebase-admin/app'; import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync, renameSync } from 'node:fs'; import { join } from 'node:path'; import { spawnSync } from 'node:child_process';
import { backupRun, retention, ns } from './sao-luu-lib.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const P = arg('--project'), KIND = arg('--kieu') || 'incr', DIR = arg('--thu-muc') || 'sao-luu', PHAN = arg('--phan');
if (!P) { console.error('Thiếu --project'); process.exit(1); } if (!['full', 'incr'].includes(KIND)) { console.error('--kieu full | incr'); process.exit(1); }
initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: P } : { projectId: P, credential: applicationDefault() });
const db = getFirestore(); mkdirSync(DIR, { recursive: true });
const list = () => readdirSync(DIR).filter(f => !f.endsWith('.dang-ghi') && existsSync(join(DIR, f, 'manifest.json')))
  .map(f => ({ id: f, M: JSON.parse(readFileSync(join(DIR, f, 'manifest.json'), 'utf8')) })).filter(x => x.M.complete === true && x.M.project === P && x.M.id === x.id);
const commit = (() => { const r = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : process.env.GIT_COMMIT || null; })();
const extraFiles = {}; for (const [k, f] of [['rules', arg('--rules')], ['indexes', arg('--indexes')]]) if (f && existsSync(f)) extraFiles[k + '-' + f.split(/[\\/]/).pop()] = readFileSync(f);
let out;
try { out = await backupRun(db, { project: P, kind: KIND, phan: PHAN, key: process.env.SAO_LUU_KHOA || '', prevList: list(), commit, extraFiles, Timestamp }); }
catch (e) { console.error('SAO LƯU THẤT BẠI: ' + e.message); process.exit(/chua-co-ban|trung-id/.test(e.message) ? 3 : /phan|kieu/.test(e.message) ? 1 : 4); }
const { id, M, files } = out;
if (existsSync(join(DIR, id))) { console.error('Trùng ID bản sao lưu ' + id + ' – không ghi đè'); process.exit(3); }
const tmp = join(DIR, id + '.dang-ghi'); mkdirSync(tmp, { recursive: true });
for (const [n, b] of Object.entries(files)) writeFileSync(join(tmp, n), b);
writeFileSync(join(tmp, 'SHA256SUMS'), Object.entries(M.sha256).map(([n, h]) => `${h}  ${n}`).join('\n') + '\n');
writeFileSync(join(tmp, 'manifest.json'), JSON.stringify(M, null, 1));              // dấu hoàn tất ghi SAU CÙNG
renameSync(tmp, join(DIR, id));
// trạng thái cho màn "Tài nguyên hệ thống" (1 lượt ghi; máy khách không ghi được tài liệu này)
try { const st = (await db.doc('system/sao_luu').get()).data() || {}; await db.doc('system/sao_luu').set({ lastAt: M.startedAt, id, kind: KIND, docs: M.docs, reads: M.reads, status: 'ĐẠT', lastFullAt: KIND === 'full' ? M.startedAt : (st.lastFullAt || null), by: 'script', byTs: FieldValue.serverTimestamp() }); }
catch (e) { console.warn('Không ghi được system/sao_luu: ' + e.message); }
if (process.argv.includes('--don-dep')) { const r = retention(list().map(x => ({ id: x.id, at: Number(ns(x.M.markStart) / 1000000n), kind: x.M.kind }))); for (const x of r.remove) rmSync(join(DIR, x), { recursive: true, force: true }); console.log(`Giữ ${r.keep.length} bản, xóa ${r.remove.length} bản cũ (7 ngày / 4 tuần / 3 tháng).`); }
for (const f of readdirSync(DIR).filter(f => f.endsWith('.dang-ghi'))) console.warn('Bản dở dang (không dùng được, có thể xóa): ' + f);
console.log(`Sao lưu ${KIND}${PHAN ? ' phần ' + PHAN : ''} ${id}: ${M.docs} tài liệu trong ${M.parts.length} tệp, ~${M.reads} lượt đọc${M.prev ? ', nối tiếp ' + M.prev : ''}${M.encrypted ? ', đã mã hóa' : ''}.`);
if (Object.keys(M.chiBanToanBo || {}).length) console.log('Chỉ có ở bản toàn bộ (lớn, không có mốc thời gian): ' + JSON.stringify(M.chiBanToanBo));
