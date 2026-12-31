// LỆNH SAO LƯU / KIỂM TRA / KHÔI PHỤC NỘI DUNG GOOGLE DRIVE – GĐ 2.3.5 (gọi từ BAT 05, 07, 09 và Backup Manager).
//   node drive/drive-cli.mjs sao-luu   --kho "D:\ARCOTEK BACKUP" --nguon google|demo [--goc <folderId>] [--duyet-lai] [--tham-chieu docs.json]
//   node drive/drive-cli.mjs kiem-tra  --kho ...                      (xác minh SHA-256 mọi bản sao, 0 lệnh gọi Drive)
//   node drive/drive-cli.mjs bao-cao   --kho ... [--csv kiem-ke.csv]  (kiểm kê + phân loại: đang dùng / mồ côi / mất / không quyền / ...)
//   node drive/drive-cli.mjs khoi-phuc --kho ... --nguon google|demo --thu-muc-dich <folderId> (--tep id | --thu-muc id | --cong-trinh ma | --cong-viec id | --chung-tu id | --tat-ca) [--ghi]
// KHÓA: biến môi trường ARCOTEK_KHOA_DRIVE hoặc --tep-khoa <tệp NGOÀI thư mục kho> (từ chối nếu nằm trong kho). Không in khóa / token ra màn hình hay nhật ký.
// NGUỒN: google = Drive API thật qua tệp OAuth (DRIVE_OAUTH_FILE, ngoài repo) – CHƯA KIỂM THỬ trên tài khoản thật; demo = Drive GIẢ LẬP có sẵn tệp mẫu (diễn tập, không chạm Drive thật).
// Khôi phục mặc định CHẠY THỬ (chỉ liệt kê); --ghi mới tải lên, và luôn vào thư mục đích MỚI (không ghi đè thư mục gốc, không mở chia sẻ).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'; import { resolve, relative, isAbsolute, join } from 'node:path';
import * as D from './drive-lib.mjs';
const [, , lenh, ...rest] = process.argv, arg = k => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : null; }, co = k => rest.includes(k);
const thoat = (ma, m) => { console.error(m); process.exit(ma); };
if (!['sao-luu', 'kiem-tra', 'bao-cao', 'khoi-phuc'].includes(lenh)) thoat(1, 'Lệnh: sao-luu | kiem-tra | bao-cao | khoi-phuc (xem đầu tệp)');
const KHO = arg('--kho') ? resolve(arg('--kho')) : thoat(1, 'Thiếu --kho');
function layKhoa() { if (process.env.ARCOTEK_KHOA_DRIVE) return process.env.ARCOTEK_KHOA_DRIVE; const t = arg('--tep-khoa'); if (!t) thoat(2, 'Thiếu khóa: đặt ARCOTEK_KHOA_DRIVE hoặc --tep-khoa <tệp ngoài thư mục kho>');
  const p = resolve(t), r = relative(KHO, p); if (!r.startsWith('..') && !isAbsolute(r)) thoat(2, 'TỪ CHỐI: tệp khóa nằm TRONG thư mục kho sao lưu – phải để riêng (USB / két / trình quản lý mật khẩu)');
  return readFileSync(p, 'utf8').trim(); }
let K; try { K = D.moKho(KHO, layKhoa()); } catch (e) { thoat(e.code === 'SAI_KHOA' ? 3 : 2, 'Không mở được kho: ' + (e.code === 'SAI_KHOA' ? 'SAI KHÓA giải mã' : e.message)); }
async function nguon(cheDo) { const n = arg('--nguon') || 'demo';
  if (n === 'google') { const { taoDriveGoogle } = await import('./drive-google.mjs'); return taoDriveGoogle({ cheDo }); }
  if (n === 'demo') { const { taoDriveGiaLap } = await import('./drive-gia-lap.mjs'); const A = taoDriveGiaLap({ ten: 'demo' }), g = A.goc('ARCOTEK-DEMO'), ct = A.thuMuc('ACT-2027-001', g);
    A.them('Bản vẽ PCCC tầng 1.dwg', ct, 'AC1032 ' + 'x'.repeat(300000), 'image/vnd.dwg'); A.them('Hợp đồng.pdf', ct, '%PDF-1.7 hop dong demo', 'application/pdf'); A.themDoc('Du toan', ct, 'Hang muc,So luong\nDau phun,120', 'application/vnd.google-apps.spreadsheet');
    console.log('NGUỒN: Drive GIẢ LẬP (demo) – không chạm Google Drive thật'); return { A, goc: g }; }
  thoat(1, '--nguon google | demo'); }
const luuBaoCao = (ten, o) => { const d = join(KHO, 'DRIVE', 'bao-cao'); mkdirSync(d, { recursive: true }); const f = join(d, `${ten}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`); writeFileSync(f, JSON.stringify(o, null, 1)); return f; };
const thamChieu = () => arg('--tham-chieu') ? D.timThamChieu(new Map(Object.entries(JSON.parse(readFileSync(resolve(arg('--tham-chieu')), 'utf8'))))) : new Map();

if (lenh === 'sao-luu') { const src = await nguon('saoLuu'), A = src.A || src, goc = arg('--goc') || src.goc; if (!goc) thoat(1, 'Thiếu --goc (ID thư mục gốc hồ sơ trên Drive)');
  let r; try { r = await D.saoLuuDrive(A, K, { goc, thamChieu: thamChieu(), kiemTraToanBo: co('--duyet-lai') }); } catch (e) { const f = luuBaoCao('sao-luu-loi', { loi: e.message, code: e.code }); thoat(D.laLoiMang(e) ? 4 : 5, `GIÁN ĐOẠN (${e.code || 'lỗi'}): ${e.message} – chạy lại để TẢI TIẾP (khối đã tải được giữ). Báo cáo: ${f}`); }
  const f = luuBaoCao('sao-luu', r); console.log(`SAO LƯU DRIVE (${r.che}): mới ${r.taiMoi}, tải lại ${r.taiLai}, đổi tên/di chuyển ${r.doiTen}, xóa ở nguồn ${r.xoaONguon} (bản sao GIỮ), không quyền ${r.khongQuyen}, ${(r.byteTai / 2 ** 20).toFixed(1)} MiB, lỗi ${r.loi.length}. Báo cáo: ${f}`);
  process.exit(r.loi.length ? 6 : r.dungSom ? 7 : 0); }
if (lenh === 'kiem-tra') { const KK = JSON.parse(readFileSync(K.kiemKe, 'utf8')); let ok = 0; const loi = [];
  for (const [id, x] of Object.entries(KK.tep)) { if (!x.sha256) continue; const v = D.xacMinhNoiDung(K, x.sha256, { md5: x.xuatDang ? null : x.md5Goc }); if (v.ok) ok++; else loi.push({ id, ten: x.ten, loi: v.loi }); }
  const f = luuBaoCao('kiem-tra', { ok, loi }); console.log(`KIỂM TRA BẢN SAO DRIVE: ${ok} đạt, ${loi.length} lỗi${loi.length ? ' (vd ' + loi.slice(0, 3).map(x => x.ten + ': ' + x.loi).join('; ') + ')' : ''}. Báo cáo: ${f}`); process.exit(loi.length ? 9 : 0); }
if (lenh === 'bao-cao') { const KK = JSON.parse(readFileSync(K.kiemKe, 'utf8')), p = D.phanLoai(K, KK), f = luuBaoCao('kiem-ke', { dem: p.dem, ds: p.ds });
  if (arg('--csv')) { const c = ['fileId,ten,duongDan,mime,kichThuoc,sha256,trangThai,congTrinh,congViec,chungTu,saoLuuLuc'].concat(p.ds.map(x => [x.id, x.ten, x.duongDan, x.mime, x.size, x.sha256, x.trangThai, x.congTrinh, x.congViec, x.chungTu, x.saoLuuLuc].map(v => `"${String(Array.isArray(v) ? v.join(' | ') : v ?? '').replace(/"/g, '""')}"`).join(',')));
    writeFileSync(resolve(arg('--csv')), '\ufeff' + c.join('\r\n')); }
  console.log('KIỂM KÊ DRIVE: ' + Object.entries(p.dem).map(([k, v]) => `${D.TRANG_THAI[k] || k}: ${v}`).join(' · ') + `. Báo cáo: ${f}`); process.exit(0); }
if (lenh === 'khoi-phuc') { const KK = JSON.parse(readFileSync(K.kiemKe, 'utf8')), chon = { tep: arg('--tep') ? arg('--tep').split(',') : null, thuMuc: arg('--thu-muc'), congTrinh: arg('--cong-trinh'), congViec: arg('--cong-viec'), chungTu: arg('--chung-tu'), tatCa: co('--tat-ca') };
  if (!Object.values(chon).some(Boolean)) thoat(1, 'Chọn phạm vi: --tep | --thu-muc | --cong-trinh | --cong-viec | --chung-tu | --tat-ca');
  const ids = D.chonTep(KK, chon); console.log(`PHẠM VI: ${ids.length} tệp`);
  if (!co('--ghi')) { const f = luuBaoCao('khoi-phuc-chay-thu', { chon, ids, ten: ids.map(i => KK.tep[i] && KK.tep[i].ten) }); console.log(`CHẠY THỬ – chưa tải lên gì. Thêm --ghi để khôi phục vào thư mục đích MỚI. Danh sách: ${f}`); process.exit(0); }
  const dich = arg('--thu-muc-dich') || thoat(1, 'Thiếu --thu-muc-dich (thư mục MỚI trên Drive đích)'), src = await nguon('khoiPhuc'), B = src.A || src, bang = join(KHO, 'DRIVE', 'anh-xa-id.json');
  let r; try { r = await D.khoiPhucDrive(B, K, { ids, thuMucDich: dich, bangAnhXa: bang }); } catch (e) { thoat(e.code === 'GHI_DE' ? 3 : D.laLoiMang(e) ? 4 : 5, `${e.code === 'GHI_DE' ? 'TỪ CHỐI' : 'GIÁN ĐOẠN'}: ${e.message} – chạy lại sẽ BỎ QUA tệp đã khôi phục (bảng ánh xạ)`); }
  const v = await D.kiemTraSauKhoiPhuc(B, K, r.anhXa), f = luuBaoCao('khoi-phuc', { ...r, kiemTra: v });
  console.log(`KHÔI PHỤC DRIVE: ${Object.keys(r.anhXa.tep || {}).length} tệp có ánh xạ oldFileId → newFileId; kiểm tra độc lập: ${v.dat} đạt, ${v.loi.length} lỗi, ${v.lienKetHong.length} liên kết hỏng. Bảng ánh xạ: ${bang}. Báo cáo: ${f}`);
  process.exit(v.loi.length || v.lienKetHong.length ? 9 : 0); }
