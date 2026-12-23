import asyncio, sys, json
from playwright.async_api import async_playwright
ROUTES = sys.argv[1].split(';;') if len(sys.argv)>1 else ['cong-trinh']
AS = sys.argv[2] if len(sys.argv)>2 else 'u1'
W,H = (int(x) for x in (sys.argv[3] if len(sys.argv)>3 else '1366x768').split('x'))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':W,'height':H})
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)+' '+str(e.stack)[:600]))
        pg.on('console', lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
        import http.server
        await pg.goto('http://localhost:8765/index.html')
        await pg.evaluate(f"sessionStorage.setItem('pv-as','{AS}')")
        await pg.reload(); await pg.wait_for_timeout(1200)
        for r in ROUTES:
            if r.startswith('click:'):
                await pg.click(r[6:]); await pg.wait_for_timeout(500)
            elif r.startswith('shot:'):
                await pg.screenshot(path=r[5:], full_page=False)
            elif r.startswith('full:'):
                await pg.screenshot(path=r[5:], full_page=True)
            elif r.startswith('js:'):
                print('JS', await pg.evaluate(r[3:]))
            else:
                await pg.evaluate(f"location.hash='{r}'"); await pg.wait_for_timeout(700)
                ov = await pg.evaluate("document.documentElement.scrollWidth>innerWidth")
                print(r, 'hscroll' if ov else 'ok', (await pg.evaluate("document.querySelector('.content')?.innerText.slice(0,120).replace(/\\n/g,' | ')")))
        for e in errs: print(e)
        await b.close()
asyncio.run(main())
