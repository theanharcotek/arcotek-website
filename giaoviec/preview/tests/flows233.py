# GĐ 2.3.3 – mô phỏng trên bản xem trước (mã web thật + receipt-core.js + Rules mô phỏng): vòng đời phiếu nhận, phân loại lỗi,
# đối soát D-10 / D-11, chế độ bảo trì. Kết quả: PASS mô phỏng (KHÔNG thay kiểm thử Emulator).
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = 'http://localhost:8765/index.html'
PRE = "const F = await import('./mock/fs-dau.js'); const A = window.__app, S = A.S, D = window.__db.docs, db = {}; const ok = (c, m) => { if (!c) throw new Error(m || 'sai'); };" \
      "const as = u => { window.__autoUser = { uid: u }; S.me = { ...D['users/' + u], uid: u }; };" \
      "const mkPO = (id, n, sl = 10) => { D['tasks/' + id] = { kind: 'form', formType: 'mua', code: 'DT' + id.toUpperCase(), title: 'Mua ' + id, titleN: 'mua ' + id, memberUids: ['u7', 'u1'], completedAt: Date.now(), updatedAt: Date.now(), createdAt: Date.now(), form: { type: 'mua', total: n * sl * 10, data: { projectId: 'p1', nhanhang: 'Giao thẳng công trình', items: Array.from({ length: n }, (_, i) => ({ ten: 'VT' + i, sl, gia: 10 })) } }, steps: [{ name: 'Duyệt', ownerUid: 'u1', status: 'done' }], log: [] }; return { ...D['tasks/' + id], id }; };" \
      "const lines = rid => Object.keys(D).filter(k => k.startsWith('receipts/' + rid + '/lines/')).length, ents = rid => Object.keys(D).filter(k => k.includes('/entries/rcv_' + rid + '_')).length;"
CASES = [
  ('G30', 'Phiếu bị từ chối ngay dòng đầu (người khác vừa nhận hết) → tự HỦY có lý do, giữ lịch sử, không còn phiếu rỗng', """
    as('u7'); const po = mkPO('g30', 1, 5); D['po_track/g30/lines/0'] = { ord: 5, rcv: 5, extra: 0, last: 'x_0', at: 1 };
    const C = A.RC(), hdr = await C.create(po, 'r30', [{ i: 0, qty: 1, price: 10 }], { mode: 'site', pid: 'p1' }); let e = null; try { await C.run(po, 'r30', hdr); } catch (x) { e = x; }
    ok(e && e.code === 'het-so-luong' && e.closed === 'huy', 'mã ' + (e && e.code) + ' closed=' + (e && e.closed)); const h = D['receipts/r30'];
    ok(h.status === 'huy' && h.nDone === 0 && /het-so-luong/.test(h.closeReason), JSON.stringify(h)); return 'huy · ' + h.closeReason; """),
  ('G31', 'Phiếu nhận MỘT PHẦN: dừng ở dòng vượt, còn "đang ghi"; nút "Đóng phần đã nhận" trên giao diện → "một phần", không xóa dòng', """
    as('u7'); const po = mkPO('g31', 3); D['po_track/g31/lines/2'] = { ord: 10, rcv: 9, extra: 0, last: 'x_2', at: 1 };
    let e = null, n = 0; try { await A.postReceipt(po, [0, 1, 2].map(i => ({ i, qty: i === 2 ? 1 : 4, price: 10 })), 'G31', 'site', () => { if (++n === 2) throw Object.assign(new Error('mất kết nối'), { code: 'unavailable' }); }); } catch (x) { e = x; }
    const rid = Object.keys(D).find(k => /^receipts\\/[^/]+$/.test(k) && D[k].poId === 'g31').split('/')[1];
    D['po_track/g31/lines/2'].rcv = 10;                                       // người khác nhận hết dòng 3 trước khi ghi tới
    e = null; try { await A.resumeReceipt(po, { ...D['receipts/' + rid], id: rid }); } catch (x) { e = x; }
    ok(e && e.rcvCode === 'het-so-luong', 'mã ' + (e && (e.rcvCode || e.message))); ok(D['receipts/' + rid].status === 'dang-ghi' && D['receipts/' + rid].nDone === 2, 'trạng thái');
    window.__rid31 = rid; return rid; """),
  ('G33', 'Hai phiên cùng người lập "Tiếp tục ghi" một phiếu dở cùng lúc → đủ dòng, không trùng; người khác bị chặn', """
    as('u7'); const po = mkPO('g33', 6), C = A.RC(), plan = [0, 1, 2, 3, 4, 5].map(i => ({ i, qty: 2, price: 10 + i })), hdr = await C.create(po, 'r33', plan, { mode: 'site', pid: 'p1' });
    await C.lineSafe(po, 'r33', hdr, plan[0]); as('u1'); let e = null; try { await A.resumeReceipt(po, { ...D['receipts/r33'], id: 'r33' }); } catch (x) { e = x; } ok(e && /người lập/.test(e.message), 'người khác không bị chặn');
    as('u7'); const r = await Promise.allSettled([A.resumeReceipt(po, { ...D['receipts/r33'], id: 'r33' }), A.resumeReceipt(po, { ...D['receipts/r33'], id: 'r33' })]);
    ok(r.every(x => x.status === 'fulfilled'), JSON.stringify(r.map(x => x.reason && x.reason.message))); const h = D['receipts/r33'];
    ok(h.status === 'xong' && h.nDone === 6 && lines('r33') === 6 && ents('r33') === 6 && h.totDone === plan.reduce((s, l) => s + l.qty * l.price, 0), JSON.stringify(h));
    ok([0, 1, 2, 3, 4, 5].every(i => D['po_track/g33/lines/' + i].rcv === 2), 'lũy kế'); return '6/6 dòng, 6 bút toán, lũy kế 2/dòng'; """),
  ('G34', 'Mất mạng giữa phiếu (SDK ngoại tuyến) → "mất mạng", không ghi sai; có mạng → tiếp tục đủ dòng', """
    as('u7'); const po = mkPO('g34', 4), C = A.RC(), plan = [0, 1, 2, 3].map(i => ({ i, qty: 3, price: 7 })), hdr = await C.create(po, 'r34', plan, { mode: 'site', pid: 'p1' });
    await C.lineSafe(po, 'r34', hdr, plan[0]); await F.disableNetwork(); let e = null; try { await A.resumeReceipt(po, { ...D['receipts/r34'], id: 'r34' }); } catch (x) { e = x; }
    await F.enableNetwork(); ok(e && e.rcvCode === 'mat-mang', 'mã ' + (e && (e.rcvCode || e.message))); ok(D['receipts/r34'].nDone === 1 && lines('r34') === 1, 'ghi sai khi mất mạng');
    await A.resumeReceipt(po, { ...D['receipts/r34'], id: 'r34' }); ok(D['receipts/r34'].status === 'xong' && lines('r34') === 4 && ents('r34') === 4, 'không đủ dòng'); return 'mat-mang → tiếp tục xong 4/4'; """),
  ('G35', 'Thu hồi quyền giữa chừng → "mất quyền", không ghi thêm; BGĐ chỉ đóng phiếu khi quá 24 giờ, khớp số dòng', """
    as('u7'); const po = mkPO('g35', 3), C = A.RC(), plan = [0, 1, 2].map(i => ({ i, qty: 1, price: 10 })), hdr = await C.create(po, 'r35', plan, { mode: 'site', pid: 'p1' });
    await C.lineSafe(po, 'r35', hdr, plan[0]); D['users/u7'].active = false; let e = null; try { await C.run(po, 'r35', hdr); } catch (x) { e = x; } D['users/u7'].active = true;
    ok(e && e.code === 'mat-quyen', 'mã ' + (e && e.code)); ok(lines('r35') === 1, 'ghi thêm khi đã khóa');
    as('u1'); e = null; try { await A.closeReceipt({ ...D['receipts/r35'], id: 'r35' }, 'người lập nghỉ việc'); } catch (x) { e = x; } ok(e, 'BGĐ đóng được phiếu chưa quá 24 giờ');
    D['receipts/r35'].ts = Date.now() - 25 * 3600e3; await A.closeReceipt({ ...D['receipts/r35'], id: 'r35' }, 'người lập nghỉ việc'); ok(D['receipts/r35'].status === 'mot-phan', 'không đóng được');
    return 'mat-quyen; BGĐ đóng "một phần" sau 24 giờ'; """),
  ('G36', 'Đối soát D-10 / D-11 trên các phiếu trên (kể cả bị từ chối / một phần / hủy) → không lệch; sửa tay 1 bút toán → D-10 báo lệch', """
    as('u1'); let X = await A.reconLoad(), o = A.reconRun(X); const mine = k => (o[k] || []).filter(r => /g3[3-5]/i.test(r[0]) || /r3[0-5]/.test(r[1]));   // g30 / g31: lũy kế do bài thử đặt sẵn (không có phiếu) → D-11 báo đúng, xem dưới
    ok(!mine('D10').length && !mine('D11').length, 'lệch: ' + JSON.stringify([mine('D10'), mine('D11')]));
    ok((o.D11 || []).some(r => r[0] === 'g30'), 'D-11 không phát hiện lũy kế không có phiếu (g30 đặt sẵn 5)');
    D['project_costs/p1/entries/rcv_r33_0'].amount += 5; X = await A.reconLoad(); o = A.reconRun(X); D['project_costs/p1/entries/rcv_r33_0'].amount -= 5;
    ok((o.D10 || []).some(r => /r33/.test(r[1])), 'không phát hiện bút toán lệch'); return 'không lệch; phát hiện sửa tay r33'; """),
  ('G37', 'Chế độ bảo trì: cờ bật → banner "chỉ đọc"; mọi ghi bị Rules chặn với thông báo bảo trì; tắt → ghi lại được', """
    as('u1'); await A.maintSet(true, 'bao-tri'); window.__rulesMode = 'maint'; await new Promise(r => setTimeout(r, 50));
    let e = null; try { await F.setDoc(F.doc(db, 'tasks', 'g37'), { title: 'x', memberUids: ['u1'] }); } catch (x) { e = x; } ok(e && e.code === 'permission-denied', 'ghi không bị chặn');
    const banner = document.getElementById('mtBanner'); ok(banner && /chỉ đọc/.test(banner.textContent), 'không có banner');
    window.__rulesMode = 'main'; as('u1'); await A.maintSet(false); await F.setDoc(F.doc(db, 'tasks', 'g37'), { title: 'x', memberUids: ['u1'] }); return banner.textContent; """),
]
async def main():
    out = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(BASE); await pg.evaluate("sessionStorage.setItem('pv-as','u7')"); await pg.reload(); await pg.wait_for_timeout(1500)
        for cid, name, js in CASES:
            try: d = await pg.evaluate("async () => {" + PRE + js + "}"); out.append({'id': cid, 'name': name, 'result': 'PASS mô phỏng', 'detail': str(d)[:200]})
            except Exception as e: out.append({'id': cid, 'name': name, 'result': 'FAIL', 'detail': str(e)[:300]})
            if cid == 'G31':   # đóng phần đã nhận bằng NÚT trên giao diện
                try:
                    rid = await pg.evaluate("window.__rid31"); await pg.evaluate("location.hash = 'hs-g31'"); await pg.wait_for_timeout(1500)
                    btn = await pg.query_selector(f'[data-rcl="{rid}"]'); await btn.click(); await pg.wait_for_timeout(300)
                    await pg.fill('#rclW', 'NCC giao thiếu dòng 3'); await pg.click('.mact [data-ok]'); await pg.wait_for_timeout(800)
                    h = await pg.evaluate(f"window.__db.docs['receipts/{rid}']")
                    good = h['status'] == 'mot-phan' and h['nDone'] == 2 and h['closeReason'] == 'NCC giao thiếu dòng 3'
                    out.append({'id': 'G32', 'name': 'Nút "Đóng phần đã nhận" (giao diện) → trạng thái "một phần", giữ 2 dòng, có lý do', 'result': 'PASS mô phỏng' if good else 'FAIL', 'detail': json.dumps({k: h.get(k) for k in ['status', 'nDone', 'totDone', 'closeReason']}, ensure_ascii=False)})
                except Exception as e: out.append({'id': 'G32', 'name': 'Nút "Đóng phần đã nhận"', 'result': 'FAIL', 'detail': str(e)[:300]})
                await pg.evaluate("location.hash = 'tong-quan'"); await pg.wait_for_timeout(500)
        for e in errs: out.append({'id': 'PAGEERR', 'name': 'lỗi trang', 'result': 'FAIL', 'detail': e[:200]})
        await b.close()
    for r in out: print(r['result'].ljust(14), r['id'].ljust(6), r['name'][:95], '|', r['detail'])
    print('TỔNG', sum(r['result'].startswith('PASS') for r in out), '/', len(out))
    json.dump(out, open(sys.argv[1] if len(sys.argv) > 1 else 'flows233_result.json', 'w'), ensure_ascii=False, indent=1)
asyncio.run(main())
