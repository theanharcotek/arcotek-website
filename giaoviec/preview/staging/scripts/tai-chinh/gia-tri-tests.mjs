// FIN-01..14 – ĐỐI CHIẾU + XỬ LÝ 81 GIÁ TRỊ TÀI CHÍNH CỦA BẢN SAO GĐ 2.3.5 (dữ liệu giả 4f0920b), Firestore GIẢ LẬP → PASS MÔ PHỎNG.
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { fakeDb, FV } from '../gia-lap/bo-thu-chung.mjs';
import * as T from './tach-tai-chinh.mjs'; import * as G from './doi-chieu-gia-tri.mjs';
import { taoDuLieu } from './cu/du-lieu-pccc-4f0920b.mjs';
const R = []; const CA = async (id, ten, f) => { try { const r = await f(); R.push({ id, ten, dat: !!r.dat, chiTiet: r.chiTiet || '' }); } catch (e) { R.push({ id, ten, dat: false, chiTiet: 'LỖI ' + e.message }); } };
const MK = 'khoa-thu-fin-2352', dir = mkdtempSync(join(tmpdir(), 'fin-')), bcTep = join(dir, 'bao-cao.enc');
const db = fakeDb('demo-fin'); for (const [p, d] of taoDuLieu({}).docs) db.setRaw(p, d);
const q = await T.quetDb(db), K = T.keHoach(q.docs, new Map()), nk = T.nhatKyBoNho();
T.luuBaoCao(bcTep, { project: 'demo-fin', boKhoiDich: K.boKhoiDich, chuyen: K.chuyen }, MK); await T.apDungDb(db, K, { duAn: 'demo-fin', FieldValue: FV, nhatKy: nk });
const Dnow = () => new Map([...db.M].map(([p, x]) => [p, structuredClone(x.d)])), bc = T.docBaoCao(bcTep, MK), users = Object.fromEntries([...Dnow()].filter(([p]) => /^users\/[^/]+$/.test(p)).map(([p, d]) => [p.split('/')[1], { uid: p.split('/')[1], ...d }]));
const L0 = G.phanLoai(bc, Dnow(), []);
await CA('FIN-01', 'Bản sao 2.3.5: đúng 65 tài liệu rò rỉ, 81 giá trị (56 chuyển + 25 chưa có nơi nhận) – mỗi giá trị có mã, nhóm, miền quyền', () => ({ dat: q.roRi.length === 65 && L0.length === 81 && L0.filter(x => x.dich).length === 56 && L0.filter(x => !x.dich).length === 25 && L0.every(x => x.ma && x.nhom && x.mien), chiTiet: JSON.stringify(G.demNhom(L0)) }));
await CA('FIN-02', '56 giá trị đã chuyển: nhóm A (đích khớp băm từng giá trị), trạng thái xong', () => ({ dat: L0.filter(x => x.dich).every(x => x.nhom === 'A' && x.trangThai === 'xong'), chiTiet: [...new Set(L0.filter(x => x.dich).map(x => x.nhom + '/' + x.trangThai))].join() }));
const F = L0.filter(x => x.nhom === 'F'), E = L0.filter(x => x.nhom === 'E');
await CA('FIN-03', '25 giá trị chưa có nơi nhận được phân loại (F tính lại từ phiếu nhận / E lưu trữ lịch sử), không giá trị nào bị bỏ hay "D" mà không lý do', () => ({ dat: F.length + E.length === 25 && F.length > 0 && F.every(x => x.bangChung), chiTiet: `F ${F.length} (bằng chứng vd ${F[0] && F[0].bangChung}), E ${E.length}` }));
await CA('FIN-04', 'Báo cáo mã hóa: đọc lại được đủ 25 giá trị gốc + đường dẫn dữ liệu gốc bằng khóa hợp lệ', () => { const b = T.docBaoCao(bcTep, MK); return { dat: b.boKhoiDich.length === 25 && b.boKhoiDich.every(x => x.path && x.truong && x.giaTri !== undefined), chiTiet: b.boKhoiDich.slice(0, 2).map(x => x.path + '#' + x.truong).join(', ') }; });
await CA('FIN-05', 'Sai khóa → KHÔNG giải mã được, báo lỗi SAI_KHOA (không tự bỏ qua)', () => { try { T.docBaoCao(bcTep, 'khoa-sai'); return { dat: false }; } catch (e) { return { dat: e.code === 'SAI_KHOA', chiTiet: e.message }; } });
await CA('FIN-06', 'Hiển thị đúng người: Thủ kho / Kế toán thấy giá (kho.price); Thiết kế, QLCT, Kỹ thuật chỉ thấy ***', () => { const H = u => G.hienThi(L0.filter(x => !x.dich), bc, users[u]);
  const thay = u => H(u).every(x => typeof x.giaTri !== 'string' || !x.giaTri.startsWith('***')), an = u => H(u).every(x => String(x.giaTri).startsWith('***'));
  return { dat: thay('u-kho') && thay('u-kt') && thay('u-bgd') && an('u-tk') && an('u-qlct') && an('u-sys') && an('u-tc'), chiTiet: 'kho/kt/bgd thấy; tk/qlct/sys/tc ẩn' }; });
const chuaXong = () => G.phanLoai(bc, Dnow(), G.docNhatKyXuLy(bcTep, MK)).filter(x => !x.dich && x.trangThai !== 'xong');
await CA('FIN-07', 'Cổng mở lại CHƯA đạt khi còn 25 giá trị chờ (biên bản ghi giaTriChoXuLy = 25)', async () => { const nhat = nk.doc(), sau = await T.docLai(db, nhat), ds = T.doiSoatDocLap({ nhat, sau }), bb = T.taoBienBan({ project: 'demo-fin', sau, nhat, ds, choXuLy: G.soChoXuLy(bcTep, MK, Dnow()), matKhau: MK }), c = await T.kiemCongMoLai(db, bb, MK);
  return { dat: ds.sach && bb.giaTriChoXuLy === 25 && !c.dat, chiTiet: c.ly.join('; ') }; });
const x0 = F[0], x1 = E[0];
await CA('FIN-08', 'Người không có quyền (Thiết kế) KHÔNG được đề xuất; đề xuất chuyển vào vùng CHUNG bị từ chối', () => { let a, b;
  try { G.deXuat({ bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-tk', ma: x0.ma, cach: 'tinh-lai', lyDo: 'x' }); } catch (e) { a = e.code; }
  try { G.deXuat({ bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-kt', ma: x1.ma, cach: 'chuyen', noiNhan: 'catalog/DB-KHOI#legacy.price', lyDo: 'x' }); } catch (e) { b = e.code; }
  return { dat: a === 'KHONG_QUYEN' && b === 'VUNG_CHUNG', chiTiet: `${a}, ${b}` }; });
await CA('FIN-09', 'Tự duyệt bị chặn (người duyệt phải khác người đề xuất và là BGĐ); Kế toán không được duyệt', () => { G.deXuat({ bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-kt', ma: x0.ma, cach: 'tinh-lai', lyDo: 'Giá khớp phiếu nhận' }); let a, b;
  try { G.duyet({ bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-kt', ma: x0.ma, lyDo: 'x' }); } catch (e) { a = e.code; }
  users['u-bgd2'] = { uid: 'u-bgd2', profile: 'bgd', active: true }; G.deXuat({ bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-bgd2', ma: x1.ma, cach: 'luu-tru', lyDo: 'Giá lịch sử' });
  try { G.duyet({ bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-bgd2', ma: x1.ma, lyDo: 'x' }); } catch (e) { b = e.code; } delete users['u-bgd2'];
  return { dat: a === 'KHONG_QUYEN' && b === 'TU_DUYET', chiTiet: `${a}, ${b}` }; });
await CA('FIN-10', 'Chuyển vào vùng riêng có KIỂM TRÙNG: đích đã có giá trị KHÁC → không ghi đè, giá trị vẫn chờ; đích trùng khớp → không ghi trùng', async () => {
  db.setRaw('item_costs/ZZ', { legacy: { catalogPrice: 1 } }); const ma = G.phanLoai(bc, Dnow(), G.docNhatKyXuLy(bcTep, MK)).find(x => !x.dich && x.trangThai === 'cho' && x.nguon.startsWith('catalog/')).ma;
  const xl = G.docNhatKyXuLy(bcTep, MK); const tt = G.phanLoai(bc, Dnow(), xl).find(x => x.ma === ma);
  if (tt.trangThai === 'cho') G.deXuat({ bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-kho', ma, cach: 'chuyen', noiNhan: 'item_costs/ZZ#legacy.catalogPrice', lyDo: 'giữ giá danh mục cũ' });
  else if (tt.trangThai !== 'cho-duyet') throw Error('trạng thái ' + tt.trangThai);
  G.duyet({ bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-bgd', ma, lyDo: 'đồng ý' }); const r1 = await G.apDung({ db, duAn: 'demo-fin', FieldValue: FV, bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-kho', ma });
  const conCho = G.phanLoai(bc, Dnow(), G.docNhatKyXuLy(bcTep, MK)).find(x => x.ma === ma).trangThai, goc = bc.boKhoiDich.find(b => G.phanLoai(bc, new Map(), []).find(y => y.ma === ma).nguon === b.path + '#' + b.truong);
  db.setRaw('item_costs/ZY', { legacy: { catalogPrice: goc.giaTri } }); G.deXuat({ bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-kho', ma, cach: 'chuyen', noiNhan: 'item_costs/ZY#legacy.catalogPrice', lyDo: 'nơi nhận đã có giá trị trùng' });
  G.duyet({ bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-bgd', ma, lyDo: 'đồng ý' }); const truocZY = JSON.stringify(db.get('item_costs/ZY')), r2 = await G.apDung({ db, duAn: 'demo-fin', FieldValue: FV, bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-kho', ma });
  return { dat: r1.ketQua === 'xung-dot' && db.get('item_costs/ZZ').legacy.catalogPrice === 1 && conCho !== 'xong' && r2.ketQua === 'thanh-cong' && /không ghi trùng/.test(r2.chiTiet) && JSON.stringify(db.get('item_costs/ZY')) === truocZY,
    chiTiet: `lần 1 ${r1.ketQua}: ${r1.chiTiet} (trạng thái ${conCho}); lần 2 ${r2.ketQua}: ${r2.chiTiet}` }; });
await CA('FIN-11', 'Xử lý lần lượt TẤT CẢ giá trị còn lại: đề xuất (Kế toán/Thủ kho) → BGĐ duyệt → áp dụng; nhật ký có người, giờ, lý do, kết quả', async () => {
  for (const x of chuaXong()) { let t = G.phanLoai(bc, Dnow(), G.docNhatKyXuLy(bcTep, MK)).find(y => y.ma === x.ma);
    if (t.trangThai === 'cho' || t.trangThai === 'bi-tu-choi' || (t.trangThai === 'da-duyet-cho-ap-dung' && false)) G.deXuat({ bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-kt', ma: x.ma, cach: t.bangChung ? 'tinh-lai' : 'luu-tru', lyDo: t.bangChung ? 'Giá khớp chứng từ ' + t.bangChung : 'Giá lịch sử – lưu trữ' });
    t = G.phanLoai(bc, Dnow(), G.docNhatKyXuLy(bcTep, MK)).find(y => y.ma === x.ma);
    if (t.trangThai === 'da-duyet-cho-ap-dung' && t.lichSu.at(-1).ketQua === 'xung-dot') { G.deXuat({ bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-kt', ma: x.ma, cach: 'luu-tru', lyDo: 'Nơi nhận xung đột – chuyển sang lưu trữ' }); t = G.phanLoai(bc, Dnow(), G.docNhatKyXuLy(bcTep, MK)).find(y => y.ma === x.ma); }
    if (t.trangThai === 'cho-duyet') G.duyet({ bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-bgd', ma: x.ma, lyDo: 'Đã kiểm tra' });
    await G.apDung({ db, duAn: 'demo-fin', FieldValue: FV, bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-kt', ma: x.ma }); }
  const xl = G.docNhatKyXuLy(bcTep, MK), cl = chuaXong(); return { dat: !cl.length && xl.every(r => r.boi && r.luc && r.hanhDong) && xl.filter(r => r.hanhDong === 'ap-dung').every(r => r.ketQua && r.chiTiet), chiTiet: `${xl.length} dòng nhật ký, còn chờ ${cl.length}` }; });
await CA('FIN-12', 'Nhật ký xử lý + kho lưu trữ MÃ HÓA, không chứa khóa / giá trị dạng rõ', () => { const a = readFileSync(G.tepXuLy(bcTep), 'utf8'), b = readFileSync(G.tepLuuTru(bcTep), 'utf8'); const v = String(bc.boKhoiDich[0].giaTri.price ?? bc.boKhoiDich[0].giaTri);
  return { dat: !a.includes(MK) && !b.includes(MK) && !a.includes('"giaTri"') && !b.includes(v), chiTiet: `${a.split('\n').length - 1} + ${b.split('\n').length - 1} dòng mã hóa` }; });
await CA('FIN-13', 'Sau xử lý: biên bản giaTriChoXuLy = 0 → cổng mở lại ĐẠT; sửa 1 tài liệu đích sau biên bản → cổng KHÔNG đạt', async () => { const nhat = nk.doc(), sau = await T.docLai(db, nhat), ds = T.doiSoatDocLap({ nhat, sau }), bb = T.taoBienBan({ project: 'demo-fin', sau, nhat, ds, choXuLy: G.soChoXuLy(bcTep, MK, Dnow()), matKhau: MK });
  const c1 = await T.kiemCongMoLai(db, bb, MK); await db.doc('project_fin/ACT-2027-001').update({ legacy: { contract: 1 } }); const c2 = await T.kiemCongMoLai(db, bb, MK), c3 = await T.kiemCongMoLai(db, { ...bb, giaTriChoXuLy: 0, hmac: 'x' }, MK);
  return { dat: bb.giaTriChoXuLy === 0 && c1.dat && !c2.dat && !c3.dat, chiTiet: `trước sửa ${c1.dat}; sau sửa: ${c2.ly.join('; ')}` }; });
await CA('FIN-14', 'Không đưa tiền trở lại vùng chung: quét sau toàn bộ xử lý = 0 rò rỉ', async () => { const q2 = await T.quetDb(db); return { dat: q2.roRi.length === 0, chiTiet: q2.roRi.length + ' rò rỉ' }; });
const dat = R.filter(x => x.dat).length; for (const x of R) console.log(`${x.dat ? 'PASS MÔ PHỎNG' : 'FAIL'}  ${x.id}  ${x.ten}  — ${x.chiTiet}`);
console.log(`\nFIN (mô phỏng): ${dat}/${R.length}`); const j = process.argv.indexOf('--json'); if (j > 0) writeFileSync(process.argv[j + 1], JSON.stringify(R, null, 1)); process.exit(dat === R.length ? 0 : 1);
