// GĐ 2.3.5.3 – DIỄN TẬP MẤT TOÀN BỘ DATABASE HAI LẦN ĐỘC LẬP (Firestore GIẢ LẬP – PASS MÔ PHỎNG; bản Emulator: full-dr-emulator.mjs qua chay-e-2353 E3 ×2).
// Mỗi lần: seed mới (seed thật: theo_doi + _u) → sao lưu bằng đúng cơ chế ứng dụng → nguồn coi như mất → khôi phục vào project đích TRỐNG → đối chiếu HAI CHIỀU theo nhóm
// + đối chứng âm: đích có thêm 1 tài liệu lạ / 1 tài liệu bị sửa / 1 liên kết gãy → đối chiếu PHẢI báo.
// FIRESTORE_EMULATOR_HOST=127.0.0.1:1 node --import ./gia-lap/dang-ky.mjs full-dr/dien-tap-hai-lan-mo-phong.mjs [--json ra.json]
import { FieldValue } from 'firebase-admin/firestore';
import { writeFileSync } from 'node:fs';
import { taoDuLieu, hoanThienSeed, ganTep } from './du-lieu-pccc.mjs';
import { saoLuuKhoiPhucEmu, adminDb, docMap, dichTrong } from '../qa-emulator/sao-luu-emu.mjs';
import { doiChieuHaiChieu, tomTat } from '../doi-chieu-hai-chieu.mjs';
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:1';
const bo_u = M => Object.fromEntries([...M].map(([p, d]) => { const { _u, ...x } = d; return [p, JSON.parse(JSON.stringify(x))]; })), KQ = [];
for (const lan of [1, 2]) { const ng = `demo-dt${lan}-nguon`, di = `demo-dt${lan}-dich`, T = taoDuLieu({ hat: 2027 + lan }); T.tep.forEach((f, i) => f.id = `TEP${lan}${String(i).padStart(3, '0')}xxxxxxxxxxxxxxxxxxxxxx`); ganTep(T.docs, T.tep);   // tệp đính kèm (id Drive GIẢ LẬP)
  const S = hoanThienSeed(T.docs, () => FieldValue.serverTimestamp());
  { const db = adminDb(ng); for (const [p, d] of S) await db.doc(p).set(d); } const truoc = bo_u(await docMap(ng));
  const trong = await dichTrong(di), r = await saoLuuKhoiPhucEmu({ nguon: ng, dich: di }); const sau = bo_u(await docMap(di)), dc = doiChieuHaiChieu(truoc, sau);
  KQ.push({ lan, dichTrong: trong, maKhoiPhuc: r.exit, nguon: Object.keys(truoc).length, dich: Object.keys(sau).length, dat: trong && r.exit === 0 && dc.dat, tomTat: tomTat(dc) });
  console.log(`LẦN ${lan}: đích trống ${trong} · khôi phục mã ${r.exit} · ${Object.keys(sau).length}/${Object.keys(truoc).length} · ${dc.dat ? 'ĐỐI CHIẾU HAI CHIỀU ĐẠT' : 'KHÔNG ĐẠT'} – ${tomTat(dc)}`); }
// đối chứng âm trên kết quả lần 2
{ const truoc = bo_u(await docMap('demo-dt2-nguon')), sau = bo_u(await docMap('demo-dt2-dich')); const p0 = Object.keys(sau).find(p => p.startsWith('project_fin/')), lk = Object.keys(sau).find(p => p.startsWith('doc_links/'));
  sau['tasks/la-khong-co-o-nguon'] = { title: 'lạ' }; sau[p0] = { ...sau[p0], sua: 1 }; if (lk) delete sau[sau[lk].to]; { const pt = Object.keys(sau).find(p => JSON.stringify(sau[p]).includes('TEP2000')); sau[pt] = JSON.parse(JSON.stringify(sau[pt]).replaceAll('TEP2000', 'TEP2999')); } const dc = doiChieuHaiChieu(truoc, sau), g = Object.values(dc.nhom);
  const bat = g.some(x => x.thua.includes('tasks/la-khong-co-o-nguon')) && g.some(x => x.khac.includes(p0)) && (!lk || dc.lienKet.length > 0) && dc.tep.thieu.length > 0 && dc.tep.thua.length > 0 && !dc.dat;
  KQ.push({ lan: 'doi-chung-am', dat: bat, tomTat: tomTat(dc) }); console.log(`ĐỐI CHỨNG ÂM (thêm 1, sửa 1, gãy 1 liên kết, đổi 1 tham chiếu tệp): ${bat ? 'PHÁT HIỆN ĐỦ' : 'KHÔNG PHÁT HIỆN'} – ${tomTat(dc)}`); }
const GIA = /gia-lap/.test(import.meta.resolve('firebase-admin/firestore')), dat = KQ.filter(x => x.dat).length; console.log(`\nDIỄN TẬP HAI LẦN (${GIA ? 'mô phỏng – Firestore giả lập' : 'EMULATOR'}): ${dat}/${KQ.length}`);
const j = process.argv.indexOf('--json'); if (j > 0) writeFileSync(process.argv[j + 1], JSON.stringify(KQ, null, 1)); process.exit(dat === KQ.length ? 0 : 1);
