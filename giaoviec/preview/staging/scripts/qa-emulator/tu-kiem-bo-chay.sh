#!/usr/bin/env bash
# TỰ KIỂM BỘ CHẠY chay-e-2351.sh (không cần Emulator): thay lệnh firebase bằng lệnh GIẢ.
#   T1 pha nguồn E3 thoát 42, pha đích giả "thành công" → bộ chạy PHẢI trả mã ≠ 0 và KHÔNG gọi pha đích
#   T2 hai lần chạy → hai thư mục khác nhau, báo cáo lần 1 không bị ghi đè
#   T3 SHA-256 Rules bản sao == nguồn, firebase.json trỏ Rules TRONG thư mục cấu hình
#   T4 E4 gọi với --project demo-auth-dich
#   T5 không còn "|| true" trong bộ chạy E3 cũ / mới
set -uo pipefail; cd "$(dirname "$0")/.."
T=$(mktemp -d); FAKE="$T/fb-gia.sh"; LOG="$T/goi.log"
cat > "$FAKE" <<'F'
#!/usr/bin/env bash
echo "$*" >> "$GOI_LOG"
case "$*" in *"--pha nguon"*) exit 42;; *) exit 0;; esac
F
chmod +x "$FAKE"; D=0; K=0; ok() { K=$((K+1)); if [ "$1" = 0 ]; then D=$((D+1)); echo "ĐẠT       $2"; else echo "KHÔNG ĐẠT $2"; fi; }
export GOI_LOG="$LOG" LAN_CHAY_GOC="$T/lan" FB="$FAKE"
bash qa-emulator/chay-e-2351.sh E3 > "$T/r1.txt" 2>&1; R1=$?
[ $R1 -ne 0 ] ; ok $? "T1 nguồn thoát 42 → bộ chạy trả mã ≠ 0 (thực tế $R1)"
! grep -q -- "--pha dich" "$LOG"; ok $? "T1 pha đích KHÔNG được gọi khi nguồn lỗi"
sleep 1; bash qa-emulator/chay-e-2351.sh E4 > "$T/r2.txt" 2>&1
N=$(ls "$T/lan" | wc -l); [ "$N" -eq 2 ]; ok $? "T2 hai lần chạy → $N thư mục riêng"
R=$(ls -d "$T/lan"/* | head -1); grep -q "E3-lan1-nguon	42" "$R/ma-thoat.tsv"; ok $? "T2 báo cáo lần 1 còn nguyên (mã 42 ghi lại)"
A=$(awk 'NR==1{print $2}' "$R/rules-sha256.txt"); B=$(awk 'NR==2{print $2}' "$R/rules-sha256.txt"); [ "$A" = "$B" ] && [ "$A" = "$(sha256sum ../../security/firestore.rules | cut -d' ' -f1)" ]; ok $? "T3 SHA-256 Rules bản sao == nguồn"
grep -q '"rules": "firestore.rules"' "$R/cau-hinh/firebase.json" && [ -f "$R/cau-hinh/firestore.rules" ]; ok $? "T3 firebase.json trỏ Rules TRONG thư mục cấu hình"
grep -q -- "--project demo-auth-dich" "$LOG"; ok $? "T4 E4 chạy với --project demo-auth-dich"
! grep -n "|| true" qa-emulator/chay-e-2351.sh full-dr/chay-full-dr-emulator.sh; ok $? "T5 không còn '|| true'"
echo "TỰ KIỂM BỘ CHẠY: $D/$K"; rm -rf "$T"; [ $D -eq $K ]
