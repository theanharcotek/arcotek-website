// GĐ 2.3.4.1 – Kiểm thử Rules TRẠNG THÁI CÔNG TRÌNH (danh mục chuẩn sinh từ giaoviec/project-status.js). Firestore Emulator, project demo-*.
// QA GĐ 2.3.4: dữ liệu mẫu ghi 'dang-thi-cong' làm hỏng giao diện. Chặn ghi mã lạ MỚI; tài liệu cũ mang mã lạ vẫn sửa được trường khác (không tự đổi trạng thái).
import { EMU } from './lib/emu-host.mjs';
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc } from './lib/firestore-dau.mjs';
import { PROJECT_STATUS_CODES } from './model/project-status.js';
let env;
async function seed() { await env.clearFirestore(); await env.withSecurityRulesDisabled(async ctx => { const db = ctx.firestore(), S = (p, d) => setDoc(doc(db, ...p.split('/')), d);
  await S('users/u1', { name: 'u1', profile: 'bgd', grants: {}, active: true }); await S('projects/p0', { name: 'CT', status: 'active', team: { pm: 'u1' }, memberUids: ['u1'] });
  await S('projects/pcu', { name: 'CT cũ', status: 'dang-thi-cong', team: { pm: 'u1' }, memberUids: ['u1'] }); }); }
const DB = u => env.authenticatedContext(u).firestore();
before(async () => { env = await initializeTestEnvironment({ projectId: process.env.TEST_PROJECT || 'demo-arcotek-trangthai', firestore: { rules: readFileSync('firestore.rules', 'utf8'), ...EMU() } }); });
after(async () => { await env.cleanup(); });
test('S01 Tạo công trình với mã trạng thái LẠ (dang-thi-cong) → chặn', async () => { await seed(); await assertFails(setDoc(doc(DB('u1'), 'projects', 'n1'), { name: 'x', status: 'dang-thi-cong', memberUids: ['u1'] })); });
test('S02 Tạo công trình với MỌI mã chuẩn của project-status.js → cho phép', async () => { await seed(); for (const st of PROJECT_STATUS_CODES) await assertSucceeds(setDoc(doc(DB('u1'), 'projects', 'n_' + st), { name: 'x', status: st, memberUids: ['u1'] })); });
test('S03 Đổi trạng thái sang mã lạ → chặn; sang mã chuẩn → cho phép', async () => { await seed(); await assertFails(updateDoc(doc(DB('u1'), 'projects', 'p0'), { status: 'xong' })); await assertSucceeds(updateDoc(doc(DB('u1'), 'projects', 'p0'), { status: 'done' })); });
test('S04 Công trình CŨ mang mã lạ: sửa trường khác (giữ nguyên trạng thái) → cho phép; chuẩn hóa sang mã chuẩn → cho phép', async () => { await seed();
  await assertSucceeds(updateDoc(doc(DB('u1'), 'projects', 'pcu'), { name: 'CT cũ (đổi tên)' })); await assertSucceeds(updateDoc(doc(DB('u1'), 'projects', 'pcu'), { status: 'active' })); });
