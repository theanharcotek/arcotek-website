# GĐ 2.3.4.2 – bản xem trước (mã web thật app.js, Firestore giả lập, Chrome thật). PASS MÔ PHỎNG.
# P01 cảnh báo màn "Sao lưu và khôi phục" theo trạng thái chuẩn mới · P02–P06 dữ liệu mô phỏng A–E đúng số lượng, phòng chat trước tin nhắn, giao diện tiếng Việt không lỗi JS
# P07 quy mô không hợp lệ → báo lỗi rõ (không âm thầm tạo thiếu) · P08 trang không tải Google Fonts (phông hệ thống)
import asyncio, json, sys, os
from playwright.async_api import async_playwright
BASE = 'http://localhost:8765/index.html'
CHROME = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
async def page(b, scale='', uid='u1'):
    pg = await b.new_page(); errs = []; reqs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('console', lambda m: errs.append('console: ' + m.text[:200]) if m.type == 'error' else None)
    pg.on('request', lambda r: reqs.append(r.url))
    await pg.goto(BASE); await pg.evaluate(f"sessionStorage.setItem('pv-as','{uid}'); sessionStorage.setItem('pv-scale','{scale}')"); await pg.reload()
    return pg, errs, reqs
async def main():
    R = []
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': CHROME} if CHROME else {}), args=['--no-sandbox'])
        pg, errs, reqs = await page(b); await pg.wait_for_function("window.__app && window.__app.S.loaded === true", timeout=60000)
        w = await pg.evaluate("""() => { const W = window.__app.bkWarnings, now = Date.now(), base = { lastAt: now, lastIncrAt: now, lastFullAt: now, lastRestoreTestAt: now, cauTruc: { at: now, ngoaiSoDo: 0 } };
          const t = b => W(b, now).map(x => x[1]);
          return { ok: t({ ...base, trangThaiChuan: 'COMPLETE_VERIFIED' }), inc: t({ ...base, status: 'INCOMPLETE' }), warn: t({ ...base, trangThaiChuan: 'COMPLETE_WITH_WARNINGS' }),
            nostr: t({ ...base, cauTruc: null }), ngoai: t({ ...base, cauTruc: { at: now, ngoaiSoDo: 2 } }), stall: t({ ...base, chuKy: { khongTienTrien: true } }) }; }""")
        ok = not w['ok'] and any('INCOMPLETE' in x for x in w['inc']) and any('CÓ CẢNH BÁO' in x for x in w['warn']) and any('quét cấu trúc' in x for x in w['nostr']) and any('ngoài sơ đồ' in x for x in w['ngoai']) and any('KHÔNG TIẾN TRIỂN' in x for x in w['stall'])
        R.append(('P01', 'Màn Sao lưu: cảnh báo INCOMPLETE / CÓ CẢNH BÁO / chưa quét cấu trúc / ngoài sơ đồ / không tiến triển; bình thường không cảnh báo', ok and not errs, json.dumps(w, ensure_ascii=False)[:400]))
        fonts = [u for u in reqs if 'fonts.googleapis' in u or 'fonts.gstatic' in u]
        fam = await pg.evaluate("getComputedStyle(document.body).fontFamily"); vi = await pg.evaluate("document.getElementById('app').innerText.includes('Tổng quan') || document.body.innerText.includes('Công việc')")
        R.append(('P08', 'Không tải Google Fonts; phông dự phòng hệ thống; chữ tiếng Việt hiển thị', not fonts and vi, f'yêu cầu phông ngoài: {len(fonts)} · font-family: {fam[:80]}'))
        await pg.close()
        for i, sc in enumerate('ABCDE'):
            pg, errs, _ = await page(b, sc, 'u1'); await pg.wait_for_function("window.__app && window.__app.S.loaded === true", timeout=120000)
            q = await pg.evaluate("window.__pvScale"); await pg.evaluate("location.hash='chat'"); await pg.wait_for_timeout(800)
            txt = await pg.evaluate("document.getElementById('app').innerText"); await pg.close()
            dung = q and all(q['themVao'][k] == v for k, v in q['yeuCau'].items()) and q['phongChat'] >= 2
            R.append((f'P0{i + 2}', f'Quy mô {sc}: số lượng thêm vào ĐÚNG bảng yêu cầu từng collection (việc / chứng từ tách riêng), phòng chat trước tin nhắn, màn Tin nhắn hiện phòng mô phỏng, 0 lỗi JS',
                      bool(dung) and not errs and 'mô phỏng' in txt, json.dumps({'themVao': q and q['themVao'], 'phong': q and q['phongChat'], 'nen': q and sum(q['nen'].values()), 'loiJS': errs[:2]}, ensure_ascii=False)))
        pg, errs, _ = await page(b, 'Z'); await pg.wait_for_timeout(2500); await pg.close()
        R.append(('P07', 'pv-scale không hợp lệ → báo lỗi rõ ràng (không tạo dữ liệu thiếu)', any('pv-scale không hợp lệ' in e for e in errs), '; '.join(errs[:1])))
        await b.close()
    R.sort()
    for r in R: print(('PASS MÔ PHỎNG' if r[2] else 'FAIL').ljust(14), r[0], r[1], '|', r[3])
    n = sum(1 for r in R if r[2]); print(f'TỔNG {n}/{len(R)}')
    json.dump([{'id': r[0], 'ten': r[1], 'dat': r[2], 'chiTiet': r[3]} for r in R], open(os.path.join(os.path.dirname(__file__), 'flows2342_result.json'), 'w'), ensure_ascii=False, indent=1)
    sys.exit(0 if n == len(R) else 1)
asyncio.run(main())
