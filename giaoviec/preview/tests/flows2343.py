# GĐ 2.3.4.3 – bản xem trước (mã web thật app.js, Firestore giả lập, Chrome thật). PASS MÔ PHỎNG.
# V01 màn "Sao lưu và khôi phục": cảnh báo mới theo điểm phục hồi ĐÃ XÁC MINH (phiên bản 3) – chưa có / quá 24 giờ / điểm THIẾU DỮ LIỆU / tài liệu chưa bảo vệ /
#     khôi phục thử thất bại / gián đoạn > 48 giờ; trạng thái bình thường (có điểm xác minh < 24 giờ) không cảnh báo.
# V02 màn hiển thị các dòng mới (điểm đã xác minh, RPO, lịch tự động, RTO ƯỚC TÍNH, ngân sách sao lưu ghi rõ KHÔNG phải số chính thức) – không lỗi JS.
#   python3 flows2343.py [URL]   (cần bản xem trước dựng bằng pvbuild.sh, phục vụ ở localhost:8765)
import asyncio, json, sys, os
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/index.html'
CHROME = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
async def main():
    R = []
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': CHROME} if CHROME else {}), args=['--no-sandbox'])
        pg = await b.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('console', lambda m: errs.append('console: ' + m.text[:200]) if m.type == 'error' else None)
        await pg.goto(BASE); await pg.evaluate("sessionStorage.setItem('pv-as','u1')"); await pg.reload(); await pg.wait_for_function("window.__app && window.__app.S.loaded === true", timeout=60000)
        w = await pg.evaluate("""() => { const W = window.__app.bkWarnings, now = Date.now(), xm = { phienBan: 3, VERIFIED: 2, INCOMPLETE: 0, UNVERIFIED: 1, totCuoi: 'x', mocTotCuoiMs: now - 3600e3 };
          const base = { lastAt: now, lastIncrAt: now, lastFullAt: now, lastRestoreTestAt: now, cauTruc: { at: now, ngoaiSoDo: 0 }, xacMinhDiem: xm }, t = b => W(b, now).map(x => x[1]);
          return { ok: t(base), chua: t({ ...base, xacMinhDiem: null }), cu: t({ ...base, xacMinhDiem: { ...xm, phienBan: undefined } }), tre: t({ ...base, xacMinhDiem: { ...xm, mocTotCuoiMs: now - 30 * 3600e3 } }),
            thieu: t({ ...base, xacMinhDiem: { ...xm, INCOMPLETE: 1 } }), baoVe: t({ ...base, chuaBaoVe: 3 }), thuLoi: t({ ...base, lastRestoreTest: { exit: 6 } }), cuInc: t({ ...base, status: 'INCOMPLETE' }) }; }""")
        has = lambda k, s: any(s in x for x in w[k])
        ok = not w['ok'] and has('chua', 'ĐÃ XÁC MINH') and has('cu', 'ĐÃ XÁC MINH') and has('tre', 'Quá 24 giờ') and has('thieu', 'THIẾU DỮ LIỆU') and has('baoVe', 'chưa được sao lưu') and has('thuLoi', 'THẤT BẠI') and has('cuInc', 'INCOMPLETE')
        R.append(('V01', 'Cảnh báo theo điểm phục hồi đã xác minh (chưa có / kiểu cũ / > 24 giờ / thiếu dữ liệu / chưa bảo vệ / khôi phục thử lỗi); bình thường không cảnh báo; cảnh báo cũ vẫn còn', ok and not errs, json.dumps(w, ensure_ascii=False)[:500]))
        await pg.evaluate("""() => { const S = window.__app.S; S.stab = 'bk'; }"""); await pg.evaluate("location.hash='cai-dat'"); await pg.wait_for_timeout(800)
        btn = await pg.query_selector('[data-st="bk"]')
        if btn: await btn.click(); await pg.wait_for_timeout(1200)
        txt = await pg.evaluate("document.getElementById('app').innerText")
        need = ['ĐÃ XÁC MINH gần nhất', 'RPO hiện tại', 'Lịch tự động', 'RTO', 'Ngân sách đọc dành cho sao lưu']
        miss = [x for x in need if x not in txt]
        R.append(('V02', 'Màn Sao lưu hiển thị dòng mới (điểm đã xác minh, RPO, lịch, RTO ước tính, ngân sách) – không lỗi JS', not miss and not errs, f'thiếu: {miss} · lỗi JS: {errs[:3]}'))
        await b.close()
    for r in R: print(('PASS MÔ PHỎNG' if r[2] else 'FAIL').ljust(14), r[0], r[1], '|', r[3])
    print(f"TỔNG {sum(1 for r in R if r[2])}/{len(R)}"); sys.exit(0 if all(r[2] for r in R) else 1)
asyncio.run(main())
