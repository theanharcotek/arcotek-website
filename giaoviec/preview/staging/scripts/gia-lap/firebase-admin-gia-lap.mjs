// firebase-admin GIẢ LẬP (chỉ để chạy THẬT các lệnh sao-luu.mjs / xoa-quan-tri.mjs / khoi-phuc.mjs / kich-ban-200.mjs khi KHÔNG có Emulator).
// Trạng thái lưu trong tệp JSON (GIA_LAP_TEP) để nhiều tiến trình dùng chung; đồng hồ máy chủ đơn điệu; updateTime / createTime / readTime;
// so sánh khác kiểu (số ≠ Timestamp); tài liệu cha "ảo"; collectionGroup; recursiveDelete; FieldValue serverTimestamp / increment / delete.
// KHÔNG mô phỏng Rules (Admin bỏ qua Rules như thật). Kết quả chạy bằng mô-đun này = PASS MÔ PHỎNG, KHÔNG phải PASS EMULATOR.
import { readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
const FILE = process.env.GIA_LAP_TEP || './gia-lap-firestore.json';
export class Timestamp { constructor(s, n) { this.seconds = s; this.nanoseconds = n; } toMillis() { return this.seconds * 1000 + Math.floor(this.nanoseconds / 1e6); }
  static fromMillis(ms) { return new Timestamp(Math.floor(ms / 1000), Math.round((ms % 1000) * 1e6)); } static now() { return Timestamp.fromMillis(Date.now()); }
  isEqual(o) { return o && o.seconds === this.seconds && o.nanoseconds === this.nanoseconds; } }
export class GeoPoint { constructor(a, b) { this.latitude = a; this.longitude = b; } isEqual(o) { return o.latitude === this.latitude && o.longitude === this.longitude; } }
const SV = { __fv: 'ts' }; export const FieldValue = { serverTimestamp: () => SV, increment: n => ({ __fv: 'inc', n }), delete: () => ({ __fv: 'del' }) };
// ---- tuần tự hóa có kiểu ----
const ser = v => v === null || typeof v !== 'object' ? v : v instanceof Timestamp ? { $ts: [v.seconds, v.nanoseconds] } : v instanceof GeoPoint ? { $geo: [v.latitude, v.longitude] }
  : Buffer.isBuffer(v) || v instanceof Uint8Array ? { $b: Buffer.from(v).toString('base64') } : v.__ref ? { $ref: v.path } : Array.isArray(v) ? v.map(ser) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ser(x)]));
const des = (v, db) => v === null || typeof v !== 'object' ? v : v.$ts ? new Timestamp(...v.$ts) : v.$geo ? new GeoPoint(...v.$geo) : v.$b ? Buffer.from(v.$b, 'base64') : v.$ref ? db.doc(v.$ref)
  : Array.isArray(v) ? v.map(x => des(x, db)) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, des(x, db)]));
const load = () => existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : { clk: '0', p: {} };
const save = S => { writeFileSync(FILE + '.tmp', JSON.stringify(S)); renameSync(FILE + '.tmp', FILE); };
const nowNs = S => { const t = BigInt(Date.now()) * 1000000n, last = BigInt(S.clk); const n = t > last ? t : last + 1000n; S.clk = String(n); return n; };
const tsOf = n => new Timestamp(Number(n / 1000000000n), Number(n % 1000000000n));
const apps = {};
export function initializeApp(opt = {}, name = '[DEFAULT]') { const a = { name, options: opt }; apps[name] = a; return a; }
export const applicationDefault = () => ({ gia_lap: true });
export function getFirestore(app) { app = app || apps['[DEFAULT]']; return makeDb(app.options.projectId || 'demo'); }
function makeDb(project) {
  const db = {};
  const tx = f => { const S = load(); S.p[project] = S.p[project] || {}; const r = f(S, S.p[project]); save(S); return r; };
  const depth = p => p.split('/').length;
  const resolveVal = (old, v, t) => v === SV ? { $ts: [Number(t / 1000000000n), Number(t % 1000000000n)] } : v && v.__fv === 'inc' ? (+old || 0) + v.n : v && typeof v === 'object' && !Array.isArray(v) && !v.$ts && !v.$geo && !v.$b && !v.$ref ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolveVal(undefined, x, t)])) : v;
  const write = (M, path, data, t, merge = false) => { const o = M[path]; let d = merge && o ? { ...o.d } : {}; for (const [k, v] of Object.entries(ser(data))) { const raw = data[k];
      if (raw && raw.__fv === 'del') { delete d[k]; continue; } d[k] = raw === SV || (raw && raw.__fv === 'inc') ? resolveVal(o && o.d[k], raw, t) : resolveVal(undefined, v, t); }
    M[path] = { d, u: String(t), c: o ? o.c : String(t) }; };
  const snap = (M, path, rt) => { const x = M[path]; return { id: path.split('/').pop(), ref: ref(path), exists: !!x, data: () => x ? des(x.d, db) : undefined,
    updateTime: x ? tsOf(BigInt(x.u)) : undefined, createTime: x ? tsOf(BigInt(x.c)) : undefined, readTime: tsOf(rt) }; };
  const ref = path => ({ __ref: true, path, id: path.split('/').pop(), parent: { path: path.split('/').slice(0, -1).join('/') }, firestore: db,
    get: async () => tx((S, M) => snap(M, path, nowNs(S))),
    set: async (d, o) => tx((S, M) => write(M, path, d, nowNs(S), o && o.merge)),
    update: async d => tx((S, M) => { if (!M[path]) throw Object.assign(Error('NOT_FOUND ' + path), { code: 5 }); const nd = {}; for (const [k, v] of Object.entries(d)) nd[k] = v; write(M, path, nd, nowNs(S), true); }),
    delete: async () => tx((S, M) => { nowNs(S); delete M[path]; }),
    listCollections: async () => tx((S, M) => subCols(M, path)), collection: c => colRef(path + '/' + c) });
  const subCols = (M, parent) => [...new Set(Object.keys(M).filter(k => k.startsWith(parent + '/') && depth(k) >= depth(parent) + 2).map(k => k.split('/').slice(0, depth(parent) + 1).join('/')))].sort().map(colRef);
  const docsOf = (M, col) => Object.keys(M).filter(k => k.startsWith(col + '/') && depth(k) === depth(col) + 1).sort();
  const kindOf = v => v instanceof Timestamp ? 'ts' : typeof v;
  const q = (pick, f, v) => ({ get: async () => tx((S, M) => { const rt = nowNs(S); return { docs: pick(M).filter(k => { const x = des(M[k].d[f], db); return x !== undefined && x !== null && kindOf(x) === kindOf(v) && (x instanceof Timestamp ? x.toMillis() > v.toMillis() : x > v); }).map(k => snap(M, k, rt)) }; }) });
  const colRef = path => ({ path, id: path.split('/').pop(), doc: id => ref(path + '/' + id),
    listDocuments: async () => tx((S, M) => [...new Set(Object.keys(M).filter(k => k.startsWith(path + '/') && depth(k) > depth(path)).map(k => k.split('/').slice(0, depth(path) + 1).join('/')))].sort().map(ref)),
    where: (f, op, v) => { if (op !== '>') throw Error('giả lập chỉ hỗ trợ >'); return q(M => docsOf(M, path), f, v); },
    get: async () => tx((S, M) => { const rt = nowNs(S); return { docs: docsOf(M, path).map(k => snap(M, k, rt)) }; }),
    count: () => ({ get: async () => tx((S, M) => ({ data: () => ({ count: docsOf(M, path).length }) })) }) });
  db.doc = ref; db.collection = colRef;
  db.getAll = async (...rs) => tx((S, M) => { const rt = nowNs(S); return rs.map(r => snap(M, r.path, rt)); });
  db.listCollections = async () => tx((S, M) => [...new Set(Object.keys(M).map(k => k.split('/')[0]))].sort().map(colRef));
  db.collectionGroup = name => ({ where: (f, op, v) => q(M => Object.keys(M).filter(k => depth(k) >= 4 && k.split('/').slice(-2)[0] === name), f, v) });
  db.batch = () => { const ops = []; return { set: (r, d, o) => ops.push(['s', r.path, d, o]), update: (r, d) => ops.push(['u', r.path, d]), delete: r => ops.push(['x', r.path]),
    commit: async () => tx((S, M) => { const t = nowNs(S); for (const [k, p, d, o] of ops) { if (k === 'x') delete M[p]; else write(M, p, d, t, k === 'u' || (o && o.merge)); } }) }; };
  db.recursiveDelete = async c => tx((S, M) => { for (const k of Object.keys(M)) if (k === c.path || k.startsWith(c.path + '/')) delete M[k]; });
  db.terminate = async () => {};
  return db;
}
