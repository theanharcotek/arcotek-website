// TÁC VỤ DÙNG CHUNG (GĐ 2.3.5.1) – cùng một hàm tính thành viên công việc cho ứng dụng web, dữ liệu thử, diễn tập khôi phục và công cụ rà soát.
// memberUids quyết định quyền đọc / cập nhật công việc trong Rules (taskRead, tasks.update). Chỉ lấy từ các trường UID đã khai báo – KHÔNG suy từ tên hiển thị.
export const TASK_UID_FIELDS = ['assignerUid', 'assigneeUid', 'coUids', 'steps[].ownerUid'];
/** Thành viên = người giao + người thực hiện chính + người phụ trách từng bước + người phối hợp (theo đúng thứ tự, bỏ trùng, bỏ rỗng). */
export function taskMembers(t) { return [...new Set([t.assignerUid, t.assigneeUid, ...(t.steps || []).map(s => s && s.ownerUid), ...(t.coUids || [])].filter(Boolean))]; }
/** Công việc (không phải đơn từ) thiếu thành viên bắt buộc: thiếu người giao / người nhận trong memberUids. Dùng cho rà soát dữ liệu cũ. */
export function taskMemberGaps(t) { if (!t || t.kind === 'form') return []; const m = new Set(t.memberUids || []), need = taskMembers(t); return need.filter(u => !m.has(u)); }
