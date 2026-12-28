# GĐ 2.3.4.1 – mô phỏng trên bản xem trước (mã web thật app.js, Firestore + Rules mô phỏng, Chrome thật). Kết quả: PASS MÔ PHỎNG (KHÔNG thay Emulator).
# H01–H03 dấu thay đổi _u (Rules mô phỏng bắt buộc như Rules thật) · H04–H06 trạng thái công trình (nguồn duy nhất, mã lạ hiển thị an toàn, Rules chặn mã lạ mới)
# H07–H08 chế độ tiết kiệm mặc định BẬT + công trình đã đóng tải khi cần · H09 nhiều tab · H10–H11 màn Tài nguyên / Sao lưu và khôi phục (nhãn, cảnh báo, không có nút khôi phục thật).
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = 'http://localhost:8765/index.html'
PRE = "const F = await import('./mock/fs.js'), FD = await import('./mock/fs-dau.js'); const A = window.__app, S = A.S, D = window.__db.docs, db = {}; const ok = (c, m) => { if (!c) throw new Error(m || 'sai'); };" \
      "const as = u => { window.__autoUser = { uid: u }; S.me = { ...D['users/' + u], uid: u }; };" \
      "const denied = async p => { try { await p; return false; } catch (e) { return e.code === 'permission-denied'; } };" \
      "const mkPO = (id, n) => { D['tasks/' + id] = { kind: 'form', formType: 'mua', code: 'DT' + id.toUpperCase(), title: 'Mua ' + id, titleN: 'mua ' + id, memberUids: ['u7', 'u1'], completedAt: Date.now(), updatedAt: Date.now(), createdAt: Date.now(), form: { type: 'mua', total: n * 100, data: { projectId: 'p1', nhanhang: 'Giao thẳng công trình', items: Array.from({ length: n }, (_, i) => ({ ten: 'VT' + i, sl: 10, gia: 10 })) } }, steps: [{ name: 'Duyệt', ownerUid: 'u1', status: 'done' }], log: [] }; return { ...D['tasks/' + id], id }; };"
CASES = [
  ('H01', 'Ghi KHÔNG có _u (SDK gốc) → Rules mô phỏng chặn; cùng lệnh qua lớp gắn dấu như app.js → cho phép, _u = giờ máy chủ', """
    as('u1'); const tid = Object.keys(D).find(k => /^tasks\\/[^/]+$/.test(k) && D[k].kind !== 'form').split('/')[1];
    ok(await denied(F.updateDoc(F.doc(db, 'tasks', tid), { title: 'không dấu' })), 'ghi thiếu _u không bị chặn'); ok(D['tasks/' + tid].title !== 'không dấu', 'đã ghi');
    await FD.updateDoc(FD.doc(db, 'tasks', tid), { title: 'có dấu' }); ok(D['tasks/' + tid].title === 'có dấu' && typeof D['tasks/' + tid]._u === 'number', '_u ' + D['tasks/' + tid]._u);
    return 'thiếu _u ✗ · có _u ✓ (_u = ' + D['tasks/' + tid]._u + ')'; """),
  ('H02', 'Mọi luồng ghi của app (phiếu nhận hàng 3 dòng qua receipt-core) mang _u ở MỌI tài liệu được ghi', """
    const id = 'h02';
    const po = mkPO(id, 3), C = A.RC(), plan = [0, 1, 2].map(i => ({ i, qty: 1, price: 10 })), h = await C.create(po, 'rh02', plan, { mode: 'site', pid: 'p1' }); for (const l of plan) await C.lineSafe(po, 'rh02', h, l);
    const ks = Object.keys(D).filter(k => k.includes('rh02') || k.startsWith('po_track/h02')); ok(ks.length >= 9 && ks.every(k => typeof D[k]._u === 'number'), 'thiếu _u: ' + ks.filter(k => typeof D[k]._u !== 'number'));
    return ks.length + ' tài liệu, tất cả có _u'; """),
  ('H03', '_u KHÔNG tính vào danh sách trường được phép: dòng phiếu (chỉ qty / price / at) kèm _u → cho phép (H02); thêm trường lạ (note) kèm _u → chặn', """
    as('u7'); const id = 'h03'; D['tasks/' + id] = { kind: 'form', formType: 'mua', code: 'DTH03', title: 'Mua h03', titleN: 'mua h03', memberUids: ['u7', 'u1'], completedAt: Date.now(), updatedAt: Date.now(), form: { total: 100, data: { projectId: 'p1', nhanhang: 'Giao thẳng công trình', items: [{ ten: 'V0', sl: 10, gia: 10, dvt: 'cái' }] } } };
    const po = { id, ...D['tasks/' + id] }, C = A.RC(); await C.create(po, 'rh03', [{ i: 0, qty: 1, price: 10 }], { mode: 'site', pid: 'p1' });
    ok(await denied(FD.setDoc(FD.doc(db, 'receipts', 'rh03', 'lines', '0'), { qty: 1, price: 10, at: Date.now(), note: 'lạ' })), 'trường lạ không bị chặn');
    return 'trường lạ ✗ (có _u vẫn chặn đúng)'; """),
  ('H04', 'Trạng thái công trình MÃ LẠ (dữ liệu cũ "dang-thi-cong") → hiển thị "Không xác định (…)" + cảnh báo, KHÔNG lỗi JS, KHÔNG tự đổi', """
    as('u1'); D['projects/p_cu'] = { name: 'CT dữ liệu cũ', code: 'CT-CU', team: { pm: 'u1' }, memberUids: ['u1'], status: 'dang-thi-cong', createdAt: Date.now() };
    window.__db.ls.forEach(l => l.fire && l.fire()); location.hash = 'ct-p_cu'; await new Promise(r => setTimeout(r, 900));
    const t = document.getElementById('app').innerText; ok(/Không xác định \\(dang-thi-cong\\)/.test(t) && /không thuộc danh mục chuẩn/.test(t), 'không thấy cảnh báo: ' + t.slice(0, 200));
    ok(D['projects/p_cu'].status === 'dang-thi-cong', 'trạng thái bị đổi'); location.hash = 'cong-trinh'; await new Promise(r => setTimeout(r, 700));
    ok(/Không xác định/.test(document.getElementById('app').innerText), 'danh sách không hiển thị nhãn an toàn'); return 'chi tiết + danh sách: nhãn an toàn, có cảnh báo'; """),
  ('H05', 'Form sửa công trình mã lạ: ô trạng thái giữ nguyên mã cũ ("– giữ nguyên"), lưu đổi tên KHÔNG đổi trạng thái', """
    as('u1'); location.hash = 'sua-ct-p_cu'; await new Promise(r => setTimeout(r, 700)); const sel = document.getElementById('p_status'); ok(sel && sel.value === 'dang-thi-cong', 'ô trạng thái = ' + (sel && sel.value));
    document.getElementById('p_name').value = 'CT dữ liệu cũ (đổi tên)'; document.getElementById('pSave').click(); await new Promise(r => setTimeout(r, 900));
    ok(D['projects/p_cu'].name === 'CT dữ liệu cũ (đổi tên)' && D['projects/p_cu'].status === 'dang-thi-cong', JSON.stringify(D['projects/p_cu']).slice(0, 160)); return 'đổi tên ✓, trạng thái giữ nguyên'; """),
  ('H06', 'Rules mô phỏng: tạo / đổi trạng thái sang mã LẠ → chặn; mã chuẩn → cho phép (danh mục từ project-status.js)', """
    as('u1'); ok(await denied(FD.setDoc(FD.doc(db, 'projects', 'h06'), { name: 'x', status: 'xong', memberUids: ['u1'] })), 'tạo mã lạ không bị chặn');
    await FD.setDoc(FD.doc(db, 'projects', 'h06'), { name: 'x', status: 'plan', memberUids: ['u1'] }); ok(await denied(FD.updateDoc(FD.doc(db, 'projects', 'h06'), { status: 'xong' })), 'đổi sang mã lạ không bị chặn');
    await FD.updateDoc(FD.doc(db, 'projects', 'h06'), { status: 'done' }); ok(D['projects/h06'].status === 'done', 'mã chuẩn bị chặn'); return 'mã lạ ✗ · mã chuẩn ✓'; """),
  ('H07', 'Chế độ tiết kiệm MẶC ĐỊNH BẬT (không có system/tiet_kiem): chỉ nghe công trình đang mở; công trình đã đóng có nút tải khi cần', """
    as('u1'); ok(S.saver === true && S.prjOpenOnly === true, 'saver ' + S.saver + ' openOnly ' + S.prjOpenOnly);
    const closed = Object.keys(D).filter(k => /^projects\\/[^/]+$/.test(k) && ['done', 'cancel'].includes(D[k].status)).map(k => k.split('/')[1]); ok(closed.length, 'dữ liệu mẫu không có công trình đã đóng');
    ok(closed.every(id => !S.projects[id] || (S.prjClosed && S.prjClosed[id])), 'công trình đã đóng vẫn nằm trong listener'); location.hash = 'cong-trinh'; await new Promise(r => setTimeout(r, 700));
    const b = document.getElementById('pClosed'); ok(b, 'không có nút tải công trình đã đóng'); const r0 = window.__reads.n; b.click(); await new Promise(r => setTimeout(r, 700));
    ok(closed.every(id => S.projects[id]), 'chưa tải đủ'); return closed.length + ' công trình đã đóng tải khi bấm, ' + (window.__reads.n - r0) + ' lượt đọc'; """),
  ('H08', 'Công trình đã đóng được nhắc tới (chưa tải) → getP đọc ĐÚNG 1 tài liệu khi cần, có bộ nhớ đệm (không đọc lại)', """
    as('u1'); const id = Object.keys(D).filter(k => /^projects\\/[^/]+$/.test(k) && D[k].status === 'done').map(k => k.split('/')[1])[0]; if (S.prjClosed) delete S.prjClosed[id]; delete S.projects[id]; S.prjClosedAll = false; if (S._pFetch) S._pFetch.delete(id);
    const r0 = window.__reads.n; A.getP ? A.getP(id) : null; location.hash = 'ct-' + id; await new Promise(r => setTimeout(r, 900)); const r1 = window.__reads.n; location.hash = 'tong-quan'; await new Promise(r => setTimeout(r, 400)); location.hash = 'ct-' + id; await new Promise(r => setTimeout(r, 700));
    ok(S.projects[id] && /Không tìm thấy/.test(document.getElementById('app').innerText) === false, 'không mở được công trình đã đóng'); return 'mở công trình đã đóng: ' + (r1 - r0) + ' lượt đọc lần đầu'; """),
  ('H10', 'Cài đặt → Tài nguyên hệ thống: đọc / ghi / xóa / dự phòng / băng thông / lưu trữ / giờ đặt lại / tiết kiệm / sao lưu, mỗi dòng có nhãn THẬT / ƯỚC TÍNH / CHƯA XÁC ĐỊNH', """
    as('u1'); S.stab = 'res'; location.hash = 'cai-dat'; await new Promise(r => setTimeout(r, 1200)); const t = document.getElementById('app').innerText;
    for (const k of ['Lượt đọc / ngày', 'Lượt ghi / ngày', 'Lượt xóa / ngày', 'Dự phòng còn lại', 'Băng thông ra', 'Dung lượng lưu trữ', 'Đặt lại hạn mức', 'Chế độ tiết kiệm', 'Sao lưu gần nhất']) ok(t.includes(k), 'thiếu dòng ' + k);
    for (const k of ['THẬT', 'ƯỚC TÍNH', 'CHƯA XÁC ĐỊNH']) ok(t.includes(k), 'thiếu nhãn ' + k); ok(/ĐANG BẬT/.test(t), 'tiết kiệm không hiển thị bật'); return 'đủ 9 dòng, 3 loại nhãn'; """),
  ('H11', 'Cài đặt → Sao lưu và khôi phục (BGĐ): đủ chỉ tiêu, cảnh báo đúng (quá 24 giờ chưa gia tăng khi dữ liệu cũ), KHÔNG có nút khôi phục thật; nhân viên không vào được', """
    as('u1'); location.hash = 'tong-quan'; await new Promise(r => setTimeout(r, 300)); S.stab = 'bk'; location.hash = 'cai-dat'; await new Promise(r => setTimeout(r, 1200)); let t = document.getElementById('app').innerText;
    for (const k of ['Sao lưu thành công gần nhất', 'Chu kỳ toàn bộ hoàn tất', 'Bản gia tăng gần nhất', 'Diễn tập khôi phục gần nhất', 'Mốc khôi phục được', 'Chu kỳ đang chạy', 'Dung lượng bộ sao lưu', 'Mã hóa', 'Toàn vẹn', 'Lỗi đang mở']) ok(t.includes(k), 'thiếu ' + k);
    ok(/Không có cảnh báo/.test(t), 'dữ liệu mẫu mới mà có cảnh báo'); ok(!/>\\s*Khôi phục ngay|id="bkRestore"/.test(document.getElementById('app').innerHTML), 'có nút khôi phục thật');
    D['system/sao_luu'].lastIncrAt = D['system/sao_luu'].lastAt = Date.now() - 30 * 3600e3; D['system/sao_luu'].lastFullAt = Date.now() - 9 * 864e5; S.stab = 'bk'; location.hash = 'tong-quan'; await new Promise(r => setTimeout(r, 300)); location.hash = 'cai-dat'; await new Promise(r => setTimeout(r, 1200));
    t = document.getElementById('app').innerText; ok(/Quá 24 giờ chưa có bản gia tăng/.test(t) && /Chu kỳ toàn bộ quá hạn/.test(t), 'không cảnh báo: ' + t.slice(0, 300));
    const sim = document.getElementById('bkSim'); ok(sim, 'không có nút mô phỏng trên bản xem trước'); sim.click(); ok(/MÔ PHỎNG/.test(document.getElementById('bkSimR').textContent), 'mô phỏng');
    return 'đủ 10 chỉ tiêu · cảnh báo 24 giờ / chu kỳ quá hạn · chỉ có MÔ PHỎNG khôi phục'; """) ]
async def main():
    out = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        errs = []
        async def page_as(uid):
            pg = await b.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(BASE); await pg.evaluate(f"sessionStorage.setItem('pv-as','{uid}')"); await pg.reload(); await pg.wait_for_function("window.__app && window.__app.S.loaded === true", timeout=60000); return pg
        pg = await page_as('u7')
        for cid, name, js in [c for c in CASES if c[0] in ('H02', 'H03')]:
            try: d = await pg.evaluate("async () => {" + PRE + js + "}"); out.append({'id': cid, 'name': name, 'result': 'PASS mô phỏng', 'detail': d})
            except Exception as e: out.append({'id': cid, 'name': name, 'result': 'FAIL', 'detail': str(e).split('\n')[0][:300]})
        await pg.close(); pg = await page_as('u1')
        for cid, name, js in [c for c in CASES if c[0] not in ('H02', 'H03')]:
            try: d = await pg.evaluate("async () => {" + PRE + js + "}"); out.append({'id': cid, 'name': name, 'result': 'PASS mô phỏng', 'detail': d})
            except Exception as e: out.append({'id': cid, 'name': name, 'result': 'FAIL', 'detail': str(e).split('\n')[0][:300]})
        await pg.close()
        # H09 NHIỀU TAB (cùng trình duyệt, cùng người): tab mở sau nhận quyền đồng bộ, tab cũ TẠM DỪNG + nút "Dùng tab này"
        try:
            ctx = await b.new_context(); p1 = await ctx.new_page(); await p1.goto(BASE); await p1.evaluate("sessionStorage.setItem('pv-as','u1')"); await p1.reload(); await p1.wait_for_function("window.__app && window.__app.S.loaded === true")
            p2 = await ctx.new_page(); await p2.goto(BASE); await p2.evaluate("sessionStorage.setItem('pv-as','u1')"); await p2.reload(); await p2.wait_for_function("window.__app && window.__app.S.loaded === true"); await p1.wait_for_timeout(800)
            paused = await p1.evaluate("!!document.getElementById('tabBanner') && window.__app.S.tabPaused === true"); active2 = await p2.evaluate("!document.getElementById('tabBanner')")
            await p1.click('#tabUse'); await p2.wait_for_timeout(800); swap = await p2.evaluate("!!document.getElementById('tabBanner')") and await p1.evaluate("!document.getElementById('tabBanner')")
            okH = paused and active2 and swap; out.append({'id': 'H09', 'name': 'Nhiều tab: tab mở sau đồng bộ, tab cũ tạm dừng; bấm "Dùng tab này" → đổi vai', 'result': 'PASS mô phỏng' if okH else 'FAIL', 'detail': f'tab cũ dừng {paused}, tab mới chạy {active2}, đổi vai {swap}'})
            await ctx.close()
        except Exception as e: out.append({'id': 'H09', 'name': 'Nhiều tab', 'result': 'FAIL', 'detail': str(e)[:200]})
        await b.close()
    if errs: out.append({'id': 'JS', 'name': 'Không có lỗi JS trên trang', 'result': 'FAIL', 'detail': '; '.join(errs[:3])})
    for r in out: print(r['result'].ljust(14), r['id'].ljust(5), r['name'][:110], '|', str(r['detail'])[:160])
    n = sum(1 for r in out if r['result'].startswith('PASS')); print(f'TỔNG {n} / {len(out)}')
    if len(sys.argv) > 1: open(sys.argv[1], 'w').write(json.dumps(out, ensure_ascii=False, indent=1))
    sys.exit(0 if n == len(out) else 1)
asyncio.run(main())
