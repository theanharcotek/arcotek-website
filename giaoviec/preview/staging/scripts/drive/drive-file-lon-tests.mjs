// THỬ TỆP LỚN – GĐ 2.3.5: 1 KB · 1 MB · 10 MB · 50 MB · 100 MB · 500 MB · 1 GB · 2 GB.
// Mỗi cỡ: tạo tệp trên Drive GIẢ LẬP (nội dung thật trên đĩa) → sao lưu bị NGẮT giữa chừng → chạy tiếp → xác minh (MD5 Drive + SHA-256) → khôi phục vào đích
// (tải lên theo khối, có 1 lần mất mạng khi tải lên) → đọc lại từ đích kiểm SHA-256. Ghi thời gian, byte tải lại, bộ nhớ đỉnh.
// KẾT QUẢ = PASS MÔ PHỎNG trên Linux (đĩa cục bộ, không có mạng thật). Drive API thật, Apps Script, Windows: CHƯA KIỂM THỬ – không tuyên bố hỗ trợ 2 GB với Drive thật.
//   node drive/drive-file-lon-tests.mjs [--toi-da 2G] [--thu-muc <đĩa tạm>] [--json kq.json]
import { mkdtempSync, rmSync, writeFileSync, statfsSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join, resolve } from 'node:path';
import { taoDriveGiaLap } from './drive-gia-lap.mjs';
import * as D from './drive-lib.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const donVi = s => { const m = String(s).match(/^(\d+)([KMG]?)/i), k = { '': 1, K: 1024, M: 1 << 20, G: 1 << 30 }[(m[2] || '').toUpperCase()]; return +m[1] * k; };
const CO = [['1 KB', 1024], ['1 MB', 1 << 20], ['10 MB', 10 << 20], ['50 MB', 50 << 20], ['100 MB', 100 << 20], ['500 MB', 500 << 20], ['1 GB', 1 << 30], ['2 GB', 2 ** 31]].filter(([, n]) => n <= donVi(arg('--toi-da') || '2G'));
const goc0 = resolve(arg('--thu-muc') || tmpdir()), R = [];
for (const [ten, n] of CO) { const T0 = mkdtempSync(join(goc0, 'lon-')), t = Date.now(); let kq;
  try { const trong = statfsSync(T0); if (trong.bavail * trong.bsize < n * 3.2) throw Object.assign(Error(`không đủ đĩa trống cho 3 bản ${ten}`), { code: 'DIA' });
    const A = taoDriveGiaLap({ thuMucDia: join(T0, 'nguon') }), g = A.goc(), id = A.them('Video-' + ten.replace(' ', '') + '.mp4', g, { lon: n, seed: 'lon-' + n }, 'video/mp4'), K = D.moKho(join(T0, 'kho'), 'cum-mat-khau-thu-tep-lon');
    const khoi = Math.max(1, Math.ceil(n / D.KHOI)), ngat = Math.floor(khoi / 2); let ngatDuoc = false;
    const t1 = Date.now(); if (ngat > 0) { try { await D.saoLuuDrive(A, K, { goc: g, ngatSauKhoi: ngat }); } catch (e) { ngatDuoc = e.code === 'NGAT_GIA_LAP'; } }
    const b0 = A.stats.byteTai, r = await D.saoLuuDrive(A, K, { goc: g }), taiLai = A.stats.byteTai - b0, tSao = Date.now() - t1;
    const KK = JSON.parse((await import('node:fs')).readFileSync(K.kiemKe, 'utf8')), x = KK.tep[id], v = D.xacMinhNoiDung(K, x.sha256, { md5: x.md5Goc, size: n });
    if (!v.ok) throw Error('xác minh bản sao: ' + v.loi);
    const B = taoDriveGiaLap({ thuMucDia: join(T0, 'dich'), ten: 'dich' }), gB = B.goc('KHOI-PHUC'); let lanLoi = 0; B.hooks.truocTaiLen = (s, off) => { if (off > 0 && lanLoi++ === 0) throw Object.assign(Error('mất mạng khi tải lên'), { code: 'MANG' }); };
    const t2 = Date.now(), k = await D.khoiPhucDrive(B, K, { ids: [id], thuMucDich: gB, bangAnhXa: join(T0, 'ax.json') }), kt = await D.kiemTraSauKhoiPhuc(B, K, k.anhXa), tKhoi = Date.now() - t2;
    if (kt.dat !== 1) throw Error('kiểm tra sau khôi phục: ' + JSON.stringify(kt.loi));
    kq = { co: ten, byte: n, kq: 'PASS MÔ PHỎNG', ngatGiuaChung: ngat > 0 ? (ngatDuoc ? `ngắt sau ${ngat}/${khoi} khối` : 'KHÔNG ngắt được') : 'tệp 1 khối – không ngắt', byteTaiLanSau: taiLai,
      khongTaiLai: ngat > 0 ? taiLai <= n - ngat * D.KHOI : true, saoLuuMs: tSao, khoiPhucVaKiemMs: tKhoi, thuLaiTaiLen: k.nhatKyThuLai.length, md5: v.md5, rssMaxMB: Math.round(process.resourceUsage().maxRSS / 1024) };
    if (!kq.khongTaiLai) { kq.kq = 'FAIL'; kq.loi = 'tải lại phần đã có'; } A.xoaHet(); B.xoaHet(); }
  catch (e) { kq = { co: ten, byte: n, kq: e.code === 'DIA' ? 'CHƯA KIỂM THỬ' : 'FAIL', loi: e.message.slice(0, 300) }; }
  rmSync(T0, { recursive: true, force: true }); kq.tongMs = Date.now() - t; R.push(kq);
  console.log(`${kq.kq.padEnd(14)} ${ten.padEnd(7)} ${kq.loi ? kq.loi : `${kq.ngatGiuaChung}; lần sau tải ${(kq.byteTaiLanSau / 2 ** 20).toFixed(1)} MiB; sao lưu ${(kq.saoLuuMs / 1000).toFixed(1)} s; khôi phục + kiểm ${(kq.khoiPhucVaKiemMs / 1000).toFixed(1)} s; thử lại tải lên ${kq.thuLaiTaiLen}; RSS đỉnh ${kq.rssMaxMB} MB`}`); }
const dat = R.filter(r => r.kq === 'PASS MÔ PHỎNG').length; console.log(`TỔNG ${dat}/${R.length} (Drive giả lập trên đĩa cục bộ – KHÔNG phải Drive thật)`);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify({ bo: 'drive-file-lon', moiTruong: 'Drive giả lập trên đĩa Linux – PASS MÔ PHỎNG; Drive API / Apps Script / Windows thật CHƯA KIỂM THỬ', ket_qua: R }, null, 1));
process.exit(R.some(r => r.kq === 'FAIL') ? 1 : 0);
