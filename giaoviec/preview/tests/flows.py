# Kiểm thử luồng nghiệp vụ trên bản xem trước (Firestore + Rules MÔ PHỎNG)
import asyncio, json
from playwright.async_api import async_playwright
R = []
def rec(code, name, ok, note=''):
    R.append({'code': code, 'name': name, 'st': 'PASS' if ok else 'FAIL', 'note': str(note)[:300]}); print('PASS' if ok else 'FAIL', code, name, '|', str(note)[:160])
async def page(b, u):
    pg = await b.new_page(viewport={'width': 1366, 'height': 900}); pg._e = []; pg.on('pageerror', lambda e: pg._e.append(str(e)))
    await pg.goto('http://localhost:8765/index.html'); await pg.evaluate(f"sessionStorage.setItem('pv-as','{u}')"); await pg.reload(); await pg.wait_for_timeout(1000); return pg
async def ev(pg, js): return await pg.evaluate("async () => { const A = window.__app, D = window.__db.docs; try { " + js + " } catch (e) { return 'EXC ' + (e.code || '') + ' ' + e.message; } }")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        k = await page(b, 'u9')
        # ---------- II. Giá vật tư bình quân gia quyền ----------
        r = await ev(k, """const id = Object.keys(D).find(x => x.startsWith('items/') && D[x].code === 'VT002').split('/')[1], it = A.S.items[id] || {uid: id, ...D['items/'+id]};
          const c0 = { ...D['item_costs/' + id] }, q0 = +D['items/' + id].qty;
          const r1 = await A.saveMove({ type: 'in', date: '2026-12-20', ncc: 'NCC A' }, [{ itemId: id, name: it.name, unit: it.unit, qty: 10, price: 60000 }]);
          const c1 = { ...D['item_costs/' + id] }, L1 = D['stock_move_costs/' + r1.id].lines[0];
          const r2 = await A.saveMove({ type: 'out', date: '2026-12-21', projectId: 'p2', congtrinh: 'x' }, [{ itemId: id, name: it.name, qty: 3 }]);
          const L2 = D['stock_move_costs/' + r2.id].lines[0], e2 = D['project_costs/p2/entries/px_' + r2.id];
          return JSON.stringify({ id, q0, v0: c0.value, avg0: c0.avg, L1, avg1: c1.avg, val1: c1.value, L2, e2amt: e2 && e2.amount, out2: r2.id });""")
        try:
            j = json.loads(r); exp_avg = (j['v0'] + 600000) / (j['q0'] + 10)
            rec('K01', 'Nhập 10 @60.000: đơn giá bình quân = (giá trị tồn + giá trị nhập)/(SL tồn + SL nhập)', abs(j['avg1'] - exp_avg) < 1e-6 and j['L1']['qOpen'] == j['q0'] and j['L1']['vIn'] == 600000, f"tồn đầu {j['q0']} / {j['v0']} → BQ {j['avg1']:.2f} (kỳ vọng {exp_avg:.2f})")
            rec('K02', 'Xuất 3: đơn giá xuất = BQ tại thời điểm lập phiếu, giá trị làm tròn đồng', j['L2']['pOut'] == j['L2']['vOut'] / 3 and j['L2']['vOut'] == round(3 * exp_avg), f"vOut {j['L2']['vOut']} (3 × {exp_avg:.2f})")
            rec('K03', 'Sổ kho lưu đủ: tồn đầu, giá trị tồn đầu, SL/giá trị nhập, BQ, SL/đơn giá/giá trị xuất, tồn cuối, giá trị tồn cuối', all(x in j['L2'] for x in ['qOpen','vOpen','qIn','vIn','qOut','pOut','vOut','qClose','vClose','avgClose']), list(j['L2'].keys()))
            rec('K04', 'Xuất cho công trình ghi chi phí vật tư CÙNG giao dịch, đúng giá trị xuất', j['e2amt'] == j['L2']['vOut'], f"chi phí {j['e2amt']}")
            out2, iid = j['out2'], j['id']
        except Exception as e: rec('K01', 'Bình quân gia quyền', False, r); out2 = iid = None
        if out2:
            r = await ev(k, f"""const it = D['items/{iid}'], h0 = JSON.stringify(D['stock_move_costs/{out2}'].lines);
              await A.saveMove({{ type: 'in', date: '2026-12-22', ncc: 'NCC B' }}, [{{ itemId: '{iid}', name: it.name, unit: it.unit, qty: 5, price: 90000 }}]);
              return JSON.stringify({{ same: h0 === JSON.stringify(D['stock_move_costs/{out2}'].lines) }});""")
            rec('K05', 'Giá nhập mới KHÔNG làm thay đổi giá trị phiếu xuất cũ', '"same":true' in r, r)
            r = await ev(k, f"""const it = D['items/{iid}'], og = D['stock_move_costs/{out2}'].lines[0];
              const r3 = await A.saveMove({{ type: 'in', ret: true, retOf: '{out2}', projectId: 'p2', date: '2026-12-23' }}, [{{ itemId: '{iid}', name: it.name, unit: it.unit, qty: 2 }}]);
              const L = D['stock_move_costs/' + r3.id].lines[0], e = D['project_costs/p2/entries/pn_' + r3.id];
              return JSON.stringify({{ pIn: L.pIn, pOut: og.pOut, vIn: L.vIn, e: e && e.amount, returned: D['stock_move_costs/{out2}'].returned }});""")
            j = json.loads(r)
            rec('K06', 'Hoàn trả liên kết phiếu xuất gốc, dùng đúng đơn giá xuất gốc, giảm chi phí công trình', abs(j['pIn'] - j['pOut']) < 1e-9 and j['e'] == -j['vIn'], r)
            r = await ev(k, f"""const it = D['items/{iid}']; await A.saveMove({{ type: 'in', ret: true, retOf: '{out2}', projectId: 'p2', date: '2026-12-23' }}, [{{ itemId: '{iid}', name: it.name, unit: it.unit, qty: 2 }}]); return 'saved';""")
            rec('K07', 'Chặn hoàn trả vượt số lượng đã xuất (3 xuất, đã trả 2, trả thêm 2)', r.startswith('EXC') and 'tối đa' in r, r)
            r = await ev(k, f"""const it = D['items/{iid}']; await A.saveMove({{ type: 'out', date: '2026-12-23' }}, [{{ itemId: '{iid}', name: it.name, qty: +it.qty + 1 }}]); return 'saved';""")
            rec('K08', 'Chặn tồn âm (xuất nhiều hơn tồn)', r.startswith('EXC') and 'tồn âm' in r, r)
            r = await ev(k, f"""const it = D['items/{iid}']; const q = +it.qty; const r4 = await A.saveMove({{ type: 'out', date: '2026-12-23' }}, [{{ itemId: '{iid}', name: it.name, qty: q }}]);
              const L = D['stock_move_costs/' + r4.id].lines[0], c = D['item_costs/{iid}']; return JSON.stringify({{ q, vOpen: L.vOpen, vOut: L.vOut, round: L.round, qClose: L.qClose, vClose: L.vClose, val: c.value }});""")
            j = json.loads(r)
            rec('K09', 'Xuất hết: giá trị tồn về 0, chênh lệch làm tròn được ghi lại (không để giá trị “treo”)', j['qClose'] == 0 and j['vClose'] == 0 and j['val'] == 0 and j['vOut'] == j['vOpen'], r)
        r = await ev(k, "const cfg = D['meta/costing']; await (await import('./mock/fs-dau.js')).setDoc((await import('./mock/fs-dau.js')).doc(null,'meta','costing'), { method: 'last' }); return 'saved';")
        rec('K10', 'Thủ kho không đổi được phương pháp tính giá', r.startswith('EXC permission-denied'), r)
        # ---------- III. Chi phí ----------
        a = await page(b, 'u7')
        await a.evaluate("location.hash='ct-p1'"); await a.wait_for_timeout(800)
        po = await a.evaluate("window.__demoPO")
        r = await ev(a, f"""const t = A.S.tasks.find(x => x.id === '{po}'); const e = Object.entries(D).filter(([k]) => k.startsWith('project_costs/p1/entries/c_{po}')).map(([k, v]) => v.kind + ':' + v.amount); return JSON.stringify({{ commit: e, nh: t.form.data.nhanhang }});""")
        rec('C01', 'Mua giao thẳng đã duyệt: chỉ ghi CAM KẾT (chưa phải chi phí thực tế)', '"commit:' in r, r)
        r = await ev(a, f"""const t = A.S.tasks.find(x => x.id === '{po}'); const before = A.finSummary(A.S.projects.p1 || window.__app.S.projects['p1']);
          const res = await A.postReceipt(t, [{{ i: 0, qty: 1, price: +t.form.data.items[0].gia }}], 'test'); const e = D['project_costs/p1/entries/rcv_' + res.id + '_0'];   /* GĐ 2.3.1: bút toán theo dòng rcv_<phiếu>_<dòng> */
          return JSON.stringify({{ ok: !!e, amt: e && e.amount, kind: e && e.kind, total: res.total }});""")
        rec('C02', 'Xác nhận thực nhận (giao nhiều lần): ghi chi phí thực tế theo SL × giá xác nhận', '"ok":true' in r and '"kind":"actual"' in r, r)
        r = await ev(a, f"""const t = A.S.tasks.find(x => x.id === '{po}'); await A.postReceipt(t, [{{ i: 0, qty: 99999, price: 1 }}], 'x'); return 'saved';""")
        # GĐ 2.3 – ĐỔI KỲ VỌNG theo quyết định 6: ngưỡng 110% → 100% SL đặt (+ phần vượt BGĐ đã duyệt)
        rec('C03', 'Chặn nhận vượt 100% số lượng đặt (quyết định 6)', r.startswith('EXC') and '100% SL đặt' in r, r)
        r = await ev(a, f"""const t = A.S.tasks.find(x => x.id === '{po}'); const res = await A.postReceipt(t, [{{ i: 0, qty: -1, price: +t.form.data.items[0].gia }}], 'trả hàng'); return JSON.stringify(res);""")
        rec('C04', 'Trả hàng NCC: thực nhận âm, giảm chi phí', '"total":-' in r, r)
        r = await ev(a, f"""const t = A.S.tasks.find(x => x.id === '{po}'); await A.closePO(t, 'giao thiếu'); const e = D['project_costs/p1/entries/cx_{po}']; return JSON.stringify({{ cx: e && e.amount, kind: e && e.kind }});""")
        rec('C05', 'Đóng đơn / hủy phần còn lại: giải phóng cam kết bằng bút toán âm, không xóa', '"cx":-' in r and '"kind":"commit"' in r, r)
        r = await ev(a, """const f = A.S.tasks.find(x => x.formType === 'thanhtoan' && x.form.data.refpo); if (!f) return 'NOFORM'; const n0 = Object.keys(D).filter(k => k.includes('/entries/tt_' + f.id)).length; return JSON.stringify({ n0, refpo: f.form.data.refpo, tx: !!D['fin_tx/pay_' + f.id] });""")
        rec('C06', 'Thanh toán cho đơn mua (liên kết bằng ID): KHÔNG ghi chi phí lần 2, chỉ ghi sổ thanh toán', '"n0":0' in r and '"tx":true' in r, r)
        # GĐ 2.3: ghi bút toán nay nằm trong giao dịch duyệt; "gọi lại" = ghi bổ sung (repostForm) – phải không sinh trùng
        r = await ev(a, """const f = A.S.tasks.find(x => x.formType === 'thanhtoan' && x.completedAt && !x.form.data.refpo && (x.form.data.alloc || []).length); if (!f) return 'NOFORM'; const n1 = await A.repostForm(f), n2 = await A.repostForm(f); const n = Object.keys(D).filter(x => x.includes('/entries/tt_' + f.id + '_0')).length; return JSON.stringify({ n, n2 });""")
        rec('C07', 'Ghi bổ sung lặp lại: không sinh bút toán trùng (id theo chứng từ)', '"n":1' in r and '"n2":0' in r, r)
        r = await ev(a, """try { A.allocBuild([{ projectId: 'p0', cat: 'vc', amount: 700 }, { projectId: 'p1', cat: 'nc', amount: 400 }], 1000); } catch (e) { return 'EXC ' + e.message; } return 'saved';""")
        rec('C08', 'Phân bổ nhiều công trình / khoản mục: chặn tổng phân bổ vượt giá trị chứng từ', 'vượt' in r, r)
        r = await ev(a, """const k = Object.keys(D).find(x => x.startsWith('project_costs/p0/entries/px_')); const id = k.split('/').pop(); await A.reverseEntry('p0', { ...D[k], id }, 'sai công trình'); const rv = D['project_costs/p0/entries/r_' + id]; const again = await A.reverseEntry('p0', { ...D[k], id }, 'lần 2').then(() => 'saved', e => 'EXC ' + (e.code || e.message)); return JSON.stringify({ orig: D[k].amount, rev: rv && rv.amount, again });""")
        j = json.loads(r)
        rec('C09', 'Đảo bút toán: ghi âm đúng bằng gốc, giữ bản gốc; không đảo 2 lần', j['rev'] == -j['orig'] and j['again'].startswith('EXC'), r)
        r = await ev(a, "const p = A.S.projects.p1; const f = A.finSummary(p); return JSON.stringify(f);")
        j = json.loads(r)
        rec('C10', 'Tách 7 chỉ tiêu: dự toán, cam kết còn lại, thực tế, đã thanh toán, công nợ NCC, tạm ứng, hoàn ứng', all(x in j for x in ['estimate','commitOpen','actual','paid','ap','adv','settled']), r)
        # ---------- I. Quyền & nhật ký ----------
        g = await page(b, 'u1')
        await g.evaluate("location.hash='tai-khoan'"); await g.wait_for_timeout(500); await g.click('[data-ed=u4]'); await g.wait_for_timeout(300)
        await g.evaluate("document.querySelector('.modal details').open = true")
        await g.select_option('.modal [data-g="fin.estimate.view"]', 'assigned'); await g.fill('.modal #uWhy', 'Thử cấp quyền xem dự toán'); await g.click('.modal [data-ok]'); await g.wait_for_timeout(500)
        r = await ev(g, "const u = D['users/u4']; const a = D['perm_audit/' + u.permAuditId]; return JSON.stringify({ g: u.grants, audit: !!a, reason: a && a.reason, before: a && a.before.grants, by: a && a.by });")
        rec('P01', 'Thay đổi quyền qua giao diện: ghi nhật ký trước/sau, người thực hiện, lý do (cùng giao dịch)', '"audit":true' in r and 'Thử cấp' in r, r)
        await g.evaluate("location.hash='cai-dat'"); await g.wait_for_timeout(400); await g.click('[data-st=audit]'); await g.wait_for_timeout(600)
        t = await g.evaluate("document.querySelector('#stb').innerText")
        rec('P02', 'Xem nhật ký phân quyền trong Cài đặt', 'fin.estimate.view' in t, t[:120])
        s = await page(b, 'u10')
        await s.evaluate("location.hash='tai-khoan'"); await s.wait_for_timeout(500); await s.click('[data-ed=u7]'); await s.wait_for_timeout(300)
        r = await s.evaluate("JSON.stringify({ locked: !!document.querySelector('.modal .alert2'), allDis: [...document.querySelectorAll('.modal [data-g]')].every(x => x.disabled), lockDis: document.querySelector('.modal #uA').disabled })")
        rec('P03', 'Quản trị kỹ thuật mở tài khoản Kế toán: mọi ô quyền và ô khóa bị vô hiệu', '"locked":true' in r and '"allDis":true' in r and '"lockDis":true' in r, r)
        await s.click('.modal [data-x]'); await s.click('[data-ed=u10]'); await s.wait_for_timeout(300)
        r = await s.evaluate("JSON.stringify({ selfDis: [...document.querySelectorAll('.modal [data-g]')].every(x => x.disabled), prof: document.querySelector('.modal #uPf').disabled })")
        rec('P04', 'Không tự sửa quyền của chính mình', '"selfDis":true' in r and '"prof":true' in r, r)
        l = await page(b, 'u1')
        r = await ev(l, "const F = await import('./mock/fs-dau.js'); const b2 = F.writeBatch(); b2.set(F.doc(null,'perm_audit','lk1'), { target: 'u3', by: 'u1', after: {} }); b2.update(F.doc(null,'users','u3'), { profile: 'tc', grants: {}, active: false, permAuditId: 'lk1' }); await b2.commit(); return 'ok';")
        lk = await b.new_page(); await lk.goto('http://localhost:8765/index.html'); await lk.evaluate("sessionStorage.setItem('pv-as','u3')"); await lk.reload(); await lk.wait_for_timeout(800)
        r2 = await lk.evaluate("""async () => { const D = window.__db.docs; D['users/u3'].active = false; const F = await import('./mock/fs-dau.js'); try { await F.getDocs(F.query(F.collection(null,'tasks'), F.where('memberUids','array-contains','u3'))); return 'read-ok'; } catch (e) { return e.code; } }""")
        rec('P05', 'Tài khoản bị khóa: Rules từ chối mọi thao tác (kể cả đọc việc của mình)', r2 == 'permission-denied', r2)
        errs = [x for pg in (k, a, g, s, l) for x in pg._e]
        rec('Z01', 'Không có lỗi JavaScript trong toàn bộ kịch bản', not errs, errs[:3])
        await b.close()
    json.dump(R, open('/home/claude/tests22/flows_result.json', 'w'), ensure_ascii=False, indent=1)
asyncio.run(main())
