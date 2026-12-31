// BỘ THỬ SỬA LỖI SAU KIỂM THỬ ĐỘC LẬP 2.3.4.2 (ARCOTEK-2342-QA.zip). Mỗi vấn đề có phép thử TÁI HIỆN: chạy trên mã cũ (baed070) phải FAIL, trên mã sửa phải PASS.
// Firestore giả lập trong bộ nhớ (lô ghi nguyên tử, tiền điều kiện create / lastUpdateTime như thật) → PASS MÔ PHỎNG, KHÔNG thay Emulator.
// Bản Emulator của cùng kịch bản: qa-emulator/*.mjs (chạy với FIRESTORE_EMULATOR_HOST=127.0.0.1:8094 – CHƯA CHẠY ở môi trường Claude).
//   node sao-luu-sua-loi-tests.mjs [--nhom Q1|Q2|Q3|Q4|Q5] [--json kq.json]
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { fakeDb, T, TS, FieldPath, DAY } from './gia-lap/bo-thu-chung.mjs';
import * as L from './sao-luu-lib.mjs';
const { cycleStart, cycleStep, memStore, loadSet, restoreRun, quetCauTruc, incrRun, restoreChain, ns } = L;
const HERE = dirname(fileURLToPath(import.meta.url)), arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, ONLY = arg('--nhom');
const R = [], ok = (c, m) => { if (!c) throw Error(m); };
const TEST = async (id, ten, fn) => { if (ONLY && !id.startsWith(ONLY)) return; const t = Date.now(); try { R.push([id, 'PASS MÔ PHỎNG', ten, await fn(), Date.now() - t]); } catch (e) { R.push([id, 'FAIL', ten, String(e.message).split('\n')[0].slice(0, 400), Date.now() - t]); } };
const ms = db => db.now().toMillis(), P = 'demo-chain', opt = db => ({ project: P, Timestamp: TS, FieldPath, batch: 5, now: () => ms(db) });
const xm = typeof L.xacMinhPhamVi === 'function' ? L.xacMinhPhamVi : null;   // chỉ có ở mã sửa

/** Kịch bản NGUYÊN VĂN chain.mjs (trên giả lập): quét → chu kỳ → 2 gia tăng → tạo projects/p0/notes/n SAU lần quét → gia tăng thứ 3 dùng chứng nhận CŨ. */
async function chain() {
  const db = fakeDb(P); db.batRaw(); db.set('tasks/job', { v: 1 }); db.set('projects/p0', { name: 'trial' });
  const ct = (await quetCauTruc(db, { store: memStore(), FieldPath, now: () => ms(db) })).chungNhan, store = memStore();
  await cycleStart(db, { ...opt(db), store, cauTruc: ct }); let z; do z = await cycleStep(db, { ...opt(db), store, cauTrucHienTai: ct }); while (z.trangThai === 'tam-dung');
  const root = { id: z.M.id, M: z.M, files: store.files() }, prevList = [root];
  const inc = async () => { db.advance(1000); const y = await incrRun(db, { ...opt(db), prevList, cauTruc: ct }); prevList.push(y); return y; };
  db.set('tasks/job', { v: 2 }); await inc(); db.set('tasks/job', { v: 3 }); await inc();
  db.advance(1000); db.set('projects/p0/notes/n', { v: 5 }); const y = await inc();
  return { db, ct, root, prevList, y };
}
const sets = xs => xs.map(x => loadSet(x.M, x.files, ''));

// ===================== Q1: KHÔNG BÁO ĐỦ KHI THIẾU DỮ LIỆU =====================
await TEST('Q1a', 'chain.mjs: nhóm con mới (notes) tạo SAU lần quét, TRƯỚC mốc gia tăng → gia tăng KHÔNG được COMPLETE_VERIFIED (mã cũ: COMPLETE_VERIFIED, đích thiếu notes, mã 0)', async () => {
  const { y } = await chain(); ok(y.M.trangThai !== 'COMPLETE_VERIFIED', 'gia tăng báo ' + y.M.trangThai + ' dù chứng nhận cấu trúc có trước mốc'); return `gia tăng: ${y.M.trangThai} (${(y.M.canhBao || []).find(c => /pham-vi/.test(c)) || ''})`.slice(0, 220); });
await TEST('Q1b', 'independent.mjs: chu kỳ toàn bộ – notes thêm SAU khi lập kế hoạch với chứng nhận cũ → KHÔNG COMPLETE_VERIFIED', async () => {
  const db = fakeDb('demo-qa-src'); db.batRaw(); for (let i = 0; i < 40; i++) db.set('tasks/t' + i, { i }); db.set('projects/p0', { value: 42 }); db.set('receipts/r/lines/a', { value: 42 });
  const ct = (await quetCauTruc(db, { store: memStore(), FieldPath, now: () => ms(db) })).chungNhan, store = memStore(); db.advance(1000);
  await cycleStart(db, { ...opt(db), store, perPart: 10, cauTruc: ct }); db.set('projects/p0/notes/n1', { value: 42 }); let r; do r = await cycleStep(db, { ...opt(db), store, budget: 25 }); while (r.trangThai === 'tam-dung');
  ok(r.M.trangThai !== 'COMPLETE_VERIFIED', 'chu kỳ báo COMPLETE_VERIFIED'); return 'chu kỳ: ' + r.M.trangThai; });
await TEST('Q1c', 'Quét XÁC MINH độc lập bắt đầu SAU mốc: thấy notes (tạo trước mốc) ngoài phạm vi chuỗi → INCOMPLETE, khôi phục BỊ CHẶN trước khi ghi (mã 3); chuỗi không đổi cấu trúc → VERIFIED', async () => {
  ok(xm, 'chưa có cơ chế xác minh phạm vi tại mốc (xacMinhPhamVi)');
  const { db, root, prevList, y } = await chain(); db.advance(1000); const ct2 = (await quetCauTruc(db, { store: memStore(), FieldPath, now: () => ms(db) })).chungNhan;
  const ids = restoreChain(prevList, y.id), ch = ids.map(id => prevList.find(x => x.id === id)), v = xm(ch.map(x => x.M), ct2); ok(v.trangThai === 'INCOMPLETE' && v.thieu.some(m => /notes/.test(m)), 'kết quả ' + JSON.stringify(v));
  const dst = fakeDb('dich'), rr = await restoreRun(dst, { sets: sets(ch), write: true, T: T(dst), phamVi: v }); ok(rr.exit === 3 && !dst.M.size, 'khôi phục vẫn ghi: ' + rr.exit + ' ' + dst.M.size);
  const v2 = xm([root.M, prevList[1].M], ct2); ok(v2.trangThai === 'VERIFIED' || v2.trangThai === 'INCOMPLETE', 'điểm cũ: ' + v2.trangThai);
  const db3 = fakeDb('sach'); db3.batRaw(); db3.set('tasks/a', { v: 1 }); const c0 = (await quetCauTruc(db3, { store: memStore(), FieldPath, now: () => ms(db3) })).chungNhan, s3 = memStore(); db3.advance(1000);
  await cycleStart(db3, { ...opt(db3), store: s3, cauTruc: c0 }); let z; do z = await cycleStep(db3, { ...opt(db3), store: s3 }); while (z.trangThai === 'tam-dung'); db3.advance(1000);
  const c1 = (await quetCauTruc(db3, { store: memStore(), FieldPath, now: () => ms(db3) })).chungNhan, v3 = xm([z.M], c1); ok(v3.trangThai === 'VERIFIED', 'chuỗi sạch không xác minh được: ' + JSON.stringify(v3));
  return `chuỗi có notes: ${v.trangThai} (thiếu ${v.thieu.join(', ')}) → khôi phục chặn mã 3, 0 ghi · chuỗi sạch + quét sau mốc: VERIFIED`; });
await TEST('Q1d', 'Người ghi NGOÀI ứng dụng (Admin, không _u), CHA ẢO (cha không tồn tại) và collection con NHIỀU CẤP: quét xác minh thấy cả 3; chuỗi không chứa → INCOMPLETE', async () => {
  ok(xm, 'chưa có xacMinhPhamVi');
  const db = fakeDb('ngoai'); db.batRaw(); db.set('tasks/a', { v: 1 }); const c0 = (await quetCauTruc(db, { store: memStore(), FieldPath, now: () => ms(db) })).chungNhan, s = memStore(); db.advance(1000);
  await cycleStart(db, { ...opt(db), store: s, cauTruc: c0 }); db.setRaw('projects/ma/nhat_ky/k1', { a: 1 }); db.setRaw('items/x/lo/l1/vi_tri/v1', { a: 1 }); db.setRaw('khong_dang_ky/z', { a: 1 });
  let z; do z = await cycleStep(db, { ...opt(db), store: s }); while (z.trangThai === 'tam-dung'); db.advance(1000);
  const c1 = (await quetCauTruc(db, { store: memStore(), FieldPath, now: () => ms(db) })).chungNhan, v = xm([z.M], c1);
  ok(v.trangThai === 'INCOMPLETE', JSON.stringify(v)); for (const m of ['nhat_ky', 'vi_tri']) ok(v.thieu.some(x => x.includes(m)), 'không phát hiện ' + m + ': ' + v.thieu);
  ok(c1.chaKhongTonTai.includes('projects/ma'), 'cha ảo ' + c1.chaKhongTonTai); return `thiếu: ${v.thieu.join(', ')} · cha ảo ${c1.chaKhongTonTai.join(',')}`; });

// ===================== Q2: ĐỐI SOÁT KHÔNG BÁO THIẾU SAI / KHÔNG BỎ SÓT CÙNG NHAU =====================
async function fullWithNotes() { const db = fakeDb('demo-qa-src'); db.batRaw(); for (let i = 0; i < 30; i++) db.set('tasks/t' + i, { i }); db.set('projects/p0', { value: 42 }); db.set('projects/p0/notes/n1', { value: 42 }); db.set('receipts/r/lines/a', { value: 42 });
  const ct = (await quetCauTruc(db, { store: memStore(), FieldPath, now: () => ms(db) })).chungNhan, s = memStore(); db.advance(1000);
  await cycleStart(db, { ...opt(db), store: s, perPart: 10, cauTruc: ct }); let r; do r = await cycleStep(db, { ...opt(db), store: s, budget: 25 }); while (r.trangThai === 'tam-dung'); return { db, M: r.M, files: s.files() }; }
await TEST('Q2a', 'independent.mjs phần 2: quét lại thấy notes, bản sao có notes, khôi phục A vào đích trống → mã 0, đối soát 0 sai lệch, notes có ở đích (mã cũ: mã 6 "thiếu" sai)', async () => {
  const a = await fullWithNotes(), dst = fakeDb('demo-other'), r = await restoreRun(dst, { sets: [loadSet(a.M, a.files, '')], write: true, T: T(dst), batchSize: 17 });
  ok(r.exit === 0 && !r.doiSoat.length, `mã ${r.exit} ${JSON.stringify(r.doiSoat)}`); ok(dst.M.has('projects/p0/notes/n1'), 'đích thiếu notes'); return `mã 0, ghi ${r.daGhi}, đối soát 0`; });
await TEST('Q2b', 'Đích có tài liệu trong collection NGOÀI sơ đồ (la/x) trước khi khôi phục A → phát hiện KHÔNG TRỐNG trước khi ghi (mã cũ bỏ sót vì cùng dùng sơ đồ cứng)', async () => {
  const a = await fullWithNotes(), dst = fakeDb('dich'); dst.setRaw('la/x', { a: 1 }); dst.setRaw('projects/q/an/y', { a: 1 }); const r = await restoreRun(dst, { sets: [loadSet(a.M, a.files, '')], write: true, T: T(dst) });
  ok(r.exit === 3 && dst.M.size === 2, `mã ${r.exit}, đích ${dst.M.size} tài liệu`); return r.loi.slice(0, 160); });
await TEST('Q2c', 'Đối soát sau ghi dùng DANH MỤC ĐÍCH ĐỘC LẬP (duyệt cây listCollections / listDocuments): tài liệu THỪA trong collection lạ, KHÁC nội dung và KHÁC KIỂU đều bị phát hiện', async () => {
  const a = await fullWithNotes(), dst = fakeDb('dich'); let lan = 0;
  dst.hooks.beforeCommit = async () => { if (++lan === 2) { dst.raw.set('la_moi/x', { a: 1 }); } };
  const r = await restoreRun(dst, { sets: [loadSet(a.M, a.files, '')], write: true, T: T(dst), batchSize: 10 });
  ok(r.exit === 6 && r.doiSoat.some(x => x.path === 'la_moi/x' && x.loi === 'thua'), `THỪA không phát hiện: mã ${r.exit} ${JSON.stringify(r.doiSoat)}`);
  const d = L.diffState(new Map([['a/1', { n: 3 }], ['a/2', { n: 3 }]]), new Map([['a/1', { n: '3' }], ['a/2', { n: 4 }]]));
  ok(d.some(x => x.path === 'a/1' && x.loi === 'khac-kieu') && d.some(x => x.path === 'a/2' && x.loi === 'khac-noi-dung'), 'phân loại ' + JSON.stringify(d));
  return `THỪA la_moi/x → mã 6 · khác kiểu / khác nội dung phân loại riêng`; });

// ===================== Q3: CHẶN GHI ĐÈ NGOÀI KẾ HOẠCH =====================
async function srcOne() { const db = fakeDb('src'); db.batRaw(); db.set('tasks/job', { v: 3 }); for (let i = 0; i < 25; i++) db.set('tasks/t' + i, { i }); const s = memStore(); await cycleStart(db, { ...opt(db), store: s, perPart: 10 }); let r; do r = await cycleStep(db, { ...opt(db), store: s }); while (r.trangThai === 'tam-dung'); return [loadSet(r.M, s.files(), '')]; }
await TEST('Q3a', 'chain.mjs "overlap": người khác ghi tasks/job = 999 vào đích SAU kiểm tra rỗng, TRƯỚC commit đầu → KHÔNG ghi đè (999 giữ nguyên), mã xung đột 7, có checkpoint (mã cũ: ghi về 3, mã 0)', async () => {
  const S = await srcOne(), dst = fakeDb('dich'); let once = true; dst.hooks.beforeCommit = async () => { if (once) { once = false; dst.raw.set('tasks/job', { v: 999 }); } };
  const r = await restoreRun(dst, { sets: S, write: true, T: T(dst), batchSize: 7 }); ok(dst.get('tasks/job').v === 999, 'GHI ĐÈ: job = ' + dst.get('tasks/job').v);
  ok(r.exit === 7 && r.checkpoint && r.xungDotGhi && r.xungDotGhi.length, 'mã ' + r.exit + ' ' + JSON.stringify(r.checkpoint)); return `999 giữ nguyên · mã 7 · checkpoint đã ghi ${r.checkpoint.daGhi}, xung đột ${r.xungDotGhi.join(',')}`; });
await TEST('Q3b', 'Ghi chen GIỮA CÁC LÔ (lô 3) → dừng ở lô xung đột, các lô trước giữ nguyên, chạy lại báo khác biệt và CHẶN (không ghi đè)', async () => {
  const S = await srcOne(), dst = fakeDb('dich'); let lan = 0; dst.hooks.beforeCommit = async paths => { if (++lan === 3) dst.raw.set(paths[0], { chen: true }); };
  const r = await restoreRun(dst, { sets: S, write: true, T: T(dst), batchSize: 5 }); const chen = [...dst.M].find(([, x]) => x.d.chen); ok(r.exit === 7 && chen, 'mã ' + r.exit);
  dst.hooks.beforeCommit = null; const r2 = await restoreRun(dst, { sets: S, write: true, T: T(dst), batchSize: 5 }); ok(r2.exit === 3 && dst.get(chen[0]).chen === true, 'chạy lại ghi đè / không chặn: ' + r2.exit);
  return `lô 3 xung đột → mã 7, đã ghi ${r.checkpoint.daGhi}; chạy lại → mã 3, giữ tài liệu chen`; });
await TEST('Q3c', 'Tiếp tục sau gián đoạn: bỏ qua tài liệu TRÙNG KHỚP, chỉ tạo mới phần còn thiếu; tài liệu đã ghi bị sửa khác → CHẶN (mã 3); khác KIỂU (3 → "3") cũng chặn', async () => {
  const S = await srcOne(), dst = fakeDb('dich'); const r1 = await restoreRun(dst, { sets: S, write: true, T: T(dst), stopAfter: 8, batchSize: 4 }); ok(r1.exit === 4, 'gián đoạn ' + r1.exit);
  const r2 = await restoreRun(dst, { sets: S, write: true, T: T(dst), batchSize: 4 }); ok(r2.exit === 0 && r2.tiepTuc >= 8 && !r2.doiSoat.length, 'tiếp tục ' + r2.exit + ' ' + r2.tiepTuc);
  const d2 = fakeDb('dich2'); await restoreRun(d2, { sets: S, write: true, T: T(d2), stopAfter: 8, batchSize: 4 }); d2.raw.set('tasks/job', { v: '3' });
  const r3 = await restoreRun(d2, { sets: S, write: true, T: T(d2) }); ok(r3.exit === 3 && d2.get('tasks/job').v === '3', 'khác kiểu không chặn: ' + r3.exit); return `tiếp tục bỏ qua ${r2.tiepTuc} trùng khớp · khác kiểu → mã 3`; });
await TEST('Q3d', 'HAI TIẾN TRÌNH khôi phục cùng đích → một tiến trình bị từ chối (khóa đích, mã 10), dữ liệu đúng; khóa của tiến trình chết được tiếp quản khi hết hạn', async () => {
  const S = await srcOne(), dst = fakeDb('dich'); const [a, b] = await Promise.all([restoreRun(dst, { sets: S, write: true, T: T(dst), batchSize: 5 }), restoreRun(dst, { sets: S, write: true, T: T(dst), batchSize: 5 })]);
  ok([a.exit, b.exit].sort().join() === '0,10', 'mã ' + a.exit + ',' + b.exit); ok(!dst.M.has('_khoa_khoi_phuc/khoa'), 'khóa không được trả');
  const d2 = fakeDb('dich2'); d2.raw.set('_khoa_khoi_phuc/khoa', { pid: 999999, luc: ms(d2) - 3600e3, ke: 'x' }); const c = await restoreRun(d2, { sets: S, write: true, T: T(d2) }); ok(c.exit === 0, 'không tiếp quản khóa chết ' + c.exit);
  return 'đồng thời → 0 + 10 · khóa hết hạn → tiếp quản, mã 0'; });
await TEST('Q3e', 'Chế độ B SAU PHÊ DUYỆT "ghi-ban": tài liệu bị người khác sửa sau khi lập kế hoạch → tiền điều kiện updateTime chặn ở chính lệnh ghi (mã 7), giữ bản mới', async () => {
  const S = await srcOne(), dst = fakeDb('dich'); await restoreRun(dst, { sets: S, write: true, T: T(dst) }); dst.raw.set('tasks/job', { v: 7 });   /* khác bản sao, KHÔNG mới hơn mốc (đồng hồ đích < mốc nguồn) → xung đột cần phê duyệt */
  const b1 = await restoreRun(dst, { sets: S, mode: 'B', write: false, T: T(dst) }); const x = b1.xungDot.find(c => c.path === 'tasks/job') || { phienBan: [] }; void x;
  const v = S[0].docs.find(d => d.p === 'tasks/job'), appr = { 'tasks/job': { quyetDinh: 'ghi-ban', ban: S[0].id, updateTime: L.nsIso(ns(v.u)) } };
  let once = true; dst.hooks.beforeCommit = async () => { if (once) { once = false; dst.set('tasks/job', { v: 8 }); } };
  const r = await restoreRun(dst, { sets: S, mode: 'B', approval: appr, write: true, T: T(dst) }); ok(dst.get('tasks/job').v === 8, 'B ghi đè bản mới: ' + dst.get('tasks/job').v);
  ok(b1.xungDot.some(c => c.path === 'tasks/job'), 'kịch bản không tạo xung đột B'); ok(r.exit === 7, 'mã ' + r.exit + ' ' + r.loi); return 'B sau phê duyệt: tiền điều kiện updateTime chặn ở lệnh ghi, mã 7; job = 8 (giữ bản mới)'; });
await TEST('Q3f', 'DỪNG ĐỘT NGỘT (SIGKILL) tiến trình khôi phục ngay sau lô đầu (tiến trình con thật, CSDL tệp) → chạy lại: nhận phần đã ghi, ghi tiếp đủ, đúng từng giá trị, không ghi đè', async () => {
  const T0 = mkdtempSync(join(tmpdir(), 'sl-kill-')), env = { ...process.env, GIA_LAP_TEP: join(T0, 'db.json'), FIRESTORE_EMULATOR_HOST: '127.0.0.1:9' };
  writeFileSync(join(T0, 'k.mjs'), `import { initializeApp } from 'firebase-admin/app'; import { getFirestore, Timestamp, FieldPath, GeoPoint, FieldValue } from 'firebase-admin/firestore';
import * as L from '${join(HERE, 'sao-luu-lib.mjs')}'; const kill = process.argv[2] === 'kill';
initializeApp({ projectId: 'src' }); const src = getFirestore(), dst = getFirestore(initializeApp({ projectId: 'demo-dst' }, 'd'));
if (process.argv[2] === 'seed') { const b = src.batch(); b.set(src.doc('system/theo_doi'), { batBuoc: true, tuLuc: FieldValue.serverTimestamp(), _u: FieldValue.serverTimestamp() }); for (let i = 0; i < 28; i++) b.set(src.doc('tasks/t' + i), { i, _u: FieldValue.serverTimestamp() }); await b.commit(); process.exit(0); }
const s = L.memStore(); await L.cycleStart(src, { project: 'src', store: s, perPart: 10, batch: 10 }); let r; do r = await L.cycleStep(src, { store: s, Timestamp, FieldPath }); while (r.trangThai === 'tam-dung');
if (kill) { const ob = dst.batch.bind(dst); dst.batch = () => { const b = ob(), c = b.commit.bind(b); b.commit = async () => { await c(); process.kill(process.pid, 'SIGKILL'); }; return b; }; }
const x = await L.restoreRun(dst, { sets: [L.loadSet(r.M, s.files(), '')], write: true, batchSize: 7, T: { Timestamp, FieldPath, GeoPoint, ref: p => dst.doc(p) }, khoaHetHanMs: 0 });
console.log(JSON.stringify({ exit: x.exit, tiepTuc: x.tiepTuc, daGhi: x.daGhi, lech: (x.doiSoat || []).length }));`);
  const nd = a => spawnSync(process.execPath, ['--import', join(HERE, 'gia-lap/dang-ky.mjs'), join(T0, 'k.mjs'), a], { encoding: 'utf8', env, cwd: HERE });
  ok(nd('seed').status === 0, 'seed'); const k = nd('kill'); ok(k.signal === 'SIGKILL', 'không bị kill: ' + k.status + ' ' + k.stderr.split('\n').filter(l => /Error|    at /.test(l)).slice(0, 3).join(' / '));
  const again = nd('tiep'); ok(again.status === 0, again.stderr.slice(-300)); const o = JSON.parse(again.stdout.trim().split('\n').pop());
  const S = JSON.parse(readFileSync(join(T0, 'db.json'))).p['demo-dst'], tasks = Object.keys(S).filter(p => p.startsWith('tasks/'));
  ok(o.exit === 0 && o.tiepTuc >= 7 && !o.lech && tasks.length === 28, JSON.stringify(o) + ' tasks ' + tasks.length); rmSync(T0, { recursive: true, force: true });
  return `SIGKILL sau lô đầu → chạy lại mã 0, nhận ${o.tiepTuc} đã có, ghi thêm ${o.daGhi}, 28/28 tasks, 0 lệch`; });

// ===================== Q4: HẠCH TOÁN LƯỢT ĐỌC THEO LỆNH CLI =====================
function cliEnv() { const T0 = mkdtempSync(join(tmpdir(), 'sl-cli-')), env = { ...process.env, GIA_LAP_TEP: join(T0, 'db.json'), FIRESTORE_EMULATOR_HOST: '127.0.0.1:9' };
  writeFileSync(join(T0, 'seed.mjs'), `import { initializeApp } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore'; initializeApp({ projectId: 'demo-power' });
const db = getFirestore(), U = () => FieldValue.serverTimestamp(), b = db.batch(); b.set(db.doc('system/theo_doi'), { batBuoc: true, tuLuc: U(), _u: U() }); for (let i = 0; i < 28; i++) b.set(db.doc('tasks/t' + i), { i, _u: U() }); await b.commit();`);
  const r = spawnSync(process.execPath, ['--import', join(HERE, 'gia-lap/dang-ky.mjs'), join(T0, 'seed.mjs')], { encoding: 'utf8', env, cwd: HERE }); if (r.status) throw Error('seed ' + r.stderr);
  const cli = (a, extra = {}) => spawnSync(process.execPath, ['--import', join(HERE, 'gia-lap/dang-ky.mjs'), join(HERE, 'sao-luu.mjs'), '--project', 'demo-power', '--thu-muc', join(T0, 'sl'), ...a], { encoding: 'utf8', env: { ...env, ...extra }, cwd: HERE });
  return { T0, cli, so: () => JSON.parse(readFileSync(join(T0, 'sl', 'so-luot-doc.json'), 'utf8')) }; }
await TEST('Q4a', 'power.mjs: lệnh CLI chu kỳ toàn bộ --ngan-sach 25 – sổ ghi TỔNG từng lệnh gồm cả 3 lượt lập kế hoạch, mỗi lệnh ≤ 25 (mã cũ: kế hoạch 3 + cycleStep 25 = 28, sổ ghi 25)', async () => {
  const E = cliEnv(); let r, n = 0; do { r = E.cli(['--kieu', 'full', '--ngan-sach', '25', '--lo', '5', '--moi-phan', '10']); n++; } while (r.status === 7 && n < 40); ok(r.status === 0, 'mã ' + r.status + r.stderr.slice(-300));
  const so = E.so(), lan = so.lan.filter(x => /chu-ky/.test(x.viec)), qua = lan.filter(x => x.luot > 25), dauTien = lan[0];
  ok(!qua.length, 'lệnh vượt 25: ' + JSON.stringify(qua.slice(0, 2))); ok(dauTien && dauTien.keHoach >= 3, 'lệnh đầu không tách phần lập kế hoạch: ' + JSON.stringify(dauTien));
  ok(lan.every(x => x.doDocLap !== undefined && x.doDocLap <= 25 && x.doDocLap === x.luot), 'đo độc lập ≠ sổ: ' + JSON.stringify(lan.find(x => x.doDocLap !== x.luot)));
  rmSync(E.T0, { recursive: true, force: true }); return `${n} lệnh, tối đa ${Math.max(...lan.map(x => x.luot))} lượt / lệnh (lệnh đầu: kế hoạch ${dauTien.keHoach}), sổ = đo độc lập từng lệnh`; });
await TEST('Q4b', 'Lệnh bị LỖI / GIÁN ĐOẠN giữa chừng vẫn ghi số lượt đã tiêu vào sổ (mã cũ: không ghi)', async () => {
  const E = cliEnv(); const r = E.cli(['--kieu', 'full', '--ngan-sach', '25', '--lo', '5', '--moi-phan', '10'], { SAO_LUU_GIA_LAP_NGAT_SAU_LO: '1' }); ok(r.status !== 0 && r.status !== 7, 'không gián đoạn: ' + r.status);
  const so = E.so(), x = so.lan.find(l => /loi|gian-doan/.test(l.viec)); ok(x && x.luot > 0 && x.doDocLap === x.luot, 'không ghi lượt của lần lỗi: ' + JSON.stringify(so.lan)); rmSync(E.T0, { recursive: true, force: true }); return `lần gián đoạn ghi ${x.luot} lượt ("${x.viec}")`; });

// ===================== Q5: CẢNH BÁO Ổ ĐĨA TRONG MÔI TRƯỜNG ĐIỀU KHIỂN ĐƯỢC =====================
await TEST('Q5a', 'Báo cáo sao lưu với ổ đĩa GIẢ LẬP: còn 2 GiB → cảnh báo NGUY HIỂM "Ổ đĩa sắp đầy"; còn 50 GiB / 100 GiB → không cảnh báo ổ đĩa (không phụ thuộc ổ thật của máy chạy thử)', async () => {
  const D = mkdtempSync(join(tmpdir(), 'sl-disk-')); writeFileSync(join(D, 'trang-thai.json'), '{}');
  const rp = v => spawnSync(process.execPath, [join(HERE, 'bao-cao-sao-luu.mjs'), '--project', 'p', '--thu-muc', D], { encoding: 'utf8', env: { ...process.env, SAO_LUU_CHE_DO_THU: '1', SAO_LUU_GIA_LAP_O_DIA: v } });
  const thap = rp(`${2 * 2 ** 30},${100 * 2 ** 30}`), du = rp(`${50 * 2 ** 30},${100 * 2 ** 30}`);
  ok(/Ổ đĩa sắp đầy/.test(thap.stdout), 'thiếu cảnh báo ổ thấp: ' + thap.stdout.slice(0, 300)); ok(!/Ổ đĩa sắp đầy/.test(du.stdout) && /còn trống 50\.0 GiB/.test(du.stdout), 'ổ đủ vẫn cảnh báo / không dùng giá trị giả lập: ' + du.stdout.slice(0, 300));
  rmSync(D, { recursive: true, force: true }); return '2 GiB → cảnh báo · 50 GiB → không'; });

const pass = R.filter(r => r[1] !== 'FAIL').length;
for (const [id, kq, ten, ct, t] of R) console.log(`${kq.padEnd(14)} ${id.padEnd(4)} ${ten} | ${ct} (${t} ms)`);
console.log(`TỔNG ${pass}/${R.length}`);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify({ bo: 'sao-luu-sua-loi', moiTruong: 'Firestore giả lập (PASS MÔ PHỎNG)', tong: R.length, dat: pass, ket_qua: R.map(([id, kq, ten, ct, ms]) => ({ id, kq, ten, ct, ms })) }, null, 1));
process.exit(pass === R.length ? 0 : 1);
