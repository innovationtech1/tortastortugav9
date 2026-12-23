// Stripe por REST, sin dependencias.
import { createHmac, timingSafeEqual } from 'node:crypto';

function plano(o, pre, out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(o)) {
    const key = pre ? `${pre}[${k}]` : k;
    if (v && typeof v === 'object') plano(v, key, out); else if (v !== undefined && v !== null) out.append(key, String(v));
  }
  return out;
}
export async function stripe(metodo, ruta, datos, idem) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('Falta STRIPE_SECRET_KEY');
  const headers = { authorization: 'Bearer ' + key };
  if (idem) headers['idempotency-key'] = idem;
  let url = 'https://api.stripe.com/v1/' + ruta, body;
  if (metodo === 'GET') { if (datos) url += '?' + plano(datos); }
  else { headers['content-type'] = 'application/x-www-form-urlencoded'; body = plano(datos || {}); }
  const r = await fetch(url, { method: metodo, headers, body });
  const j = await r.json();
  if (!r.ok) throw new Error('Stripe: ' + (j.error && j.error.message));
  return j;
}
// Comprueba que el aviso viene de Stripe y no tiene más de 5 minutos.
export function avisoValido(cuerpo, firma, secreto, ahora = Date.now()) {
  if (!firma || !secreto) return false;
  const p = Object.fromEntries(firma.split(',').map(x => x.split('=')));
  const t = Number(p.t);
  if (!t || !p.v1 || Math.abs(ahora / 1000 - t) > 300) return false;
  const esperado = createHmac('sha256', secreto).update(`${p.t}.${cuerpo}`).digest('hex');
  const a = Buffer.from(esperado), b = Buffer.from(firma.split(',').filter(x => x.startsWith('v1=')).map(x => x.slice(3)).find(v => v.length === esperado.length) || '');
  return a.length === b.length && timingSafeEqual(a, b);
}
