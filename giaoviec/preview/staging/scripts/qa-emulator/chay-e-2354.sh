#!/usr/bin/env bash
# BỘ CHẠY KIỂM THỬ EMULATOR GĐ 2.3.5.4 (dựa trên 2.3.5.3) – E1 E2 E3(×2, đối chiếu hai chiều) E4 E5 KB200 MIX LEGACY BANG-CHUNG DIEN-TAP CHINH-THUC LAP. Chạy trong staging/scripts. Cần Java 21+, Node 22, npm ci (security + staging/scripts).
# Không đăng nhập Firebase thật: mọi project là demo-*, Emulator chỉ nghe 127.0.0.1.
#   bash qa-emulator/chay-e-2354.sh [E1 E2 E3 E4 E5 KB200 MIX LEGACY BANG-CHUNG DIEN-TAP CHINH-THUC LAP | TAT-CA]
# GĐ 2.3.5.3: E1 = 1.073 ca GỐC (gồm 29 ca tài chính 2.3.5.2) + 21 ca MỚI (TCH-DC-C, TCH-CP-*, TCH-SD-*) báo riêng; MỌI dòng log chạm trần 1.000 biểu thức (kể cả ca xanh) = FAIL;
#   CHINH-THUC = tools/run-suites.mjs (đủ bộ, độ phủ, mã thoát 0–6); LAP = tools/repeat-concurrency.mjs (M1–M4 ×10); BANG-CHUNG = cổng xác minh bằng chứng tài chính trên Emulator; DIEN-TAP = 2 lần mất toàn bộ (Admin).
# Bằng chứng mỗi lần chạy (thư mục riêng lan-chay-2352/<giờ>-<pid>/, không ghi đè):
#   moi-truong.json (commit từ git hoặc COMMIT.txt, Node, Java, Firebase CLI, phiên bản Emulator, hệ điều hành, giờ bắt đầu/kết thúc) · sha256-nguon.txt (Rules, mô hình quyền, tệp kiểm thử, công cụ)
#   · rules-sha256.txt (bản sao Rules TRONG thư mục cấu hình == nguồn) · ma-thoat.tsv (pha, mã, bắt đầu, kết thúc) · log từng pha · E1/*.tap · E1/tai-chinh-log/{cho-phep,tu-choi}.jsonl
#   · E1/do-phu-*.html · canh-bao-1000-bieu-thuc.txt · ket-qua-tong-hop.json (kiem-ket-qua.mjs – máy đọc được) · SHA256SUMS
# GĐ 2.3.5.4: nhóm tài chính (50 ca) CHIA 4 PHIÊN Emulator riêng (tránh hết bộ nhớ ở 47/50 như QA 2.3.5.3) bằng --test-name-pattern, thứ tự nhóm có thể đảo/xáo (NHOM_THU_TU=nguoc|xao) –
#   kết quả không phụ thuộc thứ tự; mỗi nhóm một thư mục cấu hình + SHA-256 Rules + commit (cau-hinh-sha.tsv). Lỗi đánh giá (QUYEN_LOI_DANH_GIA) chưa giải thích = FAIL.
# Biến: FB (lệnh firebase – chỉ thay khi tự kiểm), PHA_TIMEOUT (giây, mặc định 2700), LAN_CHAY_GOC.
set -uo pipefail
cd "$(dirname "$0")/.."
SC="$PWD"; SEC="$(cd ../../security && pwd)"
FB="${FB:-npx --no-install firebase}"; TO="${PHA_TIMEOUT:-2700}"
GOC="${LAN_CHAY_GOC:-$SC/lan-chay-2354}"; RUN="$GOC/$(date +%Y%m%d-%H%M%S)-$$"
[ -e "$RUN" ] && { echo "Thư mục lần chạy đã tồn tại – không ghi đè: $RUN"; exit 21; }
mkdir -p "$RUN/cau-hinh" "$RUN/E1/tai-chinh-log"
PHA=("$@"); [ ${#PHA[@]} -eq 0 ] && PHA=(TAT-CA); [ "${PHA[0]}" = "TAT-CA" ] && PHA=(E1 E2 E3 E4 E5 KB200 MIX LEGACY BANG-CHUNG DIEN-TAP CHINH-THUC LAP)
trap 'echo "bị ngắt lúc $(date -Iseconds) (tín hiệu)" > "$RUN/BI-NGAT"; echo "BỊ NGẮT – kết quả KHÔNG hợp lệ: $RUN"; exit 130' INT TERM
# ---- cấu hình theo lần chạy: Rules TRONG thư mục cấu hình + kiểm SHA ----
cp "$SEC/firestore.rules" "$RUN/cau-hinh/firestore.rules"
S1=$(sha256sum "$SEC/firestore.rules" | cut -d' ' -f1); S2=$(sha256sum "$RUN/cau-hinh/firestore.rules" | cut -d' ' -f1)
printf 'nguon %s %s\nban-sao %s %s\n' "$S1" "$SEC/firestore.rules" "$S2" "$RUN/cau-hinh/firestore.rules" > "$RUN/rules-sha256.txt"
[ "$S1" = "$S2" ] || { echo "SHA-256 Rules LỆCH – dừng"; exit 20; }
cat > "$RUN/cau-hinh/firebase.json" <<'JSON'
{ "firestore": { "rules": "firestore.rules" },
  "emulators": { "firestore": { "host": "127.0.0.1", "port": 8197 }, "auth": { "host": "127.0.0.1", "port": 9197 }, "ui": { "enabled": false }, "singleProjectMode": false } }
JSON
CFG="$RUN/cau-hinh/firebase.json"
# ---- môi trường + commit (git, hoặc COMMIT.txt khi chạy từ ZIP ngoài Git) ----
CM=$(git -C "$SC" rev-parse HEAD 2>/dev/null) || CM=""; NGUON_CM="git"
if [ -z "$CM" ]; then for f in "$SC/../../../../COMMIT.txt" "$SC/../../COMMIT.txt" "$SEC/COMMIT.txt"; do [ -f "$f" ] && { CM=$(grep -oE '[0-9a-f]{40}' "$f" | head -1); NGUON_CM="COMMIT.txt ($f)"; break; }; done; fi
JV=$(java -version 2>&1 | head -1 | tr -d '"' || echo "không có"); FBV=$($FB --version 2>/dev/null | tail -1 || echo "không rõ")
node -e "require('fs').writeFileSync(process.argv[1], JSON.stringify({ commit: process.argv[2] || 'khong-ro', nguonCommit: process.argv[3], node: process.version, java: process.argv[4], firebaseCli: process.argv[5], heDieuHanh: process.platform + ' ' + require('os').release(), batDau: new Date().toISOString(), pha: process.argv[6].split(' ') }, null, 1))" "$RUN/moi-truong.json" "$CM" "$NGUON_CM" "$JV" "$FBV" "${PHA[*]}"
( cd "$SC/../.." && find security/firestore.rules security/firestore.rules.* security/model security/*.test.mjs security/tools staging/scripts/*.mjs staging/scripts/tai-chinh staging/scripts/qa-emulator staging/scripts/full-dr staging/scripts/auth -type f \( -name '*.mjs' -o -name '*.js' -o -name '*.rules*' -o -name '*.sh' -o -name '*.json' \) ! -path '*/node_modules/*' 2>/dev/null | sort | xargs sha256sum ) > "$RUN/sha256-nguon.txt"
printf 'pha\tma_thoat\tbat_dau\tket_thuc\n' > "$RUN/ma-thoat.tsv"
printf 'cau_hinh\ttep_rules\tsha256\tcommit\n' > "$RUN/cau-hinh-sha.tsv"; printf '%s\t%s\t%s\t%s\n' CHUNG firestore.rules "$S1" "$CM" >> "$RUN/cau-hinh-sha.tsv"
ghi() { printf '%s\t%s\t%s\t%s\n' "$1" "$2" "$3" "$(date -Iseconds)" >> "$RUN/ma-thoat.tsv"; echo "== $1: mã $2"; }
chay() { local ten="$1"; shift; local t0; t0=$(date -Iseconds)
  timeout "$TO" "$@" > "$RUN/$ten.log" 2>&1; local rc=$?
  grep -hiE "maximum of 1000 expressions" "$RUN/$ten.log" | sed "s/^/[$ten] /" >> "$RUN/canh-bao-1000-bieu-thuc.txt" 2>/dev/null
  grep -oE "cloud-firestore-emulator-v[0-9.]+" "$RUN/$ten.log" | head -1 >> "$RUN/phien-ban-emulator.txt" 2>/dev/null
  ghi "$ten" "$rc" "$t0"; return $rc; }
e1() { for f in rules.test.mjs rules.q1r.test.mjs rules.maint.test.mjs rules.concurrency.test.mjs rules.chotso.test.mjs rules.xoa.test.mjs rules.ketnoi.test.mjs rules.danhmuc.test.mjs rules.theodoi.test.mjs rules.trangthai.test.mjs rules.n100.test.mjs; do
    local RF="firestore.rules"; case "$f" in rules.q1r*) RF="firestore.rules.q1r";; rules.maint*) RF="firestore.rules.maint";; rules.chotso*) RF="firestore.rules.chotso";; esac
    local D="$RUN/E1/cfg-$f"; mkdir -p "$D"; cp "$SEC/$RF" "$D/$RF"; [ "$(sha256sum < "$SEC/$RF")" = "$(sha256sum < "$D/$RF")" ] || { ghi "E1-$f" 20 "$(date -Iseconds)"; continue; }
    sed "s#\"rules\": \"firestore.rules\"#\"rules\": \"$RF\"#" "$CFG" > "$D/firebase.json"
    printf '%s\t%s\t%s\t%s\n' "E1-$f" "$RF" "$(sha256sum < "$D/$RF" | cut -d' ' -f1)" "$CM" >> "$RUN/cau-hinh-sha.tsv"
    chay "E1-$f" $FB emulators:exec --config "$D/firebase.json" --only firestore --project "demo-e1-${f//./-}" \
      "bash -c 'cd \"$SEC\" && TCH_LOG_DIR=\"$RUN/E1/tai-chinh-log\" node --test --test-concurrency=1 --test-reporter=tap $f > \"$RUN/E1/$f.tap\"; rc=\$?; curl -s --noproxy \"*\" \"http://127.0.0.1:8197/emulator/v1/projects/demo-arcotek-taichinh:ruleCoverage.html\" > \"$RUN/E1/do-phu-$f.html\" || true; exit \$rc'"
  done
  # ---- tài chính: 4 nhóm, mỗi nhóm một phiên Emulator + thư mục cấu hình riêng ----
  local NH=("1:^TCH-(M-|L|W)" "2:^TCH-(R-|DC-)" "3:^TCH-(E3|CP-|SD-M-)" "4:^TCH-SD-R-")
  case "${NHOM_THU_TU:-xuoi}" in nguoc) NH=("${NH[3]}" "${NH[2]}" "${NH[1]}" "${NH[0]}");; xao) mapfile -t NH < <(printf '%s\n' "${NH[@]}" | shuf);; esac
  echo "thứ tự nhóm tài chính: ${NH[*]}" > "$RUN/E1/thu-tu-nhom-tai-chinh.txt"
  for x in "${NH[@]}"; do local n="${x%%:*}" pat="${x#*:}" f=rules.taichinh.test.mjs RF=firestore.rules
    local D="$RUN/E1/cfg-$f-nhom$n"; mkdir -p "$D"; cp "$SEC/$RF" "$D/$RF"; [ "$(sha256sum < "$SEC/$RF")" = "$(sha256sum < "$D/$RF")" ] || { ghi "E1-$f-nhom$n" 20 "$(date -Iseconds)"; continue; }
    sed "s#\"rules\": \"firestore.rules\"#\"rules\": \"$RF\"#" "$CFG" > "$D/firebase.json"
    printf '%s\t%s\t%s\t%s\n' "E1-$f-nhom$n" "$RF" "$(sha256sum < "$D/$RF" | cut -d' ' -f1)" "$CM" >> "$RUN/cau-hinh-sha.tsv"
    chay "E1-$f-nhom$n" $FB emulators:exec --config "$D/firebase.json" --only firestore --project "demo-e1-taichinh-n$n" \
      "bash -c 'cd \"$SEC\" && TCH_LOG_DIR=\"$RUN/E1/tai-chinh-log/nhom$n\" node --test --test-concurrency=1 --test-reporter=tap --test-name-pattern=\"$pat\" $f > \"$RUN/E1/$f.nhom$n.tap\"'"
  done; }
e3() { local nhan="$1" OUT="$RUN/$1"; mkdir -p "$OUT"
  if chay "$nhan-nguon" $FB emulators:exec --config "$CFG" --project demo-arcotek-nguon --only firestore,auth "node full-dr/full-dr-emulator.mjs --pha nguon --thu-muc \"$OUT\""; then
    [ -f "$OUT/bien-ban-emulator-nguon.json" ] || echo "THIẾU biên bản nguồn" >> "$OUT/LOI.txt"
    chay "$nhan-dich" $FB emulators:exec --config "$CFG" --project demo-arcotek-dich --only firestore,auth "node full-dr/full-dr-emulator.mjs --pha dich --thu-muc \"$OUT\""
  else echo "$nhan: PHA NGUỒN LỖI – KHÔNG chạy pha đích" | tee "$OUT/DUNG-PHA-DICH.txt"; ghi "$nhan-dich" 99 "$(date -Iseconds)"; fi; }
e5() { local L="$RUN/E5-lk" t0; t0=$(date -Iseconds)
  # GĐ 2.3.5.2: HAI LẦN SEED KIỂM RIÊNG trong CÙNG một phiên Emulator – lần 1 bắt buộc 0; lần 1 ≠ 0 → FAIL ngay (không chạy lần 2); lần 2 bắt buộc 3.
  timeout "$TO" $FB emulators:exec --config "$CFG" --project demo-arcotek-staging --only firestore,auth \
    "bash -c 'export ARCOTEK_KHOA_AUTH=${ARCOTEK_KHOA_AUTH:-khoa-thu-e5-2354-arcotek}; node staging-235/seed-staging.mjs --project demo-arcotek-staging --kho-lien-ket \"$L\" --ghi --xac-nhan demo-arcotek-staging > \"$RUN/E5-seed1.log\" 2>&1; r1=\$?; echo \$r1 > \"$RUN/E5-seed1.rc\"; if [ \$r1 -ne 0 ]; then exit 41; fi; node staging-235/seed-staging.mjs --project demo-arcotek-staging --kho-lien-ket \"$L\" --ghi --xac-nhan demo-arcotek-staging > \"$RUN/E5-seed2.log\" 2>&1; echo \$? > \"$RUN/E5-seed2.rc\"; exit 0'" > "$RUN/E5.log" 2>&1
  local rc=$?; local s1; s1=$(cat "$RUN/E5-seed1.rc" 2>/dev/null || echo 98); ghi "E5-seed1" "$s1" "$t0"
  if [ "$s1" = "0" ]; then ghi "E5-seed2" "$(cat "$RUN/E5-seed2.rc" 2>/dev/null || echo 98)" "$t0"; else echo "E5: seed lần đầu mã $s1 – FAIL, không chạy lần 2" | tee "$RUN/E5-DUNG.txt"; fi
  [ $rc -eq 124 ] && ghi "E5-timeout" 124 "$t0"; return 0; }
for P in "${PHA[@]}"; do case "$P" in
  E1) e1 ;;
  E2) chay E2 $FB emulators:exec --config "$CFG" --only firestore --project demo-2343 "node qa-emulator/p0-p1-emulator.mjs --thu-muc \"$RUN/E2-qa-out\"" ;;
  E3) e3 E3-lan1; e3 E3-lan2 ;;
  E4) chay E4 $FB emulators:exec --config "$CFG" --project demo-auth-dich --only firestore,auth "node qa-emulator/auth-emulator.mjs" ;;
  E5) e5 ;;
  KB200) chay KB200 $FB emulators:exec --config "$CFG" --only firestore --project demo-arcotek-saoluu "node kich-ban-200.mjs" ;;
  MIX) chay MIX $FB emulators:exec --config "$CFG" --only firestore --project demo-mix "node tai-chinh/mix-tests.mjs --emulator --json \"$RUN/MIX.json\"" ;;
  LEGACY) mkdir -p "$RUN/LEGACY"; chay LEGACY $FB emulators:exec --config "$CFG" --only firestore,auth --project demo-legacy-dich "node qa-emulator/legacy-emulator.mjs --thu-muc \"$RUN/LEGACY\"" ;;
  BANG-CHUNG) chay BANG-CHUNG $FB emulators:exec --config "$CFG" --only firestore --project demo-bang-chung "node tai-chinh/bang-chung-emulator.mjs --json \"$RUN/BANG-CHUNG.json\"" ;;
  DIEN-TAP) chay DIEN-TAP $FB emulators:exec --config "$CFG" --only firestore --project demo-dt1-nguon "node full-dr/dien-tap-hai-lan-mo-phong.mjs --emulator --json \"$RUN/DIEN-TAP.json\"" ;;
  CHINH-THUC) chay CHINH-THUC $FB emulators:exec --config "$CFG" --only firestore --project demo-arcotek-chinh "bash -c 'cd \"$SEC\" && GIT_COMMIT=$CM node tools/run-suites.mjs; rc=\$?; L=\$(ls -dt lan-chay/*/ 2>/dev/null | head -1); [ -n \"\$L\" ] && cp -r \"\$L\" \"$RUN/CHINH-THUC-bao-cao\"; exit \$rc'" ;;
  LAP) chay LAP $FB emulators:exec --config "$CFG" --only firestore --project demo-arcotek-lap "bash -c 'cd \"$SEC\" && node tools/repeat-concurrency.mjs \${REPEAT_N:-10}; rc=\$?; [ -d lap-dong-thoi ] && cp -r lap-dong-thoi \"$RUN/LAP-bao-cao\"; exit \$rc'" ;;
  *) echo "Pha không hợp lệ: $P"; ghi "$P" 2 "$(date -Iseconds)" ;;
esac; done
node -e "const f=process.argv[1],j=JSON.parse(require('fs').readFileSync(f));j.ketThuc=new Date().toISOString();require('fs').writeFileSync(f,JSON.stringify(j,null,1))" "$RUN/moi-truong.json"
node qa-emulator/kiem-ket-qua.mjs "$RUN" --pha "$(IFS=,; echo "${PHA[*]}")"; TONG=$?
( cd "$RUN" && find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS )
echo "KẾT QUẢ: $( [ $TONG -eq 0 ] && echo 'ĐẠT' || echo 'KHÔNG ĐẠT' ) · $RUN"; exit $TONG
