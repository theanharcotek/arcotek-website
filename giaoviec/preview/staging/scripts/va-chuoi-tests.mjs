// GĐ 2.3.5.4 – VÁ CHUỖI: bản toàn bộ dẫn xuất từ chuỗi cục bộ phải khôi phục RA ĐÚNG như chính chuỗi, 0 lượt đọc Firestore; quy mô 75.720 tài liệu
// qua nhiều ngày hạn mức (ngân sách ghi / đọc thật). Firestore GIẢ LẬP – PASS MÔ PHỎNG (không phải Emulator, không phải project thật).
//   node va-chuoi-tests.mjs [--json ra.json] [--quy-mo 75720]
import { writeFileSync, mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { backupRun, restoreRun, restoreChain, loadSet, gopChuoi, buildState, planEmpty, enc, tomKey } from './sao-luu-lib.mjs';
import { makeDb, Timestamp as TS, GeoPoint as GP, FieldValue as FV, FieldPath } from './gia-lap/firestore-bo-nho.mjs';
import { taoNganSach, datDongHo, tinhTrang } from './ngan-sach.mjs';
const T0 = 1767000000000, KEY = 'khoa-thu-vc', R = [], ok = (c, m) => { if (!c) throw Error(m); }, A = process.argv.slice(2), QM = +(A.includes('--quy-mo') ? A[A.indexOf('--quy-mo') + 1] : 75720);
const TEST = async (id, ten, fn) => { const t = Date.now(); try { R.push({ id, kq: 'PASS mô phỏng', ten, ct: await fn(), ms: Date.now() - t }); } catch (e) { R.push({ id, kq: 'FAIL', ten, ct: e.message, ms: Date.now() - t }); } };
function fake(name) { const db = makeDb({ name, t0Ms: T0 }); db.M = db.M(); db.__ten = name;
  db.set = (p, d) => db.raw.set(p, { ...d, _u: FV.serverTimestamp() });
  db.xoa = (p, by = 'u1') => { const k = '_xoa/' + tomKey(p), o = db.M.get(k), b = db.batch(); b.delete(db.doc(p)); b.set(db.doc(k), { path: p, col: p.split('/')[0], by, deletedAt: FV.serverTimestamp(), ver: (o ? o.d.ver : 0) + 1, _u: FV.serverTimestamp() }); return b.commit(); };
  return db; }
const T = db => ({ Timestamp: TS, GeoPoint: GP, FieldPath, FieldValue: FV, projectId: db.__ten, ref: p => db.doc(p) });
function kho() { const S = []; return { S, list: () => S.map(x => ({ id: x.id, M: x.M })),
  async chay(db, kind) { const r = await backupRun(db, { project: 'demo-vc-nguon', kind, key: KEY, Timestamp: TS, FieldPath, prevList: S.map(x => ({ id: x.id, M: x.M })), now: () => db.now().toMillis(), per: 5000 }); S.push(r); db.advance(5); return r; },
  sets(den) { return restoreChain(this.list(), den).map(id => { const x = this.S.find(y => y.id === id); return loadSet(x.M, x.files, KEY); }); },
  them(r) { this.S.push({ id: r.M.id, M: r.M, files: r.files }); } }; }
const trangThai = db => new Map([...db.M].filter(([p]) => !p.startsWith('_khoa')).map(([p, x]) => [p, JSON.stringify(enc(x.d))]));
const giong = (a, b) => { const sai = []; for (const [p, v] of a) if (b.get(p) !== v) sai.push(p); for (const p of b.keys()) if (!a.has(p)) sai.push(p + '(thừa)'); return sai; };
async function khoiPhuc(sets, ten) { const d = fake(ten); const r = await restoreRun(d, { sets, mode: 'A', write: true, T: T(d) }); ok(r.exit === 0, ten + ' mã ' + r.exit + ' ' + (r.loi || '')); return d; }

// ---- chuỗi 1 toàn bộ + 30 gia tăng có sửa / tạo / xóa (kèm nhật ký xóa) ----
const db = fake('nguon'), K = kho(); db.raw.set('system/theo_doi', { batBuoc: true, tuLuc: FV.serverTimestamp(), _u: FV.serverTimestamp() });
for (let i = 1; i <= 400; i++) db.set('items/a' + String(i).padStart(5, '0'), { name: 'Vật tư ' + i, qty: i % 9, at: new TS(1767000000 + i, i * 7) });
for (let i = 1; i <= 60; i++) db.set('tasks/t' + i, { title: 'Việc ' + i, memberUids: ['u' + (i % 7)], loc: new GP(10.9, 106.8) });
db.set('receipts/r1', { poId: 'po1', status: 'xong' }); db.set('receipts/r1/lines/0', { qty: 2, price: 10 });
await K.chay(db, 'full');
for (let k = 1; k <= 30; k++) { db.set('items/a' + String(k * 7).padStart(5, '0'), { name: 'sửa vòng ' + k, qty: k });
  db.set('tasks/n' + k, { title: 'việc mới ' + k, memberUids: ['u1'] }); if (k % 3 === 0) await db.xoa('items/a' + String(k * 11).padStart(5, '0'));
  if (k % 5 === 0) db.set('receipts/r1/lines/' + k, { qty: k, price: 1 }); await K.chay(db, 'incr'); }
const CHUOI = K.sets(), CUOI = K.S[K.S.length - 1].id;

await TEST('VC-01', 'Gộp 31 bản (1 toàn bộ + 30 gia tăng) → 1 bản toàn bộ dẫn xuất, 0 lượt đọc Firestore (đếm trên CSDL nguồn không đổi), tự đối chiếu đạt', async () => {
  const st0 = JSON.stringify(db.stats); const r = gopChuoi(CHUOI, { key: KEY }); ok(JSON.stringify(db.stats) === st0, 'có lượt đọc CSDL khi gộp');
  ok(r.M.vaChuoi.xacMinh.dat && r.M.vaChuoi.soBan === 31 && r.M.reads === 0, 'manifest'); K.them(r);
  return `${r.M.id}: ${r.M.docs} tài liệu tại mốc, ${Object.keys(r.files).length} tệp, tự đối chiếu ${r.M.vaChuoi.xacMinh.kiem}/${r.M.vaChuoi.xacMinh.kiem}`; });

await TEST('VC-02', 'Khôi phục từ bản vá chuỗi = khôi phục từ chuỗi 31 bản (mọi đường dẫn, mọi trường, giữ kiểu Timestamp / GeoPoint), restoreChain chọn bản vá làm nền', async () => {
  const ids = restoreChain(K.list()); ok(ids.length === 1 && ids[0].startsWith('vc-'), 'chuỗi chọn: ' + ids.join(' → '));
  const a = await khoiPhuc(CHUOI, 'dich-chuoi'), b = await khoiPhuc(K.sets(), 'dich-vc'), sai = giong(trangThai(a), trangThai(b)); ok(!sai.length, 'khác: ' + sai.slice(0, 5));
  return `chuỗi chọn [${ids}] · ${trangThai(a).size} tài liệu trùng khớp 100%`; });

await TEST('VC-03', 'Gia tăng SAU khi vá: bản gia tăng mới (prev = bản cuối chuỗi cũ) nối vào bản vá chuỗi; khôi phục = chuỗi đầy đủ cũ + gia tăng mới', async () => {
  db.set('items/a00002', { name: 'sau vá', qty: 99 }); await db.xoa('items/a00003'); db.set('tasks/sauva', { title: 'x', memberUids: ['u2'] }); await K.chay(db, 'incr');
  const ids = restoreChain(K.list()); ok(ids.length === 2 && ids[0].startsWith('vc-'), 'chuỗi: ' + ids.join(' → '));
  const dayDu = restoreChain(K.list().filter(x => !x.id.startsWith('vc-'))).map(id => { const x = K.S.find(y => y.id === id); return loadSet(x.M, x.files, KEY); });
  const a = await khoiPhuc(dayDu, 'dich-day-du'), b = await khoiPhuc(K.sets(), 'dich-vc-tiep'), sai = giong(trangThai(a), trangThai(b)); ok(!sai.length, 'khác: ' + sai.slice(0, 5));
  return `chuỗi [${ids.join(' → ')}] (2 bản thay vì ${dayDu.length}) · trùng khớp ${trangThai(a).size} tài liệu`; });

await TEST('VC-04', 'An toàn: sửa 1 byte tệp bản vá → từ chối (SHA-256); trạng thái CHƯA RÕ tại mốc (sửa trong lúc sao lưu) → KHÔNG gộp', async () => {
  const vc = K.S.find(x => x.id.startsWith('vc-')), f = Object.keys(vc.files)[0], hong = { ...vc.files, [f]: Buffer.concat([vc.files[f].subarray(0, 60), Buffer.from([vc.files[f][60] ^ 1]), vc.files[f].subarray(61)]) };
  let loi1 = null; try { loadSet(vc.M, hong, KEY); } catch (e) { loi1 = e.message; } ok(/SHA-256 sai/.test(loi1 || ''), 'không bắt được tệp sửa: ' + loi1);
  const gia = CHUOI.map(x => ({ ...x, docs: [...x.docs] })), c = gia[gia.length - 1], d0 = c.docs[0]; c.docs[0] = { ...d0, u: { s: 9e9, n: 0 } };   // phiên bản SAU mốc của tài liệu có trước → '?'
  let loi2 = null; try { gopChuoi(gia, { key: KEY }); } catch (e) { loi2 = e.message; } ok(/khong-gop-duoc/.test(loi2 || ''), 'gộp dù có trạng thái chưa rõ: ' + loi2);
  return 'tệp sửa → ' + loi1.slice(0, 60) + ' · trạng thái chưa rõ → ' + loi2.slice(0, 70); });

await TEST('VC-05', `QUY MÔ ${QM.toLocaleString('vi-VN')} tài liệu: vá chuỗi (toàn bộ + 21 gia tăng) 0 lượt đọc; khôi phục từ bản vá qua NHIỀU NGÀY hạn mức (ghi ≤ 18.000, đọc ≤ 45.000/ngày – Spark trừ dự phòng) → đủ + đối soát theo lô`, async () => {
  const L = fake('lon'), KL = kho(); L.raw.set('system/theo_doi', { batBuoc: true, tuLuc: FV.serverTimestamp(), _u: FV.serverTimestamp() });
  const nhom = [['items', 0.20], ['tasks', 0.25], ['receipts', 0.15], ['chats', 0.40]], so = {}; let dem = 1;
  for (const [c, tl] of nhom) { so[c] = Math.round((QM - 1) * tl); }
  so.chats += (QM - 1) - Object.values(so).reduce((a, b) => a + b, 0);
  for (const [c] of nhom) for (let i = 0; i < so[c]; i++) { L.raw.set(`${c}/${c[0]}${String(i).padStart(6, '0')}`, { i, ten: c + ' ' + i, at: new TS(1767000000 + i, 0), _u: FV.serverTimestamp() }); dem++; }
  await KL.chay(L, 'full'); for (let k = 1; k <= 21; k++) { for (let j = 0; j < 40; j++) L.set(`tasks/t${String((k * 97 + j * 13) % so.tasks).padStart(6, '0')}`, { sua: k, j }); await KL.chay(L, 'incr'); }
  const ch = KL.sets(), st0 = JSON.stringify(L.stats), t0 = Date.now(), r = gopChuoi(ch, { key: KEY }), msGop = Date.now() - t0; ok(JSON.stringify(L.stats) === st0 && r.M.docs === QM, `gộp: ${r.M.docs} tài liệu, đọc CSDL ${JSON.stringify(L.stats) !== st0}`);
  KL.them(r); const sets = KL.sets(); ok(sets.length === 1, 'chuỗi sau vá ' + sets.length + ' bản');
  // khôi phục nhiều ngày với ngân sách thật
  const SO = mkdtempSync(join(tmpdir(), 'so-vc-')); let gio = Date.parse('2027-02-01T17:00:00Z'); datDongHo(() => new Date(gio));
  const D = fake('dich-lon'); let rep, ngay = 0; const nk = [];
  do { const NG = taoNganSach({ ngay: 20000, duPhong: 2000, so: join(SO, 'ghi.json'), viec: 'g' + ngay }), ND = taoNganSach({ ngay: 50000, duPhong: 5000, so: join(SO, 'doc.json'), viec: 'd' + ngay }), NX = taoNganSach({ ngay: 20000, duPhong: 100, so: join(SO, 'xoa.json'), viec: 'x' + ngay });
    rep = await restoreRun(D, { sets, mode: 'A', write: true, T: T(D), batchSize: 450, nganSachGhi: NG, nganSachDich: ND, nganSachXoa: NX, doiSoatLo: 300 }); for (const N of [NG, ND, NX]) N.ketToan({ ketQua: rep.exit });
    ok(NG.tong <= 18000 && ND.tong <= 45000, `ngày ${ngay + 1} vượt: ghi ${NG.tong} đọc ${ND.tong}`); nk.push(`N${ngay + 1}: ghi ${NG.tong}/đọc ${ND.tong}${rep.exit === 11 ? ' (tạm dừng)' : ''}`);
    ok([0, 11].includes(rep.exit), `ngày ${ngay + 1} mã ${rep.exit} ${rep.loi}`); ngay++; gio += 24 * 3600e3; } while (rep.exit === 11 && ngay < 15);
  datDongHo(null); ok(rep.exit === 0 && rep.doiSoat.length === 0, 'kết thúc mã ' + rep.exit);
  const nDich = [...D.M.keys()].filter(p => !p.startsWith('_khoa')).length; ok(nDich === QM, `đích ${nDich} ≠ ${QM}`);
  return `gộp 22 bản → 1 (${QM.toLocaleString('vi-VN')} tài liệu, ${msGop} ms, 0 lượt đọc) · khôi phục ${ngay} ngày hạn mức: ${nk.join(' · ')} · đích đủ ${nDich.toLocaleString('vi-VN')} tài liệu, đối soát 0 sai lệch`; });

const dat = R.filter(x => x.kq !== 'FAIL').length;
for (const x of R) console.log(`${x.kq.padEnd(14)} ${x.id}  ${x.ten} | ${x.ct} (${x.ms} ms)`);
console.log(`TỔNG ${dat}/${R.length} – PASS MÔ PHỎNG (Firestore giả lập; chưa chạy Emulator / project thật)`);
const j = A.indexOf('--json'); if (j >= 0) writeFileSync(A[j + 1], JSON.stringify(R, null, 1));
process.exit(dat === R.length ? 0 : 1);
