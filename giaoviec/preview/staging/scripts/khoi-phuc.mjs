// KHÔI PHỤC từ bản sao lưu JSON – mặc định CHẠY THỬ; chỉ Emulator hoặc project Staging (từ chối production).
//   node khoi-phuc.mjs --project <id> --thu-muc sao-luu [--den <id bản>] [--ghi] [--ghi-de]
// Áp bản TOÀN BỘ gần nhất trước mốc + các bản GIA TĂNG sau nó tới mốc. Kiểm SHA-256 + dấu hoàn tất trước khi dùng.
// Không mất giao dịch sau mốc: tài liệu hiện có MỚI HƠN mốc (theo trường thời gian) được giữ; khác nhau mà không có mốc thời gian → xung đột, không tự ghi đè (--ghi-de để ép).
import { initializeApp, applicationDefault } from 'firebase-admin/app'; import { getFirestore, Timestamp, GeoPoint } from 'firebase-admin/firestore';
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
import { unpack, verifyManifest, restorePlan, dec, restoreChain } from './sao-luu-lib.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const P = arg('--project'), DIR = arg('--thu-muc') || 'sao-luu', WRITE = process.argv.includes('--ghi');
if (!P) { console.error('Thiếu --project'); process.exit(1); }
if (P === 'arcotek-giaoviec') { console.error('TỪ CHỐI: khôi phục trực tiếp vào production không được phép bằng script này – khôi phục vào Staging, đối soát, rồi quyết định.'); process.exit(2); }
initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: P } : { projectId: P, credential: applicationDefault() }); const db = getFirestore();
const all = readdirSync(DIR).filter(f => existsSync(join(DIR, f, 'manifest.json'))).map(f => ({ id: f, M: JSON.parse(readFileSync(join(DIR, f, 'manifest.json'), 'utf8')) })).filter(x => x.M.project === P || process.argv.includes('--khac-project')).sort((a, b) => a.M.at - b.M.at);
const upto = arg('--den') ? all.find(x => x.id === arg('--den')) : all[all.length - 1]; if (!upto) { console.error('Không có bản sao lưu phù hợp'); process.exit(3); }
const ids = restoreChain(all.filter(x => x.M.at <= upto.M.at).map(x => ({ id: x.id, at: x.M.at, kind: x.M.kind, phan: x.M.phan })));
if (!ids) { console.error('Không có bản toàn bộ (hoặc đủ các phần) trước mốc'); process.exit(3); }
const chain = ids.map(id => all.find(x => x.id === id)), sets = [];
for (const x of chain) { const files = Object.fromEntries(Object.keys(x.M.sha256).map(n => [n, readFileSync(join(DIR, x.id, n))])), errs = verifyManifest(x.M, files);
  if (errs.length) { console.error(`Bản ${x.id} KHÔNG DÙNG ĐƯỢC: ${errs.join('; ')}`); process.exit(3); }
  const n = Object.keys(files).find(f => f.startsWith('data.jsonl')); sets.push({ id: x.id, docs: unpack(n, files[n], process.env.SAO_LUU_KHOA) }); }
const plan = await restorePlan(sets, async p => { const s = await db.doc(p).get(); return s.exists ? s.data() : null; }, { point: upto.M.at, overwrite: process.argv.includes('--ghi-de') });
const T = { Timestamp, GeoPoint, ref: p => db.doc(p) };
console.log(`Chuỗi: ${chain.map(x => x.id).join(' → ')} · ghi ${plan.ghi.length} · giữ bản mới hơn mốc ${plan.giuMoiHon.length} · xung đột ${plan.xungDot.length} · giống ${plan.giongNhau}`);
writeFileSync(`ke-hoach-khoi-phuc-${P}.json`, JSON.stringify({ chain: chain.map(x => x.id), ghi: plan.ghi.map(x => x.path), giuMoiHon: plan.giuMoiHon, xungDot: plan.xungDot }, null, 1));
if (!WRITE) { console.log('CHẠY THỬ – thêm --ghi để ghi (chỉ Emulator / Staging).'); process.exit(0); }
let b = db.batch(), n = 0; for (const x of plan.ghi) { b.set(db.doc(x.path), dec(x.data, T)); if (++n % 400 === 0) { await b.commit(); b = db.batch(); } } await b.commit();
console.log(`Đã ghi ${n} tài liệu. Đối soát lại (doi-soat-migration.mjs / màn Đối soát) trước khi dùng.`);
