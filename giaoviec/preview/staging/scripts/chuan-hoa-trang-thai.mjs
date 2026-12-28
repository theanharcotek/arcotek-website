// CHUẨN HÓA TRẠNG THÁI CÔNG TRÌNH (GĐ 2.3.4.1) – nguồn duy nhất: giaoviec/project-status.js. MẶC ĐỊNH CHẠY THỬ (chỉ báo cáo).
//   node chuan-hoa-trang-thai.mjs --project <id>                       → liệt kê công trình THIẾU trạng thái / mã LẠ + GỢI Ý mã chuẩn (không ghi)
//   node chuan-hoa-trang-thai.mjs --project <id> --ap-dung chon.json --ghi  → ghi theo tệp quyết định { "<id công trình>": "<mã chuẩn>" } do người có quyền lập
// KHÔNG tự đổi theo gợi ý; mỗi thay đổi ghi kèm _u (dấu thay đổi) và nhật ký trangThaiCu / chuanHoaBoi / chuanHoaLuc. Production cần --xac-nhan-production.
// Bắt buộc chạy (chạy thử = 0 công trình thiếu trạng thái) TRƯỚC khi bật chế độ tiết kiệm chỉ nghe công trình đang mở (STAGING-PLAN).
import { initializeApp, applicationDefault } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { readFileSync, writeFileSync } from 'node:fs'; import { userInfo } from 'node:os';
// project-status.js: trong kho mã ở giaoviec/; trong gói bàn giao đặt cạnh script
const PS = await (async () => { for (const c of ['../../../project-status.js', './project-status.js', '../project-status.js']) { try { return await import(new URL(c, import.meta.url)); } catch {} } throw Error('Không thấy project-status.js'); })();
const { PROJECT_STATUS_CODES, isProjectStatus, LEGACY_STATUS_HINT } = PS;
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, P = arg('--project');
if (!P) { console.error('Thiếu --project'); process.exit(1); }
if (!process.env.FIRESTORE_EMULATOR_HOST && !P.startsWith('demo-') && process.argv.includes('--ghi') && !process.argv.includes('--xac-nhan-production')) { console.error('TỪ CHỐI: ghi vào project thật cần --xac-nhan-production'); process.exit(2); }
initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: P } : { projectId: P, credential: applicationDefault() }); const db = getFirestore();
const sn = await db.collection('projects').get(), bad = [];
for (const d of sn.docs) { const s = d.data().status; if (!isProjectStatus(s)) bad.push({ id: d.id, ten: d.data().name || '', trangThai: s ?? null, goiY: LEGACY_STATUS_HINT[s] || null }); }
const rep = { project: P, tong: sn.size, hopLe: sn.size - bad.length, canXuLy: bad, maChuan: PROJECT_STATUS_CODES, luotDoc: Math.max(1, sn.size) };
writeFileSync(`chuan-hoa-trang-thai-${P}.json`, JSON.stringify(rep, null, 1));
console.log(`${sn.size} công trình · ${bad.length} cần xử lý (thiếu trạng thái hoặc mã lạ) · báo cáo chuan-hoa-trang-thai-${P}.json`);
for (const b of bad) console.log(`  ${b.id} "${b.ten}": ${b.trangThai === null ? '(THIẾU)' : b.trangThai}${b.goiY ? ' → gợi ý ' + b.goiY : ''}`);
if (!arg('--ap-dung')) { console.log('CHẠY THỬ – không ghi. Lập tệp quyết định rồi chạy với --ap-dung <tệp> --ghi.'); process.exit(bad.length ? 3 : 0); }
const chon = JSON.parse(readFileSync(arg('--ap-dung'), 'utf8')), loi = Object.entries(chon).filter(([, v]) => !isProjectStatus(v)); if (loi.length) { console.error('Mã không thuộc danh mục: ' + loi.map(x => x.join('→')).join(', ')); process.exit(1); }
if (!process.argv.includes('--ghi')) { console.log(`CHẠY THỬ: sẽ đổi ${Object.keys(chon).length} công trình. Thêm --ghi.`); process.exit(0); }
const b = db.batch(); for (const [id, v] of Object.entries(chon)) { const cur = bad.find(x => x.id === id); if (!cur) { console.warn('Bỏ qua ' + id + ' (đã hợp lệ / không có)'); continue; }
  b.update(db.doc('projects/' + id), { status: v, trangThaiCu: cur.trangThai, chuanHoaBoi: 'quan-tri:' + userInfo().username, chuanHoaLuc: FieldValue.serverTimestamp(), _u: FieldValue.serverTimestamp() }); }
await b.commit(); console.log('Đã chuẩn hóa ' + Object.keys(chon).length + ' công trình.');
