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
  // Total y cuenta por método y por persona. En centavos, para que las sumas salgan exactas.
  function resumen(lista) {
    var met = {}, quien = {}, total = 0, n = 0, pruebas = 0;
    lista.forEach(function (p) {
      if (esPrueba(p)) { pruebas++; return; }
      var c = Math.round(monto(p) * 100), m = metodo(p), q = p.cobradoPor || p.cajeroNombre || 'Sin asignar';
      total += c; n++;
      met[m] = met[m] || { n: 0, c: 0 }; met[m].n++; met[m].c += c;
      quien[q] = quien[q] || { n: 0, c: 0 }; quien[q].n++; quien[q].c += c;
    });
    var orden = function (o) { return Object.keys(o).map(function (k) { return { nombre: k, n: o[k].n, total: o[k].c / 100 }; }).sort(function (a, b) { return b.total - a.total; }); };
    return { total: total / 100, n: n, pruebas: pruebas, metodos: orden(met), personas: orden(quien) };
  }
  function limpio(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  // El cliente tocó «Ya envié el pago» y nadie lo ha confirmado. Es solo su palabra: la orden sigue por pagar.
  function avisado(p) { return !!p && !!p.pagoAvisado && p.estadoPago !== 'Pagado' && !/cancel/i.test(String(p.estado || '')); }
  function hora(v) { var d = aFecha(v); return d ? d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }) : ''; }
  function textoAviso(p) { var h = hora(p.pagoAvisado); return 'El cliente dice que ya pagó con ' + metodo(p) + (h ? ' a las ' + h.replace(/\.$/, '') : '') + '. Falta confirmar.'; }
  // La nota para las tarjetas de pedido; '' si no hay aviso.
  function notaAviso(p) {
    return avisado(p) ? '<div class="tt-aviso-pago" style="margin:.5rem 0;padding:.55rem .7rem;border-radius:10px;background:#3A2E10;color:#FFD166;font-size:.82rem;font-weight:700;line-height:1.35;text-align:left;">' + limpio(textoAviso(p)) + ' <a href="pagos.html" style="color:#fff;text-decoration:underline;">Ver Pagos</a></div>' : '';
  }
  // Lo que Cocina y quien entrega necesitan saber de un vistazo.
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
  // Lo cobrado en un turno de caja, sacado de las órdenes (da igual en qué pantalla se cobraron). Lo que quedó a nombre
  // del cajero, o del mostrador sin nombre, es suyo; lo de otras personas se enseña aparte y no cuenta en su cajón.
  function turno(t, pedidos, ventas, hasta) {
    var ini = aFecha(t.inicio), fin = hasta || aFecha(t.fin) || new Date(), yo = String(t.cajeroNombre || '').trim().toLowerCase();
    var l = juntar(pedidos, ventas).filter(function (p) { var f = aFecha(p.cobradoEn); return cobrada(p) && f && ini && f >= ini && f <= fin; });
    var mio = function (p) { var q = String(p.cobradoPor || '').trim().toLowerCase(); return !q || q === 'mostrador' || q === yo; };
    var r = resumen(l.filter(mio)), o = resumen(l.filter(function (p) { return !mio(p); })), ef = 0;
    r.metodos.forEach(function (m) { if (m.nombre === 'Efectivo') ef = m.total; });
    return { mios: r, otros: o, efectivo: ef, esperado: Math.round(((Number(t.fondoInicial) || 0) + ef) * 100) / 100 };
  }
  window.TTCobros = { turno: turno, estadoCorto: estadoCorto, chapaPago: chapaPago, preguntaEntrega: preguntaEntrega, avisado: avisado, textoAviso: textoAviso, notaAviso: notaAviso, hora: hora, ICONOS: ICONOS, monto: monto, metodo: metodo, fecha: fecha, cobrada: cobrada, esPrueba: esPrueba, folio: folio, juntar: juntar, resumen: resumen, limpio: limpio, icono: function (m) { return ICONOS[m] || '💰'; } };
})();
