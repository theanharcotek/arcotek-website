// TỔNG HỢP TRẠNG THÁI CHO GIAO DIỆN / BÁO CÁO (GĐ 2.3.5) – chỉ đọc tệp trong kho, 0 lượt đọc Firestore. Mỗi số ghi rõ NGUỒN.
import { readFileSync, existsSync, readdirSync, statSync, statfsSync } from 'node:fs'; import { join } from 'node:path';
import { lichSu, denHanGanNhat, canChayBu, LICH, MA } from './dieu-phoi.mjs'; import { kiemTraDuPhong, tomTatDuPhong } from './du-phong.mjs';
const docJ = f => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
const moiNhat = (d, re) => { try { const f = readdirSync(d).filter(x => re.test(x)).sort().pop(); return f ? join(d, f) : null; } catch { return null; } };
const dungLuong = d => { let n = 0; try { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); n += e.isDirectory() ? dungLuong(p) : statSync(p).size; } } catch {} return n; };
/** 18:30 giờ VN (UTC+7) kế tiếp – giờ chạy đêm của bộ điều phối. */
const chayTiepDemSau = (now = Date.now()) => { const d = new Date(now + 7 * 36e5); d.setUTCHours(18, 30, 0, 0); let t = d.getTime() - 7 * 36e5; if (t <= now) t += 864e5; return new Date(t).toISOString(); };
const gio = ms => ms ? +((Date.now() - ms) / 36e5).toFixed(1) : null;
export function tongHop(c, { kiemDuPhong = true } = {}) {
  const tt = docJ(join(c.kho, 'trang-thai.json')) || {}, so = docJ(join(c.kho, 'so-luot-doc.json')), L = lichSu(c).lan, dt = docJ(join(c.kho, 'dien-tap-gan-nhat.json'));
  const xm = tt.xacMinhDiem || {}, ok = L.filter(x => x.ma === 0), cuoi = L[L.length - 1] || null;
  const ds = existsSync(c.kho) ? readdirSync(c.kho).filter(f => existsSync(join(c.kho, f, 'manifest.json'))).map(f => docJ(join(c.kho, f, 'manifest.json'))).filter(m => m && m.complete) : [];
  const moiNhatMs = ds.length ? Math.max(...ds.map(m => m.endedAt || 0)) : null, mocNs = m => m && m.markStart ? Number(BigInt(m.markStart.s ?? 0) * 1000n + BigInt(Math.floor((m.markStart.n ?? 0) / 1e6))) : null;
  const mocMoiNhat = ds.length ? Math.max(...ds.map(mocNs).filter(Boolean)) : null;
  const drvF = moiNhat(join(c.kho, 'DRIVE', 'bao-cao'), /^sao-luu-\d/), drv = drvF ? docJ(drvF) : null, kkF = moiNhat(join(c.kho, 'DRIVE', 'bao-cao'), /^kiem-ke-/), kk = kkF ? docJ(kkF) : null;
  const auF = moiNhat(join(c.kho, 'AUTH'), /^tai-khoan-\d{4}-\d\d-\d\d\.enc$/);
  let oDia = null; try { const s = statfsSync(c.kho); oDia = { conGiB: +(s.bavail * s.bsize / 2 ** 30).toFixed(1), pct: Math.round(s.bavail / s.blocks * 100) }; } catch {}
  const mocXm = Math.max(xm.mocTotCuoiMs || 0, xm.mocTotNhomMs || 0) || null;
  return {
    luc: new Date().toISOString(), project: c.project, kho: c.kho,
    may: { trangThai: !cuoi ? 'chưa chạy lần nào' : cuoi.ma === 0 ? 'bình thường' : MA[cuoi.ma] || 'mã ' + cuoi.ma, canChayBu: canChayBu(c).map(x => x.viec) },
    lanGanNhat: cuoi && { viec: cuoi.viec, luc: cuoi.batDau, ma: cuoi.ma, kq: MA[cuoi.ma] }, lanThanhCongGanNhat: ok.length ? { viec: ok[ok.length - 1].viec, luc: ok[ok.length - 1].batDau } : null,
    diemXacMinh: { dayDu: xm.mocTotCuoiMs || null, theoNhom: xm.mocTotNhomMs || null, soDayDu: xm.VERIFIED || 0, soTheoNhom: xm.VERIFIED_NHOM || 0, soThieu: xm.INCOMPLETE || 0, nguon: 'trang-thai.json (máy sao lưu)' },
    khoiPhucThu: dt ? { luc: dt.luc || dt.at || null, dat: dt.ma === 0 || dt.dat === true, chiTiet: dt } : null,
    firestore: { soBan: ds.length, banMoiNhat: moiNhatMs, chuKyDo: tt.chuKy && tt.chuKy.id ? tt.chuKy : null, loi: tt.loiGanNhat || null },
    drive: drv ? { luc: drv.batDau, che: drv.che, moi: drv.taiMoi, taiLai: drv.taiLai, khongQuyen: drv.khongQuyen, loi: (drv.loi || []).length, phanLoai: kk ? kk.dem : null } : { chuaCauHinh: !(c.drive && c.drive.goc) },
    auth: auF ? { tep: auF.split(/[\\/]/).pop(), luc: statSync(auF).mtimeMs } : { chuaCo: true, batTrongCauHinh: !!c.auth },
    duPhong: kiemDuPhong ? c.duPhong.map(d => ({ dich: d, ...(v => ({ ok: v.ok, tomTat: tomTatDuPhong(v) }))(kiemTraDuPhong(d, { khoNguon: c.kho })) })) : null,
    dungLuongKhoMiB: +(dungLuong(c.kho) / 2 ** 20).toFixed(1), oDia,
    tepChuaSaoLuu: kk ? (kk.dem.CHUA_SAO_LUU || 0) : null, tepLoi: drv ? (drv.loi || []).length : null, taiLieuChuaBaoVe: tt.chuaBaoVe ?? null,
    // GĐ 2.3.5.1: xác minh chạy THEO NGÂN SÁCH – khi tạm dừng vì hết ngân sách đêm: hiện lần xác minh gần nhất + lúc chạy tiếp (đêm sau 18:30, sau khi hạn mức đặt lại 15:00 VN)
    // GĐ 2.3.5.2: CÁC MỐC TÁCH RIÊNG – không gộp "đã sao lưu" với "đã kiểm chứng đầy đủ"
    moc: { saoLuuGanNhat: mocMoiNhat || null, xacMinhTheoNhom: mocXm || null, xacMinhPhanThayDoi: tt.xacMinhGiaTang && tt.xacMinhGiaTang.thayDoi || null, xacMinhToanBo: tt.xacMinhGiaTang && tt.xacMinhGiaTang.toanBo || tt.kiemKeCayXong || null,
      doiSoatTaiChinh: tt.doiSoatTaiChinh || null, kiemTraKhoiPhucGanNhat: tt.kiemTraKhoiPhuc || null },
    xacMinh: { lanGanNhat: mocXm, dangDo: tt.xacMinhDangDo || null, chayTiepLuc: tt.xacMinhDangDo ? (tt.xacMinhDangDo.tiepTucLuc || chayTiepDemSau()) : null,
      canhBao: tt.xacMinhDangDo ? `Xác minh đang dở (${tt.xacMinhDangDo.viec || 'kiểm'} ${tt.xacMinhDangDo.tienDo || ''}) – dừng vì hết ngân sách đêm; lần xác minh hoàn tất gần nhất: ${mocXm ? new Date(mocXm).toISOString() : 'chưa có'}` : null },
    taiChinh: tt.roRiTaiChinh ? { trangThai: tt.roRiTaiChinh.soTaiLieu ? 'CHƯA SẠCH' : 'SẠCH', ...tt.roRiTaiChinh } : null,
    rpo: { nghiepVuGio: gio(mocMoiNhat), daXacMinhGio: gio(mocXm), dayDuGio: gio(xm.mocTotCuoiMs), mucTieuGio: 24, nguon: 'mốc máy chủ của bản sao (đo được)' },
    rto: dt && dt.giay ? { doDuocPhut: Math.round(dt.giay / 60), nguon: 'diễn tập khôi phục gần nhất' } : { doDuocPhut: null, uocTinhPhut: Math.max(10, Math.round((ds.reduce((s, m) => s + (m.docs || 0), 0) || 15000) / 15000 * 45)), nguon: 'ƯỚC TÍNH – chưa đo' },
    nganSach: so ? { ngay: so.ngay, daDung: so.daDung, gioiHan: c.nganSachNgay, con: Math.max(0, c.nganSachNgay - so.daDung), nguon: 'sổ máy sao lưu (không phải hóa đơn)' } : null,
    lich: Object.fromEntries(Object.entries(LICH).map(([k, v]) => [k, { gio: v.gio, denHanGanNhat: denHanGanNhat(k), lanChayCuoi: (L.filter(x => x.viec === k).pop() || {}).batDau || null }])) }; }
