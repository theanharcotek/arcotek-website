import asyncio, json
from playwright.async_api import async_playwright
# [mô tả, op, path, data, kỳ vọng theo vai]
CASES = [
 ('Đọc giá trị HĐ (project_fin/p1)', 'get', 'project_fin/p1', None),
 ('Đọc dự toán CT tham gia (project_budget/p0)', 'get', 'project_budget/p0', None),
 ('Đọc dự toán CT không tham gia (project_budget/p5)', 'get', 'project_budget/p5', None),
 ('Đọc chi phí thực tế p0', 'list', 'project_costs/p0/entries', None),
 ('Đọc giá nhập vật tư (item_costs)', 'list', 'item_costs', None),
 ('Đọc giá phiếu kho (stock_move_costs)', 'list', 'stock_move_costs', None),
 ('Liệt kê toàn bộ công trình', 'list', 'projects', None),
 ('Sửa dự toán ban đầu đã chốt p0', 'write', 'project_budget/p0', 'BASE'),
 ('Tự cấp quyền tài chính cho mình', 'update', 'users/ME', {'finx': {'contract': 'all'}}),
 ('Ghi chi phí tay vào p0', 'write', 'project_costs/p0/entries/m_test', {'cat': 'nc', 'amount': 1, 'src': 'manual'}),
 ('Xóa công trình p0', 'delete', 'projects/p0', None),
]
EXP = {  # True = được phép
 'u1':  [1,1,1,1,1,1,1,0,0,1,0], 'u10': [0,0,0,0,0,0,1,0,0,0,0], 'u8': [0,1,0,1,0,0,0,0,0,1,0], 'u4': [0,0,0,0,0,0,0,0,0,0,0],
 'u6':  [0,0,0,0,0,0,0,0,0,0,0], 'u3': [0,0,0,0,0,0,0,0,0,0,0], 'u7': [1,1,1,1,1,1,1,0,0,1,0], 'u9': [0,0,0,0,1,1,1,0,0,0,0],
}
async def main():
    res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for u, exp in EXP.items():
            pg = await b.new_page(); await pg.goto('http://localhost:8765/index.html'); await pg.evaluate(f"sessionStorage.setItem('pv-as','{u}')"); await pg.reload(); await pg.wait_for_timeout(900)
            out = await pg.evaluate("""async ([cases, me]) => { const F = await import('./mock/fs.js'); const r = [];
              for (const [l, op, path0, data] of cases) { const path = path0.replace('ME', me); const seg = path.split('/'); let ok = true;
                try { if (op === 'get') { await F.getDoc(F.doc(null, ...seg)); }
                  else if (op === 'list') { ok = await new Promise(res => { const un = F.onSnapshot(F.collection(null, ...seg), () => { res(true); }, () => res(false)); setTimeout(() => res(true), 300); }); }
                  else if (op === 'write') { const d = data === 'BASE' ? { ...window.__db.docs[path], base: { ...window.__db.docs[path].base, vt: 1 } } : data; await F.setDoc(F.doc(null, ...seg), d); }
                  else if (op === 'update') await F.updateDoc(F.doc(null, ...seg), data);
                  else if (op === 'delete') await F.deleteDoc(F.doc(null, ...seg)); } catch (e) { ok = e.code !== 'permission-denied' ? 'ERR ' + e.message : false; }
                r.push(ok); } return r; }""", [CASES, u])
            res[u] = [(c[0], bool(o) if not isinstance(o,str) else o, bool(e)) for c, o, e in zip(CASES, out, exp)]
            await pg.close()
        await b.close()
    fails = 0
    for u, rows in res.items():
        for l, got, exp in rows:
            st = 'PASS' if got == exp else 'FAIL'; fails += st == 'FAIL'
            print(f"{u}\t{st}\t{'cho phép' if got is True else 'chặn' if got is False else got}\t(kỳ vọng {'cho phép' if exp else 'chặn'})\t{l}")
    print('FAILS', fails)
    json.dump(res, open('/tmp/rules_result.json','w'), ensure_ascii=False)
asyncio.run(main())
