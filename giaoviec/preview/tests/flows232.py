# GĐ 2.3.2 – mô phỏng trên bản xem trước: (1) ký số dư đầu kỳ 3 vai trò + đối chiếu băm trình duyệt ↔ script chuyển đổi;
# (2) mất kết nối giữa phiếu nhận 20 dòng → TẢI LẠI TRANG thật → bấm "Tiếp tục ghi" trên giao diện → đủ dòng, không trùng. Kết quả: PASS mô phỏng.
import asyncio, json, sys, subprocess, os
from playwright.async_api import async_playwright
BASE = 'http://localhost:8765/index.html'
SCRIPTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'staging', 'scripts')
PRE = "const F = await import('./mock/fs-dau.js'); const A = window.__app, S = A.S, D = window.__db.docs, db = {}; const ok = (c, m) => { if (!c) throw new Error(m || 'sai'); };" \
      "const denied = async p => { try { await p; return false; } catch (e) { return e.code === 'permission-denied'; } };"
out = []
def rec(i, name, ok, d): out.append({'id': i, 'name': name, 'result': 'PASS mô phỏng' if ok else 'FAIL', 'detail': d})
async def page_as(b, uid, keep=None):
    pg = await b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(BASE); await pg.evaluate(f"sessionStorage.setItem('pv-as','{uid}')")
    if keep: await pg.evaluate("k => sessionStorage.setItem('pv-db', k)", keep)
    await pg.reload(); await pg.wait_for_timeout(1500); return pg, errs
SWITCH_JS = "window.__switchAs = async u => { window.__autoUser = { uid: u }; window.__app.S.me = { ...window.__db.docs['users/' + u], uid: u }; };"
async def switch(pg, uid):   # đổi người dùng mô phỏng trong cùng phiên dữ liệu
    await pg.evaluate("u => { window.__autoUser = { uid: u }; window.__app.S.me = { ...window.__db.docs['users/' + u], uid: u }; }", uid)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        # ---- (1) số dư đầu kỳ ----
        pg, errs = await page_as(b, 'u7'); await pg.evaluate(SWITCH_JS)
        r = await pg.evaluate("async () => {" + PRE + """
          // GĐ 2.3.3: BGĐ lập đợt chốt (Rules chính) → chế độ CHỐT SỔ → Kế toán được chỉ định lập số dư
          await window.__switchAs('u1'); const t = Date.now(), cs = await A.csCreate({ cutoff: t - 120000, openFrom: t - 60000, openUntil: t + 3600e3, signers: { kho: 'u9', ketoan: 'u7', bgd: 'u1' } });
          window.__rulesMode = 'chotso'; await window.__switchAs('u7');
          if (S._ensure) await S._ensure('items');   // GĐ 2.3.4: danh mục vật tư tải theo phân hệ (2.3.3) – tệp số dư phải lập từ danh mục ĐẦY ĐỦ như thao tác thật
          const items = Object.fromEntries(Object.keys(S.items).map((id, k) => [id, { qty: +(S.items[id].qty || 0), value: (+(S.items[id].qty || 0)) * (1000 + k) }]));
          const C = { id: cs, ...D['chot_so/' + cs] }; window.__cs = C;
          const id = await A.obCreate(JSON.stringify({ items }), C, 'G23'); const ob = D['opening_balance/' + id];
          const bad = await denied(F.updateDoc(F.doc(db, 'opening_balance', id), { note: 'sửa' }));
          return JSON.stringify({ id, ob: { cutoff: ob.cutoff, items: ob.items, hash: ob.hash, hashQty: ob.hashQty }, bad }); }""")
        r = json.loads(r); ob = r['ob']
        node = subprocess.run(['node', '--input-type=module', '-e', f"import {{ obHashes }} from '{SCRIPTS}/migrate-lib.mjs'; console.log(JSON.stringify(obHashes({json.dumps({'cutoff': ob['cutoff'], 'items': ob['items']})})))"], capture_output=True, text=True)
        H = json.loads(node.stdout or '{}')
        rec('G23', 'Kế toán lập số dư; băm trình duyệt = băm script chuyển đổi; nội dung không sửa được', H.get('hash') == ob['hash'] and H.get('hashQty') == ob['hashQty'] and r['bad'], f"băm {ob['hash'][:12]}… khớp={H.get('hash') == ob['hash']}; sửa bị chặn={r['bad']}")
        steps = [('u1', 'bgd', 'BGĐ duyệt trước khi đủ chữ ký', False), ('u7', 'ketoan', 'Kế toán ký TRƯỚC Thủ kho', False), ('u7', 'kho', 'Kế toán ký thay vai trò Thủ kho', False), ('u9', 'kho', 'Thủ kho ký số lượng', True),
                 ('u3', 'ketoan', 'Nhân viên thi công ký vai trò Kế toán', False), ('u7', 'ketoan', 'Kế toán ký giá trị', True), ('u1', 'bgd', 'BGĐ phê duyệt', True)]
        res = []
        for uid, role, name, want in steps:
            await switch(pg, uid)
            got = await pg.evaluate("async ([id, role]) => {" + PRE + """
              const f = new File([new TextEncoder().encode('bien-ban-' + role + '-' + Date.now())], 'bien-ban.pdf');
              const sg = {}; for (const x of ['kho', 'ketoan', 'bgd']) if (D['opening_balance/' + id + '/sign/' + x]) sg[x] = D['opening_balance/' + id + '/sign/' + x];
              // gọi THẲNG Firestore (bỏ qua kiểm tra giao diện) để chứng minh Rules mô phỏng cũng chặn
              const direct = await F.setDoc(F.doc(db, 'opening_balance', id, 'sign', role), { uid: S.me.uid, hash: role === 'kho' ? window.__db.docs['opening_balance/' + id].hashQty : window.__db.docs['opening_balance/' + id].hash, at: F.serverTimestamp(), evidenceSha: 'e'.repeat(64) }).then(() => true, () => false);
              if (direct) { delete D['opening_balance/' + id + '/sign/' + role]; }
              let ui = true; try { await A.obSign(id, window.__db.docs['opening_balance/' + id], role, f, window.__cs, sg); } catch (e) { ui = false; } return [direct, ui]; }""", [r['id'], role])
            got = got[0] and got[1] if want else not (got[0] or got[1])
            got = got if want else not got
            res.append(f"{name}: {'được' if got else 'chặn'}"); rec('G24', name + (' → cho phép' if want else ' → chặn') + ' (Rules mô phỏng + giao diện)', got == want, 'được' if got else 'chặn')
        await pg.close()
        # ---- (2) mất kết nối giữa phiếu 20 dòng, tải lại trang, tiếp tục bằng nút trên giao diện ----
        pg, errs = await page_as(b, 'u7')
        keep = await pg.evaluate("async () => {" + PRE + """
          const id = 'g25'; D['tasks/' + id] = { kind: 'form', formType: 'mua', code: 'DTG25', title: 'Mua vật tư G25', titleN: 'mua vat tu g25', memberUids: ['u7', 'u1'], completedAt: Date.now(), updatedAt: Date.now(), createdAt: Date.now(),
            form: { type: 'mua', total: 2000, data: { projectId: 'p1', nhanhang: 'Giao thẳng công trình', items: Array.from({ length: 20 }, (_, i) => ({ ten: 'VT' + i, sl: 10, gia: 10 })) } }, steps: [{ name: 'Duyệt', ownerUid: 'u1', status: 'done' }], log: [] };
          const po = { ...D['tasks/' + id], id }; let n = 0;
          try { await A.postReceipt(po, po.form.data.items.map((r, i) => ({ i, qty: 10, price: 10 })), 'G25', 'site', () => { if (++n === 7) throw Object.assign(new Error('mất kết nối'), { code: 'unavailable' }); }); } catch (e) {}
          return JSON.stringify(window.__db.docs); }""")
        await pg.close()
        pg, errs = await page_as(b, 'u7', keep)                                  # TẢI LẠI TRANG THẬT, dữ liệu giữ nguyên
        st = await pg.evaluate("() => { const D = window.__db.docs, k = Object.keys(D).find(x => /^receipts\\/[^/]+$/.test(x) && D[x].poId === 'g25'); return JSON.stringify({ restored: !!window.__pvRestored, rid: k && k.split('/')[1], status: k && D[k].status, lines: Object.keys(D).filter(x => k && x.startsWith(k + '/lines/')).length }); }")
        st = json.loads(st)
        await pg.evaluate("location.hash = 'hs-g25'"); await pg.wait_for_timeout(1500)
        btn = await pg.query_selector('[data-rres]')
        if btn: await btn.click(); await pg.wait_for_timeout(2500)
        fin = json.loads(await pg.evaluate("rid => { const D = window.__db.docs; return JSON.stringify({ status: D['receipts/' + rid].status, lines: Object.keys(D).filter(x => x.startsWith('receipts/' + rid + '/lines/')).length, ent: Object.keys(D).filter(x => x.includes('/entries/rcv_' + rid + '_')).length, rcv: Array.from({ length: 20 }, (_, i) => (D['po_track/g25/lines/' + i] || {}).rcv) }); }", st['rid']))
        okR = st['restored'] and st['status'] == 'dang-ghi' and 0 < st['lines'] < 20 and bool(btn) and fin['status'] == 'xong' and fin['lines'] == 20 and fin['ent'] == 20 and all(x == 10 for x in fin['rcv'])
        rec('G25', 'Mất kết nối giữa phiếu 20 dòng → tải lại trang → nút "Tiếp tục ghi" → đủ 20 dòng, 20 bút toán, lũy kế đúng, không trùng', okR,
            f"sau ngắt: {st['lines']}/20 dòng, '{st['status']}'; nút: {'có' if btn else 'KHÔNG'}; sau tiếp tục: {fin['lines']} dòng, {fin['ent']} bút toán, '{fin['status']}'")
        for e in errs: rec('PAGEERR', 'lỗi trang', False, e[:200])
        await pg.close(); await b.close()
    for r in out: print(r['result'].ljust(14), r['id'].ljust(6), r['name'][:90], '|', r['detail'])
    print('TỔNG', sum(r['result'].startswith('PASS') for r in out), '/', len(out))
    json.dump(out, open(sys.argv[1] if len(sys.argv) > 1 else 'flows232_result.json', 'w'), ensure_ascii=False, indent=1)
asyncio.run(main())
