// Xuất + kiểm bằng chứng độ phủ của 1 project Emulator trong TIẾN TRÌNH RIÊNG (GĐ 2.3.4.2) – gọi từ nhom-lib.execGroup SAU KHI đã lưu kết quả chức năng.
//   node tools/lay-do-phu.mjs <host> <project> <rules-file> <thu-muc> <nhan>   → ghi <thu-muc>/do-phu.json
import { writeFileSync } from 'node:fs'; import { join } from 'node:path'; import { coverage } from './nhom-lib.mjs';
const [host, project, rules, dir, tag] = process.argv.slice(2);
const ev = await coverage(host, project, rules, dir, tag); writeFileSync(join(dir, 'do-phu.json'), JSON.stringify(ev, null, 1)); process.exit(ev.ok ? 0 : 1);
