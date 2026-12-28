// GĐ 2.3.4 – Rules ẢNH CHỤP DANH MỤC VẬT TƯ (catalog/*): mọi tài khoản đang hoạt động đọc được; KHÔNG máy khách nào ghi được (chỉ script quản trị).
// Phép thử MỚI GĐ 2.3.4 – đếm RIÊNG.
import { EMU } from './lib/emu-host.mjs';
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from './lib/firestore-dau.mjs';   // GĐ 2.3.4.1: ghi kèm dấu thay đổi máy chủ _u như mã web
const PROFILE = { u1: 'bgd', u10: 'sysadmin', u3: 'tc', u9: 'kho', u7: 'kt' }; let env;
async function seed() { await env.clearFirestore(); await env.withSecurityRulesDisabled(async ctx => { const db = ctx.firestore();
  for (const [u, p] of Object.entries(PROFILE)) await setDoc(doc(db, 'users', u), { name: u, profile: p, grants: {}, active: true });
  await setDoc(doc(db, 'users', 'ux'), { name: 'khóa', profile: 'kho', grants: {}, active: false });
  await setDoc(doc(db, 'catalog', 'vattu'), { at: 1, parts: 1, n: 1 }); await setDoc(doc(db, 'catalog', 'vattu-1'), { items: { i1: { code: 'VT1', name: 'Ống', unit: 'm', qty: 3 } } }); }); }
const DB = u => env.authenticatedContext(u).firestore();
before(async () => { env = await initializeTestEnvironment({ projectId: process.env.TEST_PROJECT || 'demo-arcotek-danhmuc', firestore: { rules: readFileSync('firestore.rules', 'utf8'), ...EMU() } }); });
after(async () => { await env.cleanup(); });
for (const u of Object.keys(PROFILE)) test(`C01 ${u} · Đọc ảnh chụp danh mục → cho phép`, async () => { await seed(); await assertSucceeds(getDoc(doc(DB(u), 'catalog', 'vattu-1'))); });
test('C02 Tài khoản bị khóa đọc ảnh chụp → chặn', async () => { await seed(); await assertFails(getDoc(doc(DB('ux'), 'catalog', 'vattu'))); });
for (const u of ['u1', 'u10', 'u9']) test(`C03 ${u} · Máy khách ghi / sửa / xóa ảnh chụp (kể cả Thủ kho, BGĐ, quản trị) → chặn`, async () => { await seed();
  await assertFails(setDoc(doc(DB(u), 'catalog', 'vattu-2'), { items: {} })); await assertFails(updateDoc(doc(DB(u), 'catalog', 'vattu'), { at: 2 })); await assertFails(deleteDoc(doc(DB(u), 'catalog', 'vattu-1'))); });
