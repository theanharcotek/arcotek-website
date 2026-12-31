// TẠO TỆP XML LỊCH WINDOWS TASK SCHEDULER (GĐ 2.3.5) – CHỈ GHI TỆP, KHÔNG CÀI. BAT 11 cài (sau khi gõ DONG Y); BAT 15 gỡ.
//   node quan-ly/tao-lich.mjs --ra <thư mục> --bat <thư mục windows chứa BAT> [--nguoi-dung DOMAIN\ten]
// Mỗi tác vụ: StartWhenAvailable (máy tắt / ngủ đúng giờ → chạy khi mở lại), WakeToRun (đánh thức nếu đang ngủ), MultipleInstancesPolicy=IgnoreNew (không chạy chồng),
// ExecutionTimeLimit, chạy cả khi dùng pin, RestartOnFailure 3 lần / 15 phút, chỉ khi có mạng (trừ kiểm tra bật máy). Giờ là giờ MÁY (đặt múi giờ Việt Nam – SE Asia Standard Time).
// Thêm tác vụ "khi đăng nhập / khởi động" → dieu-phoi bat-may (chạy bù lịch bỏ lỡ sau mất điện / cập nhật Windows).
import { writeFileSync, mkdirSync } from 'node:fs'; import { join, resolve } from 'node:path';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
export const TAC_VU = [
  { ten: 'ARCOTEK 1 Sao luu hang ngay', viec: 'hang-ngay', trigger: { tuan: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], gio: '18:30' }, gioiHan: 'PT6H', mang: true },
  { ten: 'ARCOTEK 2 Sao luu toan bo thu Bay', viec: 'thu-bay', trigger: { tuan: ['Saturday'], gio: '18:30' }, gioiHan: 'PT12H', mang: true },
  { ten: 'ARCOTEK 3 Kiem ke Chu nhat', viec: 'chu-nhat', trigger: { tuan: ['Sunday'], gio: '18:30' }, gioiHan: 'PT12H', mang: true },
  { ten: 'ARCOTEK 4 Dien tap cuoi thang', viec: 'cuoi-thang', trigger: { cuoiThang: true, gio: '21:00' }, gioiHan: 'PT4H', mang: false },
  { ten: 'ARCOTEK 5 Chay bu khi bat may', viec: 'bat-may', trigger: { dangNhap: true, hangNgay: '07:50' }, gioiHan: 'PT12H', mang: false } ];
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function xml(t, { batDir, nguoiDung = null, ngayBatDau = '2027-01-01' }) {
  const tg = []; const gio = g => `${ngayBatDau}T${g}:00`;
  if (t.trigger.tuan) tg.push(`<CalendarTrigger><StartBoundary>${gio(t.trigger.gio)}</StartBoundary><Enabled>true</Enabled><ScheduleByWeek><DaysOfWeek>${t.trigger.tuan.map(d => `<${d} />`).join('')}</DaysOfWeek><WeeksInterval>1</WeeksInterval></ScheduleByWeek></CalendarTrigger>`);
  if (t.trigger.cuoiThang) tg.push(`<CalendarTrigger><StartBoundary>${gio(t.trigger.gio)}</StartBoundary><Enabled>true</Enabled><ScheduleByMonth><DaysOfMonth><Day>Last</Day></DaysOfMonth><Months>${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(m => `<${m} />`).join('')}</Months></ScheduleByMonth></CalendarTrigger>`);
  if (t.trigger.dangNhap) tg.push(`<LogonTrigger><Enabled>true</Enabled><Delay>PT5M</Delay>${nguoiDung ? `<UserId>${esc(nguoiDung)}</UserId>` : ''}</LogonTrigger>`, `<BootTrigger><Enabled>true</Enabled><Delay>PT10M</Delay></BootTrigger>`);
  if (t.trigger.hangNgay) tg.push(`<CalendarTrigger><StartBoundary>${gio(t.trigger.hangNgay)}</StartBoundary><Enabled>true</Enabled><ScheduleByDay><DaysInterval>1</DaysInterval></ScheduleByDay></CalendarTrigger>`);
  return `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.4" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo><Description>ARCOTEK Backup Manager – ${esc(t.viec)} (GĐ 2.3.5). Không ghi vào hệ thống đang chạy; chỉ sao lưu / xác minh / diễn tập ngoại tuyến.</Description></RegistrationInfo>
  <Triggers>${tg.join('')}</Triggers>
  <Principals><Principal id="Author">${nguoiDung ? `<UserId>${esc(nguoiDung)}</UserId>` : ''}<LogonType>InteractiveToken</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>
  <Settings><MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy><DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries><StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <StartWhenAvailable>true</StartWhenAvailable><RunOnlyIfNetworkAvailable>${t.mang}</RunOnlyIfNetworkAvailable><WakeToRun>true</WakeToRun><ExecutionTimeLimit>${t.gioiHan}</ExecutionTimeLimit>
    <RestartOnFailure><Interval>PT15M</Interval><Count>3</Count></RestartOnFailure><Enabled>true</Enabled><Hidden>false</Hidden><Priority>7</Priority></Settings>
  <Actions Context="Author"><Exec><Command>cmd.exe</Command><Arguments>/c set "KHONG_DUNG=1" &amp;&amp; "${esc(join(batDir, '_chay-viec.bat'))}" ${esc(t.viec)}</Arguments><WorkingDirectory>${esc(batDir)}</WorkingDirectory></Exec></Actions>
</Task>
`; }
if (process.argv[1] && process.argv[1].endsWith('tao-lich.mjs')) { const ra = resolve(arg('--ra') || 'lich-xml'), bat = resolve(arg('--bat') || '.'); mkdirSync(ra, { recursive: true });
  for (const t of TAC_VU) { const s = xml(t, { batDir: bat, nguoiDung: arg('--nguoi-dung') }); writeFileSync(join(ra, t.ten.replace(/\s+/g, '-') + '.xml'), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(s, 'utf16le')])); }
  writeFileSync(join(ra, 'danh-sach.txt'), TAC_VU.map(t => t.ten).join('\r\n') + '\r\n'); console.log(`Đã tạo ${TAC_VU.length} tệp XML lịch trong ${ra} (CHƯA cài – chạy 11-CAI-LICH-TU-DONG.bat để cài).`); }
