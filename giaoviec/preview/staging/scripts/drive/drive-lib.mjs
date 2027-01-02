// SAO LƯU / KHÔI PHỤC NỘI DUNG GOOGLE DRIVE – GĐ 2.3.5 (thư viện, không phụ thuộc nơi chạy).
// • Kiểm kê độc lập (Drive Inventory): mọi tệp dưới thư mục gốc ARCOTEK + mọi tệp được Firestore tham chiếu, trạng thái từng tệp.
// • Sao lưu NỘI DUNG, gia tăng: lần đầu duyệt cây có phân trang; sau đó Drive Changes API (pageToken lưu bền). Chỉ tải khi mới / đổi nội dung / đổi phiên bản /
//   thiếu bản sao / bản sao hỏng. Đổi tên / di chuyển chỉ cập nhật kiểm kê. Mất quyền ≠ đã xóa. Xóa ở nguồn KHÔNG xóa bản sao.
// • Lưu theo NỘI DUNG (SHA-256 bản rõ) → một tệp được nhiều đối tượng tham chiếu chỉ lưu 1 lần. Mã hóa AES-256-GCM từng khối 8 MiB (IV ngẫu nhiên, AAD = khóa nội dung + số khối),
//   khóa dẫn xuất scrypt từ cụm mật khẩu (không lưu cạnh bản sao). Tải theo khối (HTTP Range), tiếp tục được sau mất mạng / mất điện, thử lại có giới hạn.
// • Xác minh: MD5 của Drive (tệp nhị phân) + SHA-256 bản rõ tính lại khi giải mã toàn bộ.
// • Khôi phục: 1 tệp / thư mục / công trình / công việc / chứng từ / toàn bộ, vào THƯ MỤC KHÔI PHỤC RIÊNG; bảng ánh xạ oldFileId → newFileId, oldFolderId → newFolderId;
//   tệp mới RIÊNG TƯ (không mở rộng quyền, không bật "bất kỳ ai có liên kết"); cập nhật liên kết trong Firestore CHỈ trên CSDL phục hồi cô lập.
// Bộ điều hợp (adapter): drive-gia-lap.mjs (bộ nhớ + đĩa, có chèn sự cố) và drive-google.mjs (Drive API v3 thật – CHƯA KIỂM THỬ ở môi trường Claude).
import { createHash, createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { mkdirSync, existsSync, readFileSync, writeFileSync, renameSync, openSync, closeSync, writeSync, readSync, fstatSync, unlinkSync, statSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
export const KHOI = 8 * 1024 * 1024, PHIEN_BAN_KHO = 1, THU_LAI = 4;
export const GOOGLE_DOCS = { 'application/vnd.google-apps.document': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.docx'],
  'application/vnd.google-apps.spreadsheet': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.xlsx'],
  'application/vnd.google-apps.presentation': ['application/vnd.openxmlformats-officedocument.presentationml.presentation', '.pptx'],
  'application/vnd.google-apps.drawing': ['application/pdf', '.pdf'] };
export const THU_MUC_MIME = 'application/vnd.google-apps.folder';
/** GĐ 2.3.5.4: tệp gốc Google (vnd.google-apps.*) ngoài GOOGLE_DOCS và không phải thư mục – Drive không cho tải (fileNotDownloadable) và không có định dạng xuất → KHÔNG tải, báo riêng. */
export const laGocKhongXuat = mime => typeof mime === 'string' && mime.startsWith('application/vnd.google-apps.') && mime !== THU_MUC_MIME && !GOOGLE_DOCS[mime];
export const TRANG_THAI = { DANG_DUNG: 'đang được sử dụng', MO_COI: 'không còn liên kết', MAT: 'bị mất (Firestore tham chiếu nhưng không có trên Drive)', KHONG_QUYEN: 'không đủ quyền truy cập',
  NOI_DUNG_DOI: 'nội dung đã thay đổi – chờ sao lưu lại', CHUA_SAO_LUU: 'chưa được sao lưu', CHI_DUONG_DAN: 'chỉ có đường dẫn (không sao lưu được nội dung)',
  KHONG_XUAT_DUOC: 'tệp gốc Google KHÔNG có định dạng xuất (Form, Apps Script, Site, Map, lối tắt…) – CHƯA được sao lưu, cần xử lý tay',
  DA_XAC_MINH: 'đã sao lưu và xác minh', NHIEU_THAM_CHIEU: 'nhiều đối tượng cùng tham chiếu', XOA_O_NGUON: 'đã xóa / vào thùng rác ở nguồn – bản sao GIỮ NGUYÊN' };
const sha = b => createHash('sha256').update(b).digest('hex');
const ghiJson = (f, o) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f + '.tmp', JSON.stringify(o, null, 1)); renameSync(f + '.tmp', f); };
const docJson = (f, d = null) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };
const ngu = ms => new Promise(r => setTimeout(r, ms));
/** Lỗi phân loại từ adapter: code 'MANG' (thử lại), 403 / 404 (không truy cập được – KHÔNG kết luận đã xóa), 'HET_HAN_MUC' (dừng, tiếp tục sau). */
export const laLoiMang = e => e && (e.code === 'MANG' || e.code === 'ECONNRESET' || e.code === 'ETIMEDOUT' || e.code === 429 || (e.code >= 500 && e.code < 600));
async function thuLai(fn, nhatKy, viec, lan = THU_LAI) { let e0;
  for (let i = 0; i < lan; i++) { try { return await fn(); } catch (e) { e0 = e; if (!laLoiMang(e)) throw e; nhatKy.push({ luc: new Date().toISOString(), viec, lan: i + 1, loi: String(e.message).slice(0, 200) }); await ngu(Math.min(2000, 50 * 2 ** i)); } }
  throw Object.assign(Error(`${viec}: lỗi mạng sau ${lan} lần thử – dừng an toàn, chạy lại để tiếp tục (${e0.message})`), { code: 'MANG_HET_LAN' }); }

// ---------------- KHO SAO LƯU DRIVE ----------------
/** Mở kho tại <kho>/DRIVE. Khóa: scrypt(cụm mật khẩu, muối của kho). Muối không bí mật; cụm mật khẩu KHÔNG lưu trong kho. */
export function moKho(kho, matKhau) {
  if (!matKhau || matKhau.length < 12) throw Object.assign(Error('Cần cụm mật khẩu sao lưu ≥ 12 ký tự (SAO_LUU_KHOA) – không lưu cạnh bản sao'), { code: 'KHOA' });
  const D = join(kho, 'DRIVE'); mkdirSync(join(D, 'noi-dung'), { recursive: true }); mkdirSync(join(D, 'tam'), { recursive: true });
  let m = docJson(join(D, 'kho.json')); if (!m) { m = { phienBan: PHIEN_BAN_KHO, muoi: randomBytes(16).toString('hex'), taoLuc: new Date().toISOString() }; ghiJson(join(D, 'kho.json'), m); }
  const key = scryptSync(matKhau, Buffer.from(m.muoi, 'hex'), 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const thu = join(D, 'kiem-tra-khoa.bin');   // phát hiện SAI KHÓA trước khi làm gì
  if (existsSync(thu)) { try { moKhoi(key, readFileSync(thu), 'kiem-tra-khoa', 0); } catch { throw Object.assign(Error('SAI cụm mật khẩu giải mã cho kho Drive này'), { code: 'SAI_KHOA' }); } }
  else writeFileSync(thu, dongKhoi(key, Buffer.from('ARCOTEK-DRIVE'), 'kiem-tra-khoa', 0));
  return { D, key, duongDanNoiDung: s => join(D, 'noi-dung', s.slice(0, 2), s + '.enc'), kiemKe: join(D, 'kiem-ke.json'), moc: join(D, 'moc.json'), tam: join(D, 'tam') };
}
function dongKhoi(key, buf, aad, i) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv); c.setAAD(Buffer.from(aad + '#' + i)); const ct = Buffer.concat([c.update(buf), c.final()]), h = Buffer.alloc(4); h.writeUInt32BE(ct.length);
  return Buffer.concat([h, iv, c.getAuthTag(), ct]); }
function moKhoi(key, rec, aad, i) { const n = rec.readUInt32BE(0), iv = rec.subarray(4, 16), tag = rec.subarray(16, 32), ct = rec.subarray(32, 32 + n), d = createDecipheriv('aes-256-gcm', key, iv);
  d.setAAD(Buffer.from(aad + '#' + i)); d.setAuthTag(tag); return Buffer.concat([d.update(ct), d.final()]); }
/** Đọc tuần tự các khối của tệp .enc / .phan (đầu tệp: 'ARCD' + phiên bản + id + số khối khi xong). Gọi cb(bản rõ, chỉ số). Sai thẻ GCM → ném lỗi (hỏng / bị sửa). */
function docKhoi(key, path, aad, cb) { const fd = openSync(path, 'r'); try { const st = fstatSync(fd).size; let pos = 0, i = 0; const h = Buffer.alloc(4);
  while (pos < st) { if (readSync(fd, h, 0, 4, pos) < 4) throw Error('khối cụt'); const n = h.readUInt32BE(0), rec = Buffer.alloc(32 + n); readSync(fd, rec, 0, 32 + n, pos);
    if (rec.length < 32 + n) throw Error('khối cụt'); cb(moKhoi(key, rec, aad, i), i); pos += 32 + n; i++; } return i; } finally { closeSync(fd); } }
/** Đọc từng khối (bộ sinh) – không nạp cả tệp vào bộ nhớ (tệp tới 2 GB). */
export function* khoiCua(K, s) { const p = K.duongDanNoiDung(s), fd = openSync(p, 'r'); try { const st = fstatSync(fd).size; let pos = 0, i = 0; const h = Buffer.alloc(4);
  while (pos < st) { readSync(fd, h, 0, 4, pos); const n = h.readUInt32BE(0), rec = Buffer.alloc(32 + n); if (readSync(fd, rec, 0, 32 + n, pos) < 32 + n) throw Error('khối cụt'); yield moKhoi(K.key, rec, s, i); pos += 32 + n; i++; } } finally { closeSync(fd); } }
/** Xác minh một bản sao nội dung: giải mã toàn bộ, tính SHA-256 + MD5, so với kỳ vọng. */
export function xacMinhNoiDung(K, s, { md5 = null, size = null } = {}) { const p = K.duongDanNoiDung(s); if (!existsSync(p)) return { ok: false, loi: 'thieu-ban-sao' };
  const h = createHash('sha256'), m = createHash('md5'); let n = 0; try { docKhoi(K.key, p, s, b => { h.update(b); m.update(b); n += b.length; }); } catch (e) { return { ok: false, loi: 'hong: ' + e.message }; }
  const S = h.digest('hex'), M = m.digest('hex'); if (S !== s) return { ok: false, loi: 'sai-sha256' }; if (md5 && M !== md5) return { ok: false, loi: 'sai-md5' }; if (size != null && n !== size) return { ok: false, loi: 'sai-kich-thuoc' };
  return { ok: true, size: n, md5: M }; }
/** Đọc bản rõ một nội dung theo từng khối (dùng khi khôi phục). */
export function docNoiDung(K, s, cb) { return docKhoi(K.key, K.duongDanNoiDung(s), s, cb); }

// ---------------- TẢI MỘT TỆP (theo khối, tiếp tục được) ----------------
/** Tải nội dung tệp f (meta Drive) vào kho. Tệp tạm .phan mã hóa theo khối khóa tạm = fileId+md5 / modifiedTime; tiếp tục từ khối cuối hoàn chỉnh.
 *  Xong: giải mã kiểm SHA-256 + MD5, đổi tên thành <sha256>.enc (đã có → bỏ bản mới, không lưu trùng). Trả { sha256, md5, size, tai (byte tải lần này) }. */
export async function taiTep(A, K, f, { nhatKy = [], ngatSauKhoi = Infinity } = {}) {
  const laDoc = GOOGLE_DOCS[f.mimeType], tamId = sha(f.id + '|' + (f.md5Checksum || f.modifiedTime || '') + '|' + (laDoc ? 'xuat' : 'goc')).slice(0, 32);
  const phan = join(K.tam, tamId + '.phan'), td = join(K.tam, tamId + '.json');
  if (laDoc) {   // Google Docs: XUẤT sang Office (giới hạn xuất chính thức 10 MB) – mất lịch sử phiên bản, bình luận, quyền
    const buf = await thuLai(() => A.xuat(f.id, laDoc[0]), nhatKy, 'xuất ' + f.name); const s = sha(buf);
    if (!existsSync(K.duongDanNoiDung(s))) { mkdirSync(dirname(K.duongDanNoiDung(s)), { recursive: true }); const out = []; for (let i = 0, k = 0; i < Math.max(1, buf.length); i += KHOI, k++) out.push(dongKhoi(K.key, buf.subarray(i, i + KHOI), s, k));
      writeFileSync(K.duongDanNoiDung(s) + '.tmp', Buffer.concat(out)); renameSync(K.duongDanNoiDung(s) + '.tmp', K.duongDanNoiDung(s)); }
    return { sha256: s, md5: createHash('md5').update(buf).digest('hex'), size: buf.length, tai: buf.length, xuat: laDoc[0], duoi: laDoc[1] }; }
  const size = +f.size || 0; let st = docJson(td, { khoi: 0 }); if (!existsSync(phan)) st = { khoi: 0 };
  // cắt phần ghi dở của khối cuối (mất điện giữa lần ghi): đếm khối hoàn chỉnh trong .phan
  if (existsSync(phan)) { const fd = openSync(phan, 'r'); let pos = 0, k = 0; const sz = fstatSync(fd).size, h = Buffer.alloc(4);
    while (pos + 4 <= sz && k < st.khoi) { readSync(fd, h, 0, 4, pos); const n = h.readUInt32BE(0); if (pos + 32 + n > sz) break; pos += 32 + n; k++; } closeSync(fd);
    if (k !== st.khoi || pos !== sz) { const b = readFileSync(phan).subarray(0, pos); writeFileSync(phan, b); st.khoi = k; } }
  const fd = openSync(phan, 'a'); let tai = 0, k = st.khoi;
  try { const tong = Math.max(1, Math.ceil(size / KHOI));
    for (; k < tong; k++) { if (k - st.khoi >= ngatSauKhoi) throw Object.assign(Error('mất mạng giả lập sau ' + ngatSauKhoi + ' khối'), { code: 'NGAT_GIA_LAP' });
      const a = k * KHOI, b = Math.min(size, a + KHOI) - 1, buf = size ? await thuLai(() => A.taiKhoang(f.id, a, b), nhatKy, `tải ${f.name} khối ${k + 1}/${tong}`) : Buffer.alloc(0);
      if (buf.length !== (size ? b - a + 1 : 0)) throw Object.assign(Error(`khối ${k} sai độ dài ${buf.length}`), { code: 'MANG' });
      writeSync(fd, dongKhoi(K.key, buf, tamId, k)); tai += buf.length; ghiJson(td, { khoi: k + 1, fileId: f.id }); } }
  finally { closeSync(fd); }
  const h = createHash('sha256'), m = createHash('md5'); let n = 0; docKhoi(K.key, phan, tamId, b => { h.update(b); m.update(b); n += b.length; });
  const S = h.digest('hex'), M = m.digest('hex');
  if (n !== size || (f.md5Checksum && M !== f.md5Checksum)) { unlinkSync(phan); unlinkSync(td); throw Object.assign(Error(`${f.name}: nội dung tải về không khớp Drive (MD5 ${M} ≠ ${f.md5Checksum}, ${n} ≠ ${size} byte) – tải lại lần sau`), { code: 'SAI_CHECKSUM' }); }
  const dich = K.duongDanNoiDung(S);
  if (!existsSync(dich)) { mkdirSync(dirname(dich), { recursive: true });   // mã hóa lại với AAD = sha nội dung (độc lập fileId → dùng chung cho mọi tham chiếu)
    const out = openSync(dich + '.tmp', 'w'); let i = 0; docKhoi(K.key, phan, tamId, b => { writeSync(out, dongKhoi(K.key, b, S, i++)); }); closeSync(out); renameSync(dich + '.tmp', dich); }
  unlinkSync(phan); unlinkSync(td); return { sha256: S, md5: M, size, tai };
}

// ---------------- THAM CHIẾU TỪ FIRESTORE ----------------
const RE_ID = /[-\w]{20,}/, RE_URL = /(?:\/d\/|[?&]id=|\/folders\/)([-\w]{20,})/;
/** Tìm mọi tham chiếu tệp Drive trong dữ liệu Firestore: đối tượng có id (+ url / mime / name) trong mảng files / docs / attachments / tep / dinhKem…, chuỗi URL Drive.
 *  docs: Map(path → dữ liệu). Trả Map(fileId → [{ path, truong, congTrinh, congViec, chungTu }]). */
export function timThamChieu(docs) { const out = new Map();
  const them = (id, path, truong, d) => { const seg = path.split('/'), ctx = { path, truong, congTrinh: d.projectId || d.project || (seg[0] === 'projects' ? seg[1] : null), congViec: seg[0] === 'tasks' ? seg[1] : d.taskId || null,
    chungTu: /^(receipts|po_track|fin_tx|stock_moves|doc_links|project_findocs|opening_balance)$/.test(seg[0]) ? seg.slice(0, 2).join('/') : null };
    (out.get(id) || out.set(id, []).get(id)).push(ctx); };
  const quet = (v, path, truong, d) => { if (v == null) return;
    if (typeof v === 'string') { const m = v.match(RE_URL); if (m && /google\.com|usercontent/.test(v)) them(m[1], path, truong, d); return; }
    if (Array.isArray(v)) return v.forEach((x, i) => quet(x, path, truong + '[' + i + ']', d));
    if (typeof v === 'object' && !Buffer.isBuffer(v) && !v.__ref && !(v.constructor && /Timestamp|GeoPoint/.test(v.constructor.name))) {
      if (typeof v.id === 'string' && RE_ID.test(v.id) && (v.url || v.mime || v.size != null) && !/^(users|projects|tasks)\//.test(v.id)) { them(v.id, path, truong + '.id', d); if (typeof v.thumb === 'string') quet(v.thumb, path, truong + '.thumb', d); return; }
      for (const [k, x] of Object.entries(v)) quet(x, path, truong ? truong + '.' + k : k, d); } };
  for (const [p, d] of docs) quet(d, p, '', d || {}); return out; }

// ---------------- KIỂM KÊ + SAO LƯU GIA TĂNG ----------------
/** Một lần chạy sao lưu Drive. A: adapter. goc: id thư mục gốc ARCOTEK. thamChieu: Map từ timThamChieu (có thể rỗng).
 *  Lần đầu (chưa có mốc): lấy startPageToken TRƯỚC, rồi duyệt cây phân trang. Lần sau: Changes API từ mốc. kiemTraToanBo: duyệt lại cả cây (đối chiếu định kỳ).
 *  Trả báo cáo; kiểm kê lưu ở <kho>/DRIVE/kiem-ke.json, mốc ở moc.json (chỉ ghi khi chạy xong phần changes). */
export async function saoLuuDrive(A, K, { goc, thamChieu = new Map(), kiemTraToanBo = false, kichThuocTrang = 100, ngatSauKhoi = Infinity, ngatSauTep = Infinity, bayGio = () => new Date().toISOString() } = {}) {
  const KK = docJson(K.kiemKe, { phienBan: PHIEN_BAN_KHO, goc, tep: {}, thuMuc: {} }), moc = docJson(K.moc, null), nhatKy = [], rep = { batDau: bayGio(), che: null, taiMoi: 0, taiLai: 0, doiTen: 0, xoaONguon: 0, khongQuyen: 0, byteTai: 0, loi: [], nhatKyThuLai: nhatKy };
  if (KK.goc && KK.goc !== goc) throw Error('Kho này thuộc thư mục gốc khác (' + KK.goc + ') – dùng kho riêng');
  const capNhatMeta = (f, nguon) => { const cu = KK.tep[f.id] || { id: f.id, lichSu: [] };
    const doi = cu.md5Goc !== (f.md5Checksum || null) || cu.version !== (f.version || null) || (GOOGLE_DOCS[f.mimeType] && cu.modifiedTime !== f.modifiedTime);
    if (cu.ten && (cu.ten !== f.name || JSON.stringify(cu.parents) !== JSON.stringify(f.parents))) rep.doiTen++;
    Object.assign(cu, { ten: f.name, mime: f.mimeType, parents: f.parents || [], size: +f.size || 0, createdTime: f.createdTime, modifiedTime: f.modifiedTime, version: f.version || null,
      md5Goc: f.md5Checksum || null, quyen: (f.permissions || []).map(p => ({ loai: p.type, vaiTro: p.role, email: p.emailAddress || null })), xoaONguon: !!f.trashed, khongTruyCap: false, thayLuc: bayGio(), nguonThay: nguon });
    if (doi && cu.sha256) cu.canTaiLai = true; KK.tep[f.id] = cu; return cu; };
  // 1) phát hiện thay đổi
  let tokenMoi = null;
  if (!moc || kiemTraToanBo) { rep.che = moc ? 'duyet-lai-toan-bo' : 'lan-dau'; tokenMoi = moc && !kiemTraToanBo ? moc.token : await thuLai(() => A.startPageToken(), nhatKy, 'startPageToken');
    const thay = new Set(), hang = [{ id: goc, duongDan: '' }]; KK.thuMuc[goc] = { id: goc, ten: '(gốc)', duongDan: '', parents: [] };
    while (hang.length) { const t = hang.shift(); let pt = null;
      do { const r = await thuLai(() => A.lietKe(t.id, { pageToken: pt, pageSize: kichThuocTrang }), nhatKy, 'liệt kê ' + t.duongDan); pt = r.next;
        for (const f of r.items) { if (f.mimeType === THU_MUC_MIME) { const dd = (t.duongDan ? t.duongDan + '/' : '') + f.name; KK.thuMuc[f.id] = { id: f.id, ten: f.name, duongDan: dd, parents: f.parents || [] }; hang.push({ id: f.id, duongDan: dd }); }
          else { capNhatMeta(f, 'duyet-cay'); thay.add(f.id); } } } while (pt); }
    if (kiemTraToanBo) for (const [id, x] of Object.entries(KK.tep)) if (!thay.has(id) && !x.xoaONguon && !x.matTrenDrive) {   // không thấy khi duyệt lại: hỏi lại, chưa kết luận đã xóa
      try { capNhatMeta(await thuLai(() => A.meta(id), nhatKy, 'meta ' + id), 'duyet-lai'); } catch (e) { if (laLoiMang(e)) throw e; x.khongTruyCap = true; x.loiTruyCap = e.code; rep.khongQuyen++; } }
    if (moc && kiemTraToanBo) tokenMoi = moc.token; }
  else { rep.che = 'thay-doi'; let pt = moc.token;
    for (;;) { const r = await thuLai(() => A.thayDoi(pt, { pageSize: kichThuocTrang }), nhatKy, 'Changes API');
      for (const c of r.items) {
        if (c.file && c.file.mimeType === THU_MUC_MIME) { const cha = (c.file.parents || [])[0], dd = KK.thuMuc[cha] ? (KK.thuMuc[cha].duongDan ? KK.thuMuc[cha].duongDan + '/' : '') + c.file.name : null; if (dd != null || KK.thuMuc[c.file.id]) KK.thuMuc[c.file.id] = { id: c.file.id, ten: c.file.name, duongDan: dd ?? KK.thuMuc[c.file.id].duongDan, parents: c.file.parents || [] }; continue; }
        if (c.removed) { const x = KK.tep[c.fileId]; if (!x) continue;   // Drive báo removed cả khi MẤT QUYỀN → hỏi lại, không kết luận đã xóa
          try { const f = await thuLai(() => A.meta(c.fileId), nhatKy, 'meta ' + c.fileId); capNhatMeta(f, 'thay-doi'); if (f.trashed) rep.xoaONguon++; }
          catch (e) { if (laLoiMang(e)) throw e; x.khongTruyCap = true; x.loiTruyCap = e.code; rep.khongQuyen++; } continue; }
        const f = c.file; if (!f) continue; const trongGoc = (f.parents || []).some(p => KK.thuMuc[p]) || KK.tep[f.id] || thamChieu.has(f.id);
        if (!trongGoc) continue; capNhatMeta(f, 'thay-doi'); if (f.trashed) rep.xoaONguon++; }
      if (r.next) pt = r.next; else { tokenMoi = r.newStartPageToken; break; } } }
  // tệp Firestore tham chiếu nhưng chưa có trong kiểm kê: hỏi meta trực tiếp (có thể nằm ngoài thư mục gốc)
  for (const id of thamChieu.keys()) if (!KK.tep[id]) { try { capNhatMeta(await thuLai(() => A.meta(id), nhatKy, 'meta ' + id), 'tham-chieu'); } catch (e) { if (laLoiMang(e)) throw e; KK.tep[id] = { id, lichSu: [], matTrenDrive: true, loiTruyCap: e.code, ten: null }; } }
  // 2) tải nội dung còn thiếu / đổi / hỏng
  let soTep = 0;
  for (const x of Object.values(KK.tep)) { if (x.matTrenDrive || x.khongTruyCap) continue;
    if (laGocKhongXuat(x.mime)) { x.khongXuat = true; rep.khongXuat = (rep.khongXuat || 0) + 1; continue; }   // GĐ 2.3.5.4: không tải / không đánh dấu đã sao lưu
    const coBan = x.sha256 && existsSync(K.duongDanNoiDung(x.sha256)); if (coBan && !x.canTaiLai && !x.hong) continue;
    if (x.xoaONguon && coBan) continue;   // đã xóa ở nguồn: giữ bản sao cũ, không tải
    if (soTep >= ngatSauTep) { rep.dungSom = true; break; }
    try { const r = await taiTep(A, K, { id: x.id, name: x.ten, mimeType: x.mime, size: x.size, md5Checksum: x.md5Goc, modifiedTime: x.modifiedTime }, { nhatKy, ngatSauKhoi });
      if (x.sha256 && x.sha256 !== r.sha256) { x.lichSu.push({ sha256: x.sha256, md5: x.md5BanSao, den: bayGio() }); rep.taiLai++; } else if (!x.sha256) rep.taiMoi++; else rep.taiLai++;
      Object.assign(x, { sha256: r.sha256, md5BanSao: r.md5, saoLuuLuc: bayGio(), xuatDang: r.xuat || null, canTaiLai: false, hong: false, xacMinhLuc: bayGio() }); rep.byteTai += r.tai; soTep++; }
    catch (e) { if (e.code === 'NGAT_GIA_LAP' || e.code === 'MANG_HET_LAN') { ghiJson(K.kiemKe, KK); throw e; }
      if (e.code === 403 || e.code === 404) { x.khongTruyCap = true; x.loiTruyCap = e.code; rep.khongQuyen++; } else rep.loi.push({ id: x.id, ten: x.ten, loi: e.message.slice(0, 200) }); } }
  KK.thamChieu = Object.fromEntries([...thamChieu].map(([id, r]) => [id, r]));
  ghiJson(K.kiemKe, KK); if (tokenMoi && !rep.dungSom) ghiJson(K.moc, { token: tokenMoi, luc: bayGio() });   // mốc chỉ tiến khi đã xử lý xong mọi thay đổi
  rep.ketThuc = bayGio(); rep.tong = phanLoai(K, KK, thamChieu); return rep;
}
/** Phân loại trạng thái từng tệp (không đọc Drive). Trả bảng tổng + danh sách. Không bao giờ xóa tệp mồ côi. */
export function phanLoai(K, KK, thamChieu = new Map(KK.thamChieu ? Object.entries(KK.thamChieu) : [])) { const dem = {}, ds = [];
  const idAll = new Set([...Object.keys(KK.tep), ...thamChieu.keys()]);
  for (const id of idAll) { const x = KK.tep[id] || { id, matTrenDrive: true }, tc = thamChieu.get(id) || [], tt = [];
    if (x.matTrenDrive) tt.push(x.sha256 ? 'MAT' : 'MAT'); else if (x.khongTruyCap) tt.push('KHONG_QUYEN');
    if (x.xoaONguon) tt.push('XOA_O_NGUON');
    if (!x.matTrenDrive && !x.khongTruyCap && laGocKhongXuat(x.mime)) tt.push('KHONG_XUAT_DUOC');
    else if (!x.matTrenDrive && !x.khongTruyCap) { if (!x.sha256) tt.push('CHUA_SAO_LUU'); else if (x.canTaiLai) tt.push('NOI_DUNG_DOI'); else if (existsSync(K.duongDanNoiDung(x.sha256))) tt.push('DA_XAC_MINH'); else tt.push('CHUA_SAO_LUU'); }
    if (x.matTrenDrive && !x.sha256) tt.push('CHI_DUONG_DAN');
    tt.push(tc.length ? 'DANG_DUNG' : 'MO_COI'); if (tc.length > 1) tt.push('NHIEU_THAM_CHIEU');
    for (const t of tt) dem[t] = (dem[t] || 0) + 1;
    ds.push({ id, ten: x.ten || null, duongDan: duongDanTep(KK, x), mime: x.mime || null, size: x.size ?? null, md5Goc: x.md5Goc || null, sha256: x.sha256 || null, saoLuuLuc: x.saoLuuLuc || null,
      congTrinh: [...new Set(tc.map(r => r.congTrinh).filter(Boolean))], congViec: [...new Set(tc.map(r => r.congViec).filter(Boolean))], chungTu: [...new Set(tc.map(r => r.chungTu).filter(Boolean))],
      lienKet: tc.map(r => r.path + '#' + r.truong), quyen: x.quyen || [], trangThai: tt, idMoi: x.idMoi || null, khoiPhuc: x.khoiPhuc || null }); }
  return { dem, ds }; }
export const duongDanTep = (KK, x) => { const p = (x.parents || [])[0], t = p && KK.thuMuc[p]; return t ? (t.duongDan ? t.duongDan + '/' : '') + (x.ten || x.id) : (x.ten || x.id); };

// ---------------- KHÔI PHỤC ----------------
/** Chọn tệp cần khôi phục: { tep: [id] } | { thuMuc: id } | { congTrinh } | { congViec } | { chungTu } | { tatCa: true }. */
export function chonTep(KK, chon) { const tc = KK.thamChieu || {}, ids = new Set();
  const conCua = fid => { const out = new Set([fid]); let thay = true; while (thay) { thay = false; for (const t of Object.values(KK.thuMuc)) if ((t.parents || []).some(p => out.has(p)) && !out.has(t.id)) { out.add(t.id); thay = true; } } return out; };
  if (chon.tatCa) Object.keys(KK.tep).forEach(i => ids.add(i));
  for (const i of chon.tep || []) ids.add(i);
  if (chon.thuMuc) { const tm = conCua(chon.thuMuc); for (const x of Object.values(KK.tep)) if ((x.parents || []).some(p => tm.has(p))) ids.add(x.id); }
  for (const [k, v] of [['congTrinh', chon.congTrinh], ['congViec', chon.congViec], ['chungTu', chon.chungTu]]) if (v) for (const [id, rs] of Object.entries(tc)) if (rs.some(r => r[k] === v)) ids.add(id);
  if (chon.congTrinh) for (const t of Object.values(KK.thuMuc)) if (t.ten === chon.congTrinh || (t.duongDan || '').split('/').includes(chon.congTrinh)) for (const x of Object.values(KK.tep)) if ((x.parents || []).some(p => conCua(t.id).has(p))) ids.add(x.id);
  return [...ids].filter(id => KK.tep[id] && KK.tep[id].sha256); }
/** Khôi phục vào THƯ MỤC KHÔI PHỤC RIÊNG trên adapter đích B (không phải thư mục gốc đang dùng). Tạo lại cây thư mục cần thiết (ánh xạ oldFolder → newFolder),
 *  tải lên mỗi tệp đúng 1 lần (nhiều tham chiếu dùng chung newId), tệp mới riêng tư. Có thể chạy lại: bảng ánh xạ lưu bền, tệp đã khôi phục + đúng SHA bỏ qua. */
export async function khoiPhucDrive(B, K, { ids, thuMucDich, bangAnhXa, ngatSauTep = Infinity } = {}) {
  const KK = docJson(K.kiemKe); if (!KK) throw Error('Kho chưa có kiểm kê Drive');
  if (thuMucDich === KK.goc) throw Object.assign(Error('TỪ CHỐI: không khôi phục đè vào thư mục gốc đang dùng – chọn thư mục khôi phục riêng'), { code: 'GHI_DE' });
  const AX = docJson(bangAnhXa, { thuMuc: {}, tep: {}, taoLuc: new Date().toISOString(), thuMucDich }), nhatKy = [], rep = { daTai: 0, boQua: 0, loi: [], byte: 0 };
  if (AX.thuMucDich !== thuMucDich) throw Error('Bảng ánh xạ thuộc lần khôi phục khác');
  const thuMucMoi = async oldId => { if (!oldId || oldId === KK.goc || !KK.thuMuc[oldId]) return thuMucDich; if (AX.thuMuc[oldId]) return AX.thuMuc[oldId];
    const t = KK.thuMuc[oldId], cha = await thuMucMoi((t.parents || [])[0]); const id = await thuLai(() => B.taoThuMuc(t.ten, cha), nhatKy, 'tạo thư mục ' + t.ten); AX.thuMuc[oldId] = id; ghiJson(bangAnhXa, AX); return id; };
  let n = 0;
  for (const id of ids) { const x = KK.tep[id]; if (!x || !x.sha256) { rep.loi.push({ id, loi: 'không có bản sao' }); continue; }
    if (AX.tep[id]) { rep.boQua++; continue; } if (n >= ngatSauTep) { rep.dungSom = true; break; }
    const v = xacMinhNoiDung(K, x.sha256, { md5: x.xuatDang ? null : x.md5Goc }); if (!v.ok) { rep.loi.push({ id, ten: x.ten, loi: 'bản sao không dùng được: ' + v.loi }); continue; }
    const cha = await thuMucMoi((x.parents || [])[0]), ten = x.xuatDang ? x.ten + GOOGLE_DOCS[x.mime][1] : x.ten;
    const phien = await thuLai(() => B.moTaiLen(ten, cha, x.xuatDang || x.mime, v.size), nhatKy, 'mở phiên tải lên ' + ten); let off = 0;
    for (const b of khoiCua(K, x.sha256)) { await thuLai(() => B.taiPhan(phien, off, b, v.size), nhatKy, 'tải lên ' + ten); off += b.length; }   // từng khối 8 MiB, gửi lại khối lỗi
    const moi = await thuLai(() => B.xongTaiLen(phien), nhatKy, 'kết thúc ' + ten); AX.tep[id] = { idMoi: moi, sha256: x.sha256, ten }; ghiJson(bangAnhXa, AX); rep.daTai++; rep.byte += v.size; n++; }
  return { ...rep, anhXa: AX, nhatKyThuLai: nhatKy }; }
/** Cập nhật liên kết tệp trong Firestore theo bảng ánh xạ – CHỈ trên CSDL phục hồi cô lập (dự án demo-* / staging, KHÔNG phải production).
 *  Thay mọi lần xuất hiện oldId trong chuỗi / đối tượng {id,url}; giữ nguyên cấu trúc. Trả số tài liệu / số chỗ đã đổi + danh sách còn trỏ id cũ. */
export async function capNhatLienKet(db, docs, anhXa, { duAn, duAnCam = ['arcotek-giaoviec'], ghi = false } = {}) {
  if (!duAn || duAnCam.includes(duAn) || !/^(demo-|staging-|arcotek-staging)/.test(duAn)) throw Object.assign(Error(`TỪ CHỐI cập nhật liên kết trên dự án "${duAn}" – chỉ CSDL phục hồi cô lập (demo-* / staging)`), { code: 'GHI_DE' });
  const map = Object.fromEntries(Object.entries(anhXa.tep).map(([o, v]) => [o, v.idMoi])), re = new RegExp(Object.keys(map).map(x => x.replace(/[-]/g, '\\-')).join('|') || '(?!)', 'g');
  const doi = v => { if (typeof v === 'string') return v.replace(re, m => map[m]); if (Array.isArray(v)) return v.map(doi); if (v && typeof v === 'object' && !Buffer.isBuffer(v) && v.constructor === Object) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, doi(x)])); return v; };
  let soDoc = 0, soCho = 0; const sau = new Map();
  for (const [p, d] of docs) { const s0 = JSON.stringify(d), m = (s0.match(re) || []).length; if (!m) { sau.set(p, d); continue; } const d2 = doi(d); soDoc++; soCho += m; sau.set(p, d2); if (ghi) await db.doc(p).set(d2); }
  const conCu = [...timThamChieu(sau).keys()].filter(id => map[id] !== undefined);   // vẫn trỏ id CŨ dù đã có id mới → liên kết hỏng
  return { soDoc, soCho, conCu, sau }; }
/** KIỂM TRA ĐỘC LẬP SAU KHÔI PHỤC: đọc lại từ đích B (không dùng kho): mở được, đúng tên, đúng SHA-256, đúng thư mục cha (theo ánh xạ), riêng tư, Firestore không còn liên kết hỏng. */
export async function kiemTraSauKhoiPhuc(B, K, anhXa, { docsSau = null } = {}) { const KK = docJson(K.kiemKe), loi = [], ok = [];
  for (const [old, v] of Object.entries(anhXa.tep)) { const x = KK.tep[old];
    try { const m = await B.meta(v.idMoi), h = createHash('sha256'); let pos = 0; while (pos < (+m.size || 0)) { const b = await B.taiKhoang(v.idMoi, pos, Math.min(+m.size, pos + KHOI) - 1); h.update(b); pos += b.length; if (!b.length) break; }
      const S = (+m.size || 0) ? h.digest('hex') : sha(Buffer.alloc(0)), chaMoi = anhXa.thuMuc[(x.parents || [])[0]] || anhXa.thuMucDich;
      const p = []; if (m.name !== v.ten) p.push('sai tên'); if (S !== x.sha256) p.push('sai SHA-256'); if (!(m.parents || []).includes(chaMoi)) p.push('sai thư mục');
      if ((m.permissions || []).some(q => q.type === 'anyone' || q.type === 'domain')) p.push('LỘ QUYỀN (anyone/domain)');
      (p.length ? loi : ok).push({ old, moi: v.idMoi, ten: m.name, van: p }); } catch (e) { loi.push({ old, moi: v.idMoi, van: ['không mở được: ' + e.message] }); } }
  let lienKetHong = []; if (docsSau) { const tc = timThamChieu(docsSau), moi = new Map(Object.values(anhXa.tep).map(v => [v.idMoi, v]));
    for (const [id, r] of tc) { if (anhXa.tep[id]) lienKetHong.push({ id, loi: 'vẫn trỏ id cũ', noi: r.map(x => x.path) });
      else if (moi.has(id) && loi.some(l => l.moi === id)) lienKetHong.push({ id, loi: 'tệp mới lỗi', noi: r.map(x => x.path) }); } }
  return { dat: ok.length, loi, lienKetHong }; }
/** Dọn tệp tạm cũ (> 7 ngày) – KHÔNG bao giờ xóa nội dung đã sao lưu. */
export function donTam(K, ngay = 7) { let n = 0; for (const f of readdirSync(K.tam)) { const p = join(K.tam, f); if (Date.now() - statSync(p).mtimeMs > ngay * 864e5) { unlinkSync(p); n++; } } return n; }
