// Đăng ký chuyển 'firebase-admin/app' và 'firebase-admin/firestore' sang mô-đun GIẢ LẬP (chỉ khi chạy với --import ./gia-lap/dang-ky.mjs).
import { register } from 'node:module';
register(new URL('./hook.mjs', import.meta.url));
