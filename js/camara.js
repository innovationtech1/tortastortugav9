// camara.js — La cámara dentro de la app: se ve en la pantalla de Tortas Tortuga, sin abrir la del teléfono.
// TTCamara.abrir({titulo}) devuelve la foto (Blob) o null si se cerró. También deja escoger una foto guardada.
(function () {
  function el(t, a, h) { var e = document.createElement(t); Object.keys(a || {}).forEach(function (k) { if (k === 'text') e.textContent = a[k]; else e.setAttribute(k, a[k]); }); (h || []).forEach(function (x) { if (x) e.appendChild(x); }); return e; }
  var CSS = '#tt-camara{position:fixed;inset:0;z-index:100050;background:#000;color:#fff;display:flex;flex-direction:column;font-family:inherit;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}#tt-camara [hidden]{display:none!important}' +
    '.tt-cam-t{display:flex;align-items:center;gap:.6rem;padding:.5rem .6rem .5rem 1rem}.tt-cam-t h2{flex:1;margin:0;font-size:1.05rem;color:#fff}' +
    '.tt-cam-v{flex:1;min-height:0;position:relative;display:flex;align-items:center;justify-content:center}.tt-cam-v video,.tt-cam-v img{width:100%;height:100%;object-fit:contain}.tt-cam-m{padding:1.2rem;text-align:center;line-height:1.5;margin:0}' +
    '.tt-cam-b{display:flex;gap:.6rem;padding:.8rem 1rem 1rem;flex-wrap:wrap}#tt-camara button,.tt-cam-e{box-sizing:border-box;min-height:52px;min-width:48px;border-radius:12px;border:1px solid rgba(255,255,255,.45);background:transparent;color:#fff;font:inherit;font-weight:700;padding:0 .9rem;cursor:pointer;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden}' +
    '.tt-cam-b>*{flex:1 1 40%}#tt-camara .tt-cam-si{flex:1 1 100%;background:#FF7A33;border-color:#FF7A33;color:#111;font-size:1.05rem}.tt-cam-e input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}#tt-camara button:focus-visible,.tt-cam-e:focus-within{outline:3px solid #FFD166;outline-offset:2px}';
  var cerrarla = null;
  function abrir(o) {
    if (cerrarla) cerrarla(null);
    return new Promise(function (listo) {
      var flujo = null, lado = 'environment', foto = null, url = '', viva = true, turno = 0, antes = document.activeElement;
      var video = el('video', { playsinline: '', muted: '', autoplay: '', 'aria-label': 'Lo que ve la cámara' }), img = el('img', { alt: 'La foto que tomaste' }), aviso = el('p', { class: 'tt-cam-m', role: 'status', text: 'Abriendo la cámara. Si tu teléfono pide permiso, toca Permitir.' });
      video.muted = true;
      var b = function (t, c, f) { var x = el('button', { type: 'button', class: c || '', text: t }); x.onclick = f; return x; };
      var tomar = b('Tomar foto', 'tt-cam-si', capturar), girar = b('Cambiar cámara', '', function () { lado = lado === 'user' ? 'environment' : 'user'; prender(); });
      var usar = b('Usar esta foto', 'tt-cam-si', function () { salir(foto); }), otra = b('Tomar otra', '', function () { quitar(); prender(); });
      var archivo = el('input', { type: 'file', accept: 'image/*', 'aria-label': 'Escoger de mis fotos' }), escoger = el('label', { class: 'tt-cam-e' }, [el('span', { text: 'Escoger de mis fotos' }), archivo]);
      archivo.onchange = function () { if (archivo.files[0]) salir(archivo.files[0]); };
      var x = b('✕', '', function () { salir(null); }); x.setAttribute('aria-label', 'Cerrar la cámara');
      var v = el('div', { id: 'tt-camara', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tt-cam-h' }, [el('style', { text: CSS }), el('div', { class: 'tt-cam-t' }, [el('h2', { id: 'tt-cam-h', text: (o && o.titulo) || 'Tomar foto' }), x]), el('div', { class: 'tt-cam-v' }, [video, img, aviso]), el('div', { class: 'tt-cam-b' }, [tomar, usar, girar, otra, escoger])]);
      function ver(k) { video.hidden = k !== 'viva'; tomar.hidden = girar.hidden = k !== 'viva'; img.hidden = usar.hidden = otra.hidden = k !== 'foto'; aviso.hidden = k !== 'aviso'; escoger.hidden = k === 'foto'; }
      function apagar() { turno++; if (flujo) flujo.getTracks().forEach(function (t) { t.stop(); }); flujo = null; video.srcObject = null; }
      function quitar() { if (url) URL.revokeObjectURL(url); url = ''; foto = null; }
      function decir(t) { aviso.textContent = t; ver('aviso'); }
      function prender() {
        apagar(); var mio = turno, md = navigator.mediaDevices;
        if (!md || !md.getUserMedia) return decir('Este teléfono no deja usar la cámara aquí. Escoge una de tus fotos.');
        decir('Abriendo la cámara. Si tu teléfono pide permiso, toca Permitir.');
        md.getUserMedia({ video: { facingMode: { ideal: lado } }, audio: false }).then(function (s) {
          if (!viva || mio !== turno) return s.getTracks().forEach(function (t) { t.stop(); });
          flujo = s; video.srcObject = s; ver('viva'); var p = video.play(); if (p && p.catch) p.catch(function () {}); tomar.focus();
        }).catch(function (e) {
          if (!viva || mio !== turno) return;
          decir(/NotAllowed|Security/.test(e && e.name || '') ? 'No hay permiso para la cámara. Dáselo en los ajustes del navegador, o escoge una de tus fotos.' : 'No se pudo abrir la cámara. Escoge una de tus fotos.');
        });
      }
      function capturar() {
        if (!video.videoWidth) return;
        var c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext('2d').drawImage(video, 0, 0);
        c.toBlob(function (d) { if (!viva || !d) return; apagar(); foto = d; url = URL.createObjectURL(d); img.src = url; ver('foto'); usar.focus(); }, 'image/jpeg', .9);
      }
      function tecla(e) {
        if (e.key === 'Escape') { e.stopPropagation(); salir(null); }
        if (e.key === 'Tab') { var f = [].filter.call(v.querySelectorAll('button,input'), function (n) { return n.getClientRects().length; }), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); }
      }
      // Al salir de la app la cámara se apaga; al volver se prende otra vez.
      function oculta() { if (document.hidden) apagar(); else if (!foto) prender(); }
      function salir(d) { if (!viva) return; viva = false; cerrarla = null; apagar(); quitar(); document.removeEventListener('visibilitychange', oculta); v.remove(); if (antes && antes.isConnected && antes.focus) antes.focus(); listo(d); }
      cerrarla = salir; v.addEventListener('keydown', tecla); document.addEventListener('visibilitychange', oculta);
      document.body.appendChild(v); x.focus(); prender();
    });
  }
  window.TTCamara = { abrir: abrir };
})();
