// comprobante-img.js — El comprobante de pago en imagen (PNG). Lo usan NOVA (para el cliente) y las pantallas donde el
// personal cobra (para mandarlo por WhatsApp). Se dibuja en el aparato, sin servidor. Un solo dibujo para todos.
(function () {
const money = n => '$' + Number(n).toFixed(2);
const sinNumero = n => String(n || '').replace(/^\s*(?:NEW!\s*|\d+\.\s*)+/i, '').trim();
const sinPrecio = l => String(l || '').replace(/\s*[—–-]\s*\$?\d+(?:\.\d+)?\s*$/, '').trim();
const ETIQUETA = {aqui:'Comer aquí', llevar:'Para llevar', domicilio:'A domicilio'};
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function fechaHora(d){ const h = d.getHours(); return {fecha:d.getDate() + ' ' + MESES[d.getMonth()] + ' ' + d.getFullYear(), hora:((h % 12) || 12) + ':' + String(d.getMinutes()).padStart(2, '0') + (h < 12 ? ' a. m.' : ' p. m.')}; }
function datosComprobante(o){
  const p = o.doc || {}, num = v => { const n = Number(v); return isFinite(n) ? Math.round(n * 100) / 100 : 0; };
  const txt = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 80);
  // Pedidos viejos sin la lista de productos: se saca del texto «Nombre - $precio | …».
  const crudos = Array.isArray(p.itemsData) && p.itemsData.length ? p.itemsData
    : String(p.items || '').split(' | ').filter(Boolean).map(t => { const m = t.match(/^(.*?)\s*-\s*\$([\d.]+)\s*$/); return {nombre:m ? m[1] : t, precio:m ? parseFloat(m[2]) : 0}; });
  // La página guarda cada producto como «Nombre (opción — $precio)»: aquí el nombre va solo, la opción en su renglón
  // y el precio de la etiqueta se quita (el importe ya sale a la derecha).
  const g = new Map();
  for (const i of crudos){
    const entero = txt(sinNumero(i && i.nombre), 140), corte = entero.endsWith(')') ? entero.indexOf(' (') : -1;
    const nombre = (corte > 0 ? entero.slice(0, corte) : entero).slice(0, 90), detalle = corte > 0 ? txt(sinPrecio(entero.slice(corte + 2, -1)), 90) : '';
    const notas = txt((Array.isArray(i && i.modificaciones) ? i.modificaciones : []).join(', '), 120), precio = num(i && i.precio);
    const k = [nombre, detalle, notas, precio].join('|'), x = g.get(k) || {n:0, nombre, detalle, notas, importe:0};
    x.n++; x.importe = num(x.importe + precio); g.set(k, x);
  }
  const des = p.desglose || {}, metodo = txt(p.metodoPagoReal, 30) || 'Caja', conTarjeta = /tarj|card|stripe/i.test(metodo), pt = p.pagoTarjeta || {};
  const fh = fechaHora(new Date(Date.parse(p.cobradoEn || '') || Date.now()));
  return {negocio:'Tortas Tortuga', lugar:'San Antonio, TX', tel:'210-867-8210', orden:txt(o.ticket, 12), codigo:String(o.id).slice(-4).toUpperCase(), fecha:fh.fecha, hora:fh.hora,
    cliente:txt(p.cliente, 60), servicio:txt(p.tipoServicio, 24) || ETIQUETA[o.serv] || '', renglones:[...g.values()],
    subtotal:num(des.subtotal), descuento:num(des.descuento), impuesto:num(des.impuesto), tasa:num(Number(des.impuestoTasa) * 100), propina:num(des.propina), cargo:num(p.cargoServicio), cargoTarjeta:num(des.cargoTarjeta),
    total:num(p.totalNum) || num(String(p.total || '').replace(/[^0-9.]/g, '')), metodo,
    // «Prueba» solo si se cobró con tarjeta Y esta orden abrió la liga de prueba: un cobro en efectivo es un cobro real.
    prueba:conTarjeta && (pt.prueba === true || o.usoPrueba === true), ref:conTarjeta ? txt(pt.ref || (o.abrio ? o.ref : ''), 60).replace(/[^A-Za-z0-9_-]/g, '') : ''};
}
// El comprobante en palabras, para quien no ve la imagen (lectores de pantalla) y como texto al compartir.
function textoComprobante(d){
  return 'Comprobante de pago de ' + d.negocio + '. Orden ' + d.orden + '. ' + d.fecha + ', ' + d.hora + (d.hora.endsWith('.') ? ' ' : '. ') + (d.cliente ? 'A nombre de ' + d.cliente + '. ' : '')
    + d.renglones.map(r => r.n + ' ' + r.nombre + (r.detalle ? ', ' + r.detalle : '') + (r.notas ? ' (' + r.notas + ')' : '') + ', ' + money(r.importe)).join('; ') + '. Total ' + money(d.total) + '. Pagado con ' + d.metodo + '. '
    + (d.prueba ? 'Pago de prueba: no se cobró dinero real. ' : '') + 'Código de validación ' + d.codigo + '.';
}
const TIPO = '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
// Corta un texto en renglones que quepan en «ancho» (una palabra más ancha que el renglón se corta por letras).
function partir(c, texto, ancho){
  const out = []; let l = '';
  for (let w of String(texto).split(' ')){
    while (w.length > 1 && c.measureText(w).width > ancho){
      let k = w.length - 1; while (k > 1 && c.measureText(w.slice(0, k)).width > ancho) k--;
      if (l){ out.push(l); l = ''; }
      out.push(w.slice(0, k)); w = w.slice(k);
    }
    const junto = l ? l + ' ' + w : w;
    if (c.measureText(junto).width <= ancho) l = junto; else { if (l) out.push(l); l = w; }
  }
  if (l) out.push(l);
  return out.length ? out : [''];
}
const redondo = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
// Dibuja el comprobante y lo entrega como PNG: {blob, url, w, h}. Primero se acomoda todo (para saber el alto, que
// depende de cuántos productos trae la orden) y luego se pinta.
async function dibujarComprobante(d){
  try { if (document.fonts && document.fonts.load) await Promise.race([Promise.all(['400', '600', '800'].map(w => document.fonts.load(w + ' 32px Outfit'))), new Promise(r => setTimeout(r, 1200))]); } catch (e) {}
  const W = 720, M = 48, D = W - M, TINTA = '#161616', GRIS = '#5C5C5C', LINEA = '#B8B8B8', NARANJA = '#FF5A00', VERDE = '#0B7A3B', AMBAR = '#9A5200';
  const med = document.createElement('canvas').getContext('2d'), ops = [];
  const fu = (peso, px) => peso + ' ' + px + 'px ' + TIPO;
  const ancho = (fuente, t) => { med.font = fuente; return med.measureText(t).width; };
  const corta = (fuente, t, a) => { med.font = fuente; return partir(med, t, a); };
  const pon = (t, x, y, fuente, color, alin) => ops.push(c => { c.font = fuente; c.fillStyle = color; c.textAlign = alin || 'left'; c.fillText(t, x, y); });
  let y = 0; // el borde de arriba de lo siguiente que se dibuja
  const renglon = (px, hueco) => { const b = y + Math.round(px * 0.8); y += Math.round(px * 1.28) + (hueco || 0); return b; };
  const fila = (etq, valor, o) => {
    o = o || {}; const px = o.px || 26, fv = fu(o.peso || 600, px), ls = corta(fv, valor, D - M - 200);
    ls.forEach((l, i) => { const b = renglon(px, 8); if (!i) pon(etq, M, b, fu(o.peso === 800 ? 800 : 400, px), o.peso === 800 ? TINTA : GRIS); pon(l, D, b, fv, o.color || TINTA, 'right'); });
  };
  const raya = () => { const yy = y + 12; ops.push(c => { c.save(); c.strokeStyle = LINEA; c.lineWidth = 2; c.setLineDash([8, 8]); c.beginPath(); c.moveTo(M, yy); c.lineTo(D, yy); c.stroke(); c.restore(); }); y += 36; };
  const centrado = (t, fuente, color, a, px, hueco) => { for (const l of corta(fuente, t, a)){ const b = renglon(px, hueco); pon(l, W / 2, b, fuente, color, 'center'); } };

  // Encabezado: la marca.
  ops.push(c => { c.fillStyle = '#1C1C1C'; c.fillRect(0, 0, W, 172); c.fillStyle = NARANJA; c.fillRect(0, 0, W, 12); });
  pon(d.negocio, M, 94, fu(800, 52), '#FFFFFF'); pon(d.lugar, M, 138, fu(400, 24), '#C8C8C8'); pon(d.tel, D, 138, fu(400, 24), '#C8C8C8', 'right');
  y = 212;
  pon('Comprobante de pago', M, renglon(34, 14), fu(800, 34), TINTA);
  pon('Orden', M, renglon(24), fu(600, 24), GRIS);
  // El número, grande; se achica si el número de orden viene largo, para no chocar con el sello.
  { const t = '#' + d.orden; let px = 96; while (px > 48 && ancho(fu(800, px), t) > 340) px -= 8;
    const arriba = y, b = renglon(px, 6); pon(t, M, b, fu(800, px), TINTA);
    const cx = D - 132, cy = arriba + Math.round(px * 0.52), sello = d.prueba ? 'PRUEBA' : 'PAGADO', col = d.prueba ? AMBAR : VERDE;
    ops.push(c => { c.save(); c.translate(cx, cy); c.rotate(-0.13); c.strokeStyle = col; c.lineWidth = 6; redondo(c, -126, -46, 252, 92, 14); c.stroke(); c.lineWidth = 2; redondo(c, -115, -35, 230, 70, 8); c.stroke();
      c.font = fu(800, 42); c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sello, 0, 3); c.restore(); }); }
  y += 14;
  fila('Fecha', d.fecha); fila('Hora', d.hora); if (d.cliente) fila('Cliente', d.cliente); if (d.servicio) fila('Servicio', d.servicio);
  raya();
  // Productos: cantidad, nombre (en los renglones que haga falta), importe y, debajo, las notas.
  for (const r of d.renglones){
    const fn = fu(600, 26), ls = corta(fn, r.nombre, D - M - 62 - 150);
    ls.forEach((l, i) => { const b = renglon(26, 4); if (!i){ pon(r.n + ' ×', M, b, fn, GRIS); pon(money(r.importe), D, b, fn, TINTA, 'right'); } pon(l, M + 62, b, fn, TINTA); });
    if (r.detalle) for (const l of corta(fu(400, 22), r.detalle, D - M - 62 - 20)) pon(l, M + 62, renglon(22, 2), fu(400, 22), GRIS);
    if (r.notas) for (const l of corta(fu(600, 22), 'Nota: ' + r.notas, D - M - 62 - 20)) pon(l, M + 62, renglon(22, 2), fu(600, 22), TINTA);
    y += 14;
  }
  if (!d.renglones.length){ pon('Orden registrada en mostrador', M, renglon(26, 12), fu(400, 26), GRIS); }
  raya();
  if (d.subtotal && Math.abs(d.subtotal - d.total) > 0.004) fila('Subtotal', money(d.subtotal));
  if (d.descuento) fila('Descuento', '−' + money(d.descuento));
  if (d.impuesto) fila('Impuesto' + (d.tasa ? ' (' + d.tasa + '%)' : ''), money(d.impuesto));
  if (d.propina) fila('Propina', money(d.propina));
  if (d.cargo) fila('Cargo de servicio', money(d.cargo));
  if (d.cargoTarjeta) fila('Cargo por tarjeta de crédito', money(d.cargoTarjeta));
  y += 6; fila('Total', money(d.total), {px:42, peso:800});
  raya();
  fila('Forma de pago', d.metodo); if (d.ref) fila('Referencia', d.ref);
  // El código con el que el personal valida la orden en su panel.
  { y += 18; const arriba = y, fc = fu(800, 66), sep = 26, letras = [...d.codigo], total = letras.reduce((s, ch) => s + ancho(fc, ch), 0) + sep * Math.max(0, letras.length - 1);
    const fondo = ops.length; ops.push(null);
    y += 26; centrado('Código de validación', fu(600, 24), GRIS, W - 2 * M - 56, 24, 6);
    const b = renglon(66, 8); let x = (W - total) / 2;
    for (const ch of letras){ pon(ch, x, b, fc, TINTA); x += ancho(fc, ch) + sep; }
    centrado('El personal lo busca en su panel para validar esta orden.', fu(400, 22), GRIS, W - 2 * M - 56, 22, 2);
    y += 24; const alto = y - arriba;
    ops[fondo] = c => { c.fillStyle = '#F1F1F1'; redondo(c, M, arriba, W - 2 * M, alto, 18); c.fill(); }; }
  if (d.prueba){
    y += 20; const arriba = y, marco = ops.length; ops.push(null);
    y += 20; centrado('Pago hecho en modo de prueba de Stripe: no se cobró dinero real.', fu(600, 24), AMBAR, W - 2 * M - 56, 24, 4);
    y += 18; const alto = y - arriba;
    ops[marco] = c => { c.strokeStyle = AMBAR; c.lineWidth = 3; redondo(c, M + 1.5, arriba, W - 2 * M - 3, alto, 14); c.stroke(); };
  }
  y += 34; centrado('Gracias por tu compra', fu(400, 24), GRIS, W - 2 * M, 24, 0);
  y += 30;
  const H = y + 12, lienzo = document.createElement('canvas'); lienzo.width = W; lienzo.height = H;
  const c = lienzo.getContext('2d'); c.textBaseline = 'alphabetic';
  c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H);
  for (const f of ops) if (f) f(c);
  c.fillStyle = NARANJA; c.fillRect(0, H - 12, W, 12);
  return new Promise((ok, mal) => { try { lienzo.toBlob(b => b ? ok({blob:b, url:URL.createObjectURL(b), w:W, h:H}) : mal(new Error('sin imagen')), 'image/png'); } catch (e) { mal(e); } });
}
// Del pedido tal como está en la base (con su id) a la imagen lista para mandar.
async function deCobro(p){
  const ticket = String(window.TTCobros ? window.TTCobros.folio(p) : (p.folioStr || '')).replace(/^#/, '').replace(/^T-/, '');
  const d = datosComprobante({doc:p, id:p.id, ticket, serv:''}), i = await dibujarComprobante(d);
  return {...i, alt:textoComprobante(d), nombre:'comprobante-tortas-tortuga-' + (d.orden || d.codigo).replace(/[^A-Za-z0-9-]/g, '') + '.png'};
}
window.TTComprobanteImg = {datos:datosComprobante, texto:textoComprobante, dibujar:dibujarComprobante, deCobro};
})();
