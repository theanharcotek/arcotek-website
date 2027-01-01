// GĐ 2.3.5.3 – ĐỐI CHIẾU HAI CHIỀU sau phục hồi toàn bộ: nguồn (tại mốc sao lưu) ↔ đích, theo NHÓM nghiệp vụ, phát hiện CẢ thiếu, thừa, khác nội dung,
// liên kết gãy (doc_links, tham chiếu tệp), tài khoản (UID, trạng thái khóa) và phân quyền. Không in giá trị tài liệu – chỉ đường dẫn.
import { timThamChieu } from './drive/drive-lib.mjs';
export const NHOM = [
  ['phan-quyen', p => /^(users|perm_audit)\//.test(p)], ['cong-trinh', p => /^projects\//.test(p)], ['don-tu', (p, d) => /^tasks\/[^/]+$/.test(p) && d && d.kind === 'form'],
  ['cong-viec', p => /^(tasks|templates)\//.test(p)], ['kho', p => /^(items|catalog|stock_moves|po_track|po_over|receipts|item_costs|stock_move_costs|chot_so|opening_balance)\//.test(p) || p === 'meta/costing'],
  ['tai-chinh', p => /^(project_fin|project_budget|project_costs|project_findocs|fin_tx)\//.test(p)], ['lien-ket', p => /^doc_links\//.test(p)], ['trao-doi', p => /^chats\//.test(p)],
  ['lich-su', p => /^(_xoa|system|meta)\//.test(p)], ['khac', () => true]];
export const nhomCua = (p, d) => NHOM.find(([, f]) => f(p, d))[0];
const J = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(y => [y, x[y]])) : x);
/** nguon, dich: { đường dẫn: dữ liệu } (đã bỏ _u / đổi ngược id tệp nếu có). bo(p): đường dẫn vận hành được phép khác. taiKhoan: { nguon: [{uid, disabled}], dich: [...] }. */
export function doiChieuHaiChieu(nguon, dich, { bo = () => false, taiKhoan = null } = {}) { const kq = { nhom: {}, taiKhoan: null, tep: null, lienKet: [], dat: true };
  const them = (p, d) => { const n = nhomCua(p, d); return (kq.nhom[n] ||= { nguon: 0, dich: 0, thieu: [], thua: [], khac: [] }); };
  for (const [p, d] of Object.entries(nguon)) { if (bo(p)) continue; const g = them(p, d); g.nguon++; if (!(p in dich)) g.thieu.push(p); else if (J(d) !== J(dich[p])) g.khac.push(p); }
  for (const [p, d] of Object.entries(dich)) { if (bo(p)) continue; const g = them(p, d); g.dich++; if (!(p in nguon)) g.thua.push(p); }
  for (const [p, d] of Object.entries(dich)) if (/^doc_links\/[^/]+$/.test(p)) for (const k of ['from', 'to']) if (d[k] && !(d[k] in dich)) kq.lienKet.push(p + '#' + k + '→' + d[k]);
  const tN = timThamChieu(new Map(Object.entries(nguon))), tD = timThamChieu(new Map(Object.entries(dich))), kt = m => new Set([...m].flatMap(([id, r]) => r.map(x => id + '@' + x.path + '#' + x.truong)));
  const a = kt(tN), b = kt(tD); kq.tep = { nguon: tN.size, dich: tD.size, thieu: [...a].filter(x => !b.has(x)), thua: [...b].filter(x => !a.has(x)) };
  if (taiKhoan) { const mN = new Map(taiKhoan.nguon.map(u => [u.uid, u])), mD = new Map(taiKhoan.dich.map(u => [u.uid, u]));
    kq.taiKhoan = { nguon: mN.size, dich: mD.size, thieu: [...mN.keys()].filter(u => !mD.has(u)), thua: [...mD.keys()].filter(u => !mN.has(u)), khac: [...mN.keys()].filter(u => mD.has(u) && !!mN.get(u).disabled !== !!mD.get(u).disabled) }; }
  kq.dat = Object.values(kq.nhom).every(g => !g.thieu.length && !g.thua.length && !g.khac.length) && !kq.lienKet.length && !kq.tep.thieu.length && !kq.tep.thua.length && (!kq.taiKhoan || (!kq.taiKhoan.thieu.length && !kq.taiKhoan.thua.length && !kq.taiKhoan.khac.length));
  return kq; }
export const tomTat = kq => Object.entries(kq.nhom).map(([n, g]) => `${n} ${g.dich}/${g.nguon}${g.thieu.length ? ' thiếu ' + g.thieu.length : ''}${g.thua.length ? ' thừa ' + g.thua.length : ''}${g.khac.length ? ' khác ' + g.khac.length : ''}`).join(' · ')
  + ` · tệp ${kq.tep.dich}/${kq.tep.nguon}` + (kq.taiKhoan ? ` · tài khoản ${kq.taiKhoan.dich}/${kq.taiKhoan.nguon}` : '') + (kq.lienKet.length ? ` · liên kết gãy ${kq.lienKet.length}` : '');
