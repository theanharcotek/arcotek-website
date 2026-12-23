const D = window.__db || (window.__db = {docs:{}, ls:[]});
const DEL = {__del:true};
export const deleteField = () => DEL;
export const arrayUnion = (...v) => ({__au:v}); export const arrayRemove = (...v) => ({__ar:v});
export const getFirestore = () => ({});
export const doc = (db,...p) => ({path:p.join('/'), id:p[p.length-1]});
export const collection = (db,...p) => ({col:p.join('/')});
export const where = (f,op,v) => ({f,op,v});
export const orderBy=(f,d)=>({ob:f,dir:d}); export const limit=n=>({lim:n});
export const query = (c,...cs) => ({col:c.col, w:cs.find(x=>x.op), ob:cs.find(x=>x.ob), lim:cs.find(x=>x.lim)});
const cp = o => JSON.parse(JSON.stringify(o));
const snapDoc = path => { const d=D.docs[path]; return {id:path.split('/').pop(), exists:()=>!!d, data:()=>d?cp(d):undefined}; };
const qDocs = q => { const n=q.col.split('/').length+1; let ks=Object.keys(D.docs).filter(k=>k.startsWith(q.col+'/') && k.split('/').length===n)
  .filter(k=>!q.w || (q.w.op==='in' ? q.w.v.includes(D.docs[k][q.w.f]) : (D.docs[k][q.w.f]||[]).includes(q.w.v)));
  if(q.ob) ks.sort((a,b)=>((D.docs[a][q.ob.ob]||0)-(D.docs[b][q.ob.ob]||0))*(q.ob.dir==='desc'?-1:1));
  if(q.lim) ks=ks.slice(0,q.lim.lim); return ks.map(snapDoc); };
const UID = () => (window.__autoUser || {}).uid;
const RL = (op, ref, data) => { if (!window.__rules) return true; const ok = window.__rules(op, ref.col || ref.path, { data, q: ref, old: ref.path ? D.docs[ref.path] : null }, UID()); if (!ok) (window.__denied || (window.__denied = [])).push(op + ' ' + (ref.col || ref.path)); return ok; };
const DENY = () => Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
const notify = () => D.ls.forEach(l=>setTimeout(()=>l.f(),0));
export function onSnapshot(ref,next,err){ if(!RL(ref.col?'list':'get',ref)){ setTimeout(()=>err&&err(DENY()),0); return ()=>{}; } const f = ()=> ref.col ? next({docs:qDocs(ref)}) : next(snapDoc(ref.path)); const l={f}; D.ls.push(l); setTimeout(f,0); return ()=>{D.ls=D.ls.filter(x=>x!==l)}; }
export async function getDocs(ref){ if(!RL('list',ref)) throw DENY(); const docs=qDocs(ref); return {docs, size:docs.length, empty:!docs.length}; }
export async function getDoc(r){ if(!RL('get',r)) throw DENY(); return snapDoc(r.path); }
function val(old, v){ if(v===DEL) return undefined; if(v&&v.__au){ const a=(old||[]).slice(); v.__au.forEach(x=>{if(!a.includes(x))a.push(x)}); return a;} if(v&&v.__ar) return (old||[]).filter(x=>!v.__ar.includes(x)); return cp(v); }
function apply(path,data,create){ const d=D.docs[path]; if(!d && !create) throw Object.assign(new Error('nf'),{code:'not-found'}); const o=d||{}; for(const k in data){ const ps=k.split('.'); let t=o; for(let i=0;i<ps.length-1;i++){ t[ps[i]]=t[ps[i]]||{}; t=t[ps[i]]; } const l=ps[ps.length-1]; const nv=val(t[l],data[k]); if(nv===undefined) delete t[l]; else t[l]=nv; } D.docs[path]=o; }
export async function setDoc(r,data,opt){ if(!RL('write',r,data)) throw DENY(); if(opt&&opt.merge) apply(r.path,data,true); else D.docs[r.path]=cp(data); notify(); }
export async function updateDoc(r,data){ if(!RL('update',r,data)) throw DENY(); apply(r.path,data); notify(); }
export async function deleteDoc(r){ if(!RL('delete',r)) throw DENY(); delete D.docs[r.path]; notify(); }
export function writeBatch(){ const ops=[]; return {set:(r,d)=>ops.push(['s',r,d]), update:(r,d)=>ops.push(['u',r,d]), commit:async()=>{ window.__pendingWrites=Object.fromEntries(ops.filter(o=>o[0]==='s').map(([t,r,d])=>[r.path,d])); const bad=ops.some(([t,r,d])=>!RL(t==='s'?'write':'update',r,d)); window.__pendingWrites=null; if(bad) throw DENY(); ops.forEach(([t,r,d])=> t==='s'? D.docs[r.path]=cp(d) : apply(r.path,d)); notify();}}; }
export async function runTransaction(db,fn){ const ops=[]; await fn({get:async r=>snapDoc(r.path), update:(r,d)=>ops.push(['u',r,d]), set:(r,d)=>ops.push(['s',r,d])}); window.__pendingWrites=Object.fromEntries(ops.filter(o=>o[0]==='s').map(([t,r,d])=>[r.path,d])); const bad=ops.some(([t,r,d])=>!RL(t==='s'?'write':'update',r,d)); window.__pendingWrites=null; if(bad) throw DENY(); ops.forEach(([t,r,d])=> t==='s'? D.docs[r.path]=cp(d) : apply(r.path,d)); notify(); }
