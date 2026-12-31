#!/usr/bin/env bash
# DIỄN TẬP MẤT TOÀN BỘ HỆ THỐNG TRÊN EMULATOR THẬT – 2 PHIÊN RIÊNG (GĐ 2.3.5). Phiên 1: nguồn → sao lưu → TẮT Emulator (dữ liệu nguồn mất theo).
# Phiên 2: Emulator MỚI, TRỐNG (không import) → khôi phục + đối chiếu + đăng nhập + Rules + khôi phục lần hai. Cần Java 21+, Node 22, npm ci trong staging/scripts.
#   bash full-dr/chay-full-dr-emulator.sh [thư mục kết quả]      (chạy trong staging/scripts)
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="$(realpath -m "${1:-./full-dr-emulator-out}")"; mkdir -p "$OUT"
FB="npx --no-install firebase"; CFG="full-dr/firebase.full-dr.json"
echo "== PHIÊN 1: NGUỒN ==" | tee "$OUT/chay.log"
$FB emulators:exec --config "$CFG" --project demo-arcotek-nguon --only firestore,auth \
  "node full-dr/full-dr-emulator.mjs --pha nguon --thu-muc \"$OUT\"" 2>&1 | tee -a "$OUT/chay.log" || true
echo "== Emulator nguồn ĐÃ TẮT – PHIÊN 2: ĐÍCH MỚI, TRỐNG ==" | tee -a "$OUT/chay.log"
$FB emulators:exec --config "$CFG" --project demo-arcotek-dich --only firestore,auth \
  "node full-dr/full-dr-emulator.mjs --pha dich --thu-muc \"$OUT\"" 2>&1 | tee -a "$OUT/chay.log"
