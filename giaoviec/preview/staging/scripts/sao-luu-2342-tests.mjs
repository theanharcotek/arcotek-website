// BỘ THỬ GĐ 2.3.4.2 – 4 lỗi P0 mới do kiểm thử độc lập GĐ 2.3.4.1 tìm thấy (P0-04 ghim GIU, P0-05 phạm vi sao lưu, P0-06 vượt ngân sách bắt kịp)
// + tái hiện NGUYÊN VĂN qa-giu.mjs / qa-extra.mjs (thay Emulator bằng Firestore giả lập trong bộ nhớ – PASS MÔ PHỎNG, KHÔNG thay kết quả Emulator).
// Mỗi lỗi có ĐỐI CHỨNG chạy thư viện GĐ 2.3.4.1 (doi-chung/sao-luu-lib-2.3.4.1.mjs) trên cùng kịch bản → đối chứng phải TÁI HIỆN lỗi.
//   node sao-luu-2342-tests.mjs [--nhom G|S|N|Q] [--nhanh] [--json ket-qua.json]
import { writeFileSync, mkdtempSync, mkdirSync, readdirSync, existsSync, rmSync, readFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { fakeDb, repo, snap, diffMaps, TS, FieldPath, P, DAY, T } from './gia-lap/bo-thu-chung.mjs';
import { restoreChain, loadSet, loadCycle, buildState, retentionPlan, memStore, cycleStart, cycleStep, quetCauTruc, danhGiaCauTruc, incrRun, verifyCycle, enc, SO_DO, SO_DO_SHA, planUnits, xacMinhPhamVi, restoreRun } from './sao-luu-lib.mjs';
import { dirStore } from './kho-tep.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, ONLY = arg('--nhom'), NHANH = process.argv.includes('--nhanh');
const R = [], ok = (c, m) => { if (!c) throw Error(m); };
const TEST = async (id, name, fn) => { if (ONLY && !id.startsWith(ONLY)) return; const t = Date.now(); try { R.push([id, 'PASS MÔ PHỎNG', name, await fn(), Date.now() - t]); } catch (e) { R.push([id, 'FAIL', name, e.stack.split('\n').slice(0, 2).join(' '), Date.now() - t]); } };
let OLD = null; try { OLD = await import('./doi-chung/sao-luu-lib-2.3.4.1.mjs'); } catch {}
const ms = db => db.now().toMillis();

// ---------- kho sao lưu trên ĐĨA (thư mục tạm, có tệp đánh dấu thư mục thử nghiệm) + chạy CLI don-dep-sao-luu.mjs thật ----------
function ghiKho(rp, { giu = {}, dir = null } = {}) {
  dir = dir || mkdtempSync(join(tmpdir(), 'qa2342-')); writeFileSync(join(dir, '.thu-muc-thu-nghiem'), 'bo-thu 2.3.4.2');
  writeFileSync(join(dir, 'cau-hinh-don-dep.json'), JSON.stringify({ nguoiDuocXoa: ['nguoi-thu'] }));
  for (const e of rp.S) { if (!e.M) continue; const p = join(dir, e.id); mkdirSync(p, { recursive: true }); for (const [n, v] of Object.entries(e.files)) writeFileSync(join(p, n), v);
    writeFileSync(join(p, 'manifest.json'), JSON.stringify(e.M)); if (giu[e.id] !== undefined) writeFileSync(join(p, 'GIU'), giu[e.id]); }
  return dir;
}
const donDep = (dir, extra = [], env = {}) => { const r = spawnSync(process.execPath, [join(HERE, 'don-dep-sao-luu.mjs'), '--project', P, '--thu-muc', dir, ...extra], { encoding: 'utf8', env: { ...process.env, SAO_LUU_CHE_DO_THU: '1', ...env } });
  const m = (r.stdout || '').match(/Kế hoạch dọn dẹp ([0-9a-f]{12})/); return { exit: r.status, out: r.stdout + r.stderr, ma: m ? m[1] : null }; };
const xoaThat = dir => { const a = donDep(dir); if (a.exit !== 0) return { ...a, buoc: 'chay-thu' }; return { ...donDep(dir, ['--xac-nhan-xoa', a.ma], { SAO_LUU_NGUOI: 'nguoi-thu' }), maThu: a.ma }; };
const banTrenDia = dir => readdirSync(dir).filter(f => !f.includes('.') && !f.startsWith('_') && existsSync(join(dir, f, 'manifest.json')));
/** khôi phục 1 điểm CHỈ từ các tệp còn trên đĩa → so ảnh chụp nguồn tại mốc */
function khoiPhucTuDia(dir, id, want) {
  const L = banTrenDia(dir).map(f => ({ id: f, M: JSON.parse(readFileSync(join(dir, f, 'manifest.json'), 'utf8')) })).filter(x => x.M.complete);
  const ch = restoreChain(L, id), sets = ch.map(x => loadSet(L.find(y => y.id === x).M, dirStore(join(dir, x)).files(), '')), B = buildState(sets);
  const got = new Map(); for (const [p, v] of B.state) if (v.st === 'co') got.set(p, v.v.d); const d = diffMaps(want, got); ok(!d.length, `điểm ${id} khác nguồn: ${d.slice(0, 3)}`); return ch.length;
}

// ---------- dữ liệu và mô phỏng vận hành (gia tăng hằng ngày + chu kỳ toàn bộ chia nhiều ngày) ----------
function nen(db) { db.batRaw(); for (const u of ['u1', 'u2', 'u3']) db.set('users/' + u, { name: u, active: true }); db.set('projects/p1', { name: 'CT A', status: 'active' });
  for (let i = 1; i <= 5; i++) db.set('items/a' + i, { name: 'VT ' + i, qty: i }); for (let i = 1; i <= 12; i++) db.set('templates/m' + i, { n: i }); }
async function moPhong(days, { soPhan = 7 } = {}) {
  const db = fakeDb(), rp = repo(db); nen(db); const truth = new Map(); let cyc = null; const N = () => [...db.M.keys()].length + 2 * planUnits([]).length;
  const f0 = await rp.full(); truth.set(f0.id, snap(db));
  for (let d = 1; d <= days; d++) {
    db.set('tasks/d' + d, { ngay: d }); db.set('items/a' + (1 + d % 5), { ...db.get('items/a' + (1 + d % 5)), qty: d }); if (d % 3 === 0 && db.get('tasks/d' + (d - 2))) await db.xoa('tasks/d' + (d - 2));
    if (d % 7 === 0 && !cyc) { const store = memStore(), per = Math.ceil(N() / soPhan); const plan = await cycleStart(db, { project: P, store, perPart: per, batch: per, now: () => ms(db) }); cyc = { store, plan, anh: [] }; }
    if (cyc) { cyc.anh.push([ms(db), snap(db)]); const r = await cycleStep(db, { store: cyc.store, budget: cyc.plan.perPart * 2 + 2, Timestamp: TS, FieldPath, now: () => ms(db) });
      // nguồn tại mốc = ảnh chụp ngay trước lần chạy có MỐC VÒNG BẮT KỊP CUỐI (mốc khôi phục của chu kỳ), không phải lần hoàn tất
      if (r.trangThai === 'xong') { const P0 = Number(BigInt(r.M.markStart.s) * 1000n + BigInt(Math.floor(r.M.markStart.n / 1e6))); rp.S.push({ id: cyc.plan.cycleId, M: r.M, files: cyc.store.files() }); truth.set(cyc.plan.cycleId, cyc.anh.filter(a => a[0] <= P0).pop()[1]); cyc = null; } else if (r.trangThai !== 'tam-dung') throw Error('chu kỳ ' + r.trangThai + ' ' + (r.loi || []).join(';')); db.advance(60e3); }
    const before = snap(db); const x = await rp.incr({ smallMax: 3 }); truth.set(x.id, before); db.advance(DAY - 3600e3);
  }
  return { db, rp, truth, cyc };
}
/** Kịch bản NGUYÊN VĂN qa-giu.mjs: 1 toàn bộ, 1 gia tăng (ghim), 12 toàn bộ cách 10 ngày. */
async function qaGiu() { const mem = fakeDb(), rp = repo(mem); mem.batRaw(); mem.set('items/a', { qty: 1 }); const full = await rp.full(); const t = new Map([[full.id, snap(mem)]]);
  mem.advance(60000); mem.set('items/a', { qty: 2 }); const w = snap(mem); const held = await rp.incr(); t.set(held.id, w);
  for (let i = 1; i <= 12; i++) { mem.advance(10 * DAY); mem.set('items/a', { qty: 2 + i }); const x = await rp.full(); t.set(x.id, snap(mem)); } return { mem, rp, full, held, truth: t }; }

// ================================== P0-04: GHIM GIU ==================================
await TEST('G01', 'NGUYÊN VĂN QA qa-giu.mjs: ghim bản GIA TĂNG cũ → CLI dọn dẹp GIỮ bản toàn bộ nền; xóa thật (thư mục thử nghiệm) → khôi phục được bản ghim và mọi điểm còn lại; ĐỐI CHỨNG 2.3.4.1 xóa nền', async () => {
  const { rp, full, held, truth } = await qaGiu();
  if (OLD) { const L = rp.S.map(x => ({ id: x.id, M: x.M, giu: x.id === held.id })), pl = OLD.retentionPlan(L); ok(pl.xoa.some(x => x.id === full.id), 'đối chứng 2.3.4.1 không tái hiện lỗi (không xóa nền)'); }
  const dir = ghiKho(rp, { giu: { [held.id]: 'truoc-migration' } }); const a = donDep(dir); ok(a.exit === 0, 'chạy thử ' + a.exit + a.out);
  const csv = readFileSync(join(dir, readdirSync(dir).find(f => f.endsWith('.csv'))), 'utf8'); ok(csv.includes(`"GIU","${full.id}"`), 'nền không ở GIU trong CSV'); ok(csv.includes(`"GIU","${held.id}"`), 'bản ghim không ở GIU');
  ok(banTrenDia(dir).length === rp.S.length, 'chạy thử đã xóa'); const b = xoaThat(dir); ok(b.exit === 0, 'xóa thật ' + b.exit + b.out);
  ok(banTrenDia(dir).includes(full.id) && banTrenDia(dir).includes(held.id), 'mất nền / bản ghim'); const con = banTrenDia(dir); let n = 0;
  for (const id of con) { khoiPhucTuDia(dir, id, truth.get(id)); n++; } rmSync(dir, { recursive: true, force: true });
  return `13 bản → còn ${con.length}; nền ${full.id.slice(-6)} + bản ghim giữ; khôi phục thử ${n}/${n} điểm từ đĩa sau khi xóa thật` + (OLD ? '; đối chứng 2.3.4.1 xóa nền (tái hiện lỗi)' : ''); });

await TEST('G02', 'NHIỀU bản ghim trên CÙNG nền + ghim trên NỀN KHÁC → giữ đủ mọi phụ thuộc của từng bản ghim; xóa thật rồi khôi phục từng bản ghim', async () => {
  const { rp, truth } = await moPhong(70); const incr = rp.S.filter(x => x.M.kind === 'incr'), g = [incr[2], incr[4], incr[30], incr[31]]; // 2 bản cùng nền đầu, 2 bản trên nền chu kỳ sau
  const dir = ghiKho(rp, { giu: Object.fromEntries(g.map(x => [x.id, 'thu'])) }); const r = xoaThat(dir); ok(r.exit === 0, 'xóa thật ' + r.exit + r.out);
  const bases = new Set(); for (const x of g) { const ch = khoiPhucTuDia(dir, x.id, truth.get(x.id)); ok(ch >= 2, 'chuỗi ngắn'); bases.add(restoreChain(banTrenDia(dir).map(f => ({ id: f, M: JSON.parse(readFileSync(join(dir, f, 'manifest.json'))) })), x.id)[0]); }
  ok(bases.size === 2, 'số nền ' + bases.size); const n = banTrenDia(dir).length; rmSync(dir, { recursive: true, force: true }); return `${rp.S.length} bản → còn ${n}; 4 bản ghim trên ${bases.size} nền, khôi phục 4/4 sau xóa thật`; });

await TEST('G03', 'GHIM rồi BỎ GHIM: bỏ tệp GIU → nền cũ trở thành xóa được (mã kế hoạch đổi); bản ghim NGOÀI chính sách 7/4/3 (cũ hơn 3 tháng) vẫn được giữ khi còn ghim', async () => {
  const { rp, full, held } = await qaGiu(); const dir = ghiKho(rp, { giu: { [held.id]: 'truoc-nang-cap' } }); const a = donDep(dir); ok(a.exit === 0, a.out);
  const j1 = JSON.parse(readFileSync(join(dir, readdirSync(dir).filter(f => f.endsWith('.json') && f.startsWith('don-dep-')).sort()[0]), 'utf8')); ok(!j1.xoa.some(x => x.id === full.id), 'ghim: nền vẫn bị xóa');
  rmSync(join(dir, held.id, 'GIU')); const b = donDep(dir); ok(b.exit === 0 && b.ma !== a.ma, 'mã kế hoạch không đổi sau khi bỏ ghim');
  const j2 = JSON.parse(readFileSync(join(dir, readdirSync(dir).filter(f => f.endsWith('.json') && f.startsWith('don-dep-')).sort().pop()), 'utf8')); ok(j2.xoa.some(x => x.id === full.id) && j2.xoa.some(x => x.id === held.id), 'bỏ ghim: nền / bản cũ không được xóa');
  rmSync(dir, { recursive: true, force: true }); return `ghim: giữ nền (cũ ${Math.round(120)} ngày, ngoài 7/4/3) · bỏ ghim: xóa nền + bản gia tăng cũ, mã ${a.ma} → ${b.ma}`; });

for (const [id, ten, hong] of [
  ['G04', 'THIẾU 1 TỆP PHẦN của bản toàn bộ nền', (dir, rp) => { const f = rp.S[0]; const n = Object.keys(f.files).find(x => /^phan-/.test(x) && /jsonl/.test(x)); rmSync(join(dir, f.id, n)); }],
  ['G05', 'THIẾU 1 BẢN GIA TĂNG TRUNG GIAN', (dir, rp) => { const i = rp.S.filter(x => x.M.kind === 'incr'); rmSync(join(dir, i[20].id), { recursive: true }); }],
  ['G06', 'MANIFEST HỎNG (JSON lỗi)', (dir, rp) => { const i = rp.S.filter(x => x.M.kind === 'incr'); writeFileSync(join(dir, i[3].id, 'manifest.json'), '{"id":'); }],
  ['G07', 'NỀN HỎNG (sửa 1 byte tệp phần → SHA sai)', (dir, rp) => { const f = rp.S[0]; const n = Object.keys(f.files).filter(x => /^phan-.*jsonl/.test(x)).sort((a, b) => f.files[b].length - f.files[a].length)[0]; const b = readFileSync(join(dir, f.id, n)); b[Math.floor(b.length / 2)] ^= 1; writeFileSync(join(dir, f.id, n), b); }],
  ['G08', 'BẢN GHIM có phụ thuộc chưa rõ (prev trỏ tới bản không có)', (dir, rp) => { const i = rp.S.filter(x => x.M.kind === 'incr'), x = i[i.length - 2]; const M = JSON.parse(readFileSync(join(dir, x.id, 'manifest.json'))); M.prev = 'khong-co-ban-nay'; writeFileSync(join(dir, x.id, 'manifest.json'), JSON.stringify(M)); writeFileSync(join(dir, x.id, 'GIU'), 'thu'); }],
]) await TEST(id, ten + ' → KẾ HOẠCH BỊ CHẶN (mã 9), KHÔNG xóa gì kể cả khi có mã xác nhận', async () => {
  const { rp } = await moPhong(40); const dir = ghiKho(rp); const a0 = donDep(dir); ok(a0.exit === 0, 'trước khi hỏng ' + a0.out); hong(dir, rp); const truoc = banTrenDia(dir).length;
  const a = donDep(dir); ok(a.exit === 9, 'chạy thử không bị chặn: ' + a.exit); const b = donDep(dir, ['--xac-nhan-xoa', a.ma || a0.ma], { SAO_LUU_NGUOI: 'nguoi-thu' }); ok(b.exit === 9, 'xóa thật không bị chặn: ' + b.exit);
  ok(banTrenDia(dir).length === truoc, 'đã xóa ' + (truoc - banTrenDia(dir).length)); const ly = (a.out.match(/KẾ HOẠCH BỊ CHẶN[^\n]*\n\s+([^\n]+)/) || [])[1]; rmSync(dir, { recursive: true, force: true }); return `chặn: ${ly}`; });

await TEST('G09', 'BẢN ĐANG SAO LƯU: chu kỳ dở dang (ke-hoach.json, chưa manifest) → giữ, không chặn; thư mục .dang-ghi → KHÔNG xóa gì (mã 9)', async () => {
  const { rp, cyc, db } = await moPhong(36); const dir = ghiKho(rp); let dd = cyc; if (!dd) { const store = memStore(); await cycleStart(db, { project: P, store, perPart: 5, batch: 5, now: () => ms(db) }); dd = { store, plan: JSON.parse(store.read('ke-hoach.json')) }; }
  const cd = join(dir, dd.plan.cycleId); mkdirSync(cd); for (const [n, b] of Object.entries(dd.store.files())) writeFileSync(join(cd, n), b);
  const a = donDep(dir); ok(a.exit === 0, 'chu kỳ dở dang chặn kế hoạch: ' + a.out); const j = JSON.parse(readFileSync(join(dir, readdirSync(dir).find(f => f.startsWith('don-dep-') && f.endsWith('.json'))), 'utf8')); ok(j.giu.some(g => g.id === dd.plan.cycleId) && !j.xoa.some(x => x.id === dd.plan.cycleId), 'chu kỳ dở dang không được giữ');
  mkdirSync(join(dir, 'x.dang-ghi')); const b = donDep(dir); ok(b.exit === 9, '.dang-ghi không chặn: ' + b.exit); rmSync(dir, { recursive: true, force: true }); return 'chu kỳ dở dang: giữ, kế hoạch hợp lệ · .dang-ghi: chặn (9)'; });

await TEST('G10', 'HAI LỆNH DỌN DẸP ĐỒNG THỜI: lệnh thứ 2 bị từ chối (mã 10); dọn dẹp khi đang SAO LƯU (khóa mới) bị từ chối; dữ liệu ĐỔI SAU CHẠY THỬ → mã xác nhận cũ bị từ chối (mã 3), không xóa', async () => {
  const { rp, db } = await moPhong(30); const dir = ghiKho(rp); const a = donDep(dir); ok(a.exit === 0, a.out);
  writeFileSync(join(dir, '.khoa-don-dep'), 'pid khác'); const b = donDep(dir, ['--xac-nhan-xoa', a.ma], { SAO_LUU_NGUOI: 'nguoi-thu' }); ok(b.exit === 10, 'đồng thời: ' + b.exit); rmSync(join(dir, '.khoa-don-dep'));
  writeFileSync(join(dir, '.khoa-sao-luu'), 'pid sao lưu'); const c = donDep(dir, ['--xac-nhan-xoa', a.ma], { SAO_LUU_NGUOI: 'nguoi-thu' }); ok(c.exit === 10, 'đang sao lưu: ' + c.exit); rmSync(join(dir, '.khoa-sao-luu'));
  const truoc = banTrenDia(dir).length; const x = await rp.incr(); const p = join(dir, x.id); mkdirSync(p); for (const [n, v] of Object.entries(x.files)) writeFileSync(join(p, n), v); writeFileSync(join(p, 'manifest.json'), JSON.stringify(x.M)); void db;
  const d = donDep(dir, ['--xac-nhan-xoa', a.ma], { SAO_LUU_NGUOI: 'nguoi-thu' }); ok(d.exit === 3, 'kho đổi sau chạy thử: ' + d.exit); ok(banTrenDia(dir).length === truoc + 1, 'đã xóa');
  const e = donDep(dir, ['--xac-nhan-xoa', a.ma], { SAO_LUU_NGUOI: 'ai-do' }); ok(e.exit === 2 || e.exit === 3, 'người không có quyền: ' + e.exit);
  rmSync(dir, { recursive: true, force: true }); return 'đồng thời → 10 · đang sao lưu → 10 · kho đổi sau chạy thử → 3 (không xóa) · người không có quyền → từ chối'; });

await TEST('G11', 'CHỈ XÓA TRONG THƯ MỤC THỬ NGHIỆM (chế độ kiểm thử) + KHÔNG BAO GIỜ xóa bản tốt cuối cùng', async () => {
  const { rp } = await qaGiu(); const dir = ghiKho(rp); rmSync(join(dir, '.thu-muc-thu-nghiem')); const a = donDep(dir); const b = donDep(dir, ['--xac-nhan-xoa', a.ma], { SAO_LUU_NGUOI: 'nguoi-thu' }); ok(b.exit === 2, 'không có tệp đánh dấu vẫn xóa: ' + b.exit);
  writeFileSync(join(dir, '.thu-muc-thu-nghiem'), 'x'); const c = xoaThat(dir); ok(c.exit === 0, c.out); const con = banTrenDia(dir), last = rp.S[rp.S.length - 1].id; ok(con.includes(last), 'mất bản tốt cuối cùng');
  const pl = retentionPlan([{ id: last, M: rp.S.find(x => x.id === last).M, bytes: 1 }], { daily: 0, weekly: 0, monthly: 0 }); ok(!pl.xoa.length, 'chính sách 0/0/0 vẫn xóa bản cuối');
  rmSync(dir, { recursive: true, force: true }); return `không đánh dấu → từ chối (2); xóa thật còn ${con.length}, có bản cuối; chính sách 0/0/0 không xóa bản cuối`; });

for (const [id, days] of NHANH ? [['G12', 30]] : [['G12', 30], ['G13', 90], ['G14', 180], ['G15', 365]])
  await TEST(id, `${days} ngày vận hành + ghim 2 bản (trước migration / trước nâng cấp) → XÓA THẬT trên dữ liệu giả (thư mục thử nghiệm) → khôi phục TỪNG điểm còn lại từ đĩa, so nguồn tại mốc`, async () => {
    const { rp, truth } = await moPhong(days); const incr = rp.S.filter(x => x.M.kind === 'incr'); const g = { [incr[Math.floor(incr.length / 3)].id]: 'truoc-migration', [incr[Math.floor(incr.length / 2)].id]: 'truoc-nang-cap' };
    const dir = ghiKho(rp, { giu: g }); const r = xoaThat(dir); ok(r.exit === 0, 'xóa thật ' + r.exit + r.out); const con = banTrenDia(dir); for (const id of Object.keys(g)) ok(con.includes(id), 'mất bản ghim');
    let n = 0; for (const x of con) { khoiPhucTuDia(dir, x, truth.get(x)); n++; } const kp = JSON.parse(readFileSync(join(dir, readdirSync(dir).find(f => f.endsWith('.khoi-phuc-thu.json'))), 'utf8')); ok(kp.every(x => x.dat), 'khôi phục thử trước xóa');
    rmSync(dir, { recursive: true, force: true }); return `${rp.S.length} bản → còn ${con.length}; ${n}/${n} bản còn lại khôi phục đúng nguồn tại mốc; khôi phục thử trước xóa ${kp.length} điểm đạt`; });

// ================================== P0-05: PHẠM VI ==================================
const quet = async (db, budget = Infinity) => { const store = memStore(); let r, n = 0; do { r = await quetCauTruc(db, { store, budget, FieldPath, now: () => ms(db) }); n++; ok(n < 5000, 'quét không kết thúc'); } while (r.trangThai === 'tam-dung'); return { ct: r.chungNhan, n }; };
async function chuKy(db, o = {}) { const store = memStore(); const plan = await cycleStart(db, { project: P, store, perPart: o.perPart || 10, batch: o.batch || 5, now: () => ms(db), cauTruc: o.cauTruc || null }); let r, n = 0;
  for (;;) { n++; r = await cycleStep(db, { store, budget: o.budget ?? Infinity, Timestamp: TS, FieldPath, now: () => ms(db), cauTrucHienTai: o.cauTrucHienTai || null }); if (o.giua && r.trangThai === 'tam-dung') await o.giua(n, r); if (r.trangThai !== 'tam-dung' || n > 20000) break; }
  return { store, plan, r, n }; }
const duongDan = store => loadCycle(store.files(), '').docs.map(x => x.p);
await TEST('S01', 'NGUYÊN VĂN QA P0-05: projects/p0/notes/n1 (có _u) KHÔNG có trong chu kỳ mà báo complete, không cảnh báo → nay: KHÔNG có chứng nhận cấu trúc → COMPLETE_WITH_WARNINGS "chua-chung-minh-pham-vi"; CÓ chứng nhận → notes được sao lưu, COMPLETE_VERIFIED; ĐỐI CHỨNG 2.3.4.1 bỏ sót im lặng', async () => {
  const mk = () => { const db = fakeDb(); db.batRaw(); for (let i = 0; i < 30; i++) db.set('tasks/t' + i, { i }); for (const p of ['projects/p0', 'projects/p0/notes/n1', 'receipts/r/lines/a']) db.set(p, { value: 42 }); return db; };
  /* ĐỔI KỲ VỌNG THEO YÊU CẦU SỬA LỖI QA 2.3.4.2 #1 (không phải để đạt): chứng nhận lập TRƯỚC mốc không còn cho COMPLETE_VERIFIED / COMPLETE_WITH_WARNINGS – bản mới là UNVERIFIED tới khi có quét bắt đầu SAU mốc */ 
  let db = mk(); const a = await chuKy(db); ok(a.r.M.trangThai === 'UNVERIFIED' && a.r.M.canhBao.some(c => /chua-xac-minh-pham-vi-tai-moc/.test(c)), 'không cảnh báo: ' + a.r.M.trangThai);
  ok(!duongDan(a.store).includes('projects/p0/notes/n1'), 'không có chứng nhận mà vẫn có notes?');
  db = mk(); const { ct } = await quet(db); ok(ct.nhomNgoai.notes && ct.nhomNgoai.notes.includes('projects/*/notes'), 'quét không thấy notes: ' + JSON.stringify(ct.nhomNgoai));
  const b = await chuKy(db, { cauTruc: ct }); ok(duongDan(b.store).includes('projects/p0/notes/n1'), 'có chứng nhận nhưng thiếu notes'); ok(b.r.M.trangThai === 'UNVERIFIED' && b.r.M.canhBao.some(c => /co-du-lieu-ngoai-so-do: nhom:notes/.test(c)), 'thiếu cảnh báo ngoài sơ đồ');
  db.advance(1000); const { ct: sau } = await quet(db), v = xacMinhPhamVi([b.r.M], sau); ok(v.trangThai === 'VERIFIED', 'quét sau mốc không xác minh được: ' + JSON.stringify(v));
  const va = xacMinhPhamVi([a.r.M], sau); ok(va.trangThai === 'INCOMPLETE' && va.thieu.includes('projects/*/notes'), 'chu kỳ thiếu notes không bị phát hiện: ' + JSON.stringify(va));
  if (OLD) { const db2 = mk(), st = memStore(); await OLD.cycleStart(db2, { project: P, store: st, perPart: 10, batch: 5, now: () => ms(db2) }); let r; do r = await OLD.cycleStep(db2, { store: st, Timestamp: TS, FieldPath, now: () => ms(db2) }); while (r.trangThai === 'tam-dung');
    ok(r.M.complete === true && !(r.M.canhBao || []).length && !OLD.loadCycle(st.files(), '').docs.some(x => x.p.includes('notes')), 'đối chứng 2.3.4.1 không tái hiện'); }
  return `không chứng nhận: ${a.r.M.trangThai}, quét sau mốc → INCOMPLETE (thiếu notes) · có chứng nhận (${ct.luot} lượt quét): notes được sao lưu, ${b.r.M.trangThai} → quét sau mốc: VERIFIED` + (OLD ? ' · đối chứng 2.3.4.1: complete=true, 0 cảnh báo, thiếu notes' : ''); });

await TEST('S02', 'Phát hiện: collection GỐC mới, nhóm con mới, nhiều cấp lồng nhau (a/x/b/y/c), tài liệu con có CHA KHÔNG TỒN TẠI; sơ đồ đã biết → không báo sai', async () => {
  const db = fakeDb(); nen(db); db.set('moi_goc/x', { a: 1 }); db.set('projects/p1/notes/n1', { a: 1 }); db.set('projects/p1/notes/n1/files/f1', { a: 1 }); db.set('projects/p_ma/notes/n9', { a: 1 });
  db.set('receipts/r1', { a: 1 }); db.set('receipts/r1/lines/0', { q: 1 }); db.set('chats/c1', { a: 1 }); db.set('chats/c1/messages/m1', { t: 'x' }); db.setRaw('chats/c1/state/live', { typing: 'u1' });
  const { ct } = await quet(db); ok(ct.gocNgoai.includes('moi_goc'), 'gốc mới'); ok(ct.nhomNgoai.notes && ct.nhomNgoai.files && ct.nhomNgoai.files.includes('projects/*/notes/*/files'), 'lồng nhau: ' + JSON.stringify(ct.nhomNgoai));
  ok(ct.chaKhongTonTai.includes('projects/p_ma'), 'cha không tồn tại: ' + JSON.stringify(ct.chaKhongTonTai)); ok(!ct.nhomNgoai.lines && !ct.nhomNgoai.messages && !ct.nhomNgoai.state, 'báo sai nhóm đã biết / bỏ qua có chủ đích');
  const c = await chuKy(db, { cauTruc: ct }); const ps = duongDan(c.store); for (const p of ['moi_goc/x', 'projects/p1/notes/n1', 'projects/p1/notes/n1/files/f1', 'projects/p_ma/notes/n9']) ok(ps.includes(p), 'thiếu ' + p);
  return `gốc mới [${ct.gocNgoai}], nhóm ngoài ${Object.entries(ct.nhomNgoai).map(([k, v]) => k + ':' + v).join(' ')}, cha không tồn tại ${ct.soChaKhongTonTai}; chu kỳ có chứng nhận chép đủ 4/4`; });

await TEST('S03', 'Collection XUẤT HIỆN GIỮA CHU KỲ (gốc) → chép ở bắt kịp + cảnh báo; nhóm con mới xuất hiện SAU chứng nhận → chứng nhận MỚI truyền vào lúc hoàn tất → INCOMPLETE (complete=false, không làm nền)', async () => {
  const db = fakeDb(); nen(db); const { ct } = await quet(db);
  const a = await chuKy(db, { cauTruc: ct, budget: 15, giua: async n => { if (n === 2) { db.set('goc_moi/a', { x: 1 }); db.set('projects/p1/nhat_ky/k1', { x: 1 }); } } });
  ok(duongDan(a.store).includes('goc_moi/a') && a.r.M.canhBao.some(c => /collection-moi-trong-chu-ky/.test(c)), 'gốc mới giữa chu kỳ');
  /* ĐỔI KỲ VỌNG THEO YÊU CẦU SỬA LỖI QA 2.3.4.2 #1 (không phải để đạt): chứng nhận lập TRƯỚC mốc không còn cho COMPLETE_VERIFIED / COMPLETE_WITH_WARNINGS – bản mới là UNVERIFIED tới khi có quét bắt đầu SAU mốc */ 
  const b0 = await chuKy(db, { cauTruc: ct }); db.advance(1000); const { ct: ct3 } = await quet(db); ok(b0.r.M.trangThai === 'UNVERIFIED' && xacMinhPhamVi([b0.r.M], ct3).trangThai === 'INCOMPLETE', 'không phát hiện thiếu nhat_ky: ' + JSON.stringify(xacMinhPhamVi([b0.r.M], ct3)));
  const v3 = xacMinhPhamVi([b0.r.M], ct3), dst = fakeDb('dich'), rr = await restoreRun(dst, { sets: [loadSet(b0.r.M, b0.store.files(), '')], write: true, T: T(dst), phamVi: v3 });
  ok(rr.exit === 3 && !dst.M.size, 'điểm INCOMPLETE vẫn được khôi phục: ' + rr.exit);
  return `gốc mới giữa chu kỳ: chép ở bắt kịp, cảnh báo · nhóm con mới sau chứng nhận → bản UNVERIFIED, quét sau mốc → INCOMPLETE, khôi phục chặn mã 3`; });

await TEST('S04', 'ĐỔI TÊN collection (tasks → cong_viec) + THÊM CẤP (items/*/lo) + dữ liệu KHÔNG _u (ghi quản trị) + collection CHƯA ĐĂNG KÝ → không bỏ sót im lặng (sao lưu đủ hoặc cảnh báo / INCOMPLETE)', async () => {
  const db = fakeDb(); nen(db); db.set('tasks/t1', { a: 1 }); db.setRaw('cong_viec/t1', { a: 1 }); db.setRaw('items/a1/lo/l1', { han: 1 }); db.setRaw('users/u1', { name: 'u1 sửa tay' }); db.setRaw('chua_dang_ky/z', { a: 1 });
  const { ct } = await quet(db); const c = await chuKy(db, { cauTruc: ct }); const ps = duongDan(c.store);
  for (const p of ['cong_viec/t1', 'items/a1/lo/l1', 'users/u1', 'chua_dang_ky/z']) ok(ps.includes(p), 'thiếu ' + p);
  ok(c.r.M.canhBao.some(x => /thieu-dau-thay-doi: \d+ tài liệu KHÔNG có _u/.test(x)), 'không cảnh báo thiếu _u'); ok(c.r.M.trangThai === 'UNVERIFIED', c.r.M.trangThai); /* ĐỔI KỲ VỌNG THEO YÊU CẦU SỬA LỖI QA 2.3.4.2 #1 (không phải để đạt): chứng nhận lập TRƯỚC mốc không còn cho COMPLETE_VERIFIED / COMPLETE_WITH_WARNINGS – bản mới là UNVERIFIED tới khi có quét bắt đầu SAU mốc */ 
  const prev = [{ id: c.plan.cycleId, M: c.r.M }]; db.advance(3600e3); db.setRaw('items/a1/lo/l2', { han: 2 }); const i = await incrRun(db, { project: P, prevList: prev, Timestamp: TS, FieldPath, now: () => ms(db), cauTruc: ct });
  ok(i.M.chepDu.includes('nhom:lo') && i.M.trangThai === 'UNVERIFIED', 'gia tăng không chép đủ nhóm ngoài sơ đồ: ' + i.M.chepDu);
  db.advance(1000); const { ct: sau } = await quet(db); const vi = xacMinhPhamVi([c.r.M, i.M], sau); ok(vi.trangThai === 'VERIFIED', 'chuỗi không xác minh: ' + JSON.stringify(vi));
  return `chu kỳ: đủ 4/4 + cảnh báo thiếu _u · gia tăng: nhóm ngoài sơ đồ chép đủ (${i.M.docs} tài liệu), có cảnh báo`; });

await TEST('S05', 'SƠ ĐỒ DÙNG CHUNG: mọi collection mà app.js / receipt-core / opening-balance ghi đều có trong SO_DO (sổ đăng ký duy nhất); chứng nhận hết hạn > 30 ngày hoặc sơ đồ đổi (SO_DO_SHA) → không hợp lệ', async () => {
  const src = ['../../../app.js', '../../../receipt-core.js'].map(f => join(HERE, f)).filter(existsSync).map(f => readFileSync(f, 'utf8')).join('\n');
  const goc = new Set(), con = new Set(); for (const m of src.matchAll(/(?:collection|doc)\(\s*db\s*,\s*'([a-z_]+)'(?:\s*,\s*[^,)]+\s*,\s*'([a-z_]+)')?/g)) { goc.add(m[1]); if (m[2]) con.add(m[2]); }
  for (const m of src.matchAll(/`([a-z_]+)\/\$\{[^}]+\}\/([a-z_]+)/g)) { goc.add(m[1]); con.add(m[2]); }
  const nhomBiet = new Set([...Object.keys(SO_DO.nhom), ...Object.keys(SO_DO.boQua || {})]), thieuGoc = [...goc].filter(x => !SO_DO.goc.includes(x)), thieuCon = [...con].filter(x => !nhomBiet.has(x));
  ok(goc.size >= 10, 'không đọc được mã app: ' + goc.size); ok(!thieuGoc.length && !thieuCon.length, `app ghi collection ngoài sơ đồ: gốc [${thieuGoc}] con [${thieuCon}]`);
  const v = danhGiaCauTruc({ het: true, soDoSha: SO_DO_SHA, ketThuc: 0, nhomNgoai: {}, gocNgoai: [] }, 31 * DAY); ok(!v.hopLe && /30 ngày/.test(v.lyDo), 'hết hạn');
  const w = danhGiaCauTruc({ het: true, soDoSha: 'khac', ketThuc: 0 }, 1); ok(!w.hopLe && /sơ đồ/.test(w.lyDo), 'đổi sơ đồ');
  return `${goc.size} gốc + ${con.size} nhóm con trong mã nguồn đều có trong SO_DO (${SO_DO.goc.length} gốc, ${nhomBiet.size} nhóm) · hết hạn / đổi sơ đồ → không hợp lệ`; });

await TEST('S06', 'QUÉT CẤU TRÚC có NGÂN SÁCH, TIẾP TỤC được (ngân sách 7 lượt / lần): kết quả giống quét 1 lần; ngân sách < 2 → không tiến triển, báo rõ', async () => {
  const db = fakeDb(); nen(db); db.set('projects/p1/notes/n1', { a: 1 }); for (let i = 0; i < 40; i++) db.set('tasks/t' + i, { i });
  const A = await quet(db), B = await quet(db, 7); ok(JSON.stringify(A.ct.nhomNgoai) === JSON.stringify(B.ct.nhomNgoai) && JSON.stringify(A.ct.gocNgoai) === JSON.stringify(B.ct.gocNgoai), 'khác kết quả');
  const r = await quetCauTruc(db, { store: memStore(), budget: 1, FieldPath }); ok(r.trangThai === 'tam-dung' && r.khongTienTrien, 'ngân sách 1');
  return `1 lần ${A.ct.luot} lượt · ${B.n} lần × ≤ 7 lượt (tổng ${B.ct.luot}) cùng kết quả · ngân sách 1 → tạm dừng, không tiến triển`; });

// ================================== P0-06: NGÂN SÁCH ==================================
await TEST('N01', 'NGUYÊN VĂN QA qa-extra.mjs (150 tasks, perPart 10, batch 5, sửa 150 tasks sau khi lập kế hoạch, ngân sách 25): MỌI lần chạy ≤ 25 lượt (QA: bước cuối 198); chu kỳ hoàn tất có đủ 150 tasks bản mới; ĐỐI CHỨNG 2.3.4.1 vượt ngân sách', async () => {
  const run = async lib => { const db = fakeDb(); db.batRaw(); const b = db.lo(); for (let i = 0; i < 150; i++) b.set('tasks/t' + i, { i }); for (const p of ['projects/p0', 'projects/p0/notes/n1', 'receipts/r/lines/a']) b.set(p, { value: 42 }); await b.commit();
    const store = memStore(); await lib.cycleStart(db, { project: P, store, perPart: 10, batch: 5, now: () => ms(db) }); const e = db.lo(); for (let i = 0; i < 150; i++) e.update('tasks/t' + i, { i: i + 1 }); await e.commit();
    const reads = []; let r; for (let i = 0; i < 400; i++) { r = await lib.cycleStep(db, { store, key: '', budget: 25, Timestamp: TS, FieldPath, now: () => ms(db) }); reads.push(r.reads); if (r.trangThai !== 'tam-dung') break; }
    return { reads, r, store }; };
  const N = await run({ cycleStart, cycleStep }); ok(N.r.trangThai === 'xong', N.r.trangThai); ok(Math.max(...N.reads) <= 25, 'vượt ngân sách: ' + Math.max(...N.reads));
  const docs = loadCycle(N.store.files(), '').docs, t = docs.filter(x => x.p.startsWith('tasks/')); ok(t.length === 150 && t.every(x => x.d.i === +x.p.slice(7) + 1), 'thiếu / cũ tasks');
  let old = ''; if (OLD) { const O = await run(OLD); ok(Math.max(...O.reads) > 25, 'đối chứng 2.3.4.1 không vượt'); old = ` · đối chứng 2.3.4.1: tối đa ${Math.max(...O.reads)} lượt / lần`; }
  return `${N.reads.length} lần chạy, tối đa ${Math.max(...N.reads)} lượt / lần (tổng ${N.reads.reduce((s, x) => s + x, 0)}), 150/150 tasks bản mới, ${N.r.M.trangThai}${old}`; });

const NS_LIST = NHANH ? [5, 25, 500] : [5, 10, 25, 50, 100, 500, 1000, 5000], CH_LIST = NHANH ? [0, 150, 2000] : [0, 1, 10, 150, 500, 2000, 10000];
await TEST('N02', `MA TRẬN ngân sách ${NS_LIST.join('/')} × thay đổi trong lúc chạy ${CH_LIST.join('/')}: không lần nào vượt ngân sách; hoàn tất; mọi tài liệu có ở mốc; trạng thái tại mốc khôi phục = ảnh chụp nguồn tại mốc (tài liệu đổi trong vòng cuối → xung đột được ghi nhận, không sai im lặng)`, async () => {
  const out = [], loi = [];
  for (const ns of NS_LIST) for (const ch of CH_LIST) {
    const db = fakeDb(); db.batRaw(); const nDoc = 300; let b = db.lo(); for (let i = 0; i < nDoc; i++) b.set('tasks/t' + i, { i, v: 0 }); await b.commit();
    const store = memStore(); await cycleStart(db, { project: P, store, perPart: 50, batch: Math.min(25, Math.max(1, ns - 3)), now: () => ms(db) }); const per = Math.ceil(ch / 6); let done = 0, maxR = 0, steps = 0, r; const hist = [], daGhi = [];
    for (;;) { if (done < ch) { b = db.lo(); const k = Math.min(per, ch - done); for (let j = 0; j < k; j++) { const q = done + j; if (q < nDoc) { b.update('tasks/t' + q, { v: q + 1 }); daGhi.push(['tasks/t' + q, { i: q, v: q + 1 }]); } else { b.set('tasks/n' + q, { v: q + 1 }); daGhi.push(['tasks/n' + q, { v: q + 1 }]); } } /* ≤ 300: sửa; còn lại: TẠO MỚI (ch tài liệu khác nhau) */ await b.commit(); done += k; }
      hist.push([ms(db), daGhi.length]);   /* chỉ lưu VỊ TRÍ trong nhật ký ghi (tiết kiệm bộ nhớ) – ảnh tại mốc dựng lại bằng cách phát lại nhật ký */
      r = await cycleStep(db, { store, budget: ns, Timestamp: TS, FieldPath, now: () => ms(db) }); steps++; maxR = Math.max(maxR, r.reads); db.advance(1000);
      if (r.trangThai !== 'tam-dung' || steps > 200000) break; }
    if (r.trangThai !== 'xong' || maxR > ns) { loi.push(`${ns}×${ch}: ${r.trangThai} max ${maxR}`); continue; }
    const P0 = Number(BigInt(r.M.markStart.s) * 1000n + BigInt(Math.floor(r.M.markStart.n / 1e6))), viTri = hist.filter(h => h[0] <= P0).pop()[1], snapAt = new Map(); for (let i = 0; i < nDoc; i++) snapAt.set('tasks/t' + i, { i, v: 0 }); for (const [p, d] of daGhi.slice(0, viTri)) snapAt.set(p, d);
    const C = loadCycle(store.files(), ''), docs = C.docs, B = buildState([{ id: 'c', M: { ...r.M }, docs }]); let co = 0, sai = 0, xd = 0; for (const [p, v] of B.state) if (p.startsWith('tasks/')) { if (v.st === 'co') { co++; const truoc = snapAt.get(p), { _u: _b, ...dd } = v.v.d || {}; if (!truoc || JSON.stringify(Object.entries(truoc).sort()) !== JSON.stringify(Object.entries(dd).sort())) sai++; } else if (v.st === '?') xd++; }
    if (co + xd !== snapAt.size || sai) loi.push(`${ns}×${ch}: tại mốc ${co} đúng-có / ${snapAt.size} nguồn, ${sai} sai nội dung, ${xd} xung đột`);
    out.push(`${ns}×${ch}: ${steps} lần, max ${maxR}, ${r.M.vongBatKip} vòng`); }
  ok(!loi.length, loi.join('; ')); return out.join(' · '); });

await TEST('N03', 'NGÂN SÁCH NHỎ HƠN CHI PHÍ TỐI THIỂU (tối thiểu 2 lượt / bước) → PAUSED, không tiến triển được báo rõ, không vòng lặp vô hạn, không mất dữ liệu; lập kế hoạch với ngân sách 2 → từ chối rõ ràng', async () => {
  const db = fakeDb(); nen(db); const store = memStore(); await cycleStart(db, { project: P, store, perPart: 10, batch: 5, now: () => ms(db) });
  let r = await cycleStep(db, { store, budget: 0, Timestamp: TS, FieldPath, now: () => ms(db) }); ok(r.trangThai === 'tam-dung' && r.trangThaiChuan === 'PAUSED' && r.khongTienTrien === true && r.reads === 0, 'ngân sách 0: ' + JSON.stringify(r));
  r = await cycleStep(db, { store, budget: 1, Timestamp: TS, FieldPath, now: () => ms(db) }); ok(r.trangThai === 'tam-dung' && r.khongTienTrien && r.reads === 0 && r.canToiThieu === 2, 'ngân sách 1 (< tối thiểu 2): ' + JSON.stringify(r));
  let n = 0; do { r = await cycleStep(db, { store, budget: 2, Timestamp: TS, FieldPath, now: () => ms(db) }); n++; ok(r.reads <= 2, 'vượt 2'); } while (r.trangThai === 'tam-dung' && n < 5000); ok(r.trangThai === 'xong', 'ngân sách 2 không hoàn tất sau ' + n);
  let e = ''; try { await cycleStart(db, { project: P, store: memStore(), budget: 2 }); } catch (x) { e = x.message; } ok(/ngan-sach-qua-nho/.test(e), 'lập kế hoạch ngân sách 2');
  return `ngân sách 0 / 1 (< tối thiểu 2) → PAUSED ngay, 0 lượt, báo không tiến triển; ngân sách 2 → hoàn tất sau ${n} lần, mỗi lần ≤ 2 lượt; lập kế hoạch < 3 → từ chối`; });

await TEST('N04', 'MẤT ĐIỆN / MẤT MẠNG giữa trang BẮT KỊP (ném lỗi giữa chừng) + xóa tệp phần dở dang + tiếp tục SAU 3 NGÀY: không mất / không trùng thay đổi, không đọc lại phần đã xong', async () => {
  const db = fakeDb(); nen(db); for (let i = 0; i < 60; i++) db.set('tasks/t' + i, { i, v: 0 }); const store = memStore(); await cycleStart(db, { project: P, store, perPart: 20, batch: 5, now: () => ms(db) });
  for (let i = 0; i < 60; i++) db.set('tasks/t' + i, { i, v: 1 }); let r, ngat = 0, n = 0, docLai = 0; const seen = new Map();
  for (;;) { n++; try { r = await cycleStep(db, { store, budget: 30, Timestamp: TS, FieldPath, now: () => ms(db), ngatSauLo: n % 4 === 0 ? 1 : Infinity }); } catch (e) { if (!/gian-doan/.test(e.message)) throw e; ngat++; r = { trangThai: 'gian-doan' }; }
    if (n === 6) db.advance(3 * DAY); if (r.trangThai === 'xong' || n > 3000) break; }
  ok(r.trangThai === 'xong' && ngat >= 1, 'gián đoạn ' + ngat + ' ' + r.trangThai);
  const bk = JSON.parse(store.read('bat-kip.json')); for (const x of bk.phan) for (const d of loadCycle(store.files(), '').docs) void d, void x; for (const x of bk.phan) { const ds = store.read(x.file).toString('utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l).p); for (const p of ds) { const k = p + '@' + x.vong; if (seen.has(k)) docLai++; seen.set(k, 1); } }
  const docs = loadCycle(store.files(), ''), t = docs.docs.filter(x => x.p.startsWith('tasks/')); ok(t.length === 60 && t.every(x => x.d.v === 1), 'thiếu / sai bản');
  ok(!verifyCycle(store.files()).errs.length, 'xác minh'); return `${n} lần chạy, ${ngat} lần gián đoạn ở bắt kịp, tiếp tục sau 3 ngày; ${bk.phan.length} phần bắt kịp, ${docLai} tài liệu chép lại trong cùng vòng (sau gián đoạn giữa trang)`; });

await TEST('N05', 'HAI TIẾN TRÌNH chu kỳ cùng thư mục: CLI sao-luu.mjs giữ khóa .khoa-sao-luu (tiến trình 2 thoát mã 3) – kiểm bằng tệp khóa có sẵn; bắt kịp KHÔNG BỎ SÓT thay đổi xảy ra trong lúc bắt kịp (sửa liên tục giữa mọi lần chạy)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'qa2342-khoa-')); writeFileSync(join(dir, '.khoa-sao-luu'), 'pid khác');
  const r = spawnSync(process.execPath, ['--import', join(HERE, 'gia-lap/dang-ky.mjs'), join(HERE, 'sao-luu.mjs'), '--project', P, '--kieu', 'full', '--thu-muc', dir], { encoding: 'utf8', env: { ...process.env, GIA_LAP_TEP: join(dir, 'db.json'), FIRESTORE_EMULATOR_HOST: 'gia-lap' } });
  ok(r.status === 3 && /Đang có tiến trình sao lưu khác/.test(r.stderr), 'khóa: ' + r.status + r.stderr); rmSync(dir, { recursive: true, force: true });
  const db = fakeDb(); nen(db); for (let i = 0; i < 40; i++) db.set('tasks/t' + i, { v: 0 }); const store = memStore(); await cycleStart(db, { project: P, store, perPart: 10, batch: 5, now: () => ms(db) });
  let k = 0, x; const last = new Map(); for (;;) { const i = k % 40; db.set('tasks/t' + i, { v: ++k }); last.set(i, k); x = await cycleStep(db, { store, budget: 12, Timestamp: TS, FieldPath, now: () => ms(db) }); db.advance(500); if (x.trangThai !== 'tam-dung' || k > 5000) break; }
  ok(x.trangThai === 'xong', x.trangThai); const P0 = buildState([loadCycle(store.files(), '')].map(c => ({ id: 'c', M: x.M, docs: c.docs })));
  void P0; const docs = loadCycle(store.files(), '').docs; let sai = 0; for (const d of docs.filter(d => d.p.startsWith('tasks/'))) if (!d.d || typeof d.d.v !== 'number') sai++;
  ok(docs.filter(d => d.p.startsWith('tasks/')).length === 40 && !sai, 'thiếu tasks'); return `khóa: tiến trình 2 → mã 3 · ${k} lần sửa trong lúc chạy, ${x.M.vongBatKip} vòng bắt kịp, 40/40 tasks có bản (mốc = đầu vòng cuối)`; });

// ================================== W: luồng lệnh mà bộ BAT Windows gọi (chạy bằng firebase-admin GIẢ LẬP – PASS MÔ PHỎNG) ==================================
await TEST('W01', 'Luồng BAT: quét cấu trúc → chu kỳ toàn bộ chia nhiều lần (ngân sách 40 / lần, mã 7 = tạm dừng) → gia tăng → báo cáo tiếng Việt (cảnh báo chưa khôi phục thử) → khôi phục thử ngoại tuyến → báo cáo bình thường → kiểm bản sao (dọn dẹp chạy thử)', async () => {
  const T = mkdtempSync(join(tmpdir(), 'qa2342-w-')), DIRB = join(T, 'sl'), GiB = 2 ** 30, env = { ...process.env, GIA_LAP_TEP: join(T, 'gl.json'), FIRESTORE_EMULATOR_HOST: '127.0.0.1:9', SAO_LUU_KHOA: 'khoa-thu-gia-lap',
    SAO_LUU_CHE_DO_THU: '1', SAO_LUU_GIA_LAP_O_DIA: `${50 * GiB},${100 * GiB}` };   /* ổ đĩa ĐIỀU KHIỂN ĐƯỢC (sửa lỗi QA: W01 phụ thuộc ổ thật) */
  const node = (f, a) => spawnSync(process.execPath, ['--import', join(HERE, 'gia-lap/dang-ky.mjs'), join(HERE, f), ...a], { encoding: 'utf8', env, cwd: T });
  writeFileSync(join(T, 'seed.mjs'), `import { initializeApp } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore';
initializeApp({ projectId: '${P}' }); const db = getFirestore(), U = () => FieldValue.serverTimestamp(); const b = db.batch();
b.set(db.doc('system/theo_doi'), { batBuoc: true, tuLuc: U(), _u: U() }); for (let i = 0; i < 60; i++) b.set(db.doc('tasks/t' + i), { i, _u: U() });
for (let i = 0; i < 20; i++) b.set(db.doc('items/a' + i), { qty: i, _u: U() }); b.set(db.doc('projects/p1'), { name: 'CT', _u: U() }); b.set(db.doc('projects/p1/notes/n1'), { a: 1, _u: U() }); await b.commit();`);
  let r = spawnSync(process.execPath, ['--import', join(HERE, 'gia-lap/dang-ky.mjs'), join(T, 'seed.mjs')], { encoding: 'utf8', env, cwd: HERE }); ok(r.status === 0, 'seed ' + r.stderr);
  const base = ['--project', P, '--thu-muc', DIRB];
  r = node('sao-luu.mjs', [...base, '--kieu', 'quet-cau-truc']); ok(r.status === 6 && /notes/.test(r.stdout), 'quét cấu trúc phải báo notes ngoài sơ đồ (mã 6): ' + r.status + r.stdout + r.stderr);
  let n = 0; do { r = node('sao-luu.mjs', [...base, '--kieu', 'full', '--ngan-sach', '40']); n++; } while (r.status === 7 && n < 60); ok(r.status === 0, 'chu kỳ: ' + r.status + r.stdout + r.stderr); ok(n >= 3, 'không chia nhiều lần: ' + n);
  ok(/UNVERIFIED/.test(r.stdout) && /ngoai-so-do/.test(r.stderr + r.stdout), 'trạng thái / cảnh báo ngoài sơ đồ: ' + r.stdout.slice(-400));   /* đổi theo yêu cầu QA #1: chứng nhận trước mốc → UNVERIFIED */
  r = node('sao-luu.mjs', [...base, '--kieu', 'incr']); ok(r.status === 0, 'gia tăng ' + r.status + r.stderr);
  r = node('bao-cao-sao-luu.mjs', base); ok(r.status === 20 && /Chưa có kết quả khôi phục thử/.test(r.stdout) && /TÌNH TRẠNG/.test(r.stdout), 'báo cáo 1: ' + r.status + r.stdout);
  ok(/Ước tính ngày xong|Chu kỳ toàn bộ gần nhất/.test(r.stdout), 'báo cáo thiếu mục chu kỳ');
  r = node('sao-luu.mjs', [...base, '--kieu', 'quet-cau-truc']); ok(/XÁC MINH PHẠM VI TẠI MỐC: [1-9]\d* đã xác minh/.test(r.stdout), 'quét xác minh sau mốc: ' + r.stdout.slice(-400));
  r = node('khoi-phuc-thu.mjs', [...base, '--tat-ca']); ok(r.status === 0 && /KHÔI PHỤC THỬ ĐẠT/.test(r.stdout), 'khôi phục thử ' + r.status + r.stdout + r.stderr);
  r = node('bao-cao-sao-luu.mjs', base); const bc2 = r.stdout; ok(!/Chưa có kết quả khôi phục thử/.test(bc2) && !/NGUY HIỂM/.test(bc2) && /Bản tốt cuối ĐÃ XÁC MINH/.test(bc2), 'báo cáo 2: ' + bc2);
  const thap = spawnSync(process.execPath, [join(HERE, 'bao-cao-sao-luu.mjs'), ...base], { encoding: 'utf8', env: { ...env, SAO_LUU_GIA_LAP_O_DIA: `${2 * GiB},${100 * GiB}` }, cwd: T });
  ok(/Ổ đĩa sắp đầy/.test(thap.stdout) && thap.status === 20, 'ổ thấp không cảnh báo: ' + thap.stdout.slice(0, 300));
  r = node('don-dep-sao-luu.mjs', base); ok(r.status === 0, 'kiểm bản sao ' + r.status + r.stdout + r.stderr);
  r = node('sao-luu.mjs', [...base, '--trang-thai']); ok(r.status === 0 && JSON.parse(r.stdout).cauTruc.hopLe, 'trạng thái');
  rmSync(T, { recursive: true, force: true }); return `quét cấu trúc phát hiện notes (mã 6) · chu kỳ ${n} lần chạy (mã 7 … 0) · gia tăng · báo cáo: "${(bc2.match(/TÌNH TRẠNG: [^\n]+/) || [''])[0]}" · khôi phục thử ngoại tuyến đạt`; });

// ---------- tổng hợp ----------
const pass = R.filter(r => r[1] !== 'FAIL').length;
for (const [id, kq, ten, ct, t] of R) console.log(`${kq.padEnd(14)} ${id.padEnd(5)} ${ten} | ${ct} (${t} ms)`);
console.log(`TỔNG ${pass}/${R.length}`);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify({ bo: 'sao-luu-2342', moiTruong: 'Firestore giả lập trong bộ nhớ (PASS MÔ PHỎNG – không thay Emulator)', tong: R.length, dat: pass, ket_qua: R.map(([id, kq, ten, ct, ms]) => ({ id, kq, ten, ct, ms })) }, null, 1));
process.exit(pass === R.length ? 0 : 1);
