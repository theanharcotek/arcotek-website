// ĐỐI CHỨNG: sao-luu-lib.mjs nguyên văn tại commit 1d3e1a6 (GĐ 2.3.4.1) – chỉ dùng trong bộ thử để chứng minh phép thử tái hiện lỗi P0-04/05/06.
// SAO LƯU / KHÔI PHỤC MIỄN PHÍ – thư viện dùng chung (GĐ 2.3.4.1 – sửa 3 lỗi P0 do kiểm thử độc lập GĐ 2.3.4 tìm thấy):
//  • P0-01: gia tăng theo DẤU THAY ĐỔI MÁY CHỦ _u (Rules bắt buộc ở mọi lệnh tạo / sửa) thay cho trường thời gian nghiệp vụ (receipts.at …);
//           bắt buộc cổng system/theo_doi và chuỗi dựa trên chu kỳ toàn bộ lập SAU khi bật theo dõi; collection gốc ngoài sơ đồ → chép đủ + cảnh báo.
//  • P0-02: bản toàn bộ = CHU KỲ có KẾ HOẠCH CỐ ĐỊNH (mã chu kỳ, mốc, đơn vị đã sắp xếp 1 lần, SHA kế hoạch), phân trang con trỏ, ngân sách đọc,
//           tiếp tục sau gián đoạn, BẮT KỊP thay đổi / xóa / collection mới trong lúc chạy, XÁC MINH rồi mới hoàn tất.
//  • P0-03: dọn dẹp theo ĐIỂM KHÔI PHỤC HOÀN CHỈNH (retentionPlan) – chạy thử mặc định, tự hủy khi làm gãy chuỗi.
// Chạy trên MÁY CÔNG TY bằng Firebase Admin (ADC của người chạy – KHÔNG đưa khóa vào mã / giao diện / nhật ký). Không dùng dịch vụ trả phí.
//
// NGUYÊN LÝ (sửa lỗi P0 của 2.3.3):
//  • Mỗi tài liệu sao lưu kèm updateTime / createTime DO MÁY CHỦ cấp (không dùng trường thời gian do máy khách ghi để so phiên bản).
//  • Mỗi bản sao lưu có MỐC = readTime máy chủ lúc bắt đầu (markStart). Trạng thái khôi phục là trạng thái TẠI MỐC của bản cuối chuỗi.
//  • Nhật ký xóa _xoa/{đường dẫn} (Rules bắt buộc ghi cùng lô với mọi lệnh xóa của máy khách; script quản trị xoa-quan-tri.mjs cũng ghi)
//    được sao lưu gia tăng theo deletedAt (giờ máy chủ) → biết tài liệu đã bị xóa HỢP LỆ, khi nào.
//  • Collection nhỏ không có mốc thời gian được chép ĐỦ trong bản gia tăng → tài liệu không còn = đã bị xóa (kể cả xóa không có nhật ký).
//  • Không đủ căn cứ (sửa / xóa trong lúc sao lưu, mất tài liệu không có nhật ký xóa…) → XUNG ĐỘT có lý do, CHẶN tự ghi, cần tệp phê duyệt.
//  • Hai chế độ khôi phục: (A) đúng thời điểm vào CSDL TRỐNG – tái tạo chính xác; (B) bổ sung vào CSDL đang chạy – không ghi đè thay đổi
//    sau sao lưu, không hồi sinh tài liệu đã xóa hợp lệ, không xóa gì, không tự chọn phiên bản.
//  • Chuỗi: bản gia tăng có liên kết "prev" tới bản liền trước; thiếu bản / sai thứ tự / thiếu phần / trùng ID → từ chối.
//  • Dữ liệu chia nhiều tệp (≤ PART_DOCS tài liệu / tệp), SHA-256 từng tệp, dấu hoàn tất ghi SAU CÙNG. Mã hóa AES-256-GCM tùy chọn
//    (khóa = cụm mật khẩu trong biến môi trường SAO_LUU_KHOA, dẫn xuất scrypt; không ghi khóa / dấu vân tay khóa vào manifest hay nhật ký).
import { createHash, createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
export const VERSION = 'sao-luu-v3';
export const SCHEMA = 'arcotek-giaoviec-2.3.4.1';
export const PART_DOCS = 5000;
// Dữ liệu tài chính / chứng từ đã khóa: chế độ B KHÔNG BAO GIỜ ghi đè tài liệu đang có ở các mẫu này (kể cả khi có phê duyệt).
export const LOCKED = [/^opening_balance\//, /^chot_so\//, /^project_costs\/[^/]+\/entries\//, /^stock_moves\//, /^stock_move_costs\//, /^receipts\//, /^po_track\//, /^perm_audit\//, /^fin_tx\//];
const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
export const sha256 = b => createHash('sha256').update(b).digest('hex');

// ---- kiểu Firestore ↔ JSON có gắn kiểu (không mất kiểu, không mất độ chính xác nano giây) ----
export function enc(v) {
  if (v === null || v === undefined) return v ?? null;
  if (typeof v !== 'object') return v;
  if (v instanceof Date) return { __t: 'date', iso: v.toISOString() };
  if (typeof v.toMillis === 'function' && 'seconds' in v && 'nanoseconds' in v) return { __t: 'ts', s: v.seconds, n: v.nanoseconds };
  if (typeof v.path === 'string' && typeof v.id === 'string' && ('firestore' in v || 'parent' in v)) return { __t: 'ref', p: v.path };
  if ('latitude' in v && 'longitude' in v && Object.keys(v).length <= 3 && typeof v.isEqual === 'function') return { __t: 'geo', lat: v.latitude, lng: v.longitude };
  if (v instanceof Uint8Array || Buffer.isBuffer(v)) return { __t: 'bytes', b64: Buffer.from(v).toString('base64') };
  if (Array.isArray(v)) return v.map(enc);
  return Object.fromEntries(Object.keys(v).sort().map(k => [k, enc(v[k])]));
}
export function dec(v, T) {   // T = { Timestamp, GeoPoint, ref(path) }
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(x => dec(x, T));
  if (v.__t === 'ts') return new T.Timestamp(v.s, v.n);
  if (v.__t === 'ref') return T.ref(v.p);
  if (v.__t === 'geo') return new T.GeoPoint(v.lat, v.lng);
  if (v.__t === 'bytes') return Buffer.from(v.b64, 'base64');
  if (v.__t === 'date') return new Date(v.iso);
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dec(x, T)]));
}
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const colPattern = colPath => colPath.split('/').map((s, i) => i % 2 === 1 ? '*' : s).join('/');   // a/x/b → a/*/b
export const patternOf = docPath => colPattern(docPath.split('/').slice(0, -1).join('/'));               // a/x/b/y → a/*/b
export const rootOf = p => p.split('/')[0];
export const tsMs = v => v == null ? 0 : typeof v === 'number' ? v : typeof v.toMillis === 'function' ? v.toMillis() : v.__t === 'ts' ? v.s * 1000 + Math.floor(v.n / 1e6) : +new Date(v) || 0;
/** Thời điểm → BigInt nano giây (so sánh chính xác, không mất nano giây). Nhận Timestamp Admin, {__t:'ts'} hoặc {s,n}. */
export const ns = t => t == null ? null : typeof t === 'bigint' ? t : BigInt(t.seconds ?? t.s) * 1000000000n + BigInt(t.nanoseconds ?? t.n ?? 0);
export const nsIso = x => x == null ? null : new Date(Number(x / 1000000n)).toISOString().replace('Z', '') + String(x % 1000000n).padStart(6, '0') + 'Z';
export const tomKey = p => p.replace(/\//g, '~');

/** Mốc máy chủ = readTime của một lần đọc (1 lượt đọc). Trả {__t:'ts', s, n}. */
export async function serverMark(db) { const s = await db.doc('system/sao_luu').get(); return enc(s.readTime); }

/** Mã bản sao lưu DUY NHẤT: thời điểm đến giây + loại (+ phần) + 6 ký tự ngẫu nhiên – hai bản trong cùng phút / giây không trùng. */
export function makeId(kind, at = Date.now(), phan = null, rnd = randomBytes(3).toString('hex')) {
  const d = new Date(at), p2 = x => String(x).padStart(2, '0');
  return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}-${kind}${phan ? '-phan' + phan.replace('/', 'tren') : ''}-${rnd}`;
}

// ================= SƠ ĐỒ DỮ LIỆU CÓ KIỂM SOÁT (GĐ 2.3.4.1 – không gọi listCollections theo từng tài liệu) =================
// Lấy từ các khối match của firestore.rules.tpl (bộ thử kiem-tra-so-do đối chiếu tự động). Collection gốc ngoài sơ đồ được PHÁT HIỆN
// (listCollections ở gốc, 1 lệnh) và chép đủ kèm cảnh báo. Collection con được đọc theo TÊN NHÓM (collectionGroup) – tài liệu thuộc nhóm
// nhưng nằm dưới cha lạ cũng được bắt và cảnh báo "ngoai-so-do".
export const SO_DO = {
  goc: ['_xoa', 'catalog', 'chats', 'chot_so', 'doc_links', 'fin_tx', 'item_costs', 'items', 'meta', 'opening_balance', 'perm_audit', 'po_over', 'po_track',
    'project_budget', 'project_costs', 'project_fin', 'project_findocs', 'projects', 'reads', 'receipts', 'stock_move_costs', 'stock_moves', 'system', 'tasks', 'templates', 'users'],
  nhom: { adjustments: ['project_budget/*/adjustments'], entries: ['project_costs/*/entries'], lines: ['receipts/*/lines', 'po_track/*/lines'], sign: ['opening_balance/*/sign'], messages: ['chats/*/messages'] } };
export const TRUONG_DAU = '_u';                 // dấu thay đổi = giờ MÁY CHỦ (Rules bắt buộc _u == request.time ở mọi lệnh tạo / sửa của máy khách)
export const CHONG_LECH_MS = 60e3;              // chồng lấn 60 s với mốc bản trước (trùng lặp được khử theo updateTime)
export const CHEP_DU_TOI_DA = 200;              // collection gốc ≤ 200 tài liệu: chép ĐỦ mỗi lần gia tăng → phát hiện cả xóa không nhật ký
export const LO_DOC = 500;                      // số tài liệu / lần truy vấn (phân trang con trỏ)
/** Danh sách đơn vị đọc, sắp xếp MỘT LẦN: gốc theo tên (_xoa cuối), rồi các nhóm collection con. rootsLive: tên collection gốc đang có. */
export function planUnits(rootsLive = []) {
  const goc = [...new Set([...SO_DO.goc, ...rootsLive])].filter(x => x !== '_xoa').sort();
  const U = goc.map(ten => ({ id: 'goc:' + ten, loai: 'goc', ten, ngoaiSoDo: !SO_DO.goc.includes(ten) }));
  for (const ten of Object.keys(SO_DO.nhom).sort()) U.push({ id: 'nhom:' + ten, loai: 'nhom', ten, mau: SO_DO.nhom[ten] });
  U.push({ id: 'goc:_xoa', loai: 'goc', ten: '_xoa', ngoaiSoDo: false });   // nhật ký xóa đọc SAU CÙNG
  return U;
}
const unitQ = (db, u) => u.loai === 'goc' ? db.collection(u.ten) : db.collectionGroup(u.ten);
const inUnit = (u, path) => u.loai === 'goc' ? path.split('/').length === 2 : u.mau.includes(patternOf(path));
/** Bộ đếm lượt đọc tách loại: doc (tài liệu trả về), rong (truy vấn rỗng = 1 lượt), list (listCollections), count (đếm), moc (đọc mốc / cổng). */
export const newCounter = () => ({ doc: 0, rong: 0, list: 0, count: 0, moc: 0, goi: 0, get total() { return this.doc + this.rong + this.list + this.count + this.moc; } });
const addC = (A, B) => { for (const k of ['doc', 'rong', 'list', 'count', 'moc', 'goi']) A[k] += B[k] || 0; return A; };
async function page(q, n, C) { const s = await q.limit(n).get(); C.goi++; if (s.docs.length) C.doc += s.docs.length; else C.rong++; return s.docs; }
const rec = d => ({ p: d.ref.path, u: enc(d.updateTime), c: enc(d.createTime), d: enc(d.data()) });
/** Đọc tài liệu đổi SAU mốc `since` (Timestamp) của 1 đơn vị, phân trang theo (_u, đường dẫn). */
async function readChanged(db, u, since, C, FieldPath, batch, budget) {
  const out = []; let after = null;
  for (;;) { if (C.total + batch > budget) throw Error('het-ngan-sach-doc: dừng ở ' + u.id);
    let q = unitQ(db, u).where(TRUONG_DAU, '>', since).orderBy(TRUONG_DAU).orderBy(FieldPath.documentId()); if (after) q = q.startAfter(after);
    const docs = await page(q, batch, C); out.push(...docs); if (docs.length < batch) return out; after = docs[docs.length - 1]; }
}
/** Đọc ĐỦ 1 đơn vị theo con trỏ đường dẫn (orderBy documentId). Trả từng trang qua onPage(docs, cursorEnd) – dừng khi onPage trả false. */
async function readAllUnit(db, u, C, FieldPath, batch, { from = null, budget = Infinity, onPage }) {
  let cur = from;
  for (;;) { if (C.total + batch > budget) return { het: false, cur, ngung: 'ngan-sach' };
    let q = unitQ(db, u).orderBy(FieldPath.documentId()); if (cur) q = q.startAfter(db.doc(cur));
    const docs = await page(q, batch, C); if (docs.length) cur = docs[docs.length - 1].ref.path;
    const tiep = await onPage(docs, cur); if (docs.length < batch) return { het: true, cur }; if (tiep === false) return { het: false, cur, ngung: 'du-phan' }; }
}
/** Đọc toàn bộ CSDL (dùng để kiểm CSDL đích trống / đối soát sau khôi phục). Trả Map(path → enc data) + bộ đếm. */
export async function readAllDocs(db, { FieldPath, batch = LO_DOC } = {}) {
  const C = newCounter(), m = new Map(); const roots = (await db.listCollections()).map(c => c.id); C.list++;
  for (const u of planUnits(roots)) await readAllUnit(db, u, C, FieldPath, batch, { onPage: docs => { for (const d of docs) m.set(d.ref.path, enc(d.data())); } });
  return { map: m, C };
}
async function gate(db, C) { const s = await db.doc('system/theo_doi').get(); C.moc++; const g = s.exists ? s.data() : null;
  if (!g || g.batBuoc !== true || !g.tuLuc) throw Error('chua-bat-theo-doi: system/theo_doi chưa bật (batBuoc = true, tuLuc = giờ máy chủ) – chưa thể sao lưu gia tăng / chu kỳ có kiểm soát');
  return enc(g.tuLuc); }
// ---- tệp dữ liệu (chia phần) + mã hóa ----
export function packParts(docs, key, per = PART_DOCS) {
  const out = []; for (let i = 0, k = 1; i < Math.max(1, docs.length); i += per, k++) {
    const chunk = docs.slice(i, i + per), raw = Buffer.from(chunk.map(d => JSON.stringify(d)).join('\n') + (chunk.length ? '\n' : ''), 'utf8'), base = `data-${String(k).padStart(4, '0')}.jsonl`;
    if (!key) { out.push({ name: base, buf: raw, docs: chunk.length }); continue; }
    const salt = randomBytes(16), iv = randomBytes(12), kk = scryptSync(key, salt, 32), c = createCipheriv('aes-256-gcm', kk, iv), body = Buffer.concat([c.update(raw), c.final()]);
    out.push({ name: base + '.enc', buf: Buffer.concat([Buffer.from('ARCOTEK2'), salt, iv, c.getAuthTag(), body]), docs: chunk.length }); }
  return out;
}
export function unpack(name, buf, key) {
  let raw = buf;
  if (name.endsWith('.enc')) { if (!key) throw Error('Bản sao lưu đã mã hóa – cần SAO_LUU_KHOA'); const tag8 = buf.subarray(0, 8).toString(); if (tag8 !== 'ARCOTEK2' && tag8 !== 'ARCOTEK1') throw Error('Sai định dạng tệp mã hóa');
    const salt = buf.subarray(8, 24), iv = buf.subarray(24, 36), tag = buf.subarray(36, 52), body = buf.subarray(52), d = createDecipheriv('aes-256-gcm', scryptSync(key, salt, 32), iv); d.setAuthTag(tag);
    try { raw = Buffer.concat([d.update(body), d.final()]); } catch { throw Error('Giải mã thất bại – sai khóa hoặc tệp bị sửa'); } }
  return raw.toString('utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
}
export const REQUIRED = ['id', 'version', 'schema', 'project', 'kind', 'startedAt', 'endedAt', 'markStart', 'markEnd', 'commit', 'collections', 'counts', 'docs', 'parts', 'sha256', 'complete'];
/** Kiểm manifest + tệp: đủ trường, đủ phần, SHA-256, tổng số tài liệu, dấu hoàn tất, liên kết bản trước (gia tăng). files: { tên: Buffer } */
export function verifyManifest(M, files) {
  const errs = [];
  for (const k of REQUIRED) if (!(k in M)) errs.push('manifest thiếu trường ' + k);
  if (M.kind === 'incr' && !M.prev) errs.push('bản gia tăng thiếu liên kết bản trước (prev)');
  if (M.phan) errs.push('dinh-dang-cu-chia-phan: bản toàn bộ chia phần kiểu GĐ 2.3.4 (lỗi P0-02) – không dùng làm nền; chạy chu kỳ toàn bộ mới');
  for (const p of M.parts || []) { if (!files[p.name]) errs.push('thiếu tệp phần ' + p.name); else if (sha256(files[p.name]) !== p.sha256) errs.push('SHA-256 sai: ' + p.name); }
  for (const [f, h] of Object.entries(M.sha256 || {})) if (!(M.parts || []).some(p => p.name === f)) { if (!files[f]) errs.push('thiếu tệp ' + f); else if (sha256(files[f]) !== h) errs.push('SHA-256 sai: ' + f); }
  if ((M.parts || []).reduce((s, p) => s + p.docs, 0) !== M.docs) errs.push('tổng tài liệu các phần ≠ manifest.docs');
  if (M.complete !== true) errs.push('bản sao lưu chưa hoàn tất (thiếu dấu hoàn tất) – không dùng');
  if (M.chuKy && (!M.xacMinh || M.xacMinh.dat !== true)) errs.push('chu kỳ toàn bộ chưa được xác minh – không dùng');
  return errs;
}
/** Đọc 1 bản: kiểm manifest, giải mã từng phần, kiểm số tài liệu từng phần, đường dẫn không trùng. Chu kỳ toàn bộ → loadCycle. Lỗi → throw. */
export function loadSet(M, files, key) {
  const errs = verifyManifest(M, files); if (errs.length) throw Error(`Bản ${M.id} KHÔNG DÙNG ĐƯỢC: ${errs.join('; ')}`);
  if (M.chuKy) return loadCycle(files, key, M);
  const docs = [], seen = new Set();
  for (const p of M.parts) { const ds = unpack(p.name, files[p.name], key); if (ds.length !== p.docs) throw Error(`Bản ${M.id}: phần ${p.name} có ${ds.length}/${p.docs} tài liệu`);
    for (const d of ds) { if (seen.has(d.p)) throw Error(`Bản ${M.id}: trùng tài liệu ${d.p}`); seen.add(d.p); docs.push(d); } }
  return { id: M.id, M, docs };
}
// ---------------- CHU KỲ TOÀN BỘ: kiểm tra + nạp ----------------
const PART_RE = /^phan-(\d{4})\.json$/;
const readJson = (files, n) => { try { return JSON.parse(files[n].toString('utf8')); } catch { return null; } };
/** Kiểm chu kỳ (không cần khóa): kế hoạch + SHA kế hoạch, phần liên tục 1..n, không trùng, cùng chu kỳ / cùng kế hoạch, con trỏ nối tiếp
 *  trong từng đơn vị, đơn vị đủ theo kế hoạch (phần cuối "het"), SHA từng tệp, phần bắt kịp đã xong. Trả { errs, plan, metas, bk }. */
export function verifyCycle(files) {
  const errs = [], plan = files['ke-hoach.json'] ? readJson(files, 'ke-hoach.json') : null;
  if (!plan) return { errs: ['thieu-ke-hoach: không có ke-hoach.json'], plan: null, metas: [], bk: null };
  const { planSha, ...body } = plan; if (sha256(JSON.stringify(body)) !== planSha) errs.push('ke-hoach-bi-sua: SHA-256 kế hoạch không khớp');
  const metas = [], idx = new Map();
  for (const n of Object.keys(files).filter(n => PART_RE.test(n)).sort()) { const m = readJson(files, n); if (!m) { errs.push('phần hỏng ' + n); continue; }
    if (m.cycleId !== plan.cycleId) errs.push(`tron-chu-ky: ${n} thuộc chu kỳ ${m.cycleId}, không phải ${plan.cycleId}`);
    if (m.planSha !== planSha) errs.push(`sai-ke-hoach: ${n} lập theo kế hoạch khác`);
    if (+n.slice(5, 9) !== m.index) errs.push(`sai-so-thu-tu: tệp ${n} ghi index ${m.index}`);
    if (idx.has(m.index)) errs.push(`trung-phan: phần ${m.index} xuất hiện 2 lần`); idx.set(m.index, m);
    if (!files[m.file]) errs.push(`thieu-tep-phan: ${m.file}`); else if (sha256(files[m.file]) !== m.sha256) errs.push(`SHA-256 sai: ${m.file}`);
    metas.push(m); }
  for (const n of Object.keys(files)) { const mm = n.match(/^phan-(\d{4})\.(jsonl|jsonl\.enc)$/); if (mm && !idx.has(+mm[1])) errs.push(`phan-do-dang: ${n} không có tệp mô tả (phần chưa hoàn tất)`); }
  metas.sort((a, b) => a.index - b.index);
  metas.forEach((m, i) => { if (m.index !== i + 1) errs.push(`thieu-phan: thiếu phần ${i + 1}`); });
  const order = plan.units.map(u => u.id); let ui = 0;
  const byUnit = new Map(); for (const m of metas) (byUnit.get(m.unit) || byUnit.set(m.unit, []).get(m.unit)).push(m);
  for (const m of metas) { const k = order.indexOf(m.unit); if (k < 0) errs.push(`don-vi-la: phần ${m.index} đọc ${m.unit} ngoài kế hoạch`); else if (k < ui) errs.push(`sai-thu-tu-don-vi: phần ${m.index}`); else ui = k; }
  for (const u of order) { const L = byUnit.get(u) || []; if (!L.length) { errs.push(`thieu-don-vi: ${u} chưa được đọc`); continue; }
    if (L[0].cursorStart !== null) errs.push(`con-tro-dau-sai: ${u}`);
    for (let i = 1; i < L.length; i++) if (L[i].cursorStart !== L[i - 1].cursorEnd || L[i].index !== L[i - 1].index + 1) errs.push(`dut-con-tro: ${u} giữa phần ${L[i - 1].index} và ${L[i].index}`);
    if (!L[L.length - 1].het) errs.push(`chua-doc-het: ${u}`); for (const m of L.slice(0, -1)) if (m.het) errs.push(`het-som: ${u} phần ${m.index}`); }
  const bk = files['bat-kip.json'] ? readJson(files, 'bat-kip.json') : null;
  if (!bk) errs.push('chua-bat-kip: chưa thu các thay đổi trong lúc chạy chu kỳ');
  else { if (bk.cycleId !== plan.cycleId || bk.planSha !== planSha) errs.push('tron-chu-ky: bat-kip.json khác chu kỳ'); if (!files[bk.file]) errs.push('thiếu tệp ' + bk.file); else if (sha256(files[bk.file]) !== bk.sha256) errs.push('SHA-256 sai: ' + bk.file);
    if (bk.het !== true) errs.push('bat-kip-chua-xong'); if (ns(bk.mark) < ns(plan.markStart)) errs.push('moc-bat-kip-sai'); }
  return { errs, plan, metas, bk };
}
/** Nạp chu kỳ: ghép các phần (không trùng đường dẫn), áp phần BẮT KỊP (phiên bản mới hơn thắng), bỏ tài liệu đã có nhật ký xóa SAU phiên bản trong phần. */
export function loadCycle(files, key, M = null) {
  const V = verifyCycle(files); if (V.errs.length) throw Error(`Chu kỳ ${V.plan ? V.plan.cycleId : '?'} KHÔNG DÙNG ĐƯỢC: ${V.errs.join('; ')}`);
  const docs = new Map(); let total = 0;
  for (const m of V.metas) { const ds = unpack(m.file, files[m.file], key); if (ds.length !== m.docsSaved) throw Error(`phần ${m.index}: ${ds.length}/${m.docsSaved} tài liệu`); total += ds.length;
    for (const d of ds) { if (docs.has(d.p)) throw Error(`trung-tai-lieu: ${d.p} có ở 2 phần`); docs.set(d.p, d); } }
  const bk = unpack(V.bk.file, files[V.bk.file], key); if (bk.length !== V.bk.docs) throw Error(`bắt kịp: ${bk.length}/${V.bk.docs} tài liệu`);
  for (const d of bk) { const o = docs.get(d.p); if (!o || ns(d.u) >= ns(o.u)) docs.set(d.p, d); }
  const tombs = new Map(); for (const d of docs.values()) if (d.p.startsWith('_xoa/') && d.d && d.d.path && d.d.deletedAt) { const t = ns(d.d.deletedAt), o = tombs.get(d.d.path); if (!o || t > o) tombs.set(d.d.path, t); }
  for (const [p, t] of tombs) { const d = docs.get(p); if (d && t > ns(d.u)) docs.delete(p); }
  const Mx = M || { id: V.plan.cycleId, kind: 'full', chuKy: true, markStart: V.bk.mark, collections: V.plan.roots };
  return { id: Mx.id, M: Mx, docs: [...docs.values()].sort((a, b) => a.p.localeCompare(b.p)), tongDocTrongPhan: total };
}
/** Chọn + kiểm chuỗi tới bản `den` (mặc định bản mới nhất). list: [{id, M}] (đã lọc complete). Trả mảng id theo thứ tự markStart.
 *  Nền = chu kỳ toàn bộ đã xác minh gần nhất (hoặc bản toàn bộ một lần đọc của GĐ ≤ 2.3.4); bản chia phần kiểu cũ KHÔNG được dùng.
 *  Sau nền: mọi bản tới mốc; mỗi bản gia tăng phải có prev = bản liền trước. */
export function restoreChain(list, den = null, { tuBanDau = false } = {}) {
  const ids = new Set(); for (const x of list) { if (ids.has(x.id)) throw Error('trung-id: hai bản cùng ID ' + x.id); ids.add(x.id); }
  const L = [...list].filter(x => !x.M.phan).sort((a, b) => cmp(ns(a.M.markStart), ns(b.M.markStart)) || a.id.localeCompare(b.id));
  if (!L.length) throw Error('thieu-ban-toan-bo: chưa có bản sao lưu hoàn tất nào');
  const end = den ? L.findIndex(x => x.id === den) : L.length - 1; if (end < 0) throw Error('khong-thay-ban: ' + den);
  const upto = L.slice(0, end + 1); const isBase = x => x.M.kind === 'full' && (!x.M.chuKy || (x.M.xacMinh && x.M.xacMinh.dat === true));
  const order = [...upto.keys()]; if (!tuBanDau) order.reverse(); const baseIdx = order.find(i => isBase(upto[i])) ?? -1;
  if (baseIdx < 0) throw Error('thieu-ban-toan-bo: không có chu kỳ toàn bộ đã xác minh trước mốc');
  const chain = upto.slice(baseIdx);
  for (let i = 1; i < chain.length; i++) { const x = chain[i]; if (x.M.kind === 'incr' && x.M.prev !== chain[i - 1].id) throw Error(`thieu-lien-ket: ${x.id} nối tiếp ${x.M.prev}, nhưng bản liền trước trong chuỗi là ${chain[i - 1].id} (thiếu bản trung gian hoặc sai thứ tự)`); }
  return chain.map(x => x.id);
}
/** Dựng TRẠNG THÁI TẠI MỐC (markStart của bản cuối chuỗi). sets: [{id, M, docs}] theo thứ tự chuỗi.
 *  Trả { P, state: Map(path → {st:'co', v:{u,c,d,src}} | {st:'khong', why} | {st:'?', why}), notes, versions: Map(path → [{src,u,c,d}]) }. */
export function buildState(sets) {
  const state = new Map(), notes = [], versions = new Map(); let prevP = null, P = null;
  for (const S of sets) {
    P = ns(S.M.markStart);
    const scope = new Set(S.M.kind === 'full' ? S.M.collections : (S.M.chepDu || [])), cap = new Map(), tombs = new Map();
    for (const x of S.docs) { const v = { u: ns(x.u), c: ns(x.c), d: x.d, src: S.id }; cap.set(x.p, v); (versions.get(x.p) || versions.set(x.p, []).get(x.p)).push(v);
      if (x.p.startsWith('_xoa/') && x.d && x.d.path && x.d.deletedAt) { const t = ns(x.d.deletedAt), o = tombs.get(x.d.path); if (!o || t > o) tombs.set(x.d.path, t); } }
    for (const [p, v] of cap) {
      const prior = state.get(p);
      if (v.u <= P) state.set(p, { st: 'co', v });
      else if (v.c > P) state.set(p, (!prior || prior.st === 'khong') && !(tombs.get(p) > P) ? { st: 'khong', why: 'tao-sau-moc' } : { st: '?', why: 'tao-lai-trong-luc-sao-luu' });
      else state.set(p, { st: '?', why: 'sua-trong-luc-sao-luu' });
    }
    for (const [p, d] of tombs) { if (cap.has(p)) continue; const prior = state.get(p);
      if (d <= P) { if (!prior || prior.st !== 'co' || prior.v.u < d) state.set(p, { st: 'khong', why: 'xoa-co-nhat-ky' }); }
      else if (prior && prior.st === 'co') state.set(p, { st: '?', why: 'xoa-trong-luc-sao-luu' }); }
    // phạm vi "chép đủ": bản toàn bộ = mọi tài liệu thuộc các collection gốc đã đọc; bản gia tăng = CHỈ tài liệu trực tiếp của collection gốc chép đủ
    // (collection con của nó được theo dõi riêng theo _u – GĐ 2.3.4.1)
    const inScope = p => scope.has(rootOf(p)) && (S.M.kind === 'full' || p.split('/').length === 2);
    for (const [p, cur] of state) { if (cap.has(p) || tombs.has(p) || !inScope(p) || p.startsWith('_xoa/') && !scope.has('_xoa')) continue;
      if (cur.st === 'co') { state.set(p, { st: 'khong', why: 'khong-con-trong-ban-du' }); notes.push({ loai: 'xoa-khong-nhat-ky', path: p, tu: nsIso(prevP), den: nsIso(P), ban: S.id }); } }
    prevP = P;
  }
  return { P, state, notes, versions };
}
const vlist = (versions, p) => (versions.get(p) || []).map(v => ({ ban: v.src, updateTime: nsIso(v.u), createTime: nsIso(v.c) }));

/** (A) KHÔI PHỤC ĐÚNG THỜI ĐIỂM vào CSDL TRỐNG. Trả { ghi:[{path,data}], xungDot:[{path, lyDo, phienBan}], khongCo }. */
export function planEmpty(B) {
  const ghi = [], xungDot = []; let khongCo = 0;
  for (const [p, s] of B.state) { if (s.st === 'co') ghi.push({ path: p, data: s.v.d }); else if (s.st === '?') xungDot.push({ path: p, lyDo: s.why, phienBan: vlist(B.versions, p) }); else khongCo++; }
  ghi.sort((a, b) => a.path.localeCompare(b.path)); return { ghi, xungDot, khongCo };
}
/** (B) KHÔI PHỤC BỔ SUNG vào CSDL ĐANG CHẠY. current(path) → {d (enc), u (ns), c (ns)} | null; liveTomb(path) → {d (ns)} | null.
 *  Không xóa gì, không ghi đè tài liệu đang có, không hồi sinh tài liệu đã xóa hợp lệ sau mốc, mọi trường hợp thiếu căn cứ → xung đột. */
export async function planLive(B, current, liveTomb) {
  const out = { ghi: [], giongNhau: 0, giuThayDoiSauMoc: [], boQuaDaXoaHopLe: [], khongCoTaiMoc: 0, xungDot: [] }, P = B.P;
  for (const [p, s] of B.state) {
    const cur = await current(p);
    if (s.st === '?') { out.xungDot.push({ path: p, lyDo: s.why, hienTai: cur ? { updateTime: nsIso(cur.u) } : null, phienBan: vlist(B.versions, p) }); continue; }
    if (s.st === 'khong') { out.khongCoTaiMoc++; continue; }          // không có tại mốc: không làm gì (không xóa tài liệu hiện có)
    if (cur) {
      if (cur.u === s.v.u || same(cur.d, s.v.d)) { out.giongNhau++; continue; }
      if (cur.u > P || cur.c > P) { out.giuThayDoiSauMoc.push(p); continue; }
      out.xungDot.push({ path: p, lyDo: 'khac-ban-sao-luu-nhung-khong-moi-hon-moc', hienTai: { updateTime: nsIso(cur.u) }, phienBan: vlist(B.versions, p) }); continue;
    }
    const t = await liveTomb(p);
    if (t && t.d > s.v.u) { out.boQuaDaXoaHopLe.push(p); continue; }   // xóa hợp lệ sau phiên bản sao lưu → KHÔNG hồi sinh
    out.xungDot.push({ path: p, lyDo: 'mat-khong-co-nhat-ky-xoa', hienTai: null, phienBan: vlist(B.versions, p) });
  }
  return out;
}
/** Áp tệp PHÊ DUYỆT cho xung đột: { "<path>": { "quyetDinh": "ghi-ban" | "giu-hien-tai" | "bo-qua", "ban": "<id bản>", "updateTime": "<ISO>" } }.
 *  "ghi-ban" phải chỉ rõ bản + updateTime của phiên bản (không tự chọn). Chế độ B: không bao giờ ghi đè tài liệu đang có ở mẫu LOCKED.
 *  Trả { ghiThem:[{path,data}], conLai:[xung đột chưa giải quyết], loi:[] }. */
export function applyApproval(B, conflicts, approval = {}, { live = false, exists = () => false } = {}) {
  const ghiThem = [], conLai = [], loi = [];
  for (const x of conflicts) { const a = approval[x.path]; if (!a) { conLai.push(x); continue; }
    if (a.quyetDinh === 'giu-hien-tai' || a.quyetDinh === 'bo-qua') continue;
    if (a.quyetDinh !== 'ghi-ban') { loi.push(`${x.path}: quyết định không hợp lệ ${a.quyetDinh}`); conLai.push(x); continue; }
    const v = (B.versions.get(x.path) || []).find(v => v.src === a.ban && nsIso(v.u) === a.updateTime);
    if (!v) { loi.push(`${x.path}: không có phiên bản ${a.ban} @ ${a.updateTime}`); conLai.push(x); continue; }
    if (live && LOCKED.some(r => r.test(x.path)) && exists(x.path)) { loi.push(`${x.path}: dữ liệu tài chính / chứng từ đã khóa đang tồn tại – không ghi đè`); conLai.push(x); continue; }
    ghiThem.push({ path: x.path, data: v.d }); }
  return { ghiThem, conLai, loi };
}
/** Đối soát sau khôi phục theo TỪNG ĐƯỜNG DẪN + NỘI DUNG (JSON có kiểu Firestore). expected/actual: Map(path → enc data). Trả danh sách sai lệch. */
export function diffState(expected, actual, { only = null } = {}) {
  const out = []; const keys = only ? new Set(only) : new Set([...expected.keys(), ...actual.keys()]);
  for (const p of keys) { const e = expected.get(p), a = actual.get(p);
    if (e !== undefined && a === undefined) out.push({ path: p, loi: 'thieu' }); else if (e === undefined && a !== undefined) out.push({ path: p, loi: 'thua' });
    else if (!same(e, a)) out.push({ path: p, loi: 'khac-noi-dung' }); }
  return out;
}
// ================= DỌN DẸP THEO ĐIỂM KHÔI PHỤC HOÀN CHỈNH (GĐ 2.3.4.1 – sửa P0-03) =================
// Điểm khôi phục = 1 bản (chu kỳ toàn bộ hoặc gia tăng) + MỌI bản nó phụ thuộc (chu kỳ nền + chuỗi gia tăng, nhật ký xóa nằm trong các bản đó,
// kế hoạch, phần, phần bắt kịp, manifest, SHA, Rules / indexes đi kèm trong từng thư mục bản). Chỉ xóa nguyên thư mục bản; không bao giờ xóa lẻ tệp.
const VN_MS = 7 * 3600e3;
const dayKey = ms => new Date(ms + VN_MS).toISOString().slice(0, 10);
const weekKey = ms => { const d = new Date(ms + VN_MS); const wd = (d.getUTCDay() + 6) % 7; return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - wd)).toISOString().slice(0, 10); };
const monthKey = ms => new Date(ms + VN_MS).toISOString().slice(0, 7);
/** Lập kế hoạch dọn dẹp (CHẠY THỬ – không xóa gì).
 *  entries: [{ id, M | null, bytes, loi?, dangChay?, giu? }] – mọi thư mục trong kho sao lưu (kể cả hỏng, dở dang, đang chạy, bị giữ thủ công).
 *  Trả { giu:[{id, lyDo[]}], xoa:[{id, lyDo, bytes}], diem:[…], diemConLai, giaiPhong, phuThuoc, an_toan, loi, planSha }. */
export function retentionPlan(entries, { daily = 7, weekly = 4, monthly = 3, _thuBoPhuThuoc = false } = {}) {   // _thuBoPhuThuoc: CHỈ bộ thử – cố ý bỏ 1 phụ thuộc để chứng minh kiểm an toàn tự hủy
  const why = new Map(), mark = (id, r) => (why.get(id) || why.set(id, new Set()).get(id)).add(r);
  const ok = entries.filter(e => e.M && e.M.complete === true && !e.loi && verifyManifestQuick(e.M));
  for (const e of entries) { if (e.dangChay) mark(e.id, 'chu-ky-dang-chay'); else if (e.giu) mark(e.id, 'giu-thu-cong');
    else if (!e.M || e.loi || e.M.complete !== true) mark(e.id, 'khong-xac-dinh-phu-thuoc' + (e.loi ? ': ' + e.loi : ''));
    else if (!ok.includes(e)) mark(e.id, 'chua-xac-minh-hoac-dinh-dang-cu'); if (e.giu) mark(e.id, 'giu-thu-cong'); }
  const list = ok.map(e => ({ id: e.id, M: e.M })), points = [];
  for (const x of list) { try { const deps = restoreChain(list, x.id); points.push({ id: x.id, at: Number(ns(x.M.markStart) / 1000000n), deps }); }
    catch (err) { mark(x.id, 'khong-khoi-phuc-duoc-giu-de-tra-cuu: ' + err.message.split(':')[0]); } }
  points.sort((a, b) => b.at - a.at);
  const chosen = new Map(); const pick = (p, r) => { if (!chosen.has(p.id)) chosen.set(p.id, new Set()); chosen.get(p.id).add(r); };
  if (points[0]) pick(points[0], 'diem-khoi-phuc-moi-nhat');
  for (const [n, key, tag] of [[daily, dayKey, 'ngay'], [weekly, weekKey, 'tuan'], [monthly, monthKey, 'thang']]) { const seen = new Set();
    for (const p of points) { const k = key(p.at); if (seen.has(k)) continue; if (seen.size >= n) break; seen.add(k); pick(p, `${tag} ${k}`); } }
  const sel = points.filter(p => chosen.has(p.id));
  for (const p of sel) for (const d of p.deps) mark(d, d === p.id ? 'diem: ' + [...chosen.get(p.id)].join(', ') : 'phu-thuoc-cua ' + p.id);
  if (_thuBoPhuThuoc) { const p = sel.find(x => x.deps.length > 1); if (p) why.delete(p.deps[1]); }
  const giuIds = new Set(why.keys()), xoa = entries.filter(e => !giuIds.has(e.id)).map(e => ({ id: e.id, lyDo: 'ngoai-chinh-sach 7 ngày / 4 tuần / 3 tháng, không là phụ thuộc của điểm được giữ', bytes: e.bytes || 0 }));
  // KIỂM AN TOÀN: sau khi xóa, mọi điểm được chọn phải dựng lại được ĐÚNG chuỗi phụ thuộc; điểm mới nhất phải còn.
  const remain = list.filter(x => giuIds.has(x.id)), loi = [];
  for (const p of sel) { try { const d2 = restoreChain(remain, p.id); if (d2.join() !== p.deps.join()) loi.push(`${p.id}: chuỗi đổi sau dọn dẹp`); } catch (err) { loi.push(`${p.id}: ${err.message}`); } }
  if (points[0] && !giuIds.has(points[0].id)) loi.push('mất điểm khôi phục mới nhất');
  const giu = entries.filter(e => giuIds.has(e.id)).map(e => ({ id: e.id, lyDo: [...why.get(e.id)] }));
  const body = { xoa: xoa.map(x => x.id).sort(), giu: giu.map(x => x.id).sort() };
  return { giu, xoa, diem: sel.map(p => ({ id: p.id, thoiDiem: new Date(p.at).toISOString(), ly: [...chosen.get(p.id)], phuThuoc: p.deps })),
    diemConLai: sel.length, tongDiemTruoc: points.length, giaiPhong: xoa.reduce((s, x) => s + x.bytes, 0), an_toan: loi.length === 0, loi, planSha: sha256(JSON.stringify(body)) };
}
const verifyManifestQuick = M => !M.phan && REQUIRED.every(k => k in M) && (!M.chuKy || (M.xacMinh && M.xacMinh.dat === true));
// ================= ĐIỀU PHỐI (dùng chung cho script và bộ thử – bộ thử chạy đúng mã mà script chạy) =================
// ================= ĐIỀU PHỐI (dùng chung cho script và bộ thử – bộ thử chạy đúng mã mà script chạy) =================
const msOf = t => Number(ns(t) / 1000000n);
const tsFromNs = (Timestamp, x) => new Timestamp(Number(x / 1000000000n), Number(x % 1000000000n));
/** Kho tệp của 1 bản trong bộ nhớ (bộ thử). Script dùng thư mục thật với cùng giao diện: has / read / write / list / remove. */
export function memStore(init = {}) { const F = new Map(Object.entries(init)); return { F, has: n => F.has(n), read: n => F.get(n), write: (n, b) => { F.set(n, Buffer.from(b)); }, list: () => [...F.keys()].sort(), remove: n => F.delete(n), files: () => Object.fromEntries(F) }; }
const pack1 = (name, docs, key) => { const p = packParts(docs, key, Infinity)[0]; return { name: name + (key ? '.jsonl.enc' : '.jsonl'), buf: p.buf }; };
const latestComplete = (prevList, project) => [...prevList].filter(x => x.M.complete && x.M.project === project && !x.M.phan).sort((a, b) => cmp(ns(b.M.markStart), ns(a.M.markStart)))[0] || null;

/** SAO LƯU GIA TĂNG theo dấu thay đổi máy chủ _u. Không đủ điều kiện theo dõi → TỪ CHỐI (không bao giờ báo thành công thiếu dữ liệu). */
export async function incrRun(db, { project, prevList = [], key = '', commit = null, now = Date.now, rnd, Timestamp, FieldPath, batch = LO_DOC, budget = Infinity, smallMax = CHEP_DU_TOI_DA, extraFiles = {} } = {}) {
  const C = newCounter(), tuLuc = await gate(db, C);
  const prev = latestComplete(prevList, project); if (!prev) throw Error('chua-co-ban-toan-bo: chạy chu kỳ toàn bộ trước');
  const ok = prevList.filter(x => x.M.complete && x.M.project === project), chain = restoreChain(ok, prev.id), base = ok.find(x => x.id === chain[0]);
  if (!base.M.chuKy || ns(base.M.markPlan || base.M.markStart) < ns(tuLuc)) throw Error('nen-truoc-theo-doi: chuỗi hiện tại dựa trên bản toàn bộ lập TRƯỚC khi bật theo dõi thay đổi (hoặc bản kiểu cũ) – chạy chu kỳ toàn bộ mới');
  const startedAt = now(), id = makeId('incr', startedAt, null, rnd); if (prevList.some(x => x.id === id)) throw Error('trung-id ' + id);
  const markStart = await serverMark(db); C.moc++; const sinceNs = ns(prev.M.markStart) - BigInt(CHONG_LECH_MS) * 1000000n, since = tsFromNs(Timestamp, sinceNs);
  const roots = (await db.listCollections()).map(c => c.id); C.list++;
  const docs = [], seen = new Set(), counts = {}, theoDoi = [], canhBao = [], chepDu = [];
  const add = (d, pat) => { if (seen.has(d.ref.path)) return; seen.add(d.ref.path); docs.push(rec(d)); counts[pat] = (counts[pat] || 0) + 1; };
  for (const u of planUnits(roots)) {
    if (u.loai === 'goc' && u.ten !== '_xoa') {
      let n = null; if (!u.ngoaiSoDo) { n = (await db.collection(u.ten).count().get()).data().count; C.count += Math.max(1, Math.ceil(n / 1000)); }
      if (u.ngoaiSoDo || n <= smallMax) { await readAllUnit(db, u, C, FieldPath, batch, { budget, onPage: ds => ds.forEach(d => add(d, u.ten)) }); chepDu.push(u.ten);
        theoDoi.push({ donVi: u.id, cach: 'chep-du', ngoaiSoDo: !!u.ngoaiSoDo }); if (u.ngoaiSoDo) canhBao.push(`ngoai-so-do: collection gốc "${u.ten}" chưa có trong sơ đồ – đã chép đủ; cần bổ sung sơ đồ + Rules`); continue; } }
    for (const d of await readChanged(db, u, since, C, FieldPath, batch, budget)) { const pat = patternOf(d.ref.path);
      if (!inUnit(u, d.ref.path)) canhBao.push(`ngoai-so-do: ${d.ref.path} (mẫu ${pat}) thuộc nhóm ${u.ten} nhưng ngoài sơ đồ – đã sao lưu`); add(d, u.loai === 'goc' ? u.ten : pat); }
    theoDoi.push({ donVi: u.id, cach: 'dau-thay-doi-may-chu (_u > mốc bản trước − 60 s)', ngoaiSoDo: false });
  }
  if (C.total > budget) throw Error('het-ngan-sach-doc');
  const markEnd = await serverMark(db); C.moc++;
  const parts = packParts(docs, key), files = {}; for (const p of parts) files[p.name] = p.buf; for (const [n, b] of Object.entries(extraFiles)) files[n] = b;
  const M = { id, version: VERSION, schema: SCHEMA, project, kind: 'incr', startedAt, endedAt: now(), markStart, markEnd, prev: prev.id, since: enc(since), commit,
    collections: [...new Set([...roots, ...chepDu])].sort(), chepDu, theoDoi, canhBao, counts, docs: docs.length, reads: C.total, docLuot: { ...C, total: C.total }, encrypted: !!key,
    encryption: key ? 'AES-256-GCM, khóa dẫn xuất scrypt từ SAO_LUU_KHOA (không lưu khóa)' : 'không', theoDoiTuLuc: tuLuc,
    parts: parts.map(p => ({ name: p.name, docs: p.docs, sha256: sha256(p.buf) })), sha256: Object.fromEntries(Object.entries(files).map(([n, b]) => [n, sha256(b)])), complete: true };
  return { id, M, files };
}

/** CHU KỲ TOÀN BỘ – bước 1: lập KẾ HOẠCH CỐ ĐỊNH (mã chu kỳ, mốc, sơ đồ, danh sách đơn vị đã sắp xếp 1 lần, ước tính, SHA-256 kế hoạch). */
export async function cycleStart(db, { project, store, perPart = PART_DOCS, batch = LO_DOC, commit = null, now = Date.now, rnd } = {}) {
  if (store.has('ke-hoach.json')) throw Error('da-co-ke-hoach: thư mục chu kỳ đã có kế hoạch – dùng cycleStep để tiếp tục');
  const C = newCounter(), tuLuc = await gate(db, C), startedAt = now(), cycleId = makeId('chu-ky', startedAt, null, rnd);
  const markStart = await serverMark(db); C.moc++; const roots = (await db.listCollections()).map(c => c.id); C.list++;
  const units = planUnits(roots), uocTinh = {};
  for (const u of units) { const n = (await (u.loai === 'goc' ? db.collection(u.ten) : db.collectionGroup(u.ten)).count().get()).data().count; C.count += Math.max(1, Math.ceil(n / 1000)); uocTinh[u.id] = n; }
  const body = { cycleId, version: VERSION, schema: SCHEMA, project, startedAt, markStart, theoDoiTuLuc: tuLuc, roots: [...new Set([...SO_DO.goc, ...roots])].sort(), units, uocTinh,
    perPart, batch, soPhanDuKien: units.reduce((s, u) => s + Math.max(1, Math.ceil(uocTinh[u.id] / perPart)), 0), commit, docLuotLapKeHoach: { ...C, total: C.total } };
  const plan = { ...body, planSha: sha256(JSON.stringify(body)) }; store.write('ke-hoach.json', Buffer.from(JSON.stringify(plan, null, 1))); return plan;
}
/** Trạng thái tiếp tục, suy ra từ các tệp mô tả phần ĐÃ HOÀN TẤT (không có tệp trạng thái riêng có thể lệch). Phần dở dang (có dữ liệu, chưa có mô tả) bị bỏ để làm lại. */
function resumeState(store, plan) {
  for (const n of store.list()) { const m = n.match(/^phan-(\d{4})\.(jsonl|jsonl\.enc)$/); if (m && !store.has(`phan-${m[1]}.json`)) store.remove(n); }
  const metas = store.list().filter(n => PART_RE.test(n)).map(n => JSON.parse(store.read(n).toString('utf8'))).sort((a, b) => a.index - b.index);
  metas.forEach((m, i) => { if (m.index !== i + 1 || m.cycleId !== plan.cycleId || m.planSha !== plan.planSha) throw Error('chu-ky-khong-nhat-quan: phần ' + m.index + ' – xác minh bằng verifyCycle'); });
  const last = metas[metas.length - 1]; if (!last) return { ui: 0, cur: null, next: 1 };
  const ui = plan.units.findIndex(u => u.id === last.unit); return last.het ? { ui: ui + 1, cur: null, next: last.index + 1 } : { ui, cur: last.cursorEnd, next: last.index + 1 };
}
/** CHU KỲ TOÀN BỘ – bước 2..n: đọc tiếp theo kế hoạch tới hết ngân sách đọc (tạm dừng, KHÔNG hoàn tất) hoặc tới hết;
 *  rồi BẮT KỊP mọi thay đổi / xóa / collection mới trong lúc chạy chu kỳ, XÁC MINH và chỉ khi đạt mới ghi manifest (dấu hoàn tất).
 *  Gián đoạn (mất điện, mất mạng, hết thời gian, người dùng dừng) bất kỳ lúc nào → chạy lại cycleStep tiếp tục từ phần cuối đã hoàn tất. */
export async function cycleStep(db, { store, key = '', budget = Infinity, Timestamp, FieldPath, now = Date.now, ngatSauLo = Infinity } = {}) {
  if (store.has('manifest.json')) return { trangThai: 'da-xong', reads: 0 };
  const plan = JSON.parse(store.read('ke-hoach.json').toString('utf8')); { const { planSha, ...b } = plan; if (sha256(JSON.stringify(b)) !== planSha) throw Error('ke-hoach-bi-sua'); }
  const C = newCounter(); let { ui, cur, next } = resumeState(store, plan), lo = 0;
  const flush = (u, docs, start, end, het, CC) => { const f = pack1(`phan-${String(next).padStart(4, '0')}`, docs, key);
    store.write(f.name, f.buf);                                                        // dữ liệu trước …
    store.write(`phan-${String(next).padStart(4, '0')}.json`, Buffer.from(JSON.stringify({ cycleId: plan.cycleId, planSha: plan.planSha, partId: `${plan.cycleId}#${next}`, index: next, unit: u.id,
      cursorStart: start, cursorEnd: end, het, docsRead: docs.length, docsSaved: docs.length, file: f.name, sha256: sha256(f.buf), xongLuc: now(), docLuot: CC }, null, 1)));   // … mô tả (dấu hoàn tất phần) sau
    next++; };
  for (; ui < plan.units.length; ui++) { const u = plan.units[ui]; let buf = [], start = cur, CC = 0;
    const r = await readAllUnit(db, u, C, FieldPath, plan.batch, { from: cur, budget, onPage: async (docs, end) => {
      if (++lo > ngatSauLo) throw Error('gian-doan-gia-lap: mất kết nối giữa chừng');
      for (const d of docs) buf.push(rec(d)); CC += Math.max(1, docs.length);
      if (buf.length >= plan.perPart && docs.length === plan.batch) { flush(u, buf, start, end, false, CC); buf = []; start = end; CC = 0; } } });
    if (!r.het) { if (buf.length || start !== r.cur) flush(u, buf, start, r.cur, false, CC); return { trangThai: 'tam-dung', lyDo: r.ngung, reads: C.total, docLuot: { ...C, total: C.total }, donVi: u.id, phanDaXong: next - 1 }; }
    flush(u, buf, start, r.cur, true, CC); cur = null; }
  // ---- BẮT KỊP: thay đổi / xóa / collection mới từ mốc kế hoạch tới mốc bắt kịp ----
  if (!store.has('bat-kip.json')) {
    const CB = newCounter(); const mark = await serverMark(db); CB.moc++; const since = tsFromNs(Timestamp, ns(plan.markStart) - BigInt(CHONG_LECH_MS) * 1000000n);
    const roots = (await db.listCollections()).map(c => c.id); CB.list++; const moi = roots.filter(r => !plan.roots.includes(r)), docs = [], seen = new Set(), canhBao = [];
    const add = d => { if (!seen.has(d.ref.path)) { seen.add(d.ref.path); docs.push(rec(d)); } };
    for (const ten of moi) { await readAllUnit(db, { loai: 'goc', ten }, CB, FieldPath, plan.batch, { onPage: ds => ds.forEach(add) }); canhBao.push(`collection-moi-trong-chu-ky: "${ten}" xuất hiện sau khi lập kế hoạch – đã chép đủ ở phần bắt kịp`); }
    for (const u of plan.units) for (const d of await readChanged(db, u, since, CB, FieldPath, plan.batch, Infinity)) add(d);
    const markEnd = await serverMark(db); CB.moc++; addC(C, CB); const f = pack1('bat-kip', docs, key); store.write(f.name, f.buf);
    store.write('bat-kip.json', Buffer.from(JSON.stringify({ cycleId: plan.cycleId, planSha: plan.planSha, mark, markEnd, since: enc(since), collectionMoi: moi, canhBao, docs: docs.length, file: f.name, sha256: sha256(f.buf), het: true, docLuot: { ...CB, total: CB.total } }, null, 1)));
  }
  // ---- XÁC MINH rồi mới đánh dấu HOÀN TẤT ----
  const files = Object.fromEntries(store.list().map(n => [n, store.read(n)])), V = verifyCycle(files);
  let nap = null; if (!V.errs.length) { try { nap = loadCycle(files, key); } catch (e) { V.errs.push(e.message); } }
  if (V.errs.length) { store.write('loi-xac-minh.json', Buffer.from(JSON.stringify(V.errs, null, 1))); return { trangThai: 'loi-xac-minh', loi: V.errs, reads: C.total }; }
  const metas = V.metas, bk = V.bk, counts = {}; for (const d of nap.docs) { const k = d.p.split('/').length === 2 ? rootOf(d.p) : patternOf(d.p); counts[k] = (counts[k] || 0) + 1; }
  const partsL = [...metas.map(m => ({ name: m.file, docs: m.docsSaved, sha256: m.sha256 })), { name: bk.file, docs: bk.docs, sha256: bk.sha256 }];
  const docLuot = addC(newCounter(), plan.docLuotLapKeHoach); for (const m of metas) docLuot.doc += m.docLuot; addC(docLuot, bk.docLuot);
  const M = { id: plan.cycleId, version: VERSION, schema: SCHEMA, project: plan.project, kind: 'full', chuKy: true, startedAt: plan.startedAt, endedAt: now(),
    markPlan: plan.markStart, markStart: bk.mark, markEnd: bk.markEnd, prev: null, commit: plan.commit, collections: [...new Set([...plan.roots, ...bk.collectionMoi])].sort(), counts,
    docs: partsL.reduce((s, p) => s + p.docs, 0), docTaiMoc: nap.docs.length, soPhan: metas.length, soPhanDuKien: plan.soPhanDuKien, canhBao: bk.canhBao, theoDoiTuLuc: plan.theoDoiTuLuc,
    reads: docLuot.doc + docLuot.rong + docLuot.list + docLuot.count + docLuot.moc, encrypted: !!key, encryption: key ? 'AES-256-GCM, khóa dẫn xuất scrypt từ SAO_LUU_KHOA (không lưu khóa)' : 'không',
    parts: partsL, sha256: Object.fromEntries(Object.entries(files).filter(([n]) => n !== 'loi-xac-minh.json').map(([n, b]) => [n, sha256(b)])),
    xacMinh: { dat: true, luc: now(), kiem: ['kế hoạch + SHA', `phần 1..${metas.length} liên tục, không trùng`, 'cùng mã chu kỳ / kế hoạch', 'con trỏ nối tiếp từng đơn vị', 'đủ đơn vị theo kế hoạch', 'SHA-256 từng tệp', 'giải mã + số tài liệu từng phần', 'không trùng tài liệu giữa các phần', 'bắt kịp đã xong (không còn thay đổi chưa xử lý tới mốc)'] },
    complete: true };
  store.write('manifest.json', Buffer.from(JSON.stringify(M, null, 1)));                // dấu hoàn tất ghi SAU CÙNG
  return { trangThai: 'xong', M, reads: C.total };
}
/** Tương thích bộ thử cũ: kind 'full' = chu kỳ toàn bộ chạy liền tới hết; 'incr' = gia tăng. Trả { id, M, files }. */
export async function backupRun(db, { kind = 'incr', perPart, per, ...o } = {}) {
  if (!['full', 'incr'].includes(kind)) throw Error('kieu: full | incr');
  if (o.phan) throw Error('--phan đã bỏ (lỗi P0-02) – dùng chu kỳ toàn bộ có kế hoạch cố định + ngân sách đọc');
  if (kind === 'incr') return incrRun(db, { ...o, batch: o.batch || LO_DOC });
  const store = memStore(), plan = await cycleStart(db, { project: o.project, store, perPart: perPart || per || PART_DOCS, batch: o.batch || LO_DOC, commit: o.commit, now: o.now, rnd: o.rnd });
  if ((o.prevList || []).some(x => x.id === plan.cycleId)) throw Error('trung-id ' + plan.cycleId);
  let r; do { r = await cycleStep(db, { store, key: o.key, Timestamp: o.Timestamp, FieldPath: o.FieldPath, now: o.now }); } while (r.trangThai === 'tam-dung');
  if (r.trangThai !== 'xong') throw Error('chu-ky-loi: ' + (r.loi || []).join('; '));
  return { id: plan.cycleId, M: r.M, files: store.files(), store };
}
async function readAll(db, T) { const R = await readAllDocs(db, { FieldPath: T.FieldPath }); return { map: R.map, reads: R.C.total }; }
/** Khôi phục. mode 'A' (vào CSDL TRỐNG, đúng thời điểm) | 'B' (bổ sung vào CSDL đang chạy). write=false → CHẠY THỬ (mặc định).
 *  Trả báo cáo { mode, moc, chuoi, keHoach, xungDot, daGhi, doiSoat, exit }. exit: 0 đạt · 3 chuỗi / CSDL không hợp lệ · 5 còn xung đột · 6 đối soát sai. */
export async function restoreRun(db, { sets, mode = 'A', approval = {}, write = false, T, stopAfter = Infinity, batchSize = 400 } = {}) {
  const B = buildState(sets), rep = { mode, moc: nsIso(B.P), chuoi: sets.map(s => s.id), ghiChu: B.notes, exit: 0 };
  let ghi, conflicts, before = null;
  if (mode === 'A') {
    const pl = planEmpty(B); ghi = pl.ghi; conflicts = pl.xungDot; rep.keHoach = { ghi: ghi.length, khongCoTaiMoc: pl.khongCo };
    const cur = await readAll(db, T); rep.docTruoc = cur.reads;
    if (cur.map.size) { const want = new Map(ghi.map(x => [x.path, x.data])), bad = [...cur.map].filter(([p, d]) => !want.has(p) || !same(want.get(p), d));
      if (bad.length) { rep.exit = 3; rep.loi = `CSDL đích KHÔNG TRỐNG (${cur.map.size} tài liệu, ${bad.length} không thuộc kế hoạch) – chế độ A chỉ khôi phục vào CSDL trống (hoặc tiếp tục lần khôi phục dở của chính kế hoạch này)`; return rep; }
      rep.tiepTuc = cur.map.size; }
  } else {
    const curMap = new Map();
    const pl = await planLive(B, async p => { const s = await db.doc(p).get(); const v = s.exists ? { d: enc(s.data()), u: ns(s.updateTime), c: ns(s.createTime) } : null; curMap.set(p, v); return v; },
      async p => { const s = await db.doc('_xoa/' + tomKey(p)).get(); return s.exists ? { d: ns(s.data().deletedAt) } : null; });
    ghi = pl.ghi; conflicts = pl.xungDot; before = curMap;
    rep.keHoach = { ghi: 0, giongNhau: pl.giongNhau, giuThayDoiSauMoc: pl.giuThayDoiSauMoc, boQuaDaXoaHopLe: pl.boQuaDaXoaHopLe, khongCoTaiMoc: pl.khongCoTaiMoc };
  }
  const ap = applyApproval(B, conflicts, approval, { live: mode === 'B', exists: p => !!(before && before.get(p)) });
  ghi = [...ghi, ...ap.ghiThem]; rep.xungDot = ap.conLai; rep.loiPheDuyet = ap.loi; rep.keHoach.ghi = ghi.length;
  if (ap.conLai.length || ap.loi.length) { rep.exit = 5; rep.loi = `${ap.conLai.length} xung đột chưa có phê duyệt${ap.loi.length ? `, ${ap.loi.length} phê duyệt không hợp lệ` : ''} – KHÔNG ghi. Đối soát và lập tệp phê duyệt (--phe-duyet).`; return rep; }
  if (!write) { rep.chayThu = true; return rep; }
  let n = 0, b = db.batch();
  for (const x of ghi) { if (n >= stopAfter) { await b.commit(); rep.daGhi = n; rep.exit = 4; rep.loi = 'GIÁN ĐOẠN (giả lập) – chạy lại cùng lệnh để tiếp tục'; return rep; }
    b.set(db.doc(x.path), dec(x.data, T)); if (++n % batchSize === 0) { await b.commit(); b = db.batch(); } }
  await b.commit(); rep.daGhi = n;
  // ĐỐI SOÁT SAU KHÔI PHỤC: từng đường dẫn + nội dung có kiểu
  if (mode === 'A') { const after = await readAll(db, T), exp = new Map(ghi.map(x => [x.path, x.data])); rep.doiSoat = diffState(exp, after.map); }
  else { const exp = new Map(), act = new Map(), keys = [...before.keys()];
    for (const p of keys) { const s = await db.doc(p).get(); if (s.exists) act.set(p, enc(s.data())); const w = ghi.find(x => x.path === p); const b0 = before.get(p);
      if (w) exp.set(p, w.data); else if (b0) exp.set(p, b0.d); }
    rep.doiSoat = diffState(exp, act); }
  if (rep.doiSoat.length) { rep.exit = 6; rep.loi = `ĐỐI SOÁT SAI ${rep.doiSoat.length} tài liệu`; }
  return rep;
}
