// BÁO CÁO TÌNH TRẠNG SAO LƯU bằng tiếng Việt + CẢNH BÁO (GĐ 2.3.4.2 – mục XIII). KHÔNG đọc Firestore (0 lượt đọc) – chỉ đọc thư mục sao lưu trên máy.
//   node bao-cao-sao-luu.mjs --project <id> [--thu-muc sao-luu] [--json bao-cao.json]
// Mã thoát: 0 bình thường · 20 có cảnh báo cần xử lý (để Task Scheduler / BAT hiện cửa sổ nhắc).
// Giới hạn: báo cáo chạy TRÊN CHÍNH máy sao lưu → nếu máy hỏng / tắt thì không tự báo được. Phát hiện "máy sao lưu ngừng" phải nhìn từ nơi khác:
// màn hình "Sao lưu và khôi phục" trong ứng dụng đọc system/sao_luu.lastAt và hiện cảnh báo khi quá 24 giờ.
import { readFileSync, readdirSync, existsSync, statSync, statfsSync, writeFileSync } from 'node:fs'; import { join, resolve } from 'node:path';
import { restoreChain, danhGiaCauTruc, ns, nsIso } from './sao-luu-lib.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const P = arg('--project'), DIR = resolve(arg('--thu-muc') || 'sao-luu'), NOW = +(arg('--bay-gio') || Date.now());
if (!P || !existsSync(DIR)) { console.error('Cần --project và thư mục sao lưu có sẵn'); process.exit(1); }
const J = f => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
const tt = J(join(DIR, 'trang-thai.json')) || {}, so = J(join(DIR, 'so-luot-doc.json')) || {}, ct = J(join(DIR, 'quet-cau-truc', 'chung-nhan-cau-truc.json'));
const ban = readdirSync(DIR).filter(f => !f.includes('.') && !f.startsWith('_') && f !== 'quet-cau-truc' && existsSync(join(DIR, f, 'manifest.json'))).map(f => ({ id: f, M: J(join(DIR, f, 'manifest.json')) })).filter(x => x.M && x.M.project === P);
const hoanTat = ban.filter(x => x.M.complete === true), dangChay = readdirSync(DIR).filter(f => !f.includes('.') && existsSync(join(DIR, f, 'ke-hoach.json')) && !existsSync(join(DIR, f, 'manifest.json')));
const gio = ms => ms ? ((NOW - ms) / 3600e3).toFixed(1) + ' giờ trước' : 'chưa có', ngay = ms => ms ? new Date(ms).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';
const canhBao = [], dong = [], them = (muc, nd) => canhBao.push({ muc, nd });
// 1) lần sao lưu thành công gần nhất
const last = Math.max(0, ...hoanTat.map(x => x.M.endedAt || x.M.startedAt || 0));
dong.push(`Bản sao lưu hoàn tất gần nhất: ${ngay(last)} (${gio(last)}). Tổng ${hoanTat.length} bản hoàn tất, ${dangChay.length} chu kỳ đang chạy.`);
if (!last) them('NGUY HIỂM', 'Chưa có bản sao lưu hoàn tất nào.'); else if (NOW - last > 24 * 3600e3) them('NGUY HIỂM', `Quá 24 giờ chưa có bản sao lưu thành công (${gio(last)}).`);
// 2) lỗi gần nhất
if (tt.loiGanNhat) them('LỖI', `Lần chạy gần nhất lỗi (${tt.loiGanNhat.viec} lúc ${tt.loiGanNhat.luc}): ${String(Array.isArray(tt.loiGanNhat.loi) ? tt.loiGanNhat.loi.join('; ') : tt.loiGanNhat.loi).slice(0, 300)}`);
// 3) chu kỳ toàn bộ đang chạy: tiến độ + ngày dự kiến (CHỈ khi đủ ≥ 2 điểm có tiến triển; không chia cho 1 lần chạy)
const ck = tt.chuKy;
if (ck && ck.id) { const ls = ck.lichSu || [], du = ck.phanDuKien;
  dong.push(`Chu kỳ toàn bộ ${ck.id}: ${ck.phanXong} phần xong${du ? ' / ~' + du : ''}, giai đoạn ${ck.giaiDoan || 'phần'}${ck.vong ? ' (vòng bắt kịp ' + ck.vong + ')' : ''}, đã tạm dừng ${ck.lanTamDung || 0} lần.`);
  const coTien = ls.filter((x, i) => i === 0 || x.phanXong > ls[i - 1].phanXong || x.giaiDoan !== ls[i - 1].giaiDoan || x.vong !== ls[i - 1].vong);
  if (ck.khongTienTrien) them('LỖI', 'Chu kỳ KHÔNG TIẾN TRIỂN: ngân sách mỗi lần nhỏ hơn chi phí tối thiểu – tăng --ngan-sach.');
  else if (ls.length >= 3 && coTien.length === 1) them('CẢNH BÁO', `Chu kỳ không tiến triển sau ${ls.length} lần chạy liên tiếp (phần xong vẫn ${ck.phanXong}).`);
  const a = ls.find(x => x.giaiDoan === 'phan' || !x.giaiDoan), b = [...ls].reverse().find(x => x.giaiDoan === 'phan' || !x.giaiDoan);
  if (du && a && b && b.phanXong > a.phanXong && Date.parse(b.luc) - Date.parse(a.luc) >= 3600e3 && ls.filter(x => x.giaiDoan === 'phan' || !x.giaiDoan).length >= 2) {
    const toc = (b.phanXong - a.phanXong) / ((Date.parse(b.luc) - Date.parse(a.luc)) / 864e5), con = Math.max(0, du - b.phanXong);
    dong.push(`Ước tính xong phần đọc dữ liệu: khoảng ${ngay(Date.parse(b.luc) + con / toc * 864e5)} (tốc độ ${toc.toFixed(1)} phần / ngày từ ${ls.length} lần chạy; chưa tính bắt kịp – có thể thêm 1–2 lần chạy).`); }
  else dong.push('Ước tính ngày xong: CHƯA ĐỦ DỮ LIỆU (cần ≥ 2 lần chạy có tiến triển cách nhau ≥ 1 giờ và biết số phần dự kiến).'); }
// 4) chuỗi khôi phục của điểm mới nhất
if (hoanTat.length) { try { const ch = restoreChain(hoanTat); dong.push(`Điểm khôi phục mới nhất dựng được chuỗi ${ch.length} bản (nền ${ch[0]}).`); } catch (e) { them('NGUY HIỂM', 'Chuỗi sao lưu GÃY – điểm mới nhất không khôi phục được: ' + e.message.slice(0, 200)); } }
const nen = hoanTat.filter(x => x.M.kind === 'full' && x.M.chuKy && x.M.xacMinh && x.M.xacMinh.dat).sort((a, b) => (b.M.endedAt || 0) - (a.M.endedAt || 0))[0];
if (nen) { dong.push(`Chu kỳ toàn bộ gần nhất: ${nen.id} – ${nen.M.trangThai || 'đã xác minh'} (${gio(nen.M.endedAt)}).`); if (NOW - nen.M.endedAt > 8 * 864e5) them('CẢNH BÁO', 'Quá 8 ngày chưa có chu kỳ toàn bộ mới – chuỗi gia tăng dài, khôi phục chậm và rủi ro hơn.'); if ((nen.M.canhBao || []).length) them('CẢNH BÁO', 'Chu kỳ gần nhất có cảnh báo: ' + nen.M.canhBao.slice(0, 2).join(' | ').slice(0, 300)); }
else them('NGUY HIỂM', 'Chưa có chu kỳ toàn bộ đã xác minh làm nền khôi phục.');
for (const x of ban.filter(x => x.M.complete === false)) them('NGUY HIỂM', `Chu kỳ ${x.id} CHƯA ĐẦY ĐỦ (${x.M.trangThai || 'INCOMPLETE'}) – không dùng làm nền; chạy chu kỳ mới.`);
// 4b) điểm khôi phục ĐÃ XÁC MINH phạm vi tại mốc + ĐỘ TRỄ bản tốt cuối (sửa lỗi QA 2.3.4.2 #1 / #5)
{ const xm = hoanTat.map(x => { try { return { x, v: JSON.parse(readFileSync(join(DIR, x.id, 'xac-minh-pham-vi.json'), 'utf8')) }; } catch { return { x, v: null }; } });
  for (const o of xm) if (o.v && o.v.phienBan !== 3 && o.v.trangThai === 'VERIFIED') o.v = { ...o.v, trangThai: 'CU', lyDo: 'kết quả xác minh kiểu cũ (≤ 2.3.4.2)' };   // GĐ 2.3.4.3: phải xác minh lại
  const cu = xm.filter(o => o.v && o.v.trangThai === 'CU'); if (cu.length) them('CẢNH BÁO', `${cu.length} điểm khôi phục chỉ có kết quả xác minh KIỂU CŨ (theo mẫu, không kiểm cha ảo) – coi như CHƯA XÁC MINH; chạy 09-QUET-CAU-TRUC để xác minh lại (không tự xóa bản cũ).`);
  const tot = xm.filter(o => o.v && o.v.trangThai === 'VERIFIED').sort((a, b) => (ns(b.x.M.markStart) > ns(a.x.M.markStart) ? 1 : -1))[0], thieu = xm.filter(o => o.v && o.v.trangThai === 'INCOMPLETE');
  if (tot) { const tre = (NOW - Number(ns(tot.x.M.markStart) / 1000000n)) / 3600e3; dong.push(`Bản tốt cuối ĐÃ XÁC MINH phạm vi tại mốc: ${tot.x.id} – độ trễ ${tre.toFixed(1)} giờ (các bản sau đó chưa có lần quét xác minh).`);
    if (tre > 8 * 24) them('CẢNH BÁO', `Bản tốt cuối đã xác minh cũ ${tre.toFixed(0)} giờ – chạy quét cấu trúc (xác minh) sau chu kỳ toàn bộ.`);
    dong.push(`RPO hiện tại (theo điểm ĐÃ XÁC MINH, không theo lần chạy gần nhất): ${tre.toFixed(1)} giờ – mục tiêu ≤ 24 giờ ${tre <= 24 ? 'ĐẠT' : 'CHƯA ĐẠT'} (với lịch miễn phí: điểm gia tăng hằng ngày được xác minh ở lần kiểm kê sau – xem 07-FREE-TIER-7-USERS).`); }
  else them('CẢNH BÁO', 'Chưa có điểm khôi phục nào ĐÃ XÁC MINH phạm vi tại mốc (cần lần quét cấu trúc bắt đầu sau mốc của điểm).');
  for (const o of thieu) them('NGUY HIỂM', `Điểm ${o.x.id} THIẾU DỮ LIỆU (${[...(o.v.thieu || []), ...(o.v.thieuDuongDan || []).slice(0, 3)].join(', ')}) – không dùng để khôi phục; chạy chu kỳ toàn bộ mới.`); }
// 5) phạm vi (quét cấu trúc)
const v = danhGiaCauTruc(ct, NOW); dong.push(`Quét cấu trúc: ${v.hopLe ? 'còn hiệu lực (' + ngay(ct.ketThuc) + ')' : 'KHÔNG hợp lệ – ' + v.lyDo}.`);
if (!v.hopLe) them('CẢNH BÁO', 'Phạm vi sao lưu chưa được chứng minh (' + v.lyDo + ') – chạy kiem-tra-moi-truong.bat / sao-luu.mjs --kieu quet-cau-truc.');
else if (Object.keys(v.nhomNgoai).length || v.gocNgoai.length) them('CẢNH BÁO', 'Có dữ liệu ngoài sơ đồ: ' + [...v.gocNgoai, ...Object.keys(v.nhomNgoai)].join(', ') + ' – đã sao lưu nhưng cần cập nhật sơ đồ + Rules.');
// 6) diễn tập khôi phục
const dt = J(join(DIR, 'dien-tap-gan-nhat.json'));
if (!dt) them('CẢNH BÁO', 'Chưa có kết quả khôi phục thử (khoi-phuc-thu.bat) – chưa chứng minh được bản sao khôi phục được.');
else { dong.push(`Khôi phục thử gần nhất: ${dt.luc} – mã ${dt.exit} (${dt.exit === 0 ? 'đạt' : 'KHÔNG đạt'}), ${dt.saiLech ?? 0} sai lệch.`); if (dt.exit !== 0) them('NGUY HIỂM', 'Khôi phục thử gần nhất KHÔNG đạt.'); if (NOW - Date.parse(dt.luc) > 31 * 864e5) them('CẢNH BÁO', 'Quá 31 ngày chưa khôi phục thử.'); }
// 7) đĩa + dung lượng + lượt đọc hôm nay
let n = 0; const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f), st = statSync(p); st.isDirectory() ? walk(p) : n += st.size; } }; walk(DIR);
let disk = null; try { const f = statfsSync(DIR); disk = { free: f.bavail * f.bsize, total: f.blocks * f.bsize }; } catch {}
// ổ đĩa ĐIỀU KHIỂN ĐƯỢC cho bộ thử (sửa lỗi QA 2.3.4.2 #5 – W01 phụ thuộc ổ thật của máy chạy thử): CHỈ khi SAO_LUU_CHE_DO_THU=1
if (process.env.SAO_LUU_CHE_DO_THU === '1' && process.env.SAO_LUU_GIA_LAP_O_DIA) { const [f, t] = process.env.SAO_LUU_GIA_LAP_O_DIA.split(',').map(Number); disk = { free: f, total: t, giaLap: true }; }
dong.push(`Dung lượng thư mục sao lưu: ${(n / 1048576).toFixed(1)} MiB${disk ? `; ổ đĩa còn trống ${(disk.free / 1073741824).toFixed(1)} GiB / ${(disk.total / 1073741824).toFixed(0)} GiB${disk.giaLap ? ' (GIẢ LẬP – bộ thử)' : ''}` : ''}.`);
if (disk && (disk.free < 5 * 1073741824 || disk.free / disk.total < 0.1)) them('NGUY HIỂM', 'Ổ đĩa sắp đầy (< 5 GiB hoặc < 10%) – sao lưu có thể thất bại.');
dong.push(`Lượt đọc Firestore dùng cho sao lưu ngày hạn mức ${so.ngay || '—'}: ${so.daDung || 0}.`);
dong.push('Lưu ý: báo cáo này chạy trên chính máy sao lưu – nếu máy tắt / hỏng sẽ không có báo cáo. Kiểm tra từ xa: màn "Sao lưu và khôi phục" trong ứng dụng (cảnh báo khi quá 24 giờ).');
const out = { project: P, luc: new Date(NOW).toISOString(), tinhTrang: canhBao.some(c => c.muc !== 'CẢNH BÁO') ? 'CẦN XỬ LÝ NGAY' : canhBao.length ? 'CÓ CẢNH BÁO' : 'BÌNH THƯỜNG', canhBao, chiTiet: dong };
console.log(`BÁO CÁO SAO LƯU – ${P} – ${ngay(NOW)}\nTÌNH TRẠNG: ${out.tinhTrang}`); for (const c of canhBao) console.log(`  [${c.muc}] ${c.nd}`); console.log(''); for (const d of dong) console.log('  • ' + d);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify(out, null, 1));
process.exit(canhBao.length ? 20 : 0);
