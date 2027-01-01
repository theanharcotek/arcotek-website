// MIX-01..15 – CHUYỂN ĐỔI DỮ LIỆU HỖN HỢP CŨ + MỚI (P0 GĐ 2.3.5.2). Firestore GIẢ LẬP trong bộ nhớ (lô nguyên tử, tiền điều kiện lastUpdateTime, ALREADY_EXISTS như thật) → PASS MÔ PHỎNG.
// CÙNG TỆP chạy trên Firestore EMULATOR THẬT: đặt FIRESTORE_EMULATOR_HOST=127.0.0.1:<cổng> và thêm --emulator (mỗi ca một project demo-mix-<n>, Admin SDK, tiền điều kiện thật)
//   → nhãn "PASS EMULATOR". Mỗi ca có KIỂM KÊ TRƯỚC / SAU độc lập (đọc toàn bộ CSDL, đếm hồ sơ theo khóa).
//   node tai-chinh/mix-tests.mjs [--emulator] [--json tệp]
import { writeFileSync } from 'node:fs';
import { fakeDb, FV, saoLuuVaKhoiPhuc } from '../gia-lap/bo-thu-chung.mjs';
import * as T from './tach-tai-chinh.mjs';
const EMU = process.argv.includes('--emulator'); let AD = null;
if (EMU) { if (!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '')) { console.error('--emulator cần FIRESTORE_EMULATOR_HOST=127.0.0.1:<cổng> (chỉ Emulator cục bộ)'); process.exit(2); }
  const A = await import('firebase-admin/app'), F = await import('firebase-admin/firestore'); AD = { A, F }; }
const GIA_ADMIN = EMU && /gia-lap/.test(import.meta.resolve('firebase-admin/firestore')), NHAN = EMU && !GIA_ADMIN ? 'PASS EMULATOR' : GIA_ADMIN ? 'PASS MÔ PHỎNG (giả Admin)' : 'PASS MÔ PHỎNG', FVX = EMU ? AD.F.FieldValue : FV;
/** Bộ chuyển Admin SDK (Emulator) → cùng giao diện bộ thử: setRaw, hooks.beforeCommit (chen ghi ngay trước commit), kiểm kê đệ quy (gồm cha ảo). */
function emuDb(name) { const db = AD.F.getFirestore(AD.A.initializeApp({ projectId: name }, name)); const hooks = { beforeCommit: null }, goc = db.batch.bind(db);
  db.batch = () => { const b = goc(), c = b.commit.bind(b); b.commit = async () => { if (hooks.beforeCommit) await hooks.beforeCommit(); return c(); }; return b; };
  db.hooks = hooks; db.setRaw = (p, d) => db.doc(p).set(d); db.laEmu = true; return db; }
async function duyetEmu(db) { const m = new Map(), di = async (ref) => { for (const c of await ref.listCollections()) for (const d of await c.listDocuments()) { const s = await d.get(); if (s.exists) m.set(d.path, s.data()); await di(d); } };
  for (const c of await db.listCollections()) for (const d of await c.listDocuments()) { const s = await d.get(); if (s.exists) m.set(d.path, s.data()); await di(d); } return m; }
const F0 = '01. Hợp đồng và báo giá', F10 = '10. Hồ sơ thanh toán', FT = '04. Hồ sơ thiết kế PCCC';
const hs = (id, o = {}) => ({ id, name: id + '.pdf', folder: F0, size: 1000, mime: 'application/pdf', by: 'u-kt', at: 1700000000000, ver: 1, url: 'https://drive.google.com/file/d/' + id + '/view', sha256: 'a'.repeat(64), quyen: 'fin.docs.view', lienKet: ['tasks/viec-1'], nguonGoc: { ban: '2.3.4' }, updatedAt: 1700000000500, projectId: 'test1', loai: 'hop-dong', ...o });
const kiemKe = async db => { const m = db.laEmu ? await duyetEmu(db) : new Map([...db.M].map(([p, x]) => [p, structuredClone(x.d)])); const hoSo = {}; for (const [p, d] of m) if (Array.isArray(d.docs)) hoSo[p] = d.docs.map(T.khoaHoSo).sort(); return { soTaiLieu: m.size, hoSo, m }; };
async function chay(db, o = {}) { const nk = o.nhatKy || T.nhatKyBoNho(), q = await T.quetDb(db), K = T.keHoach(q.docs, new Map()); let kq, loi = null;
  try { kq = await T.apDungDb(db, K, { duAn: 'demo-mix', FieldValue: FVX, nhatKy: nk, giaiQuyet: o.giaiQuyet || {}, dungSau: o.dungSau ?? null }); } catch (e) { loi = e; kq = e.ketQua; }
  const nhat = nk.doc(), sau = await T.docLai(db, nhat), ds = T.doiSoatDocLap({ nhat, sau, giaiQuyet: o.giaiQuyet || {} });
  const ma = loi ? 11 : kq.xungDot.length ? 10 : ds.loi.length ? 11 : ds.conRoRi ? 9 : 0; return { kq, ds, nk, nhat, loi, ma }; }
const R = []; let truoc, sau;
const CA = async (id, ten, f) => { try { const r = await f(); R.push({ id, ten, dat: !!r.dat, chiTiet: r.chiTiet || '', truoc: r.truoc, sau: r.sau }); } catch (e) { R.push({ id, ten, dat: false, chiTiet: 'LỖI ' + e.stack.split('\n').slice(0, 2).join(' ') }); } };
const moi = n => EMU ? emuDb('demo-mix-' + n + '-' + process.pid) : fakeDb('demo-mix-' + n);
const tom = k => ({ soTaiLieu: k.soTaiLieu, hoSo: Object.fromEntries(Object.entries(k.hoSo).map(([p, v]) => [p, v.length])) });
// MIX-00: tái hiện ĐÚNG ca QA (mixed.mjs) với cùng cách gọi keHoach(before) → apDungDb → doiSoat(before, after, plan)
await CA('MIX-00', 'Tái hiện ca QA: projects/test1.docs có "legacy", project_findocs/test1.docs có "existing" (gọi đúng API như mixed.mjs)', async () => {
  const db = moi(0), file = id => ({ id, folder: F0, name: id + '.pdf' }); await db.doc('projects/test1').create({ docs: [file('legacy')] }); await db.doc('project_findocs/test1').create({ docs: [file('existing')] });
  truoc = (await kiemKe(db)); const before = (await T.quetDb(db)).docs, plan = T.keHoach(before); await T.apDungDb(db, plan, { duAn: 'demo-mixed', FieldValue: FVX });
  const after = (await T.quetDb(db)).docs; after.set('project_findocs/test1', (await db.doc('project_findocs/test1').get()).data()); const ids = after.get('project_findocs/test1').docs.map(x => x.id), ds = T.doiSoat(before, after, plan); sau = (await kiemKe(db));
  return { dat: ids.includes('existing') && ids.includes('legacy') && ids.length === 2 && ds.sach, chiTiet: `ids ${JSON.stringify(ids)}, đối soát ${JSON.stringify({ loi: ds.loi.length, sach: ds.sach })}`, truoc: tom(truoc), sau: tom(sau) }; });
await CA('MIX-01', 'Nguồn 1 tệp, đích 1 tệp KHÁC ID → giữ cả hai', async () => { const db = moi(1); await db.setRaw('projects/test1', { name: 'CT', docs: [hs('A')] }); await db.setRaw('project_findocs/test1', { docs: [hs('B')] });
  truoc = (await kiemKe(db)); const r = await chay(db); sau = (await kiemKe(db)); const ids = sau.hoSo['project_findocs/test1'];
  return { dat: r.ma === 0 && ids.join() === 'id:A,id:B' && !(sau.hoSo['projects/test1'] || []).length, chiTiet: `mã ${r.ma}, ${ids}`, truoc: tom(truoc), sau: tom(sau) }; });
await CA('MIX-02', 'Cùng File ID, cùng nội dung → 1 bản ghi, không trùng', async () => { const db = moi(2); await db.setRaw('projects/test1', { name: 'CT', docs: [hs('A')] }); await db.setRaw('project_findocs/test1', { docs: [hs('A')] });
  truoc = (await kiemKe(db)); const r = await chay(db); sau = (await kiemKe(db)); return { dat: r.ma === 0 && sau.hoSo['project_findocs/test1'].length === 1, chiTiet: `mã ${r.ma}, ${sau.hoSo['project_findocs/test1']}`, truoc: tom(truoc), sau: tom(sau) }; });
await CA('MIX-03', 'Cùng File ID, khác metadata → XUNG ĐỘT: dừng (mã 10), KHÔNG ghi gì, không mở lại; có quyết định 2 người (đề xuất ≠ duyệt) → giữ bản đích, bản nguồn lưu trong _xungDot', async () => {
  const db = moi(3); await db.setRaw('projects/test1', { name: 'CT', docs: [hs('A', { size: 2000, ver: 2 })] }); await db.setRaw('project_findocs/test1', { docs: [hs('A')] }); truoc = (await kiemKe(db));
  const r1 = await chay(db), giua = (await kiemKe(db)), khongDoi = T.bang([...truoc.m], [...giua.m].map(([p, d]) => [p, d]));
  const gq = { 'project_findocs/test1#docs[id:A]': { chon: 'dich', boi: 'u-kt', duyet: 'u-bgd', lyDo: 'Bản ở vùng riêng là bản đã đối chiếu' } }, r2 = await chay(db, { giaiQuyet: gq, nhatKy: r1.nk }); sau = (await kiemKe(db));
  const d = sau.m.get('project_findocs/test1'); return { dat: r1.ma === 10 && khongDoi && !r1.ds.sach && r2.ma === 0 && d.docs.length === 1 && d.docs[0].size === 1000 && d._xungDot[0].banBiBo.size === 2000 && d._xungDot[0].duyet === 'u-bgd',
    chiTiet: `lần 1 mã ${r1.ma} (xung đột ${r1.kq.xungDot.length}, CSDL không đổi: ${khongDoi}); lần 2 mã ${r2.ma}, bản bị bỏ lưu trong _xungDot`, truoc: tom(truoc), sau: tom(sau) }; });
await CA('MIX-04', 'Cùng tên tệp, khác File ID → giữ cả hai (tên không phải căn cứ trùng)', async () => { const db = moi(4); await db.setRaw('projects/test1', { name: 'CT', docs: [hs('A', { name: 'HD.pdf' })] }); await db.setRaw('project_findocs/test1', { docs: [hs('B', { name: 'HD.pdf' })] });
  truoc = (await kiemKe(db)); const r = await chay(db); sau = (await kiemKe(db)); return { dat: r.ma === 0 && sau.hoSo['project_findocs/test1'].length === 2, chiTiet: `mã ${r.ma}, ${sau.hoSo['project_findocs/test1']}`, truoc: tom(truoc), sau: tom(sau) }; });
await CA('MIX-04b', 'Hồ sơ KHÔNG có File ID: khóa băm nhiều trường (không chỉ tên) – cùng tên khác dung lượng → giữ cả hai', async () => { const db = moi(41), x = { name: 'HD.pdf', folder: F0, size: 10, at: 1 };
  await db.setRaw('projects/test1', { name: 'CT', docs: [x] }); await db.setRaw('project_findocs/test1', { docs: [{ ...x, size: 11 }] }); truoc = (await kiemKe(db)); const r = await chay(db); sau = (await kiemKe(db));
  return { dat: r.ma === 0 && sau.hoSo['project_findocs/test1'].length === 2, chiTiet: `mã ${r.ma}`, truoc: tom(truoc), sau: tom(sau) }; });
await CA('MIX-05', 'Nguồn 100 tệp + đích 100 tệp (10 trùng ID giống hệt) → 190, không trùng, không mất', async () => { const db = moi(5);
  await db.setRaw('projects/test1', { name: 'CT', docs: [...Array.from({ length: 100 }, (_, i) => hs('S' + i, { folder: i % 2 ? F0 : F10 })), hs('T1', { folder: FT })] });
  await db.setRaw('project_findocs/test1', { docs: Array.from({ length: 100 }, (_, i) => i < 10 ? hs('S' + i, { folder: i % 2 ? F0 : F10 }) : hs('D' + i)) }); truoc = (await kiemKe(db)); const r = await chay(db); sau = (await kiemKe(db));
  return { dat: r.ma === 0 && sau.hoSo['project_findocs/test1'].length === 190 && new Set(sau.hoSo['project_findocs/test1']).size === 190 && sau.hoSo['projects/test1'].join() === 'id:T1', chiTiet: `mã ${r.ma}, sau ${sau.hoSo['project_findocs/test1'].length}, hồ sơ thường còn ${sau.hoSo['projects/test1']}`, truoc: tom(truoc), sau: tom(sau) }; });
await CA('MIX-06', 'Nhiều công trình (12) cùng chuyển đổi, mỗi công trình có đích riêng khác nhau + giá trị HĐ cũ', async () => { const db = moi(6);
  for (let i = 0; i < 12; i++) { await db.setRaw('projects/p' + i, { name: 'CT' + i, contract: 1e8 + i, docs: [hs('L' + i), hs('N' + i, { folder: FT })] }); if (i % 2) await db.setRaw('project_findocs/p' + i, { docs: [hs('E' + i)] }); if (i % 3 === 0) await db.setRaw('project_fin/p' + i, { contracts: [{ total: 5 }] }); }
  truoc = (await kiemKe(db)); const r = await chay(db); sau = (await kiemKe(db)); const ok = Array.from({ length: 12 }, (_, i) => sau.hoSo['project_findocs/p' + i].length === (i % 2 ? 2 : 1) && sau.m.get('project_fin/p' + i).legacy.contract === 1e8 + i && (i % 3 ? true : sau.m.get('project_fin/p' + i).contracts[0].total === 5)).every(Boolean);
  return { dat: r.ma === 0 && ok, chiTiet: `mã ${r.ma}, ${r.kq.xong.length} đơn vị`, truoc: tom(truoc), sau: tom(sau) }; });
await CA('MIX-07', 'Người dùng THÊM hồ sơ vào đích và vào nguồn đúng lúc chuyển đổi (giữa đọc và ghi) → tiền điều kiện chặn, đọc lại, giữ đủ 4 hồ sơ', async () => { const db = moi(7);
  await db.setRaw('projects/test1', { name: 'CT', docs: [hs('A')] }); await db.setRaw('project_findocs/test1', { docs: [hs('B')] }); truoc = (await kiemKe(db)); let lan = 0;
  db.hooks.beforeCommit = async () => { if (lan++ === 0) { db.hooks.beforeCommit = null; await db.doc('project_findocs/test1').update({ docs: [hs('B'), hs('C-moi')] }); await db.doc('projects/test1').update({ docs: [hs('A'), hs('A2-moi')] }); } };
  const r = await chay(db); sau = (await kiemKe(db)); return { dat: r.ma === 0 && r.kq.thuLai >= 1 && sau.hoSo['project_findocs/test1'].join() === 'id:A,id:A2-moi,id:B,id:C-moi', chiTiet: `mã ${r.ma}, thử lại ${r.kq.thuLai}, ${sau.hoSo['project_findocs/test1']}`, truoc: tom(truoc), sau: tom(sau) }; });
await CA('MIX-08', 'Mất mạng giữa chuyển đổi (lô thứ 3 UNAVAILABLE) → dừng; chạy lại cùng nhật ký → hoàn tất, không trùng, đối soát đạt', async () => { const db = moi(8);
  for (let i = 0; i < 6; i++) { await db.setRaw('projects/p' + i, { name: 'CT', docs: [hs('L' + i)] }); await db.setRaw('project_findocs/p' + i, { docs: [hs('E' + i)] }); } truoc = (await kiemKe(db)); let n = 0;
  db.hooks.beforeCommit = async () => { if (++n === 3) { db.hooks.beforeCommit = null; throw Object.assign(Error('14 UNAVAILABLE: mất kết nối'), { code: 14 }); } };
  const r1 = await chay(db), r2 = await chay(db, { nhatKy: r1.nk }); sau = (await kiemKe(db)); const du = Array.from({ length: 6 }, (_, i) => sau.hoSo['project_findocs/p' + i].join() === `id:E${i},id:L${i}`).every(Boolean);
  return { dat: r1.ma !== 0 && r1.kq.xong.length >= 1 && r1.kq.xong.length < 6 && r2.ma === 0 && r2.kq.xong.length === 6 - r1.kq.xong.length && du, chiTiet: `lần 1 mã ${r1.ma} (xong ${r1.kq.xong.length}), lần 2 mã ${r2.ma}, xong thêm ${r2.kq.xong.length}, bỏ qua ${r2.kq.boQua.length}`, truoc: tom(truoc), sau: tom(sau) }; });
await CA('MIX-09', 'Dừng chương trình sau 1 lô ghi → tiến trình MỚI chạy tiếp (nhật ký giữ trạng thái trước) → đối soát đạt', async () => { const db = moi(9);
  for (let i = 0; i < 4; i++) { await db.setRaw('projects/p' + i, { name: 'CT', contract: i + 1, docs: [hs('L' + i)] }); await db.setRaw('project_findocs/p' + i, { docs: [hs('E' + i)] }); } truoc = (await kiemKe(db));
  const nk = T.nhatKyBoNho(), r1 = await chay(db, { dungSau: 1, nhatKy: nk }), r2 = await chay(db, { nhatKy: nk }); sau = (await kiemKe(db));
  return { dat: r1.loi && r1.kq.xong.length === 1 && r2.ma === 0 && r2.ds.thongKe.donVi === 4, chiTiet: `lần 1 dừng sau ${r1.kq.xong.length}; lần 2 mã ${r2.ma}, đối soát ${r2.ds.thongKe.donVi} đơn vị`, truoc: tom(truoc), sau: tom(sau) }; });
await CA('MIX-10', 'Chạy lại sau khi đã thành công → 0 lệnh ghi, kết quả giống hệt, đối soát vẫn đạt', async () => { const db = moi(10); await db.setRaw('projects/test1', { name: 'CT', contract: 5, docs: [hs('A')] }); await db.setRaw('project_findocs/test1', { docs: [hs('B')] });
  const r1 = await chay(db); truoc = (await kiemKe(db)); const r2 = await chay(db, { nhatKy: r1.nk }); sau = (await kiemKe(db));
  return { dat: r1.ma === 0 && r2.ma === 0 && r2.kq.ghi === 0 && T.bang([...truoc.m], [...sau.m]), chiTiet: `lần 2 ghi ${r2.kq.ghi}, bỏ qua ${r2.kq.boQua.length}`, truoc: tom(truoc), sau: tom(sau) }; });
await CA('MIX-11', 'Đích bị THIẾU một hồ sơ sau chuyển đổi (cố tình xóa) → đối soát FAIL, chỉ rõ đường dẫn, mã ≠ 0', async () => { const db = moi(11); await db.setRaw('projects/test1', { name: 'CT', docs: [hs('A')] }); await db.setRaw('project_findocs/test1', { docs: [hs('B'), hs('C')] });
  const r1 = await chay(db); const d = (await db.doc('project_findocs/test1').get()).data(); await db.doc('project_findocs/test1').update({ docs: d.docs.filter(x => x.id !== 'C') });
  truoc = (await kiemKe(db)); const nhat = r1.nk.doc(), ds = T.doiSoatDocLap({ nhat, sau: await T.docLai(db, nhat) }); sau = (await kiemKe(db));
  return { dat: r1.ma === 0 && !ds.sach && ds.loi.some(l => l.loai === 'mat-lien-ket-ho-so-co-truoc' && l.path === 'project_findocs/test1#docs[id:C]'), chiTiet: ds.loi.map(l => l.loai + ' ' + l.path).join('; '), truoc: tom(truoc), sau: tom(sau) }; });
await CA('MIX-12', 'Một hồ sơ bị ĐỔI NỘI DUNG (trường lồng trong mảng) nhưng tổng số không đổi → FAIL', async () => { const db = moi(12); await db.setRaw('projects/test1', { name: 'CT', docs: [hs('A')] }); await db.setRaw('project_findocs/test1', { docs: [hs('B')] });
  const r1 = await chay(db); const d = (await db.doc('project_findocs/test1').get()).data(); await db.doc('project_findocs/test1').update({ docs: d.docs.map(x => x.id === 'A' ? { ...x, lienKet: ['tasks/khac'] } : x) });
  const nhat = r1.nk.doc(), ds = T.doiSoatDocLap({ nhat, sau: await T.docLai(db, nhat) }); sau = (await kiemKe(db));
  return { dat: !ds.sach && ds.loi.some(l => l.loai === 'sai-ho-so-chuyen' && l.path.endsWith('[id:A]')) && sau.hoSo['project_findocs/test1'].length === 2, chiTiet: ds.loi.map(l => l.loai + ' ' + l.path).join('; ') }; });
await CA('MIX-12b', 'Giá trị legacy bị sửa sau chuyển đổi (cùng số trường) → FAIL; tài liệu đích có trước mất trường → FAIL', async () => { const db = moi(121); await db.setRaw('projects/test1', { name: 'CT', contract: 7 }); await db.setRaw('project_fin/test1', { contracts: [{ total: 1 }], note: 'x' });
  const r1 = await chay(db); await db.doc('project_fin/test1').update({ legacy: { contract: 8 }, note: FVX.delete() }); const nhat = r1.nk.doc(), ds = T.doiSoatDocLap({ nhat, sau: await T.docLai(db, nhat) });
  return { dat: ds.loi.some(l => l.loai === 'sai-gia-tri-chuyen') && ds.loi.some(l => l.loai === 'mat-truong-dich-co-truoc' && l.path === 'project_fin/test1#note'), chiTiet: ds.loi.map(l => l.loai + ' ' + l.path).join('; ') }; });
await CA('MIX-13', 'Đích có hồ sơ tài chính + nguồn có cả hồ sơ thường và tài chính → hồ sơ thường ở lại vùng chung, tài chính hợp nhất vào vùng riêng', async () => { const db = moi(13);
  await db.setRaw('projects/test1', { name: 'CT', docs: [hs('A'), hs('N1', { folder: FT }), hs('P', { folder: F10 }), hs('N2', { folder: '12. Tài liệu khác' })] }); await db.setRaw('project_findocs/test1', { docs: [hs('B'), hs('Q', { folder: F10 })] });
  truoc = (await kiemKe(db)); const r = await chay(db); sau = (await kiemKe(db));
  return { dat: r.ma === 0 && sau.hoSo['project_findocs/test1'].join() === 'id:A,id:B,id:P,id:Q' && sau.hoSo['projects/test1'].join() === 'id:N1,id:N2', chiTiet: `vùng riêng ${sau.hoSo['project_findocs/test1']} · vùng chung ${sau.hoSo['projects/test1']}`, truoc: tom(truoc), sau: tom(sau) }; });
await CA('MIX-14', 'Thay đổi QUYỀN trong lúc chuyển đổi (thành viên công trình + quyền của hồ sơ đích) → giữ thay đổi mới, không ghi đè bằng bản cũ', async () => { const db = moi(14);
  await db.setRaw('projects/test1', { name: 'CT', memberUids: ['u-qlct'], docs: [hs('A')] }); await db.setRaw('project_findocs/test1', { docs: [hs('B')] }); truoc = (await kiemKe(db)); let lan = 0;
  db.hooks.beforeCommit = async () => { if (lan++ === 0) { db.hooks.beforeCommit = null; await db.doc('projects/test1').update({ memberUids: ['u-qlct', 'u-tk'] }); await db.doc('project_findocs/test1').update({ docs: [hs('B', { quyen: 'chi-bgd' })] }); } };
  const r = await chay(db); sau = (await kiemKe(db)); const p = sau.m.get('projects/test1'), f = sau.m.get('project_findocs/test1');
  return { dat: r.ma === 0 && p.memberUids.join() === 'u-qlct,u-tk' && f.docs.find(x => x.id === 'B').quyen === 'chi-bgd' && f.docs.length === 2, chiTiet: `mã ${r.ma}, thử lại ${r.kq.thuLai}, thành viên ${p.memberUids}, quyền B ${f.docs.find(x => x.id === 'B').quyen}`, truoc: tom(truoc), sau: tom(sau) }; });
await CA('MIX-15', 'Khôi phục từ bản sao TRƯỚC 2.3.5.1 (dữ liệu 4f0920b, qua kiểm kê cây + chu kỳ sao lưu + khôi phục phạm vi đã xác minh) rồi trộn dữ liệu mới (hồ sơ tài chính đã có ở vùng riêng) → 56 giá trị chuyển, 25 chờ xử lý, không mất hồ sơ', async () => {
  const { taoDuLieu } = await import('./cu/du-lieu-pccc-4f0920b.mjs'), src = fakeDb('demo-mix15-nguon'); src.batRaw(); for (const [p, d] of taoDuLieu({}).docs) src.setRaw(p, d);
  src.setRaw('projects/ACT-2027-001', { ...src.get('projects/ACT-2027-001'), docs: [hs('HD-cu-001', { projectId: 'ACT-2027-001' }), hs('BV-001', { folder: FT })] });
  const dich0 = EMU ? moi(15) : null, { dst, r: rr } = await saoLuuVaKhoiPhuc(src, { key: 'khoa-thu-mix15', dst: dich0,
    T2: EMU ? { Timestamp: AD.F.Timestamp, GeoPoint: AD.F.GeoPoint, FieldPath: AD.F.FieldPath, FieldValue: AD.F.FieldValue, ref: p => dich0.doc(p), projectId: dich0.projectId } : null }); if (rr.exit !== 0) throw Error('khôi phục mã ' + rr.exit);
  await dst.setRaw('project_findocs/ACT-2027-001', { docs: [hs('TT-moi-001', { folder: F10, projectId: 'ACT-2027-001' })] }); truoc = (await kiemKe(dst));
  const q0 = await T.quetDb(dst), r = await chay(dst); sau = (await kiemKe(dst)); const K0 = T.keHoach(q0.docs, new Map());
  return { dat: r.ma === 0 && q0.roRi.length === 65 && K0.chuyen.length === 57 && K0.boKhoiDich.length === 25 && sau.hoSo['project_findocs/ACT-2027-001'].join() === 'id:HD-cu-001,id:TT-moi-001' && sau.hoSo['projects/ACT-2027-001'].join() === 'id:BV-001',
    chiTiet: `khôi phục ${rr.daGhi} tài liệu · rò rỉ ${q0.roRi.length} · chuyển ${K0.chuyen.length} (56 giá trị của bản 2.3.5 + 1 hồ sơ tài chính thêm vào ca này) · chờ xử lý ${K0.boKhoiDich.length} · vùng riêng ACT-001: ${sau.hoSo['project_findocs/ACT-2027-001']}`, truoc: tom(truoc), sau: tom(sau) }; });
const dat = R.filter(x => x.dat).length; for (const x of R) console.log(`${x.dat ? NHAN : 'FAIL'}  ${x.id}  ${x.ten}  — ${x.chiTiet}`);
console.log(`\nMIX (${EMU && !GIA_ADMIN ? 'EMULATOR' : GIA_ADMIN ? 'mô phỏng – giả Admin, KHÔNG phải Emulator' : 'mô phỏng'}): ${dat}/${R.length}${EMU ? '' : ' – không thay kết quả Emulator (chạy lại với --emulator)'}`);
const j = process.argv.indexOf('--json'); if (j > 0) writeFileSync(process.argv[j + 1], JSON.stringify(R, null, 1));
process.exit(dat === R.length ? 0 : 1);
