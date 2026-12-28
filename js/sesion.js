// La sesión del personal dura 8 horas desde que puso su PIN. Va antes que todo en cada página: si ya se cumplieron, se
// borra y la página se comporta como con cualquiera que no ha entrado (pide número y PIN).
(function () {
    var HORAS = 8, INICIO = 'tt_emp_inicio';
    var DATOS = ['tt_cajero_id', 'tt_cajero_nombre', 'tt_cajero_rol', 'tt_cajero_ts', 'tt_emp_id', 'tt_emp_pin', 'tt_emp_ts',
        'tt_emp_docid', 'tt_emp_nombre', 'tt_emp_rol', 'tt_admin_logged', INICIO];
    function leer(k) { try { return localStorage.getItem(k) || sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }
    function hay() { return !!(leer('tt_emp_id') || leer('tt_cajero_id')); }
    function borrar() { DATOS.forEach(function (k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) {} }); }
    // true si la sesión se acaba de vencer.
    function revisar() {
        try {
            if (!hay()) { localStorage.removeItem(INICIO); return false; }
            var t = parseInt(localStorage.getItem(INICIO), 10);
            if (!t || t > Date.now() + 60000) { localStorage.setItem(INICIO, String(Date.now())); return false; }
            if (Date.now() - t < HORAS * 3600000) return false;
        } catch (e) { return false; }
        borrar(); return true;
    }
    revisar();
    // Las pantallas del equipo no se abren sin haber entrado con número y PIN.
    if (!hay() && /\/pages\/(?:admin|cocina|clientes|control|dashboard|disponibles|mapa|mi-ruta|mis-pedidos|pagos|reportes)(?:\.html)?$/.test(location.pathname)) {
        location.replace('empleados.html');
    }
    // Con la página abierta también se cumple, pero sin tirar una orden que se está tomando o cobrando.
    function ocupado() {
        var c = window._cuentasSys;
        if (c && c.cuentas && c.cuentas.some(function (x) { return x.items && x.items.length; })) return true;
        return !!document.querySelector('#tt-wa, .modal.active, .modal-overlay.active, .caja-overlay.active');
    }
    function alCorriente() {
        if (!hay() || ocupado() || !revisar()) return;
        var ir = function () { location.replace(location.pathname.indexOf('/pages/') >= 0 ? 'empleados.html' : 'pages/empleados.html'); };
        if (window.ttCerrarCuenta) window.ttCerrarCuenta().then(ir, ir); else ir();
    }
    setInterval(alCorriente, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) alCorriente(); });
    window.ttRevisarSesion = alCorriente;
})();
