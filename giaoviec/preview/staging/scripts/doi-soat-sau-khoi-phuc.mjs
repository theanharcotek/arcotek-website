// ĐỐI SOÁT NGHIỆP VỤ SAU KHÔI PHỤC (GĐ 2.3.4.1) – CHỈ ĐỌC, KHÔNG SỬA. So CSDL ĐÃ KHÔI PHỤC với NGUỒN ĐỘC LẬP (không phải tệp sao lưu):
//   node doi-soat-sau-khoi-phuc.mjs --dich <project đã khôi phục> --nguon <project nguồn tại mốc | tệp nguon.json (ảnh chụp / bản xuất)>
// Diễn tập: nguồn = project Emulator gốc (đã dừng ghi tại mốc). Khôi phục thật: nguồn = bản xuất / sổ sách đã chốt (tệp JSON {đường dẫn: dữ liệu}).
// Báo cáo: doi-soat-<dich>-<thời điểm>.json / .csv: mã B-xx, đường dẫn, đối tượng, giá trị đúng, giá trị khôi phục, mức độ, nguyên nhân, đề xuất xử lý.
// Mã thoát: 0 không sai lệch · 6 có sai lệch (KHÔNG tự sửa – nhất là tài chính / kho: người có thẩm quyền quyết định) · 1 tham số.
import { initializeApp, applicationDefault } from 'firebase-admin/app'; import { getFirestore, FieldPath } from 'firebase-admin/firestore';
import { readFileSync, writeFileSync, existsSync } from 'node:fs'; import { readAllDocs } from './sao-luu-lib.mjs'; import { kiemNoiTai, soVoiNguon, tongHop } from './doi-soat-lib.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, D = arg('--dich'), S = arg('--nguon');
if (!D || !S) { console.error('Cần --dich và --nguon'); process.exit(1); }
const open = (id, name) => getFirestore(initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: id } : { projectId: id, credential: applicationDefault() }, name));
const dst = await readAllDocs(open(D, 'dich'), { FieldPath });
const src = existsSync(S) ? { map: new Map(Object.entries(JSON.parse(readFileSync(S, 'utf8')))), C: { total: 0 } } : await readAllDocs(open(S, 'nguon'), { FieldPath });
const ds = [...kiemNoiTai(dst.map), ...soVoiNguon(src.map, dst.map)];
const stamp = new Date().toISOString().replace(/[:.]/g, '-'), base = `doi-soat-${D}-${stamp}`;
writeFileSync(base + '.json', JSON.stringify({ dich: D, nguon: S, luotDoc: dst.C.total + src.C.total, tongHop: tongHop(ds), saiLech: ds }, null, 1));
writeFileSync(base + '.csv', 'ma,duong_dan,doi_tuong,gia_tri_dung,gia_tri_khoi_phuc,muc_do,nguyen_nhan,de_xuat\n' + ds.map(x => [x.ma, x.duongDan, x.doiTuong, JSON.stringify(x.dung), JSON.stringify(x.khoiPhuc), x.mucDo, x.nguyenNhan, x.deXuat]
  .map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n') + '\n');
console.log(`Đối soát ${D} ↔ ${S}: ${ds.length} sai lệch ${JSON.stringify(tongHop(ds))} · ${dst.C.total + src.C.total} lượt đọc · báo cáo ${base}.json / .csv`);
process.exit(ds.length ? 6 : 0);
