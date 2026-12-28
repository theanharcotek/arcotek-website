# Tìm kiếm phía máy chủ + số liệu Dashboard trên bản xem trước (dữ liệu LỚN: 2.000 việc 2023–2025). Kết quả: PASS mô phỏng.
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = 'http://localhost:8765/index.html'
JS = """async (uid) => {
  const A = window.__app, S = A.S, D = window.__db.docs, R = [], ok = (c, m) => { if (!c) throw new Error(m); };
  const vis = Object.entries(D).filter(([k, v]) => /^tasks\\/[^/]+$/.test(k) && (uid === 'u1' || (v.memberUids || []).includes(uid))).map(([k, v]) => ({ ...v, id: k.split('/')[1] })).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const run = async (name, fn) => { try { R.push([name, 'PASS mô phỏng', await fn()]); } catch (e) { R.push([name, 'FAIL', e.message]); } };
  for (const [lbl, idx] of [['trang 5', 450], ['trang 10', 950], ['năm 2023', vis.findIndex(t => (t.due || '').startsWith('2023'))]]) {
    await run('Tìm theo mã – hồ sơ ở ' + lbl, async () => { const t = vis[idx]; ok(t, 'không có dữ liệu'); const loaded = S.tasks.some(x => x.id === t.id);
      const r0 = window.__reads.n, res = await A.serverSearch(t.code), cost = window.__reads.n - r0;
      ok(res.some(x => x.id === t.id), 'không tìm thấy ' + t.code); ok(S.tasks.some(x => x.id === t.id), 'không mở được chi tiết');
      return `${t.code} (${loaded ? 'đã tải sẵn' : 'CHƯA tải'}) → tìm thấy, tốn ${cost} lượt đọc`; }); }
  await run('Tìm theo đầu tên không dấu ("Viec lon #19")', async () => { const res = await A.serverSearch('Việc lớn #19'); ok(res.length > 0 && res.every(x => (x.titleN || '').startsWith('viec lon #19')), 'sai'); return res.length + ' kết quả'; });
  await run('Mã không tồn tại / ngoài phạm vi', async () => { const res = await A.serverSearch('ZZ99'); ok(!res.length, 'trả kết quả lạ'); return '0 kết quả'; });
  await run('Dashboard: số liệu máy chủ = toàn bộ dữ liệu được xem, không phải 1 trang', async () => { const c = await A.serverCounts(), today = (d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'))(new Date());   // GĐ 2.3.4.1: ngày ĐỊA PHƯƠNG như ymd() của app (bản cũ dùng UTC → lệch từ 0–7 giờ sáng giờ VN)
    const open = vis.filter(t => t.completedAt === null).length, over = vis.filter(t => t.completedAt === null && t.due && t.due < today).length;
    ok(c.total === vis.length && c.open === open && c.overdue === over, `máy chủ ${c.total}/${c.open}/${c.overdue} ≠ thực ${vis.length}/${open}/${over}`);
    return `tổng ${c.total} (đã tải ${S.tasks.length}), đang làm ${c.open}, quá hạn ${c.overdue} – khớp toàn bộ dữ liệu`; });
  return R; }"""
async def main():
    out = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for uid in ['u3', 'u1']:
            pg = await b.new_page(); await pg.goto(BASE)
            await pg.evaluate(f"sessionStorage.setItem('pv-as','{uid}'); sessionStorage.setItem('pv-big','1')"); await pg.reload(); await pg.wait_for_timeout(3000)
            for name, st, d in await pg.evaluate(JS, uid): out.append({'role': uid, 'name': name, 'result': st, 'detail': d})
            await pg.close()
        await b.close()
    for r in out: print(r['result'].ljust(14), r['role'], r['name'], '|', r['detail'])
    print('TỔNG', sum(r['result'].startswith('PASS') for r in out), '/', len(out))
    json.dump(out, open(sys.argv[1] if len(sys.argv) > 1 else 'search231_result.json', 'w'), ensure_ascii=False, indent=1)
asyncio.run(main())
