# ĐO TẢI CỤC BỘ (GĐ 2.3.3) trên BẢN XEM TRƯỚC: mã web thật + Firestore giả lập trong trình duyệt (đếm lượt đọc như cách tính phí: tài liệu trả về,
# listener chỉ tính tài liệu mới / đổi). Đo thời gian và lượt đọc theo thao tác ở quy mô dữ liệu: demo / mid (¼) / max (20.000 việc, 500 CT,
# 5.000 chứng từ, 2.000 mã vật tư, 50.000 tin nhắn, 10.000 phiếu kho + 10.000 bút toán). Kết quả = SỐ ĐO MÔ PHỎNG (không phải Firebase thật).
#   python3 do-tai.py [URL bản xem trước] > ket-qua-do-tai.json     (cần: pip install playwright && playwright install chromium)
import asyncio, json, sys, time, os
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/index.html'
ROLES = {'u1': 'BGĐ', 'u8': 'Quản lý CT', 'u3': 'NV thi công / CHT', 'u7': 'Kế toán', 'u9': 'Thủ kho'}
CHROME = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
async def step(pg, name, act, wait_js=None, timeout=20000):
    a = await pg.evaluate("window.__reads.n"); t0 = time.perf_counter(); await pg.evaluate(act)
    if wait_js: await pg.wait_for_function(wait_js, timeout=timeout)
    else: await pg.wait_for_timeout(700)
    return {'buoc': name, 'ms': round((time.perf_counter() - t0) * 1000), 'doc': await pg.evaluate("window.__reads.n") - a}
async def run(b, scale, uid):
    pg = await b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    await pg.goto(BASE); await pg.evaluate(f"sessionStorage.setItem('pv-as','{uid}'); sessionStorage.setItem('pv-scale','{scale}')")
    t0 = time.perf_counter(); await pg.reload(); await pg.wait_for_function("window.__app && window.__app.S.loaded === true", timeout=60000)
    S = [{'buoc': 'Đăng nhập → sẵn sàng', 'ms': round((time.perf_counter() - t0) * 1000), 'doc': await pg.evaluate("window.__reads.n")}]
    S.append(await step(pg, 'Tổng quan (đếm máy chủ)', "location.hash='tong-quan'", "!!document.querySelector('#srvk .hint')"))
    S.append(await step(pg, 'Danh sách việc (trang 50)', "location.hash='viec-cua-toi'"))
    S.append(await step(pg, 'Tải thêm 1 trang', "document.getElementById('tMore') && document.getElementById('tMore').click()"))
    S.append(await step(pg, 'Tìm máy chủ (mã)', "window.__app.serverSearch('GV26')"))
    S.append(await step(pg, 'Mở công trình', "location.hash='ct-sp1'"))
    S.append(await step(pg, 'Mở Kho (tải danh mục + phiếu theo phân hệ)', "location.hash='kho'"))
    S.append(await step(pg, 'Rời Kho (hủy listener)', "location.hash='tong-quan'"))
    S.append(await step(pg, 'Mở tin nhắn', "location.hash='tin-nhan'"))
    st = await pg.evaluate("({ tasks: window.__app.S.tasks.length, items: Object.keys(window.__app.S.items || {}).length, moves: (window.__app.S.moves || []).length, docsTotal: Object.keys(window.__db.docs).length, bytes: JSON.stringify(window.__db.docs).length })")
    await pg.close(); return {'quyMo': scale or 'demo', 'vaiTro': ROLES[uid], 'uid': uid, 'buoc': S, 'tongDoc': sum(x['doc'] for x in S), 'trangThai': st, 'loiTrang': errs}
async def main():
    out = {'at': time.strftime('%Y-%m-%dT%H:%M:%S'), 'loai': 'SỐ ĐO MÔ PHỎNG (bản xem trước, Firestore giả lập trong trình duyệt)', 'ketQua': []}
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': CHROME} if CHROME else {}), args=['--no-sandbox'])
        for scale in ['', 'mid', 'max']:
            for uid in (ROLES if scale != 'max' else ['u1', 'u3', 'u7', 'u9']):
                try: out['ketQua'].append(await run(b, scale, uid))
                except Exception as e: out['ketQua'].append({'quyMo': scale or 'demo', 'uid': uid, 'loi': str(e)[:200]})
                r = out['ketQua'][-1]; print(f"{r.get('quyMo'):5} {uid:3} tổng đọc {r.get('tongDoc')} · " + ' · '.join(f"{x['buoc'].split(' (')[0]} {x['doc']}đ/{x['ms']}ms" for x in r.get('buoc', [])), file=sys.stderr)
        await b.close()
    print(json.dumps(out, ensure_ascii=False, indent=1))
asyncio.run(main())
