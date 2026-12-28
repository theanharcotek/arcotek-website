import asyncio
from playwright.async_api import async_playwright
R = {}
async def page(b, u):
    pg = await b.new_page(viewport={'width':1366,'height':900}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto('http://localhost:8765/index.html'); await pg.evaluate(f"sessionStorage.setItem('pv-as','{u}')"); await pg.reload(); await pg.wait_for_timeout(1000); pg._errs = errs; return pg
async def go(pg, h): await pg.evaluate(f"location.hash='{h}'"); await pg.wait_for_timeout(500)
def rec(k, ok, note=''): R[k] = ('PASS' if ok else 'FAIL', note); print(('PASS' if ok else 'FAIL'), k, note)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        # 1. Chốt dự toán p4 (chưa chốt) bởi kế toán
        pg = await page(b, 'u7'); await go(pg, 'ct-p4'); await pg.click('.ptabs [data-t=fin]'); await pg.wait_for_timeout(300)
        n = await pg.evaluate("document.querySelectorAll('[data-base]').length")
        await pg.evaluate("[...document.querySelectorAll('[data-base]')].forEach((x,i)=>{x.value=String((i+1)*1000000);x.dispatchEvent(new Event('change'))})")
        await pg.click('#bLock'); await pg.wait_for_timeout(200); await pg.click('.modal [data-ok]'); await pg.wait_for_timeout(500)
        B = await pg.evaluate("JSON.stringify(window.__db.docs['project_budget/p4'].locked||null)+' base.vt='+window.__db.docs['project_budget/p4'].base.vt")
        rec('Nhập & chốt dự toán ban đầu', n >= 10 and 'by' in B, B)
        rec('Sau khi chốt không còn ô sửa giá trị ban đầu', await pg.evaluate("document.querySelectorAll('[data-base]').length") == 0)
        # base sửa sau chốt bị rules chặn
        r = await pg.evaluate("import('./mock/fs-dau.js').then(F=>F.setDoc(F.doc(null,'project_budget','p4'),{...window.__db.docs['project_budget/p4'],base:{vt:1}}).then(()=>'ok',e=>e.code))")
        rec('Rules chặn ghi đè dự toán ban đầu đã chốt', r == 'permission-denied', r)
        # 2. Đề nghị điều chỉnh bởi kế toán
        await pg.click('#bAdj'); await pg.wait_for_timeout(200); await pg.fill('.modal #aA', '5000000'); await pg.fill('.modal #aR', 'Thử điều chỉnh'); await pg.click('.modal [data-ok]'); await pg.wait_for_timeout(500)
        adj = await pg.evaluate("Object.entries(window.__db.docs).filter(([k])=>k.startsWith('project_budget/p4/adjustments/')).map(([k,v])=>v.status+':'+v.amount).join()")
        rec('Gửi đề nghị điều chỉnh (trạng thái chờ duyệt)', 'pending:5000000' in adj, adj)
        rec('Kế toán không thấy nút duyệt', await pg.evaluate("document.querySelectorAll('[data-apr]').length") == 0)
        # 3. Quản lý CT thấy & ghi chi phí tay (chờ KT xác nhận) trên p0, không có tab HĐ
        pg2 = await page(b, 'u8'); await go(pg2, 'ct-p0'); await pg2.click('.ptabs [data-t=fin]'); await pg2.wait_for_timeout(300)
        txt = await pg2.evaluate("document.querySelector('#ptb').innerText")
        rec('Quản lý CT: không thấy giá trị HĐ / lợi nhuận', 'Giá trị HĐ' not in txt and 'Lợi nhuận' not in txt)
        await pg2.click('#cAdd2'); await pg2.wait_for_timeout(200); await pg2.fill('.modal #xA', '1234000'); await pg2.fill('.modal #xN', 'Thử chi phí'); await pg2.click('.modal [data-ok]'); await pg2.wait_for_timeout(500)
        e = await pg2.evaluate("Object.entries(window.__db.docs).filter(([k,v])=>k.startsWith('project_costs/p0/entries/m_')&&v.amount===1234000).map(([k,v])=>v.confirmed).join()")
        rec('Quản lý CT ghi chi phí → chờ kế toán xác nhận', e == 'false', e)
        # 4. BGĐ duyệt điều chỉnh p1 (u8 đề nghị) và không tự duyệt đề nghị của mình
        pg3 = await page(b, 'u1'); await go(pg3, 'ct-p1'); await pg3.click('.ptabs [data-t=fin]'); await pg3.wait_for_timeout(300)
        cur0 = await pg3.evaluate("document.querySelector('.tbl2.bud tfoot').innerText")
        await pg3.click('[data-apr]'); await pg3.wait_for_timeout(200); await pg3.click('.modal [data-ok]'); await pg3.wait_for_timeout(500)
        st = await pg3.evaluate("window.__db.docs['project_budget/p1/adjustments/a1'].status")
        cur1 = await pg3.evaluate("document.querySelector('.tbl2.bud tfoot').innerText")
        rec('BGĐ duyệt điều chỉnh → dự toán hiện hành tăng, bản ghi giữ lịch sử', st == 'approved' and cur0 != cur1, st)
        r = await pg3.evaluate("import('./mock/fs-dau.js').then(F=>F.setDoc(F.doc(null,'project_budget','p1','adjustments','mine'),{lineId:'nc',amount:1,by:'u1',status:'pending',at:1}).then(()=>F.updateDoc(F.doc(null,'project_budget','p1','adjustments','mine'),{status:'approved',dBy:'u1',dAt:1})).then(()=>'ok',e=>e.code))")
        rec('Rules chặn tự duyệt đề nghị của chính mình', r == 'permission-denied', r)
        al = await pg3.evaluate("document.querySelector('.alert2')?.innerText||''")
        rec('Cảnh báo ngưỡng ngân sách hiển thị', 'đã dùng' in al, al[:90].replace('\n',' '))
        # 5. Ngưỡng cấu hình
        await pg3.click('#bTh'); await pg3.wait_for_timeout(200); await pg3.fill('.modal [data-t="0"]', '50'); await pg3.click('.modal [data-ok]'); await pg3.wait_for_timeout(400)
        th = await pg3.evaluate("JSON.stringify(window.__db.docs['project_budget/p1'].thresholds)")
        rec('Cấu hình ngưỡng cảnh báo', th == '[50,90,100]', th)
        # 6. Phụ thuộc: chặn vòng lặp
        await go(pg3, 'ct-p0'); await pg3.click('.ptabs [data-t=gantt]'); await pg3.wait_for_timeout(300)
        first = await pg3.evaluate("[...document.querySelectorAll('[data-dep]')].map(b=>b.dataset.dep)")
        await pg3.click(f'[data-dep="{first[0]}"]'); await pg3.wait_for_timeout(300)
        dis = await pg3.evaluate("[...document.querySelectorAll('#dpNew option')].filter(o=>o.disabled).length")
        rec('Chặn liên kết vòng (tùy chọn gây vòng bị vô hiệu)', dis >= 1, f'{dis} lựa chọn bị khóa')
        await pg3.click('.modal [data-x]')
        # 7. Xuất kho có công trình → tự ghi chi phí vật tư px_
        pg4 = await page(b, 'u9')
        r = await pg4.evaluate("""(async()=>{ const n0=Object.keys(window.__db.docs).filter(k=>k.startsWith('project_costs/p2/entries/px_')).length; return n0; })()""")
        await go(pg4, 'kho'); await pg4.click('#kOut'); await pg4.wait_for_timeout(300)
        await pg4.fill('.modal #sA', 'ACT-2026-003 – Trường Mầm non Hoa Sen')
        nm = await pg4.evaluate("Object.values(window.__db.docs).find(v=>v.code==='VT002').name")
        await pg4.evaluate(f"(()=>{{const i=document.querySelector('.modal [data-f=name]');i.value={nm!r};i.dispatchEvent(new Event('input'));i.dispatchEvent(new Event('change'));const q=document.querySelector('.modal [data-f=qty]');q.value='2';q.dispatchEvent(new Event('input'));q.dispatchEvent(new Event('change'));}})()")
        await pg4.click('.modal [data-ok]'); await pg4.wait_for_timeout(700)
        n1 = await pg4.evaluate("Object.entries(window.__db.docs).filter(([k])=>k.startsWith('project_costs/p2/entries/px_')).map(([k,v])=>v.amount)")
        mv = await pg4.evaluate("Object.values(window.__db.docs).filter(v=>v.type==='out'&&v.projectId==='p2').map(m=>'price' in m.items[0] || 'total' in m)")
        rec('Xuất kho cho CT → ghi 1 dòng chi phí vật tư theo giá nhập; phiếu kho không chứa giá', len(n1) == r + 1 and n1[-1] > 0 and not any(mv), f'{n1}')
        # 8. Đổi tên công trình → liên kết giữ nguyên
        await go(pg3, 'sua-ct-p3'); await pg3.fill('#p_name', 'Siêu thị Co.op Biên Hòa (đổi tên)'); await pg3.click('#pSave'); await pg3.wait_for_timeout(600)
        await go(pg3, 'viec-cua-toi'); await pg3.wait_for_timeout(300)
        nt = await pg3.evaluate("document.querySelector('#listCard').innerText.includes('Siêu thị Co.op Biên Hòa (đổi tên)')")
        rec('Đổi tên công trình: công việc hiển thị tên mới, vẫn liên kết projectId', nt)
        # 9. Đơn đã duyệt: không còn nút xóa
        await go(pg3, 'don-tu'); 
        fid = await pg3.evaluate("Object.entries(window.__db.docs).find(([k,v])=>k.startsWith('tasks/')&&v.kind==='form'&&v.completedAt&&!v.rejected)[0].split('/')[1]")
        await go(pg3, 'hs-'+fid); rec('Đơn đã duyệt không có nút Xóa', await pg3.evaluate("!document.querySelector('#fDel')"))
        # 10. Mã công trình cấp bằng transaction
        await go(pg3, 'cong-trinh-moi'); await pg3.fill('#p_name', 'CT thử mã'); await pg3.click('#pSave'); await pg3.wait_for_timeout(600)
        code = await pg3.evaluate("Object.values(window.__db.docs).find(v=>v.name==='CT thử mã')?.code+' counter='+JSON.stringify(window.__db.docs['meta/counters'])")
        rec('Tạo công trình: cấp mã qua transaction (meta/counters)', 'ACT-2026-013' in code, code)
        for x in (pg, pg2, pg3, pg4):
            if x._errs: print('ERRORS', x._errs)
        await b.close()
asyncio.run(main())
