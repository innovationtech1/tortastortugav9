// pedidos-vivos.js — Los pedidos en vivo para las pantallas del personal, sin bajar el historial completo.
// Trae lo que entró en los últimos días, lo que se cobró en esos días, y TODO lo que siga abierto o sin cobrar sin
// importar qué tan viejo sea. Lo cerrado hace más días se queda en la base y no se baja.
//     const vivos = pedidosVivos(snap => …, err => …, {dias:3});   // snap trae docs y forEach, igual que onSnapshot
//     vivos.desde(fecha)  → pide también lo anterior (null: todo). Regresa true si hay que esperar a que llegue.
// Todas las pantallas piden lo mismo con las mismas fechas: así Firebase lo cuenta una vez aunque haya dos en la página.
import { db } from './firebase-config.js';
import { collection, query, where, onSnapshot, Timestamp } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const CERRADOS = ['Entregado 🎉', 'Cancelado ❌']; // las etiquetas de js/estados.js
export function pedidosVivos(cb, err, op) {
    const col = collection(db, 'pedidos'), partes = new Map();
    let entera = false, avisa = 0, desde = new Date(); desde.setHours(0, 0, 0, 0); desde.setDate(desde.getDate() - ((op && op.dias) || 3));

    function emitir() {
        if (avisa) return;
        // Un cambio llega por varias consultas a la vez: se junta en un solo aviso.
        avisa = setTimeout(() => {
            avisa = 0;
            if ([...partes.values()].some(p => !p.docs)) return; // hasta tener todo: nunca una lista a medias
            const m = new Map(); partes.forEach(p => p.docs.forEach(d => m.set(d.id, d)));
            const docs = [...m.values()].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
            cb({ docs, size: docs.length, empty: !docs.length, forEach: f => docs.forEach(f) });
        }, 0);
    }
    function pon(clave, consulta) {
        const p = { docs: null, fin: null }; if (partes.has(clave)) quita(clave); partes.set(clave, p);
        p.fin = onSnapshot(consulta, s => { if (partes.get(clave) !== p) return; p.docs = s.docs; emitir(); }, e => {
            if (partes.get(clave) !== p) return;
            if (entera) { if (err) err(e); return; }
            console.warn('Pedidos recientes: se usa la lista completa.', e && e.message); todo();
        });
    }
    function quita(clave) { const p = partes.get(clave); partes.delete(clave); if (p && p.fin) p.fin(); }
    function todo() { entera = true; [...partes.keys()].forEach(quita); pon('todo', col); }
    function porFecha() {
        pon('entraron', query(col, where('creado', '>=', Timestamp.fromDate(desde))));
        pon('cobrados', query(col, where('cobradoEn', '>=', desde.toISOString())));
    }
    pon('abiertos', query(col, where('estado', 'not-in', CERRADOS)));
    pon('deben', query(col, where('estadoPago', '==', 'Por pagar')));
    porFecha();
    return {
        desde(d) {
            if (entera || (d && d >= desde)) return false;
            if (!d) todo(); else { desde = new Date(d); porFecha(); }
            return true;
        },
        parar() { clearTimeout(avisa); [...partes.keys()].forEach(quita); }
    };
}
