#!/usr/bin/env bash
# Diễn tập liên tục R0–R5 (+R9) trên Firestore EMULATOR – dữ liệu giả lập, project demo. KHÔNG dùng với dữ liệu thật.
# Cần: Java 11+, Node 18+, npm ci trong thư mục này; Rules lấy từ ../../security (kho mã) hoặc ../rules (gói staging-plan).
set -u; cd "$(dirname "$0")"; P=demo-arcotek-drill
npx firebase emulators:exec --only firestore --project $P --config ./firebase.d07.json "node drill-seed.mjs --project $P && node drill-r1-r5.mjs --project $P"; RC=$?
echo "KẾT QUẢ DIỄN TẬP R0–R5: mã $RC (0 = đạt) – bằng chứng trong drill-ket-qua/"; exit $RC
