// GĐ 2.3.5.3 – CLI CỔNG XÁC MINH BẰNG CHỨNG TÀI CHÍNH (chạy TRƯỚC khi kết thúc phục hồi, mở tài khoản, hoặc cho phép ghi).
//   node tai-chinh/xac-minh-bang-chung.mjs kiem   --project P --bao-cao <tệp.enc> [--json ra.json]          → mã 0 đạt · 16 thiếu / sai bằng chứng (KHÓA)
//   node tai-chinh/xac-minh-bang-chung.mjs mo-lai --project demo-…|staging-… --bao-cao <tệp.enc>            → chỉ khi đạt: system/bao_tri.active = false; không đạt: GIỮ bảo trì, mã 16
//   node tai-chinh/xac-minh-bang-chung.mjs sao-ban-sao          --bao-cao <tệp.enc> --thu-muc <ổ ngoại tuyến>  → bản sao độc lập + manifest HMAC
//   node tai-chinh/xac-minh-bang-chung.mjs khoi-phuc-tu-ban-sao --bao-cao <tệp.enc> --thu-muc <bản sao>       → chép tệp thiếu / hỏng (mã 0; 17 xung đột / bản sao sai)
// Khóa: ARCOTEK_KHOA_BAO_CAO (hoặc SAO_LUU_KHOA) – KHÔNG nhập qua tham số, KHÔNG in. Kết quả chỉ có mã giá trị, mã lỗi, đường dẫn – không có số tiền.
import { docToanBo, inKetQua } from './xac-minh-lib.mjs';
export { docToanBo, inKetQua };
const xacMinh = async o => (await import('./doi-chieu-gia-tri.mjs')).xacMinh(o);   // nạp động: tránh vòng nhập với CLI doi-chieu-gia-tri (await cấp cao nhất)
import { docBaoCao, CHO_PHEP_GHI } from './tach-lib.mjs';
import { saoBanSao, khoiPhucTuBanSao } from './ban-sao-bang-chung.mjs';
/** Mở lại có kiểm: chỉ tắt bảo trì khi xác minh ĐẠT; không đạt → bật / giữ bảo trì và trả lỗi. */
export async function moLaiCoKiem({ db, duAn, bcTep, mk, FieldValue, D }) { if (!CHO_PHEP_GHI.test(duAn || '')) throw Object.assign(Error('TỪ CHỐI: chỉ mở lại trên project demo-*/staging-* (production cần chủ doanh nghiệp duyệt)'), { code: 'GHI_DE' });
  const x = await xacMinh({ bcTep, mk, D: D || (await docToanBo(db)).D }), U = FieldValue.serverTimestamp();
  await db.doc('system/bao_tri').set(x.dat ? { active: false, by: 'xac-minh-bang-chung', lyDo: 'bằng chứng tài chính đã xác minh', _u: U } : { active: true, by: 'xac-minh-bang-chung', lyDo: 'THIẾU / SAI bằng chứng tài chính: ' + [...new Set([...x.loiChung, ...x.loi].map(l => l.code))].join(', '), _u: U }, { merge: true });
  return x; }
if (process.argv[1] && process.argv[1].endsWith('xac-minh-bang-chung.mjs')) {
  const [, , lenh, ...r] = process.argv, a = k => { const i = r.indexOf(k); return i >= 0 ? r[i + 1] : null; }, bcTep = a('--bao-cao'), mk = process.env.ARCOTEK_KHOA_BAO_CAO || process.env.SAO_LUU_KHOA;
  if (!bcTep || !mk) { console.error('Cần --bao-cao và khóa ARCOTEK_KHOA_BAO_CAO (biến môi trường)'); process.exit(2); }
  if (lenh === 'sao-ban-sao') { const m = saoBanSao(bcTep, a('--thu-muc'), mk); console.log(`BẢN SAO ĐỘC LẬP: ${Object.keys(m.tep).length} tệp → ${a('--thu-muc')} (manifest HMAC)`); process.exit(0); }
  if (lenh === 'khoi-phuc-tu-ban-sao') { const k = khoiPhucTuBanSao(bcTep, a('--thu-muc'), mk, { docBaoCao }); console.log(`PHỤC HỒI BẰNG CHỨNG TỪ BẢN SAO: ${k.dat ? 'XONG' : 'DỪNG – ' + k.code}${k.tep ? ' ' + k.tep : ''} · chép ${k.chep.join(', ') || '0'} · giữ ${k.giuNguyen.join(', ') || '0'} · xung đột ${k.xungDot.join(', ') || '0'}`); process.exit(k.dat ? 0 : 17); }
  const P = a('--project'); if (!P) { console.error('Cần --project'); process.exit(2); }
  const { initializeApp, applicationDefault } = await import('firebase-admin/app'), { getFirestore, FieldValue } = await import('firebase-admin/firestore');
  const db = getFirestore(initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: P } : { projectId: P, credential: applicationDefault() }));
  const { D, luot } = await docToanBo(db); console.log(`Đọc đích ${P}: ${D.size} tài liệu (${luot} lượt đọc)`);
  const x = lenh === 'mo-lai' ? await moLaiCoKiem({ db, duAn: P, bcTep, mk, FieldValue, D }) : lenh === 'kiem' ? await xacMinh({ bcTep, mk, D }) : null;
  if (!x) { console.error('Lệnh: kiem | mo-lai | sao-ban-sao | khoi-phuc-tu-ban-sao'); process.exit(2); }
  console.log(inKetQua(x)); if (a('--json')) (await import('node:fs')).writeFileSync(a('--json'), JSON.stringify({ ...x, muc: x.muc.map(({ ma, cach, trangThaiDuyet, trangThaiXacMinh, code }) => ({ ma, cach, trangThaiDuyet, trangThaiXacMinh, code })) }, null, 1));
  process.exit(x.dat ? 0 : 16); }
