// receipt-core.js – NHẬN HÀNG THEO DÒNG + DUYỆT NHẬN VƯỢT (GĐ 2.3.3)
// MỘT mã nguồn dùng chung cho web (app.js) và kiểm thử Firestore Emulator (security/rules.concurrency.test.mjs).
// Không phụ thuộc giao diện; mọi hàm Firestore được truyền vào qua F.
//
// Nguyên tắc xử lý lỗi (không coi mọi từ chối là xung đột, không tự ghi lại khi chưa xác minh):
//  1. Lỗi nghiệp vụ phát hiện TRONG giao dịch (đọc dữ liệu mới nhất) → trả mã rõ ràng, không thử lại.
//  2. Lỗi khác (permission-denied, aborted, failed-precondition, unavailable…) → ĐỌC LẠI bằng quyền hiện có để xác minh:
//     tài khoản còn hoạt động / còn quyền? dòng đã ghi chưa? phiếu còn mở? lũy kế còn chỗ? đề nghị còn chờ duyệt?
//     • Giải thích được → trả mã tương ứng (het-so-luong, da-xu-ly, mat-quyen, phieu-da-dong, da-ghi…).
//     • Không đọc được để xác minh → 'khong-xac-minh' (KHÔNG ghi lại).
//     • Dữ liệu vẫn cho phép (Rules đánh giá trên trạng thái đã đổi khi giao dịch gửi lên) → thử lại có giới hạn.
//       Mỗi dòng có mã thao tác cố định receipts/{rid}/lines/{i} (chỉ tạo mới) + bút toán rcv_{rid}_{i} → thử lại không ghi trùng.
//     • Hết lượt mà Rules vẫn từ chối dù dữ liệu cho phép → 'rules-khong-giai-thich' (lỗi thật, phải báo).
export const RCV_MSG = {
  'het-so-luong': 'Đã nhận đủ số lượng đặt (+ phần vượt đã duyệt) – gửi "Đề nghị nhận vượt" nếu cần',
  'tra-qua-nhieu': 'Trả lại nhiều hơn đã nhận',
  'da-ghi': 'Dòng này đã được ghi trước đó (không ghi lại)',
  'dong-da-ghi-khac': 'Dòng đã được ghi với số lượng / đơn giá khác – kiểm tra lại phiếu',
  'da-xu-ly': 'Đề nghị đã được người khác xử lý',
  'phieu-da-dong': 'Phiếu đã đóng (hoàn tất / đóng một phần / hủy)',
  'khong-phai-nguoi-lap': 'Chỉ người lập phiếu được ghi tiếp',
  'mat-quyen': 'Tài khoản đã bị khóa hoặc không còn quyền',
  'mat-mang': 'Mất kết nối – phiếu còn "đang ghi", bấm "Tiếp tục ghi" khi có mạng',
  'xung-dot': 'Nhiều người cùng ghi, đã thử lại nhưng chưa thành công – thử lại sau',
  'khong-xac-minh': 'Không đọc lại được dữ liệu để xác minh – không tự ghi lại; tải lại trang rồi kiểm tra',
  'rules-khong-giai-thich': 'Máy chủ từ chối dù dữ liệu cho phép – báo quản trị (lỗi cấu hình quyền)',
};
export class RcvError extends Error {
  constructor(code, msg, info = {}) { super(msg || RCV_MSG[code] || code); this.code = code; this.rcv = true; Object.assign(this, info); }
}
const NET = ['unavailable', 'deadline-exceeded', 'cancelled'];
const RETRYABLE = ['permission-denied', 'aborted', 'failed-precondition', 'resource-exhausted', 'internal'];
export const isNet = e => NET.includes(e && e.code) || /offline|network|failed to get document because the client is offline/i.test(String(e && e.message || ''));
const short = e => String((e && e.message) || e || '').replace(/\s+/g, ' ').slice(0, 200);

export function receiptCore(F) {
  const { db, doc } = F, maxRetry = F.maxRetry ?? 3, now = F.now || (() => Date.now()), sleep = F.sleep || (ms => new Promise(r => setTimeout(r, ms)));
  const q3 = F.q3 || (x => Math.round(x * 1000) / 1000), read = F.getDocServer || F.getDoc;
  const R = {
    hdr: rid => doc(db, 'receipts', rid), line: (rid, i) => doc(db, 'receipts', rid, 'lines', String(i)),
    tr: (po, i) => doc(db, 'po_track', po, 'lines', String(i)), ent: (pid, rid, i) => doc(db, 'project_costs', pid, 'entries', `rcv_${rid}_${i}`),
    user: () => doc(db, 'users', F.uid()), over: id => doc(db, 'po_over', id),
  };
  const dataOrNull = s => (s && s.exists() ? s.data() : null);

  /** Một dòng = một giao dịch: dòng phiếu (mới) + lũy kế + bút toán (giao thẳng) + tiến độ đầu phiếu (nDone/totDone/lastLine). */
  async function applyLine(po, rid, hdr, l) {
    return F.runTransaction(db, async tx => {
      const ls = await tx.get(R.line(rid, l.i));
      if (ls.exists()) { const d = ls.data(); if (d.qty === l.qty && (hdr.mode !== 'site' || d.price === l.price)) return 'skip'; throw new RcvError('dong-da-ghi-khac'); }
      const hs = await tx.get(R.hdr(rid)); if (!hs.exists()) throw new RcvError('khong-xac-minh', 'Không thấy đầu phiếu');
      const h = hs.data(); if (h.status !== 'dang-ghi') throw new RcvError('phieu-da-dong'); if (h.by !== F.uid()) throw new RcvError('khong-phai-nguoi-lap');
      const ts = await tx.get(R.tr(po.id, l.i)), tr = ts.exists() ? ts.data() : { ord: F.ordOf(po, l.i), rcv: 0, extra: 0 };
      const rcv = q3(tr.rcv + l.qty), nm = F.nameOf ? F.nameOf(po, l.i) : 'Dòng ' + (l.i + 1);
      if (rcv < -1e-9) throw new RcvError('tra-qua-nhieu', `"${nm}": ${RCV_MSG['tra-qua-nhieu']}`);
      if (rcv > tr.ord + tr.extra + 1e-9) throw new RcvError('het-so-luong', `"${nm}": nhận lũy kế ${rcv} vượt ${tr.ord + tr.extra} (100% SL đặt${tr.extra ? ' + phần vượt đã duyệt' : ''}). Gửi "Đề nghị nhận vượt" để Ban giám đốc duyệt.`, { before: tr });
      const t = now();
      tx.set(R.line(rid, l.i), hdr.mode === 'site' ? { qty: l.qty, price: l.price, at: t } : { qty: l.qty, at: t });
      const upd = { rcv, last: rid + '_' + l.i, at: t };
      ts.exists() ? tx.update(R.tr(po.id, l.i), upd) : tx.set(R.tr(po.id, l.i), { ord: tr.ord, extra: 0, ...upd });
      if (hdr.mode === 'site') tx.set(R.ent(hdr.projectId, rid, l.i), { kind: 'actual', cat: 'vt', amount: l.qty * l.price, src: 'rcv', ref: rid, refOf: po.id, refCode: po.code || '', line: l.i, desc: (l.qty < 0 ? 'Trả lại NCC: ' : 'Thực nhận: ') + nm + ' ' + l.qty, date: F.ymd ? F.ymd() : '', confirmed: true, at: t, by: F.uid() });
      tx.update(R.hdr(rid), { nDone: (h.nDone || 0) + 1, totDone: (h.totDone || 0) + (hdr.mode === 'site' ? l.qty * l.price : 0), lastLine: l.i, lastAt: t });
      return 'ok';
    });
  }
  /** Xác minh sau lỗi bằng dữ liệu được phép đọc. Trả {code} (đã giải thích) hoặc {retry:true} (dữ liệu vẫn cho phép). */
  async function verifyLine(po, rid, hdr, l) {
    const seen = {};
    try { const u = await read(R.user()); seen.user = dataOrNull(u); } catch (e) { return e.code === 'permission-denied' ? { code: 'mat-quyen', seen: { user: 'khong-doc-duoc' } } : { code: isNet(e) ? 'mat-mang' : 'khong-xac-minh', why: short(e) }; }
    if (!seen.user || seen.user.active !== true || !(await F.canRecv(seen.user, hdr.mode, hdr.projectId))) return { code: 'mat-quyen', seen };
    try {
      const ls = await read(R.line(rid, l.i)); seen.line = dataOrNull(ls);
      if (seen.line) return { code: seen.line.qty === l.qty && (hdr.mode !== 'site' || seen.line.price === l.price) ? 'da-ghi' : 'dong-da-ghi-khac', seen };
      const hs = await read(R.hdr(rid)); seen.hdr = dataOrNull(hs);
      if (!seen.hdr) return { code: 'khong-xac-minh', why: 'mất đầu phiếu', seen };
      if (seen.hdr.status !== 'dang-ghi') return { code: 'phieu-da-dong', seen };
      if (seen.hdr.by !== F.uid()) return { code: 'khong-phai-nguoi-lap', seen };
      const ts = await read(R.tr(po.id, l.i)); seen.tr = dataOrNull(ts) || { ord: F.ordOf(po, l.i), rcv: 0, extra: 0 };
      const rcv = q3(seen.tr.rcv + l.qty);
      if (rcv > seen.tr.ord + seen.tr.extra + 1e-9) return { code: 'het-so-luong', seen };
      if (rcv < -1e-9) return { code: 'tra-qua-nhieu', seen };
      return { retry: true, seen };
    } catch (e) { return { code: isNet(e) ? 'mat-mang' : 'khong-xac-minh', why: short(e), seen }; }
  }
  /** Ghi 1 dòng an toàn: phân loại lỗi, xác minh, thử lại có giới hạn. Trả 'ok' | 'skip'. */
  async function lineSafe(po, rid, hdr, l, trace = []) {
    for (let a = 0; ; a++) {
      try { const r = await applyLine(po, rid, hdr, l); trace.push({ i: l.i, a, r }); return r; }
      catch (e) {
        if (e.rcv) { trace.push({ i: l.i, a, code: e.code }); throw e; }
        const fc = e.code || 'khac', v = await verifyLine(po, rid, hdr, l);
        trace.push({ i: l.i, a, fb: fc, msg: short(e), verify: v.code || 'retry', seen: v.seen });
        if (v.code === 'da-ghi') return 'skip';
        if (v.code) throw new RcvError(v.code, undefined, { fb: fc, seen: v.seen });
        if (a >= maxRetry) throw new RcvError(fc === 'permission-denied' ? 'rules-khong-giai-thich' : isNet(e) ? 'mat-mang' : 'xung-dot', undefined, { fb: fc, msg: short(e), seen: v.seen });
        if (!RETRYABLE.includes(fc) && !isNet(e)) throw new RcvError('khong-xac-minh', undefined, { fb: fc, msg: short(e) });
        await sleep(40 * (a + 1) + Math.floor(Math.random() * 40));
      }
    }
  }
  /** Tạo đầu phiếu (nDone = 0). ts = thời điểm máy chủ (Rules kiểm ts == request.time) – dùng để giới hạn thời gian phiếu "đang ghi". */
  async function create(po, rid, plan, { mode, pid, note, extra = {} }) {
    const hdr = { poId: po.id, poCode: po.code || '', mode, ...(pid ? { projectId: pid } : {}), plan, total: mode === 'site' ? plan.reduce((s, l) => s + l.qty * l.price, 0) : 0,
      note: note || '', status: 'dang-ghi', nDone: 0, totDone: 0, at: now(), ts: F.serverTimestamp(), by: F.uid(), ...extra };
    await F.setDoc(R.hdr(rid), hdr); return hdr;
  }
  /** Đóng phiếu: 'xong' (đủ dòng) · 'mot-phan' (có dòng, dừng phần còn lại, cần lý do) · 'huy' (0 dòng, cần lý do). Rules kiểm khớp nDone. */
  async function close(rid, status, reason, extra = {}) {
    const t = now(), d = { status, closedAt: t, closedBy: F.uid(), closeTs: F.serverTimestamp(), ...extra };
    if (status === 'xong') Object.assign(d, { doneAt: t }); else d.closeReason = reason || '';
    try { await F.updateDoc(R.hdr(rid), d); return status; }
    catch (e) { let h = null; try { h = dataOrNull(await read(R.hdr(rid))); } catch { throw new RcvError('khong-xac-minh', undefined, { fb: e.code, msg: short(e) }); }
      if (h && h.status === status) return status;                                   // phiên khác đã đóng giống hệt
      if (h && h.status !== 'dang-ghi') throw new RcvError('phieu-da-dong', undefined, { seen: { hdr: h } });
      throw new RcvError(isNet(e) ? 'mat-mang' : e.code === 'permission-denied' ? 'mat-quyen' : 'khong-xac-minh', undefined, { fb: e.code, msg: short(e), seen: { hdr: h } }); }
  }
  /** Chạy các dòng còn thiếu. Lỗi ở dòng ĐẦU TIÊN do hết số lượng → tự hủy phiếu rỗng (giữ lịch sử, có lý do).
   *  Lỗi khi đã có dòng → phiếu giữ 'dang-ghi' để người lập chọn "Tiếp tục ghi" hoặc "Đóng phần đã nhận" (mot-phan). */
  async function run(po, rid, hdr, { onProg, trace = [] } = {}) {
    let done = 0;
    for (const l of hdr.plan) {
      try { const r = await lineSafe(po, rid, hdr, l, trace); if (r === 'ok' || r === 'skip') done++; onProg && onProg(done, hdr.plan.length); }
      catch (e) {
        let h = null; try { h = dataOrNull(await read(R.hdr(rid))); } catch {}
        const nDone = h ? (h.nDone || 0) : null; let closed = null;
        if (nDone === 0 && h.status === 'dang-ghi' && ['het-so-luong', 'tra-qua-nhieu'].includes(e.code)) {
          try { closed = await close(rid, 'huy', 'Tự hủy: bị từ chối trước dòng đầu – ' + e.code); } catch {}
        }
        throw Object.assign(e, { done: nDone, total: hdr.plan.length, closed, trace });
      }
    }
    await close(rid, 'xong', '', { nLines: hdr.plan.length });
    return { done, status: 'xong', trace };
  }
  /** Duyệt / từ chối đề nghị nhận vượt – đúng 1 lần; lỗi được xác minh (người khác đã duyệt / mất quyền / xung đột). */
  async function decideOver(ov, ok, note, po, trace = []) {
    for (let a = 0; ; a++) {
      try {
        await F.runTransaction(db, async tx => {
          const os = await tx.get(R.over(ov.id)), ts = await tx.get(R.tr(ov.poId, ov.line));
          if (!os.exists() || os.data().status !== 'pending') throw new RcvError('da-xu-ly', undefined, { seen: { over: dataOrNull(os) } });
          tx.update(R.over(ov.id), { status: ok ? 'approved' : 'rejected', aBy: F.uid(), aAt: now(), aNote: note || '' });
          if (ok) { const upd = { last: 'ov_' + ov.id, at: now() };
            if (ts.exists()) tx.update(R.tr(ov.poId, ov.line), { ...upd, extra: q3(ts.data().extra + ov.qty) });
            else tx.set(R.tr(ov.poId, ov.line), { ord: F.ordOf(po, ov.line), rcv: 0, extra: ov.qty, ...upd }); }
        });
        trace.push({ a, r: 'ok' }); return 'ok';
      } catch (e) {
        if (e.rcv) { trace.push({ a, code: e.code }); throw e; }
        const seen = {}; let code = null;
        try { const u = await read(R.user()); seen.user = dataOrNull(u); if (!seen.user || seen.user.active !== true || !F.canApprove(seen.user)) code = 'mat-quyen'; }
        catch (e2) { code = e2.code === 'permission-denied' ? 'mat-quyen' : isNet(e2) ? 'mat-mang' : 'khong-xac-minh'; }
        if (!code) try { seen.over = dataOrNull(await read(R.over(ov.id))); if (!seen.over) code = 'khong-xac-minh'; else if (seen.over.status !== 'pending') code = 'da-xu-ly'; }
        catch (e3) { code = isNet(e3) ? 'mat-mang' : 'khong-xac-minh'; }
        trace.push({ a, fb: e.code || 'khac', msg: short(e), verify: code || 'retry', seen });
        if (code) throw new RcvError(code, undefined, { fb: e.code, seen });
        if (a >= maxRetry) throw new RcvError(e.code === 'permission-denied' ? 'rules-khong-giai-thich' : isNet(e) ? 'mat-mang' : 'xung-dot', undefined, { fb: e.code, msg: short(e), seen });
        await sleep(40 * (a + 1) + Math.floor(Math.random() * 40));
      }
    }
  }
  return { applyLine, verifyLine, lineSafe, create, close, run, decideOver, refs: R };
}
