# GĐ 2.3.4 – mô phỏng trên bản xem trước (mã web thật app.js + receipt-core.js, Firestore + Rules mô phỏng, trình duyệt Chrome thật):
# nhật ký xóa (xóa qua giao diện / hàm app), "Tiếp tục ghi" khi mất mạng – treo – mất phản hồi – mất quyền (không quay vô hạn), lỗi maxItems đợt chốt.
# Kết quả: PASS MÔ PHỎNG (KHÔNG thay kiểm thử Emulator). Ca G42/G43 chờ đúng thời hạn web (20 giây) nên chạy ~1 phút.
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = 'http://localhost:8765/index.html'
PRE = "const F = await import('./mock/fs-dau.js'); const A = window.__app, S = A.S, D = window.__db.docs, db = {}; const ok = (c, m) => { if (!c) throw new Error(m || 'sai'); };" \
      "const as = u => { window.__autoUser = { uid: u }; S.me = { ...D['users/' + u], uid: u }; };" \
      "const denied = async p => { try { await p; return false; } catch (e) { return e.code === 'permission-denied'; } };" \
      "const mkPO = (id, n) => { D['tasks/' + id] = { kind: 'form', formType: 'mua', code: 'DT' + id.toUpperCase(), title: 'Mua ' + id, titleN: 'mua ' + id, memberUids: ['u7', 'u1'], completedAt: Date.now(), updatedAt: Date.now(), createdAt: Date.now(), form: { type: 'mua', total: n * 100, data: { projectId: 'p1', nhanhang: 'Giao thẳng công trình', items: Array.from({ length: n }, (_, i) => ({ ten: 'VT' + i, sl: 10, gia: 10 })) } }, steps: [{ name: 'Duyệt', ownerUid: 'u1', status: 'done' }], log: [] }; return { ...D['tasks/' + id], id }; };" \
      "const lines = rid => Object.keys(D).filter(k => k.startsWith('receipts/' + rid + '/lines/')).length, ents = rid => Object.keys(D).filter(k => k.includes('/entries/rcv_' + rid + '_')).length;" \
      "const recon = (rid, st) => { const h = D['receipts/' + rid]; ok(h.nDone === lines(rid) && lines(rid) === ents(rid), 'D-10 ' + h.nDone + '/' + lines(rid) + '/' + ents(rid)); if (st) ok(h.status === st, 'trạng thái ' + h.status); return h; };"
CASES = [
  ('G40', 'Xóa việc qua hàm app → tài liệu + nhật ký xóa _xoa cùng lô (by, path, ver=1, giờ máy chủ); xóa thẳng không nhật ký → Rules chặn', """
    as('u1'); const tid = Object.keys(D).find(k => /^tasks\\/[^/]+$/.test(k) && D[k].kind !== 'form').split('/')[1]; const tid2 = Object.keys(D).filter(k => /^tasks\\/[^/]+$/.test(k) && D[k].kind !== 'form')[1].split('/')[1];
    ok(await denied(F.deleteDoc(F.doc(db, 'tasks', tid2))), 'xóa thẳng không bị chặn'); ok(D['tasks/' + tid2], 'đã mất việc');
    await A.xoaCoNhatKy(F.doc(db, 'tasks', tid)); const t = D['_xoa/tasks~' + tid]; ok(!D['tasks/' + tid] && t && t.by === 'u1' && t.path === 'tasks/' + tid && t.ver === 1 && typeof t.deletedAt === 'number', JSON.stringify(t));
    ok(await denied(F.setDoc(F.doc(db, '_xoa', 'tasks~' + tid2), { path: 'tasks/' + tid2, col: 'tasks', by: 'u1', deletedAt: F.serverTimestamp(), ver: 1 })), 'tombstone giả không bị chặn');
    return 'tasks/' + tid + ' → _xoa ver ' + t.ver; """),
  ('G41', 'Xóa mẫu quy trình và nhóm chat qua hàm app → có nhật ký xóa; nhân viên không có quyền xóa → chặn cả lô', """
    as('u1'); const tp = Object.keys(D).find(k => k.startsWith('templates/')).split('/')[1]; await A.xoaCoNhatKy(F.doc(db, 'templates', tp)); ok(D['_xoa/templates~' + tp] && !D['templates/' + tp], 'mẫu');
    await A.xoaCoNhatKy(F.doc(db, 'chats', 'grp_thietke')); ok(D['_xoa/chats~grp_thietke'] && !D['chats/grp_thietke'], 'nhóm chat');
    as('u3'); const tid = Object.keys(D).find(k => /^tasks\\/[^/]+$/.test(k) && D[k].kind !== 'form').split('/')[1]; ok(await denied(A.xoaCoNhatKy(F.doc(db, 'tasks', tid))) && D['tasks/' + tid] && !D['_xoa/tasks~' + tid], 'NV xóa được');
    return 'mẫu + nhóm chat có nhật ký; NV bị chặn'; """),
  ('G44', '"Tiếp tục ghi" khi TÀI KHOẢN BỊ KHÓA → báo "mất quyền" (không nhầm thành mất mạng), không ghi thêm', """
    const po = mkPO('g44', 3), C = A.RC(), plan = [0, 1, 2].map(i => ({ i, qty: 1, price: 10 })), h = await C.create(po, 'r44', plan, { mode: 'site', pid: 'p1' }); await C.lineSafe(po, 'r44', h, plan[0]);
    D['users/u7'].active = false; let e = null; try { await A.resumeReceipt(po, { ...D['receipts/r44'], id: 'r44' }); } catch (x) { e = x; } D['users/u7'].active = true;
    ok(e && /khóa|quyền/.test(e.message) && !/kết nối/.test(e.message), 'thông báo: ' + (e && e.message)); recon('r44', 'dang-ghi'); return e.message.slice(0, 70); """),
  ('G45', 'Lỗi tìm thấy GĐ 2.3.4: BGĐ lập đợt chốt khi danh mục vật tư CHƯA nạp (tải theo phân hệ) → maxItems vẫn = toàn bộ danh mục', """
    as('u1'); location.hash = 'tong-quan'; await new Promise(r => setTimeout(r, 400)); if (S._release) S._release('items'); S.items = {};
    const t = Date.now(), cs = await A.csCreate({ cutoff: t - 120000, openFrom: t - 60000, openUntil: t + 3600e3, signers: { kho: 'u9', ketoan: 'u7', bgd: 'u1' } });
    const n = Object.keys(D).filter(k => /^items\\/[^/]+$/.test(k)).length; ok(D['chot_so/' + cs].maxItems === n, 'maxItems ' + D['chot_so/' + cs].maxItems + ' / ' + n); return 'maxItems = ' + n; """),
  ('G42', 'Giao dịch TREO (mạng chập chờn) khi "Tiếp tục ghi" → sau thời hạn web (20 s) báo "chưa xác định", KHÔNG tự ghi lại; bấm lại ngay → "đang chờ máy chủ"; giao dịch cũ chạy tiếp → không ghi; bấm lại → đủ dòng', """
    const po = mkPO('g42', 4), C = A.RC(), plan = [0, 1, 2, 3].map(i => ({ i, qty: 2, price: 10 })), h = await C.create(po, 'r42', plan, { mode: 'site', pid: 'p1' }); await C.lineSafe(po, 'r42', h, plan[0]);
    let rel; window.__readHoldPath = 'r42/lines/1'; window.__readHold = new Promise(r => { rel = r; }); window.__readHold.then(() => {}); const t0 = Date.now(); let e = null;
    try { await A.resumeReceipt(po, { ...D['receipts/r42'], id: 'r42' }); } catch (x) { e = x; } const dt = Date.now() - t0;
    ok(e && /không phản hồi|chưa xác định/i.test(e.message) && dt < 30000, 'lần 1: ' + (e && e.message) + ' ' + dt); recon('r42', 'dang-ghi');
    let e2 = null; try { await A.resumeReceipt(po, { ...D['receipts/r42'], id: 'r42' }); } catch (x) { e2 = x; } ok(e2 && /đang chờ máy chủ/.test(e2.message), 'lần 2: ' + (e2 && e2.message));
    rel(); await new Promise(r => setTimeout(r, 300)); ok(D['receipts/r42'].nDone === 1, 'giao dịch cũ vẫn ghi: nDone ' + D['receipts/r42'].nDone);
    await A.resumeReceipt(po, { ...D['receipts/r42'], id: 'r42' }); recon('r42', 'xong'); ok([0, 1, 2, 3].every(i => D['po_track/g42/lines/' + i].rcv === 2), 'D-11 lũy kế');
    return `lần 1 sau ${Math.round(dt / 1000)} s: chưa xác định · lần 2: đang chờ · sau khi giao dịch cũ dừng: xong 4/4, không trùng`; """),
  ('G43', 'Máy chủ ĐÃ GHI nhưng MẤT PHẢN HỒI → sau thời hạn xác minh "đã ghi" → không ghi lại, phiếu hoàn tất, không trùng bút toán', """
    const po = mkPO('g43', 3), C = A.RC(), plan = [0, 1, 2].map(i => ({ i, qty: 1, price: 10 })), h = await C.create(po, 'r43', plan, { mode: 'site', pid: 'p1' });
    window.__afterCommitHold = new Promise(() => {}); const t0 = Date.now(); await A.resumeReceipt(po, { ...D['receipts/r43'], id: 'r43' }); const dt = Date.now() - t0;
    recon('r43', 'xong'); ok([0, 1, 2].every(i => D['po_track/g43/lines/' + i].rcv === 1), 'D-11'); return `hoàn tất sau ${Math.round(dt / 1000)} s (1 dòng mất phản hồi được xác minh), 3/3 dòng, 3 bút toán`; """),
  ('G47', 'Màn Tài nguyên: mức ƯỚC TÍNH ≥ 90% → thao tác nặng (đối soát toàn bộ) bị HOÃN với nhân viên không phải BGĐ; < 80% → chạy bình thường; không đổi ghi chép chi phí', """
    const keep = window.__app.METER.loginReads; window.__app.METER.loginReads = 20000; const r1 = await A.heavyGate(5000, 'Chạy đối soát toàn bộ'); window.__app.METER.loginReads = 50;
    const r2 = await A.heavyGate(10, 'Đếm'); window.__app.METER.loginReads = keep; ok(r1 === false && r2 === true, JSON.stringify([r1, r2])); return 'mức ≥ 90%: hoãn · mức thấp: cho chạy'; """),
  ('G48', 'Kho đọc ẢNH CHỤP danh mục (1 + k tài liệu) + mã đổi sau ảnh chụp; đủ mã, không có giá; máy khách không ghi được ảnh chụp', """
    if (S._release) S._release('items'); const r0 = window.__reads.n; await S._ensure('items'); const used = window.__reads.n - r0, n = Object.keys(D).filter(k => /^items\\/[^/]+$/.test(k)).length;
    ok(S.catalogMode === 'anh-chup' && Object.keys(S.items).length === n, 'chế độ ' + S.catalogMode + ' ' + Object.keys(S.items).length + '/' + n);
    ok(!JSON.stringify(D['catalog/vattu-1']).match(/"(price|value|avg)"/), 'ảnh chụp có giá'); ok(await denied(F.setDoc(F.doc(db, 'catalog', 'vattu-9'), { items: {} })), 'máy khách ghi được ảnh chụp');
    return `${n} mã, ${used} lượt đọc (thay vì ${n})`; """)
]
async def main():
    out = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        async def page_as(uid, keep=None):
            pg = await b.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(BASE); await pg.evaluate(f"sessionStorage.setItem('pv-as','{uid}')")
            if keep: await pg.evaluate("k => sessionStorage.setItem('pv-db', k)", keep)
            await pg.reload(); await pg.wait_for_timeout(1500); return pg
        errs = []
        async def run(pg, items):
            for cid, name, js in items:
                try: d = await pg.evaluate("async () => {" + PRE + js + "}"); out.append({'id': cid, 'name': name, 'result': 'PASS mô phỏng', 'detail': d})
                except Exception as e: out.append({'id': cid, 'name': name, 'result': 'FAIL', 'detail': str(e).split('\n')[0][:300]})
        pg = await page_as('u1'); await run(pg, [c for c in CASES if c[0] in ('G40', 'G41', 'G45')]); await pg.close()
        pg = await page_as('u7'); await run(pg, [c for c in CASES if c[0] in ('G44', 'G42', 'G43', 'G47', 'G48')]); await pg.close()
        # G46: GIAO DIỆN THẬT – nút "Tiếp tục ghi" khi mất mạng: báo lỗi trong vài giây, nút bật lại (không quay vô hạn); có mạng → hoàn tất
        try:
            pg = await page_as('u7')
            keep = await pg.evaluate("async () => {" + PRE + "const po = mkPO('g46', 3), C = A.RC(), plan = [0, 1, 2].map(i => ({ i, qty: 1, price: 10 })), h = await C.create(po, 'r46', plan, { mode: 'site', pid: 'p1' }); await C.lineSafe(po, 'r46', h, plan[0]); return JSON.stringify(window.__db.docs); }")
            await pg.close(); pg = await page_as('u7', keep)
            await pg.evaluate("location.hash = 'hs-g46'"); await pg.wait_for_timeout(1500)
            btn = await pg.query_selector('[data-rres="r46"]')
            await pg.evaluate("async () => { const F = await import('./mock/fs-dau.js'); await F.disableNetwork(); }")
            t0 = await pg.evaluate("Date.now()"); await btn.click(); await pg.wait_for_function("() => { const b = document.querySelector('[data-rres=\"r46\"]'); return b && !b.disabled; }", timeout=15000)
            dt = await pg.evaluate("Date.now()") - t0; toast = await pg.evaluate("() => document.body.innerText.split('\\n').filter(l => /kết nối|Mất/.test(l)).join(' | ')")
            st1 = await pg.evaluate("() => window.__db.docs['receipts/r46'].status")
            await pg.evaluate("async () => { const F = await import('./mock/fs-dau.js'); await F.enableNetwork(); }"); btn = await pg.query_selector('[data-rres="r46"]'); await btn.click(); await pg.wait_for_timeout(1500)
            fin = json.loads(await pg.evaluate("() => { const D = window.__db.docs; return JSON.stringify({ st: D['receipts/r46'].status, n: Object.keys(D).filter(k => k.startsWith('receipts/r46/lines/')).length, e: Object.keys(D).filter(k => k.includes('/entries/rcv_r46_')).length }); }"))
            okG = dt < 10000 and 'kết nối' in toast and st1 == 'dang-ghi' and fin['st'] == 'xong' and fin['n'] == 3 and fin['e'] == 3
            out.append({'id': 'G46', 'name': 'GIAO DIỆN: bấm "Tiếp tục ghi" khi mất mạng → thông báo trong vài giây, nút bật lại; có mạng bấm lại → 3/3 dòng, 3 bút toán', 'result': 'PASS mô phỏng' if okG else 'FAIL',
                        'detail': f"báo sau {dt} ms: '{toast[:90]}'; trạng thái {st1}; sau khi có mạng: {fin}"})
            await pg.close()
        except Exception as e: out.append({'id': 'G46', 'name': 'GIAO DIỆN mất mạng', 'result': 'FAIL', 'detail': str(e).split('\n')[0][:300]})
        for e in errs: out.append({'id': 'PAGEERR', 'name': 'lỗi trang', 'result': 'FAIL', 'detail': e[:200]})
        await b.close()
    for r in out: print(r['result'].ljust(14), r['id'].ljust(6), r['name'][:100], '|', r['detail'])
    print('TỔNG', sum(r['result'].startswith('PASS') for r in out), '/', len(out))
    json.dump(out, open(sys.argv[1] if len(sys.argv) > 1 else 'flows234_result.json', 'w'), ensure_ascii=False, indent=1)
asyncio.run(main())
