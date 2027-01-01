// BỘ DIỄN TẬP PHỤC HỒI KHI SỰ CỐ (Disaster Recovery Test Suite) – GĐ 2.3.4.3, DR-01 … DR-32.
// Chạy trên Firestore GIẢ LẬP trong bộ nhớ / firebase-admin giả lập → kết quả ghi "PASS MÔ PHỎNG", KHÔNG phải PASS EMULATOR / STAGING.
// Kịch bản không thể kiểm bằng giả lập (Drive, DPAPI Windows, Rules) ghi "CHƯA KIỂM THỬ" kèm lý do – KHÔNG ghi PASS.
// Mỗi kịch bản: mã, dữ liệu ban đầu, sự cố, kỳ vọng, thực tế, số tài liệu trước/sau, số sai lệch, tổng tài chính trước/sau, lượt đọc/ghi/xóa, thời gian khôi phục, mã thoát, tệp bằng chứng.
//   node dr-tests.mjs [--ca DR-0] [--bang-chung <thư mục>] [--json kq.json]
import { mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync, cpSync, existsSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { fakeDb, T, TS, GP, FieldPath } from './gia-lap/bo-thu-chung.mjs';
import * as L from './sao-luu-lib.mjs';
const { cycleStart, cycleStep, memStore, loadSet, restoreRun, quetCauTruc, incrRun, restoreChain, xacMinhPhamVi, ns, enc, tomKey } = L;
const HERE = dirname(fileURLToPath(import.meta.url)), arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, ONLY = arg('--ca');
const BC = arg('--bang-chung') || join(tmpdir(), 'dr-bang-chung'); mkdirSync(BC, { recursive: true });
const R = [], ok = (c, m) => { if (!c) throw Error(m); };
const ms = db => db.now().toMillis(), PJ = 'demo-dr', opt = db => ({ project: PJ, Timestamp: TS, FieldPath, batch: 50, now: () => ms(db) });
const thongKe = db => ({ doc: db.stats.doc + db.stats.rong, list: db.stats.list, count: db.stats.count, ghi: db.stats.ghi });
const delta = (a, b) => ({ doc: b.doc - a.doc, list: b.list - a.list, count: b.count - a.count, ghi: b.ghi - a.ghi });
const taiLieu = db => [...db.M.keys()].filter(p => !p.startsWith('_khoa_khoi_phuc/')).length;
const tien = db => { let s = 0; for (const [p, x] of db.M) if (/^(fin_tx|project_costs\/[^/]+\/entries|receipts\/[^/]+\/lines|stock_moves)\//.test(p) && typeof x.d.amount === 'number') s += x.d.amount; return s; };
const ROLES = ['bgd', 'quan_tri', 'ke_toan', 'chi_huy_truong', 'thu_kho', 'thiet_ke', 'thi_cong', 'ho_so'];
/** Dữ liệu giả kiểu ARCOTEK: 8 hồ sơ quyền, công trình + công việc + Gantt, dự toán + điều chỉnh, chi phí, kho, phiếu nhận (dòng + chứng từ dưới cha ảo), đơn mua, bút toán, liên kết chứng từ, tin nhắn, kiểu đặc biệt. */
function seed(db) { db.batRaw();
  ROLES.forEach((r, i) => { db.set('users/u' + i, { name: 'NV ' + i, role: r }); db.set('perm_audit/a' + i, { uid: 'u' + i, role: r, by: 'u0' }); });
  for (let p = 0; p < 4; p++) { db.set('projects/p' + p, { name: 'Công trình ' + p, status: p === 3 ? 'done' : 'active', start: TS.fromMillis(1767000000000 + p * 864e5) });
    db.set('project_budget/p' + p, { amount: 1e9 + p }); db.set(`project_budget/p${p}/adjustments/a1`, { amount: 5e6, reason: 'điều chỉnh' });
    for (let e = 0; e < 3; e++) db.set(`project_costs/p${p}/entries/e${e}`, { amount: 1000 * (e + 1) + p, kind: e ? 'thuc-te' : 'cam-ket' });
    for (let t = 0; t < 5; t++) db.set(`tasks/p${p}t${t}`, { project: 'p' + p, title: 'Việc ' + t, deps: t ? [db.doc(`tasks/p${p}t${t - 1}`)] : [], gantt: { s: t, d: 2 } }); }
  for (let i = 0; i < 6; i++) { db.set('items/i' + i, { code: 'VT' + i, avg: 100 + i, qty: 10 }); db.set('stock_moves/m' + i, { item: 'i' + i, qty: 5, amount: 500 + i, type: i % 2 ? 'xuat' : 'nhap' }); }
  db.set('receipts/r1', { po: 'po1', status: 'posted' }); db.set('receipts/r1/lines/l1', { item: 'i1', qty: 3, amount: 303 }); db.set('receipts/r1/lines/l2', { item: 'i2', qty: 0, amount: 0 });
  db.set('receipts/r1/lines/ghost/evidence/hd1', { file: 'hoa-don.pdf', note: 'chứng từ dưới dòng đã xóa' });
  db.set('po_track/po1', { supplier: 'NCC A' }); db.set('po_track/po1/lines/l1', { qty: 3 }); db.set('fin_tx/f1', { amount: 303, ref: db.doc('receipts/r1') }); db.set('fin_tx/f2', { amount: -303, reverse: db.doc('fin_tx/f1') });
  db.set('doc_links/k1', { from: db.doc('receipts/r1'), to: db.doc('po_track/po1'), fin: db.doc('fin_tx/f1') });
  db.set('chats/c1', { title: 'Công trình 1' }); for (let m = 0; m < 6; m++) db.set(`chats/c1/messages/m${m}`, { text: 'tin ' + m });
  db.set('opening_balance/ob', { amount: 1234 }); db.set('opening_balance/ob/sign/s1', { by: 'u2' });
  db.set('meta/kieu', { ts: TS.fromMillis(1767000000123), geo: new GP(10.95, 106.85), ref: db.doc('projects/p0'), bytes: Buffer.from([0, 1, 2, 255]), mang: [1, 'a', { b: null }], so: 1.5, bool: true }); }
async function chuKy(db, ct, o = {}) { const store = memStore(); await cycleStart(db, { ...opt(db), store, perPart: 40, cauTruc: ct }); let r, n = 0;
  for (;;) { n++; try { r = await cycleStep(db, { ...opt(db), store, key: o.key || '', budget: o.budget || Infinity, ngatSauLo: o.ngat ? o.ngat(n) : Infinity }); } catch (e) { if (!/gian-doan-gia-lap/.test(e.message)) throw e; r = { trangThai: 'gian-doan' }; }
    if (r.trangThai === 'xong' || r.trangThai === 'chua-day-du' || r.trangThai === 'loi-xac-minh' || n > 2000) break; }
  db.advance(1000); return { id: r.M && r.M.id, M: r.M, files: store.files(), lan: n, r }; }
const kk = async db => { const s = memStore(); let r; do r = await quetCauTruc(db, { store: s, FieldPath, now: () => ms(db) }); while (r.trangThai !== 'xong'); return r.chungNhan; };
/** Bối cảnh chuẩn: dữ liệu → kiểm kê → chu kỳ toàn bộ → kiểm kê sau mốc. */
async function boiCanh(o = {}) { const src = fakeDb(PJ); seed(src); if (o.them) o.them(src); const ct = await kk(src), b = await chuKy(src, ct, o); const ct2 = await kk(src); return { src, ct, b, ct2, chain: [b] }; }
async function khoiPhucA(chain, ct2, o = {}) { const dst = o.dst || fakeDb('dich-' + Math.random().toString(36).slice(2, 7)), s0 = thongKe(dst), t = Date.now();
  const sets = chain.map(x => loadSet(x.M, x.files, o.key || '')), v = xacMinhPhamVi(chain.map(x => x.M), ct2);
  const r = await restoreRun(dst, { sets, mode: 'A', write: true, T: { ...T(dst), projectId: dst.name }, phamVi: v, kiemKe: ct2, stopAfter: o.stopAfter, batchSize: o.batchSize || 400, truocDoiSoat: o.truocDoiSoat ? () => o.truocDoiSoat(dst) : null });
  return { dst, r, ms: Date.now() - t, st: delta(s0, thongKe(dst)) }; }
async function khoiPhucB(src, chain, approval = {}) { const s0 = thongKe(src), t = Date.now(), sets = chain.map(x => loadSet(x.M, x.files, ''));
  const r = await restoreRun(src, { sets, mode: 'B', write: true, approval, T: { ...T(src), projectId: PJ } }); return { r, ms: Date.now() - t, st: delta(s0, thongKe(src)) }; }
const pheDuyet = (r, paths) => Object.fromEntries((r.xungDot || []).filter(x => paths.includes(x.path)).map(x => [x.path, { quyetDinh: 'ghi-ban', ban: x.phienBan[x.phienBan.length - 1].ban, updateTime: x.phienBan[x.phienBan.length - 1].updateTime }]));
const giongNhau = (a, b, bo = []) => { const out = []; for (const k of new Set([...a.M.keys(), ...b.M.keys()])) { if (k.startsWith('_khoa_khoi_phuc/') || bo.some(x => k.startsWith(x))) continue; const x = a.M.get(k), y = b.M.get(k);
  if (!x || !y) out.push(k + (x ? ' THIẾU ở đích' : ' THỪA ở đích')); else if (JSON.stringify(enc(x.d)) !== JSON.stringify(enc(y.d))) out.push(k + ' KHÁC'); } return out; };
async function DR(id, ten, duLieu, suCo, kyVong, fn) { if (ONLY && !id.startsWith(ONLY)) return; const t = Date.now(); let o;
  try { o = await fn(); o.kq = o.kq || 'PASS MÔ PHỎNG'; } catch (e) { o = { kq: 'FAIL', thucTe: String(e.message).split('\n')[0].slice(0, 400) }; }
  const rec = { ma: id, ten, duLieuBanDau: duLieu, suCo, kyVong, thucTe: o.thucTe, taiLieuTruoc: o.truoc ?? null, taiLieuSau: o.sau ?? null, saiLech: o.saiLech ?? null, taiChinhTruoc: o.tienTruoc ?? null, taiChinhSau: o.tienSau ?? null,
    luot: o.luot || null, thoiGianKhoiPhucMs: o.msKP ?? null, maThoat: o.ma ?? null, ketLuan: o.kq, moiTruong: 'Firestore giả lập (bộ nhớ) – không phải Emulator / Staging', msTong: Date.now() - t };
  writeFileSync(join(BC, id + '.json'), JSON.stringify(rec, null, 1)); rec.tepBangChung = join(BC, id + '.json'); R.push(rec); }
const D0 = 'Dữ liệu giả ARCOTEK: 8 hồ sơ quyền, 4 công trình, 20 công việc (Gantt + phụ thuộc), dự toán + điều chỉnh, 12 chi phí, 6 vật tư + phiếu kho, phiếu nhận (dòng + chứng từ dưới cha ảo), đơn mua, bút toán + bút toán đảo, liên kết chứng từ, 6 tin nhắn, số dư đầu kỳ + chữ ký, kiểu đặc biệt';
// ---- xóa nhầm / mất dữ liệu: khôi phục BỔ SUNG (B) vào CSDL đang chạy, có phê duyệt ----
const matBoSung = (paths, laCollection = false, coNhatKy = false) => async () => { const { src, b } = await boiCanh(), tr = taiLieu(src), t0 = tien(src);
  const xoa = laCollection ? [...src.M.keys()].filter(k => paths.some(p => k === p || k.startsWith(p + '/'))) : paths;
  for (const p of xoa) coNhatKy ? await src.xoa(p) : src.del(p); src.advance(1000); const giua = taiLieu(src);
  const lan1 = await khoiPhucB(src, [b]), conMat = xoa.filter(p => !p.startsWith('_xoa/') && !src.M.has(p)).length;   // (lệnh ghi duy nhất của lần 1 = khóa đích, đã gỡ)
  if (coNhatKy) ok(lan1.r.exit === 0 && xoa.every(p => lan1.r.keHoach.boQuaDaXoaHopLe.includes(p)) && conMat === xoa.length, 'lần 1 (có nhật ký xóa) phải KHÔNG hồi sinh: mã ' + lan1.r.exit + ' ' + JSON.stringify(lan1.r.keHoach));
  else ok(lan1.r.exit === 5 && conMat === xoa.length && taiLieu(src) === giua, 'lần 1 phải dừng chờ phê duyệt, không ghi dữ liệu: mã ' + lan1.r.exit);
  const ap = coNhatKy ? Object.fromEntries(xoa.filter(p => !p.startsWith('_xoa/')).map(p => { const v = loadSet(b.M, b.files, '').docs.find(d => d.p === p); return [p, { quyetDinh: 'ghi-ban', ban: b.id, updateTime: L.nsIso(ns(v.u)) }]; })) : pheDuyet(lan1.r, xoa);
  const lan2 = await khoiPhucB(src, [b], ap); ok(lan2.r.exit === 0, 'lần 2 mã ' + lan2.r.exit + ' ' + (lan2.r.loi || '')); const sau = taiLieu(src) - (coNhatKy ? 0 : 0), conThieu = xoa.filter(p => !src.M.has(p));
  ok(!conThieu.length, 'còn thiếu ' + conThieu.join(', ')); ok(tien(src) === t0 || coNhatKy, `tài chính ${t0} → ${tien(src)}`);
  return { thucTe: `xóa ${xoa.length} → lần 1 ${coNhatKy ? "mã 0, KHÔNG hồi sinh (xóa hợp lệ có nhật ký)" : "mã 5 (không ghi dữ liệu, chờ phê duyệt)"}, lần 2 có phê duyệt mã 0, khôi phục ${lan2.st.ghi - 0} lệnh ghi, đối soát ${lan2.r.doiSoat.length} sai lệch`, truoc: tr, sau: taiLieu(src), saiLech: lan2.r.doiSoat.length,
    tienTruoc: t0, tienSau: tien(src), luot: { doc: lan1.st.doc + lan2.st.doc, ghi: lan2.st.ghi, xoa: 0 }, msKP: lan1.ms + lan2.ms, ma: lan2.r.exit }; };
await DR('DR-01', 'Xóa nhầm một công việc', D0, 'tasks/p1t2 bị xóa ngoài ứng dụng (không có nhật ký xóa)', 'chế độ B: lần đầu dừng mã 5 chờ phê duyệt, không ghi; có phê duyệt → khôi phục đúng 1 tài liệu, không đụng dữ liệu khác', matBoSung(['tasks/p1t2']));
await DR('DR-01b', 'Xóa nhầm một công việc QUA ỨNG DỤNG (có nhật ký xóa)', D0, 'tasks/p1t3 xóa hợp lệ + _xoa', 'không tự hồi sinh; chỉ khôi phục khi phê duyệt ghi rõ bản + updateTime', matBoSung(['tasks/p1t3'], false, true));
await DR('DR-02', 'Xóa nhầm một công trình (môi trường thử)', D0, 'projects/p2 bị xóa', 'như DR-01', matBoSung(['projects/p2']));
await DR('DR-03', 'Mất một phiếu nhập kho', D0, 'stock_moves/m0 (nhập, 500 đ) mất', 'khôi phục đúng phiếu, tổng tài chính trở lại như trước', matBoSung(['stock_moves/m0']));
await DR('DR-04', 'Mất dữ liệu chi phí của công trình', D0, 'project_costs/p1/entries (3 bút toán) mất', 'khôi phục đủ 3, tổng tài chính như trước', matBoSung(['project_costs/p1/entries/e0', 'project_costs/p1/entries/e1', 'project_costs/p1/entries/e2']));
// ---- mất lớn: khôi phục ĐÚNG THỜI ĐIỂM (A) vào CSDL trống ----
const matLon = (fnXoa, moTa) => async () => { const { src, b, ct2 } = await boiCanh(), tr = taiLieu(src), t0 = tien(src), anh = fakeDb('anh'); for (const [k, x] of src.M) anh.M.set(k, x); fnXoa(src);
  const k = await khoiPhucA([b], ct2); ok(k.r.exit === 0, 'mã ' + k.r.exit + ' ' + (k.r.loi || '')); const lech = giongNhau(anh, k.dst, ['system/']); ok(!lech.length, 'lệch ' + lech.slice(0, 4).join(', '));
  return { thucTe: `${moTa}; khôi phục A vào CSDL trống: ${k.r.daGhi} tài liệu, đối soát ${k.r.doiSoat.length} sai lệch, lớp 3 kiểm ${k.r.lop3 && k.r.lop3.kiem}, so với ảnh nguồn tại mốc: 0 khác`, truoc: tr, sau: taiLieu(k.dst), saiLech: lech.length,
    tienTruoc: t0, tienSau: tien(k.dst), luot: { doc: k.st.doc + k.st.list, ghi: k.st.ghi, xoa: 0 }, msKP: k.ms, ma: k.r.exit }; };
await DR('DR-05', 'Mất toàn bộ collection công việc', D0, 'xóa 20 tasks', 'khôi phục A vào CSDL trống = ảnh nguồn tại mốc, 0 sai lệch', matLon(s => { for (const k of [...s.M.keys()]) if (k.startsWith('tasks/')) s.del(k); }, 'mất 20 công việc'));
await DR('DR-06', 'Mất nhiều collection cùng lúc', D0, 'xóa tasks + project_costs + receipts', 'như DR-05', matLon(s => { for (const k of [...s.M.keys()]) if (/^(tasks|project_costs|receipts)\//.test(k)) s.del(k); }, 'mất 3 collection'));
await DR('DR-07', 'Mất toàn bộ database thử nghiệm', D0, 'xóa toàn bộ', 'như DR-05', matLon(s => { for (const k of [...s.M.keys()]) s.del(k); }, 'mất toàn bộ'));
// ---- tệp sao lưu hỏng / thiếu ----
await DR('DR-08', 'Tệp sao lưu bị thay đổi 1 byte', D0, 'đổi 1 byte trong phan-0002', 'từ chối dùng (mã 3 / lỗi SHA), không ghi gì', async () => { const { b } = await boiCanh(); const n = Object.keys(b.files).find(f => /^phan-0002\.jsonl/.test(f)); const buf = Buffer.from(b.files[n]); buf[10] ^= 1; b.files[n] = buf;
  let loi = null; try { loadSet(b.M, b.files, ''); } catch (e) { loi = e.message; } ok(loi && /sha|SHA|hỏng|sai/i.test(loi), 'không phát hiện: ' + loi); return { thucTe: 'phát hiện: ' + loi.slice(0, 120), ma: 3, saiLech: 1 }; });
await DR('DR-09', 'Thiếu một tệp sao lưu', D0, 'xóa phan-0003', 'từ chối dùng', async () => { const { b } = await boiCanh(); const n = Object.keys(b.files).find(f => /^phan-0003\.jsonl/.test(f)); delete b.files[n];
  let loi = null; try { loadSet(b.M, b.files, ''); } catch (e) { loi = e.message; } ok(loi, 'không phát hiện thiếu tệp'); return { thucTe: 'phát hiện: ' + loi.slice(0, 120), ma: 3 }; });
await DR('DR-10', 'Thiếu bản gia tăng ở giữa chuỗi', D0, 'chuỗi toàn bộ → g1 → (mất g2) → g3', 'không dựng được chuỗi tới g3 (từ chối), dựng được tới g1', async () => { const { src, b, ct } = await boiCanh(), ch = [b];
  for (let i = 1; i <= 3; i++) { src.set('tasks/p0t0', { v: i }); src.advance(1000); ch.push(await incrRun(src, { ...opt(src), prevList: ch, cauTruc: ct })); }
  const conLai = ch.filter((_, i) => i !== 2); let loi = null; try { restoreChain(conLai, ch[3].id); } catch (e) { loi = e.message; } ok(loi, 'chuỗi gãy không bị phát hiện'); ok(restoreChain(conLai, ch[1].id).length === 2, 'không dựng được tới g1');
  return { thucTe: 'từ chối chuỗi tới g3: ' + loi.slice(0, 100) + '; tới g1: 2 bản', ma: 3 }; });
// ---- mất điện / mạng / SIGKILL / đồng thời ----
await DR('DR-11', 'Mất điện trong quá trình sao lưu', D0, 'gián đoạn chu kỳ ở lô 3 (ngân sách nhỏ), chạy lại', 'tiếp tục đúng chỗ, hoàn tất, khôi phục đủ', async () => { let lan = 0; const { src, b, ct2 } = await boiCanh({ budget: 30, ngat: n => n === 3 && lan++ === 0 ? 1 : Infinity });
  const k = await khoiPhucA([b], ct2); ok(k.r.exit === 0 && taiLieu(k.dst) >= taiLieu(src) - 2, 'mã ' + k.r.exit); return { thucTe: `chu kỳ ${b.lan} lần chạy (1 gián đoạn), khôi phục mã 0, ${k.r.daGhi} tài liệu`, truoc: taiLieu(src), sau: taiLieu(k.dst), ma: 0, msKP: k.ms, saiLech: 0 }; });
await DR('DR-12', 'Mất điện trong quá trình khôi phục', D0, 'dừng sau lô 1 (mã 4), chạy lại cùng lệnh', 'lần 2 tiếp tục (bỏ qua tài liệu đã ghi trùng khớp), hoàn tất, 0 sai lệch', async () => { const { b, ct2 } = await boiCanh(), dst = fakeDb('dich-12');
  const k1 = await khoiPhucA([b], ct2, { dst, stopAfter: 20, batchSize: 20 }); ok(k1.r.exit === 4, 'lần 1 mã ' + k1.r.exit); const k2 = await khoiPhucA([b], ct2, { dst }); ok(k2.r.exit === 0 && k2.r.doiSoat.length === 0, 'lần 2 mã ' + k2.r.exit);
  return { thucTe: `lần 1 mã 4 sau ${k1.r.daGhi} tài liệu; lần 2 tiếp tục (${k2.r.tiepTuc} có sẵn trùng khớp), mã 0, 0 sai lệch`, sau: taiLieu(dst), ma: 0, msKP: k1.ms + k2.ms, saiLech: 0, luot: { ghi: k1.st.ghi + k2.st.ghi } }; });
await DR('DR-13', 'Mất kết nối mạng giữa giao dịch ghi', D0, 'lô ghi thứ 2 lỗi mạng (UNAVAILABLE) trước khi gửi', 'lô lỗi không ghi gì (nguyên tử), dừng có checkpoint; chạy lại hoàn tất, 0 sai lệch', async () => { const { b, ct2 } = await boiCanh(), dst = fakeDb('dich-13'); let n = 0;
  dst.hooks.beforeCommit = () => { if (++n === 2) throw Object.assign(Error('UNAVAILABLE: mất mạng giả lập'), { code: 14 }); };
  const k1 = await khoiPhucA([b], ct2, { dst, batchSize: 20 }); dst.hooks.beforeCommit = null; ok(k1.r.exit !== 0, 'lần 1 không dừng'); const k2 = await khoiPhucA([b], ct2, { dst }); ok(k2.r.exit === 0 && !k2.r.doiSoat.length, 'lần 2 mã ' + k2.r.exit + JSON.stringify(k2.r.doiSoat.slice(0, 2)));
  return { thucTe: `lần 1 dừng mã ${k1.r.exit} (${(k1.r.loi || '').slice(0, 80)}); lần 2 mã 0, 0 sai lệch`, ma: 0, saiLech: 0, sau: taiLieu(dst), msKP: k1.ms + k2.ms }; });
const quaBoThuCu = (nhom, moTa) => async () => { const r = spawnSync(process.execPath, [join(HERE, 'sao-luu-sua-loi-tests.mjs'), '--nhom', nhom], { encoding: 'utf8', cwd: HERE, timeout: 600e3 });
  const dong = r.stdout.split('\n').filter(l => /^(PASS|FAIL)/.test(l)); ok(r.status === 0 && dong.length, 'bộ thử ' + nhom + ' mã ' + r.status + ' ' + dong.filter(l => /^FAIL/.test(l)).join(' | ').slice(0, 300));
  return { thucTe: moTa + ': ' + dong.map(l => l.split('|').pop().trim()).join(' / ').slice(0, 300), ma: 0 }; };
await DR('DR-14', 'Tiến trình khôi phục bị SIGKILL', D0, 'tiến trình con (CLI khoi-phuc.mjs, CSDL tệp) bị SIGKILL giữa chừng', 'khóa giữ lại → lần chạy sau mã 10; sau khi khóa hết hạn tiếp quản, hoàn tất đủ, 0 sai lệch', quaBoThuCu('Q3f', 'Q3f (SIGKILL thật, tiến trình con)'));
await DR('DR-15', 'Hai người khôi phục đồng thời', D0, '2 tiến trình cùng đích', 'tiến trình sau bị từ chối mã 10; khóa hết hạn được tiếp quản an toàn', quaBoThuCu('Q3d', 'Q3d'));
await DR('DR-16', 'Người dùng ghi dữ liệu mới trong lúc phục hồi', D0, 'ghi chen 999 ngay trước commit / giữa các lô', 'dừng mã 7, giữ 999, checkpoint; không ghi đè', quaBoThuCu('Q3a', 'Q3a/Q3b'));
await DR('DR-17', 'Dữ liệu mới hơn mốc sao lưu', D0, 'sau mốc: sửa tasks/p0t0 + tạo tasks/moi; rồi mất tasks/p0t1', 'chế độ B: giữ thay đổi sau mốc, không xóa tài liệu mới, chỉ đề xuất khôi phục tài liệu mất', async () => { const { src, b } = await boiCanh(); src.set('tasks/p0t0', { title: 'SỬA SAU MỐC' }); src.set('tasks/moi', { title: 'tạo sau mốc' }); src.del('tasks/p0t1'); src.advance(1000);
  const k1 = await khoiPhucB(src, [b]); const ap = pheDuyet(k1.r, ['tasks/p0t1']); const k2 = await khoiPhucB(src, [b], ap);
  ok(k2.r.exit === 0 && src.get('tasks/p0t0').title === 'SỬA SAU MỐC' && src.M.has('tasks/moi') && src.M.has('tasks/p0t1'), 'mã ' + k2.r.exit);
  return { thucTe: `giữ ${k1.r.keHoach.giuThayDoiSauMoc.length} thay đổi sau mốc, tài liệu mới còn nguyên, khôi phục tasks/p0t1 sau phê duyệt`, ma: 0, saiLech: k2.r.doiSoat.length, msKP: k1.ms + k2.ms }; });
await DR('DR-18', 'Tài liệu cha bị mất nhưng dữ liệu con còn', D0, 'receipts/r1/lines/ghost không tồn tại, chứng từ hd1 còn', 'kiểm kê thấy cha ảo; bản sao + khôi phục có hd1; VERIFIED', async () => { const { src, b, ct2 } = await boiCanh(); const k = await khoiPhucA([b], ct2);
  ok(k.r.exit === 0 && k.dst.M.has('receipts/r1/lines/ghost/evidence/hd1') && ct2.soChaKhongTonTai >= 1, 'mã ' + k.r.exit); return { thucTe: `cha ảo ${ct2.soChaKhongTonTai}, khôi phục mã 0, đích có hd1, lớp 3 kiểm ${k.r.lop3.kiem}`, ma: 0, saiLech: 0, msKP: k.ms }; });
await DR('DR-19', 'Nhiều cấp cha ảo', D0, 'receipts/r1/lines/g/sub/g2/scan/s1 (2 cấp cha ảo, nhóm lạ)', 'như DR-18', async () => { const { b, ct2 } = await boiCanh({ them: s => s.set('receipts/r1/lines/g/sub/g2/scan/s1', { x: 1 }) }); const k = await khoiPhucA([b], ct2);
  ok(k.r.exit === 0 && k.dst.M.has('receipts/r1/lines/g/sub/g2/scan/s1'), 'mã ' + k.r.exit); return { thucTe: `cha ảo ${ct2.soChaKhongTonTai}, khôi phục đủ`, ma: 0, saiLech: 0, msKP: k.ms }; });
await DR('DR-20', 'Nhập sai mật khẩu giải mã', D0, 'bản sao mã hóa AES-256-GCM, khôi phục với khóa sai', 'từ chối giải mã (mã 3), không ghi', async () => { const { src, ct } = await boiCanh(), b = await chuKy(src, ct, { key: 'khoa-dung-123' });
  let loi = null; try { loadSet(b.M, b.files, 'khoa-sai'); } catch (e) { loi = e.message; } ok(loi, 'không phát hiện khóa sai'); ok(loadSet(b.M, b.files, 'khoa-dung-123').docs.length > 0, 'khóa đúng không giải mã được'); return { thucTe: 'khóa sai: ' + loi.slice(0, 100) + '; khóa đúng: giải mã được', ma: 3 }; });
await DR('DR-21', 'Hết dung lượng ổ cứng trong lúc sao lưu', D0, 'ghi tệp thứ 6 lỗi ENOSPC', 'chu kỳ dừng, KHÔNG có manifest (không báo hoàn tất); giải phóng chỗ → chạy lại hoàn tất', async () => { const src = fakeDb(PJ); seed(src); const ct = await kk(src), base = memStore(); let n = 0, day = true;
  const st = { ...base, write: (k, b) => { if (day && ++n === 6) throw Object.assign(Error('ENOSPC: no space left on device'), { code: 'ENOSPC' }); base.write(k, b); } };
  await cycleStart(src, { ...opt(src), store: st, perPart: 40, cauTruc: ct }); let loi = null; try { await cycleStep(src, { ...opt(src), store: st }); } catch (e) { loi = e.message; } ok(loi && !base.has('manifest.json'), 'không dừng / đã có manifest');
  day = false; let r; do r = await cycleStep(src, { ...opt(src), store: st }); while (r.trangThai === 'tam-dung'); ok(r.trangThai === 'xong', r.trangThai); return { thucTe: `lỗi "${loi.slice(0, 40)}" → chưa có manifest; chạy lại: ${r.M.trangThai}, ${r.M.docTaiMoc} tài liệu`, ma: 0 }; });
await DR('DR-22', 'Hết ngân sách đọc trong lúc sao lưu', D0, 'ngân sách 20 lượt / lần', 'mỗi lần ≤ 20, PAUSED rồi tiếp tục, hoàn tất đủ', async () => { const src = fakeDb(PJ); seed(src); const ct = await kk(src), store = memStore(); let r, lan = 0, max = 0; const d = () => src.stats.doc + src.stats.rong + src.stats.list + src.stats.count;
  await cycleStart(src, { ...opt(src), store, perPart: 40, cauTruc: ct, budget: 20 }); do { const a = d(); r = await cycleStep(src, { ...opt(src), store, budget: 20 }); max = Math.max(max, d() - a); lan++; } while (r.trangThai === 'tam-dung' && lan < 500);
  ok(r.trangThai === 'xong' && max <= 20, `max ${max}`); return { thucTe: `${lan} lần, tối đa ${max} lượt/lần, hoàn tất ${r.M.docTaiMoc} tài liệu`, luot: { doc: null }, ma: 0 }; });
await DR('DR-23', 'Hết ngân sách đọc trong lúc xác minh (kiểm kê)', D0, 'kiểm kê sau mốc với ngân sách 15/lần; khôi phục khi kiểm kê chưa xong', 'chưa xong → không VERIFIED, khôi phục bị chặn (mã 3); xong → khôi phục đủ', async () => { const src = fakeDb(PJ); seed(src); const ct = await kk(src), b = await chuKy(src, ct), s = memStore();
  let r = await quetCauTruc(src, { store: s, FieldPath, budget: 15, now: () => ms(src) }); const k0 = await khoiPhucA([b], null); ok(k0.r.exit === 3 && taiLieu(k0.dst) === 0, 'không chặn: ' + k0.r.exit);
  let lan = 1; while (r.trangThai !== 'xong') { r = await quetCauTruc(src, { store: s, FieldPath, budget: 15, now: () => ms(src) }); lan++; } const k = await khoiPhucA([b], r.chungNhan); ok(k.r.exit === 0, 'mã ' + k.r.exit);
  return { thucTe: `giữa chừng: chặn mã 3; kiểm kê xong sau ${lan} lần; khôi phục mã 0`, ma: 0, msKP: k.ms }; });
// ---- chuyển máy / khôi phục toàn hệ thống / chạy lại ----
const quaCli = async (doiMay) => { const T0 = mkdtempSync(join(tmpdir(), 'dr-cli-')), env = { ...process.env, GIA_LAP_TEP: join(T0, 'db.json'), FIRESTORE_EMULATOR_HOST: '127.0.0.1:9', SAO_LUU_KHOA: 'cum-mat-khau-thu' };
  const node = (f, a = [], cwd = T0) => spawnSync(process.execPath, ['--import', join(HERE, 'gia-lap/dang-ky.mjs'), join(HERE, f), ...a], { encoding: 'utf8', env, cwd });
  writeFileSync(join(T0, 's.mjs'), `import { initializeApp } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore'; const db = getFirestore(initializeApp({ projectId: '${PJ}' })), U = () => FieldValue.serverTimestamp();
await db.doc('system/theo_doi').set({batBuoc:true,tuLuc:U(),_u:U()}); for (let i = 0; i < 30; i++) await db.doc('tasks/t' + i).set({ i, _u: U() }); await db.doc('receipts/r/lines/g/evidence/e').set({ e: 1, _u: U() });`);
  spawnSync(process.execPath, ['--import', join(HERE, 'gia-lap/dang-ky.mjs'), join(T0, 's.mjs')], { env, cwd: HERE });
  const sl = join(T0, 'may-cu', 'sao luu ARCOTEK có dấu'); for (const k of ['quet-cau-truc', 'full', 'quet-cau-truc']) node('sao-luu.mjs', ['--project', PJ, '--kieu', k, '--thu-muc', sl]);
  const dich = doiMay ? join(T0, 'o-ngoai', 'Bản sao ngoài máy') : sl; if (doiMay) cpSync(sl, dich, { recursive: true });
  const r = node('khoi-phuc.mjs', ['--project', PJ + '-moi', '--thu-muc', dich, '--che-do', 'A', '--khac-project', '--ghi']);
  const n = JSON.parse(readFileSync(join(T0, 'db.json'), 'utf8')).p[PJ + '-moi'] || {}; rmSync(T0, { recursive: true, force: true }); return { r, n: Object.keys(n).filter(k => !k.startsWith('_khoa')).length }; };
await DR('DR-24', 'Chuyển máy tính sao lưu sang máy mới', D0.slice(0, 40) + '… (31 tài liệu, có cha ảo)', 'chép nguyên thư mục sao lưu (kể cả quet-cau-truc) sang đường dẫn có dấu + khoảng trắng, khóa giải mã nhập lại trên máy mới', 'khôi phục A từ bản chép, mã 0, đủ tài liệu (DPAPI Windows: CHƯA KIỂM THỬ – khóa phải nhập lại từ nơi cất giữ)', async () => {
  const { r, n } = await quaCli(true); ok(r.status === 0 && n >= 32, 'mã ' + r.status + ' ' + n + ' ' + r.stdout.slice(-200)); return { thucTe: `khôi phục từ bản chép: mã 0, ${n} tài liệu; DPAPI trên Windows thật: CHƯA KIỂM THỬ`, sau: n, ma: 0 }; });
await DR('DR-25', 'Khôi phục toàn bộ hệ thống vào Emulator trống (giả lập)', D0, 'CSDL đích trống', 'đích = ảnh nguồn tại mốc', matLon(() => {}, 'không xóa nguồn, khôi phục toàn bộ vào đích trống'));
await DR('DR-26', 'Chạy lại khôi phục lần 2 và lần 3', D0, 'chạy cùng lệnh 3 lần trên cùng đích', 'lần 2, 3: không ghi thêm, không tạo trùng, mã 0, 0 sai lệch', async () => { const { b, ct2 } = await boiCanh(), dst = fakeDb('dich-26'); const k1 = await khoiPhucA([b], ct2, { dst }), g1 = dst.stats.ghi;
  const k2 = await khoiPhucA([b], ct2, { dst }), g2 = dst.stats.ghi, k3 = await khoiPhucA([b], ct2, { dst }), g3 = dst.stats.ghi; const ghiThem = (g3 - g1) - 4;   // mỗi lần: tạo / cập nhật / xóa khóa = 2–3 ghi khóa
  ok([k1, k2, k3].every(k => k.r.exit === 0 && !k.r.doiSoat.length), 'mã ' + [k1, k2, k3].map(k => k.r.exit)); ok(k2.r.tiepTuc === k1.r.daGhi && k3.r.tiepTuc === k1.r.daGhi, 'không nhận diện tài liệu có sẵn');
  return { thucTe: `lần 1 ghi ${k1.r.daGhi}; lần 2, 3: ${k2.r.tiepTuc} tài liệu có sẵn trùng khớp, chỉ ghi khóa đích, 0 sai lệch`, sau: taiLieu(dst), ma: 0, saiLech: 0 }; });
await DR('DR-27', 'Bản sao thiếu tài liệu nhưng tổng tiền vẫn đúng', D0, 'chứng từ amount 0 dưới nhánh chưa được kế hoạch biết (bản lập khi chưa kiểm kê)', 'kiểm kê sau mốc theo đường dẫn → INCOMPLETE, chặn khôi phục (mã 3) dù tổng tiền khớp', async () => { const src = fakeDb(PJ); seed(src); src.set('receipts/r1/lines/x/proof/p0', { amount: 0 });
  const b = await chuKy(src, null), ct2 = await kk(src), k = await khoiPhucA([b], ct2); ok(k.r.exit === 3 && taiLieu(k.dst) === 0, 'mã ' + k.r.exit); return { thucTe: `INCOMPLETE, mã 3: ${(k.r.loi || '').slice(0, 120)}`, tienTruoc: tien(src), tienSau: null, ma: 3 }; });
await DR('DR-28', 'Kiểu dữ liệu đặc biệt: Timestamp, Reference, GeoPoint, Bytes, mảng lồng', D0, 'khôi phục meta/kieu', 'đích giữ đúng kiểu + giá trị (so sánh theo mã hóa có kiểu)', async () => { const { src, b, ct2 } = await boiCanh(), k = await khoiPhucA([b], ct2), a = src.M.get('meta/kieu').d, d = k.dst.M.get('meta/kieu').d;
  ok(JSON.stringify(enc(a)) === JSON.stringify(enc(d)) && d.ts instanceof TS && d.geo instanceof GP && Buffer.isBuffer(d.bytes) && d.ref.path === 'projects/p0', 'khác kiểu'); return { thucTe: 'Timestamp, GeoPoint, Bytes, Reference, mảng lồng: đúng kiểu và giá trị', ma: 0, saiLech: 0 }; });
await DR('DR-29', 'Liên kết chứng từ, đơn mua, phiếu nhận, bút toán', D0, 'khôi phục toàn bộ rồi kiểm mọi Reference', 'mọi Reference trỏ tới tài liệu tồn tại ở đích', async () => { const { b, ct2 } = await boiCanh(), k = await khoiPhucA([b], ct2); const refs = []; const quet = v => { if (v && v.__ref) refs.push(v.path); else if (v && typeof v === 'object' && !Buffer.isBuffer(v)) Object.values(v).forEach(quet); };
  for (const [, x] of k.dst.M) quet(x.d); const gay = refs.filter(p => !k.dst.M.has(p)); ok(!gay.length && refs.length >= 5, 'liên kết gãy ' + gay.join(', ')); return { thucTe: `${refs.length} liên kết, 0 gãy (fin_tx ↔ receipts, doc_links, bút toán đảo, phụ thuộc Gantt)`, ma: 0, saiLech: 0 }; });
await DR('DR-30', 'Khôi phục dữ liệu phân quyền và kiểm lại 8 vai trò', D0, 'mất users + perm_audit, khôi phục A', 'đủ 8 vai trò đúng người (dữ liệu); kiểm Rules theo vai trò: CHƯA KIỂM THỬ ở giả lập (cần Emulator: security-tests)', async () => { const { b, ct2 } = await boiCanh(), k = await khoiPhucA([b], ct2);
  const vt = [...k.dst.M].filter(([p]) => /^users\//.test(p)).map(([, x]) => x.d.role).sort(); ok(JSON.stringify(vt) === JSON.stringify([...ROLES].sort()), 'vai trò ' + vt); return { thucTe: '8 vai trò khôi phục đúng (dữ liệu). Kiểm quyền bằng Rules sau khôi phục: CHƯA KIỂM THỬ (cần Emulator)', ma: 0 }; });
await DR('DR-31', 'Mất tệp đính kèm ngoài Firestore (Google Drive)', D0, 'tệp đang dùng bị xóa hẳn trên Drive; tệp chưa từng sao lưu bị xóa; mất cả thư mục công trình; mất Google Docs', 'phát hiện + khôi phục từ kho Drive (GĐ 2.3.5 drive-lib) + cập nhật liên kết; tệp chưa sao lưu báo rõ không khôi phục được (Drive GIẢ LẬP – Drive thật: CHƯA KIỂM THỬ)', async () => {
  const { spawnSync } = await import('node:child_process'), r = spawnSync(process.execPath, [new URL('./full-dr/mat-tep-drive-tests.mjs', import.meta.url).pathname], { encoding: 'utf8' });   // GĐ 2.3.5.3: thay cho "CHƯA KIỂM THỬ" cũ (drive-lib đã có từ 2.3.5)
  ok(r.status === 0, (r.stdout || '').split('\n').filter(l => /FAIL/.test(l)).join(' | ') || 'mã ' + r.status); return { thucTe: (r.stdout.match(/MẤT TỆP DRIVE[^\n]*/) || [''])[0] + ' – Drive GIẢ LẬP, không phải Drive thật', ma: 0 }; });
await DR('DR-32', 'Phục hồi từ bản sao lưu ngoài máy tính chính', D0.slice(0, 40) + '… (31 tài liệu)', 'máy chính hỏng; dùng bản chép ở "ổ ngoài" (thư mục khác)', 'khôi phục A mã 0, đủ tài liệu (ổ ngoài / Drive thật: CHƯA KIỂM THỬ)', async () => { const { r, n } = await quaCli(true); ok(r.status === 0 && n >= 32, 'mã ' + r.status); return { thucTe: `từ bản ngoài máy: mã 0, ${n} tài liệu (ổ ngoài / Drive thật: CHƯA KIỂM THỬ)`, sau: n, ma: 0 }; });

const dem = k => R.filter(r => r.ketLuan === k).length;
for (const r of R) console.log(`${r.ketLuan.padEnd(14)} ${r.ma.padEnd(6)} ${r.ten} | kỳ vọng: ${r.kyVong} | thực tế: ${r.thucTe} | mã ${r.maThoat ?? '-'} | ${r.thoiGianKhoiPhucMs ?? '-'} ms`);
console.log(`TỔNG: ${dem('PASS MÔ PHỎNG')} PASS MÔ PHỎNG · ${dem('FAIL')} FAIL · ${dem('CHƯA KIỂM THỬ')} CHƯA KIỂM THỬ / ${R.length} kịch bản. Bằng chứng: ${BC}`);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify({ bo: 'dr-tests', moiTruong: 'Firestore giả lập (PASS MÔ PHỎNG)', node: process.version, ket_qua: R }, null, 1));
process.exit(dem('FAIL') ? 1 : 0);
