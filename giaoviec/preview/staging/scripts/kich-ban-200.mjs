// KỊCH BẢN BẮT BUỘC 200 VẬT TƯ – SAO LƯU / KHÔI PHỤC ĐẦU-CUỐI bằng CÁC LỆNH THẬT (sao-luu.mjs, xoa-quan-tri.mjs, khoi-phuc.mjs) – GĐ 2.3.4.
// Chỉ chạy trên Firestore EMULATOR (FIRESTORE_EMULATOR_HOST) với project demo-*. Gọi qua sao-luu-emulator.sh / sao-luu-emulator.bat.
// Kiểm ĐỘC LẬP với thư viện (đọc thẳng CSDL bằng Admin). BẤT KỲ tài liệu sai → mã thoát ≠ 0 (khác bản 2.3.3: script báo 0 dù a0001 hồi sinh).
//  1. Dữ liệu mẫu: 200 vật tư a0001…a0200, việc t1…t5, phiếu nhận hàng + dòng, bút toán, đợt chốt + số dư đã ký (dữ liệu tài chính khóa).
//  2. Sao lưu TOÀN BỘ.  3. Sửa t1 (giờ máy khách lệch +1 ngày), tạo tnew, xóa items/a0001 bằng xoa-quan-tri (có nhật ký xóa).
//  4. Sao lưu GIA TĂNG.  5. Sửa t1 lần nữa SAU bản cuối ("Sau backup 2").
//  6. Khôi phục B (bổ sung) vào CSDL cũ: 199 vật tư, không a0001, tnew giữ, t1 = "Sau backup 2", tài chính khóa không đổi.
//  7. Khôi phục A (đúng thời điểm) vào project TRỐNG khác: 199 vật tư, không a0001, tnew có, t1 = "sửa sau mốc", tài chính khóa khớp bản gốc.
//  8. Chạy lại A và B (khôi phục cùng bản nhiều lần) – kết quả không đổi.  9. Mất a0003 không có nhật ký xóa → B chạy thử phải báo xung đột (mã 5).
import { initializeApp } from 'firebase-admin/app'; import { getFirestore } from 'firebase-admin/firestore';
import { spawnSync } from 'node:child_process'; import { createHash } from 'node:crypto'; import { rmSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), H = process.env.FIRESTORE_EMULATOR_HOST;
if (!H || !/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(H)) { console.error('Chỉ chạy trên Firestore Emulator cục bộ (FIRESTORE_EMULATOR_HOST=127.0.0.1:<cổng>)'); process.exit(2); }
const P = process.env.KB_P || 'demo-arcotek-saoluu', Q = process.env.KB_Q || 'demo-arcotek-khoiphuc', DIR = join(process.cwd(), 'sao-luu-kb200');
if (!P.startsWith('demo-') || !Q.startsWith('demo-')) { console.error('Project phải bắt đầu bằng demo-'); process.exit(2); }
const RULES = [join(here, '..', '..', 'security', 'firestore.rules'), join(here, '..', 'rules', 'firestore.rules')].find(existsSync);   // sửa lỗi 2.3.3: đường dẫn Rules sai
const KEY = process.env.SAO_LUU_KHOA || 'khoa-thu-emulator-' + Date.now(); process.env.SAO_LUU_KHOA = KEY;
const dbP = getFirestore(initializeApp({ projectId: P }, 'P')), dbQ = getFirestore(initializeApp({ projectId: Q }, 'Q'));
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

await clear(dbP); await clear(dbQ); rmSync(DIR, { recursive: true, force: true }); mkdirSync(DIR, { recursive: true });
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
  for (const u of ['b1', 'k1', 'k2']) await put('users/' + u, { name: u, active: true }); await b.commit(); }
const goc = await all(dbP), gocLock = lockHash(goc); check('Dữ liệu mẫu: 200 vật tư', count(goc, 'items') === 200, count(goc, 'items') + ' vật tư');
// 2–5
node(['sao-luu.mjs', '--project', P, '--kieu', 'full', '--thu-muc', DIR, ...(RULES ? ['--rules', RULES] : [])], 0);
check('Bản sao lưu kèm Rules (đường dẫn đúng)', !!RULES, RULES || 'không tìm thấy firestore.rules');
await dbP.doc('tasks/t1').update({ title: 'sửa sau mốc', updatedAt: Date.now() + 86400e3 });
await dbP.doc('tasks/tnew').set({ title: 'mới', updatedAt: Date.now() });
node(['xoa-quan-tri.mjs', '--project', P, '--duong-dan', 'items/a0001', '--ly-do', 'thử kịch bản 200', '--ghi'], 0);
await new Promise(r => setTimeout(r, 1100));
node(['sao-luu.mjs', '--project', P, '--kieu', 'incr', '--thu-muc', DIR], 0);
await new Promise(r => setTimeout(r, 50));
await dbP.doc('tasks/t1').update({ title: 'Sau backup 2', updatedAt: Date.now() });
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
check('A: không trùng / thiếu dòng phiếu, bút toán', [...mQ.keys()].filter(k => k.startsWith('receipts/r1/lines/')).length === 2 && [...mQ.keys()].filter(k => k.startsWith('project_costs/p1/entries/')).length === 2);
check('A: Timestamp giữ nano giây', (mQ.get('tasks/t2') || {}).due?.nanoseconds === 123456789);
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
console.log(`\nKỊCH BẢN 200 VẬT TƯ: ${results.length - fail}/${results.length} ĐẠT`); process.exit(fail ? 1 : 0);
