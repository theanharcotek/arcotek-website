#!/usr/bin/env bash
# KIỂM THỬ FIRESTORE RULES – ARCOTEK GĐ 2.3.4 (Linux / macOS). Chỉ project giả demo-arcotek-*. Tương đương chay-kiem-thu.bat.
set -u; cd "$(dirname "$0")"
command -v node >/dev/null || { echo "[LỖI] Chưa cài Node.js 18+"; exit 5; }
command -v java >/dev/null || { echo "[LỖI] Chưa cài Java 11+"; exit 5; }
[ -d node_modules ] || npm ci --ignore-scripts --no-audit --no-fund || exit 5
npm run check || exit 2
node tools/kiem-tra-admin.mjs || exit 2
node tools/kiem-tra-nhom.mjs || exit 2
node tools/core-unit.mjs || exit 1
npm run test:runner-selftest || { echo "[LỖI] Bộ chạy kiểm thử không đáng tin – DỪNG"; exit 5; }
rm -f ket-qua-tong-hop.json
export JAVA_TOOL_OPTIONS="${JAVA_TOOL_OPTIONS:--Xmx4g -Xss16m}"   # GĐ 2.3.4.3: -Xss16m – thử khắc phục HTTP 500 khi xuất độ phủ N100 (nghi tràn ngăn xếp khi dựng báo cáo biểu thức sâu); [ -f COMMIT.txt ] && export GIT_COMMIT="${GIT_COMMIT:-$(cat COMMIT.txt)}"
[ -d browser/node_modules ] && export RUN_BROWSER=1
unset FIRESTORE_EMULATOR_HOST
node tools/run-suites.mjs 2>&1 | tee ket-qua-kiem-thu.txt; RC=${PIPESTATUS[0]}
[ -f ket-qua-tong-hop.json ] || { echo "[LỖI] Thiếu ket-qua-tong-hop.json"; RC=2; }
[ "$RC" = 0 ] && echo "KẾT QUẢ: TẤT CẢ ĐẠT" || echo "KẾT QUẢ: KHÔNG ĐẠT – mã $RC"
echo "Gửi lại: lan-chay/ (mỗi nhóm: TAP, độ phủ HTML+JSON, ket-qua-nhom.json), ket-qua-tong-hop.json, lap-dong-thoi/, ket-qua-kiem-thu.txt"; exit $RC
