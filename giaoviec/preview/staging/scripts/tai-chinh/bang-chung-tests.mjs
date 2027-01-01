// BC-01..BC-18 – CỔNG XÁC MINH BẰNG CHỨNG TÀI CHÍNH (P1 QA 2.3.5.2) trên Firestore GIẢ LẬP + tệp mã hóa thật → PASS MÔ PHỎNG (không thay Emulator).
// Dữ liệu: bản sao GĐ 2.3.5 (4f0920b) → tách → xử lý đủ 25 giá trị (18 tính lại từ phiếu nhận, 7 lưu trữ) có phê duyệt – đúng 56 / 18 / 7 như QA xác nhận.
// node tai-chinh/bang-chung-tests.mjs [--json ra.json]
import { mkdtempSync, writeFileSync, readFileSync, copyFileSync, existsSync, rmSync, readdirSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { fakeDb, FV } from '../gia-lap/bo-thu-chung.mjs';
import * as T from './tach-tai-chinh.mjs'; import * as G from './doi-chieu-gia-tri.mjs'; import * as CU from './cu/doi-chieu-gia-tri-2b3f661.mjs';
import { saoBanSao, khoiPhucTuBanSao } from './ban-sao-bang-chung.mjs'; import { moLaiCoKiem, inKetQua } from './xac-minh-bang-chung.mjs';
import { taoDuLieu } from './cu/du-lieu-pccc-4f0920b.mjs';
const R = [], CA = async (id, ten, f) => { try { const r = await f(); R.push({ id, ten, dat: !!r.dat, chiTiet: r.chiTiet || '' }); } catch (e) { R.push({ id, ten, dat: false, chiTiet: 'LỖI ' + e.message }); } };
const MK = 'khoa-thu-bang-chung-2353', goc = mkdtempSync(join(tmpdir(), 'bc-')), bcTep = join(goc, 'bao-cao.enc');
const db = fakeDb('demo-bc'); for (const [p, d] of taoDuLieu({}).docs) db.setRaw(p, d);
const q = await T.quetDb(db), K = T.keHoach(q.docs, new Map()); T.luuBaoCao(bcTep, { project: 'demo-bc', boKhoiDich: K.boKhoiDich, chuyen: K.chuyen }, MK);
await T.apDungDb(db, K, { duAn: 'demo-bc', FieldValue: FV, nhatKy: T.nhatKyBoNho() });
const Dnow = () => new Map([...db.M].map(([p, x]) => [p, structuredClone(x.d)])), bc = T.docBaoCao(bcTep, MK);
const users = Object.fromEntries([...Dnow()].filter(([p]) => /^users\/[^/]+$/.test(p)).map(([p, d]) => [p.split('/')[1], { uid: p.split('/')[1], ...d }]));
for (const x of G.phanLoai(bc, Dnow(), []).filter(x => !x.dich)) { const o = { bcTep, mk: MK, bc, D: Dnow(), users, ma: x.ma, lyDo: 'xử lý theo quy trình' };
  G.deXuat({ ...o, nguoi: x.mien === 'kho.price' ? 'u-kho' : 'u-kt', cach: x.nhom === 'F' ? 'tinh-lai' : 'luu-tru' }); G.duyet({ ...o, nguoi: 'u-bgd' }); await G.apDung({ ...o, db, FieldValue: FV, duAn: 'demo-bc', nguoi: 'u-kho' }); }
const banSao = (ten, boTep = []) => { const d = mkdtempSync(join(tmpdir(), 'bc-' + ten + '-')), f = join(d, 'bao-cao.enc'); for (const s of ['', '.xu-ly.enc', '.luu-tru.enc']) if (!boTep.includes(s) && existsSync(bcTep + s)) copyFileSync(bcTep + s, f + s); return f; };
const code = x => [...new Set([...x.loiChung, ...x.loi].map(l => l.code))].sort().join(',');
const GIA = [...bc.boKhoiDich.map(b => b.giaTri), ...bc.chuyen.map(c => c.giaTri)].flatMap(v => typeof v === 'object' && v ? Object.values(v) : [v]).filter(v => typeof v === 'number' && v > 999).map(String);
const khongLo = s => !s.includes(MK) && !GIA.some(v => new RegExp('(^|[^0-9])' + v + '([^0-9]|$)').test(s));
await CA('BC-01', 'Đủ bằng chứng: xác minh ĐẠT – 56 chuyển + 18 tính lại theo chứng từ HIỆN HÀNH + 7 lưu trữ (đọc lại, giải mã, đúng định danh / phiên bản / nội dung); soChoXuLy = 0', () => {
  const x = G.xacMinh({ bcTep, mk: MK, D: Dnow(), thamSo: { batBuoc: { chuyen: 56, tinhLai: 18, luuTru: 7 } } });
  return { dat: x.dat && x.daXacMinh.chuyen === 56 && x.daXacMinh.tinhLai === 18 && x.daXacMinh.luuTru === 7 && G.soChoXuLy(bcTep, MK, Dnow()) === 0, chiTiet: JSON.stringify(x.daXacMinh) + ' ' + code(x) }; });
await CA('BC-02', 'TÁI HIỆN QA: chỉ chép báo cáo + nhật ký (MẤT .luu-tru.enc) → bản cũ soChoXuLy = 0; bản mới = 7, LT_MAT, đã duyệt ≠ đã xác minh, KHÓA', () => { const f = banSao('mat-lt', ['.luu-tru.enc']);
  const cu = CU.soChoXuLy(f, MK, Dnow()), moi = G.soChoXuLy(f, MK, Dnow()), x = G.xacMinh({ bcTep: f, mk: MK, D: Dnow() }), m = x.muc.find(y => y.cach === 'luu-tru');
  return { dat: cu === 0 && moi === 7 && !x.dat && code(x) === 'LT_MAT' && m.trangThaiDuyet === 'xong' && m.trangThaiXacMinh === 'LOI', chiTiet: `cũ ${cu} · mới ${moi} · ${code(x)} · duyệt ${m.trangThaiDuyet} / xác minh ${m.trangThaiXacMinh}` }; });
await CA('BC-03', 'TÁI HIỆN QA: MẤT chứng từ (receipts/*) → bản cũ = 0; bản mới = 18, CT_MAT từng giá trị tính lại', () => { const D = new Map([...Dnow()].filter(([p]) => !p.startsWith('receipts/')));
  const cu = CU.soChoXuLy(bcTep, MK, D), x = G.xacMinh({ bcTep, mk: MK, D }); return { dat: cu === 0 && G.soChoXuLy(bcTep, MK, D) === 18 && code(x) === 'CT_MAT' && x.daXacMinh.tinhLai === 0, chiTiet: `cũ ${cu} · mới ${G.soChoXuLy(bcTep, MK, D)} · ${code(x)}` }; });
await CA('BC-04', 'Kho lưu trữ HỎNG (sửa 1 ký tự dòng 3) → LT_HONG (dòng) + LT_THIEU_MUC (giá trị mất), KHÓA', () => { const f = banSao('hong'), L = readFileSync(f + '.luu-tru.enc', 'utf8').split('\n');
  L[2] = L[2].slice(0, 40) + (L[2][40] === 'A' ? 'B' : 'A') + L[2].slice(41); writeFileSync(f + '.luu-tru.enc', L.join('\n')); const x = G.xacMinh({ bcTep: f, mk: MK, D: Dnow() });
  return { dat: !x.dat && code(x) === 'LT_HONG,LT_THIEU_MUC' && x.daXacMinh.luuTru === 6, chiTiet: code(x) + ' · lưu trữ ' + x.daXacMinh.luuTru + '/7' }; });
await CA('BC-05', 'SAI KHÓA → BC_KHONG_GIAI_MA, không kết luận gì, thông điệp không chứa khóa', () => { const x = G.xacMinh({ bcTep, mk: 'khoa-sai-hoan-toan', D: Dnow() }), s = inKetQua(x);
  return { dat: !x.dat && code(x) === 'BC_KHONG_GIAI_MA' && !s.includes('khoa-sai-hoan-toan') && !s.includes(MK), chiTiet: code(x) }; });
await CA('BC-06', 'THIẾU 1 giá trị lịch sử (xóa 1 dòng kho lưu trữ) → LT_THIEU_MUC đúng 1 mã', () => { const f = banSao('thieu'), L = readFileSync(f + '.luu-tru.enc', 'utf8').split('\n').filter(Boolean); writeFileSync(f + '.luu-tru.enc', L.slice(1).join('\n') + '\n');
  const x = G.xacMinh({ bcTep: f, mk: MK, D: Dnow() }); return { dat: !x.dat && code(x) === 'LT_THIEU_MUC' && x.loi.length === 1 && x.loi[0].ma, chiTiet: x.loi.map(l => l.code + ' ' + l.duongDan.split('/').pop()).join('; ') }; });
await CA('BC-07', 'SAI PHIÊN BẢN / SAI ĐỊNH DANH mục kho lưu trữ → LT_SAI_PHIEN_BAN / LT_SAI_DINH_DANH (ghi mục giả bằng đúng khóa)', async () => { const { createCipheriv, randomBytes, scryptSync } = await import('node:crypto');
  const mh = r => { const k = scryptSync(MK, 'arcotek-xu-ly-gia-tri', 32), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', k, iv), b = Buffer.concat([c.update(JSON.stringify(r)), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]).toString('base64'); };
  const kq = []; for (const [ten, sua] of [['pb', e => ({ ...e, phienBan: '1.0.0' })], ['dd', e => ({ ...e, baoCao: 'bao-cao-khac-000' })]]) { const f = banSao(ten), lt = G.docLuuTru(f, MK).muc; const L = lt.map(({ dong, ...e }, i) => mh(i === 0 ? sua(e) : e));
    writeFileSync(f + '.luu-tru.enc', L.join('\n') + '\n'); kq.push(code(G.xacMinh({ bcTep: f, mk: MK, D: Dnow() }))); }
  return { dat: kq[0] === 'LT_SAI_PHIEN_BAN' && kq[1] === 'LT_SAI_DINH_DANH', chiTiet: kq.join(' | ') }; });
await CA('BC-08', 'Chứng từ BỊ ĐỔI SỐ TIỀN (1 dòng phiếu nhận) → CT_DOI_SO_TIEN cho giá trị dùng dòng đó, không coi là bằng chứng', () => { const x0 = G.xacMinh({ bcTep, mk: MK, D: Dnow() }), m = x0.muc.find(y => y.cach === 'tinh-lai' && y.tinhLaiTu && y.tinhLaiTu.startsWith('receipts/'));
  const D = Dnow(); D.set(m.tinhLaiTu, { ...D.get(m.tinhLaiTu), price: D.get(m.tinhLaiTu).price + 1000 }); const x = G.xacMinh({ bcTep, mk: MK, D });
  return { dat: !x.dat && code(x) === 'CT_DOI_SO_TIEN' && x.loi.some(l => l.duongDan === m.tinhLaiTu), chiTiet: `${code(x)} · ${x.loi.length} giá trị dùng ${m.tinhLaiTu}` }; });
await CA('BC-09', 'Giá trị ĐÃ CHUYỂN bị sửa / mất ở đích → TC_SAI_NOI_DUNG / TC_MAT (kiểm đủ 56, không chỉ 25)', () => { const D = Dnow(), c = bc.chuyen.find(x => x.den.includes('#legacy.')), [dp, tr] = c.den.split('#'), k = tr.slice(7);
  D.set(dp, { ...D.get(dp), legacy: { ...D.get(dp).legacy, [k]: 1 } }); const a = code(G.xacMinh({ bcTep, mk: MK, D })); D.delete(dp); const b = code(G.xacMinh({ bcTep, mk: MK, D }));
  return { dat: a === 'TC_SAI_NOI_DUNG' && b === 'TC_MAT', chiTiet: a + ' | ' + b }; });
await CA('BC-10', 'Liên kết giữa tài liệu (doc_links) trỏ tới tài liệu đã mất → LK_GAY', () => { const D = Dnow(), lk = [...D].find(([p]) => p.startsWith('doc_links/'));
  if (!lk) { D.set('doc_links/L-T', { from: 'fin_tx/TT001', to: 'tasks/KHONG-CON' }); } else D.delete(lk[1].to); const x = G.xacMinh({ bcTep, mk: MK, D }); return { dat: !x.dat && code(x).includes('LK_GAY'), chiTiet: code(x) }; });
await CA('BC-11', 'D rỗng (chưa đọc đích) → DICH_CHUA_DOC, KHÔNG được kết luận 0 chờ', () => { const x = G.xacMinh({ bcTep, mk: MK, D: new Map() }); let e; try { G.soChoXuLy(bcTep, MK, new Map()); } catch (z) { e = z.code; }
  return { dat: !x.dat && code(x).includes('DICH_CHUA_DOC') && e === 'DICH_CHUA_DOC', chiTiet: code(x) + ' · soChoXuLy ném ' + e }; });
const BS = mkdtempSync(join(tmpdir(), 'bc-ban-sao-doc-lap-'));
await CA('BC-12', 'Phục hồi từ BẢN SAO ĐỘC LẬP: mất .luu-tru.enc → chép lại (kiểm HMAC + SHA) → xác minh ĐẠT; chạy lại → 0 tệp chép, không nhân đôi dòng', () => { const f = banSao('phuc-hoi'); saoBanSao(f, BS, MK); rmSync(f + '.luu-tru.enc');
  const a = khoiPhucTuBanSao(f, BS, MK, { docBaoCao: T.docBaoCao }), x = G.xacMinh({ bcTep: f, mk: MK, D: Dnow() }), n1 = readFileSync(f + '.luu-tru.enc', 'utf8').split('\n').filter(Boolean).length;
  const b = khoiPhucTuBanSao(f, BS, MK, { docBaoCao: T.docBaoCao }), n2 = readFileSync(f + '.luu-tru.enc', 'utf8').split('\n').filter(Boolean).length;
  return { dat: a.dat && a.chep.length === 1 && x.dat && b.dat && b.chep.length === 0 && n1 === 7 && n2 === 7, chiTiet: `lần 1 chép ${a.chep} · xác minh ${x.dat} · lần 2 chép ${b.chep.length} · dòng ${n1}/${n2}` }; });
await CA('BC-13', 'GIÁN ĐOẠN phục hồi (mất cả 3 tệp, ngắt sau tệp đầu) rồi chạy tiếp → đủ, không tệp dở, không nhân đôi', () => { const f = banSao('ngat'); for (const s of ['', '.xu-ly.enc', '.luu-tru.enc']) rmSync(f + s);
  let ngat = false; try { khoiPhucTuBanSao(f, BS, MK, { docBaoCao: T.docBaoCao, hook: () => { throw Error('mất kết nối giả lập'); } }); } catch { ngat = true; }
  const giua = ['', '.xu-ly.enc', '.luu-tru.enc'].filter(s => existsSync(f + s)).length, tam = readdirSync(join(f, '..')).filter(n => n.includes('.tam-')).length;
  const b = khoiPhucTuBanSao(f, BS, MK, { docBaoCao: T.docBaoCao }), x = G.xacMinh({ bcTep: f, mk: MK, D: Dnow() }), n = readFileSync(f + '.luu-tru.enc', 'utf8').split('\n').filter(Boolean).length;
  return { dat: ngat && giua === 1 && tam === 0 && b.dat && x.dat && n === 7, chiTiet: `ngắt sau ${giua} tệp · tệp tạm ${tam} · chạy tiếp chép ${b.chep.length} · xác minh ${x.dat} · ${n} dòng` }; });
await CA('BC-14', 'Bản sao độc lập LỆCH (nhật ký tại chỗ có 1 dòng MỚI hợp lệ + 1 dòng hỏng) → BS_XUNG_DOT, KHÔNG tự chọn, tệp không đổi; manifest bị sửa → BS_SAI_HMAC', async () => { const { createCipheriv, randomBytes, scryptSync } = await import('node:crypto');
  const mh = r => { const k = scryptSync(MK, 'arcotek-xu-ly-gia-tri', 32), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', k, iv), b = Buffer.concat([c.update(JSON.stringify(r)), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]).toString('base64'); };
  const f = banSao('lech'), nk = f + '.xu-ly.enc', bs2 = mkdtempSync(join(tmpdir(), 'bc-bs2-')); saoBanSao(f, bs2, MK); const L2 = readFileSync(nk, 'utf8').split('\n').filter(Boolean);
  const hong = L2[0].slice(0, 40) + (L2[0][40] === 'A' ? 'B' : 'A') + L2[0].slice(41); writeFileSync(nk, [...L2.slice(1), hong, mh({ ma: 'moi', hanhDong: 'ghi-chu', luc: 'x' })].join('\n') + '\n'); const truoc = readFileSync(nk, 'utf8');
  const a = khoiPhucTuBanSao(f, bs2, MK, { docBaoCao: T.docBaoCao }), giu = readFileSync(nk, 'utf8') === truoc; const m = JSON.parse(readFileSync(join(bs2, 'BANG-CHUNG-MANIFEST.json'), 'utf8')); m.luc = 'sua'; writeFileSync(join(bs2, 'BANG-CHUNG-MANIFEST.json'), JSON.stringify(m));
  const b = khoiPhucTuBanSao(f, bs2, MK, { docBaoCao: T.docBaoCao }); return { dat: !a.dat && a.code === 'BS_XUNG_DOT' && giu && b.code === 'BS_SAI_HMAC', chiTiet: `${a.code} (${a.xungDot}) · tệp giữ nguyên ${giu} · ${b.code}` }; });
await CA('BC-15', 'Cổng MỞ LẠI: thiếu bằng chứng → GIỮ bảo trì (system/bao_tri.active = true) + mã lỗi; sửa xong (phục hồi từ bản sao) → mở lại, quyền người dùng KHÔNG đổi', async () => {
  const f = banSao('mo-lai'); saoBanSao(f, mkdtempSync(join(tmpdir(), 'x-')), MK); const bs = mkdtempSync(join(tmpdir(), 'bc-ml-')); saoBanSao(f, bs, MK); rmSync(f + '.luu-tru.enc');
  const quyen = () => JSON.stringify(Object.keys(users).sort().map(u => [u, (db.M.get('users/' + u) || {}).d])), q0 = quyen();
  const x1 = await moLaiCoKiem({ db, duAn: 'demo-bc', bcTep: f, mk: MK, FieldValue: FV, D: Dnow() }), bt1 = db.M.get('system/bao_tri').d.active;
  khoiPhucTuBanSao(f, bs, MK, { docBaoCao: T.docBaoCao }); const x2 = await moLaiCoKiem({ db, duAn: 'demo-bc', bcTep: f, mk: MK, FieldValue: FV, D: Dnow() }), bt2 = db.M.get('system/bao_tri').d.active;
  let prod; try { await moLaiCoKiem({ db, duAn: 'arcotek-giaoviec', bcTep: f, mk: MK, FieldValue: FV, D: Dnow() }); } catch (e) { prod = e.code; }
  return { dat: !x1.dat && bt1 === true && x2.dat && bt2 === false && quyen() === q0 && prod === 'GHI_DE', chiTiet: `thiếu → bảo trì ${bt1} · sửa → bảo trì ${bt2} · quyền không đổi ${quyen() === q0} · production ${prod}` }; });
await CA('BC-16', 'Áp dụng lại giá trị lưu trữ đã có → KHÔNG ghi trùng vào kho lưu trữ; đề xuất lại giá trị đã xong bị từ chối', async () => { const n0 = G.docLuuTru(bcTep, MK).muc.length;
  const x = G.phanLoai(bc, Dnow(), G.docNhatKyXuLy(bcTep, MK)).find(y => !y.dich && y.nhom === 'E'); let e1; try { await G.apDung({ db, duAn: 'demo-bc', FieldValue: FV, bcTep, mk: MK, bc, D: Dnow(), users, nguoi: 'u-kho', ma: x.ma }); } catch (e) { e1 = e.message.slice(0, 40); }
  return { dat: G.docLuuTru(bcTep, MK).muc.length === n0 && !!e1, chiTiet: `${n0} mục trước/sau · áp dụng lại: ${e1}` }; });
await CA('BC-17', 'Không lộ khóa / số tiền: toàn bộ kết quả xác minh (JSON + bản in) của mọi ca lỗi không chứa khóa hay giá trị tiền trong báo cáo', () => { const ra = [];
  for (const f of [banSao('l1', ['.luu-tru.enc']), bcTep]) { const D = new Map([...Dnow()].filter(([p]) => !p.startsWith('receipts/'))), x = G.xacMinh({ bcTep: f, mk: MK, D }); ra.push(JSON.stringify(x.loi) + JSON.stringify(x.loiChung) + JSON.stringify(x.canhBao) + inKetQua(x)); }
  return { dat: ra.every(khongLo) && GIA.length > 10, chiTiet: `${GIA.length} giá trị tiền kiểm · ${ra.map(s => s.length).join('+')} ký tự` }; });
await CA('BC-18', 'Mục kho lưu trữ định dạng 2.3.5.2 (chưa có định danh báo cáo) vẫn được kiểm nguồn + băm, có cảnh báo LT_KHONG_DINH_DANH (không im lặng)', async () => { const { createCipheriv, randomBytes, scryptSync } = await import('node:crypto');
  const mh = r => { const k = scryptSync(MK, 'arcotek-xu-ly-gia-tri', 32), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', k, iv), b = Buffer.concat([c.update(JSON.stringify(r)), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]).toString('base64'); };
  const f = banSao('cu'), L = G.docLuuTru(f, MK).muc.map(({ dong, phienBan, baoCao, ...e }) => mh(e)); writeFileSync(f + '.luu-tru.enc', L.join('\n') + '\n'); const x = G.xacMinh({ bcTep: f, mk: MK, D: Dnow() });
  return { dat: x.dat && x.canhBao.filter(c => c.code === 'LT_KHONG_DINH_DANH').length === 7, chiTiet: `đạt ${x.dat} · ${x.canhBao.length} cảnh báo` }; });
for (const r of R) console.log(`${r.dat ? 'PASS MÔ PHỎNG' : 'FAIL'}  ${r.id}  ${r.ten}  — ${r.chiTiet}`);
const dat = R.filter(r => r.dat).length; console.log(`\nBẰNG CHỨNG TÀI CHÍNH (mô phỏng): ${dat}/${R.length}`);
const j = process.argv.indexOf('--json'); if (j > 0) writeFileSync(process.argv[j + 1], JSON.stringify({ phienBan: '2.3.5.3', nhan: 'PASS MÔ PHỎNG', ket_qua: R }, null, 1));
process.exit(dat === R.length ? 0 : 1);
