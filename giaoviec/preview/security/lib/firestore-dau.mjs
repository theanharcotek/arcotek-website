// GĐ 2.3.4.1 – Firestore SDK của BỘ KIỂM THỬ có DẤU THAY ĐỔI MÁY CHỦ, giống hệt cách mã web ghi (app.js bọc setDoc / updateDoc / writeBatch / runTransaction):
// mọi lệnh tạo / sửa tự thêm _u = serverTimestamp(). Rules bản chính / bảo trì / chốt sổ BẮT BUỘC _u == request.time.
// Thay đổi DUY NHẤT ở các tệp kiểm thử cũ là dòng import (từ 'firebase/firestore' sang tệp này) – KHÔNG đổi ca, dữ liệu hay kỳ vọng.
// Phép thử "ghi KHÔNG có dấu bị chặn" dùng thẳng 'firebase/firestore' (rules.theodoi.test.mjs).
export * from 'firebase/firestore';
import * as F from 'firebase/firestore';
const ts = () => F.serverTimestamp();
export const dau = d => (d && typeof d === 'object' && !Array.isArray(d)) ? { ...d, _u: ts() } : d;
const isPath = a => typeof a === 'string' || a instanceof F.FieldPath;
export const setDoc = (r, d, o) => o === undefined ? F.setDoc(r, dau(d)) : F.setDoc(r, dau(d), o);
export const updateDoc = (r, a, ...x) => isPath(a) ? F.updateDoc(r, a, ...x, '_u', ts()) : F.updateDoc(r, dau(a));
export const addDoc = (c, d) => F.addDoc(c, dau(d));
const wrap = w => { const o = {
  set: (r, d, op) => { op === undefined ? w.set(r, dau(d)) : w.set(r, dau(d), op); return o; },
  update: (r, a, ...x) => { isPath(a) ? w.update(r, a, ...x, '_u', ts()) : w.update(r, dau(a)); return o; },
  delete: r => { w.delete(r); return o; } }; return o; };
export const writeBatch = db => { const w = F.writeBatch(db), o = wrap(w); o.commit = () => w.commit(); return o; };
export const runTransaction = (db, fn, opt) => F.runTransaction(db, tx => { const o = wrap(tx); o.get = r => tx.get(r); return fn(o); }, opt);
