// MẪU cấu hình web app cho MÔI TRƯỜNG THỬ NGHIỆM (GĐ 2.3.5). Chủ doanh nghiệp tạo project Firebase Staging (gói Spark, KHÔNG thẻ thanh toán) rồi dán cấu hình vào đây.
// Khi projectId khác "arcotek-giaoviec", ứng dụng hiện dải cam "MÔI TRƯỜNG THỬ NGHIỆM" và tiền tố [THỬ NGHIỆM] trên tiêu đề (app.js – envBanner).
// apiKey web KHÔNG phải bí mật nhưng vẫn KHÔNG dùng lại khóa / project production. UPLOAD_URL trỏ tới Apps Script BẢN THỬ (thư mục Drive thử riêng).
export const firebaseConfig = {
  apiKey: 'DAN_API_KEY_STAGING',
  authDomain: 'arcotek-giaoviec-staging.firebaseapp.com',
  projectId: 'arcotek-giaoviec-staging',
  storageBucket: 'arcotek-giaoviec-staging.appspot.com',
  messagingSenderId: '',
  appId: ''
};
export const LOGIN_DOMAIN = 'arcotek.test';
export const UPLOAD_URL = 'DAN_URL_APPS_SCRIPT_STAGING';
