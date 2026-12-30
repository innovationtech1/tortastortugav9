// La página de inicio enseña el menú de la base: los mismos productos, precios y disponibles que ve el cliente al
// ordenar. Si no hay conexión se queda el que viene escrito en la página.
import { db } from './firebase-config.js';
import { collection, getDocs } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const nodo = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const dinero = n => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
// «A COMBO TRIPLE · 9 Slices — 7» → «A COMBO TRIPLE · 9 Slices»: el precio va aparte y sale de su propio campo.
const sinPrecio = t => String(t || '').replace(/\s*(?:—|–|-)\s*\$?\s*\d+(?:\.\d+)?\s*$/, '').trim();
const opciones = p => ((p.variantes || []).length ? p.variantes : [{ label: '', precio: p.precio }]).map(v => ({ texto: sinPrecio(v.label), precio: Number(v.precio) })).filter(v => v.precio > 0);
const clave = t => (String(t).toLowerCase().match(/special|original|turkey|pork|shrimp|only meat|vegan|kids/) || [''])[0];

function tarjeta(p, foto) {
    const c = nodo('div', 'menu-item glass-panel'), f = nodo('div', 'item-img'), i = nodo('img'), h = nodo('div', 'item-header'), ops = opciones(p);
    i.src = foto || p.imagen || 'img/torta-original.png'; i.alt = p.nombre; i.loading = 'lazy'; f.append(i);
    h.append(nodo('h3', '', p.nombre)); if (p.badge && p.badge.texto) h.append(nodo('span', 'badge best', p.badge.texto));
    c.append(f, h); if (p.descripcion) c.append(nodo('p', 'desc', p.descripcion));
    const caja = ops.length > 1 ? nodo('div', 'combo-options') : c;
    ops.forEach(o => { const r = nodo('div', ops.length > 1 ? 'combo-row' : 'price-row'); r.append(nodo('span', '', o.texto || 'Precio'), nodo('strong', '', dinero(o.precio))); caja.append(r); });
    if (caja !== c) c.append(caja);
    return c;
}
function renglones(p) {
    const suelto = /^(?:sides|bottle)/i.test(p.nombre);
    return opciones(p).map(o => { const li = nodo('li'); li.append(nodo('span', '', suelto && o.texto ? o.texto : p.nombre + (o.texto ? ' (' + o.texto + ')' : '')), nodo('span', '', dinero(o.precio))); return li; });
}
// En la base hay productos guardados varias veces. De cada nombre queda uno, el mismo que escoge Ordenar (js/menu.js):
// el más completo y, si empatan, el último.
const puntos = p => (String(p.imagen || '').startsWith('data:') ? 10 : p.imagen ? 3 : 0) + ((p.variantes || []).length ? 2 : 0) + (p.descripcion ? 1 : 0);
function sinRepetir(l) {
    const m = new Map();
    l.forEach(p => { const k = String(p && p.nombre || '').toLowerCase().trim(), y = m.get(k); if (k && (!y || puntos(p) >= puntos(y))) m.set(k, p); });
    return [...m.values()];
}
async function pintar() {
    const l = sinRepetir((await getDocs(collection(db, 'productos'))).docs.map(d => d.data()));
    const hay = l.filter(p => p && p.nombre && p.disponible !== false && opciones(p).length).sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99));
    const tortas = hay.filter(p => p.categoria === 'tortas'), beb = hay.filter(p => p.categoria === 'drinks' || p.categoria === 'bebidas'), bot = hay.filter(p => p.categoria === 'botanas');
    const rejilla = document.querySelector('#menu .menu-grid'), listas = document.querySelectorAll('#sides .side-category');
    if (!tortas.length || !rejilla) return;
    // Las fotos de cada torta ya están en la página; en la base casi todas repiten la de la original.
    const fotos = {}; rejilla.querySelectorAll('.item-img img').forEach(i => { const k = clave(i.alt); if (k) fotos[k] = i.getAttribute('src'); });
    rejilla.replaceChildren(...tortas.map(p => tarjeta(p, fotos[clave(p.nombre)])));
    [['Botanas y extras', bot], ['Bebidas', beb]].forEach(([t, ps], n) => {
        const c = listas[n]; if (!c || !ps.length) return;
        const h = c.querySelector('h3'); h.textContent = t; h.removeAttribute('data-i18n'); c.querySelector('.sides-list').replaceChildren(...ps.flatMap(renglones));
    });
}
pintar().catch(e => console.warn('Menú del inicio:', e));
