// GOOGLE DRIVE GIẢ LẬP (adapter) – GĐ 2.3.5. Dùng cho kiểm thử: KẾT QUẢ = PASS MÔ PHỎNG, không thay Drive thật.
// Mô phỏng các hành vi Drive API v3 mà công cụ dựa vào: id ngẫu nhiên 33 ký tự, cây thư mục (parents), phân trang (pageSize / pageToken), Changes API
// (startPageToken, removed khi MẤT QUYỀN, trashed khi xóa), md5Checksum, version tăng mỗi lần sửa nội dung, tải theo khoảng (Range), xuất Google Docs (giới hạn 10 MB),
// phiên tải lên có thể tiếp tục, quyền (permissions). Nội dung lớn lưu trên ĐĨA (tệp tạo bằng luồng AES-CTR tất định) để thử tới 2 GB.
// Chèn sự cố: hooks.truocTai(id, a, b) / hooks.truocTaiLen(session, off) ném lỗi { code: 'MANG' } để mô phỏng mất mạng; khongQuyen(id) mô phỏng bị thu hồi quyền.
import { createHash, createCipheriv, randomBytes } from 'node:crypto';
import { openSync, closeSync, writeSync, readSync, fstatSync, mkdirSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
const loi = (code, m) => Object.assign(Error(m), { code });
const nid = () => randomBytes(25).toString('base64url').slice(0, 33);
export function taoDriveGiaLap({ thuMucDia, ten = 'drive' } = {}) {
  const F = new Map(), ND = new Map(), log = [], hooks = { truocTai: null, truocTaiLen: null }, chan = new Set(), phien = new Map(), stats = { goi: 0, byteTai: 0, byteLen: 0 };
  let seq = 0, gio = Date.parse('2027-01-01T01:00:00Z');
  const t = () => new Date(gio += 1000).toISOString(), ghi = (fileId, removed = false) => log.push({ seq: ++seq, fileId, removed });
  if (thuMucDia) mkdirSync(thuMucDia, { recursive: true });
  const datNoiDung = (id, buf) => { const old = ND.get(id); if (old && old.path) { try { unlinkSync(old.path); } catch {} } ND.set(id, { buf }); return { size: buf.length, md5: createHash('md5').update(buf).digest('hex') }; };
  /** Tạo nội dung LỚN trên đĩa: size byte tất định theo hạt giống (AES-256-CTR khóa = sha256(seed)), tính MD5 + SHA-256 khi ghi. */
  const datNoiDungLon = (id, size, seed) => { const p = join(thuMucDia, ten + '-' + id + '.bin'), fd = openSync(p, 'w'), k = createHash('sha256').update(String(seed)).digest(), c = createCipheriv('aes-256-ctr', k, Buffer.alloc(16));
    const m = createHash('md5'), s = createHash('sha256'), Z = Buffer.alloc(8 << 20); let con = size; while (con > 0) { const b = c.update(Z.subarray(0, Math.min(con, Z.length))); writeSync(fd, b); m.update(b); s.update(b); con -= b.length; }
    closeSync(fd); ND.set(id, { path: p, size }); return { size, md5: m.digest('hex'), sha256: s.digest('hex') }; };
  const docKhoang = (id, a, b) => { const n = ND.get(id); if (n.buf) return Buffer.from(n.buf.subarray(a, b + 1)); const fd = openSync(n.path, 'r'), out = Buffer.alloc(Math.max(0, b - a + 1)); readSync(fd, out, 0, out.length, a); closeSync(fd); return out; };
  const kiem = id => { stats.goi++; const f = F.get(id); if (!f) throw loi(404, 'File not found: ' + id); if (chan.has(id)) throw loi(404, 'File not found: ' + id + ' (không có quyền)'); return f; };
  const metaRa = f => ({ id: f.id, name: f.name, mimeType: f.mimeType, parents: [...f.parents], size: f.mimeType.startsWith('application/vnd.google-apps') ? undefined : String(f.size),
    md5Checksum: f.md5 || undefined, createdTime: f.createdTime, modifiedTime: f.modifiedTime, version: String(f.version), trashed: !!f.trashed, permissions: f.permissions.map(p => ({ ...p })) });
  const A = {
    stats, hooks, F,
    // ---- API mà công cụ dùng ----
    async startPageToken() { stats.goi++; return String(seq + 1); },
    async lietKe(folderId, { pageToken = null, pageSize = 100 } = {}) { stats.goi++; const all = [...F.values()].filter(f => f.parents.includes(folderId) && !f.trashed && !chan.has(f.id)).sort((a, b) => a.id < b.id ? -1 : 1);
      const from = pageToken ? +pageToken : 0, ch = all.slice(from, from + pageSize); return { items: ch.map(metaRa), next: from + pageSize < all.length ? String(from + pageSize) : null }; },
    async thayDoi(token, { pageSize = 100 } = {}) { stats.goi++; const from = +token, ch = log.filter(c => c.seq >= from).slice(0, pageSize), last = ch.length ? ch[ch.length - 1].seq : from - 1, con = log.some(c => c.seq > last);
      return { items: ch.map(c => c.removed || chan.has(c.fileId) || !F.has(c.fileId) ? { fileId: c.fileId, removed: true } : { fileId: c.fileId, removed: false, file: metaRa(F.get(c.fileId)) }),
        next: con ? String(last + 1) : null, newStartPageToken: con ? null : String(seq + 1) }; },
    async meta(id) { return metaRa(kiem(id)); },
    async taiKhoang(id, a, b) { const f = kiem(id); if (hooks.truocTai) await hooks.truocTai(id, a, b); if (a >= f.size) return Buffer.alloc(0); const out = docKhoang(id, a, Math.min(b, f.size - 1)); stats.byteTai += out.length; return out; },
    async xuat(id, mime) { const f = kiem(id); if (!f.mimeType.startsWith('application/vnd.google-apps')) throw loi(400, 'không phải tệp Google'); if (f.noiDungDoc.length > 10 * 1024 * 1024) throw loi(403, 'exportSizeLimitExceeded (10 MB)');
      return Buffer.from('XUAT:' + mime + '\n' + f.noiDungDoc); },
    async taoThuMuc(name, parent) { stats.goi++; const id = nid(); F.set(id, { id, name, mimeType: 'application/vnd.google-apps.folder', parents: [parent], size: 0, createdTime: t(), modifiedTime: t(), version: 1, permissions: [{ type: 'user', role: 'owner', emailAddress: 'sao-luu@arcotek.test' }] }); ghi(id); return id; },
    async moTaiLen(name, parent, mime, size) { stats.goi++; const s = nid(); phien.set(s, { name, parent, mime, size, parts: [], off: 0 }); return s; },
    async taiPhan(s, off, buf, size) { const p = phien.get(s); if (!p) throw loi(404, 'phiên hết hạn'); if (hooks.truocTaiLen) await hooks.truocTaiLen(s, off); if (off !== p.off) throw loi(400, `sai vị trí ${off} ≠ ${p.off}`);
      if (thuMucDia && p.size > (64 << 20)) { if (!p.path) { p.path = join(thuMucDia, ten + '-up-' + s + '.bin'); p.fd = openSync(p.path, 'w'); p.m = createHash('md5'); } writeSync(p.fd, buf); p.m.update(buf); }
      else p.parts.push(Buffer.from(buf)); p.off += buf.length; stats.byteLen += buf.length; return p.off; },
    async xongTaiLen(s) { const p = phien.get(s); if (!p || p.off !== p.size) throw loi(400, 'tải lên chưa đủ ' + (p ? p.off + '/' + p.size : ''));
      const id = nid(); let size, md5; if (p.path) { closeSync(p.fd); ND.set(id, { path: p.path, size: p.size }); size = p.size; md5 = p.m.digest('hex'); } else ({ size, md5 } = datNoiDung(id, Buffer.concat(p.parts)));
      F.set(id, { id, name: p.name, mimeType: p.mime, parents: [p.parent], size, md5, createdTime: t(), modifiedTime: t(), version: 1, permissions: [{ type: 'user', role: 'owner', emailAddress: 'sao-luu@arcotek.test' }] }); ghi(id); phien.delete(s); return id; },
    // ---- thao tác kiểm thử (mô phỏng người dùng / sự cố) ----
    goc(name = 'ARCOTEK-FILES') { const id = nid(); F.set(id, { id, name, mimeType: 'application/vnd.google-apps.folder', parents: [], size: 0, createdTime: t(), modifiedTime: t(), version: 1, permissions: [{ type: 'user', role: 'owner', emailAddress: 'chu@arcotek.test' }] }); return id; },
    thuMuc(name, parent) { const id = nid(); F.set(id, { id, name, mimeType: 'application/vnd.google-apps.folder', parents: [parent], size: 0, createdTime: t(), modifiedTime: t(), version: 1, permissions: [{ type: 'user', role: 'owner', emailAddress: 'chu@arcotek.test' }] }); ghi(id); return id; },
    them(name, parent, noiDung, mime = 'application/octet-stream', quyen = []) { const id = nid(); let size, md5;
      if (noiDung && noiDung.lon) ({ size, md5 } = datNoiDungLon(id, noiDung.lon, noiDung.seed ?? id)); else ({ size, md5 } = datNoiDung(id, Buffer.from(noiDung)));
      F.set(id, { id, name, mimeType: mime, parents: [parent], size, md5, createdTime: t(), modifiedTime: t(), version: 1, permissions: [{ type: 'user', role: 'owner', emailAddress: 'chu@arcotek.test' }, ...quyen] }); ghi(id); return id; },
    themDoc(name, parent, noiDung, mime = 'application/vnd.google-apps.document') { const id = nid(); F.set(id, { id, name, mimeType: mime, parents: [parent], size: 0, noiDungDoc: noiDung, createdTime: t(), modifiedTime: t(), version: 1, permissions: [{ type: 'user', role: 'owner', emailAddress: 'chu@arcotek.test' }] }); ghi(id); return id; },
    sua(id, noiDung) { const f = F.get(id); if (f.noiDungDoc != null) f.noiDungDoc = noiDung; else Object.assign(f, datNoiDung(id, Buffer.from(noiDung))); f.version++; f.modifiedTime = t(); ghi(id); },
    doiTen(id, name) { F.get(id).name = name; F.get(id).modifiedTime = t(); ghi(id); },
    diChuyen(id, parent) { F.get(id).parents = [parent]; ghi(id); },
    xoa(id) { F.get(id).trashed = true; ghi(id); },
    xoaHan(id) { F.delete(id); ghi(id, true); },
    thuHoiQuyen(id) { chan.add(id); ghi(id, true); }, capLaiQuyen(id) { chan.delete(id); ghi(id); },
    hong(id) { const n = ND.get(id); if (n.buf) n.buf[0] ^= 1; },
    noiDung(id) { const n = ND.get(id); return n.buf ? Buffer.from(n.buf) : null; },
    duongDanDia(id) { return ND.get(id) && ND.get(id).path; },
    xoaHet() { for (const [id, n] of ND) if (n.path) { try { unlinkSync(n.path); } catch {} } F.clear(); ND.clear(); },
  };
  return A;
}
