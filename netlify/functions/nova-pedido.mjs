// Devuelve el comprobante de una orden. El id es largo y aleatorio: solo lo tiene quien hizo la orden.
import { json, vista } from '../lib/pedido.mjs';
import { COL, leer } from '../lib/firestore.mjs';
export default async (req, context) => {
  try {
    const p = await leer(COL(), context.params.id);
    if (!p || p.origen !== 'nova') return json({ error: 'No encontré esa orden.' }, 404);
    return json(vista(p, context.params.id));
  } catch (e) { console.error('nova-pedido', e); return json({ error: 'No se pudo consultar la orden.' }, 502); }
};
export const config = { path: '/api/nova/pedido/:id', method: 'GET' };
