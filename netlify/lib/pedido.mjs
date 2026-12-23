// Arma el pedido con los precios del servidor, en el formato que ya entiende la pantalla de Cocina de la versión 9.
import MENU from './menu.mjs';

export function armarPedido({ items, nombre, entrega, metodo }) {
  if (!Array.isArray(items) || !items.length || items.length > 40) throw new Error('La orden está vacía.');
  const itemsData = [], novaItems = [];
  for (const i of items) {
    const p = MENU[i && i.id], v = p && p.v[i.vi], qty = Number(i.qty);
    if (!v || !Number.isInteger(qty) || qty < 1 || qty > 20) throw new Error('Hay un producto que no reconozco en la orden.');
    novaItems.push({ id: i.id, n: p.n, v: v[0], qty, precio: v[1] });
    // La Cocina de la versión 9 muestra un renglón por pieza.
    for (let k = 0; k < qty; k++) itemsData.push({ nombre: `${p.n} (${v[0]})`, precio: v[1], modificaciones: [] });
  }
  const total = Math.round(novaItems.reduce((s, i) => s + i.precio * i.qty, 0) * 100) / 100;
  if (!['stripe', 'efectivo'].includes(metodo)) throw new Error('Método de pago no disponible.');
  return {
    cliente: String(nombre || '').trim().slice(0, 60) || 'Cliente',
    tipoEntrega: entrega === 'domicilio' ? 'A domicilio' : 'Para recoger',
    itemsData, novaItems,
    items: itemsData.map(i => `${i.nombre} - $${i.precio.toFixed(2)}`).join(' | '),
    total: '$' + total.toFixed(2), totalNum: total,
    desglose: { subtotal: total, descuento: 0, impuesto: 0, propina: 0, total },
    metodoPago: metodo, estadoPago: 'Por pagar', estado: 'Nuevo 🆕',
    origen: 'nova', uid: 'nova',
    tiempos: { recibida: Date.now(), enCocina: null, lista: null, entregada: null },
    creado: new Date(),
  };
}
// Fecha del día en San Antonio, para que el folio reinicie a medianoche local.
export const fechaLocal = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(d);
export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
