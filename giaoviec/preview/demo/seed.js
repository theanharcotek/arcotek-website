/* ============================================================
   DỮ LIỆU MINH HỌA – chỉ dùng cho bản xem trước (không ghi vào database thật)
   ============================================================ */
(function () {
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const T0 = new Date(); T0.setHours(0, 0, 0, 0);
  const day = n => { const d = new Date(T0); d.setDate(d.getDate() + n); return d; };
  const addW = (d0, n) => { const d = new Date(d0); let k = n; while (k > 0) { d.setDate(d.getDate() + 1); const w = d.getDay(); if (w && w !== 6) k--; } return d; };
  let seed = 20261223; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = a => a[Math.floor(rnd() * a.length)];

  const USERS = [
    ['u1', 'Vũ Thế Anh', 'admin', 'Ban giám đốc', 'anh'], ['u2', 'Trần Tuấn Linh', 'manager', 'Ban giám đốc', 'linh'],
    ['u3', 'Nguyễn Văn Cường', 'staff', 'Đội thi công', 'cuong'], ['u4', 'Lê Thị Hồng', 'staff', 'Phòng thiết kế', 'hong'],
    ['u5', 'Phạm Minh Đức', 'staff', 'Đội bảo trì', 'duc'], ['u6', 'Đỗ Quang Huy', 'staff', 'Phòng thiết kế', 'huy'],
    ['u7', 'Hoàng Thu Trang', 'staff', 'Kế toán', 'trang'], ['u8', 'Ngô Quang Vinh', 'manager', 'Ban chỉ huy công trình', 'vinh'],
    ['u9', 'Trịnh Văn Sơn', 'staff', 'Kho', 'son'], ['u10', 'Phan Minh Tú', 'admin', 'IT – Quản trị hệ thống', 'tu'],
  ];
  const PROF = { u1: 'bgd', u2: 'bgd', u3: 'tc', u4: 'tk', u5: 'tc', u6: 'hs', u7: 'kt', u8: 'qlct', u9: 'kho', u10: 'sysadmin' };
  const N = uid => USERS.find(u => u[0] === uid)[1], UNIT = uid => USERS.find(u => u[0] === uid)[3];
  const fb = window.__fb = { accounts: {}, n: 100 }, db = window.__db = { docs: {}, ls: [] }, D = db.docs;
  // GĐ 2.3.4.1 – trạng thái sao lưu MẪU (bản xem trước): như script sao-luu.mjs ghi vào system/sao_luu trên máy công ty
  D['system/sao_luu'] = { lastAt: Date.now() - 5 * 3600e3, lastIncrAt: Date.now() - 5 * 3600e3, lastFullAt: Date.now() - 3 * 864e5, lastRestoreTestAt: Date.now() - 12 * 864e5, kind: 'incr', docs: 214, reads: 1180, trangThaiChuan: 'COMPLETE_VERIFIED', cauTruc: { at: Date.now() - 6 * 864e5, ngoaiSoDo: 0, chaKhongTonTai: 0 },
    status: 'ĐẠT', moc: new Date(Date.now() - 5 * 3600e3).toISOString(), dungLuong: 38 * 2 ** 20, maHoa: true, oDia: { free: 180 * 2 ** 30, total: 476 * 2 ** 30 },
    lastRestoreTest: { exit: 0, moc: new Date(Date.now() - 13 * 864e5).toISOString(), che_do: 'A', saiLech: 0 }, chuKy: { id: 'xem-truoc-chu-ky', trangThai: 'tạm dừng – hết ngân sách', phanXong: 12, phanDuKien: 18 }, by: 'script' };
  window.__pvRestoreSim = () => 'MÔ PHỎNG: chuỗi 1 chu kỳ + 4 gia tăng · 0 xung đột · đối soát nghiệp vụ 0 sai lệch (dữ liệu giả lập – không ghi gì).';
  USERS.forEach(([uid, name, role, unit, u]) => { fb.accounts[u + '@arcotek.vn'] = { uid, pw: '123456' }; D['users/' + uid] = { name, role, unit, email: u + '@arcotek.vn', active: true, profile: PROF[uid], grants: {}, createdAt: day(-200).getTime() }; });
  D['meta/setup'] = { done: true };
  let as = 'u1'; try { as = sessionStorage.getItem('pv-as') || 'u1'; } catch {}
  const me = USERS.find(x => x[0] === as) || USERS[0];
  window.__autoUser = { uid: me[0], email: me[4] + '@arcotek.vn' };

  /* ---------- 12 công trình ---------- */
  const PROJ = ['Nhà xưởng Amata – lô C4', 'Kho lạnh Tân Phú', 'Trường Mầm non Hoa Sen', 'Siêu thị Co.op Biên Hòa', 'Nhà máy Sonadezi Long Bình', 'Chung cư Biên Hòa Center',
    'Xưởng Hải Long – KCN Long Đức', 'Bệnh viện Thống Nhất Đồng Nai', 'Kho Tân Cảng Long Bình', 'Trường THPT Ngô Quyền', 'Nhà xưởng Taekwang Vina', 'Kho hàng Lazada Biên Hòa'];
  const TPL = {
    td: [['Tiếp nhận hồ sơ', 1], ['Kiểm tra thành phần hồ sơ', 1], ['Lập bảng đối chiếu', 3], ['Dự thảo văn bản kiến nghị / báo cáo', 2], ['Trình lãnh đạo ký', 1], ['Trả kết quả', 1]],
    tc: [['Khảo sát hiện trạng', 2], ['Chuẩn bị vật tư, thiết bị', 5], ['Thi công lắp đặt', 15], ['Chạy thử, nghiệm thu nội bộ', 3], ['Bàn giao, hồ sơ hoàn công', 2]],
    tk: [['Khảo sát, nhận hồ sơ kiến trúc', 2], ['Thiết kế cơ sở / bản vẽ', 7], ['Thuyết minh, tính toán', 3], ['Kiểm tra nội bộ', 2], ['Nộp hồ sơ thẩm duyệt', 1]],
    bt: [['Lập kế hoạch bảo trì', 1], ['Kiểm tra hệ thống', 2], ['Khắc phục lỗi, thay thế', 3], ['Lập biên bản, báo cáo', 1]],
    ch: [['Tiếp nhận', 1], ['Thực hiện', 5], ['Báo cáo kết quả', 1]],
    nh: [['Chuẩn bị', 1], ['Thực hiện', 1]],
  };
  /* người phụ trách riêng cho một số bước (nhiều người cùng tham gia) */
  const OWN = { td: { 4: 'u2' }, tk: { 3: 'u6' }, tc: { 1: 'u7', 3: 'u4' }, bt: {}, ch: {}, nh: {} };
  // [tiêu đề, mẫu, người thực hiện, người giao, ngày bắt đầu (so với hôm nay), ưu tiên, số bước đã xong, công trình, hoàn thành trễ (ngày)]
  const SPEC = [
    ['Thiết kế PCCC nhà xưởng', 'tk', 'u4', 'u1', -12, 'urgent', 2, 0], ['Thi công sprinkler nhà xưởng', 'tc', 'u3', 'u1', -16, 'normal', 2, 0], ['Thẩm duyệt thiết kế PCCC', 'td', 'u2', 'u1', -30, 'normal', 6, 0, 3],
    ['Thi công hệ thống sprinkler kho lạnh', 'tc', 'u3', 'u1', -45, 'hot', 3, 1], ['Lắp đặt báo cháy địa chỉ kho lạnh', 'ch', 'u3', 'u2', -9, 'urgent', 1, 1], ['Mua bổ sung đầu phun nhiệt độ thấp', 'nh', 'u7', 'u1', -3, 'hot', 0, 1],
    ['Bảo trì định kỳ Q4', 'bt', 'u5', 'u2', -9, 'normal', 3, 2], ['Kiểm tra bình chữa cháy, đèn EXIT', 'nh', 'u5', 'u2', -2, 'normal', 1, 2], ['Huấn luyện PCCC cho giáo viên', 'ch', 'u2', 'u1', -20, 'normal', 3, 2],
    ['Thi công họng nước vách tường', 'tc', 'u3', 'u2', -30, 'urgent', 3, 3], ['Thiết kế cải tạo hệ thống báo cháy', 'tk', 'u6', 'u1', -25, 'normal', 5, 3, 2], ['Nghiệm thu hệ thống chữa cháy', 'ch', 'u2', 'u1', -14, 'hot', 1, 3],
    ['Nghiệm thu hệ thống chữa cháy tự động', 'ch', 'u2', 'u1', -14, 'hot', 1, 4], ['Bảo trì máy bơm chữa cháy', 'bt', 'u5', 'u1', -2, 'normal', 0, 4], ['Thay thế tủ trung tâm báo cháy', 'ch', 'u3', 'u2', -40, 'normal', 3, 4, 5],
    ['Thiết kế cải tạo PCCC chung cư', 'tk', 'u6', 'u1', -3, 'normal', 0, 5], ['Thẩm định hồ sơ chung cư', 'td', 'u1', 'u2', -11, 'urgent', 4, 5], ['Khảo sát hệ thống hút khói', 'nh', 'u4', 'u1', 1, 'normal', 0, 5],
    ['Lắp đặt đèn EXIT, chiếu sáng sự cố', 'ch', 'u3', 'u1', -12, 'normal', 3, 6], ['Thi công sprinkler xưởng', 'tc', 'u3', 'u1', -6, 'normal', 1, 6], ['Lập dự toán hệ thống PCCC', 'ch', 'u7', 'u1', -1, 'urgent', 0, 6],
    ['Kiểm tra bình chữa cháy định kỳ', 'bt', 'u5', 'u2', -12, 'urgent', 2, 7], ['Bảo trì hệ thống báo cháy', 'bt', 'u5', 'u2', -33, 'normal', 4, 7, 4], ['Thiết kế PCCC khoa cấp cứu mới', 'tk', 'u4', 'u1', -18, 'normal', 3, 7],
    ['Hồ sơ hoàn công', 'ch', 'u6', 'u2', -8, 'normal', 2, 8], ['Thi công hệ thống chữa cháy kho', 'tc', 'u3', 'u2', -26, 'normal', 3, 8], ['Thẩm định thiết kế mở rộng kho', 'td', 'u1', 'u2', -4, 'normal', 1, 8],
    ['Thi công báo cháy địa chỉ', 'tc', 'u3', 'u1', -5, 'normal', 1, 9], ['Thiết kế PCCC nhà đa năng', 'tk', 'u6', 'u1', -15, 'urgent', 2, 9], ['Báo giá thiết bị báo cháy', 'nh', 'u7', 'u1', -1, 'normal', 1, 9],
    ['Lập dự toán PCCC nhà xưởng', 'ch', 'u7', 'u1', -1, 'urgent', 0, 10], ['Thiết kế PCCC nhà xưởng số 3', 'tk', 'u4', 'u1', -8, 'normal', 1, 10], ['Thi công hệ thống chữa cháy nhà xưởng', 'tc', 'u3', 'u2', 2, 'normal', 0, 10],
    ['Thiết kế PCCC kho hàng', 'tk', 'u6', 'u1', -30, 'normal', 5, 11], ['Thi công sprinkler kho hàng', 'tc', 'u3', 'u1', -10, 'urgent', 1, 11], ['Bảo trì hệ thống FM200 phòng server', 'bt', 'u5', 'u1', -6, 'hot', 2, 11],
    ['Đào tạo nội bộ phần mềm thiết kế', 'ch', 'u4', 'u1', -4, 'normal', 1, -1], ['Cập nhật hồ sơ năng lực công ty', 'ch', 'u6', 'u2', -10, 'normal', 2, -1], ['Quyết toán vật tư tháng 11', 'ch', 'u7', 'u2', -18, 'normal', 3, -1, 2],
    ['Gia hạn chứng chỉ hành nghề PCCC', 'nh', 'u2', 'u1', -6, 'urgent', 0, -1], ['Kiểm kê kho cuối năm', 'ch', 'u7', 'u1', 3, 'normal', 0, -1], ['Báo cáo tình hình bảo trì quý', 'nh', 'u5', 'u2', -1, 'normal', 1, -1],
    ['Thẩm định hồ sơ xưởng gỗ Hưng Thịnh', 'td', 'u1', 'u2', -9, 'normal', 3, -1], ['Thẩm định cửa hàng xăng dầu Tam Phước', 'td', 'u1', 'u2', -20, 'normal', 6, -1], ['Thẩm định nhà hàng tiệc cưới Lan Anh', 'td', 'u1', 'u2', -2, 'urgent', 0, -1],
    ['Sửa chữa máy bơm diesel dự phòng', 'bt', 'u5', 'u1', -4, 'hot', 1, 0], ['Lắp đặt bình chữa cháy văn phòng mới', 'nh', 'u3', 'u2', -1, 'normal', 1, -1], ['Thiết kế báo cháy tự động văn phòng Arcotek', 'tk', 'u4', 'u1', -25, 'normal', 5, -1],
    ['Kiểm tra định kỳ trạm bơm', 'bt', 'u5', 'u2', -7, 'normal', 2, 2], ['Chuẩn bị hồ sơ nghiệm thu PCCC', 'ch', 'u6', 'u1', -6, 'urgent', 1, 0],
  ];
  const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code = (p, d) => p + String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + Array.from({ length: 4 }, () => pick(CODE)).join('');
  const REP = ['Đang triển khai theo kế hoạch.', 'Đã hoàn thành phần lớn khối lượng, chờ vật tư bổ sung.', 'Vướng mặt bằng, đã báo chủ đầu tư.', 'Đã gửi bản vẽ cho chủ đầu tư góp ý.', 'Đang chờ kết quả kiểm tra.'];
  SPEC.forEach(([title, tk, ass, by, off, prio, doneN, pi, lateBy], i) => {
    const project = pi >= 0 ? PROJ[pi] : '';
    const s0 = day(off), created = Math.min(s0.getTime() + (8 + (i % 3)) * 3600e3, Date.now() - (i % 7 + 2) * 3600e3);
    let d = s0; const log = [{ id: 'c' + i, t: created, byUid: by, by: N(by), type: 'create', text: `Giao việc cho ${N(ass)}. Quy trình ${TPL[tk].length} bước.`, files: i % 4 === 0 ? [{ name: 'Ban-ve-mat-bang-PCCC.pdf', size: 8.4e6, mime: 'application/pdf', url: '#' }] : i % 4 === 1 ? [{ name: 'Ho-so-hien-trang.docx', size: 1.3e6, mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', url: '#' }] : [] }];
    const nSteps = TPL[tk].length, allDone = doneN >= nSteps;
    const steps = TPL[tk].map(([nm, days], k) => {
      d = addW(d, days); const owner = OWN[tk][k] && OWN[tk][k] !== ass ? OWN[tk][k] : ass, done = k < doneN;
      const st = { id: 's' + i + '_' + k, name: nm, ownerUid: owner === ass ? '' : owner, ownerName: owner === ass ? '' : N(owner), days, status: done ? 'done' : 'pending', pct: done ? 100 : k === doneN ? [10, 25, 40, 60, 75, 90][i % 6] : 0, due: ymd(d) };
      if (done) {
        let at = Math.min(Date.now() - 3600e3 * (i % 9 + 1), d.getTime() + 15 * 3600e3);
        if (allDone && lateBy && k === nSteps - 1) at = addW(d, lateBy).getTime() + 10 * 3600e3;
        st.doneAt = at; st.doneBy = N(owner);
        log.unshift({ id: 'd' + i + k, t: at, byUid: owner, by: N(owner), type: 'done', step: nm, text: 'Đã hoàn thành, gửi kết quả kèm theo.' });
      } else if (k === doneN && st.pct) log.unshift({ id: 'r' + i, t: Date.now() - ((i * 47) % 2600 + 20) * 60e3, byUid: owner, by: N(owner), type: 'report', step: nm, pct: st.pct, text: REP[i % REP.length] });
      return st;
    });
    const t = { code: code('GV', s0), title: project ? `${title} – ${project}` : title, desc: 'Thực hiện theo hồ sơ đính kèm. Báo cáo tiến độ hằng ngày trên hệ thống, chụp ảnh hiện trường ở mỗi bước.', assignerUid: by, assignerName: N(by), assigneeUid: ass, assigneeName: N(ass), unit: UNIT(ass), priority: prio, start: ymd(s0), workdays: true, createdAt: created, updatedAt: created, steps, due: steps[steps.length - 1].due, memberUids: [...new Set([by, ass, ...steps.map(s => s.ownerUid).filter(Boolean)])], log };
    if (project) t.project = project; /* trường đề xuất – hiện chưa có trong database thật */
    if (allDone) t.completedAt = steps[steps.length - 1].doneAt;
    D['tasks/t' + i] = t;
  });
  D['templates/tp1'] = { name: 'Nghiệm thu hệ thống PCCC', steps: [{ name: 'Chuẩn bị hồ sơ nghiệm thu', days: 2 }, { name: 'Kiểm tra nội bộ, chạy thử', days: 2 }, { name: 'Mời cơ quan PCCC kiểm tra', days: 3 }, { name: 'Khắc phục kiến nghị', days: 3 }, { name: 'Nhận văn bản chấp thuận', days: 2 }], createdAt: Date.now(), by: 'u1' };
  D['templates/tp2'] = { name: 'Lắp đặt bình chữa cháy, đèn EXIT', steps: [{ name: 'Khảo sát số lượng, vị trí', days: 1 }, { name: 'Xuất vật tư', days: 1 }, { name: 'Lắp đặt', days: 2 }, { name: 'Bàn giao, hướng dẫn sử dụng', days: 1 }], createdAt: Date.now(), by: 'u2' };

  /* ---------- 30 vật tư ---------- */
  const ITEMS = [
    ['VT001', 'Đầu phun sprinkler hướng lên 68°C', 'K80, DN15', 'Sprinkler', 'cái', 420, 200, 45000], ['VT002', 'Đầu phun sprinkler hướng xuống 68°C', 'K80, DN15', 'Sprinkler', 'cái', 180, 200, 45000],
    ['VT003', 'Đầu phun sprinkler quay ngang', 'K80, DN15', 'Sprinkler', 'cái', 60, 50, 62000], ['VT004', 'Đầu phun nhiệt độ thấp 57°C', 'K80, DN15', 'Sprinkler', 'cái', 0, 40, 68000],
    ['VT005', 'Van báo động ướt', 'DN100', 'Van & thiết bị', 'bộ', 3, 2, 18500000], ['VT006', 'Công tắc dòng chảy', 'DN100', 'Van & thiết bị', 'cái', 6, 5, 1450000],
    ['VT007', 'Van cổng tín hiệu', 'DN150', 'Van & thiết bị', 'cái', 2, 2, 6200000], ['VT008', 'Van một chiều', 'DN100', 'Van & thiết bị', 'cái', 8, 4, 1900000],
    ['VT009', 'Ống thép tráng kẽm', 'DN25 x 6m', 'Ống & phụ kiện', 'cây', 240, 100, 285000], ['VT010', 'Ống thép tráng kẽm', 'DN50 x 6m', 'Ống & phụ kiện', 'cây', 85, 60, 560000],
    ['VT011', 'Ống thép tráng kẽm', 'DN100 x 6m', 'Ống & phụ kiện', 'cây', 30, 30, 1180000], ['VT012', 'Khớp nối mềm', 'DN100', 'Ống & phụ kiện', 'cái', 14, 10, 420000],
    ['VT013', 'Tê ren', 'DN25', 'Ống & phụ kiện', 'cái', 520, 300, 18000], ['VT014', 'Co ren 90°', 'DN25', 'Ống & phụ kiện', 'cái', 610, 300, 15000],
    ['VT015', 'Tủ trung tâm báo cháy địa chỉ', '2 loop', 'Báo cháy', 'bộ', 2, 1, 42000000], ['VT016', 'Tủ trung tâm báo cháy thường', '8 kênh', 'Báo cháy', 'bộ', 4, 2, 7800000],
    ['VT017', 'Đầu báo khói quang địa chỉ', '', 'Báo cháy', 'cái', 130, 80, 690000], ['VT018', 'Đầu báo khói quang thường', '', 'Báo cháy', 'cái', 45, 100, 210000],
    ['VT019', 'Đầu báo nhiệt gia tăng', '', 'Báo cháy', 'cái', 75, 50, 185000], ['VT020', 'Nút ấn báo cháy', '', 'Báo cháy', 'cái', 38, 30, 160000],
    ['VT021', 'Chuông báo cháy', '24VDC, 6 inch', 'Báo cháy', 'cái', 22, 30, 145000], ['VT022', 'Cáp chống cháy', '2x1.5 mm²', 'Báo cháy', 'm', 1800, 1000, 18500],
    ['VT023', 'Bình bột chữa cháy ABC', '4 kg', 'Bình chữa cháy', 'bình', 160, 100, 265000], ['VT024', 'Bình bột chữa cháy ABC', '8 kg', 'Bình chữa cháy', 'bình', 48, 60, 395000],
    ['VT025', 'Bình khí CO2', '5 kg', 'Bình chữa cháy', 'bình', 36, 30, 690000], ['VT026', 'Kệ đựng bình chữa cháy', 'Đôi', 'Bình chữa cháy', 'cái', 70, 40, 95000],
    ['VT027', 'Đèn EXIT 1 mặt', 'LED, có pin', 'Chiếu sáng sự cố', 'cái', 90, 50, 210000], ['VT028', 'Đèn chiếu sáng sự cố', '2 bóng LED', 'Chiếu sáng sự cố', 'cái', 0, 40, 240000],
    ['VT029', 'Vòi chữa cháy', 'D50 x 20m', 'Họng nước', 'cuộn', 26, 20, 650000], ['VT030', 'Lăng phun chữa cháy', 'D50', 'Họng nước', 'cái', 31, 20, 185000],
  ];
  const IT = {}; ITEMS.forEach(([c, name, spec, group, unit, qty, min, price], k) => { const id = 'it' + k; IT[c] = id; D['items/' + id] = { code: c, name, spec, group, unit, qty, min, price, createdAt: day(-150).getTime(), updatedAt: day(-2).getTime() }; });
  const it = c => { const x = D['items/' + IT[c]]; return { itemId: IT[c], name: x.name, spec: x.spec, unit: x.unit, price: x.price }; };
  const MOVES = [
    ['in', -40, '', 'Công ty Thiết bị PCCC Sao Việt', [['VT001', 500], ['VT002', 400], ['VT013', 800], ['VT014', 800]], 'u7'],
    ['out', -38, PROJ[1], '', [['VT001', 120], ['VT009', 60], ['VT013', 150]], 'u7'],
    ['in', -30, '', 'Công ty TNHH Hưng Long', [['VT017', 150], ['VT015', 2], ['VT022', 2000]], 'u7'],
    ['out', -28, PROJ[3], '', [['VT029', 6], ['VT030', 6], ['VT011', 12]], 'u7'],
    ['out', -21, PROJ[9], '', [['VT017', 40], ['VT020', 10], ['VT021', 8], ['VT022', 600]], 'u7'],
    ['in', -18, '', 'Đại lý Dahua Đồng Nai', [['VT016', 4], ['VT018', 100], ['VT019', 80]], 'u7'],
    ['out', -15, PROJ[6], '', [['VT027', 30], ['VT028', 25]], 'u7'],
    ['out', -12, PROJ[0], '', [['VT002', 220], ['VT010', 25], ['VT005', 1]], 'u7'],
    ['adjust', -10, '', '', [['VT004', 0]], 'u7', 'Kiểm kê định kỳ – hỏng 12 đầu phun 57°C'],
    ['in', -7, '', 'Công ty Bình chữa cháy Thăng Long', [['VT023', 200], ['VT024', 60], ['VT025', 40]], 'u7'],
    ['out', -5, PROJ[7], '', [['VT023', 40], ['VT024', 12], ['VT026', 20]], 'u7'],
    ['out', -2, PROJ[11], '', [['VT001', 160], ['VT009', 40], ['VT014', 190]], 'u3'],
  ];
  MOVES.forEach(([type, off, congtrinh, ncc, lines, by, note], k) => {
    const items = lines.map(([c, q]) => ({ ...it(c), qty: q, price: type === 'in' ? it(c).price : 0 })), dd = day(off);
    D['stock_moves/mv' + k] = { type, date: ymd(dd), congtrinh, ncc, note: note || '', nguoinhan: type === 'out' ? N('u3') : '', code: { in: 'PN', out: 'PX', adjust: 'KK' }[type] + code('', dd).slice(0), byUid: by, by: N(by), createdAt: dd.getTime() + 9 * 3600e3, items, itemIds: items.map(x => x.itemId), total: items.reduce((s, x) => s + x.qty * x.price, 0) };
  });

  /* ---------- 15 đơn đề nghị ---------- */
  const FS = {
    mua: ['Trưởng bộ phận duyệt', 'Giám đốc duyệt', 'Kế toán thanh toán'], nghi: ['Trưởng bộ phận duyệt', 'Giám đốc duyệt'], tamung: ['Trưởng bộ phận duyệt', 'Giám đốc duyệt', 'Kế toán chi tiền'],
    thanhtoan: ['Trưởng bộ phận duyệt', 'Giám đốc duyệt', 'Kế toán thanh toán'], vattu: ['Chỉ huy trưởng / TBP duyệt', 'Thủ kho xuất kho'], congtac: ['Trưởng bộ phận duyệt', 'Giám đốc duyệt'],
  };
  const FN = { mua: 'Đề nghị mua hàng', nghi: 'Đơn xin nghỉ phép', tamung: 'Đề nghị tạm ứng', thanhtoan: 'Đề nghị thanh toán / hoàn ứng', vattu: 'Đề nghị xuất vật tư', congtac: 'Đề nghị đi công tác' };
  const APPR = { mua: ['u2', 'u1', 'u7'], nghi: ['u2', 'u1'], tamung: ['u2', 'u1', 'u7'], thanhtoan: ['u2', 'u1', 'u7'], vattu: ['u2', 'u7'], congtac: ['u2', 'u1'] };
  // [loại, người đề nghị, ngày gửi, số bước đã duyệt, trạng thái: wait|ok|reject|cancel, ưu tiên, dữ liệu]
  const FORMS = [
    ['mua', 'u3', -1, 1, 'wait', 'urgent', { congtrinh: PROJ[1], ncc: 'Công ty Thiết bị PCCC Sao Việt', items: [{ ten: 'Đầu phun nhiệt độ thấp 57°C', qc: 'K80, DN15', dvt: 'cái', sl: 80, gia: 68000 }, { ten: 'Khớp nối mềm', qc: 'DN100', dvt: 'cái', sl: 6, gia: 420000 }], thanhtoan: 'Chuyển khoản' }],
    ['mua', 'u5', -2, 0, 'wait', 'normal', { congtrinh: PROJ[7], ncc: 'Công ty Bình chữa cháy Thăng Long', items: [{ ten: 'Đèn chiếu sáng sự cố', qc: '2 bóng LED', dvt: 'cái', sl: 40, gia: 240000 }], thanhtoan: 'Công nợ' }],
    ['nghi', 'u4', -1, 1, 'wait', 'normal', { loai: 'Nghỉ phép năm', tu: ymd(day(5)), den: ymd(day(6)), tubuoi: 'Sáng', denbuoi: 'Chiều', lydo: 'Về quê giải quyết việc gia đình.', bangiao: 'u6' }],
    ['tamung', 'u3', 0, 0, 'wait', 'hot', { sotien: 15000000, mucdich: 'Tạm ứng mua vật tư phụ thi công kho lạnh', congtrinh: PROJ[1], hinhthuc: 'Chuyển khoản' }],
    ['vattu', 'u3', -1, 0, 'wait', 'urgent', { congtrinh: PROJ[11], ngaynhan: ymd(day(1)), items: [{ ten: 'Đầu phun sprinkler hướng lên 68°C', qc: 'K80, DN15', dvt: 'cái', sl: 120 }, { ten: 'Ống thép tráng kẽm', qc: 'DN25 x 6m', dvt: 'cây', sl: 30 }], nguoinhan: 'Nguyễn Văn Cường' }],
    ['congtac', 'u6', -3, 1, 'wait', 'normal', { diadiem: 'Bình Dương – KCN VSIP', tu: ymd(day(2)), den: ymd(day(3)), mucdich: 'Khảo sát hiện trạng nhà xưởng khách hàng mới', phuongtien: 'Xe công ty', chiphi: 2500000 }],
    ['mua', 'u7', -12, 3, 'ok', 'normal', { congtrinh: 'Văn phòng công ty', ncc: 'Văn phòng phẩm Hồng Hà', items: [{ ten: 'Giấy A4', dvt: 'ram', sl: 20, gia: 75000 }, { ten: 'Mực in', dvt: 'hộp', sl: 4, gia: 420000 }], thanhtoan: 'Tiền mặt' }],
    ['nghi', 'u5', -15, 2, 'ok', 'normal', { loai: 'Nghỉ ốm', tu: ymd(day(-13)), den: ymd(day(-12)), tubuoi: 'Sáng', denbuoi: 'Chiều', lydo: 'Sốt, có giấy khám bệnh.' }],
    ['thanhtoan', 'u3', -9, 3, 'ok', 'normal', { noidung: 'Hoàn ứng mua phụ kiện thi công Co.op', congtrinh: PROJ[3], items: [{ ngay: ymd(day(-11)), so: 'HD0021', nd: 'Phụ kiện ren', tien: 3250000 }, { ngay: ymd(day(-10)), so: 'HD0034', nd: 'Que hàn, đá cắt', tien: 860000 }], datamung: 5000000, hinhthuc: 'Chuyển khoản' }],
    ['vattu', 'u3', -13, 2, 'ok', 'normal', { congtrinh: PROJ[0], ngaynhan: ymd(day(-12)), items: [{ ten: 'Đầu phun sprinkler hướng xuống 68°C', dvt: 'cái', sl: 220 }, { ten: 'Ống thép tráng kẽm', qc: 'DN50 x 6m', dvt: 'cây', sl: 25 }] }],
    ['congtac', 'u2', -20, 2, 'ok', 'normal', { diadiem: 'TP. Hồ Chí Minh', tu: ymd(day(-18)), den: ymd(day(-18)), mucdich: 'Họp với đối tác Dahua', phuongtien: 'Xe công ty', chiphi: 800000 }],
    ['tamung', 'u6', -6, 1, 'reject', 'normal', { sotien: 30000000, mucdich: 'Tạm ứng mua bản quyền phần mềm thiết kế', hinhthuc: 'Chuyển khoản' }, 'Đã có tài khoản dùng chung, chưa cần mua thêm.'],
    ['mua', 'u4', -8, 0, 'reject', 'normal', { congtrinh: 'Phòng thiết kế', ncc: 'Phong Vũ', items: [{ ten: 'Màn hình 27 inch', dvt: 'cái', sl: 2, gia: 5900000 }] }, 'Để sang quý 1 năm sau.'],
    ['nghi', 'u3', -4, 1, 'reject', 'urgent', { loai: 'Nghỉ việc riêng có lương (cưới, tang…)', tu: ymd(day(1)), den: ymd(day(3)), tubuoi: 'Sáng', denbuoi: 'Chiều', lydo: 'Đám cưới em trai' }, 'Công trình kho lạnh đang gấp, đề nghị dời lịch sang tuần sau.'],
    ['congtac', 'u5', -10, 0, 'cancel', 'normal', { diadiem: 'Vũng Tàu', tu: ymd(day(-7)), den: ymd(day(-6)), mucdich: 'Bảo trì cho khách hàng', phuongtien: 'Xe công ty' }],
  ];
  const money = n => (Math.round(+n || 0)).toLocaleString('vi-VN') + ' đ';
  FORMS.forEach(([type, req, off, okN, st, prio, data, reason], k) => {
    const dd = day(off), created = dd.getTime() + (9 + k % 6) * 3600e3, names = FS[type], appr = APPR[type].map(u => u === req ? 'u1' : u);
    const steps = names.map((n, j) => { const done = j < okN; const s = { id: 'fs' + k + j, name: n, ownerUid: appr[j], ownerName: N(appr[j]), days: 1, status: done ? 'done' : 'pending', pct: done ? 100 : 0, due: ymd(addW(dd, j + 1)) }; if (done) { s.doneAt = created + (j + 1) * 5 * 3600e3; s.doneBy = N(appr[j]); } return s; });
    if (st === 'ok') steps.forEach((s, j) => { s.status = 'done'; s.pct = 100; s.doneAt = s.doneAt || created + (j + 1) * 5 * 3600e3; s.doneBy = N(s.ownerUid); });
    const items = data.items || [], total = type === 'mua' ? items.reduce((s, r) => s + (r.sl || 0) * (r.gia || 0), 0) : type === 'thanhtoan' ? items.reduce((s, r) => s + (r.tien || 0), 0) : +data.sotien || +data.chiphi || 0;
    const summary = [data.congtrinh && { k: 'Công trình', v: data.congtrinh }, data.loai && { k: 'Loại nghỉ', v: data.loai }, data.diadiem && { k: 'Nơi công tác', v: data.diadiem }, data.mucdich && { k: 'Mục đích', v: data.mucdich }, items.length && { k: 'Danh sách', v: items.map(r => `${r.ten || r.nd} × ${r.sl || ''} ${r.dvt || ''}`).join('; ') }, total && { k: 'Tổng tiền', v: money(total) }].filter(Boolean);
    const log = [{ id: 'fc' + k, t: created, byUid: req, by: N(req), type: 'create', text: `Gửi ${FN[type].toLowerCase()}.` }];
    steps.filter(s => s.status === 'done').forEach(s => log.unshift({ id: 'fa' + s.id, t: s.doneAt, byUid: s.ownerUid, by: N(s.ownerUid), type: 'done', step: s.name, text: 'Đồng ý.' }));
    const t = { kind: 'form', formType: type, code: code('DT', dd), title: `${FN[type]} – ${N(req)}`, desc: '', assignerUid: req, assignerName: N(req), assigneeUid: req, assigneeName: N(req), unit: UNIT(req), priority: prio, start: ymd(dd), workdays: true, createdAt: created, updatedAt: created, form: { type, data, summary, total }, steps, due: steps[steps.length - 1].due, log, memberUids: [...new Set([req, ...appr])] };
    if (st === 'ok') t.completedAt = steps[steps.length - 1].doneAt;
    if (st === 'reject') { const s = steps[okN]; t.rejected = { by: N(s.ownerUid), byUid: s.ownerUid, at: created + 20 * 3600e3, reason, step: s.name }; log.unshift({ id: 'fr' + k, t: t.rejected.at, byUid: s.ownerUid, by: N(s.ownerUid), type: 'return', step: s.name, text: 'Từ chối: ' + reason }); }
    if (st === 'cancel') t.cancelled = { by: N(req), at: created + 3600e3 };
    D['tasks/f' + k] = t;
  });


  const BCAT = [['vt', 'Chi phí vật tư'], ['nc', 'Chi phí nhân công'], ['tk', 'Chi phí thiết kế'], ['tp', 'Chi phí thuê thầu phụ'], ['vc', 'Chi phí vận chuyển'], ['mm', 'Chi phí máy móc, thiết bị'], ['ql', 'Chi phí quản lý'], ['ct', 'Chi phí công tác'], ['dp', 'Chi phí dự phòng'], ['khac', 'Chi phí khác']];
  /* ---------- Công trình (phân hệ mới – dữ liệu mô phỏng) ---------- */
  const POS = { u1: 'Giám đốc', u2: 'Phó giám đốc kỹ thuật', u3: 'Đội trưởng thi công', u4: 'Kỹ sư thiết kế PCCC', u5: 'Kỹ thuật viên bảo trì', u6: 'Kỹ sư thiết kế – hồ sơ', u7: 'Kế toán kiêm thủ kho' };
  Object.assign(POS, { u7: 'Kế toán trưởng', u8: 'Chỉ huy trưởng công trình', u9: 'Thủ kho', u10: 'Chuyên viên IT' });
  Object.entries(POS).forEach(([u, p]) => { D['users/' + u].position = p; });
  const PI = name => PROJ.indexOf(name);
  const PD = [
    // [khách hàng ký HĐ, chủ đầu tư, khu vực, KCN, dịch vụ, trạng thái, pm, lead, thiết kế, hồ sơ, giám sát, thi công, phối hợp, giá trị trước thuế, liên hệ]
    ['Công ty TNHH Dệt may Phú An', '', 'Biên Hòa', 'KCN Amata', ['tcpccc', 'tb', 'nt'], 'active', 'u2', 'u3', ['u4'], ['u6'], ['u2'], ['u3'], ['u7'], 1850000000, 'Anh Tuấn – Phó GĐ nhà máy'],
    ['Công ty CP Thực phẩm Tân Phú', '', 'Trảng Bom', 'KCN Bàu Xéo', ['tkpccc', 'tcpccc', 'tb'], 'active', 'u2', 'u3', ['u4'], ['u6'], ['u2'], ['u3', 'u5'], ['u7'], 2400000000, 'Chị Mai – Trưởng phòng hành chính'],
    ['Ban QLDA Đầu tư xây dựng TP Biên Hòa', 'UBND phường Trảng Dài', 'Biên Hòa', '', ['tkpccc', 'hspccc', 'tcpccc'], 'warranty', 'u2', 'u4', ['u4'], ['u6'], [], ['u3'], [], 960000000, 'Anh Hải – Cán bộ kỹ thuật'],
    ['Công ty TNHH Thương mại Sài Gòn Co.op Biên Hòa', '', 'Biên Hòa', '', ['tcpccc', 'ct'], 'active', 'u2', 'u3', [], ['u6'], ['u2'], ['u3'], ['u5'], 720000000, 'Anh Long – Quản lý vận hành'],
    ['Công ty CP Sonadezi Long Bình', '', 'Biên Hòa', 'KCN Long Bình', ['tkpccc', 'hspccc'], 'plan', 'u2', 'u4', ['u4', 'u6'], ['u6'], [], [], [], 380000000, 'Chị Thảo – Phòng dự án'],
    ['Công ty CP Đầu tư Biên Hòa Center', 'Công ty CP Địa ốc Đông Nam', 'Biên Hòa', '', ['tkpccc', 'tcpccc', 'nt', 'bt'], 'active', 'u1', 'u2', ['u4'], ['u6'], ['u2'], ['u3'], ['u5', 'u7'], 4200000000, 'Anh Khoa – Ban quản lý dự án'],
    ['Công ty TNHH Hải Long', '', 'Long Thành', 'KCN Long Đức', ['tcpccc', 'tb'], 'active', 'u2', 'u3', [], [], ['u2'], ['u3'], [], 640000000, 'Anh Phát – Giám đốc'],
    ['Bệnh viện Thống Nhất Đồng Nai', '', 'Biên Hòa', '', ['bt', 'ct', 'tb'], 'active', 'u2', 'u5', [], ['u6'], [], ['u5', 'u3'], ['u7'], 520000000, 'Anh Bình – Phòng Hành chính quản trị'],
    ['Công ty CP Tân Cảng Long Bình', '', 'Biên Hòa', '', ['tkpccc', 'tcpccc'], 'paused', 'u2', 'u3', ['u6'], [], [], ['u3'], [], 1320000000, 'Anh Dũng – Phòng kỹ thuật'],
    ['Trường THPT Ngô Quyền', 'Sở Giáo dục và Đào tạo Đồng Nai', 'Biên Hòa', '', ['tkpccc', 'tcpccc', 'nt'], 'active', 'u2', 'u3', ['u6'], ['u6'], ['u2'], ['u3'], [], 880000000, 'Thầy Hùng – Phó hiệu trưởng'],
    ['Công ty TNHH Taekwang Vina', '', 'Biên Hòa', 'KCN Biên Hòa 2', ['tkpccc', 'tcpccc'], 'active', 'u1', 'u4', ['u4'], ['u6'], [], ['u3'], [], 1560000000, 'Ms. Kim – Admin Manager'],
    ['Công ty TNHH Lazada Logistics Việt Nam', '', 'Biên Hòa', 'KCN Amata', ['tcpccc', 'tb'], 'active', 'u2', 'u3', [], ['u6'], ['u2'], ['u3'], ['u7'], 1180000000, 'Anh Nam – Facility'],
  ];
  const allT = Object.entries(D).filter(([k, v]) => k.startsWith('tasks/') && !v.kind);
  allT.forEach(([k, t]) => { if (t.project && PI(t.project) >= 0) t.projectId = 'p' + PI(t.project); });
  // người phối hợp
  [['t3', ['u5']], ['t12', ['u6']], ['t20', ['u3']], ['t7', ['u4']]].forEach(([id, co]) => { const t = D['tasks/' + id]; if (t) { t.coUids = co.filter(u => u !== t.assigneeUid); t.memberUids = [...new Set([...(t.memberUids || []), ...t.coUids])]; } });
  Object.entries(D).filter(([k, v]) => k.startsWith('tasks/') && v.kind === 'form').forEach(([k, t]) => { const d = t.form.data; if (d.congtrinh && PI(d.congtrinh) >= 0) { d.projectId = 'p' + PI(d.congtrinh); d.projectCode = 'ACT-2026-' + pad3(PI(d.congtrinh) + 1); } });
  Object.entries(D).filter(([k]) => k.startsWith('stock_moves/')).forEach(([k, m]) => { if (m.congtrinh && PI(m.congtrinh) >= 0) m.projectId = 'p' + PI(m.congtrinh); });
  // phiếu hoàn trả từ công trình
  { const dd = day(-3); D['stock_moves/mvret'] = { type: 'in', ret: true, projectId: 'p0', date: ymd(dd), congtrinh: PROJ[0], ncc: 'Hoàn trả từ công trình', note: 'Thừa sau thi công – hoàn trả kho', nguoinhan: '', code: 'PN' + code('', dd), byUid: 'u3', by: N('u3'), createdAt: dd.getTime() + 9 * 3600e3, items: [{ ...it('VT002'), qty: 18, price: 45000 }, { ...it('VT010'), qty: 3, price: 560000 }], itemIds: [IT.VT002, IT.VT010] }; }
  const ITEMBY = c => D['items/' + IT[c]];
  const BUD = { 0: [['VT002', 260], ['VT010', 30], ['VT005', 1], ['VT006', 2], ['VT013', 300]], 1: [['VT001', 140], ['VT004', 80], ['VT009', 70], ['VT013', 160], ['VT015', 1], ['VT017', 60]], 3: [['VT029', 6], ['VT030', 6], ['VT011', 14]], 5: [['VT001', 600], ['VT017', 320], ['VT022', 3000], ['VT027', 120]], 7: [['VT023', 40], ['VT024', 12], ['VT026', 20], ['VT028', 40]], 9: [['VT017', 50], ['VT020', 12], ['VT021', 10], ['VT022', 800]], 11: [['VT001', 180], ['VT009', 50], ['VT014', 200]] };
  function pad3(n) { return String(n).padStart(3, '0'); }
  PD.forEach(([client, owner, area, kcn, services, status, pm, lead, design, docs, sup, build, co, pre, contact], i) => {
    const ts = allT.map(([, t]) => t).filter(t => t.projectId === 'p' + i);
    const st0 = ts.map(t => t.start).sort()[0] || ymd(day(-20)), en0 = ts.map(t => t.due).sort().pop() || ymd(day(40));
    const dates = { recv: ymd(addW(new Date(st0), -8)), start: st0, end: status === 'warranty' ? en0 : ymd(addW(new Date(en0), i === 3 ? -9 : 6)) };
    if (status === 'warranty') { dates.actualEnd = en0; dates.wStart = ymd(addW(new Date(en0), 1)); dates.wEnd = ymd(new Date(new Date(dates.wStart).getTime() + 365 * 864e5)); }
    if (i === 5) { dates.wStart = ymd(addW(new Date(dates.end), 2)); dates.wEnd = ymd(new Date(new Date(dates.wStart).getTime() + 730 * 864e5)); }
    const vat = 8, total = Math.round(pre * 1.08), today = ymd(day(0));
    const P3 = [['Tạm ứng sau ký hợp đồng', 30], ['Thanh toán theo khối lượng hoàn thành', 50], ['Nghiệm thu, bàn giao', 15], ['Giữ lại bảo hành', 5]];
    const pays = P3.map(([name, pct], k) => { const due = k === 0 ? ymd(addW(new Date(st0), 3)) : k === 1 ? ymd(addW(new Date(st0), 25)) : k === 2 ? dates.end : ymd(new Date(new Date(dates.end).getTime() + 365 * 864e5)); const paid = k === 0 ? i !== 4 : k === 1 ? (status === 'warranty' || [0, 5, 10].includes(i)) : k === 2 ? status === 'warranty' : false; return { name, pct, amount: Math.round(total * pct / 100), due, paid, ...(paid ? { paidAt: due < today ? due : ymd(day(-2)) } : {}), recognized: paid }; });
    const contracts = i === 6 ? [] : [{ kind: 'Hợp đồng', no: `${pad3(i + 11)}/2026/HĐ-ARC`, date: dates.recv, preTax: pre, vat, total, pays }];
    if (i === 5) contracts.push({ kind: 'Phụ lục', no: `01/PL-${pad3(i + 11)}`, date: ymd(day(-10)), preTax: 320000000, vat, total: Math.round(320000000 * 1.08), pays: [{ name: 'Thanh toán phụ lục 100%', pct: 100, amount: Math.round(320000000 * 1.08), due: ymd(day(25)), paid: false }] });
    const budget = (BUD[i] || []).map(([c, q]) => { const x = ITEMBY(c); return { name: x.name, spec: x.spec, unit: x.unit, qty: q, price: x.price }; });
    const vt = budget.reduce((s, b) => s + b.qty * b.price, 0) || Math.round(pre * 0.38);
    const estCost = { vt, nc: Math.round(pre * 0.14), tp: [5, 1].includes(i) ? Math.round(pre * 0.08) : 0, vc: Math.round(pre * 0.015), ct: Math.round(pre * 0.01), khac: Math.round(pre * 0.02) };
    const cf = status === 'plan' ? 0 : status === 'warranty' ? 1 : .55;
    const costs = cf ? [{ type: 'nc', date: ymd(day(-14)), desc: 'Nhân công thi công đợt 1', amount: Math.round(estCost.nc * cf * .6), by: 'u7', confirmed: true }, { type: 'vc', date: ymd(day(-20)), desc: 'Thuê xe tải chở vật tư', amount: Math.round(estCost.vc * cf), by: 'u7', confirmed: true }, ...(estCost.tp ? [{ type: 'tp', date: ymd(day(-6)), desc: 'Nhà thầu phụ gia công giá đỡ ống', amount: Math.round(estCost.tp * .5), by: 'u7', confirmed: true }] : []), { type: 'khac', date: ymd(day(-1)), desc: 'Chi phí tiếp khách, in ấn hồ sơ', amount: 1850000, by: 'u3', confirmed: false }] : [];
    const at = d => new Date(d).getTime() + 10 * 3600e3;
    const docsL = [{ name: `Hop-dong-${pad3(i + 11)}-2026.pdf`, folder: '01. Hợp đồng và báo giá', size: 2.1e6, mime: 'application/pdf', url: '#', by: N('u1'), at: at(dates.recv), ver: 1 }, { name: 'Bao-gia-PCCC-v2.xlsx', folder: '01. Hợp đồng và báo giá', size: 380e3, mime: 'application/vnd.ms-excel', url: '#', by: N('u7'), at: at(dates.recv) - 5 * 864e5, ver: 2 }, { name: 'GPXD-va-QH-tong-mat-bang.pdf', folder: '02. Hồ sơ pháp lý', size: 5.6e6, mime: 'application/pdf', url: '#', by: N('u6'), at: at(dates.recv), ver: 1 }, { name: 'Kien-truc-mat-bang.dwg', folder: '03. Hồ sơ kiến trúc', size: 12.4e6, mime: 'application/acad', url: '#', by: N('u4'), at: at(st0), ver: 1 }, ...(services.includes('tkpccc') ? [{ name: 'Thuyet-minh-thiet-ke-PCCC.docx', folder: '04. Hồ sơ thiết kế PCCC', size: 1.3e6, mime: 'application/msword', url: '#', by: N('u4'), at: at(st0) + 6 * 864e5, ver: 3 }, { name: 'Van-ban-tham-duyet-PCCC.pdf', folder: '05. Hồ sơ thẩm duyệt, thẩm định', size: 0.9e6, mime: 'application/pdf', url: '#', by: N('u6'), at: at(st0) + 12 * 864e5, ver: 1 }] : [])];
    const maint = status === 'warranty' || services.includes('bt') ? [0, 3, 6, 9].map(m => { const d = new Date(dates.wStart || dates.start); d.setMonth(d.getMonth() + m); return { date: ymd(d), note: `Bảo trì định kỳ quý ${m / 3 + 1}`, by: 'u5', done: ymd(d) < today, ...(ymd(d) < today ? { report: 'Bien-ban-bao-tri.pdf' } : {}) }; }) : [];
    const repairs = i === 2 ? [{ date: ymd(day(-9)), desc: 'Đầu báo khói phòng học 2.3 báo lỗi', by: 'u5', status: 'done', cost: 0 }, { date: ymd(day(-1)), desc: 'Rò rỉ nước tại van xả cuối tuyến tầng 3', by: 'u5', status: 'open', cost: 850000 }] : i === 7 ? [{ date: ymd(day(-4)), desc: 'Máy bơm bù áp chạy liên tục', by: 'u5', status: 'open', cost: 4200000 }] : [];
    const team = { pm, lead, design, docs, super: sup, build, co };
    D['projects/p' + i] = { code: 'ACT-2026-' + pad3(i + 1), name: PROJ[i], client, owner: owner || client, contact, phone: '09' + String(10000000 + i * 7654321).slice(0, 8), email: '', address: (kcn ? kcn + ', ' : '') + (area === 'Biên Hòa' ? 'TP Biên Hòa' : area) + ', Đồng Nai', kcn, area, services, status, team, memberUids: [...new Set(Object.values(team).flat().filter(Boolean))], dates, contracts, budget, estCost, costs, docs: docsL, maint, repairs, method: 'weight', driveUrl: 'https://drive.google.com/', createdAt: at(dates.recv), createdBy: 'u1' };
  });

  /* ---------- GĐ 2.1: TÁCH DỮ LIỆU TÀI CHÍNH ra collection riêng (giống thiết kế thật) ---------- */
  ['p0', 'p3', 'p9'].forEach(id => { const p = D['projects/' + id]; p.team.pm = 'u8'; p.memberUids = [...new Set([...p.memberUids, 'u8'])]; });
  const K = Object.keys(D);
  // 1) giá vật tư: tồn đầu (số lượng hiện tại × giá) → item_costs theo bình quân gia quyền
  const ENT = (pid, eid, e) => { D['project_costs/' + pid + '/entries/' + eid] = { at: Date.now(), by: 'u9', confirmed: true, kind: 'actual', ...e }; };
  K.filter(k => k.startsWith('items/')).forEach(k => { const id = k.split('/')[1], it0 = D[k], q = +it0.qty || 0, p = +it0.price || 0;
    D['item_costs/' + id] = { qty: q, value: Math.round(q * p), avg: p, last: p, method: 'avg', updatedAt: it0.createdAt || 0, by: 'u9', seeded: true }; delete it0.price; });
  // 2) phiếu kho mẫu: sổ giá theo dòng (đơn giá xuất = bình quân tại thời điểm lập); dữ liệu mẫu không truy hồi tồn đầu từng phiếu
  K.filter(k => k.startsWith('stock_moves/')).forEach(k => { const id = k.split('/')[1], m = D[k];
    const lines = (m.items || []).map(x => { const ic = D['item_costs/' + x.itemId] || {}, q = +x.qty || 0, p = m.type === 'in' ? (+x.price || ic.avg || 0) : (ic.avg || 0), v = Math.round(q * p);
      return m.type === 'out' ? { itemId: x.itemId, qOut: q, pOut: p, vOut: v, qIn: 0, pIn: 0, vIn: 0 } : { itemId: x.itemId, qIn: q, pIn: p, vIn: v, qOut: 0, pOut: 0, vOut: 0 }; });
    const total = lines.reduce((s2, L) => s2 + L.vIn + L.vOut, 0);
    D['stock_move_costs/' + id] = { method: 'avg', lines, total, at: m.createdAt || 0, by: 'u9', seeded: true };
    m.items.forEach(x => delete x.price); delete m.total;
    if (m.projectId && m.type === 'out') ENT(m.projectId, 'px_' + id, { cat: 'vt', amount: total, src: 'px', ref: id, refCode: m.code, date: m.date, desc: 'Xuất kho: ' + m.items.slice(0, 3).map(x => x.name).join(', ') });
  });
  // phiếu hoàn trả mẫu: liên kết phiếu xuất gốc, đơn giá = đơn giá xuất gốc
  { const ret = D['stock_moves/mvret'], og = Object.entries(D).find(([k, v]) => k.startsWith('stock_moves/') && v.type === 'out' && v.projectId === 'p0');
    if (ret && og) { const oid = og[0].split('/')[1], oc = D['stock_move_costs/' + oid]; ret.retOf = oid; ret.items = og[1].items.slice(0, 1).map(x => ({ ...x, qty: Math.max(1, Math.floor(x.qty / 4)) }));
      ret.itemIds = ret.items.map(x => x.itemId); const ol = oc.lines.find(L => L.itemId === ret.items[0].itemId), v = Math.round(ret.items[0].qty * ol.pOut);
      D['stock_move_costs/mvret'] = { method: 'avg', retOf: oid, lines: [{ itemId: ol.itemId, qIn: ret.items[0].qty, pIn: ol.pOut, vIn: v, qOut: 0, pOut: 0, vOut: 0 }], total: v, at: ret.createdAt, by: 'u9', seeded: true };
      oc.returned = { [ol.itemId]: ret.items[0].qty };
      ENT('p0', 'pn_mvret', { cat: 'vt', amount: -v, src: 'pn', ref: 'mvret', refOf: oid, refCode: ret.code, date: ret.date, desc: 'Hoàn trả kho: ' + ret.items[0].name }); } }
  // 3) công trình: hợp đồng → project_fin, dự toán → project_budget (+ lịch sử điều chỉnh), chi phí → project_costs
  const allTasks = Object.entries(D).filter(([k, v]) => k.startsWith('tasks/') && !v.kind).map(([k, v]) => ({ ...v, id: k.split('/')[1] }));
  Object.keys(D).filter(k => /^projects\/p\d+$/.test(k)).forEach(k => { const pid = k.split('/')[1], p = D[k], i = +pid.slice(1), pre = (p.contracts[0] || {}).preTax || 0, E = p.estCost || {};
    D['project_fin/' + pid] = { contracts: p.contracts, updatedAt: p.createdAt };
    p.matPlan = (p.budget || []).map(({ price, ...r }) => r);
    const base = { vt: E.vt || 0, nc: E.nc || 0, tk: (p.services || []).includes('tkpccc') ? Math.round(pre * .05) : 0, tp: E.tp || 0, vc: E.vc || 0, mm: Math.round(pre * .012), ql: Math.round(pre * .025), ct: E.ct || 0, dp: Math.round(pre * .03), khac: E.khac || 0 };
    const lines = {}; BCAT.forEach(([id, name], o) => lines[id] = { name, cat: id, order: o });
    if (i === 5) { lines.c_kd = { name: 'Chi phí kiểm định thiết bị', cat: 'khac', custom: true, order: 60 }; base.c_kd = 45000000; }
    const locked = p.status !== 'plan' ? { at: new Date(p.dates.start).getTime(), by: 'u2' } : null;
    D['project_budget/' + pid] = { lines, base, thresholds: [80, 90, 100], ...(locked ? { locked } : {}), updatedAt: p.createdAt };
    (p.costs || []).forEach((c, j) => ENT(pid, 'm_' + pid + j, { cat: c.type, amount: c.amount, src: 'manual', date: c.date, desc: c.desc, confirmed: c.confirmed !== false, by: c.by }));
    // chi phí để có cảnh báo ngưỡng
    if (i === 1) { ENT(pid, 'm_p1nc2', { cat: 'nc', amount: Math.round(base.nc * .62), src: 'manual', date: ymd(day(-4)), desc: 'Nhân công thi công đợt 2 (tăng ca kho lạnh)', by: 'u7' }); ENT(pid, 'm_p1tk', { cat: 'tk', amount: Math.round(base.tk * 1.08), src: 'manual', date: ymd(day(-30)), desc: 'Thuê đơn vị tư vấn thẩm tra thiết kế', by: 'u7' }); }
    if (i === 5) { ENT(pid, 'm_p5mm', { cat: 'mm', amount: Math.round(base.mm * .84), src: 'manual', date: ymd(day(-8)), desc: 'Thuê xe nâng, giàn giáo', by: 'u7' }); }
    if (locked && [1, 5, 0].includes(i)) {
      const A = (aid, lineId, amount, reason, by, st, dBy, off) => D['project_budget/' + pid + '/adjustments/' + aid] = { lineId, amount, reason, by, at: day(off).getTime() + 9e6, status: st, ...(st !== 'pending' ? { dBy, dAt: day(off + 1).getTime() + 3e6, dNote: st === 'approved' ? 'Đồng ý theo phụ lục' : 'Chưa đủ căn cứ' } : {}) };
      if (i === 5) { A('a1', 'vt', 210000000, 'Phát sinh thêm tầng hầm 2 theo phụ lục 01', 'u7', 'approved', 'u2', -9); A('a2', 'nc', 60000000, 'Tăng nhân công thi công tầng hầm', 'u8', 'approved', 'u1', -8); A('a3', 'c_kd', 15000000, 'Bổ sung kiểm định bình chịu áp', 'u7', 'pending', null, -1); }
      if (i === 1) { A('a1', 'nc', 25000000, 'Tăng ca để kịp tiến độ chạy thử kho lạnh', 'u8', 'pending', null, -2); A('a2', 'vc', -3000000, 'Gộp chuyến vận chuyển', 'u7', 'approved', 'u2', -12); }
      if (i === 0) { A('a1', 'tp', 40000000, 'Thuê thầu phụ sơn ống', 'u8', 'rejected', 'u1', -6); }
    }
    const extra = [...new Set(allTasks.filter(t => t.projectId === pid).flatMap(t => t.memberUids || []))].filter(u => !p.memberUids.includes(u));
    p.extraUids = extra; p.memberUids = [...p.memberUids, ...extra];
    delete p.contracts; delete p.budget; delete p.estCost; delete p.costs;
    // GĐ 2.3.5.1 – P0: hồ sơ HĐ / thanh toán sang project_findocs (fin.docs.view), không để trong projects.docs (mọi thành viên đọc được)
    { const FINF = ['01. Hợp đồng và báo giá', '10. Hồ sơ thanh toán']; D['project_findocs/' + pid] = { docs: (p.docs || []).filter(d => FINF.includes(d.folder)) }; p.docs = (p.docs || []).filter(d => !FINF.includes(d.folder)); }
  });
  // 4) đơn từ đã duyệt → cam kết / thực nhận / thanh toán / tạm ứng (liên kết bằng ID, không nhập tay số đơn)
  { const f6 = D['tasks/f6']; if (f6 && !f6.form.data.projectId) { f6.form.data.projectId = 'p1'; f6.form.data.projectCode = 'ACT-2026-002'; f6.form.data.congtrinh = PROJ[1]; } }
  const FORMS_ = Object.entries(D).filter(([k, v]) => k.startsWith('tasks/') && v.kind === 'form').map(([k, v]) => [k.split('/')[1], v]);
  const okF = t => t.steps.every(x => x.status === 'done') && !t.rejected && !t.cancelled;
  const muaOk = FORMS_.filter(([, t]) => t.formType === 'mua' && okF(t) && t.form.data.projectId);
  FORMS_.forEach(([fid, t], j) => { const d = t.form.data; if (t.formType === 'mua') d.nhanhang = 'Nhập kho'; });
  // 1 đơn mua giao thẳng cho p1: cam kết + 2 lần thực nhận (lần 2 giao thiếu, đổi giá)
  if (muaOk.length) { const [fid, t] = muaOk.find(([, x]) => x.form.data.projectId === 'p1') || muaOk[0], d = t.form.data, pid = d.projectId; d.nhanhang = 'Giao thẳng công trình';
    d.alloc = [{ projectId: pid, cat: 'vt', amount: Math.round(t.form.total), cum: Math.round(t.form.total) }];
    ENT(pid, `c_${fid}_0`, { kind: 'commit', cat: 'vt', amount: Math.round(t.form.total), src: 'po', ref: fid, refCode: t.code, date: ymd(new Date(t.completedAt || t.createdAt)), desc: 'Cam kết mua giao thẳng', by: 'u2' });
    const it = d.items || [], L1 = it.map((r, i) => ({ i, name: r.ten, qty: Math.round((+r.sl || 0) * 0.6), price: +r.gia || 0 })), L2 = it.slice(0, 1).map(r => ({ i: 0, name: r.ten, qty: Math.round((+r.sl || 0) * 0.3), price: Math.round((+r.gia || 0) * 1.05) }));
    [['rc1', L1, -6, 'Biên bản giao nhận số 01'], ['rc2', L2, -2, 'Giao bổ sung, giá tăng 5% theo phụ lục']].forEach(([rid_, L, off, note]) => { const tot = Math.round(L.reduce((a2, l) => a2 + l.qty * l.price, 0));
      D['receipts/' + rid_] = { poId: fid, poCode: t.code, projectId: pid, mode: 'site', status: 'xong', plan: L.map(l => ({ i: l.i, qty: l.qty, price: l.price })), nLines: L.length, total: tot, note, at: day(off).getTime(), by: 'u7', date: ymd(day(off)) };
      L.forEach(l => { D['receipts/' + rid_ + '/lines/' + l.i] = { qty: l.qty, price: l.price, at: day(off).getTime() };
        ENT(pid, 'rcv_' + rid_ + '_' + l.i, { cat: 'vt', amount: l.qty * l.price, src: 'rcv', ref: rid_, refOf: fid, refCode: t.code, line: l.i, date: ymd(day(off)), desc: 'Thực nhận: ' + l.name + ' ' + l.qty, by: 'u7' }); }); });
    window.__demoPO = fid; }
  FORMS_.forEach(([fid, t], j) => { const d = t.form.data; if (!okF(t)) return; const at = t.completedAt || t.createdAt;
    if (t.formType === 'tamung') D['fin_tx/adv_' + fid] = { type: 'advance', amount: +d.sotien || 0, person: t.assigneeUid, projectId: d.projectId || null, ref: fid, refCode: t.code, at, by: 'u7' };
    if (t.formType === 'thanhtoan') { d.loaichi = ['Chi phí vận chuyển', 'Chi phí công tác', 'Chi phí khác', 'Chi phí nhân công'][j % 4];
      const po = (j % 5 === 0 || !window.__payPo) && muaOk.length ? muaOk[j % muaOk.length][0] : ''; if (po) window.__payPo = fid;
      if (po) d.refpo = po;
      D['fin_tx/pay_' + fid] = { type: 'payment', amount: t.form.total || 0, refPo: po || null, projectId: d.projectId || null, ref: fid, refCode: t.code, at, by: 'u7' };
      if (+d.datamung) D['fin_tx/set_' + fid] = { type: 'settle', amount: +d.datamung, person: t.assigneeUid, projectId: d.projectId || null, ref: fid, refCode: t.code, at, by: 'u7' };
      const CATM = { 'Chi phí vận chuyển': 'vc', 'Chi phí công tác': 'ct', 'Chi phí khác': 'khac', 'Chi phí nhân công': 'nc' };
      if (!po && d.projectId) d.alloc = [{ projectId: d.projectId, cat: CATM[d.loaichi], amount: Math.round(t.form.total || 0), cum: Math.round(t.form.total || 0) }];
      if (!po && d.projectId && j % 6 !== 1) ENT(d.projectId, `tt_${fid}_0`, { cat: { 'Chi phí vận chuyển': 'vc', 'Chi phí công tác': 'ct', 'Chi phí khác': 'khac', 'Chi phí nhân công': 'nc' }[d.loaichi], amount: t.form.total || 0, src: 'tt', ref: fid, refCode: t.code, date: ymd(new Date(at)), desc: d.noidung || 'Đề nghị thanh toán', by: 'u7' }); } });
  // GĐ 2.3 – chứng từ mẫu bổ sung: 1 đơn mua NHẬP KHO đã duyệt; 1 đề nghị thanh toán đã duyệt nhưng THIẾU bút toán (D-03);
  //           1 đề nghị thanh toán cũ tham chiếu gõ tay (FW-5)
  if (D['tasks/f6'] && D['tasks/f8']) { const cl = o => JSON.parse(JSON.stringify(o));
    const k1 = cl(D['tasks/f6']); k1.code = 'DT261201-KHO1'; k1.form.data.nhanhang = 'Nhập kho'; delete k1.form.data.projectId; delete k1.form.data.alloc; k1.memberUids = [...new Set([...(k1.memberUids || []), 'u9'])]; D['tasks/fk1'] = k1; FORMS_.push(['fk1', k1]);
    const t1 = cl(D['tasks/f8']); t1.code = 'DT261210-TT01'; t1.form.data.refpo = ''; t1.form.data.projectId = 'p1'; t1.form.data.loaichi = 'Chi phí nhân công'; t1.form.total = 3200000; t1.form.data.noidung = 'Thanh toán nhân công lắp đặt tủ bơm';
      t1.form.data.alloc = [{ projectId: 'p1', cat: 'nc', amount: 2000000, cum: 2000000 }, { projectId: 'p0', cat: 'nc', amount: 1200000, cum: 3200000 }]; D['tasks/ft1'] = t1; FORMS_.push(['ft1', t1]);
    const t2 = cl(D['tasks/f8']); t2.code = 'DT260915-TT02'; t2.form.data.refpo = 'Đơn mua số 0815 (ghi tay)'; D['tasks/ft2'] = t2; FORMS_.push(['ft2', t2]); window.__legacyPay = 'ft2';
    D['fin_tx/pay_ft2'] = { type: 'payment', amount: t2.form.total || 0, refPo: t2.form.data.refpo, projectId: t2.form.data.projectId || null, ref: 'ft2', refCode: t2.code, at: t2.completedAt, by: 'u7' }; }
  // GĐ 2.3: sổ theo dõi nhận hàng (po_track) cho mọi đơn mua đã duyệt; đơn công tác có cờ hasCost; 1 đề nghị nhận vượt chờ BGĐ
  FORMS_.forEach(([fid, t]) => { const d = t.form.data;
    if (t.formType === 'congtac') t.hasCost = (+t.form.total || 0) > 0;
    if (t.formType === 'mua' && okF(t)) { const it = d.items || [], rcv = it.map(() => 0);
      Object.entries(D).forEach(([k, v]) => { const m = k.match(/^receipts\/([^/]+)\/lines\/(\d+)$/); if (m && (D['receipts/' + m[1]] || {}).poId === fid) rcv[+m[2]] += v.qty; });
      it.forEach((r, i) => { if (rcv[i]) D['po_track/' + fid + '/lines/' + i] = { ord: +r.sl || 0, rcv: rcv[i], extra: 0, last: 'init', at: t.completedAt || Date.now() }; });
      if (d.nhanhang !== 'Giao thẳng công trình' && !window.__khoPO) window.__khoPO = fid; } });
  if (window.__khoPO) D['po_over/ov1'] = { poId: window.__khoPO, poCode: D['tasks/' + window.__khoPO].code, line: 0, qty: 5, reason: 'Bù hao hụt khi cắt ống tại công trình', status: 'pending', by: 'u9', byName: N('u9'), at: Date.now() - 3600e3 };
  // 5) kế hoạch gốc, phụ thuộc, mốc
  allTasks.forEach((t0, j) => { const t = D['tasks/' + t0.id]; const slip = j % 7 === 0 ? 4 : j % 11 === 0 ? 6 : 0; const bs = new Date(t.start); const bd = new Date(t.due); bd.setDate(bd.getDate() - slip); t.baseline = { start: t.start, due: ymd(bd), at: t.createdAt }; });
  ['p1', 'p5', 'p0'].forEach(pid => { const L = allTasks.filter(t => t.projectId === pid).sort((a, b) => a.start.localeCompare(b.start));
    L.forEach((t, j) => { if (!j) return; const pr = L[j - 1]; const ty = t.start > pr.due ? 'FS' : t.start >= pr.start ? 'SS' : null; if (ty) D['tasks/' + t.id].deps = [{ id: pr.id, type: ty, lag: 0 }]; });
    if (pid === 'p1' && L.length > 2) D['tasks/' + L[L.length - 1].id].deps = [{ id: L[L.length - 2].id, type: 'FS', lag: 1 }];
    if (L.length) D['tasks/' + L[L.length - 1].id].milestone = true; });
  // 6) dữ liệu cũ chưa có projectId (để kiểm thử chuyển đổi)
  allTasks.filter(t => t.projectId === 'p8').slice(0, 2).forEach(t => { const x = D['tasks/' + t.id]; delete x.projectId; x.project = 'Kho Tân Cảng – Long Bình'; });
  { const x = allTasks.find(t => !t.projectId); if (x) D['tasks/' + x.id].project = 'Văn phòng Long Thành (cũ)'; }
  { const f = Object.entries(D).find(([k, v]) => k.startsWith('tasks/') && v.kind === 'form' && v.form.data.projectId === 'p6'); if (f) delete f[1].form.data.projectId; }
  D['meta/holidays'] = { skip: true, days: [['2026-01-01', 'Tết Dương lịch'], ['2026-02-16', 'Tết Nguyên đán (30 Tết)'], ['2026-02-17', 'Tết Nguyên đán (mùng 1)'], ['2026-02-18', 'Tết Nguyên đán (mùng 2)'], ['2026-02-19', 'Tết Nguyên đán (mùng 3)'], ['2026-02-20', 'Tết Nguyên đán (mùng 4)'], ['2026-04-26', 'Giỗ Tổ Hùng Vương'], ['2026-04-30', 'Ngày Giải phóng miền Nam'], ['2026-05-01', 'Quốc tế Lao động'], ['2026-09-01', 'Nghỉ lễ Quốc khánh'], ['2026-09-02', 'Quốc khánh'], ['2027-01-01', 'Tết Dương lịch'], ['2027-02-05', 'Tết Nguyên đán (30 Tết)'], ['2027-02-06', 'Tết Nguyên đán (mùng 1)'], ['2027-02-07', 'Tết Nguyên đán (mùng 2)'], ['2027-02-08', 'Tết Nguyên đán (mùng 3)'], ['2027-02-09', 'Tết Nguyên đán (mùng 4)'], ['2027-04-16', 'Giỗ Tổ Hùng Vương'], ['2027-04-30', 'Ngày Giải phóng miền Nam'], ['2027-05-01', 'Quốc tế Lao động']].map(([d, n]) => ({ d, n })) };


  /* GĐ 2.3.1 – trường tìm kiếm / đếm: titleN (tên không dấu), completedAt = null cho việc chưa xong (như script chuyển đổi) */
  { const nrm = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
    Object.entries(D).forEach(([k, v]) => { if (/^tasks\/[^/]+$/.test(k)) { v.titleN = nrm(v.title + ' ' + (((v.form || {}).data || {}).noidung || '')); if (v.completedAt === undefined) v.completedAt = null; } }); }
  /* GĐ 2.3 – dựng lại sổ kho mẫu cho LIÊN TỤC (tồn đầu phiếu sau = tồn cuối phiếu trước, theo đúng thuật toán bình quân của saveMove);
     thêm 1 phiếu "Tồn đầu kỳ (chuyển đổi)" để không phiếu nào làm tồn âm; tồn danh mục / sổ giá / bút toán px_, pn_ khớp sổ kho */
  { const r0 = v => Math.round(v), q3 = v => Math.round(v * 1000) / 1000;
    const MV = Object.entries(D).filter(([k]) => /^stock_moves\/[^/]+$/.test(k)).map(([k, v]) => ({ id: k.split('/')[1], v })).sort((a, b) => (a.v.createdAt || 0) - (b.v.createdAt || 0));
    const IT = Object.entries(D).filter(([k]) => /^items\/[^/]+$/.test(k)).map(([k, v]) => ({ id: k.split('/')[1], v }));
    const sg = m => m.type === 'out' ? -1 : m.type === 'in' ? 1 : 0, run = {}, minp = {};
    MV.forEach(({ v: m }) => (m.items || []).forEach(x => { run[x.itemId] = (run[x.itemId] || 0) + sg(m) * x.qty; minp[x.itemId] = Math.min(minp[x.itemId] || 0, run[x.itemId]); }));
    const price0 = id => { const c = D['item_costs/' + id] || {}; return +c.avg || +c.price || 50000; };
    const open = IT.map(({ id, v }) => [id, Math.max(0, (+v.qty || 0) - (run[id] || 0), -(minp[id] || 0))]).filter(([, q]) => q > 0);
    const t0 = (MV[0] ? MV[0].v.createdAt : Date.now()) - 86400e3;
    D['stock_moves/mopen'] = { type: 'in', code: 'PN-TONDAU', date: new Date(t0).toISOString().slice(0, 10), createdAt: t0, byUid: 'u9', by: N('u9'), ncc: 'Tồn đầu kỳ (chuyển đổi)', note: 'Tồn đầu kỳ khi chuyển sang tính giá bình quân', items: open.map(([id, q]) => ({ itemId: id, name: D['items/' + id].name, unit: D['items/' + id].unit, qty: q })), itemIds: open.map(([id]) => id) };
    MV.unshift({ id: 'mopen', v: D['stock_moves/mopen'] });
    const st = {}, led = {};
    MV.forEach(({ id, v: m }) => { const old = D['stock_move_costs/' + id] || {}, oldL = old.lines || old.items || [], lines = [];
      (m.items || []).forEach(x => { const s0 = st[x.itemId] || (st[x.itemId] = { q: 0, v: 0, last: price0(x.itemId) }), avg = s0.q > 0 ? s0.v / s0.q : s0.last, q = Math.abs(x.qty);
        const L = { itemId: x.itemId, qOpen: q3(s0.q), vOpen: r0(s0.v), qIn: 0, vIn: 0, pIn: 0, qOut: 0, pOut: 0, vOut: 0, round: 0 };
        if (sg(m) >= 0) { let p = m.ret && m.retOf && led[m.retOf] ? (led[m.retOf].find(y => y.itemId === x.itemId) || {}).pOut || avg : +((oldL.find(y => y.itemId === x.itemId) || {}).pIn || (oldL.find(y => y.itemId === x.itemId) || {}).price) || price0(x.itemId);
          L.qIn = q; L.pIn = p; L.vIn = r0(q * p); s0.q = q3(s0.q + q); s0.v += L.vIn; if (!m.ret) s0.last = p; }
        else { let v = r0(q * avg); if (Math.abs(q - s0.q) < 1e-9) { L.round = r0(s0.v) - v; v = r0(s0.v); } L.qOut = q; L.pOut = avg; L.vOut = v; s0.q = q3(s0.q - q); s0.v -= v; if (s0.q === 0) s0.v = 0; }
        lines.push(L); });
      led[id] = lines; const total = lines.reduce((a, L) => a + L.vIn + L.vOut, 0);
      D['stock_move_costs/' + id] = { ...old, method: 'avg', lines, total, at: m.createdAt, by: m.byUid || 'u9' }; delete D['stock_move_costs/' + id].items;
      if (m.projectId && (m.type === 'out' || m.ret)) { const ek = 'project_costs/' + m.projectId + '/entries/' + (m.type === 'out' ? 'px_' : 'pn_') + id; if (D[ek]) D[ek].amount = (m.type === 'out' ? 1 : -1) * total; } });
    IT.forEach(({ id, v }) => { const s0 = st[id] || { q: +v.qty || 0, v: (+v.qty || 0) * price0(id), last: price0(id) }; v.qty = s0.q; D['item_costs/' + id] = { qty: s0.q, value: r0(s0.v), avg: s0.q > 0 ? s0.v / s0.q : 0, last: s0.last, method: 'avg', updatedAt: Date.now(), by: 'u9' }; });
  }
  /* GĐ 2.3 – dữ liệu lớn để ĐO lượt đọc (bật bằng sessionStorage pv-big=1): 2.000 công việc, 3.000 phiếu kho */
  if ((() => { try { return sessionStorage.getItem('pv-big') === '1'; } catch { return false; } })()) {
    const tk = Object.entries(D).filter(([k, v]) => k.startsWith('tasks/') && v.kind !== 'form'), mv = Object.entries(D).filter(([k]) => /^stock_moves\/[^/]+$/.test(k)), pids = Object.keys(D).filter(k => /^projects\/[^/]+$/.test(k)).map(k => k.split('/')[1]);
    for (let i = 0; i < 2000; i++) { const [, v] = tk[i % tk.length], c = JSON.parse(JSON.stringify(v)); c.title = 'Việc lớn #' + i; c.titleN = 'viec lon #' + i; c.code = 'GV' + (i >= 1800 ? '23' : i >= 1200 ? '24' : '25') + String(i).padStart(5, '0'); c.projectId = pids[i % pids.length]; c.updatedAt = c.createdAt = Date.now() - (i + 10) * 3600e3; c.start = c.due = (i >= 1800 ? '2023' : i >= 1200 ? '2024' : '2025') + '-06-15'; c.completedAt = i % 3 ? Date.now() - i * 3600e3 : null; c.memberUids = [...new Set([...(c.memberUids || []), 'u3'])]; D['tasks/big' + i] = c; }
    for (let i = 0; i < 3000 && mv.length; i++) { const [k, v] = mv[i % mv.length], c = JSON.parse(JSON.stringify(v)); c.code = 'PX-B' + i; c.createdAt = Date.now() - (i + 100) * 3600e3; delete c.poId; D['stock_moves/bigm' + i] = c; const lc = D['stock_move_costs/' + k.split('/')[1]]; if (lc) D['stock_move_costs/bigm' + i] = JSON.parse(JSON.stringify(lc)); }
  }
  /* GĐ 2.3.4.2 – QUY MÔ MÔ PHỎNG A–E (sessionStorage pv-scale = A | B | C | D | E; mid = B, max = E giữ tương thích). Chỉ trong bộ nhớ trình duyệt.
     Số lượng ĐÚNG theo bảng yêu cầu (không nội suy), đếm RIÊNG việc và chứng từ; phòng chat được tạo TRƯỚC tin nhắn (QA 2.3.4.1: max chỉ có 22 tin vì chưa có phòng);
     thiếu mẫu (việc / chứng từ / phiếu kho) → báo lỗi, không âm thầm tạo thiếu. Phiếu kho + bút toán chi phí: E = 10.000 / 10.000 theo yêu cầu, A–D = ½ số việc (GIẢ ĐỊNH, ghi rõ). */
  { const sc0 = (() => { try { return sessionStorage.getItem('pv-scale') || ''; } catch { return ''; } })(), sc = { mid: 'B', max: 'E' }[sc0] || sc0;
    const QM = { A: { tasks: 300, projects: 15, items: 200, forms: 100, messages: 750, stock: 150, costs: 150 }, B: { tasks: 2500, projects: 60, items: 600, forms: 600, messages: 6250, stock: 1250, costs: 1250 },
      C: { tasks: 5000, projects: 125, items: 1000, forms: 1250, messages: 12500, stock: 2500, costs: 2500 }, D: { tasks: 10000, projects: 250, items: 1500, forms: 2500, messages: 25000, stock: 5000, costs: 5000 },
      E: { tasks: 20000, projects: 500, items: 2000, forms: 5000, messages: 50000, stock: 10000, costs: 10000 } }, Q = QM[sc];
    if (Q) { const goc = {}; for (const k of Object.keys(D)) { const c = k.split('/').length === 2 ? k.split('/')[0] : k.split('/')[0] + '/*/' + k.split('/')[2]; goc[c] = (goc[c] || 0) + 1; }
      const uids = Object.keys(D).filter(k => /^users\/[^/]+$/.test(k)).map(k => k.split('/')[1]), now = Date.now();
      const tkE = Object.entries(D).find(([k, v]) => /^tasks\/[^/]+$/.test(k) && v.kind !== 'form'), fm = Object.entries(D).find(([k, v]) => /^tasks\/[^/]+$/.test(k) && v.kind === 'form' && v.formType === 'mua'), mv0 = Object.entries(D).find(([k]) => /^stock_moves\/[^/]+$/.test(k));
      if (!tkE || !fm || !mv0 || uids.length < 3) throw Error('pv-scale ' + sc + ': thiếu dữ liệu mẫu (việc / chứng từ mua / phiếu kho / ≥ 3 tài khoản) – không tạo quy mô thiếu');
      const tk = tkE[1];
      for (let i = 0; i < Q.projects; i++) D['projects/sp' + i] = { name: 'Công trình mô phỏng ' + i, code: 'CT' + String(i).padStart(4, '0'), team: { pm: uids[i % uids.length], lead: uids[(i + 1) % uids.length] }, memberUids: [uids[i % uids.length], uids[(i + 1) % uids.length], uids[(i + 2) % uids.length]], status: ['active', 'active', 'active', 'plan', 'paused', 'done', 'warranty'][i % 7], createdAt: now - i * 864e5 };
      D['projects/sp_cu'] = { name: 'Công trình dữ liệu cũ (mã trạng thái lạ)', code: 'CT-CU', team: { pm: uids[0] }, memberUids: [uids[0], uids[1]], status: 'dang-thi-cong', createdAt: now };   // phải hiển thị an toàn + cảnh báo, không lỗi JS
      for (let i = 0; i < Q.tasks; i++) { const c = JSON.parse(JSON.stringify(tk)); c.title = 'Việc mô phỏng #' + i; c.titleN = 'viec mo phong #' + i; c.code = 'GV' + String(26 - (i % 3)) + String(i).padStart(6, '0'); c.projectId = 'sp' + (i % Q.projects);
        c.memberUids = [uids[i % uids.length], uids[(i * 7) % uids.length]]; c.assigneeUid = uids[i % uids.length]; c.updatedAt = c.createdAt = now - i * 600e3; c.completedAt = i % 4 ? now - i * 500e3 : null; D['tasks/sv' + i] = c; }
      for (let i = 0; i < Q.forms; i++) { const c = JSON.parse(JSON.stringify(fm[1])); c.code = 'DT' + String(i).padStart(6, '0'); c.updatedAt = c.createdAt = now - i * 900e3; c.memberUids = [uids[i % uids.length], 'u1']; c.projectId = 'sp' + (i % Q.projects); D['tasks/sf' + i] = c; }
      for (let i = 0; i < Q.items; i++) D['items/si' + i] = { name: 'Vật tư mô phỏng ' + i, code: 'VT' + String(i).padStart(5, '0'), unit: 'cái', qty: 10 + (i % 50), spec: 'DN' + (15 + i % 10 * 5) };
      for (let i = 0; i < Q.stock; i++) { const c = JSON.parse(JSON.stringify(mv0[1])); c.code = 'PK' + String(i).padStart(6, '0'); c.createdAt = now - i * 1200e3; c.projectId = 'sp' + (i % Q.projects); D['stock_moves/sm' + i] = c; }
      for (let i = 0; i < Q.costs; i++) D['project_costs/sp' + (i % Q.projects) + '/entries/px_sm' + i] = { kind: 'actual', cat: 'vt', amount: 100000 + i, by: 'u9', confirmed: true, at: now - i * 1200e3 };
      // PHÒNG CHAT TRƯỚC, TIN NHẮN SAU: 1 phòng chung + 1 phòng / 10 công trình mô phỏng (tối đa 50)
      const rooms = ['sc_all', ...Array.from({ length: Math.min(50, Math.ceil(Q.projects / 10)) }, (_, i) => 'sc_p' + i)];
      rooms.forEach((r, i) => { D['chats/' + r] = { type: 'group', name: i ? 'Phòng công trình mô phỏng ' + i : 'Toàn công ty (mô phỏng)', members: uids.slice(), memberUids: uids.slice(), createdBy: uids[0], createdAt: now - 30 * 864e5, lastAt: now }; });
      for (let i = 0; i < Q.messages; i++) D['chats/' + rooms[i % rooms.length] + '/messages/sm' + i] = { t: now - i * 60e3, by: uids[i % uids.length], uid: uids[i % uids.length], text: 'Tin nhắn mô phỏng ' + i };
      // KIỂM ĐẾM THEO TỪNG COLLECTION (thêm vào) – sai lệch → lỗi
      const dem = re => Object.keys(D).filter(k => re.test(k)).length, thuc = { tasks: dem(/^tasks\/sv\d+$/), forms: dem(/^tasks\/sf\d+$/), projects: dem(/^projects\/sp\d+$/), items: dem(/^items\/si\d+$/),
        messages: dem(/^chats\/sc_[a-z0-9]+\/messages\/sm\d+$/), stock: dem(/^stock_moves\/sm\d+$/), costs: dem(/^project_costs\/sp\d+\/entries\/px_sm\d+$/) };
      const sai = Object.keys(Q).filter(k => thuc[k] !== Q[k]); if (sai.length) throw Error('pv-scale ' + sc + ': số lượng sai ' + sai.map(k => `${k} ${thuc[k]}/${Q[k]}`).join(', '));
      window.__pvScale = { muc: sc, yeuCau: Q, themVao: thuc, nen: goc, phongChat: rooms.length, docs: Object.keys(D).length, giaDinh: sc === 'E' ? [] : ['stock / costs = ½ số việc (không có trong bảng yêu cầu)'] };
    } else if (sc0) throw Error('pv-scale không hợp lệ: ' + sc0 + ' (A|B|C|D|E)');
  }
  /* GĐ 2.3.2 – mô phỏng "tải lại trang" giữ dữ liệu: kiểm thử ghi tạm toàn bộ dữ liệu giả vào sessionStorage('pv-db') rồi tải lại */
  // GĐ 2.3.4 – ảnh chụp danh mục vật tư (giả lập kết quả của script quản trị lam-moi-danh-muc.mjs): chỉ trường hiển thị, KHÔNG giá
  try { if (sessionStorage.getItem('pv-catalog') !== 'off') { const F = ['code', 'name', 'spec', 'unit', 'group', 'qty', 'min', 'updatedAt'], ids = Object.keys(D).filter(k => /^items\/[^/]+$/.test(k)).map(k => k.split('/')[1]).sort(), at = Date.now();
    const parts = []; for (let i = 0; i < ids.length; i += 800) parts.push(Object.fromEntries(ids.slice(i, i + 800).map(id => [id, Object.fromEntries(F.filter(k => D['items/' + id][k] !== undefined).map(k => [k, D['items/' + id][k]]))])));
    parts.forEach((x, i) => { D['catalog/vattu-' + (i + 1)] = { items: x, at }; }); D['catalog/vattu'] = { at, parts: parts.length, n: ids.length, ver: 1, by: 'script' };
    ids.forEach(id => { const it = D['items/' + id]; if (!(it.updatedAt < at - 11 * 60e3)) it.updatedAt = at - 12 * 60e3; }); } } catch {}
  try { const keep = sessionStorage.getItem('pv-db'); if (keep) { const K = JSON.parse(keep); Object.keys(D).forEach(k => delete D[k]); Object.assign(D, K); sessionStorage.removeItem('pv-db'); window.__pvRestored = true; } } catch {}
  /* ---------- Mô phỏng Firestore Rules (cùng logic với FIRESTORE-RULES-DRAFT) – chặn ĐỌC/GHI ngay tại "backend" giả lập ---------- */
  const P = window.PERM;
  try { window.__rulesMode = sessionStorage.getItem('pv-mode') || 'main'; } catch { window.__rulesMode = 'main'; }
  window.__rules = (op, path, ctx, uid) => {
    const u = D['users/' + uid]; if (!u || u.active !== true) return false;                 // khóa tài khoản → từ chối mọi thứ
    const seg = path.split('/'), c = seg[0], pid = seg[1], rd = op === 'get' || op === 'list', nd0 = ctx.data || {}, old = ctx.old;
    // GĐ 2.3.4.1 – mô phỏng stamped(): mọi tạo / sửa (trừ chế độ Q1-R và chỉ dấu đã đọc reads/*) phải kèm _u = giờ máy chủ; _u không tính vào "trường được đổi"
    if (!rd && op !== 'delete' && window.__rulesMode !== 'q1r' && c !== 'reads' && nd0._u !== '__SERVER_TS__') return false;
    const nd = Object.fromEntries(Object.entries(nd0).filter(([k]) => k !== '_u'));
    const prj = id => D['projects/' + id];
    const capv = k => P.capValue(u, k), capA = k => { const v = capv(k); return v === true || v === 'all'; };
    const capP = (k, id) => !!prj(id) && P.capCheck(u, k, prj(id), uid);
    const capR = (k, doc_) => !!doc_ && P.capCheck(u, k, doc_, uid);
    const touchesFin = d => P.isRestrictedProfile((d || {}).profile || 'tc') || Object.keys((d || {}).grants || {}).some(k => P.RESTRICTED_CAPS.includes(k));
    const fDone = f => !!f && !!f.completedAt && !f.rejected && !f.cancelled;
    const approvingNow = fid => !(D['tasks/' + fid] || {}).completedAt && fDone(after('tasks/' + fid)) && ((after('tasks/' + fid) || {}).memberUids || []).includes(uid);
    const keysCh = () => Object.keys(nd).filter(k => k !== '_u' && JSON.stringify(nd[k]) !== JSON.stringify((old || {})[k]));
    const form = id => D['tasks/' + id] || {}, srcId = e => e.split('_')[1];
    const pending = window.__pendingWrites || {};                                             // ghi cùng giao dịch (mô phỏng existsAfter)
    const after = p2 => p2 in pending ? pending[p2] : D[p2];
    // GĐ 2.3.4 – nhật ký xóa: mọi lệnh xóa ở các collection cho phép xóa phải kèm _xoa/<đường dẫn> cùng lô (mô phỏng tomb() của Rules)
    const tomb = () => { const t = pending['_xoa/' + path.replace(/\//g, '~')]; return !!t && t.by === uid && t.deletedAt === '__SERVER_TS__' && t.path === path; };
    if (op === 'delete' && ['tasks', 'templates', 'chats', 'project_fin', 'project_findocs', 'item_costs', 'meta'].includes(c) && !tomb()) return false;
    if (c === '_xoa') { if (rd || op === 'delete') return false; const tp = nd.path;
      return !!u && u.active !== false && nd.by === uid && nd.deletedAt === '__SERVER_TS__' && typeof tp === 'string' && pid === tp.replace(/\//g, '~') && nd.col === tp.split('/')[0]
        && !!nd.ver && Object.keys(nd).every(k => ['path', 'col', 'by', 'deletedAt', 'ver'].includes(k)) && !!D[tp] && pending[tp] === null; }
    // GĐ 2.3.3 – mô phỏng chế độ Rules: 'maint' chỉ đọc; 'chotso' chỉ đọc + lập / ký số dư (sessionStorage pv-mode)
    if (!rd && (window.__rulesMode === 'maint' || (window.__rulesMode === 'chotso' && c !== 'opening_balance'))) return false;
    switch (c) {
      case 'users': { if (rd) return true; if (op === 'delete') return false;
        const permK = ['profile', 'grants', 'active', 'role', 'permAuditId'], ch = old ? keysCh() : Object.keys(nd), auditOk = () => { const a2 = after('perm_audit/' + nd.permAuditId); return !!a2 && a2.target === pid && a2.by === uid; };
        if (!old) return capA('sys.users') && pid !== uid && !!P.PROFILES[nd.profile] && (!touchesFin(nd) || capA('sys.grantFin')) && auditOk();
        if (pid === uid) return ch.every(k => ['name', 'lastSeen', 'unit', 'position'].includes(k));
        if (!ch.some(k => permK.includes(k))) return capA('sys.grantFin') || (capA('sys.users') && !touchesFin(old));
        const merged = { ...old, ...nd };
        return !!P.PROFILES[merged.profile] && (capA('sys.grantFin') || (capA('sys.users') && !touchesFin(old) && !touchesFin(merged))) && auditOk(); }
      case 'perm_audit': if (rd) return capA('sys.audit'); return !old && op !== 'delete' && nd.by === uid && (capA('sys.users') || capA('sys.grantFin'));
      case 'projects': {
        if (op === 'list') { const w = ctx.q.w; return capA('proj.view') || (!!w && w.f === 'memberUids' && w.v === uid && !!capv('proj.view')); }
        if (op === 'get') return capR('proj.view', old);
        if (op === 'delete') return false; if (Object.keys(nd).some(k => ['contracts', 'budget', 'estCost', 'costs'].includes(k))) return false; if (nd.status !== undefined && !['plan', 'active', 'paused', 'done', 'warranty', 'cancel'].includes(nd.status) && (!old || old.status !== nd.status)) return false;   // = prjStatusOk() của Rules thật (GĐ 2.3.4.1)
        if (!old) return capA('proj.create') && (capA('proj.view') || (nd.memberUids || []).includes(uid));
        const ch = keysCh(), teamK = ['team', 'memberUids', 'extraUids'];
        if (capR('proj.team', old) && (capR('proj.edit', old) || !ch.some(k => !teamK.includes(k)))) return true;
        if (capR('proj.edit', old) && !ch.some(k => teamK.includes(k))) return true;
        return capR('task.assign', old) && ch.every(k => ['memberUids', 'extraUids'].includes(k)) && (old.memberUids || []).every(x => (nd.memberUids || old.memberUids).includes(x)); }
      case 'project_fin': return rd ? capP('fin.contract.view', pid) || capP('fin.debt.view', pid) : capP('fin.contract.edit', pid);
      case 'project_findocs': return rd ? capP('fin.docs.view', pid) : capP('fin.docs.edit', pid);
      case 'project_budget':
        if (seg[2] === 'adjustments') { if (rd) return capP('fin.estimate.view', pid); if (op === 'delete') return false;
          if (!old) return capP('fin.estimate.edit', pid) && nd.status === 'pending' && nd.by === uid && typeof nd.amount === 'number';
          return capP('fin.estimate.approve', pid) && old.status === 'pending' && old.by !== uid && Object.keys(nd).every(k => ['status', 'dBy', 'dAt', 'dNote'].includes(k)) && ['approved', 'rejected'].includes(nd.status) && nd.dBy === uid; }
        if (rd) return capP('fin.estimate.view', pid); if (op === 'delete') return false; if (!capP('fin.estimate.edit', pid)) return false;
        if (old && old.locked) return JSON.stringify(nd.base || {}) === JSON.stringify(old.base || {}) && JSON.stringify(nd.locked) === JSON.stringify(old.locked);
        return true;
      case 'project_costs': { if (rd) return capP('fin.actual.view', pid); const eid = seg[3] || '';
        if (op === 'delete') return false;
        if (old) return capP('fin.actual.confirm', pid) && old.confirmed === false && Object.keys(nd).every(k => ['confirmed', 'cBy', 'cAt'].includes(k));
        if (nd.by !== uid || typeof nd.amount !== 'number') return false;
        if (/^(px|pn)_[A-Za-z0-9]+$/.test(eid)) { const mv = after('stock_moves/' + srcId(eid)); return capA('kho.op') && capA('kho.price') && !!mv && mv.projectId === pid; }
        if (/^rcv_[A-Za-z0-9]+_[0-9]+$/.test(eid)) { const [, rid_, i] = eid.split('_'), h = D['receipts/' + rid_] || after('receipts/' + rid_) || {}, lp = 'receipts/' + rid_ + '/lines/' + i, l = after(lp);
          return h.mode === 'site' && h.projectId === pid && h.by === uid && nd.kind === 'actual' && !D[lp] && !!l && nd.amount === l.qty * l.price; }
        if (/^(c|tt)_[A-Za-z0-9]+_[0-9]+$/.test(eid)) { const fid = eid.split('_')[1], n = +eid.split('_')[2], f = after('tasks/' + fid) || {}, al = ((f.form || {}).data || {}).alloc || [], isC = eid.startsWith('c_');
          return fDone(f) && n < al.length && al[n].projectId === pid && nd.amount === al[n].amount && nd.cat === al[n].cat && nd.kind === (isC ? 'commit' : 'actual')
            && (isC ? f.formType === 'mua' && f.form.data.nhanhang === 'Giao thẳng công trình' : f.formType === 'thanhtoan' && !f.form.data.refpo)
            && (approvingNow(fid) || capP('fin.actual.edit', pid)); }
        if (/^cx_[A-Za-z0-9]+$/.test(eid)) return capP('fin.actual.confirm', pid);
        if (/^m_[A-Za-z0-9]+$/.test(eid)) return capP('fin.actual.edit', pid) && (nd.confirmed === false || capP('fin.actual.confirm', pid));
        if (/^r_.+/.test(eid)) { const o = D['project_costs/' + pid + '/entries/' + eid.slice(2)]; return capP('fin.actual.confirm', pid) && !!o && nd.amount === -o.amount; }
        return false; }
      case 'receipts': {   // GĐ 2.3.3: vòng đời phiếu – tiến độ nDone / totDone / lastLine; đóng xong / mot-phan / huy; BGĐ đóng phiếu quá 24 giờ
        const TS = '__SERVER_TS__';
        if (seg[2] === 'lines') { const h = D['receipts/' + pid] || {}, ha = after('receipts/' + pid) || {};
          if (rd) return (h.mode === 'site' && capP('fin.actual.view', h.projectId)) || (h.mode === 'kho' && (capA('kho.op') || capA('kho.price')));
          if (old || op === 'delete') return false; const i = seg[3];
          return h.by === uid && h.status === 'dang-ghi' && typeof nd.qty === 'number' && nd.qty !== 0 && Object.keys(nd).every(k => ['qty', 'price', 'at'].includes(k))
            && (h.mode === 'kho' || (typeof nd.price === 'number' && nd.price >= 0 && !!after('project_costs/' + h.projectId + '/entries/rcv_' + pid + '_' + i)))
            && (after('po_track/' + h.poId + '/lines/' + i) || {}).last === pid + '_' + i && ha.lastLine === +i && ha.nDone === (h.nDone || 0) + 1; }
        if (op === 'list') { const W = ctx.q.ws || []; const g = f => (W.find(x => x.f === f && x.op === '==') || {}).v;
          return (g('mode') === 'site' && capP('fin.actual.view', g('projectId'))) || (g('mode') === 'kho' && (capA('kho.op') || capA('kho.price'))); }
        if (op === 'get') return !!old && ((old.mode === 'site' && capP('fin.actual.view', old.projectId)) || (old.mode === 'kho' && (capA('kho.op') || capA('kho.price'))));
        if (op === 'delete') return false;
        if (!old) { const f = form(nd.poId); return nd.by === uid && nd.status === 'dang-ghi' && fDone(f) && f.formType === 'mua' && nd.nDone === 0 && nd.totDone === 0 && nd.ts === TS
          && Array.isArray(nd.plan) && nd.plan.length > 0 && nd.plan.length <= 500
          && ((nd.mode === 'site' && f.form.data.nhanhang === 'Giao thẳng công trình' && f.form.data.projectId === nd.projectId && (capP('fin.actual.confirm', nd.projectId) || capP('fin.actual.edit', nd.projectId)))
            || (nd.mode === 'kho' && f.form.data.nhanhang !== 'Giao thẳng công trình' && capA('kho.op'))); }
        const ch = keysCh(), only = ks => ch.every(k => ks.includes(k)), nw = { ...old, ...nd };
        const progress = old.by === uid && old.status === 'dang-ghi' && only(['nDone', 'totDone', 'lastLine', 'lastAt']) && Number.isInteger(nd.lastLine) && nd.nDone === (old.nDone || 0) + 1 && nd.nDone <= old.plan.length
          && !D['receipts/' + pid + '/lines/' + nd.lastLine] && !!after('receipts/' + pid + '/lines/' + nd.lastLine)
          && Math.abs(nd.totDone - ((old.totDone || 0) + (old.mode === 'site' ? after('receipts/' + pid + '/lines/' + nd.lastLine).qty * after('receipts/' + pid + '/lines/' + nd.lastLine).price : 0))) < 1e-6;
        const closeOk = old.status === 'dang-ghi' && nd.closedBy === uid && nd.closeTs === TS && (
          (nw.status === 'xong' && old.nDone === old.plan.length && only(['status', 'doneAt', 'nLines', 'closedAt', 'closedBy', 'closeTs']))
          || (['mot-phan', 'huy'].includes(nw.status) && typeof nd.closeReason === 'string' && nd.closeReason.length >= 5 && only(['status', 'closeReason', 'closedAt', 'closedBy', 'closeTs'])
              && ((nw.status === 'mot-phan' && old.nDone > 0 && old.nDone < old.plan.length) || (nw.status === 'huy' && old.nDone === 0))));
        const staleOk = capA('fin.estimate.approve') && Date.now() > (+old.ts || 0) + 24 * 3600e3 && closeOk;
        const link = old.by === uid && old.mode === 'kho' && ['xong', 'mot-phan'].includes(old.status) && !old.stockMoveId && only(['stockMoveId']) && (after('stock_moves/' + nd.stockMoveId) || {}).rcvId === pid;
        return progress || (old.by === uid && closeOk) || staleOk || link; }
      case 'po_track': { if (rd) return true; if (op === 'delete' || seg[2] !== 'lines') return false; const po = pid, i = seg[3], f = form(po), nw = { ...(old || {}), ...nd }, o = old || { rcv: 0, extra: 0 };
        if (!old && !(fDone(f) && f.formType === 'mua' && +i < (f.form.data.items || []).length && nd.ord === f.form.data.items[+i].sl && typeof nd.ord === 'number')) return false;
        if (old && (!Object.keys(nd).every(k => ['rcv', 'extra', 'last', 'at'].includes(k)) || (nd.ord !== undefined && nd.ord !== old.ord))) return false;
        const last = nw.last || '', [a0, a1] = last.split('_');
        if (/^[A-Za-z0-9]+_[0-9]+$/.test(last) && a1 === i) { const lp = 'receipts/' + a0 + '/lines/' + i, l = after(lp), h = D['receipts/' + a0] || after('receipts/' + a0) || {};
          return h.poId === po && !D[lp] && !!l && nw.extra === o.extra && Math.abs(nw.rcv - (o.rcv + l.qty)) < 1e-9 && nw.rcv >= 0 && nw.rcv <= nw.ord + nw.extra + 1e-9; }
        if (/^ov_[A-Za-z0-9]+$/.test(last)) { const v0 = D['po_over/' + a1], v1 = after('po_over/' + a1); return !!v0 && v0.status === 'pending' && !!v1 && v1.status === 'approved' && v0.poId === po && v0.line === +i && nw.rcv === o.rcv && Math.abs(nw.extra - (o.extra + v0.qty)) < 1e-9; }
        return false; }
      case 'po_over': { if (rd) return true; if (op === 'delete') return false;
        if (!old) return nd.by === uid && nd.status === 'pending' && typeof nd.reason === 'string' && nd.reason.length >= 5 && nd.qty > 0 && Number.isInteger(nd.line) && (capA('kho.op') || !!capv('fin.actual.confirm') || !!capv('fin.actual.edit')) && fDone(form(nd.poId)) && nd.line < (form(nd.poId).form.data.items || []).length;
        return capA('fin.estimate.approve') && old.status === 'pending' && old.by !== uid && Object.keys(nd).every(k => ['status', 'aBy', 'aAt', 'aNote'].includes(k)) && ['approved', 'rejected'].includes(nd.status) && nd.aBy === uid; }
      case 'chot_so': { if (rd) return true; if (op === 'delete') return false; const P0 = (D['users/' + uid] || {}).profile, us = x => D['users/' + x] || {};
        if (old) return P0 === 'bgd' && old.status === 'mo' && nd.status === 'dong' && nd.closedBy === uid && nd.closedTs === '__SERVER_TS__' && keysCh().every(k => ['status', 'closedBy', 'closedTs'].includes(k));
        const sg = nd.signers || {}; return P0 === 'bgd' && nd.status === 'mo' && nd.createdBy === uid && nd.createdTs === '__SERVER_TS__' && [nd.cutoff, nd.openFrom, nd.openUntil, nd.maxItems].every(Number.isInteger)
          && nd.cutoff <= nd.openFrom && nd.openFrom < nd.openUntil && nd.openUntil - nd.openFrom <= 259200000 && nd.maxItems > 0 && nd.maxItems <= 5000
          && new Set([sg.kho, sg.ketoan, sg.bgd]).size === 3 && us(sg.kho).profile === 'kho' && us(sg.ketoan).profile === 'kt' && us(sg.bgd).profile === 'bgd'
          && [sg.kho, sg.ketoan, sg.bgd].every(x => us(x).active === true) && !D['opening_balance/' + pid]; }
      case 'system': { if (rd) return true; const P0 = (D['users/' + uid] || {}).profile; if (nd.by !== uid || nd.byTs !== '__SERVER_TS__') return false;
        if (pid === 'bao_tri') return P0 === 'bgd' && typeof nd.active === 'boolean';
        if (pid === 'tiet_kiem') return ['bgd', 'sysadmin'].includes(P0) && typeof nd.on === 'boolean';
        if (pid === 'canh_bao') return ['bgd', 'sysadmin'].includes(P0) && Array.isArray(nd.list) && nd.list.length <= 20;
        return false; }
      case 'opening_balance': { const P0 = (D['users/' + uid] || {}).profile, ob = D['opening_balance/' + pid] || {}, cs = D['chot_so/' + pid], t = Date.now();
        if (rd) return true; if (old || op === 'delete') return false;
        if (window.__rulesMode !== 'chotso') return false;                                     // GĐ 2.3.3: chỉ chế độ chốt sổ mới lập / ký
        const open = !!cs && cs.status === 'mo' && t >= cs.openFrom && t <= cs.openUntil; if (!open) return false;
        if (seg[2] === 'sign') { const r = seg[3], PR = { kho: 'kho', ketoan: 'kt', bgd: 'bgd' }, g = r2 => D['opening_balance/' + pid + '/sign/' + r2];
          if (!(PR[r] === P0 && nd.uid === uid && cs.signers[r] === uid && ob.status === 'cho-ky' && nd.at === '__SERVER_TS__' && /^[0-9a-f]{64}$/.test(nd.evidenceSha || '') && nd.hash === (r === 'kho' ? ob.hashQty : ob.hash))) return false;
          if (r === 'kho') return !g('ketoan') && !g('bgd');
          if (r === 'ketoan') return !!g('kho') && g('kho').at < t && g('kho').uid !== uid;
          return !!g('kho') && !!g('ketoan') && g('ketoan').at < t && g('kho').uid !== uid && g('ketoan').uid !== uid; }
        return P0 === 'kt' && cs.signers.ketoan === uid && nd.createdBy === uid && nd.createdTs === '__SERVER_TS__' && nd.status === 'cho-ky' && /^[0-9a-f]{64}$/.test(nd.hash) && /^[0-9a-f]{64}$/.test(nd.hashQty)
          && nd.cutoff === cs.cutoff && Object.keys(nd.items || {}).length > 0 && Object.keys(nd.items || {}).length <= cs.maxItems; }
      case 'doc_links': { if (rd) return !!capv('fin.debt.view'); if (old || op === 'delete') return false; const f = form(pid), po = form(nd.refPo);
        return (capA('fin.actual.confirm') || capA('fin.actual.edit')) && nd.by === uid && typeof nd.note === 'string' && nd.note.length >= 5 && fDone(f) && fDone(po) && po.formType === 'mua'; }
      case 'fin_tx': if (op === 'list') { const w = ctx.q.w || {}; return capA('fin.debt.view') || (w.f === 'projectId' && capP('fin.debt.view', w.v)); }
        if (op === 'get') return old && old.projectId ? capP('fin.debt.view', old.projectId) : capA('fin.debt.view');
        if (old || op === 'delete') return false; { const fid = srcId(pid), f = after('tasks/' + fid) || {}, d = (f.form || {}).data || {};
          if (!(nd.by === uid && fDone(f) && (approvingNow(fid) || capA('fin.actual.edit') || (d.projectId && capP('fin.actual.edit', d.projectId))) && (nd.projectId || null) === (d.projectId || null))) return false;
          if (/^adv_/.test(pid)) return f.formType === 'tamung' && nd.type === 'advance' && nd.amount === d.sotien;
          if (/^pay_/.test(pid)) return f.formType === 'thanhtoan' && nd.type === 'payment' && nd.amount === f.form.total;
          if (/^set_/.test(pid)) return f.formType === 'thanhtoan' && nd.type === 'settle' && nd.amount === d.datamung; return false; }
      case 'items': if (rd) return true; if (op === 'delete') return false; return capA('kho.op') && !['price', 'value', 'avg'].some(k => k in nd);
      case 'stock_moves': if (rd) return true; if (old || op === 'delete') return false; return capA('kho.op') && capA('kho.price') && nd.byUid === uid && !('total' in nd) && !!after('stock_move_costs/' + pid)
        && (!nd.poId || (nd.type === 'in' && !!nd.rcvId && (D['receipts/' + nd.rcvId] || {}).mode === 'kho' && (D['receipts/' + nd.rcvId] || {}).status === 'xong' && (D['receipts/' + nd.rcvId] || {}).poId === nd.poId && (after('receipts/' + nd.rcvId) || {}).stockMoveId === pid));
      case 'item_costs': return rd ? capA('kho.price') : capA('kho.op') && capA('kho.price');
      case 'stock_move_costs': if (rd) return capA('kho.price'); if (op === 'delete') return false;
        if (old) return capA('kho.op') && capA('kho.price') && Object.keys(nd).every(k => k === 'returned');
        return capA('kho.op') && capA('kho.price') && !!after('stock_moves/' + pid);
      case 'meta': if (pid === 'costing') return rd ? capA('kho.price') : capA('kho.config'); if (pid === 'holidays') return rd || capA('sys.settings'); if (pid === 'counters') return rd || capA('proj.create'); return true;
      case 'tasks': {
        const finF = t => t.kind === 'form' && (P.FIN_FORM_TYPES.includes(t.formType) || (t.formType === 'congtac' && t.hasCost === true));
        const tRead = t => (capA('form.viewAll') && (capA('task.view') || t.kind === 'form')) || (capA('form.viewFin') && finF(t)) || (t.memberUids || []).includes(uid) || (t.kind !== 'form' && t.projectId && capP('task.view', t.projectId)) || (capA('kho.op') && ['mua', 'vattu'].includes(t.formType));
        if (op === 'list') { const w = ctx.q.w || {}; if (capA('task.view') && capA('form.viewAll')) return true; if (w.f === 'memberUids' && w.v === uid) return true;
          const W = ctx.q.ws || [w], has = (f, op2, v) => W.some(x => x.f === f && x.op === op2 && (v === undefined || JSON.stringify(x.v) === JSON.stringify(v)));
          if (w.f === 'projectId' && w.op === 'in') return w.v.every(id => capP('task.view', id));
          if (has('formType', 'in') && !has('kind', '==', 'form')) { const v = W.find(x => x.f === 'formType').v; return capA('kho.op') && v.every(x => ['mua', 'vattu'].includes(x)); }
          if (has('kind', '==', 'form')) { if (capA('form.viewAll')) return true; if (!capA('form.viewFin')) return false; const ft = W.find(x => x.f === 'formType');
            if (ft && ft.op === 'in') return ft.v.every(x => P.FIN_FORM_TYPES.includes(x)); if (ft && ft.op === '==' && ft.v === 'congtac') return has('hasCost', '==', true); return false; }
          return false; }
        if (op === 'get') return !old || tRead(old);
        if (op === 'delete') return capA('task.delete') && (old.kind !== 'form' || !!old.rejected || !!old.cancelled);
        if (!old) { const al = ((nd.form || {}).data || {}).alloc || [], allocOk = !al.length || (al.length <= 10 && al.every((l, i) => typeof l.amount === 'number' && l.amount > 0 && l.cum === (i ? al[i - 1].cum : 0) + l.amount && typeof l.projectId === 'string' && typeof l.cat === 'string') && al[al.length - 1].cum <= ((nd.form || {}).total || 0));
          if (nd.kind === 'form' && (!allocOk || (nd.formType === 'congtac' && !!nd.hasCost !== (((nd.form || {}).total || 0) > 0)))) return false;
          return (nd.memberUids || []).includes(uid) && (nd.kind === 'form' || (nd.projectId ? capP('task.assign', nd.projectId) : capA('task.assignInternal'))); }
        const ch = keysCh(); if (old.kind === 'form' && old.completedAt && ch.some(k => ['form', 'steps', 'assigneeUid', 'memberUids'].includes(k))) return false;
        return ((old.memberUids || []).includes(uid) && ch.every(k => ['steps', 'log', 'completedAt', 'updatedAt', 'rejected', 'cancelled'].includes(k)))
          || (old.kind !== 'form' && !!old.projectId && capP('task.schedule', old.projectId)) || (!old.projectId && old.kind !== 'form' && capA('task.schedule')); }
      case 'templates': return rd || capA('tpl.edit');
      case 'catalog': return rd;                                                              // GĐ 2.3.4: chỉ script quản trị ghi
      default: return true;   // chats, reads, state… (giữ như bản đang chạy)
    }
  };

  /* ---------- Tin nhắn ---------- */
  const svg = (label, c1, c2) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320"><rect width="480" height="320" fill="${c1}"/><rect y="210" width="480" height="110" fill="${c2}"/><g stroke="#fff" stroke-opacity=".6" stroke-width="6" fill="none"><path d="M40 120h400M40 120v-40M120 120v-40M200 120v-40M280 120v-40M360 120v-40M440 120v-40"/></g><g fill="#D71920"><circle cx="120" cy="80" r="9"/><circle cx="280" cy="80" r="9"/></g><text x="24" y="290" font-family="Arial" font-size="22" fill="#fff">${label}</text></svg>`);
  const IMG = (name, label, c1, c2) => ({ name, size: 1.8e6, mime: 'image/svg+xml', url: '#', thumb: svg(label, c1, c2) });
  const PDF = name => ({ name, size: 3.6e6, mime: 'application/pdf', url: '#' });
  const ago = m => Date.now() - m * 60e3;
  const CH = [
    ['all', { type: 'all', name: 'Cả công ty' }, [['u1', 'Chào cả nhà, từ tuần này mọi trao đổi công việc đều đưa lên hệ thống nhé.', 2900], ['u2', 'Lịch họp giao ban sáng thứ Hai lúc 7h30 tại văn phòng.', 1500], ['u7', 'Kho đã nhập thêm bình chữa cháy 4kg và 8kg, anh em cần thì gửi đề nghị xuất vật tư ạ.', 300, [IMG('kho-binh-chua-chay.jpg', 'Kho – bình chữa cháy', '#1C3D63', '#13304F')]]]],
    ['dm_u1_u3', { type: 'dm', memberUids: ['u1', 'u3'] }, [['u1', 'Cường ơi, kho lạnh Tân Phú bao giờ chạy thử được em?', 240], ['u3', 'Dạ còn thiếu 80 đầu phun 57°C, em đã gửi đề nghị mua rồi anh.', 230], ['u3', 'Ảnh hiện trường chiều nay ạ', 228, [IMG('hien-truong-kho-lanh-01.jpg', 'Kho lạnh – trục B', '#0F766E', '#115E59'), IMG('hien-truong-kho-lanh-02.jpg', 'Kho lạnh – trục D', '#334155', '#1E293B')]], ['u1', 'Ok, anh duyệt ngay. Nhớ chụp ảnh đường ống trước khi che trần.', 220]]],
    ['dm_u1_u4', { type: 'dm', memberUids: ['u1', 'u4'] }, [['u4', 'Anh xem giúp em bản vẽ Amata lô C4 bản sửa lần 2 ạ.', 95, [PDF('Amata-C4-PCCC-rev2.pdf')]], ['u1', 'Anh xem rồi, khoảng cách đầu phun trục 5–6 đang 4,2 m, em chỉnh lại ≤ 4 m nhé.', 60]]],
    ['dm_u2_u5', { type: 'dm', memberUids: ['u2', 'u5'] }, [['u2', 'Đức chốt lịch bảo trì Hoa Sen giúp anh.', 600], ['u5', 'Dạ thứ Năm em qua ạ.', 590]]],
    ['grp_thicong', { type: 'group', name: 'Đội thi công', memberUids: ['u1', 'u2', 'u3', 'u7'] }, [['u2', '@Nguyễn Văn Cường tuần này ưu tiên kho lạnh và Co.op nhé.', 720], ['u3', 'Dạ rõ anh.', 700], ['u7', 'Phiếu xuất vật tư Lazada đã xong, chiều nay xe giao ạ.', 130, [PDF('PX-Lazada-BienHoa.pdf')]]]],
    ['grp_thietke', { type: 'group', name: 'Phòng thiết kế', memberUids: ['u1', 'u4', 'u6'] }, [['u6', 'Em đã cập nhật mẫu khung tên bản vẽ mới lên Drive.', 1300], ['u1', 'Tốt, từ nay dùng mẫu mới cho tất cả hồ sơ.', 1250]]],
    ['prj_p1', { type: 'group', name: 'ACT-2026-002 · Kho lạnh Tân Phú', projectId: 'p1', memberUids: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7'] }, [['u2', 'Lập nhóm chat cho công trình kho lạnh, mọi trao đổi đưa vào đây nhé.', 2600], ['u4', 'Em đã cập nhật bản vẽ sprinkler v3 vào mục Hồ sơ thiết kế.', 1500], ['u3', 'Đầu phun 57°C còn thiếu 80 cái, đã làm đề nghị mua.', 300], ['u7', 'Chị đang chờ anh Linh duyệt, mai đặt hàng.', 90]]],
    ['task_t3', { type: 'task', taskId: 't3', name: 'Kho lạnh Tân Phú', memberUids: ['u1', 'u3', 'u7', 'u4'] }, [['u3', 'Đã xong phần đi ống chính, đang chờ đầu phun.', 400], ['u7', 'Đầu phun 57°C NCC hẹn thứ Sáu giao ạ.', 380]]],
  ];
  const lastRead = {};
  CH.forEach(([id, c, msgs]) => {
    let last = null;
    msgs.forEach(([uid, text, m, files], k) => { const t = ago(m); last = { uid, text, t, files }; D[`chats/${id}/messages/m${k}`] = { uid, name: N(uid), text, files: files || [], t, ...(text.includes('@Nguyễn Văn Cường') ? { mentions: ['u3'] } : {}) }; });
    D['chats/' + id] = { ...c, createdBy: 'u1', createdAt: ago(5000), lastAt: last.t, lastBy: last.uid, lastName: N(last.uid), lastText: last.text || ('Tệp: ' + (last.files || []).map(f => f.name).join(', ')), lastMention: id === 'grp_thicong' ? [] : [] };
    lastRead[id] = last.t - (id === 'dm_u1_u4' || id === 'grp_thicong' || id === 'all' ? 60e3 * 30 : -1000);
  });
  D['reads/u1'] = lastRead;
  D['chats/dm_u1_u3/state/live'] = { s_u3: Date.now() };

  /* Giả lập máy chủ lưu file (chỉ trong bản xem trước) */
  const realFetch = window.fetch.bind(window);
  window.fetch = async (url, opt) => {
    if (String(url).startsWith('https://preview.local/')) {
      const b = JSON.parse(opt && opt.body || '{}');
      const out = b.action === 'notify' ? { sent: 0 } : b.action ? { error: 'Bản xem trước không hỗ trợ file lớn.' } : { id: '', name: b.name, size: Math.round((b.data || '').length * .75), mime: b.mime, url: '#', ...(/^image\//.test(b.mime || '') ? { thumb: `data:${b.mime};base64,${b.data}` } : {}) };
      await new Promise(r => setTimeout(r, 500));
      return new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json' } });
    }
    return realFetch(url, opt);
  };
  window.__pvRole = me[0];
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('[data-as]'); if (!a) return; e.preventDefault(); try { sessionStorage.setItem('pv-as', a.dataset.as); } catch {} location.hash = ''; location.reload(); });
})();
/* Bộ chuyển vai trò của bản xem trước – đặt trên topbar, không che nội dung */
window.__afterHeader = function () {
  const hdr = document.getElementById('hdr'), bell = document.getElementById('bellBtn'); if (!hdr || !bell || document.getElementById('pvRole')) return;
  const R = { u1: 'Ban giám đốc (+ quản trị)', u10: 'Quản trị hệ thống', u8: 'Quản lý công trình', u4: 'Nhân viên thiết kế', u6: 'Nhân viên hồ sơ', u3: 'Nhân viên thi công', u7: 'Kế toán', u9: 'Thủ kho' }, cur = R[window.__pvRole] || 'Nhân viên';
  const w = document.createElement('div'); w.id = 'pvRole'; w.className = 'pvrole';
  w.innerHTML = `<button type="button" class="pvb" aria-haspopup="true">Xem trước · <b>${cur}</b> ▾</button><div class="pvm" hidden><div class="pvh">Dữ liệu minh họa – không lưu vào hệ thống thật</div>${Object.entries(R).map(([k, v]) => `<a href="#" data-as="${k}" class="${k === window.__pvRole ? 'on' : ''}">${v}<small>${((window.__db.docs['users/' + k] || {}).name || '')}</small></a>`).join('')}</div>`;
  hdr.insertBefore(w, bell);
  w.querySelector('.pvb').onclick = e => { e.stopPropagation(); const m = w.querySelector('.pvm'); m.hidden = !m.hidden; };
  document.addEventListener('click', e => { if (!w.contains(e.target)) w.querySelector('.pvm').hidden = true; });
};
