// XÓA TÀI LIỆU BẰNG QUYỀN QUẢN TRỊ – CÓ NHẬT KÝ XÓA (GĐ 2.3.4). Dùng thay cho xóa tay trên Firebase Console.
// Xóa tay trên Console KHÔNG để lại nhật ký → bản gia tăng không biết → chỉ phát hiện ở bản toàn bộ kế tiếp. Quy định vận hành: luôn dùng script này.
//   node xoa-quan-tri.mjs --project <id> --duong-dan <collection/id[/...]> --ly-do "<lý do>" [--ghi]
// Mặc định CHẠY THỬ. Ghi tài liệu bị xóa + _xoa/{đường dẫn '/'→'~'} trong CÙNG lô (deletedAt = giờ máy chủ, ver tăng 1).
// Từ chối production nếu không có --xac-nhan-production (khi triển khai thật, chỉ chủ doanh nghiệp / quản trị được ủy quyền chạy).
import { initializeApp, applicationDefault } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { userInfo } from 'node:os';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const P = arg('--project'), PATH = arg('--duong-dan'), WHY = arg('--ly-do') || '';
if (!P || !PATH || PATH.split('/').length % 2) { console.error('Cần --project và --duong-dan dạng collection/id'); process.exit(1); }
if (!WHY) { console.error('Cần --ly-do'); process.exit(1); }
if (!process.env.FIRESTORE_EMULATOR_HOST && !P.startsWith('demo-') && !process.argv.includes('--xac-nhan-production')) { console.error('TỪ CHỐI: project không phải Emulator / demo – thêm --xac-nhan-production khi đã được phê duyệt.'); process.exit(2); }
initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: P } : { projectId: P, credential: applicationDefault() }); const db = getFirestore();
const ref = db.doc(PATH), s = await ref.get(); if (!s.exists) { console.error('Không có tài liệu ' + PATH); process.exit(3); }
if (!process.argv.includes('--ghi')) { console.log(`CHẠY THỬ: sẽ xóa ${PATH} và ghi _xoa/${PATH.replace(/\//g, '~')} (lý do: ${WHY}). Thêm --ghi để thực hiện.`); process.exit(0); }
const b = db.batch(); b.delete(ref);
b.set(db.doc('_xoa/' + PATH.replace(/\//g, '~')), { path: PATH, col: PATH.split('/')[0], by: 'quan-tri:' + userInfo().username, deletedAt: FieldValue.serverTimestamp(), ver: FieldValue.increment(1), lyDo: WHY, _u: FieldValue.serverTimestamp() }, { merge: true });
await b.commit(); console.log(`Đã xóa ${PATH} kèm nhật ký xóa.`);
