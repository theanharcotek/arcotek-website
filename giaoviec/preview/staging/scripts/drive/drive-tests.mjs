// BỘ THỬ SAO LƯU / KHÔI PHỤC GOOGLE DRIVE – GĐ 2.3.5. Drive GIẢ LẬP (drive-gia-lap.mjs) → PASS MÔ PHỎNG. Drive thật: CHƯA KIỂM THỬ.
//   node drive/drive-tests.mjs [--json kq.json]
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { taoDriveGiaLap } from './drive-gia-lap.mjs';
import * as D from './drive-lib.mjs';
import { fakeDb } from '../gia-lap/bo-thu-chung.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const R = [], ok = (c, m) => { if (!c) throw Error(m); }, MK = 'cum-mat-khau-thu-nghiem-2027';
const TEST = async (id, ten, ky, fn) => { const t = Date.now(); try { R.push([id, 'PASS MÔ PHỎNG', ten, ky, await fn(), Date.now() - t]); } catch (e) { R.push([id, 'FAIL', ten, ky, String(e.stack || e.message).split('\n').slice(0, 2).join(' ').slice(0, 400), Date.now() - t]); } };
const sha = b => createHash('sha256').update(b).digest('hex');
/** Bối cảnh: thư mục gốc ARCOTEK-FILES, 2 công trình, tệp nhiều định dạng, Google Docs, tệp mồ côi; Firestore tham chiếu qua tasks.files, chats/messages, receipts, projects.docs. */
function boiCanh() { const T0 = mkdtempSync(join(tmpdir(), 'drv-')), A = taoDriveGiaLap({ thuMucDia: join(T0, 'dia') }), goc = A.goc();
  const p1 = A.thuMuc('ACT-2027-001', goc), p2 = A.thuMuc('ACT-2027-002', goc), tk = A.thuMuc('04-THIET-KE', p1), nt = A.thuMuc('09-NGHIEM-THU', p1), tt = A.thuMuc('10-THANH-TOAN', p2);
  const f = { dwg: A.them('MB-sprinkler.dwg', tk, 'AC1032 ban ve sprinkler ' + 'x'.repeat(5000), 'image/vnd.dwg'), dxf: A.them('MB-baochay.dxf', tk, '0\nSECTION\n2\nHEADER', 'image/vnd.dxf'),
    pdf: A.them('HS-nghiem-thu.pdf', nt, '%PDF-1.7 bien ban nghiem thu', 'application/pdf'), docx: A.them('Hop-dong.docx', p1, 'PK docx hop dong', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
    xlsx: A.them('Du-toan.xlsx', p1, 'PK xlsx du toan', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'), zip: A.them('Ho-so.zip', p2, 'PK zip', 'application/zip'),
    rar: A.them('Ban-ve.rar', p2, 'Rar! ', 'application/vnd.rar'), jpg: A.them('Khao-sat-01.jpg', nt, '\xff\xd8\xff anh khao sat', 'image/jpeg'), mp4: A.them('Thi-cong.mp4', nt, 'ftypmp42 video', 'video/mp4'),
    hd: A.them('Hoa-don-VAT.pdf', tt, '%PDF hoa don', 'application/pdf', [{ type: 'anyone', role: 'reader' }]), bl: A.them('Bien-lai-CK.jpg', tt, 'bien lai', 'image/jpeg'),
    gdoc: A.themDoc('Bien-ban-hop', p1, 'noi dung google doc'), gsheet: A.themDoc('Theo-doi-vat-tu', p2, 'a,b,c', 'application/vnd.google-apps.spreadsheet'),
    trung: A.them('Hop-dong-ban-sao.docx', p2, 'PK docx hop dong', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'), moCoi: A.them('cu-khong-dung.pdf', p2, 'mo coi', 'application/pdf') };
  const ref = id => ({ id, name: A.F.get(id).name, size: A.F.get(id).size, mime: A.F.get(id).mimeType, url: `https://drive.google.com/file/d/${id}/view` });
  const MAT = 'MAT0000000000000000000000000000mat';
  const docs = new Map([['projects/ACT-2027-001', { name: 'Nhà xưởng A', docs: [ref(f.docx), ref(f.xlsx), ref(f.gdoc)] }], ['projects/ACT-2027-002', { name: 'Kho B', docs: [ref(f.zip), ref(f.rar), ref(f.gsheet), ref(f.trung)] }],
    ['tasks/t1', { projectId: 'ACT-2027-001', title: 'Thiết kế sprinkler', files: [ref(f.dwg), ref(f.dxf)] }], ['tasks/t2', { projectId: 'ACT-2027-001', title: 'Nghiệm thu', files: [ref(f.pdf), ref(f.jpg), ref(f.mp4), ref(f.dwg)] }],
    ['receipts/r1', { po: 'po1', files: [ref(f.hd)] }], ['fin_tx/f1', { amount: 303, chungTu: [ref(f.bl), ref(f.hd)] }], ['chats/c1/messages/m1', { text: 'gửi bản vẽ', attachments: [ref(f.dwg)] }],
    ['tasks/t3', { projectId: 'ACT-2027-002', title: 'Tệp đã mất', files: [{ id: MAT, name: 'mat.pdf', size: 1, url: `https://drive.google.com/file/d/${MAT}/view` }] }]]);
  return { T0, A, goc, p1, p2, tk, nt, tt, f, docs, MAT, K: D.moKho(join(T0, 'kho'), MK) }; }
const tc = docs => D.timThamChieu(docs);

await TEST('DRV-01', 'Kiểm kê + sao lưu lần đầu: 15 tệp nhiều định dạng (DWG, DXF, PDF, Word, Excel, ZIP, RAR, ảnh, video, hóa đơn, biên lai, Google Docs/Sheets), Firestore tham chiếu 8 tài liệu',
  'mọi tệp có nội dung được sao lưu + xác minh (SHA-256 + MD5); phân loại: mồ côi 1, mất 1 (chỉ đường dẫn), nhiều tham chiếu ≥ 2; 2 tệp cùng nội dung lưu 1 lần', async () => {
  const B = boiCanh(), r = await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs), kichThuocTrang: 3 }), d = r.tong.dem;
  const KK = JSON.parse(readFileSync(B.K.kiemKe)); let xm = 0; for (const x of Object.values(KK.tep)) if (x.sha256) { const v = D.xacMinhNoiDung(B.K, x.sha256, { md5: x.xuatDang ? null : x.md5Goc, size: x.xuatDang ? null : x.size }); ok(v.ok, x.ten + ' ' + v.loi); xm++; }
  const soNoiDung = readdirSync(join(B.K.D, 'noi-dung')).reduce((s, d2) => s + readdirSync(join(B.K.D, 'noi-dung', d2)).length, 0);
  ok(r.taiMoi === 15 && xm === 15, `tải ${r.taiMoi}, xác minh ${xm}`); ok(d.MO_COI === 1 && d.MAT === 1 && d.CHI_DUONG_DAN === 1 && d.NHIEU_THAM_CHIEU >= 2, JSON.stringify(d)); ok(soNoiDung === 14, 'nội dung lưu ' + soNoiDung + ' (mong 14: 2 tệp trùng nội dung)');
  const t = r.tong.ds.find(x => x.id === B.f.dwg); ok(t.congTrinh.includes('ACT-2027-001') && t.congViec.includes('t1') && t.duongDan === 'ACT-2027-001/04-THIET-KE/MB-sprinkler.dwg', JSON.stringify(t));
  rmSync(B.T0, { recursive: true, force: true }); return `15 tệp tải + xác minh, 14 nội dung (khử trùng), ${JSON.stringify(d)}`; });

await TEST('DRV-02', 'Gia tăng qua Changes API: không đổi → 0 tải; thêm 1; sửa 1 (giữ lịch sử bản cũ); đổi tên + di chuyển (không tải lại)', 'đúng số tải; đường dẫn cập nhật; bản cũ còn trong kho', async () => {
  const B = boiCanh(); await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs) }); const r0 = await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs) });
  ok(r0.che === 'thay-doi' && r0.taiMoi + r0.taiLai === 0, 'không đổi mà vẫn tải ' + JSON.stringify(r0));
  const moi = B.A.them('Bo-sung.pdf', B.nt, 'moi'); B.A.sua(B.f.pdf, '%PDF sua lan 2'); B.A.doiTen(B.f.jpg, 'Khao-sat-dot-1.jpg'); B.A.diChuyen(B.f.mp4, B.tt);
  const KK0 = JSON.parse(readFileSync(B.K.kiemKe)), cu = KK0.tep[B.f.pdf].sha256, r = await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs) }), KK = JSON.parse(readFileSync(B.K.kiemKe));
  ok(r.taiMoi === 1 && r.taiLai === 1, `mới ${r.taiMoi}, lại ${r.taiLai}`); ok(KK.tep[B.f.pdf].lichSu.some(h => h.sha256 === cu) && existsSync(B.K.duongDanNoiDung(cu)), 'mất bản cũ');
  ok(D.duongDanTep(KK, KK.tep[B.f.mp4]) === 'ACT-2027-002/10-THANH-TOAN/Thi-cong.mp4' && KK.tep[B.f.jpg].ten === 'Khao-sat-dot-1.jpg' && r.doiTen === 2, 'đổi tên/di chuyển ' + r.doiTen);
  ok(KK.tep[moi].sha256, 'tệp mới chưa sao lưu'); rmSync(B.T0, { recursive: true, force: true }); return `lần 2: 0 tải; lần 3: 1 mới, 1 tải lại (bản cũ giữ), 2 đổi tên/di chuyển không tải`; });

await TEST('DRV-03', 'Xóa ở nguồn (thùng rác + xóa hẳn): bản sao KHÔNG bị xóa, vẫn khôi phục được', 'XOA_O_NGUON / KHONG_QUYEN; nội dung còn, khôi phục đúng SHA', async () => {
  const B = boiCanh(); await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs) }); B.A.xoa(B.f.hd); B.A.xoaHan(B.f.bl);
  const r = await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs) }), KK = JSON.parse(readFileSync(B.K.kiemKe));
  ok(KK.tep[B.f.hd].xoaONguon && KK.tep[B.f.bl].khongTruyCap, JSON.stringify([KK.tep[B.f.hd].xoaONguon, KK.tep[B.f.bl].khongTruyCap])); ok(existsSync(B.K.duongDanNoiDung(KK.tep[B.f.bl].sha256)), 'bản sao bị xóa theo nguồn');
  const T = taoDriveGiaLap(), gocT = T.goc('KHOI-PHUC'), k = await D.khoiPhucDrive(T, B.K, { ids: [B.f.hd, B.f.bl], thuMucDich: gocT, bangAnhXa: join(B.T0, 'ax.json') });
  ok(k.daTai === 2 && sha(T.noiDung(k.anhXa.tep[B.f.bl].idMoi)) === KK.tep[B.f.bl].sha256, 'không khôi phục được'); rmSync(B.T0, { recursive: true, force: true });
  return `thùng rác → giữ bản sao (${r.xoaOnguon ?? r.xoaONguon} xóa ở nguồn); xóa hẳn → "không truy cập được", chưa kết luận đã xóa; khôi phục 2/2 đúng SHA`; });

await TEST('DRV-04', 'Mất quyền truy cập ≠ đã xóa; cấp lại quyền → bình thường', 'KHONG_QUYEN, bản sao giữ; cấp lại → hết cờ, không tải lại khi nội dung không đổi', async () => {
  const B = boiCanh(); await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs) }); B.A.thuHoiQuyen(B.f.dwg);
  const r1 = await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs) }); let KK = JSON.parse(readFileSync(B.K.kiemKe)); ok(KK.tep[B.f.dwg].khongTruyCap && !KK.tep[B.f.dwg].xoaONguon && r1.khongQuyen === 1, 'không phân biệt');
  B.A.capLaiQuyen(B.f.dwg); const r2 = await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs) }); KK = JSON.parse(readFileSync(B.K.kiemKe));
  ok(!KK.tep[B.f.dwg].khongTruyCap && r2.taiMoi + r2.taiLai === 0, 'sau cấp lại: ' + JSON.stringify(r2)); rmSync(B.T0, { recursive: true, force: true }); return 'mất quyền → KHONG_QUYEN (không xóa bản sao); cấp lại → bình thường, 0 tải'; });

await TEST('DRV-05', 'Mất mạng giữa tệp 40 MB (sau 2 khối 8 MiB), chạy lại', 'lần 1 dừng, mốc Changes KHÔNG tiến; lần 2 chỉ tải phần còn lại (≈ 24 MiB), đúng SHA', async () => {
  const B = boiCanh(), lon = B.A.them('Video-nghiem-thu.mp4', B.nt, { lon: 40 << 20, seed: 7 }, 'video/mp4'); let loi = null;
  try { await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs), ngatSauKhoi: 2 }); } catch (e) { loi = e.code; }
  ok(loi === 'NGAT_GIA_LAP' && !existsSync(B.K.moc), 'không dừng / mốc đã tiến'); const t0 = B.A.stats.byteTai, r = await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs) }), lan2 = B.A.stats.byteTai - t0;
  const KK = JSON.parse(readFileSync(B.K.kiemKe)), v = D.xacMinhNoiDung(B.K, KK.tep[lon].sha256, { md5: KK.tep[lon].md5Goc, size: 40 << 20 });
  ok(v.ok && lan2 < (40 << 20) - (15 << 20), `lần 2 tải ${lan2} byte`); rmSync(B.T0, { recursive: true, force: true }); return `lần 2 tải ${(lan2 / 2 ** 20).toFixed(1)} MiB (không tải lại 16 MiB đã có), MD5 + SHA-256 khớp`; });

await TEST('DRV-06', 'Lỗi mạng tạm thời (2 lần) → thử lại có giới hạn thành công; lỗi kéo dài → dừng an toàn, ghi nhật ký', 'thử lại ≤ 4 lần; nhật ký lỗi có', async () => {
  const B = boiCanh(); let n = 0; B.A.hooks.truocTai = () => { if (++n <= 2) throw Object.assign(Error('ECONNRESET giả lập'), { code: 'MANG' }); };
  const r = await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs) }); ok(r.taiMoi === 15 && r.nhatKyThuLai.length === 2, JSON.stringify(r.nhatKyThuLai));
  const C = boiCanh(); C.A.hooks.truocTai = () => { throw Object.assign(Error('mất mạng kéo dài'), { code: 'MANG' }); }; let e2 = null; try { await D.saoLuuDrive(C.A, C.K, { goc: C.goc, thamChieu: tc(C.docs) }); } catch (e) { e2 = e; }
  ok(e2 && e2.code === 'MANG_HET_LAN' && !existsSync(C.K.moc), 'không dừng an toàn'); rmSync(B.T0, { recursive: true, force: true }); rmSync(C.T0, { recursive: true, force: true }); return '2 lỗi tạm → thành công, 2 dòng nhật ký; lỗi kéo dài → dừng sau 4 lần, mốc giữ nguyên'; });

await TEST('DRV-07', 'Bản sao bị hỏng (đổi 1 byte) → phát hiện, lần sau tải lại; sai cụm mật khẩu → từ chối', 'xác minh FAIL hong; tải lại → xác minh lại OK; SAI_KHOA', async () => {
  const B = boiCanh(); await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs) }); const KK = JSON.parse(readFileSync(B.K.kiemKe)), s = KK.tep[B.f.pdf].sha256, p = B.K.duongDanNoiDung(s);
  const b = readFileSync(p); b[50] ^= 1; writeFileSync(p, b); const v = D.xacMinhNoiDung(B.K, s); ok(!v.ok && /hong/.test(v.loi), JSON.stringify(v));
  KK.tep[B.f.pdf].hong = true; for (const x of Object.values(KK.tep)) if (x.sha256 === s) x.hong = true; writeFileSync(B.K.kiemKe, JSON.stringify(KK)); require0(p);
  const r = await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs) }); ok(D.xacMinhNoiDung(B.K, s).ok && r.taiLai >= 1, 'không tải lại');
  let sai = null; try { D.moKho(join(B.T0, 'kho'), 'sai-cum-mat-khau-123'); } catch (e) { sai = e.code; } ok(sai === 'SAI_KHOA', 'không phát hiện sai khóa'); rmSync(B.T0, { recursive: true, force: true }); return 'hỏng → phát hiện (GCM) → tải lại → xác minh lại đạt; sai khóa → từ chối'; });
function require0(p) { try { rmSync(p); } catch {} }   // bản hỏng được loại khỏi kho (chuyển sang tải lại); bản tốt khác không bị chạm

await TEST('DRV-08', 'Khôi phục theo phạm vi: 1 tệp, 1 thư mục, 1 công trình, 1 công việc, 1 chứng từ, toàn bộ – vào thư mục khôi phục riêng', 'đúng số tệp (công trình 001 có 8 tệp: 3 trong thư mục gốc công trình + 2 thiết kế + 3 nghiệm thu); ánh xạ thư mục; tệp nhiều tham chiếu chỉ tải lên 1 lần; từ chối thư mục gốc đang dùng', async () => {
  const B = boiCanh(); await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs) }); const KK = JSON.parse(readFileSync(B.K.kiemKe)), dem = {};
  for (const [ten, chon] of [['tep', { tep: [B.f.dwg] }], ['thuMuc', { thuMuc: B.tk }], ['congTrinh', { congTrinh: 'ACT-2027-001' }], ['congViec', { congViec: 't2' }], ['chungTu', { chungTu: 'fin_tx/f1' }], ['tatCa', { tatCa: true }]]) dem[ten] = D.chonTep(KK, chon).length;
  ok(dem.tep === 1 && dem.thuMuc === 2 && dem.congTrinh === 8 && dem.congViec === 4 && dem.chungTu === 2 && dem.tatCa === 15, JSON.stringify(dem));
  let tc0 = null; try { await D.khoiPhucDrive(B.A, B.K, { ids: [B.f.dwg], thuMucDich: B.goc, bangAnhXa: join(B.T0, 'x.json') }); } catch (e) { tc0 = e.code; } ok(tc0 === 'GHI_DE', 'không từ chối ghi đè gốc');
  const T = taoDriveGiaLap(), g = T.goc('KHOI-PHUC'), k = await D.khoiPhucDrive(T, B.K, { ids: D.chonTep(KK, { tatCa: true }), thuMucDich: g, bangAnhXa: join(B.T0, 'ax.json') });
  ok(k.daTai === 15 && Object.keys(k.anhXa.thuMuc).length === 5, `tải ${k.daTai}, thư mục ${Object.keys(k.anhXa.thuMuc).length}`); rmSync(B.T0, { recursive: true, force: true });
  return `phạm vi ${JSON.stringify(dem)}; toàn bộ: 15 tệp (DWG dùng ở 3 nơi → 1 bản), 5 thư mục ánh xạ; từ chối gốc đang dùng`; });

await TEST('DRV-09', 'Khôi phục + KIỂM TRA ĐỘC LẬP: đúng tên, SHA-256, thư mục cha, RIÊNG TƯ (tệp gốc chia sẻ "anyone" không được mở lại), Google Docs → .docx/.xlsx', '0 lỗi; 0 quyền anyone; ghi rõ mất bình luận / lịch sử', async () => {
  const B = boiCanh(); await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs) }); const KK = JSON.parse(readFileSync(B.K.kiemKe)), T = taoDriveGiaLap(), g = T.goc('KHOI-PHUC');
  const k = await D.khoiPhucDrive(T, B.K, { ids: D.chonTep(KK, { tatCa: true }), thuMucDich: g, bangAnhXa: join(B.T0, 'ax.json') }), v = await D.kiemTraSauKhoiPhuc(T, B.K, k.anhXa);
  ok(v.dat === 15 && !v.loi.length, JSON.stringify(v.loi)); ok(T.F.get(k.anhXa.tep[B.f.hd].idMoi).permissions.every(p => p.type !== 'anyone'), 'lộ quyền'); ok(T.F.get(k.anhXa.tep[B.f.gdoc].idMoi).name === 'Bien-ban-hop.docx', 'Google Doc');
  rmSync(B.T0, { recursive: true, force: true }); return '15/15 đúng tên + SHA-256 + thư mục; hóa đơn từng chia sẻ "anyone" → khôi phục riêng tư; Google Doc → .docx (mất bình luận, lịch sử phiên bản, quyền)'; });

await TEST('DRV-10', 'Cập nhật liên kết Firestore theo ánh xạ oldFileId → newFileId trên CSDL phục hồi CÔ LẬP; từ chối production', 'không còn id cũ; quan hệ công trình / công việc / chứng từ / tin nhắn giữ nguyên; arcotek-giaoviec bị từ chối', async () => {
  const B = boiCanh(); await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs) }); const KK = JSON.parse(readFileSync(B.K.kiemKe)), T = taoDriveGiaLap(), g = T.goc('KHOI-PHUC');
  const k = await D.khoiPhucDrive(T, B.K, { ids: D.chonTep(KK, { tatCa: true }), thuMucDich: g, bangAnhXa: join(B.T0, 'ax.json') }), db = fakeDb('demo-khoi-phuc'); db.batRaw(); for (const [p, d] of B.docs) db.set(p, d);
  let cam = null; try { await D.capNhatLienKet(db, B.docs, k.anhXa, { duAn: 'arcotek-giaoviec', ghi: true }); } catch (e) { cam = e.code; } ok(cam === 'GHI_DE', 'không chặn production');
  const u = await D.capNhatLienKet(db, B.docs, k.anhXa, { duAn: 'demo-khoi-phuc', ghi: true }), sau = new Map([...B.docs.keys()].map(p => [p, db.get(p)]));
  const v = await D.kiemTraSauKhoiPhuc(T, B.K, k.anhXa, { docsSau: sau }), tc2 = D.timThamChieu(sau);
  ok(!u.conCu.length && !v.lienKetHong.length, JSON.stringify([u.conCu, v.lienKetHong])); ok(tc2.get(k.anhXa.tep[B.f.dwg].idMoi).length === 3 && sau.get('tasks/t2').projectId === 'ACT-2027-001', 'mất quan hệ');
  ok(tc2.has(B.MAT), 'tệp đã mất trước sự cố phải vẫn hiện là liên kết hỏng (không che)'); rmSync(B.T0, { recursive: true, force: true });
  return `${u.soDoc} tài liệu / ${u.soCho} chỗ đổi id; 0 id cũ còn lại; DWG vẫn 3 tham chiếu tới 1 tệp mới; tệp MẤT trước sự cố vẫn báo (không che); production bị từ chối`; });

await TEST('DRV-11', 'Khôi phục bị gián đoạn (sau 5 tệp) rồi chạy lại', 'không tải lên trùng; tổng 15 tệp mới', async () => {
  const B = boiCanh(); await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs) }); const KK = JSON.parse(readFileSync(B.K.kiemKe)), T = taoDriveGiaLap(), g = T.goc('KHOI-PHUC'), ax = join(B.T0, 'ax.json'), ids = D.chonTep(KK, { tatCa: true });
  const k1 = await D.khoiPhucDrive(T, B.K, { ids, thuMucDich: g, bangAnhXa: ax, ngatSauTep: 5 }), k2 = await D.khoiPhucDrive(T, B.K, { ids, thuMucDich: g, bangAnhXa: ax });
  const soTep = [...T.F.values()].filter(f => !f.mimeType.includes('folder')).length; ok(k1.daTai === 5 && k2.daTai === 10 && k2.boQua === 5 && soTep === 15, `${k1.daTai}+${k2.daTai}, bỏ qua ${k2.boQua}, tệp ở đích ${soTep}`);
  rmSync(B.T0, { recursive: true, force: true }); return 'lần 1: 5 tệp; lần 2: 10 tệp + bỏ qua 5 đã có; đích đúng 15 tệp (0 trùng)'; });

await TEST('DRV-12', 'Duyệt lại toàn bộ định kỳ (đối chiếu Changes API) + phân trang nhỏ (2 mục / trang)', 'kết quả như duyệt thường; không tải lại; mốc giữ', async () => {
  const B = boiCanh(); await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs), kichThuocTrang: 2 }); const m0 = readFileSync(B.K.moc, 'utf8');
  const r = await D.saoLuuDrive(B.A, B.K, { goc: B.goc, thamChieu: tc(B.docs), kiemTraToanBo: true, kichThuocTrang: 2 }); ok(r.che === 'duyet-lai-toan-bo' && r.taiMoi + r.taiLai === 0 && r.khongQuyen === 0, JSON.stringify(r));
  rmSync(B.T0, { recursive: true, force: true }); return 'duyệt lại 15 tệp, 0 tải, 0 bất thường'; });

const pass = R.filter(r => r[1] !== 'FAIL').length;
for (const [id, kq, ten, ky, ct, t] of R) console.log(`${kq.padEnd(14)} ${id} ${ten} | kỳ vọng: ${ky} | thực tế: ${ct} (${t} ms)`);
console.log(`TỔNG ${pass}/${R.length}`);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify({ bo: 'drive-tests', moiTruong: 'Drive giả lập (PASS MÔ PHỎNG) – Drive thật CHƯA KIỂM THỬ', ket_qua: R.map(([id, kq, ten, ky, ct, ms]) => ({ id, kq, ten, kyVong: ky, thucTe: ct, ms })) }, null, 1));
process.exit(pass === R.length ? 0 : 1);
