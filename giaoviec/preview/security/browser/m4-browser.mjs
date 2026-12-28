// M4-TRÌNH DUYỆT (GĐ 2.3.3): mất mạng THẬT trong trình duyệt (Playwright setOffline) giữa phiếu nhận 6 dòng → lỗi "mất mạng",
// không ghi sai; có mạng lại → TẢI LẠI TRANG → "Tiếp tục ghi" đủ dòng, không trùng. Chạy với Firestore Emulator, project demo.
//   cd browser && npm ci && npx playwright install chromium
//   firebase emulators:exec --only firestore --project demo-arcotek "node browser/m4-browser.mjs"   (từ thư mục security)
// Mã thoát: 0 đạt · 1 không đạt · 3 Emulator chưa chạy
import { chromium } from 'playwright';
import http from 'node:http'; import { readFileSync, existsSync, writeFileSync } from 'node:fs'; import { join, dirname, extname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, getDocs, collection } from 'firebase/firestore';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..'), host = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080', P = 'demo-arcotek-trinh-duyet';
try { await fetch(`http://${host}/`); } catch { console.error('Emulator chưa khởi động tại ' + host); process.exit(3); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.map': 'application/json' };
const fbDir = [join(root, 'node_modules', 'firebase'), join(here, 'node_modules', 'firebase')].find(d => existsSync(join(d, 'firebase-firestore.js')));
const srv = http.createServer((q, r) => { const f = join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[extname(f)] || 'application/octet-stream'); r.end(readFileSync(f)); }).listen(0, '127.0.0.1');
await new Promise(z => srv.on('listening', z)); const port = srv.address().port;
const [hh, pp] = host.split(':'), env = await initializeTestEnvironment({ projectId: P, firestore: { rules: readFileSync(join(root, 'firestore.rules'), 'utf8'), host: hh, port: +pp } });
await env.clearFirestore();
await env.withSecurityRulesDisabled(async ctx => { const db = ctx.firestore(), S = (p2, d) => setDoc(doc(db, ...p2.split('/')), d);
  await S('users/k0', { name: 'k0', profile: 'kt', grants: {}, active: true }); await S('users/b1', { name: 'b1', profile: 'bgd', grants: {}, active: true });
  await S('projects/p0', { name: 'CT', team: { pm: 'b1' }, memberUids: ['b1'] });
  await S('tasks/pob', { kind: 'form', formType: 'mua', code: 'POB', memberUids: ['b1'], completedAt: 1, form: { total: 600, data: { projectId: 'p0', nhanhang: 'Giao thẳng công trình', items: [0, 1, 2, 3, 4, 5].map(i => ({ ten: 'V' + i, sl: 10, gia: 10 })) } } }); });
const res = { buoc: [] }, ok = (c, m) => { res.buoc.push({ m, dat: !!c }); console.log((c ? 'ĐẠT ' : 'SAI  ') + m); };
const browser = await chromium.launch(), ctxB = await browser.newContext(), page = await ctxB.newPage();
await ctxB.route(/https:\/\/www\.gstatic\.com\/firebasejs\/10\.12\.2\/(.+)$/, (route, req) => { const name = req.url().split('/').pop(); route.fulfill({ status: 200, contentType: 'text/javascript', body: readFileSync(join(fbDir, name)) }); });
const url = `http://127.0.0.1:${port}/browser/m4.html?uid=k0&project=${P}&host=${host}`;
await page.goto(url); await page.waitForFunction(() => window.READY === true);
const plan = [0, 1, 2, 3, 4, 5].map(i => ({ i, qty: 2, price: 10 + i }));
ok(await page.evaluate(([p]) => window.T.create('rb', 'pob', p), [plan]) === 'ok', 'Tạo phiếu 6 dòng trong trình duyệt');
ok(JSON.stringify(await page.evaluate(() => window.T.lines('rb', 'pob', 2))) === '["ok","ok"]', 'Ghi 2 dòng đầu');
await ctxB.setOffline(true);
const off = await page.evaluate(() => window.T.resume('rb', 'pob'));
ok(!off.ok && off.code === 'mat-mang', 'Mất mạng thật: "Tiếp tục ghi" báo mất mạng, không ghi sai → ' + JSON.stringify(off));
const admin = async f => { let kq; await env.withSecurityRulesDisabled(async c => { kq = await f(c.firestore()); }); return kq; };   // withSecurityRulesDisabled() trả về Promise<void> (không trả kết quả callback) – lấy kết quả qua biến ngoài.
const h1 = await admin(async db => (await getDoc(doc(db, 'receipts', 'rb'))).data());
ok(h1.status === 'dang-ghi' && h1.nDone === 2, `Máy chủ: phiếu "đang ghi", ${h1.nDone}/6 dòng`);
await ctxB.setOffline(false); await page.reload(); await page.waitForFunction(() => window.READY === true);     // TẢI LẠI TRANG
const on = await page.evaluate(() => window.T.resume('rb', 'pob'));
ok(on.ok && JSON.stringify(on.trace) === '["skip","skip","ok","ok","ok","ok"]', 'Có mạng + tải lại trang: tiếp tục ghi 4 dòng còn thiếu, bỏ qua 2 dòng đã có → ' + JSON.stringify(on));
const fin = await admin(async db => { const h = (await getDoc(doc(db, 'receipts', 'rb'))).data(), ls = (await getDocs(collection(db, 'receipts', 'rb', 'lines'))).docs, es = [], tr = [];
  for (const p2 of plan) { const e = await getDoc(doc(db, 'project_costs', 'p0', 'entries', 'rcv_rb_' + p2.i)); es.push(e.exists() ? e.data().amount : null); tr.push((await getDoc(doc(db, 'po_track', 'pob', 'lines', String(p2.i)))).data().rcv); }
  return { h, n: ls.length, es, tr }; });
ok(fin.h.status === 'xong' && fin.h.nDone === 6 && fin.n === 6, `Phiếu hoàn tất 6/6 dòng (đầu phiếu ${fin.h.nDone}, dòng ${fin.n})`);
ok(JSON.stringify(fin.es) === JSON.stringify(plan.map(p2 => 2 * p2.price)) && fin.tr.every(x => x === 2), 'Bút toán đúng tiền từng dòng, lũy kế 2/dòng, không trùng');
await browser.close(); srv.close(); await env.cleanup();
res.dat = res.buoc.every(b => b.dat); writeFileSync(join(root, 'ket-qua-trinh-duyet.json'), JSON.stringify(res, null, 1));
console.log(res.dat ? 'M4-TRÌNH DUYỆT: ĐẠT' : 'M4-TRÌNH DUYỆT: KHÔNG ĐẠT'); process.exit(res.dat ? 0 : 1);
