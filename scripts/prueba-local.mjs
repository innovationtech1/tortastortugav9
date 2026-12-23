// Prueba de punta a punta sin tocar Stripe ni Firebase reales: los dos se simulan en memoria.
// Uso: node scripts/prueba-local.mjs            (corre las pruebas del servidor)
//      node scripts/prueba-local.mjs --servir   (deja la página en http://localhost:8787/pages/nova.html)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { generateKeyPairSync, createHmac } from 'node:crypto';
import assert from 'node:assert/strict';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({ project_id: 'demo', client_email: 'x@demo.iam', private_key: privateKey });
process.env.STRIPE_SECRET_KEY = 'sk_test_local'; process.env.STRIPE_WEBHOOK_SECRET = 'whsec_local';
process.env.GEMINI_API_KEY = 'gem_local'; process.env.COCINA_PIN = '246810';
// Cerebro simulado: contesta lo que se le deje en `cerebro`, o usa una orden fija.
let cerebro = null;

const docs = new Map(), sesiones = new Map(); let n = 0;
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
const real = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
  url = String(url); const u = new URL(url), body = init.body ? String(init.body) : '';
  if (u.host === 'oauth2.googleapis.com') return J({ access_token: 'tok', expires_in: 3600 });
  if (u.host === 'firestore.googleapis.com') {
    assert.equal(init.headers.authorization, 'Bearer tok');
    const ruta = decodeURIComponent(u.pathname.split('/documents')[1] || '');
    if (ruta === ':runQuery') { const q = JSON.parse(body).structuredQuery, col = '/' + q.from[0].collectionId + '/', desde = q.where.fieldFilter.value.timestampValue;
      return J([...docs].filter(([k, d]) => k.startsWith(col) && d.fields.creado.timestampValue >= desde).map(([k, d]) => ({ document: { name: 'x/documents' + k, fields: d.fields } })).reverse()); }
    if (ruta === ':commit') { const w = JSON.parse(body).writes[0].transform, k = w.document.split('/documents')[1]; const d = docs.get(k) || { fields: { valor: { integerValue: '0' } } };
      d.fields.valor = { integerValue: String(Number(d.fields.valor.integerValue) + 1) }; docs.set(k, d); return J({ writeResults: [{ transformResults: [d.fields.valor] }] }); }
    if (init.method === 'POST') { const k = ruta + '/doc' + (++n); docs.set(k, JSON.parse(body)); return J({ name: 'x/documents' + k }); }
    if (init.method === 'PATCH') { const d = docs.get(ruta); if (!d) return J({ error: { message: 'no existe' } }, 404); Object.assign(d.fields, JSON.parse(body).fields); return J(d); }
    return docs.has(ruta) ? J(docs.get(ruta)) : J({ error: { message: 'no existe' } }, 404);
  }
  if (u.host === 'api.stripe.com') {
    assert.equal(init.headers.authorization, 'Bearer sk_test_local');
    if (u.pathname === '/v1/checkout/sessions') { const p = new URLSearchParams(body); let total = 0;
      for (let i = 0; p.has(`line_items[${i}][quantity]`); i++) total += p.get(`line_items[${i}][quantity]`) * p.get(`line_items[${i}][price_data][unit_amount]`);
      const s = { id: 'cs_' + (++n), url: 'http://localhost:8787/__stripe?s=cs_' + n, client_reference_id: p.get('client_reference_id'), amount_total: total, currency: 'usd', payment_status: 'paid', payment_intent: 'pi_' + n, success_url: p.get('success_url') };
      sesiones.set(s.id, s); return J(s); }
    if (u.pathname.startsWith('/v1/payment_intents/')) return J({ latest_charge: { payment_method_details: { type: 'cashapp' } } });
  }
  if (u.host === 'generativelanguage.googleapis.com') {
    assert.equal(init.headers['x-goog-api-key'], 'gem_local');
    const texto = JSON.parse(body).contents[0].parts[0].text;
    const o = cerebro ? cerebro(texto) : { carrito: [{ id: 'original', vi: 0, qty: 2 }, { id: 'miche', vi: -1, qty: 1 }], duda: '', confirmar: false };
    return J({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] });
  }
  return real(url, init);
};

const fn = async nombre => (await import('../netlify/functions/' + nombre + '.mjs')).default;
const [config, crearPedido, verPedido, webhook, entender, cocina] = await Promise.all(['nova-config', 'nova-crear-pedido', 'nova-pedido', 'stripe-webhook', 'nova-entender', 'nova-cocina'].map(fn));
const conPin = (o, pin = '246810') => new Request('http://localhost:8787/api/nova/cocina', { method: o ? 'POST' : 'GET', headers: { 'x-pin': pin, 'content-type': 'application/json' }, body: o ? JSON.stringify(o) : undefined });
const post = (ruta, o) => new Request('http://localhost:8787' + ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) });
export function avisoFirmado(sesion, tipo = 'checkout.session.completed', secreto = 'whsec_local', t = Math.floor(Date.now() / 1000)) {
  const cuerpo = JSON.stringify({ type: tipo, data: { object: sesion } });
  return new Request('http://localhost:8787/api/stripe/webhook', { method: 'POST', body: cuerpo, headers: { 'stripe-signature': `t=${t},v1=${createHmac('sha256', secreto).update(`${t}.${cuerpo}`).digest('hex')}` } });
}

if (process.argv.includes('--servir')) {
  createServer(async (rq, rs) => {
    const u = new URL(rq.url, 'http://localhost:8787'); let r;
    const cuerpo = await new Promise(ok => { let b = ''; rq.on('data', c => b += c); rq.on('end', () => ok(b)); });
    const req = new Request(u, { method: rq.method, headers: rq.headers, body: rq.method === 'POST' ? cuerpo : undefined });
    if (u.pathname === '/api/nova/config') r = await config(req);
    else if (u.pathname === '/api/nova/pedido' && rq.method === 'POST') r = await crearPedido(req);
    else if (u.pathname === '/api/nova/entender') r = await entender(req);
    else if (u.pathname === '/api/nova/cocina') r = await cocina(req);
    else if (u.pathname.startsWith('/api/nova/pedido/')) r = await verPedido(req, { params: { id: u.pathname.split('/').pop() } });
    else if (u.pathname === '/__stripe') { // Stripe simulado: paga, avisa al servidor y regresa al cliente
      const s = sesiones.get(u.searchParams.get('s')); await webhook(avisoFirmado(s));
      r = new Response(null, { status: 302, headers: { location: s.success_url } });
    } else { try { r = new Response(await readFile(new URL('..' + u.pathname, import.meta.url)), { headers: { 'content-type': u.pathname.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' } }); } catch { r = new Response('404', { status: 404 }); } }
    rs.writeHead(r.status, Object.fromEntries(r.headers)); rs.end(Buffer.from(await r.arrayBuffer()));
  }).listen(8787, () => console.log('http://localhost:8787/pages/nova.html'));
} else {
  const orden = { items: [{ id: 'original', vi: 0, qty: 2 }, { id: 'miche', vi: 0, qty: 1 }], nombre: 'Hector', entrega: 'recoger', metodo: 'stripe' };
  assert.equal((await (await config()).json()).conectado, true);
  // 1. Orden con Stripe: el servidor pone el total y el folio
  const a = await (await crearPedido(post('/api/nova/pedido', orden))).json();
  assert.ok(a.url && a.id);
  let p = await (await verPedido(null, { params: { id: a.id } })).json();
  assert.deepEqual([p.folio, p.total, p.pagada], ['#001', 49, false]);
  // 2. Un aviso con firma falsa o viejo no marca nada
  const s = [...sesiones.values()][0];
  assert.equal((await webhook(avisoFirmado(s, undefined, 'whsec_otro'))).status, 400);
  assert.equal((await webhook(avisoFirmado(s, undefined, undefined, Math.floor(Date.now() / 1000) - 900))).status, 400);
  assert.equal((await (await verPedido(null, { params: { id: a.id } })).json()).pagada, false);
  // 3. El aviso verdadero la marca pagada, con el método real; repetido no cambia nada
  assert.equal((await webhook(avisoFirmado(s))).status, 200);
  p = await (await verPedido(null, { params: { id: a.id } })).json();
  assert.deepEqual([p.pagada, p.metodo], [true, 'Cash App']);
  assert.equal((await (await webhook(avisoFirmado(s))).json()).repetido, true);
  // 4. Si Stripe cobró otra cantidad, queda para revisar y no como pagada
  const b = await (await crearPedido(post('/api/nova/pedido', orden))).json();
  await webhook(avisoFirmado({ ...[...sesiones.values()][1], amount_total: 100 }));
  p = await (await verPedido(null, { params: { id: b.id } })).json();
  assert.deepEqual([p.folio, p.pagada], ['#002', false]);
  // 5. Efectivo: sin cobro, por cobrar. Órdenes inválidas se rechazan
  const c = await (await crearPedido(post('/api/nova/pedido', { ...orden, metodo: 'efectivo' }))).json();
  assert.ok(c.id && !c.url);
  for (const mala of [{ ...orden, items: [] }, { ...orden, items: [{ id: 'original', vi: 9, qty: 1 }] }, { ...orden, items: [{ id: 'original', vi: 0, qty: -3 }] }, { ...orden, metodo: 'zelle' }])
    assert.equal((await crearPedido(post('/api/nova/pedido', mala))).status, 400);
  assert.equal((await verPedido(null, { params: { id: 'no-existe' } })).status, 404);
  // 6. NOVA entiende: repite la orden con el total del servidor y pregunta la opción que falta
  let e = await (await entender(post('/api/nova/entender', { texto: 'dos originales triples y una miche', carrito: [] }))).json();
  assert.deepEqual(e.carrito, [{ id: 'original', vi: 0, qty: 2 }, { id: 'miche', vi: null, qty: 1 }]);
  assert.match(e.respuesta, /¿Cuál Miche Tortuga quieres\?/); assert.equal(e.confirmar, false);
  // Lo que no existe en el menú se descarta aunque el modelo lo proponga, y no se confirma una orden vacía
  cerebro = () => ({ carrito: [{ id: 'pizza', vi: 0, qty: 1 }, { id: 'coke', vi: 7, qty: 999 }, { id: 'original', vi: 1, qty: 1 }, { id: 'original', vi: 1, qty: 1 }], duda: 'No tenemos pizza.', confirmar: true, nombre: 'Ana', entrega: 'domicilio' });
  e = await (await entender(post('/api/nova/entender', { texto: 'una pizza, veinte cocas y dos originales dobles, es todo', carrito: [] }))).json();
  assert.deepEqual(e.carrito, [{ id: 'coke', vi: 0, qty: 20 }, { id: 'original', vi: 1, qty: 2 }]);
  assert.match(e.respuesta, /^No tenemos pizza\. Llevas 20 Mexican Coke, 2 Original Torta Tortuga B DOUBLE MEAT · 6 Slices\. Son \$112\.00\./);
  assert.deepEqual([e.confirmar, e.nombre, e.entrega], [true, 'Ana', 'domicilio']);
  cerebro = () => ({ carrito: [], duda: '', confirmar: true });
  assert.equal((await (await entender(post('/api/nova/entender', { texto: 'es todo', carrito: [] }))).json()).confirmar, false);
  cerebro = () => { throw new Error('caído'); };
  assert.equal((await entender(post('/api/nova/entender', { texto: 'una original', carrito: [] }))).status, 502);
  assert.equal((await entender(post('/api/nova/entender', { texto: '', carrito: [] }))).status, 400);
  cerebro = null;
  // 7. Cocina: solo con PIN; ve las órdenes, las avanza y cobra el efectivo (lo de Stripe no se marca a mano)
  assert.equal((await cocina(conPin(null, '000000'))).status, 401);
  let k = await (await cocina(conPin())).json();
  assert.deepEqual(k.ordenes.map(o => [o.folio, o.estado, o.pagada]), [['#003', 'Nueva', false], ['#002', 'Nueva', false], ['#001', 'Nueva', true]]);
  assert.equal((await cocina(conPin({ id: a.id, accion: 'cobrado' }))).status, 409);
  await cocina(conPin({ id: c.id, accion: 'avanzar' })); await cocina(conPin({ id: c.id, accion: 'avanzar' }));
  k = await (await cocina(conPin({ id: c.id, accion: 'cobrado' }))).json();
  assert.deepEqual([k.ordenes[0].estado, k.ordenes[0].pagada, k.ordenes[0].metodo], ['Lista', true, 'Efectivo']);
  k = await (await cocina(conPin({ id: c.id, accion: 'avanzar' }))).json();
  assert.ok(k.ordenes[0].estado === 'Entregada' && k.ordenes[0].tEntrega >= 0);
  p = await (await verPedido(null, { params: { id: c.id } })).json();
  assert.deepEqual([p.estado, p.pagada], ['Entregada', true]);
  console.log('Todas las pruebas del servidor pasaron.');
  process.exit(0);
}
