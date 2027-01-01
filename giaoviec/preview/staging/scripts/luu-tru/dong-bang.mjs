// LƯU TRỮ ĐÓNG BĂNG CÔNG TRÌNH ĐÃ HOÀN THÀNH (GĐ 2.3.5.2 – NGUYÊN MẪU, CHỈ DỮ LIỆU GIẢ). KHÔNG tự di chuyển / xóa dữ liệu thật.
// dongBang: gom MỌI tài liệu của công trình (chung + tài chính riêng + việc + đơn + phiếu + tin nhắn + nhật ký) → gói MÃ HÓA (AES-256-GCM) + chỉ mục tra cứu KHÔNG có tiền.
// kiemGoi: giải mã, so từng tài liệu với CSDL (băm) – chỉ khi khớp 100% mới cho phép gỡ khỏi CSDL hoạt động (gỡ là bước riêng, có xác nhận).
// moBang: khôi phục ĐẦY ĐỦ từ gói (tạo lại đúng đường dẫn, không ghi đè tài liệu đang có) → đối soát lại. Liên kết tệp (File ID trong docs[] / files[]) giữ nguyên;
// tài chính vẫn chỉ nằm ở collection riêng khi mở băng (quyền không đổi); chỉ mục luu_tru/{id} chỉ có mã, tên, trạng thái, số lượng, băm.
import { createCipheriv, createDecipheriv, randomBytes, scryptSync, createHash } from 'node:crypto';
import { finLeaks } from '../../../security/model/perm-model.js';
const sha = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const cuaCongTrinh = (p, d, id) => { const s = p.split('/'); if (['projects', 'project_fin', 'project_budget', 'project_costs', 'project_findocs'].includes(s[0]) && s[1] === id) return true;
  if (['tasks', 'receipts', 'stock_moves', 'fin_tx', 'chats'].includes(s[0]) && s.length === 2 && d && (d.projectId === id || (d.form && d.form.data && d.form.data.projectId === id))) return true; return false; };
/** D: Map(path → dữ liệu). Trả { goi (Buffer mã hóa), chiMuc, duongDan[] }. Con (lines, messages, entries, adjustments) theo cha. */
export function dongBang(D, id, matKhau) { const goc = new Set([...D].filter(([p, d]) => cuaCongTrinh(p, d, id)).map(([p]) => p.split('/').slice(0, 2).join('/')));
  const ds = [...D.keys()].filter(p => goc.has(p.split('/').slice(0, 2).join('/'))).sort(), noiDung = ds.map(p => ({ p, d: D.get(p), h: sha(D.get(p)) }));
  const salt = randomBytes(16), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', scryptSync(matKhau, salt, 32), iv), b = Buffer.concat([c.update(JSON.stringify(noiDung)), c.final()]);
  const p0 = D.get('projects/' + id) || {}, chiMuc = { id, code: p0.code || id, name: p0.name || '', status: p0.status || '', soTaiLieu: ds.length, soTep: ds.reduce((a, p) => a + ['docs', 'files', 'att'].reduce((x, k) => x + (Array.isArray(D.get(p)[k]) ? D.get(p)[k].length : 0), 0), 0), bamGoi: null, dongBangLuc: new Date().toISOString() };
  const goi = Buffer.concat([Buffer.from('ARCARC01'), salt, iv, c.getAuthTag(), b]); chiMuc.bamGoi = createHash('sha256').update(goi).digest('hex'); return { goi, chiMuc, duongDan: ds }; }
export function moGoi(goi, matKhau) { if (goi.subarray(0, 8).toString() !== 'ARCARC01') throw Error('Không phải gói lưu trữ'); const d = createDecipheriv('aes-256-gcm', scryptSync(matKhau, goi.subarray(8, 24), 32), goi.subarray(24, 36)); d.setAuthTag(goi.subarray(36, 52));
  try { return JSON.parse(Buffer.concat([d.update(goi.subarray(52)), d.final()]).toString()); } catch { throw Object.assign(Error('Sai khóa hoặc gói bị sửa'), { code: 'SAI_KHOA' }); } }
/** So gói với CSDL hiện tại – trả { khop, lech[] }. */
export function kiemGoi(goi, matKhau, D) { const nd = moGoi(goi, matKhau), lech = nd.filter(x => !D.has(x.p) || sha(D.get(x.p)) !== x.h || sha(x.d) !== x.h).map(x => x.p); return { khop: !lech.length, lech, so: nd.length }; }
/** Mở băng vào Map đích: không ghi đè tài liệu đang có (trùng đường dẫn khác nội dung → xung đột, dừng). */
export function moBang(goi, matKhau, D) { const nd = moGoi(goi, matKhau), xd = nd.filter(x => D.has(x.p) && sha(D.get(x.p)) !== x.h).map(x => x.p); if (xd.length) return { ok: false, xungDot: xd };
  for (const x of nd) if (!D.has(x.p)) D.set(x.p, structuredClone(x.d)); return { ok: true, so: nd.length }; }
export const chiMucSach = chiMuc => !finLeaks('projects/x', chiMuc).length && !/contract|price|amount|value|budget|cost|profit/i.test(Object.keys(chiMuc).join(','));
