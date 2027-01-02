// GĐ 2.3.5.3 – DR-31 MẤT TỆP GOOGLE DRIVE (Drive GIẢ LẬP drive-gia-lap.mjs → PASS MÔ PHỎNG; Drive THẬT: CHƯA KIỂM THỬ).
//   MTD-01 tệp đang dùng bị xóa hẳn trên Drive SAU sao lưu → phát hiện (không truy cập được + liệt kê tài liệu Firestore tham chiếu) → khôi phục ĐÚNG tệp đó từ kho → cập nhật liên kết → kiểm độc lập
//   MTD-02 tệp bị xóa TRƯỚC lần sao lưu đầu → KHÔNG khôi phục được, báo rõ (CHI_DUONG_DAN + tài liệu tham chiếu), không che
//   MTD-03 mất cả thư mục một công trình → khôi phục theo công trình, đúng cây thư mục, đúng SHA-256
//   MTD-04 mất Google Docs → khôi phục BẢN XUẤT (.docx), ghi rõ không phải bản gốc (mất bình luận / lịch sử)
//   MTD-05 chạy lại khôi phục → 0 tệp tải lên trùng
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { createHash } from 'node:crypto';
import { taoDriveGiaLap } from '../drive/drive-gia-lap.mjs'; import * as D from '../drive/drive-lib.mjs'; import { fakeDb } from '../gia-lap/bo-thu-chung.mjs';
const R = [], ok = (c, m) => { if (!c) throw Error(m); }, MK = 'cum-mat-khau-thu-nghiem-2353', sha = b => createHash('sha256').update(b).digest('hex');
const TEST = async (id, ten, fn) => { try { R.push([id, 'PASS MÔ PHỎNG', ten, await fn()]); } catch (e) { R.push([id, 'FAIL', ten, String(e.message).slice(0, 300)]); } };
function boiCanh() { const T0 = mkdtempSync(join(tmpdir(), 'mtd-')), A = taoDriveGiaLap({ thuMucDia: join(T0, 'dia') }), goc = A.goc(), p1 = A.thuMuc('ACT-2027-001', goc), tk = A.thuMuc('04-THIET-KE', p1), p2 = A.thuMuc('ACT-2027-002', goc);
  const f = { dwg: A.them('MB-sprinkler.dwg', tk, 'AC1032 ' + 'x'.repeat(4000), 'image/vnd.dwg'), pdf: A.them('Bien-ban.pdf', p1, '%PDF bien ban', 'application/pdf'), hd: A.them('Hoa-don.pdf', p2, '%PDF hoa don', 'application/pdf'),
    anh: A.them('Khao-sat.jpg', p2, '\xff\xd8 anh', 'image/jpeg'), gdoc: A.themDoc('Bien-ban-hop', p1, 'noi dung google doc') };
  const ref = id => ({ id, name: A.F.get(id).name, size: A.F.get(id).size, mime: A.F.get(id).mimeType, url: `https://drive.google.com/file/d/${id}/view` });
  const docs = new Map([['tasks/t1', { projectId: 'ACT-2027-001', files: [ref(f.dwg), ref(f.pdf)] }], ['projects/ACT-2027-001', { docs: [ref(f.gdoc), ref(f.dwg)] }], ['fin_tx/f1', { chungTu: [ref(f.hd)] }], ['tasks/t2', { projectId: 'ACT-2027-002', files: [ref(f.anh)] }]]);
  return { T0, A, goc, p1, p2, f, docs, K: D.moKho(join(T0, 'kho'), MK) }; }
await TEST('MTD-01', 'Tệp đang dùng bị XÓA HẲN trên Drive sau sao lưu → phát hiện + liệt kê tham chiếu → khôi phục đúng tệp → cập nhật liên kết (CSDL cô lập) → kiểm độc lập', async () => {
  const B = boiCanh(); await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: D.timThamChieu(B.docs) }); B.A.xoaHan(B.f.dwg);
  const r = await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: D.timThamChieu(B.docs) }), x = r.tong.ds.find(y => y.id === B.f.dwg);
  ok(x.trangThai.includes('KHONG_QUYEN') && x.trangThai.includes('DANG_DUNG') && x.lienKet.length === 2, 'không phát hiện: ' + JSON.stringify(x.trangThai));
  const T = taoDriveGiaLap(), g = T.goc('KHOI-PHUC'), k = await D.khoiPhucDrive(T, B.K, { ids: [B.f.dwg], thuMucDich: g, bangAnhXa: join(B.T0, 'ax.json') });
  const db = fakeDb('demo-mtd'); db.batRaw(); for (const [p, d] of B.docs) db.set(p, d); const u = await D.capNhatLienKet(db, B.docs, k.anhXa, { duAn: 'demo-mtd', ghi: true }), sau = new Map([...B.docs.keys()].map(p => [p, db.get(p)]));
  const v = await D.kiemTraSauKhoiPhuc(T, B.K, k.anhXa, { docsSau: sau }); ok(k.daTai === 1 && v.dat === 1 && !v.loi.length && !u.conCu.length && !v.lienKetHong.length, JSON.stringify([k.daTai, v, u.conCu]));
  rmSync(B.T0, { recursive: true, force: true }); return `phát hiện (${x.trangThai.join(',')}, ${x.lienKet.length} tham chiếu) · khôi phục 1 tệp đúng SHA-256 · ${u.soCho} liên kết cập nhật · 0 liên kết hỏng`; });
await TEST('MTD-02', 'Tệp bị xóa TRƯỚC lần sao lưu đầu → KHÔNG khôi phục được, báo rõ (chỉ còn đường dẫn) + tài liệu tham chiếu', async () => {
  const B = boiCanh(); B.A.xoaHan(B.f.hd); const r = await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: D.timThamChieu(B.docs) }), x = r.tong.ds.find(y => y.id === B.f.hd), KK = JSON.parse(readFileSync(B.K.kiemKe));
  ok(x && x.trangThai.includes('MAT') && x.trangThai.includes('CHI_DUONG_DAN') && x.lienKet.some(l => l.startsWith('fin_tx/f1#chungTu')) && !D.chonTep(KK, { tep: [B.f.hd] }).length, JSON.stringify(x && x.trangThai));
  rmSync(B.T0, { recursive: true, force: true }); return `báo ${x.trangThai.join(',')} · tham chiếu ${x.lienKet.join(',')} · không có bản sao để khôi phục (ghi rõ, không che)`; });
await TEST('MTD-03', 'Mất CẢ thư mục công trình ACT-2027-002 → khôi phục theo công trình, đúng cây + SHA-256', async () => {
  const B = boiCanh(); await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: D.timThamChieu(B.docs) }); B.A.xoaHan(B.f.hd); B.A.xoaHan(B.f.anh);
  await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: D.timThamChieu(B.docs) }); const KK = JSON.parse(readFileSync(B.K.kiemKe)), ids = D.chonTep(KK, { congTrinh: 'ACT-2027-002' });
  const T = taoDriveGiaLap(), g = T.goc('KHOI-PHUC'), k = await D.khoiPhucDrive(T, B.K, { ids, thuMucDich: g, bangAnhXa: join(B.T0, 'ax.json') }), v = await D.kiemTraSauKhoiPhuc(T, B.K, k.anhXa);
  ok(ids.length === 2 && v.dat === 2 && !v.loi.length, JSON.stringify([ids.length, v])); rmSync(B.T0, { recursive: true, force: true }); return `${ids.length} tệp theo công trình · đúng thư mục + SHA-256`; });
await TEST('MTD-04', 'Mất Google Docs → khôi phục BẢN XUẤT .docx (không phải bản gốc: mất bình luận / lịch sử / quyền)', async () => {
  const B = boiCanh(); await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: D.timThamChieu(B.docs) }); B.A.xoaHan(B.f.gdoc); const T = taoDriveGiaLap(), g = T.goc('KHOI-PHUC');
  const k = await D.khoiPhucDrive(T, B.K, { ids: [B.f.gdoc], thuMucDich: g, bangAnhXa: join(B.T0, 'ax.json') }), m = T.F.get(k.anhXa.tep[B.f.gdoc].idMoi);
  ok(m.name === 'Bien-ban-hop.docx', m.name); rmSync(B.T0, { recursive: true, force: true }); return `khôi phục ${m.name} (bản xuất, không phải tệp Google Docs gốc)`; });
await TEST('MTD-05', 'Chạy lại khôi phục cùng bảng ánh xạ → 0 tệp tải lên trùng', async () => {
  const B = boiCanh(); await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: D.timThamChieu(B.docs) }); const KK = JSON.parse(readFileSync(B.K.kiemKe)), T = taoDriveGiaLap(), g = T.goc('KHOI-PHUC'), ax = join(B.T0, 'ax.json');
  const a = await D.khoiPhucDrive(T, B.K, { ids: D.chonTep(KK, { tatCa: true }), thuMucDich: g, bangAnhXa: ax }), n = T.F.size, b = await D.khoiPhucDrive(T, B.K, { ids: D.chonTep(KK, { tatCa: true }), thuMucDich: g, bangAnhXa: ax });
  ok(b.daTai === 0 && b.boQua === a.daTai && T.F.size === n, JSON.stringify([a.daTai, b.daTai, b.boQua])); rmSync(B.T0, { recursive: true, force: true }); return `lần 1 ${a.daTai} tệp · lần 2 0 tải, ${b.boQua} bỏ qua`; });
await TEST('MTD-06', 'Tệp GỐC Google không có định dạng xuất (Form, Apps Script, lối tắt) → KHÔNG đánh dấu "đã sao lưu", báo KHONG_XUAT_DUOC; Sheet gốc → bản xuất .xlsx (mất công thức liên kết / lịch sử)', async () => {
  const B = boiCanh(), fo = B.A.themDoc('Khao-sat', B.p1, 'x', 'application/vnd.google-apps.form'), sc = B.A.themDoc('Tu-dong', B.p1, 'x', 'application/vnd.google-apps.script'), lt = B.A.themDoc('Loi-tat', B.p1, 'x', 'application/vnd.google-apps.shortcut'), sh = B.A.themDoc('Du-toan', B.p1, 'a,b', 'application/vnd.google-apps.spreadsheet');
  const r = await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: D.timThamChieu(B.docs) }), tt = id => r.tong.ds.find(y => y.id === id).trangThai;
  ok([fo, sc, lt].every(id => tt(id).includes('KHONG_XUAT_DUOC') && !tt(id).includes('DA_XAC_MINH')), 'gốc không xuất: ' + JSON.stringify([fo, sc, lt].map(tt)));
  ok(tt(sh).includes('DA_XAC_MINH') && r.khongXuat === 3, 'sheet / đếm: ' + JSON.stringify([tt(sh), r.khongXuat])); const T = taoDriveGiaLap(), g = T.goc('KHOI-PHUC');
  const k = await D.khoiPhucDrive(T, B.K, { ids: [sh], thuMucDich: g, bangAnhXa: join(B.T0, 'ax.json') }), m = T.F.get(k.anhXa.tep[sh].idMoi); ok(m.name === 'Du-toan.xlsx', m.name);
  rmSync(B.T0, { recursive: true, force: true }); return `Form / Apps Script / lối tắt: KHONG_XUAT_DUOC (3, không tính là đã sao lưu) · Sheet gốc → ${m.name}`; });
for (const [id, kq, ten, ct] of R) console.log(`${kq}  ${id}  ${ten} — ${ct}`);
const dat = R.filter(r => r[1] === 'PASS MÔ PHỎNG').length; console.log(`\nMẤT TỆP DRIVE (Drive GIẢ LẬP – Drive thật CHƯA KIỂM THỬ): ${dat}/${R.length}`);
const j = process.argv.indexOf('--json'); if (j > 0) writeFileSync(process.argv[j + 1], JSON.stringify(R, null, 1)); process.exit(dat === R.length ? 0 : 1);
