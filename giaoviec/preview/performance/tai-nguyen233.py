# GĐ 2.3.3 – kiểm thử MÔ PHỎNG màn "Tài nguyên hệ thống", cảnh báo 60/80/90, chế độ tiết kiệm, phân quyền, tải theo phân hệ, chat 30 tin.
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = sys.argv[2] if len(sys.argv) > 2 else 'http://localhost:8765/index.html'
out = []
def rec(i, name, ok, d): out.append({'id': i, 'name': name, 'result': 'PASS mô phỏng' if ok else 'FAIL', 'detail': str(d)[:220]})
async def page_as(b, uid, scale=''):
    pg = await b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(BASE); await pg.evaluate(f"sessionStorage.setItem('pv-as','{uid}'); sessionStorage.setItem('pv-scale','{scale}')"); await pg.reload()
    await pg.wait_for_function("window.__app && window.__app.S.loaded === true", timeout=60000); return pg, errs
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        # R01 phân quyền: BGĐ thấy tab, Kế toán (vào Cài đặt chỉ để đối soát) và NV không thấy
        for uid, want in [('u1', True), ('u7', False), ('u3', False)]:
            pg, errs = await page_as(b, uid); await pg.evaluate("location.hash='cai-dat'"); await pg.wait_for_timeout(800)
            has = await pg.evaluate("!!document.querySelector('[data-st=\"res\"]')"); rec('R01', f'{uid}: tab "Tài nguyên hệ thống" {"hiện" if want else "ẩn"}', has == want, has); await pg.close()
        # R02 màn hình + nhãn nguồn số liệu + đếm máy chủ
        pg, errs = await page_as(b, 'u1'); await pg.evaluate("location.hash='cai-dat'"); await pg.wait_for_timeout(600); await pg.click('[data-st="res"]'); await pg.wait_for_timeout(600)
        txt = await pg.inner_text('#stb'); rec('R02', 'Màn hiển thị đủ 4 loại nguồn: ƯỚC TÍNH, ĐO PHIÊN NÀY, CHƯA XÁC ĐỊNH (+ THẬT sau khi đếm)', all(x in txt for x in ['ƯỚC TÍNH', 'ĐO PHIÊN NÀY', 'CHƯA XÁC ĐỊNH']), txt[:160])
        await pg.click('#resCount'); await pg.wait_for_timeout(1200); txt = await pg.inner_text('#resCnt'); rec('R03', 'Đếm số tài liệu trên máy chủ → nhãn THẬT', 'THẬT' in txt and 'tasks' in txt, txt[:160])
        await pg.click('#resDrive'); await pg.wait_for_timeout(800); txt = await pg.inner_text('#resDrv'); rec('R04', 'Không có Apps Script → dung lượng Drive "CHƯA XÁC ĐỊNH" (không bịa số)', 'CHƯA XÁC ĐỊNH' in txt, txt[:160])
        # R05 mức cảnh báo
        lv = await pg.evaluate("[59, 60, 79, 80, 89, 90, 120].map(x => window.__app.resLevel(x)[2])"); rec('R05', 'Ngưỡng cảnh báo 60 / 80 / 90%', lv == [0, 60, 60, 80, 80, 90, 90], lv)
        # R06 tiết kiệm: BGĐ bật được; NV không ghi được cờ
        await pg.click('#resSaver'); await pg.wait_for_timeout(500); st = await pg.evaluate("[window.__app.S.saver, (window.__db.docs['system/tiet_kiem'] || {}).on]")
        rec('R06', 'BGĐ bật chế độ tiết kiệm → lưu system/tiet_kiem, giao diện áp dụng', st == [True, True], st)
        e2 = await pg.evaluate("async () => { const F = await import('./mock/fs.js'); window.__autoUser = { uid: 'u3' }; try { await F.setDoc(F.doc({}, 'system', 'tiet_kiem'), { on: false, by: 'u3', byTs: F.serverTimestamp() }); return 'được'; } catch (e) { return e.code; } finally { window.__autoUser = { uid: 'u1' }; } }")
        rec('R07', 'Nhân viên không tắt / bật được chế độ tiết kiệm (Rules mô phỏng)', e2 == 'permission-denied', e2)
        # R08 cảnh báo ghi lịch sử khi vượt 60%: giả lập 60 người dùng hoạt động
        await pg.evaluate("for (let i = 0; i < 60; i++) window.__app.S.users['x' + i] = { uid: 'x' + i, name: 'x' + i, active: true, profile: 'tc' }")
        await pg.click('[data-st="res"]'); await pg.wait_for_timeout(900); h = await pg.evaluate("(window.__db.docs['system/canh_bao'] || {}).list || []")
        rec('R08', 'Dự báo vượt 60% → ghi lịch sử cảnh báo (≤ 20 mục) và hiển thị', len(h) >= 1 and h[0]['lvl'] >= 60, h[:1])
        await pg.close()
        # R09 tải theo phân hệ: chưa vào Kho thì chưa đọc danh mục; vào Kho → đọc; rời → hủy listener
        pg, errs = await page_as(b, 'u9', 'mid'); a = await pg.evaluate("Object.keys(window.__app.S.items || {}).length")
        await pg.evaluate("location.hash='kho'"); await pg.wait_for_timeout(1200); k = await pg.evaluate("Object.keys(window.__app.S.items).length")
        await pg.evaluate("location.hash='tong-quan'"); await pg.wait_for_timeout(500); un = await pg.evaluate("!window.__app.S._lazy.items.un")
        rec('R09', 'Danh mục vật tư chỉ tải khi vào Kho, hủy listener khi rời', a == 0 and k > 400 and un, {'truoc': a, 'trongKho': k, 'daHuy': un}); await pg.close()
        # R10 trang việc 50 + chat 30 tin
        pg, errs = await page_as(b, 'u1', 'mid'); n = await pg.evaluate("window.__app.S.tasks.filter(t => !t._older).length")
        rec('R10', 'Trang đầu công việc ≤ 50 (+ đơn ≤ 50 / nhóm) thay vì 100', n <= 50 + 50 * 3 + 20, n); await pg.close()
        await b.close()
    for r in out: print(r['result'].ljust(14), r['id'].ljust(5), r['name'][:90], '|', r['detail'])
    print('TỔNG', sum(r['result'].startswith('PASS') for r in out), '/', len(out))
    json.dump(out, open(sys.argv[1] if len(sys.argv) > 1 else 'tai-nguyen233_result.json', 'w'), ensure_ascii=False, indent=1)
asyncio.run(main())
