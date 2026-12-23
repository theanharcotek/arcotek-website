import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':900}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/index.html'); await pg.evaluate("sessionStorage.setItem('pv-as','u1')"); await pg.reload(); await pg.wait_for_timeout(1200)
        await pg.evaluate("location.hash='ct-p0'"); await pg.wait_for_timeout(600)
        await pg.click('.ptabs [data-t=gantt]'); await pg.wait_for_timeout(500)
        bars = await pg.query_selector_all('.pbar.dr')
        print('draggable bars', len(bars))
        # pick first draggable bar that has a successor
        info = await pg.evaluate("""(()=>{const T=[...document.querySelectorAll('.pbar.dr')].map(b=>b.dataset.id);return T})()""")
        bb = await bars[0].bounding_box()
        await pg.mouse.move(bb['x']+bb['width']/2, bb['y']+bb['height']/2); await pg.mouse.down()
        await pg.mouse.move(bb['x']+bb['width']/2+30*5, bb['y']+bb['height']/2, steps=8); await pg.mouse.up(); await pg.wait_for_timeout(500)
        print('modal rows', await pg.evaluate("document.querySelectorAll('.modal [data-ap]').length"), await pg.evaluate("document.querySelector('.modal h3')?.innerText"))
        print(await pg.evaluate("document.querySelector('.modal tbody').innerText"))
        before = await pg.evaluate("JSON.stringify(Object.fromEntries([...document.querySelectorAll('.modal [data-ap]')].map(x=>[x.dataset.ap, window.__db.docs['tasks/'+x.dataset.ap].due])))")
        await pg.click('.modal [data-ok]'); await pg.wait_for_timeout(800)
        after = await pg.evaluate(f"JSON.stringify(Object.fromEntries(Object.keys({before}).map(k=>[k, window.__db.docs['tasks/'+k].due])))")
        print('before', before); print('after ', after)
        print('conflicts now', await pg.evaluate("document.querySelectorAll('.pdeps path.bad').length"))
        print(errs); await b.close()
asyncio.run(main())
