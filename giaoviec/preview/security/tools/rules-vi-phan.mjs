// GĐ 2.3.5.4 – ĐỐI CHIẾU VI PHÂN Rules (bộ thông dịch độc lập lib/rules-eval.mjs – KHÔNG thay Emulator).
// Sinh yêu cầu từ dữ liệu giả (seed thật: 260 tài liệu + theo_doi) × 9 tài khoản + khách + uid không hồ sơ:
//   get / list(theo từng tài liệu) / delete mọi tài liệu mẫu; create + update với các biến thể (giữ nguyên, sửa từng trường, thêm trường tiền,
//   xóa trường, đổi trạng thái, thêm / bớt bản thân trong memberUids, đổi loại đơn/việc, đổi công trình) – getAfter dùng trạng thái sau ghi.
// So CHO PHÉP / TỪ CHỐI của bản CŨ (mặc định baseline/rules-2352: bản QA đạt 1.044/1.044) với bản MỚI, cùng yêu cầu, cùng mô hình quyền.
// Đồng thời: lỗi kiểu (vd list + list), lỗi đánh giá theo quy tắc, số biểu thức đánh giá thật (ngắn mạch) lớn nhất theo (đường dẫn, phương thức).
//   node tools/rules-vi-phan.mjs [--cu tệp] [--moi tệp] [--mau N] [--json ra.json] [--dot-bien N]
import { readFileSync, writeFileSync } from 'node:fs';
import { phanTichRules, quyetDinh, TS } from '../lib/rules-eval.mjs';
import { taoDuLieu, hoanThienSeed } from '../../staging/scripts/full-dr/du-lieu-pccc.mjs';
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : d; }, here = f => new URL('../' + f, import.meta.url);
const CU = opt('--cu', 'baseline/rules-2352/firestore.rules'), MOI = opt('--moi', 'firestore.rules'), MAU = +opt('--mau', 4), DB_ = +opt('--dot-bien', 0);
import { DOT_BIEN } from '../lib/dot-bien-rules.mjs';
let srcMoi = readFileSync(here(MOI), 'utf8'); if (DB_) { const [a, b] = DOT_BIEN[DB_]; if (!srcMoi.includes(a)) { console.error('Không áp được đột biến ' + DB_ + ': ' + a.slice(0, 80)); process.exit(3); } srcMoi = srcMoi.split(a).join(b); }
const G_CU = phanTichRules(readFileSync(here(CU), 'utf8')), G_MOI = phanTichRules(srcMoi);
const NOW = new TS(Date.UTC(2027, 0, 2, 3, 0, 0)), U = () => NOW;
// dữ liệu: JSON hóa giữ TS
const chuyen = v => v instanceof TS ? v : Array.isArray(v) ? v.map(chuyen) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, chuyen(x)])) : v;
const DB = new Map([...hoanThienSeed(taoDuLieu({}).docs, U)].map(([p, d]) => [p, chuyen(d)]));
const USERS = [...DB.keys()].filter(p => /^users\/[^/]+$/.test(p)).map(p => p.split('/')[1]).concat([null, 'u-khong-ho-so']);
const clone = v => v instanceof TS ? v : Array.isArray(v) ? v.map(clone) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) : v;
const FIN = ['budget', 'contract', 'price', 'amount', 'value', 'total', 'cost'], TT = ['pending', 'approved', 'done', 'rejected', 'closed', 'open', 'confirmed'];
function bienThe(d, uid) { const out = [['giu-nguyen', clone(d)]], keys = Object.keys(d).filter(k => k !== '_u').slice(0, 14);
  for (const k of keys) { const v = d[k], x = clone(d); if (typeof v === 'number') x[k] = v + 1; else if (typeof v === 'string') x[k] = v + 'x'; else if (typeof v === 'boolean') x[k] = !v; else if (Array.isArray(v)) x[k] = [...v, uid || 'u-x']; else if (v === null) x[k] = 'x'; else if (v instanceof TS) x[k] = new TS(v.ms + 1); else if (typeof v === 'object') x[k] = { ...v, them: 1 }; out.push(['sua:' + k, x]);
    const y = clone(d); delete y[k]; out.push(['xoa:' + k, y]); }
  for (const f of FIN) out.push(['them-tien:' + f, { ...clone(d), [f]: 1000 }]);
  if ('status' in d) for (const s of TT) out.push(['status:' + s, { ...clone(d), status: s }]);
  if (Array.isArray(d.memberUids) && uid) { out.push(['them-minh', { ...clone(d), memberUids: [...new Set([...d.memberUids, uid])] }]); out.push(['bot-minh', { ...clone(d), memberUids: d.memberUids.filter(u => u !== uid) }]); }
  if ('kind' in d || 'formType' in d) out.push(['doi-loai', { ...clone(d), kind: d.kind === 'form' ? 'task' : 'form' }]);
  if ('projectId' in d) { out.push(['cong-trinh-null', { ...clone(d), projectId: null }]); out.push(['cong-trinh-khac', { ...clone(d), projectId: 'ACT-2027-002' }]); }
  return out; }
const mau = (() => { const nhom = {}; for (const p of DB.keys()) { const k = p.split('/').filter((x, i) => i % 2 === 0).join('/'); (nhom[k] ||= []).push(p); } return Object.values(nhom).flatMap(ds => ds.slice(0, MAU)); })();
const thong = { yeuCau: 0, khac: [], loiMoi: {}, loiCu: {}, kieuMoi: {}, maxCu: {}, maxMoi: {}, vuotMoi: 0, vuotCu: 0, choPhepMoi: 0, tuChoiSetCoLoiTheoDuongDan: {} };
const ghiMax = (M, k, n) => { if (!M[k] || M[k] < n) M[k] = n; };
function chay(pt, duongDan, uid, db, sau, res, reqRes, nhan) { thong.yeuCau++;
  const req = { auth: uid ? { uid, token: {} } : null, time: NOW, resource: reqRes ? { data: reqRes, id: duongDan.split('/').pop(), __name__: duongDan } : null, method: pt, path: duongDan };
  const resource = res ? { data: res, id: duongDan.split('/').pop(), __name__: duongDan } : null;
  const a = quyetDinh(G_CU, { db, sau, phuongThuc: pt, duongDan, req, res: resource }), b = quyetDinh(G_MOI, { db, sau, phuongThuc: pt, duongDan, req, res: resource });
  const k = duongDan.split('/').map((x, i) => i % 2 ? '*' : x).join('/') + ' ' + pt; ghiMax(thong.maxCu, k, a.bieuThuc); ghiMax(thong.maxMoi, k, b.bieuThuc); if (b.vuotTran) thong.vuotMoi++; if (a.vuotTran) thong.vuotCu++; if (b.choPhep) thong.choPhepMoi++;
  for (const r of b.ketQua) if (r.kq === 'loi') { const kk = 'L' + r.dong + ' ' + pt; thong.loiMoi[kk] = (thong.loiMoi[kk] || 0) + 1; (thong.viDuLoi ||= {})[kk] ||= r.loi.slice(0, 110); if (/Unsupported|Function not found|concat/.test(r.loi)) thong.kieuMoi[r.loi.slice(0, 90)] = (thong.kieuMoi[r.loi.slice(0, 90)] || 0) + 1; }
  for (const r of a.ketQua) if (r.kq === 'loi') { const kk = 'L' + r.dong + ' ' + pt; thong.loiCu[kk] = (thong.loiCu[kk] || 0) + 1; }
  // set() lên tài liệu CHƯA có: Emulator đánh giá CẢ quy tắc update (resource = null) – cộng chi phí + ghi lỗi đánh giá (nguồn QUYEN_LOI_DANH_GIA)
  if (pt === 'create') { const reqU = { ...req, method: 'update' }, a2 = quyetDinh(G_CU, { db, sau, phuongThuc: 'update', duongDan, req: reqU, res: null }), b2 = quyetDinh(G_MOI, { db, sau, phuongThuc: 'update', duongDan, req: reqU, res: null });
    const ks = k.replace(/ create$/, ' set()'); ghiMax(thong.maxCu, ks, a.bieuThuc + a2.bieuThuc); ghiMax(thong.maxMoi, ks, b.bieuThuc + b2.bieuThuc);
    if (!b.choPhep) { const loiB = [...b.ketQua, ...b2.ketQua].filter(r => r.kq === 'loi'); thong.tuChoiSet = (thong.tuChoiSet || 0) + 1; if (loiB.length) { thong.tuChoiSetCoLoi = (thong.tuChoiSetCoLoi || 0) + 1; const kk = k.split(' ')[0]; thong.tuChoiSetCoLoiTheoDuongDan[kk] = (thong.tuChoiSetCoLoiTheoDuongDan[kk] || 0) + 1; } }
    if (!a.choPhep) { thong.tuChoiSetCu = (thong.tuChoiSetCu || 0) + 1; if ([...a.ketQua, ...a2.ketQua].some(r => r.kq === 'loi')) thong.tuChoiSetCoLoiCu = (thong.tuChoiSetCoLoiCu || 0) + 1; } }
  if (a.choPhep !== b.choPhep && thong.khac.length < 400) thong.khac.push({ pt, duongDan, uid, nhan, cu: a.choPhep, moi: b.choPhep, loiMoi: b.ketQua.filter(r => r.kq === 'loi').map(r => r.loi).slice(0, 2) }); }
for (const uid of USERS) {
  for (const [p, d] of DB) { chay('get', p, uid, DB, null, d, null, 'doc'); chay('list', p, uid, DB, null, d, null, 'doc'); }
  for (const p of mau) { const d = DB.get(p); chay('delete', p, uid, DB, (() => { const s = new Map(DB); s.delete(p); return s; })(), d, null, 'xoa');
    for (const [nhan, x] of bienThe(d, uid)) { const sauU = new Map(DB); const xu = { ...x, _u: NOW }; sauU.set(p, xu); chay('update', p, uid, DB, sauU, d, xu, nhan);
      const truoc = new Map(DB); truoc.delete(p); chay('create', p, uid, truoc, sauU, null, xu, nhan); } } }
const pairs = Object.keys(thong.maxMoi).map(k => ({ k, cu: thong.maxCu[k] || 0, moi: thong.maxMoi[k] })).sort((a, b) => b.moi - a.moi);
console.log(`ĐỐI CHIẾU VI PHÂN (bộ thông dịch độc lập): cũ ${CU} ↔ mới ${MOI}${DB_ ? ' [ĐỘT BIẾN ' + DB_ + ': ' + DOT_BIEN[DB_][2] + ']' : ''}`);
console.log(`  ${thong.yeuCau} yêu cầu · ${USERS.length} tài khoản · ${mau.length} tài liệu mẫu · mới cho phép ${thong.choPhepMoi} · KHÁC quyết định: ${thong.khac.length}`);
console.log(`  lỗi kiểu ở bản mới: ${Object.keys(thong.kieuMoi).length ? JSON.stringify(thong.kieuMoi) : '0'} · vượt 1.000 (đếm ngắn mạch): cũ ${thong.vuotCu}, mới ${thong.vuotMoi}`);
console.log('  biểu thức lớn nhất / yêu cầu (đếm thật, ngắn mạch): ' + pairs.slice(0, 6).map(x => `${x.k} ${x.cu}→${x.moi}`).join(' · '));
console.log(`  set() bị từ chối có lỗi đánh giá (→ QUYEN_LOI_DANH_GIA): cũ ${thong.tuChoiSetCoLoiCu || 0}/${thong.tuChoiSetCu || 0} · mới ${thong.tuChoiSetCoLoi || 0}/${thong.tuChoiSet || 0}` + (thong.tuChoiSetCoLoi ? ' – theo đường dẫn ' + JSON.stringify(thong.tuChoiSetCoLoiTheoDuongDan) : ''));
for (const k of ['tasks/* create', 'tasks/* set()', 'tasks/* get', 'tasks/* list', 'tasks/* update']) { const x = pairs.find(y => y.k === k); if (x) console.log(`  ${k}: cũ ${x.cu} → mới ${x.moi}`); }
if (thong.khac.length) console.log('  VÍ DỤ KHÁC: ' + thong.khac.slice(0, 5).map(x => `${x.pt} ${x.duongDan} ${x.uid} ${x.nhan} cũ=${x.cu} mới=${x.moi} ${x.loiMoi.join('|').slice(0, 120)}`).join('\n    '));
const j = opt('--json'); if (j) writeFileSync(j, JSON.stringify({ cu: CU, moi: MOI, dotBien: DB_, ...thong, pairs }, null, 1));
process.exit(thong.khac.length || Object.keys(thong.kieuMoi).length ? 1 : 0);
