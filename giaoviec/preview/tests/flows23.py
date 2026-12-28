# Kiểm thử luồng GĐ 2.3 trên BẢN XEM TRƯỚC (mock Firestore + Rules mô phỏng trong seed.js).
# Kết quả là "PASS mô phỏng" – KHÔNG thay thế Firestore Emulator / Staging.
# Chạy: python3 -m http.server 8765 (trong thư mục bản xem trước), rồi python3 flows23.py
import asyncio, json, sys
from playwright.async_api import async_playwright

BASE = 'http://localhost:8765/index.html'
PRE = """
const F = await import('./mock/fs-dau.js'); const A = window.__app, S = A.S, D = window.__db.docs, db = {};
const ok = (c, m) => { if (!c) throw new Error(m || 'sai kỳ vọng'); };
const denied = async p => { try { await p; return false; } catch (e) { return e.code === 'permission-denied'; } };
const fails = async p => { try { await p; return ''; } catch (e) { return e.message || String(e); } };
"""
TESTS = {
 'u7': [
  ('G01', 'Kế toán: thấy đủ đơn tài chính, không thấy đơn nghỉ phép không liên quan, công tác chỉ khi có chi phí', """
    const mine = t => (t.memberUids || []).includes('u7');
    const forms = Object.entries(D).filter(([k, v]) => /^tasks\\/[^/]+$/.test(k) && v.kind === 'form').map(([k, v]) => ({ ...v, id: k.split('/')[1] }));
    const vis = new Set(S.tasks.map(t => t.id));
    const exp = forms.filter(t => mine(t) || ['mua', 'vattu', 'tamung', 'thanhtoan'].includes(t.formType) || (t.formType === 'congtac' && t.hasCost));
    const leak = S.tasks.filter(t => t.kind === 'form' && !mine(t) && (t.formType === 'nghi' || (t.formType === 'congtac' && !t.hasCost)));
    ok(!leak.length, 'lộ ' + leak.map(t => t.code).join(','));
    const miss = exp.filter(t => !vis.has(t.id)); ok(!miss.length, 'thiếu ' + miss.map(t => t.code).join(','));
    return `thấy ${exp.length} đơn đúng phạm vi, 0 đơn nghỉ phép / công tác không chi phí`; """),
  ('G02', 'Kế toán: truy vấn mọi đơn (kind==form) bị Rules chặn', """
    ok(await denied(F.getDocs(F.query(F.collection(db, 'tasks'), F.where('kind', '==', 'form')))), 'không bị chặn');
    ok(!(await denied(F.getDocs(F.query(F.collection(db, 'tasks'), F.where('kind', '==', 'form'), F.where('formType', 'in', ['mua', 'thanhtoan']))))), 'truy vấn đơn tài chính bị chặn');
    return 'chặn truy vấn rộng, cho truy vấn đúng nhóm'; """),
  ('G07', 'Duyệt bước cuối: đơn + bút toán phân bổ 2 CT + sổ quỹ ghi CÙNG giao dịch', """
    const id = 'g07f'; D['tasks/' + id] = { kind: 'form', formType: 'thanhtoan', code: 'DTG07', memberUids: ['u3', 'u7'], assigneeUid: 'u3', createdAt: Date.now(), updatedAt: Date.now(),
      form: { type: 'thanhtoan', total: 1000000, data: { noidung: 'G07', projectId: 'p1', alloc: [{ projectId: 'p1', cat: 'nc', amount: 600000, cum: 600000 }, { projectId: 'p0', cat: 'vc', amount: 300000, cum: 900000 }] } },
      steps: [{ name: 'Kế toán thanh toán', ownerUid: 'u7', status: 'pending' }], log: [] };
    await A.mutateTask(id, t => { t.steps.forEach(s => s.status = 'done'); t.completedAt = Date.now(); }, ['steps', 'completedAt', 'updatedAt'], (tx, t) => A.postingOps(t).forEach(([r, d]) => tx.set(r, d)));
    ok(D['project_costs/p1/entries/tt_g07f_0']?.amount === 600000 && D['project_costs/p0/entries/tt_g07f_1']?.amount === 300000, 'thiếu bút toán');
    ok(D['fin_tx/pay_g07f']?.amount === 1000000, 'thiếu sổ quỹ'); ok(!!D['tasks/g07f'].completedAt, 'đơn chưa xong');
    return '2 bút toán + 1 sổ quỹ + đơn hoàn tất trong 1 giao dịch'; """),
  ('G08', 'Mất kết nối giữa giao dịch duyệt: không ghi gì; thử lại đủ, không trùng', """
    const id = 'g08f'; D['tasks/' + id] = { kind: 'form', formType: 'thanhtoan', code: 'DTG08', memberUids: ['u3', 'u7'], assigneeUid: 'u3', createdAt: Date.now(), updatedAt: Date.now(),
      form: { type: 'thanhtoan', total: 500000, data: { noidung: 'G08', projectId: 'p1', alloc: [{ projectId: 'p1', cat: 'khac', amount: 500000, cum: 500000 }] } }, steps: [{ name: 'KT', ownerUid: 'u7', status: 'pending' }], log: [] };
    const fn = t => { t.steps.forEach(s => s.status = 'done'); t.completedAt = Date.now(); }, K = ['steps', 'completedAt', 'updatedAt'];
    const e1 = await fails(A.mutateTask(id, fn, K, (tx, t) => { A.postingOps(t).forEach(([r, d]) => tx.set(r, d)); throw Object.assign(new Error('Mất kết nối (giả lập)'), { code: 'unavailable' }); }));
    ok(e1 && !D['tasks/g08f'].completedAt && !D['project_costs/p1/entries/tt_g08f_0'] && !D['fin_tx/pay_g08f'], 'ghi dở dang');
    await A.mutateTask(id, fn, K, (tx, t) => A.postingOps(t).forEach(([r, d]) => tx.set(r, d)));
    const n = await A.repostForm(S.tasks.find(t => t.id === id) || { ...D['tasks/g08f'], id });
    ok(D['project_costs/p1/entries/tt_g08f_0']?.amount === 500000 && n === 0, 'thử lại sai, n=' + n);
    return 'lần 1 lỗi → 0 bản ghi; lần 2 đủ; ghi bổ sung = 0 (không trùng)'; """),
  ('G11', 'Thực nhận giao thẳng theo dòng: vượt 100% bị chặn; trong hạn ghi phiếu + dòng + lũy kế + chi phí theo dòng', """
    const po = S.tasks.find(t => t.id === window.__demoPO), tr0 = JSON.parse(JSON.stringify(D['po_track/' + po.id + '/lines/0'] || { ord: po.form.data.items[0].sl, rcv: 0, extra: 0 }));
    const left = tr0.ord + tr0.extra - tr0.rcv;
    const e = await fails(A.postReceipt(po, [{ i: 0, qty: left + 1, price: 1000 }], 'vượt')); ok(/vượt/.test(e), 'không chặn vượt: ' + e);
    const r = await A.postReceipt(po, [{ i: 0, qty: 1, price: 1000 }], 'G11');
    ok(D['po_track/' + po.id + '/lines/0'].rcv === +(tr0.rcv + 1).toFixed(3) && D['receipts/' + r.id + '/lines/0']?.qty === 1 && D['receipts/' + r.id].status === 'xong' && D['project_costs/' + po.form.data.projectId + '/entries/rcv_' + r.id + '_0']?.amount === 1000, 'ghi sai');
    return `còn được nhận ${left} → nhận ${left + 1} bị chặn; nhận 1 ghi đủ phiếu/dòng/lũy kế/chi phí`; """),
  ('G12', 'Phát lại dòng phiếu nhận cũ / cộng lũy kế sai → Rules chặn', """
    const po = window.__demoPO, k = Object.keys(D).find(x => /^receipts\/[^/]+\/lines\/0$/.test(x) && D[x.split('/').slice(0, 2).join('/')].poId === po), rid_ = k.split('/')[1], tr = D['po_track/' + po + '/lines/0'];
    ok(await denied(F.updateDoc(F.doc(db, 'po_track', po, 'lines', '0'), { rcv: tr.rcv + D[k].qty, last: rid_ + '_0', at: Date.now() })), 'phát lại không bị chặn');
    ok(await denied(F.updateDoc(F.doc(db, 'po_track', po, 'lines', '0'), { rcv: tr.rcv + 999, at: Date.now() })), 'cộng tùy ý không bị chặn');
    return 'chặn phát lại và cộng tùy ý'; """),
  ('G19', 'Đơn mua 1/5/10/15/20/30/50/100 dòng: nhận đúng 100% mỗi dòng, lũy kế chính xác', """
    const out = [];
    for (const n of [1, 5, 10, 15, 20, 30, 50, 100]) { const id = 'g19_' + n;
      D['tasks/' + id] = { kind: 'form', formType: 'mua', code: 'DTG19-' + n, memberUids: ['u7', 'u1'], completedAt: Date.now(), form: { type: 'mua', total: n * 100, data: { projectId: 'p1', nhanhang: 'Giao thẳng công trình', items: Array.from({ length: n }, (_, i) => ({ ten: 'VT ' + (i + 1), sl: 10, gia: 10 })) } }, steps: [] };
      const po = { ...D['tasks/' + id], id };
      await A.postReceipt(po, po.form.data.items.map((r, i) => ({ i, qty: 4, price: 10 })), 'lần 1');                 // nhận một phần
      await A.postReceipt(po, po.form.data.items.map((r, i) => ({ i, qty: 6, price: 10 })), 'lần 2');                 // giao nhiều lần
      const okAll = po.form.data.items.every((r, i) => D['po_track/' + id + '/lines/' + i]?.rcv === 10);
      const e = await fails(A.postReceipt(po, [{ i: n - 1, qty: 1, price: 10 }], 'vượt'));
      ok(okAll && /vượt/.test(e), `n=${n}: lũy kế ${okAll} / chặn vượt ${!!e}`); out.push(n); }
    return 'đạt các mốc ' + out.join(', ') + ' dòng (2 lần giao, nhận một phần, chặn vượt dòng cuối)'; """),
  ('G20', 'Hai người nhận cùng dòng đồng thời: ghi dựa trên lũy kế cũ bị Rules chặn; giao dịch đọc lại thì đúng', """
    const id = 'g20'; D['tasks/' + id] = { kind: 'form', formType: 'mua', code: 'DTG20', memberUids: ['u7'], completedAt: Date.now(), form: { type: 'mua', total: 100, data: { projectId: 'p1', nhanhang: 'Giao thẳng công trình', items: [{ ten: 'Ống', sl: 10, gia: 10 }] } }, steps: [] };
    const po = { ...D['tasks/' + id], id };
    await A.postReceipt(po, [{ i: 0, qty: 6, price: 10 }], 'người A');
    // người B tính lũy kế từ số cũ (0) – mô phỏng ghi chồng không đọc lại
    await F.setDoc(F.doc(db, 'receipts', 'g20b'), { poId: id, mode: 'site', projectId: 'p1', plan: [{ i: 0, qty: 6, price: 10 }], status: 'dang-ghi', by: 'u7', at: Date.now(), nDone: 0, totDone: 0, ts: F.serverTimestamp() });   // GĐ 2.3.3: đầu phiếu có tiến độ
    const b = F.writeBatch(db); b.set(F.doc(db, 'receipts', 'g20b', 'lines', '0'), { qty: 6, price: 10, at: 1 }); b.update(F.doc(db, 'po_track', id, 'lines', '0'), { rcv: 6, last: 'g20b_0', at: 1 }); b.update(F.doc(db, 'receipts', 'g20b'), { nDone: 1, totDone: 60, lastLine: 0, lastAt: 1 });
    b.set(F.doc(db, 'project_costs', 'p1', 'entries', 'rcv_g20b_0'), { kind: 'actual', cat: 'vt', amount: 60, by: 'u7', confirmed: true });
    ok(await denied(b.commit()), 'ghi chồng không bị chặn');
    const e = await fails(A.resumeReceipt(po, { ...D['receipts/g20b'], id: 'g20b' })); ok(/vượt/.test(e) && /tự hủy/.test(e), 'đọc lại vẫn cho vượt / phiếu rỗng không tự hủy: ' + e); ok(D['receipts/g20b'].status === 'huy', 'phiếu rỗng bị từ chối dòng đầu phải ở trạng thái hủy');
    ok(D['po_track/' + id + '/lines/0'].rcv === 6, 'lũy kế sai ' + D['po_track/' + id + '/lines/0'].rcv);
    return 'ghi chồng bị chặn; đọc lại phát hiện vượt (6+6 > 10); lũy kế giữ 6'; """),
  ('G21', 'Mất kết nối giữa phiếu 30 dòng: phiếu "đang ghi", tiếp tục ghi đủ, không trùng', """
    const id = 'g21'; D['tasks/' + id] = { kind: 'form', formType: 'mua', code: 'DTG21', memberUids: ['u7'], completedAt: Date.now(), form: { type: 'mua', total: 3000, data: { projectId: 'p1', nhanhang: 'Giao thẳng công trình', items: Array.from({ length: 30 }, (_, i) => ({ ten: 'VT' + i, sl: 10, gia: 10 })) } }, steps: [] };
    const po = { ...D['tasks/' + id], id }, real = F.runTransaction; let n = 0;
    window.__cut = () => { if (++n === 13) throw Object.assign(new Error('Mất kết nối (giả lập)'), { code: 'unavailable' }); };
    const e = await fails(A.postReceipt(po, po.form.data.items.map((r, i) => ({ i, qty: 10, price: 10 })), 'G21', 'site', () => window.__cut()));
    const rid_ = Object.keys(D).find(k => /^receipts\/[^/]+$/.test(k) && D[k].poId === id).split('/')[1];
    const got = Object.keys(D).filter(k => k.startsWith('receipts/' + rid_ + '/lines/')).length;
    ok(e && D['receipts/' + rid_].status === 'dang-ghi' && got > 0 && got < 30, `trạng thái ${D['receipts/' + rid_].status}, ${got} dòng`);
    await A.resumeReceipt(po, { ...D['receipts/' + rid_], id: rid_ });
    const all = Array.from({ length: 30 }, (_, i) => D['po_track/' + id + '/lines/' + i]?.rcv === 10).every(Boolean), ent = Object.keys(D).filter(k => k.includes('/entries/rcv_' + rid_ + '_')).length;
    ok(all && ent === 30 && D['receipts/' + rid_].status === 'xong', `lũy kế ${all}, bút toán ${ent}`);
    return `ngắt sau ${got} dòng → tiếp tục ghi đủ 30 dòng, 30 bút toán, không trùng`; """),
  ('G15', 'Đối soát D-03: phát hiện đơn đã duyệt thiếu bút toán; ghi bổ sung; chạy lại không trùng', """
    let X = await A.reconLoad(), R = A.reconRun(X), miss = (R.D03 || []).filter(r => /Thiếu bút toán tt_/.test(r[1]) && r[2]);
    ok(miss.length > 0, 'không phát hiện');
    const t = S.tasks.find(x => x.id === miss[0][2]); const n1 = await A.repostForm(t), n2 = await A.repostForm(t);
    X = await A.reconLoad(); R = A.reconRun(X); const still = (R.D03 || []).filter(r => r[2] === t.id && /Thiếu bút toán/.test(r[1]));
    ok(n1 > 0 && n2 === 0 && !still.length, `n1=${n1} n2=${n2} còn ${still.length}`);
    return `phát hiện ${miss.length} đơn thiếu; ghi bổ sung ${n1} mục; lần 2 = 0`; """),
  ('G16', 'FW-5: liên kết chứng từ cũ (gõ tay) với ID đơn mua – chỉ tạo mới', """
    const X = await A.reconLoad(), R = A.reconRun(X), row = (R.FW5 || [])[0]; ok(row, 'không phát hiện chứng từ cũ');
    const po = S.tasks.find(t => t.formType === 'mua' && t.completedAt && !t.rejected);
    await F.setDoc(F.doc(db, 'doc_links', row[2]), { refPo: po.id, oldRef: 'x', note: 'khớp số HĐ, cùng NCC', by: 'u7', at: Date.now() });
    ok(await denied(F.setDoc(F.doc(db, 'doc_links', row[2]), { refPo: po.id, oldRef: 'x', note: 'sửa lại liên kết', by: 'u7', at: Date.now() })), 'sửa được liên kết');
    const R2 = A.reconRun(await A.reconLoad()); ok(!(R2.FW5 || []).some(r => r[2] === row[2]), 'vẫn còn');
    return 'tạo được, không sửa được, hết cảnh báo'; """),
 ],
 'u3': [
  ('G03', 'Chỉ huy trưởng: điều hành việc CT mình là CHT; không sửa CT, không đổi nhân sự, không tài chính', """
    const P = window.PERM, me = D['users/u3'], prj = Object.entries(D).filter(([k]) => /^projects\\/[^/]+$/.test(k)).map(([k, v]) => ({ ...v, id: k.split('/')[1] }));
    const lead = prj.find(p => (p.team || {}).lead === 'u3' && (p.team || {}).pm !== 'u3'); ok(lead, 'không có CT u3 là CHT');
    const other = prj.find(p => (p.team || {}).lead !== 'u3' && (p.team || {}).pm !== 'u3');
    const c = (k, p) => P.capCheck(me, k, p, 'u3');
    ok(c('task.schedule', lead) && c('task.assign', lead) && c('task.view', lead), 'thiếu quyền hiện trường');
    ok(!c('proj.edit', lead) && !c('proj.team', lead) && !c('fin.estimate.edit', lead) && !c('fin.actual.view', lead), 'thừa quyền PM');
    ok(!c('task.schedule', other) && !c('task.assign', other), 'quyền lan sang CT khác');
    return `CT ${lead.code}: giao việc / dời hạn được; sửa CT / nhân sự / tài chính không`; """),
  ('G05', 'Tạo đơn phân bổ nhiều CT/khoản mục: hợp lệ cho phép; vượt tổng, cộng dồn sai, 11 dòng bị chặn', """
    const base = (al, total) => ({ kind: 'form', formType: 'thanhtoan', code: 'DTG05', memberUids: ['u3'], assigneeUid: 'u3', createdAt: Date.now(), updatedAt: Date.now(), form: { type: 'thanhtoan', total, data: { noidung: 'G05', alloc: al } }, steps: [], log: [] });
    const L = (arr) => { let c = 0; return arr.map(([p, k, a]) => ({ projectId: p, cat: k, amount: a, cum: (c += a) })); };
    ok(!(await denied(F.setDoc(F.doc(db, 'tasks', 'g05a'), base(L([['p1', 'nc', 400], ['p0', 'vc', 500]]), 1000)))), 'hợp lệ bị chặn');
    ok(await denied(F.setDoc(F.doc(db, 'tasks', 'g05b'), base(L([['p1', 'nc', 700], ['p0', 'vc', 500]]), 1000))), 'vượt tổng không bị chặn');
    ok(await denied(F.setDoc(F.doc(db, 'tasks', 'g05c'), base([{ projectId: 'p1', cat: 'nc', amount: 700, cum: 100 }, { projectId: 'p0', cat: 'vc', amount: 500, cum: 600 }], 1000))), 'cộng dồn sai không bị chặn');
    ok(await denied(F.setDoc(F.doc(db, 'tasks', 'g05d'), base(L(Array.from({ length: 11 }, () => ['p1', 'nc', 10])), 1000))), '11 dòng không bị chặn');
    let ex = ''; try { A.allocBuild([{ projectId: 'p1', cat: 'nc', amount: 1200 }], 1000); } catch (e) { ex = e.message; } ok(/vượt/.test(ex), 'giao diện không chặn');
    return 'hợp lệ OK; 3 dạng sai đều bị chặn (giao diện + Rules mô phỏng)'; """),
  ('G06', 'Đơn công tác: cờ hasCost sai với số tiền bị chặn', """
    const b = (hc, tot) => ({ kind: 'form', formType: 'congtac', code: 'DTG06', memberUids: ['u3'], hasCost: hc, createdAt: Date.now(), updatedAt: Date.now(), form: { type: 'congtac', total: tot, data: {} }, steps: [], log: [] });
    ok(await denied(F.setDoc(F.doc(db, 'tasks', 'g06a'), b(false, 800000))), 'giấu chi phí không bị chặn');
    ok(!(await denied(F.setDoc(F.doc(db, 'tasks', 'g06b'), b(true, 800000)))), 'đúng bị chặn');
    return 'chặn đơn công tác có chi phí nhưng hasCost=false'; """),
  ('G09', 'Người tạo đơn (thành viên, không quyền tài chính) ghi bút toán sau khi đơn đã duyệt → chặn', """
    const id = Object.keys(D).find(k => /^tasks\\//.test(k) && D[k].formType === 'thanhtoan' && D[k].completedAt && (D[k].form.data.alloc || []).length && (D[k].memberUids || []).includes('u3'));
    let fid = id && id.split('/')[1];
    if (!fid) { fid = 'g09f'; D['tasks/g09f'] = { kind: 'form', formType: 'thanhtoan', code: 'DTG09', memberUids: ['u3', 'u7'], completedAt: Date.now(), form: { total: 100, data: { projectId: 'p1', alloc: [{ projectId: 'p1', cat: 'nc', amount: 100, cum: 100 }] } }, steps: [] }; }
    const al = D['tasks/' + fid].form.data.alloc[0], eid = 'tt_' + fid + '_0'; delete D['project_costs/' + al.projectId + '/entries/' + eid];
    ok(await denied(F.setDoc(F.doc(db, 'project_costs', al.projectId, 'entries', eid), { kind: 'actual', cat: al.cat, amount: al.amount * 10, by: 'u3', confirmed: true })), 'sai số tiền không bị chặn');
    ok(await denied(F.setDoc(F.doc(db, 'project_costs', al.projectId, 'entries', eid), { kind: 'actual', cat: al.cat, amount: al.amount, by: 'u3', confirmed: true })), 'ghi ngoài giao dịch duyệt không bị chặn');
    return 'chặn cả sai số tiền lẫn ghi ngoài giao dịch duyệt'; """),
  ('G22', 'Việc nội bộ (không gắn công trình): CHT/NV không giao được; việc trong CT mình là CHT thì được', """
    ok(await denied(F.setDoc(F.doc(db, 'tasks', 'g22a'), { title: 'nội bộ', memberUids: ['u3', 'u4'] })), 'giao việc nội bộ không bị chặn');
    const lead = Object.entries(D).find(([k, v]) => /^projects\/[^/]+$/.test(k) && (v.team || {}).lead === 'u3')[0].split('/')[1];
    ok(!(await denied(F.setDoc(F.doc(db, 'tasks', 'g22b'), { title: 'hiện trường', projectId: lead, memberUids: ['u3', 'u4'] }))), 'việc CT mình là CHT bị chặn');
    return 'nội bộ: chặn; trong CT ' + lead + ': cho phép'; """),
 ],
 'u10': [
  ('G04', 'Quản trị hệ thống cấp kho.op (quyền chỉ BGĐ cấp) cho nhân viên → chặn', """
    const b = F.writeBatch(db), aid = 'g04a', u = D['users/u4'];
    b.set(F.doc(db, 'perm_audit', aid), { target: 'u4', by: 'u10', at: Date.now(), before: { profile: u.profile, grants: u.grants || {}, active: true }, after: { profile: u.profile, grants: { 'kho.op': true }, active: true }, reason: 'thử' });
    b.update(F.doc(db, 'users', 'u4'), { grants: { 'kho.op': true }, permAuditId: aid });
    ok(await denied(b.commit()), 'không bị chặn');
    ok(await denied((() => { const b2 = F.writeBatch(db); b2.set(F.doc(db, 'perm_audit', 'g04b'), { target: 'ux', by: 'u10', at: Date.now(), after: { profile: 'kho', grants: {}, active: true } }); b2.set(F.doc(db, 'users', 'ux'), { name: 'x', profile: 'kho', grants: {}, active: true, permAuditId: 'g04b' }); return b2.commit(); })()), 'tạo hồ sơ Thủ kho không bị chặn');
    return 'chặn cấp kho.op và tạo hồ sơ Thủ kho'; """),
 ],
 'u1': [
  ('G04b', 'Ban giám đốc cấp kho.op có nhật ký → cho phép', """
    const b = F.writeBatch(db), aid = 'g04c', u = D['users/u4'];
    b.set(F.doc(db, 'perm_audit', aid), { target: 'u4', by: 'u1', at: Date.now(), before: { profile: u.profile, grants: u.grants || {}, active: true }, after: { profile: u.profile, grants: { 'kho.op': true }, active: true }, reason: 'kiêm nhiệm kho' });
    b.update(F.doc(db, 'users', 'u4'), { grants: { 'kho.op': true }, permAuditId: aid });
    await b.commit(); return 'cho phép'; """),
  ('G17', 'Đối soát D-01/D-02 khớp trên dữ liệu mẫu; sửa lệch tồn → phát hiện', """
    let R = A.reconRun(await A.reconLoad()); const n0 = (R.D01 || []).length + (R.D02 || []).length;
    const iid = Object.keys(S.items)[0]; D['items/' + iid].qty = (D['items/' + iid].qty || 0) + 7; S.items[iid].qty += 7;
    R = A.reconRun(await A.reconLoad()); const n1 = (R.D01 || []).length;
    D['items/' + iid].qty -= 7; S.items[iid].qty -= 7;
    ok(n0 === 0 && n1 >= 1, `trước ${n0}, sau ${n1}`); return `dữ liệu mẫu: 0 chênh lệch; sửa tồn +7 → D-01 báo ${n1}`; """),
  ('G18', 'Đối soát D-04: mất bút toán phiếu xuất → phát hiện', """
    const k = Object.keys(D).find(x => /\\/entries\\/px_/.test(x)); const bak = D[k]; delete D[k];
    const R = A.reconRun(await A.reconLoad()); D[k] = bak; ok((R.D04 || []).some(r => /Thiếu bút toán/.test(r[1])), 'không phát hiện');
    return 'phát hiện'; """),
 ],
 'u9': [
  ('G13', 'Nhận vượt: Thủ kho đề nghị (có lý do), không tự duyệt; BGĐ duyệt → cộng phần vượt', """
    const po = window.__khoPO; ok(po, 'không có đơn nhập kho');
    const oid = await A.requestOver(S.tasks.find(t => t.id === po), 0, 3, 'thử nghiệm G13 – hao hụt');
    ok(await denied(F.updateDoc(F.doc(db, 'po_over', oid), { status: 'approved', aBy: 'u9', aAt: Date.now() })), 'tự duyệt không bị chặn');
    const e = await fails(A.requestOver(S.tasks.find(t => t.id === po), 0, 1, 'ngắn')); ok(e, 'lý do ngắn không bị chặn');
    window.__g13 = oid; return 'đề nghị tạo được; tự duyệt bị chặn; lý do < 5 ký tự bị chặn'; """),
  ('G14', 'Nhập kho theo đơn mua: phiếu nhận "kho" theo dòng + phiếu nhập gắn đúng 1 lần; vượt bị chặn; phiếu kho tự khai đơn mua bị chặn', """
    const po = window.__khoPO, t = S.tasks.find(x => x.id === po), it = t.form.data.items, tr0 = JSON.parse(JSON.stringify(D['po_track/' + po + '/lines/0'] || { ord: it[0].sl, rcv: 0, extra: 0 }));
    const left = tr0.ord + tr0.extra - tr0.rcv;
    const rc = await A.postReceipt(t, [{ i: 0, qty: 1 }], 'G14', 'kho');
    const r = await A.saveMove({ type: 'in', poId: po, poCode: t.code, rcvId: rc.id, poLines: { 0: 1 }, date: '2026-12-24', note: 'G14', ncc: 'x' }, [{ name: it[0].ten, unit: it[0].dvt || 'cái', qty: 1, price: it[0].gia || 1000, poLine: 0 }]);
    ok(D['po_track/' + po + '/lines/0'].rcv === +(tr0.rcv + 1).toFixed(3) && D['receipts/' + rc.id].stockMoveId === r.id, 'chưa gắn phiếu');
    const e2 = await fails(A.saveMove({ type: 'in', poId: po, rcvId: rc.id, date: '2026-12-24' }, [{ name: it[0].ten, unit: 'cái', qty: 1, price: 1000, poLine: 0 }])); ok(/đã lập phiếu kho/.test(e2), 'lập phiếu kho 2 lần: ' + e2);
    const e = await fails(A.postReceipt(t, [{ i: 0, qty: left + 5 }], 'G14b', 'kho')); ok(/vượt/.test(e), 'vượt không bị chặn: ' + e);
    const b = F.writeBatch(db); b.set(F.doc(db, 'stock_move_costs', 'g14x'), { lines: [], total: 0 }); b.set(F.doc(db, 'stock_moves', 'g14x'), { type: 'in', poId: po, byUid: 'u9', items: [] });
    ok(await denied(b.commit()), 'phiếu kho tự khai đơn mua không bị chặn');
    return 'nhận theo dòng + gắn phiếu 1 lần; vượt và tự khai bị chặn'; """),
 ],
}
TESTS_U1_AFTER = [('G13b', 'BGĐ duyệt đề nghị nhận vượt → po_track.extra tăng đúng, trong cùng giao dịch', """
    const oid = Object.keys(D).filter(k => k.startsWith('po_over/') && D[k].status === 'pending' && D[k].by === 'u9').map(k => k.split('/')[1]).pop(); ok(oid, 'không có đề nghị');
    const o = { ...D['po_over/' + oid], id: oid }, e0 = (D['po_track/' + o.poId + '/lines/' + o.line] || { extra: 0 }).extra;
    await A.decideOver(o, true, '');
    ok(D['po_over/' + oid].status === 'approved' && D['po_track/' + o.poId + '/lines/' + o.line].extra === +(e0 + o.qty).toFixed(3), 'extra sai');
    return 'duyệt OK, extra cộng đúng'; """)]

async def run_role(b, uid, tests, out):
    pg = await b.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(BASE); await pg.evaluate(f"sessionStorage.setItem('pv-as','{uid}')"); await pg.reload(); await pg.wait_for_timeout(1500)
    for tid, name, code in tests:
        js = "async () => {" + PRE + code + "}"
        try: res = await pg.evaluate(js); out.append({'id': tid, 'role': uid, 'name': name, 'result': 'PASS mô phỏng', 'detail': res})
        except Exception as e: out.append({'id': tid, 'role': uid, 'name': name, 'result': 'FAIL', 'detail': str(e).split('\n')[0][:300]})
    for e in errs: out.append({'id': 'PAGEERR', 'role': uid, 'name': 'lỗi trang', 'result': 'FAIL', 'detail': e[:300]})
    await pg.close()

async def main():
    out = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        # mỗi vai trò chạy trên một phiên dữ liệu mẫu mới (dữ liệu giả lập nạp lại khi tải trang)
        for uid in ['u7', 'u3', 'u10', 'u1']: await run_role(b, uid, TESTS[uid], out)
        # G13 + G13b cần chung 1 phiên dữ liệu: chạy u9 rồi chuyển sang u1 trong cùng trang
        pg = await b.new_page(); await pg.goto(BASE); await pg.evaluate("sessionStorage.setItem('pv-as','u9')"); await pg.reload(); await pg.wait_for_timeout(1500)
        for tid, name, code in TESTS['u9']:
            try: out.append({'id': tid, 'role': 'u9', 'name': name, 'result': 'PASS mô phỏng', 'detail': await pg.evaluate("async () => {" + PRE + code + "}")})
            except Exception as e: out.append({'id': tid, 'role': 'u9', 'name': name, 'result': 'FAIL', 'detail': str(e).split('\n')[0][:300]})
        # chuyển người dùng mô phỏng sang BGĐ (Rules mô phỏng đọc window.__autoUser; S.me đổi theo)
        for tid, name, code in TESTS_U1_AFTER:
            try: out.append({'id': tid, 'role': 'u1', 'name': name, 'result': 'PASS mô phỏng', 'detail': await pg.evaluate("async () => { window.__autoUser = { uid: 'u1' }; window.__app.S.me = { ...window.__db.docs['users/u1'], uid: 'u1' };" + PRE + code + "}")})
            except Exception as e: out.append({'id': tid, 'role': 'u1', 'name': name, 'result': 'FAIL', 'detail': str(e).split('\n')[0][:300]})
        await b.close()
    for r in out: print(r['result'].ljust(14), r['id'].ljust(6), r['role'].ljust(4), r['name'][:70], '|', r['detail'])
    json.dump(out, open(sys.argv[1] if len(sys.argv) > 1 else 'flows23_result.json', 'w'), ensure_ascii=False, indent=1)
    print('TỔNG', sum(r['result'].startswith('PASS') for r in out), '/', len(out))
asyncio.run(main())
