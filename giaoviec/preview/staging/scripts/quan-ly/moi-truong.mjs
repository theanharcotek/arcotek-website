// KIỂM TRA MÔI TRƯỜNG MÁY SAO LƯU (GĐ 2.3.5 – BAT 01). Chỉ đọc, không cài gì. node quan-ly/moi-truong.mjs [--cau-hinh f]
import { existsSync, statfsSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { lookup } from 'node:dns/promises'; import { join } from 'node:path';
import { docCauHinh, H } from './dieu-phoi.mjs'; import { kiemTraDuPhong, tomTatDuPhong } from './du-phong.mjs';
const R = [], dong = (ok, ten, ct) => R.push([ok, ten, ct]), i = process.argv.indexOf('--cau-hinh');
const v = +process.versions.node.split('.')[0]; dong(v >= 18 ? 'DAT' : 'LOI', 'Node.js', process.versions.node + (v >= 18 ? '' : ' – cần ≥ 18 (khuyên 22 LTS)'));
dong(existsSync(join(H, 'node_modules', 'firebase-admin')) ? 'DAT' : 'LOI', 'Thư viện (node_modules)', existsSync(join(H, 'node_modules', 'firebase-admin')) ? 'có firebase-admin' : 'chưa có – chạy 02-CAI-DAT-BACKUP-MANAGER (npm ci)');
const tz = -new Date().getTimezoneOffset() / 60; dong(tz === 7 ? 'DAT' : 'CANH_BAO', 'Múi giờ máy', `UTC${tz >= 0 ? '+' : ''}${tz}${tz === 7 ? ' (Việt Nam)' : ' – lịch đặt theo giờ máy; nên chọn (UTC+07:00) Bangkok, Hanoi, Jakarta'}`);
let c = null; try { c = docCauHinh(i > 0 ? process.argv[i + 1] : null); dong('DAT', 'Tệp cấu hình', c._tep); } catch (e) { dong('LOI', 'Tệp cấu hình', e.message); }
if (c) {
  dong(/^(arcotek-giaoviec)$/.test(c.project) ? 'CANH_BAO' : 'DAT', 'Project', c.project + (c.project === 'arcotek-giaoviec' ? ' – PRODUCTION: chỉ được sao lưu (đọc) khi chủ doanh nghiệp đã duyệt' : ''));
  if (!existsSync(c.kho)) dong('LOI', 'Thư mục kho', c.kho + ' – không thấy (ổ ngoài chưa cắm?)');
  else { try { const s = statfsSync(c.kho), con = s.bavail * s.bsize / 2 ** 30, pct = Math.round(s.bavail / s.blocks * 100); dong(con >= c.minGB && pct >= c.minPct ? 'DAT' : 'LOI', 'Dung lượng ổ kho', `${con.toFixed(1)} GiB trống (${pct}%) – tối thiểu ${c.minGB} GiB và ${c.minPct}%`); } catch { dong('CANH_BAO', 'Dung lượng ổ kho', 'không đo được'); }
    if (/OneDrive|Dropbox|Google Drive/i.test(c.kho)) dong('CANH_BAO', 'Vị trí kho', 'kho chính đang nằm trong thư mục ĐỒNG BỘ – nên để ở ổ riêng; thư mục đồng bộ chỉ dùng làm BẢN DỰ PHÒNG'); }
  dong(process.env.SAO_LUU_KHOA ? 'DAT' : 'CANH_BAO', 'Khóa giải mã', process.env.SAO_LUU_KHOA ? 'đã nạp cho phiên này (không hiển thị)' : 'chưa nạp – BAT tự nạp từ tệp DPAPI; nếu chưa có, chạy 02 để tạo');
  if (!c.duPhong.length) dong('LOI', 'Bản dự phòng độc lập', 'CHƯA cấu hình – cần ít nhất 1 (ổ ngoài hoặc thư mục SharePoint/OneDrive đồng bộ) để khôi phục được khi máy này hỏng');
  for (const d of c.duPhong) { const x = kiemTraDuPhong(d); dong(x.loi === 'THIEU_DICH' ? 'LOI' : x.ok || x.thieuManifest ? 'DAT' : 'LOI', 'Dự phòng ' + d, tomTatDuPhong(x)); }
  if (c.drive && c.drive.goc) dong(process.env.DRIVE_OAUTH_FILE || c.drive.nguon === 'demo' ? 'DAT' : 'CANH_BAO', 'Google Drive', c.drive.nguon === 'demo' ? 'GIẢ LẬP (demo)' : process.env.DRIVE_OAUTH_FILE ? 'có tệp OAuth (ngoài repo)' : 'chưa đặt DRIVE_OAUTH_FILE');
  else dong('CANH_BAO', 'Google Drive', 'chưa cấu hình drive.goc – nội dung tệp CHƯA được sao lưu');
}
if (!process.env.FIRESTORE_EMULATOR_HOST) { try { await lookup('firestore.googleapis.com'); dong('DAT', 'Mạng', 'phân giải được firestore.googleapis.com'); } catch { dong('LOI', 'Mạng', 'không có mạng / DNS'); } } else dong('DAT', 'Mạng', 'đang dùng Emulator ' + process.env.FIRESTORE_EMULATOR_HOST);
if (process.platform === 'win32') { try { const o = execFileSync('schtasks', ['/query', '/fo', 'csv', '/nh'], { encoding: 'utf8' }); const n = (o.match(/ARCOTEK-\d-/g) || []).length; dong(n >= 5 ? 'DAT' : 'CANH_BAO', 'Lịch tự động', n ? `${n} tác vụ ARCOTEK` : 'chưa cài – chạy 11-CAI-LICH-TU-DONG'); } catch { dong('CANH_BAO', 'Lịch tự động', 'không đọc được Task Scheduler'); }
  if (c && existsSync(c.kho)) { try { const o = execFileSync('icacls', [c.kho], { encoding: 'utf8' }); dong(/Everyone|\\Users:|Authenticated Users/i.test(o) ? 'CANH_BAO' : 'DAT', 'Quyền thư mục kho', /Everyone|\\Users:|Authenticated Users/i.test(o) ? 'nhóm Users/Everyone còn quyền – chạy 02 để khóa quyền' : 'chỉ tài khoản được phép'); } catch {} } }
else dong('CANH_BAO', 'Hệ điều hành', process.platform + ' – lịch Windows / quyền NTFS chỉ kiểm được trên Windows');
for (const [ok, ten, ct] of R) console.log(`${ok === 'DAT' ? '[ĐẠT]     ' : ok === 'LOI' ? '[LỖI]     ' : '[CẢNH BÁO]'} ${ten}: ${ct}`);
const loi = R.filter(r => r[0] === 'LOI').length; console.log(loi ? `\nCÓ ${loi} LỖI – sửa trước khi bật lịch tự động.` : '\nMÔI TRƯỜNG ĐẠT (xem các cảnh báo nếu có).'); process.exit(loi ? 1 : 0);
