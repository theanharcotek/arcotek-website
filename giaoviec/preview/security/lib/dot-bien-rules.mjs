// GĐ 2.3.5.4 – 8 đột biến độc lập cho kiểm tra vi phân (mỗi đột biến PHẢI bị phát hiện). [chuỗi gốc trong firestore.rules, chuỗi thay, mô tả]
export const DOT_BIEN = [null,
  [`(stamped() && request.auth != null && request.auth.uid in request.resource.data.get('memberUids', []) && active()`, `(stamped() && request.auth != null && active()`, 'bỏ điều kiện thành viên khi tạo việc'],
  [`: capP('task.assign', (prof() in ['bgd'] ? 'all' : prof() in ['qlct'] ? 'assigned' : prof() in ['tc'] ? 'site' : ''), request.resource.data.get('projectId', null))`, `: cap('task.assignInternal', (prof() in ['bgd'] ? true : ''))`, 'đổi nhánh ba ngôi: việc có công trình dùng quyền việc nội bộ'],
  [`exists(uref(request.auth.uid)) ? me().get('profile', 'tc') : ''`, `exists(uref(request.auth.uid)) ? me().get('profile', 'tc') : 'bgd'`, 'prof() an toàn trả hồ sơ mạnh khi thiếu hồ sơ'],
  [`request.resource.data.get('extraUids', null) is list && request.resource.data.get('extraUids', null).hasAll(`, `request.resource.data.get('extraUids', []).hasAll(`, 'mặc định [] cho extraUids (nới quyền thêm người – lỗi đã bắt ở 2.3.5.4)'],
  [`cap('form.viewAll', (prof() in ['bgd'] ? true : ''))`, `cap('form.viewAll', (prof() in ['bgd', 'kt'] ? true : ''))`, 'nới form.viewAll cho kế toán'],
  [`: capP('task.assign', (prof()`, `: cap('task.assign', (prof()`, 'bỏ phạm vi công trình khi giao việc'],
  [`(isMember(p) ? ['assigned'] : [])`, `['assigned']`, 'phạm vi assigned không cần thành viên'],
  [`!request.resource.data.keys().hasAny(`, `request.resource.data.keys().hasAny(`, 'đảo kiểm trường tiền khi tạo việc'],
];
