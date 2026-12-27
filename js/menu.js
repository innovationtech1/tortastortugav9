import { db } from './firebase-config.js';
import {
    collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, orderBy, onSnapshot
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const COL = 'productos';

const PRODUCTOS_INICIALES = [
    {
        productId: 'double-t', nombre: 'NEW! La Special Double T',
        descripcion: '1 Whole BIG avocado with 15 slices of mix meats (ham, pork head cheese & turkey) with tomato, onions, mayo and queso fresco.',
        categoria: 'tortas', imagen: 'img/torta-original.png',
        badge: { texto: '🆕 NEW!', clase: 'badge-special' },
        incluye: '✅ 2 Can Sodas + Chips incluidos', tipo: 'torta',
        variantes: [{ label: 'COMBO · 15 Slices — $20', precio: 20 }],
        disponible: true, orden: 0
    },
    {
        productId: 'original', nombre: '1. Original Torta Tortuga',
        descripcion: '1 whole BIG avocado, 3 mix meat slices (ham, pork head cheese & turkey) with tomato, onions, mayo and queso fresco.',
        categoria: 'tortas', imagen: 'img/torta-original.png',
        badge: { texto: '⭐ Best Seller', clase: 'badge-bestseller' },
        incluye: '✅ Can Soda + Chips incluidos', tipo: 'torta',
        variantes: [
            { label: 'A COMBO TRIPLE MEAT · 9 Slices — $17', precio: 17 },
            { label: 'B COMBO DOUBLE MEAT · 6 Slices — $16', precio: 16 },
            { label: 'C COMBO SINGLE MEAT · 3 Slices — $14', precio: 14 }
        ],
        disponible: true, orden: 1
    },
    {
        productId: 'turkey', nombre: '2. Turkey or Ham Tortuga',
        descripcion: '1 whole BIG avocado, turkey, ham or mix meat slices with tomato, onions, mayo and queso fresco.',
        categoria: 'tortas', imagen: 'img/torta-turkey.png',
        badge: null, incluye: '✅ Can Soda + Chips incluidos', tipo: 'torta',
        variantes: [
            { label: 'A COMBO TRIPLE MEAT · 9 Slices — $17', precio: 17 },
            { label: 'B COMBO DOUBLE MEAT · 6 Slices — $16', precio: 16 },
            { label: 'C COMBO SINGLE MEAT · 3 Slices — $14', precio: 14 }
        ],
        disponible: true, orden: 2
    },
    {
        productId: 'pork', nombre: '3. Pork Head Chz Tortuga',
        descripcion: '1 whole BIG avocado, pork head cheese meat slices, with tomato, onions, mayo and queso fresco.',
        categoria: 'tortas', imagen: 'img/torta-pork.png',
        badge: null, incluye: '✅ Can Soda + Chips incluidos', tipo: 'torta',
        variantes: [
            { label: 'A COMBO TRIPLE MEAT · 12 Slices — $17', precio: 17 },
            { label: 'B COMBO DOUBLE MEAT · 8 Slices — $16', precio: 16 },
            { label: 'C COMBO SINGLE MEAT · 4 Slices — $14', precio: 14 }
        ],
        disponible: true, orden: 3
    },
    {
        productId: 'shrimp', nombre: '4. Shrimp Tortuga',
        descripcion: '1 whole BIG avocado, shrimp with 3 mix meat slices (ham, turkey and pork head cheese), tomato, red onions, mayo and queso fresco.',
        categoria: 'tortas', imagen: 'img/torta-shrimp.png',
        badge: { texto: '🍤 Especial', clase: 'badge-special' },
        incluye: '✅ Can Soda + Chips incluidos', tipo: 'torta',
        variantes: [
            { label: 'A COMBO DOUBLE SHRIMP · 10 Shrimps — $20', precio: 20 },
            { label: 'B COMBO SINGLE · 5 Shrimps — $17', precio: 17 }
        ],
        disponible: true, orden: 4
    },
    {
        productId: 'allmeat', nombre: '5. Only Meat No Veggies',
        descripcion: '3 mix meat slices (turkey, ham and pork head cheese) with mayo and queso fresco.',
        categoria: 'tortas', imagen: 'img/torta-allmeat.png',
        badge: { texto: '🥩 All Meat', clase: 'badge-meat' },
        incluye: '✅ Can Soda + Chips incluidos', tipo: 'torta',
        variantes: [
            { label: 'A COMBO TRIPLE MEAT · 15 Slices — $16', precio: 16 },
            { label: 'B COMBO DOUBLE MEAT · 12 Slices — $15', precio: 15 },
            { label: 'C COMBO SINGLE MEAT · 9 Slices — $13', precio: 13 }
        ],
        disponible: true, orden: 5
    },
    {
        productId: 'vegan', nombre: '6. Vegan Tortuga',
        descripcion: '2 whole BIG avocados, double tomatoes, double onions and double red onions w/ mayo.',
        categoria: 'tortas', imagen: 'img/torta-vegan.png',
        badge: { texto: '🌱 Vegan', clase: 'badge-veg' },
        incluye: '✅ Can Soda + Chips incluidos', tipo: 'torta',
        variantes: [{ label: 'COMBO A — $13', precio: 13 }],
        disponible: true, orden: 6
    },
    {
        productId: 'kids', nombre: '7. Kids Tortuga',
        descripcion: '8 ham slices, cheese and mayo.',
        categoria: 'tortas', imagen: 'img/torta-kids.png',
        badge: { texto: '👧 Kids', clase: 'badge-kids' },
        incluye: '✅ Can Soda + Chips incluidos', tipo: 'torta',
        variantes: [{ label: 'COMBO — $9', precio: 9 }],
        disponible: true, orden: 7
    },
    {
        productId: 'miche', nombre: 'Miche Tortuga',
        descripcion: 'Clamato juice, fresh lime, Tajin, sauces. Squirt/Monster/Topo Chico.',
        categoria: 'drinks', imagen: 'img/michelada.png',
        badge: null, incluye: null, tipo: 'drink',
        variantes: [
            { label: 'w/ 6 shrimp — $15', precio: 15 },
            { label: 'w/ 3 shrimp — $13', precio: 13 },
            { label: 'w/ japanese nuts & red onions — $12', precio: 12 },
            { label: 'w/ cucumber & japanese nuts — $11', precio: 11 },
            { label: 'Plain — $10', precio: 10 },
            { label: 'Cup, Ice and Michelada Mix — $8', precio: 8 }
        ],
        disponible: true, orden: 10
    },
    {
        productId: 'topochico', nombre: 'TopoChico Preparado',
        descripcion: 'NEW. Refreshing TopoChico with chamoy and Tajin on top.',
        categoria: 'drinks', imagen: 'img/topochico.png',
        badge: null, incluye: null, tipo: 'drink',
        variantes: [
            { label: 'w/ 6 shrimp & botana — $12', precio: 12 },
            { label: 'w/ 3 shrimps & top — $10', precio: 10 },
            { label: 'Plain — $7', precio: 7 }
        ],
        disponible: true, orden: 11
    },
    {
        productId: 'squirt', nombre: 'El Squirt Ruso',
        descripcion: 'Clamato juice, fresh lime, Tajin, Cucumber, japanese nuts, chamoy on top.',
        categoria: 'drinks', imagen: 'img/squirt-ruso.png',
        badge: null, incluye: null, tipo: 'drink',
        variantes: [
            { label: 'w/ 3 shrimps & red onions — $12', precio: 12 },
            { label: 'Plain — $10', precio: 10 }
        ],
        disponible: true, orden: 12
    },
    {
        productId: 'hangover', nombre: 'The Hangover Monster',
        descripcion: 'Clamato juice, fresh lime, sauces, with japanese nuts and red onions on top.',
        categoria: 'drinks', imagen: 'img/hangover-monster.png',
        badge: null, incluye: null, tipo: 'drink',
        variantes: [
            { label: 'w/ 3 shrimps — $13', precio: 13 },
            { label: 'Plain — $11', precio: 11 }
        ],
        disponible: true, orden: 13
    },
    {
        productId: 'bottle', nombre: 'Bottle Drinks',
        descripcion: null,
        categoria: 'drinks', imagen: 'img/bottle-drinks.png',
        badge: null, incluye: null, tipo: 'drink',
        variantes: [
            { label: 'Topo Chico 600 ml — $5', precio: 5 },
            { label: 'Monster — $4', precio: 4 },
            { label: 'Mexican Coke — $4', precio: 4 },
            { label: 'Gatorade — $3', precio: 3 },
            { label: 'Can Soda — $2', precio: 2 },
            { label: 'Water Bottle — $2', precio: 2 }
        ],
        disponible: true, orden: 14
    },
    {
        productId: 'shrimp-botana', nombre: 'Shrimp Botana',
        descripcion: 'Shrimps with Fresh cucumber, red onions, japanese nuts and Clamato juice.',
        categoria: 'botanas', imagen: 'img/shrimp-botana.png',
        badge: null, incluye: null, tipo: 'drink',
        variantes: [
            { label: 'LG (15 shrimps) — $20', precio: 20 },
            { label: 'MD (10 shrimps) — $14', precio: 14 }
        ],
        disponible: true, orden: 20
    },
    {
        productId: 'botana-platter', nombre: 'Botana Platter',
        descripcion: 'Choice of chips, japanese nuts, cucumbers, red onions with chamoy, Tajin.',
        categoria: 'botanas', imagen: 'img/botana-platter.png',
        badge: null, incluye: null, tipo: 'drink',
        variantes: [
            { label: 'LG — $12', precio: 12 },
            { label: 'SM — $8', precio: 8 }
        ],
        disponible: true, orden: 21
    },
    {
        productId: 'botana-japonesa', nombre: 'Botana Japonesa',
        descripcion: 'Choice of chips and japanese nuts, with chamoy, Tajin and Valentina sauce.',
        categoria: 'botanas', imagen: 'img/botanacacahuates.png',
        badge: null, incluye: null, tipo: 'drink',
        variantes: [
            { label: 'LG — $10', precio: 10 },
            { label: 'SM — $6', precio: 6 }
        ],
        disponible: true, orden: 22
    },
    {
        productId: 'cucumbersitos', nombre: 'Cucumbersitos',
        descripcion: 'Cucumber slices with chamoy, Tajin and Valentina sauce on top.',
        categoria: 'botanas', imagen: 'img/cucumbersitos.png',
        badge: null, incluye: null, tipo: 'drink',
        variantes: [
            { label: 'LG — $8', precio: 8 },
            { label: 'SM — $4', precio: 4 }
        ],
        disponible: true, orden: 23
    },
    {
        productId: 'sides', nombre: 'Sides & Extras',
        descripcion: null,
        categoria: 'botanas', imagen: null,
        badge: null, incluye: null, tipo: 'drink',
        variantes: [
            { label: '6 Shrimp — $5', precio: 5 },
            { label: 'Torta Bun — $3.50', precio: 3.5 },
            { label: 'Chips — $2.00', precio: 2 },
            { label: '1 Shrimp — $1.00', precio: 1 },
            { label: '1 Extra Slice of Meat — $1.00', precio: 1 },
            { label: 'Add Cup with Ice — $1.00', precio: 1 },
            { label: 'Extra Salsa or Jalapeno — $0.50', precio: 0.5 }
        ],
        disponible: true, orden: 24
    }
];

export async function seedProductos() {
    const snap = await getDocs(collection(db, COL));
    if (!snap.empty) return;
    for (const p of PRODUCTOS_INICIALES) {
        await addDoc(collection(db, COL), p);
    }
}

export async function getProductos() {
    const q = query(collection(db, COL), orderBy('orden'));
    const snap = await getDocs(q);
    const list = [];
    snap.forEach(d => list.push({ id: d.id, ...d.data() }));
    return list;
}

export async function crearProducto(data) {
    return await addDoc(collection(db, COL), data);
}

export async function actualizarProducto(id, data) {
    await updateDoc(doc(db, COL, id), data);
}

export async function eliminarProducto(id) {
    await deleteDoc(doc(db, COL, id));
}



/* ── TARJETA DE PRODUCTO: la foto manda ──────────────
   En la cuadrícula va lo necesario para antojar y escoger: foto, nombre, precio y «Agregar». Si el producto tiene un
   solo precio, «Agregar» lo mete al carrito con un toque. Si tiene varios tamaños, abre la hoja del producto
   (abrirProducto) con la foto grande, la descripción, las opciones y la cantidad. Tocar la foto siempre abre la hoja. */
function nodo(tag, clase, texto) {
    const e = document.createElement(tag);
    if (clase) e.className = clase;
    if (texto != null) e.textContent = texto;
    return e;
}
function boton(clase, texto, etiqueta) {
    const b = nodo('button', clase, texto);
    b.type = 'button';
    if (etiqueta) b.setAttribute('aria-label', etiqueta);
    return b;
}
const dinero = n => '$' + (Number(n) || 0).toFixed(2);
// En la tarjeta el precio va corto: $14 y no $14.00 (con centavos si los tiene).
const corto = n => { const x = Number(n) || 0; return '$' + (x % 1 ? x.toFixed(2) : x); };
// «A COMBO TRIPLE · 9 Slices — $17» → sin el precio, que se pone aparte.
const sinPrecio = l => String(l || '').replace(/\s*[—–-]\s*\$\s*\d+(?:\.\d+)?\s*$/, '').trim();
function opcionesDe(p) {
    const vars = (p.variantes || []).map(v => ({ label: v.label || '', precio: parseFloat(v.precio) || 0 }));
    if (!vars.length) return [{ label: '', precio: parseFloat(p.precio) || 0 }];
    if (vars.length === 1 && !vars[0].precio) vars[0].precio = parseFloat(p.precio) || 0;
    return vars;
}
// La foto; sin foto (o si no carga) queda un recuadro de color con el nombre, nunca la foto de otro producto.
function fotoDe(p, perezosa) {
    const sin = () => nodo('span', 'prod-sinfoto', p.nombre || 'Producto');
    if (!p.imagen) return sin();
    const img = nodo('img');
    img.alt = '';
    if (perezosa) img.loading = 'lazy';
    img.decoding = 'async';
    img.onerror = () => img.replaceWith(sin());
    img.src = p.imagen;
    return img;
}
// Mete al carrito «cantidad» piezas de la opción «idx».
function agregarAlCarrito(p, pid, idx, cantidad) {
    const ops = opcionesDe(p), op = ops[idx] || ops[0];
    if (!window._cuentasSys) {
        window._cuentasSys = { cuentas: [{ id: 1, nombre: 'Cuenta 1', items: [], color: '#FF5A00' }], activa: 1, counter: 1 };
    }
    const CS = window._cuentasSys;
    let ca = CS.cuentas.find(x => x.id === CS.activa);
    if (!ca) { ca = CS.cuentas[0]; CS.activa = ca.id; }
    for (let i = 0; i < cantidad; i++) {
        ca.items.push({
            id: pid, nombre: p.nombre || 'Producto', precio: op.precio, precioBase: op.precio,
            // Con la lista de opciones, el carrito puede cambiar el tamaño sin volver al menú.
            variante: op.label, varianteIdx: idx, variantesDisp: (p.variantes || []).length ? ops : [],
            categoria: p.categoria || 'tortas', tipo: p.tipo || 'torta', modificaciones: [],
        });
    }
    window._lastAddedIndices = Array.from({ length: cantidad }, (_, k) => ca.items.length - cantidad + k);
    window._lastAddedCuenta = ca.id;
    if (window.renderCuentasTabs) window.renderCuentasTabs();
    if (window.renderCartItems) window.renderCartItems();
    // NOVA lleva la cuenta también de lo que se toca aquí.
    window.dispatchEvent(new CustomEvent('tt:del-menu', { detail: { items: ca.items.slice(-cantidad) } }));
}
function crearCard(p) {
    window._cardCounter = (window._cardCounter || 0) + 1;
    const slug = (p.nombre || 'prod').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
    const pid = (p.productId || p._docId || slug) + '_' + window._cardCounter;
    const ops = opcionesDe(p), varias = ops.length > 1, nombre = p.nombre || 'Producto';

    const card = nodo('article', 'prod-card');
    const foto = boton('prod-foto', null, 'Ver ' + nombre);
    foto.append(fotoDe(p, true));
    if (p.badge && p.badge.texto) foto.append(nodo('span', 'prod-badge', p.badge.texto));

    const agr = boton('btn-agregar-card', 'Agregar', 'Agregar ' + nombre);
    const listo = () => {
        agr.textContent = '✓ Agregada';
        clearTimeout(agr._t);
        agr._t = setTimeout(() => { agr.textContent = 'Agregar'; }, 1200);
    };
    foto.onclick = () => abrirProducto(p, pid, foto, listo);
    // El carrito no se abre solo: se sigue escogiendo, y la barra «Ver mi orden» lleva la cuenta.
    agr.onclick = () => { if (varias) return abrirProducto(p, pid, agr, listo); agregarAlCarrito(p, pid, 0, 1); listo(); };

    const datos = nodo('div', 'prod-datos'), menor = Math.min(...ops.map(o => o.precio));
    datos.append(nodo('h3', '', nombre), nodo('div', 'prod-precio', (varias ? 'Desde ' : '') + corto(menor)), agr);
    card.append(foto, datos);
    return card;
}
// La hoja del producto: sube desde abajo en teléfono; en pantalla grande sale al centro.
function abrirProducto(p, pid, origen, alAgregar) {
    document.getElementById('prod-hoja')?.remove();
    const ops = opcionesDe(p), nombre = p.nombre || 'Producto';
    let idx = 0, n = 1;
    const fondo = nodo('div'); fondo.id = 'prod-hoja';
    const caja = nodo('div', 'prod-caja');
    caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-modal', 'true'); caja.setAttribute('aria-label', nombre);
    const cerrar = () => { fondo.remove(); if (origen && origen.isConnected) origen.focus({ preventScroll: true }); };

    const x = boton('prod-x', '✕', 'Cerrar'); x.onclick = cerrar;
    const cuerpo = nodo('div', 'prod-cuerpo'), foto = nodo('div', 'prod-grande'), texto = nodo('div', 'prod-texto');
    foto.append(fotoDe(p));
    texto.append(nodo('h2', '', nombre));
    if (p.descripcion) texto.append(nodo('p', '', p.descripcion));
    const incluye = String(p.incluye || '').replace(/^[✅ ]+/, '').trim();
    if (incluye) texto.append(nodo('p', 'prod-incluye', '✓ ' + incluye));

    const lista = nodo('div', 'prod-ops');
    lista.setAttribute('role', 'group'); lista.setAttribute('aria-label', 'Opciones');
    const pinta = () => {
        [...lista.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === idx)));
        num.textContent = n;
        ok.textContent = 'Agregar ' + dinero(ops[idx].precio * n);
    };
    if (ops.length > 1) ops.forEach((o, k) => {
        const b = boton('prod-op');
        b.append(nodo('span', '', sinPrecio(o.label) || 'Opción ' + String.fromCharCode(65 + k)), nodo('b', '', corto(o.precio)));
        b.onclick = () => { idx = k; pinta(); };
        lista.append(b);
    });
    if (lista.children.length) texto.append(lista);
    cuerpo.append(foto, texto);

    const pie = nodo('div', 'prod-pie'), menos = boton('qty-minus', '−', 'Una menos'), mas = boton('qty-plus', '+', 'Una más'), num = nodo('span', 'qty-num'), ok = boton('prod-listo');
    num.setAttribute('aria-live', 'polite');
    menos.onclick = () => { n = Math.max(1, n - 1); pinta(); };
    mas.onclick = () => { n++; pinta(); };
    ok.onclick = () => { agregarAlCarrito(p, pid, idx, n); cerrar(); if (alAgregar) alAgregar(); };
    pie.append(menos, num, mas, ok);
    pinta();

    caja.append(x, cuerpo, pie); fondo.append(caja);
    fondo.addEventListener('click', e => { if (e.target === fondo) cerrar(); });
    fondo.addEventListener('keydown', e => {
        if (e.key === 'Escape') { e.stopPropagation(); return cerrar(); }
        if (e.key !== 'Tab') return; // el tabulador se queda dentro de la hoja
        const f = [...caja.querySelectorAll('button')], a = f.indexOf(document.activeElement);
        if (e.shiftKey ? a <= 0 : a === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
    });
    document.body.append(fondo);
    x.focus({ preventScroll: true });
}

// ── MENÚ EN TIEMPO REAL ──────────────────────────────────────────────────────
let _menuUnsub = null;



function _limpiarMenuContainers() {
    window._cardCounter = 0; // Reset counter en cada re-render
    ['menu-container','drinks-container','botanas-container'].forEach(function(id) {
        const el = document.getElementById(id);
        if (el) el.innerHTML = '';
    });
}

function _renderProductos(productos) {
    // Exponer los productos globalmente para el slider de bebidas
    window._menuProductos = productos;
    _limpiarMenuContainers();

    const containers = {
        tortas:     document.getElementById('menu-container'),
        drinks:     document.getElementById('drinks-container'),
        botanas:    document.getElementById('botanas-container'),
        bebidas:    document.getElementById('drinks-container'),
        extras:     document.getElementById('botanas-container'),
        combos:     document.getElementById('botanas-container'),
        especiales: document.getElementById('botanas-container'),
    };

    // Deduplicar por nombre
    const seen = new Set();
    const uniq = productos.filter(function(p) {
        const key = (p.nombre || '').toLowerCase().trim();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
    uniq.sort(function(a, b) { return (a.orden||99) - (b.orden||99); });

    uniq.forEach(function(p) {
        if (!p.disponible && p.disponible !== undefined) return;
        const card = crearCard(p);
        const cat  = (p.categoria || 'tortas').toLowerCase();
        const cont = containers[cat] || containers.tortas;
        if (cont) cont.appendChild(card);
    });
}

export async function renderMenu() {
    // Evitar suscripciones duplicadas
    if (window._menuSnapshotActivo) return;
    window._menuSnapshotActivo = true;

    _limpiarMenuContainers();
    const mc = document.getElementById('menu-container');
    if (mc) mc.innerHTML = '<div style="text-align:center;padding:2rem;color:#888;">Cargando menú...</div>';

    // ── TIEMPO REAL: escuchar cambios en productos y re-renderizar al instante ──
    // Así los cambios de precio o productos nuevos aparecen sin recargar.
    onSnapshot(collection(db, 'productos'), function(snapshot) {
      try {
        if (snapshot.empty) {
            _renderProductos([...PRODUCTOS_INICIALES]);
            return;
        }

        // Deduplicar por nombre — preferir el documento MÁS COMPLETO
        const byNombre = {};
        const duplicados = {};
        snapshot.docs.forEach(function(d) {
            const data = d.data();
            const key = (data.nombre || '').toLowerCase().trim();
            if (!key) return;

            duplicados[key] = (duplicados[key] || 0) + 1;
            const existing = byNombre[key];

            if (!existing) {
                byNombre[key] = Object.assign({}, data, { _docId: d.id });
                return;
            }

            // Puntuar cada versión: gana la que tenga imagen propia y variantes
            function puntuar(p) {
                var pts = 0;
                if (p.imagen && p.imagen.indexOf('data:') === 0) pts += 10; // imagen subida
                else if (p.imagen) pts += 3;                                 // imagen por ruta
                if (p.variantes && p.variantes.length) pts += 2;
                if (p.descripcion) pts += 1;
                return pts;
            }
            const nuevo = Object.assign({}, data, { _docId: d.id });
            if (puntuar(nuevo) >= puntuar(existing)) {
                byNombre[key] = nuevo;
            }
        });

        // Avisar de duplicados en Firestore
        Object.keys(duplicados).forEach(function(k) {
            if (duplicados[k] > 1) {
                console.warn('⚠️ "' + k + '" tiene ' + duplicados[k] + ' documentos duplicados en Firestore');
            }
        });

        const fsProds = Object.values(byNombre).map(function(data) {
            let pr = parseFloat(data.precio || data._precio || 0);
            if (!pr && data.variantes && data.variantes.length) {
                pr = parseFloat(data.variantes[0].precio || 0);
            }
            const base = PRODUCTOS_INICIALES.find(function(p) {
                return (p.nombre||'').toLowerCase().slice(0,10) ===
                       (data.nombre||'').toLowerCase().slice(0,10);
            }) || {};
            return {
                productId:   data._docId,
                nombre:      data.nombre      || base.nombre      || '',
                descripcion: data.descripcion || base.descripcion || '',
                categoria:   data.categoria   || base.categoria   || 'tortas',
                precio:      pr,
                variantes:   (data.variantes && data.variantes.length)
                                ? data.variantes
                                : (base.variantes || [{ label:'Precio base', precio: pr }]),
                // PRIORIDAD: imagen de Firestore (la que subió el usuario) → estática → fallback
                imagen:      data.imagen  || base.imagen  || '', // sin foto: recuadro con el nombre
                badge:       data.badge   || base.badge   || null,
                incluye:     data.incluye || base.incluye || null,
                tipo:        data.tipo    || base.tipo    || 'torta',
                disponible:  data.activo  !== false,
                orden:       data.orden   || base.orden || 99,
            };
        });

        _renderProductos(fsProds);
      } catch(e) {
        console.warn('Menu Firestore error, usando estatico:', e);
        _renderProductos([...PRODUCTOS_INICIALES]);
      }
    }, function(err){
        console.warn('onSnapshot productos error:', err);
        _renderProductos([...PRODUCTOS_INICIALES]);
    });
}
