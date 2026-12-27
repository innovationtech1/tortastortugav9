// comprobante-wa.js — Comprobante de compra por WhatsApp. Lo usan los lugares donde se cobra (Caja, Mis pedidos, Mi
// ruta) y NOVA. Abre WhatsApp en el aparato del negocio con el mensaje ya escrito para el cliente; la persona solo
// toca enviar. No usa claves, servidor ni servicios de paga. Necesita cobros.js.
// Solo para órdenes ya pagadas de verdad: ni por cobrar, ni canceladas, ni pagos de prueba, ni si el cliente dijo que no.
(function () {
  var C = window.TTCobros;
  function dinero(n) { return '$' + (Math.round((Number(n) || 0) * 100) / 100).toFixed(2); }
  function plano(v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 80); }
  // Número con código de país, como lo pide WhatsApp. '' si no está completo.
  function telefono(p) {
    var t = String(p.telefono || p.cliente_telefono || p.telefonoCliente || '').replace(/[^0-9]/g, '');
    return t.length === 10 ? '1' + t : (t.length >= 11 && t.length <= 15 ? t : '');
  }
  function nombre(p) { var n = plano(p.cliente || p.nombre, 60); return /^cliente(\s+\d+)?$/i.test(n) ? '' : n; }
  // Va junto con la imagen: solo el saludo. El detalle está en el comprobante.
  function mensaje(p) {
    var n = nombre(p);
    return '¡Hola' + (n ? ', ' + n : '') + '! Gracias por tu compra en Tortas Tortuga. Tu orden ' + C.folio(p) + ' por ' + dinero(C.monto(p)) + ' ya está confirmada y pagada con ' + C.metodo(p) + '. Te adjuntamos tu comprobante digital.';
  }
  function sePuede(p) { return !!p && C.cobrada(p) && !C.esPrueba(p) && p.quiereWA !== false && !!telefono(p); }
  function enlace(p) { return sePuede(p) ? 'https://wa.me/' + telefono(p) + '?text=' + encodeURIComponent(mensaje(p)) : ''; }
  // Lo que se anota en el pedido al abrir WhatsApp (si la persona de veras tocó enviar, eso solo lo sabe WhatsApp).
  function marca(quien) { return { comprobanteWA: { en: new Date().toISOString(), por: String(quien || 'mostrador').slice(0, 60) } }; }

  function nodo(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; }
  function cerrar() { var h = document.getElementById('tt-wa'); if (h) h.remove(); }
  // La hoja que sale al cobrar: manda SIEMPRE la imagen del comprobante.
  // · En el teléfono abre «Compartir» con la imagen: se escoge WhatsApp y al cliente.
  // · En la computadora, o si el cliente no está en los contactos: copia la imagen y abre su chat para pegarla. (Un
  //   enlace de WhatsApp puede abrir el chat de un número, pero no llevar una imagen; eso solo lo hace su API de paga.)
  // Devuelve false si a esta orden no se le puede mandar. «otraVez»: la persona lo pidió, aunque ya se haya mandado.
  function ofrecer(p, anotar, otraVez) {
    cerrar(); var url = enlace(p); if (!url || (p.comprobanteWA && !otraVez)) return false;
    if (!document.getElementById('tt-wa-css')) { var s = nodo('style'); s.id = 'tt-wa-css'; s.textContent =
      '#tt-wa{position:fixed;inset:0;z-index:2147482000;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.65);font-family:Outfit,system-ui,sans-serif}' +
      '#tt-wa .tt-wa-c{box-sizing:border-box;width:100%;max-width:440px;background:#1a1a1a;color:#fff;border-radius:18px 18px 0 0;padding:1.2rem 1.1rem calc(1.1rem + env(safe-area-inset-bottom))}' +
      '@media(min-width:700px){#tt-wa{align-items:center}#tt-wa .tt-wa-c{border-radius:18px}}' +
      '#tt-wa h2{margin:0 0 .35rem;font-size:1.15rem;color:#fff}#tt-wa p{margin:0 0 1rem;color:#ccc;font-size:.95rem;line-height:1.45;overflow-wrap:anywhere}' +
      '#tt-wa a,#tt-wa button{box-sizing:border-box;display:flex;align-items:center;justify-content:center;width:100%;min-height:50px;border-radius:12px;font:700 1rem Outfit,system-ui,sans-serif;text-decoration:none;cursor:pointer}' +
      '#tt-wa button{background:none;color:#ddd;border:1px solid rgba(255,255,255,.22);margin-bottom:.55rem}#tt-wa a,#tt-wa .tt-wa-si{background:#25D366;color:#06210f;border:0;margin-bottom:.55rem}#tt-wa button:disabled{opacity:.5}#tt-wa .tt-wa-no{margin:0}' +
      '#tt-wa .tt-wa-c{max-height:94dvh;overflow-y:auto}#tt-wa .tt-wa-foto{height:min(34dvh,260px);margin-bottom:.8rem;border-radius:12px;background:#0f0f0f;display:flex;justify-content:center;align-items:flex-start;overflow:hidden;color:#999;font-size:.9rem;line-height:min(34dvh,260px)}#tt-wa .tt-wa-foto img{width:62%;display:block}#tt-wa .tt-wa-nota{margin:0 0 .6rem;font-size:.86rem;text-align:center}#tt-wa .tt-wa-nota:empty{display:none}' +
      '#tt-wa a:focus-visible,#tt-wa button:focus-visible{outline:3px solid #fff;outline-offset:2px}'; document.head.appendChild(s); }
    var h = nodo('div'), c = nodo('div', 'tt-wa-c'), n = nombre(p) || 'el cliente', fin = telefono(p).slice(-4);
    h.id = 'tt-wa'; h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-label', 'Enviar comprobante por WhatsApp');
    c.appendChild(nodo('h2', '', 'Cobrado con ' + C.metodo(p)));
    c.appendChild(nodo('p', '', (p.quiereWA === true ? n.charAt(0).toUpperCase() + n.slice(1) + ' pidió su comprobante por WhatsApp.' : 'Pregúntale a ' + n + ' si quiere su comprobante por WhatsApp.') + ' Teléfono que termina en ' + fin + '.'));
    var foto = nodo('div', 'tt-wa-foto', 'Preparando el comprobante…'), nota = nodo('p', 'tt-wa-nota'), listo = null, vivo = true;
    var a = nodo('button', 'tt-wa-si', 'Enviar imagen por WhatsApp'), chat = nodo('button', 'tt-wa-chat', 'Copiar imagen y abrir su chat');
    a.type = chat.type = 'button'; a.disabled = chat.disabled = true; nota.setAttribute('role', 'status');
    var marcar = function () { try { anotar && anotar(); } catch (e) {} };
    function comparte() { try { var f = [new File([listo.blob], listo.nombre, { type: 'image/png' })]; return navigator.share && navigator.canShare && navigator.canShare({ files: f }) ? f : null; } catch (e) { return null; } }
    a.addEventListener('click', function () {
      var f = comparte(); if (!f) return;
      navigator.share({ files: f, text: mensaje(p) }).then(function () { marcar(); cerrar(); }, function (e) { if (!e || e.name !== 'AbortError') nota.textContent = 'No se pudo abrir Compartir. Usa el otro botón.'; });
    });
    function abreChat(copiada) {
      var l = nodo('a', 'tt-wa-abre', copiada ? 'Abrir el chat de ' + n + ' y pegar' : 'Abrir el chat de ' + n); l.href = url; l.target = '_blank'; l.rel = 'noopener noreferrer';
      l.addEventListener('click', function () { marcar(); setTimeout(cerrar, 0); });
      nota.textContent = copiada ? 'Imagen copiada. En el chat, pégala y envíala.' : 'La imagen se guardó en este aparato. En el chat, adjúntala y envíala.';
      chat.replaceWith(l); a.style.display = 'none'; l.focus();
    }
    chat.addEventListener('click', function () {
      var baja = function () { var d = nodo('a'); d.href = listo.url; d.download = listo.nombre; document.body.appendChild(d); d.click(); d.remove(); abreChat(false); };
      try { navigator.clipboard.write([new ClipboardItem({ 'image/png': listo.blob })]).then(function () { abreChat(true); }, baja); } catch (e) { baja(); }
    });
    window.TTComprobanteImg.deCobro(p).then(function (i) {
      if (!vivo || !h.isConnected) return URL.revokeObjectURL(i.url);
      listo = i; var im = nodo('img'); im.src = i.url; im.alt = i.alt; foto.textContent = ''; foto.appendChild(im); a.disabled = chat.disabled = false;
      if (comparte()) nota.textContent = 'Escoge WhatsApp y luego a ' + n + '.'; else { a.style.display = 'none'; chat.classList.add('tt-wa-si'); }
    }, function () { foto.textContent = 'No se pudo crear la imagen en este aparato.'; });
    var b = nodo('button', 'tt-wa-no', 'Ahora no'); b.type = 'button'; b.addEventListener('click', cerrar);
    c.appendChild(foto); c.appendChild(a); c.appendChild(chat); c.appendChild(nota); c.appendChild(b); h.appendChild(c);
    h.addEventListener('click', function (e) { if (e.target === h) cerrar(); });
    h.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrar(); });
    document.body.appendChild(h); b.focus({ preventScroll: true }); return true;
  }
  window.TTComprobante = { telefono: telefono, mensaje: mensaje, enlace: enlace, sePuede: sePuede, marca: marca, ofrecer: ofrecer, cerrar: cerrar };
})();
