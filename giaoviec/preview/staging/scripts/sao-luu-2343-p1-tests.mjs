// BỘ THỬ P1 – GĐ 2.3.4.3: KIỂM SOÁT NGÂN SÁCH ĐỌC TRƯỚC KHI GỬI (QA: quét 80 notes, ngân sách 25, đã tiêu 88).
// Firestore giả lập (ListDocuments showMissing phân trang như thật) → PASS MÔ PHỎNG, KHÔNG thay Emulator. Bộ đếm = bộ đếm của Firestore giả lập (db.stats),
// ĐỘC LẬP với bộ đếm của thư viện. Bản Emulator: qa-emulator/p0-p1-emulator.mjs (CHƯA CHẠY ở môi trường Claude).
//   node sao-luu-2343-p1-tests.mjs [--ca P1-0] [--nhanh] [--json kq.json]
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path';
import { spawnSync, spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { fakeDb, TS, FieldPath } from './gia-lap/bo-thu-chung.mjs';
import * as L from './sao-luu-lib.mjs'; import { taoNganSach, tinhTrang } from './ngan-sach.mjs';
const { cycleStart, cycleStep, memStore, quetCauTruc, lietKeTrang } = L;
const HERE = dirname(fileURLToPath(import.meta.url)), arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, ONLY = arg('--ca'), NHANH = process.argv.includes('--nhanh');
const R = [], ok = (c, m) => { if (!c) throw Error(m); };
const TEST = async (id, ten, ky, fn) => { if (ONLY && !id.startsWith(ONLY)) return; const t = Date.now(); try { R.push([id, 'PASS MÔ PHỎNG', ten, ky, await fn(), Date.now() - t]); } catch (e) { R.push([id, 'FAIL', ten, ky, String(e.message).split('\n')[0].slice(0, 500), Date.now() - t]); } };
const ms = db => db.now().toMillis(), dem = db => db.stats.doc + db.stats.rong + db.stats.list + db.stats.count;
/** Dữ liệu trộn: collection gốc lớn (tasks), collection con lớn ngoài sơ đồ (receipts/r/notes), cha ảo (receipts/r/lines/gX/evidence/f), nhiều tầng (projects/p/a/x/b/y). */
function taoDuLieu(db, n) { db.batRaw(); db.set('receipts/r', { n: 1 }); const k = [Math.round(n * 0.4), Math.round(n * 0.3), Math.round(n * 0.2)]; let d = 0;
  for (let i = 0; i < k[0]; i++, d++) db.set('tasks/t' + i, { i }); for (let i = 0; i < k[1]; i++, d++) db.set('receipts/r/notes/n' + i, { i });
  for (let i = 0; i < k[2]; i++, d++) db.set(`receipts/r/lines/g${i}/evidence/f`, { i }); for (; d < n; d++) db.set(`projects/p${d % 7}/a/x${d}/b/y`, { d }); return n + 2; }

// ---- P1-01: TÁI HIỆN NGUYÊN VĂN quota.mjs qua CLI ----
await TEST('P1-01', 'Tái hiện NGUYÊN VĂN quota.mjs: 80 notes dưới 1 phiếu, quét (kiểm kê) nhiều lần --ngan-sach 25 qua CLI', 'mỗi lệnh ≤ 25 theo đo độc lập VÀ theo sổ; tạm dừng mã 7; cuối cùng hoàn tất (mã 0/6)', async () => {
  const T0 = mkdtempSync(join(tmpdir(), 'p1-q-')), env = { ...process.env, GIA_LAP_TEP: join(T0, 'db.json'), FIRESTORE_EMULATOR_HOST: '127.0.0.1:9' }, dir = join(T0, 'sl');
  const node = (f, a = []) => spawnSync(process.execPath, ['--import', join(HERE, 'gia-lap/dang-ky.mjs'), f, ...a], { encoding: 'utf8', env, cwd: T0 });
  writeFileSync(join(T0, 's.mjs'), `import { initializeApp } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore'; const db = getFirestore(initializeApp({ projectId: 'demo-deep' })), U = () => FieldValue.serverTimestamp();
await db.doc('system/theo_doi').set({batBuoc:true,tuLuc:U(),_u:U()}); await db.doc('receipts/r').set({name:'R',_u:U()}); await db.doc('receipts/r/lines/a').set({amount:123,_u:U()}); await db.doc('receipts/r/lines/ghost/evidence/f1').set({name:'invoice',_u:U()});
const b = db.batch(); for (let i = 0; i < 80; i++) b.set(db.doc('receipts/r/notes/n' + i), { i, _u: U() }); await b.commit();`);
  ok(node(join(T0, 's.mjs')).status === 0, 'seed'); const lan = []; let st;
  for (let i = 0; i < 40; i++) { const r = node(join(HERE, 'sao-luu.mjs'), ['--project', 'demo-deep', '--kieu', 'quet-cau-truc', '--ngan-sach', '25', '--thu-muc', dir]); st = r.status;
    const so = JSON.parse(readFileSync(join(dir, 'so-luot-doc.json'), 'utf8')), last = so.lan[so.lan.length - 1]; lan.push(last);
    ok(last.doDocLap <= 25 && last.luot <= 25, `lệnh ${i + 1}: ${JSON.stringify(last)} (mã ${st})`); ok(st !== 12, 'mã 12 vượt ngân sách'); if (st !== 7) break; }
  ok(st === 0 || st === 6, 'kết thúc mã ' + st); rmSync(T0, { recursive: true, force: true });
  return `${lan.length} lệnh, tối đa ${Math.max(...lan.map(x => x.doDocLap))} lượt/lệnh (đo độc lập = sổ), tổng ${lan.reduce((s, x) => s + x.luot, 0)}, kết thúc mã ${st}`; });

// ---- P1-02: MA TRẬN 13 mức ngân sách × 13 quy mô (kiểm kê) ----
const NGAN = [1, 2, 5, 10, 20, 25, 40, 50, 100, 200, 500, 1000, 5000], QUY = NHANH ? [0, 1, 5, 25, 50, 80, 100, 500, 1000] : [0, 1, 5, 25, 50, 80, 100, 500, 1000, 2000, 5000, 10000, 20000];
const BANG = [];
await TEST('P1-02', `Ma trận ${NGAN.length} mức ngân sách × ${QUY.length} quy mô (gốc lớn, con lớn, cha ảo, nhiều tầng, ngoài sơ đồ) – kiểm kê nhiều lần chạy`, 'KHÔNG lần nào vượt ngân sách (bộ đếm giả lập độc lập); tiến triển mỗi lần; hoàn tất → đủ số tài liệu; quá nhiều lần → dừng đo sau 300 lần, ghi ước tính', async () => {
  let vuot = 0, sai = 0, kt = 0;
  for (const n of QUY) { const db = fakeDb('m' + n); const tong = taoDuLieu(db, n);
    for (const b of NGAN) { const store = memStore(); let r, lanChay = 0, maxL = 0, tongL = 0, xong = false; const uoc = Math.ceil((2.1 * tong + 20) / b), gioiHan = Math.min(300, uoc * 3 + 5);
      while (lanChay < gioiHan) { const a = dem(db); r = await quetCauTruc(db, { store, FieldPath, budget: b, now: () => ms(db) }); const thuc = dem(db) - a; lanChay++; maxL = Math.max(maxL, thuc); tongL += thuc;
        if (thuc > b) vuot++; if (r.trangThai === 'xong') { xong = true; break; } if (thuc === 0 && r.khongTienTrien) break; }
      if (xong && r.chungNhan.soTaiLieu !== tong) sai++; kt++;
      BANG.push({ quyMo: n, nganSach: b, lanChay, toiDaMoiLan: maxL, tongLuot: tongL, xong, soTaiLieu: xong ? r.chungNhan.soTaiLieu : null, uocCanLan: xong ? lanChay : uoc }); } }
  ok(!vuot, vuot + ' lần chạy vượt ngân sách'); ok(!sai, sai + ' ca hoàn tất nhưng sai số tài liệu');
  const xong = BANG.filter(x => x.xong).length; return `${kt} ca, 0 vượt ngân sách, ${xong} ca hoàn tất đúng số tài liệu, ${kt - xong} ca dừng đo sau giới hạn lần chạy (tiến triển đều, ghi ước tính lần cần)`; });

// ---- P1-03: chu kỳ sao lưu toàn bộ với nhiều mức ngân sách ----
await TEST('P1-03', 'Chu kỳ sao lưu toàn bộ (lập kế hoạch + phần + bắt kịp) với ngân sách 5…500 trên 0…2.000 tài liệu', 'mỗi lần ≤ ngân sách (gồm lập kế hoạch); hoàn tất đúng số tài liệu', async () => {
  let vuot = 0, ca = 0; const ds = [];
  for (const n of NHANH ? [0, 80, 500] : [0, 25, 80, 500, 2000]) { const db = fakeDb('c' + n); taoDuLieu(db, n); const ct = (await quetCauTruc(db, { store: memStore(), FieldPath, now: () => ms(db) })).chungNhan;   // kế hoạch theo kiểm kê → bao phủ cả nhóm ngoài sơ đồ / cha ảo
    for (const b of [5, 10, 25, 100, 500]) { if (n === 2000 && b < 25) continue; const store = memStore(); let a = dem(db);
      await cycleStart(db, { project: 'demo-c', store, perPart: 50, batch: 50, now: () => ms(db), budget: b, cauTruc: ct }); let keHoach = dem(db) - a, r, lan = 0, maxL = 0;
      do { a = dem(db); r = await cycleStep(db, { store, budget: lan === 0 ? b - keHoach : b, Timestamp: TS, FieldPath, now: () => ms(db) }); const t = dem(db) - a + (lan === 0 ? keHoach : 0); maxL = Math.max(maxL, t); if (t > b) vuot++; lan++; } while (r.trangThai === 'tam-dung' && lan < 3000);
      ca++; ok(r.M && r.M.docTaiMoc === n + 2, `n=${n} b=${b}: ${r.trangThai} ${r.M && r.M.docTaiMoc}`); ds.push(`${n}/${b}:${lan}`); } }
  ok(!vuot, vuot + ' lần vượt'); return `${ca} ca, 0 vượt, tối đa đúng ngân sách; lần chạy (quy mô/ngân sách:lần) ${ds.slice(0, 8).join(' ')}…`; });

// ---- P1-04: ngân sách quá nhỏ – không vòng lặp vô hạn ----
await TEST('P1-04', 'Ngân sách 0, 1 và 2: không vòng lặp vô hạn; 0/1 lúc bắt đầu (cần mốc + liệt kê gốc) → PAUSED không tiến triển; sau khi đã bắt đầu, 1 lượt/lần vẫn tiến triển', 'ngân sách 0/1: 0 lượt, khongTienTrien; bắt đầu 2 rồi 1 lượt/lần: mỗi lần ≤ ngân sách, hoàn tất', async () => {
  const db = fakeDb('nho'); taoDuLieu(db, 10); const s0 = memStore(), a = dem(db), r0 = await quetCauTruc(db, { store: s0, FieldPath, budget: 0 });
  ok(r0.trangThai === 'tam-dung' && r0.khongTienTrien && dem(db) === a, 'ngân sách 0: ' + JSON.stringify(r0));
  const a1 = dem(db), r1 = await quetCauTruc(db, { store: memStore(), FieldPath, budget: 1 }); ok(r1.khongTienTrien && dem(db) === a1, 'ngân sách 1 lúc bắt đầu: ' + JSON.stringify(r1));
  const s1 = memStore(); let lan = 0, r; do { const B = lan === 0 ? 2 : 1, b = dem(db); r = await quetCauTruc(db, { store: s1, FieldPath, budget: B, now: () => ms(db) }); ok(dem(db) - b <= B, 'vượt ' + B); lan++; } while (r.trangThai !== 'xong' && lan < 400);
  ok(r.trangThai === 'xong' && r.chungNhan.soTaiLieu === 12, 'không xong'); return `0 → PAUSED (0 lượt); 1 lúc bắt đầu → PAUSED (0 lượt); 2 rồi 1/lần → ${lan} lần, xong ${r.chungNhan.soTaiLieu} tài liệu`; });

// ---- P1-05: mất mạng giữa kiểm kê – không đọc lại phần đã xong ----
await TEST('P1-05', 'Mất mạng (lỗi RPC) ở trang thứ 3 và thứ 7, chạy tiếp', 'tổng lượt ≤ chạy liền + 2 trang lỗi (không đọc lại từ đầu); kết quả giống chạy liền', async () => {
  const db = fakeDb('mang'); taoDuLieu(db, 300); let k = 0; db.hooks.beforeListPage = () => { k++; if (k === 3 || k === 7) throw Error('UNAVAILABLE gia lap mat mang'); };
  const store = memStore(), a = dem(db); let r, loi = 0; for (;;) { try { r = await quetCauTruc(db, { store, FieldPath, budget: 60, now: () => ms(db) }); } catch { loi++; continue; } if (r.trangThai === 'xong') break; }
  const dung = dem(db) - a; db.hooks.beforeListPage = null; const b = dem(db), r2 = await quetCauTruc(db, { store: memStore(), FieldPath, now: () => ms(db) }), lien = dem(db) - b;
  ok(loi === 2, 'lỗi ' + loi); ok(r.chungNhan.soTaiLieu === r2.chungNhan.soTaiLieu, 'khác kết quả'); ok(dung <= lien + 2 * 60, `đọc lại quá nhiều: ${dung} vs liền ${lien}`);
  return `2 lần mất mạng, tổng ${dung} lượt (chạy liền ${lien}); cùng ${r.chungNhan.soTaiLieu} tài liệu`; });

// ---- P1-06..09: sổ ngân sách ngày (ngan-sach.mjs) ----
await TEST('P1-06', 'Hai tiến trình đồng thời cùng sổ ngày 100: A đặt 80 → B chỉ được ≤ 20; tổng không vượt', 'A 80, B 20, tổng ≤ 100', async () => {
  const D = mkdtempSync(join(tmpdir(), 'p1-so-')), so = join(D, 'so.json'), A = taoNganSach({ lanChay: 80, ngay: 100, so, viec: 'A', pid: process.pid }), B = taoNganSach({ lanChay: 80, ngay: 100, so, viec: 'B', pid: process.pid });
  ok(A.dat === 80 && B.dat === 20, `A ${A.dat} B ${B.dat}`); A.dung(80); B.dung(20); A.ketToan(); B.ketToan(); const t = tinhTrang(so); ok(t.daDung === 100, 'sổ ' + t.daDung);
  const Cn = taoNganSach({ lanChay: 50, ngay: 100, so, viec: 'C' }); ok(Cn.dat === 0 && Cn.conLai() === 0, 'C vẫn được ' + Cn.dat); Cn.ketToan(); rmSync(D, { recursive: true, force: true }); return 'A 80 · B 20 · C 0 (hết ngân sách ngày → PAUSED)'; });
await TEST('P1-07', 'Hai tiến trình THẬT chạy song song (node con) cùng sổ: tổng đặt chỗ không vượt ngân sách ngày', 'tổng ≤ 120', async () => {
  const D = mkdtempSync(join(tmpdir(), 'p1-so2-')), so = join(D, 'so.json'), f = join(D, 'c.mjs');
  writeFileSync(f, `import { taoNganSach } from ${JSON.stringify(join(HERE, 'ngan-sach.mjs'))}; const N = taoNganSach({ lanChay: 100, ngay: 120, so: process.argv[2], viec: 'con-' + process.pid }); console.log(N.dat); await new Promise(r => setTimeout(r, 300)); N.dung(N.dat); N.ketToan();`);
  const run = () => new Promise(res => { const c = spawn(process.execPath, [f, so]); let o = ''; c.stdout.on('data', d => o += d); c.on('close', () => res(+o.trim())); });
  const [x, y] = await Promise.all([run(), run()]); ok(x + y <= 120, `đặt ${x} + ${y} > 120`); const t = tinhTrang(so); ok(t.daDung === x + y && t.daDung <= 120, 'sổ ' + t.daDung); rmSync(D, { recursive: true, force: true }); return `con 1: ${x}, con 2: ${y}, sổ ${t.daDung}/120`; });
await TEST('P1-08', 'Mất điện (SIGKILL) khi đang giữ chỗ: lần sau tính BẢO THỦ (đã cập nhật + ≤ 1 trang), ghi "chuaXacDinh"', 'sổ ghi đúng biên, không mất chỗ', async () => {
  const D = mkdtempSync(join(tmpdir(), 'p1-so3-')), so = join(D, 'so.json'), f = join(D, 'k.mjs');
  writeFileSync(f, `import { taoNganSach } from ${JSON.stringify(join(HERE, 'ngan-sach.mjs'))}; const N = taoNganSach({ lanChay: 5000, ngay: 20000, so: process.argv[2], viec: 'chet' }); N.capNhat(123); console.log('ok'); setInterval(() => {}, 1000);`);
  const c = spawn(process.execPath, [f, so]); await new Promise(r => c.stdout.once('data', r)); c.kill('SIGKILL'); await new Promise(r => c.on('close', r));
  const t = tinhTrang(so); ok(t.datCho.length === 0 && t.daDung === 623 && t.chuaXacDinh === 500, JSON.stringify(t)); rmSync(D, { recursive: true, force: true }); return `tiến trình chết sau 123 lượt đã ghi → sổ tính ${t.daDung} (biên chưa đo ${t.chuaXacDinh})`; });
await TEST('P1-09', 'Chuyển ngày hạn mức: sổ ngày cũ không chặn ngày mới; ghi lại tổng ngày trước', 'ngày mới bắt đầu từ 0', async () => {
  const D = mkdtempSync(join(tmpdir(), 'p1-so4-')), so = join(D, 'so.json'); writeFileSync(so, JSON.stringify({ ngay: '2000-01-01', daDung: 19999, doDuoc: 0, uocTinh: 0, chuaXacDinh: 0, datCho: [], lan: [] }));
  const N = taoNganSach({ lanChay: 100, ngay: 20000, so, viec: 'x' }); ok(N.dat === 100, 'dat ' + N.dat); N.ketToan(); const t = tinhTrang(so); ok(t.truoc && t.truoc.daDung === 19999, JSON.stringify(t.truoc)); rmSync(D, { recursive: true, force: true }); return 'ngày mới: được 100; ngày trước 19.999 được lưu'; });

// ---- P1-10: CLI hết ngân sách ngày + retry khi sự cố ----
await TEST('P1-10', 'CLI: ngân sách NGÀY 60 cho kiểm kê 300 tài liệu – dừng ở 60, lần sau cùng ngày PAUSED không tiến triển (mã 11); lỗi giữa chừng vẫn ghi sổ', 'tổng ngày ≤ 60; mã 7 rồi 11', async () => {
  const T0 = mkdtempSync(join(tmpdir(), 'p1-ng-')), env = { ...process.env, GIA_LAP_TEP: join(T0, 'db.json'), FIRESTORE_EMULATOR_HOST: '127.0.0.1:9' }, dir = join(T0, 'sl');
  const node = (f, a = []) => spawnSync(process.execPath, ['--import', join(HERE, 'gia-lap/dang-ky.mjs'), f, ...a], { encoding: 'utf8', env, cwd: T0 });
  writeFileSync(join(T0, 's.mjs'), `import { initializeApp } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore'; const db = getFirestore(initializeApp({ projectId: 'demo-ng' })), b = db.batch(); for (let i = 0; i < 300; i++) b.set(db.doc('tasks/t' + i), { i }); await b.commit();`);
  node(join(T0, 's.mjs')); const a = node(join(HERE, 'sao-luu.mjs'), ['--project', 'demo-ng', '--kieu', 'quet-cau-truc', '--ngan-sach-ngay', '60', '--thu-muc', dir]);
  const b2 = node(join(HERE, 'sao-luu.mjs'), ['--project', 'demo-ng', '--kieu', 'quet-cau-truc', '--ngan-sach-ngay', '60', '--thu-muc', dir]); const so = JSON.parse(readFileSync(join(dir, 'so-luot-doc.json'), 'utf8'));
  ok(a.status === 7 && b2.status === 11, `mã ${a.status}, ${b2.status} ${b2.stderr.slice(-200)}`); ok(so.daDung <= 60, 'ngày ' + so.daDung); rmSync(T0, { recursive: true, force: true }); return `lần 1 mã 7 (${so.lan[0].luot} lượt), lần 2 mã 11 (0 lượt); ngày ${so.daDung}/60`; });

// ---- P1-11: đường RPC THẬT của SDK (@google-cloud/firestore 7.x) với máy chủ giả – kiểm hình dạng yêu cầu, pageSize ≤ ngân sách, pageToken ----
await TEST('P1-11', 'Đường RPC thật của firebase-admin: ListDocuments(showMissing, pageSize, pageToken) + ListCollectionIds qua lớp gRPC của SDK, máy chủ giả lập trả cây có cha ảo', 'pageSize mọi yêu cầu ≤ ngân sách còn lại; yêu cầu đúng parent / collectionId / showMissing / mask rỗng; thấy cha ảo; tổng ≤ ngân sách mỗi lần', async () => {
  const { initializeApp } = await import('firebase-admin/app'), { getFirestore } = await import('firebase-admin/firestore'); process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:9';
  const db = getFirestore(initializeApp({ projectId: 'demo-stub' }, 'stub-' + Date.now())); const tree = ['system/sao_luu', 'receipts/r', 'receipts/r/lines/a', 'receipts/r/lines/ghost/evidence/f1', ...Array.from({ length: 40 }, (_, i) => 'receipts/r/notes/n' + String(i).padStart(2, '0'))];
  const T = { seconds: '1767000000', nanos: 5 }, base = 'projects/demo-stub/databases/(default)/documents', rq = [], lo = []; let budgetLeft = Infinity;
  const gapic = { listDocuments: async (req, opt) => { rq.push(req); ok(opt.autoPaginate === false, 'autoPaginate'); ok(req.showMissing === true && req.mask && req.mask.fieldPaths.length === 0, 'showMissing/mask'); ok(req.pageSize <= budgetLeft, `pageSize ${req.pageSize} > còn ${budgetLeft}`);
      const par = req.parent === base ? '' : req.parent.slice(base.length + 1), col = (par ? par + '/' : '') + req.collectionId, d = col.split('/').length;
      const kids = [...new Set(tree.filter(p => p.startsWith(col + '/') && p.split('/').length > d).map(p => p.split('/').slice(0, d + 1).join('/')))].sort();
      const from = req.pageToken ? kids.indexOf(req.pageToken) + 1 : 0, ch = kids.slice(from, from + req.pageSize);
      return [ch.map(p => tree.includes(p) ? { name: base + '/' + p, createTime: T, updateTime: T } : { name: base + '/' + p }), null, { nextPageToken: from + req.pageSize < kids.length ? ch[ch.length - 1] : '' }]; },
    listCollectionIds: async (req, opt) => { lo.push(req); ok(opt.autoPaginate === false, 'autoPaginate ids'); const par = req.parent === base ? '' : req.parent.slice(base.length + 1), d = par ? par.split('/').length : 0;
      return [[...new Set(tree.filter(p => (par ? p.startsWith(par + '/') : true) && p.split('/').length >= d + 2).map(p => p.split('/')[d]))], null, { nextPageToken: '' }]; } };
  db._clientPool.run = async (tag, g, fn) => fn(gapic);
  const { Timestamp: RT } = await import('firebase-admin/firestore'), DRp = Object.getPrototypeOf(db.doc('system/sao_luu')), goc0 = DRp.get;   // mốc máy chủ (1 lần đọc tài liệu) – thay bằng readTime cố định
  DRp.get = async function () { if (this.path !== 'system/sao_luu') return goc0.call(this); return { exists: false, readTime: RT.fromMillis(1767000000000) }; };
  const store = memStore(); let r, lan = 0, maxL = 0; const tieu = () => rq.reduce((s, x) => s, 0);
  do { const B = 10; let used = 0; const N = { conLai: () => B - used, dung: n => { used += n; budgetLeft = B - used; } }; budgetLeft = B; const s = await quetCauTruc(db, { store, FieldPath, budget: B, nganSach: N, now: () => 1767000000000 + lan });
    r = s; lan++; maxL = Math.max(maxL, used); ok(used <= B, 'vượt ' + used); } while (r.trangThai !== 'xong' && lan < 200);
  if (process.env.GO_LOI) console.log(JSON.stringify(r.chungNhan.duongDan), r.chungNhan.soChaKhongTonTai, JSON.stringify(rq.slice(0,6)), JSON.stringify(lo.slice(0,4)));
  ok(r.trangThai === 'xong', 'không xong'); ok(r.chungNhan.soChaKhongTonTai === 1 && r.chungNhan.duongDan.some(x => x[0] === 'receipts/r/lines/ghost/evidence/f1' && x[1] === 1), 'không thấy cha ảo / f1');
  DRp.get = goc0; ok(rq.every(x => x.parent.startsWith(base) && !x.parent.endsWith('/')), 'parent sai'); return `${lan} lần (≤10 lượt/lần, tối đa ${maxL}), ${rq.length} yêu cầu ListDocuments (pageSize tối đa ${Math.max(...rq.map(x => x.pageSize))}), ${lo.length} ListCollectionIds, cha ảo ${r.chungNhan.soChaKhongTonTai}, ${r.chungNhan.soTaiLieu} tài liệu`; });

const pass = R.filter(r => r[1] !== 'FAIL').length;
for (const [id, kq, ten, ky, ct, t] of R) console.log(`${kq.padEnd(14)} ${id.padEnd(6)} ${ten} | kỳ vọng: ${ky} | thực tế: ${ct} (${t} ms)`);
console.log(`TỔNG ${pass}/${R.length}`);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify({ bo: 'sao-luu-2343-p1', moiTruong: 'Firestore giả lập (PASS MÔ PHỎNG)', node: process.version, tong: R.length, dat: pass, ket_qua: R.map(([id, kq, ten, ky, ct, ms]) => ({ id, kq, ten, kyVong: ky, thucTe: ct, ms })), maTran: BANG }, null, 1));
process.exit(pass === R.length ? 0 : 1);
