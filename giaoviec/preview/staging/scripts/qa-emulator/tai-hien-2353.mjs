// GĐ 2.3.5.3 – TÁI HIỆN (trước sửa) lỗi E1 tài chính QA 2.3.5.2 TRÊN FIRESTORE GIẢ LẬP (không có Emulator trong môi trường Claude):
//   TR-1  dữ liệu thử của rules.taichinh (taoDuLieu, KHÔNG theo_doi / _u) → saoLuuKhoiPhucEmu dừng 'chua-bat-theo-doi' (đúng lỗi TCH-R ×8, DC-R, DC-T)
//   TR-2  cùng dữ liệu qua hoanThienSeed (seed thật) → khôi phục mã 0, đủ tài liệu
//   TR-3  ca THIẾU CẤU HÌNH giữ riêng: theo_doi batBuoc=false → dừng đúng mã chua-bat-theo-doi, đích KHÔNG bị ghi
//   TR-4  DC-W: taoViec thiếu project → SDK ném ĐỒNG BỘ (trước Promise) → assert.rejects(promise) cũ không bắt được; assert.rejects(async () => …) bắt được
// Chạy: FIRESTORE_EMULATOR_HOST=127.0.0.1:1 node --import ./gia-lap/dang-ky.mjs qa-emulator/tai-hien-2353.mjs   (PASS MÔ PHỎNG – không thay kết quả Emulator)
import assert from 'node:assert';
import { FieldValue } from 'firebase-admin/firestore';
import { taoDuLieu, taoViec, hoanThienSeed } from '../full-dr/du-lieu-pccc.mjs';
import { saoLuuKhoiPhucEmu, adminDb, dichTrong } from './sao-luu-emu.mjs';
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:1';
const U = () => FieldValue.serverTimestamp(), kq = [];
const ca = async (ma, ten, f) => { try { const g = await f(); kq.push({ ma, ten, dat: true, ghiChu: g || '' }); console.log('PASS MÔ PHỎNG ' + ma + ' ' + ten + (g ? ' | ' + g : '')); } catch (e) { kq.push({ ma, ten, dat: false, loi: e.message }); console.log('FAIL ' + ma + ' ' + ten + ' | ' + e.message); } };
const nap = async (p, D) => { const db = adminDb(p); for (const [k, d] of D) await db.doc(k).set(d); };
const MOI = taoDuLieu({}).docs;
await ca('TR-1', 'dữ liệu thử KHÔNG theo_doi → khôi phục dừng chua-bat-theo-doi (tái hiện TCH-R/DC-R/DC-T)', async () => {
  await nap('demo-th-a', MOI); let e = null; try { await saoLuuKhoiPhucEmu({ nguon: 'demo-th-a', dich: 'demo-th-a-dich' }); } catch (x) { e = x; }
  assert.ok(e && /chua-bat-theo-doi/.test(e.message), 'không tái hiện được: ' + (e && e.message)); return 'lỗi: ' + e.message.slice(0, 60); });
await ca('TR-2', 'dữ liệu thử qua hoanThienSeed (= seed thật) → khôi phục mã 0, đủ tài liệu', async () => {
  const S = hoanThienSeed(MOI, U); await nap('demo-th-b', S); const r = await saoLuuKhoiPhucEmu({ nguon: 'demo-th-b', dich: 'demo-th-b-dich' });
  assert.strictEqual(r.exit, 0); assert.strictEqual(r.daGhi, S.size); return `${r.daGhi}/${S.size} tài liệu`; });
await ca('TR-3', 'THIẾU CẤU HÌNH (batBuoc=false) giữ riêng → dừng đúng mã, đích không bị ghi', async () => {
  const S = hoanThienSeed(MOI, U); S.set('system/theo_doi', { batBuoc: false, _u: U() }); await nap('demo-th-c', S); let e = null;
  try { await saoLuuKhoiPhucEmu({ nguon: 'demo-th-c', dich: 'demo-th-c-dich' }); } catch (x) { e = x; }
  assert.ok(e && /^chua-bat-theo-doi/.test(e.message)); assert.ok(await dichTrong('demo-th-c-dich'), 'đích bị ghi'); });
await ca('TR-4', 'DC-W: lỗi SDK ĐỒNG BỘ trước Promise – assert.rejects(promise) không bắt, assert.rejects(async fn) bắt', async () => {
  const [, t] = taoViec({ id: 'dcw', projectId: 'ACT-2027-001', title: 'dcw', assignerUid: 'u-qlct', assigneeUid: 'u-tk', buoc: [{ name: 'a' }], t0: 1 });
  assert.ok(Object.values(t).some(v => v === undefined), 'dữ liệu đối chứng phải có trường undefined');
  const setDocGia = d => { for (const [k, v] of Object.entries(d)) if (v === undefined) throw Object.assign(Error(`Function setDoc() called with invalid data. Unsupported field value: undefined (found in field ${k})`), { code: 'invalid-argument' }); return Promise.resolve(); };
  let cuBatDuoc = true; try { await assert.rejects(setDocGia({ ...t, budget: 1 }), /invalid-argument|undefined/); } catch (e) { cuBatDuoc = e.code === 'ERR_ASSERTION'; }
  assert.strictEqual(cuBatDuoc, false, 'cách cũ lại bắt được → không tái hiện');
  await assert.rejects(async () => setDocGia({ ...t, budget: 1 }), /invalid-argument|undefined/); return 'cũ: lỗi thoát ra ngoài assert; mới: bắt được'; });
const dat = kq.filter(x => x.dat).length; console.log(`TÁI HIỆN 2.3.5.3 (mô phỏng): ${dat}/${kq.length}`); process.exit(dat === kq.length ? 0 : 1);
