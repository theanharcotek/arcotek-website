// GĐ 2.3.5.3 – BẢN SAO ĐỘC LẬP của bằng chứng tài chính (báo cáo tách .enc + nhật ký xử lý .xu-ly.enc + kho lưu trữ .luu-tru.enc) và PHỤC HỒI từ bản sao.
// Bản sao nằm NGOÀI máy / thư mục sao lưu chính (ổ cứng ngoại tuyến, SharePoint…), kèm BANG-CHUNG-MANIFEST.json (SHA-256 từng tệp + HMAC bằng khóa báo cáo).
// Phục hồi: kiểm HMAC + SHA bản sao → chép tệp THIẾU / HỎNG về (ghi tạm rồi đổi tên – gián đoạn không để tệp dở) → chạy lại an toàn, không nhân đôi dòng.
//   · tệp chỉ nối thêm (.xu-ly.enc, .luu-tru.enc): bản tại chỗ là tiền tố / tập con của bản sao → lấy bản sao; bản sao là tập con của bản tại chỗ (không dòng hỏng) → giữ tại chỗ;
//     còn lại → XUNG ĐỘT (BS_XUNG_DOT), KHÔNG tự chọn. · báo cáo: thiếu / không giải mã được → lấy bản sao; cả hai giải mã được mà khác → XUNG ĐỘT.
// Không in khóa / giá trị.
import { createHash, createHmac, scryptSync, createDecipheriv } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, copyFileSync } from 'node:fs'; import { join, basename, dirname } from 'node:path';
export const MANIFEST = 'BANG-CHUNG-MANIFEST.json';
const sha = b => createHash('sha256').update(b).digest('hex'), hmac = (o, mk) => createHmac('sha256', scryptSync(mk, 'arcotek-ban-sao-bang-chung', 32)).update(JSON.stringify(o)).digest('hex');
const cacTep = bc => [bc, bc + '.xu-ly.enc', bc + '.luu-tru.enc'];
const dongHopLe = (l, mk) => { try { const k = scryptSync(mk, 'arcotek-xu-ly-gia-tri', 32), x = Buffer.from(l, 'base64'), d = createDecipheriv('aes-256-gcm', k, x.subarray(0, 12)); d.setAuthTag(x.subarray(12, 28)); d.update(x.subarray(28)); d.final(); return true; } catch { return false; } };
const ghiNguyenTu = (dich, buf) => { mkdirSync(dirname(dich), { recursive: true }); const tam = dich + '.tam-' + process.pid; writeFileSync(tam, buf); renameSync(tam, dich); };
/** Lập bản sao độc lập (ghi đè bản sao cũ trong thư mục đó bằng bản mới nhất, có manifest HMAC). */
export function saoBanSao(bcTep, thuMuc, mk) { mkdirSync(thuMuc, { recursive: true }); const tep = {};
  for (const f of cacTep(bcTep)) if (existsSync(f)) { const b = readFileSync(f); ghiNguyenTu(join(thuMuc, basename(f)), b); tep[basename(f)] = { sha256: sha(b), bytes: b.length }; }
  const m = { loai: 'ARCOTEK-BAN-SAO-BANG-CHUNG', luc: new Date().toISOString(), baoCao: basename(bcTep), tep }; m.hmac = hmac({ ...m, hmac: undefined }, mk); writeFileSync(join(thuMuc, MANIFEST), JSON.stringify(m, null, 1)); return m; }
/** Kiểm bản sao: manifest HMAC đúng khóa + SHA từng tệp. */
export function kiemBanSao(thuMuc, mk) { const f = join(thuMuc, MANIFEST); if (!existsSync(f)) return { dat: false, code: 'BS_THIEU_MANIFEST' }; const m = JSON.parse(readFileSync(f, 'utf8'));
  if (m.hmac !== hmac({ ...m, hmac: undefined }, mk)) return { dat: false, code: 'BS_SAI_HMAC' };
  for (const [n, t] of Object.entries(m.tep)) { const p = join(thuMuc, n); if (!existsSync(p) || sha(readFileSync(p)) !== t.sha256) return { dat: false, code: 'BS_SAI_SHA', tep: n }; } return { dat: true, m }; }
/** Phục hồi bằng chứng từ bản sao độc lập. hook(tên tệp) chỉ dùng trong kiểm thử để mô phỏng gián đoạn. */
export function khoiPhucTuBanSao(bcTep, thuMuc, mk, { docBaoCao, hook } = {}) { const k = kiemBanSao(thuMuc, mk); if (!k.dat) return { dat: false, code: k.code, tep: k.tep, chep: [], giuNguyen: [], xungDot: [] };
  const kq = { dat: true, chep: [], giuNguyen: [], xungDot: [] };
  for (const f of cacTep(bcTep)) { const n = basename(f), t = k.m.tep[n]; if (!t) { if (!existsSync(f)) kq.giuNguyen.push(n + ' (không có trong bản sao)'); continue; }
    const banSao = readFileSync(join(thuMuc, n));
    if (!existsSync(f)) { ghiNguyenTu(f, banSao); kq.chep.push(n + ' (thiếu)'); if (hook) hook(n); continue; }
    const tai = readFileSync(f); if (sha(tai) === t.sha256) { kq.giuNguyen.push(n); continue; }
    if (f === bcTep) { let taiOk = true, bsOk = true; if (docBaoCao) { try { docBaoCao(f, mk); } catch { taiOk = false; } try { docBaoCao(join(thuMuc, n), mk); } catch { bsOk = false; } }
      if (!taiOk && bsOk) { ghiNguyenTu(f, banSao); kq.chep.push(n + ' (hỏng)'); if (hook) hook(n); } else { kq.xungDot.push(n); kq.dat = false; } continue; }
    const dTai = tai.toString('utf8').split('\n').filter(Boolean), dBs = banSao.toString('utf8').split('\n').filter(Boolean), sBs = new Set(dBs), sTai = new Set(dTai);
    const taiHopLe = dTai.filter(l => dongHopLe(l, mk)), coHong = taiHopLe.length !== dTai.length;
    if (taiHopLe.every(l => sBs.has(l))) { ghiNguyenTu(f, banSao); kq.chep.push(n + (coHong ? ' (có dòng hỏng)' : ' (thiếu dòng)')); if (hook) hook(n); }
    else if (!coHong && dBs.every(l => sTai.has(l))) kq.giuNguyen.push(n + ' (tại chỗ mới hơn bản sao)');
    else { kq.xungDot.push(n); kq.dat = false; } }
  kq.code = kq.dat ? null : 'BS_XUNG_DOT'; return kq; }
