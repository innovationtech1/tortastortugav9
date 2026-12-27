// comprobante-wa.js — Comprobante de compra por WhatsApp. Lo usan los lugares donde se cobra (Caja, Mis pedidos, Mi
// ruta) y NOVA. Abre WhatsApp en el aparato del negocio con el mensaje ya escrito para el cliente; la persona solo
// toca enviar. No usa claves, servidor ni servicios de paga. Necesita cobros.js.
// Solo para órdenes ya pagadas de verdad: ni por cobrar, ni canceladas, ni pagos de prueba, ni si el cliente dijo que no.
(function () {
  var C = window.TTCobros, MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function dinero(n) { return '$' + (Math.round((Number(n) || 0) * 100) / 100).toFixed(2); }
  function plano(v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 80); }
  // Número con código de país, como lo pide WhatsApp. '' si no está completo.
  function telefono(p) {
    var t = String(p.telefono || p.cliente_telefono || p.telefonoCliente || '').replace(/[^0-9]/g, '');
    return t.length === 10 ? '1' + t : (t.length >= 11 && t.length <= 15 ? t : '');
  }
  function nombre(p) { var n = plano(p.cliente || p.nombre, 60); return /^cliente(\s+\d+)?$/i.test(n) ? '' : n; }
  // «1. Torta (Triple — $17)» → «Torta, Triple». Los iguales se juntan.
  function renglones(p) {
    var lista = Array.isArray(p.itemsData) && p.itemsData.length ? p.itemsData : String(p.items || '').split(' | ').filter(Boolean).map(function (t) {
      var m = t.match(/^(.*?)\s*-\s*\$([\d.]+)\s*$/); return { nombre: m ? m[1] : t, precio: m ? parseFloat(m[2]) : 0 };
    });
    var g = [], por = {};
    lista.forEach(function (i) {
      var t = plano(i && i.nombre, 140).replace(/^(?:NEW!\s*|\d+\.\s*)+/i, '').replace(/\s*[—–-]\s*\$?\d+(?:\.\d+)?\s*\)$/, ')');
      var c = t.charAt(t.length - 1) === ')' ? t.indexOf(' (') : -1; if (c > 0) t = t.slice(0, c) + ', ' + t.slice(c + 2, -1);
      var notas = plano((Array.isArray(i && i.modificaciones) ? i.modificaciones : []).join(', '), 120); if (notas) t += ' (' + notas + ')';
      var k = t + '|' + i.precio; if (!por[k]) { por[k] = { t: t, n: 0, m: 0 }; g.push(por[k]); }
      por[k].n++; por[k].m += Number(i.precio) || 0;
    });
    return g.map(function (x) { return x.n + ' × ' + x.t + (x.m ? ': ' + dinero(x.m) : ''); });
  }
  function mensaje(p) {
    var n = nombre(p), folio = C.folio(p), total = dinero(C.monto(p)), met = C.metodo(p), d = p.desglose || {};
    var f = C.fecha(p) || new Date(), h = f.getHours(), raya = '────────────';
    var L = ['¡Hola' + (n ? ', ' + n : '') + '! Gracias por tu compra en Tortas Tortuga. Tu orden ' + folio + ' por ' + total + ' ya está confirmada y pagada con ' + met + '. Te adjuntamos tu comprobante digital.', '',
      // Los mismos renglones y en el mismo orden que el comprobante que se ve en pantalla (ver dibujarComprobante).
      '*TORTAS TORTUGA*', 'San Antonio, TX', '210-867-8210', raya, '*Comprobante de pago*', 'Orden: ' + folio, '*PAGADO*',
      'Fecha: ' + f.getDate() + ' ' + MESES[f.getMonth()] + ' ' + f.getFullYear(), 'Hora: ' + ((h % 12) || 12) + ':' + ('0' + f.getMinutes()).slice(-2) + (h < 12 ? ' a. m.' : ' p. m.')];
    if (n) L.push('Cliente: ' + n);
    if (p.tipoServicio) L.push('Servicio: ' + plano(p.tipoServicio, 24));
    L.push(raya); L = L.concat(renglones(p)); L.push(raya);
    if (d.subtotal > 0 && Math.abs(d.subtotal - C.monto(p)) > 0.004) L.push('Subtotal: ' + dinero(d.subtotal));
    if (d.descuento > 0) L.push('Descuento: -' + dinero(d.descuento));
    if (d.impuesto > 0) L.push('Impuesto: ' + dinero(d.impuesto));
    if (d.propina > 0) L.push('Propina: ' + dinero(d.propina));
    if (p.cargoServicio > 0) L.push('Envío: ' + dinero(p.cargoServicio));
    L.push('*Total: ' + total + '*', raya, 'Forma de pago: ' + met, 'Código de validación: ' + String(p.id || '').slice(-4).toUpperCase());
    return L.join('\n');
  }
  function sePuede(p) { return !!p && C.cobrada(p) && !C.esPrueba(p) && p.quiereWA !== false && !!telefono(p); }
  function enlace(p) { return sePuede(p) ? 'https://wa.me/' + telefono(p) + '?text=' + encodeURIComponent(mensaje(p)) : ''; }
  // Lo que se anota en el pedido al abrir WhatsApp (si la persona de veras tocó enviar, eso solo lo sabe WhatsApp).
  function marca(quien) { return { comprobanteWA: { en: new Date().toISOString(), por: String(quien || 'mostrador').slice(0, 60) } }; }

  function nodo(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; }
  function cerrar() { var h = document.getElementById('tt-wa'); if (h) h.remove(); }
  // La hoja que sale al cobrar. Devuelve false si a esta orden no se le puede mandar (y no muestra nada).
  function ofrecer(p, anotar) {
    cerrar(); var url = enlace(p); if (!url || p.comprobanteWA) return false;
    if (!document.getElementById('tt-wa-css')) { var s = nodo('style'); s.id = 'tt-wa-css'; s.textContent =
      '#tt-wa{position:fixed;inset:0;z-index:2147482000;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.65);font-family:Outfit,system-ui,sans-serif}' +
      '#tt-wa .tt-wa-c{box-sizing:border-box;width:100%;max-width:440px;background:#1a1a1a;color:#fff;border-radius:18px 18px 0 0;padding:1.2rem 1.1rem calc(1.1rem + env(safe-area-inset-bottom))}' +
      '@media(min-width:700px){#tt-wa{align-items:center}#tt-wa .tt-wa-c{border-radius:18px}}' +
      '#tt-wa h2{margin:0 0 .35rem;font-size:1.15rem;color:#fff}#tt-wa p{margin:0 0 1rem;color:#ccc;font-size:.95rem;line-height:1.45;overflow-wrap:anywhere}' +
      '#tt-wa a,#tt-wa button{box-sizing:border-box;display:flex;align-items:center;justify-content:center;width:100%;min-height:50px;border-radius:12px;font:700 1rem Outfit,system-ui,sans-serif;text-decoration:none;cursor:pointer}' +
      '#tt-wa a{background:#25D366;color:#06210f;border:0;margin-bottom:.55rem}#tt-wa button{background:none;color:#ddd;border:1px solid rgba(255,255,255,.22)}' +
      '#tt-wa a:focus-visible,#tt-wa button:focus-visible{outline:3px solid #fff;outline-offset:2px}'; document.head.appendChild(s); }
    var h = nodo('div'), c = nodo('div', 'tt-wa-c'), n = nombre(p) || 'el cliente', fin = telefono(p).slice(-4);
    h.id = 'tt-wa'; h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-label', 'Enviar comprobante por WhatsApp');
    c.appendChild(nodo('h2', '', 'Cobrado con ' + C.metodo(p)));
    c.appendChild(nodo('p', '', (p.quiereWA === true ? n.charAt(0).toUpperCase() + n.slice(1) + ' pidió su comprobante por WhatsApp.' : 'Pregúntale a ' + n + ' si quiere su comprobante por WhatsApp.') + ' Teléfono que termina en ' + fin + '.'));
    var a = nodo('a', 'tt-wa-si', 'Enviar por WhatsApp'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.addEventListener('click', function () { try { anotar && anotar(); } catch (e) {} setTimeout(cerrar, 0); });
    var b = nodo('button', 'tt-wa-no', 'Ahora no'); b.type = 'button'; b.addEventListener('click', cerrar);
    c.appendChild(a); c.appendChild(b); h.appendChild(c);
    h.addEventListener('click', function (e) { if (e.target === h) cerrar(); });
    h.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrar(); });
    document.body.appendChild(h); a.focus({ preventScroll: true }); return true;
  }
  window.TTComprobante = { telefono: telefono, mensaje: mensaje, enlace: enlace, sePuede: sePuede, marca: marca, ofrecer: ofrecer, cerrar: cerrar };
})();
