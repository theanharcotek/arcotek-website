// Sinh firestore.rules từ mô hình quyền duy nhất (model/perm-model.js = bản sao của giaoviec/perm-model.js)
//   node tools/gen-rules.mjs            → ghi firestore.rules
//   node tools/gen-rules.mjs --check    → báo lỗi nếu firestore.rules chưa khớp mô hình
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..');
const M = await import('../model/perm-model.js'), PS = await import('../model/project-status.js');
const lit = v => v === true ? 'true' : typeof v === 'string' ? `'${v}'` : Array.isArray(v) ? `[${v.map(lit).join(', ')}]` : `{${Object.entries(v).map(([k, x]) => `'${k}': ${lit(x)}`).join(', ')}}`;
const caps = Object.fromEntries(Object.entries(M.PROFILE_CAPS).map(([p, c]) => [p, Object.fromEntries(Object.entries(c).filter(([, v]) => v))]));
// GĐ 2.3: finCaps()/finProfiles() trong Rules = nhóm CHỈ BGĐ ĐƯỢC CẤP (tài chính + kho.op)
const finProfiles = Object.keys(M.PROFILES).filter(M.isRestrictedProfile);
const out = readFileSync(join(root, 'firestore.rules.tpl'), 'utf8')
  .replace('/*@@PROFILES@@*/', lit(Object.keys(caps)))
  .replace('/*@@DEFAULTS@@*/', Object.entries(caps).map(([p, data]) => "p == " + lit(p) + " ? " + lit(data) + " : ").join("\n      ") + "{}")
  .replace('/*@@FINCAPS@@*/', lit(M.RESTRICTED_CAPS)).replace('/*@@FINFORMS@@*/', lit(M.FIN_FORM_TYPES)).replace('/*@@FINPROFILES@@*/', lit(finProfiles)).replace('/*@@PSTATUS@@*/', lit(PS.PROJECT_STATUS_CODES))
  // GĐ 2.3.5.1 – P0: trường tài chính cấm trong tài liệu chung
  .replace(/\/\*@@FINKEYS:([a-z_]+)@@\*\//g, (_, g) => { if (!M.FIN_PUBLIC_KEYS[g]) { console.error('FINKEYS: không có nhóm ' + g); process.exit(1); } return lit(M.FIN_PUBLIC_KEYS[g]); });
// GĐ 2.3.5.3 – mặc định RIÊNG từng khóa quyền (thay cho defaultsFor(prof()) dựng toàn bảng mỗi lời gọi): nhóm hồ sơ theo giá trị.
const macDinh = k => { const nhom = new Map(); for (const [p, c] of Object.entries(caps)) if (c[k] !== undefined) { const v = lit(c[k]); nhom.set(v, [...(nhom.get(v) || []), p]); }
  if (!nhom.size) return "''"; return '(' + [...nhom].map(([v, ps]) => `prof() in ${lit(ps)} ? ${v} : `).join('') + "'')"; };
const khoaDaBiet = new Set(M.CAPDEF.map(c => c.k || c.key || c.id || c[0]).filter(Boolean));
const thayCap = src => src.replace(/\b(capP|capR|cap|capv)\('([A-Za-z][\w.]*)'/g, (m, f, k) => { if (khoaDaBiet.size && !khoaDaBiet.has(k) && !Object.values(caps).some(c => k in c)) { console.error('Khóa quyền lạ trong Rules: ' + k); process.exit(1); } return `${f}('${k}', ${macDinh(k)}`; });
if (/@@FINKEYS/.test(out)) { console.error('FINKEYS: còn chỗ chưa thay'); process.exit(1); }
// --q1r: Rules tương thích cho phương án quay lui Q1 (giao diện bản đang chạy – nhánh main) – GIỮ chặn tài chính
const Q1R = [
  // GĐ 2.3.1 (quyết định 1): KHÔNG nới quyền đọc đơn từ / công việc khi quay lui. Q1-R giữ phân quyền TƯƠNG ĐƯƠNG bản chính;
  // phần giao diện cũ không tương thích (vd danh sách việc của QLCT truy vấn toàn bộ tasks) sẽ không tải được → dùng chế độ bảo trì
  // (firestore.rules.maint) hoặc bản an toàn gần nhất đã kiểm thử.
  // 2) Danh mục vật tư: giao diện cũ ghi price = 0 (bản vá main-compat) – cấm mọi giá khác 0
  ["      allow create, update: if cap('kho.op') && !request.resource.data.keys().hasAny(" + lit(M.FIN_PUBLIC_KEYS.items) + ");", "      allow create, update: if cap('kho.op') && !request.resource.data.keys().hasAny(" + lit(M.FIN_PUBLIC_KEYS.items.filter(k => k !== 'price')) + ") && request.resource.data.get('price', 0) == 0;"],
  // 3) Phiếu kho của giao diện cũ: không có sổ giá → chỉ chấp nhận khi total = 0 và mọi dòng price = 0 (tối đa 20 dòng); gắn cờ legacyQ1 để bổ sung giá sau
  ["      allow update, delete: if false;                                                   // chứng từ kho bất biến", "      allow create: if cap('kho.op') && request.resource.data.byUid == request.auth.uid && request.resource.data.get('legacyQ1', false) == true\n        && request.resource.data.get('total', 0) == 0 && request.resource.data.get('poId', null) == null && q1NoPrice(request.resource.data.get('items', []));\n      allow update, delete: if false;                                                   // chứng từ kho bất biến"],
  ["    match /stock_moves/{id} {", "    function q1p(l, i) { return l.size() <= i || l[i].get('price', 0) == 0; }\n    function q1NoPrice(l) { return l.size() <= 20 && q1p(l, 0) && q1p(l, 1) && q1p(l, 2) && q1p(l, 3) && q1p(l, 4) && q1p(l, 5) && q1p(l, 6) && q1p(l, 7) && q1p(l, 8) && q1p(l, 9)\n      && q1p(l, 10) && q1p(l, 11) && q1p(l, 12) && q1p(l, 13) && q1p(l, 14) && q1p(l, 15) && q1p(l, 16) && q1p(l, 17) && q1p(l, 18) && q1p(l, 19); }\n    match /stock_moves/{id} {"],
  ["// BẢN NHÁP GIAI ĐOẠN 2.3", "// BẢN Q1-R (quay lui giao diện, GIỮ bảo vệ tài chính) – GIAI ĐOẠN 2.3"],
];
// --chotso (GĐ 2.3.3): CHẾ ĐỘ CHỐT SỔ = bảo trì chỉ đọc + MỞ ĐÚNG các khối đánh dấu /*CS*/ (lập + ký số dư của đợt chot_so đang mở,
// trong khung giờ, đúng người được chỉ định, đúng thứ tự). Mọi ghi nghiệp vụ khác (kho, việc, nhận hàng, chi phí, chat…) vẫn bị chặn.
const CHOTSO = process.argv.includes('--chotso');
const MAINT = process.argv.includes('--maint') || CHOTSO;
const target = join(root, process.argv.includes('--q1r') ? 'firestore.rules.q1r' : CHOTSO ? 'firestore.rules.chotso' : MAINT ? 'firestore.rules.maint' : 'firestore.rules');
let final = out;
if (process.argv.includes('--q1r')) for (const [x, y] of Q1R) { if (!final.includes(x)) { console.error('Q1-R: không tìm thấy khối cần thay: ' + x.slice(0, 60)); process.exit(1); } final = final.replace(x, y.replace(/\\n/g, '\n')); }

// GĐ 2.3.5.4 – TRUY CẬP AN TOÀN theo phương thức: Emulator đánh giá CẢ quy tắc update khi set() tài liệu chưa có (resource = null) → lỗi đánh giá
// làm từ chối bị xếp QUYEN_LOI_DANH_GIA. Thêm bảo vệ KHÔNG đổi ngữ nghĩa thật: create / create+update: request.resource != null; update / delete / update+delete: resource != null.
// (create luôn có request.resource; update / delete luôn có resource.) Không chạm read / write / 'if false'.
function baoVe(src) { let out = '', i = 0; const re = /allow\s+([a-z]+(?:\s*,\s*[a-z]+)*)\s*:\s*if\s+/g; let m;
  while ((m = re.exec(src))) { const pt = m[1].split(',').map(x => x.trim()), dau = m.index + m[0].length; let g = null;
    if (pt.every(x => ['create', 'update'].includes(x)) && pt.includes('create')) g = 'request.resource != null'; else if (pt.every(x => ['update', 'delete'].includes(x))) g = 'resource != null';
    if (/^false\s*;/.test(src.slice(dau))) continue;
    // 'write' mở đầu bằng stamped() (đọc request.resource.data ngay) → delete luôn lỗi đánh giá = bị từ chối; thêm request.resource != null cho từ chối SẠCH (cùng quyết định)
    if (pt.length === 1 && pt[0] === 'write' && /^stamped\(\)/.test(src.slice(dau))) g = 'request.resource != null';
    // + đăng nhập: mọi quy tắc đều cần người dùng (không quy tắc công khai) → khách bị từ chối SẠCH thay vì lỗi 'Null value error (.uid)'
    g = g ? 'request.auth != null && ' + g : 'request.auth != null';
    let d = 0, j = dau, q = null; for (; j < src.length; j++) { const c = src[j]; if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; } if (c === "'" || c === '"') q = c; else if (c === '/' && src[j + 1] === '/') { j = src.indexOf('\n', j); continue; } else if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--; else if (c === ';' && d === 0) break; }
    out += src.slice(i, dau) + g + ' && (' + src.slice(dau, j) + ')'; i = j; re.lastIndex = j; }
  return out + src.slice(i); }
final = thayCap(final);   // GĐ 2.3.5.3: sau các khối thay Q1-R (chuỗi gốc chứa cap('…') chưa gắn mặc định)
if (/\b(capP|capR|cap|capv)\('[\w.]+'(?!, (\(prof\(\)|''))/.test(final)) { console.error('Còn lời gọi cap*() chưa gắn mặc định'); process.exit(1); }
// GĐ 2.3.4.1 – mọi quy tắc create / update / write (trừ Q1-R) phải có dấu thay đổi máy chủ _u == request.time (P0-01: sao lưu gia tăng không bỏ sót)
const Q1 = process.argv.includes('--q1r');
if (!Q1) { const before = final; final = final.replace(/allow (create|update|write)([^:]*): if /g, 'allow $1$2: if stamped() && ');
  const n = (final.match(/if stamped\(\) && /g) || []).length; if (n < 40) { console.error('stamped(): chỉ chèn được ' + n + ' quy tắc ghi – kiểm tra mẫu'); process.exit(1); } void before; }
// --maint: chế độ bảo trì – ĐỌC theo đúng Rules chính, MỌI thao tác GHI bị từ chối (dùng khi chuyển đổi / quay lui)
if (MAINT) final = final.replace(/allow (create|update|delete|write)([^:]*): if /g, 'allow $1$2: if false && ').replace(/allow read, write: if ([^;]*);/g, 'allow read: if $1;\n      allow write: if false;').replace('// BẢN NHÁP GIAI ĐOẠN', '// CHẾ ĐỘ BẢO TRÌ (chỉ đọc) – SINH TỪ BẢN NHÁP GIAI ĐOẠN');
if (CHOTSO) { const n = (final.match(/false && stamped\(\) && \/\*CS\*\/ false && /g) || []).length; if (n !== 2) { console.error('--chotso: cần đúng 2 khối /*CS*/, thấy ' + n); process.exit(1); }
  final = final.replace(/false && stamped\(\) && \/\*CS\*\/ false && /g, 'stamped() && /*CS – chỉ mở trong chế độ chốt sổ*/ ').replace('// CHẾ ĐỘ BẢO TRÌ (chỉ đọc) – SINH TỪ', '// CHẾ ĐỘ CHỐT SỔ (chỉ đọc + lập / ký số dư đợt chốt) – SINH TỪ'); }
final = baoVe(final);
// GĐ 2.3.5.4 – truy cập trường an toàn: (request.)resource.data.X → .get('X', null). Trường thiếu → null (so sánh sai → từ chối SẠCH) thay vì lỗi đánh giá.
// Đối chiếu vi phân (tools/rules-vi-phan.mjs) chứng minh không đổi quyết định – kể cả biểu thức phủ định (!=, !in).
final = final.replace(/\b((?:request\.)?resource\.data)\.([A-Za-z_]\w*)\b(?!\s*\()/g, (m, a, k) => a + ".get('" + k + "', null)");
final = final.replace(/ in ((?:request\.)?resource\.data)\.get\('(\w+)', null\)/g, " in $1.get('$2', [])");   // vế phải của 'in' (danh sách thành viên): thiếu → [] → false (đối chiếu vi phân xác nhận không có dạng phủ định)   // chỗ gọi phương thức danh sách có kiểm 'is list' ngay trong mẫu (giữ nguyên ngữ nghĩa: thiếu trường → từ chối)
if (process.argv.includes("--check")) { const cur = existsSync(target) ? readFileSync(target, 'utf8') : ''; if (cur !== final) { console.error('firestore.rules CHƯA khớp perm-model.js – chạy: node tools/gen-rules.mjs'); process.exit(1); } console.log('firestore.rules khớp perm-model.js'); }
else { writeFileSync(target, final); console.log('Đã sinh ' + target.split('/').pop() + ' từ perm-model.js (' + Object.keys(caps).length + ' hồ sơ, ' + M.CAPDEF.length + ' quyền)'); }
