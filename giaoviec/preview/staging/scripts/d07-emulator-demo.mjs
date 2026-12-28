// Dữ liệu mẫu cho thử RIÊNG script chuyển đổi D-07 trên EMULATOR (từ chối nơi khác). node d07-emulator-demo.mjs seed|sign|tamper
// LƯU Ý GĐ 2.3.3: bước 'sign' tạo chữ ký bằng QUYỀN QUẢN TRỊ chỉ để thử logic chuyển đổi – KHÔNG thay R3.
// Diễn tập đúng quy trình (khóa ghi → ký bằng tài khoản người dùng qua Rules → chuyển đổi → đối soát) dùng drill-r1-r5.mjs.
import { initializeApp } from 'firebase-admin/app'; import { getFirestore } from 'firebase-admin/firestore';
import { obHashes } from './migrate-lib.mjs';
if (!process.env.FIRESTORE_EMULATOR_HOST) throw Error('Chỉ chạy trên Emulator');
const db = getFirestore(initializeApp({ projectId: 'demo-arcotek' })), CUT = 1766000000000, cmd = process.argv[2];
let b = db.batch(), n = 0; const put = async (p, d) => { b.set(db.doc(p), d); if (++n % 400 === 0) { await b.commit(); b = db.batch(); } };
if (cmd === 'seed') {
  for (const [uid, profile] of [['k1', 'kho'], ['k2', 'kt'], ['b1', 'bgd'], ['u', null]]) await put('users/' + uid, profile ? { name: uid, profile, active: true } : { role: 'staff', active: true });
  await put('projects/p', { team: { pm: 'u' } });
  for (let i = 0; i < 450; i++) await put('items/a' + i, { qty: 10, price: 50000 + i });            // > 400 → chuyển đổi chạy ≥ 2 lô
  await put('stock_moves/b', { type: 'in', total: 500000, createdAt: CUT - 1000, items: [{ itemId: 'a0', qty: 10, price: 50000 }] });
  await put('tasks/f', { kind: 'form', formType: 'mua', completedAt: 1, form: { total: 500000, data: { items: [{ sl: '10', gia: '50.000' }] } } });
}
if (cmd === 'sign' || cmd === 'tamper') {
  const items = {}; for (let i = 0; i < 450; i++) items['a' + i] = { qty: 10, value: 480000 + i };
  const ob = { cutoff: CUT, items, status: 'cho-ky', createdBy: 'k2', at: CUT + 1 }; Object.assign(ob, obHashes(ob)); const ev = 'e'.repeat(64);
  await put('chot_so/ob1', { cutoff: CUT, openFrom: CUT, openUntil: CUT + 1e9, signers: { kho: 'k1', ketoan: 'k2', bgd: 'b1' }, maxItems: 5000, status: 'mo', createdBy: 'b1' });
  await put('opening_balance/ob1', ob);
  await put('opening_balance/ob1/sign/kho', { uid: 'k1', hash: ob.hashQty, at: CUT + 10, evidenceSha: ev });
  await put('opening_balance/ob1/sign/ketoan', { uid: 'k2', hash: ob.hash, at: CUT + 20, evidenceSha: ev });
  await put('opening_balance/ob1/sign/bgd', { uid: 'b1', hash: ob.hash, at: CUT + 30, evidenceSha: ev });
  if (cmd === 'tamper') { ob.items.a0.value = 1; await put('opening_balance/ob1', ob); }   // sửa sau khi ký (giữ băm cũ)
}
await b.commit(); await db.terminate(); console.log('xong', cmd, n);
