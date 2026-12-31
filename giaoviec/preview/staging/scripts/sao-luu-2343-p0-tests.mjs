// BỘ THỬ P0 – GĐ 2.3.4.3: "MẤT DỮ LIỆU NHƯNG BÁO KHÔI PHỤC THÀNH CÔNG" (cha ảo, nhiều cấp, ngoài sơ đồ, thay đổi giữa chừng, đối soát độc lập).
// Firestore giả lập trong bộ nhớ (ListDocuments showMissing có phân trang như thật) → PASS MÔ PHỎNG, KHÔNG thay Emulator.
// Bản Emulator của các kịch bản QA: qa-emulator/p0-p1-emulator.mjs (CHƯA CHẠY ở môi trường Claude – tải Emulator bị chặn 403).
// BẤT BIẾN kiểm ở MỌI ca (hàm batBien): KHÔNG BAO GIỜ có tình huống nguồn có tài liệu tại mốc → đích thiếu → điểm VERIFIED và khôi phục mã 0.
// Bộ thử chỉ dùng API chung với mã cũ (quetCauTruc, cycleStart/Step, incrRun, xacMinhPhamVi, restoreRun) nên chạy được trên f0b3b24 để có bằng chứng TRƯỚC SỬA.
//   node sao-luu-2343-p0-tests.mjs [--ca P0-0] [--json kq.json]
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { fakeDb, T, TS, FieldPath } from './gia-lap/bo-thu-chung.mjs';
import * as L from './sao-luu-lib.mjs';
const { cycleStart, cycleStep, memStore, loadSet, restoreRun, quetCauTruc, incrRun, restoreChain, xacMinhPhamVi, ns, patternOf } = L;
const HERE = dirname(fileURLToPath(import.meta.url)), arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, ONLY = arg('--ca');
const R = [], ok = (c, m) => { if (!c) throw Error(m); };
const TEST = async (id, ten, ky, fn) => { if (ONLY && !id.startsWith(ONLY)) return; const t = Date.now(); try { R.push([id, 'PASS MÔ PHỎNG', ten, ky, await fn(), Date.now() - t]); } catch (e) { R.push([id, 'FAIL', ten, ky, String(e.message).split('\n')[0].slice(0, 500), Date.now() - t]); } };
const ms = db => db.now().toMillis(), PJ = 'demo-p0', opt = db => ({ project: PJ, Timestamp: TS, FieldPath, batch: 5, now: () => ms(db) });
const BO_QUA = /^chats\/[^/]+\/state\//;
const kk = async (db, o = {}) => { const store = o.store || memStore(); let r, n = 0; do { r = await quetCauTruc(db, { store, FieldPath, now: () => ms(db), ...o, store }); n++; } while (r.trangThai === 'tam-dung' && !o.motLan && n < 500); return o.motLan ? r : r.chungNhan; };
async function chuKy(db, { ct = null, budget = Infinity, giua = null, ngat = null } = {}) {
  const store = memStore(); await cycleStart(db, { ...opt(db), store, perPart: 10, cauTruc: ct }); let r, n = 0;
  for (;;) { n++; try { r = await cycleStep(db, { ...opt(db), store, budget, ngatSauLo: ngat ? ngat(n) : Infinity }); } catch (e) { if (!/gian-doan-gia-lap/.test(e.message)) throw e; r = { trangThai: 'gian-doan' }; }
    if (r.trangThai === 'xong' || r.trangThai === 'chua-day-du' || r.trangThai === 'loi-xac-minh' || n > 400) break; if (giua) await giua(n); }
  ok(r.M, 'chu kỳ không hoàn tất: ' + r.trangThai + ' ' + JSON.stringify(r.loi || '')); db.advance(1000); return { id: r.M.id, M: r.M, files: store.files(), lan: n };
}
async function khoiPhuc(chain, ct2, o = {}) {
  const sets = chain.map(x => loadSet(x.M, x.files, '')), v = xacMinhPhamVi(chain.map(x => x.M), ct2), dst = fakeDb('dich-' + Math.random().toString(36).slice(2, 7));
  const r = await restoreRun(dst, { sets, mode: 'A', write: true, T: { ...T(dst), projectId: dst.name }, phamVi: v, kiemKe: ct2, chapNhanChuaXacMinh: !!o.chapNhan, truocDoiSoat: o.truocDoiSoat ? () => o.truocDoiSoat(dst) : null });
  return { v, r, dst, P: ns(chain[chain.length - 1].M.markStart) };
}
/** Tài liệu có THẬT ở nguồn tại mốc P (tạo ≤ P, còn tồn tại) mà đích không có. */
const thieuTaiDich = (src, dst, P) => [...src.M].filter(([p, x]) => x.c <= P && !BO_QUA.test(p) && !p.startsWith('_khoa_khoi_phuc/') && !dst.M.has(p)).map(([p]) => p);
function batBien(src, k, ten = '') { const miss = thieuTaiDich(src, k.dst, k.P), tt = k.r.phamVi ? k.r.phamVi.trangThai : k.v.trangThai;
  if (miss.length && k.r.exit === 0) throw Error(`VI PHẠM BẤT BIẾN${ten}: khôi phục mã 0 (${tt}) nhưng đích THIẾU ${miss.length}: ${miss.slice(0, 4).join(', ')}`);
  if (miss.length && tt === 'VERIFIED' && k.r.exit !== 3) throw Error(`VI PHẠM BẤT BIẾN${ten}: điểm VERIFIED nhưng đích thiếu ${miss.join(', ')} (mã ${k.r.exit})`);
  return miss; }
const coDu = (src, k) => { const miss = batBien(src, k); ok(k.r.exit === 0, 'khôi phục mã ' + k.r.exit + ' – ' + (k.r.loi || '')); ok(!miss.length, 'đích thiếu ' + miss.join(', ')); return k; };
const biChan = (src, k) => { batBien(src, k); ok(k.r.exit === 3, 'mong đợi CHẶN trước khi ghi (mã 3), nhận mã ' + k.r.exit + ' ' + (k.r.loi || '')); ok(k.dst.M.size === 0, 'đích đã bị ghi ' + k.dst.M.size + ' tài liệu dù bị chặn'); return k; };
const nen = (db, extra = () => {}) => { db.batRaw(); db.set('receipts/r', { name: 'R' }); db.set('receipts/r/lines/a', { amount: 123 }); extra(); };
const F1 = 'receipts/r/lines/ghost/evidence/f1';
const tom = k => `${k.r.phamVi ? k.r.phamVi.trangThai : k.v.trangThai}, mã ${k.r.exit}, đích ${k.dst.M.size} tài liệu${k.r.lop3 ? ', lớp 3 kiểm ' + k.r.lop3.kiem : ''}`;
/** Quy trình chuẩn: kiểm kê TRƯỚC → chu kỳ toàn bộ (kế hoạch theo kiểm kê) → kiểm kê SAU mốc → khôi phục A vào đích trống. */
async function quyTrinh(db, o = {}) { const ct = o.khongQuetTruoc ? null : await kk(db); if (o.sauQuet) await o.sauQuet(); const b = await chuKy(db, { ct, ...o.chuKy }); if (o.sauSaoLuu) await o.sauSaoLuu(b);
  const ct2 = await kk(db); return { b, ct, ct2, k: await khoiPhuc([b], ct2, o) }; }

await TEST('P0-01', 'Cha tồn tại, con tồn tại (control.mjs)', 'VERIFIED, mã 0, đích có f1 và dòng a', async () => {
  const db = fakeDb(PJ); nen(db, () => { db.set('receipts/r/lines/ghost', { amount: 9 }); db.set(F1, { name: 'invoice' }); }); const { k } = await quyTrinh(db); coDu(db, k); ok(k.dst.M.has(F1), 'thiếu f1'); return tom(k); });
await TEST('P0-02', 'Cha bị xóa, con còn (cli.mjs) – kiểm kê trước sao lưu', 'kiểm kê thấy nhánh cha ảo → sao lưu đủ f1 → VERIFIED, mã 0, đích có f1', async () => {
  const db = fakeDb(PJ); nen(db, () => { db.set(F1, { name: 'invoice' }); db.set('receipts/r/lines/ghost', { amount: 9 }); db.del('receipts/r/lines/ghost'); });
  const { k, ct } = await quyTrinh(db); coDu(db, k); ok(k.dst.M.has(F1), 'thiếu f1'); return tom(k) + `; kiểm kê trước: cha ảo ${ct.soChaKhongTonTai}`; });
await TEST('P0-02b', 'Cha bị xóa, con còn – bản sao lưu lập KHI CHƯA kiểm kê (chưa biết nhánh)', 'kiểm kê sau mốc → INCOMPLETE, CHẶN trước khi ghi (mã 3), đích trống', async () => {
  const db = fakeDb(PJ); nen(db, () => { db.set(F1, { name: 'invoice' }); }); const { k } = await quyTrinh(db, { khongQuetTruoc: true }); biChan(db, k); return tom(k) + ' – ' + (k.r.loi || '').slice(0, 120); });
await TEST('P0-03', 'Cha chưa từng được tạo, con tồn tại (deep.mjs)', 'đủ f1, VERIFIED, mã 0', async () => {
  const db = fakeDb(PJ); nen(db, () => db.set(F1, { name: 'invoice' })); const { k } = await quyTrinh(db); coDu(db, k); ok(k.dst.M.has(F1), 'thiếu f1'); return tom(k); });
await TEST('P0-03b', 'deep.mjs nguyên trạng: chu kỳ với kiểm kê TRƯỚC + kiểm kê SAU, khôi phục với chứng nhận sau', 'không có "nguồn có – đích thiếu – mã 0"', async () => {
  const db = fakeDb(PJ); nen(db, () => db.set(F1, { name: 'invoice' })); const ct = await kk(db), b = await chuKy(db, { ct }), ct2 = await kk(db), k = await khoiPhuc([b], ct2); batBien(db, k); return tom(k); });
await TEST('P0-04', 'Hai cấp cha ảo liên tiếp (receipts/r/lines/g1/sub/g2/evidence/f2)', 'đủ f2, VERIFIED, mã 0', async () => {
  const db = fakeDb(PJ); const p = 'receipts/r/lines/g1/sub/g2/evidence/f2'; nen(db, () => db.set(p, { v: 2 })); const { k, ct } = await quyTrinh(db); coDu(db, k); ok(k.dst.M.has(p), 'thiếu ' + p); return tom(k) + `; cha ảo ${ct.soChaKhongTonTai}`; });
await TEST('P0-05', 'Ba cấp lồng nhau trở lên, xen cha có thật / cha ảo (a/x/b/y/c/z/d/w/e/v)', 'đủ mọi tài liệu ở mọi cấp', async () => {
  const db = fakeDb(PJ); nen(db, () => { db.set('tasks/x', { v: 0 }); db.set('tasks/x/b/y/c/z', { v: 3 }); db.set('tasks/x/b/y/c/z/d/w/e/v', { v: 5 }); db.set('tasks/x/b/y2/c/z2/d/w2', { v: 4 }); });
  const { k } = await quyTrinh(db); coDu(db, k); return tom(k); });
await TEST('P0-06', 'Collection con ngoài sơ đồ dưới cha có thật (projects/p/notes)', 'đủ notes, VERIFIED', async () => {
  const db = fakeDb(PJ); nen(db, () => { db.set('projects/p', { n: 1 }); for (let i = 0; i < 7; i++) db.set('projects/p/notes/n' + i, { i }); }); const { k } = await quyTrinh(db); coDu(db, k); return tom(k); });
await TEST('P0-07', 'Collection con đã biết (lines) chứa nhóm ngoài sơ đồ (evidence) dưới cha có thật', 'đủ evidence', async () => {
  const db = fakeDb(PJ); nen(db, () => db.set('receipts/r/lines/a/evidence/e1', { f: 1 })); const { k } = await quyTrinh(db); coDu(db, k); ok(k.dst.M.has('receipts/r/lines/a/evidence/e1'), 'thiếu e1'); return tom(k); });
await TEST('P0-08', 'Nhiều collection cùng tên "evidence" ở nhiều đường dẫn (có thật / cha ảo / gốc)', 'đủ cả 4 vị trí', async () => {
  const db = fakeDb(PJ); const ps = ['receipts/r/lines/a/evidence/e1', 'receipts/r/lines/ghost/evidence/e2', 'projects/p9/evidence/e3', 'evidence/e4']; nen(db, () => ps.forEach((p, i) => db.set(p, { i })));
  const { k } = await quyTrinh(db); coDu(db, k); ok(ps.every(p => k.dst.M.has(p)), 'thiếu ' + ps.filter(p => !k.dst.M.has(p))); return tom(k); });
await TEST('P0-09', 'Xóa cha TRƯỚC khi sao lưu (sau kiểm kê trước)', 'không báo thành công thiếu; f1 có ở đích', async () => {
  const db = fakeDb(PJ); nen(db, () => { db.set('receipts/r/lines/ghost', { amount: 9 }); db.set(F1, { n: 1 }); });
  const { k } = await quyTrinh(db, { sauQuet: () => db.del('receipts/r/lines/ghost') }); coDu(db, k); ok(k.dst.M.has(F1), 'thiếu f1'); return tom(k); });
await TEST('P0-10', 'Xóa cha TRONG quá trình sao lưu (giữa các lần chạy chu kỳ có ngân sách)', 'không vi phạm bất biến; nếu mã 0 thì đủ f1', async () => {
  const db = fakeDb(PJ); nen(db, () => { for (let i = 0; i < 30; i++) db.set('tasks/t' + i, { i }); db.set('receipts/r/lines/ghost', { amount: 9 }); db.set(F1, { n: 1 }); });
  const { k } = await quyTrinh(db, { chuKy: { budget: 12, giua: n => { if (n === 2) db.del('receipts/r/lines/ghost'); } } }); batBien(db, k); ok(k.r.exit === 0 || k.r.exit === 3, 'mã ' + k.r.exit); return tom(k); });
await TEST('P0-11', 'Tạo mới tài liệu con dưới cha ảo TRONG quá trình sao lưu (nhóm đã biết qua kiểm kê và nhóm mới hoàn toàn)', 'không vi phạm bất biến (đủ hoặc bị chặn)', async () => {
  const db = fakeDb(PJ); nen(db, () => { for (let i = 0; i < 30; i++) db.set('tasks/t' + i, { i }); db.set(F1, { n: 1 }); });
  const { k } = await quyTrinh(db, { chuKy: { budget: 12, giua: n => { if (n === 2) { db.set('receipts/r/lines/g2/evidence/f3', { n: 3 }); db.set('receipts/r/lines/g3/scan/s1', { n: 4 }); } } } });
  batBien(db, k); ok(k.r.exit === 0 || k.r.exit === 3, 'mã ' + k.r.exit); return tom(k); });
await TEST('P0-12', 'Xóa rồi tạo lại tài liệu cha trước sao lưu', 'đủ cha + con', async () => {
  const db = fakeDb(PJ); nen(db, () => { db.set('receipts/r/lines/ghost', { v: 1 }); db.set(F1, { n: 1 }); db.del('receipts/r/lines/ghost'); db.set('receipts/r/lines/ghost', { v: 2 }); });
  const { k } = await quyTrinh(db); coDu(db, k); ok(k.dst.M.has('receipts/r/lines/ghost') && k.dst.M.has(F1), 'thiếu cha/con'); return tom(k); });
await TEST('P0-13', 'Bản TOÀN BỘ có dữ liệu cha ảo – kiểm kê sau mốc theo đường dẫn', 'VERIFIED chỉ khi đủ', async () => {
  const db = fakeDb(PJ); nen(db, () => { for (let i = 0; i < 5; i++) db.set(`receipts/r/lines/g${i}/evidence/f`, { i }); }); const { k } = await quyTrinh(db); coDu(db, k); return tom(k); });
await TEST('P0-14', 'Bản GIA TĂNG có dữ liệu cha ảo (sau chu kỳ, thêm f mới dưới cha ảo rồi gia tăng)', 'chuỗi chu kỳ + gia tăng khôi phục đủ', async () => {
  const db = fakeDb(PJ); nen(db, () => db.set(F1, { n: 1 })); const ct = await kk(db), b = await chuKy(db, { ct }); db.set('receipts/r/lines/ghost9/evidence/f9', { n: 9 }); db.advance(1000);
  const y = await incrRun(db, { ...opt(db), prevList: [b], cauTruc: ct }); db.advance(1000); const ct2 = await kk(db), k = await khoiPhuc([b, y], ct2); coDu(db, k); ok(k.dst.M.has('receipts/r/lines/ghost9/evidence/f9'), 'thiếu f9'); return tom(k); });
await TEST('P0-15', 'Khôi phục từ chuỗi NHIỀU bản gia tăng có thay đổi dưới cha ảo', 'đủ, đúng giá trị cuối', async () => {
  const db = fakeDb(PJ); nen(db, () => db.set(F1, { n: 1 })); const ct = await kk(db), chain = [await chuKy(db, { ct })];
  for (let i = 2; i <= 4; i++) { db.set(F1, { n: i }); db.set(`receipts/r/lines/gh${i}/evidence/x`, { i }); db.advance(1000); chain.push(await incrRun(db, { ...opt(db), prevList: chain, cauTruc: ct })); }
  db.advance(1000); const ct2 = await kk(db), k = await khoiPhuc(chain, ct2); coDu(db, k); ok(k.dst.get(F1).n === 4, 'giá trị f1 ' + JSON.stringify(k.dst.get(F1))); return tom(k) + `, chuỗi ${chain.length} bản`; });
await TEST('P0-16', 'Mất điện giữa kiểm kê (lỗi giữa trang) rồi chạy tiếp', 'chứng nhận sau tiếp tục = chứng nhận chạy liền (cùng danh sách đường dẫn)', async () => {
  const db = fakeDb(PJ); nen(db, () => { for (let i = 0; i < 40; i++) db.set('receipts/r/notes/n' + i, { i }); db.set(F1, { n: 1 }); });
  const store = memStore(); let lan = 0; db.hooks.beforeListPage = () => { if (++lan === 4) throw Error('mat-dien-gia-lap'); };
  let loi = 0, r; for (;;) { try { r = await quetCauTruc(db, { store, FieldPath, now: () => ms(db), lo: 7 }); } catch (e) { loi++; continue; } if (r.trangThai === 'xong') break; }
  db.hooks.beforeListPage = null; const lien = await kk(db, { lo: 7 }), a = (r.chungNhan.duongDan || []).map(x => x[0]).sort(), b2 = (lien.duongDan || []).map(x => x[0]).sort();
  ok(loi === 1, 'không giả lập được mất điện'); ok(r.chungNhan.soTaiLieu === lien.soTaiLieu && JSON.stringify(a) === JSON.stringify(b2), `lệch: ${r.chungNhan.soTaiLieu} vs ${lien.soTaiLieu}`);
  return `${loi} lần mất điện, tiếp tục → ${r.chungNhan.soTaiLieu} tài liệu, ${r.chungNhan.soChaKhongTonTai} cha ảo = chạy liền`; });
await TEST('P0-17', 'Mất mạng giữa sao lưu (gián đoạn ở lô 2) rồi chạy tiếp', 'đủ, VERIFIED, mã 0', async () => {
  const db = fakeDb(PJ); nen(db, () => { for (let i = 0; i < 30; i++) db.set('tasks/t' + i, { i }); db.set(F1, { n: 1 }); }); let lan = 0;
  const { k } = await quyTrinh(db, { chuKy: { budget: 15, ngat: n => n === 2 && lan++ === 0 ? 1 : Infinity } }); coDu(db, k); return tom(k); });
await TEST('P0-18', 'Thiếu 1 tài liệu nhưng TỔNG TIỀN không đổi (xóa dòng amount 0 ở đích trước đối soát)', 'đối soát phát hiện (mã 6)', async () => {
  const db = fakeDb(PJ); nen(db, () => db.set('receipts/r/lines/zero', { amount: 0 })); const { k } = await quyTrinh(db, { truocDoiSoat: d => d.del('receipts/r/lines/zero') });
  ok(k.r.exit === 6 && k.r.doiSoat.some(x => x.path === 'receipts/r/lines/zero' && /thieu/.test(x.loi)), 'không phát hiện: mã ' + k.r.exit + JSON.stringify(k.r.doiSoat)); return 'mã 6: ' + k.r.doiSoat.map(x => x.path + ' ' + x.loi).join('; '); });
await TEST('P0-19', 'Thiếu 1 + thừa 1 (tổng số lượng không đổi)', 'mã 6, có cả "thieu" và "thua"', async () => {
  const db = fakeDb(PJ); nen(db, () => db.set('receipts/r/lines/b', { amount: 7 })); const { k } = await quyTrinh(db, { truocDoiSoat: d => { d.del('receipts/r/lines/b'); d.setRaw('receipts/r/lines/c', { amount: 7 }); } });
  ok(k.r.exit === 6 && k.r.doiSoat.some(x => /thieu/.test(x.loi)) && k.r.doiSoat.some(x => x.loi === 'thua'), JSON.stringify(k.r.doiSoat)); return k.r.doiSoat.map(x => x.path + ' ' + x.loi).join('; '); });
await TEST('P0-20', 'Nội dung giống nhưng SAI KIỂU (123 → "123")', 'mã 6, khac-kieu', async () => {
  const db = fakeDb(PJ); nen(db); const { k } = await quyTrinh(db, { truocDoiSoat: d => { const x = d.get('receipts/r/lines/a'); d.setRaw('receipts/r/lines/a', { ...x, amount: '123' }); } });
  ok(k.r.exit === 6 && k.r.doiSoat.some(x => x.loi === 'khac-kieu'), JSON.stringify(k.r.doiSoat)); return k.r.doiSoat.map(x => x.path + ' ' + x.loi).join('; '); });
await TEST('P0-21', 'Chứng nhận phạm vi KIỂU CŨ (không có kiểm kê theo đường dẫn) dù mốc sau bản sao', 'không VERIFIED, chặn trước khi ghi (mã 3)', async () => {
  const db = fakeDb(PJ); nen(db, () => db.set(F1, { n: 1 })); const b = await chuKy(db, { ct: null }); const moi = await kk(db);
  const cu = JSON.parse(JSON.stringify(moi)); delete cu.phienBan; delete cu.tepDuongDan; delete cu.shaDuongDan; cu.mau = { 'receipts/*/lines': 1, receipts: 1, system: 1 }; cu.goc = ['receipts', 'system']; cu.minTao = {};
  const k = await khoiPhuc([b], cu); biChan(db, k); return tom(k) + ' – ' + (k.r.loi || '').slice(0, 140); });
await TEST('P0-22', 'Collection con thay đổi SAU kiểm kê, TRƯỚC mốc (nhóm mới không có trong kế hoạch)', 'INCOMPLETE, chặn (mã 3)', async () => {
  const db = fakeDb(PJ); nen(db); const { k } = await quyTrinh(db, { sauQuet: () => { db.advance(10); db.set('receipts/r/lines/a/scan/s1', { v: 1 }); } }); biChan(db, k); return tom(k); });
await TEST('P0-23', 'Ngân sách 25 khiến kiểm kê chưa đọc hết nhánh (80 notes + cha ảo)', 'mỗi lần ≤ 25 lượt; khi chưa xong: không VERIFIED, khôi phục bị chặn; xong: đủ', async () => {
  const db = fakeDb(PJ); nen(db, () => { for (let i = 0; i < 80; i++) db.set('receipts/r/notes/n' + i, { i }); db.set(F1, { n: 1 }); });
  const ct0 = await kk(db), b = await chuKy(db, { ct: ct0 }), store = memStore(), lan = []; let r;
  const d0 = () => db.stats.doc + db.stats.rong + db.stats.list + db.stats.count;
  r = await kk(db, { store, budget: 25, motLan: true }); lan.push(r.reads);
  const kDo = await khoiPhuc([b], null); biChan(db, kDo);
  for (let i = 0; i < 60 && r.trangThai !== 'xong'; i++) { const a = d0(); r = await kk(db, { store, budget: 25, motLan: true }); const thuc = d0() - a; lan.push(thuc); ok(thuc <= 25, `lần ${i + 2} tiêu ${thuc} > 25 (bộ đếm giả lập)`); }
  ok(r.trangThai === 'xong', 'không xong sau 60 lần'); const k = await khoiPhuc([b], r.chungNhan); coDu(db, k); return `${lan.length} lần, tối đa ${Math.max(...lan)} lượt/lần; giữa chừng: chặn mã 3; xong: ${tom(k)}`; });
await TEST('P0-24', 'Khôi phục xong nhưng CỐ Ý xóa 1 tài liệu ở đích trước khi đối soát (tài liệu dưới cha ảo)', 'mã 6', async () => {
  const db = fakeDb(PJ); nen(db, () => db.set(F1, { n: 1 })); const { k } = await quyTrinh(db, { truocDoiSoat: d => d.del(F1) });
  ok(k.r.exit === 6 && k.r.doiSoat.some(x => x.path === F1), 'mã ' + k.r.exit + ' ' + JSON.stringify(k.r.doiSoat)); return 'mã 6: ' + k.r.doiSoat.map(x => x.path + ' ' + x.loi).join('; '); });

// ---- P0-25: TÁI HIỆN NGUYÊN VĂN cli.mjs / control.mjs / deep.mjs qua LỆNH CLI (sao-luu.mjs, khoi-phuc.mjs) trên firebase-admin giả lập ----
function cliEnv(project) { const T0 = mkdtempSync(join(tmpdir(), 'p0-cli-')), env = { ...process.env, GIA_LAP_TEP: join(T0, 'db.json'), FIRESTORE_EMULATOR_HOST: '127.0.0.1:9' }, dir = join(T0, 'sl');
  const node = (file, a = []) => spawnSync(process.execPath, ['--import', join(HERE, 'gia-lap/dang-ky.mjs'), file, ...a], { encoding: 'utf8', env, cwd: T0 });
  const exec = a => { const r = node(join(HERE, a[0]), [...a.slice(1), '--thu-muc', dir]); return r; };
  const js = code => { const f = join(T0, 'x' + Math.random().toString(36).slice(2) + '.mjs'); writeFileSync(f, `import { initializeApp } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore';
const make = p => getFirestore(initializeApp({ projectId: p }, p)), U = () => FieldValue.serverTimestamp(); ${code}`); const r = node(f); if (r.status) throw Error('js ' + r.stderr.slice(-400)); return r.stdout.trim(); };
  return { T0, exec, js, dir }; }
const cliKichBan = async (ten, giuCha, chaTungCo) => { const P = 'demo-' + ten, E = cliEnv(P);
  E.js(`const db = make('${P}'); await db.doc('system/theo_doi').set({batBuoc:true,tuLuc:U(),_u:U()}); await db.doc('receipts/r').set({name:'R',_u:U()}); await db.doc('receipts/r/lines/a').set({amount:123,_u:U()});
    await db.doc('${F1}').set({name:'invoice',_u:U()}); ${chaTungCo ? `await db.doc('receipts/r/lines/ghost').set({amount:9,_u:U()}); ${giuCha ? '' : "await db.doc('receipts/r/lines/ghost').delete();"}` : ''}`);
  const out = [], b = (...a) => { const r = E.exec(['sao-luu.mjs', '--project', P, ...a]); out.push(a.join(' ') + ' → ' + r.status); return r; };
  b('--kieu', 'quet-cau-truc'); b('--kieu', 'full'); b('--kieu', 'quet-cau-truc');
  const rk = E.exec(['khoi-phuc.mjs', '--project', P + '-dst', '--che-do', 'A', '--khac-project', '--ghi']); out.push('khoi-phuc → ' + rk.status);
  const ton = JSON.parse(E.js(`const s = make('${P}'), d = make('${P}-dst'); console.log(JSON.stringify({ src: (await s.doc('${F1}').get()).exists, dst: (await d.doc('${F1}').get()).exists, a: (await d.doc('receipts/r/lines/a').get()).exists }));`));
  rmSync(E.T0, { recursive: true, force: true });
  if (ton.src && !ton.dst && rk.status === 0) throw Error(`${ten}: VI PHẠM – nguồn có f1, đích KHÔNG, khôi phục mã 0 (${out.join(' | ')}) ${rk.stdout.split('\n').find(l => /Phạm vi/.test(l)) || ''}`);
  ok(rk.status === 0 && ton.dst && ton.a, `${ten}: mong đợi đủ f1 + a và mã 0; nhận mã ${rk.status} ${JSON.stringify(ton)} ${rk.stdout.slice(-300)}`);
  return `${ten}: ${out.join(' | ')}; đích có f1=${ton.dst}`; };
await TEST('P0-25a', 'Tái hiện NGUYÊN VĂN cli.mjs (xóa cha ghost trước quét) qua CLI', 'đích có f1, mã 0 (không có "nguồn có – đích thiếu – mã 0")', () => cliKichBan('deep', false, true));
await TEST('P0-25b', 'Tái hiện NGUYÊN VĂN control.mjs (giữ cha) qua CLI', 'đích có f1, mã 0', () => cliKichBan('control', true, true));
await TEST('P0-25c', 'Tái hiện deep.mjs (cha chưa từng tạo) qua CLI', 'đích có f1, mã 0', () => cliKichBan('deepnone', false, false));

const pass = R.filter(r => r[1] !== 'FAIL').length;
for (const [id, kq, ten, ky, ct, t] of R) console.log(`${kq.padEnd(14)} ${id.padEnd(7)} ${ten} | kỳ vọng: ${ky} | thực tế: ${ct} (${t} ms)`);
console.log(`TỔNG ${pass}/${R.length}`);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify({ bo: 'sao-luu-2343-p0', moiTruong: 'Firestore giả lập (PASS MÔ PHỎNG)', node: process.version, tong: R.length, dat: pass, ket_qua: R.map(([id, kq, ten, ky, ct, ms]) => ({ id, kq, ten, kyVong: ky, thucTe: ct, ms })) }, null, 1));
process.exit(pass === R.length ? 0 : 1);
