#!/usr/bin/env bash
# ARCOTEK GĐ 2.3.5.1 – CHẠY KIỂM THỬ (Linux). Dữ liệu giả, project demo-* – không chạm production.
#   bash CHAY-KIEM-THU-2351.sh            → hồi quy KHÔNG cần Emulator (PASS MÔ PHỎNG)
#   bash CHAY-KIEM-THU-2351.sh emulator   → E1–E5 + KB200 + E3 hai lần trên Firebase Emulator (cần Java 21+)
set -uo pipefail; cd "$(dirname "$0")"
( cd security && [ -d node_modules ] || npm ci --no-audit --no-fund ) || exit 1
( cd staging/scripts && [ -d node_modules ] || npm ci --no-audit --no-fund ) || exit 1
if [ "${1:-}" = "emulator" ]; then shift; exec bash staging/scripts/qa-emulator/chay-e-2351.sh "$@"; fi
exec bash staging/scripts/chay-hoi-quy-2351.sh "$(pwd)/ket-qua-hoi-quy-2351"
