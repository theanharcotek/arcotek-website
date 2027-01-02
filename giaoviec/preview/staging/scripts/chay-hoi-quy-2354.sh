#!/usr/bin/env bash
# HỒI QUY ĐẦY ĐỦ GĐ 2.3.5.4 (không cần Emulator) – mọi kết quả là PASS MÔ PHỎNG (Firestore / Auth / Drive giả lập).
#   bash chay-hoi-quy-2354.sh [thư mục kết quả]     (trong staging/scripts; yêu cầu npm ci ở staging/scripts và security/)
set -u; cd "$(dirname "$0")"; OUT="$(realpath -m "${1:-./ket-qua-hoi-quy-2354}")"; mkdir -p "$OUT"; SEC=../../security; TT="$OUT/TOM-TAT.txt"
echo "HỒI QUY GĐ 2.3.5.4 – $(date -u +%FT%TZ) – Node $(node -v) – commit $(git rev-parse --short HEAD 2>/dev/null || cat ../../../../COMMIT.txt 2>/dev/null)" > "$TT"
chay() { local ten="$1"; shift; local t0=$(date +%s); "$@" > "$OUT/$ten.txt" 2>&1; local rc=$?; local tong=$(grep -E "TỔNG|ĐẠT / |TỔNG:|KỊCH BẢN" "$OUT/$ten.txt" | tail -1 | cut -c1-160); echo "$ten | mã $rc | $(( $(date +%s)-t0 ))s | $tong" | tee -a "$TT"; }
# ---- mới GĐ 2.3.5.4 ---- (Firestore giả lập: mỗi lần chạy một tệp trạng thái MỚI – GIA_LAP_TEP)
gl() { local T; T=$(mktemp -u /tmp/gia-lap-XXXXXX.json); GIA_LAP_TEP="$T" FIRESTORE_EMULATOR_HOST=127.0.0.1:1 node --import ./gia-lap/dang-ky.mjs "$@"; local rc=$?; rm -f "$T"; return $rc; }
chay tai-hien-p1      node ../../security/tools/tai-hien-p1.mjs
chay rules-vi-phan    node ../../security/tools/kiem-vi-phan-tat-ca.mjs
chay rules-chi-phi    node ../../security/tools/rules-cost.mjs ../../security/firestore.rules --so-sanh ../../security/baseline/rules-2353/firestore.rules --json "$OUT/rules-chi-phi.json"
chay khoi-phuc-ngan-sach node khoi-phuc-ngan-sach-tests.mjs --json "$OUT/khoi-phuc-ngan-sach.json"
chay va-chuoi         node --max-old-space-size=8000 va-chuoi-tests.mjs --quy-mo "${QUY_MO_VC:-75720}" --json "$OUT/va-chuoi.json"
chay tu-kiem-2354     bash qa-emulator/tu-kiem-bo-chay-2354.sh
chay du-bao-2354      bash -c "node ../../performance/du-bao-2354.mjs --json \"$OUT/du-bao-2354.json\" --mo-phong \"$OUT/va-chuoi.json\" > \"$OUT/du-bao-2354.md\" && echo TỔNG: đã lập dự báo 2354"
# ---- GĐ 2.3.5.3 ----
chay tai-hien-2353    gl qa-emulator/tai-hien-2353.mjs
chay bang-chung       node tai-chinh/bang-chung-tests.mjs --json "$OUT/bang-chung.json"
chay bang-chung-gia   gl tai-chinh/bang-chung-emulator.mjs --json "$OUT/bang-chung-gia.json"
chay tim-kiem         gl qa-emulator/tim-kiem-mo-phong.mjs
chay dien-tap-2-lan   gl full-dr/dien-tap-hai-lan-mo-phong.mjs --json "$OUT/dien-tap.json"
chay mat-tep-drive    node full-dr/mat-tep-drive-tests.mjs --json "$OUT/mat-tep-drive.json"
chay xac-minh-lich   node quan-ly/xac-minh-lich-tests.mjs
chay tu-kiem-2353     bash qa-emulator/tu-kiem-bo-chay-2353.sh
chay du-bao-2353      node ../../performance/du-bao-2353.mjs --json "$OUT/du-bao-2353.json"
# ---- GĐ 2.3.5.2 ----
chay mix            node tai-chinh/mix-tests.mjs --json "$OUT/mix.json"
chay fin-gia-tri    node tai-chinh/gia-tri-tests.mjs --json "$OUT/fin.json"
chay nghiep-vu      node tai-chinh/nghiep-vu-tests.mjs --json "$OUT/nghiep-vu.json"
chay quyen          node tai-chinh/quyen-tests.mjs
chay khoa           node khoa-tests.mjs
chay xac-minh       node xac-minh-tests.mjs
chay luu-tru        node luu-tru/luu-tru-tests.mjs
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
