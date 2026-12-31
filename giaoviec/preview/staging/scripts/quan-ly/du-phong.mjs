// BẢN SAO DỰ PHÒNG ĐỘC LẬP (quy tắc 3-2-1) – GĐ 2.3.5. Chép kho sao lưu ĐÃ MÃ HÓA sang thư mục khác (ổ cứng ngoài, NAS, hoặc thư mục OneDrive / SharePoint
// đồng bộ cục bộ) rồi KIỂM TRA SHA-256 từng tệp. Không cần quyền Microsoft Graph / Google API: chỉ làm việc với thư mục trên máy. Không chép khóa (khóa không nằm trong kho).
//   import { saoChepDuPhong, kiemTraDuPhong } from './du-phong.mjs'
// Phát hiện: thiếu tệp, sai kích thước, sai SHA-256 (hỏng / bị sửa / mã độc mã hóa đè), tệp tạm / xung đột đồng bộ (OneDrive "-TEN-MAY", "~$", ".tmp"),
// tệp 0 byte (chỗ giữ chỗ chưa tải về), manifest dự phòng chưa ghi xong (đồng bộ dở). KHÔNG BAO GIỜ xóa ở nguồn; ở đích chỉ ghi đè tệp sai / thêm tệp thiếu,
// tệp thừa ở đích (bản cũ đã dọn ở nguồn) được GIỮ, chỉ liệt kê (dọn tay sau khi xác minh).
import { readdirSync, statSync, mkdirSync, copyFileSync, existsSync, readFileSync, writeFileSync, renameSync, createReadStream, openSync, readSync, closeSync } from 'node:fs';
import { join, relative, dirname, sep } from 'node:path'; import { createHash } from 'node:crypto';
export const TEP_MANIFEST = 'MANIFEST-DU-PHONG.json';
const BO_QUA = [/^nhat-ky[\\/]/, /^QUAN-LY[\\/]khoa\.json$/, /\.dang-ghi([\\/]|$)/, /^DRIVE[\\/]tam[\\/]/, new RegExp('^' + TEP_MANIFEST.replace('.', '\\.') + '$')];
const TAM = [/(^|[\\/])~\$/, /\.tmp$/i, /\.partial$/i, /-[A-Z0-9-]{3,}-\d+(\.\w+)?$/, /\(\d+\)(\.\w+)?$/, /\.phan$/];   // tạm / xung đột đồng bộ / tải dở
function* duyet(goc, d = goc) { let ds; try { ds = readdirSync(d, { withFileTypes: true }); } catch { return; }
  for (const e of ds) { const p = join(d, e.name), r = relative(goc, p).split(sep).join('/'); if (BO_QUA.some(x => x.test(r))) continue; if (e.isDirectory()) yield* duyet(goc, p); else if (e.isFile()) yield r; } }
export function shaTep(p) { const h = createHash('sha256'), fd = openSync(p, 'r'), b = Buffer.alloc(4 << 20); try { let n; while ((n = readSync(fd, b, 0, b.length, null)) > 0) h.update(b.subarray(0, n)); } finally { closeSync(fd); } return h.digest('hex'); }
/** Chép kho → đích. Tệp đã có ở đích cùng kích thước + cùng SHA thì bỏ qua (gia tăng). Ghi manifest CUỐI CÙNG (đổi tên nguyên tử) → manifest có nghĩa là bản dự phòng hoàn tất. */
export function saoChepDuPhong(kho, dich, { bayGio = () => new Date().toISOString(), ngatSau = Infinity } = {}) {
  if (!existsSync(kho)) throw Object.assign(Error('Không thấy kho sao lưu ' + kho), { code: 'THIEU_KHO' });
  if (!existsSync(dich)) throw Object.assign(Error('Không thấy thư mục dự phòng ' + dich + ' (ổ ngoài chưa cắm / thư mục đồng bộ chưa có)'), { code: 'THIEU_DICH' });
  const r = { batDau: bayGio(), chep: 0, boQua: 0, byte: 0, tep: {}, loi: [] }; let n = 0;
  for (const rel of duyet(kho)) { const a = join(kho, rel), b = join(dich, rel), st = statSync(a), sha = shaTep(a); r.tep[rel] = { size: st.size, sha256: sha };
    if (existsSync(b) && statSync(b).size === st.size && shaTep(b) === sha) { r.boQua++; continue; }
    if (n >= ngatSau) { r.dungSom = true; break; }
    try { mkdirSync(dirname(b), { recursive: true }); copyFileSync(a, b + '.dang-chep'); if (shaTep(b + '.dang-chep') !== sha) throw Error('SHA sau chép không khớp'); renameSync(b + '.dang-chep', b); r.chep++; r.byte += st.size; n++; }
    catch (e) { r.loi.push({ tep: rel, loi: e.message }); } }
  if (!r.dungSom && !r.loi.length) { const m = { phienBan: 1, taoLuc: bayGio(), nguon: 'kho ARCOTEK (đã mã hóa)', soTep: Object.keys(r.tep).length, tongByte: Object.values(r.tep).reduce((s, x) => s + x.size, 0), tep: r.tep };
    writeFileSync(join(dich, TEP_MANIFEST + '.dang-ghi'), JSON.stringify(m)); renameSync(join(dich, TEP_MANIFEST + '.dang-ghi'), join(dich, TEP_MANIFEST)); r.manifest = true; }
  r.ketThuc = bayGio(); return r; }
/** Kiểm tra độc lập bản dự phòng theo manifest của CHÍNH nó (không cần nguồn): dùng được khi máy chính đã hỏng. */
export function kiemTraDuPhong(dich, { khoNguon = null } = {}) {
  const out = { ok: false, thieuManifest: false, dongBoDo: false, thieu: [], saiKichThuoc: [], saiSha: [], tepTam: [], rong: [], thua: [], soTep: 0, tongByte: 0, cuSoVoiNguon: [] };
  if (!existsSync(dich)) return { ...out, loi: 'THIEU_DICH' };
  const mp = join(dich, TEP_MANIFEST); if (existsSync(mp + '.dang-ghi')) out.dongBoDo = true;
  if (!existsSync(mp)) { out.thieuManifest = true; return out; }
  let m; try { m = JSON.parse(readFileSync(mp, 'utf8')); } catch { out.thieuManifest = true; out.loi = 'manifest hỏng'; return out; }
  out.taoLuc = m.taoLuc; out.soTep = m.soTep; out.tongByte = m.tongByte;
  for (const [rel, x] of Object.entries(m.tep)) { const p = join(dich, rel); if (!existsSync(p)) { out.thieu.push(rel); continue; } const s = statSync(p).size;
    if (s === 0 && x.size > 0) { out.rong.push(rel); continue; } if (s !== x.size) { out.saiKichThuoc.push(rel); continue; } if (shaTep(p) !== x.sha256) out.saiSha.push(rel); }
  const co = new Set(Object.keys(m.tep)); for (const rel of duyet(dich)) { if (rel.endsWith('.dang-chep') || TAM.some(t => t.test(rel))) out.tepTam.push(rel); else if (!co.has(rel)) out.thua.push(rel); }
  if (khoNguon && existsSync(khoNguon)) for (const rel of duyet(khoNguon)) if (!co.has(rel)) out.cuSoVoiNguon.push(rel);   // tệp mới ở nguồn chưa có trong dự phòng
  out.ok = !out.thieu.length && !out.saiKichThuoc.length && !out.saiSha.length && !out.rong.length && !out.dongBoDo;
  return out; }
export const tomTatDuPhong = v => v.loi === 'THIEU_DICH' ? 'KHÔNG THẤY thư mục dự phòng (ổ ngoài chưa cắm?)' : v.thieuManifest ? 'CHƯA CÓ bản dự phòng hoàn tất (thiếu manifest)' :
  v.ok ? `ĐẠT – ${v.soTep} tệp, ${(v.tongByte / 2 ** 20).toFixed(1)} MiB, tạo ${v.taoLuc}${v.cuSoVoiNguon.length ? ` · ${v.cuSoVoiNguon.length} tệp mới ở nguồn chưa chép` : ''}${v.tepTam.length ? ` · ${v.tepTam.length} tệp tạm/xung đột` : ''}` :
  `LỖI – thiếu ${v.thieu.length}, sai kích thước ${v.saiKichThuoc.length}, sai SHA ${v.saiSha.length}, 0 byte (chưa tải về) ${v.rong.length}${v.dongBoDo ? ', ĐỒNG BỘ DỞ' : ''}`;
