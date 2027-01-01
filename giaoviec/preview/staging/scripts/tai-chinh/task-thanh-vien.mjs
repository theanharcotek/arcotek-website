// KIỂM / BỔ SUNG memberUids CHO CÔNG VIỆC CŨ (E3/E4 GĐ 2.3.5.1). Chỉ suy từ TRƯỜNG UID (assignerUid, assigneeUid, coUids, steps[].ownerUid) – KHÔNG dùng tên.
//   node tai-chinh/task-thanh-vien.mjs --project <id>                       (chỉ đọc, báo cáo)
//   node tai-chinh/task-thanh-vien.mjs --project demo-…|staging-… --ghi    (bổ sung, chỉ đích cô lập; arrayUnion – không bớt thành viên sẵn có)
import { taskMemberGaps } from '../../../security/model/task-core.js';
import { CHO_PHEP_GHI } from './tach-tai-chinh.mjs';
/** D: Map(path → task). Trả [{ path, them: [uid…] }] cho việc (không phải đơn) thiếu thành viên. */
export function kiemTaskThieuThanhVien(D) { const out = []; for (const [p, t] of D) { if (!/^tasks\/[^/]+$/.test(p)) continue; const g = taskMemberGaps(t); if (g.length) out.push({ path: p, them: g }); } return out; }
if (process.argv[1] && process.argv[1].endsWith('task-thanh-vien.mjs')) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, P = arg('--project'), GHI = process.argv.includes('--ghi');
  if (!P) { console.error('Thiếu --project'); process.exit(1); }
  if (GHI && !CHO_PHEP_GHI.test(P)) { console.error('TỪ CHỐI: chỉ ghi trên demo-* / staging-*'); process.exit(2); }
  const { initializeApp, applicationDefault } = await import('firebase-admin/app'), { getFirestore, FieldValue } = await import('firebase-admin/firestore');
  initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: P } : { projectId: P, credential: applicationDefault() }); const db = getFirestore();
  const s = await db.collection('tasks').get(), D = new Map(s.docs.map(d => [d.ref.path, d.data()])), r = kiemTaskThieuThanhVien(D);
  console.log(`Đã đọc ${s.size} công việc · thiếu thành viên: ${r.length}`); for (const x of r.slice(0, 50)) console.log(`  ${x.path}: thêm ${x.them.join(', ')}`);
  if (GHI) { let b = db.batch(), n = 0; for (const x of r) { b.update(db.doc(x.path), { memberUids: FieldValue.arrayUnion(...x.them), _u: FieldValue.serverTimestamp() }); if (++n % 400 === 0) { await b.commit(); b = db.batch(); } } await b.commit(); console.log(`Đã bổ sung ${r.length} công việc`); }
  else if (r.length) console.log('CHẠY THỬ – thêm --ghi để bổ sung (chỉ đích cô lập).');
  process.exit(r.length && !GHI ? 9 : 0); }
