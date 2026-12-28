// DỌN DỮ LIỆU GIẢ của diễn tập – TÁCH RIÊNG khỏi bước mở lại (R9). CHỈ Emulator + project demo-*. Mặc định CHẠY THỬ (đếm, không xóa).
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node don-du-lieu-dien-tap.mjs --project demo-arcotek-drill            → đếm tài liệu sẽ xóa
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node don-du-lieu-dien-tap.mjs --project demo-arcotek-drill --xoa      → xóa TOÀN BỘ dữ liệu Emulator của project demo
// Không dùng được với Firebase thật: thiếu FIRESTORE_EMULATOR_HOST hoặc project không bắt đầu bằng "demo-" → thoát mã 2, không làm gì.
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const host = process.env.FIRESTORE_EMULATOR_HOST, P = arg('--project') || '';
if (!host || /firestore\.googleapis\.com/.test(host)) { console.error('Chỉ chạy trên Emulator (đặt FIRESTORE_EMULATOR_HOST).'); process.exit(2); }
if (!P.startsWith('demo-')) { console.error('Chỉ dọn project demo-* (dữ liệu giả).'); process.exit(2); }
const base = `http://${host}/v1/projects/${P}/databases/(default)/documents`, H = { Authorization: 'Bearer owner' };
async function dem(path = '') { const r = await fetch(`${base}${path}:listCollectionIds`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: '{}' }); const ids = (await r.json()).collectionIds || []; let n = 0;
  for (const c of ids) { let tok = ''; do { const q = await (await fetch(`${base}${path}/${c}?pageSize=300&showMissing=true${tok ? '&pageToken=' + tok : ''}`, { headers: H })).json();
    for (const d of q.documents || []) { n++; n += await dem('/' + d.name.split('/documents/')[1]); } tok = q.nextPageToken || ''; } while (tok); } return n; }
const n = await dem(); console.log(`Project ${P} trên Emulator ${host}: ${n} tài liệu.`);
if (!process.argv.includes('--xoa')) { console.log('CHẠY THỬ – không xóa. Thêm --xoa để xóa toàn bộ dữ liệu giả.'); process.exit(0); }
const r = await fetch(`http://${host}/emulator/v1/projects/${P}/databases/(default)/documents`, { method: 'DELETE' });
if (!r.ok) { console.error('Không xóa được: HTTP ' + r.status); process.exit(1); }
console.log(`ĐÃ XÓA dữ liệu giả của ${P} trên Emulator (${n} tài liệu). Hệ thống thật không bị ảnh hưởng.`);
