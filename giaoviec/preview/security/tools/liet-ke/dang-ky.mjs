// LIỆT KÊ phép thử KHÔNG cần Emulator: thay 'node:test' bằng mô-đun ghi tên (before/after không chạy). Dùng: node --import ./tools/liet-ke/dang-ky.mjs <tệp test>
import { register } from 'node:module';
register(new URL('./hook.mjs', import.meta.url));
