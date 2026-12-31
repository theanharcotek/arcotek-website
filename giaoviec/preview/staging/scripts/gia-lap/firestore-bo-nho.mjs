// Firestore GIẢ LẬP dùng chung (GĐ 2.3.4.1) – mô phỏng API firebase-admin/firestore ở mức bộ sao lưu / khôi phục cần:
//   đồng hồ máy chủ đơn điệu (nano giây), updateTime / createTime / readTime, FieldValue.serverTimestamp / increment / delete,
//   truy vấn where (> ≥ < ≤ ==, KHÔNG so khác kiểu: số ≠ Timestamp), orderBy (kể cả FieldPath.documentId()), startAfter (giá trị / snapshot /
//   DocumentReference), limit, count(), collectionGroup (gồm cả collection gốc cùng tên như thật), listCollections, batch, runTransaction.
// KHÔNG mô phỏng Rules (Admin bỏ qua Rules như thật). Kết quả chạy trên mô-đun này = PASS MÔ PHỎNG, KHÔNG phải PASS EMULATOR.
// Đếm lượt gọi để đối chiếu cách tính lượt đọc của bộ sao lưu: db.stats = { doc, rong, list, count }.
export class Timestamp {
  constructor(s, n) { this.seconds = s; this.nanoseconds = n; }
  toMillis() { return this.seconds * 1000 + Math.floor(this.nanoseconds / 1e6); }
  toDate() { return new Date(this.toMillis()); }
  static fromMillis(ms) { return new Timestamp(Math.floor(ms / 1000), Math.round((((ms % 1000) + 1000) % 1000) * 1e6)); }
  static fromNs(x) { return new Timestamp(Number(x / 1000000000n), Number(x % 1000000000n)); }
  static now() { return Timestamp.fromMillis(Date.now()); }
  isEqual(o) { return !!o && o.seconds === this.seconds && o.nanoseconds === this.nanoseconds; }
}
export class GeoPoint { constructor(a, b) { this.latitude = a; this.longitude = b; } isEqual(o) { return o.latitude === this.latitude && o.longitude === this.longitude; } }
const DOCID = { __docid: true };
export class FieldPath { static documentId() { return DOCID; } }
const SV = { __fv: 'ts' };
export const FieldValue = { serverTimestamp: () => SV, increment: n => ({ __fv: 'inc', n }), delete: () => ({ __fv: 'del' }) };
const tsNs = t => BigInt(t.seconds) * 1000000000n + BigInt(t.nanoseconds);
const isRef = v => v && typeof v === 'object' && v.__ref === true;
// ---- tuần tự hóa có kiểu (cho chế độ lưu tệp) ----
export const ser = v => v === null || typeof v !== 'object' ? v : v instanceof Timestamp ? { $ts: [v.seconds, v.nanoseconds] } : v instanceof GeoPoint ? { $geo: [v.latitude, v.longitude] }
  : Buffer.isBuffer(v) || v instanceof Uint8Array ? { $b: Buffer.from(v).toString('base64') } : isRef(v) ? { $ref: v.path } : Array.isArray(v) ? v.map(ser) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ser(x)]));
export const des = (v, db) => v === null || typeof v !== 'object' ? v : v.$ts ? new Timestamp(...v.$ts) : v.$geo ? new GeoPoint(...v.$geo) : v.$b ? Buffer.from(v.$b, 'base64') : v.$ref ? db.doc(v.$ref)
  : Array.isArray(v) ? v.map(x => des(x, db)) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, des(x, db)]));
const clone = v => v === null || typeof v !== 'object' || v instanceof Timestamp || v instanceof GeoPoint || isRef(v) ? v : Buffer.isBuffer(v) ? Buffer.from(v)
  : Array.isArray(v) ? v.map(clone) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)]));
const depth = p => p.split('/').length;
const kindOf = v => v instanceof Timestamp ? 'ts' : isRef(v) ? 'ref' : typeof v;
const cmpV = (a, b) => { if (a instanceof Timestamp) { const x = tsNs(a), y = tsNs(b); return x < y ? -1 : x > y ? 1 : 0; } if (isRef(a)) return a.path < b.path ? -1 : a.path > b.path ? 1 : 0; return a < b ? -1 : a > b ? 1 : 0; };
const cmpPath = (a, b) => { const A = a.split('/'), B = b.split('/'); for (let i = 0; i < Math.min(A.length, B.length); i++) if (A[i] !== B[i]) return A[i] < B[i] ? -1 : 1; return A.length - B.length; };

/** Tạo CSDL giả lập. opts.clock: 'tick' (mỗi thao tác máy chủ +1 ms, tất định – cho bộ thử) | 'real' (đồng hồ thật, đơn điệu).
 *  opts.persist: { load(): {clk, p:{path:{d(ser),u,c}}} | null, save(state) } – lưu tệp cho nhiều tiến trình (firebase-admin-gia-lap). */
export function makeDb({ clock = 'tick', t0Ms = 1767000000000, persist = null, name = 'db' } = {}) {
  let M = new Map(), clk = BigInt(t0Ms) * 1000000n;
  const db = { name, projectId: name, hooks: { beforeQuery: null, beforeGetDoc: null, beforeCommit: null, afterListPage: null, beforeListPage: null }, stats: { doc: 0, rong: 0, list: 0, count: 0, ghi: 0 } };
  const loadP = () => { if (!persist) return; const S = persist.load(); if (!S) return; clk = BigInt(S.clk); M = new Map(Object.entries(S.p).map(([k, x]) => [k, { d: des(x.d, db), u: BigInt(x.u), c: BigInt(x.c) }])); };
  const saveP = () => { if (!persist) return; persist.save({ clk: String(clk), p: Object.fromEntries([...M].map(([k, x]) => [k, { d: ser(x.d), u: String(x.u), c: String(x.c) }])) }); };
  const tick = () => { if (clock === 'real') { const t = BigInt(Date.now()) * 1000000n; clk = t > clk ? t : clk + 1000n; } else clk += 1000000n; return clk; };
  const op = f => { loadP(); const r = f(); saveP(); return r; };
  db.M = () => { loadP(); return M; };
  db.nowNs = () => clk; db.now = () => Timestamp.fromNs(clk); db.advance = ms => op(() => { clk += BigInt(ms) * 1000000n; });
  const resolve = (old, v, t) => v === SV ? Timestamp.fromNs(t) : v && v.__fv === 'inc' ? (typeof old === 'number' ? old : 0) + v.n
    : v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Timestamp) && !(v instanceof GeoPoint) && !isRef(v) && !Buffer.isBuffer(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => !(x && x.__fv === 'del')).map(([k, x]) => [k, resolve(undefined, x, t)])) : clone(v);
  const write = (path, data, t, merge) => { const o = M.get(path); const d = merge && o ? clone(o.d) : {};
    for (const [k, v] of Object.entries(data)) { if (v && v.__fv === 'del') { delete d[k]; continue; } d[k] = resolve(o && o.d[k], v, t); }
    M.set(path, { d, u: t, c: o ? o.c : t }); db.stats.ghi++; };
  const snap = (path, rt) => { const x = M.get(path); return { id: path.split('/').pop(), ref: ref(path), exists: !!x, data: () => x ? clone(x.d) : undefined,
    get: f => x ? clone(x.d[f]) : undefined, updateTime: x ? Timestamp.fromNs(x.u) : undefined, createTime: x ? Timestamp.fromNs(x.c) : undefined, readTime: Timestamp.fromNs(rt) }; };
  const ref = path => ({ __ref: true, path, id: path.split('/').pop(), parent: { path: path.split('/').slice(0, -1).join('/'), id: path.split('/').slice(-2)[0] }, firestore: db,
    get: async () => { if (db.hooks.beforeGetDoc) await db.hooks.beforeGetDoc(path); return op(() => { const t = tick(); db.stats.doc++; return snap(path, t); }); },
    set: async (d, o) => op(() => write(path, d, tick(), o && o.merge)),
    create: async d => op(() => { if (M.has(path)) throw Object.assign(Error('ALREADY_EXISTS ' + path), { code: 6 }); write(path, d, tick(), false); }),
    update: async d => op(() => { if (!M.has(path)) throw Object.assign(Error('NOT_FOUND ' + path), { code: 5 }); write(path, d, tick(), true); }),
    delete: async () => op(() => { tick(); M.delete(path); }),
    listCollections: async () => op(() => { db.stats.list++; return subCols(path); }), collection: c => colRef(path + '/' + c),
    isEqual: o => isRef(o) && o.path === path });
  const subCols = parent => [...new Set([...M.keys()].filter(k => k.startsWith(parent + '/') && depth(k) >= depth(parent) + 2).map(k => k.split('/').slice(0, depth(parent) + 1).join('/')))].sort().map(colRef);
  const fieldOf = (path, f) => f === DOCID ? ref(path) : M.get(path).d[f];
  // ---- truy vấn ----
  function query(src, st = { filters: [], orders: [], after: null, lim: Infinity }) {
    const nx = ch => query(src, { ...st, ...ch });
    const q = {
      where: (f, opx, v) => nx({ filters: [...st.filters, { f, op: opx, v }] }),
      orderBy: (f, dir = 'asc') => nx({ orders: [...st.orders, { f, dir }] }),
      startAfter: (...vals) => nx({ after: vals }), limit: n => nx({ lim: n }),
      count: () => ({ get: async () => op(() => { tick(); db.stats.count++; const n = run().length; return { data: () => ({ count: n }) }; }) }),
      get: async () => { if (db.hooks.beforeQuery) await db.hooks.beforeQuery(src); return op(() => { const t = tick(), keys = run(); if (keys.length) db.stats.doc += keys.length; else db.stats.rong++;
        const docs = keys.map(k => snap(k, t)); return { docs, empty: !docs.length, size: docs.length, readTime: Timestamp.fromNs(t) }; }); } };
    function run() {
      let keys = [...M.keys()].filter(k => src.kind === 'col' ? k.startsWith(src.path + '/') && depth(k) === depth(src.path) + 1 : depth(k) % 2 === 0 && k.split('/').slice(-2)[0] === src.name);
      for (const { f, op: o, v } of st.filters) keys = keys.filter(k => { const x = fieldOf(k, f); if (x === undefined || x === null || kindOf(x) !== kindOf(v)) return false;
        const c = f === DOCID ? cmpPath(x.path, isRef(v) ? v.path : v) : cmpV(x, v); return o === '>' ? c > 0 : o === '>=' ? c >= 0 : o === '<' ? c < 0 : o === '<=' ? c <= 0 : o === '==' ? c === 0 : (() => { throw Error('giả lập không hỗ trợ ' + o); })(); });
      for (const { f } of st.orders) if (f !== DOCID) keys = keys.filter(k => M.get(k).d[f] !== undefined && M.get(k).d[f] !== null);   // orderBy loại tài liệu thiếu trường (như thật)
      const ords = [...st.orders]; if (!ords.some(o => o.f === DOCID)) ords.push({ f: DOCID, dir: ords.length ? ords[ords.length - 1].dir : 'asc' });
      const key = k => ords.map(o => o.f === DOCID ? k : M.get(k).d[o.f]);
      const cmpK = (A, B) => { for (let i = 0; i < ords.length; i++) { const c = ords[i].f === DOCID ? cmpPath(A[i], B[i]) : cmpV(A[i], B[i]); if (c) return ords[i].dir === 'desc' ? -c : c; } return 0; };
      keys.sort((a, b) => cmpK(key(a), key(b)));
      if (st.after) { let cur; const a0 = st.after[0];
        if (a0 && a0.ref && typeof a0.exists === 'boolean') cur = ords.map(o => o.f === DOCID ? a0.ref.path : a0.get(o.f));
        else cur = ords.map((o, i) => o.f === DOCID ? (isRef(st.after[i]) ? st.after[i].path : src.kind === 'col' && !String(st.after[i]).includes('/') ? src.path + '/' + st.after[i] : st.after[i]) : st.after[i]).slice(0, Math.max(st.after.length, 1));
        keys = keys.filter(k => { const kk = key(k); for (let i = 0; i < cur.length; i++) { if (cur[i] === undefined) return true; const c = ords[i].f === DOCID ? cmpPath(kk[i], cur[i]) : cmpV(kk[i], cur[i]); const s = ords[i].dir === 'desc' ? -c : c; if (s) return s > 0; } return false; }); }
      return keys.slice(0, st.lim);
    }
    return q;
  }
  const colRef = path => ({ ...query({ kind: 'col', path }), path, id: path.split('/').pop(), doc: id => ref(path + '/' + id),
    listDocuments: async () => op(() => { const r = [...new Set([...M.keys()].filter(k => k.startsWith(path + '/') && depth(k) > depth(path)).map(k => k.split('/').slice(0, depth(path) + 1).join('/')))].sort().map(ref); db.stats.doc += Math.max(1, r.length); return r; }) });
  // GĐ 2.3.4.3: LIỆT KÊ CÓ PHÂN TRANG như RPC ListDocuments(showMissing=true, pageSize, pageToken) và ListCollectionIds(pageSize, pageToken) của Firestore –
  // trả cả tài liệu KHÔNG tồn tại nhưng có tài liệu con (cha ảo: ton=false, không có createTime / updateTime). Mỗi tài liệu trả về = 1 lượt; trang rỗng = 1 lượt.
  db.__lietKeTrang = async (colPath, { pageSize = 300, pageToken = null } = {}) => { if (db.hooks.beforeListPage) await db.hooks.beforeListPage(colPath); return op(() => { tick();
    const all = [...new Set([...M.keys()].filter(k => k.startsWith(colPath + '/') && depth(k) > depth(colPath)).map(k => k.split('/').slice(0, depth(colPath) + 1).join('/')))].sort(cmpPath);
    const from = pageToken ? all.findIndex(k => cmpPath(k, pageToken) > 0) : 0, chunk = from < 0 ? [] : all.slice(from, from + pageSize);
    db.stats.doc += Math.max(1, chunk.length); if (db.hooks.afterListPage) db.hooks.afterListPage(colPath, chunk);
    return { items: chunk.map(k => { const x = M.get(k); return { path: k, ton: !!x, c: x ? x.c : null, u: x ? x.u : null }; }), next: from >= 0 && from + pageSize < all.length ? chunk[chunk.length - 1] : null }; }); };
  db.__lietKeConTrang = async (docPath, { pageSize = 300, pageToken = null } = {}) => op(() => { tick(); db.stats.list++;
    const ids = subCols(docPath).map(c => c.id), from = pageToken ? ids.findIndex(x => x > pageToken) : 0, chunk = from < 0 ? [] : ids.slice(from, from + pageSize);
    return { ids: chunk, next: from >= 0 && from + pageSize < ids.length ? chunk[chunk.length - 1] : null }; });
  db.__lietKeGocTrang = async ({ pageSize = 300, pageToken = null } = {}) => op(() => { tick(); db.stats.list++;
    const ids = [...new Set([...M.keys()].map(k => k.split('/')[0]))].sort(), from = pageToken ? ids.findIndex(x => x > pageToken) : 0, chunk = from < 0 ? [] : ids.slice(from, from + pageSize);
    return { ids: chunk, next: from >= 0 && from + pageSize < ids.length ? chunk[chunk.length - 1] : null }; });
  db.doc = ref; db.collection = colRef; db.collectionGroup = name => query({ kind: 'group', name });
  db.getAll = async (...rs) => { const out = []; for (const r of rs) out.push(await r.get()); return out; };
  db.listCollections = async () => op(() => { db.stats.list++; return [...new Set([...M.keys()].map(k => k.split('/')[0]))].sort().map(colRef); });
  // GĐ 2.3.4.2-sửa: lô ghi NGUYÊN TỬ như thật – kiểm MỌI điều kiện (create: chưa tồn tại → ALREADY_EXISTS 6; update: tồn tại → NOT_FOUND 5,
  // tiền điều kiện { lastUpdateTime } khớp → FAILED_PRECONDITION 9) TRƯỚC, lỗi thì không ghi gì. hooks.beforeCommit: chen lệnh ghi khác ngay trước commit (bộ thử).
  db.batch = () => { const ops = []; const b = { set: (r, d, o) => { ops.push(['s', r.path, d, o]); return b; }, create: (r, d) => { ops.push(['c', r.path, d]); return b; },
      update: (r, d, pre) => { ops.push(['u', r.path, d, pre]); return b; }, delete: (r, pre) => { ops.push(['x', r.path, null, pre]); return b; },
    commit: async () => { if (db.hooks.beforeCommit) await db.hooks.beforeCommit(ops.map(o => o[1])); return op(() => {
      for (const [k, p, , o] of ops) { const x = M.get(p);
        if (k === 'c' && x) throw Object.assign(Error('ALREADY_EXISTS ' + p), { code: 6 });
        if (k === 'u' && !x) throw Object.assign(Error('NOT_FOUND ' + p), { code: 5 });
        if ((k === 'u' || k === 'x') && o && o.lastUpdateTime && (!x || x.u !== tsNs(o.lastUpdateTime))) throw Object.assign(Error('FAILED_PRECONDITION ' + p), { code: 9 }); }
      const t = tick(); for (const [k, p, d, o] of ops) { if (k === 'x') M.delete(p); else write(p, d, t, k === 'u' || (k === 's' && o && o.merge)); } }); } }; return b; };
  db.runTransaction = async fn => { const b = db.batch(); const tx = { get: r => r.get(), set: (r, d, o) => { b.set(r, d, o); return tx; }, update: (r, d) => { b.update(r, d); return tx; }, delete: r => { b.delete(r); return tx; } };
    const out = await fn(tx); await b.commit(); return out; };
  db.recursiveDelete = async c => op(() => { for (const k of [...M.keys()]) if (k === c.path || k.startsWith(c.path + '/')) M.delete(k); });
  db.terminate = async () => {};
  // tiện ích cho bộ thử (KHÔNG có trong SDK thật)
  db.raw = { set: (path, data) => op(() => write(path, data, tick(), false)), del: path => op(() => { tick(); M.delete(path); }) };
  return db;
}
