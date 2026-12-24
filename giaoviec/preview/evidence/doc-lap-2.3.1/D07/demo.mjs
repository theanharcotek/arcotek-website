import {initializeApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {snapshot} from './snapshot-lib.mjs';
import fs from 'node:fs';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8088') throw Error('demo only');
const db=getFirestore(initializeApp({projectId:'demo-arcotek'}));
if(process.argv[2]==='seed'){
for (const [k,d] of Object.entries({
'items/a':{qty:10,price:50000},'stock_moves/b':{type:'in',total:500000,items:[{itemId:'a',qty:10,price:50000}]},'users/u':{role:'staff',active:true},'projects/p':{team:{pm:'u'}},'tasks/f':{kind:'form',formType:'mua',completedAt:1,form:{total:500000,data:{items:[{sl:'10',gia:'50.000'}]}}}}))await db.doc(k).set(d)
}else{
await db.doc('item_costs/a').update({value:400000});
fs.writeFileSync('value.json',JSON.stringify(await snapshot(db)));
await db.doc('item_costs/a').update({value:500000});
await db.doc('projects/p').update({'team.pm':'v'});
fs.writeFileSync('nested.json',JSON.stringify(await snapshot(db)));
}
await db.terminate();
