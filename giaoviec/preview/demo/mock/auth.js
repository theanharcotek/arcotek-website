const G = window.__fb || (window.__fb = {accounts:{}, n:0});
export function getAuth(app){ app.__auth = app.__auth || {app, currentUser: window.__autoUser ? {uid:window.__autoUser.uid,email:window.__autoUser.email,getIdToken:async()=>'tok'} : null, ls:[]}; return app.__auth; }
const fire = a => a.ls.forEach(cb => setTimeout(()=>cb(a.currentUser),0));
const mk = (uid,e) => ({uid,email:e,getIdToken:async()=>'tok'});
export function onAuthStateChanged(a, cb){ a.ls.push(cb); setTimeout(()=>cb(a.currentUser),0); return ()=>{}; }
export async function signInWithEmailAndPassword(a,e,p){ const u=G.accounts[e]; if(!u||u.pw!==p){const er=new Error('x');er.code='auth/invalid-credential';throw er;} a.currentUser=mk(u.uid,e); fire(a); return {user:a.currentUser}; }
export async function createUserWithEmailAndPassword(a,e,p){ if(G.accounts[e]){const er=new Error('x');er.code='auth/email-already-in-use';throw er;} const uid='u'+(++G.n); G.accounts[e]={uid,pw:p}; a.currentUser=mk(uid,e); fire(a); return {user:a.currentUser}; }
export async function signOut(a){ a.currentUser=null; fire(a); }
export async function setPersistence(){}; export const inMemoryPersistence={};
export async function sendPasswordResetEmail(){}
export async function updatePassword(u,p){ G.accounts[u.email].pw=p; }
export async function reauthenticateWithCredential(){}
export const EmailAuthProvider={credential:(e,p)=>({e,p})};
