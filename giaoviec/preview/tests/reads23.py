# ĐO lượt đọc trên BẢN XEM TRƯỚC (mock Firestore đếm số tài liệu trả về cho listener / getDocs / getDoc,
# listener chỉ tính tài liệu mới hoặc thay đổi – gần với cách Firestore tính phí). Đây là SỐ ĐO MÔ PHỎNG,
# không phải số đo trên Firebase thật; dùng để so sánh trước/sau tối ưu và giữa các vai trò.
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = 'http://localhost:8765/index.html'
ROLES = {'u1': 'BGĐ', 'u8': 'Quản lý CT', 'u3': 'NV thi công / CHT', 'u7': 'Kế toán', 'u9': 'Thủ kho'}
async def measure(b, uid, big):
    pg = await b.new_page()
    await pg.goto(BASE); await pg.evaluate(f"sessionStorage.setItem('pv-as','{uid}'); sessionStorage.setItem('pv-big','{1 if big else 0}')")
    await pg.reload(); await pg.wait_for_timeout(2500 if big else 1500)
    n = lambda: pg.evaluate("window.__reads.n")
    r = {'role': uid, 'big': big}
    r['login_dashboard'] = await n()
    a = await n(); await pg.evaluate("location.hash='ct-p1'"); await pg.wait_for_timeout(1200); r['open_project'] = await n() - a
    a = await n(); await pg.evaluate("location.hash='tra-cuu'"); await pg.wait_for_timeout(600)
    try:
        await pg.fill('#lkQ', 'ACT'); await pg.evaluate("document.getElementById('lkF').requestSubmit()"); await pg.wait_for_timeout(800)
    except Exception: pass
    r['lookup'] = await n() - a
    a = await n(); await pg.evaluate("location.hash='viec-cua-toi'"); await pg.wait_for_timeout(800)
    more = await pg.evaluate("!!document.getElementById('tMore')")
    if more:
        await pg.click('#tMore'); await pg.wait_for_timeout(1500)
    r['load_more_tasks'] = (await n() - a) if more else None
    r['tasks_loaded'] = await pg.evaluate("window.__app.S.tasks.length")
    r['moves_loaded'] = await pg.evaluate("window.__app.S.moves.length")
    top = await pg.evaluate("Object.entries(window.__reads.log.reduce((m,[k,c])=>{const kk=k.replace(/\\/[A-Za-z0-9_-]{12,}/g,'/{id}');m[kk]=(m[kk]||0)+c;return m},{})).sort((a,b)=>b[1]-a[1]).slice(0,6)")
    r['top_sources'] = top
    await pg.close(); return r
async def main():
    out = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for big in (False, True):
            for uid in ROLES: out.append(await measure(b, uid, big))
        await b.close()
    for r in out: print(('LỚN ' if r['big'] else 'MẪU ') + ROLES[r['role']].ljust(18), 'đăng nhập+dashboard', str(r['login_dashboard']).rjust(5), '| mở CT', str(r['open_project']).rjust(4), '| tra cứu', str(r['lookup']).rjust(4), '| tải thêm', r['load_more_tasks'], '| việc đã tải', r['tasks_loaded'], '| phiếu', r['moves_loaded'])
    json.dump(out, open(sys.argv[1] if len(sys.argv) > 1 else 'reads23_result.json', 'w'), ensure_ascii=False, indent=1)
asyncio.run(main())
