// Cocina: las órdenes del turno, pasar de estado y marcar el cobro en efectivo. Solo con el PIN de cocina.
import { timingSafeEqual } from 'node:crypto';
import { json, vista } from '../lib/pedido.mjs';
import { COL, leer, actualizar, recientes } from '../lib/firestore.mjs';

const SIGUIENTE = { Nueva: ['En preparación 🧑‍🍳', 'enCocina'], 'En cocina': ['Listo ✅', 'lista'], Lista: ['Entregado 🎉', 'entregada'] };
function pinValido(req) {
  const a = Buffer.from(req.headers.get('x-pin') || ''), b = Buffer.from(process.env.COCINA_PIN || '');
  return b.length >= 4 && a.length === b.length && timingSafeEqual(a, b);
}
export default async (req) => {
  if (!process.env.COCINA_PIN) return json({ error: 'Falta configurar el PIN de cocina.' }, 503);
  if (!pinValido(req)) return json({ error: 'PIN incorrecto.' }, 401);
  try {
    const col = COL();
    if (req.method === 'POST') {
      const { id, accion } = await req.json(), p = await leer(col, String(id || ''));
      if (!p || p.origen !== 'nova') return json({ error: 'No encontré esa orden.' }, 404);
      if (accion === 'avanzar') {
        const sig = SIGUIENTE[vista(p, id).estado];
        if (sig) await actualizar(col, id, { estado: sig[0], tiempos: { ...(p.tiempos || {}), [sig[1]]: Date.now() } });
      } else if (accion === 'cobrado') {
        // Solo el efectivo se marca a mano; lo de Stripe lo confirma Stripe.
        if (p.metodoPago !== 'efectivo') return json({ error: 'Esta orden se cobra con Stripe y se confirma sola.' }, 409);
        if (p.estadoPago !== 'Pagado') await actualizar(col, id, { estadoPago: 'Pagado', metodoPagoReal: 'Efectivo', pagadoEn: new Date(), cobradoPor: 'Cocina (efectivo)', montoCobrado: p.totalNum });
      } else return json({ error: 'Acción desconocida.' }, 400);
    }
    const lista = await recientes(col, Date.now() - 16 * 3600 * 1000);
    return json({ ordenes: lista.filter(x => x.datos.origen === 'nova').map(x => vista(x.datos, x.id)) });
  } catch (e) { console.error('nova-cocina', e); return json({ error: 'No se pudo consultar cocina.' }, 502); }
};
export const config = { path: '/api/nova/cocina', method: ['GET', 'POST'] };
