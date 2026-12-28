// receipt-core.js – NHẬN HÀNG THEO DÒNG + DUYỆT NHẬN VƯỢT (GĐ 2.3.3; GĐ 2.3.4: thời hạn, chống treo, phân loại 7 trạng thái lỗi)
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
// GĐ 2.3.4 (sửa M9 – treo vô hạn khi mất mạng):
//  3. MỌI thao tác máy chủ có THỜI HẠN (RCV_DEFAULTS, dùng chung web + kiểm thử). Không còn vòng quay vô hạn.
//  4. Trước khi chạy / tiếp tục: ĐỌC LẠI đầu phiếu từ máy chủ (1 lượt đọc) – kiểm kết nối + trạng thái mới nhất (đối soát khi có mạng lại).
//     permission-denied KHÔNG bị coi là mất mạng: xác minh bằng hồ sơ người dùng rồi mới kết luận 'mat-quyen'.
//  5. Giao dịch quá hạn → ĐÁNH DẤU HỦY (giao dịch cũ chạy lại khi có mạng sẽ tự dừng trước khi ghi) → XÁC MINH trên máy chủ:
//     dòng đã có đúng số lượng → 'da-ghi-mat-phan-hoi' (đã ghi nhưng mất phản hồi, coi như xong dòng); chưa có → 'chua-xac-dinh' /
//     'mat-mang' – KHÔNG tự ghi lại; người dùng bấm "Tiếp tục ghi".
//  6. Khóa theo phiếu trong trang: còn giao dịch cũ chưa kết thúc → 'dang-xu-ly' (không mở giao dịch thứ hai cho cùng phiếu).
//  7. Mã thao tác cố định (receipts/{rid}/lines/{i}, rcv_{rid}_{i}) + Rules chỉ-tạo-mới → giao dịch cũ "đến muộn" không thể ghi trùng.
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
  'da-ghi-mat-phan-hoi': 'Dòng đã được máy chủ ghi nhưng phản hồi bị mất – đã xác minh, không ghi lại',
  'chua-xac-dinh': 'Máy chủ không phản hồi trong thời hạn – chưa xác định được kết quả; KHÔNG tự ghi lại. Kiểm tra mạng rồi bấm "Tiếp tục ghi"',
  'dang-xu-ly': 'Giao dịch trước của phiếu này vẫn đang chờ máy chủ – đợi vài giây rồi thử lại (hoặc tải lại trang)',
  'xung-dot': 'Xung đột phiên bản: nhiều người cùng ghi, đã thử lại có giới hạn nhưng chưa thành công – thử lại sau',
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
/** Giới hạn DÙNG CHUNG web + kiểm thử (đồng bộ giới hạn thử lại). Kiểm thử chỉ được rút ngắn thời hạn (ghi rõ), KHÔNG đổi maxRetry. */
export const RCV_DEFAULTS = Object.freeze({ maxRetry: 4, txTimeoutMs: 20000, readTimeoutMs: 8000 });
const TIMEOUT = 'qua-thoi-han';
export function withTimeout(p, ms, what = '') {
  let t; const to = new Promise((_, rej) => { t = setTimeout(() => rej(Object.assign(new Error('Quá thời hạn ' + ms + ' ms ' + what), { code: TIMEOUT, timeout: true })), ms); });
  return Promise.race([p, to]).finally(() => clearTimeout(t));
}
// Khóa theo phiếu trong một trang / tiến trình: WeakMap(db → Map(rid → Promise giao dịch chưa kết thúc))
const INFLIGHT = new WeakMap();
const flights = db => { let m = INFLIGHT.get(db); if (!m) { m = new Map(); INFLIGHT.set(db, m); } return m; };

export function receiptCore(F) {
  const { db, doc } = F, maxRetry = F.maxRetry ?? RCV_DEFAULTS.maxRetry, now = F.now || (() => Date.now()), sleep = F.sleep || (ms => new Promise(r => setTimeout(r, ms)));
  const txMs = F.txTimeoutMs ?? RCV_DEFAULTS.txTimeoutMs, rdMs = F.readTimeoutMs ?? RCV_DEFAULTS.readTimeoutMs;
  const q3 = F.q3 || (x => Math.round(x * 1000) / 1000), read0 = F.getDocServer || F.getDoc, read = ref => withTimeout(read0(ref), rdMs, 'đọc ' + (ref.path || ''));
  const busy = (key) => flights(db).has(key);
  // chỉ giao dịch ĐÃ QUÁ HẠN mà chưa kết thúc mới giữ khóa (giao dịch bình thường chạy song song vẫn an toàn nhờ mã thao tác cố định)
  const stale = (key, p) => { const m = flights(db); m.set(key, p); p.then(() => {}, () => {}).finally(() => { if (m.get(key) === p) m.delete(key); }); };
  const R = {
    hdr: rid => doc(db, 'receipts', rid), line: (rid, i) => doc(db, 'receipts', rid, 'lines', String(i)),
    tr: (po, i) => doc(db, 'po_track', po, 'lines', String(i)), ent: (pid, rid, i) => doc(db, 'project_costs', pid, 'entries', `rcv_${rid}_${i}`),
    user: () => doc(db, 'users', F.uid()), over: id => doc(db, 'po_over', id),
  };
  const dataOrNull = s => (s && s.exists() ? s.data() : null);

  /** Một dòng = một giao dịch: dòng phiếu (mới) + lũy kế + bút toán (giao thẳng) + tiến độ đầu phiếu (nDone/totDone/lastLine). */
  async function applyLine(po, rid, hdr, l, token = null) {
    return F.runTransaction(db, async tx => {
      const ls = await tx.get(R.line(rid, l.i));
      if (token && token.huy) throw new RcvError('chua-xac-dinh', 'Giao dịch cũ đã bị hủy do quá thời hạn – không ghi');
      if (ls.exists()) { const d = ls.data(); if (d.qty === l.qty && (hdr.mode !== 'site' || d.price === l.price)) return 'skip'; throw new RcvError('dong-da-ghi-khac'); }
      const hs = await tx.get(R.hdr(rid)); if (!hs.exists()) throw new RcvError('khong-xac-minh', 'Không thấy đầu phiếu');
      const h = hs.data(); if (h.status !== 'dang-ghi') throw new RcvError('phieu-da-dong'); if (h.by !== F.uid()) throw new RcvError('khong-phai-nguoi-lap');
      const ts = await tx.get(R.tr(po.id, l.i)), tr = ts.exists() ? ts.data() : { ord: F.ordOf(po, l.i), rcv: 0, extra: 0 };
      const rcv = q3(tr.rcv + l.qty), nm = F.nameOf ? F.nameOf(po, l.i) : 'Dòng ' + (l.i + 1);
      if (token && token.huy) throw new RcvError('chua-xac-dinh', 'Giao dịch cũ đã bị hủy do quá thời hạn – không ghi');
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
    try { const u = await read(R.user()); seen.user = dataOrNull(u); } catch (e) { return e.code === 'permission-denied' ? { code: 'mat-quyen', seen: { user: 'khong-doc-duoc' } } : { code: isNet(e) || e.timeout ? 'mat-mang' : 'khong-xac-minh', why: short(e) }; }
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
    } catch (e) { return { code: isNet(e) || e.timeout ? 'mat-mang' : 'khong-xac-minh', why: short(e), seen }; }
  }
  /** Ghi 1 dòng an toàn: thời hạn, phân loại lỗi, xác minh, thử lại có giới hạn. Trả 'ok' | 'skip'. */
  async function lineSafe(po, rid, hdr, l, trace = []) {
    for (let a = 0; ; a++) {
      if (busy(rid)) { trace.push({ i: l.i, a, code: 'dang-xu-ly' }); throw new RcvError('dang-xu-ly'); }
      const token = { huy: false }, p = applyLine(po, rid, hdr, l, token);
      try { const r = await withTimeout(p, txMs, 'giao dịch dòng ' + l.i); trace.push({ i: l.i, a, r }); return r; }
      catch (e) {
        if (e.rcv) { trace.push({ i: l.i, a, code: e.code }); throw e; }
        if (e.timeout) {                                                     // quá hạn: hủy giao dịch cũ, xác minh trên máy chủ, KHÔNG tự ghi lại
          token.huy = true; stale(rid, p); const v = await verifyLine(po, rid, hdr, l);
          trace.push({ i: l.i, a, fb: TIMEOUT, verify: v.code || 'chua-ghi', seen: v.seen });
          if (v.code === 'da-ghi') { const m = flights(db); if (m.get(rid) === p) m.delete(rid); trace.push({ i: l.i, a, r: 'skip', note: 'da-ghi-mat-phan-hoi' }); return 'skip'; }   // đã xác minh máy chủ đã ghi → giao dịch cũ không còn gì để ghi
          if (v.code && v.code !== 'khong-xac-minh') throw new RcvError(v.code, undefined, { fb: TIMEOUT, seen: v.seen });
          throw new RcvError('chua-xac-dinh', undefined, { fb: TIMEOUT, seen: v.seen, daKiemTra: v.retry ? 'dong-chua-ghi' : 'khong-doc-duoc' });
        }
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
  /** Đọc lại đầu phiếu từ MÁY CHỦ trước khi chạy / tiếp tục (kiểm kết nối + đối soát trạng thái). permission-denied được xác minh, không coi là mất mạng. */
  async function fresh(rid) {
    try { const h = dataOrNull(await read(R.hdr(rid))); if (!h) throw new RcvError('khong-xac-minh', 'Không thấy đầu phiếu trên máy chủ'); return h; }
    catch (e) {
      if (e.rcv) throw e;
      if (isNet(e) || e.timeout) throw new RcvError('mat-mang', undefined, { fb: e.code });
      if (e.code === 'permission-denied') { let u = null; try { u = dataOrNull(await read(R.user())); } catch (e2) { if (e2.code === 'permission-denied') throw new RcvError('mat-quyen', undefined, { fb: e.code }); if (isNet(e2) || e2.timeout) throw new RcvError('mat-mang', undefined, { fb: e2.code }); }
        if (!u || u.active !== true) throw new RcvError('mat-quyen', undefined, { fb: e.code });
        throw new RcvError('khong-xac-minh', 'Máy chủ từ chối đọc phiếu dù tài khoản còn hoạt động', { fb: e.code }); }
      throw new RcvError('khong-xac-minh', undefined, { fb: e.code, msg: short(e) });
    }
  }
  /** Tạo đầu phiếu (nDone = 0). ts = thời điểm máy chủ (Rules kiểm ts == request.time) – dùng để giới hạn thời gian phiếu "đang ghi". */
  async function create(po, rid, plan, { mode, pid, note, extra = {} }) {
    // kiểm kết nối + quyền TRƯỚC khi tạo phiếu (tránh lệnh ghi xếp hàng ngoại tuyến rồi tự tạo phiếu khi có mạng lại)
    try { const u = dataOrNull(await read(R.user())); if (!u || u.active !== true) throw new RcvError('mat-quyen'); }
    catch (e) { if (e.rcv) throw e; throw new RcvError(isNet(e) || e.timeout ? 'mat-mang' : e.code === 'permission-denied' ? 'mat-quyen' : 'khong-xac-minh', undefined, { fb: e.code }); }
    const hdr = { poId: po.id, poCode: po.code || '', mode, ...(pid ? { projectId: pid } : {}), plan, total: mode === 'site' ? plan.reduce((s, l) => s + l.qty * l.price, 0) : 0,
      note: note || '', status: 'dang-ghi', nDone: 0, totDone: 0, at: now(), ts: F.serverTimestamp(), by: F.uid(), ...extra };
    try { await withTimeout(F.setDoc(R.hdr(rid), hdr), txMs, 'tạo phiếu'); }
    catch (e) { if (!e.timeout) throw e; let h = null; try { h = dataOrNull(await read(R.hdr(rid))); } catch {}
      if (h && h.by === F.uid()) return hdr;                                       // đã tạo nhưng mất phản hồi
      throw new RcvError('chua-xac-dinh', 'Tạo phiếu không phản hồi trong thời hạn – có thể phiếu sẽ xuất hiện khi có mạng lại; kiểm tra danh sách phiếu "đang ghi" trước khi lập phiếu mới', { fb: TIMEOUT }); }
    return hdr;
  }
  /** Đóng phiếu: 'xong' (đủ dòng) · 'mot-phan' (có dòng, dừng phần còn lại, cần lý do) · 'huy' (0 dòng, cần lý do). Rules kiểm khớp nDone. */
  async function close(rid, status, reason, extra = {}) {
    const t = now(), d = { status, closedAt: t, closedBy: F.uid(), closeTs: F.serverTimestamp(), ...extra };
    if (status === 'xong') Object.assign(d, { doneAt: t }); else d.closeReason = reason || '';
    try { await withTimeout(F.updateDoc(R.hdr(rid), d), txMs, 'đóng phiếu'); return status; }
    catch (e) { let h = null; try { h = dataOrNull(await read(R.hdr(rid))); } catch (e2) { throw new RcvError(isNet(e2) || e2.timeout || e.timeout ? (e.timeout ? 'chua-xac-dinh' : 'mat-mang') : 'khong-xac-minh', undefined, { fb: e.code, msg: short(e) }); }
      if (h && h.status === status) return status;                                   // phiên khác đã đóng giống hệt
      if (h && h.status !== 'dang-ghi') throw new RcvError('phieu-da-dong', undefined, { seen: { hdr: h } });
      throw new RcvError(e.timeout ? 'chua-xac-dinh' : isNet(e) ? 'mat-mang' : e.code === 'permission-denied' ? 'mat-quyen' : 'khong-xac-minh', undefined, { fb: e.code, msg: short(e), seen: { hdr: h } }); }
  }
  /** Chạy các dòng còn thiếu. Lỗi ở dòng ĐẦU TIÊN do hết số lượng → tự hủy phiếu rỗng (giữ lịch sử, có lý do).
   *  Lỗi khi đã có dòng → phiếu giữ 'dang-ghi' để người lập chọn "Tiếp tục ghi" hoặc "Đóng phần đã nhận" (mot-phan). */
  async function run(po, rid, hdr0, { onProg, trace = [] } = {}) {
    if (busy(rid)) throw Object.assign(new RcvError('dang-xu-ly'), { trace });
    const h0 = await fresh(rid).catch(e => { throw Object.assign(e, { trace, done: null, total: (hdr0.plan || []).length }); });
    if (h0.status !== 'dang-ghi') throw Object.assign(new RcvError('phieu-da-dong', undefined, { seen: { hdr: h0 } }), { trace, done: h0.nDone || 0, total: h0.plan.length });
    if (h0.by !== F.uid()) throw Object.assign(new RcvError('khong-phai-nguoi-lap'), { trace });
    const hdr = { ...hdr0, ...h0 }; let done = 0;
    for (const l of hdr.plan) {
      try { const r = await lineSafe(po, rid, hdr, l, trace); if (r === 'ok' || r === 'skip') done++; onProg && onProg(done, hdr.plan.length); }
      catch (e) {
        let h = null; if (!['mat-mang', 'chua-xac-dinh', 'dang-xu-ly'].includes(e.code)) try { h = dataOrNull(await read(R.hdr(rid))); } catch {}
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
    const key = 'ov:' + ov.id, want = ok ? 'approved' : 'rejected';
    for (let a = 0; ; a++) {
      if (busy(key)) { trace.push({ a, code: 'dang-xu-ly' }); throw new RcvError('dang-xu-ly'); }
      const token = { huy: false }; let p;
      try {
        await withTimeout(p = F.runTransaction(db, async tx => {
          const os = await tx.get(R.over(ov.id)), ts = await tx.get(R.tr(ov.poId, ov.line));
          if (token.huy) throw new RcvError('chua-xac-dinh', 'Giao dịch cũ đã bị hủy do quá thời hạn – không ghi');
          if (!os.exists() || os.data().status !== 'pending') throw new RcvError('da-xu-ly', undefined, { seen: { over: dataOrNull(os) } });
          tx.update(R.over(ov.id), { status: ok ? 'approved' : 'rejected', aBy: F.uid(), aAt: now(), aNote: note || '' });
          if (ok) { const upd = { last: 'ov_' + ov.id, at: now() };
            if (ts.exists()) tx.update(R.tr(ov.poId, ov.line), { ...upd, extra: q3(ts.data().extra + ov.qty) });
            else tx.set(R.tr(ov.poId, ov.line), { ord: F.ordOf(po, ov.line), rcv: 0, extra: ov.qty, ...upd }); }
        }), txMs, 'duyệt đề nghị ' + ov.id);
        trace.push({ a, r: 'ok' }); return 'ok';
      } catch (e) {
        if (e.timeout) { token.huy = true; stale(key, p); }
        if (e.rcv) { trace.push({ a, code: e.code }); throw e; }
        const seen = {}; let code = null;
        try { const u = await read(R.user()); seen.user = dataOrNull(u); if (!seen.user || seen.user.active !== true || !F.canApprove(seen.user)) code = 'mat-quyen'; }
        catch (e2) { code = e2.code === 'permission-denied' ? 'mat-quyen' : isNet(e2) || e2.timeout ? 'mat-mang' : 'khong-xac-minh'; }
        if (!code) try { seen.over = dataOrNull(await read(R.over(ov.id))); if (!seen.over) code = 'khong-xac-minh';
            else if (seen.over.status === want && seen.over.aBy === F.uid()) code = 'da-ghi-mat-phan-hoi';   // chính mình đã duyệt – phản hồi bị mất
            else if (seen.over.status !== 'pending') code = 'da-xu-ly'; }
        catch (e3) { code = isNet(e3) || e3.timeout ? 'mat-mang' : 'khong-xac-minh'; }
        trace.push({ a, fb: e.code || 'khac', msg: short(e), verify: code || 'retry', seen });
        if (code === 'da-ghi-mat-phan-hoi') { const m = flights(db); if (m.get(key) === p) m.delete(key); trace.push({ a, r: 'ok', note: code }); return 'ok'; }
        if (!code && e.timeout) throw new RcvError('chua-xac-dinh', undefined, { fb: TIMEOUT, seen });
        if (code) throw new RcvError(code, undefined, { fb: e.code, seen });
        if (a >= maxRetry) throw new RcvError(e.code === 'permission-denied' ? 'rules-khong-giai-thich' : isNet(e) ? 'mat-mang' : 'xung-dot', undefined, { fb: e.code, msg: short(e), seen });
        await sleep(40 * (a + 1) + Math.floor(Math.random() * 40));
      }
    }
  }
  return { applyLine, verifyLine, lineSafe, fresh, create, close, run, decideOver, refs: R, limits: { maxRetry, txMs, rdMs } };
}
