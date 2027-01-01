#!/usr/bin/env bash
# HỒI QUY ĐẦY ĐỦ GĐ 2.3.5.2 (không cần Emulator) – mọi kết quả là PASS MÔ PHỎNG (Firestore / Auth / Drive giả lập).
#   bash chay-hoi-quy-235.sh [thư mục kết quả]     (trong staging/scripts; yêu cầu npm ci ở staging/scripts và security/)
set -u; cd "$(dirname "$0")"; OUT="$(realpath -m "${1:-./ket-qua-hoi-quy-2352}")"; mkdir -p "$OUT"; SEC=../../security; TT="$OUT/TOM-TAT.txt"
echo "HỒI QUY GĐ 2.3.5.2 – $(date -u +%FT%TZ) – Node $(node -v) – commit $(git rev-parse --short HEAD 2>/dev/null || cat ../../../../COMMIT.txt 2>/dev/null)" > "$TT"
chay() { local ten="$1"; shift; local t0=$(date +%s); "$@" > "$OUT/$ten.txt" 2>&1; local rc=$?; local tong=$(grep -E "TỔNG|ĐẠT / |TỔNG:|KỊCH BẢN" "$OUT/$ten.txt" | tail -1 | cut -c1-160); echo "$ten | mã $rc | $(( $(date +%s)-t0 ))s | $tong" | tee -a "$TT"; }
# ---- mới GĐ 2.3.5.2 ----
chay mix            node tai-chinh/mix-tests.mjs --json "$OUT/mix.json"
chay fin-gia-tri    node tai-chinh/gia-tri-tests.mjs --json "$OUT/fin.json"
chay nghiep-vu      node tai-chinh/nghiep-vu-tests.mjs --json "$OUT/nghiep-vu.json"
chay quyen          node tai-chinh/quyen-tests.mjs
chay khoa           node khoa-tests.mjs
chay xac-minh       node xac-minh-tests.mjs
chay luu-tru        node luu-tru/luu-tru-tests.mjs
chay tu-kiem-2352   bash qa-emulator/tu-kiem-bo-chay-2352.sh
chay du-bao-2352    node ../../performance/du-bao-2352.mjs --json "$OUT/du-bao-2352.json"
# ---- GĐ 2.3.5.1 ----
chay tai-chinh-p0     node tai-chinh/tai-chinh-tests.mjs
chay tu-kiem-bo-chay  bash qa-emulator/tu-kiem-bo-chay.sh
chay du-bao-2351      node ../../performance/du-bao-2351.mjs --json "$OUT/du-bao-2351.json"
# ---- GĐ 2.3.5 ----
chay duong-dan        node duong-dan-tests.mjs --json "$OUT/duong-dan.json"
chay drive            node drive/drive-tests.mjs --json "$OUT/drive.json"
chay drive-file-lon   node drive/drive-file-lon-tests.mjs --toi-da "${TOI_DA:-100M}" --json "$OUT/drive-file-lon.json"
chay auth             node auth/auth-tests.mjs --json "$OUT/auth.json"
chay kiem-nhom        node kiem-nhom-tests.mjs --json "$OUT/kiem-nhom.json"
chay quan-ly          node quan-ly/quan-ly-tests.mjs --json "$OUT/quan-ly.json"
chay full-dr-sim      node full-dr/full-dr-sim.mjs --json "$OUT/full-dr-sim.json" --bien-ban "$OUT/bien-ban-full-dr-mo-phong.md"
chay staging          node staging-235/staging-tests.mjs
# ---- hồi quy cũ (giữ nguyên kỳ vọng) ----
chay p0-2343          node sao-luu-2343-p0-tests.mjs
chay p1-2343          node sao-luu-2343-p1-tests.mjs
chay sao-luu          node sao-luu-tests.mjs
chay sao-luu-2341     node sao-luu-2341-tests.mjs
chay sao-luu-2342     node sao-luu-2342-tests.mjs
chay sua-loi          node sao-luu-sua-loi-tests.mjs
chay d07              node d07-tests.mjs
chay dr               node dr-tests.mjs
chay kich-ban-200     bash kb200-gia-lap.sh
chay danh-muc         env FIRESTORE_EMULATOR_HOST=127.0.0.1:9 node --import ./gia-lap/dang-ky.mjs danh-muc-tests.mjs
# ---- Rules: liệt kê ca + đơn vị lõi + tự kiểm bộ chạy (chạy Rules thật cần Emulator: security/chay-kiem-thu.sh) ----
( cd "$SEC" && chay rules-check npm run -s check; chay rules-admin node tools/kiem-tra-admin.mjs; chay rules-nhom node tools/kiem-tra-nhom.mjs; chay rules-core node tools/core-unit.mjs; chay rules-selftest npm run -s test:runner-selftest )
echo "XONG – $TT" | tee -a "$TT"
