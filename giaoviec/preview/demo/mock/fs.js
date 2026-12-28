const D = window.__db || (window.__db = {docs:{}, ls:[]});
const DEL = {__del:true};
export const deleteField = () => DEL;
const STS = '__SERVER_TS__'; export const serverTimestamp = () => STS;   // thời gian máy chủ (giả lập: số ms lúc ghi)
const fixTs = o => { if (o === STS) return Date.now(); if (o && typeof o === 'object') for (const k in o) o[k] = fixTs(o[k]); return o; };
export class FieldPath { constructor(...s) { this.s = s; } } export const increment = n => ({__inc:n}); export const arrayUnion = (...v) => ({__au:v}); export const arrayRemove = (...v) => ({__ar:v});
export const getFirestore = () => ({});
export const doc = (db,...p) => ({path:p.join('/'), id:p[p.length-1]});
export const collection = (db,...p) => ({col:p.join('/')});
export const where = (f,op,v) => ({f,op,v});
export const orderBy=(f,d)=>({ob:f,dir:d}); export const limit=n=>({lim:n}); export const startAfter=snap=>({sa:snap}); export const startAt=v=>({st:v}); export const endAt=v=>({en:v});
export const query = (c,...cs) => ({col:c.col, w:cs.find(x=>x.op), ws:cs.filter(x=>x.op), ob:cs.find(x=>x.ob), lim:cs.find(x=>x.lim), sa:cs.find(x=>x.sa), st:cs.find(x=>'st' in x), en:cs.find(x=>'en' in x)});
const cp = o => JSON.parse(JSON.stringify(o));
const snapDoc = path => { const d=D.docs[path]; return {id:path.split('/').pop(), exists:()=>!!d, data:()=>d?cp(d):undefined}; };
const qDocs = q => { const n=q.col.split('/').length+1; let ks=Object.keys(D.docs).filter(k=>k.startsWith(q.col+'/') && k.split('/').length===n)
  .filter(k=>(q.ws||(q.w?[q.w]:[])).every(w=>{ const x=D.docs[k][w.f]; return w.op==='in' ? w.v.includes(x) : w.op==='not-in' ? (x!==undefined && x!==null && !w.v.includes(x)) : w.op==='array-contains' ? (x||[]).includes(w.v) : w.op==='==' ? x===w.v : w.op==='>=' ? x>=w.v : w.op==='<=' ? x<=w.v : w.op==='<' ? (x!==undefined && x!==null && x<w.v) : w.op==='>' ? (x!==undefined && x!==null && x>w.v) : true; }));
  if(q.ob && (q.st||q.en)) ks=ks.filter(k=>{ const x=D.docs[k][q.ob.ob]; if(x===undefined||x===null) return false; return (!q.st||String(x)>=String(q.st.st)) && (!q.en||String(x)<=String(q.en.en)); });
  if(q.ob) ks.sort((a,b)=>((D.docs[a][q.ob.ob]||0)-(D.docs[b][q.ob.ob]||0))*(q.ob.dir==='desc'?-1:1));
  if(q.sa){ const i=ks.findIndex(k=>k.split('/').pop()===q.sa.sa.id); if(i>=0) ks=ks.slice(i+1); }
  if(q.lim) ks=ks.slice(0,q.lim.lim); return ks.map(snapDoc); };
const UID = () => (window.__autoUser || {}).uid;
const RL = (op, ref, data) => { if (!window.__rules) return true; const ok = window.__rules(op, ref.col || ref.path, { data, q: ref, old: ref.path ? D.docs[ref.path] : null }, UID()); if (!ok) (window.__denied || (window.__denied = [])).push(op + ' ' + (ref.col || ref.path)); return ok; };
const DENY = () => Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
const notify = () => D.ls.forEach(l=>setTimeout(()=>l.f(),0));
window.__reads = window.__reads || { n: 0, log: [] }; const CNT = (k, n) => { window.__reads.n += n; window.__reads.log.push([k, n]); };
export function onSnapshot(ref,next,err){ if(!RL(ref.col?'list':'get',ref)){ setTimeout(()=>err&&err(DENY()),0); return ()=>{}; } const seen={}; const f = ()=> { if (ref.col) { const ds=qDocs(ref); let c=0; ds.forEach(d=>{ const j=JSON.stringify(D.docs[(ref.col)+'/'+d.id]); if(seen[d.id]!==j){ seen[d.id]=j; c++; } }); CNT('L '+ref.col, Math.max(c, Object.keys(seen).length?0:1)); next({docs:ds}); } else { const j=JSON.stringify(D.docs[ref.path]); if(seen._!==j){ seen._=j; CNT('L '+ref.path,1); } next(snapDoc(ref.path)); } }; const l={f}; D.ls.push(l); setTimeout(f,0); return ()=>{D.ls=D.ls.filter(x=>x!==l)}; }
export async function getDocs(ref){ if(!RL('list',ref)) throw DENY(); const docs=qDocs(ref); CNT('Q '+ref.col, docs.length||1); return {docs, size:docs.length, empty:!docs.length}; }
export async function getCountFromServer(ref){ if(!RL('list',ref)) throw DENY(); const n=qDocs({...ref,lim:null}).length; CNT('C '+ref.col, Math.max(1,Math.ceil(n/1000))); return { data:()=>({count:n}) }; }
export const getDocFromServer = (...a) => getDoc(...a);
export const disableNetwork = async () => { window.__offline = true; }; export const enableNetwork = async () => { window.__offline = false; };
export async function getDoc(r){ if (window.__offline) throw Object.assign(new Error('Failed to get document because the client is offline.'), { code: 'unavailable' }); if(!RL('get',r)) throw DENY(); CNT('G '+r.path,1); return snapDoc(r.path); }
function val(old, v){ if(v===DEL) return undefined; if(v&&v.__inc!==undefined) return (+old||0)+v.__inc; if(v===STS) return Date.now(); if(v&&v.__au){ const a=(old||[]).slice(); v.__au.forEach(x=>{if(!a.includes(x))a.push(x)}); return a;} if(v&&v.__ar) return (old||[]).filter(x=>!v.__ar.includes(x)); return cp(v); }
function apply(path,data,create){ const d=D.docs[path]; if(!d && !create) throw Object.assign(new Error('nf'),{code:'not-found'}); const o=d||{}; for(const k in data){ const ps=k.split('.'); let t=o; for(let i=0;i<ps.length-1;i++){ t[ps[i]]=t[ps[i]]||{}; t=t[ps[i]]; } const l=ps[ps.length-1]; const nv=val(t[l],data[k]); if(nv===undefined) delete t[l]; else t[l]=nv; } D.docs[path]=o; }
export async function setDoc(r,data,opt){ if(!RL('write',r,data)) throw DENY(); if(opt&&opt.merge) apply(r.path,data,true); else D.docs[r.path]=fixTs(cp(data)); notify(); }
export async function updateDoc(r,data){ if(!RL('update',r,data)) throw DENY(); apply(r.path,data); notify(); }
export async function deleteDoc(r){ if(!RL('delete',r)) throw DENY(); delete D.docs[r.path]; notify(); }
const PEND = ops => { const P={}; ops.forEach(([t,r,d,o])=>{ if(t==='x') P[r.path]=null; else if(t==='s' && !(o&&o.merge)) P[r.path]=cp(d); else { const b=cp(P[r.path]||D.docs[r.path]||{}); for(const k in d){ if(d[k]===DEL) delete b[k]; else b[k]=cp(d[k]); } P[r.path]=b; } }); return P; };
export function writeBatch(){ const ops=[]; return {set:(r,d,o)=>ops.push(['s',r,d,o]), update:(r,d)=>ops.push(['u',r,d]), delete:r=>ops.push(['x',r]), commit:async()=>{ window.__pendingWrites=PEND(ops); const bad=ops.some(([t,r,d])=>!RL(t==='s'?'write':t==='x'?'delete':'update',r,d)); window.__pendingWrites=null; if(bad) throw DENY(); ops.forEach(([t,r,d,o])=> t==='x' ? delete D.docs[r.path] : t==='s' ? (o&&o.merge ? apply(r.path,d,true) : D.docs[r.path]=fixTs(cp(d))) : apply(r.path,d)); notify();}}; }
export async function runTransaction(db,fn){ if (window.__offline) throw Object.assign(new Error('client is offline'), { code: 'unavailable' }); const ops=[]; const res = await fn({get:async r=>{ if (window.__readHold && (window.__readHoldPath ? r.path.endsWith(window.__readHoldPath) : /\/lines\//.test(r.path))) { const h=window.__readHold; window.__readHold=null; await h; } return snapDoc(r.path); }, update:(r,d)=>ops.push(['u',r,d]), set:(r,d)=>ops.push(['s',r,d])}); window.__pendingWrites=PEND(ops); const bad=ops.some(([t,r,d])=>!RL(t==='s'?'write':'update',r,d)); window.__pendingWrites=null; if(bad) throw DENY(); ops.forEach(([t,r,d])=> t==='s'? D.docs[r.path]=fixTs(cp(d)) : apply(r.path,d)); notify(); if (window.__afterCommitHold && ops.length) { const h=window.__afterCommitHold; window.__afterCommitHold=null; await h; } return res; }
