// Chạy 1 nhóm phép thử trong Emulator do firebase emulators:exec khởi động riêng cho nhóm này (gọi từ run-suites.mjs). node tools/chay-nhom.mjs <spec.json>
import { readFileSync } from 'node:fs'; import { execGroup } from './nhom-lib.mjs';
const spec = JSON.parse(readFileSync(process.argv[2], 'utf8')), host = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const g = await execGroup(spec, host); process.exit(g.maThoat === 0 ? 0 : 1);
