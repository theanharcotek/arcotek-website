// CLI + tái xuất thư viện tach-lib.mjs (giữ đường dẫn tach-tai-chinh.mjs cho mọi bộ thử / tài liệu cũ). Mô tả đầy đủ: tach-lib.mjs.
//   node tai-chinh/tach-tai-chinh.mjs quet  --project <id>
//   node tai-chinh/tach-tai-chinh.mjs tach  --project demo-…|staging-… [--ghi] --bao-cao <tệp.enc> --nhat-ky <tệp.enc> [--giai-quyet <tệp.json>] [--bien-ban <tệp.json>]
// Mã thoát: 0 sạch + đối soát đạt · 9 còn rò rỉ · 10 xung đột chờ quyết định · 11 đối soát FAIL / dừng giữa chừng · 2 từ chối / thiếu tham số.
export * from './tach-lib.mjs';
import { CHO_PHEP_GHI, PHIEN_BAN, quetDb, keHoach, apDungDb, nhatKyTep, docLai, doiSoatDocLap, luuBaoCao, docBaoCao, taoBienBan } from './tach-lib.mjs';
import { writeFileSync, readFileSync, existsSync } from 'node:fs'; import { resolve } from 'node:path';
if (process.argv[1] && process.argv[1].endsWith('tach-tai-chinh.mjs')) {
  const [, , lenh, ...r] = process.argv, a = k => { const i = r.indexOf(k); return i >= 0 ? r[i + 1] : null; }, P = a('--project');
  if (!['quet', 'tach', 'danh-dau'].includes(lenh) || !P) { console.error('Lệnh: quet | tach --project <id>'); process.exit(2); }
  if (lenh === 'tach' && !CHO_PHEP_GHI.test(P)) { console.error('TỪ CHỐI: chỉ ghi trên demo-* / staging-* (đích cô lập). Production chỉ được "quet".'); process.exit(2); }
  const { initializeApp, applicationDefault } = await import('firebase-admin/app'), { getFirestore, FieldValue } = await import('firebase-admin/firestore');
  const db = getFirestore(initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: P } : { projectId: P, credential: applicationDefault() }));
  const q = await quetDb(db); console.log(`QUÉT ${P}: ${q.docs.size} tài liệu chung, ${q.roRi.length} tài liệu có trường tài chính sai chỗ (${q.luot} lượt đọc)`);
  for (const x of q.roRi.slice(0, 15)) console.log('  · ' + x.path + ': ' + x.truong.join(', '));
  if (lenh !== 'tach') { console.log(q.roRi.length ? 'CHƯA SẠCH – chạy "tach" trên đích cô lập; khôi phục tài khoản bị chặn.' : 'SẠCH – không có trường tài chính trong tài liệu chung.'); process.exit(q.roRi.length ? 9 : 0); }
  const K = keHoach(q.docs, new Map()); console.log(`KẾ HOẠCH: ${K.donVi.length} tài liệu chung, chuyển ${K.chuyen.length} giá trị, ${K.boKhoiDich.length} giá trị không có nơi an toàn (xử lý bằng tai-chinh/doi-chieu-gia-tri.mjs); hợp nhất với đích được ĐỌC LẠI lúc ghi`);
  if (!r.includes('--ghi')) { console.log('CHẠY THỬ – chưa ghi. Thêm --ghi --bao-cao <tệp.enc> --nhat-ky <tệp.enc> [--giai-quyet <tệp.json>] [--bien-ban <tệp.json>]'); process.exit(0); }
  const mk = process.env.ARCOTEK_KHOA_BAO_CAO || process.env.SAO_LUU_KHOA, bc = a('--bao-cao'), nkTep = a('--nhat-ky'); if (!mk || !bc || !nkTep) { console.error('Cần --bao-cao, --nhat-ky và ARCOTEK_KHOA_BAO_CAO / SAO_LUU_KHOA'); process.exit(2); }
  const gq = a('--giai-quyet') ? JSON.parse(readFileSync(a('--giai-quyet'), 'utf8')) : {}; for (const [k, v] of Object.entries(gq)) if (!v.boi || !v.duyet || v.boi === v.duyet || !v.lyDo || !['dich', 'nguon'].includes(v.chon)) { console.error('Quyết định xung đột không hợp lệ (cần chon dich|nguon, boi ≠ duyet, lyDo): ' + k); process.exit(2); }
  const nk = nhatKyTep(resolve(nkTep), mk), cu = existsSync(resolve(bc)) ? docBaoCao(resolve(bc), mk) : null;
  luuBaoCao(resolve(bc), { project: P, phienBan: PHIEN_BAN, luc: new Date().toISOString(), boKhoiDich: [...(cu ? cu.boKhoiDich : []), ...K.boKhoiDich.filter(b => !(cu && cu.boKhoiDich.some(x => x.path === b.path && x.truong === b.truong)))], chuyen: [...(cu ? cu.chuyen : []), ...K.chuyen.filter(c => !(cu && cu.chuyen.some(x => x.tu === c.tu)))] }, mk);
  // GĐ 2.3.5.4 – lệnh ghi CHUYỂN ĐỔI tính vào CÙNG sổ ngân sách ngày với khôi phục (--so-ngan-sach, như khoi-phuc.mjs): thiếu → không ghi (mã 11)
  const SOD = a('--so-ngan-sach'), { taoNganSach } = await import('../ngan-sach.mjs'), { join: jn } = await import('node:path');
  const NSG = SOD ? taoNganSach({ ngay: +(a('--ghi-ngay') || 20000), duPhong: +(a('--du-phong-ghi') || 2000), so: jn(resolve(SOD), `ghi-${P}.json`), viec: 'tach-tai-chinh ' + P }) : null;
  const NSD = SOD ? taoNganSach({ ngay: +(a('--doc-ngay') || 50000), duPhong: +(a('--du-phong-doc') || 5000), so: jn(resolve(SOD), `doc-${P}.json`), viec: 'tach-tai-chinh ' + P }) : null;
  if (NSD) NSD.dung(q.luot, 'quet-tach');
  const canGhi = K.donVi.length * 2 + 10; if (NSG && NSG.conLai() < canGhi) { NSG.ketToan({ ketQua: 11 }); NSD.ketToan({ ketQua: 11 }); console.error(`PAUSED – sổ ngân sách ghi còn ${NSG.conLai()} < ${canGhi} lệnh cần cho chuyển đổi – chạy ngày hạn mức sau (America/Los_Angeles)`); process.exit(11); }
  let kq; try { kq = await apDungDb(db, K, { duAn: P, FieldValue, giaiQuyet: gq, nhatKy: nk }); if (NSG) { NSG.dung(kq.ghi, 'chuyen-doi'); NSG.ketToan({ ketQua: 0 }); NSD.ketToan({ ketQua: 0 }); } } catch (e) { if (NSG) { NSG.ketToan({ ketQua: 11, loi: 'dung-giua-chung – tính BẢO THỦ toàn bộ số lệnh dự kiến', doDocLap: canGhi }); NSD.ketToan({ ketQua: 11 }); } console.error('DỪNG GIỮA CHỪNG: ' + e.message + ' – chạy lại đúng lệnh để tiếp tục (đơn vị đã ghi là nguyên tử, không ghi trùng).'); process.exit(11); }
  const nhat = nk.doc(), sau = await docLai(db, nhat), ds = doiSoatDocLap({ nhat, sau, giaiQuyet: gq });
  console.log(`ĐÃ GHI ${kq.ghi} lệnh · xong ${kq.xong.length} đơn vị · đã sạch từ trước ${kq.boQua.length} · thử lại do thay đổi đồng thời ${kq.thuLai} · xung đột ${kq.xungDot.length}`);
  console.log(`ĐỐI SOÁT ĐỘC LẬP: ${ds.loi.length} lỗi · còn ${ds.conRoRi} rò rỉ · ${ds.xungDotCho} xung đột chờ · hồ sơ trước ${ds.thongKe.hoSoTruoc} + chuyển ${ds.thongKe.hoSoChuyen} → sau ${ds.thongKe.hoSoSau}`);
  for (const l of ds.loi.slice(0, 30)) console.log(`  FAIL ${l.loai}: ${l.path}${l.chiTiet ? ' (' + l.chiTiet + ')' : ''}`); for (const x of kq.xungDot.slice(0, 20)) console.log(`  XUNG ĐỘT ${x.dich} ${x.khoa}${x.loai ? ' (' + x.loai + ')' : ''}`);
  if (a('--bien-ban')) { const { soChoXuLy } = await import('./doi-chieu-gia-tri.mjs'), { docToanBo } = await import('./xac-minh-lib.mjs'), { D: toanBo } = await docToanBo(db);   // GĐ 2.3.5.3: giá trị chờ = chưa duyệt HOẶC chưa xác minh trên TOÀN BỘ đích
    const bb = taoBienBan({ project: P, sau, nhat, ds, choXuLy: soChoXuLy(resolve(bc), mk, toanBo), matKhau: mk }); writeFileSync(resolve(a('--bien-ban')), JSON.stringify(bb, null, 1)); console.log('Biên bản: ' + a('--bien-ban') + (bb.giaTriChoXuLy ? ` – còn ${bb.giaTriChoXuLy} giá trị chờ xử lý → CHƯA được mở lại` : '')); }
  process.exit(kq.xungDot.length ? 10 : ds.loi.length ? 11 : ds.conRoRi ? 9 : 0);
}
