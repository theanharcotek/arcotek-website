#!/usr/bin/env bash
# BỘ CHẠY KIỂM THỬ EMULATOR GĐ 2.3.5.1 (E1–E5, KB200, E3 hai lần độc lập). Chạy trong staging/scripts. Cần Java 21+, Node 22, npm ci (security + staging/scripts).
#   bash qa-emulator/chay-e-2351.sh [E1 E2 E3 E4 E5 KB200 | TAT-CA]      (mặc định TAT-CA)
# Sửa so với 2.3.5 (phát hiện QA):
#   • Rules KHÔNG còn trỏ ra ngoài thư mục cấu hình: mỗi lần chạy SAO CHÉP security/firestore.rules vào <lần chạy>/cau-hinh/ + sinh firebase.json cạnh nó,
#     KIỂM SHA-256 bản sao == nguồn (ghi vào rules-sha256.txt); lệch → dừng mã 20.
#   • KHÔNG nuốt lỗi bằng "hoặc true": mọi pha ghi mã thoát thật (PIPESTATUS); E3 pha NGUỒN lỗi → KHÔNG chạy pha ĐÍCH, bộ chạy trả mã ≠ 0.
#   • Mỗi lần chạy một thư mục riêng lan-chay-2351/<giờ>-<pid>/ – không ghi đè báo cáo cũ.
#   • E4 chạy với --project demo-auth-dich (REST Auth dùng project mặc định của phiên).
#   • Biến FB cho phép thay lệnh firebase (chỉ dùng cho tự kiểm bộ chạy: qa-emulator/tu-kiem-bo-chay.sh).
set -uo pipefail
cd "$(dirname "$0")/.."
SC="$PWD"; SEC="$(cd ../../security && pwd)"
FB="${FB:-npx --no-install firebase}"
GOC="${LAN_CHAY_GOC:-$SC/lan-chay-2351}"
RUN="$GOC/$(date +%Y%m%d-%H%M%S)-$$"
[ -e "$RUN" ] && { echo "Thư mục lần chạy đã tồn tại – không ghi đè: $RUN"; exit 21; }
mkdir -p "$RUN/cau-hinh"
PHA=("$@"); [ ${#PHA[@]} -eq 0 ] && PHA=(TAT-CA); [ "${PHA[0]}" = "TAT-CA" ] && PHA=(E1 E2 E3 E4 E5 KB200)
# --- cấu hình theo lần chạy: Rules nằm TRONG thư mục cấu hình ---
cp "$SEC/firestore.rules" "$RUN/cau-hinh/firestore.rules"
S1=$(sha256sum "$SEC/firestore.rules" | cut -d' ' -f1); S2=$(sha256sum "$RUN/cau-hinh/firestore.rules" | cut -d' ' -f1)
printf 'nguon  %s  %s\nban-sao  %s  %s\n' "$S1" "$SEC/firestore.rules" "$S2" "$RUN/cau-hinh/firestore.rules" > "$RUN/rules-sha256.txt"
[ "$S1" = "$S2" ] || { echo "SHA-256 Rules LỆCH – dừng"; exit 20; }
cat > "$RUN/cau-hinh/firebase.json" <<'JSON'
{ "firestore": { "rules": "firestore.rules" },
  "emulators": { "firestore": { "host": "127.0.0.1", "port": 8197 }, "auth": { "host": "127.0.0.1", "port": 9197 }, "ui": { "enabled": false }, "singleProjectMode": false } }
JSON
CFG="$RUN/cau-hinh/firebase.json"
git -C "$SC" rev-parse HEAD > "$RUN/commit.txt" 2>/dev/null || echo "không có git" > "$RUN/commit.txt"
printf 'pha\tma_thoat\tbat_dau\tket_thuc\n' > "$RUN/ma-thoat.tsv"
TONG=0
ghi() { printf '%s\t%s\t%s\t%s\n' "$1" "$2" "$3" "$(date -Iseconds)" >> "$RUN/ma-thoat.tsv"; [ "$2" -ne 0 ] && TONG=1; echo "== $1: mã $2"; }
chay() { # chay <tên> <lệnh...>  – log riêng, mã thoát thật
  local ten="$1"; shift; local t0; t0=$(date -Iseconds)
  ( "$@" ) > "$RUN/$ten.log" 2>&1; local rc=$?
  grep -iE "1000 expressions|maximum of 1000|expression.*limit" "$RUN/$ten.log" >> "$RUN/canh-bao-1000-bieu-thuc.txt" 2>/dev/null
  ghi "$ten" "$rc" "$t0"; return $rc; }
e3() { # 2 phiên riêng, nguồn lỗi → KHÔNG chạy đích
  local nhan="$1" OUT="$RUN/$1"; mkdir -p "$OUT"
  if chay "$nhan-nguon" $FB emulators:exec --config "$CFG" --project demo-arcotek-nguon --only firestore,auth "node full-dr/full-dr-emulator.mjs --pha nguon --thu-muc \"$OUT\""; then
    chay "$nhan-dich" $FB emulators:exec --config "$CFG" --project demo-arcotek-dich --only firestore,auth "node full-dr/full-dr-emulator.mjs --pha dich --thu-muc \"$OUT\""
  else echo "$nhan: PHA NGUỒN LỖI – KHÔNG chạy pha đích" | tee "$OUT/DUNG-PHA-DICH.txt"; ghi "$nhan-dich" 99 "$(date -Iseconds)"; fi; }
for P in "${PHA[@]}"; do case "$P" in
  E1) chay E1 bash -c "cd '$SEC' && bash chay-kiem-thu.sh" ;;
  E2) chay E2 $FB emulators:exec --config "$CFG" --only firestore --project demo-2343 "node qa-emulator/p0-p1-emulator.mjs --thu-muc \"$RUN/E2-qa-out\"" ;;
  E3) e3 E3-lan1; e3 E3-lan2 ;;   # hai phiên độc lập, thư mục riêng
  E4) chay E4 $FB emulators:exec --config "$CFG" --project demo-auth-dich --only firestore,auth "node qa-emulator/auth-emulator.mjs" ;;
  E5) chay E5 $FB emulators:exec --config "$CFG" --project demo-arcotek-staging --only firestore,auth "bash -c 'node staging-235/seed-staging.mjs --project demo-arcotek-staging --kho-lien-ket \"$RUN/E5-lk\" --ghi --xac-nhan demo-arcotek-staging && node staging-235/seed-staging.mjs --project demo-arcotek-staging --kho-lien-ket \"$RUN/E5-lk\" --ghi --xac-nhan demo-arcotek-staging; test \$? -eq 3'" ;;
  KB200) chay KB200 $FB emulators:exec --config "$CFG" --only firestore --project demo-arcotek-saoluu "node kich-ban-200.mjs" ;;
  *) echo "Pha không hợp lệ: $P"; ghi "$P" 2 "$(date -Iseconds)" ;;
esac; done
( cd "$RUN" && find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS )
echo "KẾT QUẢ: $( [ $TONG -eq 0 ] && echo 'MỌI PHA MÃ 0' || echo 'CÓ PHA LỖI' ) · thư mục $RUN"; exit $TONG
