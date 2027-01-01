// XÁC MINH GIA TĂNG + XOAY VÒNG CÓ CON TRỎ BỀN (GĐ 2.3.5.2) – khắc phục "xác minh không bao giờ xong" ở quy mô B mà không vượt ngân sách đọc đêm.
// Mỗi đêm (theo ngân sách; tạm dừng / chạy tiếp qua nhiều ngày; KHÔNG quét lại từ đầu khi khởi động lại vì trạng thái + con trỏ nằm trong kho bền):
//   (1) PHẦN THAY ĐỔI: tài liệu có _u trong (mốc đã xác minh trước, mốc bản sao] theo từng collection group → so với bản sao. Chi phí ≈ số tài liệu đổi.
//   (2) ĐẾM: count() mỗi collection group (1 lượt / 1.000 mục) → phát hiện THÊM / XÓA kể cả khi Admin / Console không ghi _u.
//   (3) XOAY VÒNG: lát cắt theo documentId, con trỏ bền → sau ≈ ⌈n / lát⌉ đêm đã so TOÀN BỘ (bắt sửa đổi Admin / Console không cập nhật _u).
//       Tài liệu con dưới CHA ẢO vẫn nằm trong collection group → được duyệt (không cần tài liệu cha tồn tại).
// Mốc tách riêng: moc.saoLuu (sao lưu gần nhất) · moc.thayDoi (phần đổi đã xác minh) · moc.toanBo (vòng xoay hoàn tất – "đã kiểm chứng đầy đủ").
const tsArr = t => [t.seconds ?? t._seconds, t.nanoseconds ?? t._nanoseconds];
const cmpTs = (a, b) => a[0] - b[0] || a[1] - b[1];
const chuan = v => Array.isArray(v) ? v.map(chuan) : v && typeof v === 'object' ? (typeof v.toMillis === 'function' ? ['ts', ...tsArr(v)] : Object.fromEntries(Object.keys(v).sort().filter(k => k !== '_u').map(k => [k, chuan(v[k])]))) : v;
const bang = (a, b) => JSON.stringify(chuan(a)) === JSON.stringify(chuan(b));
export const nhomCua = p => p.split('/').filter((_, i) => i % 2 === 0).pop();
/** db: Firestore (Admin / giả lập) · banSao: Map(path → dữ liệu tại mốc) · moc: Timestamp mốc bản sao · store { has, read, write } BỀN · TS: lớp Timestamp của SDK · FP: FieldPath của SDK.
 *  nganSach: lượt đọc tối đa lần chạy này · lat: số tài liệu mỗi lát xoay mỗi đêm. Trả { trangThai: 'xong-dem'|'tam-dung', doc, phatHien[], S }. */
export async function buocXacMinh(db, { banSao, moc, store, TS, FP, nganSach = Infinity, lat = 500, now = Date.now }) {
  const S = store.has('xac-minh.json') ? JSON.parse(store.read('xac-minh.json')) : { moc: { saoLuu: null, thayDoi: null, toanBo: null }, vong: { nhom: 0, sau: null, batDau: null }, dem: {}, dang: null, lich: [] };
  const NH = [...new Set([...banSao.keys()].map(nhomCua), ...Object.keys(S.dem || {}))].sort(), M = tsArr(moc), phat = []; let doc = 0;
  // ngân sách kiểm TRƯỚC mỗi trang; trang đã đọc luôn được xử lý + lưu con trỏ (không đọc lại khi chạy tiếp)
  const luu = () => store.write('xac-minh.json', JSON.stringify(S)), het = n => { doc += n; return false; }, conNS = () => doc < nganSach, dung = () => { luu(); return { trangThai: 'tam-dung', doc, phatHien: phat, S }; };
  S.moc.saoLuu = M; if (!S.dang || cmpTs(S.dang.moc, M) || S.dang.buoc === 'xong') S.dang = { moc: M, buoc: 'thay-doi', nhom: 0, sau: null, lat: 0 };   // 'xong' = đêm trước đã xong → đêm mới: lát xoay kế tiếp
  const truoc = S.moc.thayDoi, mk = a => new TS(a[0], a[1]);
  while (S.dang.buoc === 'thay-doi') { if (S.dang.nhom >= NH.length) { S.moc.thayDoi = M; S.dang.buoc = 'dem'; S.dang.nhom = 0; luu(); break; } if (!conNS()) return dung();
    let q = db.collectionGroup(NH[S.dang.nhom]).where('_u', '<=', mk(M)); if (truoc) q = q.where('_u', '>', mk(truoc)); q = q.orderBy('_u').orderBy(FP.documentId()).limit(200);
    if (S.dang.sau) q = q.startAfter(mk(S.dang.sau[0]), S.dang.sau[1]); const s = await q.get(); if (het(Math.max(1, s.size))) return dung();
    for (const d of s.docs) { const b = banSao.get(d.ref.path); if (!b) phat.push({ loai: 'thua', path: d.ref.path }); else if (!bang(b, d.data())) phat.push({ loai: 'khac', path: d.ref.path }); }
    if (s.size < 200) { S.dang.nhom++; S.dang.sau = null; } else { const l = s.docs[s.size - 1]; S.dang.sau = [tsArr(l.data()._u), l.ref.path]; } luu(); }
  while (S.dang.buoc === 'dem') { if (S.dang.nhom >= NH.length) { S.dang.buoc = 'xoay'; luu(); break; } if (!conNS()) return dung(); const g = NH[S.dang.nhom], c = (await db.collectionGroup(g).count().get()).data().count;
    if (het(Math.max(1, Math.ceil(c / 1000)))) return dung(); const kv = [...banSao.keys()].filter(p => nhomCua(p) === g).length; if (c < kv) phat.push({ loai: 'so-luong-giam', nhom: g, banSao: kv, thucTe: c }); S.dem[g] = c; S.dang.nhom++; luu(); }
  while (S.dang.buoc === 'xoay') { if (S.dang.lat >= lat) { S.dang.buoc = 'xong'; luu(); break; } if (!conNS()) return dung(); if (!S.vong.batDau) S.vong.batDau = now();
    const g = NH[S.vong.nhom], n = Math.min(200, lat - S.dang.lat); let q = db.collectionGroup(g).orderBy(FP.documentId()).limit(n); if (S.vong.sau) q = q.startAfter(S.vong.sau);
    const s = await q.get(); if (het(Math.max(1, s.size))) return dung(); S.dang.lat += Math.max(1, s.size);
    for (const d of s.docs) { const b = banSao.get(d.ref.path), u = d.data()._u; if (u && cmpTs(tsArr(u), M) > 0) continue;
      if (!b) phat.push({ loai: 'thua', path: d.ref.path }); else if (!bang(b, d.data())) phat.push({ loai: 'ngoai-ung-dung', path: d.ref.path }); }
    if (s.size < n) { S.vong.nhom++; S.vong.sau = null; if (S.vong.nhom >= NH.length) { S.moc.toanBo = M; S.lich.push({ batDau: S.vong.batDau, xong: now() }); S.vong = { nhom: 0, sau: null, batDau: null }; S.dang.buoc = 'xong'; luu(); break; } }
    else S.vong.sau = s.docs[s.size - 1].ref.path; luu(); }
  return { trangThai: 'xong-dem', doc, phatHien: phat, S }; }
