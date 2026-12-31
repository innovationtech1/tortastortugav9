// entregas-nuevas.js — La parte de arriba de «Entregas»: órdenes nuevas sin repartidor, alarma y mapa en vivo.
import { db } from './firebase-config.js';
import { pedidosVivos } from './pedidos-vivos.js';
import { collection, onSnapshot, doc, runTransaction, getDocs, updateDoc } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

function _leer(clave) { return sessionStorage.getItem(clave) || localStorage.getItem(clave); }

const miId     = (_leer('tt_emp_id') || _leer('tt_cajero_id') || '').trim();
const miNombre = (_leer('tt_emp_nombre') || _leer('tt_cajero_nombre') || '').trim();
const miRol    = (_leer('tt_emp_rol') || _leer('tt_cajero_rol') || '').toLowerCase();

// Preferencias de alarma (guardadas en el dispositivo)
let sonidoOn = _leer('tt_disp_sonido') !== '0';
let vibrarOn = _leer('tt_disp_vibrar') !== '0';

// IDs de pedidos ya vistos (para detectar los nuevos y sonar solo entonces)
let vistos = new Set();
let primeraCarga = true;
let descartados = new Set(); // pedidos que este repartidor descartó (solo en su pantalla)

// Variables del mapa (declaradas temprano para que initMapaDisp pueda usarlas)
let _mapa = null, _capaClientes = null, _marcadorYo = null;
let _miPos = null; // {lat, lng} del repartidor

if (!miId && !miNombre) {
    document.getElementById('lista-disp').innerHTML =
        '<div class="vacio"><div class="emo">🔒</div>Necesitas entrar con tu PIN de empleado.<br><br>' +
        '<a href="bienvenida.html" style="color:#FF5A00;font-weight:700;">Ir a entrar</a></div>';
    document.getElementById('estado-linea').classList.add('offline');
    document.getElementById('estado-txt').textContent = 'Sin sesión';
} else {
    document.getElementById('rep-nombre').textContent = miNombre || miId;
    aplicarPrefs();
    // Los pedidos y la alarma van PRIMERO y por separado: si el mapa falla,
    // los pedidos deben seguir llegando igual.
    escuchar();
    // El mapa se inicializa aparte, protegido, para que un fallo suyo
    // no rompa el resto de la pantalla.
    try {
        initMapaDisp();
    } catch (e) {
        var est = document.getElementById('mapa-estado');
        if (est) est.innerHTML = '⚠️ El mapa no se pudo cargar, pero los pedidos siguen activos.';
    }
}

// ── Notificaciones del navegador ──
// Pedir permiso al cargar (si no se ha decidido)
(function _pedirPermisoNotif() {
    try {
        if ('Notification' in window && Notification.permission === 'default') {
            // Pedir al primer toque del usuario (requisito de algunos navegadores)
            document.addEventListener('click', function _once() {
                Notification.requestPermission();
                document.removeEventListener('click', _once);
            }, { once: true });
        }
    } catch(e){}
})();

function _notificarNuevoPedido(cuantos) {
    try {
        if (!('Notification' in window)) return;
        if (Notification.permission !== 'granted') return;
        // Solo notificar si la pestaña no está visible (para no duplicar con el sonido)
        var titulo = '🐢 ¡Nuevo pedido disponible!';
        var cuerpo = cuantos > 1 ? ('Hay ' + cuantos + ' pedidos esperando repartidor.') : 'Un pedido nuevo espera repartidor.';
        var notif = new Notification(titulo, {
            body: cuerpo,
            icon: '../icons/icon-192.png',
            badge: '../icons/icon-192.png',
            tag: 'nuevo-pedido-disponible',   // reemplaza notificaciones previas (no acumula)
            renotify: true,
            vibrate: [200,100,200]
        });
        notif.onclick = function() {
            window.focus();
            notif.close();
        };
        // Auto-cerrar a los 8 segundos
        setTimeout(function(){ try { notif.close(); } catch(e){} }, 8000);
    } catch(e) { console.warn('No se pudo mostrar notificación:', e); }
}

// ── Controles de alarma ──
window.toggleSonido = function() {
    sonidoOn = !sonidoOn;
    if (sonidoOn) { desbloquearAudio(); setTimeout(beep, 100); if (_puedeVibrar()) navigator.vibrate([200,100,200]); }
    try { localStorage.setItem('tt_disp_sonido', sonidoOn ? '1' : '0'); } catch(e){}
    aplicarPrefs();
};
window.toggleVibrar = function() {
    vibrarOn = !vibrarOn;
    try { localStorage.setItem('tt_disp_vibrar', vibrarOn ? '1' : '0'); } catch(e){}
    aplicarPrefs();
};
window.silenciarAhora = function() { detenerAlarma(); };

function aplicarPrefs() {
    const bs = document.getElementById('ctrl-sonido'), bv = document.getElementById('ctrl-vibrar');
    bs.classList.toggle('activo', sonidoOn);
    document.getElementById('lbl-sonido').textContent = sonidoOn ? 'Sonido ON' : 'Sonido OFF';
    bv.classList.toggle('activo', vibrarOn);
    document.getElementById('lbl-vibrar').textContent = vibrarOn ? 'Vibrar ON' : 'Vibrar OFF';
}

// ── Alarma (sonido + vibración) ──
const _puedeVibrar = () => !!navigator.vibrate && !(navigator.userActivation && !navigator.userActivation.hasBeenActive);
let audioCtx = null, alarmaInterval = null;
// Un solo "bib" a una frecuencia dada
function unBib(startOffset, freq) {
    try {
        if (!audioCtx) return;
        const t = audioCtx.currentTime + startOffset;
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = 'square'; // onda cuadrada = más fuerte y audible en cualquier bocina
        o.frequency.value = freq || 1000;
        o.connect(g); g.connect(audioCtx.destination);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.5, t + 0.01);
        g.gain.setValueAtTime(0.5, t + 0.12);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
        o.start(t); o.stop(t + 0.16);
    } catch(e){}
}

// "Bib bib" — dos tonos rápidos
function beep() {
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        // Si el contexto está suspendido (típico en móvil), reanudarlo
        if (audioCtx.state === 'suspended') audioCtx.resume();
        unBib(0, 1000);      // primer bib
        unBib(0.22, 1000);   // segundo bib
    } catch(e){}
}

// ── DESBLOQUEO DE AUDIO ──
// Los navegadores (sobre todo móvil) bloquean el audio hasta que el usuario
// toca la pantalla. Al primer toque, creamos y "despertamos" el AudioContext.
let _audioDesbloqueado = false;
function desbloquearAudio() {
    if (_audioDesbloqueado) return;
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        // Tono silencioso para "activar" el audio del dispositivo
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        g.gain.value = 0.0001;
        o.connect(g); g.connect(audioCtx.destination);
        o.start(); o.stop(audioCtx.currentTime + 0.05);
        // Activar vibración (pulso corto) para desbloquearla en móvil
        if (_puedeVibrar()) navigator.vibrate(1);
        _audioDesbloqueado = true;
    } catch(e){}
}
// Escuchar el primer toque/clic en cualquier parte
['click','touchstart','touchend','keydown'].forEach(function(ev){
    document.addEventListener(ev, desbloquearAudio, { once: false, passive: true });
});
function dispararAlarma() {
    // Si ya está sonando, no reiniciar (evita duplicar el intervalo)
    if (alarmaInterval) return;
    // Primer bib inmediato
    if (sonidoOn) beep();
    if (vibrarOn && _puedeVibrar()) navigator.vibrate([400, 200, 400]);
    // Sonar de forma CONTINUA hasta que el repartidor acepte o descarte
    alarmaInterval = setInterval(function(){
        if (sonidoOn) beep();
        if (vibrarOn && _puedeVibrar()) navigator.vibrate([400, 200, 400]);
    }, 1800);
}
function detenerAlarma() {
    if (alarmaInterval) { clearInterval(alarmaInterval); alarmaInterval = null; }
    if (_puedeVibrar()) navigator.vibrate(0);
}

// ── Descartar (solo lo oculta en la pantalla de este repartidor) ──
window.descartarPedido = function(id) {
    descartados.add(id);
    detenerAlarma();
    render(_ultimaLista);
};

// ── Aceptar (atómico: solo uno se lo queda) ──
window.tomarOrdenSolicitud = function(pedidoId) {
    // Abrir el menú (ordenar.html) para tomar la orden de esta solicitud.
    // Pasa el ID de la solicitud para que al completar se ACTUALICE (no cree otra).
    var base = location.pathname.replace(/[^\/]*$/, '');  // .../pages/
    var url = base + '../ordenar.html?solicitud=' + encodeURIComponent(pedidoId);
    window.location.href = url;
};

window.aceptarPedido = async function(id) {
    detenerAlarma();

    // Calcular tarifa sugerida por tiempo de llegada (usando el pedido de la lista actual)
    var pedidoLista = (_ultimaLista || []).find(function(x){ return x.id === id; });
    var cargoAplicar = null;
    // Si la orden ya salió con su envío, el cliente ya vio (y quizá pagó) ese total: no se vuelve a cobrar ni se cambia.
    if (!_envioIncluido(pedidoLista) && pedidoLista && pedidoLista.ubicacionCliente && pedidoLista.ubicacionCliente.lat) {
        var sugerida = tarifaSugerida(pedidoLista);
        if (sugerida === 'preguntar') {
            var resp = prompt('Este pedido está a más de 1 hora.\n¿Cuánto quieres cobrar de envío? (escribe solo el número, ej. 25)', '25');
            if (resp === null) return;  // canceló
            var n = parseFloat(String(resp).replace(/[^0-9.]/g,''));
            cargoAplicar = isNaN(n) ? null : n;
        } else if (typeof sugerida === 'number') {
            cargoAplicar = sugerida;
        }
    }

    try {
        await runTransaction(db, async (tx) => {
            const ref = doc(db, 'pedidos', id);
            const snap = await tx.get(ref);
            if (!snap.exists()) throw new Error('no-existe');
            const p = snap.data();
            if (p.repartidorId) throw new Error('ya-tomado');
            var cambios = {
                repartidorId: miId,
                repartidorNombre: miNombre,
                repartidorAsignadoEn: new Date().toISOString(),
                aceptadoPorRepartidor: true
            };
            // Guardar zona detectada automáticamente (si el pedido no tenía zona)
            if (!p.zonaEntregaNombre && pedidoLista && pedidoLista._zonaDetectada) {
                cambios.zonaEntregaId = pedidoLista._zonaDetectada.id;
                cambios.zonaEntregaNombre = pedidoLista._zonaDetectada.nombre;
                cambios.zonaAutodetectada = true;
            }
            // Guardar la dirección legible para que el repartidor la vea en su ruta
            if (pedidoLista && pedidoLista._direccionLegible) {
                cambios.direccionLegible = pedidoLista._direccionLegible;
            }
            // Aplicar la tarifa de envío según el tiempo, ajustando el total
            if (cargoAplicar != null && !_envioIncluido(p)) {
                var totalProductos = Number(p.totalNum) || parseFloat(String(p.total||'').replace(/[^0-9.]/g,'')) || 0;
                // Restar cargo previo si existía, para no duplicar
                var cargoPrevio = Number(p.cargoServicio) || 0;
                var baseProductos = totalProductos - cargoPrevio;
                var nuevoTotal = baseProductos + cargoAplicar;
                cambios.cargoServicio = cargoAplicar;
                cambios.totalNum = nuevoTotal;
                cambios.total = '$' + nuevoTotal.toFixed(2);
            }
            tx.update(ref, cambios);
        });
        var msgTarifa = cargoAplicar != null ? (' Envío: $' + cargoAplicar) : '';
        _avisito('Ya está en tu ruta.' + msgTarifa);
    } catch(err) {
        if (err.message === 'ya-tomado') {
            if (window.ttAlert) window.ttAlert('😕 Otro repartidor tomó este pedido primero.');
        } else {
            alert('No se pudo aceptar. Revisa tu conexión e intenta de nuevo.');
        }
    }
};

// ── Escuchar pedidos disponibles ──
let _ultimaLista = [];
// Mostrar la foto de referencia del cliente con botón abrir/cerrar
function _fotoReferencia(p) {
    if (!p.fotoReferencia) return '';
    var pid = String(p.id || Math.random()).replace(/[^a-zA-Z0-9]/g,'');
    return '<div style="margin:.4rem 0;">' +
           '<button onclick="_toggleFoto(\'' + pid + '\')" style="width:100%;padding:.5rem .7rem;background:rgba(91,155,255,.12);border:1px solid rgba(91,155,255,.35);color:#5B9BFF;border-radius:8px;font-family:inherit;font-weight:700;font-size:.8rem;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:.3rem;">' +
           '<span id="foto-icon-' + pid + '">📸</span> <span id="foto-txt-' + pid + '">Ver foto de referencia</span>' +
           '</button>' +
           '<div id="foto-cont-' + pid + '" style="display:none;margin-top:.5rem;">' +
           '<img src="' + p.fotoReferencia + '" alt="Referencia" style="width:100%;border-radius:8px;" onclick="window.open(this.src)">' +
           '</div>' +
           '</div>';
}

// Alternar mostrar/ocultar la foto de referencia
window._toggleFoto = function(pid) {
    var cont = document.getElementById('foto-cont-' + pid);
    var txt = document.getElementById('foto-txt-' + pid);
    var icon = document.getElementById('foto-icon-' + pid);
    if (!cont) return;
    if (cont.style.display === 'none') {
        cont.style.display = 'block';
        if (txt) txt.textContent = 'Ocultar foto';
        if (icon) icon.textContent = '🔽';
    } else {
        cont.style.display = 'none';
        if (txt) txt.textContent = 'Ver foto de referencia';
        if (icon) icon.textContent = '📸';
    }
};

// Mostrar la tarifa sugerida según el tiempo de llegada
function _envioIncluido(p) { return !!(p && p.desglose && Number(p.desglose.envio) > 0); }
function _tarifaLinea(p) {
    if (_envioIncluido(p)) return '<div class="pn-linea" style="color:#25D366;font-weight:700;">💵 Envío: $' + Number(p.desglose.envio).toFixed(2) + ', ya incluido en el total</div>';
    var tarifa = tarifaSugerida(p);
    if (tarifa == null) return '';
    if (tarifa === 'preguntar') {
        return '<div class="pn-linea" style="color:#FBB724;font-weight:700;">💵 Envío: a convenir (más de 1 hora)</div>';
    }
    var actual = Number(p.cargoServicio) || 0;
    var aviso = '';
    if (actual && actual !== tarifa) {
        aviso = ' <span style="color:#888;font-size:.8em;">(actual: $' + actual + ')</span>';
    }
    return '<div class="pn-linea" style="color:#25D366;font-weight:700;">💵 Envío sugerido: $' + tarifa + aviso + '</div>';
}

// Mostrar los productos ordenados (si la orden ya tiene items)
function _listaProductos(p) {
    // No mostrar si aún es solicitud pendiente sin productos
    if (p.esSolicitudUnidad) return '';
    var items = p.itemsData;
    var html = '';
    if (Array.isArray(items) && items.length) {
        var _grupos = window.agruparItems ? window.agruparItems(items) : items.map(function(it){ it.cantidad = it.cantidad||1; return it; });
        html = _grupos.map(function(g){
            var nom = g.nombre || 'Producto';
            var varTxt = g.variante ? ' (' + g.variante + ')' : '';
            return '<div style="font-size:.8rem;color:#ccc;padding:.1rem 0;">• <b style="color:#FF7A33;">' + g.cantidad + '×</b> ' + nom + varTxt + '</div>';
        }).join('');
    } else if (p.items && typeof p.items === 'string' && p.items.indexOf('Pendiente') < 0) {
        // Respaldo: items como texto
        html = '<div style="font-size:.8rem;color:#ccc;">' + p.items + '</div>';
    }
    if (!html) return '';
    return '<div style="background:rgba(255,255,255,.03);border-radius:8px;padding:.5rem .6rem;margin:.4rem 0;">' +
           '<div style="font-size:.7rem;color:#888;text-transform:uppercase;font-weight:700;margin-bottom:.2rem;">🛍️ Orden del cliente</div>' +
           html + '</div>';
}

// Formatear fecha/hora de ingreso de la orden
function _fechaIngreso(p) {
    var ts = null;
    if (p.creado && p.creado.seconds) ts = p.creado.seconds * 1000;
    else if (p.tiempos && p.tiempos.recibida) ts = p.tiempos.recibida;
    else if (p.tomadaEn) ts = new Date(p.tomadaEn).getTime();
    if (!ts) return '';
    var d = new Date(ts);
    var opts = { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' };
    return d.toLocaleString('es-MX', opts);
}

function esDisponible(p) {
    // Domicilio, sin repartidor, no archivado
    const esDomicilio = (p.tipoEntrega === 'Domicilio') || (p.tipo === 'domicilio') || !!p.zonaEntregaNombre;
    return esDomicilio && !p.repartidorId && p.archivado !== true && !/cancel/i.test(String(p.estado || ''));
}

// ── MAPA EN VIVO (tortumóvil + clientes) ──────────────────────

function initMapaDisp() {
    const est = document.getElementById('mapa-estado');
    // PASO 1: ¿Cargó la librería Leaflet?
    if (typeof L === 'undefined') {
        initMapaDisp._intentos = (initMapaDisp._intentos || 0) + 1;
        if (initMapaDisp._intentos <= 20) {
            if (est) est.innerHTML = 'Cargando el mapa…';
            setTimeout(initMapaDisp, 500);
            return;
        }
        if (est) est.innerHTML = 'El mapa no cargó. Las órdenes siguen llegando igual.';
        document.getElementById('mapa-disp').style.display = 'none';
        return;
    }
    if (est) est.innerHTML = 'Cargando el mapa…';

    // PASO 2: Crear el mapa
    try {
        _mapa = L.map('mapa-disp', { zoomControl:true }).setView([29.4241, -98.4936], 12);
    } catch(e) {
        if (est) est.innerHTML = 'El mapa no cargó. Las órdenes siguen llegando igual.';
        return;
    }

    // PASO 3: Cargar las imágenes del mapa (tiles). Contar si cargan o fallan.
    let tilesOk = 0, tilesFail = 0;
    const capa = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution:'© OpenStreetMap', maxZoom:19
    });
    capa.on('tileload', function(){
        tilesOk++;
        if (tilesOk === 1 && est) est.innerHTML = 'Mapa de entregas';
    });
    capa.on('tileerror', function(){
        tilesFail++;
        if (tilesFail >= 3 && tilesOk === 0 && est) {
            est.innerHTML = 'No se ven las calles del mapa. Revisa tu conexión.';
        }
    });
    capa.addTo(_mapa);
    _capaClientes = L.layerGroup().addTo(_mapa);

    // Forzar redibujado
    [100, 400, 900, 1600, 2500, 4000].forEach(function(ms){
        setTimeout(function(){ if(_mapa) _mapa.invalidateSize(); }, ms);
    });
    window.addEventListener('load', function(){ if(_mapa) _mapa.invalidateSize(); });
    window.addEventListener('resize', function(){ if(_mapa) _mapa.invalidateSize(); });

    iniciarUbicacion();
}

function iniciarUbicacion() {
    const est = document.getElementById('mapa-estado');
    if (!navigator.geolocation) {
        est.className = 'mapa-estado';
        est.innerHTML = '⚠️ Tu dispositivo no soporta ubicación';
        return;
    }

    est.className = 'mapa-estado';
    est.innerHTML = '📍 Activando tu ubicación…';

    navigator.geolocation.watchPosition(function(pos){
        _miPos = { lat:pos.coords.latitude, lng:pos.coords.longitude };
        pintarYo();
        est.className = 'mapa-estado ok';
        est.innerHTML = 'Tu tortumóvil está en el mapa';
        render(_ultimaLista);
        if (_mapa) _mapa.invalidateSize();
    }, function(err){
        // Mensaje claro según el tipo de error
        est.className = 'mapa-estado';
        if (err.code === err.PERMISSION_DENIED) {
            est.innerHTML = '🔒 Ubicación bloqueada · <span style="text-decoration:underline;cursor:pointer;" onclick="mostrarAyudaPermiso()">Toca aquí para activarla</span>';
        } else if (err.code === err.POSITION_UNAVAILABLE) {
            est.innerHTML = '⚠️ No se pudo obtener tu ubicación · <span style="text-decoration:underline;cursor:pointer;" onclick="iniciarUbicacion()">Reintentar</span>';
        } else if (err.code === err.TIMEOUT) {
            est.innerHTML = '⏱️ Tardó mucho · <span style="text-decoration:underline;cursor:pointer;" onclick="iniciarUbicacion()">Reintentar</span>';
        } else {
            est.innerHTML = '⚠️ Activa el permiso de ubicación · <span style="text-decoration:underline;cursor:pointer;" onclick="iniciarUbicacion()">Reintentar</span>';
        }
    }, { enableHighAccuracy:true, maximumAge:5000, timeout:20000 });
}
window.iniciarUbicacion = iniciarUbicacion;

window.mostrarAyudaPermiso = function() {
    var msg = '📍 Para ver tu tortumóvil en el mapa y calcular distancias, necesitas ACTIVAR el permiso de ubicación.\n\n' +
        'Cómo activarlo:\n' +
        '1. Toca el candado 🔒 o la (i) junto a la dirección web (arriba)\n' +
        '2. Busca "Ubicación" y ponlo en "Permitir"\n' +
        '3. Recarga la página\n\n' +
        'Si usas Chrome en Android: Ajustes del sitio → Ubicación → Permitir.';
    if (window.ttAlert) window.ttAlert(msg); else alert(msg);
};

function pintarYo() {
    if (!_mapa || !_miPos) return;
    if (_marcadorYo) _mapa.removeLayer(_marcadorYo);
    _marcadorYo = L.circleMarker([_miPos.lat, _miPos.lng], {
        radius:9, color:'#fff', weight:2, fillColor:'#FF5A00', fillOpacity:1
    }).addTo(_mapa).bindPopup('🚚 Tu tortumóvil');
    // Centrar la primera vez
    if (!_mapa._centradoYo) { _mapa.setView([_miPos.lat, _miPos.lng], 13); _mapa._centradoYo = true; }
}

// Distancia en línea recta (haversine) en km
function distanciaKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = (lat2-lat1)*Math.PI/180, dLng = (lng2-lng1)*Math.PI/180;
    const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLng/2)**2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

// Texto de distancia para un pedido (si hay ubicación del repartidor y del cliente)
// ── Tiempo estimado de llegada (según distancia) ──
function minutosEstimados(p) {
    if (!_miPos) return null;
    var lat = p.ubicacionCliente && p.ubicacionCliente.lat;
    var lng = p.ubicacionCliente && p.ubicacionCliente.lng;
    if (!lat || !lng) return null;
    var km = distanciaKm(_miPos.lat, _miPos.lng, lat, lng);
    var mi = km * 0.621371;
    // Velocidad promedio urbana ~18.6 mph → minutos
    var min = (mi / 18.6) * 60;
    return Math.max(1, Math.round(min));
}
function textoTiempo(p) {
    var min = minutosEstimados(p);
    if (min == null) return '';
    if (min < 60) return '~' + min + ' min';
    var h = Math.floor(min/60), m = min%60;
    return '~' + h + 'h' + (m ? ' ' + m + 'min' : '');
}

// ── Tarifa sugerida según tiempo de llegada ──
// ≤15min $5 · ≤30min $10 · ≤1hr $20 · más: preguntar
function tarifaSugerida(p) {
    var min = minutosEstimados(p);
    if (min == null) return null;
    if (min <= 15) return 5;
    if (min <= 30) return 10;
    if (min <= 60) return 20;
    return 'preguntar';
}

// ── Geocodificación inversa (Nominatim/OpenStreetMap) ──
// Convierte lat/lng en dirección legible. Cachea para no repetir llamadas.
window._cacheDirecciones = window._cacheDirecciones || {};
async function obtenerDireccion(lat, lng) {
    var clave = lat.toFixed(5) + ',' + lng.toFixed(5);
    if (window._cacheDirecciones[clave]) {
        var c = window._cacheDirecciones[clave];
        return (typeof c === 'string') ? { texto: c, zona: null } : c;
    }
    try {
        var url = 'https://nominatim.openstreetmap.org/reverse?format=json&lat=' + lat + '&lon=' + lng + '&zoom=18&addressdetails=1';
        var resp = await fetch(url, { headers: { 'Accept-Language': 'es' } });
        var data = await resp.json();
        var a = data.address || {};
        // Armar dirección corta: número + calle, colonia/barrio
        var partes = [];
        var calle = (a.house_number ? a.house_number + ' ' : '') + (a.road || a.pedestrian || '');
        if (calle.trim()) partes.push(calle.trim());
        var barrio = a.neighbourhood || a.suburb || a.quarter || a.residential || '';
        if (barrio) partes.push(barrio);
        var ciudad = a.city || a.town || a.village || '';
        if (ciudad) partes.push(ciudad);
        var texto = partes.join(', ') || (data.display_name || '').split(',').slice(0,2).join(',');
        // Detectar zona automáticamente según ciudad/colonia
        var zonaDetectada = _detectarZona(a);
        var resultado = { texto: texto, zona: zonaDetectada };
        window._cacheDirecciones[clave] = resultado;
        return resultado;
    } catch(e) {
        console.warn('No se pudo obtener dirección:', e);
        return { texto: '', zona: null };
    }
}

// Detectar la zona conocida según la dirección de Nominatim
function _detectarZona(a) {
    var ciudad = ((a.city || a.town || a.village || '') + '').toLowerCase();
    var barrio = ((a.neighbourhood || a.suburb || a.quarter || '') + '').toLowerCase();
    var cp = (a.postcode || '') + '';
    // Mapeo por ciudad conocida
    if (ciudad.indexOf('converse') >= 0) return { id: 'converse', nombre: 'Converse' };
    if (ciudad.indexOf('seguin') >= 0) return { id: 'seguin', nombre: 'Seguin' };
    if (ciudad.indexOf('castroville') >= 0) return { id: 'castroville', nombre: 'Castroville' };
    // Culebra es un área/road dentro de San Antonio
    if (barrio.indexOf('culebra') >= 0) return { id: 'culebra', nombre: 'Culebra' };
    // Código postal 78211 → Zona 211
    if (cp.indexOf('78211') >= 0 || cp === '211') return { id: '211', nombre: 'Zona 211' };
    // Por defecto, si es San Antonio
    if (ciudad.indexOf('san antonio') >= 0) return { id: 'san-antonio', nombre: 'San Antonio' };
    return null;
}

function textoDistancia(p) {
    if (!_miPos) return '';
    const lat = p.ubicacionCliente && p.ubicacionCliente.lat;
    const lng = p.ubicacionCliente && p.ubicacionCliente.lng;
    if (!lat || !lng) return '';
    const km = distanciaKm(_miPos.lat, _miPos.lng, lat, lng);
    const mi = km * 0.621371; // a millas (San Antonio, TX)
    return mi < 0.2 ? 'muy cerca' : ('~' + mi.toFixed(1) + ' mi');
}

// En el mapa: las que ya lleva alguien, con el color de su repartidor, y dónde va cada tortumóvil.
let _capaRutas = null, _capaMoviles = null, _moviles = {}, _encuadrado = false;
const _limpio = t => TTCobros.limpio(t), _color = n => window.ttColorRep ? window.ttColorRep(n) : '#5B9BFF';
const _icono = (txt, color, redondo) => L.divIcon({ className: '', iconSize: [30, 30], iconAnchor: [15, 15], html: '<div style="width:30px;height:30px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;border:2px solid #fff;border-radius:' + (redondo ? '50%' : '8px') + ';background:' + color + ';color:#111;font:800 14px system-ui">' + _limpio(txt) + '</div>' });
function pintarRutas() {
    if (!_mapa) return;
    if (!_capaRutas) { _capaRutas = L.layerGroup().addTo(_mapa); _capaMoviles = L.layerGroup().addTo(_mapa); }
    _capaRutas.clearLayers(); _capaMoviles.clearLayers();
    const puntos = [];
    _todas.forEach(p => {
        const u = p.ubicacionCliente || {}; if (!Number(u.lat) || !Number(u.lng)) return;
        if (esDisponible(p)) { puntos.push([u.lat, u.lng]); return; }
        if (!p.repartidorId || p.entregado || /entreg|cancel/i.test(String(p.estado || '')) || p.archivado === true) return;
        puntos.push([u.lat, u.lng]);
        L.marker([u.lat, u.lng], { icon: _icono(String(p.repartidorNombre || '?').charAt(0).toUpperCase(), _color(p.repartidorNombre)) }).bindPopup('<b>' + _limpio(p.cliente || 'Cliente') + '</b><br>Lo lleva ' + _limpio(p.repartidorNombre || '')).addTo(_capaRutas);
    });
    const vistos_ = {};
    Object.keys(_moviles).forEach(k => {
        const v = _moviles[k], n = String(v.nombre || k).trim(); if (vistos_[n] || n === miNombre || !Number(v.lat) || !Number(v.lng) || Date.now() - Number(v.actualizado || 0) > 20 * 60000) return;
        vistos_[n] = 1; L.marker([v.lat, v.lng], { icon: _icono('🛵', _color(n), true) }).bindPopup(_limpio(n)).addTo(_capaMoviles);
    });
    if (!_encuadrado && puntos.length) { _encuadrado = _mapa._centradoYo = true; _mapa.fitBounds(L.latLngBounds(_miPos ? [...puntos, [_miPos.lat, _miPos.lng]] : puntos), { padding: [30, 30], maxZoom: 14 }); }
}
function seguirMoviles() { onSnapshot(collection(db, 'ubicaciones'), s => { _moviles = {}; s.forEach(x => { _moviles[x.id] = x.data(); }); pintarRutas(); }, () => {}); }
// Cuando cambian los repartidores o cuántas lleva cada uno, los botones de «Asignar a» se vuelven a pintar.
window.ttNuevasPinta = () => { render(_ultimaLista); pintarRutas(); };

// Pinta los pines de los clientes con pedidos disponibles
function pintarClientes(disp) {
    if (!_mapa || !_capaClientes) return;
    _capaClientes.clearLayers();
    disp.forEach(p => {
        const lat = p.ubicacionCliente && p.ubicacionCliente.lat;
        const lng = p.ubicacionCliente && p.ubicacionCliente.lng;
        if (!lat || !lng) return;
        const dist = textoDistancia(p);
        const tiempo = textoTiempo(p);
        const marker = L.marker([lat, lng]).addTo(_capaClientes);
        // Popup inicial (la dirección se carga en un momento)
        var popupBase = '<b>' + _limpio(p.cliente||'Cliente') + '</b>' +
                   (p.zonaEntregaNombre ? '<br>📍 ' + p.zonaEntregaNombre : '') +
                   (dist ? '<br>🚗 ' + dist : '') +
                   (tiempo ? '<br>⏱️ ' + tiempo : '') +
                   '<br><span id="dir-' + p.id + '" style="color:#666;font-size:.85em;">📍 buscando dirección…</span>';
        marker.bindPopup(popupBase);
        // Cargar la dirección legible (Nominatim) y actualizar el popup
        obtenerDireccion(lat, lng).then(function(res){
            if (!res || !res.texto) return;
            var zonaTxt = p.zonaEntregaNombre || (res.zona ? res.zona.nombre + ' (auto)' : '');
            var nuevoPopup = '<b>' + _limpio(p.cliente||'Cliente') + '</b>' +
                   (zonaTxt ? '<br>📍 ' + zonaTxt : '') +
                   (dist ? '<br>🚗 ' + dist : '') +
                   (tiempo ? '<br>⏱️ ' + tiempo : '') +
                   '<br><span style="color:#333;font-size:.85em;">🏠 ' + res.texto + '</span>';
            marker.setPopupContent(nuevoPopup);
            p._direccionLegible = res.texto;
            if (res.zona) p._zonaDetectada = res.zona;
        });
    });
}

let _todas = [];
function escuchar() {
    seguirMoviles();
    pedidosVivos(snap => {
        const todos = snap.docs.map(d => ({ id:d.id, ...d.data() }));
        const disp = todos.filter(esDisponible);
        _todas = todos;

        // Detectar pedidos NUEVOS (no vistos antes) para disparar alarma
        let hayNuevo = false;
        disp.forEach(p => { if (!vistos.has(p.id)) { vistos.add(p.id); if (!primeraCarga) hayNuevo = true; } });
        primeraCarga = false;

        // Notificación del navegador si hay pedido nuevo
        if (hayNuevo) _notificarNuevoPedido(disp.length);

        // Pedidos disponibles que este repartidor NO ha descartado
        const activos = disp.filter(p => !descartados.has(p.id));

        // La alarma debe sonar MIENTRAS haya pedidos disponibles sin descartar
        if (activos.length > 0) {
            dispararAlarma();  // arranca (o mantiene) la alarma continua
        } else {
            detenerAlarma();   // no hay pedidos: silencio
        }

        _ultimaLista = disp;
        render(disp);
        pintarClientes(disp);
        pintarRutas();
    }, err => {
        document.getElementById('lista-disp').innerHTML =
            '<div class="vacio"><div class="emo">⚠️</div>No se pudo conectar. Revisa tu internet.</div>';
    });
}

// La línea de arriba: siempre a la vista, dice cuántas nuevas hay y lleva a ellas.
function pintarAviso(n) {
    const l = document.getElementById('estado-linea'); if (!l) return;
    l.classList.toggle('hay', n > 0);
    document.getElementById('estado-txt').textContent = n ? n + (n === 1 ? ' orden nueva. Toca para verla' : ' órdenes nuevas. Toca para verlas') : 'En línea. No hay órdenes nuevas';
    document.getElementById('en-arriba').classList.toggle('hay', n > 0);
}
window.irANuevas = () => { const e = document.querySelector('.pedido-nuevo'); if (e) window.scrollTo({ top: Math.max(0, e.getBoundingClientRect().top + scrollY - 130), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
let _firmaRenderAnterior = '';
function render(disp) {
    const cont = document.getElementById('lista-disp');
    // Quitar los que este repartidor descartó
    const visibles = disp.filter(p => !descartados.has(p.id));

    pintarAviso(visibles.length);
    if (!visibles.length) {
        detenerAlarma();
        _firmaRenderAnterior = '';
        cont.innerHTML = '';
        return;
    }
    const reps = window.ttReps ? window.ttReps() : [];
    // Más recientes primero
    visibles.sort((a,b) => (b.folio||0) - (a.folio||0));

    // Evitar reconstruir la lista si no cambió realmente (así no se cierra la foto abierta
    // ni parpadea la tarjeta con cada actualización de Firebase).
    var firma = visibles.map(function(p){
        return p.id + '|' + (p.estado||'') + '|' + (p.total||'') + '|' + (p.repartidorId||'') + '|' + (p.fotoReferencia?'1':'0') + '|' + (p.pagoAvisado||'') + '|' + (p.estadoPago||'') + (p.metodoPago||'') + '|' + ((p.ubicacionCliente||{}).lat||'') + ((p.ubicacionCliente||{}).compartidaEn||'');
    }).join('~');
    firma += '#' + reps.map(x => x.id + x.nombre + x.n).join();
    if (firma === _firmaRenderAnterior) {
        return;  // nada cambió — no reconstruir (mantiene la foto abierta)
    }
    _firmaRenderAnterior = firma;

    cont.innerHTML = visibles.map(p => {
        const folio = p.codigoOrden || (p.id ? p.id.slice(-4).toUpperCase() : (p.folioStr||''));
        const zona = p.zonaEntregaNombre || 'Sin zona';
        return '<div class="pedido-nuevo">' +
            '<div class="pn-zona" id="pn-zona-' + p.id + '">📍 ' + zona + '</div>' +
            (textoDistancia(p) ? '<span class="pn-distancia">🚗 ' + textoDistancia(p) + '</span>' : '') +
            '<div class="pn-top">' +
              '<div class="pn-cliente">' + _limpio(p.cliente || p.nombre || 'Cliente') + '</div>' +
              '<div class="pn-total">' + (p.total || '') + '</div>' +
            '</div>' +
            (p.telefono ? '<div class="pn-linea">📞 <a href="tel:'+_limpio(p.telefono)+'">'+_limpio(p.telefono)+'</a></div>' : '') +
            (textoTiempo(p) ? '<div class="pn-linea" style="color:#5B9BFF;">⏱️ Llegada aprox: ' + textoTiempo(p) + '</div>' : '') +
            // Dirección escrita al tomar la orden (por ejemplo, con NOVA): se muestra tal cual.
            ((p.ubicacionCliente && p.ubicacionCliente.direccion) ? '<div class="pn-linea">🏠 ' + String(p.ubicacionCliente.direccion).replace(/[<>&"']/g, ' ') + '</div>' : '') +
            ((p.ubicacionCliente && p.ubicacionCliente.lat && !p.ubicacionCliente.direccion) ? '<div class="pn-linea" id="pn-dir-' + p.id + '" style="color:#aaa;font-size:.8rem;">🏠 buscando dirección…</div>' : '') +
            TTUbi.chip(p) +
            _tarifaLinea(p) +
            _listaProductos(p) +
            _fotoReferencia(p) + TTCobros.comoPaga(p) +
            ((p.horarioAgendado || p.horarioEntregaEtiqueta) ? '<div class="pn-linea" style="color:#FBB724;font-weight:700;">🕐 Agendado: ' + (p.horarioAgendado || p.horarioEntregaEtiqueta) + '</div>' : '') +
            '<div class="pn-linea" style="color:#888;">Orden #' + folio + '</div>' +
            (_fechaIngreso(p) ? '<div class="pn-linea" style="color:#888;font-size:.75rem;">🕐 Ingresó: ' + _fechaIngreso(p) + '</div>' : '') +
            (p.esSolicitudUnidad ? '<button onclick="tomarOrdenSolicitud(\'' + p.id + '\')" style="width:100%;margin-bottom:.5rem;padding:.85rem;border:none;background:linear-gradient(135deg,#FF7A33,#FF5A00);color:#fff;border-radius:12px;font-family:inherit;font-weight:800;font-size:.95rem;cursor:pointer;box-shadow:0 4px 12px rgba(255,90,0,.3);">📝 Tomar orden (abrir menú)</button>' : '') +
            '<button class="btn-aceptar" onclick="aceptarPedido(\'' + p.id + '\')">Yo la llevo</button>' +
            (reps.length ? '<div class="pn-asig"><div>Asignar a</div>' + reps.map(x => '<button type="button" onclick="asignarDirecto(\'' + p.id + '\',' + x.i + ',this)"><i style="background:' + x.color + '"></i>' + _limpio(x.nombre) + '<b>' + x.n + '</b></button>').join('') + '</div>'
                : '<button class="btn-descartar" onclick="abrirAsignarRepartidor(\'' + p.id + '\',\'' + folio + '\')">Asignar a otro repartidor</button>') +
            '<button class="btn-descartar" onclick="descartarPedido(\'' + p.id + '\')">Ahora no</button>' +
        '</div>';
    }).join('');

    // Cargar las direcciones legibles en las tarjetas (async, después de renderizar)
    visibles.forEach(function(p){
        var lat = p.ubicacionCliente && p.ubicacionCliente.lat;
        var lng = p.ubicacionCliente && p.ubicacionCliente.lng;
        if (!lat || !lng) return;
        // (sin renglón «buscando dirección» cuando la orden ya trae la dirección escrita; la zona sí se detecta)
        obtenerDireccion(lat, lng).then(function(res){
            var el2 = document.getElementById('pn-dir-' + p.id);
            if (el2 && res && res.texto) el2.innerHTML = '🏠 ' + res.texto;
            else if (el2) el2.style.display = 'none';
            // Actualizar la zona detectada en la tarjeta (si no tenía zona)
            if (res && res.zona && !p.zonaEntregaNombre) {
                var zonaEl = document.getElementById('pn-zona-' + p.id);
                if (zonaEl) zonaEl.innerHTML = '📍 ' + res.zona.nombre + ' <span style="color:#888;font-size:.8em;">(auto)</span>';
                p._zonaDetectada = res.zona;
            }
        });
    });
}

// ── Asignar a un repartidor ──

let _repPedidoId = null;

window.abrirAsignarRepartidor = async function(id, ticket) {
    _repPedidoId = id;
    document.getElementById('rep-ticket').textContent = '#' + String(ticket).replace(/^#+/,'');
    document.getElementById('rep-modal').style.display = 'flex';
    var lista = document.getElementById('rep-lista');
    lista.innerHTML = '<div style="color:#888;font-size:.82rem;text-align:center;padding:1rem;">Cargando repartidores…</div>';
    try {
        var snap = await getDocs(collection(db, 'empleados'));
        var empleados = [];
        snap.forEach(function(d){ var e = d.data(); e._docId = d.id; empleados.push(e); });
        if (!empleados.length) {
            lista.innerHTML = '<div style="color:#888;font-size:.82rem;text-align:center;padding:1rem;">No hay empleados registrados.</div>';
            return;
        }
        lista.innerHTML = empleados.map(function(e){
            var eid = e.empleadoId || e.id || e._docId;
            var nombre = e.nombre || eid;
            var rol = e.rol || 'empleado';
            return '<button onclick="asignarRepartidor(\'' + eid + '\',\'' + String(nombre).replace(/'/g,"") + '\')" ' +
                'style="display:flex;align-items:center;justify-content:space-between;width:100%;padding:.7rem .9rem;' +
                'background:rgba(255,255,255,.04);border:1.5px solid rgba(255,255,255,.1);' +
                'border-radius:10px;color:#fff;font-family:inherit;font-size:.85rem;font-weight:700;cursor:pointer;">' +
                '<span>' + nombre + '</span>' +
                '<span style="font-size:.68rem;color:#888;text-transform:capitalize;">' + rol + '</span>' +
                '</button>';
        }).join('');
    } catch(err) {
        lista.innerHTML = '<div style="color:#F44336;font-size:.82rem;text-align:center;padding:1rem;">Error cargando repartidores.</div>';
    }
};

// Aviso corto que no tapa ni detiene: la orden ya se ve en la columna de quien la lleva.
function _avisito(t) {
    const a = document.createElement('div'); a.setAttribute('role', 'status'); a.textContent = t;
    a.style.cssText = 'position:fixed;top:4.5rem;left:50%;transform:translateX(-50%);z-index:10001;background:#25D366;color:#06210f;padding:.8rem 1.3rem;border-radius:12px;font-weight:800;font-size:1rem;box-shadow:0 6px 20px rgba(0,0,0,.4);max-width:90vw;pointer-events:none';
    document.body.appendChild(a); setTimeout(() => a.remove(), 2500);
}

window.asignarDirecto = (id, i, boton) => { const x = window.ttReps().find(r => r.i === i); if (!x) return; if (boton) boton.disabled = true; _repPedidoId = id; return asignarRepartidor(x.id, x.nombre).finally(() => { if (boton) boton.disabled = false; }); };

window.asignarRepartidor = async function(repId, repNombre) {
    if (!_repPedidoId) return;
    try {
        // Transacción atómica: si otra persona ya asignó un repartidor a este
        // pedido entre que se abrió el modal y ahora, NO lo pisamos. Evita que
        // dos gerentes/repartidores tomen el mismo pedido a la vez.
        await runTransaction(db, async (tx) => {
            const ref = doc(db, 'pedidos', _repPedidoId);
            const snap = await tx.get(ref);
            if (!snap.exists()) throw new Error('no-existe');
            const p = snap.data();
            // Ya tiene repartidor y es OTRO → conflicto (si es el mismo, es idempotente)
            if (p.repartidorId && String(p.repartidorId) !== String(repId)) {
                const e = new Error('ya-tomado');
                e.repartidorActual = p.repartidorNombre || p.repartidorId;
                throw e;
            }
            tx.update(ref, {
                repartidorId: String(repId),
                repartidorNombre: repNombre,
                repartidorAsignadoEn: new Date().toISOString(),
                aceptadoPorRepartidor: true
            });
        });
        document.getElementById('rep-modal').style.display = 'none';
        _avisito('Asignada a ' + repNombre);
    } catch(err) {
        document.getElementById('rep-modal').style.display = 'none';
        if (err && err.message === 'ya-tomado') {
            const quien = err.repartidorActual ? (' (' + err.repartidorActual + ')') : '';
            if (window.ttAlert) window.ttAlert('⚠️ Ese pedido ya fue tomado por otro repartidor' + quien + '. Se actualizó la lista.');
            else alert('Ese pedido ya fue tomado por otro repartidor' + quien + '.');
        } else if (err && err.message === 'no-existe') {
            if (window.ttAlert) window.ttAlert('⚠️ Ese pedido ya no existe.');
            else alert('Ese pedido ya no existe.');
        } else {
            alert('Error asignando repartidor.');
        }
    }
};
