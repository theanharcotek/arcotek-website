// GĐ 2.3.5.4 – NGÂN SÁCH GHI THẬT khi khôi phục + sổ ngày bền + tiếp tục nhiều ngày + đối soát theo lô. Firestore GIẢ LẬP (PASS MÔ PHỎNG, không phải Emulator).
// Đếm ĐỘC LẬP số lệnh ghi / xóa / đọc thật sự tới CSDL đích (bọc batch / doc ref của giả lập) và đối chiếu với sổ ngân sách – sổ KHÔNG tự báo cáo cho chính nó.
//   node khoi-phuc-ngan-sach-tests.mjs [--json ra.json]
import { mkdtempSync, writeFileSync, existsSync, readFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { backupRun, restoreRun, restoreChain, loadSet, enc } from './sao-luu-lib.mjs';
import { makeDb, Timestamp as TS, GeoPoint as GP, FieldValue as FV, FieldPath } from './gia-lap/firestore-bo-nho.mjs';
import { taoNganSach, ghiNhanNgoai, ngayHanMuc, datDongHo, tinhTrang } from './ngan-sach.mjs';
const T0 = 1767000000000, KEY = 'khoa-thu-ns', R = [], ok = (c, m) => { if (!c) throw Error(m); };
const TEST = async (id, ten, fn) => { try { R.push({ id, kq: 'PASS mô phỏng', ten, ct: await fn() }); } catch (e) { R.push({ id, kq: 'FAIL', ten, ct: e.message }); } };
const fake = name => { const db = makeDb({ name, t0Ms: T0 }); db.M = db.M(); db.set = (p, d) => db.raw.set(p, { ...d, _u: FV.serverTimestamp() }); return db; };
/** Bọc CSDL đích: đếm ĐỘC LẬP lệnh ghi (create/update/set) và xóa thật sự đã commit, và số tài liệu đọc (stats của giả lập). */
function demThat(db) { const D = { ghi: 0, xoa: 0 }, docGoc = db.doc.bind(db), batchGoc = db.batch.bind(db);
  db.doc = p => { const r = docGoc(p); return { ...r, path: r.path, id: r.id, get: () => r.get(),
    create: async d => { const x = await r.create(d); D.ghi++; return x; }, update: async (d, o) => { const x = await r.update(d, o); D.ghi++; return x; },
    set: async (d, o) => { const x = await r.set(d, o); D.ghi++; return x; }, delete: async o => { const x = await r.delete(o); D.xoa++; return x; }, __r: r }; };
  db.batch = () => { const b = batchGoc(); let g = 0, x = 0; const o = { create: (r, d) => { b.create(r.__r || r, d); g++; return o; }, update: (r, d, p) => { b.update(r.__r || r, d, p); g++; return o; },
    set: (r, d, p) => { b.set(r.__r || r, d, p); g++; return o; }, delete: (r, p) => { b.delete(r.__r || r, p); x++; return o; }, commit: async () => { const k = await b.commit(); D.ghi += g; D.xoa += x; return k; } }; return o; };
  db.getAll = async (...rs) => Promise.all(rs.map(r => (r.__r || r).get()));
  D.doc = () => db.stats.doc + db.stats.list + (db.stats.count || 0); return D; }
const T = db => ({ Timestamp: TS, GeoPoint: GP, FieldPath, FieldValue: FV, projectId: db.__ten, ref: p => db.doc(p) });
async function nguon(n = 300) { const db = fake('nguon'); db.raw.set('system/theo_doi', { batBuoc: true, tuLuc: FV.serverTimestamp(), _u: FV.serverTimestamp() });
  for (let i = 1; i <= n; i++) db.set('items/a' + String(i).padStart(5, '0'), { name: 'Vật tư ' + i, qty: i % 7, at: new TS(1767000000 + i, i) });
  for (let i = 1; i <= 20; i++) db.set('tasks/t' + i, { title: 'Việc ' + i, memberUids: ['u1'] });
  db.set('receipts/r1', { poId: 'po1', status: 'xong' }); db.set('receipts/r1/lines/0', { qty: 2, price: 10 });
  const r = await backupRun(db, { project: 'demo-ns-nguon', kind: 'full', key: KEY, Timestamp: TS, FieldPath, prevList: [], now: () => db.now().toMillis(), per: 5000 });
  return restoreChain([{ id: r.id, M: r.M }]).map(() => loadSet(r.M, r.files, KEY)); }
const dich = ten => { const db = fake(ten); db.__ten = ten; const D = demThat(db); return { db, D }; };
const SO = mkdtempSync(join(tmpdir(), 'so-ns-')), f = k => join(SO, k + '.json');
let gio = Date.parse('2027-01-05T18:00:00Z'); datDongHo(() => new Date(gio));   // 10:00 giờ Los Angeles
const sangNgay = () => { gio += 24 * 3600e3; };
const ns = (k, ngay, duPhong = 0, lanChay = Infinity) => taoNganSach({ ngay, duPhong, lanChay, so: f(k), viec: k + '-' + Math.random().toString(36).slice(2, 7) });
/** Một "lần chạy CLI": tạo 3 ngân sách theo sổ, restoreRun, kết toán (như khoi-phuc.mjs). */
async function lanChay(db, sets, { ghiNgay, docNgay = 1e6, xoaNgay = 1e6, batchSize = 400, doiSoatLo = 50, ten = 's' }) {
  const NG = ns(ten + '-ghi', ghiNgay), ND = ns(ten + '-doc', docNgay), NX = ns(ten + '-xoa', xoaNgay);
  const rep = await restoreRun(db, { sets, mode: 'A', write: true, T: T(db), batchSize, nganSachGhi: NG, nganSachDich: ND, nganSachXoa: NX, doiSoatLo });
  for (const N of [NG, ND, NX]) N.ketToan({ ketQua: rep.exit }); return { rep, NG, ND, NX }; }
const SETS = await nguon(300), TONG = 300 + 20 + 3;   // 323 tài liệu (gồm system/theo_doi, receipts + 1 dòng)
const trangThaiKhoa = db => { const x = db.M.get('_khoa_khoi_phuc/khoa'); return x ? x.d.trangThai : null; };

await TEST('NS-01', 'Hạn mức THẤP (60 ghi/ngày, 323 tài liệu): dừng PAUSED mã 11, số lệnh ghi đo độc lập ≤ 60 và = sổ ngày, đích giữ khóa PAUSED', async () => {
  const { db, D } = dich('demo-ns-01'); const { rep } = await lanChay(db, SETS, { ghiNgay: 60, ten: 'n1' }); const so = tinhTrang(f('n1-ghi'));
  ok(rep.exit === 11, 'mã ' + rep.exit + ' ' + rep.loi); ok(D.ghi <= 60, 'đo được ' + D.ghi + ' > 60'); ok(so.daDung === D.ghi, `sổ ${so.daDung} ≠ đo ${D.ghi}`); ok(trangThaiKhoa(db) === 'PAUSED', 'khóa ' + trangThaiKhoa(db));
  return `đã ghi ${rep.daGhi} tài liệu · lệnh ghi đo độc lập ${D.ghi} = sổ ${so.daDung} ≤ 60 · khóa PAUSED`; });

await TEST('NS-02', 'CẠN GIỮA PHIÊN: lô 400 bị thu nhỏ theo phần còn lại (không lô nào vượt); lần chạy thứ hai cùng ngày không ghi gì, không đọc lại cây', async () => {
  const { db, D } = dich('demo-ns-02'); const a = await lanChay(db, SETS, { ghiNgay: 100, batchSize: 400, ten: 'n2' }); const g1 = D.ghi, d1 = D.doc();
  ok(a.rep.exit === 11 && g1 <= 100, `lần 1 mã ${a.rep.exit}, ghi ${g1}`); ok(a.rep.checkpoint && a.rep.checkpoint.daGhi === a.rep.daGhi, 'checkpoint');
  const b = await lanChay(db, SETS, { ghiNgay: 100, ten: 'n2' }); const d2 = D.doc() - d1;
  ok(b.rep.exit === 11, 'lần 2 mã ' + b.rep.exit); ok(D.ghi === g1, `lần 2 vẫn ghi ${D.ghi - g1} lệnh khi sổ ngày đã cạn`); ok(d2 <= 2, 'lần 2 đọc ' + d2 + ' tài liệu (không được đọc lại cây)');
  return `lần 1: ${a.rep.daGhi} tài liệu trong ${g1} lệnh ghi (≤ 100) · lần 2 cùng ngày: 0 lệnh ghi, ${d2} lượt đọc`; });

await TEST('NS-03', 'KHỞI ĐỘNG LẠI + ĐỔI NGÀY hạn mức (Los Angeles): tiếp tục từ khóa (không ALREADY_EXISTS, không đọc lại cây), phục hồi qua NHIỀU NGÀY tới đủ + đối soát theo lô → mã 0, khóa gỡ cuối cùng', async () => {
  const { db, D } = dich('demo-ns-03'); const nhat = []; let rep, ngay = 0, khoaTruocCuoi = true;
  do { const r = await lanChay(db, SETS, { ghiNgay: 90, docNgay: 120, ten: 'n3' }); rep = r.rep; nhat.push(`${ngayHanMuc()}: mã ${rep.exit} ghi ${r.NG.tong} đọc ${r.ND.tong}${rep.doiSoatTheoLo ? ' đối soát ' + rep.doiSoatTheoLo.den + '/' + rep.doiSoatTheoLo.tong : ''}`);
    ok(![7, 10, 3, 6].includes(rep.exit), 'ngày ' + ngay + ': mã ' + rep.exit + ' ' + rep.loi); ok(r.NG.tong <= 90 && r.ND.tong <= 120, 'vượt ngân sách ngày');
    if (rep.exit === 11) { ok(trangThaiKhoa(db), 'đích MẤT KHÓA khi chưa xong – không được mở lại'); sangNgay(); }
    ngay++; } while (rep.exit === 11 && ngay < 20);
  ok(rep.exit === 0, 'kết thúc mã ' + rep.exit + ' ' + rep.loi); ok(!trangThaiKhoa(db), 'khóa chưa gỡ sau khi xong');
  const so = [...Array(ngay)].length; const mau = fake('mau'); mau.__ten = 'mau'; const r0 = await restoreRun(mau, { sets: SETS, mode: 'A', write: true, T: T(mau) }); ok(r0.exit === 0, 'đối chứng');
  const khac = [...mau.M.keys()].filter(p => !p.startsWith('_khoa')).filter(p => JSON.stringify(enc(mau.M.get(p).d)) !== JSON.stringify(enc((db.M.get(p) || {}).d || null)));
  ok(!khac.length && [...db.M.keys()].filter(p => !p.startsWith('_khoa')).length === [...mau.M.keys()].filter(p => !p.startsWith('_khoa')).length, 'đích ≠ khôi phục một lần: ' + khac.slice(0, 3));
  return `${so} ngày: ${nhat.join(' | ')} · đích = khôi phục một lần (${TONG} tài liệu) · lệnh ghi đo độc lập tổng ${D.ghi}`; });

await TEST('NS-04', 'TRỪ PHẦN DÙNG TRƯỚC SỰ CỐ + dự phòng: 15.000 ghi đã dùng (nhập từ Usage) → lần khôi phục chỉ được 20.000 − 2.000 − 15.000 = 3.000; ghi nhận lại không cộng trùng', async () => {
  const k = f('n4-ghi'); ghiNhanNgoai(k, { luot: 15000, viec: 'ứng dụng trước sự cố', khoa: 'truoc-su-co-' + ngayHanMuc() }); const x2 = ghiNhanNgoai(k, { luot: 15000, viec: 'lặp', khoa: 'truoc-su-co-' + ngayHanMuc() });
  const N = taoNganSach({ ngay: 20000, duPhong: 2000, so: k, viec: 'kp' }); ok(N.dat === 3000, 'được ' + N.dat); ok(x2.daCo, 'ghi nhận lặp bị cộng'); N.ketToan();
  return 'ngân sách lần này 3.000 · ghi nhận lặp bỏ qua'; });

await TEST('NS-05', 'CHẠY SONG SONG không tiêu trùng: (a) hai tiến trình cùng sổ – phần đặt chỗ cộng lại ≤ hạn mức ngày; (b) hai lần khôi phục cùng đích – lần sau bị khóa (mã 10), không ghi', async () => {
  const k = f('n5-ghi'), A = taoNganSach({ ngay: 100, so: k, viec: 'A', pid: process.pid }), B = taoNganSach({ ngay: 100, so: k, viec: 'B', pid: process.pid });
  ok(A.dat + B.dat <= 100 && A.dat === 100 && B.dat === 0, `đặt chỗ ${A.dat} + ${B.dat}`); A.ketToan(); B.ketToan();
  const { db, D } = dich('demo-ns-05'); const NG = ns('n5b', 1e6), NG2 = ns('n5c', 1e6); let chen = null;
  db.hooks.beforeCommit = async () => { if (chen) return; chen = 'dang'; chen = await restoreRun(db, { sets: SETS, mode: 'A', write: true, T: T(db), nganSachGhi: NG2 }); };   // tiến trình 2 chen vào GIỮA lần ghi của tiến trình 1
  const r1 = await restoreRun(db, { sets: SETS, mode: 'A', write: true, T: T(db), batchSize: 50, nganSachGhi: NG }); db.hooks.beforeCommit = null;
  ok(r1.exit === 0 && chen.exit === 10, `mã ${r1.exit} / ${chen.exit} ${chen.loi || ''}`); ok(NG2.tong === 0, 'lần bị chặn vẫn tiêu ' + NG2.tong + ' lệnh ghi');
  return `sổ: ${A.dat} + ${B.dat} ≤ 100 · khôi phục song song: mã ${r1.exit} / ${chen.exit}, lần bị chặn tiêu ${NG2.tong} lệnh ghi`; });

await TEST('NS-06', 'NGÀY HẠN MỨC theo America/Los_Angeles (kể cả hai ngày đổi giờ 14/3 và 7/11/2027): mùa đông sang ngày lúc 08:00Z (PST), mùa hè lúc 07:00Z (PDT)', async () => {
  const c = [['2027-01-03T07:59:00Z', '2027-01-02'], ['2027-01-03T08:00:00Z', '2027-01-03'], ['2027-03-14T07:59:00Z', '2027-03-13'], ['2027-03-14T08:00:00Z', '2027-03-14'],
    ['2027-07-01T06:59:00Z', '2027-06-30'], ['2027-07-01T07:00:00Z', '2027-07-01'], ['2027-11-07T06:59:00Z', '2027-11-06'], ['2027-11-07T07:00:00Z', '2027-11-07'], ['2027-11-08T07:59:00Z', '2027-11-07'], ['2027-11-08T08:00:00Z', '2027-11-08']];
  const sai = c.filter(([t, d]) => ngayHanMuc(new Date(t)) !== d); ok(!sai.length, 'sai: ' + sai.map(x => x[0] + '→' + ngayHanMuc(new Date(x[0]))).join(', '));
  return c.length + ' mốc đúng'; });

await TEST('NS-07', 'KHÔNG MỞ LẠI khi chưa đối chiếu xong: ghi đủ nhưng hết ngân sách đọc giữa đối soát → mã 11, khóa DOI_SOAT còn; ngày sau đối soát tiếp từ vị trí (không đọc lại từ đầu) → mã 0', async () => {
  const { db, D } = dich('demo-ns-07'); const a = await lanChay(db, SETS, { ghiNgay: 1e6, docNgay: 100, doiSoatLo: 40, ten: 'n7' });
  ok(a.rep.exit === 11 && trangThaiKhoa(db) === 'DOI_SOAT', `mã ${a.rep.exit}, khóa ${trangThaiKhoa(db)}`); const den = a.rep.doiSoatTheoLo.den; sangNgay();
  const d0 = D.doc(); const b = await lanChay(db, SETS, { ghiNgay: 1e6, docNgay: 1e6, doiSoatLo: 40, ten: 'n7' }); const docNgay2 = D.doc() - d0;
  ok(b.rep.exit === 0 && !trangThaiKhoa(db), `ngày 2 mã ${b.rep.exit} ${b.rep.loi || ''}`); ok(docNgay2 < TONG, `ngày 2 đọc ${docNgay2} ≥ ${TONG} (đọc lại từ đầu)`);
  return `ngày 1: ghi đủ, đối soát ${den}/${TONG} rồi dừng (khóa DOI_SOAT) · ngày 2: đọc ${docNgay2} lượt, xong, gỡ khóa`; });

await TEST('NS-08', 'ĐỐI SOÁT THEO LÔ bắt lỗi: sửa 1 tài liệu đích giữa hai ngày → mã 6; thêm 1 tài liệu thừa → đếm tập hợp phát hiện (mã 6)', async () => {
  const kq = [];
  for (const kieu of ['sua', 'thua']) { const { db } = dich('demo-ns-08' + kieu); const a = await lanChay(db, SETS, { ghiNgay: 200, ten: 'n8' + kieu });
    ok(a.rep.exit === 11, 'ngày 1 mã ' + a.rep.exit); if (kieu === 'sua') db.raw.set('items/a00001', { name: 'BỊ SỬA' }); else db.raw.set('items/zz-thua', { name: 'thừa' }); sangNgay();
    let rep; for (let i = 0; i < 6; i++) { rep = (await lanChay(db, SETS, { ghiNgay: 200, ten: 'n8' + kieu })).rep; if (rep.exit !== 11) break; sangNgay(); }
    ok(rep.exit === 6, kieu + ': mã ' + rep.exit + ' ' + rep.loi); kq.push(`${kieu}: ${rep.doiSoat.slice(0, 1).map(x => x.path + ' ' + x.loi)}`); }
  return kq.join(' · '); });

await TEST('NS-09', 'SỔ BỀN XUYÊN LẦN CHẠY: tổng sổ các ngày = tổng lệnh ghi + xóa đo độc lập (không thiếu lần nào, gồm khóa / cập nhật khóa / gỡ khóa)', async () => {
  const { db, D } = dich('demo-ns-09'); let tongSoGhi = 0, tongSoXoa = 0, rep;
  for (let i = 0; i < 10; i++) { const r = await lanChay(db, SETS, { ghiNgay: 120, ten: 'n9-' + i }); rep = r.rep; tongSoGhi += tinhTrang(f('n9-' + i + '-ghi')).daDung; tongSoXoa += tinhTrang(f('n9-' + i + '-xoa')).daDung; if (rep.exit !== 11) break; sangNgay(); }
  ok(rep.exit === 0, 'mã ' + rep.exit); ok(tongSoGhi === D.ghi && tongSoXoa === D.xoa, `sổ ghi ${tongSoGhi}/xóa ${tongSoXoa} ≠ đo ${D.ghi}/${D.xoa}`);
  return `sổ = đo độc lập: ghi ${D.ghi}, xóa ${D.xoa}`; });

datDongHo(null);
const dat = R.filter(x => x.kq !== 'FAIL').length;
for (const x of R) console.log(`${x.kq.padEnd(14)} ${x.id}  ${x.ten} | ${x.ct}`);
console.log(`TỔNG ${dat}/${R.length} – PASS MÔ PHỎNG (Firestore giả lập; hạn mức Spark thật chỉ đo được trên project thật – chưa chạy)`);
const j = process.argv.indexOf('--json'); if (j > 0) writeFileSync(process.argv[j + 1], JSON.stringify(R, null, 1));
process.exit(dat === R.length ? 0 : 1);
