// Arma el pedido con los precios del servidor, en el formato que ya entiende la pantalla de Cocina de la versión 9.
import MENU from './menu.mjs';

export function armarPedido({ items, nombre, entrega, metodo, tOrden }) {
  if (!Array.isArray(items) || !items.length || items.length > 40) throw new Error('La orden está vacía.');
  const itemsData = [], novaItems = [];
  for (const i of items) {
    const p = MENU[i && i.id], v = p && p.v[i.vi], qty = Number(i.qty);
    if (!v || !Number.isInteger(qty) || qty < 1 || qty > 20) throw new Error('Hay un producto que no reconozco en la orden.');
    // Nota para cocina («sin cebolla», «partida a la mitad»): texto corto, sin saltos ni símbolos raros.
    const nota = String(i.nota || '').replace(/[^\p{L}\p{N} ,.\-/]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    novaItems.push({ id: i.id, n: p.n, v: v[0], qty, precio: v[1], nota });
    // La Cocina de la versión 9 muestra un renglón por pieza, con sus modificaciones.
    for (let k = 0; k < qty; k++) itemsData.push({ nombre: `${p.n} (${v[0]})`, precio: v[1], modificaciones: nota ? [nota] : [] });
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
    origen: 'nova', uid: 'nova', tOrden: Number.isFinite(tOrden) && tOrden > 0 && tOrden < 3600000 ? Math.round(tOrden) : null,
    tiempos: { recibida: Date.now(), enCocina: null, lista: null, entregada: null },
    creado: new Date(),
  };
}
// Fecha del día en San Antonio, para que el folio reinicie a medianoche local.
export const fechaLocal = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(d);
export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
// Lo que ven el cliente y la cocina de una orden guardada.
const corto = e => { const t = String(e || '').toLowerCase(); return t.includes('entreg') ? 'Entregada' : t.includes('listo') ? 'Lista' : (t.includes('prepar') || t.includes('cocina')) ? 'En cocina' : 'Nueva'; };
export const vista = (p, id) => ({ id, folio: p.folioStr, nombre: p.cliente, entrega: p.tipoEntrega === 'A domicilio' ? 'domicilio' : 'recoger', items: p.novaItems, total: p.totalNum,
  metodo: p.metodoPagoReal || (p.metodoPago === 'efectivo' ? 'Efectivo' : 'Stripe'), efectivo: p.metodoPago === 'efectivo', pagada: p.estadoPago === 'Pagado', estado: corto(p.estado),
  creada: p.tiempos && p.tiempos.recibida, tEntrega: p.tiempos && p.tiempos.entregada ? p.tiempos.entregada - p.tiempos.recibida : null, tOrden: p.tOrden || null,
  tPago: p.pagadoEn && p.tiempos && p.tiempos.recibida ? Math.max(0, Date.parse(p.pagadoEn) - p.tiempos.recibida) : null });
