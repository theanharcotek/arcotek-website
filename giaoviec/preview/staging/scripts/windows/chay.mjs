// TRÌNH CHẠY CHO CÁC TỆP .BAT (GĐ 2.3.4.3): hiển thị tiếng Việt – giờ bắt đầu / kết thúc, thời gian chạy, nhịp "đang chạy", mã thoát có giải thích,
// số lượt đọc lần này, ngân sách còn lại hôm nay, số tài liệu, trạng thái xác minh – và ghi TOÀN BỘ ra nhật ký (đường dẫn có dấu / khoảng trắng được).
//   node chay.mjs "<Tên bước>" "<tệp nhật ký>" "<thư mục sao lưu>" <script.mjs> [tham số...]
// Không in / không ghi mật khẩu, khóa (các script không bao giờ in SAO_LUU_KHOA; dòng chứa "KHOA=" bị che nếu có).
import { spawn } from 'node:child_process'; import { appendFileSync, existsSync, readFileSync, mkdirSync } from 'node:fs'; import { join, dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const [ten, log0, dir0, script, ...rest0] = process.argv.slice(2), H = join(dirname(fileURLToPath(import.meta.url)), '..');
// GĐ 2.3.5: chuẩn hóa mọi đường dẫn theo thư mục ĐANG ĐỨNG của người gọi (BAT / Task Scheduler / thư mục khác) trước khi chạy tiến trình con
const log = resolve(log0), dir = resolve(dir0), DUONG_DAN = new Set(['--thu-muc', '--rules', '--indexes', '--so-ngan-sach', '--json', '--phe-duyet', '--kho', '--dich-du-phong', '--nguon', '--bang-anh-xa', '--xuat']);
const rest = rest0.map((v, i) => DUONG_DAN.has(rest0[i - 1]) && v && !v.startsWith('-') ? resolve(v) : v);
mkdirSync(dirname(log), { recursive: true });
const t0 = new Date(), gio = d => d.toLocaleString('vi-VN', { hour12: false }), ghi = s => { const c = s.replace(/(KHOA\w*=)\S+/gi, '$1***'); process.stdout.write(c); try { appendFileSync(log, c); } catch {} };
const docJ = f => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
ghi(`\n==================== ${ten} ====================\nBắt đầu: ${gio(t0)}\nNhật ký: ${log}\n`);
const MA = { 0: 'HOÀN TẤT', 1: 'THAM SỐ / CẤU HÌNH SAI', 2: 'TỪ CHỐI (không thao tác trên hệ thống thật)', 3: 'KHÔNG HỢP LỆ / BỊ CHẶN TRƯỚC KHI GHI (bản sao chưa xác minh, thiếu, sai khóa, đích không trống…)',
  4: 'GIÁN ĐOẠN (mất mạng / mất điện) – chạy lại để tiếp tục', 5: 'CÒN XUNG ĐỘT cần người có thẩm quyền phê duyệt', 6: 'CÓ CẢNH BÁO / SAI LỆCH – xem chi tiết phía trên',
  7: 'TẠM DỪNG (PAUSED) – hết ngân sách lần này, chạy lại để tiếp tục', 8: 'XÁC MINH BẢN SAO THẤT BẠI', 9: 'NGUY HIỂM – có điểm khôi phục THIẾU DỮ LIỆU hoặc bản sao lỗi',
  10: 'ĐÍCH ĐANG BỊ KHÓA bởi tiến trình khác', 11: 'TẠM DỪNG – ngân sách hôm nay không đủ cho thao tác tối thiểu (chờ ngày mới)', 12: 'VƯỢT NGÂN SÁCH (đo độc lập) – báo cho người quản trị' };
const c = spawn(process.execPath, [join(H, script), ...rest], { cwd: H, env: process.env });
let cuoi = Date.now(); const nhip = setInterval(() => { if (Date.now() - cuoi > 15000) { const s = Math.round((Date.now() - t0) / 1000); process.stdout.write(`… đang chạy ${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}\n`); cuoi = Date.now(); } }, 5000);
c.stdout.on('data', d => { cuoi = Date.now(); ghi(d.toString('utf8')); }); c.stderr.on('data', d => { cuoi = Date.now(); ghi(d.toString('utf8')); });
c.on('close', code => { clearInterval(nhip); const t1 = new Date(), s = Math.round((t1 - t0) / 1000), so = docJ(join(dir, 'so-luot-doc.json')), tt = docJ(join(dir, 'trang-thai.json')) || {};
  const lan = so && so.lan && so.lan.length ? so.lan[so.lan.length - 1] : null, ngay = so ? so.daDung : null, gh = +(process.env.NGAN_SACH_NGAY || 20000), xm = tt.xacMinhDiem;
  ghi(`\n---------- TÓM TẮT ----------\nBắt đầu:   ${gio(t0)}\nKết thúc:  ${gio(t1)}  (${Math.floor(s / 60)} phút ${s % 60} giây)\nMã thoát:  ${code} – ${MA[code] || 'LỖI KHÁC'}\n`);
  if (lan) ghi(`Lượt đọc lần này: ${lan.luot}${lan.doDocLap !== undefined ? ' (đo độc lập ' + lan.doDocLap + ')' : ''}\n`);
  if (ngay != null) ghi(`Đã dùng hôm nay (ngày hạn mức ${so.ngay}): ${ngay} / ${gh} lượt dành cho sao lưu – còn ${Math.max(0, gh - ngay)}\n`);
  if (tt.cauTruc && tt.cauTruc.soTaiLieu != null) ghi(`Kiểm kê gần nhất: ${tt.cauTruc.soTaiLieu} tài liệu, cha ảo ${tt.cauTruc.soChaKhongTonTai || 0}\n`);
  if (tt.chuKy && tt.chuKy.id) ghi(`Chu kỳ toàn bộ đang dở: ${tt.chuKy.id} – ${tt.chuKy.phanXong || 0}/${tt.chuKy.phanDuKien || '?'} phần (chạy 05-TIEP-TUC-SAO-LUU)\n`);
  if (xm) ghi(`Xác minh điểm khôi phục: ${xm.VERIFIED} ĐÃ XÁC MINH · ${xm.INCOMPLETE} THIẾU DỮ LIỆU · ${xm.UNVERIFIED} chưa xác minh. Bản tốt cuối: ${xm.totCuoi || 'KHÔNG CÓ'}${xm.treGio != null ? ' (cách ' + xm.treGio + ' giờ)' : ''}\n`);
  ghi(code === 0 ? 'KẾT LUẬN: ĐẠT\n' : code === 7 || code === 11 ? 'KẾT LUẬN: CHƯA XONG – AN TOÀN, chạy lại sau\n' : 'KẾT LUẬN: CẦN XỬ LÝ – đọc dòng mã thoát và nhật ký\n');
  process.exit(code ?? 1); });
