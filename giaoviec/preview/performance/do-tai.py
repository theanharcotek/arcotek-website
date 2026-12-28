# ĐO TẢI CỤC BỘ (GĐ 2.3.4.1) trên BẢN XEM TRƯỚC: mã web thật + Firestore giả lập trong trình duyệt (đếm lượt đọc như cách tính phí: tài liệu trả về,
# listener chỉ tính tài liệu mới / đổi). Quy mô: demo / mid (¼) / max (20.000 việc, 500 CT, 5.000 chứng từ, 2.000 mã vật tư, 50.000 tin nhắn, 10.000 phiếu kho
# + 10.000 bút toán). Kết quả = SỐ ĐO MÔ PHỎNG (không phải Firebase thật).
# GĐ 2.3.4.1 (QA: 40 lỗi JS ở 8/14 lần đo vẫn báo "đạt"): MỖI lần đo THẤT BẠI nếu có lỗi JS (pageerror / console.error), sai màn hình, trang trống,
# thiếu dữ liệu, thao tác lỗi hoặc thiếu vai trò. Mã thoát ≠ 0 nếu bất kỳ lần đo nào thất bại.
#   python3 do-tai.py [URL bản xem trước] > ket-qua-do-tai.json     (cần: pip install playwright && playwright install chromium)
import asyncio, json, sys, time, os
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/index.html'
ROLES14 = {'u1': 'BGĐ', 'u8': 'Quản lý CT', 'u3': 'NV thi công / CHT', 'u7': 'Kế toán', 'u9': 'Thủ kho'}
# 7 tài khoản đại diện cho 7 nhân sự (GĐ 2.3.4.1): Chỉ huy trưởng = hồ sơ "Nhân viên thi công" + vai trò chỉ huy (lead) trong đội công trình
ROLES7 = {'u1': 'Ban giám đốc', 'u8': 'Quản lý công trình', 'u7': 'Kế toán', 'u9': 'Thủ kho', 'u4': 'Kỹ sư thiết kế PCCC', 'u5': 'Chỉ huy trưởng', 'u3': 'Nhân viên kỹ thuật / thi công'}
CHROME = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
# màn hình kỳ vọng sau mỗi bước (dataset.r của #app); None = không đổi màn hình
STEPS = [('Tổng quan (đếm máy chủ)', "location.hash='tong-quan'", "!!document.querySelector('#srvk .hint')", 'dash'),
         ('Danh sách việc (trang 50)', "location.hash='viec-cua-toi'", None, 'list'),
         ('Tải thêm 1 trang', "document.getElementById('tMore') && document.getElementById('tMore').click()", None, 'list'),
         ('Tìm máy chủ (mã)', "window.__app.serverSearch('GV26')", None, None),
         ('Mở công trình', "location.hash='ct-' + window.__pid", None, 'prjd'),
         ('Mở Kho (tải danh mục + phiếu theo phân hệ)', "location.hash='kho'", None, 'kho'),
         ('Rời Kho (hủy listener)', "location.hash='tong-quan'", None, 'dash'),
         ('Mở tin nhắn', "location.hash='chat'", None, 'chat')]   # GĐ 2.3.4.1: bản 2.3.3–2.3.4 dùng 'tin-nhan' (không tồn tại → về Tổng quan) – bước này trước đây KHÔNG đo tin nhắn
CHECK = """() => { const a = document.getElementById('app'); const txt = a ? a.innerText.trim() : '';
  return { r: a ? a.dataset.r : null, len: txt.length, notFound: /Không tìm thấy công trình|Đã xảy ra lỗi|Lỗi tải dữ liệu/.test(txt), denied: /không có quyền/i.test(txt) }; }"""
async def run(b, scale, uid, label):
    pg = await b.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:160]))
    pg.on('console', lambda m: errs.append('console.error: ' + m.text[:160]) if m.type == 'error' else None)
    await pg.goto(BASE); await pg.evaluate(f"sessionStorage.setItem('pv-as','{uid}'); sessionStorage.setItem('pv-scale','{scale}')")
    t0 = time.perf_counter(); await pg.reload(); await pg.wait_for_function("window.__app && window.__app.S.loaded === true", timeout=90000)
    me = await pg.evaluate("window.__app.S.me ? { uid: window.__app.S.me.uid, profile: (window.__app.S.users[window.__app.S.me.uid] || {}).profile || null } : null")
    await pg.evaluate("window.__pid = (Object.values(window.__app.S.projects || {}).find(p => p.status === 'dang-thi-cong') || Object.values(window.__app.S.projects || {})[0] || {}).id || 'khong-co'")
    S = [{'buoc': 'Đăng nhập → sẵn sàng', 'ms': round((time.perf_counter() - t0) * 1000), 'doc': await pg.evaluate("window.__reads.n"), 'dat': True}]
    for name, act, wait_js, want in STEPS:
        a = await pg.evaluate("window.__reads.n"); t1 = time.perf_counter(); loi = None
        try:
            await pg.evaluate(act)
            if wait_js: await pg.wait_for_function(wait_js, timeout=20000)
            else: await pg.wait_for_timeout(700)
        except Exception as e: loi = 'thao-tac-loi: ' + str(e)[:120]
        c = await pg.evaluate(CHECK)
        if not loi and c['len'] < 30: loi = 'trang-trong'
        if not loi and want and c['r'] != want and not c['denied']: loi = f"sai-man-hinh: {c['r']} (kỳ vọng {want})"
        if not loi and c['notFound']: loi = 'thieu-du-lieu / thông báo lỗi trên trang'
        S.append({'buoc': name, 'ms': round((time.perf_counter() - t1) * 1000), 'doc': await pg.evaluate("window.__reads.n") - a, 'manHinh': c['r'], 'tuChoiQuyen': c['denied'], 'dat': not loi, **({'loi': loi} if loi else {})})
    qm = await pg.evaluate("window.__pvScale || null")
    st = await pg.evaluate("({ tasks: window.__app.S.tasks.length, projects: Object.keys(window.__app.S.projects || {}).length, items: Object.keys(window.__app.S.items || {}).length, moves: (window.__app.S.moves || []).length, docsTotal: Object.keys(window.__db.docs).length })")
    await pg.close()
    thieu = []
    if not me or me['uid'] != uid: thieu.append('thieu-vai-tro: không đăng nhập được ' + uid)
    if scale and st['tasks'] == 0: thieu.append('thieu-du-lieu: không có việc nào ở quy mô ' + scale)
    if scale and (not qm or any(qm['themVao'].get(k) != v for k, v in qm['yeuCau'].items())): thieu.append('sai-quy-mo: ' + json.dumps(qm and qm.get('themVao'), ensure_ascii=False))
    if scale and st['projects'] == 0: thieu.append('thieu-du-lieu: không có công trình ở quy mô ' + scale)
    fail = [x['loi'] for x in S if not x['dat']] + thieu + errs
    return {'quyMoChiTiet': qm, 'quyMo': scale or 'demo', 'vaiTro': label, 'uid': uid, 'hoSoQuyen': me and me['profile'], 'buoc': S, 'tongDoc': sum(x['doc'] for x in S), 'trangThai': st,
            'loiJS': errs, 'soLoiJS': len(errs), 'dat': not fail, 'lyDoThatBai': fail[:20]}
async def main():
    out = {'at': time.strftime('%Y-%m-%dT%H:%M:%S'), 'loai': 'SỐ ĐO MÔ PHỎNG (bản xem trước, Firestore giả lập trong trình duyệt)', 'ketQua': []}
    # GĐ 2.3.4.2: 7 nhân sự × 5 quy mô A–E ĐO THẬT (không nội suy) + 1 lần dữ liệu demo làm nền; chọn quy mô: QUY_MO=A,B,...
    scales = (os.environ.get('QUY_MO') or 'A,B,C,D,E').split(',')
    plan = [('', 'u1', 'Ban giám đốc', 'nen-demo')] + [(sc, u, l, '7-nhan-su') for sc in scales for u, l in ROLES7.items()]
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': CHROME} if CHROME else {}), args=['--no-sandbox'])
        for sc, uid, label, nhom in plan:
            try: r = await run(b, sc, uid, label)
            except Exception as e: r = {'quyMo': sc or 'demo', 'uid': uid, 'vaiTro': label, 'dat': False, 'lyDoThatBai': ['loi-chay: ' + str(e)[:200]], 'soLoiJS': 0}
            r['nhom'] = nhom; out['ketQua'].append(r)
            print(f"{'ĐẠT ' if r['dat'] else 'SAI '} [{nhom}] {r['quyMo']:5} {uid:3} {label:28} đọc {r.get('tongDoc')} · lỗi JS {r.get('soLoiJS')} · " + ('; '.join(r['lyDoThatBai'][:3]) if not r['dat'] else ' · '.join(f"{x['buoc'].split(' (')[0]} {x['doc']}đ" for x in r.get('buoc', [])[1:4])), file=sys.stderr)
        await b.close()
    K = out['ketQua']; out['tongHop'] = {'soLanDo': len(K), 'dat': sum(1 for r in K if r['dat']), 'tongLoiJS': sum(r.get('soLoiJS', 0) for r in K), 'lanCoLoiJS': sum(1 for r in K if r.get('soLoiJS'))}
    print(json.dumps(out, ensure_ascii=False, indent=1)); print(f"TỔNG: {out['tongHop']['dat']}/{len(K)} lần đo đạt · {out['tongHop']['tongLoiJS']} lỗi JS ở {out['tongHop']['lanCoLoiJS']} lần đo", file=sys.stderr)
    sys.exit(0 if out['tongHop']['dat'] == len(K) else 1)
asyncio.run(main())
