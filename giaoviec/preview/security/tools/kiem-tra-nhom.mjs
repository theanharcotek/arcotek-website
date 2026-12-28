// Kiểm tra NGOẠI TUYẾN cách chia nhóm (GĐ 2.3.4): liệt kê mọi bộ, chia theo GROUP_SIZE, kiểm biểu thức của từng nhóm chọn ĐÚNG và ĐỦ các ca của nhóm
// (không ca nào thuộc 2 nhóm, không ca nào bị bỏ sót). Không cần Emulator. node tools/kiem-tra-nhom.mjs
import { listTests, patternFor, chunk, groupsFor, GROUP_OPTS } from './nhom-lib.mjs';
const S = [['rules.test.mjs', 808], ['rules.q1r.test.mjs', 104], ['rules.maint.test.mjs', 48], ['rules.concurrency.test.mjs', 10], ['rules.chotso.test.mjs', 17], ['rules.xoa.test.mjs', 18], ['rules.ketnoi.test.mjs', 9], ['rules.danhmuc.test.mjs', 9], ['rules.theodoi.test.mjs', 12], ['rules.trangthai.test.mjs', 4], ['rules.n100.test.mjs', 5]];
const G = +(process.env.GROUP_SIZE || 120); let bad = 0, tot = 0, ng = 0;
for (const [f, exp] of S) { const names = listTests(f); tot += names.length; const go = GROUP_OPTS[f] || {}, groups = groupsFor(names, go.size || G, go).map(g => g.names); ng += groups.length; const hit = new Map();
  for (const [i, gn] of groups.entries()) { const re = new RegExp(patternFor(gn, names)), sel = names.filter(n => re.test(n));
    if (sel.length !== gn.length || sel.some(n => !gn.includes(n))) { bad++; console.log(`SAI ${f} nhóm ${i + 1}: chọn ${sel.length}/${gn.length}`); } sel.forEach(n => hit.set(n, (hit.get(n) || 0) + 1)); }
  const miss = names.filter(n => hit.get(n) !== 1); if (miss.length || names.length !== exp) { bad++; console.log(`SAI ${f}: ${names.length}/${exp} ca, ${miss.length} ca không đúng 1 nhóm`); }
  else console.log(`ĐẠT ${f}: ${names.length} ca, ${groups.length} nhóm, mỗi ca đúng 1 nhóm`); }
console.log(`TỔNG ${tot} phép thử (987 cũ + 35 mới GĐ 2.3.4 + ${tot - 1022} mới GĐ 2.3.4.1: K09 + 12 theo dõi _u + 4 trạng thái công trình + 5 phiên độ phủ N100), ${ng} nhóm ≤ ${G} ca`); process.exit(bad ? 1 : 0);
