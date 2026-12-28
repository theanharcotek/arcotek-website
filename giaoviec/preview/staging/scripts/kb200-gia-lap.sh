#!/usr/bin/env bash
# Kịch bản đầu-cuối 35 bước (kich-ban-200.mjs) bằng LỆNH THẬT trên firebase-admin GIẢ LẬP (không cần Emulator / Java). Kết quả = PASS MÔ PHỎNG.
set -u; cd "$(dirname "$0")"; T=$(mktemp -d); H=$(pwd)
( cd "$T" && SAO_LUU_KHOA=khoa-thu-gia-lap GIA_LAP_TEP="$T/gl.json" FIRESTORE_EMULATOR_HOST=127.0.0.1:9 KB_NODE_ARGS="--import $H/gia-lap/dang-ky.mjs" node --import "$H/gia-lap/dang-ky.mjs" "$H/kich-ban-200.mjs" ); RC=$?
echo "Thư mục chạy: $T · mã $RC"; exit $RC
