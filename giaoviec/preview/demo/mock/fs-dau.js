// GĐ 2.3.4.1 – Firestore mô phỏng CÓ DẤU THAY ĐỔI MÁY CHỦ cho bộ thử bản xem trước, giống hệt cách app.js ghi (bọc setDoc / updateDoc / writeBatch / runTransaction).
// Bộ thử chỉ đổi dòng import (./mock/fs.js → ./mock/fs-dau.js); Rules mô phỏng bắt buộc _u như Rules thật.
export * from './fs.js';
import * as F from './fs.js';
export const dau = d => (d && typeof d === 'object' && !Array.isArray(d)) ? { ...d, _u: F.serverTimestamp() } : d;
export const setDoc = (r, d, o) => F.setDoc(r, dau(d), o);
export const updateDoc = (r, d) => F.updateDoc(r, dau(d));
const wrap = w => { const o = { set: (r, d, op) => { w.set(r, dau(d), op); return o; }, update: (r, d) => { w.update(r, dau(d)); return o; }, delete: r => { w.delete(r); return o; } }; return o; };
export const writeBatch = db => { const w = F.writeBatch(db), o = wrap(w); o.commit = () => w.commit(); return o; };
export const runTransaction = (db, fn) => F.runTransaction(db, tx => { const o = wrap(tx); o.get = r => tx.get(r); return fn(o); });
