// Thay 'node:test' khi LIỆT KÊ: chỉ ghi tên phép thử theo đúng thứ tự khai báo; không chạy phép thử, không chạy before/after (không cần Emulator).
const names = [];
const rec = (n) => { names.push(typeof n === 'string' ? n : (n && n.name) || '?'); };
export const test = (n) => rec(n); test.skip = rec; test.todo = rec; test.only = rec;
export const it = test; export const describe = () => {}; export const suite = describe;
export const before = () => {}; export const after = () => {}; export const beforeEach = () => {}; export const afterEach = () => {};
export default test;
process.on('beforeExit', () => { if (!globalThis.__printed) { globalThis.__printed = true; process.stdout.write('@@LIET_KE@@' + JSON.stringify(names) + '\n'); } });
