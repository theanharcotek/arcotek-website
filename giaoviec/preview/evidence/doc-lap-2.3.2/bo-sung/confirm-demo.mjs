import {initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {doc,setDoc} from 'firebase/firestore';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {loadOpening,obHashes,checkOpening} from '../p/scripts/migrate-lib.mjs';
const req=createRequire(new URL('../p/scripts/package.json',import.meta.url));
const {initializeApp}=req('firebase-admin/app'), {getFirestore}=req('firebase-admin/firestore');
const projectId='demo-arcotek-signoff';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8094');
const env=await initializeTestEnvironment({projectId,firestore:{host:'127.0.0.1',port:8094,rules:readFileSync('firestore.rules','utf8')}});
const db=getFirestore(initializeApp({projectId}));
try {
const ac={kho:'kho',ketoan:'kt',bgd:'bgd'},client={};
for (const [r,profile] of Object.entries(ac)) {
 await db.doc('users/'+r).set({active:true,profile,grants:{}});
 client[r]=env.authenticatedContext(r).firestore();
}
const cutoff=Date.now()-10000,items={ong:{qty:8,value:160000},van:{qty:1,value:300000}};
const ob={cutoff,items,status:'cho-ky',createdBy:'ketoan',at:Date.now()};Object.assign(ob,obHashes(ob));
await setDoc(doc(client.ketoan,'opening_balance','demo'),ob);
for (const r of Object.keys(ac)) {
 await setDoc(doc(client[r],'opening_balance','demo','sign',r),{uid:r,hash:r==='kho'?ob.hashQty:ob.hash,at:Date.now(),evidenceSha:'e'.repeat(64)});
 const O=await loadOpening(db,'demo'), errors=checkOpening(O,items);
 console.log(r,JSON.stringify(errors));assert.equal(errors.length, r==='kho'?2:r==='ketoan'?1:0);
}
const x=await loadOpening(db,'demo');
console.log('PASS: 3 signers via SDK, then admin read and checkOpening');
const reversed=structuredClone(x);reversed.signs.ketoan.at=cutoff+10;
console.log('Unit only: accounting before warehouse, checkOpening errors:', JSON.stringify(checkOpening(reversed,items)));
await db.doc('stock_moves/late').set({createdAt:Date.now()});
const errors=checkOpening(await loadOpening(db,'demo'),items);
console.log('After stock move',JSON.stringify(errors));assert.equal(errors.length,1);
} finally {await env.cleanup();await db.terminate();}
