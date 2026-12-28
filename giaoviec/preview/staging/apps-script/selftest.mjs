// Tự kiểm logic Apps Script thử nghiệm bằng giả lập dịch vụ Google (KHÔNG gọi Google thật). node selftest.mjs
import { readFileSync } from 'node:fs'; import vm from 'node:vm';
const users = { u1: { profile: 'bgd', grants: {}, active: true }, u7: { profile: 'kt', grants: {}, active: true, email: 'kt@arcotek.vn' }, u3: { profile: 'tc', grants: {}, active: true, email: 'tc@arcotek.vn' }, ux: { profile: 'tc', grants: {}, active: false }, u8: { profile: 'qlct', grants: {}, active: true } };
const tasksVisible = { u7: ['f1'], u3: ['t1'], u8: ['t1'] }, projVisible = { u3: ['p0'], u8: ['p0'], u7: ['p0'] }, proj = { p0: { code: 'P0', team: { pm: 'u8', lead: 'u3' }, memberUids: ['u8', 'u3'] } };
const enc = v => typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { doubleValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : v && typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } } : { nullValue: null };
const cache = {}, mails = [], uploads = {}; let maintFlag = null;
let props = { FIREBASE_PROJECT_ID: 'arcotek-giaoviec-staging', FIREBASE_API_KEY: 'k', DRIVE_ROOT_ID: 'root' }, created = [];
const R = (code, obj) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(obj) });
const ctx = { console,
  PropertiesService: { getScriptProperties: () => ({ getProperties: () => props }) },
  UrlFetchApp: { fetch: (url, o) => {
    if (url.includes('uploadType=resumable')) return { getResponseCode: () => 200, getHeaders: () => ({ Location: 'https://up/' + JSON.parse(o.payload).name }), getContentText: () => '' };
    if (url.startsWith('https://up/')) { const [, a, b, n] = o.headers['Content-Range'].match(/bytes (\d+)-(\d+)\/(\d+)/); uploads[url] = (uploads[url] || 0) + (+b - +a + 1); return +b + 1 < +n ? { getResponseCode: () => 308, getHeaders: () => ({ Range: 'bytes=0-' + b }), getContentText: () => '' } : { getResponseCode: () => 200, getHeaders: () => ({}), getContentText: () => JSON.stringify({ id: 'BIG1' }) }; }
    if (url.includes('accounts:lookup')) { const t = JSON.parse(o.payload).idToken; return users[t] || t === 'ux' ? R(200, { users: [{ localId: t }] }) : R(400, {}); }
    const uid = o.headers.Authorization.split(' ')[1], path = url.split('/documents/')[1], [c, id] = path.split('/');
    if (c === 'system') return maintFlag === null ? R(404, {}) : maintFlag === 'err' ? R(500, {}) : R(200, { fields: enc({ active: maintFlag, mode: 'chot-so' }).mapValue.fields });
    if (c === 'users') return users[id] && users[uid] && users[uid].active ? R(200, { fields: enc(users[id]).mapValue.fields }) : (id === uid && users[id] ? R(200, { fields: enc(users[id]).mapValue.fields }) : R(403, {}));
    if (c === 'tasks') return (tasksVisible[uid] || []).includes(id) ? R(200, { fields: enc({ title: 'Việc ' + id, memberUids: ['u7', 'u3', 'ux'] }).mapValue.fields }) : R(403, {});
    if (c === 'projects') return (projVisible[uid] || []).includes(id) ? R(200, { fields: enc(proj[id]).mapValue.fields }) : R(403, {}); return R(404, {}); } },
  DriveApp: { Access: { PRIVATE: 'P' }, Permission: { NONE: 'N' }, getFolderById: () => folder(), getStorageUsed: () => 3 * 2 ** 30, getStorageLimit: () => 15 * 2 ** 30 },
  Utilities: { getUuid: () => 'S' + Math.random().toString(36).slice(2), base64Decode: s => Buffer.from(s, 'base64'), base64Encode: b => Buffer.from(b).toString('base64'), newBlob: (b, m, n) => ({ b, m, n }) },
  ScriptApp: { getOAuthToken: () => 'owner-token' },
  CacheService: { getScriptCache: () => ({ put: (k, v) => cache[k] = v, get: k => cache[k] || null }) },
  MailApp: { sendEmail: m => mails.push(m), getRemainingDailyQuota: () => 99 },
  ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'j' } }, SpreadsheetApp: {} };
const FOLDERS = {}; function folder(path = 'root') { if (FOLDERS[path]) return FOLDERS[path]; const kids = {}; const f = { getId: () => path,
  getFoldersByName: n => ({ hasNext: () => !!kids[n], next: () => kids[n] }), createFolder: n => (kids[n] = folder(path + '/' + n)),
  createFile: bl => { const x = { getId: () => 'F' + created.length, getName: () => bl.n, getSize: () => bl.b.length, getMimeType: () => bl.m, setSharing: (a) => { x.shared = a; } }; created.push(x); return x; },
  getFiles: () => ({ hasNext: () => false }), getFolders: () => { const ks = Object.values(kids); let i = 0; return { hasNext: () => i < ks.length, next: () => ks[i++] }; } }; return (FOLDERS[path] = f); }
vm.createContext(ctx); vm.runInContext(readFileSync(new URL('./PermModel.gs', import.meta.url), 'utf8') + '\n' + readFileSync(new URL('./Code.gs', import.meta.url), 'utf8') + '\nthis.handle_ = handle_;', ctx);
const run = b => { try { return ctx.handle_(b); } catch (e) { return { error: e.message }; } };
const data = Buffer.from('x').toString('base64'); let pass = 0, fail = 0;
const T = (name, b, expectOk) => { const r = run(b), ok = !r.error; (ok === expectOk ? pass++ : fail++); console.log((ok === expectOk ? 'ĐẠT ' : 'SAI  ') + name + ' → ' + (r.error || 'OK')); };
T('Không có token', { taskId: 'f1', name: 'a', data }, false);
T('Token giả', { idToken: 'zz', taskId: 'f1', name: 'a', data }, false);
T('Tài khoản bị khóa', { idToken: 'ux', taskId: 't1', name: 'a', data }, false);
T('Kế toán tải file vào đơn được xem', { idToken: 'u7', taskId: 'f1', name: 'a', data }, true);
T('Thi công tải file vào đơn KHÔNG được xem', { idToken: 'u3', taskId: 'f1', name: 'a', data }, false);
T('CHT (u3) tải hồ sơ công trình p0 – thiếu proj.edit', { idToken: 'u3', projectId: 'p0', name: 'a', data }, false);
T('PM (u8) tải hồ sơ công trình p0', { idToken: 'u8', projectId: 'p0', name: 'a', data }, true);
T('PM (u8) tải hồ sơ TÀI CHÍNH p0 – thiếu fin.docs', { idToken: 'u8', projectId: 'p0', folder: 'fin', name: 'a', data }, false);
T('Kế toán tải hồ sơ tài chính p0', { idToken: 'u7', projectId: 'p0', folder: 'fin', name: 'a', data }, true);
// GĐ 2.3.3 – thư mục theo mã công trình + loại hồ sơ
T('PM (u8) tải bản vẽ CAD vào CT p0', { idToken: 'u8', projectId: 'p0', cat: 'cad', name: 'mb.dwg', data }, true);
T('PM (u8) tải HÓA ĐƠN (hồ sơ tài chính) – thiếu fin.docs', { idToken: 'u8', projectId: 'p0', cat: 'hoadon', name: 'hd.pdf', data }, false);
T('Kế toán tải hợp đồng vào CT p0', { idToken: 'u7', projectId: 'p0', cat: 'hopdong', name: 'hd.pdf', data }, true);
T('Loại hồ sơ không hợp lệ', { idToken: 'u8', projectId: 'p0', cat: 'bat-ky', name: 'x', data }, false);
{ const okF = !!FOLDERS['root/CT-P0/01-CAD'] && !!FOLDERS['root/CT-P0/10-Hop-dong']; (okF ? pass++ : fail++); console.log((okF ? 'ĐẠT ' : 'SAI  ') + 'Cấu trúc thư mục CT-<mã>/<loại>: ' + Object.keys(FOLDERS).filter(k => k.includes('CT-')).join(', ')); }
T('Nhân viên xem dung lượng Drive', { idToken: 'u3', taskId: 't1', action: 'quota' }, false);
// GĐ 2.3.1 – file lớn theo phần + email
const big = run({ idToken: 'u7', taskId: 'f1', action: 'init', name: 'ban-ve.pdf', size: 20 * 1024 * 1024 });
const p1 = run({ idToken: 'u7', taskId: 'f1', action: 'chunk', session: big.session, offset: 0, data: Buffer.alloc(8 * 1024 * 1024).toString('base64') });
const p2 = run({ idToken: 'u7', taskId: 'f1', action: 'chunk', session: big.session, offset: p1.next, data: Buffer.alloc(8 * 1024 * 1024).toString('base64') });
const p3 = run({ idToken: 'u7', taskId: 'f1', action: 'chunk', session: big.session, offset: p2.next, data: Buffer.alloc(4 * 1024 * 1024).toString('base64') });
(p3.done && p3.id === 'BIG1' && p1.next === 8388608 ? pass++ : fail++); console.log((p3.done ? 'ĐẠT ' : 'SAI  ') + 'File 20 MB gửi 3 phần (8 + 8 + 4 MB), tiếp tục theo vị trí máy chủ trả về');
const hij = run({ idToken: 'u3', taskId: 't1', action: 'chunk', session: big.session, offset: 0, data: 'AA==' }); (hij.error ? pass++ : fail++); console.log((hij.error ? 'ĐẠT ' : 'SAI  ') + 'Dùng phiên tải lên của đối tượng khác → ' + (hij.error || 'OK'));
const tooBig = run({ idToken: 'u7', taskId: 'f1', action: 'init', name: 'x', size: 3 * 1024 ** 3 }); (tooBig.error ? pass++ : fail++); console.log((tooBig.error ? 'ĐẠT ' : 'SAI  ') + 'File > 2 GB → ' + (tooBig.error || 'OK'));
tasksVisible.u7.push('f1'); const nt = run({ idToken: 'u7', taskId: 'f1', action: 'notify', to: ['u3', 'ux', 'u9'] });
(!nt.error && nt.sent === 1 && mails.length === 1 && mails[0].to === 'tc@arcotek.vn' ? pass++ : fail++); console.log((!nt.error && nt.sent === 1 ? 'ĐẠT ' : 'SAI  ') + 'Gửi email: chỉ thành viên còn hoạt động có email → ' + (nt.error || nt.sent + ' email'));
console.log('File không chia sẻ công khai:', created.every(f => f.shared === 'P') ? 'ĐẠT' : 'SAI');
// GĐ 2.3.3 – khóa kênh ghi khi bảo trì / chốt sổ
maintFlag = true; T('Đang chốt sổ: tải file nhỏ bị từ chối', { idToken: 'u7', taskId: 'f1', name: 'a', data }, false);
T('Đang chốt sổ: mở phiên tải file lớn bị từ chối', { idToken: 'u7', taskId: 'f1', action: 'init', name: 'x.pdf', size: 1024 }, false);
T('Đang chốt sổ: gửi phần file lớn bị từ chối', { idToken: 'u7', taskId: 'f1', action: 'chunk', session: big.session, offset: 0, data: 'AA==' }, false);
T('Đang chốt sổ: gửi email bị từ chối', { idToken: 'u7', taskId: 'f1', action: 'notify', to: ['u3'] }, false);
T('Đang chốt sổ: xem danh sách tệp vẫn được', { idToken: 'u7', taskId: 'f1', action: 'list' }, true);
maintFlag = 'err'; T('Không đọc được cờ bảo trì: tải lên bị từ chối (an toàn)', { idToken: 'u7', taskId: 'f1', name: 'a', data }, false);
maintFlag = false; T('Cờ đã tắt: tải lên bình thường', { idToken: 'u7', taskId: 'f1', name: 'a', data }, true);
maintFlag = null;
{ const q = run({ idToken: 'u1', action: 'quota' }); const okq = !q.error && q.used === 3 * 2 ** 30 && q.limit === 15 * 2 ** 30; (okq ? pass++ : fail++); console.log((okq ? 'ĐẠT ' : 'SAI  ') + 'BGĐ xem dung lượng Drive → ' + JSON.stringify(q)); }
props = { ...props, FIREBASE_PROJECT_ID: 'arcotek-giaoviec' }; T('Trỏ nhầm project production', { idToken: 'u7', taskId: 'f1', name: 'a', data }, false);
console.log(`TỔNG ${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
