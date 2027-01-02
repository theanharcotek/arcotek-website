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
  nhom: { adjustments: ['project_budget/*/adjustments'], entries: ['project_costs/*/entries'], lines: ['receipts/*/lines', 'po_track/*/lines'], sign: ['opening_balance/*/sign'], messages: ['chats/*/messages'] },
  // GĐ 2.3.4.2: dữ liệu TẠM CÓ CHỦ ĐÍCH KHÔNG SAO LƯU (khai báo rõ, không im lặng). chats/{id}/state/live = trạng thái "đang gõ" (app.js setLive) – tự sinh lại,
  // ghi không qua lớp _u; trước đây không có trong sổ đăng ký (phát hiện khi đối chiếu mã app). Quét cấu trúc không báo là "ngoài sơ đồ".
  boQua: { state: { mau: ['chats/*/state'], lyDo: 'trạng thái đang gõ tạm thời, tự sinh lại khi mở phòng chat' } } };
export const TRUONG_DAU = '_u';                 // dấu thay đổi = giờ MÁY CHỦ (Rules bắt buộc _u == request.time ở mọi lệnh tạo / sửa của máy khách)
export const CHONG_LECH_MS = 60e3;              // chồng lấn 60 s với mốc bản trước (trùng lặp được khử theo updateTime)
export const CHEP_DU_TOI_DA = 200;              // collection gốc ≤ 200 tài liệu: chép ĐỦ mỗi lần gia tăng → phát hiện cả xóa không nhật ký
export const LO_DOC = 500;                      // số tài liệu / lần truy vấn (phân trang con trỏ)
/** Danh sách đơn vị đọc, sắp xếp MỘT LẦN: gốc theo tên (_xoa cuối), rồi các nhóm collection con. rootsLive: tên collection gốc đang có. */
export const SO_DO_SHA = createHash('sha256').update(JSON.stringify(SO_DO)).digest('hex');
/** extraNhom: { tênNhóm: [mẫu đường dẫn] } – nhóm collection con NGOÀI SƠ ĐỒ do lần QUÉT CẤU TRÚC phát hiện (GĐ 2.3.4.2 – P0-05): được đưa vào
 *  kế hoạch để sao lưu đầy đủ (gắn ngoaiSoDo) cho tới khi sơ đồ chính thức + Rules được bổ sung. */
export function planUnits(rootsLive = [], extraNhom = {}) {
  const goc = [...new Set([...SO_DO.goc, ...rootsLive])].filter(x => x !== '_xoa').sort();
  const U = goc.map(ten => ({ id: 'goc:' + ten, loai: 'goc', ten, ngoaiSoDo: !SO_DO.goc.includes(ten) }));
  const nhom = { ...SO_DO.nhom }; for (const [ten, mau] of Object.entries(extraNhom || {})) nhom[ten] = [...new Set([...(nhom[ten] || []), ...mau])];
  for (const ten of Object.keys(nhom).sort()) U.push({ id: 'nhom:' + ten, loai: 'nhom', ten, mau: nhom[ten], ...(SO_DO.nhom[ten] && nhom[ten].length === SO_DO.nhom[ten].length ? {} : { ngoaiSoDo: true }) });
  U.push({ id: 'goc:_xoa', loai: 'goc', ten: '_xoa', ngoaiSoDo: false });   // nhật ký xóa đọc SAU CÙNG
  return U;
}
/** Chi phí tối thiểu 1 bước chu kỳ (mốc + liệt kê gốc khi mở vòng bắt kịp) – ngân sách nhỏ hơn → PAUSED ngay, không vòng lặp vô hạn. */
export const NGAN_SACH_TOI_THIEU = 2;
export const NGUONG_VONG_BAT_KIP = 50, VONG_BAT_KIP_TOI_DA = 20, CAU_TRUC_HAN_NGAY = 30;
/** Đánh giá chứng nhận QUÉT CẤU TRÚC: hợp lệ khi đã quét xong, đúng phiên bản sơ đồ (SO_DO_SHA) và còn hạn (≤ 30 ngày tính tới atMs). */
export function danhGiaCauTruc(ct, atMs = Date.now()) {
  if (!ct) return { hopLe: false, lyDo: 'chưa có chứng nhận quét cấu trúc', nhomNgoai: {}, gocNgoai: [] };
  const base = { at: ct.at, ketThuc: ct.ketThuc, soDoSha: ct.soDoSha, nhomNgoai: ct.nhomNgoai || {}, gocNgoai: ct.gocNgoai || [], soChaKhongTonTai: ct.soChaKhongTonTai || 0 };
  if (ct.het !== true) return { ...base, hopLe: false, lyDo: 'quét cấu trúc chưa xong' };
  if (ct.soDoSha !== SO_DO_SHA) return { ...base, hopLe: false, lyDo: 'sơ đồ dữ liệu đã đổi sau lần quét (nâng cấp / đổi schema) – phải quét lại' };
  if (atMs - ct.ketThuc > CAU_TRUC_HAN_NGAY * 864e5) return { ...base, hopLe: false, lyDo: `chứng nhận quét cấu trúc quá ${CAU_TRUC_HAN_NGAY} ngày` };
  if (ct.phienBan !== KIEM_KE_PHIEN_BAN) return { ...base, hopLe: false, lyDo: 'chứng nhận quét kiểu cũ (≤ 2.3.4.2) không kiểm kê cha ảo – phải kiểm kê lại (GĐ 2.3.4.3)' };
  return { ...base, hopLe: true, lyDo: null };
}
/** Mẫu collection mà MỘT bản sao lưu bao phủ (ghi trong manifest phamVi.mau): gốc + mẫu nhóm con của kế hoạch / lần gia tăng. */
export const mauCuaDonVi = units => [...new Set(units.flatMap(u => u.loai === 'goc' ? [u.ten] : u.mau))].sort();
/** XÁC MINH PHẠM VI TẠI MỐC (sửa lỗi QA 2.3.4.2 #1). Một chứng nhận quét cấu trúc CÒN HẠN không chứng minh dữ liệu xuất hiện SAU lần quét nằm trong danh mục.
 *  Điểm khôi phục chỉ VERIFIED khi có lần quét BẮT ĐẦU KHÔNG TRƯỚC mốc khôi phục P (mốc máy chủ của quét ≥ P) và MỌI mẫu collection quét thấy
 *  (trừ mẫu chỉ có tài liệu tạo SAU P, và dữ liệu tạm khai báo boQua) đều được TỪNG bản trong chuỗi bao phủ.
 *  chainMs: manifest các bản của chuỗi (nền → … → điểm), cert: chứng nhận quét. Trả { trangThai: VERIFIED | INCOMPLETE | UNVERIFIED, thieu[], lyDo, P, certMark }.
 *  Giới hạn ghi rõ: tài liệu bị người ngoài ứng dụng XÓA giữa P và lúc quét không thể chứng minh; collection gốc lớn hơn ngân sách 1 lần quét → chưa kiểm cha ảo. */
export function xacMinhPhamVi(chainMs, cert) {
  const M = chainMs[chainMs.length - 1], P = ns(M.markStart), out = { trangThai: 'UNVERIFIED', thieu: [], lyDo: null, P: nsIso(P), certMark: cert && cert.mark ? nsIso(ns(cert.mark)) : null };
  if (!cert || cert.het !== true) return { ...out, lyDo: 'chưa có lần quét cấu trúc hoàn tất' };
  if (chainMs.some(x => !x.phamVi || !Array.isArray(x.phamVi.mau))) return { ...out, lyDo: 'bản sao lưu kiểu cũ không ghi phạm vi (phamVi.mau)' };
  if (ns(cert.mark) < P) return { ...out, lyDo: `lần quét bắt đầu TRƯỚC mốc khôi phục (${out.certMark} < ${out.P}) – không chứng minh được dữ liệu phát sinh sau quét` };
  const boQua = new Set(Object.values(SO_DO.boQua || {}).flatMap(x => x.mau)), seen = [...new Set([...(cert.goc || []), ...Object.keys(cert.mau || {})])].filter(m => !boQua.has(m));
  for (const m of seen) { if (chainMs.every(x => x.phamVi.mau.includes(m))) continue;
    const t = cert.minTao && cert.minTao[m]; if (t && BigInt(t) > P) continue;   // mẫu chỉ có tài liệu tạo sau mốc: không thuộc trạng thái tại mốc
    out.thieu.push(m); }
  if (out.thieu.length) return { ...out, trangThai: 'INCOMPLETE', lyDo: 'dữ liệu tồn tại tại mốc nhưng NGOÀI phạm vi chuỗi sao lưu: ' + out.thieu.join(', ') };
  const ao = (cert.canhBao || []).filter(c => /khong-kiem-cha-ao/.test(c)); if (ao.length) return { ...out, lyDo: 'chưa kiểm cha ảo: ' + ao.join('; ') };
  const okv = { ...out, trangThai: 'VERIFIED', lyDo: 'quét bắt đầu sau mốc, mọi mẫu tồn tại tại mốc đều trong phạm vi' };
  if (cert.duongDan) Object.defineProperty(okv, '_duongDan', { value: cert.duongDan, enumerable: false });
  if (cert.phienBan) Object.defineProperty(okv, '_phienBanKiemKe', { value: cert.phienBan, enumerable: false });
  return okv;
}
// ================= KIỂM KÊ CÂY ĐỘC LẬP (GĐ 2.3.4.3 – sửa P0 cha ảo + P1 vượt ngân sách) =================
// Lỗi QA sau vá 2342 (cli.mjs / deep.mjs): quét cũ tìm tài liệu qua collectionGroup của NHÓM ĐÃ BIẾT (lines) rồi listCollections trên tài liệu CÓ THẬT.
// receipts/r/lines/ghost KHÔNG tồn tại → không ai gọi listCollections trên nó → receipts/r/lines/ghost/evidence/f1 vô hình với quét, sao lưu và đối soát,
// nhưng điểm vẫn VERIFIED, khôi phục mã 0, 0 sai lệch. Và nhánh h.loai === 'col' gọi listDocuments KHÔNG GIỚI HẠN (88 lượt khi ngân sách 25).
// Thiết kế mới: duyệt CÂY THẬT bằng RPC ListDocuments(showMissing=true) CÓ PHÂN TRANG (pageSize ≤ ngân sách còn lại, pageToken lưu bền) cho MỌI collection ở
// MỌI cấp, và ListCollectionIds cho MỌI tài liệu trả về – kể cả cha ảo (ton=false). Không dùng collectionGroup, không dùng sơ đồ → độc lập với thuật toán
// sao lưu (sao lưu đọc theo collectionGroup + _u). Mỗi tài liệu ghi [đường dẫn, tồn tại, createTime, updateTime] → kiểm THEO ĐƯỜNG DẪN tại mốc.
// Chi phí ≈ 2 lượt / tài liệu (1 liệt kê + 1 liệt kê collection con) – không chạy hằng ngày; chia nhiều lần / nhiều ngày bằng checkpoint.
export const KIEM_KE_PHIEN_BAN = 3, LO_KIEM_KE = 300;
const tsProtoNs = t => t == null ? null : BigInt(String(t.seconds ?? 0)) * 1000000000n + BigInt(t.nanos ?? t.nanoseconds ?? 0);
let ghiLuotTho = null; export const datDemLuotTho = f => { ghiLuotTho = f; };   // dem-luot-doc.mjs đăng ký để sổ đo thấy cả RPC thô
async function rpcTrang(db, method, request) {   // Firestore THẬT / Emulator: gọi RPC của SDK với autoPaginate:false để có pageSize + pageToken thật
  if (!db._clientPool || typeof db.initializeIfNeeded !== 'function' || typeof db.createCallOptions !== 'function') throw Error('khong-ho-tro-phan-trang: SDK không có giao diện RPC trang (cần @google-cloud/firestore 7.x) – kiểm kê dừng, điểm giữ UNVERIFIED');
  const tag = 'arc-kk-' + randomBytes(5).toString('hex'); await db.initializeIfNeeded(tag);
  const opts = { ...db.createCallOptions(method), autoPaginate: false };
  const r = await db._clientPool.run(tag, false, g => g[method](request, opts)); return { res: r[0] || [], raw: r[2] || {} };
}
const goc = db => (db.formattedName || `projects/${db.projectId}/databases/(default)`) + '/documents';
/** Một TRANG tài liệu của collection colPath, gồm cả tài liệu không tồn tại có con. Trả { items:[{path, ton, c, u}], next }. Tối đa pageSize lượt. */
export async function lietKeTrang(db, colPath, { pageSize, pageToken = null }) {
  if (typeof db.__lietKeTrang === 'function') return db.__lietKeTrang(colPath, { pageSize, pageToken });
  const parts = colPath.split('/'), parent = parts.length === 1 ? goc(db) : goc(db) + '/' + parts.slice(0, -1).join('/');
  const { res, raw } = await rpcTrang(db, 'listDocuments', { parent, collectionId: parts[parts.length - 1], pageSize, pageToken: pageToken || '', showMissing: true, mask: { fieldPaths: [] } });
  if (ghiLuotTho) ghiLuotTho(Math.max(1, res.length));
  return { items: res.map(d => ({ path: d.name.slice(d.name.indexOf('/documents/') + 11), ton: !!d.createTime, c: tsProtoNs(d.createTime), u: tsProtoNs(d.updateTime) })), next: raw.nextPageToken || null };
}
/** Một trang TÊN collection con của docPath ('' = gốc). Ước tính 1 lượt / trang (Firestore tính phí liệt kê collection theo yêu cầu – xem 08-FIRESTORE-READ-BUDGET). */
export async function lietKeConTrang(db, docPath, { pageSize = LO_KIEM_KE, pageToken = null } = {}) {
  if (!docPath && typeof db.__lietKeGocTrang === 'function') return db.__lietKeGocTrang({ pageSize, pageToken });
  if (docPath && typeof db.__lietKeConTrang === 'function') return db.__lietKeConTrang(docPath, { pageSize, pageToken });
  const { res, raw } = await rpcTrang(db, 'listCollectionIds', { parent: docPath ? goc(db) + '/' + docPath : goc(db), pageSize, pageToken: pageToken || '' });
  if (ghiLuotTho) ghiLuotTho(1);
  return { ids: [...res].sort(), next: raw.nextPageToken || null };
}
const BO_QUA_MAU = () => new Set(Object.values(SO_DO.boQua || {}).flatMap(x => x.mau));
const MAU_DA_BIET = () => new Set([...Object.values(SO_DO.nhom).flat(), ...BO_QUA_MAU()]);
/** KIỂM KÊ (thay quét cấu trúc cũ – giữ tên quetCauTruc để tương thích lệnh / bộ thử). Tiếp tục được, KHÔNG BAO GIỜ gửi yêu cầu có thể vượt ngân sách:
 *  trang tài liệu: pageSize = min(lo, ngân sách còn lại); liệt kê collection con: chỉ khi còn ≥ 1 lượt. Hết ngân sách → PAUSED (tệp tiến độ + trang đã đọc lưu bền).
 *  Tệp: quet-tien-do.json (tiến độ), kk-NNNNNN.json (từng trang đường dẫn), chung-nhan-cau-truc.json + kiem-ke-duong-dan.json (khi xong).
 *  chungNhan.duongDan (không liệt kê khi JSON.stringify) = [[path, ton(1/0), createTime ns, updateTime ns], …]. */
export async function quetCauTruc(db, { store, budget = Infinity, FieldPath, now = Date.now, lo = LO_KIEM_KE, nganSach = null } = {}) {
  const TD = 'quet-tien-do.json', C = newCounter(), left = () => Math.min(budget - C.total, nganSach ? nganSach.conLai() : Infinity);
  const tieu = (loai, n) => { C[loai] += n; if (nganSach) nganSach.dung(n, 'kiem-ke'); };
  let st = store.has(TD) ? JSON.parse(store.read(TD).toString('utf8')) : null;
  if (st && st.phienBan !== KIEM_KE_PHIEN_BAN) { for (const n of store.list()) if (/^kk-\d+\.json$/.test(n)) store.remove(n); st = null; }   // tiến độ của quét kiểu cũ: bỏ, làm lại
  const save = () => store.write(TD, Buffer.from(JSON.stringify(st)));
  const pause = lyDo => { if (st) { st.luot += C.total; st.lanTamDung = (st.lanTamDung || 0) + 1; save(); }
    return { trangThai: 'tam-dung', trangThaiChuan: 'PAUSED', lyDo, reads: C.total, khongTienTrien: C.total === 0, daQuet: st ? st.hi : 0, tong: st ? st.hang.length : 0, soTaiLieu: st ? st.soMuc : 0,
      canToiThieu: 1, huongDan: 'Chạy lại cùng lệnh (cùng thư mục) để tiếp tục đúng chỗ dừng; không đọc lại phần đã kiểm kê.' }; };
  if (!st) { if (left() < 2) return pause('ngan-sach-qua-nho');   // mốc + liệt kê gốc: < 2 → PAUSED không tiến triển (không vòng lặp vô hạn)
    const mark = await serverMark(db); tieu('moc', 1);
    st = { phienBan: KIEM_KE_PHIEN_BAN, batDau: now(), mark, soDoSha: SO_DO_SHA, hang: [], hi: 0, token: null, cho: [], goc: null, gocToken: null, gocXong: false, trang: 0, soMuc: 0, luot: 0 }; save(); }
  for (const n of store.list()) { const m = n.match(/^kk-(\d+)\.json$/); if (m && +m[1] > st.trang) store.remove(n); }   // trang ghi dở (mất điện giữa 2 lệnh ghi)
  const dsHang = new Set(st.hang);
  const themCol = path => { if (path === KHOA_KP || dsHang.has(path)) return; dsHang.add(path); st.hang.push(path); };
  // 1) collection gốc (phân trang)
  while (!st.gocXong) { if (left() < 1) return pause('ngan-sach');
    const r = await lietKeConTrang(db, '', { pageSize: lo, pageToken: st.gocToken }); tieu('list', 1);
    st.goc = [...(st.goc || []), ...r.ids]; for (const id of r.ids) themCol(id); st.gocToken = r.next; if (!r.next) st.gocXong = true; save(); }
  for (;;) {
    // 2) tài liệu chờ liệt kê collection con (gồm CHA ẢO) – mỗi tài liệu ≥ 1 lượt
    while (st.cho.length) { const x = st.cho[0];
      for (;;) { if (left() < 1) return pause('ngan-sach');
        const r = await lietKeConTrang(db, x.p, { pageSize: lo, pageToken: x.t || null }); tieu('list', 1);
        for (const id of r.ids) themCol(x.p + '/' + id); x.t = r.next; if (!r.next) break; save(); }
      st.cho.shift(); if (st.cho.length % 25 === 0) save(); }
    if (st.hi >= st.hang.length) break;
    // 3) một trang tài liệu của collection hiện tại, cỡ trang ≤ ngân sách còn lại (KIỂM TRƯỚC khi gửi)
    const col = st.hang[st.hi], size = Math.min(lo, left()); if (size < 1) return pause('ngan-sach');
    const r = await lietKeTrang(db, col, { pageSize: size, pageToken: st.token }); tieu('doc', Math.max(1, r.items.length));
    if (r.items.length > size) throw Error('liet-ke-vuot-co-trang: máy chủ trả ' + r.items.length + ' > ' + size);
    st.trang++; store.write(`kk-${String(st.trang).padStart(6, '0')}.json`, Buffer.from(JSON.stringify(r.items.map(i => [i.path, i.ton ? 1 : 0, i.c == null ? null : String(i.c), i.u == null ? null : String(i.u)]))));
    st.soMuc += r.items.length; for (const i of r.items) st.cho.push({ p: i.path });
    st.token = r.next; if (!r.next) { st.hi++; st.token = null; } save(); }
  // ---- tổng hợp chứng nhận ----
  const duongDan = []; for (const n of store.list().filter(n => /^kk-\d+\.json$/.test(n)).sort()) duongDan.push(...JSON.parse(store.read(n).toString('utf8')));
  const daBiet = MAU_DA_BIET(), boQua = BO_QUA_MAU(), mau = {}, minTao = {}, nhomNgoai = {}, chaKhongTonTai = []; let soChaKhongTonTai = 0;
  for (const [p, ton, c] of duongDan) { const pm = patternOf(p);
    if (!ton) { soChaKhongTonTai++; if (chaKhongTonTai.length < 200) chaKhongTonTai.push(p); }
    else { mau[pm] = (mau[pm] || 0) + 1; if (c && (!minTao[pm] || BigInt(c) < BigInt(minTao[pm]))) minTao[pm] = c; }
    if (pm.includes('/') && !daBiet.has(pm) && !boQua.has(pm)) { const t = pm.split('/').pop(); (nhomNgoai[t] = nhomNgoai[t] || []).includes(pm) || nhomNgoai[t].push(pm); } }
  for (const col of st.hang) { const pm = colPattern(col); if (pm.includes('/') && !daBiet.has(pm) && !boQua.has(pm)) { const t = pm.split('/').pop(); (nhomNgoai[t] = nhomNgoai[t] || []).includes(pm) || nhomNgoai[t].push(pm); } }
  const ddBuf = Buffer.from(JSON.stringify(duongDan));
  const ct = { phienBan: KIEM_KE_PHIEN_BAN, cachKiem: 'duyet-cay ListDocuments(showMissing)+ListCollectionIds, phan-trang, doc-lap voi sao luu', het: true, at: st.batDau, ketThuc: now(), mark: st.mark, soDoSha: st.soDoSha,
    mau, nhomNgoai, gocNgoai: (st.goc || []).filter(r => !SO_DO.goc.includes(r) && r !== KHOA_KP), goc: st.goc || [], minTao, chaKhongTonTai, soChaKhongTonTai, soTaiLieu: duongDan.filter(x => x[1]).length, soMuc: duongDan.length,
    soCollection: st.hang.length, canhBao: soChaKhongTonTai ? [`co-cha-ao: ${soChaKhongTonTai} tài liệu cha không tồn tại nhưng có dữ liệu con – đã kiểm kê đầy đủ nhánh con`] : [], luot: st.luot + C.total, lanTamDung: st.lanTamDung || 0,
    tepDuongDan: 'kiem-ke-duong-dan.json', shaDuongDan: sha256(ddBuf) };
  store.write('kiem-ke-duong-dan.json', ddBuf); store.write('chung-nhan-cau-truc.json', Buffer.from(JSON.stringify(ct, null, 1)));
  for (const n of store.list()) if (/^kk-\d+\.json$/.test(n)) store.remove(n); store.remove(TD);
  Object.defineProperty(ct, 'duongDan', { value: duongDan, enumerable: false });
  return { trangThai: 'xong', trangThaiChuan: 'COMPLETE', chungNhan: ct, reads: C.total };
}
// ================= KIỂM THEO NHÓM HẰNG NGÀY (GĐ 2.3.5 – phương án D) =================
// Đối chiếu ĐỘC LẬP mọi tài liệu thuộc MỌI collection ID đã biết (từ kiểm kê cây đầy đủ gần nhất + sơ đồ + collection gốc hiện có), đọc bằng collectionGroup(id)
// theo __name__ (KHÔNG lọc _u → bắt cả dữ liệu ghi ngoài ứng dụng thiếu dấu theo dõi), phân trang ≤ ngân sách. ≈ 1 lượt / tài liệu (kiểm kê cây ≈ 2).
// collectionGroup trả cả tài liệu dưới CHA ẢO → không cần duyệt cây cho các nhóm đã biết. GIỚI HẠN (ghi rõ): collection ID MỚI xuất hiện dưới tài liệu con sau lần
// kiểm kê cây gần nhất (chỉ Admin SDK / Apps Script / chuyển đổi có thể tạo – Rules chặn người dùng) không được thấy → mức này là VERIFIED_NHOM, KHÔNG phải VERIFIED đầy đủ.
// Collection GỐC mới được phát hiện (ListCollectionIds gốc, 1 lượt) và đưa vào kiểm luôn.
export async function kiemNhom(db, { store, budget = Infinity, FieldPath, now = Date.now, lo = LO_KIEM_KE, nganSach = null, certDayDu = null } = {}) {
  const TD = 'nhom-tien-do.json', C = newCounter(), left = () => Math.min(budget - C.total, nganSach ? nganSach.conLai() : Infinity);
  const tieu = (k, n) => { C[k] += n; if (nganSach) nganSach.dung(n, 'kiem-nhom'); };
  let st = store.has(TD) ? JSON.parse(store.read(TD).toString('utf8')) : null; const save = () => store.write(TD, Buffer.from(JSON.stringify(st)));
  const pause = lyDo => { if (st) { st.luot += C.total; save(); } return { trangThai: 'tam-dung', trangThaiChuan: 'PAUSED', lyDo, reads: C.total, khongTienTrien: C.total === 0, huongDan: 'Chạy lại cùng lệnh để tiếp tục.' }; };
  if (!st) { if (left() < 2) return pause('ngan-sach-qua-nho');
    const ids = new Set([...SO_DO.goc, ...Object.values(SO_DO.nhom).flat().map(m => m.split('/').pop())]);
    if (certDayDu && certDayDu.phienBan === KIEM_KE_PHIEN_BAN) for (const m of [...Object.keys(certDayDu.mau || {}), ...(certDayDu.goc || [])]) ids.add(m.split('/').pop());
    const mark = await serverMark(db); tieu('moc', 1); const g = []; let t = null;
    do { const r = await lietKeConTrang(db, '', { pageSize: lo, pageToken: t }); tieu('list', 1); g.push(...r.ids); t = r.next; } while (t && left() >= 1);
    const gocMoi = g.filter(x => !ids.has(x) && x !== KHOA_KP); for (const x of g) if (x !== KHOA_KP) ids.add(x);
    st = { phienBan: KIEM_KE_PHIEN_BAN, batDau: now(), mark, soDoSha: SO_DO_SHA, ids: [...ids].sort(), i: 0, sau: null, trang: 0, luot: 0, gocMoi, coSo: certDayDu ? { at: certDayDu.at, ketThuc: certDayDu.ketThuc } : null }; save(); }
  for (const n of store.list()) { const m = n.match(/^kn-(\d+)\.json$/); if (m && +m[1] > st.trang) store.remove(n); }
  while (st.i < st.ids.length) { const size = Math.min(lo, left()); if (size < 1) return pause('ngan-sach');
    let q = db.collectionGroup(st.ids[st.i]).orderBy(FieldPath.documentId()); if (typeof q.select === 'function') q = q.select(); if (st.sau) q = q.startAfter(st.sau.path ? db.doc(st.sau.path) : st.sau); q = q.limit(size);
    const snap = await q.get(); tieu('doc', Math.max(1, snap.docs.length)); const items = snap.docs.map(d => [d.ref.path, 1, ns(d.createTime).toString(), ns(d.updateTime).toString()]);
    st.trang++; store.write(`kn-${String(st.trang).padStart(6, '0')}.json`, Buffer.from(JSON.stringify(items)));
    if (snap.docs.length < size) { st.i++; st.sau = null; } else st.sau = { path: snap.docs[snap.docs.length - 1].ref.path }; save(); }
  const seen = new Map(); for (const n of store.list().filter(n => /^kn-\d+\.json$/.test(n)).sort()) for (const x of JSON.parse(store.read(n).toString('utf8'))) seen.set(x[0], x);   // root + nhóm cùng tên: khử trùng
  const duongDan = [...seen.values()], mau = {}, minTao = {};
  for (const [p, , c] of duongDan) { const pm = patternOf(p); mau[pm] = (mau[pm] || 0) + 1; if (!minTao[pm] || BigInt(c) < BigInt(minTao[pm])) minTao[pm] = c; }
  const ddBuf = Buffer.from(JSON.stringify(duongDan));
  const ct = { phienBan: KIEM_KE_PHIEN_BAN, cachKiem: 'nhom', het: true, at: st.batDau, ketThuc: now(), mark: st.mark, soDoSha: st.soDoSha, mau, nhomNgoai: {}, gocNgoai: st.gocMoi, goc: [...new Set(duongDan.map(x => x[0].split('/')[0]))],
    minTao, chaKhongTonTai: [], soChaKhongTonTai: 0, soTaiLieu: duongDan.length, nhom: st.ids, coSo: st.coSo, luot: st.luot + C.total,
    canhBao: [...(st.gocMoi.length ? [`collection gốc MỚI so với kiểm kê cây gần nhất: ${st.gocMoi.join(', ')} – đã kiểm theo nhóm; chạy kiểm kê cây đầy đủ để kiểm cha ảo / nhóm con mới`] : []),
      ...(st.coSo ? [] : ['chưa có kiểm kê cây đầy đủ làm cơ sở – danh sách nhóm chỉ từ sơ đồ'])],
    gioiHan: 'collection ID mới dưới tài liệu con sau kiểm kê cây gần nhất không được thấy (chỉ Admin SDK / Apps Script / chuyển đổi tạo được) → mức VERIFIED_NHOM', tepDuongDan: 'kiem-nhom-duong-dan.json', shaDuongDan: sha256(ddBuf) };
  store.write('kiem-nhom-duong-dan.json', ddBuf); store.write('chung-nhan-nhom.json', Buffer.from(JSON.stringify(ct, null, 1)));
  for (const n of store.list()) if (/^kn-\d+\.json$/.test(n)) store.remove(n); store.remove(TD);
  Object.defineProperty(ct, 'duongDan', { value: duongDan, enumerable: false }); return { trangThai: 'xong', trangThaiChuan: 'COMPLETE', chungNhan: ct, reads: C.total }; }
export function napKiemNhom(store) { if (!store.has('chung-nhan-nhom.json')) return null; const ct = JSON.parse(store.read('chung-nhan-nhom.json').toString('utf8'));
  if (!store.has(ct.tepDuongDan)) return Object.assign(ct, { loiKiemKe: 'thiếu tệp ' + ct.tepDuongDan }); const b = store.read(ct.tepDuongDan);
  if (sha256(b) !== ct.shaDuongDan) return Object.assign(ct, { loiKiemKe: 'tệp đường dẫn kiểm theo nhóm sai SHA-256' }); Object.defineProperty(ct, 'duongDan', { value: JSON.parse(b.toString('utf8')), enumerable: false }); return ct; }
/** Chọn chứng nhận dùng để xác minh điểm có mốc P: ưu tiên kiểm kê cây đầy đủ bắt đầu sau P; không có thì kiểm theo nhóm bắt đầu sau P. */
export function chonChungNhan(P, day, nhom) { const sau = c => c && !c.loiKiemKe && c.het && BigInt(ns(c.mark)) >= BigInt(P); return sau(day) ? day : sau(nhom) ? nhom : day || nhom || null; }
export const MUC_XAC_MINH = { VERIFIED: 'ĐÃ XÁC MINH ĐẦY ĐỦ (kiểm kê cây độc lập, gồm cha ảo / nhóm mới)', VERIFIED_NHOM: 'ĐÃ XÁC MINH THEO NHÓM (mọi collection ID đã biết – chưa phủ nhóm con mới tạo ngoài ứng dụng)',
  UNVERIFIED: 'CHƯA XÁC MINH (toàn vẹn tệp đạt, chưa đối chiếu nguồn sau mốc)', INCOMPLETE: 'THIẾU DỮ LIỆU – không dùng' };

/** Nạp chứng nhận kiểm kê từ kho (CLI): gắn duongDan (kiểm SHA). Chứng nhận kiểu cũ / thiếu tệp / sai SHA → trả kèm loi (không dùng để xác minh). */
export function napKiemKe(store) {
  if (!store.has('chung-nhan-cau-truc.json')) return null; const ct = JSON.parse(store.read('chung-nhan-cau-truc.json').toString('utf8'));
  if (ct.phienBan !== KIEM_KE_PHIEN_BAN) return Object.assign(ct, { loiKiemKe: 'chứng nhận kiểu cũ (≤ 2.3.4.2) – không kiểm kê theo đường dẫn / cha ảo' });
  if (!store.has(ct.tepDuongDan)) return Object.assign(ct, { loiKiemKe: 'thiếu tệp ' + ct.tepDuongDan });
  const b = store.read(ct.tepDuongDan); if (sha256(b) !== ct.shaDuongDan) return Object.assign(ct, { loiKiemKe: 'tệp đường dẫn kiểm kê sai SHA-256 (bị sửa / hỏng)' });
  Object.defineProperty(ct, 'duongDan', { value: JSON.parse(b.toString('utf8')), enumerable: false }); return ct;
}
/** KIỂM THEO ĐƯỜNG DẪN tại mốc P (Lớp 2 ↔ Lớp 1): mọi tài liệu kiểm kê thấy CÓ THẬT, tạo ≤ P, phải có trong trạng thái bản sao tại P;
 *  nếu sửa lần cuối ≤ P thì updateTime phải TRÙNG (Firestore đổi updateTime ở mọi lần ghi → trùng updateTime ⇔ trùng nội dung tại mốc).
 *  B = buildState(sets). Bỏ qua dữ liệu tạm khai báo boQua và khóa khôi phục. Trả { kiem, thieu[], khac[], taoSauMoc }. */
export function kiemTheoDuongDan(B, duongDan) {
  const P = B.P, boQua = BO_QUA_MAU(), out = { kiem: 0, thieu: [], khac: [], taoSauMoc: 0, boQua: 0 };
  for (const [p, ton, c, u] of duongDan) { if (!ton) continue; if (p.startsWith(KHOA_KP + '/') || boQua.has(patternOf(p))) { out.boQua++; continue; }
    const C = BigInt(c), U = BigInt(u); if (C > P) { out.taoSauMoc++; continue; } out.kiem++;
    const s = B.state.get(p);
    if (!s || s.st === 'khong') { out.thieu.push(p); continue; }
    if (s.st === '?') { if (U <= P) out.khac.push({ path: p, loi: 'ban-sao-khong-xac-dinh-trang-thai-tai-moc' }); continue; }
    if (U <= P && s.v.u !== U) out.khac.push({ path: p, loi: 'khac-phien-ban-tai-moc', nguon: nsIso(U), banSao: nsIso(s.v.u) }); }
  return out;
}
/** XÁC MINH ĐIỂM KHÔI PHỤC ĐẦY ĐỦ (phiên bản 3): phạm vi mẫu (xacMinhPhamVi) + kiểm kê độc lập theo đường dẫn. VERIFIED chỉ khi MỌI điều kiện đạt. */
export function xacMinhDiem(chainMs, cert, B) {
  const v = xacMinhPhamVi(chainMs, cert), base = { ...v, phienBan: KIEM_KE_PHIEN_BAN };
  if (cert && cert.loiKiemKe) return { ...base, trangThai: v.trangThai === 'INCOMPLETE' ? 'INCOMPLETE' : 'UNVERIFIED', lyDo: (v.trangThai === 'INCOMPLETE' ? v.lyDo + '; ' : '') + cert.loiKiemKe };
  if (v.trangThai !== 'VERIFIED') return base;
  if (!cert.duongDan) return { ...base, trangThai: 'UNVERIFIED', lyDo: 'chưa có danh sách đường dẫn kiểm kê (chứng nhận kiểu cũ hoặc chưa nạp)' };
  if (!B) return { ...base, trangThai: 'UNVERIFIED', lyDo: 'chưa nạp được dữ liệu bản sao để kiểm theo đường dẫn (thiếu khóa giải mã / tệp)' };
  const k = kiemTheoDuongDan(B, cert.duongDan), tom = { kiem: k.kiem, thieu: k.thieu.length, khac: k.khac.length, taoSauMoc: k.taoSauMoc };
  if (k.thieu.length || k.khac.length) return { ...base, trangThai: 'INCOMPLETE', theoDuongDan: tom, thieuDuongDan: k.thieu.slice(0, 50), khacDuongDan: k.khac.slice(0, 50),
    lyDo: `kiểm kê độc lập sau mốc: ${k.thieu.length} tài liệu có tại mốc nhưng THIẾU trong bản sao${k.thieu.length ? ' (vd ' + k.thieu.slice(0, 3).join(', ') + ')' : ''}, ${k.khac.length} khác phiên bản` };
  if (cert.cachKiem === 'nhom') return { ...base, trangThai: 'VERIFIED_NHOM', mucXacMinh: 'NHOM', theoDuongDan: tom, lyDo: `kiểm theo nhóm sau mốc (${(cert.nhom || []).length} collection ID): ${k.kiem} tài liệu tồn tại tại mốc đều có trong bản sao, đúng phiên bản – ${cert.gioiHan}` };
  return { ...base, mucXacMinh: 'DAY_DU', theoDuongDan: tom, lyDo: `quét bắt đầu sau mốc; ${k.kiem} tài liệu tồn tại tại mốc đều có trong bản sao, đúng phiên bản (kiểm kê cây gồm cha ảo)` };
}
const unitQ = (db, u) => u.loai === 'goc' ? db.collection(u.ten) : db.collectionGroup(u.ten);
const locNhom = (u, docs) => u.loai === 'goc' ? docs : docs.filter(d => d.ref.path.split('/').length > 2);   // GĐ 2.3.4.3: collectionGroup trả cả collection GỐC cùng tên → để đơn vị gốc đọc, tránh trùng
const inUnit = (u, path) => u.loai === 'goc' ? path.split('/').length === 2 : u.mau.includes(patternOf(path));
/** Bộ đếm lượt đọc tách loại: doc (tài liệu trả về), rong (truy vấn rỗng = 1 lượt), list (listCollections), count (đếm), moc (đọc mốc / cổng). */
export const newCounter = () => ({ doc: 0, rong: 0, list: 0, count: 0, moc: 0, goi: 0, get total() { return this.doc + this.rong + this.list + this.count + this.moc; } });
const addC = (A, B) => { for (const k of ['doc', 'rong', 'list', 'count', 'moc', 'goi']) A[k] += B[k] || 0; return A; };
async function page(q, n, C) { const s = await q.limit(n).get(); C.goi++; if (s.docs.length) C.doc += s.docs.length; else C.rong++; return s.docs; }
const rec = d => ({ p: d.ref.path, u: enc(d.updateTime), c: enc(d.createTime), d: enc(d.data()) });
/** Đọc tài liệu đổi SAU mốc `since` (Timestamp) của 1 đơn vị, phân trang theo (_u, đường dẫn). */
async function readChanged(db, u, since, C, FieldPath, batch, budget) {
  const out = []; let after = null;
  for (;;) { const lim = Math.min(batch, budget - C.total); if (lim < 1) throw Error('het-ngan-sach-doc: dừng ở ' + u.id + ' (bản gia tăng không ghi – chạy lại khi đủ ngân sách)');
    let q = unitQ(db, u).where(TRUONG_DAU, '>', since).orderBy(TRUONG_DAU).orderBy(FieldPath.documentId()); if (after) q = q.startAfter(after);
    const docs = await page(q, lim, C); out.push(...locNhom(u, docs)); if (docs.length < lim) return out; after = docs[docs.length - 1]; }
}
/** Đọc ĐỦ 1 đơn vị theo con trỏ đường dẫn (orderBy documentId). Trả từng trang qua onPage(docs, cursorEnd) – dừng khi onPage trả false. */
async function readAllUnit(db, u, C, FieldPath, batch, { from = null, budget = Infinity, onPage }) {
  let cur = from;
  for (;;) { const lim = Math.min(batch, budget - C.total);                 // GĐ 2.3.4.2: cỡ trang co theo ngân sách còn lại – không bao giờ vượt ngân sách
    if (lim < 1) return { het: false, cur, ngung: 'ngan-sach' };
    let q = unitQ(db, u).orderBy(FieldPath.documentId()); if (cur) q = q.startAfter(db.doc(cur));
    const docs = await page(q, lim, C); if (docs.length) cur = docs[docs.length - 1].ref.path;
    const tiep = await onPage(locNhom(u, docs), cur, lim); if (docs.length < lim) return { het: true, cur }; if (tiep === false) return { het: false, cur, ngung: 'du-phan' }; }
}
/** GĐ 2.3.4.2 – đọc thay đổi (_u > since) theo trang CÓ NGÂN SÁCH và CON TRỎ BỀN (u, path) để tiếp tục sau tạm dừng / gián đoạn.
 *  onPage(docs, cursor, lim) được gọi sau mỗi trang (để ghi phần + checkpoint). Trả { het, cursor, ngung }. */
async function readChangedPaged(db, u, since, C, FieldPath, batch, { from = null, budget = Infinity, onPage, Timestamp }) {
  let cur = from;
  for (;;) { const lim = Math.min(batch, budget - C.total); if (lim < 1) return { het: false, cursor: cur, ngung: 'ngan-sach' };
    let q = unitQ(db, u).where(TRUONG_DAU, '>', since).orderBy(TRUONG_DAU).orderBy(FieldPath.documentId());
    if (cur) q = q.startAfter(dec(cur.u, { Timestamp }), db.doc(cur.p));
    const docs = await page(q, lim, C); if (docs.length) { const l = docs[docs.length - 1]; cur = { u: enc(l.get(TRUONG_DAU)), p: l.ref.path }; }
    await onPage(locNhom(u, docs), cur, lim); if (docs.length < lim) return { het: true, cursor: cur }; }
}
/** Đọc toàn bộ CSDL (dùng để kiểm CSDL đích trống / đối soát sau khôi phục). Trả Map(path → enc data) + bộ đếm. */
/** Đọc toàn bộ theo SƠ ĐỒ + các mẫu `mau` (vd phạm vi của chuỗi sao lưu / chứng nhận quét) – sửa lỗi QA 2.3.4.2 #3: trước đây chỉ theo sơ đồ cứng nên
 *  nhóm con đã quét lại (notes) có ở đích vẫn bị báo "thiếu". Để đối soát ĐỘC LẬP với kế hoạch dùng readTree (duyệt cây), không dùng hàm này. */
export async function readAllDocs(db, { FieldPath, batch = LO_DOC, mau = [] } = {}) {
  const C = newCounter(), m = new Map(); const roots = (await db.listCollections()).map(c => c.id); C.list++;
  const extra = {}; for (const x of mau) if (x.includes('/')) { const t = x.split('/').pop(); (extra[t] = extra[t] || []).includes(x) || extra[t].push(x); }
  for (const u of planUnits(roots, extra)) await readAllUnit(db, u, C, FieldPath, batch, { onPage: docs => { for (const d of docs) m.set(d.ref.path, enc(d.data())); } });
  return { map: m, C };
}
/** DANH MỤC ĐÍCH ĐỘC LẬP (sửa lỗi QA 2.3.4.2 #2): duyệt CÂY thật của CSDL – listCollections gốc → listDocuments (gồm cả cha ảo) → listCollections từng
 *  tài liệu, nhiều cấp – rồi đọc nội dung. KHÔNG dựa vào sơ đồ hay kế hoạch, nên không "cùng bỏ sót" với bản sao. Chi phí ≈ 2–3 lượt / tài liệu: chỉ dùng cho
 *  CSDL ĐÍCH khôi phục (Emulator / Staging trống). Bỏ qua khóa khôi phục KHOA_KP. Trả { map(path → enc), C, aoCha:[đường dẫn cha ảo] }. */
export const KHOA_KP = '_khoa_khoi_phuc';
export async function readTree(db, { lo = LO_KIEM_KE, nganSach = null } = {}) {   // GĐ 2.3.4.3: phân trang thật + ngân sách (không còn listDocuments không giới hạn)
  const C = newCounter(), m = new Map(), aoCha = [], q = [];
  const conLai = () => nganSach ? nganSach.conLai() : Infinity, tieu = (k, n) => { C[k] += n; if (nganSach) nganSach.dung(n, 'doi-soat-dich'); };
  const het = () => Object.assign(Error('het-ngan-sach-doc: đối soát đích dừng trước khi vượt ngân sách'), { code: 'HET_NGAN_SACH' });
  const conCua = async dp => { let t = null; do { if (conLai() < 1) throw het(); const r = await lietKeConTrang(db, dp, { pageSize: lo, pageToken: t }); tieu('list', 1);
    for (const id of r.ids) q.push(dp ? dp + '/' + id : id); t = r.next; } while (t); };
  await conCua('');
  while (q.length) { const col = q.shift(); if (col === KHOA_KP) continue; let t = null;
    do { const size = Math.min(lo, Math.floor(conLai() / 2)); if (size < 1) throw het();
      const r = await lietKeTrang(db, col, { pageSize: size, pageToken: t }); tieu('doc', Math.max(1, r.items.length)); t = r.next;
      const ex = r.items.filter(i => i.ton); if (ex.length) { if (conLai() < ex.length) throw het(); const snaps = await db.getAll(...ex.map(i => db.doc(i.path))); tieu('doc', ex.length);
        for (const sn of snaps) if (sn.exists) m.set(sn.ref.path, enc(sn.data())); }
      for (const i of r.items) { if (!i.ton) aoCha.push(i.path); await conCua(i.path); } } while (t); }
  return { map: m, C, aoCha };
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
  else { if (bk.cycleId !== plan.cycleId || bk.planSha !== planSha) errs.push('tron-chu-ky: bat-kip.json khác chu kỳ');
    // GĐ 2.3.4.2: bắt kịp gồm NHIỀU phần (bat-kip-NNNN) có thể chạy qua nhiều lần / nhiều ngày; bản 2.3.4.1 có 1 tệp duy nhất (bk.file)
    const L = bk.phan || [{ file: bk.file, sha256: bk.sha256, docs: bk.docs }]; L.forEach((x, i) => { if (!files[x.file]) errs.push('thiếu tệp bắt kịp ' + x.file); else if (sha256(files[x.file]) !== x.sha256) errs.push('SHA-256 sai: ' + x.file); });
    for (const n of Object.keys(files)) { const m = n.match(/^bat-kip-(\d{4})\.(jsonl|jsonl\.enc)$/); if (m && !L.some(x => x.file === n)) errs.push('bat-kip-do-dang / thừa: ' + n); }
    if (bk.het !== true) errs.push('bat-kip-chua-xong'); if (ns(bk.mark) < ns(plan.markStart)) errs.push('moc-bat-kip-sai'); }
  return { errs, plan, metas, bk };
}
/** Nạp chu kỳ: ghép các phần (không trùng đường dẫn), áp phần BẮT KỊP (phiên bản mới hơn thắng), bỏ tài liệu đã có nhật ký xóa SAU phiên bản trong phần. */
export function loadCycle(files, key, M = null) {
  const V = verifyCycle(files); if (V.errs.length) throw Error(`Chu kỳ ${V.plan ? V.plan.cycleId : '?'} KHÔNG DÙNG ĐƯỢC: ${V.errs.join('; ')}`);
  const docs = new Map(); let total = 0;
  for (const m of V.metas) { const ds = unpack(m.file, files[m.file], key); if (ds.length !== m.docsSaved) throw Error(`phần ${m.index}: ${ds.length}/${m.docsSaved} tài liệu`); total += ds.length;
    for (const d of ds) { if (docs.has(d.p)) throw Error(`trung-tai-lieu: ${d.p} có ở 2 phần`); docs.set(d.p, d); } }
  // GĐ 2.3.4.2: bắt kịp nhiều phần / nhiều vòng → một đường dẫn có thể có NHIỀU phiên bản. Chọn phiên bản MỚI NHẤT KHÔNG SAU mốc P;
  // nếu mọi phiên bản đều sau P (tạo / sửa trong vòng cuối) giữ phiên bản mới nhất → buildState phân loại (tạo sau mốc / xung đột) như trước.
  const P = ns(V.bk.mark), better = (o, d) => { const a = ns(o.u), b = ns(d.u); if (b <= P && a <= P) return b >= a; if (b <= P) return true; if (a <= P) return false; return b >= a; };
  for (const x of (V.bk.phan || [{ file: V.bk.file, docs: V.bk.docs }])) { const bk = unpack(x.file, files[x.file], key); if (bk.length !== x.docs) throw Error(`bắt kịp ${x.file}: ${bk.length}/${x.docs} tài liệu`);
    for (const d of bk) { const o = docs.get(d.p); if (!o || better(o, d)) docs.set(d.p, d); } }
  const tombs = new Map(); for (const d of docs.values()) if (d.p.startsWith('_xoa/') && d.d && d.d.path && d.d.deletedAt) { const t = ns(d.d.deletedAt), o = tombs.get(d.d.path); if (!o || t > o) tombs.set(d.d.path, t); }
  // chỉ áp nhật ký xóa KHÔNG SAU mốc P (xóa sau mốc – trong vòng bắt kịp cuối – thì tại mốc tài liệu vẫn còn)
  for (const [p, t] of tombs) { const d = docs.get(p); if (d && t > ns(d.u) && t <= P) docs.delete(p); }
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
  const byId = new Map(L.map(x => [x.id, x])), isBaseOk = x => isBase(x);
  const upto = L.slice(0, end + 1); const isBase = x => x.M.kind === 'full' && (!x.M.chuKy || (x.M.xacMinh && x.M.xacMinh.dat === true));
    // kiểm toàn danh sách: bản gia tăng có mốc SỚM HƠN bản liền trước của nó = sai thứ tự / dữ liệu sao lưu bị sửa → từ chối
  for (const x of L) if (x.M.kind === 'incr' && byId.has(x.M.prev) && cmp(ns(byId.get(x.M.prev).M.markStart), ns(x.M.markStart)) > 0) throw Error(`thieu-lien-ket (sai thứ tự): ${x.id} có mốc trước bản liền trước ${x.M.prev}`);
  if (!tuBanDau) {
    // GĐ 2.3.4.2: dựng chuỗi theo LIÊN KẾT prev (không theo thứ tự thời gian): khi chu kỳ toàn bộ chạy qua nhiều ngày, các bản gia tăng của chuỗi CŨ
    // có thể có mốc xen giữa mốc chu kỳ và lúc chu kỳ hoàn tất → sắp theo thời gian sẽ báo "thieu-lien-ket" giả. Đi ngược prev tới nền toàn bộ.
    const chain = []; let x = upto[upto.length - 1], seen = new Set();
    // GĐ 2.3.5.4 – VÁ CHUỖI: bản toàn bộ DẪN XUẤT (vaChuoi.den = id bản cuối chuỗi nó thay thế, đã tự đối chiếu) làm nền thay cho cả đoạn chuỗi cũ
    const vc = new Map(L.filter(y => y.M.kind === 'full' && y.M.vaChuoi && y.M.vaChuoi.xacMinh && y.M.vaChuoi.xacMinh.dat === true).map(y => [y.M.vaChuoi.den, y]));
    for (;;) { if (seen.has(x.id)) throw Error('vong-lap-lien-ket: ' + x.id); seen.add(x.id);
      if (vc.has(x.id) && vc.get(x.id) !== x) { chain.unshift(vc.get(x.id)); break; }
      chain.unshift(x);
      if (x.M.kind !== 'incr') { if (!isBaseOk(x)) throw Error('thieu-ban-toan-bo: ' + x.id + ' không phải chu kỳ toàn bộ đã xác minh'); break; }
      if (!x.M.prev) throw Error('thieu-ban-toan-bo: ' + x.id + ' là gia tăng không có bản liền trước');
      const p = byId.get(x.M.prev); if (!p) throw Error(`thieu-lien-ket: ${x.id} nối tiếp ${x.M.prev}, nhưng không có bản ${x.M.prev} (thiếu bản trung gian hoặc đã bị xóa)`);
      if (cmp(ns(p.M.markStart), ns(x.M.markStart)) > 0) throw Error(`thieu-lien-ket (sai thứ tự): ${x.id} có mốc trước bản liền trước ${p.id}`); x = p; }
    return chain.map(x => x.id);
  }
  const order = [...upto.keys()]; const baseIdx = order.find(i => isBase(upto[i])) ?? -1;
  if (baseIdx < 0) throw Error('thieu-ban-toan-bo: không có chu kỳ toàn bộ đã xác minh trước mốc');
  const chain = upto.slice(baseIdx), inChain = new Set();
  for (let i = 0; i < chain.length; i++) { const x = chain[i]; if (i > 0 && x.M.kind === 'incr' && !inChain.has(x.M.prev)) throw Error(`thieu-lien-ket: ${x.id} nối tiếp ${x.M.prev}, nhưng bản đó không có trước nó trong chuỗi (thiếu bản trung gian hoặc sai thứ tự)`); inChain.add(x.id); }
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
/** Khung KIỂU của tài liệu (bỏ giá trị, giữ kiểu từng trường, lồng nhau): phân biệt sai lệch kiểu (3 ↔ "3", số ↔ Timestamp) với sai giá trị. */
const kieu = v => v === null ? 'null' : Array.isArray(v) ? v.map(kieu) : typeof v === 'object' ? (v.__t ? 'T:' + v.__t : Object.fromEntries(Object.keys(v).sort().map(k => [k, kieu(v[k])]))) : typeof v;
const kieuSach = v => JSON.stringify(kieu(v));
/** Đối soát sau khôi phục theo TỪNG ĐƯỜNG DẪN + NỘI DUNG (JSON có kiểu Firestore). expected/actual: Map(path → enc data). Trả danh sách sai lệch. */
export function diffState(expected, actual, { only = null } = {}) {
  const out = []; const keys = only ? new Set(only) : new Set([...expected.keys(), ...actual.keys()]);
  for (const p of keys) { const e = expected.get(p), a = actual.get(p);
    if (e !== undefined && a === undefined) out.push({ path: p, loi: 'thieu' }); else if (e === undefined && a !== undefined) out.push({ path: p, loi: 'thua' });
    else if (!same(e, a)) out.push({ path: p, loi: kieuSach(e) !== kieuSach(a) ? 'khac-kieu' : 'khac-noi-dung' }); }
  return out;
}
// ================= DỌN DẸP THEO ĐIỂM KHÔI PHỤC HOÀN CHỈNH (GĐ 2.3.4.1 – sửa P0-03) =================
// Điểm khôi phục = 1 bản (chu kỳ toàn bộ hoặc gia tăng) + MỌI bản nó phụ thuộc (chu kỳ nền + chuỗi gia tăng, nhật ký xóa nằm trong các bản đó,
// kế hoạch, phần, phần bắt kịp, manifest, SHA, Rules / indexes đi kèm trong từng thư mục bản). Chỉ xóa nguyên thư mục bản; không bao giờ xóa lẻ tệp.
const VN_MS = 7 * 3600e3;
const dayKey = ms => new Date(ms + VN_MS).toISOString().slice(0, 10);
const weekKey = ms => { const d = new Date(ms + VN_MS); const wd = (d.getUTCDay() + 6) % 7; return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - wd)).toISOString().slice(0, 10); };
const monthKey = ms => new Date(ms + VN_MS).toISOString().slice(0, 7);
/** Lập kế hoạch dọn dẹp (CHẠY THỬ – không xóa gì). GĐ 2.3.4.2 – sửa P0-04 (bản gia tăng ghim GIU mất bản nền):
 *  MỌI điểm cần giữ – ghim thủ công (GIU, kể cả "trước migration" / "trước nâng cấp"), điểm ngày / tuần / tháng, điểm tốt mới nhất – đều được bảo vệ
 *  KÈM TOÀN BỘ PHỤ THUỘC (chu kỳ nền + mọi phần / bắt kịp / kế hoạch / manifest / SHA trong thư mục chu kỳ + các bản gia tăng trung gian).
 *  Phát hiện bất kỳ bản hỏng / thiếu manifest / sai SHA / chuỗi gãy / không xác định được phụ thuộc / ghim không khôi phục được → CHẶN XÓA toàn bộ (an_toan = false).
 *  entries: [{ id, M | null, bytes, loi?, dangChay?, giu?, giuLyDo? }]. opts.vanTay: dấu vân tay trạng thái kho (CLI tính) – đưa vào mã kế hoạch.
 *  Trả { giu:[{id, lyDo[]}], xoa:[{id, lyDo, bytes}], diem:[…], diemBatBuoc:[id], chan:[], loi:[], an_toan, planSha, … }. */
export function retentionPlan(entries, { daily = 7, weekly = 4, monthly = 3, yearly = 0, yeuCauXacMinh = false, vanTay = null, _thuBoPhuThuoc = false } = {}) {   // GĐ 2.3.5: lệnh dọn dẹp truyền 7 / 4 / 6 / 1 + yeuCauXacMinh   // _thuBoPhuThuoc: CHỈ bộ thử – cố ý bỏ 1 phụ thuộc để chứng minh kiểm an toàn tự hủy
  const why = new Map(), mark = (id, r) => (why.get(id) || why.set(id, new Set()).get(id)).add(r), chan = [];
  const ok = entries.filter(e => e.M && e.M.complete === true && !e.loi && verifyManifestQuick(e.M));
  for (const e of entries) {
    if (e.giu) mark(e.id, 'giu-thu-cong' + (e.giuLyDo ? ': ' + e.giuLyDo : ''));
    if (e.dangChay) { mark(e.id, 'chu-ky-dang-chay'); continue; }
    if (!e.M) { mark(e.id, 'khong-co-manifest'); chan.push(`${e.id}: thiếu manifest (đang ghi dở / hỏng) – không xác định được phụ thuộc`); continue; }
    if (e.loi) { mark(e.id, 'ban-hong: ' + e.loi); chan.push(`${e.id}: ${e.loi}`); continue; }
    if (e.M.complete !== true) { mark(e.id, 'chua-hoan-tat'); chan.push(`${e.id}: manifest chưa hoàn tất`); continue; }
    if (!ok.includes(e)) { mark(e.id, 'chua-xac-minh-hoac-dinh-dang-cu'); chan.push(`${e.id}: chưa xác minh / định dạng cũ (chia phần 2.3.4) – xử lý thủ công`); } }
  const list = ok.map(e => ({ id: e.id, M: e.M })), points = [], pmap = new Map();
  for (const x of list) { try { const deps = restoreChain(list, x.id); const p = { id: x.id, at: Number(ns(x.M.markStart) / 1000000n), deps }; points.push(p); pmap.set(x.id, p); }
    catch (err) { mark(x.id, 'khong-khoi-phuc-duoc: ' + err.message.split(':')[0]); chan.push(`${x.id}: không dựng được chuỗi (${err.message.split(':')[0]})`); } }
  points.sort((a, b) => b.at - a.at);
  const chosen = new Map(); const pick = (p, r) => { if (!chosen.has(p.id)) chosen.set(p.id, new Set()); chosen.get(p.id).add(r); };
  if (points[0]) pick(points[0], 'diem-khoi-phuc-moi-nhat');
  // sửa lỗi QA 2.3.4.2: điểm mới nhất có thể CHƯA xác minh phạm vi tại mốc → luôn giữ thêm điểm ĐÃ XÁC MINH mới nhất (e.xacMinh = 'VERIFIED' từ xac-minh-pham-vi.json)
  { const tot = points.find(p => (entries.find(e => e.id === p.id) || {}).xacMinh === 'VERIFIED'); if (tot) pick(tot, 'diem-da-xac-minh-pham-vi-moi-nhat'); }
  { const nh = points.find(p => (entries.find(e => e.id === p.id) || {}).xacMinh === 'VERIFIED_NHOM'); if (nh) pick(nh, 'diem-xac-minh-theo-nhom-moi-nhat'); }   // GĐ 2.3.5
  for (const e of entries.filter(e => e.giu)) { const p = pmap.get(e.id); if (p) pick(p, 'giu-thu-cong' + (e.giuLyDo ? ': ' + e.giuLyDo : '')); else if (!e.dangChay) chan.push(`${e.id}: bản ghim GIU không khôi phục được – không thể bảo vệ phụ thuộc`); }
  for (const [n, key, tag] of [[daily, dayKey, 'ngay'], [weekly, weekKey, 'tuan'], [monthly, monthKey, 'thang'], [yearly, ms => new Date(ms + VN_MS).toISOString().slice(0, 4), 'nam']]) { const seen = new Set();
    for (const p of points) { const k = key(p.at); if (seen.has(k)) continue; if (seen.size >= n) break; seen.add(k); pick(p, `${tag} ${k}`); } }
  const sel = points.filter(p => chosen.has(p.id));
  for (const p of sel) for (const d of p.deps) mark(d, d === p.id ? 'diem: ' + [...chosen.get(p.id)].join(', ') : 'phu-thuoc-cua ' + p.id);
  if (_thuBoPhuThuoc) { const p = sel.find(x => x.deps.length > 1); if (p) why.delete(p.deps[0]); }
  const giuIds = new Set(why.keys()), xoa = entries.filter(e => !giuIds.has(e.id)).map(e => ({ id: e.id, lyDo: `ngoai-chinh-sach ${daily} ngày / ${weekly} tuần / ${monthly} tháng / ${yearly} năm, không là phụ thuộc của điểm cần giữ nào`, bytes: e.bytes || 0 }));
  // KIỂM AN TOÀN: sau khi xóa, MỌI điểm cần giữ (kể cả ghim) phải dựng lại được ĐÚNG chuỗi phụ thuộc; điểm mới nhất phải còn.
  const remain = list.filter(x => giuIds.has(x.id)), loi = [];
  for (const p of sel) { try { const d2 = restoreChain(remain, p.id); if (d2.join() !== p.deps.join()) loi.push(`${p.id}: chuỗi đổi sau dọn dẹp`); } catch (err) { loi.push(`${p.id}: ${err.message}`); } }
  if (points[0] && !giuIds.has(points[0].id)) loi.push('mất điểm khôi phục mới nhất');
  if (!points.length && xoa.length) loi.push('không có điểm khôi phục hợp lệ nào – không xóa');
  // GĐ 2.3.5: KHÔNG tự xóa khi chưa có chuỗi thay thế ĐÃ XÁC MINH (đầy đủ hoặc theo nhóm) trong số điểm được giữ
  if (yeuCauXacMinh && xoa.length && !sel.some(p => ['VERIFIED', 'VERIFIED_NHOM'].includes((entries.find(e => e.id === p.id) || {}).xacMinh))) loi.push('chưa có điểm khôi phục ĐÃ XÁC MINH nào được giữ – không xóa (chạy xác minh trước)');
  const giu = entries.filter(e => giuIds.has(e.id)).map(e => ({ id: e.id, lyDo: [...why.get(e.id)] }));
  const body = { xoa: xoa.map(x => x.id).sort(), giu: giu.map(x => x.id).sort(), vanTay };
  return { giu, xoa, diem: sel.map(p => ({ id: p.id, thoiDiem: new Date(p.at).toISOString(), ly: [...chosen.get(p.id)], phuThuoc: p.deps })), diemBatBuoc: sel.map(p => p.id),
    diemConLai: sel.length, tongDiemTruoc: points.length, giaiPhong: xoa.reduce((s, x) => s + x.bytes, 0), chan, an_toan: loi.length === 0 && chan.length === 0, loi, planSha: sha256(JSON.stringify(body)) };
}
const verifyManifestQuick = M => !M.phan && REQUIRED.every(k => k in M) && (!M.chuKy || (M.xacMinh && M.xacMinh.dat === true));
// ================= ĐIỀU PHỐI (dùng chung cho script và bộ thử – bộ thử chạy đúng mã mà script chạy) =================
const msOf = t => Number(ns(t) / 1000000n);
const tsFromNs = (Timestamp, x) => new Timestamp(Number(x / 1000000000n), Number(x % 1000000000n));
/** Kho tệp của 1 bản trong bộ nhớ (bộ thử). Script dùng thư mục thật với cùng giao diện: has / read / write / list / remove. */
export function memStore(init = {}) { const F = new Map(Object.entries(init)); return { F, has: n => F.has(n), read: n => F.get(n), write: (n, b) => { F.set(n, Buffer.from(b)); }, list: () => [...F.keys()].sort(), remove: n => F.delete(n), files: () => Object.fromEntries(F) }; }
const pack1 = (name, docs, key) => { const p = packParts(docs, key, Infinity)[0]; return { name: name + (key ? '.jsonl.enc' : '.jsonl'), buf: p.buf }; };
// GĐ 2.3.4.2: bản liền trước = bản HOÀN TẤT SAU CÙNG (endedAt), không phải mốc lớn nhất: chu kỳ toàn bộ có thể hoàn tất sau các gia tăng của chuỗi cũ
// có mốc lớn hơn mốc chu kỳ → gia tăng kế tiếp phải nối vào chu kỳ mới (chuỗi cũ dừng lại, được dọn theo điểm khôi phục).
// GĐ 2.3.5.4: bản vá chuỗi KHÔNG làm bản liền trước (gia tăng nối vào bản thật cuối cùng; restoreChain tự thay đoạn đã vá)
const latestComplete = (prevList, project) => [...prevList].filter(x => x.M.complete && x.M.project === project && !x.M.phan && !x.M.vaChuoi).sort((a, b) => (b.M.endedAt || 0) - (a.M.endedAt || 0) || cmp(ns(b.M.markStart), ns(a.M.markStart)))[0] || null;

/** SAO LƯU GIA TĂNG theo dấu thay đổi máy chủ _u. Không đủ điều kiện theo dõi → TỪ CHỐI (không bao giờ báo thành công thiếu dữ liệu). */
export async function incrRun(db, { project, prevList = [], key = '', commit = null, now = Date.now, rnd, Timestamp, FieldPath, batch = LO_DOC, budget = Infinity, smallMax = CHEP_DU_TOI_DA, extraFiles = {}, cauTruc = null, cauTrucHienTai = null } = {}) {
  const C = newCounter(), can = n => { if (C.total + n > budget) throw Error('het-ngan-sach-doc: không đủ ngân sách cho bước kế tiếp (' + (budget - C.total) + ' < ' + n + ') – bản gia tăng không ghi, chạy lại khi đủ ngân sách'); };
  can(3); const tuLuc = await gate(db, C);
  const prev = latestComplete(prevList, project); if (!prev) throw Error('chua-co-ban-toan-bo: chạy chu kỳ toàn bộ trước');
  const ok = prevList.filter(x => x.M.complete && x.M.project === project), chain = restoreChain(ok, prev.id), base = ok.find(x => x.id === chain[0]);
  const nen = base.M.vaChuoi && base.M.vaChuoi.nenGoc ? base.M.vaChuoi.nenGoc : base.M;   // GĐ 2.3.5.4: nền vá chuỗi → kiểm nền GỐC của đoạn đã vá
  if (!nen.chuKy || ns(nen.markPlan || nen.markStart) < ns(tuLuc)) throw Error('nen-truoc-theo-doi: chuỗi hiện tại dựa trên bản toàn bộ lập TRƯỚC khi bật theo dõi thay đổi (hoặc bản kiểu cũ) – chạy chu kỳ toàn bộ mới');
  const startedAt = now(), id = makeId('incr', startedAt, null, rnd); if (prevList.some(x => x.id === id)) throw Error('trung-id ' + id);
  const markStart = await serverMark(db); C.moc++; const sinceNs = ns(prev.M.markStart) - BigInt(CHONG_LECH_MS) * 1000000n, since = tsFromNs(Timestamp, sinceNs);
  const roots = (await db.listCollections()).map(c => c.id); C.list++;
  const docs = [], seen = new Set(), counts = {}, theoDoi = [], canhBao = [], chepDu = [];
  const add = (d, pat) => { if (seen.has(d.ref.path)) return; seen.add(d.ref.path); docs.push(rec(d)); counts[pat] = (counts[pat] || 0) + 1; };
  const ct = danhGiaCauTruc(cauTruc, startedAt);
  const unitsI = planUnits(roots, ct.hopLe ? ct.nhomNgoai : {});
  for (const u of unitsI) {
    if (u.loai === 'nhom' && u.ngoaiSoDo) {   // nhóm con ngoài sơ đồ (từ chứng nhận quét cấu trúc): có thể thiếu _u → chép đủ
      await readAllUnit(db, u, C, FieldPath, batch, { budget, onPage: ds => ds.forEach(d => add(d, patternOf(d.ref.path))) }); chepDu.push(u.id);
      theoDoi.push({ donVi: u.id, cach: 'chep-du', ngoaiSoDo: true }); canhBao.push(`ngoai-so-do: nhóm con "${u.ten}" (${u.mau.join(', ')}) chưa có trong sơ đồ – đã chép đủ; cần bổ sung sơ đồ + Rules`); continue; }
    if (u.loai === 'goc' && u.ten !== '_xoa') {
      let n = null; if (!u.ngoaiSoDo) { can(1); n = (await db.collection(u.ten).limit(smallMax + 1).count().get()).data().count; C.count += 1; }   // GĐ 2.3.4.3: đếm có giới hạn → đúng 1 lượt
      if (u.ngoaiSoDo || n <= smallMax) { await readAllUnit(db, u, C, FieldPath, batch, { budget, onPage: ds => ds.forEach(d => add(d, u.ten)) }); chepDu.push(u.ten);
        theoDoi.push({ donVi: u.id, cach: 'chep-du', ngoaiSoDo: !!u.ngoaiSoDo }); if (u.ngoaiSoDo) canhBao.push(`ngoai-so-do: collection gốc "${u.ten}" chưa có trong sơ đồ – đã chép đủ; cần bổ sung sơ đồ + Rules`); continue; } }
    for (const d of await readChanged(db, u, since, C, FieldPath, batch, budget)) { const pat = patternOf(d.ref.path);
      if (!inUnit(u, d.ref.path)) canhBao.push(`ngoai-so-do: ${d.ref.path} (mẫu ${pat}) thuộc nhóm ${u.ten} nhưng ngoài sơ đồ – đã sao lưu`); add(d, u.loai === 'goc' ? u.ten : pat); }
    theoDoi.push({ donVi: u.id, cach: 'dau-thay-doi-may-chu (_u > mốc bản trước − 60 s)', ngoaiSoDo: false });
  }
  if (C.total > budget) throw Error('het-ngan-sach-doc');
  can(1); const markEnd = await serverMark(db); C.moc++;
  const parts = packParts(docs, key), files = {}; for (const p of parts) files[p.name] = p.buf; for (const [n, b] of Object.entries(extraFiles)) files[n] = b;
  const M = { id, version: VERSION, schema: SCHEMA, project, kind: 'incr', startedAt, endedAt: now(), markStart, markEnd, prev: prev.id, since: enc(since), commit,
    collections: [...new Set([...roots, ...chepDu])].sort(), chepDu, theoDoi, canhBao, counts, docs: docs.length, reads: C.total, docLuot: { ...C, total: C.total }, encrypted: !!key,
    encryption: key ? 'AES-256-GCM, khóa dẫn xuất scrypt từ SAO_LUU_KHOA (không lưu khóa)' : 'không', theoDoiTuLuc: tuLuc,
    parts: parts.map(p => ({ name: p.name, docs: p.docs, sha256: sha256(p.buf) })), sha256: Object.fromEntries(Object.entries(files).map(([n, b]) => [n, sha256(b)])), complete: true,
    phamVi: { cauTruc: ct, soDoSha: SO_DO_SHA, mau: [...new Set([...mauCuaDonVi(unitsI), ...roots])].sort() } };
  // trạng thái: chứng minh phạm vi TẠI MỐC cần lần quét bắt đầu sau mốc (thường có ở lần quét định kỳ sau – sao-luu.mjs --kieu quet-cau-truc xác minh lại các điểm)
  const chainMs = [...chain.map(cid => ok.find(x => x.id === cid).M), M]; let v = xacMinhPhamVi(chainMs, cauTrucHienTai);
  // GĐ 2.3.4.3: VERIFIED theo MẪU chưa đủ – cần kiểm theo ĐƯỜNG DẪN (sao-luu.mjs --kieu quet-cau-truc nạp cả chuỗi để kiểm) → lúc tạo bản: UNVERIFIED
  if (v.trangThai === 'VERIFIED') v = { ...v, trangThai: 'UNVERIFIED', lyDo: 'phạm vi mẫu đạt – chờ kiểm kê theo đường dẫn (cha ảo) ở lần kiểm kê sau mốc' };
  M.xacMinhPhamVi = v; M.trangThai = v.trangThai === 'INCOMPLETE' ? 'INCOMPLETE' : v.trangThai === 'UNVERIFIED' ? 'UNVERIFIED' : canhBao.length ? 'COMPLETE_WITH_WARNINGS' : 'COMPLETE_VERIFIED';
  if (v.trangThai !== 'VERIFIED') canhBao.push('chua-xac-minh-pham-vi-tai-moc: ' + v.lyDo);
  return { id, M, files };
}

/** CHU KỲ TOÀN BỘ – bước 1: lập KẾ HOẠCH CỐ ĐỊNH (mã chu kỳ, mốc, sơ đồ, danh sách đơn vị đã sắp xếp 1 lần, ước tính, SHA-256 kế hoạch). */
export async function cycleStart(db, { project, store, perPart = PART_DOCS, batch = LO_DOC, commit = null, now = Date.now, rnd, cauTruc = null, budget = Infinity } = {}) {
  if (store.has('ke-hoach.json')) throw Error('da-co-ke-hoach: thư mục chu kỳ đã có kế hoạch – dùng cycleStep để tiếp tục');
  if (budget < 3) throw Error('ngan-sach-qua-nho: lập kế hoạch cần ≥ 3 lượt đọc (cổng + mốc + liệt kê gốc)');
  const C = newCounter(), tuLuc = await gate(db, C), startedAt = now(), cycleId = makeId('chu-ky', startedAt, null, rnd);
  const markStart = await serverMark(db); C.moc++; const roots = (await db.listCollections()).map(c => c.id); C.list++;
  const ct = danhGiaCauTruc(cauTruc, startedAt), units = planUnits(roots, ct.hopLe ? ct.nhomNgoai : {}), uocTinh = {};
  // ước tính số tài liệu (đếm 1 lượt / 1.000 tài liệu) – BỎ QUA nếu ngân sách không đủ (không vượt ngân sách chỉ để ước tính)
  if (C.total + units.length <= budget) for (const u of units) { const n = (await (u.loai === 'goc' ? db.collection(u.ten) : db.collectionGroup(u.ten)).limit(1000).count().get()).data().count; C.count += 1; uocTinh[u.id] = n; if (C.total >= budget) break; }   // đếm tới 1.000 = đúng 1 lượt (≥1.000 ghi 1.000)
  const coUoc = units.every(u => u.id in uocTinh);
  const body = { cycleId, version: VERSION, schema: SCHEMA, project, startedAt, markStart, theoDoiTuLuc: tuLuc, roots: [...new Set([...SO_DO.goc, ...roots])].sort(), units, uocTinh: coUoc ? uocTinh : null,
    perPart, batch, soPhanDuKien: coUoc ? units.reduce((s, u) => s + Math.max(1, Math.ceil(uocTinh[u.id] / perPart)), 0) : null, commit, docLuotLapKeHoach: { ...C, total: C.total }, soDoSha: SO_DO_SHA, cauTruc: ct };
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
export async function cycleStep(db, { store, key = '', budget = Infinity, Timestamp, FieldPath, now = Date.now, ngatSauLo = Infinity, cauTrucHienTai = null } = {}) {
  if (store.has('manifest.json')) { const M0 = JSON.parse(store.read('manifest.json').toString('utf8')); return { trangThai: 'da-xong', trangThaiChuan: M0.trangThai || (M0.complete ? 'COMPLETE_WITH_WARNINGS' : 'INCOMPLETE'), reads: 0 }; }
  const plan = JSON.parse(store.read('ke-hoach.json').toString('utf8')); { const { planSha, ...b } = plan; if (sha256(JSON.stringify(b)) !== planSha) throw Error('ke-hoach-bi-sua'); }
  if (budget < NGAN_SACH_TOI_THIEU) return { trangThai: 'tam-dung', trangThaiChuan: 'PAUSED', lyDo: 'ngan-sach-qua-nho', khongTienTrien: true, reads: 0, canToiThieu: NGAN_SACH_TOI_THIEU };
  const C = newCounter(); let { ui, cur, next } = resumeState(store, plan), lo = 0;
  const flush = (u, docs, start, end, het, CC) => { const f = pack1(`phan-${String(next).padStart(4, '0')}`, docs, key);
    store.write(f.name, f.buf);                                                        // dữ liệu trước …
    store.write(`phan-${String(next).padStart(4, '0')}.json`, Buffer.from(JSON.stringify({ cycleId: plan.cycleId, planSha: plan.planSha, partId: `${plan.cycleId}#${next}`, index: next, unit: u.id,
      cursorStart: start, cursorEnd: end, het, docsRead: docs.length, docsSaved: docs.length, thieuDau: docs.filter(x => !x.d || x.d[TRUONG_DAU] === undefined).map(x => x.p).slice(0, 20), soThieuDau: docs.filter(x => !x.d || x.d[TRUONG_DAU] === undefined).length, file: f.name, sha256: sha256(f.buf), xongLuc: now(), docLuot: CC }, null, 1)));   // … mô tả (dấu hoàn tất phần) sau
    next++; };
  for (; ui < plan.units.length; ui++) { const u = plan.units[ui]; let buf = [], start = cur, CC = 0;
    const r = await readAllUnit(db, u, C, FieldPath, plan.batch, { from: cur, budget, onPage: async (docs, end, lim) => {
      if (++lo > ngatSauLo) throw Error('gian-doan-gia-lap: mất kết nối giữa chừng');
      for (const d of docs) buf.push(rec(d)); CC += Math.max(1, docs.length);
      if (buf.length >= plan.perPart && docs.length === lim) { flush(u, buf, start, end, false, CC); buf = []; start = end; CC = 0; } } });
    if (!r.het) { if (buf.length || start !== r.cur) flush(u, buf, start, r.cur, false, CC); return { trangThai: 'tam-dung', trangThaiChuan: 'PAUSED', khongTienTrien: C.total === 0, lyDo: r.ngung, reads: C.total, docLuot: { ...C, total: C.total }, donVi: u.id, phanDaXong: next - 1 }; }
    flush(u, buf, start, r.cur, true, CC); cur = null; }
  // ---- BẮT KỊP (GĐ 2.3.4.2 – sửa P0-06): NHIỀU VÒNG; mỗi vòng = mốc đầu vòng + thay đổi _u > (mốc vòng trước − 60 s) ở MỌI đơn vị + collection gốc mới.
  //      Phân trang CÓ NGÂN SÁCH (không còn Infinity), checkpoint BỀN sau MỖI trang (bat-kip-tien-do.json + phần bat-kip-NNNN). Hết ngân sách → PAUSED,
  //      chạy lại tiếp tục đúng chỗ. Vòng thu ≤ ngưỡng → vòng cuối; mốc khôi phục = mốc đầu vòng cuối.
  if (!store.has('bat-kip.json')) {
    const CB = newCounter(), TD = 'bat-kip-tien-do.json', left = () => budget - C.total - CB.total;
    for (const n of store.list()) { const m = n.match(/^bat-kip-(\d{4})\.(jsonl|jsonl\.enc)$/); if (m && !store.has(`bat-kip-${m[1]}.json`)) store.remove(n); }   // phần dở dang (mất điện giữa 2 lệnh ghi)
    let td = store.has(TD) ? JSON.parse(store.read(TD).toString('utf8')) : null;
    if (td && td.phan) td.phan = td.phan.filter(x => store.has(x.file));
    const save = () => store.write(TD, Buffer.from(JSON.stringify(td, null, 1)));
    const pause = lyDo => { td && (td.luot = (td.luot || 0) + CB.total) && save(); addC(C, CB); return { trangThai: 'tam-dung', trangThaiChuan: 'PAUSED', lyDo, giaiDoan: 'bat-kip', vong: td && td.vong, reads: C.total, docLuot: { ...C, total: C.total }, khongTienTrien: C.total === 0, phanDaXong: next - 1 }; };
    const flushBk = docs => { if (!docs.length) return; const k = td.phan.length + 1, nm = `bat-kip-${String(k).padStart(4, '0')}`, f = pack1(nm, docs, key); store.write(f.name, f.buf);
      store.write(nm + '.json', Buffer.from(JSON.stringify({ cycleId: plan.cycleId, planSha: plan.planSha, index: k, vong: td.vong, file: f.name, sha256: sha256(f.buf), docs: docs.length })));
      td.phan.push({ file: f.name, sha256: sha256(f.buf), docs: docs.length, vong: td.vong }); };
    const newRound = async () => { if (left() < 2) return false; const mark = await serverMark(db); CB.moc++; const roots = (await db.listCollections()).map(c => c.id); CB.list++;
      const sinceNs = (td ? ns(td.mark) : ns(plan.markStart)) - BigInt(CHONG_LECH_MS) * 1000000n, moi = roots.filter(r => !plan.roots.includes(r));
      td = { vong: td ? td.vong + 1 : 1, mark, moc0: td ? td.mark : plan.markStart, since: enc(tsFromNs(Timestamp, sinceNs)), moi, moiAll: [...new Set([...(td ? td.moiAll : []), ...moi])], ui: 0, mi: 0, cursor: null, docsVong: 0,
        phan: td ? td.phan : [], canhBao: td ? td.canhBao : [], luot: td ? td.luot : 0 }; save(); return true; };
    // hội tụ: chỉ đếm tài liệu THỰC SỰ đổi sau mốc vòng trước (đọc lại trong cửa sổ chống lệch giờ 60 s không tính) – tránh vòng lặp vô ích khi dữ liệu không đổi
    const moi = ds => { const m0 = ns(td.moc0 || plan.markStart); return ds.filter(d => { const u = d.updateTime; return !u || BigInt(u.seconds) * 1000000000n + BigInt(u.nanoseconds) > m0; }).length; };
    if (!td && !await newRound()) return pause('ngan-sach-qua-nho');
    for (;;) {
      while (td.mi < td.moi.length) { const ten = td.moi[td.mi];
        const r = await readAllUnit(db, { loai: 'goc', ten }, CB, FieldPath, plan.batch, { from: td.cursor, budget: budget - C.total, onPage: (ds, cur) => { flushBk(ds.map(rec)); td.docsVong += moi(ds); td.cursor = cur; save(); } });
        if (!r.het) return pause('ngan-sach');
        if (!td.canhBao.some(c => c.includes(`"${ten}"`))) td.canhBao.push(`collection-moi-trong-chu-ky: "${ten}" xuất hiện sau khi lập kế hoạch – đã chép đủ ở phần bắt kịp`);
        td.mi++; td.cursor = null; save(); }
      while (td.ui < plan.units.length) { const u = plan.units[td.ui];
        const r = await readChangedPaged(db, u, dec(td.since, { Timestamp }), CB, FieldPath, plan.batch, { from: td.cursor, budget: budget - C.total, Timestamp,
          onPage: (ds, cur) => { if (++lo > ngatSauLo) throw Error('gian-doan-gia-lap: mất kết nối giữa chừng (bắt kịp)'); flushBk(ds.map(rec)); td.docsVong += moi(ds); td.cursor = cur; save(); } });
        if (!r.het) return pause('ngan-sach');
        td.ui++; td.cursor = null; save(); }
      if (td.docsVong <= Math.max(2 * plan.batch, NGUONG_VONG_BAT_KIP)) break;
      if (td.vong >= VONG_BAT_KIP_TOI_DA) { if (!td.canhBao.some(c => /khong-hoi-tu/.test(c))) td.canhBao.push(`bat-kip-khong-hoi-tu: sau ${td.vong} vòng vẫn còn nhiều thay đổi – mốc khôi phục = đầu vòng cuối, tài liệu đổi trong vòng cuối có thể thành xung đột`); save(); break; }
      if (!await newRound()) return pause('ngan-sach');
    }
    if (left() < 1) return pause('ngan-sach');
    const markEnd = await serverMark(db); CB.moc++; td.luot = (td.luot || 0) + CB.total; addC(C, CB);
    store.write('bat-kip.json', Buffer.from(JSON.stringify({ cycleId: plan.cycleId, planSha: plan.planSha, mark: td.mark, markEnd, since: td.since, vong: td.vong, collectionMoi: td.moiAll, canhBao: td.canhBao,
      phan: td.phan, docs: td.phan.reduce((x, y) => x + y.docs, 0), het: true, docLuot: { doc: td.luot, rong: 0, list: 0, count: 0, moc: 0, total: td.luot } }, null, 1)));
  }
  // ---- XÁC MINH rồi mới đánh dấu HOÀN TẤT ----
  const files = Object.fromEntries(store.list().map(n => [n, store.read(n)])), V = verifyCycle(files);
  let nap = null; if (!V.errs.length) { try { nap = loadCycle(files, key); } catch (e) { V.errs.push(e.message); } }
  if (V.errs.length) { store.write('loi-xac-minh.json', Buffer.from(JSON.stringify(V.errs, null, 1))); return { trangThai: 'loi-xac-minh', trangThaiChuan: 'FAILED', loi: V.errs, reads: C.total }; }
  const metas = V.metas, bk = V.bk, counts = {}; for (const d of nap.docs) { const k = d.p.split('/').length === 2 ? rootOf(d.p) : patternOf(d.p); counts[k] = (counts[k] || 0) + 1; }
  const partsL = [...metas.map(m => ({ name: m.file, docs: m.docsSaved, sha256: m.sha256 })), ...(bk.phan || [{ file: bk.file, docs: bk.docs, sha256: bk.sha256 }]).map(x => ({ name: x.file, docs: x.docs, sha256: x.sha256 }))];
  // TRẠNG THÁI (GĐ 2.3.4.2 – P0-05): COMPLETE_VERIFIED chỉ khi PHẠM VI đã được chứng minh bằng chứng nhận QUÉT CẤU TRÚC còn hạn, đúng sơ đồ, và không có cảnh báo.
  // Có chứng nhận MỚI HƠN (truyền vào cauTrucHienTai) phát hiện nhóm ngoài kế hoạch → INCOMPLETE (không dùng làm nền khôi phục).
  const ctP = plan.cauTruc || { hopLe: false, lyDo: 'kế hoạch lập trước GĐ 2.3.4.2' }, canhBaoPhamVi = [];
  const soThieuDau = metas.reduce((x, m) => x + (m.soThieuDau || 0), 0);
  if (soThieuDau) canhBaoPhamVi.push(`thieu-dau-thay-doi: ${soThieuDau} tài liệu KHÔNG có _u (vd ${metas.flatMap(m => m.thieuDau || []).slice(0, 3).join(', ')}) – chu kỳ này đã chép đủ, nhưng bản GIA TĂNG sau không thấy thay đổi của chúng: chạy bat-theo-doi.mjs để gắn dấu`);
  if (plan.units.some(u => u.ngoaiSoDo)) canhBaoPhamVi.push('co-du-lieu-ngoai-so-do: ' + plan.units.filter(u => u.ngoaiSoDo).map(u => u.id).join(', ') + ' – đã sao lưu, cần bổ sung sơ đồ + Rules');
  // Sửa lỗi QA 2.3.4.2 #1: KHÔNG suy "đã xác minh" từ chứng nhận lập TRƯỚC mốc. Phạm vi tại mốc P (= đầu vòng bắt kịp cuối) chỉ được chứng minh bằng lần quét
  // bắt đầu SAU P (cauTrucHienTai) – nếu không có: UNVERIFIED (dữ liệu chép đủ theo kế hoạch, nhưng KHÔNG dùng làm điểm khôi phục đã xác minh cho tới khi quét lại).
  const mauCK = [...new Set([...mauCuaDonVi(plan.units), ...plan.roots, ...(bk.collectionMoi || [])])].sort();
  let vXM = xacMinhPhamVi([{ markStart: bk.mark, phamVi: { mau: mauCK } }], cauTrucHienTai);
  if (vXM.trangThai === 'VERIFIED') { const dd = cauTrucHienTai && cauTrucHienTai.phienBan === KIEM_KE_PHIEN_BAN && cauTrucHienTai.duongDan;   // GĐ 2.3.4.3: kiểm theo đường dẫn ngay nếu có kiểm kê sau mốc
    if (!dd) vXM = { ...vXM, trangThai: 'UNVERIFIED', lyDo: 'phạm vi mẫu đạt – chờ kiểm kê theo đường dẫn (cha ảo) ở lần kiểm kê sau mốc' };
    else { const Bx = buildState([{ id: plan.cycleId, M: { markStart: bk.mark, kind: 'full', collections: [...new Set([...plan.roots, ...bk.collectionMoi])] }, docs: nap.docs }]), k = kiemTheoDuongDan(Bx, dd);
      if (k.thieu.length || k.khac.length) vXM = { ...vXM, trangThai: 'INCOMPLETE', lyDo: `kiểm kê độc lập: ${k.thieu.length} tài liệu có tại mốc nhưng thiếu trong bản sao, ${k.khac.length} khác phiên bản` }; else vXM = { ...vXM, phienBan: KIEM_KE_PHIEN_BAN }; } }
  if (vXM.trangThai === 'INCOMPLETE') canhBaoPhamVi.push('thieu-pham-vi: ' + vXM.lyDo); else if (vXM.trangThai !== 'VERIFIED') canhBaoPhamVi.push('chua-xac-minh-pham-vi-tai-moc: ' + vXM.lyDo);
  const canhBaoKhac = canhBaoPhamVi.filter(c => !/^chua-xac-minh-pham-vi|^thieu-pham-vi/.test(c)).length + bk.canhBao.length;
  const trangThai = vXM.trangThai === 'INCOMPLETE' ? 'INCOMPLETE' : vXM.trangThai !== 'VERIFIED' ? 'UNVERIFIED' : canhBaoKhac ? 'COMPLETE_WITH_WARNINGS' : 'COMPLETE_VERIFIED';
  const docLuot = addC(newCounter(), plan.docLuotLapKeHoach); for (const m of metas) docLuot.doc += m.docLuot; addC(docLuot, bk.docLuot);
  const M = { id: plan.cycleId, version: VERSION, schema: SCHEMA, project: plan.project, kind: 'full', chuKy: true, startedAt: plan.startedAt, endedAt: now(),
    markPlan: plan.markStart, markStart: bk.mark, markEnd: bk.markEnd, prev: null, commit: plan.commit, collections: [...new Set([...plan.roots, ...bk.collectionMoi])].sort(), counts,
    docs: partsL.reduce((s, p) => s + p.docs, 0), docTaiMoc: nap.docs.length, soPhan: metas.length, soPhanDuKien: plan.soPhanDuKien, canhBao: [...bk.canhBao, ...canhBaoPhamVi], theoDoiTuLuc: plan.theoDoiTuLuc, vongBatKip: bk.vong || 1,
    trangThai, xacMinhPhamVi: vXM, phamVi: { cauTruc: plan.cauTruc || null, soDoSha: SO_DO_SHA, ngoaiSoDo: plan.units.filter(u => u.ngoaiSoDo).map(u => u.id), mau: mauCK },
    reads: docLuot.doc + docLuot.rong + docLuot.list + docLuot.count + docLuot.moc, encrypted: !!key, encryption: key ? 'AES-256-GCM, khóa dẫn xuất scrypt từ SAO_LUU_KHOA (không lưu khóa)' : 'không',
    parts: partsL, sha256: Object.fromEntries(Object.entries(files).filter(([n]) => n !== 'loi-xac-minh.json').map(([n, b]) => [n, sha256(b)])),
    xacMinh: { dat: true, luc: now(), kiem: ['kế hoạch + SHA', `phần 1..${metas.length} liên tục, không trùng`, 'cùng mã chu kỳ / kế hoạch', 'con trỏ nối tiếp từng đơn vị', 'đủ đơn vị theo kế hoạch', 'SHA-256 từng tệp', 'giải mã + số tài liệu từng phần', 'không trùng tài liệu giữa các phần', 'bắt kịp đã xong (không còn thay đổi chưa xử lý tới mốc)'] },
    complete: trangThai !== 'INCOMPLETE' };
  store.write('manifest.json', Buffer.from(JSON.stringify(M, null, 1)));                // dấu hoàn tất ghi SAU CÙNG
  return { trangThai: M.complete ? 'xong' : 'chua-day-du', trangThaiChuan: trangThai, M, reads: C.total };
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
async function readAll(db, T, mau) { const R = await readAllDocs(db, { FieldPath: T.FieldPath, mau }); return { map: R.map, reads: R.C.total }; }
export const KHOA_HET_HAN_MS = 10 * 60e3;
/** Khóa đích khôi phục (sửa lỗi QA 2.3.4.2 #3): tài liệu KHOA_KP/khoa tạo bằng create() (lỗi nếu đã có) – 2 tiến trình cùng đích → tiến trình sau mã 10.
 *  Khóa hết hạn (tiến trình chết, không cập nhật quá khoaHetHanMs) được TIẾP QUẢN bằng update có tiền điều kiện updateTime. Mỗi lô ghi kèm cập nhật khóa với
 *  tiền điều kiện updateTime của khóa → nếu tiến trình khác đã tiếp quản, lô của tiến trình cũ thất bại nguyên tử. */
/** GĐ 2.3.5.4 – đối soát đích theo lô: đọc lại (getAll) đúng các đường dẫn kế hoạch từ vị trí tuVi, so nội dung + kiểu; hết ngân sách đọc → tamDung với vị trí.
 *  Phát hiện THỪA bằng đếm tập hợp (count() theo collection id, 1 lượt / 1.000 mục) – không phải duyệt lại cả cây. */
async function doiSoatTheoLo(db, { ghi, khoa, tuVi = 0, loiTruoc = 0, lo = 300, nganSachDich = null, T }) {
  const sai = [], conLai = () => nganSachDich ? nganSachDich.conLai() : Infinity; let i = tuVi, dem = null;
  while (i < ghi.length) { const k = Math.min(lo, ghi.length - i, conLai()); if (k < 1) return { sai, den: i, tamDung: true };
    const phan = ghi.slice(i, i + k), sn = await db.getAll(...phan.map(x => db.doc(x.path))); nganSachDich && nganSachDich.dung(k, 'doi-soat-dich');
    phan.forEach((x, j) => { const s = sn[j]; if (!s.exists) sai.push({ path: x.path, loi: 'thieu' }); else { const v = enc(s.data()); if (!same(x.data, v)) sai.push({ path: x.path, loi: kieuSach(x.data) !== kieuSach(v) ? 'khac-kieu' : 'khac-noi-dung' }); } });
    i += k; }
  // đếm tập hợp: số tài liệu theo collection id ở đích (trừ khóa khôi phục) phải = kế hoạch
  const theoCol = new Map(); for (const x of ghi) { const c = x.path.split('/').slice(-2, -1)[0]; theoCol.set(c, (theoCol.get(c) || 0) + 1); }
  dem = {}; for (const [c, nKh] of theoCol) { const can = Math.max(1, Math.ceil(nKh / 1000)); if (conLai() < can) return { sai, den: i, tamDung: true, dem };
    const r = await db.collectionGroup(c).count().get(); nganSachDich && nganSachDich.dung(can, 'doi-soat-dem'); const nDich = r.data().count - (c === KHOA_KP.split('/').pop() ? 1 : 0);
    dem[c] = { keHoach: nKh, dich: nDich }; if (nDich !== nKh) sai.push({ path: c + '/*', loi: nDich > nKh ? `thua ${nDich - nKh} tài liệu (đếm tập hợp)` : `thieu ${nKh - nDich} tài liệu (đếm tập hợp)` }); }
  return { sai, den: i, tamDung: false, dem }; }
async function layKhoa(db, T, { ke, khoaHetHanMs, nsGhi = null, nsDoc = null }) {
  // GĐ 2.3.5.4: mọi lệnh ghi khóa tính vào NGÂN SÁCH GHI (kiểm TRƯỚC khi gửi); khóa ở trạng thái PAUSED / DOI_SOAT của CHÍNH kế hoạch này (cùng ke)
  // được tiếp quản ngay (tiếp tục qua nhiều ngày hạn mức) – khóa của kế hoạch khác chỉ tiếp quản khi hết hạn.
  const ref = db.doc(KHOA_KP + '/khoa'), info = { pid: process.pid, ke, batDau: Date.now(), luc: Date.now(), trangThai: 'DANG_GHI' };
  const doc1 = () => { if (nsDoc) { if (nsDoc.conLai() < 1) throw Object.assign(Error('het-ngan-sach-doc: đọc khóa đích'), { code: 'HET_NGAN_SACH' }); nsDoc.dung(1, 'khoa'); } };
  if (nsGhi && !nsGhi.xin(1)) return { hetNganSach: true };
  let tiepTuc = null;
  try { await ref.create(info); nsGhi && nsGhi.dung(1, 'khoa'); } catch (e) { if (e.code !== 6 && !/ALREADY_EXISTS/.test(e.message)) throw e;
    doc1(); const s = await ref.get(), d = s.exists ? s.data() : {}, cuaMinh = d.ke === ke && ['PAUSED', 'DOI_SOAT'].includes(d.trangThai);
    if (s.exists && !cuaMinh && Date.now() - (d.luc || 0) <= khoaHetHanMs) return { loi: `đích đang được tiến trình khác khôi phục (pid ${d.pid}, cập nhật ${new Date(d.luc).toISOString()})` };
    if (nsGhi && !nsGhi.xin(1)) return { hetNganSach: true };
    try { await ref.update({ ...info, tiepQuan: s.exists ? d.pid : null, daGhi: d.daGhi || 0, cuoi: d.cuoi || null, doiSoatDen: d.doiSoatDen || 0 }, { lastUpdateTime: s.updateTime }); nsGhi && nsGhi.dung(1, 'khoa'); }
    catch { return { loi: 'tiếp quản khóa hết hạn thất bại – tiến trình khác vừa giành khóa' }; }
    if (cuaMinh) tiepTuc = { daGhi: d.daGhi || 0, cuoi: d.cuoi || null, trangThai: d.trangThai, doiSoatDen: d.doiSoatDen || 0, loiDoiSoat: d.loiDoiSoat || 0 }; }
  doc1(); const s = await ref.get(); return { ref, u: s.updateTime, tiepTuc };
}
/** Khôi phục. mode 'A' (vào CSDL TRỐNG, cô lập, đúng thời điểm) | 'B' (bổ sung vào CSDL đang chạy). write=false → CHẠY THỬ (mặc định).
 *  phamVi: kết quả xacMinhPhamVi của điểm khôi phục – INCOMPLETE luôn chặn; khác VERIFIED chặn trừ khi chapNhanChuaXacMinh (báo rõ trong kết quả).
 *  luuTienDo(obj): checkpoint bền (CLI ghi tệp). Trả { mode, moc, chuoi, keHoach, xungDot, daGhi, doiSoat, exit, checkpoint }.
 *  exit: 0 đạt · 3 chuỗi / đích / phạm vi không hợp lệ · 4 gián đoạn giả lập · 5 còn xung đột · 6 đối soát sai · 7 XUNG ĐỘT GHI ĐỒNG THỜI (đã dừng, giữ dữ liệu) · 10 đích bị khóa. */
export async function restoreRun(db, { sets, mode = 'A', approval = {}, write = false, T, stopAfter = Infinity, batchSize = 400, phamVi = null, chapNhanChuaXacMinh = false,
  khoaHetHanMs = KHOA_HET_HAN_MS, luuTienDo = null, kiemKe = null, nganSachDich = null, truocDoiSoat = null, nganSachGhi = null, nganSachXoa = null, doiSoatLo = 300 } = {}) {
  const B = buildState(sets), rep = { mode, moc: nsIso(B.P), chuoi: sets.map(s => s.id), ghiChu: B.notes, exit: 0 };
  const mauChuoi = [...new Set(sets.flatMap(x => (x.M && x.M.phamVi && x.M.phamVi.mau) || []))];
  // GĐ 2.3.4.3 – CỔNG THEO ĐƯỜNG DẪN trước khi chạm vào đích: điểm VERIFIED theo mẫu chưa đủ. Phải có KIỂM KÊ CÂY phiên bản 3 (kiemKe.duongDan hoặc
  // phamVi._duongDan) và mọi tài liệu có tại mốc phải nằm trong trạng thái bản sao đúng phiên bản. Chứng nhận / kết quả xác minh kiểu cũ → UNVERIFIED.
  const dd = (kiemKe && kiemKe.phienBan === KIEM_KE_PHIEN_BAN && !kiemKe.loiKiemKe && kiemKe.duongDan) || (phamVi && phamVi._duongDan) || null;
  if (phamVi && phamVi.trangThai === 'VERIFIED') {
    if (!dd) phamVi = { ...phamVi, trangThai: 'UNVERIFIED', lyDo: 'kết quả xác minh kiểu cũ (chỉ theo mẫu, ≤ 2.3.4.2) – chưa kiểm kê cây theo đường dẫn gồm cha ảo; chạy kiểm kê lại' + (kiemKe && kiemKe.loiKiemKe ? ' (' + kiemKe.loiKiemKe + ')' : '') };
    else { const k = kiemTheoDuongDan(B, dd); rep.theoDuongDan = { kiem: k.kiem, thieu: k.thieu.length, khac: k.khac.length, taoSauMoc: k.taoSauMoc };
      if (k.thieu.length || k.khac.length) phamVi = { ...phamVi, trangThai: 'INCOMPLETE', thieuDuongDan: k.thieu.slice(0, 50), khacDuongDan: k.khac.slice(0, 50),
        lyDo: `kiểm kê độc lập: ${k.thieu.length} tài liệu có tại mốc nhưng thiếu trong bản sao${k.thieu.length ? ' (vd ' + k.thieu.slice(0, 3).join(', ') + ')' : ''}, ${k.khac.length} khác phiên bản` };
      else phamVi = { ...phamVi, phienBan: KIEM_KE_PHIEN_BAN, ...(kiemKe && kiemKe.cachKiem === 'nhom' ? { trangThai: 'VERIFIED_NHOM', mucXacMinh: 'NHOM', lyDo: 'đối chiếu theo nhóm sau mốc đạt – ' + kiemKe.gioiHan } : { mucXacMinh: 'DAY_DU' }) }; } }
  if (phamVi) { rep.phamVi = phamVi;
    if (phamVi.trangThai === 'INCOMPLETE') { rep.exit = 3; rep.loi = 'PHẠM VI KHÔNG ĐỦ – ' + phamVi.lyDo + ' – không khôi phục từ điểm này'; return rep; }
    if (!['VERIFIED', 'VERIFIED_NHOM'].includes(phamVi.trangThai) && !chapNhanChuaXacMinh) { rep.exit = 3; rep.loi = 'ĐIỂM CHƯA XÁC MINH PHẠM VI TẠI MỐC – ' + phamVi.lyDo + ' (quét cấu trúc lại, hoặc --chap-nhan-chua-xac-minh để khôi phục THỬ, kết quả không được coi là đã xác minh)'; return rep; }
    if (phamVi.trangThai === 'VERIFIED_NHOM') rep.canhBaoPhamVi = 'Điểm XÁC MINH THEO NHÓM (không phải đầy đủ): ' + MUC_XAC_MINH.VERIFIED_NHOM;
    else if (phamVi.trangThai !== 'VERIFIED') rep.canhBaoPhamVi = 'KHÔI PHỤC TỪ ĐIỂM CHƯA XÁC MINH – không dùng làm bằng chứng'; }
  const ke = sha256(JSON.stringify(sets.map(x => x.id)) + rep.moc);
  // GĐ 2.3.5.4: khóa được GIỮ khi tạm dừng (PAUSED / DOI_SOAT) – đích KHÔNG mở lại khi chưa ghi đủ + đối soát xong; xóa khóa tính vào ngân sách XÓA.
  let khoa = null, giuKhoa = false; const traKhoa = async () => { if (khoa && khoa.ref && !giuKhoa) { if (nganSachXoa && !nganSachXoa.xin(1)) { rep.canhBaoKhoa = 'hết ngân sách xóa – khóa đích chưa gỡ (hết hạn sau ' + khoaHetHanMs + ' ms hoặc gỡ ngày sau)'; return; }
    try { await khoa.ref.delete(); nganSachXoa && nganSachXoa.dung(1, 'khoa'); } catch {} khoa = null; } };
  const hetGhi = () => { rep.exit = 11; rep.trangThaiChuan = 'PAUSED'; rep.loi = 'PAUSED – hết ngân sách GHI của ngày hạn mức (America/Los_Angeles) – chạy lại cùng lệnh (ngày sau) để tiếp tục từ khóa đích; đích giữ khóa, KHÔNG mở lại'; return rep; };
  if (write) { khoa = await layKhoa(db, T, { ke, khoaHetHanMs, nsGhi: nganSachGhi, nsDoc: nganSachDich }); if (khoa.hetNganSach) { khoa = null; return hetGhi(); } if (khoa.loi) { rep.exit = 10; rep.loi = khoa.loi; khoa = null; return rep; }
    if (khoa.tiepTuc) rep.tiepTucTuKhoa = khoa.tiepTuc; }
  try {
  let ghi, conflicts, before = null, cur = null;
  if (mode === 'A') {
    const pid = T.projectId || db.projectId; if (pid && sets.some(x => x.M && x.M.project === pid)) { rep.exit = 3; rep.loi = 'đích A trùng project nguồn – chế độ A chỉ khôi phục vào CSDL CÔ LẬP'; return rep; }
    const pl = planEmpty(B); ghi = [...pl.ghi].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0); conflicts = pl.xungDot; rep.keHoach = { ghi: ghi.length, khongCoTaiMoc: pl.khongCo };
    // GĐ 2.3.5.4: tiếp tục kế hoạch CỦA CHÍNH MÌNH từ khóa đích (daGhi + đường dẫn cuối ghi NGUYÊN TỬ cùng từng lô) – KHÔNG đọc lại cả cây đích mỗi ngày
    // (75.720 tài liệu > 50.000 lượt đọc/ngày). Đích cô lập + bị khóa suốt thời gian; giả định sai → create() báo ALREADY_EXISTS → dừng mã 7, không ghi đè.
    if (khoa && khoa.tiepTuc) { cur = { map: new Map(), aoCha: [], C: { total: 0 } }; rep.docTruoc = null; rep.boQuaDocCay = 'tiếp tục từ khóa đích: ' + khoa.tiepTuc.daGhi + ' tài liệu đã ghi (cuối ' + khoa.tiepTuc.cuoi + ')'; }
    else { cur = await readTree(db, { nganSach: nganSachDich }); rep.docTruoc = cur.C.total; }   // danh mục đích độc lập (cây thật), không theo sơ đồ
    const want = new Map(ghi.map(x => [x.path, x.data]));
    if (cur.map.size || cur.aoCha.length) { const bad = [...cur.map].filter(([p, d]) => !want.has(p) || !same(want.get(p), d));
      if (bad.length || cur.aoCha.some(p => !ghi.some(x => x.path.startsWith(p + '/')))) { rep.exit = 3; rep.khacBiet = bad.slice(0, 20).map(([p, d]) => ({ path: p, loi: !want.has(p) ? 'thua' : kieuSach(want.get(p)) !== kieuSach(d) ? 'khac-kieu' : 'khac-noi-dung' }));
        rep.loi = `CSDL đích KHÔNG TRỐNG / có khác biệt (${cur.map.size} tài liệu, ${bad.length} không trùng khớp kế hoạch${cur.aoCha.length ? ', ' + cur.aoCha.length + ' cha ảo' : ''}) – chế độ A chỉ khôi phục vào CSDL trống (hoặc tiếp tục lần dở của CHÍNH kế hoạch này khi mọi tài liệu có sẵn trùng khớp)`; return rep; }
      rep.tiepTuc = cur.map.size; }
  } else {
    const curMap = new Map();
    const pl = await planLive(B, async p => { const s = await db.doc(p).get(); const v = s.exists ? { d: enc(s.data()), u: ns(s.updateTime), c: ns(s.createTime) } : null; curMap.set(p, v); return v; },
      async p => { const s = await db.doc('_xoa/' + tomKey(p)).get(); return s.exists ? { d: ns(s.data().deletedAt) } : null; });
    ghi = pl.ghi; conflicts = pl.xungDot; before = curMap;
    rep.keHoach = { ghi: 0, giongNhau: pl.giongNhau, giuThayDoiSauMoc: pl.giuThayDoiSauMoc, boQuaDaXoaHopLe: pl.boQuaDaXoaHopLe, khongCoTaiMoc: pl.khongCoTaiMoc };
  }
  // GĐ 2.3.4.3: tài liệu đã XÓA HỢP LỆ sau mốc (có nhật ký xóa) KHÔNG tự hồi sinh; chỉ khôi phục khi tệp phê duyệt ghi rõ "ghi-ban" + bản + updateTime cho đúng đường dẫn đó (xóa nhầm).
  if (mode === 'B' && rep.keHoach.boQuaDaXoaHopLe) conflicts = [...conflicts, ...rep.keHoach.boQuaDaXoaHopLe.filter(p => approval[p]).map(p => ({ path: p, lyDo: 'da-xoa-hop-le-sau-moc (phê duyệt khôi phục xóa nhầm)', phienBan: vlist(B.versions, p) }))];
  const ap = applyApproval(B, conflicts, approval, { live: mode === 'B', exists: p => !!(before && before.get(p)) });
  ghi = [...ghi, ...ap.ghiThem]; rep.xungDot = ap.conLai; rep.loiPheDuyet = ap.loi; rep.keHoach.ghi = ghi.length;
  if (ap.conLai.length || ap.loi.length) { rep.exit = 5; rep.loi = `${ap.conLai.length} xung đột chưa có phê duyệt${ap.loi.length ? `, ${ap.loi.length} phê duyệt không hợp lệ` : ''} – KHÔNG ghi. Đối soát và lập tệp phê duyệt (--phe-duyet).`; return rep; }
  if (!write) { rep.chayThu = true; return rep; }
  // GHI CÓ ĐIỀU KIỆN NGAY Ở LỆNH GHI (sửa lỗi QA 2.3.4.2 #3): A → create() (chỉ tạo khi CHƯA tồn tại; tài liệu đã có & trùng khớp thì bỏ qua);
  // B → tài liệu chưa có: create(); ghi đè sau phê duyệt: update() thay toàn bộ + tiền điều kiện lastUpdateTime = phiên bản đã đối chiếu lúc lập kế hoạch.
  // Mỗi lô kèm cập nhật khóa (tiền điều kiện updateTime). Lô lỗi (ALREADY_EXISTS / FAILED_PRECONDITION / khóa mất) → KHÔNG ghi gì của lô đó, dừng, lưu checkpoint, mã 7.
  const tt = mode === 'A' && khoa && khoa.tiepTuc, viec = ghi.filter(x => !(mode === 'A' && cur.map.has(x.path)) && !(tt && tt.cuoi && x.path <= tt.cuoi));
  const toTs = n => new T.Timestamp(Number(n / 1000000000n), Number(n % 1000000000n));
  let n = tt ? tt.daGhi : 0; const ck = { ke, moc: rep.moc, tong: viec.length + n, daGhi: n, boQuaTrungKhop: ghi.length - viec.length - n, lo: 0 };
  const tamDung = async (trangThai, them = {}) => {   // giữ khóa + lưu vị trí (1 lệnh ghi đã để dành trong ngân sách)
    try { await khoa.ref.update({ trangThai, luc: Date.now(), daGhi: n, ...them }, { lastUpdateTime: khoa.u }); nganSachGhi && nganSachGhi.dung(1, 'khoa'); giuKhoa = true; } catch (e) { rep.canhBaoKhoa = 'không ghi được trạng thái tạm dừng vào khóa: ' + e.message; } };
  const luu = () => { rep.checkpoint = { ...ck, luc: new Date().toISOString() }; if (luuTienDo) luuTienDo(rep.checkpoint); };
  for (let i = 0; i < viec.length;) {
    // GĐ 2.3.5.4 – GIỚI HẠN GHI THẬT trước mỗi lô: lô = min(batchSize, còn lại − 1 lệnh cập nhật khóa − 1 lệnh để dành ghi trạng thái tạm dừng)
    let co = batchSize; if (nganSachGhi) { co = Math.min(batchSize, nganSachGhi.conLai() - 2); if (co < 1) { ck.lo++; luu(); await tamDung('PAUSED', { cuoi: rep.cuoi || (tt && tt.cuoi) || null }); rep.daGhi = n; return hetGhi(); } }
    const lo = viec.slice(i, Math.min(i + co, viec.length, stopAfter === Infinity ? Infinity : Math.max(i, stopAfter))); if (!lo.length) break;
    const b = db.batch();
    for (const x of lo) { const ref = db.doc(x.path), data = dec(x.data, T), b0 = before && before.get(x.path);
      if (mode === 'B' && b0) { if (!T.FieldValue) throw Error('thieu-FieldValue: chế độ B ghi đè cần T.FieldValue'); const full = { ...data }; for (const k of Object.keys(dec(b0.d, T))) if (!(k in full)) full[k] = T.FieldValue.delete();
        b.update(ref, full, { lastUpdateTime: toTs(b0.u) }); } else b.create(ref, data); }
    b.update(khoa.ref, { luc: Date.now(), daGhi: n + lo.length, cuoi: lo[lo.length - 1].path, trangThai: 'DANG_GHI' }, { lastUpdateTime: khoa.u });
    try { await b.commit(); } catch (e) {
      const xd = []; for (const x of lo) { const sn = await db.doc(x.path).get(); const b0 = before && before.get(x.path); if (mode === 'A' ? sn.exists : !b0 ? sn.exists : !sn.exists || ns(sn.updateTime) !== b0.u) xd.push(x.path); }
      const ks = await khoa.ref.get(); const matKhoa = !ks.exists || ns(ks.updateTime) !== ns(khoa.u);
      ck.lo++; luu(); rep.daGhi = n; rep.exit = 7; rep.xungDotGhi = xd.length ? xd : matKhoa ? ['(khóa đích bị tiến trình khác tiếp quản)'] : [];
      rep.loi = `XUNG ĐỘT GHI ĐỒNG THỜI ở lô ${ck.lo}: ${xd.length ? xd.slice(0, 5).join(', ') + ' đã bị ghi bởi tiến trình khác' : matKhoa ? 'mất khóa đích' : e.message} – KHÔNG ghi đè, đã dừng; dữ liệu đích giữ nguyên; checkpoint đã lưu (${n} tài liệu đã ghi). Đối soát rồi quyết định.`;
      if (matKhoa) khoa = null; return rep; }
    nganSachGhi && nganSachGhi.dung(lo.length + 1, 'khoi-phuc');   // lô + cập nhật khóa (cùng commit)
    n += lo.length; i += lo.length; rep.cuoi = lo[lo.length - 1].path; ck.daGhi = n; ck.lo++; if (nganSachDich) { if (nganSachDich.conLai() < 1) throw Object.assign(Error('het-ngan-sach-doc: đọc khóa sau lô'), { code: 'HET_NGAN_SACH' }); nganSachDich.dung(1, 'khoa'); }
    const ks = await khoa.ref.get(); khoa.u = ks.updateTime; luu();
    if (n >= stopAfter) { rep.daGhi = n; rep.exit = 4; rep.loi = 'GIÁN ĐOẠN (giả lập) – chạy lại cùng lệnh để tiếp tục'; return rep; }
  }
  rep.daGhi = n;
  // ĐỐI SOÁT SAU KHÔI PHỤC: A → so KẾ HOẠCH với DANH MỤC ĐÍCH ĐỘC LẬP (duyệt cây): THIẾU / THỪA / KHÁC nội dung / KHÁC kiểu
  if (truocDoiSoat) await truocDoiSoat();   // CHỈ bộ thử: tạo sự cố giữa lúc ghi xong và lúc đối soát (P0-24)
  if (mode === 'A' && (nganSachGhi || (tt && tt.trangThai === 'DOI_SOAT'))) {   // GĐ 2.3.5.4 – ĐỐI SOÁT THEO LÔ có vị trí bền (qua nhiều ngày hạn mức)
    const r = await doiSoatTheoLo(db, { ghi, khoa, tuVi: tt && tt.trangThai === 'DOI_SOAT' ? tt.doiSoatDen : 0, loiTruoc: tt && tt.trangThai === 'DOI_SOAT' ? tt.loiDoiSoat : 0, lo: doiSoatLo, nganSachDich, T });
    rep.doiSoat = r.sai; rep.doiSoatTheoLo = { den: r.den, tong: ghi.length, dem: r.dem };
    if (r.tamDung) { if (nganSachGhi && !nganSachGhi.xin(1)) { rep.canhBaoKhoa = 'hết ngân sách ghi – vị trí đối soát chưa lưu vào khóa, lần sau đối soát lại từ ' + (tt && tt.doiSoatDen || 0); giuKhoa = true; }
      else await tamDung('DOI_SOAT', { doiSoatDen: r.den, loiDoiSoat: (r.sai || []).length + (tt && tt.loiDoiSoat || 0) });
      rep.daGhi = n; rep.exit = 11; rep.trangThaiChuan = 'PAUSED'; rep.loi = `PAUSED – đối soát ${r.den}/${ghi.length} (hết ngân sách ĐỌC ngày hạn mức) – đích giữ khóa, KHÔNG mở lại; chạy lại để đối soát tiếp`; return rep; }
    if (tt && tt.loiDoiSoat) rep.doiSoat = [...rep.doiSoat, { path: '(lần trước)', loi: tt.loiDoiSoat + ' sai lệch ở các lô đối soát trước' }];
    if (dd) { const boQ = BO_QUA_MAU(), co = new Set(ghi.map(x => x.path)); let kiem3 = 0;
      for (const [p, ton, c] of dd) { if (!ton || BigInt(c) > B.P || boQ.has(patternOf(p)) || p.startsWith(KHOA_KP + '/')) continue; kiem3++; if (!co.has(p)) rep.doiSoat.push({ path: p, loi: 'thieu-so-voi-kiem-ke-nguon' }); }
      rep.lop3 = { kiem: kiem3, cach: 'kiểm kê nguồn ↔ kế hoạch (mọi tài liệu kế hoạch đã đọc lại từ đích theo lô) + đếm tập hợp theo collection để phát hiện thừa' }; }
    else rep.lop3 = { kiem: 0, lyDo: 'không có kiểm kê nguồn phiên bản 3 – chỉ đối soát với kế hoạch' }; }
  else if (mode === 'A') { const after = await readTree(db, { nganSach: nganSachDich }), exp = new Map(ghi.map(x => [x.path, x.data])); rep.docSau = after.C.total; rep.doiSoat = diffState(exp, after.map);
    // LỚP 3 (GĐ 2.3.4.3): đích so với KIỂM KÊ NGUỒN độc lập – mọi tài liệu có thật tại mốc (tạo ≤ P) phải có ở đích, kể cả khi kế hoạch / bản sao đã thiếu.
    if (dd) { const boQ = BO_QUA_MAU(), seen = new Set(rep.doiSoat.map(x => x.path)); let kiem3 = 0;
      for (const [p, ton, c] of dd) { if (!ton || BigInt(c) > B.P || boQ.has(patternOf(p)) || p.startsWith(KHOA_KP + '/')) continue; kiem3++;
        if (!after.map.has(p) && !seen.has(p)) rep.doiSoat.push({ path: p, loi: 'thieu-so-voi-kiem-ke-nguon' }); }
      rep.lop3 = { kiem: kiem3, cach: 'đích (duyệt cây) ↔ kiểm kê nguồn sau mốc (duyệt cây, độc lập với bản sao)' }; } else rep.lop3 = { kiem: 0, lyDo: 'không có kiểm kê nguồn phiên bản 3 – chỉ đối soát với kế hoạch' }; }
  else { const exp = new Map(), act = new Map(), keys = [...before.keys()];
    for (const p of keys) { const s = await db.doc(p).get(); if (s.exists) act.set(p, enc(s.data())); const w = ghi.find(x => x.path === p); const b0 = before.get(p);
      if (w) exp.set(p, w.data); else if (b0) exp.set(p, b0.d); }
    rep.doiSoat = diffState(exp, act); }
  if (rep.doiSoat.length) { rep.exit = 6; rep.loi = `ĐỐI SOÁT SAI ${rep.doiSoat.length} tài liệu`; }
  return rep;
  } catch (e) { if (e.code !== 'HET_NGAN_SACH') throw e; if (khoa && khoa.ref && write) { if (!nganSachGhi || nganSachGhi.xin(1)) { try { await khoa.ref.update({ trangThai: 'PAUSED', luc: Date.now() }); nganSachGhi && nganSachGhi.dung(1, 'khoa'); } catch {} } giuKhoa = true; } rep.exit = 11; rep.trangThaiChuan = 'PAUSED'; rep.loi = 'PAUSED – ' + e.message + ' (dữ liệu đã ghi giữ nguyên; chạy lại cùng lệnh để tiếp tục / đối soát)'; return rep;
  } finally { await traKhoa(); }   // tiến trình CHẾT (SIGKILL / mất điện) không tới được đây → khóa còn lại, lần chạy sau tiếp quản khi hết hạn (khoaHetHanMs)
}

/** GĐ 2.3.5.4 – VÁ CHUỖI (gộp chuỗi): dựng BẢN TOÀN BỘ DẪN XUẤT từ chuỗi bản sao CỤC BỘ (toàn bộ + các gia tăng) – 0 lượt đọc Firestore.
 *  Nội dung = đúng TRẠNG THÁI TẠI MỐC của chuỗi (buildState): chỉ tài liệu "co"; tài liệu trạng thái "?" (sửa / tạo lại / xóa trong lúc sao lưu) → TỪ CHỐI gộp.
 *  phamVi.mau = GIAO các mẫu của cả chuỗi (đúng điều kiện xacMinhPhamVi "mọi bản đều chứa mẫu"). Tự đối chiếu: nạp lại bản dẫn xuất → trạng thái tại mốc
 *  PHẢI trùng chuỗi nguồn (đường dẫn + updateTime + createTime + nội dung) trước khi đánh dấu xacMinh.dat. Trả { M, files } (ghi ra thư mục như bản thường). */
export function gopChuoi(sets, { key = '', commit = null, now = () => Date.now() } = {}) {
  if (!sets.length) throw Error('chuoi-rong'); const B = buildState(sets), cuoi = sets[sets.length - 1], goc = sets[0];
  const chuaRo = [...B.state].filter(([, x]) => x.st === '?'); if (chuaRo.length) throw Error(`khong-gop-duoc: ${chuaRo.length} tài liệu trạng thái chưa rõ tại mốc (vd ${chuaRo.slice(0, 3).map(([p, x]) => p + ':' + x.why).join(', ')}) – giữ chuỗi gốc, sao lưu gia tăng tiếp rồi gộp lại`);
  const docs = [...B.state].filter(([, x]) => x.st === 'co').map(([p, x]) => ({ p, u: { s: Number(x.v.u / 1000000000n), n: Number(x.v.u % 1000000000n) }, c: x.v.c == null ? null : { s: Number(x.v.c / 1000000000n), n: Number(x.v.c % 1000000000n) }, d: x.v.d }))
    .sort((a, b) => a.p < b.p ? -1 : a.p > b.p ? 1 : 0);
  const mau = sets.map(x => (x.M.phamVi && x.M.phamVi.mau) || null); const giao = mau.every(Boolean) ? mau.reduce((a, b) => a.filter(m => b.includes(m))) : null;
  const counts = {}; for (const d of docs) { const k = patternOf(d.p); counts[k] = (counts[k] || 0) + 1; }
  const parts = packParts(docs, key), files = {}; for (const p of parts) files[p.name] = p.buf;
  const id = 'vc-' + new Date(now()).toISOString().replace(/[-:.]/g, '').replace('T', '-').slice(0, 15) + '-' + cuoi.id.slice(-6);
  const M = { id, version: VERSION, schema: SCHEMA, project: cuoi.M.project, kind: 'full', startedAt: now(), endedAt: now(), markStart: cuoi.M.markStart, markEnd: cuoi.M.markEnd || cuoi.M.markStart, commit,
    collections: [...new Set(sets.flatMap(x => x.M.collections || []))].sort(), counts, docs: docs.length, reads: 0, docLuot: { total: 0, ghiChu: 'dựng từ tệp cục bộ – không đọc Firestore' },
    encrypted: !!key, encryption: key ? 'AES-256-GCM, khóa dẫn xuất scrypt từ SAO_LUU_KHOA (không lưu khóa)' : 'không',
    parts: parts.map(p => ({ name: p.name, docs: p.docs, sha256: sha256(p.buf) })), sha256: Object.fromEntries(Object.entries(files).map(([n, b]) => [n, sha256(b)])), complete: true,
    phamVi: giao ? { mau: giao, cauTruc: cuoi.M.phamVi && cuoi.M.phamVi.cauTruc, soDoSha: cuoi.M.phamVi && cuoi.M.phamVi.soDoSha } : undefined,
    vaChuoi: { tu: goc.id, den: cuoi.id, chuoi: sets.map(x => x.id), soBan: sets.length, docTaiMoc: docs.length, xacMinh: null,
      nenGoc: { chuKy: !!(goc.M.chuKy || (goc.M.vaChuoi && goc.M.vaChuoi.nenGoc && goc.M.vaChuoi.nenGoc.chuKy)), markPlan: goc.M.markPlan || (goc.M.vaChuoi && goc.M.vaChuoi.nenGoc && goc.M.vaChuoi.nenGoc.markPlan) || null, markStart: (goc.M.vaChuoi && goc.M.vaChuoi.nenGoc && goc.M.vaChuoi.nenGoc.markStart) || goc.M.markStart } } };
  // tự đối chiếu độc lập: nạp lại từ tệp (giải mã, kiểm SHA) → trạng thái tại mốc phải trùng chuỗi nguồn
  const lai = loadSet({ ...M, vaChuoi: { ...M.vaChuoi } }, files, key), B2 = buildState([lai]), sai = [];
  const coA = new Map([...B.state].filter(([, x]) => x.st === 'co')), coB = new Map([...B2.state].filter(([, x]) => x.st === 'co'));
  for (const [p, x] of coA) { const y = coB.get(p); if (!y) sai.push(p + ':thieu'); else if (x.v.u !== y.v.u || x.v.c !== y.v.c || JSON.stringify(x.v.d) !== JSON.stringify(y.v.d)) sai.push(p + ':khac'); }
  for (const p of coB.keys()) if (!coA.has(p)) sai.push(p + ':thua');
  M.vaChuoi.xacMinh = { dat: !sai.length, kiem: coA.size, sai: sai.slice(0, 20), cach: 'nạp lại bản dẫn xuất từ tệp → trạng thái tại mốc so với chuỗi nguồn (đường dẫn, updateTime, createTime, nội dung)' };
  if (sai.length) throw Error('va-chuoi-tu-doi-chieu-sai: ' + sai.slice(0, 5).join(', '));
  return { M, files }; }
