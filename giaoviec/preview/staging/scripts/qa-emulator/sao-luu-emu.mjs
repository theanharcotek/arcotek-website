// GĐ 2.3.5.2 – SAO LƯU + KHÔI PHỤC TRÊN FIRESTORE EMULATOR BẰNG ĐÚNG CƠ CHẾ CỦA ỨNG DỤNG (sao-luu-lib: kiểm kê cây → chu kỳ có cauTruc → kiểm kê sau mốc → restoreRun phạm vi ĐÃ XÁC MINH).
// Dùng cho security/rules.taichinh.test.mjs (TCH-R, TCH-DC-R). KHÔNG dùng danh sách collection cố định: kiểm kê cây duyệt listCollections / listDocuments nhiều cấp, gồm cha ảo.
// Chỉ chạy khi FIRESTORE_EMULATOR_HOST trỏ 127.0.0.1 / localhost và project bắt đầu bằng demo-.
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp, GeoPoint, FieldPath, FieldValue } from 'firebase-admin/firestore';
import * as L from '../sao-luu-lib.mjs';
const kiemMoiTruong = p => { if (!/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '')) throw Error('Chỉ chạy trên Emulator cục bộ (FIRESTORE_EMULATOR_HOST)'); if (!/^demo-/.test(p)) throw Error('Chỉ project demo-*: ' + p); };
const apps = new Map(); export function adminDb(p) { kiemMoiTruong(p); if (!apps.has(p)) apps.set(p, getFirestore(initializeApp({ projectId: p }, 'sl-' + p))); return apps.get(p); }
/** Đích có thật sự trống? (listCollections gốc – kể cả collection chỉ có cha ảo) */
export async function dichTrong(p) { return (await adminDb(p).listCollections()).length === 0; }
async function kiemKe(db) { const s = L.memStore(); let r; do r = await L.quetCauTruc(db, { store: s, FieldPath, now: Date.now }); while (r.trangThai !== 'xong'); return r.chungNhan || r; }
/** Sao lưu project nguon, khôi phục vào project dich (phải TRỐNG). boDuongDan: danh sách đường dẫn cố tình loại khỏi bản sao (đối chứng âm). */
export async function saoLuuKhoiPhucEmu({ nguon, dich, key = 'khoa-thu-emu-2352', boDuongDan = [] }) { const src = adminDb(nguon), dst = adminDb(dich);
  if (!(await dichTrong(dich))) throw Object.assign(Error('ĐÍCH KHÔNG TRỐNG: ' + dich), { code: 'DICH_KHONG_TRONG' });
  const ct0 = await kiemKe(src), store = L.memStore(); await L.cycleStart(src, { project: nguon, store, perPart: 200, batch: 100, now: Date.now, cauTruc: ct0 });
  let x; do x = await L.cycleStep(src, { store, key, Timestamp, FieldPath, now: Date.now }); while (x.trangThai === 'tam-dung'); if (x.trangThai !== 'xong') throw Error('chu kỳ sao lưu ' + x.trangThai + ' ' + (x.loi || ''));
  const ctSau = await kiemKe(src), set = L.loadSet(x.M, store.files(), key); if (boDuongDan.length) set.docs = set.docs.filter(d => !boDuongDan.includes(d.p));
  const r = await L.restoreRun(dst, { sets: [set], mode: 'A', write: true, T: { Timestamp, GeoPoint, FieldPath, FieldValue, ref: p => dst.doc(p), projectId: dich },
    phamVi: boDuongDan.length ? { trangThai: 'UNVERIFIED', lyDo: 'đối chứng âm – cố tình thiếu ' + boDuongDan.join(',') } : L.xacMinhPhamVi([x.M], ctSau), kiemKe: boDuongDan.length ? undefined : ctSau, chapNhanChuaXacMinh: !!boDuongDan.length });
  return { exit: r.exit, daGhi: r.daGhi, soTaiLieuBanSao: set.docs.length, M: { id: x.M.id, complete: x.M.complete } }; }
export async function dong() { for (const db of apps.values()) await db.terminate(); apps.clear(); }
/** GĐ 2.3.5.3 – đọc TOÀN BỘ project (mọi cấp, kể cả dưới cha ảo) thành Map(đường dẫn → dữ liệu) để đối chiếu hai chiều sau khôi phục. */
export async function docMap(p) { const db = adminDb(p), M = new Map(), q = [...await db.listCollections()];
  while (q.length) { const c = q.shift(); for (const ref of await c.listDocuments()) { const s = await ref.get(); if (s.exists) M.set(ref.path, s.data()); for (const cc of await ref.listCollections()) q.push(cc); } }
  return M; }
