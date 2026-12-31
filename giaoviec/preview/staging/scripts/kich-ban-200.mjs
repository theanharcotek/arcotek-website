// KỊCH BẢN BẮT BUỘC 200 VẬT TƯ – SAO LƯU / KHÔI PHỤC ĐẦU-CUỐI bằng CÁC LỆNH THẬT (sao-luu.mjs, xoa-quan-tri.mjs, khoi-phuc.mjs, don-dep-sao-luu.mjs,
// doi-soat-sau-khoi-phuc.mjs) – GĐ 2.3.4.1. Bổ sung: cổng theo dõi _u, P0-01 (phiếu tạo hôm qua, nhận dòng sau bản toàn bộ), P0-02 (chu kỳ nhiều lần + collection mới),
// P0-03 (dọn dẹp chạy thử + từ chối mã sai), Timestamp so với DỮ LIỆU ĐỌC LẠI TỪ NGUỒN (Firestore lưu tới micro giây) + phát hiện thay đổi 1 µs.
// Chỉ chạy trên Firestore EMULATOR (FIRESTORE_EMULATOR_HOST) với project demo-*. Gọi qua sao-luu-emulator.sh / sao-luu-emulator.bat.
// Kiểm ĐỘC LẬP với thư viện (đọc thẳng CSDL bằng Admin). BẤT KỲ tài liệu sai → mã thoát ≠ 0 (khác bản 2.3.3: script báo 0 dù a0001 hồi sinh).
//  1. Dữ liệu mẫu: 200 vật tư a0001…a0200, việc t1…t5, phiếu nhận hàng + dòng, bút toán, đợt chốt + số dư đã ký (dữ liệu tài chính khóa).
//  2. Sao lưu TOÀN BỘ.  3. Sửa t1 (giờ máy khách lệch +1 ngày), tạo tnew, xóa items/a0001 bằng xoa-quan-tri (có nhật ký xóa).
//  4. Sao lưu GIA TĂNG.  5. Sửa t1 lần nữa SAU bản cuối ("Sau backup 2").
//  6. Khôi phục B (bổ sung) vào CSDL cũ: 199 vật tư, không a0001, tnew giữ, t1 = "Sau backup 2", tài chính khóa không đổi.
//  7. Khôi phục A (đúng thời điểm) vào project TRỐNG khác: 199 vật tư, không a0001, tnew có, t1 = "sửa sau mốc", tài chính khóa khớp bản gốc.
//  8. Chạy lại A và B (khôi phục cùng bản nhiều lần) – kết quả không đổi.  9. Mất a0003 không có nhật ký xóa → B chạy thử phải báo xung đột (mã 5).
import { initializeApp } from 'firebase-admin/app'; import { getFirestore, FieldValue, Timestamp as TSA } from 'firebase-admin/firestore';
import { spawnSync } from 'node:child_process'; import { createHash } from 'node:crypto'; import { rmSync, mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), H = process.env.FIRESTORE_EMULATOR_HOST;
if (!H || !/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(H)) { console.error('Chỉ chạy trên Firestore Emulator cục bộ (FIRESTORE_EMULATOR_HOST=127.0.0.1:<cổng>)'); process.exit(2); }
const P = process.env.KB_P || 'demo-arcotek-saoluu', Q = process.env.KB_Q || 'demo-arcotek-khoiphuc', C3 = process.env.KB_C || 'demo-arcotek-chuky', C4 = process.env.KB_D || 'demo-arcotek-chuky-kp', DIR = join(process.cwd(), 'sao-luu-kb200'), DIR2 = join(process.cwd(), 'sao-luu-kb200-chuky');
if (!P.startsWith('demo-') || !Q.startsWith('demo-')) { console.error('Project phải bắt đầu bằng demo-'); process.exit(2); }
const RULES = [join(here, '..', '..', 'security', 'firestore.rules'), join(here, '..', 'rules', 'firestore.rules')].find(existsSync);   // sửa lỗi 2.3.3: đường dẫn Rules sai
const KEY = process.env.SAO_LUU_KHOA || 'khoa-thu-emulator-' + Date.now(); process.env.SAO_LUU_KHOA = KEY;
const dbP = getFirestore(initializeApp({ projectId: P }, 'P')), dbQ = getFirestore(initializeApp({ projectId: Q }, 'Q')), dbC = getFirestore(initializeApp({ projectId: C3 }, 'C')), dbD = getFirestore(initializeApp({ projectId: C4 }, 'D'));
const U = () => FieldValue.serverTimestamp();   // dấu thay đổi máy chủ – mọi lệnh ghi kiểu MÁY KHÁCH trong kịch bản đều gắn (như app.js)
const results = []; let fail = 0;
const check = (ten, dat, chiTiet = '') => { results.push({ ten, dat, chiTiet }); if (!dat) fail++; console.log(`${dat ? 'ĐẠT ' : 'SAI '} ${ten}${chiTiet ? ' – ' + chiTiet : ''}`); };
const node = (args, expect) => { const r = spawnSync(process.execPath, [...(process.env.KB_NODE_ARGS ? process.env.KB_NODE_ARGS.split(' ') : []), join(here, args[0]), ...args.slice(1)], { encoding: 'utf8', env: process.env, cwd: process.cwd() });
  const out = (r.stdout || '') + (r.stderr || ''); console.log(out.trim().split('\n').map(l => '   | ' + l).join('\n')); if (expect !== undefined) check(`lệnh ${args[0]} ${args.slice(1).filter(a => a.startsWith('--')).join(' ')} → mã ${expect}`, r.status === expect, 'thực tế ' + r.status); return r.status; };
async function clear(db) { for (const c of await db.listCollections()) await db.recursiveDelete(c); }
async function all(db) { const m = new Map(); const walk = async col => { for (const r of await col.listDocuments()) { const s = await r.get(); if (s.exists) m.set(r.path, s.data()); for (const sub of await r.listCollections()) await walk(sub); } };
  for (const c of await db.listCollections()) await walk(c); return m; }
const stable = v => v === null || typeof v !== 'object' ? v : typeof v.toMillis === 'function' ? { ts: [v.seconds, v.nanoseconds] } : Array.isArray(v) ? v.map(stable) : Object.fromEntries(Object.keys(v).sort().map(k => [k, stable(v[k])]));
const lockHash = m => createHash('sha256').update([...m.keys()].filter(k => /^(chot_so|opening_balance|project_costs|receipts)\//.test(k)).sort().map(k => k + '=' + JSON.stringify(stable(m.get(k)))).join('\n')).digest('hex');
const count = (m, c) => [...m.keys()].filter(k => k.startsWith(c + '/') && k.split('/').length === 2).length;
const title = (m, p) => (m.get(p) || {}).title ?? 'KHÔNG CÓ';

await clear(dbP); await clear(dbQ); await clear(dbC); await clear(dbD); for (const d of [DIR, DIR2]) { rmSync(d, { recursive: true, force: true }); mkdirSync(d, { recursive: true }); }
// 1. dữ liệu mẫu
{ let b = dbP.batch(), n = 0; const put = async (p, d) => { b.set(dbP.doc(p), d); if (++n % 400 === 0) { await b.commit(); b = dbP.batch(); } };
  const { Timestamp } = await import('firebase-admin/firestore'), T0 = Date.now() - 86400e3;
  for (let i = 1; i <= 200; i++) await put('items/a' + String(i).padStart(4, '0'), { name: 'Vật tư ' + i, qty: i % 7, unit: 'cái', updatedAt: T0 });
  for (let i = 1; i <= 5; i++) await put('tasks/t' + i, { title: 'Việc ' + i, updatedAt: T0 + i, due: new Timestamp(1767000000, 123456789) });
  await put('receipts/r1', { at: Timestamp.fromMillis(T0), poId: 'po1', status: 'xong', nDone: 2 });
  await put('receipts/r1/lines/0', { qty: 2, price: 10, at: Timestamp.fromMillis(T0) }); await put('receipts/r1/lines/1', { qty: 1, price: 5, at: Timestamp.fromMillis(T0) });
  await put('project_costs/p1/entries/rcv_r1_0', { amount: 20, at: Timestamp.fromMillis(T0) }); await put('project_costs/p1/entries/rcv_r1_1', { amount: 5, at: Timestamp.fromMillis(T0) });
  await put('chot_so/CS1', { status: 'da-ky', cutoff: T0, signers: { kho: 'k1', ketoan: 'k2', bgd: 'b1' } }); await put('opening_balance/CS1', { status: 'da-ky', items: { a0005: { qty: 5, value: 50 } }, hash: 'h1' });
  for (const r of ['kho', 'ketoan', 'bgd']) await put('opening_balance/CS1/sign/' + r, { uid: r, at: Timestamp.fromMillis(T0) });
  for (const u of ['b1', 'k1', 'k2']) await put('users/' + u, { name: u, active: true });
  // P0-01: phiếu giao thẳng tạo HÔM QUA (at = hôm qua), chưa nhận dòng nào
  await put('receipts/r2', { at: T0, poId: 'po1', mode: 'site', projectId: 'p1', status: 'dang-ghi', nDone: 0, totDone: 0, by: 'k1' });
  await b.commit(); }
await dbP.doc('system/theo_doi').set({ batBuoc: true, tuLuc: U(), _u: U() });   // = node bat-theo-doi.mjs --bat --ghi (triển khai)
const goc = await all(dbP), gocLock0 = lockHash(goc); check('Dữ liệu mẫu: 200 vật tư', count(goc, 'items') === 200, count(goc, 'items') + ' vật tư');
// 2–5
node(['sao-luu.mjs', '--project', P, '--kieu', 'full', '--thu-muc', DIR, ...(RULES ? ['--rules', RULES] : [])], 0);
const t2Goc = (await dbP.doc('tasks/t2').get()).data().due;   // Timestamp ĐỌC LẠI TỪ NGUỒN (Emulator / Firestore lưu tới micro giây)
check('Bản sao lưu kèm Rules (đường dẫn đúng)', !!RULES, RULES || 'không tìm thấy firestore.rules');
await dbP.doc('tasks/t1').update({ title: 'sửa sau mốc', updatedAt: Date.now() + 86400e3, _u: U() });
await dbP.doc('tasks/tnew').set({ title: 'mới', updatedAt: Date.now(), _u: U() });
await dbP.doc('tasks/t3').update({ due: new TSA(t2Goc.seconds, t2Goc.nanoseconds + 1000), _u: U() });   // thay đổi 1 µs
{ const b = dbP.batch(); b.set(dbP.doc('receipts/r2/lines/0'), { qty: 75, price: 120000, at: Date.now() - 86400e3, _u: U() });   // P0-01: dòng + đầu phiếu CÙNG lô
  b.set(dbP.doc('po_track/po1/lines/0'), { ord: 100, extra: 0, rcv: 77, last: 'r2_0', _u: U() }); b.set(dbP.doc('project_costs/p1/entries/rcv_r2_0'), { kind: 'actual', amount: 75 * 120000, src: 'rcv', ref: 'r2', line: 0, _u: U() });
  b.update(dbP.doc('receipts/r2'), { nDone: 1, totDone: 75 * 120000, lastLine: 0, lastAt: Date.now(), _u: U() }); await b.commit(); }
const gocLock = lockHash(await all(dbP));   // dữ liệu tài chính / chứng từ TẠI MỐC bản gia tăng (gồm phiếu r2 vừa nhận)
node(['xoa-quan-tri.mjs', '--project', P, '--duong-dan', 'items/a0001', '--ly-do', 'thử kịch bản 200', '--ghi'], 0);
await new Promise(r => setTimeout(r, 1100));
node(['sao-luu.mjs', '--project', P, '--kieu', 'incr', '--thu-muc', DIR], 0);
// Sửa lỗi QA 2.3.4.2 #1: điểm khôi phục chỉ dùng được khi ĐÃ XÁC MINH phạm vi tại mốc → quét cấu trúc (bắt đầu SAU mốc gia tăng) trước khi khôi phục
node(['sao-luu.mjs', '--project', P, '--kieu', 'quet-cau-truc', '--thu-muc', DIR], 0);
await new Promise(r => setTimeout(r, 50));
await dbP.doc('tasks/t1').update({ title: 'Sau backup 2', updatedAt: Date.now(), _u: U() });
// 6. B vào CSDL cũ: chạy thử rồi ghi
node(['khoi-phuc.mjs', '--project', P, '--thu-muc', DIR, '--che-do', 'B'], 0);
node(['khoi-phuc.mjs', '--project', P, '--thu-muc', DIR, '--che-do', 'B', '--ghi'], 0);
const mP = await all(dbP);
check('B: còn 199 vật tư', count(mP, 'items') === 199, String(count(mP, 'items'))); check('B: items/a0001 KHÔNG xuất hiện lại', !mP.has('items/a0001'));
check('B: tasks/tnew được giữ', title(mP, 'tasks/tnew') === 'mới'); check('B: tasks/t1 giữ bản mới hơn ("Sau backup 2")', title(mP, 'tasks/t1') === 'Sau backup 2', title(mP, 'tasks/t1'));
check('B: dữ liệu tài chính đã khóa không đổi', lockHash(mP) === gocLock);
// 7. A vào project trống
node(['khoi-phuc.mjs', '--project', Q, '--thu-muc', DIR, '--che-do', 'A', '--khac-project', '--ghi'], 0);
const mQ = await all(dbQ);
check('A: còn 199 vật tư', count(mQ, 'items') === 199, String(count(mQ, 'items'))); check('A: items/a0001 KHÔNG xuất hiện lại', !mQ.has('items/a0001'));
check('A: tasks/tnew có', title(mQ, 'tasks/tnew') === 'mới'); check('A: tasks/t1 = phiên bản tại mốc ("sửa sau mốc")', title(mQ, 'tasks/t1') === 'sửa sau mốc', title(mQ, 'tasks/t1'));
check('A: dữ liệu tài chính đã khóa khớp bản gốc', lockHash(mQ) === gocLock);
check('A: không trùng / thiếu dòng phiếu, bút toán', [...mQ.keys()].filter(k => k.startsWith('receipts/r1/lines/')).length === 2 && [...mQ.keys()].filter(k => k.startsWith('project_costs/p1/entries/')).length === 3);
// GĐ 2.3.4.1: so với giá trị ĐỌC LẠI từ nguồn trước sao lưu (Firestore / Emulator lưu Timestamp tới micro giây: 123456789 → 123456000). Không so với hằng số ghi vào.
const t2Q = (mQ.get('tasks/t2') || {}).due, t3Q = (mQ.get('tasks/t3') || {}).due;
check('A: Timestamp khớp đúng giá trị đọc lại từ nguồn (giây + nano giây)', !!t2Q && t2Q.seconds === t2Goc.seconds && t2Q.nanoseconds === t2Goc.nanoseconds, `nguồn ${t2Goc.seconds}.${t2Goc.nanoseconds} / khôi phục ${t2Q && t2Q.seconds}.${t2Q && t2Q.nanoseconds}`);
check('A: thay đổi 1 µs được sao lưu gia tăng bắt và khôi phục', !!t3Q && t3Q.seconds === t2Goc.seconds && t3Q.nanoseconds === t2Goc.nanoseconds + 1000 && t3Q.nanoseconds !== t2Q.nanoseconds, `t3 ${t3Q && t3Q.nanoseconds}`);
const r2Q = mQ.get('receipts/r2') || {};
check('P0-01 A: phiếu tạo hôm qua, nhận sau bản toàn bộ → nDone = 1, totDone = 75 × 120.000, đúng 1 dòng, lũy kế PO = 77 (2 của r1 + 75)', r2Q.nDone === 1 && r2Q.totDone === 9000000 && [...mQ.keys()].filter(k => k.startsWith('receipts/r2/lines/')).length === 1 && (mQ.get('po_track/po1/lines/0') || {}).rcv === 77, JSON.stringify({ nDone: r2Q.nDone, totDone: r2Q.totDone }));
node(['doi-soat-sau-khoi-phuc.mjs', '--dich', Q, '--nguon', P], 6);   // nguồn đã bị sửa SAU mốc ("Sau backup 2") → phải thấy đúng 1 sai lệch nội dung tasks/t1
// 8. chạy lại
node(['khoi-phuc.mjs', '--project', Q, '--thu-muc', DIR, '--che-do', 'A', '--khac-project', '--ghi'], 0);
node(['khoi-phuc.mjs', '--project', P, '--thu-muc', DIR, '--che-do', 'B', '--ghi'], 0);
const mP2 = await all(dbP), mQ2 = await all(dbQ);
check('Khôi phục lại lần 2: A và B không đổi', count(mP2, 'items') === 199 && count(mQ2, 'items') === 199 && !mP2.has('items/a0001') && !mQ2.has('items/a0001') && lockHash(mP2) === gocLock && lockHash(mQ2) === gocLock);
// 9. mất dữ liệu không có nhật ký xóa → xung đột, chặn ghi
await dbP.doc('items/a0003').delete();
node(['khoi-phuc.mjs', '--project', P, '--thu-muc', DIR, '--che-do', 'B', '--ghi'], 5);
check('Mất a0003 không nhật ký xóa: KHÔNG tự ghi lại', !(await dbP.doc('items/a0003').get()).exists);
// 10. bản bị sửa / sai khóa → từ chối
process.env.SAO_LUU_KHOA = 'sai-khoa'; node(['khoi-phuc.mjs', '--project', Q, '--thu-muc', DIR, '--che-do', 'A', '--khac-project'], 3); process.env.SAO_LUU_KHOA = KEY;
// 11. P0-02: chu kỳ toàn bộ CHẠY NHIỀU LẦN (ngân sách đọc nhỏ), giữa các lần TẠO collection mới + sửa / xóa → khôi phục đủ
{ const b = dbC.batch(); b.set(dbC.doc('system/theo_doi'), { batBuoc: true, tuLuc: U(), _u: U() }); b.set(dbC.doc('items/i1'), { n: 1, _u: U() }); b.set(dbC.doc('tasks/t1'), { n: 1, _u: U() });
  for (let i = 0; i < 30; i++) b.set(dbC.doc('templates/m' + i), { i, _u: U() }); await b.commit(); }
const env0 = process.env.FIRESTORE_EMULATOR_HOST; let lan = 0, st;
do { st = node(['sao-luu.mjs', '--project', C3, '--kieu', 'full', '--thu-muc', DIR2, '--ngan-sach', '25', '--lo', '5', '--moi-phan', '10']); lan++;
  if (lan === 1) await dbC.doc('forms/f1').set({ n: 1, _u: U() }); if (lan === 2) { await dbC.doc('tasks/t1').update({ n: 2, _u: U() }); const b = dbC.batch(); b.delete(dbC.doc('templates/m3')); b.set(dbC.doc('_xoa/templates~m3'), { path: 'templates/m3', col: 'templates', deletedAt: U(), ver: 1, _u: U() }); await b.commit(); } }
while (st === 7 && lan < 40);
check('P0-02: chu kỳ tạm dừng (mã 7) qua nhiều lần chạy rồi hoàn tất (mã 0)', st === 0 && lan >= 3, `${lan} lần, mã cuối ${st}`); void env0;
const nguonC = await all(dbC);
const stQ = node(['sao-luu.mjs', '--project', C3, '--kieu', 'quet-cau-truc', '--thu-muc', DIR2]);   // xác minh phạm vi tại mốc (0 = sạch, 6 = có collection ngoài sơ đồ – forms)
check('Quét xác minh phạm vi sau chu kỳ (mã 0 hoặc 6)', stQ === 0 || stQ === 6, 'mã ' + stQ);
node(['khoi-phuc.mjs', '--project', C4, '--thu-muc', DIR2, '--che-do', 'A', '--khac-project', '--ghi'], 0); const mD = await all(dbD);
check('P0-02: khôi phục có items/i1, tasks/t1 (bản sửa), forms/f1 (tạo giữa chu kỳ), không có templates/m3 (xóa giữa chu kỳ)', mD.has('items/i1') && (mD.get('tasks/t1') || {}).n === 2 && mD.has('forms/f1') && !mD.has('templates/m3'), [...mD.keys()].filter(k => !k.startsWith('templates/')).join(','));
check('P0-02: khôi phục khớp nguồn từng tài liệu', [...nguonC.keys()].filter(k => !k.startsWith('system/')).every(k => JSON.stringify(stable(nguonC.get(k))) === JSON.stringify(stable(mD.get(k)))) && [...mD.keys()].filter(k => !k.startsWith('system/')).length === [...nguonC.keys()].filter(k => !k.startsWith('system/')).length);
// 12. P0-03: dọn dẹp – chạy thử (không xóa), xác nhận sai mã → từ chối
node(['don-dep-sao-luu.mjs', '--project', P, '--thu-muc', DIR], 0);
process.env.SAO_LUU_NGUOI = 'thu'; writeFileSync(join(DIR, 'cau-hinh-don-dep.json'), JSON.stringify({ nguoiDuocXoa: ['thu'] }));
node(['don-dep-sao-luu.mjs', '--project', P, '--thu-muc', DIR, '--xac-nhan-xoa', '000000000000'], 3);
console.log(`\nKỊCH BẢN 200 VẬT TƯ: ${results.length - fail}/${results.length} ĐẠT`); process.exit(fail ? 1 : 0);
