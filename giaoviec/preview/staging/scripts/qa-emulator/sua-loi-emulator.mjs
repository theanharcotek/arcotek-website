// KIỂM SỬA LỖI QA 2.3.4.2 TRÊN FIRESTORE EMULATOR THẬT (cùng kịch bản chain.mjs / independent.mjs / power.mjs của bên kiểm thử, có KẾT LUẬN tự động).
// Chạy: Emulator MỚI, TRỐNG tại 127.0.0.1:8094; trong thư mục staging/scripts:  FIRESTORE_EMULATOR_HOST=127.0.0.1:8094 node qa-emulator/sua-loi-emulator.mjs
// Mã thoát 0 = mọi phép kiểm đạt; 1 = có phép kiểm không đạt (xem dòng KHÔNG ĐẠT). Chỉ project demo-*, dữ liệu giả.
import { getFirestore, Timestamp, FieldPath, FieldValue, GeoPoint } from 'firebase-admin/firestore'; import { initializeApp } from 'firebase-admin/app';
import { cycleStart, cycleStep, memStore, loadSet, restoreRun, quetCauTruc, incrRun, restoreChain, xacMinhPhamVi } from '../sao-luu-lib.mjs';
if (!process.env.FIRESTORE_EMULATOR_HOST) { console.error('Cần FIRESTORE_EMULATOR_HOST (Emulator trống)'); process.exit(2); }
const make = p => getFirestore(initializeApp({ projectId: p }, p)), U = () => FieldValue.serverTimestamp(), T = d => ({ Timestamp, GeoPoint, FieldPath, FieldValue, ref: p => d.doc(p) });
const KQ = []; const kiem = (ten, dk, ct = '') => { KQ.push([dk, ten, ct]); console.log((dk ? 'ĐẠT       ' : 'KHÔNG ĐẠT ') + ten + (ct ? ' | ' + ct : '')); };
const opt = project => ({ project, Timestamp, FieldPath, batch: 5 });
const chuKy = async (db, project, o = {}) => { const store = memStore(); await cycleStart(db, { ...opt(project), store, perPart: 10, cauTruc: o.cauTruc || null }); if (o.giua) await o.giua();
  let r; do r = await cycleStep(db, { ...opt(project), store, budget: o.budget || 25, cauTrucHienTai: o.cauTrucHienTai || null }); while (r.trangThai === 'tam-dung'); return { M: r.M, files: store.files(), id: r.M.id }; };
const quet = async db => (await quetCauTruc(db, { store: memStore(), FieldPath })).chungNhan;
// ---------- #1 chain.mjs: notes sau quét, trước mốc gia tăng ----------
{ const P = 'demo-chain', db = make(P); const x = db.batch(); x.set(db.doc('system/theo_doi'), { batBuoc: true, tuLuc: U(), _u: U() }); x.set(db.doc('tasks/job'), { v: 1, _u: U() }); x.set(db.doc('projects/p0'), { name: 'trial', _u: U() }); await x.commit();
  const ct = await quet(db), root = await chuKy(db, P, { cauTruc: ct }), prev = [root];
  const inc = async () => { const y = await incrRun(db, { ...opt(P), prevList: prev, cauTruc: ct }); prev.push(y); return y; };
  await db.doc('tasks/job').update({ v: 2, _u: U() }); await inc(); await db.doc('tasks/job').update({ v: 3, _u: U() }); await inc();
  await db.doc('projects/p0/notes/n').set({ v: 5, _u: U() }); const y = await inc();
  kiem('#1 gia tăng có notes mới sau quét KHÔNG báo COMPLETE_VERIFIED', y.M.trangThai !== 'COMPLETE_VERIFIED', y.M.trangThai);
  const ct2 = await quet(db), ch = restoreChain(prev, y.id).map(id => prev.find(z => z.id === id)), v = xacMinhPhamVi(ch.map(z => z.M), ct2);
  kiem('#1 quét sau mốc → INCOMPLETE (thiếu notes)', v.trangThai === 'INCOMPLETE' && v.thieu.some(m => /notes/.test(m)), JSON.stringify(v.thieu));
  const d = make('demo-chain-dich'), r = await restoreRun(d, { sets: ch.map(z => loadSet(z.M, z.files, '')), write: true, T: T(d), phamVi: v });
  kiem('#1 khôi phục từ điểm INCOMPLETE bị chặn trước khi ghi (mã 3, đích trống)', r.exit === 3 && (await d.collection('tasks').get()).empty, 'mã ' + r.exit);
  // ---------- #3 chain.mjs overlap: ghi chen 999 trước commit đầu ----------
  const d2 = make('demo-chain-overlap'), ob = d2.batch.bind(d2); let once = true;
  d2.batch = () => { const b = ob(), c = b.commit.bind(b); b.commit = async () => { if (once) { once = false; await d2.doc('tasks/job').set({ v: 999, _u: U() }); } return c(); }; return b; };
  const ch2 = restoreChain(prev, prev[2].id).map(id => prev.find(z => z.id === id)), r2 = await restoreRun(d2, { sets: ch2.map(z => loadSet(z.M, z.files, '')), write: true, T: T(d2), chapNhanChuaXacMinh: true, phamVi: { trangThai: 'UNVERIFIED', lyDo: 'kiểm ghi đè' } });
  const job = (await d2.doc('tasks/job').get()).data().v; kiem('#3 ghi chen 999 trước commit → KHÔNG ghi đè, mã 7, có checkpoint', job === 999 && r2.exit === 7 && !!r2.checkpoint, `job ${job}, mã ${r2.exit}`);
  const [a, b] = await Promise.all([restoreRun(make('demo-chain-khoa'), { sets: ch2.map(z => loadSet(z.M, z.files, '')), write: true, T: T(getFirestore(initializeApp({ projectId: 'demo-chain-khoa' }, 'k2'))), chapNhanChuaXacMinh: true, phamVi: { trangThai: 'UNVERIFIED' } }),
    restoreRun(getFirestore(initializeApp({ projectId: 'demo-chain-khoa' }, 'k3')), { sets: ch2.map(z => loadSet(z.M, z.files, '')), write: true, T: T(getFirestore(initializeApp({ projectId: 'demo-chain-khoa' }, 'k4'))), chapNhanChuaXacMinh: true, phamVi: { trangThai: 'UNVERIFIED' } })]);
  kiem('#3 hai tiến trình cùng đích → một tiến trình mã 10 (khóa đích)', [a.exit, b.exit].sort().join() === '0,10', a.exit + ',' + b.exit); }
// ---------- #2 independent.mjs: quét lại có notes → khôi phục A mã 0 ----------
{ const P = 'demo-qa-src', db = make(P); const x = db.batch(); x.set(db.doc('system/theo_doi'), { batBuoc: true, tuLuc: U(), _u: U() }); for (let i = 0; i < 150; i++) x.set(db.doc('tasks/t' + i), { i, _u: U() });
  for (const p of ['projects/p0', 'projects/p0/notes/n1', 'receipts/r/lines/a']) x.set(db.doc(p), { value: 42, _u: U() }); await x.commit();
  const ct = await quet(db), b = await chuKy(db, P, { cauTruc: ct }), ct2 = await quet(db), v = xacMinhPhamVi([b.M], ct2);
  kiem('#2 chu kỳ + quét sau mốc → VERIFIED', v.trangThai === 'VERIFIED', v.lyDo);
  const d = make('demo-other'), r = await restoreRun(d, { sets: [loadSet(b.M, b.files, '')], write: true, T: T(d), batchSize: 17, phamVi: v });
  kiem('#2 khôi phục A: mã 0, đối soát 0, có notes (trước: mã 6 "thiếu" sai)', r.exit === 0 && !r.doiSoat.length && (await d.doc('projects/p0/notes/n1').get()).exists, 'mã ' + r.exit + ' ' + JSON.stringify(r.doiSoat));
  await d.doc('la/x').set({ a: 1 }); const r3 = await restoreRun(d, { sets: [loadSet(b.M, b.files, '')], write: true, T: T(d), phamVi: v });
  kiem('#2 đích có tài liệu lạ ngoài sơ đồ → phát hiện trước khi ghi (mã 3)', r3.exit === 3, 'mã ' + r3.exit); }
console.log(`\nKẾT LUẬN: ${KQ.filter(x => x[0]).length}/${KQ.length} ĐẠT trên Emulator ${process.env.FIRESTORE_EMULATOR_HOST}. Phần ngân sách CLI (#4): chạy power.mjs của bên kiểm thử – sổ so-luot-doc.json phải có keHoach + doDocLap = luot, mỗi lệnh ≤ 25.`);
process.exit(KQ.every(x => x[0]) ? 0 : 1);
