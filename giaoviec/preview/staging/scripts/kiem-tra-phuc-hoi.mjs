// KIỂM TRA KHẢ NĂNG PHỤC HỒI (GĐ 2.3.4.3 – 12-KIEM-TRA-KHA-NANG-PHUC-HOI.bat). 0 lượt đọc Firestore, không ghi gì ngoài tệp kết quả.
// RPO tính theo điểm khôi phục ĐÃ XÁC MINH (phiên bản 3 – theo đường dẫn, gồm cha ảo) gần nhất – KHÔNG theo lần chạy sao lưu gần nhất.
// Kiểm: máy có chạy đúng lịch (gia tăng ≤ 26 giờ), chuỗi khôi phục, kiểm kê còn hạn, khôi phục thử ≤ 31 ngày và đạt, ước tính RTO, ổ đĩa, sổ ngân sách.
//   node kiem-tra-phuc-hoi.mjs --project <id> --thu-muc <thư mục>     Mã thoát: 0 đạt mục tiêu · 6 có cảnh báo · 9 NGUY HIỂM (không có điểm đã xác minh / điểm thiếu dữ liệu / khôi phục thử lỗi)
import { readFileSync, readdirSync, existsSync, statfsSync, writeFileSync } from 'node:fs'; import { join, resolve } from 'node:path';
import { restoreChain, ns, nsIso } from './sao-luu-lib.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const P = arg('--project'), DIR = resolve(arg('--thu-muc') || 'sao-luu'), NOW = Date.now(), J = f => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
if (!P || !existsSync(DIR)) { console.error('Cần --project và thư mục sao lưu'); process.exit(1); }
const ban = readdirSync(DIR).filter(f => !f.includes('.') && !f.startsWith('_') && existsSync(join(DIR, f, 'manifest.json'))).map(f => ({ id: f, M: J(join(DIR, f, 'manifest.json')), v: J(join(DIR, f, 'xac-minh-pham-vi.json')) }))
  .filter(x => x.M && x.M.project === P && x.M.complete === true && x.M.id === x.id);
const muc = [], them = (m, nd) => muc.push({ muc: m, nd }), gioTu = ms => ((NOW - ms) / 3600e3).toFixed(1);
const tt = J(join(DIR, 'trang-thai.json')) || {}, dt = J(join(DIR, 'dien-tap-gan-nhat.json')), so = J(join(DIR, 'so-luot-doc.json')) || {};
const tot = ban.filter(x => x.v && x.v.phienBan === 3 && x.v.trangThai === 'VERIFIED').sort((a, b) => ns(b.M.markStart) > ns(a.M.markStart) ? 1 : -1)[0];
const rpo = tot ? (NOW - Number(ns(tot.M.markStart) / 1000000n)) / 3600e3 : null;
console.log(`KIỂM TRA KHẢ NĂNG PHỤC HỒI – ${P} – ${new Date(NOW).toLocaleString('vi-VN')}`);
if (!tot) them('NGUY HIỂM', 'KHÔNG có điểm khôi phục nào ĐÃ XÁC MINH theo đường dẫn – nếu mất dữ liệu bây giờ, chưa có bản nào được chứng minh đầy đủ.');
else { console.log(`• Điểm phục hồi đã xác minh gần nhất: ${tot.id} (mốc ${nsIso(ns(tot.M.markStart))}) → RPO hiện tại ${rpo.toFixed(1)} giờ (mục tiêu ≤ 24 giờ: ${rpo <= 24 ? 'ĐẠT' : 'CHƯA ĐẠT'}).`);
  if (rpo > 24) them(rpo > 8 * 24 ? 'NGUY HIỂM' : 'CẢNH BÁO', `Quá 24 giờ chưa có điểm phục hồi ĐÃ XÁC MINH (hiện ${rpo.toFixed(0)} giờ).`); }
for (const x of ban.filter(x => x.v && x.v.trangThai === 'INCOMPLETE')) them('NGUY HIỂM', `Điểm ${x.id} THIẾU DỮ LIỆU so với kiểm kê – không dùng để khôi phục.`);
const cu = ban.filter(x => x.v && x.v.phienBan !== 3); if (cu.length) them('CẢNH BÁO', `${cu.length} điểm chỉ có xác minh kiểu cũ – cần chạy 09-QUET-CAU-TRUC (không tự xóa bản cũ).`);
const inc = ban.filter(x => x.M.kind === 'incr').sort((a, b) => b.M.startedAt - a.M.startedAt)[0], ful = ban.filter(x => x.M.kind === 'full').sort((a, b) => (b.M.endedAt || 0) - (a.M.endedAt || 0))[0];
console.log(`• Gia tăng gần nhất: ${inc ? inc.id + ' (' + gioTu(inc.M.startedAt) + ' giờ trước)' : 'chưa có'} · Toàn bộ gần nhất: ${ful ? ful.id + ' (' + gioTu(ful.M.endedAt) + ' giờ trước)' : 'chưa có'}.`);
if (!inc || NOW - inc.M.startedAt > 26 * 3600e3) them('CẢNH BÁO', 'Máy sao lưu có thể KHÔNG chạy đúng lịch: quá 26 giờ không có bản gia tăng mới (máy tắt / ngủ / tác vụ lỗi).');
if (!ful || NOW - (ful.M.endedAt || 0) > 8 * 864e5) them('CẢNH BÁO', 'Quá 8 ngày chưa có chu kỳ toàn bộ hoàn tất.');
if (tt.chuKy && tt.chuKy.id) console.log(`• Chu kỳ toàn bộ đang dở: ${tt.chuKy.id} (${tt.chuKy.phanXong || 0}/${tt.chuKy.phanDuKien || '?'} phần) – sẽ tiếp tục ở lần chạy sau.`);
if (ban.length) { try { const ch = restoreChain(ban); console.log(`• Chuỗi khôi phục điểm mới nhất: ${ch.length} bản, liên tục.`); } catch (e) { them('NGUY HIỂM', 'Chuỗi khôi phục GÃY: ' + e.message.slice(0, 160)); } }
if (!dt) them('CẢNH BÁO', 'Chưa có lần khôi phục thử nào (06-KHOI-PHUC-THU).');
else { console.log(`• Khôi phục thử gần nhất: ${dt.luc} – ${dt.exit === 0 ? 'ĐẠT' : 'KHÔNG ĐẠT (mã ' + dt.exit + ')'}.`); if (dt.exit !== 0) them('NGUY HIỂM', 'Khôi phục thử gần nhất KHÔNG đạt.'); if (NOW - Date.parse(dt.luc) > 31 * 864e5) them('CẢNH BÁO', 'Quá 31 ngày chưa khôi phục thử.'); }
// RTO ƯỚC TÍNH (không phải số đo): ghi lô 400 tài liệu ≈ 0,5–1 giây (Firestore) + đọc kiểm đích ≈ 2 lượt / tài liệu; + 1 giờ thao tác người (chọn điểm, xác nhận, đối soát nghiệp vụ)
const nDoc = ful ? ful.M.docTaiMoc || ful.M.docs || 0 : 0, rtoGio = 1 + (nDoc / 400) * 1 / 3600 + (nDoc * 2 / 400) * 0.5 / 3600;
console.log(`• RTO ƯỚC TÍNH cho ${nDoc} tài liệu: khoảng ${rtoGio.toFixed(1)} giờ (mục tiêu ≤ 4 giờ). Đây là ƯỚC TÍNH – số đo thật chỉ có sau diễn tập trên Emulator / Staging (06-DISASTER-RECOVERY).`);
if (rtoGio > 4) them('CẢNH BÁO', 'RTO ước tính vượt 4 giờ.');
try { const f = statfsSync(DIR), free = f.bavail * f.bsize; console.log(`• Ổ đĩa còn trống: ${(free / 2 ** 30).toFixed(1)} GiB.`); if (free < 5 * 2 ** 30) them('NGUY HIỂM', 'Ổ đĩa sắp đầy (< 5 GiB).'); } catch {}
if (so.ngay) console.log(`• Lượt đọc dùng cho sao lưu ngày hạn mức ${so.ngay}: ${so.daDung}${so.chuaXacDinh ? ' (trong đó ' + so.chuaXacDinh + ' lượt CHƯA XÁC ĐỊNH do tiến trình dừng đột ngột – tính bảo thủ)' : ''}.`);
console.log('• Lưu ý: kiểm tra này chạy trên chính máy sao lưu và cần thư mục quet-cau-truc + bản sao NGOÀI máy (ổ ngoài / Drive) để phục hồi khi máy hỏng.');
for (const m of muc) console.log(`  [${m.muc}] ${m.nd}`);
const exit = muc.some(m => m.muc === 'NGUY HIỂM') ? 9 : muc.length ? 6 : 0;
writeFileSync(join(DIR, 'kiem-tra-phuc-hoi-gan-nhat.json'), JSON.stringify({ luc: new Date(NOW).toISOString(), project: P, rpoGio: rpo, diemTotCuoi: tot ? tot.id : null, rtoUocTinhGio: +rtoGio.toFixed(2), muc, exit }, null, 1));
console.log(exit === 0 ? 'KẾT LUẬN: ĐẠT MỤC TIÊU PHỤC HỒI.' : exit === 6 ? 'KẾT LUẬN: CÓ CẢNH BÁO – xem các dòng [CẢNH BÁO].' : 'KẾT LUẬN: NGUY HIỂM – xử lý ngay các dòng [NGUY HIỂM].');
process.exit(exit);
