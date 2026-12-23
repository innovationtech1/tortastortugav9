// Stripe avisa aquí cuando un pago entra. Es el único lugar que marca una orden como pagada sin intervención humana.
import { json } from '../lib/pedido.mjs';
import { COL, leer, actualizar } from '../lib/firestore.mjs';
import { stripe, avisoValido } from '../lib/stripe.mjs';

const NOMBRES = { card: 'Tarjeta', cashapp: 'Cash App', apple_pay: 'Apple Pay', google_pay: 'Google Pay', link: 'Link' };

export default async (req) => {
  const cuerpo = await req.text();
  if (!avisoValido(cuerpo, req.headers.get('stripe-signature'), process.env.STRIPE_WEBHOOK_SECRET)) return json({ error: 'Firma inválida' }, 400);
  const ev = JSON.parse(cuerpo), s = ev.data && ev.data.object;
  if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(ev.type) || s.payment_status !== 'paid') return json({ ok: true, ignorado: ev.type });
  const id = s.client_reference_id || (s.metadata && s.metadata.pedidoId);
  if (!id) return json({ ok: true, ignorado: 'sin pedido' });
  try {
    const col = COL(), p = await leer(col, id);
    if (!p) return json({ ok: true, ignorado: 'pedido no encontrado' });
    if (p.estadoPago === 'Pagado') return json({ ok: true, repetido: true });
    let metodo = 'Stripe';
    try {
      const pi = await stripe('GET', 'payment_intents/' + s.payment_intent, { 'expand[]': 'latest_charge' });
      const d = pi.latest_charge && pi.latest_charge.payment_method_details;
      if (d) metodo = NOMBRES[(d.card && d.card.wallet && d.card.wallet.type) || d.type] || d.type;
    } catch (e) { console.warn('No pude leer el método de pago', e.message); }
    const cuadra = s.amount_total === Math.round(p.totalNum * 100) && s.currency === 'usd';
    await actualizar(col, id, cuadra
      ? { estadoPago: 'Pagado', metodoPagoReal: metodo, pagadoEn: new Date(), cobradoPor: 'Stripe (automático)', stripePaymentIntent: s.payment_intent, montoCobrado: s.amount_total / 100 }
      : { estadoPago: 'Revisar pago', pagoRevisar: `Stripe cobró ${s.amount_total / 100} ${s.currency} y la orden es de ${p.totalNum}`, stripePaymentIntent: s.payment_intent });
    return json({ ok: true });
  } catch (e) {
    console.error('stripe-webhook', e);
    return json({ error: 'reintentar' }, 500); // Stripe vuelve a avisar
  }
};
export const config = { path: '/api/stripe/webhook', method: 'POST' };
