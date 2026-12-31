// KHÔI PHỤC THỬ NGOẠI TUYẾN (GĐ 2.3.4.2 – mục XIII): dựng lại trạng thái tại mốc của các điểm khôi phục TỪ CHÍNH CÁC TỆP sao lưu trên máy,
// trong bộ nhớ – KHÔNG ghi vào Firestore, 0 lượt đọc. Kiểm: chuỗi prev, đủ phần, SHA-256, giải mã (SAO_LUU_KHOA), số tài liệu, đối soát nghiệp vụ nội tại (B-01…B-08).
//   node khoi-phuc-thu.mjs --project <id> [--thu-muc sao-luu] [--tat-ca]      (mặc định: điểm mới nhất + chu kỳ toàn bộ mới nhất)
// Ghi <thu-muc>/dien-tap-gan-nhat.json (bao-cao-sao-luu.mjs đọc để nhắc hạn). Khôi phục THẬT vào Emulator / Staging: khoi-phuc.mjs.
// Mã thoát: 0 đạt · 3 không dựng được chuỗi / tệp hỏng / sai khóa · 6 đối soát nghiệp vụ có sai lệch · 9 THIẾU DỮ LIỆU so với kiểm kê cây độc lập (GĐ 2.3.4.3).
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs'; import { join, resolve } from 'node:path';
import { restoreChain, loadSet, buildState, napKiemKe, xacMinhDiem } from './sao-luu-lib.mjs'; import { dirStore } from './kho-tep.mjs'; import { kiemNoiTai } from './doi-soat-lib.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const P = arg('--project'), DIR = resolve(arg('--thu-muc') || 'sao-luu'), KEY = process.env.SAO_LUU_KHOA || '';
if (!P || !existsSync(DIR)) { console.error('Cần --project và thư mục sao lưu'); process.exit(1); }
const L = readdirSync(DIR).filter(f => !f.includes('.') && !f.startsWith('_') && existsSync(join(DIR, f, 'manifest.json'))).map(f => { try { return { id: f, M: JSON.parse(readFileSync(join(DIR, f, 'manifest.json'), 'utf8')) }; } catch { return null; } })
  .filter(x => x && x.M.project === P && x.M.complete === true && x.M.id === x.id);
if (!L.length) { console.error('Không có bản sao lưu hoàn tất nào.'); process.exit(3); }
const byEnd = [...L].sort((a, b) => (b.M.endedAt || 0) - (a.M.endedAt || 0)), nen = byEnd.find(x => x.M.kind === 'full');
const diem = process.argv.includes('--tat-ca') ? L.map(x => x.id) : [...new Set([byEnd[0].id, nen && nen.id].filter(Boolean))];
const QD = join(DIR, 'quet-cau-truc'), KK = existsSync(join(QD, 'chung-nhan-cau-truc.json')) ? napKiemKe(dirStore(QD)) : null;   // GĐ 2.3.4.3: kiểm theo đường dẫn (cha ảo)
const kq = []; let exit = 0;
for (const id of diem) { const t = Date.now();
  try { const ch = restoreChain(L, id), sets = ch.map(x => loadSet(L.find(y => y.id === x).M, dirStore(join(DIR, x)).files(), KEY)), B = buildState(sets);
    const S = new Map(); let xd = 0; for (const [p, v] of B.state) { if (v.st === 'co') S.set(p, v.v.d); else if (v.st === '?') xd++; }
    const sl = kiemNoiTai(S), xm = xacMinhDiem(ch.map(x => L.find(y => y.id === x).M), KK, B);
    kq.push({ id, chuoi: ch.length, taiLieu: S.size, xungDot: xd, saiLech: sl.length, viDu: sl.slice(0, 5), xacMinh: xm.trangThai, xacMinhLyDo: xm.lyDo, theoDuongDan: xm.theoDuongDan || null, ms: Date.now() - t, dat: !sl.length && xm.trangThai !== 'INCOMPLETE' });
    if (sl.length) exit = Math.max(exit, 6); if (xm.trangThai === 'INCOMPLETE') exit = Math.max(exit, 9); }
  catch (e) { kq.push({ id, dat: false, loi: e.message, ms: Date.now() - t }); exit = 3; } }
const out = { luc: new Date().toISOString(), project: P, cach: 'ngoại tuyến trong bộ nhớ (0 lượt đọc Firestore, không ghi)', exit, saiLech: kq.reduce((s, x) => s + (x.saiLech || 0), 0), diem: kq };
writeFileSync(join(DIR, 'dien-tap-gan-nhat.json'), JSON.stringify(out, null, 1));
for (const x of kq) console.log(x.dat ? `ĐẠT  ${x.id}: chuỗi ${x.chuoi} bản, ${x.taiLieu} tài liệu tại mốc, ${x.xungDot} tài liệu đổi trong lúc sao lưu (ghi nhận), đối soát nghiệp vụ 0 sai lệch; xác minh theo đường dẫn: ${x.xacMinh}${x.xacMinh === 'VERIFIED' ? '' : ' – ' + x.xacMinhLyDo} (${x.ms} ms)`
  : `KHÔNG ĐẠT  ${x.id}: ${x.loi || (x.xacMinh === 'INCOMPLETE' ? 'THIẾU DỮ LIỆU so với kiểm kê độc lập – ' + x.xacMinhLyDo : x.saiLech + ' sai lệch nghiệp vụ, vd ' + JSON.stringify(x.viDu[0]))}`);
console.log(exit ? `KHÔI PHỤC THỬ KHÔNG ĐẠT (mã ${exit}).` : `KHÔI PHỤC THỬ ĐẠT ${kq.length} điểm. Kết quả: ${join(DIR, 'dien-tap-gan-nhat.json')}`);
process.exit(exit);
