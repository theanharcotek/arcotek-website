import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
for(const f of ['snapshot-sau-demo-arcotek.json','value.json','nested.json']){
 const r=spawnSync(process.execPath,['doi-soat-migration.mjs','d07-du-lieu/after/snapshot-truoc-demo-arcotek.json','d07-du-lieu/after/'+f],{encoding:'utf8',cwd:fileURLToPath(new URL('.',import.meta.url))});
 const ok=r.status===(f.startsWith('snapshot')?0:1)&&!r.stderr&&r.stdout.includes(f.startsWith('snapshot')?'ĐẠT –':'KHÔNG ĐẠT –');
 console.log(ok?'PASS':'FAIL', f,r.stdout.trim().split('\n').at(-1)); if(!ok)process.exitCode=1;
}
