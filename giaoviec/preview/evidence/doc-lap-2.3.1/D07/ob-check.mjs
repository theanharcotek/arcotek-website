import {checkOpening} from './migrate-lib.mjs';
const items={a:{qty:10,value:500000}};
for(const [kho,ketoan] of [['k1','k2'],['k1','k1'],[undefined,'k2'],['','k2'],['k1',' k1 ']])console.log(JSON.stringify({kho,ketoan,errors:checkOpening({loai:'so-du-dau-ky',items,confirmed:{kho:{uid:kho},ketoan:{uid:ketoan}}},items)}));
