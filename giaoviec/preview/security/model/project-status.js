// TRẠNG THÁI CÔNG TRÌNH – NGUỒN DUY NHẤT (GĐ 2.3.4.1). Dùng chung: giao diện (app.js), Firestore Rules (tools/gen-rules.mjs sinh danh sách hợp lệ),
// dữ liệu mẫu / mô phỏng tải (seed), script chuẩn hóa (staging/scripts/chuan-hoa-trang-thai.mjs) và bộ thử.
// Mã lưu trong CSDL là KHÓA tiếng Anh ngắn; nhãn tiếng Việt chỉ để hiển thị.
export const PROJECT_STATUS = {
  plan: { label: 'Chuẩn bị', cls: 'b-gray' },
  active: { label: 'Đang thực hiện', cls: 'b-doing' },
  paused: { label: 'Tạm dừng', cls: 'b-soon' },
  done: { label: 'Hoàn thành', cls: 'b-done' },
  warranty: { label: 'Đang bảo hành', cls: 'b-wty' },
  cancel: { label: 'Đã hủy', cls: 'b-gray' } };
export const PROJECT_STATUS_CODES = Object.keys(PROJECT_STATUS);
export const isProjectStatus = s => Object.prototype.hasOwnProperty.call(PROJECT_STATUS, s);
/** Thông tin hiển thị AN TOÀN: mã lạ / thiếu → nhãn "Không xác định (mã)", lớp cảnh báo, known = false. KHÔNG tự đổi trạng thái. */
export function projectStatusInfo(s) {
  if (isProjectStatus(s)) return { code: s, ...PROJECT_STATUS[s], known: true };
  return { code: s, label: 'Không xác định' + (s ? ' (' + String(s).slice(0, 24) + ')' : ''), cls: 'b-warn', known: false };
}
/** GỢI Ý chuyển mã cũ → mã chuẩn: CHỈ dùng cho script chuẩn hóa ở chế độ chạy thử + xác nhận của người có quyền. Giao diện KHÔNG dùng. */
export const LEGACY_STATUS_HINT = { 'dang-thi-cong': 'active', 'dang-thuc-hien': 'active', 'chuan-bi': 'plan', 'tam-dung': 'paused', 'hoan-thanh': 'done', 'bao-hanh': 'warranty', 'huy': 'cancel' };
