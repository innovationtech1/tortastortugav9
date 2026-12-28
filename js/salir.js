// «Salir» de verdad: además de borrar la sesión guardada en el aparato, cierra la cuenta de Firebase. Si solo se borra
// lo primero, la página de Empleados encuentra la cuenta abierta. Sin señal no se espera más de 3 segundos.
(function () {
    var base = document.currentScript.src.replace(/salir\.js.*$/, '');
    window.ttCerrarCuenta = function () {
        var cierra = Promise.all([
            import(base + 'firebase-config.js'),
            import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js')
        ]).then(function (m) { return m[1].signOut(m[0].auth); }).catch(function () {});
        return Promise.race([cierra, new Promise(function (r) { setTimeout(r, 3000); })]);
    };
})();
