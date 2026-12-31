// BỘ THỬ PHƯƠNG ÁN D – XÁC MINH HẰNG NGÀY THEO NHÓM (GĐ 2.3.5). Firestore giả lập → PASS MÔ PHỎNG. Emulator: qa-emulator/full-dr-emulator.mjs (CHƯA CHẠY).
//   node kiem-nhom-tests.mjs [--json kq.json]
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { fakeDb, T, TS, FieldPath } from './gia-lap/bo-thu-chung.mjs';
import * as L from './sao-luu-lib.mjs';
const { cycleStart, cycleStep, memStore, loadSet, restoreRun, quetCauTruc, kiemNhom, incrRun, xacMinhPhamVi, xacMinhDiem, buildState, ns } = L;
const HERE = dirname(fileURLToPath(import.meta.url)), arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const R = [], ok = (c, m) => { if (!c) throw Error(m); };
const TEST = async (id, ten, ky, fn) => { try { R.push([id, 'PASS MÔ PHỎNG', ten, ky, await fn()]); } catch (e) { R.push([id, 'FAIL', ten, ky, String(e.stack || e.message).split('\n').slice(0, 2).join(' ').slice(0, 400)]); } };
const ms = db => db.now().toMillis(), PJ = 'demo-kn', opt = db => ({ project: PJ, Timestamp: TS, FieldPath, batch: 20, now: () => ms(db) });
const dem = db => db.stats.doc + db.stats.rong + db.stats.list + db.stats.count;
const kk = async db => { const s = memStore(); let r; do r = await quetCauTruc(db, { store: s, FieldPath, now: () => ms(db) }); while (r.trangThai !== 'xong'); return r.chungNhan; };
const kn = async (db, o = {}) => { const s = o.store || memStore(); let r, n = 0; do { r = await kiemNhom(db, { store: s, FieldPath, now: () => ms(db), ...o, store: s }); n++; } while (r.trangThai !== 'xong' && !o.motLan && n < 500); return o.motLan ? r : r.chungNhan; };
async function chuKy(db, ct) { const store = memStore(); await cycleStart(db, { ...opt(db), store, perPart: 30, cauTruc: ct }); let r; do r = await cycleStep(db, { ...opt(db), store }); while (r.trangThai === 'tam-dung'); db.advance(1000); return { id: r.M.id, M: r.M, files: store.files() }; }
const nen = db => { db.batRaw(); db.set('system/theo_doi', { batBuoc: true, tuLuc: TS.fromMillis(ms(db)) }); for (let i = 0; i < 40; i++) db.set('tasks/t' + i, { i, _u: TS.fromMillis(ms(db)) });
  db.set('receipts/r1', { n: 1 }); db.set('receipts/r1/lines/a', { amount: 5 }); db.set('receipts/r1/lines/ghost/evidence/e1', { f: 1 }); for (let i = 0; i < 20; i++) db.set(`chats/c1/messages/m${i}`, { t: i }); };
const viXacMinh = (chain, cert) => xacMinhDiem(chain.map(x => x.M), cert, buildState(chain.map(x => loadSet(x.M, x.files, ''))));
async function khoiPhuc(chain, cert) { const sets = chain.map(x => loadSet(x.M, x.files, '')), dst = fakeDb('dich-' + Math.random().toString(36).slice(2, 6));
  const r = await restoreRun(dst, { sets, mode: 'A', write: true, T: { ...T(dst), projectId: dst.name }, phamVi: xacMinhPhamVi(chain.map(x => x.M), cert), kiemKe: cert }); return { r, dst }; }
/** Ngày điển hình: CN kiểm kê cây + chu kỳ toàn bộ; sau đó ghi nghiệp vụ, gia tăng tối, kiểm theo nhóm. */
async function tuan(db, giua = () => {}, oy = {}) { const ct = await kk(db), b = await chuKy(db, ct); const ctTuan = await kk(db); giua(); db.advance(1000);
  const y = await incrRun(db, { ...opt(db), prevList: [b], cauTruc: ct, ...oy }); db.advance(1000); return { ct, b, ctTuan, y, chain: [b, y] }; }

await TEST('KN-01', 'Ngày thường: gia tăng tối + kiểm theo nhóm → điểm hôm nay VERIFIED_NHOM; khôi phục được, ghi rõ mức', 'VERIFIED_NHOM; khôi phục mã 0, đích đủ (kể cả dưới cha ảo); cảnh báo mức xác minh', async () => {
  const db = fakeDb(PJ); nen(db); const w = await tuan(db, () => { db.set('tasks/t3', { i: 33, _u: TS.fromMillis(ms(db)) }); db.set('tasks/moi', { m: 1, _u: TS.fromMillis(ms(db)) }); });
  const c = await kn(db, { certDayDu: w.ctTuan }), v = viXacMinh(w.chain, c); ok(v.trangThai === 'VERIFIED_NHOM', v.trangThai + ' ' + v.lyDo);
  const k = await khoiPhuc(w.chain, c); ok(k.r.exit === 0 && k.dst.M.has('tasks/moi') && k.dst.M.has('receipts/r1/lines/ghost/evidence/e1') && /THEO NHÓM/.test(k.r.canhBaoPhamVi || ''), 'mã ' + k.r.exit + ' ' + (k.r.loi || ''));
  return `điểm gia tăng: ${v.trangThai}; khôi phục mã 0, ${k.r.daGhi} tài liệu; nhãn: ${k.r.canhBaoPhamVi.slice(0, 60)}…`; });

await TEST('KN-02', 'Âm tính: QUẢN TRỊ SỬA TRỰC TIẾP tài liệu có sẵn nhưng GIỮ _u cũ (số lượng không đổi, _u không tăng → gia tăng không thấy) → kiểm theo nhóm phải bắt', 'INCOMPLETE (khác phiên bản), khôi phục bị chặn mã 3; ghi chú: tài liệu MỚI không dấu đã được gia tăng bắt nhờ đếm số lượng', async () => {
  const db = fakeDb(PJ); nen(db); db.advance(120000); const w = await tuan(db, () => { const cu = db.M.get('tasks/t3').d._u; db.setRaw('tasks/t3', { i: 999, boi: 'console', _u: cu }); }, { smallMax: 0 });   // smallMax 0 = collection lớn (quy mô thật) → gia tăng chỉ đọc theo _u   // sửa nhưng GIỮ _u CŨ → gia tăng (_u > mốc) không thấy
  const c = await kn(db, { certDayDu: w.ctTuan }), v = viXacMinh(w.chain, c); ok(v.trangThai === 'INCOMPLETE' && (v.khacDuongDan || []).some(x => x.path === 'tasks/t3'), v.trangThai + ' ' + JSON.stringify(v.theoDuongDan));
  const k = await khoiPhuc(w.chain, c); ok(k.r.exit === 3 && k.dst.M.size === 0, 'mã ' + k.r.exit);
  const db2 = fakeDb(PJ); nen(db2); const w2 = await tuan(db2, () => db2.setRaw('tasks/moi-khong-dau', { x: 1 })), v2 = viXacMinh(w2.chain, await kn(db2, { certDayDu: w2.ctTuan }));
  ok(v2.trangThai === 'VERIFIED_NHOM' && w2.y.M.counts.tasks === 41, 'tài liệu mới không dấu: ' + v2.trangThai);
  return 'sửa giữ _u cũ tasks/t3 → INCOMPLETE (khác phiên bản), chặn khôi phục; tài liệu MỚI không dấu: gia tăng đã lấy qua đếm số lượng → điểm hợp lệ'; });

await TEST('KN-03', 'Giới hạn ghi rõ: nhóm con MỚI (tasks/t1/scan) tạo ngoài ứng dụng sau kiểm kê cây → theo nhóm KHÔNG thấy (VERIFIED_NHOM); kiểm kê cây tuần sau → INCOMPLETE', 'mức theo nhóm không bị gọi là đầy đủ; kiểm kê cây bắt được', async () => {
  const db = fakeDb(PJ); nen(db); const w = await tuan(db, () => db.set('tasks/t1/scan/s1', { x: 1 }));
  const c = await kn(db, { certDayDu: w.ctTuan }), v = viXacMinh(w.chain, c); ok(v.trangThai === 'VERIFIED_NHOM', 'theo nhóm: ' + v.trangThai);
  const cay = await kk(db), v2 = viXacMinh(w.chain, cay); ok(v2.trangThai === 'INCOMPLETE', 'kiểm kê cây: ' + v2.trangThai); return 'theo nhóm: VERIFIED_NHOM (không thấy nhóm mới – đúng giới hạn đã ghi); kiểm kê cây: INCOMPLETE → chặn'; });

await TEST('KN-04', 'Collection GỐC mới (ngoài sơ đồ) tạo ngoài ứng dụng → kiểm theo nhóm phát hiện qua liệt kê gốc', 'gốc mới được kiểm; bản sao thiếu → INCOMPLETE', async () => {
  const db = fakeDb(PJ); nen(db); const w = await tuan(db, () => db.set('nhap_tay/x1', { a: 1 }));
  const c = await kn(db, { certDayDu: w.ctTuan }), v = viXacMinh(w.chain, c); ok(c.gocNgoai.includes('nhap_tay') && v.trangThai === 'INCOMPLETE', JSON.stringify([c.gocNgoai, v.trangThai])); return 'gốc "nhap_tay" phát hiện + cảnh báo; điểm INCOMPLETE'; });

await TEST('KN-05', 'Ngân sách 25 / lần: không vượt; tạm dừng rồi tiếp tục; kết quả = chạy liền', 'mỗi lần ≤ 25; cùng danh sách', async () => {
  const db = fakeDb(PJ); nen(db); const ct = await kk(db), s = memStore(); let r, lan = 0, max = 0;
  do { const a = dem(db); r = await kiemNhom(db, { store: s, FieldPath, budget: 25, now: () => ms(db), certDayDu: ct }); const t = dem(db) - a; max = Math.max(max, t); ok(t <= 25, 'vượt ' + t); lan++; } while (r.trangThai !== 'xong' && lan < 200);
  const lien = await kn(db, { certDayDu: ct }); ok(r.chungNhan.soTaiLieu === lien.soTaiLieu, `${r.chungNhan.soTaiLieu} ≠ ${lien.soTaiLieu}`); return `${lan} lần, tối đa ${max}, ${lien.soTaiLieu} tài liệu như chạy liền`; });

await TEST('KN-06', 'Chi phí: kiểm theo nhóm ≈ 1 lượt / tài liệu so với kiểm kê cây ≈ 2 (cùng dữ liệu 500 tài liệu)', 'tỷ lệ ≤ 0,6', async () => {
  const db = fakeDb(PJ); db.batRaw(); for (let i = 0; i < 300; i++) db.set('tasks/t' + i, { i }); for (let i = 0; i < 150; i++) db.set('chats/c' + (i % 5) + '/messages/m' + i, { i }); for (let i = 0; i < 50; i++) db.set('receipts/r' + i, { i });
  let a = dem(db); const ct = await kk(db), cay = dem(db) - a; a = dem(db); const c = await kn(db, { certDayDu: ct }), nhom = dem(db) - a;
  ok(nhom / cay <= 0.6 && c.soTaiLieu === ct.soTaiLieu, `nhóm ${nhom} / cây ${cay}`); return `kiểm kê cây ${cay} lượt, theo nhóm ${nhom} lượt (${(nhom / cay * 100).toFixed(0)}%) cho ${c.soTaiLieu} tài liệu`; });

await TEST('KN-07', 'CLI đầu-cuối: full → quet-cau-truc → incr → kiem-nhom; điểm toàn bộ giữ VERIFIED, điểm gia tăng VERIFIED_NHOM; khoi-phuc từ điểm mới nhất mã 0', 'không hạ mức; khôi phục ghi rõ mức', async () => {
  const T0 = mkdtempSync(join(tmpdir(), 'kn-cli-')), env = { ...process.env, GIA_LAP_TEP: join(T0, 'db.json'), FIRESTORE_EMULATOR_HOST: '127.0.0.1:9' }, dir = join(T0, 'sl');
  const node = (f, a = []) => spawnSync(process.execPath, ['--import', join(HERE, 'gia-lap/dang-ky.mjs'), f, ...a], { encoding: 'utf8', env, cwd: T0 });
  writeFileSync(join(T0, 's.mjs'), `import { initializeApp } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore'; const db = getFirestore(initializeApp({ projectId: 'demo-kn' })), U = () => FieldValue.serverTimestamp();
const m = process.argv[2]; if (m === 'a') { await db.doc('system/theo_doi').set({batBuoc:true,tuLuc:U(),_u:U()}); for (let i = 0; i < 20; i++) await db.doc('tasks/t' + i).set({ i, _u: U() }); await db.doc('receipts/r/lines/g/evidence/e').set({ e: 1, _u: U() }); }
else { await db.doc('tasks/t5').set({ i: 55, _u: U() }); await db.doc('tasks/moi').set({ m: 1, _u: U() }); }`);
  node(join(T0, 's.mjs'), ['a']); const sl = k => node(join(HERE, 'sao-luu.mjs'), ['--project', 'demo-kn', '--kieu', k, '--thu-muc', dir]);
  const ma = [sl('quet-cau-truc').status, sl('full').status, sl('quet-cau-truc').status]; node(join(T0, 's.mjs'), ['b']); ma.push(sl('incr').status); const n = sl('kiem-nhom'); ma.push(n.status);
  const ids = JSON.parse(readFileSync(join(dir, 'trang-thai.json'), 'utf8')), xm = ids.xacMinhDiem; ok(xm.VERIFIED >= 1 && xm.VERIFIED_NHOM >= 1, JSON.stringify(xm) + n.stdout.slice(-300));
  const k = node(join(HERE, 'khoi-phuc.mjs'), ['--project', 'demo-kn-dst', '--che-do', 'A', '--khac-project', '--ghi', '--thu-muc', dir]);
  const d = JSON.parse(readFileSync(join(T0, 'db.json'), 'utf8')).p['demo-kn-dst'] || {}; ok(k.status === 0 && d['tasks/moi'] && d['receipts/r/lines/g/evidence/e'], 'khôi phục mã ' + k.status + ' ' + k.stdout.slice(-300));
  rmSync(T0, { recursive: true, force: true }); return `mã lệnh ${ma.join('/')}; ${xm.VERIFIED} điểm đầy đủ + ${xm.VERIFIED_NHOM} theo nhóm; khôi phục điểm mới nhất mã 0`; });

const pass = R.filter(r => r[1] !== 'FAIL').length;
for (const [id, kq, ten, ky, ct] of R) console.log(`${kq.padEnd(14)} ${id} ${ten} | kỳ vọng: ${ky} | thực tế: ${ct}`);
console.log(`TỔNG ${pass}/${R.length}`);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify({ bo: 'kiem-nhom-tests', moiTruong: 'Firestore giả lập (PASS MÔ PHỎNG)', ket_qua: R.map(([id, kq, ten, ky, ct]) => ({ id, kq, ten, kyVong: ky, thucTe: ct })) }, null, 1));
process.exit(pass === R.length ? 0 : 1);
