// GĐ 2.3.5.3 – CỔNG XÁC MINH BẰNG CHỨNG TÀI CHÍNH TRÊN FIRESTORE EMULATOR (Admin SDK thật, dữ liệu đọc lại từ Emulator bằng docToanBo).
//   E-BC-01 đủ bằng chứng → ĐẠT (56 / 18 / 7)     E-BC-02 mất .luu-tru.enc → LT_MAT, khóa      E-BC-03 xóa dòng phiếu nhận trên Emulator → CT_MAT
//   E-BC-04 phục hồi bằng chứng từ bản sao độc lập → ĐẠT, chạy lại không nhân đôi              E-BC-05 mo-lai: thiếu → giữ system/bao_tri; đủ → tắt bảo trì
// Chạy trong emulators:exec --only firestore: node tai-chinh/bang-chung-emulator.mjs [--json ra.json]   (project demo-bang-chung-*)
import { initializeApp } from 'firebase-admin/app'; import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { mkdtempSync, rmSync, copyFileSync, writeFileSync, readFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import * as T from './tach-tai-chinh.mjs'; import * as G from './doi-chieu-gia-tri.mjs'; import { docToanBo } from './xac-minh-lib.mjs';
import { saoBanSao, khoiPhucTuBanSao } from './ban-sao-bang-chung.mjs'; import { moLaiCoKiem } from './xac-minh-bang-chung.mjs'; import { taoDuLieu } from './cu/du-lieu-pccc-4f0920b.mjs';
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '')) { console.error('Chỉ chạy trên Firestore Emulator cục bộ'); process.exit(2); }
const GIA = /gia-lap/.test(import.meta.resolve('firebase-admin/firestore')), NHAN = GIA ? 'PASS MÔ PHỎNG (Firestore giả lập – KHÔNG phải Emulator)' : 'PASS EMULATOR';
const P = 'demo-bang-chung-' + process.pid, db = getFirestore(initializeApp({ projectId: P })), MK = 'khoa-thu-bang-chung-emu-2353', dir = mkdtempSync(join(tmpdir(), 'bce-')), bcTep = join(dir, 'bao-cao.enc');
const R = [], CA = async (id, ten, f) => { try { const r = await f(); R.push({ id, ten, dat: !!r.dat, chiTiet: r.chiTiet || '' }); } catch (e) { R.push({ id, ten, dat: false, chiTiet: 'LỖI ' + e.message }); } };
{ let b = db.batch(), n = 0; b.set(db.doc('system/theo_doi'), { batBuoc: true, tuLuc: FieldValue.serverTimestamp(), _u: FieldValue.serverTimestamp() });
  for (const [p, d] of taoDuLieu({}).docs) { b.set(db.doc(p), { ...d, _u: FieldValue.serverTimestamp() }); if (++n % 400 === 0) { await b.commit(); b = db.batch(); } } await b.commit(); }
const q = await T.quetDb(db), K = T.keHoach(q.docs, new Map()); T.luuBaoCao(bcTep, { project: P, boKhoiDich: K.boKhoiDich, chuyen: K.chuyen }, MK); await T.apDungDb(db, K, { duAn: P, FieldValue, nhatKy: T.nhatKyBoNho() });
const D = async () => (await docToanBo(db)).D, bc = T.docBaoCao(bcTep, MK), D0 = await D(), users = Object.fromEntries([...D0].filter(([p]) => /^users\/[^/]+$/.test(p)).map(([p, d]) => [p.split('/')[1], { uid: p.split('/')[1], ...d }]));
for (const x of G.phanLoai(bc, D0, []).filter(x => !x.dich)) { const o = { bcTep, mk: MK, bc, D: await D(), users, ma: x.ma, lyDo: 'Emulator' };
  G.deXuat({ ...o, nguoi: x.mien === 'kho.price' ? 'u-kho' : 'u-kt', cach: x.nhom === 'F' ? 'tinh-lai' : 'luu-tru' }); G.duyet({ ...o, nguoi: 'u-bgd' }); await G.apDung({ ...o, db, FieldValue, duAn: P, nguoi: 'u-kho' }); }
const code = x => [...new Set([...x.loiChung, ...x.loi].map(l => l.code))].sort().join(',');
await CA('E-BC-01', 'Đủ bằng chứng trên Emulator → ĐẠT 56 / 18 / 7', async () => { const x = G.xacMinh({ bcTep, mk: MK, D: await D() }); return { dat: x.dat && x.daXacMinh.chuyen === 56 && x.daXacMinh.tinhLai === 18 && x.daXacMinh.luuTru === 7, chiTiet: JSON.stringify(x.daXacMinh) }; });
const BS = join(dir, 'ban-sao-doc-lap'); saoBanSao(bcTep, BS, MK);
await CA('E-BC-02', 'Mất .luu-tru.enc → LT_MAT, xác minh KHÔNG ĐẠT', async () => { rmSync(bcTep + '.luu-tru.enc'); const x = G.xacMinh({ bcTep, mk: MK, D: await D() }); return { dat: !x.dat && code(x) === 'LT_MAT', chiTiet: code(x) }; });
await CA('E-BC-05a', 'mo-lai khi thiếu bằng chứng → giữ system/bao_tri.active = true', async () => { const x = await moLaiCoKiem({ db, duAn: P, bcTep, mk: MK, FieldValue }); const bt = (await db.doc('system/bao_tri').get()).data().active; return { dat: !x.dat && bt === true, chiTiet: 'bảo trì ' + bt }; });
await CA('E-BC-04', 'Phục hồi từ bản sao độc lập → ĐẠT; chạy lại 0 tệp chép', async () => { const a = khoiPhucTuBanSao(bcTep, BS, MK, { docBaoCao: T.docBaoCao }), x = G.xacMinh({ bcTep, mk: MK, D: await D() }), b = khoiPhucTuBanSao(bcTep, BS, MK, { docBaoCao: T.docBaoCao });
  return { dat: a.dat && x.dat && b.chep.length === 0, chiTiet: `chép ${a.chep} · đạt ${x.dat} · lần 2 chép ${b.chep.length}` }; });
await CA('E-BC-05b', 'mo-lai khi đủ bằng chứng → system/bao_tri.active = false', async () => { const x = await moLaiCoKiem({ db, duAn: P, bcTep, mk: MK, FieldValue }); const bt = (await db.doc('system/bao_tri').get()).data().active; return { dat: x.dat && bt === false, chiTiet: 'bảo trì ' + bt }; });
await CA('E-BC-03', 'Xóa toàn bộ dòng phiếu nhận trên Emulator → CT_MAT (18 giá trị tính lại không còn chứng từ)', async () => { const Dn = await D(); let b = db.batch(), n = 0;
  for (const p of [...Dn.keys()].filter(p => /^receipts\/[^/]+\/lines\/[^/]+$/.test(p))) { b.delete(db.doc(p)); if (++n % 400 === 0) { await b.commit(); b = db.batch(); } } await b.commit();
  const x = G.xacMinh({ bcTep, mk: MK, D: await D() }); return { dat: !x.dat && code(x).includes('CT_MAT') && x.daXacMinh.tinhLai === 0, chiTiet: code(x) + ' · xóa ' + n + ' dòng' }; });
for (const r of R) console.log(`${r.dat ? NHAN : 'FAIL'}  ${r.id}  ${r.ten} — ${r.chiTiet}`);
const dat = R.filter(r => r.dat).length; console.log(`\nBẰNG CHỨNG (${GIA ? 'mô phỏng – giả lập' : 'EMULATOR'}): ${dat}/${R.length}`);
const j = process.argv.indexOf('--json'); if (j > 0) writeFileSync(process.argv[j + 1], JSON.stringify({ nhan: NHAN, ket_qua: R }, null, 1)); process.exit(dat === R.length ? 0 : 1);
