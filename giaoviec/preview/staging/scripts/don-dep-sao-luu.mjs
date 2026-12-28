// DỌN DẸP BẢN SAO LƯU THEO ĐIỂM KHÔI PHỤC HOÀN CHỈNH (GĐ 2.3.4.1 – sửa P0-03). KHÔNG đọc Firestore (0 lượt đọc). MẶC ĐỊNH CHẠY THỬ.
//   node don-dep-sao-luu.mjs --project <id> [--thu-muc sao-luu] [--ngay 7 --tuan 4 --thang 3]                       → báo cáo kế hoạch (không xóa gì)
//   node don-dep-sao-luu.mjs --project <id> --xac-nhan-xoa <12 ký tự đầu mã kế hoạch>                              → xóa đúng kế hoạch vừa xem
// Quyền: người chạy (biến môi trường SAO_LUU_NGUOI) phải có tên trong <thu-muc>/cau-hinh-don-dep.json { "nguoiDuocXoa": ["..."] } – do chủ doanh nghiệp lập.
// KHÔNG BAO GIỜ xóa: điểm khôi phục mới nhất đã xác minh, chu kỳ đang chạy, chu kỳ chưa xác minh / định dạng cũ, bản hỏng hoặc không xác định được phụ thuộc,
//   bản có tệp GIU (giữ thủ công), mọi bản là phụ thuộc của điểm được giữ. Nếu xóa làm gãy bất kỳ chuỗi nào → TỰ HỦY (mã 9).
// Báo cáo: don-dep-<thời điểm>.json / .csv (giữ / xóa + lý do, dung lượng giải phóng, phụ thuộc, điểm khôi phục còn lại).
// Mã thoát: 0 · 1 tham số · 2 thiếu quyền · 3 mã xác nhận sai (kế hoạch đã đổi) · 9 kế hoạch không an toàn – không xóa gì.
import { readFileSync, readdirSync, existsSync, writeFileSync, rmSync, renameSync } from 'node:fs'; import { join } from 'node:path';
import { retentionPlan, verifyManifest, verifyCycle } from './sao-luu-lib.mjs'; import { dirStore } from './kho-tep.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const P = arg('--project'), DIR = arg('--thu-muc') || 'sao-luu', XN = arg('--xac-nhan-xoa');
if (!P) { console.error('Thiếu --project'); process.exit(1); }
const entries = [];
for (const f of readdirSync(DIR).filter(f => !f.includes('.') && !f.startsWith('_'))) { const d = join(DIR, f); let st; try { st = dirStore(d); st.list(); } catch { continue; }
  const e = { id: f, bytes: st.bytes(), giu: st.has('GIU') };
  if (st.has('manifest.json')) { try { e.M = JSON.parse(st.read('manifest.json')); if (e.M.project !== P) continue; const errs = verifyManifest(e.M, st.files()); if (e.M.chuKy && !errs.length) errs.push(...verifyCycle(st.files()).errs); if (errs.length) e.loi = errs[0]; } catch (x) { e.loi = 'manifest hỏng: ' + x.message; } }
  else if (st.has('ke-hoach.json')) { const pl = JSON.parse(st.read('ke-hoach.json')); if (pl.project !== P) continue; e.dangChay = true; } else e.loi = 'không có manifest / kế hoạch';
  entries.push(e); }
const plan = retentionPlan(entries, { daily: +(arg('--ngay') || 7), weekly: +(arg('--tuan') || 4), monthly: +(arg('--thang') || 3) });
const stamp = new Date().toISOString().replace(/[:.]/g, '-'), base = join(DIR, `don-dep-${stamp}`);
writeFileSync(base + '.json', JSON.stringify({ project: P, thuMuc: DIR, chayThu: !XN, ...plan }, null, 1));
writeFileSync(base + '.csv', 'hanh_dong,ban,ly_do,byte\n' + [...plan.giu.map(g => ['GIU', g.id, g.lyDo.join(' | '), (entries.find(e => e.id === g.id) || {}).bytes || 0]), ...plan.xoa.map(x => ['XOA', x.id, x.lyDo, x.bytes])]
  .map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n') + '\n');
console.log(`Kế hoạch dọn dẹp ${plan.planSha.slice(0, 12)}: giữ ${plan.giu.length}, xóa ${plan.xoa.length} (giải phóng ${(plan.giaiPhong / 1048576).toFixed(2)} MiB), ${plan.diemConLai} điểm khôi phục còn lại (trước: ${plan.tongDiemTruoc}).`);
for (const d of plan.diem) console.log(`  điểm ${d.id} (${d.ly.join(', ')}) ← ${d.phuThuoc.length} bản`);
if (!plan.an_toan) { console.error('KẾ HOẠCH KHÔNG AN TOÀN – sẽ làm gãy chuỗi: ' + plan.loi.join('; ') + ' → KHÔNG xóa gì.'); process.exit(9); }
if (!XN) { console.log(`CHẠY THỬ – không xóa. Báo cáo: ${base}.json / .csv. Xóa thật: --xac-nhan-xoa ${plan.planSha.slice(0, 12)} (người có quyền).`); process.exit(0); }
const CFG = join(DIR, 'cau-hinh-don-dep.json'), who = process.env.SAO_LUU_NGUOI || '';
const allow = existsSync(CFG) ? (JSON.parse(readFileSync(CFG, 'utf8')).nguoiDuocXoa || []) : [];
if (!who || !allow.includes(who)) { console.error(`TỪ CHỐI: "${who || '(chưa đặt SAO_LUU_NGUOI)'}" không có trong ${CFG} (nguoiDuocXoa).`); process.exit(2); }
if (XN !== plan.planSha.slice(0, 12)) { console.error('TỪ CHỐI: mã xác nhận không khớp kế hoạch hiện tại (kho sao lưu đã thay đổi) – chạy thử lại và xem báo cáo mới.'); process.exit(3); }
for (const x of plan.xoa) { const src = join(DIR, x.id), tmp = join(DIR, '_dang-xoa-' + x.id); renameSync(src, tmp); rmSync(tmp, { recursive: true, force: true }); }
writeFileSync(base + '.da-xoa.json', JSON.stringify({ nguoi: who, luc: new Date().toISOString(), daXoa: plan.xoa.map(x => x.id), planSha: plan.planSha }, null, 1));
console.log(`ĐÃ XÓA ${plan.xoa.length} bản theo kế hoạch ${plan.planSha.slice(0, 12)} (người thực hiện: ${who}).`);
