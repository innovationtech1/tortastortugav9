// Devuelve el comprobante de una orden. El id es largo y aleatorio: solo lo tiene quien hizo la orden.
import { json } from '../lib/pedido.mjs';
import { COL, leer } from '../lib/firestore.mjs';
export default async (req, context) => {
  try {
    const p = await leer(COL(), context.params.id);
    if (!p || p.origen !== 'nova') return json({ error: 'No encontré esa orden.' }, 404);
    return json({ folio: p.folioStr, nombre: p.cliente, entrega: p.tipoEntrega === 'A domicilio' ? 'domicilio' : 'recoger', items: p.novaItems,
      total: p.totalNum, metodo: p.metodoPagoReal || (p.metodoPago === 'efectivo' ? 'Efectivo' : 'Stripe'), pagada: p.estadoPago === 'Pagado', estado: p.estado, creada: p.tiempos && p.tiempos.recibida });
  } catch (e) { console.error('nova-pedido', e); return json({ error: 'No se pudo consultar la orden.' }, 502); }
};
export const config = { path: '/api/nova/pedido/:id', method: 'GET' };
