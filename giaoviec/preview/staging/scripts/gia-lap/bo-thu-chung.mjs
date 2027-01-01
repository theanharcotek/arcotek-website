// Tiện ích chung cho bộ thử sao lưu GĐ 2.3.4.1 (chạy trên Firestore giả lập trong bộ nhớ – PASS MÔ PHỎNG).
import { makeDb, Timestamp as TS, GeoPoint as GP, FieldValue as FV, FieldPath } from './firestore-bo-nho.mjs';
import { enc, tomKey, restoreChain, loadSet, restoreRun, incrRun, backupRun, cycleStart, cycleStep, memStore } from '../sao-luu-lib.mjs';
export { TS, GP, FV, FieldPath };
export const T0 = 1767000000000, P = 'demo-arcotek-thu', DAY = 864e5;
/** db.set = lệnh ghi máy khách (luôn có _u giờ máy chủ – Rules bắt buộc); db.setRaw = ghi KHÔNG dấu (quản trị / dữ liệu cũ); db.xoa = xóa hợp lệ + nhật ký xóa cùng lô;
 *  db.lo() = lô ghi máy khách (set / update tự gắn _u như app.js). */
export function fakeDb(name = 'db') {
  const db = makeDb({ name, t0Ms: T0 }); const M = db.M(); db.M = M;
  const st = d => ({ ...d, _u: FV.serverTimestamp() });
  db.set = (path, data) => db.raw.set(path, st(data)); db.setRaw = (path, data) => db.raw.set(path, data); db.del = path => db.raw.del(path);
  db.get = path => M.get(path) ? M.get(path).d : undefined;
  db.lo = () => { const b = db.batch(); const o = { set: (p, d, opt) => { b.set(db.doc(p), st(d), opt); return o; }, update: (p, d) => { b.update(db.doc(p), st(d)); return o; },
    xoa: (p, by = 'u1') => { const k = '_xoa/' + tomKey(p), x = M.get(k); b.delete(db.doc(p)); b.set(db.doc(k), st({ path: p, col: p.split('/')[0], by, deletedAt: FV.serverTimestamp(), ver: (x ? x.d.ver : 0) + 1 })); return o; },
    commit: () => b.commit() }; return o; };
  db.xoa = (p, by) => db.lo().xoa(p, by).commit();
  db.batRaw = () => db.raw.set('system/theo_doi', { batBuoc: true, tuLuc: FV.serverTimestamp(), _u: FV.serverTimestamp() });
  return db;
}
export const T = db => ({ Timestamp: TS, GeoPoint: GP, FieldPath, FieldValue: FV, ref: p => db.doc(p) });
export const snap = db => { const m = new Map(); for (const [p, x] of db.M) m.set(p, enc(x.d)); return m; };
export const diffMaps = (a, b) => { const out = []; for (const k of new Set([...a.keys(), ...b.keys()])) { const x = JSON.stringify(a.get(k)), y = JSON.stringify(b.get(k)); if (x !== y) out.push(k + (a.has(k) ? b.has(k) ? ' khác' : ' THIẾU' : ' THỪA')); } return out; };
/** Kho bản sao lưu trong bộ nhớ – mỗi bản { id, M, files }; giống thư mục sao-luu/<id>/ của script. */
export function repo(db, { key = '', lib = null } = {}) {
  const S = [], now = () => db.now().toMillis(), base = { project: P, Timestamp: TS, FieldPath, now };
  const r = { S, key, list: () => S.filter(x => x.M && x.M.complete).map(x => ({ id: x.id, M: x.M })),
    async incr(o = {}) { const x = await incrRun(db, { ...base, prevList: r.list(), key, ...o }); S.push(x); db.advance(5); return x; },
    async full(o = {}) { const x = await backupRun(db, { ...base, kind: 'full', prevList: r.list(), key, ...o }); S.push({ id: x.id, M: x.M, files: x.files }); db.advance(5); return x; },
    /** Chu kỳ nhiều lần chạy: giua(lanChay) gọi giữa các lần (giả lập công việc trong ngày / gia tăng chuỗi cũ). */
    async cycle({ perPart = 10, batch = 10, budget = Infinity, giua = null, maxSteps = 500, ngat = null } = {}) {
      const store = memStore(); const plan = await cycleStart(db, { project: P, store, perPart, batch, now }); let x, n = 0;
      for (;;) { n++; try { x = await cycleStep(db, { store, key, budget, Timestamp: TS, FieldPath, now, ngatSauLo: ngat ? ngat(n) : Infinity }); } catch (e) { if (!/gian-doan-gia-lap/.test(e.message)) throw e; x = { trangThai: 'gian-doan' }; }
        if (x.trangThai === 'xong' || x.trangThai === 'loi-xac-minh' || n >= maxSteps) break; if (giua) await giua(n, x); }
      const item = { id: plan.cycleId, M: x.M || null, files: store.files(), store, lanChay: n, trangThai: x.trangThai, loi: x.loi }; S.push(item); db.advance(5); return item; },
    sets(den, o) { const ids = restoreChain(r.list(), den, o); return ids.map(id => { const x = S.find(y => y.id === id); return loadSet(x.M, x.files, key); }); },
    async restoreA(den, o = {}) { const dst = fakeDb('dich'); const rr = await restoreRun(dst, { sets: r.sets(den), mode: 'A', write: true, T: T(dst), ...o }); return { dst, r: rr }; } };
  return r;
}
/** GĐ 2.3.5.2: sao lưu ĐẦY ĐỦ như lịch thật (kiểm kê cây trước → chu kỳ có cauTruc → kiểm kê cây sau mốc) rồi khôi phục vào CSDL trống với phạm vi ĐÃ XÁC MINH (gồm cha ảo).
 *  Trả { dst, r, M, ct }. Không dùng chapNhanChuaXacMinh. */
export async function saoLuuVaKhoiPhuc(src, { key = 'khoa-thu-day-du', dst = null, T2 = null } = {}) { const L = await import('../sao-luu-lib.mjs'), now = () => src.now().toMillis();
  const kk = async () => { const s = L.memStore(); let r; do r = await L.quetCauTruc(src, { store: s, FieldPath, now }); while (r.trangThai !== 'xong'); return r.chungNhan || r; };
  const ct0 = await kk(), store = memStore(); await cycleStart(src, { project: P, store, perPart: 60, batch: 50, now, cauTruc: ct0 }); let x; do x = await cycleStep(src, { store, key, Timestamp: TS, FieldPath, now }); while (x.trangThai === 'tam-dung');
  if (x.trangThai !== 'xong') throw Error('chu kỳ ' + x.trangThai); src.advance(1000); const ctSau = await kk(), set = loadSet(x.M, store.files(), key), d = dst || fakeDb('dich');
  const r = await restoreRun(d, { sets: [set], mode: 'A', write: true, T: T2 || { ...T(d), projectId: d.name }, phamVi: L.xacMinhPhamVi([x.M], ctSau), kiemKe: ctSau }); return { dst: d, r, M: x.M, set, ct: ctSau }; }
