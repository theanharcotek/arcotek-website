// Dữ liệu GIẢ LẬP quy mô lớn cho Emulator / Staging (KHÔNG dữ liệu thật). Mặc định: 50 người, 500 CT, 20.000 việc, 10.000 phiếu kho, 100.000 tin nhắn.
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node seed-large.mjs --project demo-arcotek [--scale 0.1]
// Từ chối project production. Đơn mua có đủ cỡ 1 … 100 dòng để thử nhận hàng theo dòng.
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const PROJECT = arg('--project'), K = +(arg('--scale') || 1);
if (!PROJECT || PROJECT === 'arcotek-giaoviec') { console.error('Cần --project của Emulator / Staging (không dùng production).'); process.exit(2); }
initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: PROJECT } : { projectId: PROJECT, credential: applicationDefault() });
const db = getFirestore(), N = { users: 50, projects: Math.max(5, 500 * K | 0), tasks: 20000 * K | 0, moves: 10000 * K | 0, msgs: 100000 * K | 0, items: 400 };
const PROF = ['bgd', 'bgd', 'sysadmin', 'kt', 'kt', 'kho', ...Array(6).fill('qlct'), ...Array(38).fill(null).map((_, i) => ['tk', 'hs', 'tc'][i % 3])];
let b = db.batch(), n = 0; const put = async (p, d) => { b.set(db.doc(p), d); if (++n % 450 === 0) { await b.commit(); b = db.batch(); } };
const r = k => Math.floor(Math.random() * k), day = o => new Date(Date.now() + o * 864e5).toISOString().slice(0, 10), nrm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase();
for (let i = 0; i < N.users; i++) await put('users/s' + i, { name: 'Nhân viên giả ' + i, email: `nv${i}@vi-du.test`, profile: PROF[i], grants: {}, active: true });
for (let i = 0; i < N.projects; i++) { const m = [...new Set([6 + (i % 6), 12 + r(38), 12 + r(38), 12 + r(38)])].map(x => 's' + x);
  await put('projects/P' + i, { code: 'ACT-' + (2023 + (i % 4)) + '-' + String(i).padStart(3, '0'), name: 'Công trình giả ' + i, team: { pm: m[0], lead: m[1] }, memberUids: m, status: i % 9 ? 'dang' : 'xong' }); }
for (let i = 0; i < N.items; i++) await put('items/I' + i, { code: 'VT' + i, name: 'Vật tư giả ' + i, unit: 'cái', qty: 1000 });
for (let i = 0; i < N.tasks; i++) { const p = 'P' + r(N.projects), y = 2023 + (i % 4), title = 'Việc giả số ' + i, done = i % 3 !== 0;
  const t = { code: 'GV' + String(y).slice(2) + String(i).padStart(6, '0'), title, titleN: nrm(title), projectId: p, memberUids: ['s' + (12 + r(38)), 's' + (6 + r(6))], due: `${y}-${String(1 + r(12)).padStart(2, '0')}-15`, completedAt: done ? Date.now() - r(9e9) : null, updatedAt: Date.now() - i * 6e4, createdAt: Date.now() - i * 6e4, steps: [] };
  if (i % 40 === 0) { const L = [1, 5, 10, 15, 20, 30, 50, 100][(i / 40) % 8]; Object.assign(t, { kind: 'form', formType: 'mua', code: 'DT' + t.code.slice(2), completedAt: Date.now(), form: { total: L * 1000, data: { projectId: p, nhanhang: i % 80 ? 'Nhập kho' : 'Giao thẳng công trình', items: Array.from({ length: L }, (_, k) => ({ ten: 'VT ' + k, sl: 10, gia: 100 })) } } }); }
  await put('tasks/T' + i, t); }
for (let i = 0; i < N.moves; i++) await put('stock_moves/M' + i, { type: i % 3 ? 'out' : 'in', code: 'PK' + i, createdAt: Date.now() - i * 6e4, byUid: 's5', projectId: i % 3 ? 'P' + r(N.projects) : null, items: [{ itemId: 'I' + r(N.items), qty: 1 + r(5) }] });
await put('chats/all', { type: 'all', name: 'Cả công ty', createdBy: 's0' });
for (let i = 0; i < N.msgs; i++) await put(`chats/all/messages/m${i}`, { uid: 's' + r(N.users), text: 'Tin nhắn giả ' + i, t: Date.now() - i * 1e4 });
await b.commit(); console.log('Đã tạo', N, 'tổng ' + n + ' tài liệu giả');
