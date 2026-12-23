// Le dice a la página si el servidor está conectado, para salir del modo de prueba.
import { json } from '../lib/pedido.mjs';
export default async () => {
  const k = process.env.STRIPE_SECRET_KEY || '';
  return json({ conectado: !!(k && process.env.STRIPE_WEBHOOK_SECRET && process.env.FIREBASE_SERVICE_ACCOUNT), cobroReal: k.startsWith('sk_live_'),
    cerebro: !!process.env.GEMINI_API_KEY, cocina: !!process.env.COCINA_PIN });
};
export const config = { path: '/api/nova/config' };
