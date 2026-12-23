import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':900}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/index.html'); await pg.evaluate("sessionStorage.setItem('pv-as','u1')"); await pg.reload(); await pg.wait_for_timeout(1000)
        fid = await pg.evaluate("""(()=>{ const D=window.__db.docs; const e=Object.entries(D).find(([k,v])=>k.startsWith('tasks/')&&v.formType==='thanhtoan'&&v.completedAt&&!v.rejected&&!v.cancelled); if(!e) return null; const v=e[1]; const st=v.steps[v.steps.length-1]; st.status='doing'; st.pct=0; delete st.doneAt; st.ownerUid='u1'; delete v.completedAt; delete D['project_costs/p0/entries/tt_'+e[0].split('/')[1]]; v.form.data.projectId='p0'; v.form.data.loaichi='Chi phí vận chuyển'; delete v.form.data.refmua; return e[0].split('/')[1]; })()""")
        await pg.evaluate("import('./mock/fs.js').then(F=>F.setDoc(F.doc(null,'reads','u1'),{x:1},{merge:true}))"); await pg.wait_for_timeout(400)
        print('form', fid)
        for i in range(4):
            await pg.evaluate(f"location.hash='hs-{fid}'"); await pg.wait_for_timeout(500)
            btn = await pg.query_selector('#fOk')
            if not btn: break
            await btn.click(); await pg.wait_for_timeout(300)
            ok = await pg.query_selector('.modal [data-ok], .modal button.btn.green')
            if ok: await ok.click(); await pg.wait_for_timeout(700)
        e = await pg.evaluate(f"JSON.stringify(window.__db.docs['project_costs/p0/entries/tt_{fid}']||null)")
        print('done', await pg.evaluate(f"!!window.__db.docs['tasks/{fid}'].completedAt"), 'entry', e)
        print(errs); await b.close()
asyncio.run(main())
