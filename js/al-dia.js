// Siempre la última versión: abrir una página ya trae lo más nuevo (sw.js). Esto cubre la que se quedó abierta:
// al volver a ella, si hay versión nueva, se actualiza sola. Si se está haciendo algo, solo avisa con un botón.
(function () {
    var base = null, hayNueva = false, revisando = false, toco = false, ultimo = 0, cada = 10 * 60000;
    var dir = location.href.split('#')[0];
    function firma() {
        return fetch(dir, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.text() : null; }).catch(function () { return null; });
    }
    function visible(e) { return !!(e && e.getClientRects().length); }
    function ocupado() {
        // En la calle no se corta el recorrido ni la ubicación en vivo.
        if (/\/(mi-ruta|mapa|ubicacion)(\.html)?$/.test(location.pathname)) return true;
        var c = window._cuentasSys;
        if (c && c.cuentas && c.cuentas.some(function (x) { return x.items && x.items.length; })) return true;
        if ([].some.call(document.querySelectorAll('[role=dialog]:not(.nvo-panel), dialog[open], .modal.active, .modal-overlay.active, .caja-overlay.active, #tt-wa'), visible)) return true;
        // NOVA es la primera pantalla: solo cuenta si se está usando o guiando un pago.
        if (visible(document.querySelector('.nvo-panel')) && (document.querySelector('.nvo-guiando') || Date.now() - ultimo < 30 * 60000)) return true;
        // Una ventana encima de la página, aunque no diga que lo es.
        for (var e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); e && e !== document.body; e = e.parentElement) {
            if (getComputedStyle(e).position === 'fixed' && !/nvo-panel/.test(e.className)) return true;
        }
        return [].some.call(document.querySelectorAll('input, textarea'), function (i) {
            return visible(i) && !/^(checkbox|radio|button|submit|hidden|range|color)$/.test(i.type) && i.value !== i.defaultValue;
        });
    }
    function reciente() { try { return Date.now() - (+sessionStorage.getItem('tt_al_dia') || 0) < 60000; } catch (e) { return true; } }
    function recargar() { try { sessionStorage.setItem('tt_al_dia', Date.now()); } catch (e) {} location.reload(); }
    function avisar() {
        if (document.getElementById('tt-al-dia')) return;
        var d = document.createElement('div'); d.id = 'tt-al-dia'; d.setAttribute('role', 'status');
        d.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);left:50%;transform:translateX(-50%);z-index:2147483000;display:flex;align-items:center;gap:.5rem;max-width:calc(100vw - 20px);box-sizing:border-box;padding:.35rem .4rem .35rem .9rem;border-radius:14px;background:#1c1c1c;border:1px solid #FF7A33;color:#fff;font:600 .9rem system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.45)';
        d.appendChild(document.createTextNode('Hay una versión nueva'));
        [['Actualizar', '#FF7A33', '#111', recargar], ['✕', 'transparent', '#fff', function () { d.remove(); }]].forEach(function (b) {
            var x = document.createElement('button'); x.type = 'button'; x.textContent = b[0]; x.onclick = b[3];
            if (b[0] === '✕') x.setAttribute('aria-label', 'Cerrar aviso');
            x.style.cssText = 'min-height:44px;min-width:44px;width:auto;margin:0;padding:0 .8rem;border:0;border-radius:10px;font:700 .9rem system-ui,sans-serif;cursor:pointer;background:' + b[1] + ';color:' + b[2];
            d.appendChild(x);
        });
        document.body.appendChild(d);
    }
    function revisar(alVolver) {
        if (base === null || revisando) return;
        revisando = true;
        (hayNueva ? Promise.resolve(null) : firma()).then(function (t) {
            revisando = false;
            if (t !== null && t !== base) hayNueva = true;
            if (!hayNueva) return;
            if (alVolver && !toco && !reciente() && !ocupado()) recargar(); else avisar();
        });
    }
    ['pointerdown', 'keydown'].forEach(function (t) { addEventListener(t, function () { toco = true; ultimo = Date.now(); }, true); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { toco = false; revisar(true); } });
    addEventListener('pageshow', function (e) { if (e.persisted) { toco = false; revisar(true); } });
    addEventListener('load', function () { setTimeout(function () { firma().then(function (t) { base = t; }); }, 1500); });
    setInterval(function () { if (document.hidden) return; if (base === null) firma().then(function (t) { base = t; }); else revisar(false); }, cada);
})();
