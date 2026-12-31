// ĐO LƯỢT ĐỌC ĐỘC LẬP theo từng lệnh CLI (sửa lỗi QA 2.3.4.2 #4) – không dựa vào bộ đếm của sao-luu-lib.
// Firestore thật / Emulator: bọc các phương thức đọc công khai của SDK (Query.get, DocumentReference.get, listCollections, listDocuments, getAll, count().get)
// theo quy tắc tính phí: truy vấn = max(1, số tài liệu trả về); đọc 1 tài liệu = 1; liệt kê collection = 1; listDocuments = max(1, số tham chiếu);
// count = max(1, ⌈n / 1000⌉). Lời gọi lồng (vd DocumentReference.get gọi getAll bên trong) chỉ tính 1 lần (đếm ở lời gọi ngoài cùng).
// Firestore giả lập: dùng bộ đếm riêng của mô-đun giả lập (db.stats).
// KHÔNG đo được (ghi rõ trong sổ): lượt đọc do Rules khi ghi (get / exists trong Rules), đọc phát sinh khi SDK / máy chủ tự thử lại, phí truy vấn chỉ mục phía máy chủ.
export const CHUA_DO_DUOC = 'đọc do Rules khi ghi; đọc khi SDK / máy chủ tự thử lại; phí phía máy chủ không trả về máy khách';
let daBoc = false; const bo = { n: 0 }; let sau = 0;
const boc = (proto, ten, tinh) => { const f = proto && proto[ten]; if (typeof f !== 'function' || f.__dem) return;
  const g = async function (...a) { const ngoai = sau === 0; sau++; try { const r = await f.apply(this, a); if (ngoai) bo.n += tinh(r, a); return r; } finally { sau--; } };
  g.__dem = true; proto[ten] = g; };
export function batDemLuot(db) {
  if (db.stats) { const s = db.stats, b0 = s.doc + s.rong + s.list + s.count; return () => s.doc + s.rong + s.list + s.count - b0; }
  if (!daBoc) { daBoc = true; const col = db.collection('__dem_luot__'), ref = col.doc('x'), agg = typeof col.count === 'function' ? col.count() : null;
    const CR = Object.getPrototypeOf(col), Q = Object.getPrototypeOf(CR), DR = Object.getPrototypeOf(ref), FS = Object.getPrototypeOf(db);
    boc(Q, 'get', r => Math.max(1, r.size ?? (r.docs ? r.docs.length : 0)));
    boc(DR, 'get', () => 1); boc(DR, 'listCollections', () => 1); boc(CR, 'listDocuments', r => Math.max(1, r.length));
    boc(FS, 'getAll', (r, a) => Math.max(1, a.filter(x => x && x.path).length)); boc(FS, 'listCollections', () => 1);
    if (agg) boc(Object.getPrototypeOf(agg), 'get', r => { const c = r.data().count; return Math.max(1, Math.ceil(c / 1000)); }); }
  const b0 = bo.n; return () => bo.n - b0;
}
/** GĐ 2.3.4.3: RPC phân trang thô (ListDocuments / ListCollectionIds gọi qua lớp gRPC của SDK, không qua phương thức công khai) báo số lượt vào cùng sổ đo. */
export const ghiLuotTho = n => { if (sau === 0) bo.n += n; };
