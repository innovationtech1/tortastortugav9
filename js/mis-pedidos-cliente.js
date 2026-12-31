// mis-pedidos-cliente.js — Los pedidos que se hicieron desde ESTE teléfono. El cliente no puede (ni debe) leer la lista
// de pedidos de todos: su teléfono guarda el identificador de los suyos y con eso pide cada uno.
const CLAVE = 'tt_mis_pedidos', DIAS = 30, CUANTOS = 20;
const leer = k => { try { const l = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
const vale = x => x && /^[A-Za-z0-9_-]{1,64}$/.test(x.id) && Date.now() - Number(x.t) < DIAS * 864e5;
const hayPersonal = () => { try { return ['tt_emp_id', 'tt_cajero_id', 'tt_cajero_nombre'].some(k => sessionStorage.getItem(k) || localStorage.getItem(k)); } catch (e) { return false; } };
// En un aparato del personal no se guarda: ahí se toman las órdenes de muchos clientes.
export function guardarMio(id) {
    if (!id || hayPersonal()) return;
    try { localStorage.setItem(CLAVE, JSON.stringify([{ id: String(id), t: Date.now() }, ...leer(CLAVE).filter(x => vale(x) && x.id !== id)].slice(0, CUANTOS))); } catch (e) {}
}
// Del más nuevo al más viejo.
export function misIds() { return [...new Set([...leer(CLAVE), ...leer('tt_nova_tomadas')].filter(vale).sort((a, b) => b.t - a.t).map(x => x.id))]; }
