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
  window.TTCobros = { ICONOS: ICONOS, monto: monto, metodo: metodo, fecha: fecha, cobrada: cobrada, esPrueba: esPrueba, folio: folio, juntar: juntar, resumen: resumen, limpio: limpio, icono: function (m) { return ICONOS[m] || '💰'; } };
})();
