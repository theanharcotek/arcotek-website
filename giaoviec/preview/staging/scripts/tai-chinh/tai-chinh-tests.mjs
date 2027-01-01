// KIỂM THỬ P0 GĐ 2.3.5.1 (MÔ PHỎNG – không Rules thật; Rules được kiểm riêng trên Emulator: qa-emulator/p0-tai-chinh-emulator.mjs).
//   TC-01..04 danh sách trường + dữ liệu thử mới sạch · TC-05..10 chuyển đổi bản sao cũ (4f0920b) trên đích cô lập · TC-11..13 cổng khôi phục / Auth
//   TC-14..16 ma trận 8 vai trò (đọc trực tiếp, danh sách, dữ liệu xuất) TRƯỚC và SAU khôi phục + chuyển đổi · TC-17 nhiệm vụ thiếu memberUids · TC-18 Rules sinh ra có đủ danh sách
import { readFileSync, mkdtempSync, existsSync, readFileSync as rf } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import * as T from './tach-tai-chinh.mjs'; import { finLeaks, FIN_PUBLIC_KEYS } from '../../../security/model/perm-model.js';
import { taoDuLieu, chiTieu, taoViec } from '../full-dr/du-lieu-pccc.mjs'; import { taoDuLieu as taoCu } from './cu/du-lieu-pccc-4f0920b.mjs';
import { kiemMaTranMoHinh, ngucanh } from '../qa-emulator/ma-tran-tai-chinh.mjs'; import { taskMembers, taskMemberGaps } from '../../../security/model/task-core.js';
import { kiemTaskThieuThanhVien } from './task-thanh-vien.mjs';
const kq = []; const ca = async (id, ten, f) => { try { const r = await f(); kq.push({ id, ten, dat: r === true || (r && r.dat), chiTiet: r && r.chiTiet }); } catch (e) { kq.push({ id, ten, dat: false, chiTiet: 'LỖI ' + e.message }); } };
const ok = (dat, chiTiet = '') => ({ dat: !!dat, chiTiet });
await ca('TC-01', 'Danh sách trường tài chính có đủ nhóm công khai', () => ok(['projects', 'items', 'catalog', 'stock_moves', 'po_over', 'po_track_lines', 'tasks', 'users'].every(g => FIN_PUBLIC_KEYS[g] && FIN_PUBLIC_KEYS[g].length), Object.keys(FIN_PUBLIC_KEYS).join(',')));
await ca('TC-02', 'finLeaks bắt đúng các trường trong phát hiện QA (contract, price, avg, value) + thư mục HĐ + dòng lồng', () => {
  const a = finLeaks('projects/p', { contract: 1, docs: [{ folder: '01. Hợp đồng và báo giá' }] }), b = finLeaks('items/x', { avg: 1, value: 2 }), c = finLeaks('catalog/x', { price: 1 }), d = finLeaks('stock_moves/x', { items: [{ price: 1 }] });
  return ok(a.length === 2 && b.length === 2 && c.length === 1 && d.length === 1 && !finLeaks('tasks/f', { kind: 'form', budget: 1 }).length, JSON.stringify({ a, b, c, d })); });
await ca('TC-03', 'Dữ liệu thử MỚI: 0 trường tài chính trong tài liệu chung (tự kiểm trong taoDuLieu + quét lại)', () => { const D = taoDuLieu({}).docs; return ok(T.quetMap(D).length === 0, D.size + ' tài liệu'); });
await ca('TC-04', 'Tái hiện lỗi gốc: dữ liệu thử 4f0920b rò rỉ (contract, catalog.price, items.avg/value)', () => { const r = T.quetMap(taoCu({}).docs), s = new Set(r.flatMap(x => x.truong));
  return ok(r.length > 0 && ['contract', 'price', 'avg', 'value'].every(k => s.has(k)), `${r.length} tài liệu rò rỉ; trường: ${[...s].join(',')}`); });
const cu = taoCu({}).docs, banGoc = JSON.stringify([...cu]), K = T.keHoach(cu), sau = T.apDungMap(cu, K), ds = T.doiSoat(cu, sau, K);
await ca('TC-05', 'Chuyển đổi bản sao cũ: sau tách 0 rò rỉ, đối soát sạch', () => ok(ds.sach, JSON.stringify({ loi: ds.loi.slice(0, 3), con: ds.conRoRi, chuyen: K.chuyen.length, bo: K.boKhoiDich.length })));
await ca('TC-06', 'Bản sao gốc KHÔNG bị sửa (so byte JSON trước/sau)', () => ok(JSON.stringify([...cu]) === banGoc));
await ca('TC-07', 'Không mất tài liệu chung; thông tin chung (tên, mã, SL) giữ nguyên', () => { const sai = [...cu.keys()].filter(p => !sau.has(p) || (sau.get(p).name || sau.get(p).code) !== (cu.get(p).name || cu.get(p).code) || sau.get(p).qty !== cu.get(p).qty); return ok(!sai.length, sai.slice(0, 3).join(',')); });
await ca('TC-08', 'Giá trị HĐ cũ chuyển vào project_fin.legacy (cùng băm), không ghi đè contracts đang dùng', () => { const p = [...cu.keys()].find(k => /^projects\//.test(k) && cu.get(k).contract !== undefined), id = p.split('/')[1];
  return ok(sau.get('project_fin/' + id).legacy.contract === cu.get(p).contract && sau.get(p).contract === undefined, `${id}: ${sau.get('project_fin/' + id).legacy.contract}`); });
await ca('TC-09', 'Giá tồn cũ vào item_costs.legacy, KHÔNG tự định giá value/avg', () => { const ic = sau.get('item_costs/DB-KHOI'); return ok(ic && ic.legacy && ic.legacy.avg !== undefined && ic.value === undefined && ic.avg === undefined, JSON.stringify(ic)); });
await ca('TC-10', 'Báo cáo chuyển đổi lưu MÃ HÓA (AES-256-GCM), không có giá trị rõ trong tệp', () => { const d = mkdtempSync(join(tmpdir(), 'tc10-')), f = T.luuBaoCao(join(d, 'bc.enc'), { chuyen: K.chuyen, bo: K.boKhoiDich }, 'khoa-thu-tc10'), b = rf(f);
  const v = String(cu.get([...cu.keys()].find(k => /^projects\//.test(k))).contract); return ok(b.slice(0, 8).toString() === 'ARCFIN01' && !b.includes(Buffer.from(v)), b.length + ' byte'); });
await ca('TC-11', 'Cổng khôi phục: khoi-phuc.mjs quét bản sao trước khi ghi, từ chối (mã 13) khi không phải đích cô lập', () => { const s = readFileSync(new URL('../khoi-phuc.mjs', import.meta.url), 'utf8');
  return ok(s.includes('finLeaks') && s.includes('process.exit(13)') && s.includes("--dich-co-lap") && s.indexOf('process.exit(13)') < s.indexOf('await restoreRun(')); });
await ca('TC-12', 'Cổng Auth: auth-cli khoi-phuc TỰ QUÉT Firestore đích, từ chối (mã 14) khi còn rò rỉ, không có cờ bỏ qua', () => { const s = readFileSync(new URL('../auth/auth-cli.mjs', import.meta.url), 'utf8');
  return ok(s.includes('quetDb(getFirestore())') && s.includes('thoat(14') && s.indexOf('thoat(14') < s.indexOf('khoiPhucTaiKhoan(auth') && !/bo-qua-cong/.test(s)); });
await ca('TC-13', 'apDungDb từ chối project không cô lập (arcotek-giaoviec)', async () => { try { await T.apDungDb({}, K, { duAn: 'arcotek-giaoviec', FieldValue: {} }); return ok(false, 'không từ chối'); } catch (e) { return ok(e.code === 'GHI_DE', e.message); } });
const mt = async (D, nhan) => { const r = await kiemMaTranMoHinh(D, ngucanh(D)); const sai = r.filter(x => !x.dat); return ok(!sai.length, `${nhan}: ${r.length} phép kiểm, ${sai.length} sai ${sai.slice(0, 2).map(x => x.hoSo + ':' + x.ten + ':' + x.roRi.join('/')).join(' | ')}`); };
await ca('TC-14', 'Ma trận 8 vai trò TRƯỚC khôi phục (dữ liệu mới): đúng quyền thấy số liệu, sai quyền bị chặn, thông tin chung vẫn xem được', () => mt(taoDuLieu({}).docs, 'trước'));
await ca('TC-15', 'Ma trận 8 vai trò SAU khôi phục (bản sao ↔ đích, mô phỏng sao chép nguyên vẹn)', () => { const D = taoDuLieu({}).docs, R = new Map([...D].map(([p, d]) => [p, structuredClone(d)])); return mt(R, 'sau'); });
await ca('TC-16', 'Ma trận 8 vai trò SAU chuyển đổi bản sao CŨ: không vai trò nào đọc được trường tài chính trong tài liệu chung', () => { const r = T.quetMap(sau); return ok(!r.length, r.length + ' rò rỉ'); });
await ca('TC-17', 'Kiểm nhiệm vụ thiếu memberUids: chỉ suy từ trường UID, không theo tên', () => { const D = new Map([['tasks/a', { assignerUid: 'u-qlct', assigneeUid: 'u-tk', assigneeName: 'u-kt', memberUids: ['u-tk'] }], ['tasks/b', { kind: 'form', assignerUid: 'x', memberUids: [] }]]);
  const r = kiemTaskThieuThanhVien(D); return ok(r.length === 1 && r[0].them.join() === 'u-qlct' && !r[0].them.includes('u-kt'), JSON.stringify(r)); });
await ca('TC-18', 'Rules sinh ra chứa danh sách trường (projects/items/stock_moves/tasks/po_over) – không còn placeholder', () => { const s = readFileSync(new URL('../../../security/firestore.rules', import.meta.url), 'utf8');
  return ok(!s.includes('@@FINKEYS') && s.includes("'contract'") && s.includes("'avg'") && (s.match(/hasAny\(\[/g) || []).length >= 5); });
await ca('TC-19', 'taoViec dùng taskMembers chung: QLCT giao cho TK → memberUids có cả người giao và người nhận', () => { const [, t] = taoViec({ id: 'x', title: 't', assignerUid: 'u-qlct', assigneeUid: 'u-tk', buoc: [{ name: 'Thiết kế' }], t0: 0 });
  return ok(t.memberUids.includes('u-qlct') && t.memberUids.includes('u-tk') && !taskMemberGaps(t).length && JSON.stringify(taskMembers(t)) === JSON.stringify(t.memberUids)); });
await ca('TC-20', 'Chỉ tiêu nghiệp vụ tính từ tài liệu riêng (giá trị tồn, giá vốn, HĐ, lợi nhuận gộp) khác 0', () => { const c = chiTieu(taoDuLieu({}).docs); return ok(c.giaTriTonKho > 0 && c.giaVonXuat > 0 && c.giaTriHopDong > 0 && c.loiNhuanGop === c.giaTriHopDong - c.thucTe, JSON.stringify({ ton: c.giaTriTonKho, gv: c.giaVonXuat })); });
await ca('TC-21', 'Ảnh chụp catalog/vattu-N { items: {mã: {price}} } được phát hiện và làm sạch (giữ tên, đơn vị)', () => { const M = new Map([['catalog/vattu-1', { items: { A: { name: 'Đầu phun', unit: 'cái', price: 5 } }, at: 1 }]]), K2 = T.keHoach(M), S2 = T.apDungMap(M, K2);
  return ok(T.quetMap(M).length === 1 && !T.quetMap(S2).length && S2.get('catalog/vattu-1').items.A.name === 'Đầu phun' && K2.boKhoiDich.length === 1, JSON.stringify(S2.get('catalog/vattu-1'))); });
const dat = kq.filter(x => x.dat).length; for (const x of kq) console.log(`${x.dat ? 'PASS MÔ PHỎNG' : 'FAIL'}  ${x.id}  ${x.ten}${x.chiTiet ? '  — ' + x.chiTiet : ''}`);
console.log(`\nTÀI CHÍNH P0 (mô phỏng): ${dat}/${kq.length} – KHÔNG thay kết quả Emulator`);
process.exit(dat === kq.length ? 0 : 1);
