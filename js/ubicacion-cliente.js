// ubicacion-cliente.js — La misma señal en Disponibles y en Mis Rutas: si el cliente mandó su punto exacto por GPS o si
// solo hay una dirección dictada (ese punto del mapa puede ser aproximado).
(function () {
  function gps(p) { var u = (p && p.ubicacionCliente) || {}; return !!(Number(u.lat) && Number(u.lng) && u.tipo !== 'direccion' && !u.aprox); }
  function hora(v) { var d = v ? new Date(v) : null; return d && !isNaN(d) ? d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }) : ''; }
  function chip(p) {
    var u = (p && p.ubicacionCliente) || {}, caja = 'display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;margin:.45rem 0;padding:.5rem .7rem;border-radius:10px;font-size:.84rem;font-weight:700;line-height:1.35;text-align:left;';
    if (gps(p)) {
      var m = Math.round(Number(u.precision) || 0), h = hora(u.compartidaEn);
      return '<div class="tt-ubi tt-ubi-gps" style="' + caja + 'background:#0F3D22;color:#6BF0A0;"><span style="flex:1 1 9rem;">El cliente mandó su ubicación' + (h ? ' a las ' + h : '') + (m ? ' (±' + m + ' m)' : '') + '</span>' +
        '<a href="https://www.google.com/maps/dir/?api=1&destination=' + Number(u.lat) + ',' + Number(u.lng) + '" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" style="display:inline-flex;align-items:center;min-height:44px;padding:0 .9rem;border-radius:10px;background:#25D366;color:#06210f;text-decoration:none;font-weight:800;">Cómo llegar</a></div>';
    }
    return u.direccion || p.direccionLegible ? '<div class="tt-ubi tt-ubi-dictada" style="' + caja + 'background:#3A2E10;color:#FFD166;">Dirección dictada. El cliente no ha mandado su ubicación por GPS.</div>' : '';
  }
  window.TTUbi = { gps: gps, chip: chip };
})();
