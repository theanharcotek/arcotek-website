// Lưu báo cáo độ phủ Rules của Firestore Emulator (cho biết từng biểu thức: true / false / lỗi đánh giá, theo dòng)
// → đối chiếu các dòng "evaluation error": ca bị chặn là do ĐÚNG điều kiện nghiệp vụ hay do lỗi đánh giá.
// Chạy TRONG emulators:exec, sau bộ kiểm thử (xem npm run test:report).
import { writeFileSync, mkdirSync } from 'node:fs';
const host = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080', base = `http://${host}/emulator/v1/projects/demo-arcotek:ruleCoverage`;
mkdirSync('bang-chung', { recursive: true });
for (const [ext, url] of [['html', base + '.html'], ['json', base]]) {
  const r = await fetch(url); if (!r.ok) { console.error('Không lấy được ' + url + ' (' + r.status + ')'); process.exit(1); }
  writeFileSync(`bang-chung/rule-coverage.${ext}`, await r.text());
}
console.log('Đã lưu bang-chung/rule-coverage.html và .json');
