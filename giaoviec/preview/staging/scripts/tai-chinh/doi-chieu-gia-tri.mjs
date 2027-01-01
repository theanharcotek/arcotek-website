// ĐỐI CHIẾU + XỬ LÝ TỪNG GIÁ TRỊ TÀI CHÍNH ĐÃ PHÁT HIỆN KHI TÁCH (GĐ 2.3.5.2). Không bỏ giá trị nào; không đưa tiền trở lại vùng chung; "sạch" chỉ khi MỌI giá trị đã ở trạng thái cuối có phê duyệt.
// Nguồn: báo cáo mã hóa ARCFIN01 do tach-tai-chinh.mjs ghi (chuyen[] + boKhoiDich[]) + trạng thái Firestore đích + nhật ký xử lý mã hóa (<báo cáo>.xu-ly.enc, chỉ nối thêm).
// Nhóm: A đã chuyển chính xác · B đã có ở đích, trùng khớp · C xung đột · D chưa xác định nơi nhận · E lịch sử cần lưu trữ · F tính lại được từ chứng từ gốc · G không hợp lệ, cần BGĐ duyệt.
// Quy trình mỗi giá trị chưa có nơi nhận: de-xuat (người có quyền xem miền tài chính đó) → duyet (Ban giám đốc, KHÁC người đề xuất) → ap-dung (ghi vùng riêng có kiểm trùng, hoặc lưu trữ mã hóa, hoặc ghi bằng chứng tính lại).
//   node tai-chinh/doi-chieu-gia-tri.mjs danh-sach  --project P --bao-cao <tệp.enc> --nguoi <uid>           (giá trị chỉ hiện nếu người đó có quyền miền tương ứng)
//   node tai-chinh/doi-chieu-gia-tri.mjs de-xuat    --project P --bao-cao <tệp.enc> --nguoi <uid> --ma <mã> --cach chuyen|luu-tru|tinh-lai|khong-hop-le [--noi-nhan <col/id#legacy.k>] --ly-do "…"
//   node tai-chinh/doi-chieu-gia-tri.mjs duyet|tu-choi --project P --bao-cao <tệp.enc> --nguoi <uid BGĐ> --ma <mã> --ly-do "…"
//   node tai-chinh/doi-chieu-gia-tri.mjs ap-dung    --project demo-…|staging-… --bao-cao <tệp.enc> --nguoi <uid> --ma <mã>
//   node tai-chinh/doi-chieu-gia-tri.mjs trang-thai --project P --bao-cao <tệp.enc>                           (mã 0: 0 chờ VÀ bằng chứng xác minh đạt; 12 còn chờ duyệt; 16 đã duyệt nhưng bằng chứng thiếu / sai)
// Khóa: ARCOTEK_KHOA_BAO_CAO (hoặc SAO_LUU_KHOA) – KHÔNG in, KHÔNG ghi vào nhật ký. Mất khóa → báo rõ phần không giải mã được (xem tai-chinh/khoa-du-phong.mjs).
import { docBaoCao, sha, bang, khoaHoSo, DICH_RIENG, CHO_PHEP_GHI, PHIEN_BAN } from './tach-lib.mjs';
import { capCheck, finLeaks, finPublicGroup } from '../../../security/model/perm-model.js';
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto'; import { appendFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs'; import { dirname } from 'node:path';
import { xacMinhBangChung } from './xac-minh-lib.mjs';
export const tepXuLy = bc => bc + '.xu-ly.enc', tepLuuTru = bc => bc + '.luu-tru.enc';
/** Định danh nội dung báo cáo tách (ổn định, không phụ thuộc IV mã hóa) – gắn vào mỗi mục kho lưu trữ để phát hiện mục của báo cáo KHÁC. */
export const idBaoCao = bc => sha({ project: bc.project, chuyen: bc.chuyen, boKhoiDich: bc.boKhoiDich }).slice(0, 24);
/** Đọc kho lưu trữ mã hóa TỪNG DÒNG, không dừng ở dòng lỗi: { coTep, muc:[…], loi:[{ dong, code }] } – không ném lỗi, không in giá trị. */
export function docLuuTru(bcTep, mk) { const tep = tepLuuTru(bcTep); if (!existsSync(tep)) return { coTep: false, muc: [], loi: [] }; const k = scryptSync(mk, 'arcotek-xu-ly-gia-tri', 32), muc = [], loi = [];
  readFileSync(tep, 'utf8').split('\n').forEach((l, i) => { if (!l.trim()) return; try { const x = Buffer.from(l, 'base64'), d = createDecipheriv('aes-256-gcm', k, x.subarray(0, 12)); d.setAuthTag(x.subarray(12, 28)); muc.push({ dong: i + 1, ...JSON.parse(Buffer.concat([d.update(x.subarray(28)), d.final()]).toString()) }); } catch { loi.push({ dong: i + 1, code: 'LT_HONG' }); } });
  return { coTep: true, muc, loi }; }
const maCua = x => sha((x.tu || (x.path + '#' + x.truong))).slice(0, 12);
// ---------- nhật ký mã hóa chỉ nối thêm ----------
function ghiMaHoa(tep, mk, r) { const k = scryptSync(mk, 'arcotek-xu-ly-gia-tri', 32), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', k, iv), b = Buffer.concat([c.update(JSON.stringify(r)), c.final()]); mkdirSync(dirname(tep), { recursive: true }); appendFileSync(tep, Buffer.concat([iv, c.getAuthTag(), b]).toString('base64') + '\n'); }
function docMaHoa(tep, mk) { if (!existsSync(tep)) return []; const k = scryptSync(mk, 'arcotek-xu-ly-gia-tri', 32);
  return readFileSync(tep, 'utf8').split('\n').filter(Boolean).map((l, i) => { const x = Buffer.from(l, 'base64'), d = createDecipheriv('aes-256-gcm', k, x.subarray(0, 12)); d.setAuthTag(x.subarray(12, 28)); try { return JSON.parse(Buffer.concat([d.update(x.subarray(28)), d.final()]).toString()); } catch { throw Object.assign(Error(`Nhật ký xử lý dòng ${i + 1} bị sửa hoặc sai khóa`), { code: 'SAI_KHOA' }); } }); }
export const docNhatKyXuLy = (bc, mk) => docMaHoa(tepXuLy(bc), mk);
// ---------- miền quyền của từng giá trị (perm-model – một nguồn quyền) ----------
export function mienQuyen(path) { const g = finPublicGroup(path) || path.split('/')[0];
  return g === 'projects' ? 'fin.contract.view' : ['items', 'catalog', 'stock_moves', 'po_over', 'po_track_lines', 'po_track'].includes(g) ? 'kho.price' : g === 'users' ? 'fin.profit.view' : 'fin.actual.view'; }
const coQuyen = (user, path) => !!user && user.active !== false && capCheck(user, mienQuyen(path), null, user.uid);
const laBGD = user => !!user && user.active !== false && user.profile === 'bgd';
// ---------- tìm bằng chứng tính lại (F) trong dữ liệu đích (vùng riêng / chứng từ) ----------
function bangChung(b, D) { const v = typeof b.giaTri === 'object' && b.giaTri && 'price' in b.giaTri ? b.giaTri.price : b.giaTri, seg = b.path.split('/');
  const dongs = [...D].filter(([p]) => /^receipts\/[^/]+\/lines\/[^/]+$/.test(p));
  if (seg[0] === 'po_track' && seg[2] === 'lines') { const line = D.get(b.path) || {}, po = seg[1];
    const hit = dongs.find(([p, d]) => { const r = D.get(p.split('/').slice(0, 2).join('/')) || {}; return r.poId === po && (d.item || d.itemId) === line.item && d.price === v; }); return hit ? hit[0] : null; }
  if (seg[0] === 'catalog') { const ma = seg.length === 2 && !b.truong.startsWith('items.') ? seg[1] : (b.truong.split('.')[1]);
    const hit = dongs.find(([, d]) => (d.item || d.itemId) === ma && d.price === v); if (hit) return hit[0];
    const ic = D.get('item_costs/' + ma); if (ic && (ic.last === v || (ic.legacy && ic.legacy.last === v))) return 'item_costs/' + ma; return null; }
  if (seg[0] === 'projects' && ['profit', 'margin'].includes(b.truong)) { const f = D.get('project_fin/' + seg[1]), tt = [...D].filter(([p, d]) => p.startsWith(`project_costs/${seg[1]}/entries/`) && d.kind === 'thuc-te').reduce((a, [, d]) => a + d.amount, 0);
    const hd = f && (f.contracts || []).reduce((a, c) => a + (+c.total || 0), 0); return hd && b.truong === 'profit' && hd - tt === v ? `project_fin/${seg[1]} − project_costs/${seg[1]}` : null; }
  return null; }
/** Phân loại toàn bộ giá trị (chuyen + bo). D: Map trạng thái đích hiện tại; xl: nhật ký xử lý. Trả [{ ma, nguon, nhom, trangThai, deXuat, bangChung, … }]. */
/** GĐ 2.3.5.3 – XÁC MINH BẰNG CHỨNG độc lập trước khi kết thúc phục hồi / mở tài khoản / cho phép ghi (xem xac-minh-lib.mjs). */
export function xacMinh({ bcTep, mk, D, thamSo = {} }) { return xacMinhBangChung({ bcTep, mk, D, thamSo, G: { docBaoCao, docNhatKyXuLy, docLuuTru, phanLoai, idBaoCao, tepLuuTru, tepXuLy, maCua, sha, bang, khoaHoSo } }); }
export function phanLoai(bc, D, xl = []) { const out = [], theoMa = new Map(); for (const r of xl) { if (!theoMa.has(r.ma)) theoMa.set(r.ma, []); theoMa.get(r.ma).push(r); }
  for (const c of bc.chuyen || []) { const [dp, tr] = c.den.split('#'), d = D.get(dp); let v, coSan = false;
    if (tr.startsWith('docs[')) { const k = tr.slice(5, -1), e = ((d && d.docs) || []).find(x => khoaHoSo(x) === k); v = e; coSan = !(d && d._nguonGoc && Object.keys(d._nguonGoc).some(x => x.includes(k.replace(/[.~*/[\]]/g, '_')))); }
    else { const k = tr.replace(/^legacy\./, ''); v = d && d.legacy ? d.legacy[k] : undefined; coSan = !(d && d._nguonGoc && d._nguonGoc['legacy_' + k]); }
    const khop = v !== undefined && sha(v) === c.sha, xd = d && (d._xungDot || []).find(x => x.khoa === tr);
    out.push({ ma: maCua(c), nguon: c.tu, dich: c.den, nhom: v === undefined ? 'D' : khop ? (coSan ? 'B' : 'A') : xd ? 'C' : 'C', trangThai: khop ? 'xong' : xd ? 'xong-co-quyet-dinh' : 'cho', mien: mienQuyen(c.tu.split('#')[0]), sha: c.sha }); }
  for (const b of bc.boKhoiDich || []) { const ma = maCua(b), bcg = bangChung(b, D), g = b.path.split('/')[0];
    const nhom = g === 'users' ? 'G' : bcg ? 'F' : ['po_track', 'po_over', 'tasks', 'templates', 'catalog', 'projects'].includes(g) ? 'E' : 'D';
    const deXuat = nhom === 'F' ? { cach: 'tinh-lai', noiNhan: bcg } : nhom === 'E' ? { cach: 'luu-tru', noiNhan: 'kho lưu trữ tài chính mã hóa (kèm bộ sao lưu)' } : nhom === 'G' ? { cach: 'khong-hop-le', noiNhan: 'BGĐ quyết định' } : { cach: null, noiNhan: null };
    const hs = theoMa.get(ma) || [], cuoi = [...hs].reverse(), dx = cuoi.find(x => x.hanhDong === 'de-xuat'), dy = dx && cuoi.find(x => (x.hanhDong === 'duyet' || x.hanhDong === 'tu-choi') && x.luc >= dx.luc), ad = dy && dy.hanhDong === 'duyet' && cuoi.find(x => x.hanhDong === 'ap-dung' && x.luc >= dy.luc && x.ketQua === 'thanh-cong');
    out.push({ ma, nguon: b.path + '#' + b.truong, nhom, deXuatTuDong: deXuat, bangChung: bcg, mien: mienQuyen(b.path), sha: b.sha || sha(b.giaTri),
      trangThai: ad ? 'xong' : dy ? (dy.hanhDong === 'duyet' ? 'da-duyet-cho-ap-dung' : 'bi-tu-choi') : dx ? 'cho-duyet' : 'cho', lichSu: hs.map(x => ({ hanhDong: x.hanhDong, boi: x.boi, luc: x.luc, lyDo: x.lyDo, ketQua: x.ketQua || null })) }); }
  return out; }
export const demNhom = L => L.reduce((a, x) => (a[x.nhom] = (a[x.nhom] || 0) + 1, a), {});
/** Số giá trị CHƯA ở trạng thái cuối (dùng cho biên bản mở lại). GĐ 2.3.5.3: = chưa duyệt xong HOẶC chưa XÁC MINH được bằng chứng
 *  (QA 2.3.5.2: thiếu .luu-tru.enc / thiếu chứng từ vẫn trả 0). D phải là dữ liệu đích ĐỌC ĐỦ; D rỗng → mọi giá trị chuyển / tính lại đều chưa xác minh. */
export function soChoXuLy(bcTep, mk, D = new Map()) { const x = xacMinh({ bcTep, mk, D }); if (x.loiChung.length) throw Object.assign(Error(x.loiChung.map(l => l.code).join(', ')), { code: x.loiChung[0].code });
  return x.muc.filter(m => m.trangThaiDuyet !== 'xong' || m.trangThaiXacMinh !== 'DA_XAC_MINH').length; }
// ---------- hành động (kiểm quyền + nhật ký; không đọc / in khóa) ----------
const CACH = ['chuyen', 'luu-tru', 'tinh-lai', 'khong-hop-le'];
export function deXuat({ bcTep, mk, bc, D, users, nguoi, ma, cach, noiNhan = null, lyDo }) { const u = users[nguoi], x = phanLoai(bc, D, docNhatKyXuLy(bcTep, mk)).find(y => y.ma === ma);
  if (!x || x.dich) throw Error('Không có giá trị chờ xử lý mã ' + ma); if (!coQuyen(u, x.nguon)) throw Object.assign(Error(`${nguoi} không có quyền ${x.mien} để đề xuất`), { code: 'KHONG_QUYEN' });
  if (!CACH.includes(cach) || !lyDo) throw Error('Cần --cach ' + CACH.join('|') + ' và --ly-do'); if (cach === 'chuyen') kiemNoiNhan(noiNhan);
  if (cach === 'tinh-lai' && !x.bangChung) throw Error('Không tìm thấy chứng từ gốc để tính lại – chọn luu-tru hoặc chuyen');
  const r = { ma, hanhDong: 'de-xuat', boi: nguoi, luc: new Date().toISOString(), cach, noiNhan: cach === 'tinh-lai' ? x.bangChung : noiNhan, lyDo, nhom: x.nhom, phienBan: PHIEN_BAN }; ghiMaHoa(tepXuLy(bcTep), mk, r); return r; }
export function duyet({ bcTep, mk, bc, D, users, nguoi, ma, lyDo, tuChoi = false }) { const u = users[nguoi], xl = docNhatKyXuLy(bcTep, mk), x = phanLoai(bc, D, xl).find(y => y.ma === ma);
  if (!x || x.trangThai !== 'cho-duyet') throw Error('Giá trị ' + ma + ' không ở trạng thái chờ duyệt'); if (!laBGD(u)) throw Object.assign(Error(`${nguoi} không phải Ban giám đốc – không được duyệt`), { code: 'KHONG_QUYEN' });
  const dx = [...xl].reverse().find(y => y.ma === ma && y.hanhDong === 'de-xuat'); if (dx.boi === nguoi) throw Object.assign(Error('Người duyệt phải KHÁC người đề xuất'), { code: 'TU_DUYET' }); if (!lyDo) throw Error('Cần --ly-do');
  const r = { ma, hanhDong: tuChoi ? 'tu-choi' : 'duyet', boi: nguoi, luc: new Date().toISOString(), lyDo, deXuatCua: dx.boi }; ghiMaHoa(tepXuLy(bcTep), mk, r); return r; }
function kiemNoiNhan(n) { if (!n || !/^[a-z_]+\/[^/#]+(\/[a-z_]+\/[^/#]+)*#legacy\.[A-Za-z0-9_]+$/.test(n)) throw Error('--noi-nhan phải dạng <col>/<id>#legacy.<truong>');
  const col = n.split('/')[0]; if (!DICH_RIENG.includes(col)) throw Object.assign(Error('TỪ CHỐI: nơi nhận ' + col + ' không phải vùng tài chính riêng – không đưa tiền về vùng chung'), { code: 'VUNG_CHUNG' });
  if (finPublicGroup(n.split('#')[0])) throw Object.assign(Error('TỪ CHỐI: nơi nhận là tài liệu chung'), { code: 'VUNG_CHUNG' }); }
/** Áp dụng giá trị đã duyệt. db: Admin/giả lập; cần khóa để đọc giá trị gốc. chuyen → ghi vùng riêng (kiểm trùng; khác giá trị → dừng); luu-tru → kho mã hóa; tinh-lai → ghi bằng chứng; khong-hop-le → chỉ nhật ký. */
export async function apDung({ db, duAn, FieldValue, bcTep, mk, bc, D, users, nguoi, ma }) { if (!CHO_PHEP_GHI.test(duAn || '')) throw Object.assign(Error('TỪ CHỐI: chỉ áp dụng trên đích cô lập demo-*/staging-*'), { code: 'GHI_DE' });
  const xl = docNhatKyXuLy(bcTep, mk), x = phanLoai(bc, D, xl).find(y => y.ma === ma); if (!x || x.trangThai !== 'da-duyet-cho-ap-dung') throw Error('Giá trị ' + ma + ' chưa được duyệt');
  if (!coQuyen(users[nguoi], x.nguon)) throw Object.assign(Error(nguoi + ' không có quyền ' + x.mien), { code: 'KHONG_QUYEN' });
  const dx = [...xl].reverse().find(y => y.ma === ma && y.hanhDong === 'de-xuat'), goc = bc.boKhoiDich.find(b => maCua(b) === ma), luc = new Date().toISOString(); let ketQua = 'thanh-cong', chiTiet = '';
  if (dx.cach === 'chuyen') { kiemNoiNhan(dx.noiNhan); const [dp, tr] = dx.noiNhan.split('#'), k = tr.slice(7), s = await db.doc(dp).get(), cur = s.exists ? s.data() : undefined, co = cur && cur.legacy && cur.legacy[k];
    if (co !== undefined && !bang(co, goc.giaTri)) { ketQua = 'xung-dot'; chiTiet = 'nơi nhận đã có giá trị khác – không ghi đè'; }
    else if (co !== undefined) chiTiet = 'đã có giá trị trùng khớp – không ghi trùng';
    else { const data = { legacy: { ...((cur && cur.legacy) || {}), [k]: goc.giaTri }, _nguonGoc: { ...((cur && cur._nguonGoc) || {}), ['legacy_' + k]: { tu: x.nguon, phienBan: PHIEN_BAN, xuLy: ma, duyet: true } }, _u: FieldValue.serverTimestamp() };
      const b = db.batch(); if (s.exists) b.update(db.doc(dp), data, { lastUpdateTime: s.updateTime }); else b.create(db.doc(dp), data); await b.commit(); chiTiet = 'đã ghi ' + dx.noiNhan; } }
  else if (dx.cach === 'luu-tru') { if (docLuuTru(bcTep, mk).muc.some(m => m.ma === ma && m.sha === x.sha)) chiTiet = 'đã có trong kho lưu trữ – không ghi trùng';
    else ghiMaHoa(tepLuuTru(bcTep), mk, { ma, nguon: x.nguon, giaTri: goc.giaTri, sha: x.sha, luc, duyetBoi: [...xl].reverse().find(y => y.ma === ma && y.hanhDong === 'duyet').boi, phienBan: PHIEN_BAN, baoCao: idBaoCao(bc) }); chiTiet ||= 'lưu trong kho lưu trữ mã hóa ' + tepLuuTru(bcTep).split('/').pop(); }
  else if (dx.cach === 'tinh-lai') { if (!bangChung(goc, D)) { ketQua = 'that-bai'; chiTiet = 'chứng từ gốc không còn khớp'; } else chiTiet = 'tính lại từ ' + bangChung(goc, D); }
  else chiTiet = 'đánh dấu không hợp lệ theo quyết định BGĐ (giá trị vẫn giữ trong báo cáo mã hóa + bản sao gốc)';
  const r = { ma, hanhDong: 'ap-dung', boi: nguoi, luc, cach: dx.cach, ketQua, chiTiet }; ghiMaHoa(tepXuLy(bcTep), mk, r); return r; }
/** Hiển thị cho người xem: giá trị chỉ hiện nếu người đó có quyền miền tương ứng. */
export function hienThi(L, bc, user) { return L.map(x => { const goc = (bc.boKhoiDich || []).find(b => maCua(b) === x.ma) || (bc.chuyen || []).find(c => maCua(c) === x.ma);
  return { ...x, giaTri: coQuyen(user, x.nguon.split('#')[0]) ? (goc && goc.giaTri !== undefined ? goc.giaTri : '(đã ở đích)') : '*** (không có quyền ' + x.mien + ')' }; }); }

if (process.argv[1] && process.argv[1].endsWith('doi-chieu-gia-tri.mjs')) {
  const [, , lenh, ...r] = process.argv, a = k => { const i = r.indexOf(k); return i >= 0 ? r[i + 1] : null; }, P = a('--project'), bcTep = a('--bao-cao'), mk = process.env.ARCOTEK_KHOA_BAO_CAO || process.env.SAO_LUU_KHOA;
  if (!P || !bcTep) { console.error('Cần --project và --bao-cao'); process.exit(2); } if (!mk) { console.error('Thiếu khóa ARCOTEK_KHOA_BAO_CAO / SAO_LUU_KHOA (không nhập khóa qua tham số dòng lệnh)'); process.exit(2); }
  let bc; try { bc = docBaoCao(bcTep, mk); } catch (e) { console.error('KHÔNG GIẢI MÃ ĐƯỢC báo cáo: ' + e.message + '. Các giá trị trong báo cáo này KHÔNG truy xuất được – dùng khóa dự phòng (tai-chinh/khoa-du-phong.mjs khoi-phuc) hoặc bản sao gốc.'); process.exit(3); }
  const { initializeApp, applicationDefault } = await import('firebase-admin/app'), { getFirestore, FieldValue } = await import('firebase-admin/firestore');
  const db = getFirestore(initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: P } : { projectId: P, credential: applicationDefault() }));
  const { docToanBo } = await import('./xac-minh-lib.mjs'), { D } = await docToanBo(db);   // GĐ 2.3.5.3: đọc ĐỦ đích (kho, chứng từ, liên kết) – không đọc chọn lọc
  const users = {}; for (const d of (await db.collection('users').get()).docs) users[d.id] = { uid: d.id, ...d.data() };
  try {
    if (lenh === 'danh-sach' || lenh === 'trang-thai') { const L = phanLoai(bc, D, docNhatKyXuLy(bcTep, mk)), cho = L.filter(x => !['xong', 'xong-co-quyet-dinh'].includes(x.trangThai));
      console.log(`${L.length} giá trị · nhóm ${JSON.stringify(demNhom(L))} · chưa xong ${cho.length}`);
      if (lenh === 'trang-thai') { const x = xacMinh({ bcTep, mk, D }), { inKetQua } = await import('./xac-minh-lib.mjs'); console.log(inKetQua(x)); process.exit(cho.length ? 12 : x.dat ? 0 : 16); }   // GĐ 2.3.5.3: đã duyệt ≠ đã xác minh
      if (lenh === 'danh-sach') { const u = users[a('--nguoi')]; for (const x of hienThi(L, bc, u)) console.log(`${x.ma} [${x.nhom}] ${x.trangThai.padEnd(22)} ${x.nguon} → ${x.dich || (x.deXuatTuDong && x.deXuatTuDong.noiNhan) || '?'} = ${JSON.stringify(x.giaTri)}`); }
      process.exit(cho.length ? 12 : 0); }
    if (lenh === 'de-xuat') console.log(deXuat({ bcTep, mk, bc, D, users, nguoi: a('--nguoi'), ma: a('--ma'), cach: a('--cach'), noiNhan: a('--noi-nhan'), lyDo: a('--ly-do') }));
    else if (lenh === 'duyet' || lenh === 'tu-choi') console.log(duyet({ bcTep, mk, bc, D, users, nguoi: a('--nguoi'), ma: a('--ma'), lyDo: a('--ly-do'), tuChoi: lenh === 'tu-choi' }));
    else if (lenh === 'ap-dung') { const x = await apDung({ db, duAn: P, FieldValue, bcTep, mk, bc, D, users, nguoi: a('--nguoi'), ma: a('--ma') }); console.log(x); process.exit(x.ketQua === 'thanh-cong' ? 0 : 10); }
    else { console.error('Lệnh: danh-sach | de-xuat | duyet | tu-choi | ap-dung | trang-thai'); process.exit(2); }
  } catch (e) { console.error('TỪ CHỐI: ' + e.message); process.exit(e.code === 'KHONG_QUYEN' || e.code === 'TU_DUYET' || e.code === 'VUNG_CHUNG' ? 4 : 2); }
}
