// BỘ THỬ GĐ 2.3.4.1 – 3 lỗi P0 sao lưu do kiểm thử độc lập GĐ 2.3.4 tìm thấy + đối soát nghiệp vụ sau khôi phục. PASS MÔ PHỎNG (Firestore giả lập trong bộ nhớ,
// chạy ĐÚNG mã sao-luu-lib.mjs mà script dùng). Mỗi lỗi P0 có ĐỐI CHỨNG chạy thư viện GĐ 2.3.4 (doi-chung/sao-luu-lib-2.3.4.mjs) trên CÙNG kịch bản
// để chứng minh phép thử bắt được lỗi (đối chứng phải TÁI HIỆN lỗi; nếu không tái hiện → phép thử không có giá trị → FAIL).
//   node sao-luu-2341-tests.mjs [--nhom A|B|R|D] [--json ket-qua.json]   → thoát 0 khi mọi phép thử đạt.
import { writeFileSync } from 'node:fs';
import { fakeDb, repo, snap, diffMaps, T, TS, FV, FieldPath, P, DAY, T0 } from './gia-lap/bo-thu-chung.mjs';
import { restoreChain, loadSet, verifyCycle, retentionPlan, restoreRun, memStore, cycleStart, cycleStep, enc, ns, sha256, planUnits, SO_DO, verifyManifest } from './sao-luu-lib.mjs';
import * as OLD from './doi-chung/sao-luu-lib-2.3.4.mjs';
import { kiemNoiTai, soVoiNguon, tongHop } from './doi-soat-lib.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, ONLY = arg('--nhom');
const R = [], ok = (c, m) => { if (!c) throw Error(m); };
const TEST = async (id, name, fn) => { if (ONLY && !id.startsWith(ONLY)) return; const t = Date.now(); try { R.push([id, 'PASS MÔ PHỎNG', name, await fn(), Date.now() - t]); } catch (e) { R.push([id, 'FAIL', name, e.message.slice(0, 400), Date.now() - t]); } };
const ms = db => db.now().toMillis();

// ---------- dữ liệu nền nghiệp vụ (đủ các đối tượng có liên kết) ----------
function nen(db) {
  db.batRaw();
  for (const [u, pf] of [['u1', 'bgd'], ['u2', 'qlct'], ['u3', 'tc'], ['u4', 'tk'], ['u5', 'kt']]) db.set('users/' + u, { name: u, profile: pf, active: true, grants: {} });
  db.set('projects/p1', { name: 'Nhà xưởng A', status: 'active', team: { chiHuy: 'u2' }, memberUids: ['u2', 'u3'] });
  db.set('tasks/po1', { kind: 'form', form: { type: 'po', code: 'PO-01', lines: [{ name: 'Ống DN100', qty: 100, price: 120000 }, { name: 'Van', qty: 10, price: 900000 }] }, projectId: 'p1', rev: 1 });
  db.set('tasks/t1', { title: 'Lắp ống tầng 1', projectId: 'p1', status: 'doing', updatedAt: T0 });
  for (let i = 1; i <= 5; i++) db.set('items/a' + i, { name: 'Vật tư ' + i, qty: 10 * i, price: 1000 * i });
  db.set('item_costs/a1', { avg: 1000, qty: 10 });
  db.set('project_budget/p1', { total: 500000000, rev: 1 }); db.set('project_costs/p1/entries/e0', { kind: 'actual', cat: 'nc', amount: 2000000, at: T0 });
  db.set('chot_so/CS1', { status: 'da-ky' }); db.set('opening_balance/CS1', { status: 'da-ky', hash: 'h1' });
  for (const r of ['kho', 'ketoan', 'bgd']) db.set('opening_balance/CS1/sign/' + r, { uid: 'u1', at: T0 });
}
/** Phiếu nhận giao thẳng: đầu phiếu với at = thời điểm NGHIỆP VỤ (có thể là hôm qua / tháng trước). */
const taoPhieu = (db, rid, atMs, plan = [{ qty: 75, price: 120000 }]) => db.set('receipts/' + rid, { poId: 'po1', mode: 'site', projectId: 'p1', plan, total: plan.reduce((s, l) => s + l.qty * l.price, 0), status: 'dang-ghi', nDone: 0, totDone: 0, at: atMs, by: 'u4' });
/** Ghi 1 dòng như receipt-core: dòng + lũy kế PO + bút toán + tiến độ đầu phiếu trong CÙNG lô (giao dịch). */
const ghiDong = (db, rid, i, qty, price, atMs) => { const h = db.get('receipts/' + rid), tr = db.get(`po_track/po1/lines/${i}`) || { ord: 100, rcv: 0, extra: 0 }, b = db.lo();
  b.set(`receipts/${rid}/lines/${i}`, { qty, price, at: atMs }); b.set(`po_track/po1/lines/${i}`, { ord: tr.ord, extra: tr.extra || 0, rcv: tr.rcv + qty, last: rid + '_' + i, at: atMs });
  b.set(`project_costs/p1/entries/rcv_${rid}_${i}`, { kind: 'actual', cat: 'vt', amount: qty * price, src: 'rcv', ref: rid, line: i });
  b.update('receipts/' + rid, { nDone: (h.nDone || 0) + 1, totDone: (h.totDone || 0) + qty * price, lastLine: i, lastAt: atMs }); return b.commit(); };

/** Khung chung P0-01: nền → (chuẩn bị) → chu kỳ toàn bộ → thay đổi nghiệp vụ → gia tăng → khôi phục A vào CSDL trống → so với nguồn tại mốc + đối soát nghiệp vụ. */
async function kichBanGiaTang(chuanBi, thayDoi, { soGiaTang = 1, kiem = null } = {}) {
  const db = fakeDb(), rp = repo(db); nen(db); if (chuanBi) await chuanBi(db); db.advance(DAY); await rp.full();
  db.advance(3600e3); let want;
  for (let k = 0; k < soGiaTang; k++) { await thayDoi(db, k); want = snap(db); await rp.incr({ smallMax: 0 }); db.advance(60e3); }
  const { dst, r } = await rp.restoreA(); ok(r.exit === 0, 'khôi phục exit ' + r.exit + ' ' + (r.loi || ''));
  const got = snap(dst), d = diffMaps(want, got); ok(!d.length, 'khác nguồn tại mốc: ' + d.slice(0, 6).join('; '));
  const ns1 = kiemNoiTai(got), ns2 = soVoiNguon(want, got); ok(!ns1.length && !ns2.length, 'đối soát: ' + JSON.stringify([...ns1, ...ns2].slice(0, 3)));
  if (kiem) await kiem(dst, rp); return { db, rp, dst, got };
}
// ================================== P0-01 ==================================
await TEST('A01', 'P0-01 NGUYÊN VĂN QA: phiếu tạo HÔM QUA (at = hôm qua) → toàn bộ → dòng 75 + nDone=1 / totDone / lastAt trong CÙNG lô → gia tăng → khôi phục: nDone=1, totDone=75×giá, đúng 1 dòng, lũy kế PO đúng · ĐỐI CHỨNG thư viện 2.3.4 tái hiện lỗi (nDone=0)', async () => {
  const yest = T0 - DAY; let ketQua;
  const { dst } = await kichBanGiaTang(db => taoPhieu(db, 'r1', yest), db => ghiDong(db, 'r1', 0, 75, 120000, yest + 3600e3));
  const h = dst.get('receipts/r1'), L = [...dst.M.keys()].filter(k => k.startsWith('receipts/r1/lines/'));
  ok(h.nDone === 1 && h.totDone === 75 * 120000 && L.length === 1 && dst.get('receipts/r1/lines/0').qty === 75 && dst.get('po_track/po1/lines/0').rcv === 75, 'sau khôi phục: ' + JSON.stringify(h));
  ketQua = `nDone ${h.nDone}, totDone ${h.totDone}, ${L.length} dòng, lũy kế PO ${dst.get('po_track/po1/lines/0').rcv}`;
  // ĐỐI CHỨNG: cùng kịch bản, thư viện GĐ 2.3.4 (gia tăng theo receipts.at)
  const db = fakeDb(); nen(db); taoPhieu(db, 'r1', yest); db.advance(DAY); const S = [], run = async o => { const x = await OLD.backupRun(db, { project: P, Timestamp: TS, prevList: S.map(y => ({ id: y.id, M: y.M })), now: () => ms(db), ...o }); S.push(x); db.advance(5); return x; };
  await run({ kind: 'full' }); db.advance(3600e3); await ghiDong(db, 'r1', 0, 75, 120000, ms(db)); const x = await run({ kind: 'incr' });
  const sets = OLD.restoreChain(S.map(y => ({ id: y.id, M: y.M }))).map(id => { const y = S.find(z => z.id === id); return OLD.loadSet(y.M, y.files, ''); });
  const d2 = fakeDb(); const rr = await OLD.restoreRun(d2, { sets, mode: 'A', write: true, T: { ...T(d2) } }).catch(e => ({ exit: 'loi ' + e.message }));
  const hOld = d2.get('receipts/r1'); ok(hOld && hOld.nDone === 0 && rr.exit === 0, 'đối chứng KHÔNG tái hiện lỗi P0-01: ' + JSON.stringify(hOld) + ' exit ' + rr.exit);
  const bOld = kiemNoiTai(snap(d2)); ok(bOld.some(b => b.ma === 'B-01'), 'đối soát nghiệp vụ không bắt được lỗi của bản 2.3.4');
  return ketQua + ` · đối chứng 2.3.4: nDone ${hOld.nDone} dù exit ${rr.exit} (tái hiện lỗi), đối soát bắt ${bOld.map(b => b.ma).join(',')}`; });
await TEST('A02', 'Phiếu tạo hôm qua, nhận 3 dòng HÔM NAY (3 giao dịch) → đủ 3 dòng, lũy kế, bút toán', async () => {
  await kichBanGiaTang(db => taoPhieu(db, 'r2', T0 - DAY, [{ qty: 10, price: 1 }, { qty: 20, price: 2 }, { qty: 30, price: 3 }]), async db => { for (let i = 0; i < 3; i++) await ghiDong(db, 'r2', i, 10 * (i + 1), i + 1, ms(db)); }); return 'đạt'; });
await TEST('A03', 'Phiếu tạo THÁNG TRƯỚC, đóng HÔM NAY (status, closedAt, closedBy) → trạng thái đóng được khôi phục', async () => {
  await kichBanGiaTang(async db => { taoPhieu(db, 'r3', T0 - 31 * DAY); await ghiDong(db, 'r3', 0, 75, 120000, T0 - 30 * DAY); }, db => db.lo().update('receipts/r3', { status: 'xong', closedAt: T0 - 29 * DAY, closedBy: 'u4' }).commit()); return 'đạt'; });
await TEST('A04', 'Nhận MỘT PHẦN (2/5 dòng) rồi đóng phần đã nhận', async () => {
  const plan = [1, 2, 3, 4, 5].map(q => ({ qty: q, price: 10 }));
  await kichBanGiaTang(db => taoPhieu(db, 'r4', T0 - DAY, plan), async db => { await ghiDong(db, 'r4', 0, 1, 10, T0); await ghiDong(db, 'r4', 1, 2, 10, T0); await db.lo().update('receipts/r4', { status: 'mot-phan' }).commit(); }); return 'đạt'; });
await TEST('A05', 'HỦY phiếu (chưa nhận dòng nào) – thời điểm nghiệp vụ cũ', async () => { await kichBanGiaTang(db => taoPhieu(db, 'r5', T0 - 3 * DAY), db => db.lo().update('receipts/r5', { status: 'huy', cancelAt: T0 - 3 * DAY }).commit()); return 'đạt'; });
await TEST('A06', 'TIẾP TỤC sau mất mạng: ghi dòng 0, (gia tăng), mất mạng, "Tiếp tục ghi" dòng 1–2 (gia tăng) → chuỗi 2 bản gia tăng khôi phục đủ', async () => {
  await kichBanGiaTang(db => taoPhieu(db, 'r6', T0 - DAY, [{ qty: 5, price: 1 }, { qty: 6, price: 1 }, { qty: 7, price: 1 }]), async (db, k) => {
    if (k === 0) await ghiDong(db, 'r6', 0, 5, 1, T0 - DAY); else { await ghiDong(db, 'r6', 1, 6, 1, T0 - DAY); await ghiDong(db, 'r6', 2, 7, 1, T0 - DAY); } }, { soGiaTang: 2 }); return '2 bản gia tăng'; });
await TEST('A07', 'Thay đổi ĐƠN ĐẶT HÀNG (sửa số lượng dòng, rev+1) – không có trường thời gian nghiệp vụ mới', async () => {
  await kichBanGiaTang(null, db => db.lo().update('tasks/po1', { form: { type: 'po', code: 'PO-01', lines: [{ name: 'Ống DN100', qty: 120, price: 120000 }, { name: 'Van', qty: 10, price: 900000 }] }, rev: 2 }).commit()); return 'đạt'; });
await TEST('A08', 'BÚT TOÁN ĐẢO (đảo e0: tạo bút toán âm + đánh dấu gốc đã đảo) với ngày nghiệp vụ tháng trước', async () => {
  await kichBanGiaTang(null, db => db.lo().set('project_costs/p1/entries/e0_dao', { kind: 'actual', cat: 'nc', amount: -2000000, reverses: 'e0', at: T0 - 30 * DAY }).update('project_costs/p1/entries/e0', { reversedBy: 'e0_dao' }).commit()); return 'đạt'; });
await TEST('A09', 'ĐIỀU CHỈNH DỰ TOÁN (adjustments + tổng mới)', async () => {
  await kichBanGiaTang(null, db => db.lo().set('project_budget/p1/adjustments/d1', { delta: 20000000, why: 'phát sinh', at: T0 - 5 * DAY }).update('project_budget/p1', { total: 520000000, rev: 2 }).commit()); return 'đạt'; });
await TEST('A10', 'ĐỔI GIÁ VẬT TƯ (items + item_costs)', async () => { await kichBanGiaTang(null, db => db.lo().update('items/a1', { price: 1100 }).update('item_costs/a1', { avg: 1050 }).commit()); return 'đạt'; });
await TEST('A11', 'ĐỔI NHÂN SỰ CÔNG TRÌNH (team, memberUids)', async () => { await kichBanGiaTang(null, db => db.lo().update('projects/p1', { team: { chiHuy: 'u5' }, memberUids: ['u5', 'u3'] }).commit()); return 'đạt'; });
await TEST('A12', 'KHÓA TÀI KHOẢN (active=false + nhật ký quyền cùng lô)', async () => { await kichBanGiaTang(null, db => db.lo().set('perm_audit/k1', { target: 'u3', by: 'u1', after: { active: false } }).update('users/u3', { active: false, permAuditId: 'k1' }).commit()); return 'đạt'; });
await TEST('A13', 'CẬP NHẬT HỒ SƠ QUYỀN (profile + grants + nhật ký)', async () => { await kichBanGiaTang(null, db => db.lo().set('perm_audit/k2', { target: 'u4', by: 'u1', after: { profile: 'kt' } }).update('users/u4', { profile: 'kt', grants: { 'fin.actual.confirm': 'all' }, permAuditId: 'k2' }).commit()); return 'đạt'; });
await TEST('A14', 'CỔNG THEO DÕI: system/theo_doi chưa bật → gia tăng TỪ CHỐI (không báo thành công); nền lập TRƯỚC khi bật → từ chối "nen-truoc-theo-doi"', async () => {
  const db = fakeDb(), rp = repo(db); nen(db); await rp.full(); db.raw.set('system/theo_doi', { batBuoc: false, _u: FV.serverTimestamp() }); let e1 = ''; try { await rp.incr(); } catch (e) { e1 = e.message; } ok(/chua-bat-theo-doi/.test(e1), e1);
  db.advance(1000); db.batRaw(); let e2 = ''; try { await rp.incr(); } catch (e) { e2 = e.message; } ok(/nen-truoc-theo-doi/.test(e2), e2);
  await rp.full(); const x = await rp.incr(); ok(x.M.complete, 'sau chu kỳ mới vẫn từ chối'); return 'chưa bật ✗ · nền cũ ✗ · chu kỳ mới → gia tăng đạt'; });
await TEST('A15', 'Collection GỐC NGOÀI SƠ ĐỒ (forms) tạo sau bản toàn bộ → gia tăng CHÉP ĐỦ + cảnh báo, khôi phục có forms', async () => {
  const { rp, dst } = await kichBanGiaTang(null, db => db.set('forms/f1', { type: 'de-xuat', at: T0 - 9 * DAY }));
  const m = rp.S.at(-1).M; ok(m.chepDu.includes('forms') && m.canhBao.some(c => /forms/.test(c)) && dst.get('forms/f1'), JSON.stringify(m.canhBao)); return m.canhBao[0]; });
await TEST('A16', 'Collection con TÊN QUEN dưới CHA LẠ (x/1/lines) → bắt qua nhóm + cảnh báo ngoài sơ đồ', async () => {
  const { rp, dst } = await kichBanGiaTang(null, db => db.set('kho_tam/1/lines/0', { qty: 1 })); const m = rp.S.at(-1).M;
  ok(dst.get('kho_tam/1/lines/0') && m.canhBao.some(c => /kho_tam\/1\/lines\/0/.test(c)), JSON.stringify(m.canhBao)); return 'đã bắt + cảnh báo'; });
await TEST('A17', 'Tài liệu CŨ chưa có _u (dữ liệu trước khi bật theo dõi) có trong nền; sau đó máy khách sửa (có _u) → gia tăng bắt được', async () => {
  await kichBanGiaTang(db => db.setRaw('tasks/cu1', { title: 'dữ liệu cũ', projectId: 'p1' }), db => db.lo().update('tasks/cu1', { title: 'đã sửa' }).commit()); return 'đạt'; });
await TEST('A18', 'Bảng đơn vị theo dõi trong manifest: MỌI collection của sơ đồ có cách theo dõi; không còn bảng INCR theo trường nghiệp vụ', async () => {
  const db = fakeDb(), rp = repo(db); nen(db); await rp.full(); const x = await rp.incr({ smallMax: 0 }); const ids = x.M.theoDoi.map(t => t.donVi);
  for (const u of planUnits([])) ok(ids.includes(u.id), 'thiếu ' + u.id); ok(x.M.theoDoi.every(t => /_u|chep-du/.test(t.cach)), 'cách lạ');
  return `${ids.length} đơn vị: ${SO_DO.goc.length} gốc + ${Object.keys(SO_DO.nhom).length} nhóm con`; });

await TEST('A19', 'Sơ đồ dữ liệu của bộ sao lưu KHỚP Rules: mọi đường dẫn match trong firestore.rules.tpl có đơn vị theo dõi (gốc / nhóm con) và ngược lại', async () => {
  const { readFileSync, existsSync } = await import('node:fs'); const here = new URL('.', import.meta.url).pathname, f = ['../../security/firestore.rules.tpl', '../security/firestore.rules.tpl', '../rules/firestore.rules.tpl'].map(x => here + x).find(existsSync); ok(f, 'không thấy firestore.rules.tpl');
  const L = readFileSync(f, 'utf8').split('\n'), st = [], paths = new Set(); let depth = 0;
  for (const l of L) { const m = l.match(/match \/(.+?) \{/), o = (l.match(/\{/g) || []).length, c = (l.match(/\}/g) || []).length;
    if (m && !m[1].startsWith('databases')) { st.push({ p: m[1].split('/').map(x => x.startsWith('{') ? '*' : x).join('/'), depth }); paths.add(st.map(x => x.p).join('/')); }
    depth += o - c; while (st.length && depth <= st[st.length - 1].depth) st.pop(); }
  const roots = new Set([...paths].map(p => p.split('/')[0])), groups = [...paths].filter(p => p.split('/').length >= 4).map(p => p.split('/').slice(0, -1).join('/'));
  const thieuGoc = [...roots].filter(r => !SO_DO.goc.includes(r)), thuaGoc = SO_DO.goc.filter(r => !roots.has(r)), mau = Object.values(SO_DO.nhom).flat();
  const thieuNhom = groups.filter(g => !mau.includes(g)), thuaNhom = mau.filter(g => !groups.includes(g));
  ok(!thieuGoc.length && !thuaGoc.length && !thieuNhom.length && !thuaNhom.length, JSON.stringify({ thieuGoc, thuaGoc, thieuNhom, thuaNhom }));
  return `${roots.size} gốc + ${groups.length} mẫu nhóm con khớp Rules`; });
// ================================== P0-02 ==================================
await TEST('B01', 'P0-02 NGUYÊN VĂN QA: chu kỳ chạy 2 lần, giữa 2 lần TẠO collection forms → khôi phục có items/i1, tasks/t1, forms/f1 · ĐỐI CHỨNG thư viện 2.3.4 (--phan 1/2, 2/2) mất tasks/t1', async () => {
  const db = fakeDb(), rp = repo(db); db.batRaw(); db.set('items/i1', { n: 1 }); db.set('tasks/t1', { n: 1 });
  const c = await rp.cycle({ perPart: 1, batch: 1, budget: 6, giua: async n => { if (n === 1) db.set('forms/f1', { n: 1 }); } });
  ok(c.trangThai === 'xong' && c.lanChay >= 2, 'chu kỳ ' + c.trangThai + ' ' + c.lanChay); const { dst, r } = await rp.restoreA();
  ok(r.exit === 0 && dst.get('items/i1') && dst.get('tasks/t1') && dst.get('forms/f1'), 'thiếu tài liệu: ' + [...dst.M.keys()]);
  const db2 = fakeDb(); db2.set('items/i1', { n: 1 }); db2.set('tasks/t1', { n: 1 }); const S = [], run = async o => { const x = await OLD.backupRun(db2, { project: P, Timestamp: TS, prevList: S.map(y => ({ id: y.id, M: y.M })), now: () => ms(db2), ...o }); S.push(x); db2.advance(5); return x; };
  await run({ kind: 'full', phan: '1/2' }); db2.set('forms/f1', { n: 1 }); await run({ kind: 'full', phan: '2/2' });
  const sets = OLD.restoreChain(S.map(y => ({ id: y.id, M: y.M }))).map(id => { const y = S.find(z => z.id === id); return OLD.loadSet(y.M, y.files, ''); });
  const d2 = fakeDb(); const rr = await OLD.restoreRun(d2, { sets, mode: 'A', write: true, T: T(d2) }); ok(!d2.get('tasks/t1') && rr.exit === 0, 'đối chứng KHÔNG tái hiện lỗi P0-02');
  return `chu kỳ ${c.M.soPhan} phần / ${c.lanChay} lần, đủ i1 + t1 + f1 · đối chứng 2.3.4: phần ${S.map(y => y.M.collections.join('+')).join(' / ')}, mất tasks/t1 dù exit ${rr.exit}`; });
async function chuKyCoThayDoi(giua, { perPart = 3, batch = 3, budget = 12 } = {}) {
  const db = fakeDb(), rp = repo(db); nen(db); for (let i = 1; i <= 12; i++) db.set('templates/m' + i, { n: i });
  let want; const c = await rp.cycle({ perPart, batch, budget, giua: async (n, x) => { await giua(db, n, x); } });
  ok(c.trangThai === 'xong', 'chu kỳ ' + c.trangThai + ' ' + JSON.stringify(c.loi || '')); want = snap(db);
  const { dst, r } = await rp.restoreA(); ok(r.exit === 0, 'exit ' + r.exit + ' ' + (r.loi || '') + JSON.stringify(r.xungDot || []).slice(0, 200));
  const d = diffMaps(want, snap(dst)); ok(!d.length, 'khác: ' + d.slice(0, 6).join('; ')); return { c, dst };
}
await TEST('B02', 'XÓA cả collection (templates, có nhật ký xóa) giữa các lần chạy chu kỳ → khôi phục không có templates', async () => {
  const { dst } = await chuKyCoThayDoi(async (db, n) => { if (n === 2) { const b = db.lo(); for (let i = 1; i <= 12; i++) b.xoa('templates/m' + i); await b.commit(); } });
  ok(![...dst.M.keys()].some(k => k.startsWith('templates/')), 'templates hồi sinh'); return 'đạt'; });
await TEST('B03', 'THÊM / SỬA / XÓA công việc ở đơn vị ĐÃ đọc và CHƯA đọc giữa các lần chạy → đúng trạng thái tại mốc', async () => {
  await chuKyCoThayDoi(async (db, n) => { if (n === 1) { db.set('tasks/n1', { title: 'mới' }); db.set('items/a1', { ...db.get('items/a1'), qty: 999 }); }
    if (n === 3) { await db.xoa('tasks/t1'); db.set('users/u9', { name: 'mới' }); } }); return 'đạt'; });
await TEST('B04', 'XÓA rồi TẠO LẠI cùng ID trong lúc chạy chu kỳ → bản tạo lại', async () => {
  const { dst } = await chuKyCoThayDoi(async (db, n) => { if (n === 2) { await db.xoa('items/a2'); db.set('items/a2', { name: 'tạo lại' }); } }); ok(dst.get('items/a2').name === 'tạo lại', 'sai'); return 'đạt'; });
await TEST('B05', 'ĐỔI TÊN công trình trong lúc sao lưu → tên mới tại mốc', async () => {
  const { dst } = await chuKyCoThayDoi(async (db, n) => { if (n === 1) db.set('projects/p1', { ...db.get('projects/p1'), name: 'Tên mới' }); }); ok(dst.get('projects/p1').name === 'Tên mới', 'tên cũ'); return 'đạt'; });
const chuKyXong = async () => { const db = fakeDb(), rp = repo(db); nen(db); const c = await rp.cycle({ perPart: 4, batch: 4 }); ok(c.trangThai === 'xong', c.trangThai); return { db, rp, c }; };
await TEST('B06', 'THIẾU 1 phần → xác minh thất bại, không nạp, không khôi phục', async () => {
  const { c } = await chuKyXong(); const f = { ...c.files }; delete f['phan-0003.json']; delete f[Object.keys(f).find(n => /^phan-0003\.jsonl/.test(n))];
  const V = verifyCycle(f); ok(V.errs.some(e => /thieu-phan|dut-con-tro/.test(e)), V.errs.join('; ')); let e = ''; try { loadSet(c.M, f, ''); } catch (x) { e = x.message; } ok(e, 'vẫn nạp'); return V.errs.slice(0, 2).join(' | '); });
await TEST('B07', 'TRÙNG phần (bản sao phan-0002 thành phan-0009) và TRÙNG tài liệu → từ chối', async () => {
  const { c } = await chuKyXong(); const f = { ...c.files }; f['phan-0009.json'] = f['phan-0002.json']; const V = verifyCycle(f); ok(V.errs.some(e => /sai-so-thu-tu|trung-phan/.test(e)), V.errs.join('; '));
  return V.errs.filter(e => /trung|sai-so/.test(e)).slice(0, 2).join(' | '); });
await TEST('B08', 'TRỘN 2 chu kỳ (phần của chu kỳ khác) → "tron-chu-ky", từ chối', async () => {
  const a = await chuKyXong(), b = await chuKyXong(); const f = { ...a.c.files, 'phan-0002.json': b.c.files['phan-0002.json'] }; const n2 = Object.keys(b.c.files).find(n => /^phan-0002\.jsonl/.test(n)); f[n2] = b.c.files[n2];
  const V = verifyCycle(f); ok(V.errs.some(e => /tron-chu-ky/.test(e)), V.errs.join('; ')); return V.errs.find(e => /tron/.test(e)); });
await TEST('B09', 'CHẠY LẠI phần đã xong / chạy lại chu kỳ đã hoàn tất → không ghi trùng, manifest không đổi', async () => {
  const { db, c } = await chuKyXong(); const before = sha256(c.store.read('manifest.json')), nFiles = c.store.list().length;
  const r = await cycleStep(db, { store: c.store, Timestamp: TS, FieldPath }); ok(r.trangThai === 'da-xong' && sha256(c.store.read('manifest.json')) === before && c.store.list().length === nFiles, 'chạy lại làm đổi');
  return 'da-xong, ' + nFiles + ' tệp không đổi'; });
await TEST('B10', 'KHÔI PHỤC CHU KỲ CHƯA HOÀN TẤT (chưa bắt kịp / chưa manifest) → không có trong danh sách, nạp trực tiếp bị từ chối', async () => {
  const db = fakeDb(), rp = repo(db); nen(db); const c = await rp.cycle({ perPart: 2, batch: 2, budget: 8, maxSteps: 1 }); ok(c.trangThai === 'tam-dung' && !c.M, c.trangThai);
  ok(rp.list().length === 0, 'chu kỳ dở được liệt kê'); let e = ''; try { restoreChain(rp.list()); } catch (x) { e = x.message; } ok(/thieu-ban-toan-bo/.test(e), e);
  const V = verifyCycle(c.files); ok(V.errs.some(x => /chua-bat-kip|thieu-don-vi|chua-doc-het/.test(x)), V.errs.join(';')); return 'từ chối: ' + V.errs[0]; });
await TEST('B11', 'GIÁN ĐOẠN ngẫu nhiên (mất điện / mất mạng giữa phần) ×5 + ngân sách đọc → chạy lại tiếp tục từ phần cuối đã xong, không trùng, không thiếu', async () => {
  const db = fakeDb(), rp = repo(db); nen(db); for (let i = 1; i <= 40; i++) db.set('templates/m' + i, { n: i }); let cut = 0;
  const c = await rp.cycle({ perPart: 5, batch: 5, budget: 30, ngat: n => (n % 2 === 1 && cut++ < 5 ? 3 : Infinity), giua: async n => { if (n === 4) db.set('tasks/n4', { x: 1 }); } });
  ok(c.trangThai === 'xong', c.trangThai); const want = snap(db), { dst, r } = await rp.restoreA(); ok(r.exit === 0 && !diffMaps(want, snap(dst)).length, 'khác');
  return `${c.lanChay} lần chạy (5 lần gián đoạn), ${c.M.soPhan} phần`; });
await TEST('B12', 'Phần DỞ DANG (có tệp dữ liệu, chưa có tệp mô tả – mất điện giữa 2 lệnh ghi) → bị bỏ và làm lại', async () => {
  const db = fakeDb(), rp = repo(db); nen(db); const store = memStore(); await cycleStart(db, { project: P, store, perPart: 3, batch: 3, now: () => ms(db) });
  await cycleStep(db, { store, budget: 10, Timestamp: TS, FieldPath }); const last = store.list().filter(n => /^phan-\d{4}\.json$/.test(n)).pop(); store.remove(last);
  ok(verifyCycle(store.files()).errs.some(e => /phan-do-dang/.test(e)), 'không phát hiện phần dở'); let r; do { r = await cycleStep(db, { store, budget: 10, Timestamp: TS, FieldPath }); } while (r.trangThai === 'tam-dung');
  ok(r.trangThai === 'xong', r.trangThai); return 'làm lại ' + last; });
await TEST('B13', 'KẾ HOẠCH bị sửa sau khi lập (đổi thứ tự đơn vị) → "ke-hoach-bi-sua", dừng', async () => {
  const db = fakeDb(); nen(db); const store = memStore(); await cycleStart(db, { project: P, store, now: () => ms(db) }); const p = JSON.parse(store.read('ke-hoach.json')); p.units.reverse(); store.write('ke-hoach.json', JSON.stringify(p));
  let e = ''; try { await cycleStep(db, { store, Timestamp: TS, FieldPath }); } catch (x) { e = x.message; } ok(/ke-hoach-bi-sua/.test(e), e); return e; });
await TEST('B14', 'Collection 20.000 tài liệu: con trỏ 500 / lần, 5.000 / phần, ngân sách 6.000 lượt / lần chạy → khôi phục đủ 20.000; lượt đọc ≈ số tài liệu, listCollections ≤ 3 (QA 2.3.4: 40.001)', async () => {
  const db = fakeDb(), rp = repo(db); db.batRaw(); const b = db.batch(); for (let i = 0; i < 20000; i++) b.set(db.doc('stock_moves/m' + String(i).padStart(5, '0')), { q: i % 9, _u: FV.serverTimestamp() }); await b.commit(); db.advance(5 * 60e3);   // dữ liệu có từ trước (ngoài cửa sổ chồng lấn 60 s)
  db.stats.list = 0; const c = await rp.cycle({ perPart: 5000, batch: 500, budget: 6000 }); ok(c.trangThai === 'xong', c.trangThai);
  const { dst, r } = await rp.restoreA(); const n = [...dst.M.keys()].filter(k => k.startsWith('stock_moves/')).length; ok(r.exit === 0 && n === 20000, 'khôi phục ' + n);
  ok(c.M.reads < 20300 && db.stats.list <= 3, `lượt đọc ${c.M.reads}, list ${db.stats.list}`); return `${c.lanChay} lần chạy, ${c.M.soPhan} phần, ${c.M.reads} lượt đọc (listCollections ${db.stats.list})`; });
await TEST('B15', 'Gia tăng của chuỗi cũ VẪN CHẠY trong lúc chu kỳ dở dang; chu kỳ xong → gia tăng mới nối vào chu kỳ', async () => {
  const db = fakeDb(), rp = repo(db); nen(db); await rp.full(); const ids = []; const c = await rp.cycle({ perPart: 4, batch: 4, budget: 12, giua: async () => { db.set('tasks/x' + ids.length, { a: 1 }); ids.push((await rp.incr()).id); } });
  ok(c.trangThai === 'xong' && ids.length >= 2, c.trangThai); const x = await rp.incr(); ok(x.M.prev === c.id, 'prev ' + x.M.prev); const want = snap(db); void want;
  const ch = restoreChain(rp.list()); ok(ch[0] === c.id, 'nền ' + ch[0]); return `${ids.length} bản gia tăng trong lúc chạy chu kỳ, sau đó chuỗi = ${ch.length} bản`; });

// ================================== P0-03 ==================================
/** Mô phỏng N ngày vận hành: mỗi ngày vài thay đổi + 1 gia tăng; mỗi tuần 1 chu kỳ toàn bộ chạy qua nhiều ngày (soPhan phần, ngân sách / ngày). Ghi ảnh chụp nguồn tại mốc từng bản. */
async function moPhong(days, { soPhan = 7, lanMoiNgay = 1, key = '' } = {}) {
  const db = fakeDb(), rp = repo(db, { key }); nen(db); for (let i = 1; i <= 28; i++) db.set('templates/m' + i, { n: i });
  const truth = new Map(), lan = []; let cyc = null, k = 0; const N = () => [...db.M.keys()].length + 2 * planUnits([]).length;
  const startCycle = async () => { const store = memStore(); const per = Math.ceil(N() / soPhan); const plan = await cycleStart(db, { project: P, store, perPart: per, batch: per, now: () => ms(db) }); cyc = { store, plan, n: 0 }; };
  truth.set((await rp.full()).id, null); truth.set(rp.S[0].id, snap(db));
  for (let d = 1; d <= days; d++) {
    db.set('tasks/d' + d, { ngay: d }); db.set('items/a' + (1 + d % 5), { ...db.get('items/a' + (1 + d % 5)), qty: d }); if (d % 3 === 0 && db.get('tasks/d' + (d - 2))) await db.xoa('tasks/d' + (d - 2));
    if (d % 7 === 0 && !cyc) await startCycle();
    if (cyc) for (let l = 0; l < lanMoiNgay && cyc; l++) { const before = snap(db); cyc.n++; const r = await cycleStep(db, { store: cyc.store, key, budget: cyc.plan.perPart * 2 + 2, Timestamp: TS, FieldPath, now: () => ms(db) });
      if (r.trangThai === 'xong') { rp.S.push({ id: cyc.plan.cycleId, M: r.M, files: cyc.store.files() }); truth.set(cyc.plan.cycleId, before); lan.push([cyc.n, r.M.soPhan]); cyc = null; } else if (r.trangThai !== 'tam-dung') throw Error('chu kỳ ' + r.trangThai); db.advance(60e3); }
    const before = snap(db); const x = await rp.incr({ smallMax: 3 }); truth.set(x.id, before); db.advance(DAY - 3600e3);
  }
  return { db, rp, truth, cyc, lan };
}
const entriesOf = (rp, extra = []) => [...rp.S.filter(x => x.M).map(x => ({ id: x.id, M: x.M, bytes: Object.values(x.files).reduce((s, b) => s + b.length, 0) })), ...extra];
async function donDepVaKhoiPhuc(rp, truth, extra = [], o = {}) {
  const plan = retentionPlan(entriesOf(rp, extra), o); ok(plan.an_toan, 'kế hoạch không an toàn: ' + plan.loi.join('; '));
  const del = new Set(plan.xoa.map(x => x.id)); rp.S.splice(0, rp.S.length, ...rp.S.filter(x => !del.has(x.id)));
  let n = 0; for (const p of plan.diem) { const { dst, r } = await rp.restoreA(p.id); ok(r.exit === 0, `điểm ${p.id}: exit ${r.exit} ${r.loi || ''}`); const d = diffMaps(truth.get(p.id), snap(dst)); ok(!d.length, `điểm ${p.id} khác nguồn: ${d.slice(0, 3)}`);
    const b = kiemNoiTai(snap(dst)); ok(!b.length, `điểm ${p.id} đối soát: ${JSON.stringify(b[0])}`); n++; }
  return { plan, n };
}
for (const [id, days, soPhan] of [['R01', 28, 7], ['R02', 90, 14], ['R03', 180, 7], ['R04', 365, 7]])
  await TEST(id, `${days} ngày vận hành (gia tăng hằng ngày, chu kỳ toàn bộ chia theo ngân sách đọc ~1/${soPhan} dữ liệu mỗi lần, chạy qua nhiều ngày) → dọn dẹp 7/4/3 → KHÔI PHỤC TỪNG ĐIỂM giữ lại, so nguồn tại mốc + đối soát nghiệp vụ`, async () => {
    const { rp, truth, lan } = await moPhong(days, { soPhan, lanMoiNgay: soPhan === 14 ? 2 : 1 }); const tong = rp.S.length; const { plan, n } = await donDepVaKhoiPhuc(rp, truth);
    ok(lan.length >= Math.floor(days / 30), 'ít chu kỳ hoàn tất: ' + lan.length);
    return `${lan.length} chu kỳ, mỗi chu kỳ ${Math.min(...lan.map(x => x[0]))}–${Math.max(...lan.map(x => x[0]))} lần chạy (${Math.min(...lan.map(x => x[1]))}–${Math.max(...lan.map(x => x[1]))} tệp phần) · ${tong} bản → giữ ${plan.giu.length}, xóa ${plan.xoa.length} (${(plan.giaiPhong / 1024).toFixed(0)} KiB) · ${n}/${plan.diemConLai} điểm khôi phục đúng nguồn`; });
// GĐ 2.3.4.2 (yêu cầu P0-04 mục IV.6): phát hiện thiếu bản / bản hỏng / chuỗi gãy → DỪNG XÓA toàn bộ (an_toan = false), không chỉ giữ bản lỗi.
// R05–R07 đổi kỳ vọng theo yêu cầu mới này; vẫn kiểm điều kiện cũ (bản lỗi không bao giờ nằm trong danh sách xóa, điểm hợp lệ vẫn khôi phục đúng).
await TEST('R05', 'THIẾU 1 bản gia tăng giữa chuỗi → các bản sau không dựng được chuỗi: KẾ HOẠCH BỊ CHẶN (không xóa gì), bản lỗi không nằm trong danh sách xóa, điểm hợp lệ khôi phục đúng', async () => {
  const { rp, truth } = await moPhong(20); const incrs = rp.S.filter(x => x.M.kind === 'incr'); const gone = incrs[incrs.length - 3]; rp.S.splice(rp.S.indexOf(gone), 1);
  const plan = retentionPlan(entriesOf(rp)), after = incrs.slice(-2).map(x => x.id); ok(!plan.an_toan && plan.chan.some(c => after.some(id => c.startsWith(id))), 'không chặn: ' + JSON.stringify(plan.chan).slice(0, 200));
  ok(after.every(id => !plan.xoa.some(x => x.id === id)), 'bản sau chỗ thiếu nằm trong danh sách xóa');
  let n = 0; for (const p of plan.diem) { const { dst, r } = await rp.restoreA(p.id); ok(r.exit === 0 && !diffMaps(truth.get(p.id), snap(dst)).length, 'điểm ' + p.id); n++; }
  return `chặn xóa: ${plan.chan.length} lý do · ${n} điểm hợp lệ khôi phục đúng`; });
await TEST('R06', 'Tệp HỎNG (sửa 1 byte) trong 1 bản gia tăng → KẾ HOẠCH BỊ CHẶN, bản hỏng không nằm trong danh sách xóa; điểm khác khôi phục đúng', async () => {
  const { rp, truth } = await moPhong(20); const x = rp.S.filter(y => y.M.kind === 'incr').at(-4); const f = Object.keys(x.files).find(n => /^data-/.test(n)); x.files[f] = Buffer.from(x.files[f]); x.files[f][5] ^= 1;
  const errs = verifyManifest(x.M, x.files); ok(errs.length, 'không phát hiện tệp hỏng'); const E = entriesOf(rp).map(e => e.id === x.id ? { ...e, loi: errs[0] } : e);
  const plan = retentionPlan(E); ok(!plan.an_toan && plan.chan.some(c => c.startsWith(x.id)) && !plan.xoa.some(y => y.id === x.id), 'không chặn / xóa bản hỏng');
  rp.S.splice(rp.S.indexOf(rp.S.find(y => y.id === x.id)), 1);
  let n = 0; for (const p of plan.diem) { try { const { dst, r } = await rp.restoreA(p.id); ok(r.exit === 0 && !diffMaps(truth.get(p.id), snap(dst)).length, 'điểm ' + p.id); n++; } catch (e) { if (!/thieu-lien-ket/.test(e.message)) throw e; } }
  return `chặn xóa (${errs[0]}), ${n} điểm không phụ thuộc bản hỏng khôi phục đúng`; });
await TEST('R07', 'CHU KỲ ĐANG CHẠY → giữ, KHÔNG chặn kế hoạch; chu kỳ CHƯA XÁC MINH → giữ + CHẶN xóa; cả hai không tính là điểm khôi phục', async () => {
  const { rp, truth, cyc } = await moPhong(8); ok(cyc, 'không có chu kỳ đang chạy'); const done = rp.S.find(x => x.M.chuKy); const fake = { id: 'chu-ky-chua-xm', M: { ...done.M, id: 'chu-ky-chua-xm', xacMinh: { dat: false } }, bytes: 1 };
  const p1 = retentionPlan(entriesOf(rp, [{ id: cyc.plan.cycleId, M: null, dangChay: true, bytes: 10 }])); ok(p1.an_toan && p1.giu.some(g => g.id === cyc.plan.cycleId), 'chu kỳ đang chạy bị xóa hoặc chặn nhầm: ' + p1.chan);
  const p2 = retentionPlan(entriesOf(rp, [{ id: cyc.plan.cycleId, M: null, dangChay: true, bytes: 10 }, fake])); ok(!p2.an_toan && p2.giu.some(g => g.id === 'chu-ky-chua-xm') && !p2.diem.some(d => d.id === 'chu-ky-chua-xm'), 'chu kỳ chưa xác minh');
  const { n } = await donDepVaKhoiPhuc(rp, truth, [{ id: cyc.plan.cycleId, M: null, dangChay: true, bytes: 10 }]);
  return `đang chạy: giữ, kế hoạch hợp lệ (${n} điểm khôi phục đúng) · chưa xác minh: chặn – ${p2.chan[0]}`; });
await TEST('R08', 'NHIỀU điểm dùng chung 1 nền (1 chu kỳ + 20 gia tăng) → giữ nền + mọi gia tăng trung gian của điểm được giữ, không xóa phụ thuộc', async () => {
  const db = fakeDb(), rp = repo(db); nen(db); const truth = new Map(); await rp.full(); truth.set(rp.S[0].id, null);
  for (let d = 1; d <= 20; d++) { db.set('tasks/d' + d, { d }); const b = snap(db); const x = await rp.incr(); truth.set(x.id, b); db.advance(DAY); }
  const { plan } = await donDepVaKhoiPhuc(rp, truth); ok(plan.xoa.length === 0, 'xóa ' + plan.xoa.map(x => x.id)); return `giữ ${plan.giu.length}/21 (mọi gia tăng là phụ thuộc của điểm mới nhất), ${plan.diemConLai} điểm`; });
await TEST('R09', 'KIỂM AN TOÀN: kế hoạch cố ý bỏ 1 phụ thuộc (chỉ bộ thử) → an_toan = false, TỰ HỦY (không xóa)', async () => {
  const { rp } = await moPhong(15); const plan = retentionPlan(entriesOf(rp), { _thuBoPhuThuoc: true }); ok(!plan.an_toan && plan.loi.length, 'không phát hiện gãy chuỗi'); return plan.loi[0].slice(0, 120); });
await TEST('R10', 'NGUYÊN VĂN QA P0-03: tuần 1 có 2/7 phần, tuần 2 1/7, tuần 3 1/7, tuần 4 7/7 (bản chia phần kiểu 2.3.4) → không coi là điểm khôi phục, KHÔNG xóa; ĐỐI CHỨNG retention 2.3.4 giữ phần rời rạc', async () => {
  const L = []; const add = (w, k, n) => { const at = Date.UTC(2026, 10, 2) + (w * 7 + k) * DAY, id = `w${w}-p${k}`; L.push({ id, at, kind: 'full', M: { id, kind: 'full', phan: `${k}/${n}`, complete: true, markStart: { __t: 'ts', s: at / 1000, n: 0 }, project: P } }); };
  add(0, 1, 7); add(0, 2, 7); add(1, 1, 7); add(2, 3, 7); for (let k = 1; k <= 7; k++) add(3, k, 7);
  const old = OLD.retention(L.map(x => ({ id: x.id, at: x.at, kind: 'full' }))), keptOld = old.keep.filter(id => !id.startsWith('w3')); ok(keptOld.length > 0, 'đối chứng không tái hiện');
  const plan = retentionPlan(L.map(x => ({ id: x.id, M: x.M, bytes: 10 }))); ok(plan.xoa.length === 0 && plan.diem.length === 0 && plan.giu.every(g => g.lyDo.some(l => /chua-xac-minh-hoac-dinh-dang-cu/.test(l))), JSON.stringify(plan).slice(0, 300));
  return `2.3.4 giữ phần rời rạc ${keptOld.join(',')} như thể là điểm khôi phục · 2.3.4.1: 0 điểm, 0 xóa, cảnh báo định dạng cũ`; });
await TEST('R11', 'Báo cáo dọn dẹp đủ thông tin: giữ / xóa + lý do, dung lượng giải phóng, phụ thuộc, điểm còn lại, mã kế hoạch (để xác nhận xóa)', async () => {
  const { rp } = await moPhong(30); const p = retentionPlan(entriesOf(rp)); ok(p.planSha && p.giu.every(g => g.lyDo.length) && p.xoa.every(x => x.lyDo && x.bytes > 0) && p.diem.every(d => d.phuThuoc.length) && typeof p.giaiPhong === 'number', 'thiếu trường');
  return `giữ ${p.giu.length}, xóa ${p.xoa.length}, giải phóng ${p.giaiPhong} B, ${p.diemConLai} điểm, mã ${p.planSha.slice(0, 8)}`; });

// ================================== ĐỐI SOÁT NGHIỆP VỤ ==================================
await TEST('D01', 'Đối soát phát hiện sai lệch nghiệp vụ cấy vào CSDL đã khôi phục: đầu phiếu ≠ dòng (B-01/B-02), thiếu bút toán (B-03), bút toán mồ côi (B-04), lũy kế PO (B-05), mất chữ ký (B-06), gãy liên kết (B-07), mất nhật ký quyền (B-08); so nguồn: THIẾU / THỪA / KHÁC (B-10/11/12); KHÔNG sửa gì', async () => {
  const db = fakeDb(); nen(db); taoPhieu(db, 'r1', T0); await ghiDong(db, 'r1', 0, 10, 5, T0); await ghiDong(db, 'r1', 1, 4, 5, T0); const src = snap(db), S = new Map(src);
  S.set('receipts/r1', { ...S.get('receipts/r1'), nDone: 1, totDone: 50 }); S.delete('project_costs/p1/entries/rcv_r1_1'); S.set('project_costs/p1/entries/rcv_r9_0', { amount: 1 }); S.set('po_track/po1/lines/0', { ...S.get('po_track/po1/lines/0'), rcv: 99 });
  S.delete('opening_balance/CS1/sign/bgd'); S.set('tasks/t1', { ...S.get('tasks/t1'), projectId: 'p9' }); S.set('users/u3', { ...S.get('users/u3'), permAuditId: 'k404' }); const h0 = sha256(JSON.stringify([...S]));
  const a = kiemNoiTai(S), b = soVoiNguon(src, S), ma = new Set([...a, ...b].map(x => x.ma)); for (const m of ['B-01', 'B-02', 'B-03', 'B-04', 'B-05', 'B-06', 'B-07', 'B-08', 'B-10', 'B-11', 'B-12']) ok(ma.has(m), 'không phát hiện ' + m);
  ok(sha256(JSON.stringify([...S])) === h0, 'đối soát đã SỬA dữ liệu'); ok([...a, ...b].every(x => x.duongDan && x.mucDo && x.nguyenNhan && x.deXuat && 'dung' in x && 'khoiPhuc' in x), 'thiếu trường báo cáo');
  return `${a.length + b.length} sai lệch, mã ${[...ma].sort().join(',')} · nhóm ${JSON.stringify(tongHop([...a, ...b]))}`; });
await TEST('D02', 'Đối soát trên kết quả khôi phục ĐÚNG (chuỗi chu kỳ + gia tăng có phiếu, PO, bút toán, chữ ký) → 0 sai lệch', async () => {
  const { got } = await kichBanGiaTang(db => taoPhieu(db, 'r1', T0 - DAY), db => ghiDong(db, 'r1', 0, 75, 120000, T0)); ok(!kiemNoiTai(got).length, 'có sai lệch'); return '0 sai lệch'; });

// ---------------------------------------------------------------------------------
for (const [id, st, name, d, t] of R) console.log(st.padEnd(14), id.padEnd(5), name, '|', d, `(${t} ms)`);
const pass = R.filter(r => r[1].startsWith('PASS')).length; console.log(`TỔNG ${pass}/${R.length}`);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify(R.map(([id, st, ten, chiTiet, ms]) => ({ id, st, ten, chiTiet, ms })), null, 1));
process.exit(pass === R.length ? 0 : 1);
