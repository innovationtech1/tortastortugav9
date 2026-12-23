// Guarda la orden y, si se paga con Stripe, abre el cobro. El total lo calcula el servidor.
import { armarPedido, fechaLocal, json } from '../lib/pedido.mjs';
import { COL, crear, actualizar, siguienteFolio } from '../lib/firestore.mjs';
import { stripe } from '../lib/stripe.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
  let pedido;
  try { pedido = armarPedido(await req.json()); } catch (e) { return json({ error: e.message }, 400); }
  try {
    const col = COL(), folio = await siguienteFolio((col === 'pedidos' ? 'folio_' : 'folio_prueba_') + fechaLocal());
    pedido.folio = folio; pedido.folioStr = '#' + String(folio).padStart(3, '0');
    const id = await crear(col, pedido);
    if (pedido.metodoPago === 'efectivo') return json({ id });
    const vuelta = new URL('/pages/nova.html', req.url).href;
    const s = await stripe('POST', 'checkout/sessions', {
      mode: 'payment', client_reference_id: id, metadata: { pedidoId: id, folio: pedido.folioStr },
      payment_intent_data: { metadata: { pedidoId: id }, description: 'Tortas Tortuga ' + pedido.folioStr },
      line_items: pedido.novaItems.map(i => ({ quantity: i.qty, price_data: { currency: 'usd', unit_amount: Math.round(i.precio * 100), product_data: { name: `${i.n} (${i.v})` } } })),
      success_url: vuelta + '?pedido=' + id, cancel_url: vuelta + '?pedido=' + id + '&cancelado=1',
    }, 'pedido-' + id);
    await actualizar(col, id, { stripeSessionId: s.id });
    return json({ id, url: s.url });
  } catch (e) {
    console.error('nova-crear-pedido', e);
    return json({ error: 'No se pudo registrar la orden. Intenta de nuevo.' }, 502);
  }
};
export const config = { path: '/api/nova/pedido', method: 'POST' };
