// Chuyển đổi dữ liệu GĐ 2.3 – CHỈ dùng cho Emulator hoặc project STAGING. Mặc định CHẠY THỬ (không ghi).
//   node migrate-2.3.mjs --project arcotek-giaoviec-staging            → chạy thử, in kế hoạch + ảnh chụp số liệu trước
//   node migrate-2.3.mjs --project arcotek-giaoviec-staging --apply    → ghi thật vào STAGING
// Xác thực: Emulator (FIRESTORE_EMULATOR_HOST=127.0.0.1:8080) hoặc Application Default Credentials trên máy người chạy
// (gcloud auth application-default login). KHÔNG đưa file khóa dịch vụ vào thư mục này, KHÔNG gửi khóa qua chat.
// Chặn cứng: từ chối chạy với project production 'arcotek-giaoviec' trừ khi có --i-know-this-is-production (không dùng ở GĐ 2.3).
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { writeFileSync } from 'node:fs';
import { snapshot } from './snapshot-lib.mjs';

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const PROJECT = arg('--project'), APPLY = process.argv.includes('--apply');
if (!PROJECT) { console.error('Thiếu --project'); process.exit(1); }
if (PROJECT === 'arcotek-giaoviec' && !process.argv.includes('--i-know-this-is-production')) { console.error('TỪ CHỐI: đây là project production. GĐ 2.3 chỉ chạy trên Emulator / Staging.'); process.exit(2); }
initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: PROJECT } : { projectId: PROJECT, credential: applicationDefault() });
const db = getFirestore();
const ROLE2PROF = (u) => u.profile || (u.role === 'admin' ? 'sysadmin' : u.kho ? 'kho' : u.ketoan ? 'kt' : u.role === 'manager' ? 'qlct' : 'tc');
const num = v => typeof v === 'number' ? v : +String(v ?? '').replace(/\./g, '').replace(',', '.') || 0;
const plan = []; const P = (col, id, kind, data) => plan.push({ col, id, kind, data });

const before = await snapshot(db); writeFileSync(`snapshot-truoc-${PROJECT}.json`, JSON.stringify(before, null, 1));
// 1) Tài khoản: profile + grants, kèm nhật ký phân quyền (mig_<uid>)
for (const d of (await db.collection('users').get()).docs) { const u = d.data(); if (u.profile) continue; const profile = ROLE2PROF(u);
  P('perm_audit', 'mig_' + d.id, 'set', { target: d.id, by: 'migration-2.3', at: Date.now(), before: { role: u.role || '', kho: !!u.kho, ketoan: !!u.ketoan }, after: { profile, grants: {}, active: u.active !== false }, reason: 'Chuyển đổi GĐ 2.3' });
  P('users', d.id, 'update', { profile, grants: {}, permAuditId: 'mig_' + d.id }); }
// 2) Giá trong items → item_costs (giá không còn nằm ở tài liệu ai cũng đọc được)
for (const d of (await db.collection('items').get()).docs) { const it = d.data(); if (!('price' in it)) continue;
  const ic = await db.doc('item_costs/' + d.id).get(); if (!ic.exists) P('item_costs', d.id, 'set', { qty: num(it.qty), value: Math.round(num(it.qty) * num(it.price)), avg: num(it.price), last: num(it.price), method: 'avg', by: 'migration-2.3', updatedAt: Date.now() });
  P('items', d.id, 'update', { price: FieldValue.delete() }); }
// 3) Giá trong phiếu kho → stock_move_costs (dòng sổ "legacy" – không suy diễn tồn đầu; đối soát D-02 sau chuyển đổi)
for (const d of (await db.collection('stock_moves').get()).docs) { const m = d.data(); if (!('total' in m) && !(m.items || []).some(x => 'price' in x)) continue;
  const sc = await db.doc('stock_move_costs/' + d.id).get();
  if (!sc.exists) P('stock_move_costs', d.id, 'set', { method: 'legacy', legacy: true, total: num(m.total), lines: (m.items || []).map(x => ({ itemId: x.itemId, qIn: m.type === 'in' ? num(x.qty) : 0, qOut: m.type === 'out' ? num(x.qty) : 0, pIn: m.type === 'in' ? num(x.price) : 0, pOut: m.type === 'out' ? num(x.price) : 0, vIn: m.type === 'in' ? Math.round(num(x.qty) * num(x.price)) : 0, vOut: m.type === 'out' ? Math.round(num(x.qty) * num(x.price)) : 0 })), at: m.createdAt || Date.now(), by: 'migration-2.3' });
  P('stock_moves', d.id, 'update', { total: FieldValue.delete(), items: (m.items || []).map(({ price, ...x }) => x) }); }
// 4) Đơn từ: SL dạng số (đơn mua), cờ hasCost (công tác), sổ theo dõi nhận hàng cho đơn mua đã duyệt
for (const d of (await db.collection('tasks').where('kind', '==', 'form').get()).docs) { const t = d.data(), fd = (t.form || {}).data || {};
  if (t.formType === 'congtac' && t.hasCost === undefined) P('tasks', d.id, 'update', { hasCost: num((t.form || {}).total) > 0 });
  if (t.formType === 'mua' && Array.isArray(fd.items) && fd.items.some(r => typeof r.sl !== 'number')) P('tasks', d.id, 'update', { 'form.data.items': fd.items.map(r => ({ ...r, sl: num(r.sl), gia: num(r.gia) })) });
  if (t.formType === 'mua' && t.completedAt && !t.rejected && !t.cancelled && (fd.items || []).length && fd.items.length <= 15 && !(await db.doc('po_track/' + d.id).get()).exists) {
    const ord = fd.items.map(r => num(r.sl)), rcv = ord.map(() => 0);
    for (const r of (await db.collection('receipts').where('poId', '==', d.id).get()).docs) (r.data().lines || []).forEach(l => rcv[l.i] += num(l.qty));
    P('po_track', d.id, 'set', { ord, rcv, extra: ord.map(() => 0), lastSrc: 'init', at: Date.now(), mode: fd.nhanhang === 'Giao thẳng công trình' ? 'site' : 'kho', migrated: true }); } }

const sum = plan.reduce((m, x) => (m[x.col + ':' + x.kind] = (m[x.col + ':' + x.kind] || 0) + 1, m), {});
console.log((APPLY ? 'GHI THẬT' : 'CHẠY THỬ') + ' trên ' + PROJECT + (process.env.FIRESTORE_EMULATOR_HOST ? ' (Emulator)' : '')); console.table(sum);
writeFileSync(`ke-hoach-chuyen-doi-${PROJECT}.json`, JSON.stringify(plan.map(x => ({ ...x, data: JSON.parse(JSON.stringify(x.data, (k, v) => v && v.constructor && v.constructor.name === 'DeleteTransform' ? '<<xóa>>' : v)) })), null, 1));
if (!APPLY) { console.log('Chưa ghi gì. Xem ke-hoach-chuyen-doi-*.json, rồi chạy lại với --apply.'); process.exit(0); }
for (let i = 0; i < plan.length; i += 400) { const b = db.batch(); plan.slice(i, i + 400).forEach(x => x.kind === 'set' ? b.set(db.doc(x.col + '/' + x.id), x.data) : b.update(db.doc(x.col + '/' + x.id), x.data)); await b.commit(); }
const after = await snapshot(db); writeFileSync(`snapshot-sau-${PROJECT}.json`, JSON.stringify(after, null, 1));
console.log('Đã ghi ' + plan.length + ' thao tác. Đối soát: node doi-soat-migration.mjs snapshot-truoc-' + PROJECT + '.json snapshot-sau-' + PROJECT + '.json');
