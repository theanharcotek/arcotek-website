// GĐ 2.3.5.4 – TÁI HIỆN P1 phân quyền bằng bộ thông dịch độc lập (lib/rules-eval.mjs) – KHÔNG thay Emulator.
// Dữ liệu: đúng các tài liệu seed của rules.test.mjs liên quan (dữ liệu giả). So 3 bản: baseline 2352 (QA đạt) · 2353 (761937c, lỗi list + list) · bản mới.
//   node tools/tai-hien-p1.mjs [--moi firestore.rules]
import { readFileSync } from 'node:fs';
import { phanTichRules, quyetDinh, TS } from '../lib/rules-eval.mjs';
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : d; }, here = f => new URL('../' + f, import.meta.url);
const BAN = { '2352': 'baseline/rules-2352/firestore.rules', '2353': 'baseline/rules-2353/firestore.rules', 'moi': opt('--moi', 'firestore.rules') };
const G = Object.fromEntries(Object.entries(BAN).map(([k, f]) => [k, phanTichRules(readFileSync(here(f), 'utf8'))]));
const NOW = new TS(Date.UTC(2027, 0, 2, 3, 0, 0));
const PROFILE = { u1: 'bgd', u10: 'sysadmin', u8: 'qlct', u4: 'tk', u6: 'hs', u3: 'tc', u7: 'kt', u9: 'kho' };
const DB = new Map();
for (const [uid, profile] of Object.entries(PROFILE)) DB.set('users/' + uid, { name: uid, profile, grants: {}, active: true });
DB.set('projects/p0', { name: 'CT 0', team: { pm: 'u8', lead: 'u3', design: ['u4'] }, memberUids: ['u8', 'u3', 'u4', 'u6', 'ulock'], extraUids: [] });
DB.set('projects/p5', { name: 'CT 5', team: { pm: 'u1' }, memberUids: ['u1'], extraUids: [] });
DB.set('project_fin/p0', { contracts: [{ total: 100 }] });
DB.set('project_budget/p0', { base: { vt: 10 }, locked: { at: 1, by: 'u1' }, lines: {} });
DB.set('tasks/fpo', { kind: 'form', formType: 'mua', memberUids: ['u3', 'u1'], completedAt: 1, form: { total: 100, data: { projectId: 'p0', nhanhang: 'Giao thẳng công trình', items: [{ ten: 'ống', sl: 10, gia: 10 }] } } });
DB.set('receipts/rOld', { poId: 'fpo', projectId: 'p0', mode: 'site', by: 'u7', status: 'xong', plan: [{ i: 0, qty: 2, price: 10 }], at: 1 });
DB.set('po_track/fpo/lines/0', { ord: 10, rcv: 2, extra: 0, last: 'rOld_0', at: 1 });
DB.set('tasks/t0', { title: 'việc p0', projectId: 'p0', memberUids: ['u8'], due: '2026-12-30' });
const viec = { title: 'việc mới', projectId: 'p0', memberUids: ['u8', 'u4'], due: '2027-01-10', _u: NOW };
// [mã, mô tả, uid, phương thức, đường dẫn, dữ liệu ghi (create)]
const CA = [
  ['R01', 'u1 (BGĐ) đọc giá trị HĐ project_fin/p0', 'u1', 'get', 'project_fin/p0'],
  ['R01', 'u7 (KT) đọc giá trị HĐ project_fin/p0', 'u7', 'get', 'project_fin/p0'],
  ['R01-đc', 'u4 (TK) đọc giá trị HĐ – đối chứng phải TỪ CHỐI', 'u4', 'get', 'project_fin/p0'],
  ['NH-1', 'u3 (TC công trình) đọc phiếu nhận receipts/rOld', 'u3', 'get', 'receipts/rOld'],
  ['NH-2', 'u3 đọc lũy kế nhận po_track/fpo/lines/0', 'u3', 'get', 'po_track/fpo/lines/0'],
  ['NH-3', 'u3 đọc đơn mua tasks/fpo', 'u3', 'get', 'tasks/fpo'],
  ['NH-4', 'u3 đọc công trình p0', 'u3', 'get', 'projects/p0'],
  ['GV-1', 'u8 (QLCT) giao việc p0 cho u4 (create tasks)', 'u8', 'create', 'tasks/tNew', viec],
  ['GV-2', 'u8 đọc việc t0 mình tham gia', 'u8', 'get', 'tasks/t0'],
  ['GV-đc1', 'u8 giao việc có budget – đối chứng phải TỪ CHỐI', 'u8', 'create', 'tasks/tNew2', { ...viec, budget: 1e6 }],
  ['GV-đc2', 'u8 giao việc thiếu chính mình trong memberUids – TỪ CHỐI', 'u8', 'create', 'tasks/tNew3', { ...viec, memberUids: ['u4'] }],
  ['GV-đc3', 'u4 (TK) giao việc p0 – không có quyền giao – TỪ CHỐI', 'u4', 'create', 'tasks/tNew4', { ...viec, memberUids: ['u4', 'u3'] }],
];
let sai = 0;
console.log('TÁI HIỆN P1 (bộ thông dịch độc lập; Emulator CHƯA chạy được – xem báo cáo)');
console.log(['Mã', 'Mô tả', '2352', '2353', 'mới', 'số biểu thức 2352/2353/mới', 'lỗi 2353'].join(' | '));
for (const [ma, mt, uid, pt, p, ghi] of CA) {
  const sau = ghi ? new Map([...DB, [p, ghi]]) : null, res = DB.has(p) ? { data: DB.get(p), id: p.split('/').pop(), __name__: p } : null;
  const req = { auth: { uid, token: {} }, time: NOW, resource: ghi ? { data: ghi, id: p.split('/').pop(), __name__: p } : null, method: pt, path: p };
  const kq = Object.fromEntries(Object.keys(G).map(k => { const r = quyetDinh(G[k], { db: DB, sau, phuongThuc: pt, duongDan: p, req, res });
    if (pt === 'create') { const u = quyetDinh(G[k], { db: DB, sau, phuongThuc: 'update', duongDan: p, req: { ...req, method: 'update' }, res: null }); r.bieuThuc += u.bieuThuc; r.ketQua = [...r.ketQua, ...u.ketQua]; }
    return [k, r]; }));
  const loi23 = [...new Set(kq['2353'].ketQua.filter(r => r.kq === 'loi').map(r => r.loi.slice(0, 60)))].join('; ');
  if (kq.moi.choPhep !== kq['2352'].choPhep || kq.moi.vuotTran) sai++;
  console.log([ma, mt, kq['2352'].choPhep ? 'CHO' : 'CHẶN', kq['2353'].choPhep ? 'CHO' : 'CHẶN', kq.moi.choPhep ? 'CHO' : 'CHẶN', `${kq['2352'].bieuThuc}/${kq['2353'].bieuThuc}/${kq.moi.bieuThuc}`, loi23 || '-'].join(' | '));
}
console.log(sai ? `KẾT LUẬN: ${sai} ca bản mới KHÁC baseline – CHƯA ĐẠT` : 'KẾT LUẬN: bản mới = baseline 2352 ở mọi ca; bản 2353 lệch do lỗi list + list (tái hiện được)');
process.exit(sai ? 1 : 0);
