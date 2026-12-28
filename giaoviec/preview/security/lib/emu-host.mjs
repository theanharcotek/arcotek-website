// GĐ 2.3.4.2: KHÔNG cố định cổng 8080 trong phép thử. Đọc FIRESTORE_EMULATOR_HOST (cùng biến mà SDK, bộ chạy và công cụ độ phủ dùng) → { host, port }.
// Không đặt biến → 127.0.0.1:8080 (mặc định của Firebase CLI). Hỗ trợ IPv6 "[::1]:8081".
export function EMU(v = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080') {
  const m = v.match(/^\[?([^\]]+?)\]?:(\d+)$/); if (!m) throw Error('FIRESTORE_EMULATOR_HOST không hợp lệ: ' + v);
  return { host: m[1], port: +m[2] };
}
