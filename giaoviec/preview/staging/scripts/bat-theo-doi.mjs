// BẬT / TẮT CỔNG THEO DÕI THAY ĐỔI system/theo_doi (GĐ 2.3.4.1). Chạy MỘT LẦN khi triển khai Rules có stamped() (sau khi web mới gắn _u đã lên),
// TRƯỚC chu kỳ toàn bộ đầu tiên. Từ đó: sao lưu gia tăng chỉ chạy khi cổng bật VÀ chuỗi dựa trên chu kỳ toàn bộ lập SAU thời điểm bật (tuLuc).
//   node bat-theo-doi.mjs --project <id> --bat  [--ghi]      → batBuoc = true, tuLuc = giờ máy chủ
//   node bat-theo-doi.mjs --project <id> --tat  [--ghi]      → batBuoc = false (khi quay lui về Rules / web cũ không gắn _u): gia tăng TỰ TỪ CHỐI
// Mặc định CHẠY THỬ. Production cần --xac-nhan-production. Máy khách không ghi được system/* (Rules).
import { initializeApp, applicationDefault } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore'; import { userInfo } from 'node:os';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, P = arg('--project'), BAT = process.argv.includes('--bat'), TAT = process.argv.includes('--tat');
if (!P || BAT === TAT) { console.error('Cần --project và đúng một trong --bat / --tat'); process.exit(1); }
if (!process.env.FIRESTORE_EMULATOR_HOST && !P.startsWith('demo-') && !process.argv.includes('--xac-nhan-production')) { console.error('TỪ CHỐI: project thật cần --xac-nhan-production'); process.exit(2); }
initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: P } : { projectId: P, credential: applicationDefault() }); const db = getFirestore();
const cur = (await db.doc('system/theo_doi').get()).data() || null; console.log('Hiện tại: ' + JSON.stringify(cur));
if (!process.argv.includes('--ghi')) { console.log(`CHẠY THỬ: sẽ ${BAT ? 'BẬT' : 'TẮT'} cổng theo dõi. Thêm --ghi để thực hiện.`); process.exit(0); }
await db.doc('system/theo_doi').set(BAT ? { batBuoc: true, tuLuc: FieldValue.serverTimestamp(), by: 'quan-tri:' + userInfo().username, _u: FieldValue.serverTimestamp() }
  : { batBuoc: false, tatLuc: FieldValue.serverTimestamp(), by: 'quan-tri:' + userInfo().username, _u: FieldValue.serverTimestamp() }, { merge: true });
console.log(BAT ? 'ĐÃ BẬT. Bước tiếp theo bắt buộc: chạy chu kỳ toàn bộ mới (node sao-luu.mjs --kieu full …) trước khi dùng gia tăng.' : 'ĐÃ TẮT. Sao lưu gia tăng sẽ từ chối tới khi bật lại + chu kỳ toàn bộ mới.');
