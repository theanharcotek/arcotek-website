#!/usr/bin/env bash
# Diễn tập D-07 trên Firestore EMULATOR: thiếu số dư → chặn; số dư bị sửa sau ký → chặn; ngắt giữa chừng → chạy tiếp; chạy lại → 0 thao tác; đối soát.
# Cần: Java 11+, firestore emulator (firebase-tools tải về), npm ci trong thư mục này. KHÔNG dùng với dữ liệu thật.
set -u; cd "$(dirname "$0")"; export FIRESTORE_EMULATOR_HOST=127.0.0.1:8088; P=demo-arcotek; rm -f snapshot-*-$P.json migrate-state-$P.json so-du-da-ky-$P.json ke-hoach-*.json
npx firebase emulators:exec --only firestore --project $P --config ./firebase.d07.json 'bash -c "
  set -u; R=0; t(){ echo \"== \$1\"; }
  node d07-emulator-demo.mjs seed || R=1
  t \"1. Thiếu số dư đầu kỳ → phải từ chối (mã 3)\"; node migrate-2.3.mjs --project '$P' --apply; [ \$? -eq 3 ] || { echo SAI; R=1; }
  t \"2. Số dư bị sửa sau khi ký → phải từ chối\"; node d07-emulator-demo.mjs tamper; node migrate-2.3.mjs --project '$P' --so-du-id ob1 --apply; [ \$? -eq 3 ] || { echo SAI; R=1; }
  t \"3. Số dư hợp lệ, ngắt trước lô 1\"; node d07-emulator-demo.mjs sign; MIGRATE_FAIL_AT_BATCH=1 node migrate-2.3.mjs --project '$P' --so-du-id ob1 --apply; [ \$? -ne 0 ] || { echo SAI-KHONG-NGAT; R=1; }
  t \"4. Chạy tiếp → hoàn tất\"; node migrate-2.3.mjs --project '$P' --so-du-id ob1 --apply || R=1
  t \"5. Chạy lại → 0 thao tác\"; node migrate-2.3.mjs --project '$P' --so-du-id ob1 --apply | tee lan5.log; grep -q \": 0 thực thể\" lan5.log || { echo SAI; R=1; }
  t \"6. Đối soát D-07\"; node doi-soat-migration.mjs snapshot-truoc-'$P'.json snapshot-sau-'$P'.json so-du-da-ky-'$P'.json || R=1
  exit \$R"' ; RC=$?
echo "KẾT QUẢ D-07 EMULATOR: mã $RC (0 = đạt)"; exit $RC
