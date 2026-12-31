// ADAPTER GOOGLE DRIVE API v3 THẬT – GĐ 2.3.5. **CHƯA KIỂM THỬ** ở môi trường Claude (không có tài khoản, mạng bị chặn).
// Quyền tối thiểu: SAO LƯU dùng phạm vi drive.readonly; KHÔI PHỤC dùng drive.file (chỉ tạo / ghi tệp do công cụ tạo, trong thư mục khôi phục riêng).
// Không bao giờ gọi permissions.create → không mở rộng quyền, không bật "bất kỳ ai có liên kết".
// Xác thực: tệp OAuth (client_id, client_secret, refresh_token) của tài khoản sở hữu thư mục ARCOTEK, đặt NGOÀI thư mục công cụ, chỉ quản trị đọc được:
//   DRIVE_OAUTH_FILE=D:\khoa\drive-oauth.json  (tạo theo 04-GOOGLE-DRIVE-BACKUP.md – cần chủ doanh nghiệp đăng nhập một lần).
// Không ghi token / refresh token vào nhật ký.
import { readFileSync } from 'node:fs';
const API = 'https://www.googleapis.com/drive/v3', UP = 'https://www.googleapis.com/upload/drive/v3';
const FIELDS = 'id,name,mimeType,parents,size,md5Checksum,createdTime,modifiedTime,version,trashed,permissions(type,role,emailAddress)';
export const PHAM_VI = { saoLuu: ['https://www.googleapis.com/auth/drive.readonly'], khoiPhuc: ['https://www.googleapis.com/auth/drive.file'] };
export async function taoDriveGoogle({ cheDo = 'saoLuu', tepOAuth = process.env.DRIVE_OAUTH_FILE } = {}) {
  if (!tepOAuth) throw Object.assign(Error('Chưa cấu hình DRIVE_OAUTH_FILE (tệp OAuth ngoài thư mục công cụ)'), { code: 'CAU_HINH' });
  const { OAuth2Client } = await import('google-auth-library'), c = JSON.parse(readFileSync(tepOAuth, 'utf8'));
  const cl = new OAuth2Client(c.client_id, c.client_secret); cl.setCredentials({ refresh_token: c.refresh_token, scope: PHAM_VI[cheDo].join(' ') });
  const goi = async (url, opt = {}, raw = false) => { let tk; try { tk = (await cl.getAccessToken()).token; } catch (e) { throw Object.assign(Error('Token hết hạn / bị thu hồi – đăng nhập lại (không phải lỗi mạng)'), { code: 'TOKEN' }); }
    let r; try { r = await fetch(url, { ...opt, headers: { Authorization: 'Bearer ' + tk, ...(opt.headers || {}) } }); } catch (e) { throw Object.assign(Error('mạng: ' + e.message), { code: 'MANG' }); }
    if (raw) return r; if (!r.ok) { const t = await r.text(); throw Object.assign(Error(`Drive ${r.status}: ${t.slice(0, 200)}`), { code: r.status }); } return r.json(); };
  const q = o => new URLSearchParams({ supportsAllDrives: 'true', ...o }).toString();
  return {
    async startPageToken() { return (await goi(`${API}/changes/startPageToken?${q({})}`)).startPageToken; },
    async lietKe(folderId, { pageToken = null, pageSize = 100 } = {}) { const j = await goi(`${API}/files?${q({ q: `'${folderId}' in parents and trashed=false`, pageSize, includeItemsFromAllDrives: 'true', fields: `nextPageToken,files(${FIELDS})`, ...(pageToken ? { pageToken } : {}) })}`);
      return { items: j.files || [], next: j.nextPageToken || null }; },
    async thayDoi(token, { pageSize = 100 } = {}) { const j = await goi(`${API}/changes?${q({ pageToken: token, pageSize, includeItemsFromAllDrives: 'true', includeRemoved: 'true', fields: `nextPageToken,newStartPageToken,changes(fileId,removed,file(${FIELDS}))` })}`);
      return { items: (j.changes || []).map(c => ({ fileId: c.fileId, removed: !!c.removed, file: c.file })), next: j.nextPageToken || null, newStartPageToken: j.newStartPageToken || null }; },
    async meta(id) { return goi(`${API}/files/${encodeURIComponent(id)}?${q({ fields: FIELDS })}`); },
    async taiKhoang(id, a, b) { const r = await goi(`${API}/files/${encodeURIComponent(id)}?${q({ alt: 'media' })}`, { headers: { Range: `bytes=${a}-${b}` } }, true);
      if (r.status !== 206 && r.status !== 200) { const t = await r.text(); throw Object.assign(Error(`Drive ${r.status}: ${t.slice(0, 200)}`), { code: r.status }); }
      const buf = Buffer.from(await r.arrayBuffer()); return r.status === 200 ? buf.subarray(a, b + 1) : buf; },
    async xuat(id, mime) { const r = await goi(`${API}/files/${encodeURIComponent(id)}/export?${q({ mimeType: mime })}`, {}, true); if (!r.ok) throw Object.assign(Error(`xuất ${r.status}`), { code: r.status }); return Buffer.from(await r.arrayBuffer()); },
    async taoThuMuc(name, parent) { return (await goi(`${API}/files?${q({ fields: 'id' })}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: [parent] }) })).id; },
    async moTaiLen(name, parent, mime, size) { const r = await goi(`${UP}/files?${q({ uploadType: 'resumable' })}`, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mime || 'application/octet-stream', 'X-Upload-Content-Length': String(size) },
      body: JSON.stringify({ name, parents: [parent] }) }, true); if (r.status !== 200) throw Object.assign(Error('không mở được phiên tải lên ' + r.status), { code: r.status }); return { url: r.headers.get('location'), size }; },
    async taiPhan(s, off, buf, size) { const r = await goi(s.url, { method: 'PUT', headers: { 'Content-Range': buf.length ? `bytes ${off}-${off + buf.length - 1}/${size}` : `bytes */${size}` }, body: buf }, true);
      if (r.status === 308) return off + buf.length; if (r.status === 200 || r.status === 201) { s.id = (await r.json()).id; return off + buf.length; } throw Object.assign(Error('tải phần ' + r.status), { code: r.status >= 500 ? 'MANG' : r.status }); },
    async xongTaiLen(s) { if (!s.id) { const r = await goi(s.url, { method: 'PUT', headers: { 'Content-Range': `bytes */${s.size}` } }, true); if (r.status === 200 || r.status === 201) s.id = (await r.json()).id; else throw Object.assign(Error('chưa xong tải lên ' + r.status), { code: r.status }); } return s.id; },
  };
}
