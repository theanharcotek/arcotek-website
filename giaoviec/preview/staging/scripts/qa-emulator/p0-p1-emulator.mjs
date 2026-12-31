// KIỂM P0 (cha ảo) + P1 (ngân sách) GĐ 2.3.4.3 TRÊN FIRESTORE EMULATOR THẬT – có KẾT LUẬN tự động, mã thoát khác 0 nếu vi phạm.
// Tái hiện cli.mjs / control.mjs / deep.mjs / quota.mjs của bên kiểm thử độc lập + ca bổ sung. Đi qua ĐƯỜNG RPC THẬT của SDK (ListDocuments showMissing có
// pageSize / pageToken, ListCollectionIds) – phần mà môi trường Claude CHƯA CHẠY được (tải Emulator bị chặn 403).
// Chạy: Emulator MỚI, TRỐNG ở 127.0.0.1:8094; trong thư mục staging/scripts:
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8094 node qa-emulator/p0-p1-emulator.mjs [--thu-muc /tmp/qa2343]
// Mã thoát 0 = mọi phép kiểm ĐẠT · 1 = có dòng KHÔNG ĐẠT. Không dùng mã 0 của lệnh khôi phục làm bằng chứng duy nhất: mọi ca so NGUỒN ↔ ĐÍCH từng đường dẫn.
// Chỉ project demo-*, dữ liệu giả. KHÔNG chạy với project thật.
import { getFirestore, FieldValue, FieldPath } from 'firebase-admin/firestore'; import { initializeApp } from 'firebase-admin/app';
import { spawnSync } from 'node:child_process'; import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { join, dirname, resolve } from 'node:path'; import { tmpdir } from 'node:os'; import { fileURLToPath } from 'node:url';
import { quetCauTruc, memStore, lietKeTrang } from '../sao-luu-lib.mjs';
const H = process.env.FIRESTORE_EMULATOR_HOST; if (!H) { console.error('Cần FIRESTORE_EMULATOR_HOST (Emulator trống)'); process.exit(2); }
const HERE = join(dirname(fileURLToPath(import.meta.url)), '..'), arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const OUT = resolve(arg('--thu-muc') || mkdtempSync(join(tmpdir(), 'qa2343-')));   // GĐ 2.3.5: chuẩn hóa NGAY khi đọc tham số (QA 2343: ./qa-out → qa-out/qa-out/quota ENOENT vì tiến trình con chạy với cwd=OUT) mkdirSync(OUT, { recursive: true });
const make = p => getFirestore(initializeApp({ projectId: p }, p)), U = () => FieldValue.serverTimestamp();
const KQ = []; const kiem = (ten, dk, ct = '') => { KQ.push({ ten, dat: !!dk, ct }); console.log((dk ? 'ĐẠT       ' : 'KHÔNG ĐẠT ') + ten + (ct ? ' | ' + ct : '')); };
const cli = (dir, file, a) => { const r = spawnSync(process.execPath, [join(HERE, file), ...a, '--thu-muc', dir], { encoding: 'utf8', cwd: OUT, env: process.env }); writeFileSync(join(OUT, 'log-' + Date.now() + '.txt'), a.join(' ') + '\n' + r.stdout + r.stderr); return r; };
const F1 = 'receipts/r/lines/ghost/evidence/f1';
async function kichBan(ten, seed, extraPaths = []) {
  const P = 'demo-2343-' + ten, db = make(P), d = make(P + '-dst'), dir = join(OUT, ten); mkdirSync(dir, { recursive: true });
  await db.doc('system/theo_doi').set({ batBuoc: true, tuLuc: U(), _u: U() }); await seed(db);
  const sl = k => cli(dir, 'sao-luu.mjs', ['--project', P, '--kieu', k]); const a = sl('quet-cau-truc'), b = sl('full'), c = sl('quet-cau-truc');
  const k = cli(dir, 'khoi-phuc.mjs', ['--project', P + '-dst', '--che-do', 'A', '--khac-project', '--ghi']);
  const paths = [F1, 'receipts/r/lines/a', ...extraPaths], thieu = [];
  for (const p of paths) { const s = (await db.doc(p).get()).exists, t = (await d.doc(p).get()).exists; if (s && !t) thieu.push(p); }
  const tt = [a.status, b.status, c.status, k.status].join('/');
  kiem(`${ten}: KHÔNG có "nguồn có – đích thiếu – mã 0"`, !(thieu.length && k.status === 0), `mã quét/full/quét/khôi phục = ${tt}; thiếu ở đích: ${thieu.join(', ') || 'không'}`);
  kiem(`${ten}: kiểm kê → sao lưu → kiểm kê → khôi phục ĐỦ (mã 0, đích có mọi đường dẫn)`, k.status === 0 && !thieu.length, (k.stdout.split('\n').find(l => /Kiểm theo đường dẫn/.test(l)) || '').trim());
  return { P, db, d, dir, k };
}
// 1) cli.mjs nguyên văn: cha ghost bị xóa trước quét
await kichBan('cli', async db => { await db.doc('receipts/r').set({ name: 'R', _u: U() }); await db.doc('receipts/r/lines/a').set({ amount: 123, _u: U() }); await db.doc(F1).set({ name: 'invoice', _u: U() });
  await db.doc('receipts/r/lines/ghost').set({ amount: 9, _u: U() }); await db.doc('receipts/r/lines/ghost').delete(); });
// 2) control.mjs: giữ cha
await kichBan('control', async db => { await db.doc('receipts/r').set({ name: 'R', _u: U() }); await db.doc('receipts/r/lines/a').set({ amount: 123, _u: U() }); await db.doc(F1).set({ name: 'invoice', _u: U() }); await db.doc('receipts/r/lines/ghost').set({ amount: 9, _u: U() }); });
// 3) deep.mjs: cha chưa từng tồn tại + 2 cấp cha ảo + nhóm lạ + cùng tên ở gốc
await kichBan('deep', async db => { await db.doc('receipts/r').set({ name: 'R', _u: U() }); await db.doc('receipts/r/lines/a').set({ amount: 123, _u: U() }); await db.doc(F1).set({ name: 'invoice', _u: U() });
  await db.doc('receipts/r/lines/g1/sub/g2/evidence/f2').set({ v: 2, _u: U() }); await db.doc('evidence/e4').set({ v: 4, _u: U() }); await db.doc('receipts/r/lines/a/scan/s1').set({ v: 1, _u: U() }); },
  ['receipts/r/lines/g1/sub/g2/evidence/f2', 'evidence/e4', 'receipts/r/lines/a/scan/s1']);
// 4) bản sao lập TRƯỚC khi biết nhánh (không quét trước) → kiểm kê sau mốc phải CHẶN trước khi ghi
{ const P = 'demo-2343-chua-biet', db = make(P), d = make(P + '-dst'), dir = join(OUT, 'chua-biet'); mkdirSync(dir, { recursive: true });
  await db.doc('system/theo_doi').set({ batBuoc: true, tuLuc: U(), _u: U() }); await db.doc('receipts/r/lines/a').set({ amount: 1, _u: U() }); await db.doc(F1).set({ n: 1, _u: U() });
  cli(dir, 'sao-luu.mjs', ['--project', P, '--kieu', 'full']); const q = cli(dir, 'sao-luu.mjs', ['--project', P, '--kieu', 'quet-cau-truc']); const k = cli(dir, 'khoi-phuc.mjs', ['--project', P + '-dst', '--che-do', 'A', '--khac-project', '--ghi']);
  const n = (await d.listCollections()).length; kiem('Bản sao chưa biết nhánh cha ảo: kiểm kê sau mốc → INCOMPLETE (mã 9), khôi phục CHẶN mã 3, đích KHÔNG bị ghi', q.status === 9 && k.status === 3 && n === 0, `kiểm kê mã ${q.status}, khôi phục mã ${k.status}, collection ở đích ${n}`); }
// 5) quota.mjs nguyên văn: 80 notes, --ngan-sach 25, nhiều lần – đo độc lập mỗi lệnh
{ const P = 'demo-2343-quota', db = make(P), dir = join(OUT, 'quota'); mkdirSync(dir, { recursive: true });
  await db.doc('system/theo_doi').set({ batBuoc: true, tuLuc: U(), _u: U() }); await db.doc('receipts/r').set({ name: 'R', _u: U() }); await db.doc(F1).set({ n: 1, _u: U() });
  const b = db.batch(); for (let i = 0; i < 80; i++) b.set(db.doc('receipts/r/notes/n' + i), { i, _u: U() }); await b.commit();
  const lan = []; let st; for (let i = 0; i < 40; i++) { const r = cli(dir, 'sao-luu.mjs', ['--project', P, '--kieu', 'quet-cau-truc', '--ngan-sach', '25']); st = r.status;
    const so = JSON.parse(readFileSync(join(dir, 'so-luot-doc.json'), 'utf8')), x = so.lan[so.lan.length - 1]; lan.push(x); if (st !== 7) break; }
  const vuot = lan.filter(x => x.luot > 25 || x.doDocLap > 25);
  kiem('quota.mjs: mọi lệnh ≤ 25 lượt (sổ + đo độc lập), không mã 12, hoàn tất', !vuot.length && st !== 12 && (st === 0 || st === 6), `${lan.length} lệnh, tối đa ${Math.max(...lan.map(x => x.doDocLap))}, kết thúc mã ${st}`); }
// 6) RPC thật: mỗi trang ListDocuments trả ≤ pageSize; kiểm kê ngân sách 7/lần không vượt (đo theo số mục trả về)
{ const P = 'demo-2343-rpc', db = make(P); const b = db.batch(); for (let i = 0; i < 30; i++) b.set(db.doc('tasks/t' + i), { i }); await b.commit(); await db.doc('receipts/r/lines/gh/evidence/x').set({ x: 1 });
  const p1 = await lietKeTrang(db, 'tasks', { pageSize: 7 }), p2 = await lietKeTrang(db, 'tasks', { pageSize: 7, pageToken: p1.next }), pa = await lietKeTrang(db, 'receipts/r/lines', { pageSize: 5 });
  kiem('RPC ListDocuments: trang 7 + pageToken đúng, thấy cha ảo (ton=false)', p1.items.length === 7 && p2.items.length === 7 && p2.items[0].path > p1.items[6].path && pa.items.some(x => x.path === 'receipts/r/lines/gh' && !x.ton), `trang 1: ${p1.items.length}, trang 2: ${p2.items.length}, cha ảo: ${pa.items.map(x => x.path + (x.ton ? '' : '(ảo)')).join(',')}`);
  const store = memStore(); let r, lan = 0, max = 0, sai = 0; do { r = await quetCauTruc(db, { store, FieldPath, budget: 7 }); lan++; max = Math.max(max, r.reads); if (r.reads > 7) sai++; } while (r.trangThai !== 'xong' && lan < 100);
  kiem('Kiểm kê ngân sách 7 / lần qua RPC thật: không lần nào vượt, hoàn tất đủ', !sai && r.trangThai === 'xong' && r.chungNhan.soTaiLieu === 31, `${lan} lần, tối đa ${max}, ${r.chungNhan && r.chungNhan.soTaiLieu} tài liệu, cha ảo ${r.chungNhan && r.chungNhan.soChaKhongTonTai}`); }
const dat = KQ.filter(x => x.dat).length; writeFileSync(join(OUT, 'ket-qua-p0-p1-emulator.json'), JSON.stringify({ emulator: H, node: process.version, luc: new Date().toISOString(), dat, tong: KQ.length, KQ }, null, 1));
console.log(`\nKẾT LUẬN: ${dat}/${KQ.length} ĐẠT – ${dat === KQ.length ? 'ĐẠT' : 'KHÔNG ĐẠT'} (bằng chứng: ${OUT})`); process.exit(dat === KQ.length ? 0 : 1);
