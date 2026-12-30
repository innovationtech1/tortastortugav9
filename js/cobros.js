// cobros.js — Una sola manera de contar el dinero cobrado. La usan Reportes («Órdenes cobradas») y el Corte de Caja.
// Cobrada = estadoPago «Pagado» y no cancelada. Cuenta en el día en que se COBRÓ (no en el que se pidió). Los pagos
// hechos con la liga de prueba de Stripe se reconocen aparte y no suman, porque no son dinero real.
(function () {
  var ICONOS = { 'Efectivo': '💵', 'Tarjeta': '💳', 'Zelle': '🟣', 'Cash App': '🟢', 'Venmo': '🔵' };
  function monto(p) {
    if (typeof p.totalNum === 'number') return p.totalNum;
    return parseFloat(String(p.total == null ? '' : p.total).replace(/[^0-9.]/g, '')) || 0;
  }
  function metodo(p) {
    var t = String(p.metodoPagoReal || p.metodoPago || '').trim(), s = t.toLowerCase();
    if (!s) return 'Sin método';
    if (s.indexOf('efec') >= 0) return 'Efectivo';
    if (s.indexOf('cash') >= 0) return 'Cash App';
    if (s.indexOf('zelle') >= 0) return 'Zelle';
    if (s.indexOf('venmo') >= 0) return 'Venmo';
    if (/tarj|card|stripe/.test(s)) return 'Tarjeta';
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function aFecha(v) {
    if (!v) return null;
    var d = v.seconds ? new Date(v.seconds * 1000) : new Date(v);
    return isNaN(d) ? null : d;
  }
  function fecha(p) { return aFecha(p.cobradoEn) || aFecha(p.creado) || aFecha(p.tomadaEn) || aFecha(p.fechaOriginal) || aFecha(p.cerradoEn); }
  function cobrada(p) { return p.estadoPago === 'Pagado' && !/cancel/i.test(String(p.estado || '')); }
  function esPrueba(p) { return p.prueba === true || p.pagoPrueba === true || !!(p.pagoTarjeta && p.pagoTarjeta.prueba === true && metodo(p) === 'Tarjeta'); }
  function folio(p) { return '#' + String(p.folioStr || p.ticketId || String(p.id || '').slice(-4).toUpperCase()).replace(/^#+/, ''); }
  // Los pedidos de hoy más las ventas ya cerradas, sin repetir los que están en las dos listas.
  function juntar(pedidos, ventas) {
    var ya = {}; (ventas || []).forEach(function (v) { if (v.pedidoOriginalId) ya[v.pedidoOriginalId] = 1; });
    return (pedidos || []).filter(function (p) { return !ya[p.id]; }).concat(ventas || []);
  }
  // El número del empleado que tiene la sesión: con eso se separan las ventas, porque dos pueden llamarse igual.
  function miId() {
    try { return (sessionStorage.getItem('tt_emp_id') || localStorage.getItem('tt_emp_id') || sessionStorage.getItem('tt_cajero_id') || localStorage.getItem('tt_cajero_id') || '').trim(); } catch (e) { return ''; }
  }
  // La propina de una orden, en centavos. Va dentro del total cobrado, pero no es venta: es del equipo.
  function propina(p) { return Math.max(0, Math.round((Number(p.desglose && p.desglose.propina) || 0) * 100)); }
  // Total y cuenta por método y por persona. En centavos, para que las sumas salgan exactas.
  function resumen(lista) {
    var met = {}, quien = {}, total = 0, n = 0, pruebas = 0, ids = {}, prop = 0;
    // Lo cobrado antes de anotar el número solo trae el nombre: se junta con su número si ese nombre es de uno solo.
    lista.forEach(function (p) { if (p.cobradoPorId) { var k = String(p.cobradoPor || '').trim(); (ids[k] = ids[k] || {})[p.cobradoPorId] = 1; } });
    lista.forEach(function (p) {
      if (esPrueba(p)) { pruebas++; return; }
      var c = Math.round(monto(p) * 100), m = metodo(p), q = String(p.cobradoPor || p.cajeroNombre || 'Sin asignar').trim(), de = Object.keys(ids[q] || {}), id = p.cobradoPorId || (de.length === 1 ? de[0] : '');
      if (id && id !== q) q += ', ' + id;
      total += c; n++; prop += Math.min(c, propina(p));
      met[m] = met[m] || { n: 0, c: 0 }; met[m].n++; met[m].c += c;
      quien[q] = quien[q] || { n: 0, c: 0, met: {} }; quien[q].n++; quien[q].c += c; quien[q].met[m] = (quien[q].met[m] || 0) + c;
    });
    var orden = function (o) { return Object.keys(o).map(function (k) { return { nombre: k, n: o[k].n, total: o[k].c / 100, metodos: Object.keys(o[k].met || {}).map(function (x) { return { nombre: x, total: o[k].met[x] / 100 }; }).sort(function (a, b) { return b.total - a.total; }) }; }).sort(function (a, b) { return b.total - a.total; }); };
    return { total: total / 100, propinas: prop / 100, ventas: (total - prop) / 100, n: n, pruebas: pruebas, metodos: orden(met), personas: orden(quien) };
  }
  function limpio(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  // El cliente tocó «Ya envié el pago» y nadie lo ha confirmado. Es solo su palabra: la orden sigue por pagar.
  function avisado(p) { return !!p && !!p.pagoAvisado && p.estadoPago !== 'Pagado' && !/cancel/i.test(String(p.estado || '')); }
  function hora(v) { var d = aFecha(v); return d ? d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }) : ''; }
  function textoAviso(p) { var h = hora(p.pagoAvisado); return 'El cliente dice que ya pagó con ' + metodo(p) + (h ? ' a las ' + h.replace(/\.$/, '') : '') + '. Falta confirmar.'; }
  function buscaPago(p) {
    var d = '$' + monto(p).toFixed(2);
    return metodo(p) === 'Tarjeta' ? 'Busca ' + d + ' en Stripe.' : 'Busca ' + d + ' en tu ' + metodo(p) + ', con la nota «orden ' + folio(p) + '».';
  }
  // La nota para las tarjetas de pedido; '' si no hay aviso. Con «botones», ahí mismo se confirma el pago.
  function notaAviso(p, botones) {
    if (!avisado(p)) return '';
    var id = /^[\w-]+$/.test(p.id || '') ? p.id : '', b = 'flex:1 1 8rem;min-height:46px;border-radius:10px;font:inherit;font-size:.92rem;font-weight:800;cursor:pointer;';
    return '<div class="tt-aviso-pago" style="margin:.5rem 0;padding:.55rem .7rem;border-radius:10px;background:#3A2E10;color:#FFD166;font-size:.82rem;font-weight:700;line-height:1.35;text-align:left;">' + limpio(textoAviso(p)) +
      (botones && id ? '<div style="color:#fff;font-weight:400;margin:.25rem 0 .5rem;">' + limpio(buscaPago(p)) + '</div><div style="display:flex;flex-wrap:wrap;gap:.5rem;">' +
        '<button type="button" class="tt-pago-si" onclick="event.stopPropagation();pagoSiLlego(\'' + id + '\',this)" style="' + b + 'border:none;background:#25D366;color:#06210f;">Sí llegó</button>' +
        '<button type="button" class="tt-pago-no" onclick="event.stopPropagation();pagoNoHaLlegado(\'' + id + '\',this)" style="' + b + 'border:1px solid rgba(255,255,255,.35);background:transparent;color:#fff;">No ha llegado</button></div>'
        : ' <a href="pagos.html" style="color:#fff;text-decoration:underline;">Ver Pagos</a>') + '</div>';
  }
  // Confirmar o rechazar lo que el cliente avisó: igual en Pagos y en Mis pedidos. «guardar» escribe en la orden.
  function preguntar(t) { return window.ttConfirm ? window.ttConfirm(t) : Promise.resolve(confirm(t)); }
  function avisar(t) { return window.ttAlert ? window.ttAlert(t) : alert(t); }
  async function siLlego(p, quien, boton, guardar) {
    var m = metodo(p);
    if (!await preguntar('¿Ya viste $' + monto(p).toFixed(2) + ' en ' + (m === 'Tarjeta' ? 'Stripe' : m) + '? La orden ' + folio(p) + ' quedará pagada.')) return;
    boton.disabled = true;
    var cambio = { estadoPago: 'Pagado', metodoPagoReal: m, cobradoPor: quien, cobradoPorId: miId(), cobradoEn: new Date().toISOString() };
    try { await guardar(cambio); } catch (e) { boton.disabled = false; avisar('No se pudo guardar. Revisa tu conexión e intenta otra vez.'); return; }
    if (!TTComprobante.ofrecer(Object.assign({}, p, cambio), function () { return guardar(TTComprobante.marca(quien)).catch(function () {}); })) avisar('Pago confirmado. Al cliente ya le salió su comprobante.');
  }
  async function noLlego(p, boton, guardar) {
    if (!await preguntar('¿Avisarle a ' + (p.cliente || 'este cliente') + ' que su pago no ha llegado?')) return;
    boton.disabled = true;
    try { await guardar({ pagoAvisado: null, pagoNoLlego: new Date().toISOString(), metodoPago: metodo(p) }); }
    catch (e) { boton.disabled = false; avisar('No se pudo avisar. Revisa tu conexión e intenta otra vez.'); }
  }
  // Lo que Cocina y quien entrega necesitan saber de un vistazo.
  // Lo que el cliente escogió al pedir, en amarillo: con qué dijo que va a pagar o que ya pagó. Ya cobrada, no hace falta.
  function comoPaga(p, botones) {
    if (p.estadoPago === 'Pagado' || p.esSolicitudUnidad) return '';
    if (avisado(p)) return notaAviso(p, botones);
    var m = metodo(p), sabe = ICONOS[m];
    return '<div class="tt-como-paga" style="margin:.5rem 0;padding:.6rem .75rem;border-radius:10px;font-size:.95rem;font-weight:700;line-height:1.35;text-align:left;' + (sabe ? 'background:#3A2E10;color:#FFD166;' : 'background:rgba(255,255,255,.06);color:#ccc;') + '">' + (sabe ? 'El cliente dijo que va a pagar con ' + limpio(m) : 'El cliente no ha dicho cómo va a pagar') + '</div>';
  }
  function estadoCorto(p) {
    var m = p.metodoPagoReal || p.metodoPago ? ' con ' + metodo(p) : '';
    if (p.estadoPago === 'Pagado') return { clase: 'pagada', texto: 'Pagada' + m };
    return avisado(p) ? { clase: 'avisada', texto: 'Dice que ya pagó' + m + ', falta confirmar' } : { clase: 'falta', texto: 'Por pagar' + m };
  }
  function chapaPago(p) {
    var e = estadoCorto(p), c = { pagada: 'background:#0F3D22;color:#6BF0A0', avisada: 'background:#3A2E10;color:#FFD166', falta: 'background:#4A1512;color:#FFB4AB' }[e.clase];
    return '<div class="kpago ' + e.clase + '" style="display:inline-block;margin-top:.3rem;padding:.25rem .6rem;border-radius:8px;font-size:.8rem;font-weight:800;' + c + '">' + limpio(e.texto) + '</div>';
  }
  // La pregunta antes de marcar «Entregada»: si falta cobrar, lo dice con cuánto y con qué.
  function preguntaEntrega(p, normal) {
    if (!p || p.estadoPago === 'Pagado') return normal;
    return 'Esta orden sigue POR PAGAR: $' + monto(p).toFixed(2) + (p.metodoPago ? ' con ' + metodo(p) : '') + '.' + (avisado(p) ? ' El cliente dice que ya pagó, pero nadie lo ha confirmado.' : '') + ' ¿Entregarla sin cobrar?';
  }
  // Lo cobrado en un turno de caja, sacado de las órdenes (da igual en qué pantalla se cobraron). Es suyo lo
  // que cobró con su número (o con su nombre, en lo cobrado antes de anotar el número). Lo de otras personas y lo
  // que quedó sin nombre se enseña aparte y no cuenta en su cajón: así nada se cruza ni se cuenta en dos cajas.
  // Una orden cancelada durante el turno no cuenta como venta. El cajón sí lleva el efectivo real: lo que entró aunque
  // se cancelara, menos lo que se regresó en efectivo desde esa caja (aunque la orden fuera de otro turno).
  function gastos(t) {
    var g = (t && t.gastos) || {}, l = Object.keys(g).filter(function (k) { return g[k] && !g[k].quitado && Number(g[k].monto) > 0; }).map(function (k) { return { id: k, concepto: String(g[k].concepto || 'Gasto'), monto: Math.round(Number(g[k].monto) * 100) / 100, en: g[k].en || '' }; });
    l.sort(function (a, b) { return String(a.en).localeCompare(String(b.en)); });
    return { lista: l, total: Math.round(l.reduce(function (s, x) { return s + x.monto * 100; }, 0)) / 100 };
  }
  function turno(t, pedidos, ventas, hasta) {
    var ini = aFecha(t.desde) || aFecha(t.inicio), fin = hasta || aFecha(t.fin) || new Date(), yo = String(t.cajeroNombre || '').trim().toLowerCase();
    var dentro = function (v) { var f = aFecha(v); return !!(f && ini && f >= ini && f <= fin); }, todos = juntar(pedidos, ventas);
    var fuera = function (p) { if (!/cancel/i.test(String(p.estado || ''))) return false; var f = aFecha(p.canceladoEn); return !(f && f > fin); };
    var l = todos.filter(function (p) { return p.estadoPago === 'Pagado' && dentro(p.cobradoEn); });
    var mio = function (p) { return p.cobradoPorId && t.cajeroId ? p.cobradoPorId === t.cajeroId : !!yo && String(p.cobradoPor || '').trim().toLowerCase() === yo; };
    var vale = l.filter(function (p) { return !fuera(p); }), r = resumen(vale.filter(mio)), o = resumen(vale.filter(function (p) { return !mio(p); })), ef = 0, c = 0, dev = { n: 0, c: 0 };
    r.metodos.forEach(function (m) { if (m.nombre === 'Efectivo') ef = m.total; });
    l.filter(mio).forEach(function (p) { if (!esPrueba(p) && metodo(p) === 'Efectivo' && (!fuera(p) || (p.devuelto && p.devuelto.metodo !== 'Ninguno'))) c += Math.round(monto(p) * 100); });
    todos.forEach(function (p) { var d = p.devuelto; if (d && d.metodo === 'Efectivo' && d.cajaId && d.cajaId === t.cajeroId && dentro(d.en)) { dev.n++; dev.c += Math.round((Number(d.monto) || 0) * 100); } });
    var gas = gastos(t); c -= dev.c + Math.round(gas.total * 100);
    return { mios: r, otros: o, efectivo: ef, esperado: Math.round(((Number(t.fondoInicial) || 0) * 100) + c) / 100, devuelto: { n: dev.n, total: dev.c / 100 }, gastos: gas };
  }
  window.TTCobros = { miId: miId, gastos: gastos, turno: turno, estadoCorto: estadoCorto, chapaPago: chapaPago, preguntaEntrega: preguntaEntrega, avisado: avisado, textoAviso: textoAviso, notaAviso: notaAviso, comoPaga: comoPaga, buscaPago: buscaPago, siLlego: siLlego, noLlego: noLlego, hora: hora, ICONOS: ICONOS, monto: monto, metodo: metodo, fecha: fecha, cobrada: cobrada, esPrueba: esPrueba, folio: folio, juntar: juntar, resumen: resumen, limpio: limpio, icono: function (m) { return ICONOS[m] || '💰'; } };
})();
