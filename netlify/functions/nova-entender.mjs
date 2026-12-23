// NOVA entiende lo dictado. Si el cerebro no está conectado o falla, la página usa su intérprete sencillo.
import { json } from '../lib/pedido.mjs';
import { entender, limpiar } from '../lib/cerebro.mjs';
export default async (req) => {
  if (!process.env.GEMINI_API_KEY) return json({ error: 'El cerebro de NOVA no está conectado.' }, 503);
  let b; try { b = await req.json(); } catch { return json({ error: 'Orden ilegible.' }, 400); }
  const texto = String((b && b.texto) || '').trim().slice(0, 400);
  if (!texto) return json({ error: 'No escuché nada.' }, 400);
  try { return json(await entender(texto, limpiar(b.carrito))); }
  catch (e) { console.error('nova-entender', e); return json({ error: 'NOVA no pudo entender en este momento.' }, 502); }
};
export const config = { path: '/api/nova/entender', method: 'POST' };
