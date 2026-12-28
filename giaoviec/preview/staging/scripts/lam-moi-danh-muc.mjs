// LÀM MỚI ẢNH CHỤP DANH MỤC VẬT TƯ (catalog/vattu + vattu-1..k) – GĐ 2.3.4. Chạy trên MÁY CÔNG TY (Admin SDK + ADC) hoặc Emulator. Miễn phí.
// Mục đích: Mở Kho đọc 1 + k tài liệu thay vì toàn bộ 2.000 mã (giảm ~2.000 lượt đọc / lần mở Kho). Máy khách KHÔNG ghi được catalog (Rules).
//   node lam-moi-danh-muc.mjs --project <id> --kieu incr|full [--ghi]
//   incr (hằng ngày, cùng lúc sao lưu gia tăng): đọc ảnh chụp cũ (1 + k) + các mã có updatedAt > mốc cũ − 10 phút → vá → ghi lại (≤ k + 1 lượt ghi).
//   full (hằng tuần, cùng sao lưu toàn bộ): đọc toàn bộ items (≈ số mã) → dựng lại.
// CHỈ trường hiển thị: code, name, spec, unit, group, qty, min, updatedAt. KHÔNG BAO GIỜ đưa giá / giá trị / đơn giá bình quân.
// Mốc 'at' = readTime máy chủ lúc bắt đầu đọc (không dùng giờ máy). Mặc định CHẠY THỬ. Mã thoát: 0 đạt · 1 tham số · 2 từ chối production · 4 lỗi.
import { initializeApp, applicationDefault } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore';
export const FIELDS = ['code', 'name', 'spec', 'unit', 'group', 'qty', 'min', 'updatedAt'], PER_PART = 800, SKEW = 10 * 60e3;
export const pickItem = d => Object.fromEntries(FIELDS.filter(k => d[k] !== undefined).map(k => [k, d[k]]));
export async function lamMoi(db, { kind = 'incr', write = false } = {}) {
  const st = { kind, reads: 0, writes: 0 }, metaRef = db.doc('catalog/vattu');
  const m0 = await metaRef.get(); st.reads++; const at = m0.readTime.toMillis(), meta = m0.exists ? m0.data() : null;
  let items = {};
  if (kind === 'full' || !meta || !meta.parts) { st.kind = 'full'; const s = await db.collection('items').get(); st.reads += Math.max(1, s.docs.length); s.docs.forEach(d => items[d.id] = pickItem(d.data())); }
  else { const ps = await db.getAll(...Array.from({ length: meta.parts }, (_, i) => db.doc('catalog/vattu-' + (i + 1)))); st.reads += ps.length;
    ps.forEach(p => { if (p.exists) Object.assign(items, p.data().items || {}); });
    const ch = await db.collection('items').where('updatedAt', '>', meta.at - SKEW).get(); st.reads += Math.max(1, ch.docs.length); st.doi = ch.docs.length; ch.docs.forEach(d => items[d.id] = pickItem(d.data()));
    // mã không còn (bị xóa bằng quyền quản trị) → so số lượng bằng count() (1 lượt đọc / 1.000 mã); lệch → dựng lại toàn bộ
    const n = (await db.collection('items').count().get()).data().count; st.reads += Math.max(1, Math.ceil(n / 1000));
    if (n !== Object.keys(items).length) { st.lech = `${Object.keys(items).length} trong ảnh chụp ≠ ${n} thực tế → dựng lại toàn bộ`; items = {}; const s = await db.collection('items').get(); st.reads += Math.max(1, s.docs.length); s.docs.forEach(d => items[d.id] = pickItem(d.data())); st.kind = 'full (tự chuyển)'; } }
  for (const v of Object.values(items)) for (const k of Object.keys(v)) if (!FIELDS.includes(k)) delete v[k];      // phòng thủ: chỉ trường cho phép
  const ids = Object.keys(items).sort(), parts = []; for (let i = 0; i < ids.length; i += PER_PART) parts.push(Object.fromEntries(ids.slice(i, i + PER_PART).map(id => [id, items[id]])));
  st.n = ids.length; st.parts = parts.length; st.at = at;
  if (!write) return st;
  const b = db.batch(); parts.forEach((p, i) => b.set(db.doc('catalog/vattu-' + (i + 1)), { items: p, at, _u: FieldValue.serverTimestamp() }));
  for (let i = parts.length + 1; meta && i <= (meta.parts || 0); i++) b.delete(db.doc('catalog/vattu-' + i));           // phần thừa của ảnh chụp cũ
  b.set(metaRef, { at, parts: parts.length, n: ids.length, ver: 1, by: 'script', byTs: FieldValue.serverTimestamp(), _u: FieldValue.serverTimestamp() }); await b.commit(); st.writes = parts.length + 1;
  return st;
}
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1] && process.argv[1].endsWith('lam-moi-danh-muc.mjs')) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  const P = arg('--project'), K = arg('--kieu') || 'incr'; if (!P || !['incr', 'full'].includes(K)) { console.error('Cần --project và --kieu incr|full'); process.exit(1); }
  initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: P } : { projectId: P, credential: applicationDefault() });
  try { const st = await lamMoi(getFirestore(), { kind: K, write: process.argv.includes('--ghi') });
    console.log(`${process.argv.includes('--ghi') ? 'ĐÃ GHI' : 'CHẠY THỬ'} ảnh chụp danh mục (${st.kind}): ${st.n} mã, ${st.parts} phần, ~${st.reads} lượt đọc, ${st.writes} lượt ghi${st.doi !== undefined ? `, ${st.doi} mã đổi` : ''}${st.lech ? ' · ' + st.lech : ''}`); }
  catch (e) { console.error('LỖI: ' + e.message); process.exit(4); }
}
