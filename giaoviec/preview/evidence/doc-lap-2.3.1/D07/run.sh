set -e
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8088
java -XX:ActiveProcessorCount=2 -Xmx512m -jar ../../../gd23/em.jar --host 127.0.0.1 --port 8088 --websocket_port 9166 --project_id demo-arcotek > java2.log 2>&1 &
pid=$!
trap 'kill $pid' EXIT
sleep 3
node demo.mjs seed
echo '{"loai":"so-du-dau-ky","items":{"a":{"qty":10,"value":500000}},"confirmed":{"kho":{"uid":"k1"},"ketoan":{"uid":"k2"}}}' > ob.json
node migrate-2.3.mjs --project demo-arcotek --apply || echo "Missing opening exit $?"
node migrate-2.3.mjs --project demo-arcotek --so-du ob.json
for i in 1 2;do node migrate-2.3.mjs --project demo-arcotek --so-du ob.json --apply;done
node demo.mjs change
for f in snapshot-sau-demo-arcotek.json value.json nested.json;do echo "$f"; node doi-soat-migration.mjs snapshot-truoc-demo-arcotek.json "$f" ob.json || echo "exit $?";done
