// LỆNH KIỂM KÊ / KHÔI PHỤC TÀI KHOẢN FIREBASE AUTH + HỒ SƠ QUYỀN – GĐ 2.3.5 (BAT 06; diễn tập 14).
//   node auth/auth-cli.mjs kiem-ke   --project <id> --kho "D:\ARCOTEK BACKUP" [--kem-bam]      → AUTH/tai-khoan-<ngày>.enc (+ băm mật khẩu ở tệp mã hóa RIÊNG nếu --kem-bam)
//   node auth/auth-cli.mjs khoi-phuc --project demo-…|staging-… --tep AUTH/tai-khoan-….enc [--doi-uid] [--ghi]   (mặc định CHẠY THỬ; production bị TỪ CHỐI)
//   node auth/auth-cli.mjs doi-soat  --project <id> --tep AUTH/tai-khoan-….enc [--anh-xa uid-map.json]       (so quyền trước / sau: lỗi, nâng quyền)
// Cụm mật khẩu: biến ARCOTEK_KHOA_AUTH hoặc --tep-khoa <tệp NGOÀI kho>. Kết nối: FIREBASE_AUTH_EMULATOR_HOST + FIRESTORE_EMULATOR_HOST (Emulator) hoặc
// GOOGLE_APPLICATION_CREDENTIALS (tài khoản dịch vụ, NGOÀI repo / ZIP). Không in email, băm, liên kết đặt lại mật khẩu ra màn hình; liên kết ghi vào tệp mã hóa riêng.
// Đọc production để KIỂM KÊ là được phép (chỉ đọc); GHI chỉ vào demo-* / staging-*. Không cấp BGĐ, không mật khẩu mặc định, tài khoản khóa giữ khóa.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { resolve, relative, isAbsolute, join, dirname } from 'node:path';
import { initializeApp, applicationDefault } from 'firebase-admin/app'; import { getAuth } from 'firebase-admin/auth'; import { getFirestore } from 'firebase-admin/firestore';
import * as A from './auth-lib.mjs';
const [, , lenh, ...rest] = process.argv, arg = k => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : null; }, co = k => rest.includes(k);
const thoat = (ma, m) => { console.error(m); process.exit(ma); };
if (!['kiem-ke', 'khoi-phuc', 'doi-soat'].includes(lenh)) thoat(1, 'Lệnh: kiem-ke | khoi-phuc | doi-soat (xem đầu tệp)');
const P = arg('--project') || thoat(1, 'Thiếu --project'), KHO = arg('--kho') ? resolve(arg('--kho')) : null;
function khoa() { if (process.env.ARCOTEK_KHOA_AUTH) return process.env.ARCOTEK_KHOA_AUTH; const t = arg('--tep-khoa'); if (!t) thoat(2, 'Thiếu cụm mật khẩu: ARCOTEK_KHOA_AUTH hoặc --tep-khoa <tệp ngoài kho>');
  const p = resolve(t); for (const d of [KHO, arg('--tep') && dirname(resolve(arg('--tep')))].filter(Boolean)) { const r = relative(d, p); if (!r.startsWith('..') && !isAbsolute(r)) thoat(2, 'TỪ CHỐI: tệp khóa nằm cùng thư mục bản sao'); }
  return readFileSync(p, 'utf8').trim(); }
const laEmu = !!(process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FIRESTORE_EMULATOR_HOST);
if (lenh !== 'kiem-ke') { try { A.kiemDuAnDich(P); } catch (e) { thoat(3, e.message); } }
initializeApp(laEmu ? { projectId: P } : { projectId: P, credential: applicationDefault() }); const auth = getAuth(), db = getFirestore();
console.log(`KẾT NỐI: ${laEmu ? 'Auth + Firestore EMULATOR' : 'Firebase THẬT (chỉ đọc khi kiểm kê)'} – project ${P}`);
const docBang = async col => { const m = new Map(); for (const d of (await db.collection(col).get()).docs) m.set(d.id, d.data()); return m; };
const hienTai = async () => A.kiemKeTaiKhoan(auth, { users: await docBang('users'), projects: await docBang('projects') });

if (lenh === 'kiem-ke') { if (!KHO) thoat(1, 'Thiếu --kho'); const mk = khoa(), kk = await A.kiemKeTaiKhoan(auth, { users: await docBang('users'), projects: await docBang('projects'), kemBam: co('--kem-bam') });
  const tep = join(KHO, 'AUTH', `tai-khoan-${new Date().toISOString().slice(0, 10)}.enc`), s = A.luuKiemKe(kk, tep, mk);
  console.log(`KIỂM KÊ TÀI KHOẢN: ${kk.soTaiKhoan} tài khoản · hồ sơ ${JSON.stringify(kk.theoHoSo)} · ${kk.dangKhoa.length} đang khóa · ${kk.taiKhoanThieuHoSo.length} thiếu hồ sơ quyền · ${kk.hoSoKhongCoTaiKhoan.length} hồ sơ không còn tài khoản. Tệp mã hóa: ${s.tep}${s.coBam ? ' (+ tệp băm mật khẩu mã hóa riêng)' : ''}`);
  process.exit(kk.taiKhoanThieuHoSo.length ? 6 : 0); }
const mk = khoa(), tep = resolve(arg('--tep') || thoat(1, 'Thiếu --tep')); let kk; try { kk = A.docKiemKe(tep, mk); } catch (e) { thoat(3, e.code === 'SAI_KHOA' ? 'SAI cụm mật khẩu tệp tài khoản' : e.message); }
if (lenh === 'khoi-phuc') { const hien = await hienTai(), da = new Set(hien.taiKhoan.map(t => t.uid));
  console.log(`BẢN SAO: ${kk.soTaiKhoan} tài khoản (${kk.dangKhoa.length} khóa). ĐÍCH ${P}: ${hien.soTaiKhoan} tài khoản sẵn có → sẽ nhập ${kk.taiKhoan.filter(t => !da.has(t.uid)).length}, bỏ qua ${kk.taiKhoan.filter(t => da.has(t.uid)).length}.`);
  // GĐ 2.3.5.1: chỉ khôi phục tài khoản khi Firestore đích KHÔNG còn trường tài chính trong tài liệu chung – TỰ QUÉT lại (không tin tài liệu trạng thái), không ai đăng nhập được vào dữ liệu rò rỉ.
  { const { quetDb } = await import('../tai-chinh/tach-tai-chinh.mjs'), q = await quetDb(getFirestore());
    console.log(`Cổng tài chính (quét ${q.docs.size} tài liệu chung, ${q.luot} lượt đọc): ${q.roRi.length ? 'CHƯA SẠCH – ' + q.roRi.length + ' tài liệu' : 'SẠCH'}`);
    // GĐ 2.3.5.2: nếu đích đã qua CHUYỂN ĐỔI (có _nguonGoc ở vùng riêng) thì bắt buộc biên bản hợp lệ: đối soát độc lập sạch, 0 xung đột, 0 giá trị chờ, nội dung đích khớp dấu vết.
    const T2 = await import('../tai-chinh/tach-tai-chinh.mjs'); let daChuyen = 0; for (const c of T2.DICH_RIENG.filter(c => c !== 'project_costs')) for (const d of (await getFirestore().collection(c).get()).docs) if (d.data()._nguonGoc) daChuyen++;
    if (daChuyen) { const bbTep = arg('--bien-ban-tai-chinh'), mk = process.env.ARCOTEK_KHOA_BAO_CAO || process.env.SAO_LUU_KHOA; let c = { dat: false, ly: ['thiếu --bien-ban-tai-chinh <tệp> (biên bản do tach-tai-chinh.mjs --bien-ban ghi)'] };
      if (bbTep && mk) { const { readFileSync } = await import('node:fs'); c = await T2.kiemCongMoLai(getFirestore(), JSON.parse(readFileSync(bbTep, 'utf8')), mk); } else if (bbTep) c = { dat: false, ly: ['thiếu khóa ARCOTEK_KHOA_BAO_CAO để kiểm HMAC biên bản'] };
      console.log(`Đích đã chuyển đổi (${daChuyen} tài liệu riêng có _nguonGoc) → biên bản: ${c.dat ? 'HỢP LỆ' : 'KHÔNG ĐẠT – ' + c.ly.join('; ')}`);
      if (co('--ghi') && !c.dat) thoat(15, 'TỪ CHỐI: chuyển đổi tài chính chưa được đối soát / xử lý xong – không mở tài khoản.');
      // GĐ 2.3.5.3 (P1): biên bản hợp lệ CHƯA đủ – bắt buộc XÁC MINH LẠI BẰNG CHỨNG hiện có (kho lưu trữ, chứng từ hiện hành, 56 giá trị đã chuyển, liên kết) trên toàn bộ đích.
      const bcBC = arg('--bao-cao'); if (!bcBC) { if (co('--ghi')) thoat(16, 'TỪ CHỐI: thiếu --bao-cao <báo cáo tách .enc> để xác minh bằng chứng tài chính trước khi mở tài khoản.'); }
      else { const XM = await import('../tai-chinh/xac-minh-lib.mjs'), { xacMinh } = await import('../tai-chinh/doi-chieu-gia-tri.mjs'), { D } = await XM.docToanBo(getFirestore()), x = xacMinh({ bcTep: resolve(bcBC), mk, D });
        console.log(XM.inKetQua(x)); if (co('--ghi') && !x.dat) thoat(16, 'TỪ CHỐI: thiếu / sai bằng chứng tài chính – GIỮ bảo trì, không mở tài khoản. Xem mã lỗi + hướng dẫn ở trên.'); } }
    if (co('--ghi') && q.roRi.length) thoat(14, 'TỪ CHỐI: Firestore đích còn trường tài chính sai chỗ – chạy tai-chinh/tach-tai-chinh.mjs tach --ghi trên đích cô lập rồi mới khôi phục tài khoản.'); }
  if (!co('--ghi')) { console.log('CHẠY THỬ – chưa ghi. Thêm --ghi để nhập vào ' + P + ' (giữ UID gốc; --doi-uid nếu phải tạo UID mới).'); process.exit(0); }
  let bam = null; try { bam = A.docBam(tep.replace(/\.enc$/, '-bam-mat-khau.enc'), mk); } catch {}
  const r = await A.khoiPhucTaiKhoan(auth, kk, { duAn: P, bam, cauHinhBam: null, giuUid: !co('--doi-uid'), taoUidMoi: () => undefined });
  const ra = join(dirname(tep), `khoi-phuc-${P}-${Date.now()}`); A.luuKiemKe({ datLaiMatKhau: r.datLaiMatKhau, anhXaUid: r.anhXaUid, soTaiKhoan: 0, taiKhoan: [] }, ra + '-lien-ket.enc', mk);
  writeFileSync(ra + '-anh-xa-uid.json', JSON.stringify(r.anhXaUid, null, 1));
  console.log(`KHÔI PHỤC TÀI KHOẢN: nhập ${r.daNhap.length}, bỏ qua (đã có) ${r.boQuaDaCo.length}, giữ khóa ${r.khoa.length}, TRÙNG EMAIL cần xử lý tay ${r.trungEmail.length}, đổi UID ${Object.keys(r.anhXaUid).length}, liên kết đặt lại mật khẩu ${r.datLaiMatKhau.length} (đã ghi vào tệp MÃ HÓA ${ra}-lien-ket.enc – gửi từng người qua kênh riêng).`);
  process.exit(r.trungEmail.length ? 6 : 0); }
if (lenh === 'doi-soat') { const map = arg('--anh-xa') ? JSON.parse(readFileSync(resolve(arg('--anh-xa')), 'utf8')) : {}, q = A.doiSoatQuyen(kk, await hienTai(), map);
  console.log(`ĐỐI SOÁT QUYỀN: ${q.loi.length} sai lệch, ${q.nangQuyen} trường hợp NÂNG QUYỀN${q.loi.length ? ' – vd ' + q.loi.slice(0, 3).map(x => x.uid + ': ' + x.loi).join('; ') : ''}`); process.exit(q.loi.length ? 9 : 0); }
