// GĐ 2.3.5.4 – VÁ CHUỖI: dựng bản toàn bộ DẪN XUẤT từ chuỗi bản sao CỤC BỘ (toàn bộ + gia tăng) mà KHÔNG đọc Firestore.
// Tệp này KHÔNG nạp firebase-admin – về cấu trúc không thể đọc / ghi CSDL. Kết quả ghi thành thư mục bản sao mới (vc-…) cạnh các bản cũ; bản cũ GIỮ NGUYÊN.
//   node va-chuoi.mjs --thu-muc sao-luu [--den <id bản cuối>] [--kiem-thu]      (SAO_LUU_KHOA trong biến môi trường nếu bản sao đã mã hóa)
// Mã thoát: 0 đạt · 3 chuỗi không hợp lệ · 4 có tài liệu trạng thái chưa rõ tại mốc (không gộp) · 6 tự đối chiếu sai.
import { readFileSync, readdirSync, existsSync, writeFileSync, mkdirSync } from 'node:fs'; import { join, resolve } from 'node:path';
import { restoreChain, loadSet, gopChuoi } from './sao-luu-lib.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const DIR = resolve(arg('--thu-muc') || 'sao-luu'), KEY = process.env.SAO_LUU_KHOA || '';
const all = readdirSync(DIR).filter(f => !f.includes('.') && existsSync(join(DIR, f, 'manifest.json'))).map(f => ({ id: f, M: JSON.parse(readFileSync(join(DIR, f, 'manifest.json'), 'utf8')) })).filter(x => x.M.complete === true && x.M.id === x.id);
let sets;
try { const ids = restoreChain(all, arg('--den')); sets = ids.map(id => { const x = all.find(y => y.id === id), files = {}; for (const n of [...x.M.parts.map(p => p.name), ...Object.keys(x.M.sha256)]) { const f = join(DIR, id, n); if (existsSync(f)) files[n] = readFileSync(f); } return loadSet(x.M, files, KEY); }); }
catch (e) { console.error('CHUỖI KHÔNG HỢP LỆ: ' + e.message); process.exit(3); }
if (sets.length < 2) { console.log(`Chuỗi tới ${sets[sets.length - 1].id} chỉ có 1 bản (${sets[0].M.vaChuoi ? 'đã là bản vá chuỗi' : 'toàn bộ'}) – không cần gộp.`); process.exit(0); }
let r; try { r = gopChuoi(sets, { key: KEY, commit: process.env.GIT_COMMIT || null }); }
catch (e) { console.error(e.message); process.exit(/khong-gop-duoc/.test(e.message) ? 4 : 6); }
const out = join(DIR, r.M.id); if (existsSync(out)) { console.error('Đã có thư mục ' + out + ' – không ghi đè'); process.exit(3); }
if (!process.argv.includes('--kiem-thu')) { mkdirSync(out); for (const [n, b] of Object.entries(r.files)) writeFileSync(join(out, n), b); writeFileSync(join(out, 'manifest.json'), JSON.stringify(r.M, null, 1)); }
console.log(`VÁ CHUỖI ${process.argv.includes('--kiem-thu') ? '(kiểm thử, không ghi) ' : ''}${r.M.id}: ${sets.length} bản (${r.M.vaChuoi.tu} → ${r.M.vaChuoi.den}) → 1 bản toàn bộ dẫn xuất, ${r.M.docs} tài liệu tại mốc ${JSON.stringify(r.M.markStart)} · 0 lượt đọc Firestore · tự đối chiếu ${r.M.vaChuoi.xacMinh.kiem}/${r.M.vaChuoi.xacMinh.kiem} đạt`);
console.log('Bản cũ giữ nguyên (xóa theo chính sách lưu giữ sau khi bản vá chuỗi được kiểm kê cây xác minh – không tự xóa).');
