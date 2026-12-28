// DIỄN TẬP R1–R5 – BƯỚC 0: TẠO DỮ LIỆU MẪU bằng quyền quản trị (Admin SDK) – CHỈ trên Emulator.
// Bước này KHÔNG tạo đợt chốt, số dư hay chữ ký. Mọi thao tác chốt sổ / ký do drill-r1-r5.mjs làm qua SDK máy khách (Rules áp dụng).
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node drill-seed.mjs --project demo-arcotek-drill [--items 450]
import { initializeApp } from 'firebase-admin/app'; import { getFirestore } from 'firebase-admin/firestore'; import { writeFileSync } from 'node:fs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
if (!process.env.FIRESTORE_EMULATOR_HOST) { console.error('Chỉ chạy trên Emulator (đặt FIRESTORE_EMULATOR_HOST)'); process.exit(2); }
const P = arg('--project') || 'demo-arcotek-drill', N = +(arg('--items') || 450);
if (!P.startsWith('demo-')) { console.error('Project diễn tập phải bắt đầu bằng demo-'); process.exit(2); }
const db = getFirestore(initializeApp({ projectId: P }, 'seed-' + Date.now()));
const T0 = Date.now() - 86400e3; let b = db.batch(), n = 0, total = 0;
const put = async (p, d) => { b.set(db.doc(p), d); total++; if (++n % 400 === 0) { await b.commit(); b = db.batch(); } };
const USERS = { b1: 'bgd', k2: 'kt', k1: 'kho', k1b: 'kho', u10: 'sysadmin', u8: 'qlct', u3: 'tc' };
for (const [u, profile] of Object.entries(USERS)) await put('users/' + u, { name: u, profile, grants: {}, active: true });
await put('users/old1', { name: 'tài khoản cũ', role: 'nv', active: true });                // chưa có hồ sơ quyền – chuyển đổi R4 sẽ gán
await put('projects/p1', { name: 'CT diễn tập', team: { pm: 'u8', lead: 'u3' }, memberUids: ['u8', 'u3'] });
for (let i = 0; i < N; i++) await put('items/a' + String(i).padStart(4, '0'), { name: 'Vật tư ' + i, unit: 'cái', qty: 10, price: 50000 + i });
await put('stock_moves/m0', { type: 'in', code: 'PN0001', createdAt: T0, byUid: 'k1', total: 500000, items: [{ itemId: 'a0000', qty: 10, price: 50000 }] });
await put('tasks/t1', { title: 'Việc diễn tập', projectId: 'p1', memberUids: ['u8', 'u3'], createdAt: T0 });
await put('tasks/f1', { kind: 'form', formType: 'mua', code: 'DT0001', memberUids: ['b1'], completedAt: T0, form: { total: 500000, data: { projectId: 'p1', nhanhang: 'Giao thẳng công trình', items: [{ ten: 'Ống', sl: '10', gia: '50.000' }] } } });
await b.commit();
writeFileSync('drill-seed-' + P + '.json', JSON.stringify({ at: new Date().toISOString(), project: P, taiLieu: total, nguoiDung: Object.keys(USERS).length + 1, maVatTu: N, ghiChu: 'Không có chot_so / opening_balance / sign – các bước đó làm qua SDK máy khách' }, null, 1));
console.log(`Đã tạo ${total} tài liệu mẫu trên ${P} (không có đợt chốt / số dư / chữ ký).`);
process.exit(0);
