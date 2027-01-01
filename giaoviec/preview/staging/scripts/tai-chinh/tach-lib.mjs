// THƯ VIỆN (không có CLI – CLI ở tach-tai-chinh.mjs; tách riêng để doi-chieu-gia-tri.mjs dùng được mà không vòng import).
// P0 GĐ 2.3.5.1 → SỬA GĐ 2.3.5.2 – TÁCH TRƯỜNG TÀI CHÍNH KHỎI TÀI LIỆU CHUNG, HỢP NHẤT KHÔNG GHI ĐÈ.
// Lỗi 2.3.5.1 (QA tái hiện trên Emulator, mixed.mjs): đích project_findocs/{id} đã có hồ sơ → set(merge) ghi đè TOÀN BỘ mảng docs bằng phần vừa chuyển → mất liên kết,
// doiSoat vẫn "sach" vì chỉ kiểm giá trị đã chuyển + trường nhạy cảm còn lại. 2.3.5.2:
//   • Mỗi tài liệu chung là MỘT ĐƠN VỊ NGUYÊN TỬ: đọc nguồn + MỌI tài liệu đích ngay lúc áp dụng → hợp nhất theo định danh ổn định → MỘT lô ghi có tiền điều kiện
//     (update { lastUpdateTime } / create). Ai đó sửa nguồn hoặc đích giữa đọc và ghi → FAILED_PRECONDITION / ALREADY_EXISTS → đọc lại, hợp nhất lại (tối đa 3 lần).
//   • Hồ sơ (docs[]) khóa ổn định: File ID (`id`); không có ID → băm (folder, name, size, mime, at, by, url) – KHÔNG dùng tên tệp làm căn cứ duy nhất.
//     Cùng khóa + nội dung giống hệt → không ghi trùng. Cùng khóa + khác nội dung → XUNG ĐỘT: không ghi đơn vị đó, dừng (mã 10) chờ quyết định có người duyệt.
//   • Giá trị legacy.* đã có ở đích: bằng nhau → bỏ qua; khác → XUNG ĐỘT.
//   • Nguồn gốc lưu riêng trong _nguonGoc (không sửa nội dung hồ sơ); quyết định xung đột lưu bản bị thay trong _xungDot (không mất phiên bản nào).
//   • Nhật ký chuyển đổi (mã hóa) ghi trạng thái TRƯỚC của nguồn + đích cho từng đơn vị → đối soát độc lập kể cả khi bị ngắt và chạy lại ở tiến trình khác.
//   • Đối soát độc lập (doiSoat) so từng hồ sơ theo khóa, từng trường lồng / mảng, số lượng, liên kết, tài liệu đích có trước, không còn rò rỉ → FAIL kèm đường dẫn.
// Danh sách trường: perm-model.js FIN_PUBLIC_KEYS / FIN_NESTED_KEYS / FIN_DOC_FOLDERS (cùng nguồn Rules).
//   node tai-chinh/tach-tai-chinh.mjs quet  --project <id>                                   (chỉ đọc – mã 0 SẠCH / 9 CHƯA SẠCH)
//   node tai-chinh/tach-tai-chinh.mjs tach  --project demo-…|staging-… [--ghi] --bao-cao <tệp.enc> --nhat-ky <tệp.enc> [--giai-quyet <tệp.json>] [--bien-ban <tệp.json>]
// Mã thoát: 0 sạch + đối soát đạt · 9 còn rò rỉ · 10 xung đột chờ quyết định · 11 đối soát FAIL · 2 từ chối / thiếu tham số.
import { FIN_PUBLIC_KEYS, FIN_NESTED_KEYS, FIN_DOC_FOLDERS, finLeaks, finPublicGroup } from '../../../security/model/perm-model.js';
import { createCipheriv, createDecipheriv, randomBytes, scryptSync, createHash, createHmac } from 'node:crypto';
import { writeFileSync, mkdirSync, readFileSync, existsSync, appendFileSync } from 'node:fs'; import { dirname, resolve } from 'node:path';
export const CHO_PHEP_GHI = /^(demo-[a-z0-9-]+|arcotek-giaoviec-staging|staging-[a-z0-9-]+)$/;
export const PHIEN_BAN = '2.3.5.2';
const NOI = {
  projects: k => ['contracts'].includes(k) ? { col: 'project_fin', truong: 'contracts' }
    : ['contract', 'contractValue', 'contractTotal', 'preTax', 'vat', 'pays', 'paid', 'debt', 'revenue', 'value', 'price'].includes(k) ? { col: 'project_fin', truong: k }
    : ['budget', 'estCost', 'estimate'].includes(k) ? { col: 'project_budget', truong: k }
    : ['costs', 'cost'].includes(k) ? { col: 'project_costs_legacy', truong: k } : null,
  items: k => ({ col: 'item_costs', truong: k }), catalog: () => null, stock_moves: k => ({ col: 'stock_move_costs', truong: k }),
  po_over: () => null, po_track_lines: () => null, tasks: () => null, templates: () => null, users: () => null };
export const DICH_RIENG = ['project_fin', 'project_budget', 'project_costs', 'project_findocs', 'item_costs', 'stock_move_costs'];
const own = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);
// ---------- so sánh nội dung chuẩn (khóa sắp xếp, Timestamp → {s,n}) ----------
export function chuan(v) { if (v == null) return null; if (typeof v !== 'object') return v;
  if (typeof v.toMillis === 'function' && own(v, '_seconds')) return { __ts: [v._seconds, v._nanoseconds] };
  if (typeof v.toMillis === 'function' && typeof v.seconds === 'number') return { __ts: [v.seconds, v.nanoseconds] };
  if (Array.isArray(v)) return v.map(chuan); const o = {}; for (const k of Object.keys(v).sort()) o[k] = chuan(v[k]); return o; }
export const bang = (a, b) => JSON.stringify(chuan(a)) === JSON.stringify(chuan(b));
export const sha = v => createHash('sha256').update(JSON.stringify(chuan(v ?? null))).digest('hex');
const sha16 = v => sha(v).slice(0, 16);
/** Khóa ổn định của một hồ sơ: File ID; không có → băm các trường định danh (KHÔNG chỉ tên). */
export const khoaHoSo = e => e && e.id ? 'id:' + e.id : 'k:' + sha16({ folder: e && e.folder, name: e && e.name, size: e && e.size, mime: e && e.mime, at: e && e.at, by: e && e.by, url: e && e.url });
const laHoSoTC = e => e && FIN_DOC_FOLDERS.includes(e.folder);
// ---------- quét ----------
export function quetMap(M) { const out = []; for (const [p, v] of M) { const d = v && v.d !== undefined && v.u !== undefined ? v.d : v, l = finLeaks(p, d); if (l.length) out.push({ path: p, truong: l }); } return out; }
export async function quetDb(db) { const M = new Map(); let doc = 0;
  for (const c of Object.keys(FIN_PUBLIC_KEYS).filter(c => c !== 'po_track_lines')) { const s = await db.collection(c).get(); doc += Math.max(1, s.size); s.docs.forEach(x => M.set(c + '/' + x.id, x.data())); }
  const l = await db.collectionGroup('lines').get(); doc += Math.max(1, l.size); l.docs.forEach(x => { if (finPublicGroup(x.ref.path) === 'po_track_lines') M.set(x.ref.path, x.data()); });
  return { roRi: quetMap(M), docs: M, luot: doc }; }
// ---------- kế hoạch cho MỘT tài liệu chung (thuần, không đọc) ----------
/** Trả { nguon, xoa[], dat{}, dich: Map(path → {legacy{}, docs[], kind?}), chuyen[], bo[] } hoặc null nếu không rò rỉ. */
export function keHoachDonVi(p, d) { const g = finPublicGroup(p); if (!g || !d) return null; if (!finLeaks(p, d).length) return null;
  const id = p.split('/')[1], xoa = [], dat = {}, dich = new Map(), chuyen = [], bo = [];
  const dd = dp => { if (!dich.has(dp)) dich.set(dp, { legacy: {}, docs: [] }); return dich.get(dp); };
  for (const k of FIN_PUBLIC_KEYS[g]) { if (!own(d, k) || (g === 'tasks' && d.kind === 'form')) continue;
    const n = NOI[g](k); if (n) { const dp = n.col === 'project_costs_legacy' ? `project_costs/${id}/entries/legacy_tach` : `${n.col}/${id}`; const x = dd(dp); if (n.col === 'project_costs_legacy') x.kind = 'legacy';
      x.legacy[n.truong] = d[k]; chuyen.push({ tu: p + '#' + k, den: dp + '#legacy.' + n.truong, giaTri: d[k], sha: sha(d[k]) }); }
    else bo.push({ path: p, truong: k, giaTri: d[k], sha: sha(d[k]) });
    xoa.push(k); }
  for (const [nk, keys] of Object.entries(FIN_NESTED_KEYS)) { const [col, f] = nk.split('.'); if (col !== g || !Array.isArray(d[f])) continue;
    if (d[f].some(x => x && keys.some(k => k in x))) { const v = d[f].map(x => Object.fromEntries(keys.filter(k => x && k in x).map(k => [k, x[k]])));
      if (g === 'stock_moves') { dd(`stock_move_costs/${id}`).legacy.dong = v; chuyen.push({ tu: p + '#' + f + '[]', den: `stock_move_costs/${id}#legacy.dong`, giaTri: v, sha: sha(v) }); }
      else bo.push({ path: p, truong: f + '[].gia', giaTri: v, sha: sha(v) });
      dat[f] = d[f].map(x => x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([k]) => !keys.includes(k))) : x); } }
  if (g === 'catalog') { for (const [k, v] of Object.entries(d)) if (v && typeof v === 'object' && !Array.isArray(v) && k !== 'items' && FIN_PUBLIC_KEYS.catalog.some(f => f in v)) { const gv = Object.fromEntries(FIN_PUBLIC_KEYS.catalog.filter(f => f in v).map(f => [f, v[f]])); bo.push({ path: p, truong: k + '.gia', giaTri: gv, sha: sha(gv) }); dat[k] = Object.fromEntries(Object.entries(v).filter(([f]) => !FIN_PUBLIC_KEYS.catalog.includes(f))); }
    if (d.items && typeof d.items === 'object' && !Array.isArray(d.items)) { const ck = FIN_NESTED_KEYS['catalog.items'] || FIN_PUBLIC_KEYS.catalog;
      if (Object.values(d.items).some(v => v && ck.some(k => k in v))) { for (const [m, v] of Object.entries(d.items)) if (v && ck.some(k => k in v)) { const gv = Object.fromEntries(ck.filter(k => k in v).map(k => [k, v[k]])); bo.push({ path: p, truong: `items.${m}.gia`, giaTri: gv, sha: sha(gv) }); }
        dat.items = Object.fromEntries(Object.entries(d.items).map(([m, v]) => [m, v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !ck.includes(k))) : v])); } } }
  if (g === 'projects' && Array.isArray(d.docs) && d.docs.some(laHoSoTC)) { const fin = d.docs.filter(laHoSoTC); dd(`project_findocs/${id}`).docs.push(...fin);
    for (const e of fin) chuyen.push({ tu: p + '#docs[' + khoaHoSo(e) + ']', den: `project_findocs/${id}#docs[${khoaHoSo(e)}]`, giaTri: e, sha: sha(e) });
    dat.docs = d.docs.filter(x => !laHoSoTC(x)); }
  return { nguon: p, xoa, dat, dich, chuyen, bo }; }
/** Kế hoạch toàn bộ (để xem trước / tương thích). D: Map tài liệu đích ĐÃ ĐỌC (mặc định = M); xung đột dự kiến tính trên D nhưng LÚC ÁP DỤNG luôn đọc lại. */
export function keHoach(M, D = M) { const donVi = [], chuyen = [], boKhoiDich = [], xungDot = [], dich = new Map(), ops = [];
  for (const [p, d] of M) { const u = keHoachDonVi(p, d); if (!u) continue; donVi.push(u); chuyen.push(...u.chuyen); boKhoiDich.push(...u.bo); ops.push({ path: p, xoa: u.xoa, dat: u.dat });
    for (const [dp, them] of u.dich) { const h = hopNhat(D && D.has(dp) ? D.get(dp) : undefined, them, dp, p, {}); xungDot.push(...h.xungDot); dich.set(dp, h.moi); } }
  return { donVi, chuyen, boKhoiDich, xungDot, dich, ops, phienBan: PHIEN_BAN }; }
// ---------- hợp nhất KHÔNG ghi đè ----------
/** cu: dữ liệu đích hiện có (undefined = chưa có). them: { legacy{}, docs[], kind? }. giaiQuyet: { '<dp>#<khoa>': { chon: 'dich'|'nguon', boi, duyet, lyDo } }.
 *  Trả { moi (toàn bộ tài liệu sau hợp nhất), thayDoi (trường cấp 1 cần ghi), xungDot[], trung[], themMoi[] }. Không bao giờ bỏ phần tử đã có. */
export function hopNhat(cu, them, dp, tuNguon, giaiQuyet = {}, luc = null) { const moi = structuredClone(cu || {}), xungDot = [], trung = [], themMoi = [], thayDoi = new Set();
  const ng = { ...(moi._nguonGoc || {}) }, xd = [...(moi._xungDot || [])], ghiNguon = (k, tu) => { ng[k.replace(/[.~*/[\]]/g, '_')] = { tu, phienBan: PHIEN_BAN, ...(luc ? { luc } : {}) }; thayDoi.add('_nguonGoc'); };
  if (them.kind && !own(moi, 'kind')) { moi.kind = them.kind; thayDoi.add('kind'); }
  for (const [k, v] of Object.entries(them.legacy || {})) { const khoa = 'legacy.' + k, cur = moi.legacy && own(moi.legacy, k) ? moi.legacy[k] : undefined, q = giaiQuyet[dp + '#' + khoa];
    if (cur === undefined) { moi.legacy = { ...(moi.legacy || {}), [k]: v }; thayDoi.add('legacy'); themMoi.push(khoa); ghiNguon(khoa, tuNguon + '#' + k); }
    else if (bang(cur, v)) trung.push(khoa);
    else if (q && q.chon === 'dich') { xd.push({ khoa, giuLai: 'dich', banBiBo: v, tu: tuNguon, ...meta(q) }); thayDoi.add('_xungDot'); }
    else if (q && q.chon === 'nguon') { xd.push({ khoa, giuLai: 'nguon', banBiBo: cur, tu: tuNguon, ...meta(q) }); moi.legacy = { ...moi.legacy, [k]: v }; thayDoi.add('legacy'); thayDoi.add('_xungDot'); ghiNguon(khoa, tuNguon + '#' + k); }
    else xungDot.push({ dich: dp, khoa, giaTriDich: cur, giaTriNguon: v, tu: tuNguon }); }
  if ((them.docs || []).length) { const cur = Array.isArray(moi.docs) ? [...moi.docs] : [], chiSo = new Map();
    cur.forEach((e, i) => { const k = khoaHoSo(e); if (chiSo.has(k)) xungDot.push({ dich: dp, khoa: 'docs[' + k + ']', loai: 'trung-khoa-o-dich', tu: tuNguon }); else chiSo.set(k, i); });
    const daThem = new Map();
    for (const e of them.docs) { const k = khoaHoSo(e), q = giaiQuyet[dp + '#docs[' + k + ']'];
      if (daThem.has(k)) { if (!bang(daThem.get(k), e)) xungDot.push({ dich: dp, khoa: 'docs[' + k + ']', loai: 'trung-khoa-o-nguon', giaTriNguon: e, tu: tuNguon }); continue; }
      daThem.set(k, e);
      if (!chiSo.has(k)) { cur.push(e); chiSo.set(k, cur.length - 1); themMoi.push('docs[' + k + ']'); thayDoi.add('docs'); ghiNguon('docs[' + k + ']', tuNguon + '#docs'); }
      else if (bang(cur[chiSo.get(k)], e)) trung.push('docs[' + k + ']');
      else if (q && q.chon === 'dich') { xd.push({ khoa: 'docs[' + k + ']', giuLai: 'dich', banBiBo: e, tu: tuNguon, ...meta(q) }); thayDoi.add('_xungDot'); }
      else if (q && q.chon === 'nguon') { xd.push({ khoa: 'docs[' + k + ']', giuLai: 'nguon', banBiBo: cur[chiSo.get(k)], tu: tuNguon, ...meta(q) }); cur[chiSo.get(k)] = e; thayDoi.add('docs'); thayDoi.add('_xungDot'); ghiNguon('docs[' + k + ']', tuNguon + '#docs'); }
      else xungDot.push({ dich: dp, khoa: 'docs[' + k + ']', giaTriDich: cur[chiSo.get(k)], giaTriNguon: e, tu: tuNguon }); }
    moi.docs = cur; }
  if (thayDoi.has('_nguonGoc')) moi._nguonGoc = ng; if (thayDoi.has('_xungDot')) moi._xungDot = xd;
  return { moi, thayDoi: [...thayDoi], xungDot, trung, themMoi }; }
const meta = q => ({ boi: q.boi || null, duyet: q.duyet || null, lyDo: q.lyDo || null });
// ---------- nhật ký chuyển đổi (trạng thái TRƯỚC) ----------
/** Nhật ký trong bộ nhớ (bộ thử) hoặc tệp mã hóa từng dòng (CLI). ban ghi: { loai:'truoc'|'xong'|'xung-dot', nguon, ... } */
export function nhatKyBoNho() { const a = []; return { ghi: r => a.push(structuredClone(r)), doc: () => a.map(x => structuredClone(x)) }; }
export function nhatKyTep(tep, matKhau) { const k = scryptSync(matKhau, 'arcotek-nhat-ky-tach-' + PHIEN_BAN, 32);
  return { ghi: r => { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', k, iv), b = Buffer.concat([c.update(JSON.stringify(r)), c.final()]); mkdirSync(dirname(tep), { recursive: true }); appendFileSync(tep, Buffer.concat([iv, c.getAuthTag(), b]).toString('base64') + '\n'); },
    doc: () => !existsSync(tep) ? [] : readFileSync(tep, 'utf8').split('\n').filter(Boolean).map(l => { const x = Buffer.from(l, 'base64'), d = createDecipheriv('aes-256-gcm', k, x.subarray(0, 12)); d.setAuthTag(x.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(x.subarray(28)), d.final()]).toString()); }) }; }
// ---------- áp dụng (Admin SDK / Firestore giả lập) ----------
const dataOf = s => s && s.exists ? s.data() : undefined;
/** K từ keHoach (chỉ dùng danh sách đơn vị nguồn – nội dung LUÔN đọc lại). Tùy chọn: giaiQuyet, nhatKy, dungSau (số đơn vị rồi ném lỗi – giả lập ngắt), thuLai (mặc định 3).
 *  Trả { ghi, xong[], boQua[], xungDot[], thuLai, loi[] }. Không ghi đơn vị có xung đột. */
export async function apDungDb(db, K, { duAn, FieldValue, giaiQuyet = {}, nhatKy = null, dungSau = null, thuLai = 3 } = {}) {
  if (!CHO_PHEP_GHI.test(duAn || '')) throw Object.assign(Error('TỪ CHỐI: chỉ chuyển đổi trên project demo-* / staging-* (đích cô lập), không phải ' + duAn), { code: 'GHI_DE' });
  const kq = { ghi: 0, xong: [], boQua: [], xungDot: [], thuLai: 0, loi: [] }; K.dichTruoc = K.dichTruoc || {}; K.nguonTruoc = K.nguonTruoc || {};
  const nguonDs = (K.donVi || K.ops).map(u => u.nguon || u.path);
  for (const p of nguonDs) { let lan = 0;
    for (;;) { lan++;
      const sN = await db.doc(p).get(), dN = dataOf(sN), u = keHoachDonVi(p, dN);
      if (!u) { kq.boQua.push(p); break; }                                             // đã sạch (đã chuyển ở lần chạy trước / người khác đã sửa)
      const dich = [...u.dich.keys()], snaps = await Promise.all(dich.map(dp => db.doc(dp).get())), truoc = {}; dich.forEach((dp, i) => { truoc[dp] = dataOf(snaps[i]) ?? null; });
      const luc = new Date().toISOString(), hs = dich.map((dp, i) => ({ dp, s: snaps[i], h: hopNhat(dataOf(snaps[i]), u.dich.get(dp), dp, p, giaiQuyet, luc) })), xd = hs.flatMap(x => x.h.xungDot);
      if (xd.length) { kq.xungDot.push(...xd); if (nhatKy) nhatKy.ghi({ loai: 'xung-dot', nguon: p, xungDot: xd, luc }); break; }
      if (nhatKy) nhatKy.ghi({ loai: 'truoc', nguon: p, nguonTruoc: dN, dichTruoc: truoc, chuyen: u.chuyen, bo: u.bo, giaiQuyet: Object.fromEntries(Object.entries(giaiQuyet).filter(([k]) => dich.some(dp => k.startsWith(dp + '#')))), luc });
      const b = db.batch(); let n = 0;
      for (const { dp, s, h } of hs) { if (!h.thayDoi.length) continue; const ghi = { ...Object.fromEntries(h.thayDoi.map(f => [f, h.moi[f]])), _u: FieldValue.serverTimestamp() };
        if (s.exists) b.update(db.doc(dp), ghi, { lastUpdateTime: s.updateTime }); else b.create(db.doc(dp), ghi); n++; }
      b.update(db.doc(p), { ...Object.fromEntries(u.xoa.map(k => [k, FieldValue.delete()])), ...u.dat, _u: FieldValue.serverTimestamp() }, { lastUpdateTime: sN.updateTime }); n++;
      try { await b.commit(); } catch (e) { const c = e.code; if ((c === 9 || c === 6 || c === 'failed-precondition' || c === 'already-exists' || /FAILED_PRECONDITION|ALREADY_EXISTS/.test(e.message)) && lan < thuLai) { kq.thuLai++; continue; }
        kq.loi.push({ nguon: p, loi: e.message.slice(0, 200), ma: c }); if (nhatKy) nhatKy.ghi({ loai: 'loi', nguon: p, loi: e.message.slice(0, 200), luc }); throw Object.assign(e, { ketQua: kq }); }
      kq.ghi += n; kq.xong.push(p); K.dichTruoc[p] = truoc; K.nguonTruoc[p] = dN; if (nhatKy) nhatKy.ghi({ loai: 'xong', nguon: p, luc: new Date().toISOString() });
      if (dungSau != null && kq.xong.length >= dungSau) throw Object.assign(Error('DỪNG GIẢ LẬP sau ' + dungSau + ' đơn vị'), { code: 'DUNG_GIA_LAP', ketQua: kq });
      break; } }
  return kq; }
/** Áp dụng trên Map (mô phỏng cũ) – trả Map mới, KHÔNG sửa Map gốc. Dùng cùng hopNhat. */
export function apDungMap(M, K, giaiQuyet = {}) { const N = new Map([...M].map(([p, d]) => [p, structuredClone(d)]));
  for (const u of K.donVi) { const d = N.get(u.nguon), uu = keHoachDonVi(u.nguon, d); if (!uu) continue; const hs = [...uu.dich].map(([dp, t]) => [dp, hopNhat(N.get(dp), t, dp, u.nguon, giaiQuyet)]);
    if (hs.some(([, h]) => h.xungDot.length)) continue; for (const [dp, h] of hs) if (h.thayDoi.length) N.set(dp, h.moi);
    const x = N.get(u.nguon); for (const k of uu.xoa) delete x[k]; Object.assign(x, uu.dat); }
  return N; }
// ---------- ĐỐI SOÁT ĐỘC LẬP ----------
/** Giá trị kỳ vọng của một trường CHUNG sau khi bỏ tiền (tự tính từ danh sách trường – không dùng kế hoạch). */
function boTien(g, k, v) { const nk = FIN_NESTED_KEYS[g + '.' + k]; if (Array.isArray(v) && nk) return v.map(x => x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([f]) => !nk.includes(f))) : x);
  if (g === 'catalog' && k === 'items' && v && typeof v === 'object' && !Array.isArray(v)) { const ck = FIN_NESTED_KEYS['catalog.items'] || FIN_PUBLIC_KEYS.catalog; return Object.fromEntries(Object.entries(v).map(([m, x]) => [m, x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([f]) => !ck.includes(f))) : x])); }
  if (g === 'catalog' && v && typeof v === 'object' && !Array.isArray(v) && FIN_PUBLIC_KEYS.catalog.some(f => f in v)) return Object.fromEntries(Object.entries(v).filter(([f]) => !FIN_PUBLIC_KEYS.catalog.includes(f)));
  return v; }
const BO_QUA_SO = new Set(['_u', 'legacy', 'docs', '_nguonGoc', '_xungDot', 'kind']);
/** truocTong: Map trạng thái TRƯỚC (nguồn + đích) từ nhật ký hoặc kiểm kê; sau: Map trạng thái SAU (đọc lại độc lập); nhat: bản ghi nhật ký (hoặc K.nguonTruoc/dichTruoc).
 *  Trả { loi: [{ path, loai, chiTiet }], canhBao[], conRoRi, xungDotCho, sach, thongKe }. */
export function doiSoatDocLap({ nhat, sau, giaiQuyet = {} }) { const loi = [], add = (path, loai, chiTiet = '') => loi.push({ path, loai, chiTiet }), tk = { donVi: 0, hoSoTruoc: 0, hoSoChuyen: 0, hoSoSau: 0, giaTriChuyen: 0 };
  const xongSet = new Set(nhat.filter(r => r.loai === 'xong').map(r => r.nguon)), truocTheoNguon = new Map(); for (const r of nhat) if (r.loai === 'truoc') truocTheoNguon.set(r.nguon, r);   // bản 'truoc' cuối cùng (lần thử thành công)
  const xungDotCho = nhat.filter(r => r.loai === 'xung-dot' && !xongSet.has(r.nguon)).reduce((a, r) => a + r.xungDot.length, 0);
  for (const p of xongSet) { const r = truocTheoNguon.get(p); if (!r) { add(p, 'thieu-nhat-ky', 'đơn vị đã ghi nhưng không có trạng thái trước'); continue; } tk.donVi++;
    const gq = { ...(r.giaiQuyet || {}), ...giaiQuyet }, nS = sau.get(p), nT = r.nguonTruoc || {};
    if (!nS) { add(p, 'mat-tai-lieu-chung'); continue; }
    if (finLeaks(p, nS).length) add(p, 'con-ro-ri', finLeaks(p, nS).join(','));
    const g = finPublicGroup(p);
    for (const k of Object.keys(nT)) { if (k === '_u' || FIN_PUBLIC_KEYS[g].includes(k) || (k === 'docs' && g === 'projects')) continue;   // docs[] kiểm riêng theo từng hồ sơ bên dưới
      const kv = boTien(g, k, nT[k]); if (!own(nS, k)) add(p + '#' + k, 'mat-truong-chung'); else if (!bang(kv, nS[k])) add(p + '#' + k, Array.isArray(nT[k]) ? 'sai-mang-long' : 'sai-truong-chung'); }
    for (const k of Object.keys(nS)) if (!own(nT, k) && k !== '_u') add(p + '#' + k, 'truong-la-o-nguon-sau');
    if (Array.isArray(nT.docs)) { const thuong = nT.docs.filter(e => !laHoSoTC(e)), sm = new Map((nS.docs || []).map(e => [khoaHoSo(e), e]));
      for (const e of thuong) { const x = sm.get(khoaHoSo(e)); if (!x) add(p + '#docs[' + khoaHoSo(e) + ']', 'mat-lien-ket-ho-so-thuong'); else if (!bang(x, e)) add(p + '#docs[' + khoaHoSo(e) + ']', 'sai-ho-so-thuong'); }
      if ((nS.docs || []).length !== thuong.length) add(p + '#docs', 'sai-so-luong-ho-so-thuong', `${(nS.docs || []).length} ≠ ${thuong.length}`);
      if ((nS.docs || []).some(laHoSoTC)) add(p + '#docs', 'ho-so-tai-chinh-con-o-vung-chung'); }
    const u = keHoachDonVi(p, nT); if (!u) { add(p, 'nhat-ky-khong-khop', 'trạng thái trước không có rò rỉ'); continue; }
    for (const [dp, them] of u.dich) { const dT = r.dichTruoc ? r.dichTruoc[dp] : undefined, dS = sau.get(dp);
      if (dS === undefined) { add(dp, 'thieu-tai-lieu-dich'); continue; }
      for (const k of Object.keys(dT || {})) { if (BO_QUA_SO.has(k)) continue; if (!own(dS, k)) add(dp + '#' + k, 'mat-truong-dich-co-truoc'); else if (!bang(dT[k], dS[k])) add(dp + '#' + k, 'sai-truong-dich-co-truoc'); }
      const xdGhi = (dS._xungDot || []), daGQ = khoa => xdGhi.find(x => x.khoa === khoa);
      for (const [k, v] of Object.entries((dT && dT.legacy) || {})) { const q = daGQ('legacy.' + k); const sv = dS.legacy && dS.legacy[k];
        if (q && q.giuLai === 'nguon') { if (!bang(q.banBiBo, v)) add(dp + '#legacy.' + k, 'mat-gia-tri-dich-co-truoc', 'bản bị thay không được lưu'); }
        else if (!bang(sv, v)) add(dp + '#legacy.' + k, 'mat-gia-tri-dich-co-truoc'); }
      for (const [k, v] of Object.entries(them.legacy || {})) { tk.giaTriChuyen++; const sv = dS.legacy && own(dS.legacy, k) ? dS.legacy[k] : undefined, q = daGQ('legacy.' + k);
        if (sv === undefined) add(dp + '#legacy.' + k, 'thieu-gia-tri-chuyen'); else if (!bang(sv, v)) { if (!(q && q.giuLai === 'dich' && bang(q.banBiBo, v))) add(dp + '#legacy.' + k, 'sai-gia-tri-chuyen', `${sha16(sv)} ≠ ${sha16(v)}`); } }
      if ((them.docs || []).length || (dT && Array.isArray(dT.docs))) { const before = (dT && dT.docs) || [], sm = new Map(); const sauDocs = dS.docs || [];
        for (const e of sauDocs) { const k = khoaHoSo(e); if (sm.has(k)) add(dp + '#docs[' + k + ']', 'ho-so-trung-lap'); sm.set(k, e); }
        tk.hoSoTruoc += before.length; tk.hoSoChuyen += (them.docs || []).length; tk.hoSoSau += sauDocs.length;
        const can = new Map(); for (const e of before) can.set(khoaHoSo(e), e); for (const e of them.docs || []) if (!can.has(khoaHoSo(e))) can.set(khoaHoSo(e), e);
        for (const e of before) { const k = khoaHoSo(e), x = sm.get(k), q = daGQ('docs[' + k + ']');
          if (!x) add(dp + '#docs[' + k + ']', 'mat-lien-ket-ho-so-co-truoc', e.name || ''); else if (!bang(x, e) && !(q && q.giuLai === 'nguon' && bang(q.banBiBo, e))) add(dp + '#docs[' + k + ']', 'sai-ho-so-co-truoc', e.name || ''); }
        for (const e of them.docs || []) { const k = khoaHoSo(e), x = sm.get(k), q = daGQ('docs[' + k + ']');
          if (!x) add(dp + '#docs[' + k + ']', 'thieu-ho-so-chuyen', e.name || ''); else if (!bang(x, e) && !(q && q.giuLai === 'dich' && bang(q.banBiBo, e))) add(dp + '#docs[' + k + ']', 'sai-ho-so-chuyen', e.name || ''); }
        if (sauDocs.length !== can.size) add(dp + '#docs', 'sai-so-luong-ho-so', `sau ${sauDocs.length} ≠ kỳ vọng ${can.size} (trước ${before.length} ∪ chuyển ${(them.docs || []).length})`);
        for (const k of sm.keys()) if (!can.has(k)) add(dp + '#docs[' + k + ']', 'ho-so-la-o-dich'); } } }
  const conRoRi = quetMap(new Map([...sau].filter(([p]) => finPublicGroup(p)))).length;
  return { loi, conRoRi, xungDotCho, sach: !loi.length && !conRoRi && !xungDotCho, thongKe: tk }; }
/** Tương thích 2.3.5.1: doiSoat(truoc, sau, K) – dùng trạng thái trước mà apDungDb/apDungMap ghi trong K (hoặc suy từ truoc). */
export function doiSoat(truoc, sau, K) { const nhat = [];
  for (const u of K.donVi || []) { const p = u.nguon, nT = (K.nguonTruoc && K.nguonTruoc[p]) || truoc.get(p); if (!nT || !keHoachDonVi(p, nT)) continue;
    const dT = (K.dichTruoc && K.dichTruoc[p]) || Object.fromEntries([...keHoachDonVi(p, nT).dich.keys()].map(dp => [dp, truoc.has(dp) ? truoc.get(dp) : null]));
    if (K.dichTruoc && !K.dichTruoc[p] && !truoc.size) continue;
    nhat.push({ loai: 'truoc', nguon: p, nguonTruoc: nT, dichTruoc: dT }); if (!sau.has(p) || !keHoachDonVi(p, sau.get(p))) nhat.push({ loai: 'xong', nguon: p }); }
  const r = doiSoatDocLap({ nhat, sau }); for (const p of truoc.keys()) if (!sau.has(p) && finPublicGroup(p)) r.loi.push({ path: p, loai: 'mat-tai-lieu' });
  for (const x of K.xungDot || []) if (!r.loi.some(l => l.path.startsWith(x.dich))) { /* xung đột dự kiến – chỉ cảnh báo, áp dụng thực tế đọc lại */ }
  r.sach = !r.loi.length && !r.conRoRi && !r.xungDotCho; r.loi = r.loi.map(l => typeof l === 'string' ? l : `${l.loai}: ${l.path}${l.chiTiet ? ' (' + l.chiTiet + ')' : ''}`); return r; }
/** Đọc lại độc lập mọi đường dẫn liên quan (nguồn + đích) từ Firestore. */
export async function docLai(db, nhat) { const paths = new Set(); for (const r of nhat) if (r.loai === 'truoc') { paths.add(r.nguon); for (const dp of Object.keys(r.dichTruoc || {})) paths.add(dp); }
  const sau = new Map(); for (const p of paths) { const s = await db.doc(p).get(); if (s.exists) sau.set(p, s.data()); }
  const q = await quetDb(db); for (const [p, d] of q.docs) if (!sau.has(p)) sau.set(p, d); return sau; }
// ---------- báo cáo mã hóa + biên bản ----------
export function luuBaoCao(tep, o, matKhau) { const salt = randomBytes(16), iv = randomBytes(12), k = scryptSync(matKhau, salt, 32), c = createCipheriv('aes-256-gcm', k, iv), b = Buffer.concat([c.update(JSON.stringify(o)), c.final()]);
  mkdirSync(dirname(tep), { recursive: true }); writeFileSync(tep, Buffer.concat([Buffer.from('ARCFIN01'), salt, iv, c.getAuthTag(), b])); return tep; }
export function docBaoCao(tep, matKhau) { const x = readFileSync(tep); if (x.subarray(0, 8).toString() !== 'ARCFIN01') throw Error('Không phải báo cáo tài chính ARCFIN01: ' + tep);
  const salt = x.subarray(8, 24), iv = x.subarray(24, 36), tag = x.subarray(36, 52), k = scryptSync(matKhau, salt, 32), d = createDecipheriv('aes-256-gcm', k, iv); d.setAuthTag(tag);
  try { return JSON.parse(Buffer.concat([d.update(x.subarray(52)), d.final()]).toString()); } catch { throw Object.assign(Error('Sai khóa hoặc báo cáo bị sửa (AES-GCM xác thực thất bại)'), { code: 'SAI_KHOA' }); } }
/** Biên bản chuyển đổi (HMAC bằng khóa báo cáo, KHÔNG chứa khóa / giá trị): dấu vết nội dung từng tài liệu đích + số xung đột / giá trị chờ. auth-cli kiểm trước khi khôi phục tài khoản. */
export function taoBienBan({ project, sau, nhat, ds, choXuLy, matKhau }) { const dich = [...new Set(nhat.filter(r => r.loai === 'truoc').flatMap(r => Object.keys(r.dichTruoc || {})))].sort();
  const bb = { loai: 'ARCOTEK-BIEN-BAN-TACH-TAI-CHINH', phienBan: PHIEN_BAN, project, luc: new Date().toISOString(), doiSoat: { sach: ds.sach, loi: ds.loi.length, conRoRi: ds.conRoRi, xungDotCho: ds.xungDotCho },
    giaTriChoXuLy: choXuLy, dauVet: Object.fromEntries(dich.map(p => [p, sha(stripU(sau.get(p)))])) };
  bb.hmac = createHmac('sha256', scryptSync(matKhau, 'arcotek-bien-ban', 32)).update(JSON.stringify({ ...bb, hmac: undefined })).digest('hex'); return bb; }
export const stripU = d => d ? Object.fromEntries(Object.entries(d).filter(([k]) => k !== '_u')) : d;
export function kiemBienBan(bb, matKhau) { const h = createHmac('sha256', scryptSync(matKhau, 'arcotek-bien-ban', 32)).update(JSON.stringify({ ...bb, hmac: undefined })).digest('hex'); return h === bb.hmac; }
/** Kiểm biên bản trước khi mở lại / khôi phục tài khoản: HMAC đúng, đối soát sạch, 0 xung đột, 0 giá trị chờ, nội dung đích hiện tại khớp dấu vết. */
export async function kiemCongMoLai(db, bb, matKhau) { const ly = [];
  if (!bb || bb.loai !== 'ARCOTEK-BIEN-BAN-TACH-TAI-CHINH') return { dat: false, ly: ['không có biên bản chuyển đổi hợp lệ'] };
  if (!kiemBienBan(bb, matKhau)) ly.push('HMAC biên bản sai (sai khóa hoặc bị sửa)');
  if (!bb.doiSoat.sach) ly.push(`đối soát chưa sạch (${bb.doiSoat.loi} lỗi, ${bb.doiSoat.conRoRi} rò rỉ, ${bb.doiSoat.xungDotCho} xung đột)`);
  if (bb.giaTriChoXuLy > 0) ly.push(`${bb.giaTriChoXuLy} giá trị tài chính chưa có nơi nhận chưa được xử lý / phê duyệt`);
  for (const [p, h] of Object.entries(bb.dauVet || {})) { const s = await db.doc(p).get(); if (!s.exists || sha(stripU(s.data())) !== h) ly.push('tài liệu đích thay đổi sau đối soát: ' + p); }
  return { dat: !ly.length, ly }; }

