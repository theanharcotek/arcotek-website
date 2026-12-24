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
 *  5. Nhật ký: mỗi yêu cầu ghi 1 dòng vào sheet LOG_SHEET_ID (nếu đặt) – thời gian, uid, hành động, đối tượng, kết quả.
 *
 * Script Properties cần đặt (Project Settings → Script properties) – KHÔNG ghi vào mã, KHÔNG gửi qua chat:
 *   FIREBASE_PROJECT_ID = arcotek-giaoviec-staging   (bắt buộc khác 'arcotek-giaoviec')
 *   FIREBASE_API_KEY    = Web API key của project STAGING (khóa công khai của web app, không phải khóa bí mật)
 *   DRIVE_ROOT_ID       = ID thư mục Drive "ARCOTEK-STAGING-FILES"
 *   LOG_SHEET_ID        = (tùy chọn) ID Google Sheet nhật ký
 */
var MAX_INLINE = 10 * 1024 * 1024;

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
  var target = scope_(C, b, me);
  if (!target.ok) return deny_(C, who, b, target.why);
  var folder = folderFor_(C, target.key), res;
  switch (b.action || 'upload') {
    case 'upload': res = upload_(folder, b); break;
    case 'list': res = { files: list_(folder) }; break;
    case 'download': res = download_(folder, b.fileId); break;
    case 'notify': res = { sent: 0, note: 'Bản thử nghiệm không gửi email – chỉ ghi nhật ký.' }; break;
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

/** 2–3. Đọc Firestore BẰNG idToken người dùng → Rules của project quyết định */
function fsGet_(C, idToken, path) {
  var r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + C.FIREBASE_PROJECT_ID + '/databases/(default)/documents/' + path,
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
    var need = b.folder === 'fin' ? 'fin.docs.edit' : 'proj.edit';      // ghi hồ sơ công trình / hồ sơ tài chính
    if ((b.action || 'upload') === 'upload' && !PermModel.capCheck(me, need, p.data, me.uid)) return { ok: false, why: 'Thiếu quyền ' + need };
    if (b.folder === 'fin' && !PermModel.capCheck(me, 'fin.docs.view', p.data, me.uid)) return { ok: false, why: 'Thiếu quyền fin.docs.view' };
    return { ok: true, key: 'projects/' + b.projectId + (b.folder === 'fin' ? '/fin' : '') };
  }
  return { ok: false, why: 'Thiếu taskId / projectId' };
}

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

/** 5. Nhật ký */
function log_(C, who, b, result) {
  if (!C.LOG_SHEET_ID) return;
  try { SpreadsheetApp.openById(C.LOG_SHEET_ID).getSheets()[0].appendRow([new Date(), who.uid, who.email, b.action || 'upload', b.taskId || b.projectId || '', result]); } catch (e) {}
}
function deny_(C, who, b, why) { log_(C, who, b, 'TỪ CHỐI: ' + why); return { error: why }; }
