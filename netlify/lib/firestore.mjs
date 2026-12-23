// Firestore por REST con la cuenta de servicio. Escribe como servidor: las reglas públicas no aplican.
import { createSign } from 'node:crypto';

const cuenta = () => {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('Falta FIREBASE_SERVICE_ACCOUNT');
  return JSON.parse(raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
};
export const COL = () => process.env.PEDIDOS_COLECCION || 'pedidos_prueba';
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');

let tok = null;
async function token() {
  if (tok && tok.exp > Date.now() + 60000) return tok.v;
  const c = cuenta(), now = Math.floor(Date.now() / 1000);
  const cuerpo = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: c.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const firma = createSign('RSA-SHA256').update(cuerpo).sign(c.private_key, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: cuerpo + '.' + firma }) });
  const j = await r.json();
  if (!r.ok) throw new Error('Google no aceptó la cuenta de servicio: ' + (j.error_description || j.error));
  tok = { v: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return tok.v;
}
const base = () => `projects/${cuenta().project_id}/databases/(default)/documents`;
async function api(ruta, init = {}) {
  const r = await fetch('https://firestore.googleapis.com/v1/' + ruta, { ...init, headers: { authorization: 'Bearer ' + await token(), 'content-type': 'application/json' } });
  const j = await r.json();
  if (!r.ok) { const e = new Error('Firestore: ' + (j.error && j.error.message)); e.status = r.status; throw e; }
  return j;
}

export function aValor(x) {
  if (x === null || x === undefined) return { nullValue: null };
  if (typeof x === 'boolean') return { booleanValue: x };
  if (typeof x === 'number') return Number.isInteger(x) ? { integerValue: String(x) } : { doubleValue: x };
  if (typeof x === 'string') return { stringValue: x };
  if (x instanceof Date) return { timestampValue: x.toISOString() };
  if (Array.isArray(x)) return { arrayValue: { values: x.map(aValor) } };
  return { mapValue: { fields: aCampos(x) } };
}
export const aCampos = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, aValor(v)]));
export function deValor(v) {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(deValor);
  if ('mapValue' in v) return deCampos(v.mapValue.fields || {});
  return null;
}
export const deCampos = f => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, deValor(v)]));

export async function crear(col, datos) {
  const d = await api(`${base()}/${col}`, { method: 'POST', body: JSON.stringify({ fields: aCampos(datos) }) });
  return d.name.split('/').pop();
}
export async function leer(col, id) {
  try { const d = await api(`${base()}/${col}/${encodeURIComponent(id)}`); return deCampos(d.fields || {}); }
  catch (e) { if (e.status === 404) return null; throw e; }
}
// Cambia solo los campos indicados (los de primer nivel) y deja lo demás como está.
export async function actualizar(col, id, datos) {
  const mask = Object.keys(datos).map(k => 'updateMask.fieldPaths=' + encodeURIComponent(k)).join('&');
  await api(`${base()}/${col}/${encodeURIComponent(id)}?${mask}&currentDocument.exists=true`, { method: 'PATCH', body: JSON.stringify({ fields: aCampos(datos) }) });
}
// Suma 1 de forma atómica y devuelve el nuevo valor: dos órdenes al mismo tiempo nunca repiten folio.
export async function siguienteFolio(docId) {
  const j = await api(`${base()}:commit`, { method: 'POST', body: JSON.stringify({ writes: [{ transform: {
    document: `${base()}/contadores/${docId}`, fieldTransforms: [{ fieldPath: 'valor', increment: { integerValue: '1' } }] } }] }) });
  return Number(j.writeResults[0].transformResults[0].integerValue);
}
// Las órdenes creadas desde cierta hora, de la más nueva a la más vieja.
export async function recientes(col, desdeMs, limite = 100) {
  const j = await api(`${base()}:runQuery`, { method: 'POST', body: JSON.stringify({ structuredQuery: {
    from: [{ collectionId: col }], limit: limite, orderBy: [{ field: { fieldPath: 'creado' }, direction: 'DESCENDING' }],
    where: { fieldFilter: { field: { fieldPath: 'creado' }, op: 'GREATER_THAN_OR_EQUAL', value: { timestampValue: new Date(desdeMs).toISOString() } } } } }) });
  return (Array.isArray(j) ? j : []).filter(x => x.document).map(x => ({ id: x.document.name.split('/').pop(), datos: deCampos(x.document.fields || {}) }));
}
