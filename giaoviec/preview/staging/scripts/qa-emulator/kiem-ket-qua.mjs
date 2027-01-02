// KIỂM KẾT QUẢ MỘT LẦN CHẠY chay-e-2354 (GĐ 2.3.5.4; tương thích chay-e-2353/2352) – máy đọc được, KHÔNG tin mã thoát đơn thuần.
//   node qa-emulator/kiem-ket-qua.mjs <thư mục lần chạy> [--pha E1,E2,…]   → <lần chạy>/ket-qua-tong-hop.json ; mã 0 chỉ khi MỌI pha yêu cầu PASS EMULATOR
// Nhận diện: thiếu tệp báo cáo · thiếu / thừa ca · ca bỏ qua / hủy / todo · sai SHA-256 Rules · Emulator chưa chạy · quá thời gian · bị ngắt · sai project
//            · đích không trống · seed lần đầu ≠ 0 · nguồn lỗi mà vẫn chạy đích · từ chối do vượt 1.000 biểu thức.
import { readFileSync, existsSync, readdirSync, writeFileSync, statSync } from 'node:fs'; import { join, resolve, dirname } from 'node:path'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { phanLoaiDong } from '../../../security/lib/phan-loai-loi.mjs';
export const KY_VONG_E1 = { 'rules.test.mjs': { goc: 808 }, 'rules.q1r.test.mjs': { goc: 104 }, 'rules.maint.test.mjs': { goc: 48 }, 'rules.concurrency.test.mjs': { goc: 10 }, 'rules.chotso.test.mjs': { goc: 17 },
  'rules.xoa.test.mjs': { goc: 18 }, 'rules.ketnoi.test.mjs': { goc: 9 }, 'rules.danhmuc.test.mjs': { goc: 9 }, 'rules.theodoi.test.mjs': { goc: 12 }, 'rules.trangthai.test.mjs': { goc: 4 }, 'rules.n100.test.mjs': { goc: 5 },
  'rules.taichinh.test.mjs': { goc: 29, moi: 21, laMoi: n => /^TCH-(DC-C|CP-|SD-)/.test(n) } };   // GĐ 2.3.5.3: 29 ca của 2.3.5.2 là GỐC (QA: E1 gốc 1.073); 21 ca mới báo riêng
export const TONG_GOC = Object.values(KY_VONG_E1).reduce((a, x) => a + x.goc, 0);   // 1.073
const sha = f => createHash('sha256').update(readFileSync(f)).digest('hex');
/** Phân tích TAP của node --test: đếm ok / not ok cấp 1 + dòng tổng kết. */
export function docTap(txt) { const ca = []; for (const l of txt.split('\n')) { const m = l.match(/^(not ok|ok) \d+ - (.+?)( # (SKIP|TODO).*)?$/); if (m) ca.push({ ten: m[2].trim(), dat: m[1] === 'ok' && !m[3], chiThi: m[4] || null }); }
  const so = k => { const m = txt.match(new RegExp('^# ' + k + ' (\\d+)$', 'm')); return m ? +m[1] : null; };
  return { ca, tests: so('tests'), pass: so('pass'), fail: so('fail'), cancelled: so('cancelled'), skipped: so('skipped'), todo: so('todo') }; }
/** Gộp TAP các nhóm: thiếu dòng tổng kết ở bất kỳ nhóm → lỗi; tổng kết gộp = tổng các nhóm. */
export function gopTap(ds, out, f) { const g = { ca: [], tests: 0, pass: 0, fail: 0, cancelled: 0, skipped: 0, todo: 0 };
  for (const [ten, t] of ds) { if (t.tests == null) { out.loi.push({ loai: 'thieu-dong-tong-ket', tep: ten }); g.tests = null; } else if (g.tests != null) g.tests += t.tests;
    for (const k of ['pass', 'fail', 'cancelled', 'skipped', 'todo']) g[k] += t[k] || 0; g.ca.push(...t.ca.map(c => ({ ...c, nhom: ten }))); }
  return g; }
export function kiemE1(dir, tenDs) { const out = { trangThai: 'PASS EMULATOR', tep: [], loi: [], goc: { tong: 0, dat: 0 }, moi: { tong: 0, dat: 0 } };
  for (const [f, kv] of Object.entries(KY_VONG_E1)) { const p = join(dir, 'E1', f + '.tap'), r = { tep: f, kyVong: kv.goc + (kv.moi || 0) };
    // GĐ 2.3.5.4: tài chính chạy 4 nhóm (mỗi nhóm một phiên Emulator) → gộp; bắt buộc đủ 4 TAP, mỗi TAP có dòng tổng kết, tên ca KHÔNG trùng giữa các nhóm
    const nhomTap = [1, 2, 3, 4].map(n => join(dir, 'E1', `${f}.nhom${n}.tap`)), coNhom = f === 'rules.taichinh.test.mjs' && nhomTap.some(existsSync);
    if (coNhom) { const thieu = nhomTap.filter(x => !existsSync(x)); for (const x of thieu) out.loi.push({ loai: 'thieu-tap-nhom', tep: x.split('/').pop() }); }
    if (!coNhom && !existsSync(p)) { out.loi.push({ loai: 'thieu-tep-bao-cao', tep: f }); out.tep.push({ ...r, trangThai: 'THIẾU TAP' }); continue; }
    const t = coNhom ? gopTap(nhomTap.filter(existsSync).map(x => [x.split('/').pop(), docTap(readFileSync(x, 'utf8'))]), out, f) : docTap(readFileSync(p, 'utf8')), goc = t.ca.filter(c => !(kv.laMoi && kv.laMoi(c.ten))), moi = t.ca.filter(c => kv.laMoi && kv.laMoi(c.ten)), ten = new Set();
    for (const c of t.ca) { if (ten.has(c.ten)) out.loi.push({ loai: 'ca-trung', tep: f, ca: c.ten }); ten.add(c.ten); }
    if (t.tests == null) out.loi.push({ loai: 'thieu-dong-tong-ket', tep: f });
    if (goc.length !== kv.goc) out.loi.push({ loai: goc.length < kv.goc ? 'thieu-ca' : 'thua-ca', tep: f, kyVong: kv.goc, thucTe: goc.length });
    if ((kv.moi || 0) !== moi.length) out.loi.push({ loai: 'sai-so-ca-moi', tep: f, kyVong: kv.moi || 0, thucTe: moi.length });
    if (t.skipped || t.ca.some(c => c.chiThi === 'SKIP')) out.loi.push({ loai: 'ca-bo-qua', tep: f, so: t.skipped });
    if (t.todo || t.ca.some(c => c.chiThi === 'TODO')) out.loi.push({ loai: 'ca-todo', tep: f, so: t.todo });
    if (t.cancelled) out.loi.push({ loai: 'ca-huy', tep: f, so: t.cancelled });
    for (const c of t.ca.filter(c => !c.dat && !c.chiThi)) out.loi.push({ loai: 'ca-khong-dat', tep: f, ca: c.ten.slice(0, 120), goc: !(kv.laMoi && kv.laMoi(c.ten)) });
    if (t.tests != null && t.tests !== t.ca.length) out.loi.push({ loai: 'tong-ket-khong-khop', tep: f, tongKet: t.tests, dem: t.ca.length });
    out.goc.tong += goc.length; out.goc.dat += goc.filter(c => c.dat).length; out.moi.tong += moi.length; out.moi.dat += moi.filter(c => c.dat).length;
    out.tep.push({ ...r, goc: `${goc.filter(c => c.dat).length}/${goc.length}`, moi: kv.moi ? `${moi.filter(c => c.dat).length}/${moi.length}` : '-', skipped: t.skipped, cancelled: t.cancelled, todo: t.todo }); }
  if (out.goc.tong !== TONG_GOC) out.loi.push({ loai: 'tong-ca-goc-sai', kyVong: TONG_GOC, thucTe: out.goc.tong });
  if (out.loi.length) out.trangThai = 'FAIL'; return out; }
const docMa = dir => { const f = join(dir, 'ma-thoat.tsv'); if (!existsSync(f)) return null; return Object.fromEntries(readFileSync(f, 'utf8').split('\n').slice(1).filter(Boolean).map(l => { const [pha, ma, bd, kt] = l.split('\t'); return [pha, { ma: +ma, batDau: bd, ketThuc: kt }]; })); };
const docLog = (dir, f) => existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8') : null;
const EMU_CHUA_CHAY = /ECONNREFUSED|Could not start|Could not spawn|emulator.*(failed|not running)|Emulator chưa khởi động|Unable to start|java: command not found|No emulators to start/i;
export function kiemLanChay(dir, phaYeuCau) { dir = resolve(dir); const kq = { thuMuc: dir, luc: new Date().toISOString(), pha: {}, loi: [], canhBao: [] }, ma = docMa(dir) || {}, loi = (pha, loai, ct = '') => { kq.loi.push({ pha, loai, ct }); if (kq.pha[pha]) kq.pha[pha].trangThai = 'FAIL'; };
  const mt = existsSync(join(dir, 'moi-truong.json')) ? JSON.parse(readFileSync(join(dir, 'moi-truong.json'), 'utf8')) : null; kq.moiTruong = mt;
  if (!mt) kq.loi.push({ pha: '-', loai: 'thieu-moi-truong' }); else if (!mt.commit || mt.commit === 'khong-ro') kq.loi.push({ pha: '-', loai: 'khong-ro-commit' });
  if (existsSync(join(dir, 'BI-NGAT'))) kq.loi.push({ pha: '-', loai: 'bi-ngat', ct: readFileSync(join(dir, 'BI-NGAT'), 'utf8').trim() });
  const rs = join(dir, 'rules-sha256.txt'); if (!existsSync(rs)) kq.loi.push({ pha: '-', loai: 'thieu-sha-rules' }); else { const [a, b] = readFileSync(rs, 'utf8').trim().split('\n').map(l => l.split(/\s+/)); const banSao = join(dir, 'cau-hinh', 'firestore.rules');
    if (!a || !b || a[1] !== b[1] || !existsSync(banSao) || sha(banSao) !== b[1] || (existsSync(a[2]) && sha(a[2]) !== a[1])) kq.loi.push({ pha: '-', loai: 'sai-sha-rules' }); }
  for (const pha of phaYeuCau) { kq.pha[pha] = { trangThai: 'PASS EMULATOR' };
    const cacMa = Object.entries(ma).filter(([k]) => k === pha || k.startsWith(pha + '-') || k.startsWith(pha + '/')); if (!cacMa.length) { kq.pha[pha].trangThai = 'CHƯA KIỂM THỬ'; kq.loi.push({ pha, loai: 'pha-khong-chay' }); continue; }
    kq.pha[pha].ma = Object.fromEntries(cacMa.map(([k, v]) => [k, v.ma]));
    for (const [k, v] of cacMa) { if (v.ma === 124) loi(pha, 'qua-thoi-gian', k); const lg = docLog(dir, k + '.log') || ''; if (EMU_CHUA_CHAY.test(lg)) loi(pha, 'emulator-chua-chay', k); }
    if (pha === 'E1') { const e = kiemE1(dir); kq.pha.E1 = { ...kq.pha.E1, ...e, trangThai: kq.pha.E1.trangThai === 'FAIL' ? 'FAIL' : e.trangThai }; for (const l of e.loi) kq.loi.push({ pha, ...l }); continue; }
    if (pha === 'E3') for (const lan of ['E3-lan1', 'E3-lan2']) { const mn = ma[lan + '-nguon'], md = ma[lan + '-dich'], bn = join(dir, lan, 'bien-ban-emulator-nguon.json'), bd = join(dir, lan, 'bien-ban-emulator-dich.json');
      if (!mn) { loi(pha, 'thieu-pha-nguon', lan); continue; }
      if (mn.ma !== 0) { loi(pha, 'nguon-loi', `${lan} mã ${mn.ma}`); if (md && md.ma !== 99) loi(pha, 'chay-dich-khi-nguon-loi', lan); continue; }
      if (!existsSync(bn)) loi(pha, 'thieu-bien-ban-nguon', lan); else { const b = JSON.parse(readFileSync(bn, 'utf8')); if (b.dat !== b.tong) loi(pha, 'bien-ban-nguon-khong-dat', `${lan} ${b.dat}/${b.tong}`); }
      if (!md) { loi(pha, 'thieu-pha-dich', lan); continue; } if (md.ma !== 0) loi(pha, 'dich-loi', `${lan} mã ${md.ma}`);
      if (!existsSync(bd)) loi(pha, 'thieu-bien-ban-dich', lan); else { const b = JSON.parse(readFileSync(bd, 'utf8')), trong = b.ket_qua.find(x => /đích TRỐNG/.test(x.ten)); if (b.dat !== b.tong) loi(pha, 'bien-ban-dich-khong-dat', `${lan} ${b.dat}/${b.tong}`); if (!trong || !trong.dat) loi(pha, 'dich-khong-trong', lan); kq.pha.E3[lan] = `${b.dat}/${b.tong}`; } }
    if (pha === 'E5') { const s1 = ma['E5-seed1'], s2 = ma['E5-seed2']; if (!s1 || s1.ma !== 0) { loi(pha, 'seed-lan-dau-khong-phai-0', s1 ? 'mã ' + s1.ma : 'thiếu'); } else if (!s2 || s2.ma !== 3) loi(pha, 'seed-lan-hai-khong-phai-3', s2 ? 'mã ' + s2.ma : 'thiếu'); }
    if (pha === 'E4') { const lg = docLog(dir, 'E4.log') || ''; if (/SAI PROJECT|demo-auth-nguon/.test(lg)) loi(pha, 'sai-project', 'E4'); if (ma.E4 && ma.E4.ma !== 0) loi(pha, 'ma-khac-0', 'E4 ' + ma.E4.ma); }
    if (['E2', 'KB200', 'MIX', 'LEGACY', 'BANG-CHUNG', 'DIEN-TAP', 'CHINH-THUC', 'LAP'].includes(pha)) for (const [k, v] of cacMa) if (v.ma !== 0) loi(pha, 'ma-khac-0', `${k} mã ${v.ma}`);
    if (pha === 'MIX') { const lg = docLog(dir, 'MIX.log') || ''; if (!/MIX \(EMULATOR\): (\d+)\/\1/.test(lg)) loi(pha, 'mix-khong-du', (lg.match(/MIX \([^)]*\): \d+\/\d+/) || ['không có dòng tổng'])[0]); }
    if (pha === 'BANG-CHUNG') { const lg = docLog(dir, 'BANG-CHUNG.log') || ''; if (!/BẰNG CHỨNG \(EMULATOR\): (\d+)\/\1/.test(lg)) loi(pha, 'bang-chung-khong-du', (lg.match(/BẰNG CHỨNG \([^)]*\): \d+\/\d+/) || ['không có dòng tổng'])[0]); }
    if (pha === 'DIEN-TAP') { const lg = docLog(dir, 'DIEN-TAP.log') || ''; if (!/DIỄN TẬP HAI LẦN \(EMULATOR\): (\d+)\/\1/.test(lg)) loi(pha, 'dien-tap-khong-du', (lg.match(/DIỄN TẬP HAI LẦN \([^)]*\): \d+\/\d+/) || ['không có dòng tổng'])[0]); }
    if (pha === 'LEGACY') { const f = join(dir, 'LEGACY', 'bien-ban-legacy.json'); if (!existsSync(f)) loi(pha, 'thieu-bien-ban', 'LEGACY'); else { const b = JSON.parse(readFileSync(f, 'utf8')); if (b.dat !== b.tong) loi(pha, 'legacy-khong-dat', `${b.dat}/${b.tong}`); } } }
  // GĐ 2.3.5.3 – SOÁT TOÀN BỘ LOG (kể cả ca đang xanh): mọi dòng chạm trần 1.000 biểu thức = FAIL của pha chứa nó; đếm riêng từng loại
  kq.soatLog = soatLog(dir); for (const [tep, v] of Object.entries(kq.soatLog.tep)) if (v.VUOT_TRAN_1000) { const pha = tep.split(/[/.-]/)[0] === 'E1' ? 'E1' : tep.replace(/[-.].*$/, '').replace(/\/.*/, '');
    kq.loi.push({ pha, loai: 'vuot-tran-1000-trong-log', ct: `${tep}: ${v.VUOT_TRAN_1000} dòng` }); if (kq.pha[pha]) kq.pha[pha].trangThai = 'FAIL'; }
  // GĐ 2.3.5.4 – lỗi đánh giá (QUYEN_LOI_DANH_GIA) CHƯA GIẢI THÍCH = FAIL. Chỉ được miễn khi có mục trong loi-danh-gia-giai-thich.json (mẫu dòng + lý do + ca).
  const gt = (() => { const f = join(dirname(fileURLToPath(import.meta.url)), 'loi-danh-gia-giai-thich.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).muc || [] : []; })();
  kq.loiDanhGia = { tong: 0, daGiaiThich: 0, chuaGiaiThich: [] };
  for (const [tep, v] of Object.entries(kq.soatLog.tep)) if (v.QUYEN_LOI_DANH_GIA) { const dong = readFileSync(join(dir, tep), 'utf8').split('\n').filter(l => phanLoaiDong(l) === 'QUYEN_LOI_DANH_GIA');
    for (const l of dong) { kq.loiDanhGia.tong++; if (gt.some(m => new RegExp(m.mau).test(l))) kq.loiDanhGia.daGiaiThich++; else if (kq.loiDanhGia.chuaGiaiThich.length < 200) kq.loiDanhGia.chuaGiaiThich.push(tep + ': ' + l.slice(0, 200)); } }
  if (kq.loiDanhGia.tong > kq.loiDanhGia.daGiaiThich) { const pha = 'E1'; kq.loi.push({ pha, loai: 'loi-danh-gia-chua-giai-thich', ct: `${kq.loiDanhGia.tong - kq.loiDanhGia.daGiaiThich} dòng` }); if (kq.pha[pha]) kq.pha[pha].trangThai = 'FAIL'; }
  kq.dat = !kq.loi.length; return kq; }
/** Đếm dòng log theo loại (VUOT_TRAN_1000 / QUYEN / QUYEN_LOI_DANH_GIA) trong mọi *.log, *.tap của lần chạy (đệ quy). */
export function soatLog(dir) { const out = { tep: {}, tong: {} }, di = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { di(p); continue; } if (!/\.(log|tap)$/.test(f)) continue;
      const rel = p.slice(dir.length + 1); for (const l of readFileSync(p, 'utf8').split('\n')) { const k = phanLoaiDong(l); if (!k) continue; ((out.tep[rel] ||= {})[k] = (out.tep[rel][k] || 0) + 1); out.tong[k] = (out.tong[k] || 0) + 1; } } };
  di(dir); return out; }
if (process.argv[1] && process.argv[1].endsWith('kiem-ket-qua.mjs')) { const dir = process.argv[2], i = process.argv.indexOf('--pha'), pha = i > 0 ? process.argv[i + 1].split(',').filter(Boolean) : ['E1', 'E2', 'E3', 'E4', 'E5', 'KB200', 'MIX', 'LEGACY', 'BANG-CHUNG', 'DIEN-TAP', 'CHINH-THUC', 'LAP'];
  if (!dir || !existsSync(dir)) { console.error('Cần thư mục lần chạy'); process.exit(2); } const kq = kiemLanChay(dir, pha); writeFileSync(join(dir, 'ket-qua-tong-hop.json'), JSON.stringify(kq, null, 1));
  for (const [p, v] of Object.entries(kq.pha)) console.log(`${p.padEnd(7)} ${v.trangThai}${v.goc ? ` · gốc ${v.goc.dat}/${v.goc.tong} · mới ${v.moi.dat}/${v.moi.tong}` : ''}`); for (const l of kq.loi) console.log(`  FAIL [${l.pha}] ${l.loai}${l.tep ? ' ' + l.tep : ''}${l.ca ? ' ' + l.ca : ''}${l.ct ? ' ' + l.ct : ''}${l.kyVong != null ? ` (kỳ vọng ${l.kyVong}, thực tế ${l.thucTe})` : ''}`);
  for (const c of kq.canhBao) console.log(`  CẢNH BÁO [${c.pha}] ${c.loai} ${c.ct}`); console.log(kq.dat ? 'TỔNG: ĐẠT' : 'TỔNG: KHÔNG ĐẠT'); process.exit(kq.dat ? 0 : 1); }
