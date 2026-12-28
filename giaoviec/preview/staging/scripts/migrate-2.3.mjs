// Chuyển đổi dữ liệu GĐ 2.3.1 – CHỈ Emulator hoặc project STAGING. Mặc định CHẠY THỬ (không ghi).
//   node migrate-2.3.mjs --project <id> --lap-mau-so-du          → xuất so-du-dau-ky-<id>.json để thủ kho + kế toán kiểm đếm, điền, ký xác nhận
//   node migrate-2.3.mjs --project <id> --so-du-id <id số dư>        → chạy thử (kế hoạch + ảnh chụp trước)
//   node migrate-2.3.mjs --project <id> --so-du-id <id> --apply     → ghi thật; từ chối nếu thiếu / sai chữ ký thủ kho, kế toán, BGĐ,
//     sai vai trò, trùng người, ký trên nội dung khác, thiếu bằng chứng, có phiếu kho sau mốc chốt sổ, SL lệch tồn
// Chạy lại an toàn: kế hoạch tính từ trạng thái hiện tại; ảnh chụp "trước" chỉ tạo ở lần đầu (giữ trong migrate-state-<id>.json).
// GĐ 2.3.3: kế hoạch BAN ĐẦU lưu một lần (ke-hoach-ban-dau-<id>.json, không ghi đè); MỖI lượt chạy có tệp kế hoạch riêng
//   (ke-hoach-luot-<NN>-<id>.json) và một dòng trong nhat-ky-chuyen-doi-<id>.jsonl (thời điểm, chế độ, số thao tác kế hoạch / đã ghi, lỗi).
//   --bang-chung <thư mục>: tính SHA-256 các tệp biên bản đã quét, đối chiếu với bằng chứng của từng chữ ký.
// Xác thực: Emulator (FIRESTORE_EMULATOR_HOST) hoặc ADC trên máy người chạy. KHÔNG đưa khóa vào thư mục này. Từ chối project production.
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { writeFileSync, readFileSync, existsSync, appendFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto'; import { join } from 'node:path';
import { snapshot } from './snapshot-lib.mjs';
import { buildPlan, applyPlan, openingTemplate, checkOpening, loadOpening } from './migrate-lib.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const PROJECT = arg('--project'), APPLY = process.argv.includes('--apply');
if (!PROJECT) { console.error('Thiếu --project'); process.exit(1); }
if (PROJECT === 'arcotek-giaoviec') { console.error('TỪ CHỐI: project production. GĐ 2.3.1 chỉ chạy trên Emulator / Staging.'); process.exit(2); }
initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: PROJECT } : { projectId: PROJECT, credential: applicationDefault() });
const db = getFirestore();
if (process.argv.includes('--lap-mau-so-du')) { writeFileSync(`so-du-dau-ky-${PROJECT}.json`, JSON.stringify(await openingTemplate(db), null, 1)); console.log('Đã xuất mẫu số dư đầu kỳ – cần thủ kho + kế toán điền giá trị và xác nhận.'); process.exit(0); }
const O = arg('--so-du-id') ? await loadOpening(db, arg('--so-du-id')) : null;   // GĐ 2.3.2: đọc số dư + chữ ký từ hệ thống
if (O && arg('--bang-chung')) { const dir = arg('--bang-chung'); O.evidence = new Set(); O.evidenceFiles = {};
  for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isFile()) { const h = createHash('sha256').update(readFileSync(p)).digest('hex'); O.evidence.add(h); O.evidenceFiles[h] = f; } } }
const stateF = `migrate-state-${PROJECT}.json`, state = existsSync(stateF) ? JSON.parse(readFileSync(stateF, 'utf8')) : { runs: [] };
if (!state.beforeFile) { const before = await snapshot(db); state.beforeFile = `snapshot-truoc-${PROJECT}.json`; writeFileSync(state.beforeFile, JSON.stringify(before, null, 1)); }
const items = {}; (await db.collection('items').get()).docs.forEach(d => items[d.id] = d.data());
const errs = checkOpening(O, items);
const G = await buildPlan(db, { O: errs.length ? null : O, DEL: FieldValue.delete() });
console.log((APPLY ? 'GHI THẬT' : 'CHẠY THỬ') + ` trên ${PROJECT}: ${G.length} thực thể, ${G.reduce((s, g) => s + g.ops.length, 0)} thao tác`);
if (O && !O.missing) writeFileSync(`so-du-da-ky-${PROJECT}.json`, JSON.stringify({ ...O, evidence: O.evidence ? [...O.evidence] : undefined }, null, 1));
const planJ = G.map(g => ({ key: g.key, ops: g.ops.map(o => ({ col: o.col, id: o.id, kind: o.kind })) })), nOps = G.reduce((s, g) => s + g.ops.length, 0);
const luot = (state.runs || []).length + 1, logF = `nhat-ky-chuyen-doi-${PROJECT}.jsonl`, LOG = o => appendFileSync(logF, JSON.stringify({ at: new Date().toISOString(), luot, apply: APPLY, ...o }) + '\n');
writeFileSync(`ke-hoach-luot-${String(luot).padStart(2, '0')}-${PROJECT}.json`, JSON.stringify(planJ, null, 1));
writeFileSync(`ke-hoach-chuyen-doi-${PROJECT}.json`, JSON.stringify(planJ, null, 1));               // bản hiện hành (tương thích)
if (!existsSync(`ke-hoach-ban-dau-${PROJECT}.json`) && nOps > 0 && !errs.length) writeFileSync(`ke-hoach-ban-dau-${PROJECT}.json`, JSON.stringify({ at: new Date().toISOString(), thucThe: G.length, thaoTac: nOps, plan: planJ }, null, 1));
if (errs.length) { LOG({ ketQua: 'chan', loi: errs, keHoach: nOps }); console.error('SỐ DƯ ĐẦU KỲ CHƯA ĐẠT:\n- ' + errs.join('\n- ')); if (APPLY) process.exit(3); }
if (!APPLY) { LOG({ ketQua: 'chay-thu', keHoach: nOps }); process.exit(0); }
state.runs.push({ at: new Date().toISOString(), planned: G.length, ops: nOps });
writeFileSync(stateF, JSON.stringify(state, null, 1));
// Chỉ để diễn tập trên Emulator: MIGRATE_FAIL_AT_BATCH=k giả lập mất kết nối trước lô thứ k
const failAt = process.env.FIRESTORE_EMULATOR_HOST && process.env.MIGRATE_FAIL_AT_BATCH ? +process.env.MIGRATE_FAIL_AT_BATCH : -1;
let n = 0; try { n = await applyPlan(db, G, k => { if (k === failAt) throw Error('Giả lập ngắt trước lô ' + k); }, w => { n = w; }, { dau: () => FieldValue.serverTimestamp() }); }
catch (e) { state.runs[state.runs.length - 1].written = n; state.runs[state.runs.length - 1].error = e.message; writeFileSync(stateF, JSON.stringify(state, null, 1)); LOG({ ketQua: 'ngat', keHoach: nOps, daGhi: n, loi: e.message }); console.error(`NGẮT sau ${n}/${nOps} thao tác: ${e.message} – chạy lại cùng lệnh để tiếp tục`); process.exit(4); }
state.runs[state.runs.length - 1].written = n; writeFileSync(stateF, JSON.stringify(state, null, 1)); LOG({ ketQua: 'xong', keHoach: nOps, daGhi: n });
const after = await snapshot(db); writeFileSync(`snapshot-sau-${PROJECT}.json`, JSON.stringify(after, null, 1));
console.log(`Đã ghi ${n} thao tác. Đối soát: node doi-soat-migration.mjs ${state.beforeFile} snapshot-sau-${PROJECT}.json so-du-da-ky-${PROJECT}.json`);
