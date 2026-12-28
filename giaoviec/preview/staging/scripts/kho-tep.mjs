// Kho tệp của 1 bản sao lưu trên đĩa (giao diện has / read / write / list / remove / files như memStore của sao-luu-lib). Ghi nguyên tử: tệp tạm + đổi tên.
import { writeFileSync, readFileSync, existsSync, readdirSync, rmSync, renameSync, statSync } from 'node:fs'; import { join } from 'node:path';
export const dirStore = d => ({ has: n => existsSync(join(d, n)), read: n => readFileSync(join(d, n)), list: () => readdirSync(d).filter(n => !n.endsWith('.tmp') && statSync(join(d, n)).isFile()).sort(),
  write: (n, b) => { writeFileSync(join(d, n + '.tmp'), b); renameSync(join(d, n + '.tmp'), join(d, n)); }, remove: n => rmSync(join(d, n), { force: true }),
  files() { return Object.fromEntries(this.list().map(n => [n, this.read(n)])); }, bytes() { return this.list().reduce((s, n) => s + statSync(join(d, n)).size, 0); } });
