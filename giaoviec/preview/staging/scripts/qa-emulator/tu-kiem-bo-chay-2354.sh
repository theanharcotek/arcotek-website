#!/usr/bin/env bash
# TỰ KIỂM BỘ CHẠY chay-e-2354.sh + kiem-ket-qua.mjs (không cần Emulator) – 16 tình huống không hợp lệ phải bị nhận diện + 1 đối chứng hợp lệ phải ĐẠT.
set -uo pipefail; cd "$(dirname "$0")/.."
T=$(mktemp -d); FB_GIA="node $PWD/qa-emulator/tu-kiem/fb-gia.mjs"; D=0; K=0
ok() { K=$((K+1)); if [ "$1" = 0 ]; then D=$((D+1)); echo "ĐẠT       $2"; else echo "KHÔNG ĐẠT $2"; fi; }
chay() { local kb="$1"; shift; rm -rf "$T/$kb"; FAKE_KB="$kb" GOI_LOG="$T/$kb.goi" LAN_CHAY_GOC="$T/$kb" FB="$FB_GIA" PHA_TIMEOUT="${TO:-60}" bash qa-emulator/chay-e-2354.sh "$@" > "$T/$kb.out" 2>&1; echo $?; }
loi() { node -e "const j=require(process.argv[1]);process.exit(j.loi.some(l=>l.loai===process.argv[2])?0:1)" "$(ls -d "$T/$1"/*/ | head -1)ket-qua-tong-hop.json" "$2"; }
r=$(chay tot E1 E2 E3 E4 E5 KB200 MIX LEGACY BANG-CHUNG DIEN-TAP CHINH-THUC LAP); [ "$r" = 0 ]; ok $? "T0 đối chứng hợp lệ (mọi pha đủ ca, đủ biên bản) → ĐẠT (mã $r)"
r=$(chay nguon42 E3); [ "$r" != 0 ] && ! grep -q -- "--pha dich" "$T/nguon42.goi" && loi nguon42 nguon-loi; ok $? "T1 nguồn mã 42, đích 0 → KHÔNG ĐẠT, pha đích không được gọi"
r=$(chay thieu-bao-cao E3); [ "$r" != 0 ] && loi thieu-bao-cao thieu-bien-ban-dich; ok $? "T2 thiếu tệp biên bản đích (mã 0) → KHÔNG ĐẠT"
r=$(chay thieu-ca E1); [ "$r" != 0 ] && loi thieu-ca thieu-ca; ok $? "T3 thiếu 1 ca (1.072/1.073 gốc) → KHÔNG ĐẠT"
R4=$(ls -d "$T/tot"/*/ | head -1); cp -r "$R4" "$T/sha"; echo "// sua" >> "$T/sha/cau-hinh/firestore.rules"; node qa-emulator/kiem-ket-qua.mjs "$T/sha" --pha E2 > /dev/null 2>&1; r=$?; [ "$r" != 0 ] && node -e "process.exit(require('$T/sha/ket-qua-tong-hop.json').loi.some(l=>l.loai==='sai-sha-rules')?0:1)"; ok $? "T4 sai SHA-256 Rules → KHÔNG ĐẠT"
r=$(chay emu-chua-chay E2); [ "$r" != 0 ] && loi emu-chua-chay emulator-chua-chay; ok $? "T5 Emulator chưa chạy → KHÔNG ĐẠT"
r=$(TO=2 chay qua-thoi-gian E2); [ "$r" != 0 ] && loi qua-thoi-gian qua-thoi-gian; ok $? "T6 quá thời gian (timeout 2 giây) → KHÔNG ĐẠT"
r=$(chay bo-qua E1); [ "$r" != 0 ] && loi bo-qua ca-bo-qua; ok $? "T7 một ca bị bỏ qua (SKIP) → KHÔNG ĐẠT"
rm -rf "$T/ngat"; ( FAKE_KB=ngat LAN_CHAY_GOC="$T/ngat" FB="$FB_GIA" bash qa-emulator/chay-e-2354.sh E2 > "$T/ngat.out" 2>&1 ) & P=$!; sleep 2; pkill -TERM -P $P 2>/dev/null; kill -TERM $P 2>/dev/null; wait $P; r=$?
[ "$r" != 0 ] && [ -f "$(ls -d "$T/ngat"/*/ | head -1)BI-NGAT" ]; ok $? "T8 bị ngắt giữa chừng (SIGTERM) → mã $r, có dấu BI-NGAT, không ĐẠT"
r=$(chay sai-project E4); [ "$r" != 0 ] && loi sai-project sai-project; ok $? "T9 sai project (E4 chạy vào demo-auth-nguon) → KHÔNG ĐẠT"
r=$(chay dich-khong-trong E3); [ "$r" != 0 ] && loi dich-khong-trong dich-khong-trong; ok $? "T10 dữ liệu đích không trống → KHÔNG ĐẠT"
r=$(chay seed3 E5); [ "$r" != 0 ] && loi seed3 seed-lan-dau-khong-phai-0 && [ ! -f "$(ls -d "$T/seed3"/*/ | head -1)E5-seed2.rc" ]; ok $? "T11 seed lần đầu mã 3 → KHÔNG ĐẠT ngay, không chạy lần 2"
r=$(chay tran1000 E1); [ "$r" != 0 ] && loi tran1000 vuot-tran-1000-trong-log; ok $? "T13 ca XANH nhưng log chạm trần 1.000 biểu thức → KHÔNG ĐẠT (soát mọi log)"
! grep -n "|| true\b" qa-emulator/chay-e-2354.sh | grep -v "curl" > /dev/null; ok $? "T12 không nuốt lỗi bằng '|| true' (trừ tải báo cáo độ phủ)"
r=$(chay thieu-nhom E1); [ "$r" != 0 ] && loi thieu-nhom thieu-tap-nhom; ok $? "T14 một nhóm tài chính không sinh TAP (hết bộ nhớ) → KHÔNG ĐẠT"
r=$(chay trung-nhom E1); [ "$r" != 0 ] && loi trung-nhom ca-trung; ok $? "T15 một ca xuất hiện ở 2 nhóm tài chính → KHÔNG ĐẠT (không đếm trùng)"
r=$(chay loi-danh-gia E1); [ "$r" != 0 ] && loi loi-danh-gia loi-danh-gia-chua-giai-thich; ok $? "T16 ca xanh nhưng log có lỗi đánh giá chưa giải thích → KHÔNG ĐẠT"
rm -rf "$T/nguoc"; r=$(NHOM_THU_TU=nguoc chay nguoc E1); [ "$r" = 0 ] && grep -q "4:" "$(ls -d "$T/nguoc"/*/ | head -1)E1/thu-tu-nhom-tai-chinh.txt" && [ "$(head -c 40 "$(ls -d "$T/nguoc"/*/ | head -1)E1/thu-tu-nhom-tai-chinh.txt" | grep -o '4:')" = "4:" ]; ok $? "T17 đảo thứ tự 4 nhóm tài chính → vẫn ĐẠT đủ 1.094 (không phụ thuộc thứ tự)"
echo "TỰ KIỂM BỘ CHẠY 2.3.5.4: $D/$K"; rm -rf "$T"; [ $D -eq $K ]
