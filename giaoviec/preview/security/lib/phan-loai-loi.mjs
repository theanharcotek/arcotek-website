// GĐ 2.3.5.3 – PHÂN LOẠI LỖI khi một thao tác Firestore bị từ chối (dùng chung cho bộ thử Rules, bộ soát log, kiem-ket-qua):
//   VUOT_TRAN_1000      Rules dừng vì vượt 1.000 biểu thức – KHÔNG phải bằng chứng phân quyền (ca "bị chặn" phải FAIL)
//   LOI_SDK             SDK từ chối trước khi gửi (dữ liệu không hợp lệ, trường undefined…) – Rules CHƯA được đánh giá
//   KET_NOI             mất kết nối / hết thời gian / Emulator không chạy
//   QUYEN               permission-denied, mọi quy tắc khớp đánh giá FALSE (bằng chứng phân quyền sạch)
//   QUYEN_LOI_DANH_GIA  permission-denied, có quy tắc lỗi đánh giá (truy cập trường thiếu…) nhưng KHÔNG vượt trần – chấp nhận, ghi riêng để soát
//   KHAC                còn lại
export const TRAN = /maximum of 1000 expressions/i;
export function phanLoaiLoi(e) { if (!e) return null; const m = String((e && e.message) || e), c = e && e.code;
  if (TRAN.test(m)) return 'VUOT_TRAN_1000';
  if (c === 'invalid-argument' || /called with invalid data|Unsupported field value|Function [\w.]+\(\) (called|requires)/.test(m)) return 'LOI_SDK';
  if (['unavailable', 'deadline-exceeded', 'cancelled'].includes(c) || /ECONNREFUSED|ECONNRESET|socket hang up|timed? ?out/i.test(m)) return 'KET_NOI';
  if (c === 'permission-denied' || /PERMISSION_DENIED/.test(m)) return /evaluation error/i.test(m) ? 'QUYEN_LOI_DANH_GIA' : 'QUYEN';
  return 'KHAC'; }
/** Soát MỘT dòng log (TAP / stderr) – kể cả ca đang xanh. Trả null nếu dòng không phải lỗi Rules. */
export function phanLoaiDong(l) { if (TRAN.test(l)) return 'VUOT_TRAN_1000'; if (/PERMISSION_DENIED/.test(l)) return /evaluation error/.test(l) ? 'QUYEN_LOI_DANH_GIA' : 'QUYEN';
  if (/evaluation error at L\d+/.test(l)) return 'QUYEN_LOI_DANH_GIA'; return null; }
