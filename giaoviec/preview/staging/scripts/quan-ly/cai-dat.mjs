// TẠO TỆP CẤU HÌNH BACKUP MANAGER (GĐ 2.3.5 – BAT 02). Không ghi khóa / mật khẩu. node quan-ly/cai-dat.mjs --ra <tệp> --kho <dir> --du-phong <dir> --project <id>
import { writeFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'; import { dirname, resolve, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, ra = resolve(arg('--ra') || 'quan-ly.json');
if (existsSync(ra)) { console.log('Đã có ' + ra + ' – giữ nguyên.'); process.exit(0); }
const mau = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'cau-hinh-mau.json'), 'utf8')); delete mau._ghiChu;
const c = { ...mau, kho: resolve(arg('--kho') || mau.kho), duPhong: arg('--du-phong') ? [resolve(arg('--du-phong'))] : [], project: arg('--project') || mau.project };
if (c.project === 'arcotek-giaoviec') console.log('CẢNH BÁO: project PRODUCTION – chỉ sao lưu (đọc). Cần chủ doanh nghiệp duyệt trước khi bật lịch.');
mkdirSync(dirname(ra), { recursive: true }); mkdirSync(c.kho, { recursive: true }); writeFileSync(ra, JSON.stringify(c, null, 1)); console.log('Đã tạo cấu hình ' + ra);
