# GĐ 2.3.5.1 – P0 giao diện: thư mục "01. Hợp đồng và báo giá" / "10. Hồ sơ thanh toán" chỉ hiện với người có fin.docs.view (mã web thật app.js, Firestore giả lập có mô phỏng Rules, Chrome thật). PASS MÔ PHỎNG.
#   python3 flows2351.py [URL]   (bản xem trước dựng bằng pvbuild.sh, phục vụ ở localhost:8765)
import asyncio, sys, os, json
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/index.html'
CHROME = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
VAI = {'u1': 'bgd', 'u8': 'qlct', 'u7': 'kt', 'u9': 'kho', 'u4': 'tk', 'u3': 'tc', 'u6': 'hs', 'u10': 'sysadmin'}
async def main():
    R = []
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': CHROME} if CHROME else {}), args=['--no-sandbox'])
        for uid, hs in VAI.items():
            pg = await b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.goto(BASE); await pg.evaluate(f"sessionStorage.setItem('pv-as','{uid}')"); await pg.reload()
            await pg.wait_for_function("window.__app && window.__app.S.loaded === true", timeout=60000); await pg.wait_for_timeout(1200)
            ids = await pg.evaluate("Object.entries(window.__app.S.projects || {}).slice(0, 3).map(([id, v]) => v.id || id)"); fin = 0
            for pid in ids:   # mở trang chi tiết công trình → ứng dụng đăng ký tài liệu tài chính CỦA CÔNG TRÌNH ĐANG MỞ (đúng như người dùng thật)
                await pg.evaluate(f"location.hash='ct-{pid}'"); await pg.wait_for_timeout(700)
                fin += await pg.evaluate(f"((window.__app.S.pfdoc || {{}})['{pid}'] ? 1 : 0)")
            r = await pg.evaluate("""() => { const A = window.__app, S = A.S, ps = Object.entries(S.projects || {}).map(([id, v]) => ({ id: v.id || id, ...v })), me = S.me || {}; const out = [];
              const cur = S.param; for (const p of ps.filter(x => x.id === cur)) { const box = document.createElement('div'); A.pDocs(box, p); const t = box.textContent;
                out.push({ id: p.id, hd: t.includes('Hop-dong-') || t.includes('Bao-gia-PCCC'), thuMuc: t.includes('01. Hợp đồng và báo giá'), phapLy: t.includes('02. Hồ sơ pháp lý'), tienTrongProjects: ['contracts','contract','budget','estCost','costs'].some(k => k in p) }); }
              return { n: ps.length, out }; }"""); r['fin'] = fin
            can = hs in ('bgd', 'kt')   # fin.docs.view theo perm-model (qlct: không)
            ok = len(r['out']) == 1 and all(x['hd'] == can and x['thuMuc'] == can and x['phapLy'] and not x['tienTrongProjects'] for x in r['out'])
            if can: ok = ok and r['fin'] > 0
            R.append({'uid': uid, 'hoSo': hs, 'kyVong': 'thấy hồ sơ HĐ' if can else 'KHÔNG thấy hồ sơ HĐ, vẫn thấy hồ sơ chung', 'congTrinh': r['n'], 'chiTiet': r['out'][:2], 'dat': ok and not errs, 'loi': errs[:2]})
            await pg.close()
        await b.close()
    for x in R: print(('PASS MÔ PHỎNG' if x['dat'] else 'FAIL'), x['uid'], x['hoSo'], '–', x['kyVong'], '| công trình xem được:', x['congTrinh'], json.dumps(x['chiTiet'], ensure_ascii=False)[:200], x['loi'])
    print(f"TỔNG {sum(x['dat'] for x in R)}/{len(R)} – giao diện thư mục tài chính theo vai trò (PASS MÔ PHỎNG)")
    json.dump(R, open(os.path.join(os.path.dirname(__file__), 'flows2351_result.json'), 'w'), ensure_ascii=False, indent=1)
    sys.exit(0 if all(x['dat'] for x in R) else 1)
asyncio.run(main())
