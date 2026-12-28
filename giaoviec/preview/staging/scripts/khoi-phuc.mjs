// KHÔI PHỤC từ bản sao lưu – GĐ 2.3.4.1 (nạp được chu kỳ toàn bộ có kế hoạch cố định; bản chia phần kiểu 2.3.4 bị từ chối). MẶC ĐỊNH CHẠY THỬ (không ghi). Chỉ Emulator hoặc project Staging (từ chối production).
//   node khoi-phuc.mjs --project <id> --thu-muc sao-luu --che-do A|B [--den <id bản>] [--phe-duyet phe-duyet.json] [--ghi] [--khac-project] [--tu-ban-dau]
//   --che-do A : khôi phục ĐÚNG THỜI ĐIỂM vào CSDL TRỐNG (tái tạo chính xác trạng thái tại mốc bản cuối chuỗi). CSDL không trống → từ chối.
//   --che-do B : khôi phục BỔ SUNG vào CSDL ĐANG CHẠY: không xóa gì, không ghi đè thay đổi sau sao lưu, không hồi sinh tài liệu đã xóa hợp lệ.
//   Thiếu căn cứ → danh sách XUNG ĐỘT có lý do (xung-dot-*.json), KHÔNG ghi. Lập tệp phê duyệt (chỉ rõ bản + updateTime cho từng đường dẫn) rồi chạy lại.
//   --tu-ban-dau: dựng chuỗi từ bản toàn bộ SỚM NHẤT (đối soát lịch sử, phát hiện xóa không có nhật ký xóa).
// Kiểm trước khi dùng: chuỗi liên tục (prev), đủ phần, SHA-256 từng tệp, dấu hoàn tất, giải mã (SAO_LUU_KHOA), số tài liệu từng phần.
// Sau khi ghi: ĐỐI SOÁT từng đường dẫn + nội dung (giữ kiểu Firestore). Mã thoát: 0 đạt · 2 từ chối production · 3 chuỗi / bản / CSDL đích không hợp lệ
//   · 4 gián đoạn · 5 còn xung đột chưa phê duyệt · 6 đối soát sai.
import { initializeApp, applicationDefault } from 'firebase-admin/app'; import { getFirestore, Timestamp, GeoPoint, FieldPath } from 'firebase-admin/firestore';
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
import { loadSet, restoreChain, restoreRun } from './sao-luu-lib.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const P = arg('--project'), DIR = arg('--thu-muc') || 'sao-luu', WRITE = process.argv.includes('--ghi'), MODE = (arg('--che-do') || '').toUpperCase();
if (!P) { console.error('Thiếu --project'); process.exit(1); }
if (!['A', 'B'].includes(MODE)) { console.error('Bắt buộc chọn --che-do A (CSDL trống, đúng thời điểm) hoặc B (bổ sung vào CSDL đang chạy)'); process.exit(1); }
if (P === 'arcotek-giaoviec' && !process.env.FIRESTORE_EMULATOR_HOST) { console.error('TỪ CHỐI: không khôi phục trực tiếp vào production bằng script này – khôi phục vào Staging, đối soát, rồi quyết định.'); process.exit(2); }
initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: P } : { projectId: P, credential: applicationDefault() }); const db = getFirestore();
const all = readdirSync(DIR).filter(f => !f.includes('.') && existsSync(join(DIR, f, 'manifest.json'))).map(f => ({ id: f, M: JSON.parse(readFileSync(join(DIR, f, 'manifest.json'), 'utf8')) }))
  .filter(x => x.M.complete === true && x.M.id === x.id && (x.M.project === P || process.argv.includes('--khac-project')));
let sets;
try { const ids = restoreChain(all, arg('--den'), { tuBanDau: process.argv.includes('--tu-ban-dau') });
  sets = ids.map(id => { const x = all.find(y => y.id === id), files = {}; for (const n of [...x.M.parts.map(p => p.name), ...Object.keys(x.M.sha256)]) { const f = join(DIR, id, n); if (existsSync(f)) files[n] = readFileSync(f); }
    return loadSet(x.M, files, process.env.SAO_LUU_KHOA || ''); }); }
catch (e) { console.error('KHÔNG DÙNG ĐƯỢC BẢN SAO LƯU: ' + e.message); process.exit(3); }
const approval = arg('--phe-duyet') ? JSON.parse(readFileSync(arg('--phe-duyet'), 'utf8')) : {};
const rep = await restoreRun(db, { sets, mode: MODE, approval, write: WRITE, T: { Timestamp, GeoPoint, FieldPath, ref: p => db.doc(p) } });
const stamp = new Date().toISOString().replace(/[:.]/g, '-'), base = `khoi-phuc-${P}-${MODE}-${stamp}`;
writeFileSync(base + '.json', JSON.stringify(rep, null, 1));
if (rep.xungDot && rep.xungDot.length) { writeFileSync(`xung-dot-${P}-${MODE}-${stamp}.json`, JSON.stringify(rep.xungDot, null, 1));
  writeFileSync(`xung-dot-${P}-${MODE}-${stamp}.csv`, 'duong_dan,ly_do,cac_phien_ban\n' + rep.xungDot.map(x => [x.path, x.lyDo, x.phienBan.map(v => v.ban + '@' + v.updateTime).join(' | ')].map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n') + '\n'); }
console.log(`Chế độ ${MODE} · chuỗi ${rep.chuoi.join(' → ')} · mốc ${rep.moc}`);
console.log('Kế hoạch: ' + JSON.stringify(rep.keHoach, (k, v) => Array.isArray(v) ? v.length : v));
if (rep.ghiChu && rep.ghiChu.length) console.log(`Ghi chú: ${rep.ghiChu.length} tài liệu bị xóa KHÔNG có nhật ký xóa (xem ${base}.json)`);
if (rep.loi) console.log(rep.loi);
if (rep.chayThu) console.log('CHẠY THỬ – không ghi. Thêm --ghi để ghi (chỉ Emulator / Staging).');
if (rep.daGhi !== undefined) console.log(`Đã ghi ${rep.daGhi} tài liệu · đối soát sau khôi phục: ${(rep.doiSoat || []).length} sai lệch`);
console.log(`Báo cáo: ${base}.json · mã thoát ${rep.exit}`);
process.exit(rep.exit);
