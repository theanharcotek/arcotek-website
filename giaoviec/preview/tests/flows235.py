# GĐ 2.3.5 – bản xem trước (mã web thật app.js, Firestore giả lập, Chrome thật). PASS MÔ PHỎNG.
# W01 cảnh báo sao lưu 2 mức xác minh: chỉ có THEO NHÓM < 24 giờ → không cảnh báo 24 giờ nhưng nhắc chưa có ĐẦY ĐỦ; ĐẦY ĐỦ > 8 ngày → cảnh báo; cả hai cũ > 24 giờ → cảnh báo.
# W02 bộ quản lý tài nguyên 4 mức: mức theo % đúng ngưỡng; ≥ 90% hiện dải cảnh báo cho mọi người, không xóa dữ liệu (số công việc giữ nguyên), không tắt tiết kiệm.
# W03 nhãn MÔI TRƯỜNG THỬ NGHIỆM: config projectId khác production → có dải cam + tiền tố tiêu đề; bản xem trước không projectId → không có.
#   python3 flows235.py [URL]   (cần bản xem trước dựng bằng pvbuild.sh, phục vụ ở localhost:8765)
import asyncio, sys, os
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/index.html'
CHROME = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
async def main():
    R = []
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': CHROME} if CHROME else {}), args=['--no-sandbox'])
        pg = await b.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto(BASE); await pg.evaluate("sessionStorage.setItem('pv-as','u1')"); await pg.reload(); await pg.wait_for_function("window.__app && window.__app.S.loaded === true", timeout=60000)
        w = await pg.evaluate("""() => { const W = window.__app.bkWarnings, now = Date.now(), H = 3600e3;
          const base = { lastAt: now, lastIncrAt: now, lastFullAt: now, lastRestoreTestAt: now, cauTruc: { at: now, ngoaiSoDo: 0 } }, t = x => W({ ...base, xacMinhDiem: { phienBan: 3, VERIFIED: 1, VERIFIED_NHOM: 1, INCOMPLETE: 0, ...x } }, now).map(y => y[1]);
          return { nhomMoi: t({ mocTotNhomMs: now - 2 * H }), duMoiNhom: t({ mocTotCuoiMs: now - 3 * 24 * H, mocTotNhomMs: now - 2 * H }), duCu: t({ mocTotCuoiMs: now - 9 * 24 * H, mocTotNhomMs: now - 2 * H }), haiCu: t({ mocTotCuoiMs: now - 30 * H, mocTotNhomMs: now - 26 * H }) }; }""")
        has = lambda k, s: any(s in x for x in w[k])
        ok = (not has('nhomMoi', 'Quá 24 giờ')) and has('nhomMoi', 'Chưa có điểm XÁC MINH ĐẦY ĐỦ') and not w['duMoiNhom'] and has('duCu', 'quá hạn tuần') and not has('duCu', 'Quá 24 giờ') and has('haiCu', 'Quá 24 giờ')
        R.append(('W01', 'Cảnh báo 2 mức xác minh (theo nhóm hằng ngày / đầy đủ hằng tuần)', ok, str(w)[:400]))
        r = await pg.evaluate("""() => { const A = window.__app, n0 = A.S.tasks.length, m = [0, 59, 60, 79, 80, 89, 90, 99].map(A.mucTaiNguyen);
          A.apMucTaiNguyen(95); const ban = document.getElementById('resBanner');
          return { m, muc: A.S.resMuc, ban: ban ? ban.textContent : null, tasks: [n0, A.S.tasks.length], saver: A.S.saver }; }""")
        await pg.wait_for_timeout(300)
        ok2 = r['m'] == [0, 0, 60, 60, 80, 80, 90, 90] and r['muc'] == 90 and r['ban'] and 'Không có dữ liệu nào bị xóa' in r['ban'] and r['tasks'][0] == r['tasks'][1] and r['saver'] is True
        R.append(('W02', 'Bộ quản lý tài nguyên 4 mức – ngưỡng đúng, không xóa dữ liệu, tiết kiệm giữ bật', ok2, str(r)[:400]))
        await pg.route('**/config.js', lambda route: route.fulfill(content_type='application/javascript', body='export const firebaseConfig={apiKey:"preview",projectId:"arcotek-staging"};export const LOGIN_DOMAIN="arcotek.vn";export const UPLOAD_URL="https://preview.local/upload";\n'))
        pg2 = await b.new_page(); await pg2.route('**/config.js', lambda route: route.fulfill(content_type='application/javascript', body='export const firebaseConfig={apiKey:"preview",projectId:"arcotek-staging"};export const LOGIN_DOMAIN="arcotek.vn";export const UPLOAD_URL="https://preview.local/upload";\n'))
        await pg2.goto(BASE); await pg2.wait_for_timeout(2500)
        e2 = await pg2.evaluate("() => ({ b: (document.getElementById('envBanner') || {}).textContent || null, t: document.title })")
        e1 = await pg.evaluate("() => !!document.getElementById('envBanner')")
        ok3 = bool(e2['b']) and 'MÔI TRƯỜNG THỬ NGHIỆM' in e2['b'] and e2['t'].startswith('[THỬ NGHIỆM]') and not e1
        R.append(('W03', 'Nhãn MÔI TRƯỜNG THỬ NGHIỆM theo projectId (staging có, xem trước không)', ok3, str(e2) + f' · bản thường có nhãn: {e1}'))
        R.append(('W04', 'Không lỗi JS', not errs, str(errs[:3])))
        await b.close()
    for x in R: print(('PASS MÔ PHỎNG' if x[2] else 'FAIL').ljust(14), x[0], x[1], '|', x[3])
    print(f"TỔNG {sum(1 for x in R if x[2])}/{len(R)}"); sys.exit(0 if all(x[2] for x in R) else 1)
asyncio.run(main())
