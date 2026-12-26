// Firestore en memoria para pruebas: nada sale del navegador.
const G = globalThis.__FS || (globalThis.__FS = {docs:new Map(), subs:new Set(), n:0, log:[]});
const key = (c, id) => c + '/' + id;
const snapDoc = (c, id) => { const d = G.docs.get(key(c, id)); return {id, exists:() => !!d, data:() => d ? JSON.parse(JSON.stringify(d)) : undefined, ref:{c, id, path:key(c, id)}}; };
const inCol = c => [...G.docs.keys()].filter(k => k.startsWith(c + '/') && k.slice(c.length + 1).indexOf('/') < 0).map(k => k.slice(c.length + 1));
const snapCol = q => { let ids = inCol(q.c); for (const w of q.w || []) ids = ids.filter(id => { const v = G.docs.get(key(q.c, id))[w.f]; return w.op === '==' ? v === w.v : w.op === 'in' ? w.v.includes(v) : w.op === '>=' ? v >= w.v : w.op === '<=' ? v <= w.v : w.op === '>' ? v > w.v : w.op === '<' ? v < w.v : w.op === '!=' ? v !== w.v : true; });
  const docs = ids.map(id => snapDoc(q.c, id)); return {empty:!docs.length, size:docs.length, docs, forEach:f => docs.forEach(f), docChanges:() => docs.map(doc => ({type:'added', doc}))}; };
const notify = () => { for (const s of [...G.subs]) try { s.fire(); } catch (e) { console.error('sub', e); } };
globalThis.__FS_set = (c, id, data) => { G.docs.set(key(c, id), {...(G.docs.get(key(c, id)) || {}), ...data}); notify(); };
export function getFirestore(){ return {fake:true}; }
export function collection(db, ...p){ return {c:p.join('/'), w:[]}; }
export function doc(a, ...p){ if (a && a.c && !p.length) return {c:a.c, id:'auto' + (++G.n)}; if (a && a.c) return {c:a.c, id:p.join('/')}; const id = p.pop(); return {c:p.join('/'), id}; }
export function query(q, ...cs){ return {c:q.c, w:[...(q.w || []), ...cs.filter(x => x && x.f)]}; }
export function where(f, op, v){ return {f, op, v}; }
export function orderBy(){ return {}; } export function limit(){ return {}; } export function startAfter(){ return {}; }
export function serverTimestamp(){ return new Date().toISOString(); }
export function increment(n){ return {__inc:n}; }
export function arrayUnion(...v){ return {__au:v}; } export function arrayRemove(...v){ return {__ar:v}; }
export function deleteField(){ return undefined; }
export class Timestamp { static now(){ return {toDate:() => new Date(), seconds:Date.now() / 1000}; } static fromDate(d){ return {toDate:() => d, seconds:d / 1000}; } }
const merge = (old, data) => { const o = {...(old || {})}; for (const k in data){ const v = data[k]; o[k] = v && v.__inc != null ? (Number(o[k]) || 0) + v.__inc : v && v.__au ? [...(o[k] || []), ...v.__au] : v; } return o; };
const fail = () => { if (globalThis.__FS_FALLA) throw new Error('Failed to get document because the client is offline.'); };
export async function addDoc(col, data){ fail(); while (globalThis.__FS_CUELGA) await new Promise(r => setTimeout(r, 100)); const id = 'ped' + (++G.n) + 'XYZ'; G.docs.set(key(col.c, id), merge(null, data)); G.log.push({op:'add', c:col.c, id}); notify(); return {id, c:col.c}; }
export async function setDoc(r, data, o){ fail(); G.docs.set(key(r.c, r.id), o && o.merge ? merge(G.docs.get(key(r.c, r.id)), data) : merge(null, data)); notify(); }
export async function updateDoc(r, data){ fail(); G.docs.set(key(r.c, r.id), merge(G.docs.get(key(r.c, r.id)), data)); notify(); }
export async function deleteDoc(r){ G.docs.delete(key(r.c, r.id)); notify(); }
export async function getDoc(r){ fail(); return snapDoc(r.c, r.id); }
export async function getDocs(q){ fail(); return snapCol(q); }
export async function getCountFromServer(q){ return {data:() => ({count:snapCol(q).size})}; }
export function onSnapshot(r, a, b){ const cb = typeof a === 'function' ? a : b; const s = {fire:() => cb(r.id != null && !r.w ? snapDoc(r.c, r.id) : snapCol(r))}; G.subs.add(s); setTimeout(s.fire, 0); return () => G.subs.delete(s); }
export async function runTransaction(db, f){ fail(); const t = {get:async r => snapDoc(r.c, r.id), set:(r, d, o) => { G.docs.set(key(r.c, r.id), o && o.merge ? merge(G.docs.get(key(r.c, r.id)), d) : merge(null, d)); }, update:(r, d) => { G.docs.set(key(r.c, r.id), merge(G.docs.get(key(r.c, r.id)), d)); }}; const out = await f(t); notify(); return out; }
export function writeBatch(){ const ops = []; return {set:(r, d, o) => ops.push(() => setDoc(r, d, o)), update:(r, d) => ops.push(() => updateDoc(r, d)), delete:r => ops.push(() => deleteDoc(r)), commit:async () => { for (const o of ops) await o(); }}; }
