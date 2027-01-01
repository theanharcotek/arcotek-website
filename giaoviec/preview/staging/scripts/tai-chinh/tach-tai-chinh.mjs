// Cổng tài chính KHÔNG dùng tài liệu trạng thái (có thể bị sửa / làm lệch đối soát khôi phục): mỗi bước cần cổng (auth-cli khôi phục tài khoản) tự QUÉT lại Firestore đích.
// P0 GĐ 2.3.5.1 – TÁCH TRƯỜNG TÀI CHÍNH KHỎI TÀI LIỆU CHUNG (quét · kế hoạch · áp dụng trên ĐÍCH CÔ LẬP · đối soát · cổng mở lại).
// Danh sách trường: perm-model.js FIN_PUBLIC_KEYS / FIN_NESTED_KEYS / FIN_DOC_FOLDERS (cùng nguồn với Rules sinh tự động).
//   node tai-chinh/tach-tai-chinh.mjs quet     --project <id>                     (chỉ đọc – dùng được cả production để KIỂM, không ghi)
//   node tai-chinh/tach-tai-chinh.mjs tach     --project demo-…|staging-… [--ghi] --bao-cao <tệp .enc ngoài repo>   (mặc định CHẠY THỬ)
//   node tai-chinh/tach-tai-chinh.mjs danh-dau --project <id>                   (= quet: mã 0 SẠCH / 9 CHƯA SẠCH; auth-cli tự quét lại trước khi khôi phục tài khoản)
// Nguyên tắc: bản sao gốc KHÔNG bị sửa (chỉ đọc kho); chuyển đổi chỉ trên project demo-* / staging-*; không tự định giá tồn (giá cũ vào item_costs.legacy, KHÔNG vào value/avg);
// trường không có nơi an toàn (lợi nhuận, biên lợi nhuận, lương…) bị gỡ khỏi đích và chỉ giữ trong báo cáo MÃ HÓA + bản sao gốc.
import { FIN_PUBLIC_KEYS, FIN_NESTED_KEYS, FIN_DOC_FOLDERS, finLeaks, finPublicGroup } from '../../../security/model/perm-model.js';
import { createCipheriv, randomBytes, scryptSync, createHash } from 'node:crypto'; import { writeFileSync, mkdirSync } from 'node:fs'; import { dirname, resolve } from 'node:path';
export const CHO_PHEP_GHI = /^(demo-[a-z0-9-]+|arcotek-giaoviec-staging|staging-[a-z0-9-]+)$/;
// Nơi an toàn cho từng trường (đọc theo Rules tài chính tương ứng). null = không có nơi an toàn → gỡ + báo cáo mã hóa.
const NOI = {
  projects: k => ['contracts'].includes(k) ? { col: 'project_fin', truong: 'legacy.contracts' }   // KHÔNG ghi đè project_fin.contracts đang dùng – kế toán đối chiếu tay
    : ['contract', 'contractValue', 'contractTotal', 'preTax', 'vat', 'pays', 'paid', 'debt', 'revenue', 'value', 'price'].includes(k) ? { col: 'project_fin', truong: 'legacy.' + k }   // fin.contract.view / fin.debt.view
    : ['budget', 'estCost', 'estimate'].includes(k) ? { col: 'project_budget', truong: 'legacy.' + k }                                                                                  // fin.estimate.view
    : ['costs', 'cost'].includes(k) ? { col: 'project_costs_legacy', truong: 'legacy.' + k }                                                                                          // fin.actual.view
    : null,                                                                                                                                                                            // profit, margin: không có tài liệu chỉ-lợi-nhuận
  items: k => ({ col: 'item_costs', truong: 'legacy.' + k }), catalog: () => null, stock_moves: k => ({ col: 'stock_move_costs', truong: 'legacy.' + k }),
  po_over: () => null, po_track_lines: () => null, tasks: () => null, templates: () => null, users: () => null };
const get = (o, p) => p.split('.').reduce((x, k) => x == null ? undefined : x[k], o);
/** Quét một Map(path → dữ liệu thuần hoặc {d}) – trả danh sách rò rỉ. */
export function quetMap(M) { const out = []; for (const [p, v] of M) { const d = v && v.d !== undefined && v.u !== undefined ? v.d : v, l = finLeaks(p, d); if (l.length) out.push({ path: p, truong: l }); } return out; }
/** Quét Firestore (Admin SDK): chỉ các collection chung. Đếm lượt đọc. */
export async function quetDb(db) { const M = new Map(); let doc = 0;
  for (const c of Object.keys(FIN_PUBLIC_KEYS).filter(c => c !== 'po_track_lines')) { const s = await db.collection(c).get(); doc += Math.max(1, s.size); s.docs.forEach(x => M.set(c + '/' + x.id, x.data())); }
  const l = await db.collectionGroup('lines').get(); doc += Math.max(1, l.size); l.docs.forEach(x => { if (finPublicGroup(x.ref.path) === 'po_track_lines') M.set(x.ref.path, x.data()); });
  return { roRi: quetMap(M), docs: M, luot: doc }; }
/** Kế hoạch tách cho một Map tài liệu chung (dữ liệu thuần). Không đọc thêm: tài liệu đích riêng được set MERGE. */
export function keHoach(M) { const ops = [], boKhoiDich = [], dich = new Map(), chuyen = [];
  const them = (path, truong, v) => { const o = dich.get(path) || {}; const ks = truong.split('.'); let x = o; ks.slice(0, -1).forEach(k => { x[k] = x[k] || {}; x = x[k]; }); x[ks[ks.length - 1]] = v; dich.set(path, o); };
  for (const [p, d] of M) { const g = finPublicGroup(p); if (!g) continue; const l = finLeaks(p, d); if (!l.length) continue;
    const id = p.split('/')[1], goGo = {}, moi = {};
    for (const k of FIN_PUBLIC_KEYS[g]) { if (!Object.prototype.hasOwnProperty.call(d, k) || (g === 'tasks' && d.kind === 'form')) continue;
      const n = NOI[g](k); if (n) { const dp = n.col === 'project_costs_legacy' ? `project_costs/${id}/entries/legacy_tach` : `${n.col}/${id}`;
        if (n.col === 'project_costs_legacy') them(dp, 'kind', 'legacy');
        them(dp, n.truong, d[k]); chuyen.push({ tu: p + '#' + k, den: dp + '#' + n.truong, sha: sha(d[k]) }); }
      else boKhoiDich.push({ path: p, truong: k, giaTri: d[k] });
      goGo[k] = true; }
    for (const [nk, keys] of Object.entries(FIN_NESTED_KEYS)) { const [col, f] = nk.split('.'); if (col !== g || !Array.isArray(d[f])) continue;
      if (d[f].some(x => x && keys.some(k => k in x))) { if (g === 'stock_moves') { them(`stock_move_costs/${id}`, 'legacy.dong', d[f].map(x => Object.fromEntries(keys.filter(k => x && k in x).map(k => [k, x[k]])))); chuyen.push({ tu: p + '#' + f + '[]', den: `stock_move_costs/${id}#legacy.dong`, sha: sha(d[f]) }); }
        else boKhoiDich.push({ path: p, truong: f + '[].gia', giaTri: d[f] });
        moi[f] = d[f].map(x => x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([k]) => !keys.includes(k))) : x); } }
    if (g === 'catalog') for (const [k, v] of Object.entries(d)) if (v && typeof v === 'object' && !Array.isArray(v) && k !== 'items' && FIN_PUBLIC_KEYS.catalog.some(f => f in v)) { boKhoiDich.push({ path: p, truong: k + '.gia', giaTri: v }); moi[k] = Object.fromEntries(Object.entries(v).filter(([f]) => !FIN_PUBLIC_KEYS.catalog.includes(f))); }
    if (g === 'catalog' && d.items && typeof d.items === 'object' && !Array.isArray(d.items)) { const ck = FIN_NESTED_KEYS['catalog.items'] || FIN_PUBLIC_KEYS.catalog;
      if (Object.values(d.items).some(v => v && ck.some(k => k in v))) { boKhoiDich.push({ path: p, truong: 'items.*.gia', giaTri: Object.fromEntries(Object.entries(d.items).map(([m, v]) => [m, Object.fromEntries(ck.filter(k => v && k in v).map(k => [k, v[k]]))])) });
        moi.items = Object.fromEntries(Object.entries(d.items).map(([m, v]) => [m, v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !ck.includes(k))) : v])); } }
    if (g === 'projects' && Array.isArray(d.docs) && d.docs.some(x => x && FIN_DOC_FOLDERS.includes(x.folder))) { const fin = d.docs.filter(x => x && FIN_DOC_FOLDERS.includes(x.folder));
      const o = dich.get(`project_findocs/${id}`) || {}; o.docs = [...(o.docs || []), ...fin]; dich.set(`project_findocs/${id}`, o); chuyen.push({ tu: p + '#docs(tài chính)', den: `project_findocs/${id}#docs`, sha: sha(fin) }); moi.docs = d.docs.filter(x => !(x && FIN_DOC_FOLDERS.includes(x.folder))); }
    ops.push({ path: p, xoa: Object.keys(goGo), dat: moi }); }
  return { ops, dich, chuyen, boKhoiDich }; }
const sha = v => createHash('sha256').update(JSON.stringify(v ?? null)).digest('hex').slice(0, 16);
/** Áp dụng trên Map (mô phỏng) – trả Map mới, KHÔNG sửa Map gốc. */
export function apDungMap(M, K) { const N = new Map([...M].map(([p, d]) => [p, structuredClone(d)]));
  for (const [dp, v] of K.dich) { const cu = N.get(dp) || {}; N.set(dp, gop(cu, v)); }
  for (const o of K.ops) { const d = N.get(o.path); for (const k of o.xoa) delete d[k]; Object.assign(d, o.dat); }
  return N; }
const gop = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? gop(o[k], v) : Array.isArray(v) && Array.isArray(o[k]) ? [...o[k], ...v] : v; return o; };
/** Áp dụng trên Firestore (Admin) – chỉ project được phép. Ghi dấu _u máy chủ. */
export async function apDungDb(db, K, { duAn, FieldValue }) { if (!CHO_PHEP_GHI.test(duAn)) throw Object.assign(Error('TỪ CHỐI: chỉ chuyển đổi trên project demo-* / staging-* (đích cô lập), không phải ' + duAn), { code: 'GHI_DE' });
  let b = db.batch(), n = 0, ghi = 0; const flush = async () => { if (n) { await b.commit(); ghi += n; b = db.batch(); n = 0; } };
  for (const [dp, v] of K.dich) { b.set(db.doc(dp), { ...v, _u: FieldValue.serverTimestamp() }, { merge: true }); if (++n >= 400) await flush(); }
  for (const o of K.ops) { b.update(db.doc(o.path), { ...Object.fromEntries(o.xoa.map(k => [k, FieldValue.delete()])), ...o.dat, _u: FieldValue.serverTimestamp() }); if (++n >= 400) await flush(); }
  await flush(); return ghi; }
/** Đối soát: mọi giá trị đã chuyển có ở đích với cùng băm; 0 rò rỉ còn lại; tài liệu chung còn đủ (không mất tài liệu). */
export function doiSoat(truoc, sau, K) { const loi = [];
  for (const c of K.chuyen) { const [dp, tr] = c.den.split('#'), d = sau.get(dp); const v = tr.startsWith('docs') ? (d || {}).docs && d.docs.filter(x => FIN_DOC_FOLDERS.includes(x.folder)) : get(d || {}, tr);
    if (v === undefined) loi.push('thiếu ở đích: ' + c.den); else if (!tr.startsWith('docs') && sha(v) !== c.sha && !(Array.isArray(v))) loi.push('sai giá trị: ' + c.den); }
  const con = quetMap(sau); for (const p of truoc.keys()) if (!sau.has(p)) loi.push('mất tài liệu: ' + p);
  return { loi, conRoRi: con.length, sach: !loi.length && !con.length }; }
export function luuBaoCao(tep, o, matKhau) { const salt = randomBytes(16), iv = randomBytes(12), k = scryptSync(matKhau, salt, 32), c = createCipheriv('aes-256-gcm', k, iv), b = Buffer.concat([c.update(JSON.stringify(o)), c.final()]);
  mkdirSync(dirname(tep), { recursive: true }); writeFileSync(tep, Buffer.concat([Buffer.from('ARCFIN01'), salt, iv, c.getAuthTag(), b])); return tep; }

if (process.argv[1] && process.argv[1].endsWith('tach-tai-chinh.mjs')) {
  const [, , lenh, ...r] = process.argv, a = k => { const i = r.indexOf(k); return i >= 0 ? r[i + 1] : null; }, P = a('--project');
  if (!['quet', 'tach', 'danh-dau'].includes(lenh) || !P) { console.error('Lệnh: quet | tach | danh-dau --project <id>'); process.exit(1); }
  if (lenh === 'tach' && !CHO_PHEP_GHI.test(P)) { console.error('TỪ CHỐI: chỉ ghi trên demo-* / staging-* (đích cô lập). Production chỉ được "quet".'); process.exit(2); }
  const { initializeApp, applicationDefault } = await import('firebase-admin/app'), { getFirestore, FieldValue } = await import('firebase-admin/firestore');
  const db = getFirestore(initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: P } : { projectId: P, credential: applicationDefault() }));
  const q = await quetDb(db); console.log(`QUÉT ${P}: ${q.docs.size} tài liệu chung, ${q.roRi.length} tài liệu có trường tài chính sai chỗ (${q.luot} lượt đọc)`);
  for (const x of q.roRi.slice(0, 15)) console.log('  · ' + x.path + ': ' + x.truong.join(', '));
  if (lenh === 'quet' || lenh === 'danh-dau') { console.log(q.roRi.length ? 'CHƯA SẠCH – chạy "tach" trên đích cô lập; khôi phục tài khoản bị chặn.' : 'SẠCH – không có trường tài chính trong tài liệu chung.'); process.exit(q.roRi.length ? 9 : 0); }
  if (lenh === 'tach') { const K = keHoach(q.docs); console.log(`KẾ HOẠCH: sửa ${K.ops.length} tài liệu chung, ghi ${K.dich.size} tài liệu riêng, chuyển ${K.chuyen.length} giá trị, gỡ ${K.boKhoiDich.length} giá trị không có nơi an toàn (giữ trong báo cáo mã hóa + bản sao gốc)`);
    if (!r.includes('--ghi')) { console.log('CHẠY THỬ – chưa ghi. Thêm --ghi --bao-cao <tệp .enc ngoài repo>'); process.exit(0); }
    const mk = process.env.ARCOTEK_KHOA_BAO_CAO || process.env.SAO_LUU_KHOA, bc = a('--bao-cao'); if (!mk || !bc) { console.error('Cần --bao-cao <tệp> và ARCOTEK_KHOA_BAO_CAO / SAO_LUU_KHOA (giá trị bị gỡ chỉ lưu MÃ HÓA)'); process.exit(2); }
    luuBaoCao(resolve(bc), { project: P, luc: new Date().toISOString(), boKhoiDich: K.boKhoiDich, chuyen: K.chuyen }, mk);
    const ghi = await apDungDb(db, K, { duAn: P, FieldValue }), q2 = await quetDb(db), sau = new Map(q2.docs); for (const [dp] of K.dich) { const s = await db.doc(dp).get(); if (s.exists) sau.set(dp, s.data()); }
    const ds = doiSoat(q.docs, sau, K); console.log(`ĐÃ GHI ${ghi}; đối soát: ${ds.loi.length} lỗi, còn ${ds.conRoRi} rò rỉ → ${ds.sach ? 'SẠCH' : 'CHƯA SẠCH'}`); for (const l of ds.loi.slice(0, 10)) console.log('  ! ' + l);
    process.exit(ds.sach ? 0 : 9); }
}
