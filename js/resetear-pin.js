// resetear-pin.js — El gerente le pone un PIN nuevo a un empleado que olvidó el suyo. Lo autoriza con su propio PIN.
// Cambia primero la cuenta con la que el empleado entra y después su ficha; si la ficha falla, regresa la cuenta a como
// estaba. Todo pasa en una conexión aparte: la sesión del gerente sigue abierta.
(function () {
  var FB = 'https://www.gstatic.com/firebasejs/10.12.0/', AQUI = (document.currentScript || {}).src || location.href;
  function leer(k) { try { return localStorage.getItem(k) || sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function facil(p) { return /^(\d)\1+$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p); }
  function el(t, a, h) { var e = document.createElement(t); Object.keys(a || {}).forEach(function (k) { if (k === 'text') e.textContent = a[k]; else e.setAttribute(k, a[k]); }); (h || []).forEach(function (x) { if (x) e.appendChild(x); }); return e; }
  function correo(num) { return num.toLowerCase() + '@tortuga.local'; }
  function porque(e, otro) { var c = (e && e.code) || ''; return /network/.test(c) ? 'No hay conexión. Intenta otra vez.' : /too-many/.test(c) ? 'Demasiados intentos. Espera unos minutos.' : otro; }
  function falta(t, campo) { var e = new Error(t); e.campo = campo; return e; }

  async function cambiar(quien, nuevo, pinJefe, antes) {
    var m = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js'), import(new URL('firebase-config.js', AQUI).href)]);
    var A = m[1], F = m[2], app = m[0].getApps().find(function (a) { return a.name === 'autoriza'; }) || m[0].initializeApp(m[3].auth.app.options, 'autoriza');
    var auth = A.getAuth(app), db = F.getFirestore(app), yo = leer('tt_emp_id').toUpperCase(), u, ficha;
    await A.setPersistence(auth, A.inMemoryPersistence);
    try {
      // 1) ¿De verdad es el gerente?
      try { u = (await A.signInWithEmailAndPassword(auth, correo(yo), yo + pinJefe)).user; }
      catch (e) { throw falta(porque(e, 'Tu PIN no es correcto.'), 'jefe'); }
      var s = await F.getDoc(F.doc(db, 'staff', u.uid));
      if (!s.exists() || String(s.data().rol).toLowerCase() !== 'gerente') throw new Error('Solo el gerente puede cambiar el PIN de un empleado.');
      ficha = await F.getDoc(F.doc(db, 'empleados', quien.id));
      if (!ficha.exists() || !ficha.data().empleadoId) throw new Error('No se encontró la ficha de este empleado.');
      var num = String(ficha.data().empleadoId).toUpperCase(), viejo = antes || String(ficha.data().pin || '');
      if (num === yo) throw new Error('Tu propio PIN se cambia en tu perfil.');
      // 2) La cuenta con la que entra.
      try { if (!viejo) throw {}; u = (await A.signInWithEmailAndPassword(auth, correo(num), num + viejo)).user; }
      catch (e) { throw falta(porque(e, antes ? 'Ese PIN de antes tampoco es el suyo. No se cambió nada.' : 'El PIN guardado no es con el que entra. Si sabes su PIN de antes, escríbelo abajo.'), 'antes'); }
      try { await A.updatePassword(u, num + nuevo); }
      catch (e) { throw new Error(porque(e, 'No se pudo cambiar. Su PIN de antes sigue igual.')); }
      // 3) Su ficha, con la sesión del gerente.
      try { await window.TTPin.guardar(quien.id, { pin: nuevo }); }
      catch (e) {
        try { await A.updatePassword(u, num + viejo); }
        catch (e2) { throw new Error('El PIN nuevo ya sirve para entrar, pero no se guardó en su ficha. Revisa la conexión y avisa.'); }
        throw new Error('No se pudo guardar. Su PIN de antes sigue igual.');
      }
    } finally { A.signOut(auth).catch(function () {}); }
  }

  function abrir(quien) {
    cerrar();
    var antesFoco = document.activeElement;
    var pin = function (id, auto) { return el('input', { id: id, type: 'password', inputmode: 'numeric', maxlength: '6', autocomplete: auto || 'off' }); };
    var campo = function (t, e) { return el('div', {}, [el('label', { for: e.id, text: t }), e]); };
    var nuevo = pin('tt-rp-nuevo', 'new-password'), otra = pin('tt-rp-otra', 'new-password'), viejo = pin('tt-rp-antes'), jefe = pin('tt-rp-jefe');
    var cViejo = campo('Su PIN de antes', viejo), err = el('p', { class: 'tt-rp-err', role: 'alert' });
    cViejo.hidden = true;
    var si = el('button', { type: 'submit', class: 'tt-rp-si', text: 'Cambiar el PIN' }), no = el('button', { type: 'button', class: 'tt-rp-no', text: 'Cancelar' });
    var f = el('form', { class: 'tt-rp-c', novalidate: '' }, [el('h2', { id: 'tt-rp-t', text: 'PIN nuevo para ' + quien.nombre }), el('p', { class: 'tt-rp-n', text: quien.numero + '. Usa 6 números que no sean fáciles de adivinar.' }),
      campo('PIN nuevo', nuevo), campo('Escríbelo otra vez', otra), cViejo, campo('Tu PIN de gerente, para autorizar', jefe), err, si, no]);
    var v = el('div', { id: 'tt-resetear', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tt-rp-t' }, [el('style', { text: CSS }), f]);
    var ocupado = false, salir = function () { if (!ocupado) cerrar(); };
    no.onclick = salir; v.addEventListener('keydown', function (e) { if (e.key === 'Escape') salir(); });
    f.onsubmit = async function (e) {
      e.preventDefault(); if (ocupado) return;
      var a = nuevo.value.trim(), mal = !/^\d{6}$/.test(a) ? ['El PIN nuevo debe ser de 6 números.', nuevo] : facil(a) ? ['Ese PIN es muy fácil de adivinar. Usa otros 6 números.', nuevo] : a !== otra.value.trim() ? ['Los dos PIN nuevos no son iguales.', otra] : !/^\d{4,6}$/.test(jefe.value.trim()) ? ['Falta tu PIN de gerente.', jefe] : null;
      if (mal) { err.textContent = mal[0]; mal[1].focus(); return; }
      err.textContent = ''; ocupado = si.disabled = no.disabled = true; si.textContent = 'Cambiando…';
      try {
        await cambiar(quien, a, jefe.value.trim(), cViejo.hidden ? '' : viejo.value.trim());
        ocupado = false;
        var ok = el('button', { type: 'button', class: 'tt-rp-si', text: 'Listo' }); ok.onclick = cerrar;
        f.replaceChildren(el('h2', { id: 'tt-rp-t', text: 'PIN cambiado' }), el('p', { class: 'tt-rp-n', role: 'status', text: quien.nombre + ' ya puede entrar con ' + quien.numero + ' y su PIN nuevo. El de antes ya no sirve. Díselo en persona.' }), ok); ok.focus();
      } catch (x) {
        ocupado = si.disabled = no.disabled = false; si.textContent = 'Cambiar el PIN';
        err.textContent = x.campo || !x.code ? x.message : 'No se pudo cambiar. Intenta otra vez.';
        if (x.campo === 'jefe') { jefe.value = ''; jefe.focus(); }
        if (x.campo === 'antes') { cViejo.hidden = false; viejo.focus(); }
      }
    };
    v._antes = antesFoco; document.body.appendChild(v); nuevo.focus();
  }
  function cerrar() { var v = document.getElementById('tt-resetear'); if (!v) return; var a = v._antes; v.remove(); if (a && a.isConnected && a.focus) a.focus(); }
  var CSS = '#tt-resetear{position:fixed;inset:0;z-index:100040;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;padding:1rem;font-family:inherit}' +
    '.tt-rp-c{box-sizing:border-box;background:#1C1C1C;color:#fff;border-radius:16px;padding:1.2rem;width:100%;max-width:400px;max-height:92vh;overflow-y:auto;display:grid;gap:.8rem}.tt-rp-c>*{min-width:0;margin:0}.tt-rp-c [hidden]{display:none}' +
    '.tt-rp-c h2{font-size:1.15rem;color:#fff}.tt-rp-n{color:#bbb;font-size:.9rem;line-height:1.45}.tt-rp-c label{display:block;margin-bottom:.3rem;font-size:.88rem;color:#ddd}' +
    '.tt-rp-c input{box-sizing:border-box;width:100%;min-height:46px;padding:.4rem .7rem;border-radius:10px;border:1px solid rgba(255,255,255,.35);background:#111;color:#fff;font:inherit;font-size:18px;letter-spacing:.2em}' +
    '.tt-rp-err{color:#FF9B8F;font-weight:700;font-size:.9rem}.tt-rp-err:empty{display:none}.tt-rp-c button{min-height:48px;border-radius:12px;font:inherit;font-weight:800;cursor:pointer}' +
    '.tt-rp-si{border:none;background:#FF7A33;color:#111}.tt-rp-no{border:1px solid rgba(255,255,255,.35);background:transparent;color:#fff}.tt-rp-c button:disabled{opacity:.6}.tt-rp-c :focus-visible{outline:3px solid #FFD166;outline-offset:2px}';
  window.TTPin = { abrir: abrir, guardar: function () { return Promise.reject(new Error('sin conexión a la base')); } };
})();
