// cobros.js — Una sola manera de contar el dinero cobrado. La usan Reportes («Órdenes cobradas») y el Corte de Caja.
// Cobrada = estadoPago «Pagado» y no cancelada. Cuenta en el día en que se COBRÓ (no en el que se pidió). Los pagos
// hechos con la liga de prueba de Stripe se reconocen aparte y no suman, porque no son dinero real.
(function () {
  var ICONOS = { 'Efectivo': '💵', 'Tarjeta': '💳', 'Zelle': '🟣', 'Cash App': '🟢', 'Venmo': '🔵' };
  function monto(p) {
    if (typeof p.totalNum === 'number') return p.totalNum;
    return parseFloat(String(p.total == null ? '' : p.total).replace(/[^0-9.]/g, '')) || 0;
  }
  // Lo que cuesta la orden sin el cargo de la tarjeta, aunque ya se le haya sumado en un cobro anterior.
  function sinCargo(p) { return Math.round((monto(p) - (Number(p.desglose && p.desglose.cargoTarjeta) || 0)) * 100) / 100; }
  // Al cambiar de método o regresar a «Por pagar» una orden cobrada con crédito, el cargo se quita.
  function quitarCargo(p) { var n = sinCargo(p); return Number(p.desglose && p.desglose.cargoTarjeta) ? { totalNum: n, total: '$' + n.toFixed(2), 'desglose.cargoTarjeta': 0, 'desglose.total': n, tipoTarjeta: null } : {}; }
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
    var d = '$' + porCobrar(p).toFixed(2);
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
    if (!await preguntar('¿Ya viste $' + porCobrar(p).toFixed(2) + ' en ' + (m === 'Tarjeta' ? 'Stripe' : m) + '? La orden ' + folio(p) + ' quedará pagada.')) return;
    var extra = await alCobrar(p, m); if (!extra) return;
    boton.disabled = true;
    var cambio = Object.assign(extra, { estadoPago: 'Pagado', metodoPagoReal: m, cobradoPor: quien, cobradoPorId: miId(), cobradoEn: new Date().toISOString() });
    try { await guardar(cambio); } catch (e) { boton.disabled = false; avisar('No se pudo guardar. Revisa tu conexión e intenta otra vez.'); return; }
    if (!TTComprobante.ofrecer(conCambios(p, cambio), function () { return guardar(TTComprobante.marca(quien)).catch(function () {}); })) avisar('Pago confirmado. Al cliente ya le salió su comprobante.');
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
    return '<div class="tt-como-paga" style="margin:.5rem 0;padding:.6rem .75rem;border-radius:10px;font-size:.95rem;font-weight:700;line-height:1.35;text-align:left;' + (sabe ? 'background:#3A2E10;color:#FFD166;' : 'background:rgba(255,255,255,.06);color:#ccc;') + '">' + (sabe ? 'El cliente dijo que va a pagar con ' + limpio(m) + (esCredito(p) ? ' de crédito: $' + porCobrar(p).toFixed(2) + ', con el cargo de ' + CARGO.pct + ' %' : esDebito(p) ? ' de débito' : '') : 'El cliente no ha dicho cómo va a pagar') + '</div>';
  }
  // ── Cargo por pagar con tarjeta de crédito ──
  // 3 % y solo en crédito: Visa no deja pasar de ahí, y a las de débito no se les puede cobrar. HOY SOLO EN MODO DE PRUEBA
  // (los aparatos donde se abrió Ordenar con ?pago=prueba). Para cobrarlo a todos: activo:true, cuando el contador lo confirme.
  var CARGO = { pct: 3, activo: false };
  function cargoActivo() { try { return CARGO.activo || localStorage.getItem('tt_nova_pago') === 'prueba'; } catch (e) { return CARGO.activo; } }
  function esCredito(p) { return metodo({ metodoPago: p.metodoPago }) === 'Tarjeta' && /cr[eé]dito/i.test(p.metodoPago || ''); }
  function esDebito(p) { return metodo({ metodoPago: p.metodoPago }) === 'Tarjeta' && /d[eé]bito/i.test(p.metodoPago || ''); }
  function cargoDe(total) { return Math.round(total * CARGO.pct) / 100; }
  function porCobrar(p) { var t = sinCargo(p); return p.estadoPago !== 'Pagado' && esCredito(p) ? Math.round((t + cargoDe(t)) * 100) / 100 : t; }
  function preguntarTarjeta(p) {
    return new Promise(function (ok) {
      var t = sinCargo(p), v = document.createElement('div'), b = 'min-height:54px;width:100%;border-radius:12px;font:inherit;font-size:1.05rem;font-weight:800;cursor:pointer;margin-top:.6rem;';
      v.id = 'tt-tarjeta'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Crédito o débito');
      v.style.cssText = 'position:fixed;inset:0;z-index:2147482500;background:rgba(0,0,0,.75);display:flex;align-items:center;justify-content:center;padding:1rem;font-family:inherit;';
      v.innerHTML = '<div style="background:#1a1a1a;color:#fff;border:1px solid rgba(255,90,0,.4);border-radius:18px;max-width:380px;width:100%;padding:1.2rem;"><div style="font-size:1.2rem;font-weight:800;">¿La tarjeta es de crédito o de débito?</div><div style="color:#bbb;margin:.4rem 0 .3rem;font-size:.95rem;">Con crédito se suma un cargo de ' + CARGO.pct + ' %. Con débito no hay cargo.' + (CARGO.activo ? '' : ' Modo de prueba.') + '</div>' +
        '<button type="button" data-t="debito" style="' + b + 'border:0;background:#FF5A00;color:#1a0a00;">Débito, $' + t.toFixed(2) + '</button><button type="button" data-t="credito" style="' + b + 'border:0;background:#FF5A00;color:#1a0a00;">Crédito, $' + (t + cargoDe(t)).toFixed(2) + '</button><button type="button" data-t="" style="' + b + 'border:1px solid rgba(255,255,255,.3);background:transparent;color:#ddd;">Regresar</button></div>';
      v.addEventListener('click', function (e) { var x = e.target.closest('button'); if (x) { v.remove(); ok(x.dataset.t || null); } });
      document.body.appendChild(v); v.querySelector('button').focus();
    });
  }
  // Lo que se agrega al cobrar «p» con «m». null: se arrepintió. El cargo entra al total y queda anotado aparte.
  async function alCobrar(p, m) {
    if (!p || p.estadoPago === 'Pagado') return {};
    if (m !== 'Tarjeta') return quitarCargo(p);
    var tipo = esCredito(p) ? 'credito' : esDebito(p) ? 'debito' : cargoActivo() ? await preguntarTarjeta(p) : 'no';
    if (tipo === null) return null;
    if (tipo !== 'credito') return Object.assign(quitarCargo(p), tipo === 'debito' ? { tipoTarjeta: 'debito' } : {});
    var t = sinCargo(p), c = cargoDe(t), n = Math.round((t + c) * 100) / 100;
    return { tipoTarjeta: 'credito', totalNum: n, total: '$' + n.toFixed(2), 'desglose.cargoTarjeta': c, 'desglose.total': n };
  }
  // La orden como queda después de guardar esos cambios (para el comprobante, sin esperar a la base).
  function conCambios(p, c) { var o = Object.assign({}, p, { desglose: Object.assign({}, p.desglose) }); Object.keys(c).forEach(function (k) { if (k.indexOf('desglose.') === 0) o.desglose[k.slice(9)] = c[k]; else o[k] = c[k]; }); return o; }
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
  window.TTCobros = { quitarCargo: quitarCargo, CARGO: CARGO, cargoActivo: cargoActivo, cargoDe: cargoDe, porCobrar: porCobrar, alCobrar: alCobrar, conCambios: conCambios, esCredito: esCredito, esDebito: esDebito, miId: miId, gastos: gastos, turno: turno, estadoCorto: estadoCorto, chapaPago: chapaPago, preguntaEntrega: preguntaEntrega, avisado: avisado, textoAviso: textoAviso, notaAviso: notaAviso, comoPaga: comoPaga, buscaPago: buscaPago, siLlego: siLlego, noLlego: noLlego, hora: hora, ICONOS: ICONOS, monto: monto, metodo: metodo, fecha: fecha, cobrada: cobrada, esPrueba: esPrueba, folio: folio, juntar: juntar, resumen: resumen, limpio: limpio, icono: function (m) { return ICONOS[m] || '💰'; } };
})();
