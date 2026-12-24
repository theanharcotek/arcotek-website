// Tự kiểm logic Apps Script thử nghiệm bằng giả lập dịch vụ Google (KHÔNG gọi Google thật). node selftest.mjs
import { readFileSync } from 'node:fs'; import vm from 'node:vm';
const users = { u7: { profile: 'kt', grants: {}, active: true }, u3: { profile: 'tc', grants: {}, active: true }, ux: { profile: 'tc', grants: {}, active: false }, u8: { profile: 'qlct', grants: {}, active: true } };
const tasksVisible = { u7: ['f1'], u3: ['t1'], u8: ['t1'] }, projVisible = { u3: ['p0'], u8: ['p0'], u7: ['p0'] }, proj = { p0: { team: { pm: 'u8', lead: 'u3' }, memberUids: ['u8', 'u3'] } };
const enc = v => typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { doubleValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : v && typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } } : { nullValue: null };
let props = { FIREBASE_PROJECT_ID: 'arcotek-giaoviec-staging', FIREBASE_API_KEY: 'k', DRIVE_ROOT_ID: 'root' }, created = [];
const R = (code, obj) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(obj) });
const ctx = { console,
  PropertiesService: { getScriptProperties: () => ({ getProperties: () => props }) },
  UrlFetchApp: { fetch: (url, o) => { if (url.includes('accounts:lookup')) { const t = JSON.parse(o.payload).idToken; return users[t] || t === 'ux' ? R(200, { users: [{ localId: t }] }) : R(400, {}); }
    const uid = o.headers.Authorization.split(' ')[1], path = url.split('/documents/')[1], [c, id] = path.split('/');
    if (c === 'users') return id === uid ? R(200, { fields: enc(users[id]).mapValue.fields }) : R(403, {});
    if (c === 'tasks') return (tasksVisible[uid] || []).includes(id) ? R(200, { fields: {} }) : R(403, {});
    if (c === 'projects') return (projVisible[uid] || []).includes(id) ? R(200, { fields: enc(proj[id]).mapValue.fields }) : R(403, {}); return R(404, {}); } },
  DriveApp: { Access: { PRIVATE: 'P' }, Permission: { NONE: 'N' }, getFolderById: () => folder() },
  Utilities: { base64Decode: s => Buffer.from(s, 'base64'), base64Encode: b => Buffer.from(b).toString('base64'), newBlob: (b, m, n) => ({ b, m, n }) },
  ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'j' } }, SpreadsheetApp: {} };
function folder() { return { getFoldersByName: () => ({ hasNext: () => false }), createFolder: () => folder(), createFile: bl => { const f = { getId: () => 'F' + created.length, getName: () => bl.n, getSize: () => bl.b.length, getMimeType: () => bl.m, setSharing: (a) => { f.shared = a; } }; created.push(f); return f; }, getFiles: () => ({ hasNext: () => false }) }; }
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
console.log('File không chia sẻ công khai:', created.every(f => f.shared === 'P') ? 'ĐẠT' : 'SAI');
props = { ...props, FIREBASE_PROJECT_ID: 'arcotek-giaoviec' }; T('Trỏ nhầm project production', { idToken: 'u7', taskId: 'f1', name: 'a', data }, false);
console.log(`TỔNG ${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
