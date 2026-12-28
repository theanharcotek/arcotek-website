// SAO LƯU / KHÔI PHỤC MIỄN PHÍ (GĐ 2.3.3) – thư viện dùng chung cho sao-luu.mjs, khoi-phuc.mjs và bộ thử sao-luu-tests.mjs.
// Chạy trên MÁY CÔNG TY bằng Firebase Admin (ADC của người chạy – KHÔNG đưa khóa vào mã / giao diện). Không dùng dịch vụ trả phí.
// • Toàn bộ (full): duyệt mọi collection + collection con, giữ kiểu Firestore (Timestamp, Reference, GeoPoint, Bytes), mã liên kết, đường dẫn.
// • Gia tăng (incr): chỉ tài liệu có mốc thời gian > lần sao lưu trước (theo bảng INCR); collection nhỏ không có mốc → chép lại toàn bộ.
//   Tài liệu BỊ XÓA không thấy được bằng truy vấn → phát hiện ở lần sao lưu toàn bộ kế tiếp (ghi vào manifest.daXoa).
// • Manifest: loại, thời điểm, mốc "kể từ", số tài liệu theo collection, SHA-256 từng tệp, SHA-256 Rules / indexes / cấu hình, commit mã.
// • Bảo vệ: mã hóa AES-256-GCM tùy chọn (khóa = cụm mật khẩu trong biến môi trường SAO_LUU_KHOA, dẫn xuất scrypt); không lưu khóa cùng bản sao.
// • Giữ bản: 7 ngày gần nhất · 4 tuần (bản toàn bộ Chủ nhật) · 3 tháng (bản toàn bộ đầu tháng) – điều chỉnh theo dung lượng / lượt đọc.
import { createHash, createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
export const VERSION = 'sao-luu-v1';
// Collection → trường mốc thời gian dùng cho gia tăng ('*' = mọi tài liệu cha). Không có trong bảng: chép toàn bộ nếu ≤ SMALL tài liệu, ngược lại chỉ ở bản toàn bộ.
export const INCR = { tasks: 'updatedAt', 'chats/*/messages': 't', stock_moves: 'createdAt', receipts: 'at', 'receipts/*/lines': 'at', 'project_costs/*/entries': 'at',
  perm_audit: 'at', po_over: 'at', 'po_track/*/lines': 'at', fin_tx: 'at', doc_links: 'at' };
export const SMALL = 3000;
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
export const colPattern = colPath => colPath.split('/').map((s, i) => i % 2 === 1 ? '*' : s).join('/');   // a/x/b → a/*/b
export const patternOf = docPath => colPattern(docPath.split('/').slice(0, -1).join('/'));               // a/x/b/y → a/*/b
export const tsMs = v => v == null ? 0 : typeof v === 'number' ? v : typeof v.toMillis === 'function' ? v.toMillis() : v.__t === 'ts' ? v.s * 1000 + Math.floor(v.n / 1e6) : +new Date(v) || 0;
/** Duyệt toàn bộ hoặc gia tăng. Trả { docs: [{path, data}], counts, reads, ids }. db = Firestore Admin.
 *  Gia tăng: collection gốc trong INCR → where(mốc > since); collection con trong INCR → collectionGroup(tên).where(mốc > since) rồi lọc đúng mẫu
 *  (không duyệt lại tài liệu cha); collection gốc khác: ≤ SMALL tài liệu → chép toàn bộ, lớn hơn → chỉ ở bản toàn bộ. */
export async function dump(db, { since = 0, kind = 'full', part = null } = {}) {   // part = [k, n]: bản toàn bộ CHIA PHẦN (collection gốc thứ i với i % n == k - 1)
  const docs = [], counts = {}, ids = {}; let reads = 0;
  const add = (d, pat) => { docs.push({ path: d.ref.path, data: enc(d.data()) }); counts[pat] = (counts[pat] || 0) + 1; if (kind === 'full') (ids[pat] = ids[pat] || []).push(d.ref.path); };
  // bản toàn bộ: mọi tài liệu + mọi collection con. Dùng listDocuments() để thấy cả tài liệu cha "ảo" (không có dữ liệu nhưng có collection con,
  // VD project_costs/{pid} chỉ có entries) – col.get() KHÔNG trả các tài liệu này nên sẽ bỏ sót bút toán.
  async function walkCol(col) {
    const pat = colPattern(col.path), refs = await col.listDocuments(); reads += Math.max(1, refs.length);
    for (let i = 0; i < refs.length; i += 300) { const snaps = await db.getAll(...refs.slice(i, i + 300));
      for (const d of snaps) { if (d.exists) add(d, pat); for (const sub of await d.ref.listCollections()) await walkCol(sub); } }
  }
  if (kind === 'full') { const cols = (await db.listCollections()).sort((a, b) => a.id.localeCompare(b.id)); cols.forEach((c, i) => { if (!part || i % part[1] === part[0] - 1) (counts.__cols = counts.__cols || []).push(c.id); });
    for (const [i, c] of cols.entries()) if (!part || i % part[1] === part[0] - 1) await walkCol(c); return { docs, counts, reads, ids }; }
  for (const c of await db.listCollections()) { const field = INCR[c.id];
    if (field) { const sn = await c.where(field, '>', since).get(); reads += Math.max(1, sn.docs.length); sn.docs.forEach(d => add(d, c.id)); continue; }
    const n = (await c.count().get()).data().count; reads += Math.max(1, Math.ceil(n / 1000));
    if (n <= SMALL) { const sn = await c.get(); reads += Math.max(1, sn.docs.length); sn.docs.forEach(d => add(d, c.id)); } else counts[c.id + ' (chỉ ở bản toàn bộ)'] = n; }
  for (const [pat, field] of Object.entries(INCR)) if (pat.includes('*')) { const name = pat.split('/').pop(), sn = await db.collectionGroup(name).where(field, '>', since).get(); reads += Math.max(1, sn.docs.length);
    sn.docs.filter(d => colPattern(d.ref.parent.path) === pat).forEach(d => add(d, pat)); }
  return { docs, counts, reads, ids };
}
// ---- tệp + manifest ----
export function pack(docs, key) {
  const raw = Buffer.from(docs.map(d => JSON.stringify(d)).join('\n') + '\n', 'utf8');
  if (!key) return { name: 'data.jsonl', buf: raw };
  const salt = randomBytes(16), iv = randomBytes(12), k = scryptSync(key, salt, 32), c = createCipheriv('aes-256-gcm', k, iv), body = Buffer.concat([c.update(raw), c.final()]);
  return { name: 'data.jsonl.enc', buf: Buffer.concat([Buffer.from('ARCOTEK1'), salt, iv, c.getAuthTag(), body]) };
}
export function unpack(name, buf, key) {
  let raw = buf;
  if (name.endsWith('.enc')) { if (!key) throw Error('Bản sao lưu đã mã hóa – cần SAO_LUU_KHOA'); if (buf.subarray(0, 8).toString() !== 'ARCOTEK1') throw Error('Sai định dạng tệp mã hóa');
    const salt = buf.subarray(8, 24), iv = buf.subarray(24, 36), tag = buf.subarray(36, 52), body = buf.subarray(52), d = createDecipheriv('aes-256-gcm', scryptSync(key, salt, 32), iv); d.setAuthTag(tag);
    raw = Buffer.concat([d.update(body), d.final()]); }
  return raw.toString('utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
}
export function verifyManifest(M, files) {   // files: { tên: Buffer }
  const errs = []; for (const [f, h] of Object.entries(M.sha256 || {})) { if (!files[f]) errs.push('thiếu tệp ' + f); else if (sha256(files[f]) !== h) errs.push('SHA-256 sai: ' + f); }
  if (!M.complete) errs.push('bản sao lưu chưa hoàn tất (thiếu dấu hoàn tất) – không dùng'); return errs;
}
/** Chọn chuỗi khôi phục tới mốc: nền = bản toàn bộ đơn gần nhất HOẶC bộ đủ n phần (bản chia phần) gần nhất; + mọi bản sau nền (gia tăng / phần) tới mốc.
 *  list: [{id, at, kind, phan:'k/n'|undefined}] đã lọc ≤ mốc. Trả mảng id theo thứ tự áp. */
export function restoreChain(list) {
  const L = [...list].sort((a, b) => a.at - b.at), single = [...L].reverse().find(x => x.kind === 'full' && !x.phan);
  let base = single ? { at: single.at, ids: [single.id] } : null;
  const parts = L.filter(x => x.kind === 'full' && x.phan); if (parts.length) { const n = +parts[parts.length - 1].phan.split('/')[1], latest = {};
    for (const x of [...parts].reverse()) { const k = x.phan.split('/')[0]; if (+x.phan.split('/')[1] === n && !latest[k]) latest[k] = x; }
    if (Object.keys(latest).length === n) { const from = Math.min(...Object.values(latest).map(x => x.at)); if (!base || from > base.at) base = { at: from, ids: Object.values(latest).sort((a, b) => a.at - b.at).map(x => x.id) }; } }
  if (!base) return null;
  return [...base.ids, ...L.filter(x => x.at > base.at && !base.ids.includes(x.id) && (x.kind === 'incr' || x.phan)).map(x => x.id)];
}
/** Giữ 7 bản ngày gần nhất, 4 bản toàn bộ theo tuần (Chủ nhật), 3 bản toàn bộ theo tháng (ngày đầu tiên có bản toàn bộ trong tháng). list: [{id, at(ms), kind}] */
export function retention(list, { daily = 7, weekly = 4, monthly = 3 } = {}) {
  const L = [...list].sort((a, b) => b.at - a.at), keep = new Set();
  L.slice(0, daily).forEach(x => keep.add(x.id));
  const fulls = L.filter(x => x.kind === 'full'), seenW = new Set(), seenM = new Set();
  for (const x of fulls) { const d = new Date(x.at), wk = Math.floor((x.at - d.getUTCDay() * 864e5) / (7 * 864e5)); if (seenW.size < weekly && !seenW.has(wk)) { seenW.add(wk); keep.add(x.id); } }
  for (const x of [...fulls].reverse()) { const d = new Date(x.at), m = d.getUTCFullYear() * 12 + d.getUTCMonth(); if (!seenM.has(m)) { seenM.add(m); x._m = true; } }
  fulls.filter(x => x._m).slice(0, monthly).forEach(x => keep.add(x.id));
  // luôn giữ bản toàn bộ mới nhất + các bản gia tăng sau nó (cần để khôi phục tới hiện tại)
  if (fulls[0]) L.filter(x => x.at >= fulls[0].at).forEach(x => keep.add(x.id));
  return { keep: L.filter(x => keep.has(x.id)).map(x => x.id), remove: L.filter(x => !keep.has(x.id)).map(x => x.id) };
}
/** Khôi phục: áp bản toàn bộ + các bản gia tăng theo thứ tự tới mốc sao lưu; KHÔNG làm mất giao dịch sau mốc:
 *  • tài liệu không còn → ghi lại; giống hệt → bỏ qua;
 *  • có trường mốc thời gian (INCR) và bản hiện tại MỚI HƠN mốc sao lưu → giữ bản hiện tại;
 *  • khác nhau nhưng không có mốc thời gian để so → KHÔNG tự ghi đè, đưa vào danh sách xung đột (trừ khi overwrite: true).
 *  current(path) → dữ liệu hiện tại (hoặc null). Trả kế hoạch { ghi, giuMoiHon, xungDot, giongNhau }. */
export async function restorePlan(sets, current, { point, overwrite = false } = {}) {
  const last = new Map(); for (const s of sets) for (const d of s.docs) last.set(d.path, d.data);
  const out = { ghi: [], giuMoiHon: [], xungDot: [], giongNhau: 0 };
  for (const [path, data] of last) { const cur = await current(path), f = INCR[patternOf(path)];
    if (!cur) { out.ghi.push({ path, data }); continue; }
    const c = enc(cur); if (JSON.stringify(c) === JSON.stringify(data)) { out.giongNhau++; continue; }
    if (f && point && tsMs(c[f]) > point) { out.giuMoiHon.push(path); continue; }
    if (f || overwrite) out.ghi.push({ path, data }); else out.xungDot.push(path); }
  return out;
}
