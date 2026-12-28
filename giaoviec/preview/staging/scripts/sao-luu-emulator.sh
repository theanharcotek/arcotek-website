#!/usr/bin/env bash
# Thử SAO LƯU → KHÔI PHỤC trên Firestore EMULATOR (dữ liệu giả lập). KHÔNG dùng với dữ liệu thật.
# 1) dữ liệu mẫu  2) sao lưu toàn bộ  3) sửa / xóa / thêm  4) sao lưu gia tăng  5) khôi phục chạy thử + ghi vào cùng project (giữ giao dịch sau mốc)
# 6) khôi phục vào project TRỐNG khác và so số tài liệu.
set -u; cd "$(dirname "$0")"; P=demo-arcotek-saoluu; Q=demo-arcotek-khoiphuc; export SAO_LUU_KHOA="khoa-thu-emulator"
npx firebase emulators:exec --only firestore --project $P --config ./firebase.d07.json "bash -c '
  set -e; rm -rf sao-luu-thu
  node drill-seed.mjs --project $P --items 200
  node sao-luu.mjs --project $P --kieu full --thu-muc sao-luu-thu --rules ../../security/firestore.rules
  node -e \"import(\\\"firebase-admin/app\\\").then(async a=>{const {getFirestore}=await import(\\\"firebase-admin/firestore\\\");a.initializeApp({projectId:\\\"$P\\\"});const db=getFirestore();await db.doc(\\\"tasks/t1\\\").update({title:\\\"sửa sau mốc\\\",updatedAt:Date.now()+86400e3});await db.doc(\\\"tasks/tnew\\\").set({title:\\\"mới\\\",updatedAt:Date.now()});await db.doc(\\\"items/a0001\\\").delete();})\"
  sleep 1; node sao-luu.mjs --project $P --kieu incr --thu-muc sao-luu-thu
  node khoi-phuc.mjs --project $P --thu-muc sao-luu-thu
  node khoi-phuc.mjs --project $P --thu-muc sao-luu-thu --ghi
  node khoi-phuc.mjs --project $Q --thu-muc sao-luu-thu --khac-project --ghi
'"; RC=$?
echo "KẾT QUẢ THỬ SAO LƯU / KHÔI PHỤC EMULATOR: mã $RC (0 = chạy hết các bước; đọc ke-hoach-khoi-phuc-*.json để đối chiếu)"; exit $RC
