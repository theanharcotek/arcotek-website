// Chuyển đổi dữ liệu GĐ 2.3.1 – CHỈ Emulator hoặc project STAGING. Mặc định CHẠY THỬ (không ghi).
//   node migrate-2.3.mjs --project <id> --lap-mau-so-du          → xuất so-du-dau-ky-<id>.json để thủ kho + kế toán kiểm đếm, điền, ký xác nhận
//   node migrate-2.3.mjs --project <id> --so-du so-du.json        → chạy thử (kế hoạch + ảnh chụp trước)
//   node migrate-2.3.mjs --project <id> --so-du so-du.json --apply → ghi thật (từ chối nếu số dư chưa đủ xác nhận / lệch tồn)
// Chạy lại an toàn: kế hoạch tính từ trạng thái hiện tại; ảnh chụp "trước" chỉ tạo ở lần đầu (giữ trong migrate-state-<id>.json).
// Xác thực: Emulator (FIRESTORE_EMULATOR_HOST) hoặc ADC trên máy người chạy. KHÔNG đưa khóa vào thư mục này. Từ chối project production.
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { snapshot } from './snapshot-lib.mjs';
import { buildPlan, applyPlan, openingTemplate, checkOpening } from './migrate-lib.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const PROJECT = arg('--project'), APPLY = process.argv.includes('--apply');
if (!PROJECT) { console.error('Thiếu --project'); process.exit(1); }
if (PROJECT === 'arcotek-giaoviec') { console.error('TỪ CHỐI: project production. GĐ 2.3.1 chỉ chạy trên Emulator / Staging.'); process.exit(2); }
initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: PROJECT } : { projectId: PROJECT, credential: applicationDefault() });
const db = getFirestore();
if (process.argv.includes('--lap-mau-so-du')) { writeFileSync(`so-du-dau-ky-${PROJECT}.json`, JSON.stringify(await openingTemplate(db), null, 1)); console.log('Đã xuất mẫu số dư đầu kỳ – cần thủ kho + kế toán điền giá trị và xác nhận.'); process.exit(0); }
const OB = arg('--so-du') ? JSON.parse(readFileSync(arg('--so-du'), 'utf8')) : null;
const stateF = `migrate-state-${PROJECT}.json`, state = existsSync(stateF) ? JSON.parse(readFileSync(stateF, 'utf8')) : { runs: [] };
if (!state.beforeFile) { const before = await snapshot(db); state.beforeFile = `snapshot-truoc-${PROJECT}.json`; writeFileSync(state.beforeFile, JSON.stringify(before, null, 1)); }
const items = {}; (await db.collection('items').get()).docs.forEach(d => items[d.id] = d.data());
const errs = checkOpening(OB, items);
const G = await buildPlan(db, { OB, DEL: FieldValue.delete() });
console.log((APPLY ? 'GHI THẬT' : 'CHẠY THỬ') + ` trên ${PROJECT}: ${G.length} thực thể, ${G.reduce((s, g) => s + g.ops.length, 0)} thao tác`);
if (errs.length) { console.error('SỐ DƯ ĐẦU KỲ CHƯA ĐẠT:\n- ' + errs.join('\n- ')); if (APPLY) process.exit(3); }
writeFileSync(`ke-hoach-chuyen-doi-${PROJECT}.json`, JSON.stringify(G.map(g => ({ key: g.key, ops: g.ops.map(o => ({ col: o.col, id: o.id, kind: o.kind })) })), null, 1));
if (!APPLY) process.exit(0);
state.runs.push({ at: new Date().toISOString(), planned: G.length });
writeFileSync(stateF, JSON.stringify(state, null, 1));
const n = await applyPlan(db, G); state.runs[state.runs.length - 1].written = n; writeFileSync(stateF, JSON.stringify(state, null, 1));
const after = await snapshot(db); writeFileSync(`snapshot-sau-${PROJECT}.json`, JSON.stringify(after, null, 1));
console.log(`Đã ghi ${n} thao tác. Đối soát: node doi-soat-migration.mjs ${state.beforeFile} snapshot-sau-${PROJECT}.json ${arg('--so-du')}`);
