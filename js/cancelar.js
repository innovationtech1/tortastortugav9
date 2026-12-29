// cancelar.js — Cancelar una orden, también si ya está pagada. La autoriza el gerente con su número y su PIN, en
// cualquier pantalla y sin cerrar la sesión del empleado. La orden no se borra: queda cancelada, con quién, cuándo,
// por qué y cómo se regresó el dinero, y deja de contar como venta. La app no mueve dinero: solo lo anota.
(function () {
  var MOTIVOS = ['El cliente ya no la quiso', 'Error al tomar la orden', 'Error al cobrar', 'Se acabó un producto', 'Es una orden de prueba', 'Otro motivo'];
  var FB = 'https://www.gstatic.com/firebasejs/10.12.0/', AQUI = (document.currentScript || {}).src || location.href;
  function leer(k) { try { return sessionStorage.getItem(k) || localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function esJefe(rol) { return /^(gerente|supervisor)$/i.test(String(rol || '').trim()); }
  function sePuede(p) { return !!p && !/cancel/i.test(String(p.estado || '')); }
  function numero(t) { t = String(t || '').trim().toUpperCase().replace(/\s+/g, ''); return /^\d+$/.test(t) ? 'EMP-' + t.padStart(3, '0') : t.replace(/^EMP-?/, 'EMP-'); }
  function el(t, a, h) { var e = document.createElement(t); Object.keys(a || {}).forEach(function (k) { if (k === 'text') e.textContent = a[k]; else e.setAttribute(k, a[k]); }); (h || []).forEach(function (x) { if (x) e.appendChild(x); }); return e; }

  // Entra aparte con la cuenta del gerente, revisa su puesto, guarda y sale. Quien usa la pantalla sigue con su sesión.
  async function autorizarYGuardar(num, pin, p, datos) {
    var m = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js'), import(new URL('firebase-config.js', AQUI).href)]);
    var A = m[1], F = m[2], app = m[0].getApps().find(function (a) { return a.name === 'autoriza'; }) || m[0].initializeApp(m[3].auth.app.options, 'autoriza');
    var auth = A.getAuth(app), db = F.getFirestore(app), u;
    await A.setPersistence(auth, A.inMemoryPersistence);
    try { u = (await A.signInWithEmailAndPassword(auth, num.toLowerCase() + '@tortuga.local', num + pin)).user; }
    catch (e) { throw new Error(/network/.test(e.code || '') ? 'No hay conexión. Intenta otra vez.' : /too-many/.test(e.code || '') ? 'Demasiados intentos. Espera unos minutos.' : 'El número o el PIN no es correcto.'); }
    try {
      var s = await F.getDoc(F.doc(db, 'staff', u.uid)), yo = s.exists() ? s.data() : {};
      if (!esJefe(yo.rol)) throw new Error('Solo el gerente puede cancelar una orden.');
      var ref = F.doc(db, 'pedidos', p.id), foto = await F.getDoc(ref);
      if (!foto.exists()) throw new Error('Esa orden ya no existe.');
      var hoy = foto.data(); if (!sePuede(hoy)) throw new Error('Esa orden ya estaba cancelada.');
      if ((hoy.estadoPago === 'Pagado') !== (p.estadoPago === 'Pagado')) throw new Error('El pago de esta orden acaba de cambiar. Cierra esta ventana y ábrela otra vez.');
      var quien = yo.nombre || num, ya = new Date().toISOString(), C = window.TTCobros;
      var cambio = { estado: 'Cancelado ❌', estadoAntes: hoy.estado || '', canceladoEn: ya, canceladoPor: quien, canceladoPorId: num, canceladoMotivo: datos.motivo, pagoAvisado: null };
      if (hoy.estadoPago === 'Pagado') cambio.devuelto = { metodo: datos.devuelve, monto: datos.devuelve === 'Ninguno' ? 0 : C.monto(hoy), en: ya, cajaId: C.miId() };
      var lote = F.writeBatch(db);
      lote.update(ref, cambio);
      lote.set(F.doc(F.collection(db, 'cancelaciones')), { pedidoId: p.id, folio: C.folio(hoy), cliente: hoy.cliente || '', total: hoy.total || '', totalNum: C.monto(hoy), items: hoy.items || '', estadoAlCancelar: hoy.estado || '', estabaPagada: hoy.estadoPago === 'Pagado', devuelto: cambio.devuelto || null, motivo: datos.motivo, nota: datos.nota, canceladoPor: quien, canceladoPorId: num, canceladoEn: ya });
      try { await lote.commit(); } catch (e) { throw new Error('No se pudo guardar. La orden sigue igual; intenta otra vez.'); }
    } finally { A.signOut(auth).catch(function () {}); }
  }

  function abrir(p) {
    if (!sePuede(p)) return;
    cerrar();
    var C = window.TTCobros, pagada = p.estadoPago === 'Pagado', m = C.metodo(p), d = '$' + C.monto(p).toFixed(2), antes = document.activeElement;
    var motivo = el('select', { id: 'tt-can-mot' }, [el('option', { value: '', text: 'Escoge un motivo' })].concat(MOTIVOS.map(function (x) { return el('option', { value: x, text: x }); })));
    var nota = el('input', { id: 'tt-can-nota', type: 'text', maxlength: '200', placeholder: 'Opcional', autocomplete: 'off' });
    var ops = pagada ? [[m, 'Por ' + m]].concat(m === 'Efectivo' ? [] : [['Efectivo', 'En efectivo, de esta caja']], [['Ninguno', 'No hubo dinero que regresar']]) : [];
    if (pagada && m === 'Efectivo') ops[0][1] = 'En efectivo, de esta caja';
    var dev = pagada && el('fieldset', {}, [el('legend', { text: 'Ya pagó ' + d + ' con ' + m + '. ¿Cómo le regresas su dinero?' })].concat(ops.map(function (o) { return el('label', { class: 'tt-can-op' }, [el('input', { type: 'radio', name: 'tt-can-dev', value: o[0] }), el('span', { text: o[1] })]); }), [el('p', { class: 'tt-can-n', text: 'La app solo lo anota. El dinero lo regresas tú.' })]));
    var num = el('input', { id: 'tt-can-num', type: 'text', autocomplete: 'off', autocapitalize: 'characters', value: esJefe(leer('tt_emp_rol') || leer('tt_cajero_rol')) ? C.miId() : '', placeholder: 'EMP-000' });
    var pin = el('input', { id: 'tt-can-pin', type: 'password', inputmode: 'numeric', maxlength: '8', autocomplete: 'off' });
    var err = el('p', { class: 'tt-can-err', role: 'alert' }), si = el('button', { type: 'submit', class: 'tt-can-si', text: 'Cancelar la orden' }), no = el('button', { type: 'button', class: 'tt-can-no', text: 'No, dejarla como está' });
    var campo = function (t, e) { return el('div', {}, [el('label', { for: e.id, text: t }), e]); };
    var f = el('form', { class: 'tt-can-c', novalidate: '' }, [el('h2', { id: 'tt-can-t', text: 'Cancelar la orden ' + C.folio(p) }), el('p', { class: 'tt-can-n', text: (p.cliente || 'Cliente') + ', ' + d }), campo('¿Por qué se cancela?', motivo), campo('Nota', nota), dev || null,
      el('p', { class: 'tt-can-g', text: 'Autoriza el gerente' }), el('div', { class: 'tt-can-2' }, [campo('Número', num), campo('PIN', pin)]), err, si, no]);
    var v = el('div', { id: 'tt-cancelar', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tt-can-t' }, [el('style', { text: CSS }), f]);
    no.onclick = cerrar; v.onclick = function (e) { if (e.target === v) cerrar(); };
    v.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrar(); });
    f.onsubmit = async function (e) {
      e.preventDefault(); err.textContent = ''; if (si.disabled) return;
      var r = dev && dev.querySelector('input:checked'), falta = !motivo.value ? ['Escoge por qué se cancela.', motivo] : dev && !r ? ['Escoge cómo le regresas su dinero.', dev.querySelector('input')] : !num.value.trim() ? ['Falta el número del gerente.', num] : !/^\d{4,8}$/.test(pin.value.trim()) ? ['Falta el PIN del gerente.', pin] : null;
      if (falta) { err.textContent = falta[0]; falta[1].focus(); return; }
      si.disabled = no.disabled = true; si.textContent = 'Cancelando…';
      try {
        await autorizarYGuardar(numero(num.value), pin.value.trim(), p, { motivo: motivo.value, nota: nota.value.trim(), devuelve: r ? r.value : '' });
        cerrar(); var t = 'Orden ' + C.folio(p) + ' cancelada. Ya no cuenta como venta.' + (r && r.value !== 'Ninguno' ? ' Regrésale ' + d + (r.value === 'Efectivo' ? ' en efectivo.' : ' por ' + r.value + '.') : '');
        if (window.ttAlert) window.ttAlert(t); else alert(t);
      } catch (x) { pin.value = ''; err.textContent = x.message || 'No se pudo cancelar. Intenta otra vez.'; si.disabled = no.disabled = false; si.textContent = 'Cancelar la orden'; }
    };
    v._antes = antes; document.body.appendChild(v); motivo.focus();
  }
  function cerrar() { var v = document.getElementById('tt-cancelar'); if (!v) return; var a = v._antes; v.remove(); if (a && a.isConnected && a.focus) a.focus(); }
  var CSS = '#tt-cancelar{position:fixed;inset:0;z-index:100040;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;padding:1rem;font-family:inherit}' +
    '.tt-can-c{box-sizing:border-box;background:#1C1C1C;color:#fff;border-radius:16px;padding:1.2rem;width:100%;max-width:420px;max-height:92vh;overflow-y:auto;display:grid;gap:.8rem}.tt-can-c>*{min-width:0;margin:0}' +
    '.tt-can-c h2{font-size:1.15rem;color:#fff}.tt-can-n{color:#bbb;font-size:.88rem;margin:0}.tt-can-g{font-weight:800;font-size:.95rem}.tt-can-c label,.tt-can-c legend{font-size:.88rem;color:#ddd;padding:0}.tt-can-c>div>label,.tt-can-2 label{display:block;margin-bottom:.3rem}' +
    '.tt-can-c input[type=text],.tt-can-c input[type=password],.tt-can-c select{box-sizing:border-box;width:100%;min-height:46px;padding:.4rem .7rem;border-radius:10px;border:1px solid rgba(255,255,255,.35);background:#111;color:#fff;font:inherit;font-size:16px}' +
    '.tt-can-c fieldset{border:0;padding:0}.tt-can-c legend{margin-bottom:.3rem;font-weight:700;color:#FFD166}.tt-can-op{display:flex;align-items:center;gap:.6rem;min-height:44px;cursor:pointer}.tt-can-op input{width:20px;height:20px;accent-color:#FF5A00}' +
    '.tt-can-2{display:grid;grid-template-columns:1fr 1fr;gap:.7rem}.tt-can-err{color:#FF9B8F;font-weight:700;font-size:.9rem}.tt-can-err:empty{display:none}.tt-can-c button{min-height:48px;border-radius:12px;font:inherit;font-weight:800;cursor:pointer}' +
    '.tt-can-si{border:none;background:#D32F2F;color:#fff}.tt-can-no{border:1px solid rgba(255,255,255,.35);background:transparent;color:#fff}.tt-can-c button:disabled{opacity:.6}.tt-can-c :focus-visible{outline:3px solid #FF7A33;outline-offset:2px}';
  // Una línea para la tarjeta de una orden cancelada: por qué, quién y qué pasó con el dinero.
  function resumen(p) {
    if (sePuede(p)) return '';
    var v = p.devuelto, C = window.TTCobros;
    return 'Cancelada' + (p.canceladoPor ? ' por ' + p.canceladoPor : '') + (p.canceladoMotivo ? ': ' + p.canceladoMotivo : '') + '.' + (v && v.metodo !== 'Ninguno' ? ' Se regresaron $' + (Number(v.monto) || 0).toFixed(2) + (v.metodo === 'Efectivo' ? ' en efectivo.' : ' por ' + v.metodo + '.') : '');
  }
  window.TTCancelar = { abrir: abrir, sePuede: sePuede, resumen: resumen };
})();
