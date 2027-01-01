// KHÓA DỰ PHÒNG (GĐ 2.3.5.2) – lưu khóa giải mã TÁCH BIỆT khỏi máy sao lưu, khôi phục khi mất máy / mất khóa. KHÔNG in, KHÔNG ghi log khóa dạng rõ.
// Tệp ARCKEY01 = scrypt(cụm mật khẩu dự phòng ≥ 16 ký tự) → AES-256-GCM{ các khóa, dấu vân tay }. Có thể TÁCH 2 PHẦN (XOR): cần đủ cả hai phần mới dựng lại được.
//   node khoa-du-phong.mjs tao        --ra <tệp.arckey> [--tach-2-phan]     (khóa lấy từ SAO_LUU_KHOA / ARCOTEK_KHOA_AUTH / ARCOTEK_KHOA_DRIVE / ARCOTEK_KHOA_BAO_CAO; cụm mật khẩu: KHOA_DU_PHONG_MAT_KHAU)
//   node khoa-du-phong.mjs kiem       --tep <tệp.arckey> [--phan2 <tệp>]  (giải được không + dấu vân tay, so với khóa hiện tại nếu có)
//   node khoa-du-phong.mjs khoi-phuc  --tep <tệp.arckey> [--phan2 <tệp>] --ra <tệp-khoa-cuc-bo>   (ghi tệp khóa quyền 600 NGOÀI kho sao lưu – không in)
//   node khoa-du-phong.mjs mat-khoa   --kho <Kho sao lưu>                   (báo cáo: phần nào KHÔNG thể giải mã khi không còn khóa hợp lệ)
// Hướng dẫn cất giữ: 1 bản in / USB trong két văn phòng + 1 bản (hoặc phần 2) do Giám đốc giữ ở nơi khác; cụm mật khẩu KHÔNG để cùng chỗ tệp; kiểm lại 6 tháng/lần bằng "kiem".
import { createCipheriv, createDecipheriv, randomBytes, scryptSync, createHash } from 'node:crypto'; import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, chmodSync } from 'node:fs'; import { join, resolve } from 'node:path';
export const TEN_KHOA = ['SAO_LUU_KHOA', 'ARCOTEK_KHOA_AUTH', 'ARCOTEK_KHOA_DRIVE', 'ARCOTEK_KHOA_BAO_CAO'];
export const vanTay = k => createHash('sha256').update('arcotek-van-tay:' + k).digest('hex').slice(0, 16);
const SC = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export function taoGoi(khoa, matKhau) { if (!matKhau || matKhau.length < 16) throw Object.assign(Error('Cụm mật khẩu dự phòng phải ≥ 16 ký tự'), { code: 'MAT_KHAU_YEU' });
  const co = Object.fromEntries(Object.entries(khoa).filter(([, v]) => v)); if (!Object.keys(co).length) throw Object.assign(Error('Không có khóa nào để lưu dự phòng'), { code: 'KHONG_KHOA' });
  const salt = randomBytes(16), iv = randomBytes(12), k = scryptSync(matKhau, salt, 32, SC), c = createCipheriv('aes-256-gcm', k, iv);
  const noiDung = JSON.stringify({ loai: 'ARCOTEK-KHOA-DU-PHONG', taoLuc: new Date().toISOString(), khoa: co, vanTay: Object.fromEntries(Object.entries(co).map(([n, v]) => [n, vanTay(v)])) });
  const b = Buffer.concat([c.update(noiDung), c.final()]); return Buffer.concat([Buffer.from('ARCKEY01'), salt, iv, c.getAuthTag(), b]); }
export function moGoi(buf, matKhau) { if (buf.subarray(0, 8).toString() !== 'ARCKEY01') throw Object.assign(Error('Không phải tệp khóa dự phòng ARCKEY01 (hoặc thiếu phần 2)'), { code: 'SAI_DINH_DANG' });
  const k = scryptSync(matKhau || '', buf.subarray(8, 24), 32, SC), d = createDecipheriv('aes-256-gcm', k, buf.subarray(24, 36)); d.setAuthTag(buf.subarray(36, 52));
  try { return JSON.parse(Buffer.concat([d.update(buf.subarray(52)), d.final()]).toString()); } catch { throw Object.assign(Error('Sai cụm mật khẩu dự phòng hoặc tệp bị sửa'), { code: 'SAI_MAT_KHAU' }); } }
/** Tách 2 phần XOR: mỗi phần riêng lẻ là nhiễu ngẫu nhiên; cần cả hai. */
export function tach2(buf) { const a = randomBytes(buf.length), b = Buffer.alloc(buf.length); for (let i = 0; i < buf.length; i++) b[i] = buf[i] ^ a[i]; return [Buffer.concat([Buffer.from('ARCPART1'), a]), Buffer.concat([Buffer.from('ARCPART2'), b])]; }
export function ghep2(p1, p2) { const [x, y] = [p1, p2].sort((u, v) => u.subarray(0, 8).toString().localeCompare(v.subarray(0, 8).toString())); if (x.subarray(0, 8).toString() !== 'ARCPART1' || y.subarray(0, 8).toString() !== 'ARCPART2' || x.length !== y.length) throw Object.assign(Error('Cần đúng phần 1 và phần 2 của cùng một tệp khóa'), { code: 'THIEU_PHAN' });
  const a = x.subarray(8), b = y.subarray(8), o = Buffer.alloc(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] ^ b[i]; return o; }
/** Khi KHÔNG còn khóa hợp lệ: liệt kê chính xác phần nào không thể giải mã và phần nào vẫn dùng được. */
export function baoCaoMatKhoa(kho) { const out = { khongGiaiMaDuoc: [], vanDungDuoc: [], ghiChu: [] }; if (!existsSync(kho)) return { ...out, ghiChu: ['không có kho sao lưu tại ' + kho] };
  const duyet = (d, rel = '') => { for (const f of readdirSync(d)) { const p = join(d, f), r = rel ? rel + '/' + f : f; if (statSync(p).isDirectory()) duyet(p, r); else if (/\.(enc|bin)$/.test(f) || /part-\d+/.test(f)) out.khongGiaiMaDuoc.push(r); else out.vanDungDuoc.push(r); } };
  duyet(kho); out.ghiChu.push('Dữ liệu Firestore, tài khoản, nhật ký chuyển đổi và báo cáo tài chính trong các tệp mã hóa trên KHÔNG thể khôi phục nếu không có khóa hoặc tệp khóa dự phòng + cụm mật khẩu.',
    'Vẫn còn: tệp gốc trên Google Drive (nếu Drive còn), Rules / cấu hình trong mã nguồn, manifest / danh mục không chứa dữ liệu nghiệp vụ.', 'Không có cách "bẻ" khóa AES-256 – đây là chủ đích bảo mật.'); return out; }
if (process.argv[1] && process.argv[1].endsWith('khoa-du-phong.mjs')) { const [, , lenh, ...r] = process.argv, a = k => { const i = r.indexOf(k); return i >= 0 ? r[i + 1] : null; }, mk = process.env.KHOA_DU_PHONG_MAT_KHAU;
  try {
    if (lenh === 'tao') { const buf = taoGoi(Object.fromEntries(TEN_KHOA.map(n => [n, process.env[n]])), mk), ra = resolve(a('--ra') || 'khoa-du-phong.arckey');
      if (r.includes('--tach-2-phan')) { const [p1, p2] = tach2(buf); writeFileSync(ra + '.phan1', p1); writeFileSync(ra + '.phan2', p2); console.log(`Đã tạo 2 phần: ${ra}.phan1 (két văn phòng) và ${ra}.phan2 (Giám đốc giữ nơi khác). Cần CẢ HAI + cụm mật khẩu.`); }
      else { writeFileSync(ra, buf); console.log('Đã tạo tệp khóa dự phòng: ' + ra); }
      console.log('Dấu vân tay (để đối chiếu, KHÔNG phải khóa): ' + JSON.stringify(moGoi(buf, mk).vanTay)); process.exit(0); }
    if (lenh === 'kiem' || lenh === 'khoi-phuc') { let buf = readFileSync(resolve(a('--tep'))); if (a('--phan2')) buf = ghep2(buf, readFileSync(resolve(a('--phan2')))); const g = moGoi(buf, mk);
      for (const [n, v] of Object.entries(g.vanTay)) console.log(`${n}: vân tay ${v}${process.env[n] ? (vanTay(process.env[n]) === v ? ' – KHỚP khóa hiện tại' : ' – KHÁC khóa hiện tại') : ''}`);
      if (lenh === 'khoi-phuc') { const ra = resolve(a('--ra') || ''); if (!a('--ra')) throw Error('Cần --ra <tệp khóa cục bộ>'); writeFileSync(ra, Object.entries(g.khoa).map(([n, v]) => `${n}=${v}`).join('\n') + '\n', { mode: 0o600 }); try { chmodSync(ra, 0o600); } catch {} console.log('Đã ghi tệp khóa cục bộ (quyền 600): ' + ra + ' – KHÔNG để trong kho sao lưu, xóa sau khi khôi phục xong.'); }
      process.exit(0); }
    if (lenh === 'mat-khoa') { const b = baoCaoMatKhoa(resolve(a('--kho') || '.')); console.log(`KHÔNG THỂ GIẢI MÃ (${b.khongGiaiMaDuoc.length} tệp):`); b.khongGiaiMaDuoc.slice(0, 50).forEach(f => console.log('  ✗ ' + f)); console.log(`VẪN DÙNG ĐƯỢC (${b.vanDungDuoc.length} tệp):`); b.vanDungDuoc.slice(0, 50).forEach(f => console.log('  ✓ ' + f)); b.ghiChu.forEach(g => console.log('• ' + g)); process.exit(b.khongGiaiMaDuoc.length ? 7 : 0); }
    console.error('Lệnh: tao | kiem | khoi-phuc | mat-khoa'); process.exit(2);
  } catch (e) { console.error('LỖI: ' + e.message); process.exit(e.code === 'SAI_MAT_KHAU' || e.code === 'THIEU_PHAN' ? 3 : 2); } }
