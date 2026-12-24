// Bộ "báo lỗi có chủ đích": runner PHẢI kết luận KHÔNG ĐẠT (1 lỗi + 1 bỏ qua + 1 đạt). Dùng để tự kiểm runner trước khi tin kết quả.
import { test } from 'node:test';
test('canary đạt', () => {});
test('canary lỗi có chủ đích', () => { throw new Error('lỗi có chủ đích'); });
test('canary bỏ qua', { skip: true }, () => {});
