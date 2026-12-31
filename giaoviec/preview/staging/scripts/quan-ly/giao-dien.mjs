// GIAO DIỆN QUẢN LÝ SAO LƯU CỤC BỘ (GĐ 2.3.5) – tiếng Việt, CHỈ lắng nghe 127.0.0.1. node quan-ly/giao-dien.mjs [--cau-hinh f] [--cong 8790]
// Bảo vệ: mã truy cập ngẫu nhiên lưu NGOÀI kho (thư mục cấu hình, chỉ tài khoản Windows này đọc) – mở bằng đường dẫn in ra một lần (?t=…) → cookie HttpOnly SameSite=Strict;
// mọi lệnh POST cần cookie + tiêu đề X-ARCOTEK + Host là localhost/127.0.0.1 (chống DNS rebinding) + Origin trùng. KHÔNG có chức năng khôi phục vào production hay xóa bản sao.
// "Khôi phục thử" = dựng lại trong bộ nhớ từ tệp (ngoại tuyến). Khôi phục thật chỉ vào Emulator / Staging bằng BAT 14 (có xác nhận gõ tay).
import { createServer } from 'node:http'; import { randomBytes, timingSafeEqual } from 'node:crypto'; import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'; import { join, dirname } from 'node:path';
import { docCauHinh, chayViec, lichSu, MA } from './dieu-phoi.mjs'; import { tongHop } from './trang-thai.mjs';
const VIEC = { 'hang-ngay': 'Sao lưu ngay (gia tăng + Drive + tài khoản + xác minh)', 'thu-bay': 'Sao lưu toàn bộ', 'gia-tang': 'Sao lưu gia tăng', 'chu-nhat': 'Kiểm tra bản sao (kiểm kê đầy đủ)',
  'bat-may': 'Tiếp tục / chạy bù tác vụ', 'khoi-phuc-thu': 'Khôi phục thử (ngoại tuyến)', 'du-phong': 'Kiểm tra thiết bị dự phòng' };
export function taoMay(c, { cong = 8790, token = null } = {}) {
  const tepTok = join(dirname(c._tep), 'giao-dien-ma.txt'); if (!token) { if (existsSync(tepTok)) token = readFileSync(tepTok, 'utf8').trim(); else { token = randomBytes(24).toString('base64url'); mkdirSync(dirname(tepTok), { recursive: true }); writeFileSync(tepTok, token, { mode: 0o600 }); } }
  const dung = s => { const a = Buffer.from(String(s || '')), b = Buffer.from(token); return a.length === b.length && timingSafeEqual(a, b); };
  const cookie = req => (String(req.headers.cookie || '').match(/(?:^|;\s*)arcotek_ql=([^;]+)/) || [])[1];
  let dangChay = null;
  const srv = createServer(async (req, res) => {
    const host = String(req.headers.host || '').replace(/:\d+$/, ''); if (!['127.0.0.1', 'localhost'].includes(host)) { res.writeHead(421); return res.end('Sai Host'); }
    const u = new URL(req.url, 'http://127.0.0.1'), gui = (code, body, type = 'application/json; charset=utf-8', h = {}) => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'", ...h }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };
    if (u.searchParams.get('t')) { if (!dung(u.searchParams.get('t'))) return gui(403, 'Mã truy cập sai', 'text/plain; charset=utf-8'); return gui(302, '', 'text/plain', { Location: '/', 'Set-Cookie': `arcotek_ql=${token}; HttpOnly; SameSite=Strict; Path=/` }); }
    if (!dung(cookie(req))) return gui(401, '<meta charset="utf-8"><p style="font-family:system-ui">Cần mở bằng đường dẫn có mã truy cập (in ra khi khởi động, hoặc chạy lại 12-XEM-BAO-CAO.bat).</p>', 'text/html; charset=utf-8');
    if (req.method === 'GET' && u.pathname === '/') return gui(200, TRANG, 'text/html; charset=utf-8');
    if (req.method === 'GET' && u.pathname === '/api/trang-thai') return gui(200, { ...tongHop(c), dangChay });
    if (req.method === 'GET' && u.pathname === '/api/lich-su') return gui(200, lichSu(c).lan.slice(-50).reverse());
    if (req.method === 'GET' && u.pathname === '/api/bao-cao') return gui(200, JSON.stringify({ trangThai: tongHop(c), lichSu: lichSu(c).lan.slice(-100) }, null, 1), 'application/json; charset=utf-8', { 'Content-Disposition': `attachment; filename="bao-cao-sao-luu-${new Date().toISOString().slice(0, 10)}.json"` });
    if (req.method === 'POST' && u.pathname === '/api/chay') {
      if (req.headers['x-arcotek'] !== '1' || (req.headers.origin && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.origin))) return gui(403, { loi: 'Yêu cầu không hợp lệ (nguồn lạ)' });
      let b = ''; for await (const x of req) { b += x; if (b.length > 1000) break; } let viec; try { viec = JSON.parse(b).viec; } catch {}
      if (!VIEC[viec]) return gui(400, { loi: 'Việc không có trong danh sách cho phép' });
      if (dangChay) return gui(409, { loi: 'Đang chạy: ' + dangChay.viec });
      dangChay = { viec, luc: Date.now() }; const v = viec === 'gia-tang' ? 'hang-ngay' : viec;
      chayViec(c, v).catch(e => ({ ma: 26, lyDo: e.message })).finally(() => { dangChay = null; });
      return gui(202, { ok: true, viec: VIEC[viec] }); }
    gui(404, { loi: 'không có' }); });
  return { srv, token, nghe: () => new Promise(r => srv.listen(cong, '127.0.0.1', () => r(srv.address().port))) }; }
const TRANG = `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ARCOTEK – Quản lý sao lưu</title>
<style>body{font:14px system-ui,"Segoe UI",sans-serif;margin:0;background:#F5F7FA;color:#142033}header{background:#0B2545;color:#fff;padding:14px 20px;font-weight:700;font-size:17px}main{max-width:1100px;margin:auto;padding:16px}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}.c{background:#fff;border:1px solid #E2E8F0;border-radius:10px;padding:12px}.c b{display:block;font-size:12px;color:#58677C;font-weight:600;margin-bottom:4px}
.v{font-size:16px;font-weight:700}.ok{color:#15803D}.w{color:#B45309}.x{color:#B91C1C}.n{font-size:12px;color:#58677C;margin-top:4px}button{font:600 13.5px system-ui;padding:9px 12px;border-radius:8px;border:1px solid #0B2545;background:#fff;color:#0B2545;cursor:pointer;margin:4px 4px 0 0}
button.p{background:#0B2545;color:#fff}table{width:100%;border-collapse:collapse;background:#fff}td,th{border-bottom:1px solid #EEF2F6;padding:6px 8px;text-align:left;font-size:13px}.ban{background:#FEF3C7;border:1px solid #F59E0B;border-radius:8px;padding:8px 12px;margin-bottom:10px}</style>
<header>ARCOTEK – Sao lưu &amp; Phục hồi (máy này)</header><main><div id="ban"></div><div class="g" id="o"></div>
<h3>Thao tác</h3><div id="nut"></div><p class="n">Không có nút ghi đè hệ thống đang chạy. Khôi phục thật chỉ vào môi trường thử nghiệm bằng 14-DIEN-TAP-MAT-TOAN-BO-DU-LIEU.bat. Cài / hủy lịch tự động: 11-CAI-LICH-TU-DONG.bat / 15-HUY-LICH-TU-DONG.bat (cần xác nhận).</p>
<h3>Lịch sử</h3><table><thead><tr><th>Lúc</th><th>Việc</th><th>Kết quả</th><th>Chi tiết</th></tr></thead><tbody id="ls"></tbody></table></main>
<script>
const V=${JSON.stringify(VIEC)},TL={'hang-ngay':'Hằng ngày T2–T6','thu-bay':'Thứ Bảy','chu-nhat':'Chủ nhật','cuoi-thang':'Cuối tháng','bat-may':'Chạy bù','du-phong':'Dự phòng','khoi-phuc-thu':'Khôi phục thử','xac-minh':'Xác minh','doi-soat':'Đối soát','drive':'Drive','tai-khoan':'Tài khoản'},n=k=>TL[k]||k,$=s=>document.querySelector(s),t=ms=>ms?new Date(ms).toLocaleString('vi-VN'):'—',g=h=>h==null?'—':h<1?'dưới 1 giờ':h<48?Math.round(h)+' giờ':Math.round(h/24)+' ngày',e=s=>String(s??'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[m]);
const o=(k,v,cl,n)=>'<div class="c"><b>'+e(k)+'</b><div class="v '+(cl||'')+'">'+e(v)+'</div>'+(n?'<div class="n">'+e(n)+'</div>':'')+'</div>';
async function nap(){const s=await (await fetch('/api/trang-thai')).json(),r=s.rpo||{};
$('#ban').innerHTML=s.dangChay?'<div class="ban">Đang chạy: '+e(V[s.dangChay.viec]||s.dangChay.viec)+' (từ '+t(s.dangChay.luc)+')</div>':(s.may.canChayBu.length?'<div class="ban">Có lịch bị bỏ lỡ: '+e(s.may.canChayBu.map(n).join(', '))+' – bấm "Tiếp tục / chạy bù tác vụ"</div>':'');
$('#o').innerHTML=[o('Trạng thái máy sao lưu',s.may.trangThai,s.may.trangThai==='bình thường'?'ok':'x'),o('Lần sao lưu gần nhất',s.lanGanNhat?t(s.lanGanNhat.luc):'chưa có','',s.lanGanNhat&&n(s.lanGanNhat.viec)+' – '+s.lanGanNhat.kq),
o('Lần thành công gần nhất',s.lanThanhCongGanNhat?t(s.lanThanhCongGanNhat.luc):'chưa có',s.lanThanhCongGanNhat?'ok':'x'),
o('Điểm XÁC MINH gần nhất',s.diemXacMinh.theoNhom||s.diemXacMinh.dayDu?t(Math.max(s.diemXacMinh.theoNhom||0,s.diemXacMinh.dayDu||0)):'chưa có',r.daXacMinhGio!=null&&r.daXacMinhGio<=24?'ok':'x','Đầy đủ (kiểm kê cây): '+t(s.diemXacMinh.dayDu)+' · Theo nhóm: '+t(s.diemXacMinh.theoNhom)+' · '+s.diemXacMinh.soThieu+' điểm THIẾU (không dùng)'),
o('Lần khôi phục thử gần nhất',s.khoiPhucThu?t(s.khoiPhucThu.luc):'chưa có',s.khoiPhucThu&&s.khoiPhucThu.dat?'ok':'w'),
o('Firestore',s.firestore.soBan+' bản sao',s.firestore.soBan?'ok':'x',s.firestore.chuKyDo?'Chu kỳ toàn bộ đang dở':''),
o('Google Drive',s.drive.chuaCauHinh?'chưa cấu hình':('mới '+s.drive.moi+', tải lại '+s.drive.taiLai),s.drive.chuaCauHinh?'w':s.drive.loi?'x':'ok',s.drive.luc?'Lúc '+t(Date.parse(s.drive.luc))+(s.drive.khongQuyen?' · '+s.drive.khongQuyen+' tệp mất quyền (không coi là xóa)':''):''),
o('Tài khoản (Authentication)',s.auth.chuaCo?'chưa có bản kiểm kê':e(s.auth.tep),s.auth.chuaCo?'w':'ok',s.auth.luc?'Lúc '+t(s.auth.luc):''),
o('Bản sao dự phòng',(s.duPhong||[]).length?(s.duPhong.every(x=>x.ok)?'ĐẠT':'CÓ LỖI'):'CHƯA CẤU HÌNH',(s.duPhong||[]).length&&s.duPhong.every(x=>x.ok)?'ok':'x',(s.duPhong||[]).map(x=>x.dich+': '+x.tomTat).join(' | ')),
o('Dung lượng đã sao lưu',s.dungLuongKhoMiB+' MiB'),o('Ổ đĩa còn trống',s.oDia?s.oDia.conGiB+' GiB ('+s.oDia.pct+'%)':'—',s.oDia&&s.oDia.pct<15?'x':'ok'),
o('Tệp chưa sao lưu / lỗi',(s.tepChuaSaoLuu??'—')+' / '+(s.tepLoi??'—'),(s.tepChuaSaoLuu||s.tepLoi)?'w':'ok'),o('Tài liệu chưa được bảo vệ',s.taiLieuChuaBaoVe??'—',s.taiLieuChuaBaoVe?'x':'ok'),
o('RPO thực tế',g(r.nghiepVuGio)+' (dữ liệu) · '+g(r.daXacMinhGio)+' (đã xác minh)',r.daXacMinhGio!=null&&r.daXacMinhGio<=24?'ok':'x','Mục tiêu ≤ 24 giờ · đầy đủ: '+g(r.dayDuGio)),
o('RTO',s.rto.doDuocPhut!=null?s.rto.doDuocPhut+' phút (đo được)':'~'+s.rto.uocTinhPhut+' phút','',s.rto.nguon),
o('Ngân sách đọc còn lại hôm nay',s.nganSach?s.nganSach.con+' / '+s.nganSach.gioiHan:'—','',s.nganSach?s.nganSach.nguon:''),
o('Lịch tự động',Object.entries(s.lich).map(([k,v])=>n(k)+' '+v.gio).join(' · '),'','Lần chạy cuối: '+Object.entries(s.lich).map(([k,v])=>n(k)+' '+t(v.lanChayCuoi)).join(' · '))].join('');
const L=await (await fetch('/api/lich-su')).json();$('#ls').innerHTML=L.map(x=>'<tr><td>'+t(x.batDau)+'</td><td>'+e(n(x.viec))+'</td><td class="'+(x.ma===0?'ok':[7,11].includes(x.ma)?'w':'x')+'">'+e(x.ma)+'</td><td>'+e(x.lyDo||(x.buoc||[]).map(b=>b.ten+': '+(b.ma??'bỏ qua')).join(' · '))+'</td></tr>').join('')}
$('#nut').innerHTML=Object.entries(V).map(([k,v],i)=>'<button '+(i===0?'class="p" ':'')+'data-v="'+k+'">'+e(v)+'</button>').join('')+'<button data-x="1">Xuất báo cáo</button>';
$('#nut').onclick=async ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.x){location='/api/bao-cao';return}
const r=await fetch('/api/chay',{method:'POST',headers:{'Content-Type':'application/json','X-ARCOTEK':'1'},body:JSON.stringify({viec:b.dataset.v})});const j=await r.json();alert(r.ok?'Đã bắt đầu: '+j.viec:j.loi);nap()};
nap();setInterval(nap,15000);
</script></html>`;
if (process.argv[1] && process.argv[1].endsWith('giao-dien.mjs')) { const i = process.argv.indexOf('--cau-hinh'), j = process.argv.indexOf('--cong'); let c;
  try { c = docCauHinh(i > 0 ? process.argv[i + 1] : null); } catch (e) { console.error(e.message); process.exit(1); }
  const m = taoMay(c, { cong: j > 0 ? +process.argv[j + 1] : 8790 }), p = await m.nghe();
  console.log(`Giao diện quản lý sao lưu: http://127.0.0.1:${p}/?t=${m.token}\n(Chỉ mở được trên máy này. Đóng cửa sổ này để tắt giao diện; lịch tự động vẫn chạy.)`); }
