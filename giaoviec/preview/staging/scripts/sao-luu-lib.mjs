// SAO LƯU / KHÔI PHỤC MIỄN PHÍ – thư viện dùng chung (GĐ 2.3.4, thay bản 2.3.3 bị lỗi "hồi sinh" tài liệu đã xóa).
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
export const VERSION = 'sao-luu-v2';
export const SCHEMA = 'arcotek-giaoviec-2.3.4';
export const PART_DOCS = 5000;
export const SKEW_MS = 10 * 60e3;   // lùi mốc "kể từ" 10 phút cho trường thời gian do máy khách ghi (lệch giờ máy) – trùng lặp được khử theo updateTime
// Collection → trường mốc thời gian dùng cho gia tăng. '_xoa' = nhật ký xóa (giờ máy chủ). Collection không có trong bảng:
// ≤ SMALL tài liệu → chép ĐỦ mỗi lần gia tăng (biết được cả tài liệu bị xóa); lớn hơn → chỉ có ở bản toàn bộ (manifest.chiBanToanBo).
export const INCR = { _xoa: 'deletedAt', tasks: 'updatedAt', items: 'updatedAt', item_costs: 'updatedAt', 'chats/*/messages': 't', stock_moves: 'createdAt', receipts: 'at', 'receipts/*/lines': 'at',
  'project_costs/*/entries': 'at', perm_audit: 'at', po_over: 'at', 'po_track/*/lines': 'at', fin_tx: 'at', doc_links: 'at' };
export const SMALL = 3000;
// Dữ liệu tài chính / chứng từ đã khóa: chế độ B KHÔNG BAO GIỜ ghi đè tài liệu đang có ở các mẫu này (kể cả khi có phê duyệt).
export const LOCKED = [/^opening_balance\//, /^chot_so\//, /^project_costs\/[^/]+\/entries\//, /^stock_moves\//, /^stock_move_costs\//, /^receipts\//, /^po_track\//, /^perm_audit\//, /^fin_tx\//];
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

/** Đọc dữ liệu. Trả { docs:[{p, u, c, d}], counts, reads, cols, chepDu, chiBanToanBo }.
 *  full: mọi collection gốc (hoặc tập con theo part = [k, n]) + mọi collection con; listDocuments() để thấy cả tài liệu cha "ảo".
 *  incr: INCR → where(trường > since) với CẢ kiểu số (ms) và Timestamp (Firestore không so khác kiểu); collection con qua collectionGroup.
 *  Collection gốc khác: ≤ SMALL → chép đủ (chepDu); lớn hơn → chỉ ở bản toàn bộ. */
export async function dump(db, { since = 0, kind = 'full', part = null, Timestamp = null } = {}) {
  const docs = [], counts = {}, seen = new Set(); let reads = 0; const cols = [], chepDu = [], chiBanToanBo = {};
  const add = (d, pat) => { if (seen.has(d.ref.path)) return; seen.add(d.ref.path); docs.push({ p: d.ref.path, u: enc(d.updateTime), c: enc(d.createTime), d: enc(d.data()) }); counts[pat] = (counts[pat] || 0) + 1; };
  async function walkCol(col) {
    const pat = colPattern(col.path), refs = await col.listDocuments(); reads += Math.max(1, refs.length);
    for (let i = 0; i < refs.length; i += 300) { const snaps = await db.getAll(...refs.slice(i, i + 300));
      for (const d of snaps) { if (d.exists) add(d, pat); for (const sub of await d.ref.listCollections()) await walkCol(sub); } }
  }
  // _xoa đọc SAU CÙNG: tài liệu bị xóa trong lúc sao lưu (sau mốc, trước khi được đọc) chắc chắn có nhật ký xóa trong bản này → nhận diện được.
  const roots = (await db.listCollections()).sort((a, b) => (a.id === '_xoa') - (b.id === '_xoa') || a.id.localeCompare(b.id));
  if (kind === 'full') {
    for (const [i, c] of roots.entries()) if (!part || i % part[1] === part[0] - 1) { cols.push(c.id); await walkCol(c); }
    return { docs, counts, reads, cols, chepDu, chiBanToanBo };
  }
  const gt = async (q, field) => { const out = []; for (const v of [since, Timestamp ? Timestamp.fromMillis(since) : null]) { if (v === null) continue; const sn = await q.where(field, '>', v).get(); reads += Math.max(1, sn.docs.length); out.push(...sn.docs); } return out; };
  for (const c of roots) { const field = INCR[c.id]; if (c.id === '_xoa') continue;
    if (field) { (await gt(c, field)).forEach(d => add(d, c.id)); continue; }
    const n = (await c.count().get()).data().count; reads += Math.max(1, Math.ceil(n / 1000));
    if (n <= SMALL) { chepDu.push(c.id); await walkCol(c); } else chiBanToanBo[c.id] = n; }
  for (const [pat, field] of Object.entries(INCR)) if (pat.includes('*') && !chepDu.includes(rootOf(pat))) { const name = pat.split('/').pop();
    (await gt(db.collectionGroup(name), field)).filter(d => colPattern(d.ref.parent.path) === pat).forEach(d => add(d, pat)); }
  const xoa = roots.find(c => c.id === '_xoa'); if (xoa) (await gt(xoa, INCR._xoa)).forEach(d => add(d, '_xoa'));
  return { docs, counts, reads, cols, chepDu, chiBanToanBo };
}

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
  for (const p of M.parts || []) { if (!files[p.name]) errs.push('thiếu tệp phần ' + p.name); else if (sha256(files[p.name]) !== p.sha256) errs.push('SHA-256 sai: ' + p.name); }
  for (const [f, h] of Object.entries(M.sha256 || {})) if (!(M.parts || []).some(p => p.name === f)) { if (!files[f]) errs.push('thiếu tệp ' + f); else if (sha256(files[f]) !== h) errs.push('SHA-256 sai: ' + f); }
  if ((M.parts || []).reduce((s, p) => s + p.docs, 0) !== M.docs) errs.push('tổng tài liệu các phần ≠ manifest.docs');
  if (M.complete !== true) errs.push('bản sao lưu chưa hoàn tất (thiếu dấu hoàn tất) – không dùng');
  return errs;
}
/** Đọc 1 bản: kiểm manifest, giải mã từng phần, kiểm số tài liệu từng phần, đường dẫn không trùng. Lỗi → throw. */
export function loadSet(M, files, key) {
  const errs = verifyManifest(M, files); if (errs.length) throw Error(`Bản ${M.id} KHÔNG DÙNG ĐƯỢC: ${errs.join('; ')}`);
  const docs = [], seen = new Set();
  for (const p of M.parts) { const ds = unpack(p.name, files[p.name], key); if (ds.length !== p.docs) throw Error(`Bản ${M.id}: phần ${p.name} có ${ds.length}/${p.docs} tài liệu`);
    for (const d of ds) { if (seen.has(d.p)) throw Error(`Bản ${M.id}: trùng tài liệu ${d.p}`); seen.add(d.p); docs.push(d); } }
  return { id: M.id, M, docs };
}

/** Chọn + kiểm chuỗi tới bản `den` (mặc định bản mới nhất). list: [{id, M}] (đã lọc complete). Trả mảng id theo thứ tự markStart.
 *  Nền = bản toàn bộ đơn gần nhất HOẶC bộ đủ n phần gần nhất; sau nền: mọi bản (gia tăng / phần) tới mốc, mỗi bản gia tăng phải có prev = bản liền trước. */
export function restoreChain(list, den = null, { tuBanDau = false } = {}) {   // tuBanDau: nền = bản toàn bộ SỚM NHẤT (đối soát lịch sử, phát hiện xóa không nhật ký)
  const ids = new Set(); for (const x of list) { if (ids.has(x.id)) throw Error('trung-id: hai bản cùng ID ' + x.id); ids.add(x.id); }
  const L = [...list].sort((a, b) => cmp(ns(a.M.markStart), ns(b.M.markStart)) || a.id.localeCompare(b.id));
  const end = den ? L.findIndex(x => x.id === den) : L.length - 1; if (end < 0) throw Error('khong-thay-ban: ' + den);
  const upto = L.slice(0, end + 1);
  let baseIdx = -1;
  const order = [...upto.keys()]; if (!tuBanDau) order.reverse();
  for (const i of order) { const x = upto[i];
    if (x.M.kind === 'full' && !x.M.phan) { baseIdx = i; break; }
    if (x.M.kind === 'full' && x.M.phan) { const n = +x.M.phan.split('/')[1], got = new Map();
      for (let j = i; j >= 0 && got.size < n; j--) { const y = upto[j]; if (y.M.kind === 'full' && y.M.phan && +y.M.phan.split('/')[1] === n && !got.has(y.M.phan)) got.set(y.M.phan, j); }
      if (got.size === n) { baseIdx = Math.min(...got.values()); break; } } }
  if (baseIdx < 0) throw Error('thieu-ban-toan-bo: không có bản toàn bộ (hoặc đủ các phần) trước mốc');
  const chain = upto.slice(baseIdx);
  for (let i = 1; i < chain.length; i++) { const x = chain[i]; if (x.M.kind === 'incr' && x.M.prev !== chain[i - 1].id) throw Error(`thieu-lien-ket: ${x.id} nối tiếp ${x.M.prev}, nhưng bản liền trước trong chuỗi là ${chain[i - 1].id} (thiếu bản trung gian hoặc sai thứ tự)`); }
  if (chain[0].M.phan) { const n = +chain[0].M.phan.split('/')[1], have = new Set(chain.filter(x => x.M.phan && +x.M.phan.split('/')[1] === n).map(x => x.M.phan)); if (have.size < n) throw Error('thieu-phan'); }
  return chain.map(x => x.id);
}
const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;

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
    for (const [p, cur] of state) { if (cap.has(p) || tombs.has(p) || !scope.has(rootOf(p)) || p.startsWith('_xoa/') && !scope.has('_xoa')) continue;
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
/** Giữ 7 bản ngày gần nhất, 4 bản toàn bộ theo tuần, 3 bản toàn bộ theo tháng; luôn giữ chuỗi từ bản toàn bộ mới nhất. list: [{id, at(ms), kind}] */
export function retention(list, { daily = 7, weekly = 4, monthly = 3 } = {}) {
  const L = [...list].sort((a, b) => b.at - a.at), keep = new Set();
  L.slice(0, daily).forEach(x => keep.add(x.id));
  const fulls = L.filter(x => x.kind === 'full'), seenW = new Set(), seenM = new Set();
  for (const x of fulls) { const d = new Date(x.at), wk = Math.floor((x.at - d.getUTCDay() * 864e5) / (7 * 864e5)); if (seenW.size < weekly && !seenW.has(wk)) { seenW.add(wk); keep.add(x.id); } }
  for (const x of [...fulls].reverse()) { const d = new Date(x.at), m = d.getUTCFullYear() * 12 + d.getUTCMonth(); if (!seenM.has(m)) { seenM.add(m); x._m = true; } }
  fulls.filter(x => x._m).slice(0, monthly).forEach(x => keep.add(x.id));
  if (fulls[0]) L.filter(x => x.at >= fulls[0].at).forEach(x => keep.add(x.id));
  return { keep: L.filter(x => keep.has(x.id)).map(x => x.id), remove: L.filter(x => !keep.has(x.id)).map(x => x.id) };
}

// ================= ĐIỀU PHỐI (dùng chung cho script và bộ thử – bộ thử chạy đúng mã mà script chạy) =================
const msOf = t => Number(ns(t) / 1000000n);
/** Thực hiện 1 lần sao lưu. prevList: [{id, M}] các bản đã hoàn tất của project. Trả { id, M, files } – script ghi tệp, manifest SAU CÙNG. */
export async function backupRun(db, { project, kind = 'incr', phan = null, key = '', prevList = [], commit = null, extraFiles = {}, Timestamp = null, now = Date.now, rnd, per = PART_DOCS } = {}) {
  if (!['full', 'incr'].includes(kind)) throw Error('kieu: full | incr');
  const part = phan ? phan.split('/').map(Number) : null; if (phan && (kind !== 'full' || !(part[0] >= 1 && part[0] <= part[1]))) throw Error('--phan k/n chỉ dùng với full, 1 ≤ k ≤ n');
  const prev = [...prevList].filter(x => x.M.complete && x.M.project === project).sort((a, b) => cmp(ns(b.M.markStart), ns(a.M.markStart)))[0] || null;
  if (kind === 'incr' && !prev) throw Error('chua-co-ban-toan-bo: chạy bản toàn bộ trước');
  const startedAt = now(), id = makeId(kind, startedAt, phan, rnd); if (prevList.some(x => x.id === id)) throw Error('trung-id ' + id);
  const markStart = await serverMark(db), since = kind === 'incr' ? Math.max(0, msOf(prev.M.markStart) - SKEW_MS) : 0;
  const R = await dump(db, { since, kind, part, Timestamp }), markEnd = await serverMark(db);
  const parts = packParts(R.docs, key, per), files = {}; for (const p of parts) files[p.name] = p.buf; for (const [n, b] of Object.entries(extraFiles)) files[n] = b;
  const M = { id, version: VERSION, schema: SCHEMA, project, kind, ...(phan ? { phan } : {}), startedAt, endedAt: now(), markStart, markEnd, prev: prev ? prev.id : null,
    since: kind === 'incr' ? since : null, commit, collections: R.cols.length ? R.cols : [...new Set(R.docs.map(d => rootOf(d.p)))].sort(), chepDu: R.chepDu, chiBanToanBo: R.chiBanToanBo,
    counts: R.counts, docs: R.docs.length, reads: R.reads + 2, encrypted: !!key, encryption: key ? 'AES-256-GCM, khóa dẫn xuất scrypt từ SAO_LUU_KHOA (không lưu khóa)' : 'không',
    parts: parts.map(p => ({ name: p.name, docs: p.docs, sha256: sha256(p.buf) })), sha256: Object.fromEntries(Object.entries(files).map(([n, b]) => [n, sha256(b)])), complete: true };
  return { id, M, files };
}
async function readAll(db) { const R = await dump(db, { kind: 'full' }), m = new Map(); for (const d of R.docs) m.set(d.p, d.d); return { map: m, reads: R.reads }; }
/** Khôi phục. mode 'A' (vào CSDL TRỐNG, đúng thời điểm) | 'B' (bổ sung vào CSDL đang chạy). write=false → CHẠY THỬ (mặc định).
 *  Trả báo cáo { mode, moc, chuoi, keHoach, xungDot, daGhi, doiSoat, exit }. exit: 0 đạt · 3 chuỗi / CSDL không hợp lệ · 5 còn xung đột · 6 đối soát sai. */
export async function restoreRun(db, { sets, mode = 'A', approval = {}, write = false, T, stopAfter = Infinity, batchSize = 400 } = {}) {
  const B = buildState(sets), rep = { mode, moc: nsIso(B.P), chuoi: sets.map(s => s.id), ghiChu: B.notes, exit: 0 };
  let ghi, conflicts, before = null;
  if (mode === 'A') {
    const pl = planEmpty(B); ghi = pl.ghi; conflicts = pl.xungDot; rep.keHoach = { ghi: ghi.length, khongCoTaiMoc: pl.khongCo };
    const cur = await readAll(db); rep.docTruoc = cur.reads;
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
  if (mode === 'A') { const after = await readAll(db), exp = new Map(ghi.map(x => [x.path, x.data])); rep.doiSoat = diffState(exp, after.map); }
  else { const exp = new Map(), act = new Map(), keys = [...before.keys()];
    for (const p of keys) { const s = await db.doc(p).get(); if (s.exists) act.set(p, enc(s.data())); const w = ghi.find(x => x.path === p); const b0 = before.get(p);
      if (w) exp.set(p, w.data); else if (b0) exp.set(p, b0.d); }
    rep.doiSoat = diffState(exp, act); }
  if (rep.doiSoat.length) { rep.exit = 6; rep.loi = `ĐỐI SOÁT SAI ${rep.doiSoat.length} tài liệu`; }
  return rep;
}
