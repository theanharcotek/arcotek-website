// GĐ 2.3.5.3 – chạy ma trận tìm kiếm / Dashboard / xuất ở chế độ MÔ PHỎNG trên dữ liệu thử (trước và sau sao lưu → khôi phục giả lập). PASS MÔ PHỎNG – không thay Emulator.
// Chạy: FIRESTORE_EMULATOR_HOST=127.0.0.1:1 node --import ./gia-lap/dang-ky.mjs qa-emulator/tim-kiem-mo-phong.mjs  (SAU = dữ liệu đọc lại từ đích sau sao lưu → khôi phục bằng đúng cơ chế ứng dụng)
import { taoDuLieu, hoanThienSeed } from '../full-dr/du-lieu-pccc.mjs';
import { FieldValue } from 'firebase-admin/firestore';
import { saoLuuKhoiPhucEmu, adminDb, docMap } from './sao-luu-emu.mjs';
import { kiemTimKiemMoHinh } from './ma-tran-tim-kiem.mjs';
const D = taoDuLieu({}).docs, users = {}, projects = {}; for (const [p, d] of D) { if (/^users\/[^/]+$/.test(p)) users[p.split('/')[1]] = d; if (/^projects\/[^/]+$/.test(p)) projects[p.split('/')[1]] = { id: p.split('/')[1], ...d }; }
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:1';
const S = hoanThienSeed(D, () => FieldValue.serverTimestamp()); { const db = adminDb('demo-tk-nguon'); for (const [p, d] of S) await db.doc(p).set(d); }
const r = await saoLuuKhoiPhucEmu({ nguon: 'demo-tk-nguon', dich: 'demo-tk-dich' }); if (r.exit !== 0) { console.log('FAIL khôi phục mã ' + r.exit); process.exit(1); }
const DS = await docMap('demo-tk-dich'), uS = {}, pS = {}; for (const [p, d] of DS) { if (/^users\/[^/]+$/.test(p)) uS[p.split('/')[1]] = d; if (/^projects\/[^/]+$/.test(p)) pS[p.split('/')[1]] = { id: p.split('/')[1], ...d }; }
const pid = 'ACT-2027-001', truoc = kiemTimKiemMoHinh(D, users, projects, pid), sau = kiemTimKiemMoHinh(DS, uS, pS, pid);
if (DS.size !== S.size) { console.log(`FAIL đích ${DS.size} ≠ nguồn ${S.size}`); process.exit(1); }
let sai = 0; for (const [nhan, kq] of [['TRƯỚC', truoc], ['SAU', sau]]) for (const x of kq) if (!x.dat) { sai++; console.log('FAIL', nhan, x.uid, x.ma, JSON.stringify(x)); }
const bang = {}; for (const x of truoc) (bang[x.ma] ||= []).push(x.uid.replace('u-', '') + (x.kyVong === 'CHO PHÉP' ? '✓' : '✗'));
for (const [m, v] of Object.entries(bang)) console.log(m.padEnd(3), v.join(' '));
console.log(`TÌM KIẾM / DASHBOARD / XUẤT (mô phỏng): ${truoc.length + sau.length - sai}/${truoc.length + sau.length} – 8 vai trò × ${truoc.length / 8} truy vấn × (trước, sau phục hồi)`); process.exit(sai ? 1 : 0);
