// DỌN DẸP BẢN SAO LƯU THEO ĐIỂM KHÔI PHỤC HOÀN CHỈNH (GĐ 2.3.4.2 – sửa P0-03 / P0-04). KHÔNG đọc Firestore (0 lượt đọc). MẶC ĐỊNH CHẠY THỬ.
//   node don-dep-sao-luu.mjs --project <id> [--thu-muc sao-luu] [--ngay 7 --tuan 4 --thang 3 --nam 0] [--tu-dong]   (cấu hình GĐ 2.3.5: --thang 6 --nam 1)                       → báo cáo kế hoạch (không xóa gì)
//   node don-dep-sao-luu.mjs --project <id> --xac-nhan-xoa <12 ký tự đầu mã kế hoạch>                              → xóa đúng kế hoạch vừa xem
// Ghim: tạo tệp GIU trong thư mục bản (nội dung = lý do, vd "truoc-migration", "truoc-nang-cap"). Bản ghim + TOÀN BỘ phụ thuộc được bảo vệ.
// Quyền: người chạy (SAO_LUU_NGUOI) phải có tên trong <thu-muc>/cau-hinh-don-dep.json { "nguoiDuocXoa": ["..."] }.
// TRƯỚC KHI XÓA: (1) khóa tiến trình – không chạy song song với dọn dẹp / sao lưu khác; (2) lập lại kế hoạch + dấu vân tay kho → phải trùng mã đã xem;
//   (3) không có bản đang ghi dở (.dang-ghi); (4) KHÔI PHỤC THỬ TRONG BỘ NHỚ mọi điểm cần giữ từ CHÍNH các tệp còn lại (SHA, giải mã, chuỗi, trạng thái tại mốc).
//   Bất kỳ bước nào lỗi → KHÔNG xóa gì. Kiểm thử (SAO_LUU_CHE_DO_THU=1): chỉ xóa được trong thư mục có tệp .thu-muc-thu-nghiem.
// Mã thoát: 0 · 1 tham số · 2 thiếu quyền · 3 mã xác nhận sai / kho đã đổi · 8 khôi phục thử thất bại · 9 kế hoạch không an toàn / có bản lỗi · 10 đang có tiến trình khác.
import { readFileSync, readdirSync, existsSync, writeFileSync, rmSync, renameSync, statSync, unlinkSync } from 'node:fs'; import { join, resolve } from 'node:path';
import { retentionPlan, verifyManifest, verifyCycle, restoreChain, loadSet, buildState, sha256 } from './sao-luu-lib.mjs'; import { dirStore } from './kho-tep.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const P = arg('--project'), DIR = resolve(arg('--thu-muc') || 'sao-luu'), XN = arg('--xac-nhan-xoa'), KEY = process.env.SAO_LUU_KHOA || '';
if (!P) { console.error('Thiếu --project'); process.exit(1); }
if (!existsSync(DIR)) { console.error('Không có thư mục ' + DIR); process.exit(1); }
// ---- khóa: không chạy song song với dọn dẹp khác hoặc sao lưu ----
const LOCK = join(DIR, '.khoa-don-dep'), LOCKB = join(DIR, '.khoa-sao-luu');
if (XN) { if (existsSync(LOCKB) && Date.now() - statSync(LOCKB).mtimeMs < 6 * 3600e3) { console.error('Đang có tiến trình SAO LƯU – không dọn dẹp lúc này.'); process.exit(10); }
  try { writeFileSync(LOCK, `pid ${process.pid} ${new Date().toISOString()}`, { flag: 'wx' }); } catch { console.error('Đang có tiến trình DỌN DẸP khác (' + LOCK + ').'); process.exit(10); }
  process.on('exit', () => { try { unlinkSync(LOCK); } catch {} }); }
// GĐ 2.3.5: thư mục KHÔNG phải bản sao Firestore trong cùng kho (Drive, tài khoản, Backup Manager, nhật ký, cấu trúc 99-BACKUP-HE-THONG) – không bao giờ xét dọn dẹp
const THU_MUC_KHAC = new Set(['DRIVE', 'AUTH', 'QUAN-LY', 'nhat-ky', 'FIRESTORE', 'CONFIG', 'MANIFEST', 'LOGS', 'RESTORE-TEST', 'REPORTS', 'xac-minh-gia-tang']);   // GĐ 2.3.5.3: + trạng thái xác minh gia tăng
function quet() {
  const entries = [], dangGhi = readdirSync(DIR).filter(f => f.endsWith('.dang-ghi') || f === '_lap-ke-hoach'), van = [];
  for (const f of readdirSync(DIR).filter(f => !f.includes('.') && !f.startsWith('_') && f !== 'quet-cau-truc' && !THU_MUC_KHAC.has(f)).sort()) { const d = join(DIR, f); if (!statSync(d).isDirectory()) continue; const st = dirStore(d);
    const e = { id: f, bytes: st.bytes(), giu: st.has('GIU') }; if (e.giu) e.giuLyDo = st.read('GIU').toString('utf8').trim().slice(0, 80); if (st.has('xac-minh-pham-vi.json')) { try { const o = JSON.parse(st.read('xac-minh-pham-vi.json').toString('utf8')); e.xacMinh = o.phienBan === 3 ? o.trangThai : 'UNVERIFIED'; } catch {}   /* GĐ 2.3.4.3: kết quả xác minh kiểu cũ (chỉ theo mẫu) không được coi là đã xác minh */ }
    van.push(f + ':' + st.list().map(n => n + '=' + sha256(st.read(n))).join(','));
    if (st.has('manifest.json')) { try { e.M = JSON.parse(st.read('manifest.json')); if (e.M.project !== P) continue; const files = st.files(), errs = verifyManifest(e.M, files); if (e.M.chuKy && !errs.length) errs.push(...verifyCycle(files).errs); if (errs.length) e.loi = errs[0]; } catch (x) { e.loi = 'manifest hỏng: ' + x.message; } }
    else if (st.has('ke-hoach.json')) { try { const pl = JSON.parse(st.read('ke-hoach.json')); if (pl.project !== P) continue; e.dangChay = true; } catch { e.loi = 'kế hoạch hỏng'; } } else e.loi = 'không có manifest / kế hoạch';
    entries.push(e); }
  return { entries, dangGhi, vanTay: sha256(van.join('\n')) };
}
// GĐ 2.3.5: --tu-dong (Backup Manager / lịch) → BẮT BUỘC có điểm ĐÃ XÁC MINH được giữ, nếu không thì không xóa gì. Chính sách 7/4/6/1 truyền từ cấu hình (--thang 6 --nam 1).
const Q = quet(), opt = { daily: +(arg('--ngay') || 7), weekly: +(arg('--tuan') || 4), monthly: +(arg('--thang') || 3), yearly: +(arg('--nam') || 0), yeuCauXacMinh: process.argv.includes('--tu-dong') };
const plan = retentionPlan(Q.entries, { ...opt, vanTay: Q.vanTay });
const stamp = new Date().toISOString().replace(/[:.]/g, '-'), base = join(DIR, `don-dep-${stamp}`);
writeFileSync(base + '.json', JSON.stringify({ project: P, thuMuc: DIR, chayThu: !XN, banDangGhi: Q.dangGhi, ...plan }, null, 1));
writeFileSync(base + '.csv', 'hanh_dong,ban,ly_do,byte\n' + [...plan.giu.map(g => ['GIU', g.id, g.lyDo.join(' | '), (Q.entries.find(e => e.id === g.id) || {}).bytes || 0]), ...plan.xoa.map(x => ['XOA', x.id, x.lyDo, x.bytes])]
  .map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n') + '\n');
console.log(`Kế hoạch dọn dẹp ${plan.planSha.slice(0, 12)}: giữ ${plan.giu.length}, xóa ${plan.xoa.length} (giải phóng ${(plan.giaiPhong / 1048576).toFixed(2)} MiB), ${plan.diemConLai} điểm cần giữ (trước: ${plan.tongDiemTruoc}).`);
for (const d of plan.diem) console.log(`  điểm ${d.id} (${d.ly.join(', ')}) ← ${d.phuThuoc.length} bản: ${d.phuThuoc.join(' → ')}`);
if (Q.dangGhi.length) { console.error('CÓ BẢN ĐANG GHI DỞ: ' + Q.dangGhi.join(', ') + ' → KHÔNG xóa gì (chờ sao lưu xong hoặc xử lý thủ công).'); process.exit(9); }
if (!plan.an_toan) { console.error('KẾ HOẠCH BỊ CHẶN – KHÔNG xóa gì:\n  ' + [...plan.chan, ...plan.loi].join('\n  ')); process.exit(9); }
if (!XN) { console.log(`CHẠY THỬ – không xóa. Báo cáo: ${base}.json / .csv. Xóa thật: --xac-nhan-xoa ${plan.planSha.slice(0, 12)} (người có quyền).`); process.exit(0); }
// ---------------- XÓA THẬT ----------------
const CFG = join(DIR, 'cau-hinh-don-dep.json'), who = process.env.SAO_LUU_NGUOI || '';
const allow = existsSync(CFG) ? (JSON.parse(readFileSync(CFG, 'utf8')).nguoiDuocXoa || []) : [];
if (!who || !allow.includes(who)) { console.error(`TỪ CHỐI: "${who || '(chưa đặt SAO_LUU_NGUOI)'}" không có trong ${CFG} (nguoiDuocXoa).`); process.exit(2); }
if (process.env.SAO_LUU_CHE_DO_THU === '1' && !existsSync(join(DIR, '.thu-muc-thu-nghiem'))) { console.error('TỪ CHỐI: chế độ kiểm thử chỉ xóa trong thư mục có tệp .thu-muc-thu-nghiem.'); process.exit(2); }
if (XN !== plan.planSha.slice(0, 12)) { console.error('TỪ CHỐI: mã xác nhận không khớp kế hoạch hiện tại (kho sao lưu đã thay đổi sau khi chạy thử) – chạy thử lại và xem báo cáo mới.'); process.exit(3); }
// khôi phục thử TRONG BỘ NHỚ mọi điểm cần giữ, chỉ dùng các bản SẼ CÒN LẠI
const keep = new Set(plan.giu.map(g => g.id)), files = id => dirStore(join(DIR, id)).files(), ok = Q.entries.filter(e => keep.has(e.id) && e.M && !e.dangChay).map(e => ({ id: e.id, M: e.M }));
const kq = []; for (const id of plan.diemBatBuoc) { try { const ch = restoreChain(ok, id); const sets = ch.map(x => loadSet(ok.find(y => y.id === x).M, files(x), KEY)); const B = buildState(sets); kq.push({ id, chuoi: ch.length, taiLieu: [...B.state.values()].filter(v => v.st === 'co').length, dat: true }); }
  catch (e) { kq.push({ id, dat: false, loi: e.message }); } }
writeFileSync(base + '.khoi-phuc-thu.json', JSON.stringify(kq, null, 1));
if (kq.some(x => !x.dat)) { console.error('KHÔI PHỤC THỬ THẤT BẠI – KHÔNG xóa gì:\n  ' + kq.filter(x => !x.dat).map(x => x.id + ': ' + x.loi).join('\n  ') + (KEY ? '' : '\n  (bản mã hóa cần SAO_LUU_KHOA để khôi phục thử)')); process.exit(8); }
// kiểm lại trạng thái kho NGAY trước khi xóa
if (quet().vanTay !== Q.vanTay) { console.error('TỪ CHỐI: kho sao lưu thay đổi trong lúc kiểm – không xóa gì.'); process.exit(3); }
for (const x of plan.xoa) { const src = join(DIR, x.id), tmp = join(DIR, '_dang-xoa-' + x.id); renameSync(src, tmp); rmSync(tmp, { recursive: true, force: true }); }
writeFileSync(base + '.da-xoa.json', JSON.stringify({ nguoi: who, luc: new Date().toISOString(), daXoa: plan.xoa.map(x => x.id), planSha: plan.planSha, khoiPhucThu: kq }, null, 1));
console.log(`ĐÃ XÓA ${plan.xoa.length} bản theo kế hoạch ${plan.planSha.slice(0, 12)} (người thực hiện: ${who}). ${kq.length} điểm cần giữ đã khôi phục thử đạt trước khi xóa.`);
