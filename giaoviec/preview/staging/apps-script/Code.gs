/**
 * ARCOTEK – Apps Script lưu file BẢN THỬ NGHIỆM (STAGING) – GĐ 2.3. KHÔNG thay bản đang chạy.
 * Triển khai thành một Apps Script RIÊNG, dưới tài khoản thử nghiệm, trỏ tới project Firebase STAGING và thư mục Drive STAGING.
 *
 * Kiểm soát (mọi yêu cầu):
 *  1. Xác thực: idToken Firebase phải hợp lệ (Identity Toolkit accounts:lookup) → uid.
 *  2. Tài khoản: đọc users/{uid} BẰNG CHÍNH idToken của người dùng (Firestore REST) → phải active; lấy profile + grants.
 *  3. Phạm vi: đọc tasks/{taskId} hoặc projects/{projectId} BẰNG idToken người dùng → Firestore Rules quyết định có được xem hay không.
 *     Ghi file vào hồ sơ công trình: thêm kiểm tra quyền proj.edit / fin.docs.edit theo PermModel.gs (sinh từ perm-model.js).
 *  4. Drive: chỉ trong thư mục gốc STAGING (Script Property DRIVE_ROOT_ID); file KHÔNG chia sẻ công khai; tải về qua script (≤ 10 MB).
 *  6. GĐ 2.3.1: tải file LỚN theo từng phần (phiên tải lên có thể tiếp tục của Drive API, ≤ 2 GB/file, mỗi phần ≤ 8 MB);
 *     gửi email thông báo (MailApp) tới đúng người liên quan, đọc email người nhận bằng token người gửi (Rules quyết định);
 *     kiemTraQuyenDrive(): liệt kê file / thư mục bị chia sẻ công khai hoặc ra ngoài trong thư mục STAGING.
 *  7. GĐ 2.3.3 – KHÓA KÊNH GHI KHI BẢO TRÌ / CHỐT SỔ: đọc system/bao_tri bằng idToken người dùng; cờ active → từ chối upload / init / chunk /
 *     finish / notify (chỉ cho list / download). Không đọc được cờ → coi như đang khóa (an toàn), trừ khi tài liệu chưa từng tạo (404).
 *  8. GĐ 2.3.3 – THƯ MỤC THEO MÃ CÔNG TRÌNH + LOẠI HỒ SƠ: CT-<mã>/<loại> (CAD, PDF, thiết kế, thẩm định, thi công, nghiệm thu, hình ảnh;
 *     hợp đồng, phụ lục, báo giá, hóa đơn, chứng từ = HỒ SƠ TÀI CHÍNH → cần fin.docs.view / fin.docs.edit). 'quota': dung lượng Drive (BGĐ / quản trị).
 *     Nhật ký ghi cả tải lên, tải xuống, danh sách, gửi thư, từ chối (kèm tên tệp / mã tệp / kích thước).
 *  5. Nhật ký: mỗi yêu cầu ghi 1 dòng vào sheet LOG_SHEET_ID (nếu đặt) – thời gian, uid, hành động, đối tượng, kết quả.
 *
 * Script Properties cần đặt (Project Settings → Script properties) – KHÔNG ghi vào mã, KHÔNG gửi qua chat:
 *   FIREBASE_PROJECT_ID = arcotek-giaoviec-staging   (bắt buộc khác 'arcotek-giaoviec')
 *   FIREBASE_API_KEY    = Web API key của project STAGING (khóa công khai của web app, không phải khóa bí mật)
 *   DRIVE_ROOT_ID       = ID thư mục Drive "ARCOTEK-STAGING-FILES"
 *   LOG_SHEET_ID        = (tùy chọn) ID Google Sheet nhật ký
 */
var MAX_INLINE = 10 * 1024 * 1024;   // file nhỏ gửi 1 lần; file lớn dùng init / chunk / finish

function doPost(e) {
  var out;
  try { out = handle_(JSON.parse(e.postData.contents || '{}')); }
  catch (err) { out = { error: String(err && err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function cfg_() {
  var p = PropertiesService.getScriptProperties().getProperties();
  if (!p.FIREBASE_PROJECT_ID || !p.FIREBASE_API_KEY || !p.DRIVE_ROOT_ID) throw new Error('Thiếu Script Properties.');
  if (p.FIREBASE_PROJECT_ID === 'arcotek-giaoviec') throw new Error('Bản STAGING không được trỏ tới project production.');
  return p;
}

function handle_(b) {
  var C = cfg_(), who = verify_(C, b.idToken), u = fsGet_(C, b.idToken, 'users/' + who.uid);
  if (!u.ok) return deny_(C, who, b, 'Không đọc được tài khoản');
  var me = u.data; me.uid = who.uid;
  if (me.active !== true) return deny_(C, who, b, 'Tài khoản bị khóa');
  var act = b.action || 'upload', WRITES = { upload: 1, init: 1, chunk: 1, finish: 1, notify: 1 };
  if (act === 'quota') { if (['bgd', 'sysadmin'].indexOf(me.profile) < 0) return deny_(C, who, b, 'Chỉ BGĐ / quản trị xem dung lượng');
    var q = quota_(C); log_(C, who, b, 'OK'); return q; }
  if (WRITES[act]) { var mt = maint_(C, b.idToken); if (mt.locked) return deny_(C, who, b, mt.why); }
  var target = scope_(C, b, me);
  if (!target.ok) return deny_(C, who, b, target.why);
  var folder = folderFor_(C, target.key), res;
  switch (b.action || 'upload') {
    case 'upload': res = upload_(folder, b); break;
    case 'list': res = { files: list_(folder) }; break;
    case 'download': res = download_(folder, b.fileId); break;
    case 'notify': res = notify_(C, b, me, target); break;
    case 'init': res = initUpload_(C, folder, b); break;          // file lớn: mở phiên tải lên
    case 'chunk': res = chunk_(C, folder, b); break;              // file lớn: gửi 1 phần
    case 'finish': res = finish_(folder, b); break;               // file lớn: xác nhận + đặt quyền riêng tư
    default: return deny_(C, who, b, 'Hành động không hỗ trợ ở bản thử nghiệm');
  }
  log_(C, who, b, 'OK'); return res;
}

/** 1. Xác thực idToken bằng Identity Toolkit (không cần khóa bí mật) */
function verify_(C, idToken) {
  if (!idToken) throw new Error('Chưa đăng nhập.');
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(C.FIREBASE_API_KEY),
    { method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: idToken }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Phiên đăng nhập không hợp lệ.');
  var j = JSON.parse(r.getContentText()); if (!j.users || !j.users.length) throw new Error('Phiên đăng nhập không hợp lệ.');
  return { uid: j.users[0].localId, email: j.users[0].email || '' };
}

/** 7. Cờ bảo trì / chốt sổ: active → khóa mọi thao tác ghi tệp và gửi thư */
function maint_(C, idToken) {
  var r = UrlFetchApp.fetch(fsBase_(C) + 'system/bao_tri', { headers: { Authorization: 'Bearer ' + idToken }, muteHttpExceptions: true }), code = r.getResponseCode();
  if (code === 404) return { locked: false };
  if (code !== 200) return { locked: true, why: 'Không kiểm tra được trạng thái bảo trì – tạm khóa tải lên / gửi thư' };
  var d = decode_(JSON.parse(r.getContentText()).fields || {});
  return d.active === true ? { locked: true, why: 'Hệ thống đang ' + (d.mode === 'chot-so' ? 'chốt sổ' : 'bảo trì') + ' – tạm khóa tải lên / gửi thư' } : { locked: false };
}
/** Địa chỉ Firestore REST (FIRESTORE_REST_BASE chỉ dùng khi diễn tập với Emulator) */
function fsBase_(C) { return (C.FIRESTORE_REST_BASE || 'https://firestore.googleapis.com/v1/') + 'projects/' + C.FIREBASE_PROJECT_ID + '/databases/(default)/documents/'; }
/** 2–3. Đọc Firestore BẰNG idToken người dùng → Rules của project quyết định */
function fsGet_(C, idToken, path) {
  var r = UrlFetchApp.fetch(fsBase_(C) + path,
    { headers: { Authorization: 'Bearer ' + idToken }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return { ok: false, code: r.getResponseCode() };
  return { ok: true, data: decode_(JSON.parse(r.getContentText()).fields || {}) };
}
function decode_(f) { var o = {}; for (var k in f) o[k] = val_(f[k]); return o; }
function val_(v) {
  if ('stringValue' in v) return v.stringValue; if ('booleanValue' in v) return v.booleanValue; if ('integerValue' in v) return +v.integerValue;
  if ('doubleValue' in v) return v.doubleValue; if ('nullValue' in v) return null; if ('mapValue' in v) return decode_(v.mapValue.fields || {});
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(val_); if ('timestampValue' in v) return v.timestampValue; return null;
}

function scope_(C, b, me) {
  if (b.taskId) {
    var t = fsGet_(C, b.idToken, 'tasks/' + b.taskId);               // Rules: chỉ người được xem việc / đơn mới đọc được
    return t.ok ? { ok: true, key: 'tasks/' + b.taskId } : { ok: false, why: 'Không có quyền với công việc / đơn này' };
  }
  if (b.projectId) {
    var p = fsGet_(C, b.idToken, 'projects/' + b.projectId); if (!p.ok) return { ok: false, why: 'Không có quyền xem công trình' };
    p.data.id = b.projectId;
    var cat = b.cat || (b.folder === 'fin' ? 'chungtu' : 'khac'); if (!CATS[cat]) return { ok: false, why: 'Loại hồ sơ không hợp lệ: ' + cat };
    var fin = FIN_CATS.indexOf(cat) >= 0, act2 = b.action || 'upload', writing = { upload: 1, init: 1, chunk: 1, finish: 1 }[act2];
    var need = fin ? 'fin.docs.edit' : 'proj.edit';                      // ghi hồ sơ công trình / hồ sơ tài chính
    if (writing && !PermModel.capCheck(me, need, p.data, me.uid)) return { ok: false, why: 'Thiếu quyền ' + need };
    if (fin && !PermModel.capCheck(me, 'fin.docs.view', p.data, me.uid)) return { ok: false, why: 'Thiếu quyền fin.docs.view' };
    return { ok: true, key: 'CT-' + String(p.data.code || b.projectId).replace(/[^A-Za-z0-9_-]/g, '') + '/' + CATS[cat] };
  }
  return { ok: false, why: 'Thiếu taskId / projectId' };
}

var CATS = { cad: '01-CAD', pdf: '02-PDF', thietke: '03-Thiet-ke', thamdinh: '04-Tham-dinh', thicong: '05-Thi-cong', nghiemthu: '06-Nghiem-thu', hinhanh: '07-Hinh-anh',
  hopdong: '10-Hop-dong', phuluc: '11-Phu-luc', baogia: '12-Bao-gia', hoadon: '13-Hoa-don', chungtu: '14-Chung-tu', khac: '99-Khac' };
var FIN_CATS = ['hopdong', 'phuluc', 'baogia', 'hoadon', 'chungtu'];
/** Dung lượng: tài khoản Drive (đã dùng / hạn mức) + thư mục gốc hệ thống (duyệt tối đa 5.000 tệp để không quá giờ chạy) */
function quota_(C) { var root = DriveApp.getFolderById(C.DRIVE_ROOT_ID), n = 0, size = 0, stack = [root];
  while (stack.length && n < 5000) { var f = stack.pop(), it = f.getFiles(); while (it.hasNext() && n < 5000) { size += it.next().getSize(); n++; } var sub = f.getFolders(); while (sub.hasNext()) stack.push(sub.next()); }
  return { used: DriveApp.getStorageUsed(), limit: DriveApp.getStorageLimit(), root: size, files: n, partial: n >= 5000 }; }
/** 4. Drive – chỉ trong thư mục STAGING; không chia sẻ công khai */
function folderFor_(C, key) {
  var f = DriveApp.getFolderById(C.DRIVE_ROOT_ID);
  key.split('/').forEach(function (part) { var it = f.getFoldersByName(part); f = it.hasNext() ? it.next() : f.createFolder(part); });
  return f;
}
function upload_(folder, b) {
  if (!b.name || !b.data) throw new Error('Thiếu tên hoặc nội dung file.');
  var bytes = Utilities.base64Decode(b.data); if (bytes.length > MAX_INLINE) throw new Error('Bản thử nghiệm chỉ nhận file ≤ 10 MB.');
  var file = folder.createFile(Utilities.newBlob(bytes, b.mime || 'application/octet-stream', b.name));
  file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  return { id: file.getId(), name: file.getName(), size: file.getSize(), mime: file.getMimeType() };
}
function list_(folder) { var out = [], it = folder.getFiles(); while (it.hasNext()) { var f = it.next(); out.push({ id: f.getId(), name: f.getName(), size: f.getSize() }); } return out; }
function download_(folder, fileId) {
  var it = folder.getFiles(); while (it.hasNext()) { var f = it.next(); if (f.getId() === fileId) {   // chỉ file nằm trong thư mục của đối tượng đã được kiểm quyền
    if (f.getSize() > MAX_INLINE) throw new Error('File > 10 MB: bản thử nghiệm chưa hỗ trợ tải về.');
    return { name: f.getName(), mime: f.getMimeType(), data: Utilities.base64Encode(f.getBlob().getBytes()) }; } }
  throw new Error('File không thuộc thư mục này.');
}

/** 6a. File lớn – phiên tải lên có thể tiếp tục (Drive API v3). Phiên gắn với đúng thư mục đã kiểm quyền. */
var CHUNK_MAX = 8 * 1024 * 1024, FILE_MAX = 2 * 1024 * 1024 * 1024;
function initUpload_(C, folder, b) {
  if (!b.name || !(b.size > 0) || b.size > FILE_MAX) throw new Error('Kích thước file không hợp lệ (tối đa 2 GB).');
  var r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true', {
    method: 'post', contentType: 'application/json; charset=UTF-8', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': b.mime || 'application/octet-stream', 'X-Upload-Content-Length': String(b.size) },
    payload: JSON.stringify({ name: b.name, parents: [folder.getId()] }) });
  if (r.getResponseCode() !== 200) throw new Error('Không mở được phiên tải lên (' + r.getResponseCode() + ').');
  var url = r.getHeaders().Location || r.getHeaders().location, sid = Utilities.getUuid();
  CacheService.getScriptCache().put('up_' + sid, JSON.stringify({ url: url, size: b.size, folder: folder.getId() }), 6 * 3600);
  return { session: sid, chunk: CHUNK_MAX };
}
function chunk_(C, folder, b) {
  var st = JSON.parse(CacheService.getScriptCache().get('up_' + b.session) || 'null');
  if (!st || st.folder !== folder.getId()) throw new Error('Phiên tải lên không hợp lệ hoặc đã hết hạn.');
  var bytes = Utilities.base64Decode(b.data); if (bytes.length > CHUNK_MAX) throw new Error('Mỗi phần tối đa 8 MB.');
  var end = b.offset + bytes.length - 1;
  var r = UrlFetchApp.fetch(st.url, { method: 'put', muteHttpExceptions: true, payload: bytes, headers: { 'Content-Range': 'bytes ' + b.offset + '-' + end + '/' + st.size } });
  var code = r.getResponseCode();
  if (code === 308) { var rg = r.getHeaders().Range || r.getHeaders().range || ''; return { next: rg ? +rg.split('-')[1] + 1 : b.offset + bytes.length }; }
  if (code === 200 || code === 201) { var j = JSON.parse(r.getContentText()); return { done: true, id: j.id }; }
  throw new Error('Tải phần thất bại (' + code + ') – có thể gửi lại phần này.');
}
function finish_(folder, b) {
  var f = DriveApp.getFileById(b.fileId), ps = f.getParents(), inFolder = false; while (ps.hasNext()) if (ps.next().getId() === folder.getId()) inFolder = true;
  if (!inFolder) throw new Error('File không thuộc thư mục đã kiểm quyền.');
  f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  return { id: f.getId(), name: f.getName(), size: f.getSize(), mime: f.getMimeType() };
}
/** 6b. Email: chỉ gửi tới thành viên của việc / đơn (đọc bằng token người gửi → Rules quyết định); người nhận phải còn hoạt động */
function notify_(C, b, me, target) {
  if (!b.taskId) throw new Error('Thiếu taskId.');
  var t = fsGet_(C, b.idToken, 'tasks/' + b.taskId).data, to = (b.to || t.memberUids || []).filter(function (u) { return (t.memberUids || []).indexOf(u) >= 0 && u !== me.uid; });
  var sent = 0, title = t.title || 'Công việc', link = (b.link || '').indexOf('https://arcotek.vn/') === 0 ? b.link : '';
  to.slice(0, 20).forEach(function (uid) { var u = fsGet_(C, b.idToken, 'users/' + uid); if (!u.ok || u.data.active !== true || !u.data.email) return;
    MailApp.sendEmail({ to: u.data.email, subject: '[ARCOTEK – THỬ NGHIỆM] ' + title, htmlBody: '<p>' + (me.name || 'Một đồng nghiệp') + ' vừa cập nhật: <b>' + title.replace(/</g, '&lt;') + '</b></p>' + (link ? '<p><a href="' + link + '">Mở công việc</a></p>' : '') + '<p style="color:#888">Email từ môi trường thử nghiệm.</p>' }); sent++; });
  return { sent: sent, quota: MailApp.getRemainingDailyQuota() };
}
/** 6c. Chạy tay trong trình soạn Apps Script: báo cáo quyền chia sẻ trong thư mục STAGING (không sửa gì) */
function kiemTraQuyenDrive() {
  var C = cfg_(), out = [], walk = function (f, path) {
    var fi = f.getFiles(); while (fi.hasNext()) { var x = fi.next(), a = x.getSharingAccess(); if (a !== DriveApp.Access.PRIVATE) out.push([path + '/' + x.getName(), String(a), String(x.getSharingPermission())]);
      x.getEditors().concat(x.getViewers()).forEach(function (u) { if (!/@arcotek\.vn$|vubaoanhcspccc@gmail\.com$/.test(u.getEmail())) out.push([path + '/' + x.getName(), 'chia sẻ cho', u.getEmail()]); }); }
    var di = f.getFolders(); while (di.hasNext()) { var d = di.next(); if (d.getSharingAccess() !== DriveApp.Access.PRIVATE) out.push([path + '/' + d.getName() + '/', String(d.getSharingAccess()), '']); walk(d, path + '/' + d.getName()); } };
  walk(DriveApp.getFolderById(C.DRIVE_ROOT_ID), 'ARCOTEK-STAGING-FILES');
  Logger.log(out.length ? 'CẢNH BÁO – ' + out.length + ' mục chia sẻ ngoài phạm vi:\n' + out.map(function (r) { return r.join(' | '); }).join('\n') : 'ĐẠT – không có file / thư mục chia sẻ công khai hoặc ra ngoài.');
  return out;
}

/** 5. Nhật ký */
function log_(C, who, b, result) {
  if (!C.LOG_SHEET_ID) return;
  try { SpreadsheetApp.openById(C.LOG_SHEET_ID).getSheets()[0].appendRow([new Date(), who.uid, who.email, b.action || 'upload', b.taskId || b.projectId || '', b.cat || b.folder || '', b.name || b.fileId || '', b.size || '', result]); } catch (e) {}
}
function deny_(C, who, b, why) { log_(C, who, b, 'TỪ CHỐI: ' + why); return { error: why }; }
