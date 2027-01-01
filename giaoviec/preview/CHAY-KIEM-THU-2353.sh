#!/usr/bin/env bash
# ARCOTEK GĐ 2.3.5.3 – CHẠY KIỂM THỬ (Linux). Dữ liệu giả, project demo-* – không chạm production, không billing.
#   bash CHAY-KIEM-THU-2353.sh            → hồi quy KHÔNG cần Emulator (PASS MÔ PHỎNG)
#   bash CHAY-KIEM-THU-2353.sh emulator   → E1–E5, KB200, MIX, LEGACY trên Firebase Emulator (cần Java 21+) + kiem-ket-qua
set -uo pipefail; cd "$(dirname "$0")"
( cd security && [ -d node_modules ] || npm ci --no-audit --no-fund ) || exit 1
( cd staging/scripts && [ -d node_modules ] || npm ci --no-audit --no-fund ) || exit 1
if [ "${1:-}" = "emulator" ]; then shift; exec bash staging/scripts/qa-emulator/chay-e-2353.sh "$@"; fi
bash staging/scripts/chay-hoi-quy-2353.sh "$(pwd)/ket-qua-hoi-quy-2353"
RC=0; grep -q "| mã [1-9]" ket-qua-hoi-quy-2353/TOM-TAT.txt && RC=1
echo "KẾT QUẢ: $RC (0 = mọi bộ mã 0) – $(pwd)/ket-qua-hoi-quy-2353/TOM-TAT.txt"; exit $RC
