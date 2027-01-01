// firebase-admin GIẢ LẬP (chỉ để chạy THẬT các lệnh sao-luu.mjs / xoa-quan-tri.mjs / khoi-phuc.mjs / don-dep-sao-luu.mjs / kich-ban-200.mjs khi KHÔNG có Emulator).
// GĐ 2.3.4.1: dùng chung lõi gia-lap/firestore-bo-nho.mjs (truy vấn con trỏ, collectionGroup, orderBy documentId, startAfter, limit, count).
// Trạng thái lưu trong tệp JSON (GIA_LAP_TEP) để nhiều tiến trình dùng chung; đồng hồ máy chủ THẬT, đơn điệu.
// KHÔNG mô phỏng Rules (Admin bỏ qua Rules như thật). Kết quả chạy bằng mô-đun này = PASS MÔ PHỎNG, KHÔNG phải PASS EMULATOR.
import { readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { makeDb, Timestamp, GeoPoint, FieldValue, FieldPath } from './firestore-bo-nho.mjs';
export { Timestamp, GeoPoint, FieldValue, FieldPath };
const FILE = process.env.GIA_LAP_TEP || './gia-lap-firestore.json';
const readAll = () => existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : { clk: '0', p: {} };
const apps = {};
const thatApp = process.env.GIA_LAP_CHI_FIRESTORE ? await import('firebase-admin/app') : null;   // app THẬT (Auth Emulator thật) + Firestore giả lập
export function initializeApp(opt = {}, name = '[DEFAULT]') { const a = { name, options: opt }; apps[name] = a; return a; }
export const applicationDefault = () => ({ gia_lap: true });
export function getFirestore(app) {
  app = app || apps['[DEFAULT]'] || (thatApp && thatApp.getApps().length ? thatApp.getApp() : undefined); const project = (app && app.options.projectId) || process.env.GCLOUD_PROJECT || 'demo';
  const persist = { load: () => { const S = readAll(); return { clk: S.clk, p: S.p[project] || {} }; },
    save: st => { const S = readAll(); S.clk = BigInt(st.clk) > BigInt(S.clk) ? st.clk : S.clk; S.p[project] = st.p; writeFileSync(FILE + '.tmp', JSON.stringify(S)); renameSync(FILE + '.tmp', FILE); } };
  return makeDb({ clock: 'real', persist, name: project });
}
