#!/usr/bin/env bash
# THỬ SAO LƯU → KHÔI PHỤC trên Firestore EMULATOR (dữ liệu giả lập) – GĐ 2.3.4. KHÔNG dùng với dữ liệu thật.
# Chạy kịch bản bắt buộc 200 vật tư bằng các lệnh thật (sao-luu.mjs, xoa-quan-tri.mjs, khoi-phuc.mjs) và KIỂM ĐỘC LẬP: sai bất kỳ tài liệu nào → mã ≠ 0.
# Cần: Node ≥ 18, Java ≥ 11, npm ci (đã có package-lock.json). Rules của bản sao lưu lấy từ ../../security (gói đầy đủ) hoặc ../rules (gói staging).
set -u; cd "$(dirname "$0")"
[ -d node_modules ] || npm ci --ignore-scripts --no-audit --no-fund || exit 1
export JAVA_TOOL_OPTIONS="${JAVA_TOOL_OPTIONS:--Xmx4g}"
npx firebase emulators:exec --only firestore --project demo-arcotek-saoluu --config ./firebase.d07.json "node kich-ban-200.mjs"; RC=$?
echo "KẾT QUẢ KỊCH BẢN 200 VẬT TƯ (Emulator): mã $RC (0 = mọi kiểm tra đạt)"; exit $RC
