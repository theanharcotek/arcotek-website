// GĐ 2.3.4 – Kiểm thử Rules NHẬT KÝ XÓA (_xoa / tombstone có phiên bản) – Firestore Emulator, project demo-*.
// Mọi lệnh xóa của máy khách phải kèm _xoa/{đường dẫn '/'→'~'} trong CÙNG lô ghi; tombstone không thể tạo giả để che dữ liệu.
// Phép thử MỚI của GĐ 2.3.4 – đếm RIÊNG, không gộp vào 987 phép thử cũ.
import { EMU } from './lib/emu-host.mjs';
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, deleteDoc, writeBatch, serverTimestamp, increment, Timestamp } from './lib/firestore-dau.mjs';   // GĐ 2.3.4.1: ghi kèm dấu thay đổi máy chủ _u như mã web
const PROFILE = { u1: 'bgd', u10: 'sysadmin', u3: 'tc', u9: 'kho', u7: 'kt', u4: 'tk' };
let env;
async function seed() {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => { const db = ctx.firestore(), S = (p, d) => setDoc(doc(db, ...p.split('/')), d);
    for (const [uid, profile] of Object.entries(PROFILE)) await S('users/' + uid, { name: uid, profile, grants: {}, active: true });
    await S('users/ux', { name: 'khóa', profile: 'bgd', grants: {}, active: false });
    await S('projects/p0', { name: 'CT', team: { pm: 'u1' }, memberUids: ['u1', 'u3'] });
    await S('tasks/t1', { title: 'việc', memberUids: ['u3'], projectId: 'p0' });
    await S('tasks/t2', { title: 'việc 2', memberUids: ['u3'] });
    await S('tasks/f1', { kind: 'form', formType: 'mua', memberUids: ['u3'], completedAt: 1 });            // đơn đã duyệt – không xóa được
    await S('templates/tp1', { name: 'mẫu' });
    await S('chats/g1', { type: 'group', name: 'nhóm', createdBy: 'u3', memberUids: ['u3', 'u9'] });
    await S('chats/g1/messages/m1', { uid: 'u3', text: 'chào', t: 1 });
    await S('items/i1', { name: 'ống', qty: 0 });
  });
}
const DB = uid => env.authenticatedContext(uid).firestore();
const key = p => p.replace(/\//g, '~');
const tombData = (uid, p, o = {}) => ({ path: p, col: p.split('/')[0], by: uid, deletedAt: serverTimestamp(), ver: increment(1), ...o });
const delWithTomb = (db, uid, p, o = {}, tk = key(p)) => { const b = writeBatch(db); b.delete(doc(db, ...p.split('/'))); b.set(doc(db, '_xoa', tk), tombData(uid, p, o), { merge: true }); return b.commit(); };
const exists = async p => { let r; await env.withSecurityRulesDisabled(async ctx => { r = (await getDoc(doc(ctx.firestore(), ...p.split('/')))).exists(); }); return r; };
const tomb = async p => { let r; await env.withSecurityRulesDisabled(async ctx => { const s = await getDoc(doc(ctx.firestore(), '_xoa', key(p))); r = s.exists() ? s.data() : null; }); return r; };
before(async () => { env = await initializeTestEnvironment({ projectId: process.env.TEST_PROJECT || 'demo-arcotek-xoa', firestore: { rules: readFileSync('firestore.rules', 'utf8'), ...EMU() } }); });
after(async () => { await env.cleanup(); });

test('X01 Xóa việc KHÔNG kèm nhật ký xóa → chặn (BGĐ có quyền xóa)', async () => { await seed(); await assertFails(deleteDoc(doc(DB('u1'), 'tasks', 't1'))); });
test('X02 Xóa việc KÈM nhật ký xóa cùng lô → cho phép; tombstone ver=1, by, path đúng', async () => {
  await seed(); await assertSucceeds(delWithTomb(DB('u1'), 'u1', 'tasks/t1'));
  const t = await tomb('tasks/t1'); if (!t || t.ver !== 1 || t.by !== 'u1' || t.path !== 'tasks/t1' || !(t.deletedAt instanceof Timestamp)) throw Error('tombstone sai ' + JSON.stringify(t));
  if (await exists('tasks/t1')) throw Error('việc vẫn còn'); });
test('X03 Tạo tombstone GIẢ cho tài liệu vẫn còn (không xóa) → chặn', async () => { await seed(); await assertFails(setDoc(doc(DB('u1'), '_xoa', key('tasks/t1')), tombData('u1', 'tasks/t1'))); });
test('X04 Tombstone cho tài liệu KHÔNG tồn tại → chặn', async () => { await seed(); await assertFails(setDoc(doc(DB('u1'), '_xoa', key('tasks/khong')), tombData('u1', 'tasks/khong'))); });
test('X05 Tombstone sai khóa (khóa ≠ đường dẫn) → chặn cả lô', async () => { await seed(); await assertFails(delWithTomb(DB('u1'), 'u1', 'tasks/t1', {}, 'tasks~t2')); });
test('X06 Tombstone ghi tên người khác (by ≠ người xóa) → chặn', async () => { await seed(); await assertFails(delWithTomb(DB('u1'), 'u1', 'tasks/t1', { by: 'u3' })); });
test('X07 deletedAt do máy khách tự đặt (không phải giờ máy chủ) → chặn', async () => { await seed(); await assertFails(delWithTomb(DB('u1'), 'u1', 'tasks/t1', { deletedAt: Timestamp.fromMillis(1) })); });
test('X08 Kèm tombstone nhưng KHÔNG có quyền xóa (NV thi công xóa việc) → chặn', async () => { await seed(); await assertFails(delWithTomb(DB('u3'), 'u3', 'tasks/t2')); });
test('X09 Kèm tombstone nhưng đơn đã duyệt → chặn (quy tắc cũ giữ nguyên)', async () => { await seed(); await assertFails(delWithTomb(DB('u1'), 'u1', 'tasks/f1')); });
test('X10 Máy khách đọc nhật ký xóa → chặn (cả quản trị)', async () => { await seed(); await delWithTomb(DB('u1'), 'u1', 'tasks/t1'); await assertFails(getDoc(doc(DB('u10'), '_xoa', key('tasks/t1')))); });
test('X11 Máy khách xóa / sửa nhật ký xóa → chặn', async () => { await seed(); await delWithTomb(DB('u1'), 'u1', 'tasks/t1');
  await assertFails(deleteDoc(doc(DB('u1'), '_xoa', key('tasks/t1'))));
  await assertFails(setDoc(doc(DB('u1'), '_xoa', key('tasks/t1')), { path: 'tasks/t1', col: 'tasks', by: 'u1', deletedAt: serverTimestamp(), ver: 7 })); });
test('X12 Xóa – tạo lại cùng ID – xóa lần 2 → tombstone ver=2 (có phiên bản)', async () => { await seed(); await assertSucceeds(delWithTomb(DB('u1'), 'u1', 'tasks/t1'));
  await env.withSecurityRulesDisabled(async ctx => setDoc(doc(ctx.firestore(), 'tasks', 't1'), { title: 'tạo lại', memberUids: ['u3'], projectId: 'p0' }));
  await assertSucceeds(delWithTomb(DB('u1'), 'u1', 'tasks/t1')); const t = await tomb('tasks/t1'); if (t.ver !== 2) throw Error('ver ' + t.ver); });
test('X13 Xóa mẫu quy trình kèm tombstone (quyền tpl.edit) → cho phép; thiếu tombstone → chặn', async () => { await seed();
  await assertFails(deleteDoc(doc(DB('u1'), 'templates', 'tp1'))); await assertSucceeds(delWithTomb(DB('u1'), 'u1', 'templates/tp1')); });
test('X14 Người tạo nhóm chat xóa nhóm kèm tombstone → cho phép; người khác → chặn', async () => { await seed();
  await assertFails(delWithTomb(DB('u9'), 'u9', 'chats/g1')); await assertSucceeds(delWithTomb(DB('u3'), 'u3', 'chats/g1')); });
test('X15 Quản trị xóa tin nhắn kèm tombstone → cho phép; thiếu → chặn', async () => { await seed();
  await assertFails(deleteDoc(doc(DB('u10'), 'chats', 'g1', 'messages', 'm1'))); await assertSucceeds(delWithTomb(DB('u10'), 'u10', 'chats/g1/messages/m1')); });
test('X16 Tài khoản bị khóa ghi tombstone → chặn', async () => { await seed(); await assertFails(delWithTomb(DB('ux'), 'ux', 'tasks/t1')); });
test('X17 Danh mục vật tư vẫn KHÔNG xóa được kể cả có tombstone (giữ quy tắc cũ)', async () => { await seed(); await assertFails(delWithTomb(DB('u9'), 'u9', 'items/i1')); });
test('X18 Tombstone thêm trường lạ → chặn', async () => { await seed(); await assertFails(delWithTomb(DB('u1'), 'u1', 'tasks/t1', { ghiChu: 'x' })); });
