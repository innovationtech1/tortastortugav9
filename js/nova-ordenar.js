// NOVA dentro de la pantalla Ordenar de Tortas Tortuga: un mesero virtual.
// NOVA escucha (o lee) la orden y la mete en el carrito REAL de esta página, con sus notas («sin cebolla»).
// Al decir «es todo» pregunta cómo va la orden (comer aquí, para llevar o a domicilio), consigue a dónde se lleva
// SOLO si es a domicilio, repite la orden y, con el «sí», la manda a cocina con el mismo envío de la página.
// Después se queda escuchando ese pedido en la base de datos y avisa en pantalla y en voz cómo va.
// Nombres y precios salen del menú vivo de la página (window._menuProductos); la tabla de abajo solo
// aporta las palabras con que la gente pide cada cosa.
// NOVA sale para todos los que abren Ordenar. En un aparato donde estorbe se apaga abriendo la página con ?nova=0
// (se recuerda en ese aparato); ?nova=1 la vuelve a encender.
(function(){
'use strict';
const AQUI = (document.currentScript && document.currentScript.src) || new URL('js/nova-ordenar.js', document.baseURI).href;
const CLAVE = 'tt_nova_ordenar';
let apagada = false;
try {
  const q = new URLSearchParams(location.search).get('nova');
  apagada = q === '0';
  // Si el aparato no deja guardar (modo privado), NOVA sale igual; solo no se recuerda el apagado.
  try { if (q === '1' || q === '0') localStorage.setItem(CLAVE, q); else if (localStorage.getItem(CLAVE) === '0') apagada = true; } catch (e) {}
} catch (e) {}
if (apagada) return;

const ABC = [/triple/, /dobl|double/, /sencill|single|simple/];
const MENU = [
  {id:'hangover', c:'Bebidas', n:'The Hangover Monster', kw:/hangover/, v:[['w/ 3 shrimps',13,/camaron|shrimp/],['Plain',11,/sol[ao]|plain|natural/]]},
  {id:'miche', c:'Bebidas', n:'Miche Tortuga', kw:/miche/, v:[['w/ 6 shrimp',15,/(6|seis|six) (camaron|shrimp)/],['w/ 3 shrimp',13,/(3|tres|three) (camaron|shrimp)/],['w/ japanese nuts & red onions',12,/cebolla|onion/],['w/ cucumber & japanese nuts',11,/pepino|cucumber/],['Plain',10,/sol[ao]|plain|natural|sencill/],['Cup, Ice and Michelada Mix',8,/mix|vaso/]]},
  {id:'topochico', c:'Bebidas', n:'TopoChico Preparado', kw:/topo ?chico/, v:[['w/ 6 shrimp & botana',12,/(6|seis|six) (camaron|shrimp)/],['w/ 3 shrimps & top',10,/(3|tres|three) (camaron|shrimp)/],['Plain',7,/sol[ao]|plain|natural|sencill/]]},
  {id:'squirt', c:'Bebidas', n:'El Squirt Ruso', kw:/squirt|ruso/, v:[['w/ 3 shrimps & red onions',12,/camaron|shrimp/],['Plain',10,/sol[ao]|plain|natural|sencill/]]},
  {id:'shrimp-botana', c:'Botanas', n:'Shrimp Botana', kw:/botana de camaron|shrimp botana/, v:[['LG (15 shrimps)',20,/grande|large|15/],['MD (10 shrimps)',14,/median|medium|10|chic/]]},
  {id:'botana-platter', c:'Botanas', n:'Botana Platter', kw:/platter|plato de botana/, v:[['LG',12,/grande|large/],['SM',8,/chic|small|pequen/]]},
  {id:'botana-japonesa', c:'Botanas', n:'Botana Japonesa', kw:/japonesa|cacahuate/, v:[['LG',10,/grande|large/],['SM',6,/chic|small|pequen/]]},
  {id:'cucumbersitos', c:'Botanas', n:'Cucumbersitos', kw:/cucumbersito|pepinito|pepinos/, v:[['LG',8,/grande|large/],['SM',4,/chic|small|pequen/]]},
  {id:'double-t', c:'Tortas', n:'La Special Double T', kw:/(double|doble) t\b|special|especial/, inc:'2 sodas y chips incluidos', v:[['COMBO · 15 Slices',20]]},
  {id:'kids', c:'Tortas', n:'Kids Tortuga', kw:/kids|nino|infantil/, inc:'Soda y chips incluidos', v:[['COMBO',9]]},
  {id:'vegan', c:'Tortas', n:'Vegan Tortuga', kw:/vegan|vegetarian/, inc:'Soda y chips incluidos', v:[['COMBO A',13]]},
  {id:'allmeat', c:'Tortas', n:'Only Meat No Veggies', kw:/pura carne|only meat|sin verdura|solo carne/, inc:'Soda y chips incluidos', v:[['A TRIPLE MEAT · 15 Slices',16,ABC[0]],['B DOUBLE MEAT · 12 Slices',15,ABC[1]],['C SINGLE MEAT · 9 Slices',13,ABC[2]]]},
  {id:'pork', c:'Tortas', n:'Pork Head Chz Tortuga', kw:/pork|puerco|head/, inc:'Soda y chips incluidos', v:[['A TRIPLE MEAT · 12 Slices',17,ABC[0]],['B DOUBLE MEAT · 8 Slices',16,ABC[1]],['C SINGLE MEAT · 4 Slices',14,ABC[2]]]},
  {id:'turkey', c:'Tortas', n:'Turkey or Ham Tortuga', kw:/turkey|pavo|ham\b|jamon/, inc:'Soda y chips incluidos', v:[['A TRIPLE MEAT · 9 Slices',17,ABC[0]],['B DOUBLE MEAT · 6 Slices',16,ABC[1]],['C SINGLE MEAT · 3 Slices',14,ABC[2]]]},
  {id:'shrimp', c:'Tortas', n:'Shrimp Tortuga', kw:/camaron|shrimp/, inc:'Soda y chips incluidos', v:[['A DOUBLE SHRIMP · 10 Shrimps',20,/dobl|double|10|diez/],['B SINGLE · 5 Shrimps',17,/sencill|single|5|cinco/]]},
  {id:'original', c:'Tortas', n:'Original Torta Tortuga', kw:/original/, inc:'Soda y chips incluidos', v:[['A TRIPLE MEAT · 9 Slices',17,ABC[0]],['B DOUBLE MEAT · 6 Slices',16,ABC[1]],['C SINGLE MEAT · 3 Slices',14,ABC[2]]]},
  {id:'monster', c:'Bebidas', n:'Monster', kw:/monster/, v:[['Bottle',4]]},
  {id:'coke', c:'Bebidas', n:'Mexican Coke', kw:/coca|coke/, v:[['Bottle',4]]},
  {id:'gatorade', c:'Bebidas', n:'Gatorade', kw:/gatorade/, v:[['Bottle',3]]},
  {id:'soda', c:'Bebidas', n:'Can Soda', kw:/soda|refresco/, v:[['Can',2]]},
  {id:'water', c:'Bebidas', n:'Water Bottle', kw:/agua|water/, v:[['Bottle',2]]},
  {id:'chips', c:'Botanas', n:'Chips', kw:/chips|papas/, v:[['Bag',2]]}
];
const byId = id => MENU.find(p => p.id === id);
const NUMS = {un:1,una:1,uno:1,one:1,a:1,dos:2,two:2,tres:3,three:3,cuatro:4,four:4,cinco:5,five:5,seis:6,six:6,siete:7,ocho:8,nueve:9,diez:10};
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9,.; ]/g,' ').replace(/\s+/g,' ').trim();


const ING = '(?:tomate|jitomate|cebolla|aguacate|jalapenos?|chiles?|picante|lechuga|mayonesa|mayo|mostaza|queso|frijol(?:es)?|crema|repollo|pepinillos?|salsa|catsup|ketchup|sal|pina|hielo|chamoy|tajin|limon|onions?|tomato|avocado|lettuce|cheese|beans|ice)';
const NOTAS = [
  new RegExp('\\b(?:sin|con poc[oa]|poc[oa]|con much[oa]|much[oa]|con extra|extra|no|without|light|extra)\\s+' + ING + '(?:\\s*(?:,|y|ni|o|and|or)?\\s*(?:sin\\s+|ni\\s+)?' + ING + ')*', 'g'),
  /\bcon todo\b|\bwith everything\b/g,
  /\b(?:partid[ao]s?|cortad[ao]s?)\s+(?:a la mitad|por la mitad|en (?:dos|tres|cuatro|2|3|4)(?: partes| pedazos)?)|\b(?:a|por) la mitad\b|\bcut in half\b/g,
  /\b(?:bien|poco|muy)\s+(?:dorad[ao]s?|tostad[ao]s?|calient(?:it)?[ae]s?)\b|\bsin tostar\b/g,
  new RegExp('\\b(?:(?:la|el|los|las)\\s+)?' + ING + '\\s+aparte\\b', 'g'),
];
const COMO_VIENE = /^(?:si|no|nada|asi|asi nomas|asi esta bien|normal|completa|como viene|como venga|todo|con todo|no gracias|yes|normal)$/;
// {nota, resto}: lo que es nota y lo que queda de la frase sin ella.
function notaDicha(texto){
  let t = (' ' + norm(texto) + ' ').replace(new RegExp('\\bquita(?:le|me|r)?\\s+(?:(?:la|el|los|las)\\s+)?(?=' + ING + '\\b)', 'g'), 'sin '); const partes = [];
  for (const re of NOTAS) t = t.replace(re, m => { partes.push(m.trim().replace(/^no\s+/, 'sin ').replace(/^without\s+/, 'sin ')); return ' , '; });
  const resto = t.replace(/\b(?:la quiero|lo quiero|las quiero|que sea|que venga|por favor|porfa|please)\b/g, ' ').replace(/(?:\s*[,.;]\s*|\s+(?:y|and|pero)\s+)+/g, ' , ').replace(/^[\s,]+|[\s,]+$/g, '').replace(/\s+/g, ' ');
  const ACENTOS = {jalapeno:'jalapeño', jalapenos:'jalapeños', pina:'piña', limon:'limón', tajin:'tajín'};
  const limpio = resto.replace(/,\s*(?:y|and|pero)\s+/g, ', ').replace(/^(?:y|and|pero)\s+/, '');
  return {nota:[...new Set(partes)].join(', ').replace(/\b(?:jalapenos?|pina|limon|tajin)\b/g, m => ACENTOS[m]).slice(0, 80), resto:/^(?:y|pero|and|la|el|una?)?$/.test(limpio) ? '' : limpio};
}


const NEGOCIO = {
  horario:'Abrimos de lunes a sábado, de 10 de la mañana a 6 de la tarde.',
  telefono:'Nuestro teléfono es 210-TORTA-10, o sea 210-867-8210.',
  zona:'Atendemos en el área de San Antonio, Texas.',
  catering:'Sí, hacemos catering en el área de San Antonio. Hay que agendar la orden con al menos 60 minutos de anticipación.',
  envio:'Sí, entregamos a domicilio en el área de San Antonio. Para órdenes agendadas el mínimo es de 30 dólares con 5 de envío, y el envío es gratis desde 60 dólares.',
  combos:'Sí. Todos los combos de torta incluyen soda en lata y chips, y La Special Double T trae 2 sodas. La torta sola, sin combo, cuesta un dólar menos.',
  extras:'De extras hay: pan de torta $3.50, 6 camarones $5.00, 1 camarón $1.00, una rebanada extra de carne $1.00, chips $2.00 y salsa o jalapeño extra $0.50. Por ahora los extras los agrega y cobra el personal en mostrador.',
  promos:'Por ahora no tengo promociones registradas; eso te lo confirma el personal. Lo que sí: la torta sola, sin combo, cuesta un dólar menos.',
  pagos:'El pago se hace al recibir tu orden, con el personal.',
};
// Qué lleva cada torta.
const LLEVA = {
  'double-t':'1 aguacate grande entero con 15 rebanadas de carnes mixtas (jamón, queso de puerco y pavo), tomate, cebolla, mayonesa y queso fresco',
  original:'1 aguacate grande entero, carnes mixtas (jamón, queso de puerco y pavo), tomate, cebolla, mayonesa y queso fresco',
  turkey:'1 aguacate grande entero, pavo, jamón o carnes mixtas, con tomate, cebolla, mayonesa y queso fresco',
  pork:'1 aguacate grande entero, rebanadas de queso de puerco, tomate, cebolla, mayonesa y queso fresco',
  shrimp:'1 aguacate grande entero, camarón con 3 rebanadas de carnes mixtas, tomate, cebolla morada, mayonesa y queso fresco',
  allmeat:'carnes mixtas (pavo, jamón y queso de puerco) con mayonesa y queso fresco, sin verduras',
  vegan:'2 aguacates grandes enteros, doble tomate, doble cebolla y doble cebolla morada, con mayonesa',
  kids:'8 rebanadas de jamón, queso y mayonesa',
};
const INFO = [
  [/\b(?:incluyen?|traen?|vienen?\s+con|llevan?)\b.*\b(?:soda|refresco|bebida|chips|papas)\b|\bcombos?\s+(?:incluyen?|traen?)\b/, () => NEGOCIO.combos],
  [/\b(?:horarios?|a\s+que\s+hora|hasta\s+que\s+hora|que\s+dias?\s+abren|cuando\s+abren|estan\s+abiertos|abren\s+(?:hoy|manana|los)|a\s+que\s+horas?\s+cierran|what\s+time|hours)\b/, () => NEGOCIO.horario],
  [/\b(?:(?:cual\s+es\s+(?:el|su)|tienen|me\s+das\s+(?:el|su)|su)\s+(?:telefono|numero)|a\s+(?:donde|que\s+numero)\s+(?:llamo|marco|hablo)|phone\s+number)\b/, () => NEGOCIO.telefono],
  [/\b(?:donde\s+(?:estan|quedan|se\s+ubican|los\s+encuentro|es)|(?:su|la)\s+ubicacion|where\s+are\s+you)\b/, () => NEGOCIO.zona + ' ' + NEGOCIO.telefono],
  [/\b(?:catering|cater|banquetes?|para\s+(?:un|una|mi)\s+(?:evento|fiesta|reunion|boda|cumpleanos))\b/, () => NEGOCIO.catering],
  [/\b(?:hacen|tienen|hay|manejan|cuanto\s+(?:cuesta|cobran|sale)|costo\s+del?|precio\s+del?)\s+(?:(?:el|de|por|por\s+el)\s+)?(?:envios?|entregas?|delivery|servicio\s+a\s+domicilio|domicilio)\b|\b(?:entregan|llevan|reparten)\s+a\s+domicilio\b/, () => NEGOCIO.envio + ' Si la quieres a domicilio, dime «a domicilio».'],
  [/\b(?:que|cuales)\s+extras\b|\bextras\s+(?:tienen|hay|manejan)\b|\b(?:tienen|hay)\s+extras\b/, () => NEGOCIO.extras],
  [/\b(?:promocion(?:es)?|promos?|descuentos?|ofertas?|cupon(?:es)?)\b/, () => NEGOCIO.promos],
  [/\b(?:aceptan|formas?\s+de\s+pago|metodos?\s+de\s+pago|como\s+(?:puedo|se\s+puede)\s+pagar)\b/, () => NEGOCIO.pagos],
];
const QUE_LLEVA = /\b(?:que\s+(?:lleva|trae|tiene|contiene|incluye)|de\s+que\s+(?:es|esta\s+hecha)|ingredientes|con\s+que\s+viene|como\s+(?:es|viene)|whats?\s+in)\b/;
const CUANTO = /\b(?:cuanto\s+(?:cuesta|vale|sale|cuestan|valen|salen|es|son|seria|va)|que\s+precio|precios?|a\s+como|how\s+much)\b/;


function paraVoz(t){
  return t.replace(/\s*·\s*\d+\s*Slices/gi, '')
    .replace(/\bA TRIPLE MEAT\b/g, 'triple').replace(/\bB DOUBLE MEAT\b/g, 'doble').replace(/\bC SINGLE MEAT\b/g, 'sencilla')
    .replace(/\bCOMBO( [A-C])?\b/g, '').replace(/\b(LG|MD|SM)\b/g, m => ({LG:'grande', MD:'mediana', SM:'chica'}[m])).replace(/\bPlain\b/g, 'sola').replace(/\bBottle\b/g, '')
    .replace(/\$(\d+)\.00/g, '$1 dólares').replace(/\$(\d+)\.(\d\d)/g, '$1 dólares con $2').replace(/w\//g, 'con ').replace(/[·#«»]/g, ' ').replace(/\s+([.,])/g, '$1').replace(/\s+/g, ' ');
}
// La voz más natural que tenga el aparato: primero las «naturales» o de Google en español de EE. UU. o México.
function mejorVoz(){
  const es = speechSynthesis.getVoices().filter(x => /^es/i.test(x.lang));
  const nota = x => (/natural|neural|online/i.test(x.name) ? 4 : 0) + (/google/i.test(x.name) ? 2 : 0) + (/^es[-_](US|MX)/i.test(x.lang) ? 3 : /^es[-_]419/i.test(x.lang) ? 2 : 0);
  return es.sort((a, b) => nota(b) - nota(a))[0] || null;
}


// ───────── Menú vivo ─────────
const money = n => '$' + Number(n).toFixed(2);
const lista = (a, fin) => a.length > 1 ? a.slice(0, -1).join(', ') + ' ' + (fin || 'y') + ' ' + a[a.length - 1] : (a[0] || '');
const PREPARADAS = ['hangover', 'miche', 'topochico', 'squirt'];
const CATEGORIA = c => { c = String(c || '').toLowerCase(); return c === 'tortas' ? 'Tortas' : (c === 'drinks' || c === 'bebidas') ? 'Bebidas' : 'Botanas'; };
const sinNumero = n => String(n || '').replace(/^\s*(?:NEW!\s*|\d+\.\s*)+/i, '').trim();
// La etiqueta de una opción sin el precio que el menú le pone al final: «LG — $8», «con 6 camarones — 15», «Michelada mineral-10».
const sinPrecio = l => String(l || '').replace(/\s*[—–-]\s*\$?\d+(?:\.\d+)?\s*$/, '').trim();
// Cómo se dice una opción en voz alta: «triple», «doble», «grande»… o la etiqueta sin el precio.
function corto(label){
  const l = sinPrecio(label);
  const m = /TRIPLE/i.test(l) ? 'triple' : /DOUBLE/i.test(l) ? 'doble' : /SINGLE/i.test(l) ? 'sencilla' : /\bLG\b|LARGE/i.test(l) ? 'grande' : /\bMD\b|MEDIUM/i.test(l) ? 'mediana' : /\bSM\b|SMALL/i.test(l) ? 'chica' : /^plain/i.test(l) ? 'sola' : '';
  if (m) return m + (/shrimp/i.test(l) && !/slices/i.test(l) ? ' de camarón' : '');
  return l.replace(/\bw\/\s*/gi, 'con ').replace(/\bshrimps?\b/gi, 'camarones').replace(/japanese nuts/gi, 'cacahuate japonés').replace(/red onions/gi, 'cebolla morada').replace(/cucumber/gi, 'pepino').replace(/\s*&\s*/g, ' y ').replace(/\s*·\s*/g, ', ').replace(/\s+/g, ' ').trim();
}
// El producto con su opción, para decirlo: «Original Torta Tortuga triple». Si la opción ya trae el nombre («Caguama Botana»), no se repite.
function conOpcion(nombre, label){
  const o = corto(label); if (!o) return nombre;
  return norm(o).startsWith(norm(nombre) + ' ') ? o : nombre + ' ' + o;
}
// Expresión para reconocer una opción cuando el producto no está en la tabla.
const VACIAS = new Set(['con', 'sin', 'del', 'los', 'las', 'una', 'uno', 'para', 'por', 'and', 'the', 'with']);
function reDeLabel(label, nombre){
  const l = String(label || ''), p = [];
  if (/TRIPLE/i.test(l)) p.push('triple'); if (/DOUBLE|DOBLE/i.test(l)) p.push('dobl', 'double'); if (/SINGLE|SENCILL/i.test(l)) p.push('sencill', 'single', 'simple');
  if (/\bLG\b|LARGE|GRANDE/i.test(l)) p.push('grande', 'large'); if (/\bMD\b|MEDIUM|MEDIAN/i.test(l)) p.push('median', 'medium'); if (/\bSM\b|SMALL|\bCHIC/i.test(l)) p.push('chic', 'small', 'pequen');
  if (/plain/i.test(l)) p.push('sol[ao]', 'plain', 'natural');
  if (!p.length){
    // Sin tamaño conocido («Caguama Mix», «Solo botella»): valen las palabras de la etiqueta que no son el nombre del producto.
    const delNombre = new Set(norm(nombre || '').split(' '));
    for (const w of norm(sinPrecio(l)).replace(/[.,;]/g, ' ').split(' ')) if (w.length > 2 && !/^\d+$/.test(w) && !delNombre.has(w) && !VACIAS.has(w)) p.push('\\b' + (/[ao]$/.test(w) ? w.slice(0, -1) + '[ao]s?' : w + 's?') + '\\b');
  }
  return p.length ? new RegExp(p.join('|')) : null;
}
// Productos del menú real que son en realidad una lista de cosas distintas: cada opción se pide por su nombre.
const SUELTOS = {
  bottle:[[/topo\s?chico/i, /topo ?chico (?:de )?600|botella de topo ?chico|agua mineral/], [/monster/i, /monster/], [/coke|coca/i, /\b(?:cocas?|coke|coca ?colas?)\b/], [/gatorade/i, /gatorade/], [/soda/i, /\b(?:sodas?|refrescos?)\b/], [/water|agua/i, /\b(?:aguas?|water)\b/]],
  sides:[[/^6 shrimp/i, /(?:6|seis) camarones? (?:extra|aparte)|extra de (?:6|seis) camaron/], [/^1 shrimp/i, /(?:1|un) camaron (?:extra|aparte)|camaron extra/], [/bun/i, /pan de torta|torta bun|\bbun\b/], [/chips/i, /chips|papas/], [/slice of meat/i, /rebanada extra|extra de carne|carne extra/], [/cup with ice/i, /vaso con hielo|cup with ice/], [/salsa|jalape/i, /\b(?:salsas?|jalapenos?) (?:extra|aparte)\b|\bextra (?:de )?(?:salsa|jalapenos?)\b/]],
};
function catalogo(){
  const vivos = Array.isArray(window._menuProductos) ? window._menuProductos.filter(p => p && p.disponible !== false) : [];
  if (!vivos.length) return MENU.map(t => { const todas = t.v.map(x => ({label:x[0], precio:x[1]})); return {id:t.id, n:t.n, c:t.c, kw:t.kw, v:t.v.map((x, i) => ({label:x[0], precio:x[1], re:x[2], idx:i})), todas, vivo:null}; });
  const orden = id => { const i = MENU.findIndex(t => t.id === id); return i < 0 ? 999 : i; };
  const vistos = new Set(), sueltos = [], normales = [];
  for (const p of vivos){
    const nn = norm(sinNumero(p.nombre));
    let id = p.productId || p._docId || p.id || sinNumero(p.nombre);
    // En la base real ese id es el del documento (letras al azar), no «original» ni «bottle»: el producto se reconoce por su nombre.
    if (!byId(id) && !SUELTOS[id]){ const t = MENU.find(x => norm(x.n) === nn); id = t ? t.id : /^bottle\b/.test(nn) ? 'bottle' : /^sides?\b/.test(nn) ? 'sides' : id; }
    if (vistos.has(id)) continue; vistos.add(id);
    const vars = Array.isArray(p.variantes) && p.variantes.length ? p.variantes : [{label:'', precio:p.precio || 0}];
    const todas = vars.map(x => ({label:x.label || '', precio:parseFloat(x.precio) || 0})), c = CATEGORIA(p.categoria);
    if (SUELTOS[id]){
      todas.forEach((x, i) => { const regla = SUELTOS[id].find(r => r[0].test(x.label)); if (regla) sueltos.push({id, n:sinPrecio(x.label), c, kw:regla[1], v:[{label:x.label, precio:x.precio, re:null, idx:i}], todas, vivo:p, suelto:true}); });
      continue;
    }
    const t = byId(id), palabra = norm(sinNumero(p.nombre)).split(' ').filter(w => w.length > 3)[0];
    normales.push({id, n:sinNumero(p.nombre) || (t && t.n) || 'Producto', c, kw:t ? t.kw : (palabra ? new RegExp('\\b' + palabra) : /$^/),
      v:todas.map((x, i) => ({label:x.label, precio:x.precio, re:t && t.v.length === todas.length ? t.v[i][2] : reDeLabel(x.label, p.nombre), idx:i})), todas, vivo:p});
  }
  return sueltos.concat(normales.sort((a, b) => orden(a.id) - orden(b.id)));
}
function opcion(p, txt){
  if (p.v.length === 1) return 0;
  const i = p.v.findIndex(v => v.re && v.re.test(txt));
  return i < 0 ? null : i;
}
// Lo que se pidió en una frase: [{p, qty, vi}] (vi = null si falta decir la opción).
function interpretar(texto, CAT){
  const out = [];
  for (const seg of norm(texto).split(/\s*(?:[,.;]| y | and | tambien | mas )\s*/).filter(Boolean)){
    let p = null, m = null;
    for (const cand of CAT){ m = seg.match(cand.kw); if (m){ p = cand; break; } }
    if (!p){ if (/^(?:quiero |dame |me das |ponme |agrega )?(?:un|una|unos|unas|uno|dos|tres|cuatro|cinco|seis|\d+)\b/.test(seg)) out.push({falta:seg.replace(/^(?:quiero|dame|me das|ponme|agrega)\s+/, '')}); continue; }
    const antes = seg.slice(0, m.index).trim().split(' ').reverse();
    let qty = 1;
    for (const w of antes){ if (NUMS[w]){ qty = NUMS[w]; break; } if (/^\d+$/.test(w)){ qty = Math.min(+w, 20); break; } }
    out.push({p, qty, vi:opcion(p, seg.slice(m.index + m[0].length))});
  }
  return out;
}

// ───────── Carrito real de la página ─────────
function cuenta(){
  if (!window._cuentasSys) window._cuentasSys = {cuentas:[{id:1, nombre:'Cuenta 1', items:[], color:'#FF5A00'}], activa:1, counter:1};
  const CS = window._cuentasSys;
  let c = CS.cuentas.find(x => x.id === CS.activa);
  if (!c){ c = CS.cuentas[0]; CS.activa = c.id; }
  return c;
}
const total = () => cuenta().items.reduce((s, i) => s + (Number(i.precio) || 0), 0);
const esTorta = i => { if (!i) return false; const c = String(i.categoria || '').toLowerCase(); return c ? c === 'tortas' : i.tipo === 'torta'; };
function pintarCarrito(){
  try { if (window.renderCuentasTabs) window.renderCuentasTabs(); if (window.renderCartItems) window.renderCartItems(); if (window.guardarCarritoLocal) window.guardarCarritoLocal(); } catch (e) {}
}
// Mete el producto al carrito con la misma forma que usan las tarjetas del menú. Devuelve los renglones nuevos.
function agregar(p, vi, qty){
  const c = cuenta(), v = p.v[vi], nuevos = [];
  for (let k = 0; k < qty; k++){
    const item = {id:p.id, nombre:(p.vivo && p.vivo.nombre) || p.n, precio:v.precio, precioBase:v.precio, variante:v.label, varianteIdx:v.idx,
      variantesDisp:p.todas.map(x => ({label:x.label, precio:x.precio})), categoria:(p.vivo && p.vivo.categoria) || p.c.toLowerCase(), tipo:(p.vivo && p.vivo.tipo) || (p.c === 'Tortas' ? 'torta' : 'drink'), modificaciones:[], porNova:true};
    c.items.push(item); nuevos.push(item);
  }
  pintarCarrito();
  return nuevos;
}
function ponerNota(items, nota){
  if (!nota || nota === 'con todo') return;
  for (const i of items) if (i && Array.isArray(i.modificaciones) && !i.modificaciones.includes(nota)) i.modificaciones.push(nota);
  pintarCarrito();
}

// ───────── Plática ─────────
const buenas = () => { const hh = new Date().getHours(); return hh < 12 ? 'Buenos días' : hh < 19 ? 'Buenas tardes' : 'Buenas noches'; };
const ES_SALUDO = /^(?:hola+|buen(?:as|os)?(?:\s+(?:dias|tardes|noches))?|que\s+tal|que\s+onda|hey|hi|hello|good\s+(?:morning|afternoon|evening))\b/;
const CIERRA = /^\s*(?:ya\s+)?(?:(?:eso\s+)?(?:es|ser[ií]a)\s+todo|confirm(?:o|a|ar|amos|ado)?|listo|nada\s+m[aá]s|s[oó]lo\s+eso|es\s+lo\s+[uú]nico|(?:quiero\s+|voy\s+a\s+|vamos\s+a\s+)?pagar|c[oó]brame|that'?s\s+(?:all|it)|checkout|pay)\b/i;
const NO_QUIERE = /^\s*(?:no+|nop|nel|no,? gracias|as[ií]( nom[aá]s)?( est[aá] bien)?|nada( m[aá]s)?|no,? (?:es|eso es|ser[ií]a) todo|(?:es|eso es|ser[ií]a) todo|solo eso|no thanks?|that'?s all)\s*[.!]*\s*$/i;
const SI_SOLO = /^\s*(?:s[ií]+|claro|ok|okay|va|sale|bueno|por favor|s[ií],? por favor|yes|sure)\s*[.!]*\s*$/i;
const APERTURAS = [
  b => b + ', soy NOVA. Dime tu orden y yo la voy anotando en el carrito.',
  b => '¡' + b + '! Aquí NOVA, a tus órdenes. ¿Qué te preparo?',
  b => '¡Hola, ' + b.toLowerCase() + '! Soy NOVA. ¿Qué se te antoja hoy?',
  b => b + ', bienvenido a Tortas Tortuga. Soy NOVA, ¿con qué empezamos tu orden?',
  b => '¡Qué tal, ' + b.toLowerCase() + '! Soy NOVA. Cuando gustes, dime qué vas a llevar.',
  b => '¡' + b + '! Bienvenido. Soy NOVA y yo tomo tu orden. ¿Qué te sirvo?',
  b => 'Hola, ' + b.toLowerCase() + '. Aquí NOVA, de Tortas Tortuga. ¿Qué torta se te antoja?',
  b => '¡' + b + '! Qué gusto atenderte. Soy NOVA, dime tu orden con calma.',
];
let chat = [], pendientes = [], ultimos = [], pideNota = false, ofrecio = false, ofreciendo = false, saludado = false, ofrecida = null;
const sigue = () => cuenta().items.length ? ' ¿Algo más, o es todo?' : ' ¿Qué te preparo?';
const nombresDe = (CAT, c) => CAT.filter(p => p.c === c).map(p => p.n);
function dudaDeProducto(t, CAT){
  const lleva = QUE_LLEVA.test(t), cuanto = CUANTO.test(t);
  if (!lleva && !cuanto) return null;
  const ultima = lleva && [...cuenta().items].reverse().find(esTorta);
  const p = CAT.find(x => x.kw.test(t)) || (ultima && CAT.find(x => x.id === ultima.id)) || null;
  if (!p) return cuanto && !lleva && cuenta().items.length ? 'Hasta ahora son ' + money(total()) + '.' + sigue() : null;
  const partes = [];
  if (lleva) partes.push(LLEVA[p.id] ? 'La ' + p.n + ' lleva ' + LLEVA[p.id] + '.' : (p.vivo && p.vivo.descripcion ? p.n + ': ' + p.vivo.descripcion : p.n + ' viene así: ' + lista(p.v.map(v => corto(v.label))) + '.'));
  if (cuanto || !lleva) partes.push(p.v.length === 1 ? p.n + ' cuesta ' + money(p.v[0].precio) + '.' : p.n + ': ' + lista(p.v.map(v => corto(v.label) + ' ' + money(v.precio))) + '.');
  if (cuenta().items.some(i => i.id === p.id)) return partes.join(' ') + sigue();
  ofrecida = p; // con un «sí» se anota este producto
  return partes.join(' ') + ' ¿Te anoto una?';
}
function charla(texto, CAT){
  const t = norm(texto).replace(/[.,;]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t || t.split(' ').length > 14) return null;
  const info = INFO.find(([re]) => re.test(t));
  const esProductoPromo = info && info[1]() === NEGOCIO.promos && CAT.some(p => /\bpromo/.test(norm(p.n)) && p.kw.test(t));
  if (info && !esProductoPromo) return info[1]() + (/[?»]$/.test(info[1]()) ? '' : sigue());
  const duda = dudaDeProducto(t, CAT);
  if (duda) return duda;
  const sinCantidad = !/\b(?:un|una|unos|unas|dos|tres|cuatro|cinco|\d+)\b/.test(t);
  if (sinCantidad && (/\b(?:que|cuales?|cuantas)\s+(?:(?:tipos?|clases?|sabores)\s+de\s+)?tortas\b|\btortas\s+(?:tienen|tienes|venden|vendes|hay|manejan|ofrecen)\b|\bde\s+que\s+(?:son|tienen|hay)\s+(?:las\s+)?tortas\b/).test(t))
    return 'Tenemos ' + nombresDe(CAT, 'Tortas').length + ' tortas: ' + lista(nombresDe(CAT, 'Tortas')) + '. ¿Cuál se te antoja?';
  if (sinCantidad && (/\b(?:que|cuales?)\s+(?:(?:tipos?|clases?)\s+de\s+)?(?:bebidas|refrescos|micheladas)\b|\bque\s+(?:tienen|hay|venden)\s+(?:de|para)\s+(?:tomar|beber)\b|\b(?:bebidas|refrescos)\s+(?:tienen|hay|venden|manejan)\b/).test(t))
    return 'De tomar tenemos: ' + lista(nombresDe(CAT, 'Bebidas')) + '. ¿Cuál te anoto?';
  if (sinCantidad && (/\b(?:que|cuales?)\s+(?:(?:tipos?|clases?)\s+de\s+)?botanas\b|\bbotanas\s+(?:tienen|hay|venden|manejan)\b|\bque\s+(?:tienen|hay)\s+de\s+botanas?\b/).test(t))
    return 'De botanas tenemos: ' + lista(nombresDe(CAT, 'Botanas')) + '. ¿Cuál te anoto?';
  if (CAT.some(p => p.kw.test(t))) return null;
  const hola = ES_SALUDO.test(t) && !saludado ? '¡' + buenas() + '! ' : '';
  if (/\b(?:como\s+estas?|como\s+te\s+va|como\s+andas?|how\s+are\s+you)\b/.test(t)) return hola + 'Muy bien, gracias por preguntar.' + sigue();
  if (/\b(?:quien\s+eres|como\s+te\s+llamas|eres\s+(?:un\s+)?(?:robot|una?\s+persona|humano))\b/.test(t)) return 'Soy NOVA, la asistente de Tortas Tortuga. Yo voy anotando tu orden en el carrito.' + sigue();
  if (/\b(?:que\s+me\s+recomiendas?|que\s+recomiendas?|recomiendame|cual\s+es\s+la\s+mejor|que\s+esta\s+bueno|que\s+es\s+lo\s+mas\s+rico)\b/.test(t)){
    const o = CAT.find(p => p.id === 'original'), d = CAT.find(p => p.id === 'double-t');
    return (o ? 'Si es tu primera vez, prueba la ' + o.n + ', que es la más pedida y trae soda y chips.' : 'Te recomiendo cualquiera de nuestras tortas en combo.') + (d ? ' Si vienen varios, ' + d.n + ' trae 15 rebanadas y 2 sodas.' : '') + ' ¿Cuál te anoto?';
  }
  if (/\b(?:que\s+(?:tienen|tienes|venden|hay|ofrecen)|(?:ver|dime|cual\s+es)\s+(?:el\s+)?menu|el\s+menu|la\s+carta|menu)\b/.test(t)) return 'Tenemos tortas, bebidas preparadas y botanas; el menú completo está en esta pantalla. ¿Qué se te antoja?';
  if (/\b(?:como\s+(?:funciona|ordeno|pido|le\s+hago)|ayuda|ayudame|no\s+se\s+como|help)\b/.test(t)) return 'Dime lo que quieres, por ejemplo «dos originales triple y una michelada». Yo lo meto al carrito; cuando digas «es todo» te repito la orden y, con tu «sí», la mando a cocina.';
  if (/\b(?:(?:muchas\s+)?gracias|te\s+lo\s+agradezco|thank\s+you|thanks)\b/.test(t)) return 'Con mucho gusto.' + (cuenta().items.length ? ' ¿Algo más, o es todo?' : '');
  if (/\b(?:adios|hasta\s+luego|nos\s+vemos|bye|goodbye)\b/.test(t)) return 'Gracias por venir a Tortas Tortuga. ¡Que te vaya muy bien!';
  if (ES_SALUDO.test(t) && t.split(' ').length <= 5) return '¡' + buenas() + '! Bienvenido a Tortas Tortuga.' + sigue();
  return null;
}
const preguntaOpcion = () => { const x = pendientes[0]; return '¿Cuál ' + x.p.n + ' quieres: ' + lista(x.p.v.map(v => corto(v.label)), 'o') + '?'; };

// ───────── Mesero: cómo va la orden, a dónde se lleva, repaso y envío ─────────
// La ubicación solo se pide para entregas a domicilio. El cliente en su teléfono la comparte con el GPS (el
// navegador pide permiso); con un empleado tomando la orden se dicta la dirección, porque el GPS del aparato del
// empleado no es el del cliente. Para comer aquí o para llevar no se pide ni se guarda.
const leer = k => { try { return sessionStorage.getItem(k) || localStorage.getItem(k); } catch (e) { return null; } };
// Cualquier rastro de sesión de empleado en el aparato: ahí nunca se usa el GPS para ubicar al cliente.
const hayStaff = () => !!(window._cajeroActivo || leer('tt_emp_id') || leer('tt_cajero_nombre'));
const esCliente = () => !!window._clienteActivo && !window._cajeroActivo; // la misma regla que usa la página al enviar
const SERVICIO = {aqui:'Comer aquí', llevar:'Para llevar', domicilio:'Domicilio'};
const A_DOMICILIO = /\b(?:a\s+domicilio|entrega\s+a\s+domicilio|para\s+entrega|que\s+(?:me\s+)?l[ao]s?\s+(?:lleven|traigan|manden|envien)|me\s+l[ao]s?\s+(?:llevan|traen|mandan|envian)|delivery)\b/;
const A_LLEVAR = /\b(?:para\s+recoger|paso\s+por\s+(?:ella|el|ellas|ellos)|yo\s+l[ao]s?\s+recojo|pick\s?up|para\s+llevar|aqui\s+l[ao]s?\s+(?:espero|recojo))\b/;
const PARA_AQUI = /\b(?:(?:para\s+)?(?:comer|comerl[ao]s?|consumir)\s+(?:aqui|aca)|para\s+(?:aqui|aca)|aqui\s+(?:mismo|me\s+l[ao]s?\s+como)|me\s+l[ao]s?\s+como\s+aqui|en\s+(?:el\s+local|la\s+mesa|el\s+restaurante)|(?:for|eat(?:ing)?)\s+here|dine\s?in)\b/;
const limpio = t => norm(t).replace(/[,.;]+/g, ' ').replace(/\s+/g, ' ').trim();
function servicioDicho(tn){
  tn = tn.replace(/\b(?:por favor|porfa|gracias|please|mejor|pues|creo que)\b/g, ' ').replace(/\s+/g, ' ').trim();
  if (A_DOMICILIO.test(tn) || /^(?:(?:es\s+)?(?:a|al|en|para)\s+)?(?:domicilio|mi\s+casa|la\s+casa|casa|mi\s+trabajo|la\s+oficina)$/.test(tn)) return 'domicilio';
  if (A_LLEVAR.test(tn) || /^(?:(?:es\s+)?para\s+)?(?:llevar|recoger|to\s+go|take\s?out)$/.test(tn)) return 'llevar';
  if (PARA_AQUI.test(tn) || /^(?:(?:es\s+)?para\s+)?(?:aqui|aca|comer|here)(?:\s+mismo)?$/.test(tn)) return 'aqui';
  return '';
}
const ES_SI = /^(?:(?:si+|sip|simon|claro que si|claro|es correcto|esta correcto|correcto|esta bien|todo bien|todo correcto|asi es|asi esta bien|exacto|perfecto|okay|ok|va|sale|de acuerdo|adelante|confirmo|confirmado|mandala|enviala|yes|yep|yeah|correct|right)(?:\s+|$))+(?:(?:gracias|por favor)\s*)?$/;
const ES_NO = /^(?:no+|nop|nel|incorrecto|esta mal|falta algo|me falto algo|espera|wait)\b/;
const OTRA_DIR = /\b(?:otra\s+direccion|cambia(?:r|me|le)?\s+(?:la|de)\s+direccion|(?:la|mi)\s+direccion\s+(?:es|esta\s+mal|no\s+es)|no\s+es\s+(?:esa|mi|la)\s+direccion|esa\s+no\s+es\s+mi\s+direccion|no\s+estoy\s+ahi)\b/;
const SIN_NOMBRE = /^\s*(?:no|nop|nel|sin nombre|as[ií]( nom[aá]s)?( est[aá] bien)?|no gracias|ninguno|nadie|no importa|no name|none|skip)\s*[.!]*\s*$/i;
function nombreDicho(t){
  const n = t.replace(/[.,;:!¡?¿]+/g, ' ').replace(/^\s*(?:(?:est[aá]\s+)?a\s+nombre\s+de|pon(?:la|le|lo)?\s+a\s+nombre\s+de|mi\s+nombre\s+es|me\s+llamo|yo\s+soy|soy|es\s+para|para|my\s+name\s+is|it'?s\s+for|i\s+am|i'?m)\s+/i, '').replace(/[<>&"']/g, ' ').replace(/\s+/g, ' ').trim();
  return n.split(' ').slice(0, 4).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ').slice(0, 40);
}
const DIGITOS = {cero:0, uno:1, una:1, dos:2, tres:3, cuatro:4, cinco:5, seis:6, siete:7, ocho:8, nueve:9, zero:0, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9};
function telefonoDicho(t){
  const d = norm(t).replace(/\b(?:cero|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|zero|one|two|three|four|five|six|seven|eight|nine)\b/g, m => DIGITOS[m]).replace(/\D/g, '').slice(0, 11);
  if (d.length < 7) return '';
  return d.length === 11 && d[0] === '1' ? d.slice(1) : d;
}
const direccionDicha = t => t.trim().replace(/^(?:es\s+|a\s+|en\s+)?(?:mi\s+direcci[oó]n\s+es|la\s+direcci[oó]n\s+es|es\s+en|vivo\s+en|a\s+la|en\s+la|en\s+el|al?)\s+/i, '').replace(/[<>]/g, ' ').replace(/[.\s]+$/, '').slice(0, 120);
// Lo que NOVA lleva anotado del cierre de ESTA orden. Vive solo en la memoria de la página y se limpia al enviar.
const nuevoM = () => ({serv:'', ubic:null, dir:'', pide:'', ubicando:false, gpsFallo:false, otraDir:false, turno:0, sinNombre:false, sinTel:false, dirVez:0, telVez:0, enviando:false, total:0});
let M = nuevoM();
// Lo que la página ya sabe de la entrega: el empleado o el visitante lo eligió en la pantalla de inicio («Ordenar en
// Tortumóvil» o «Domicilio»). Para el cliente con sesión la página solo SUPONE domicilio, así que NOVA sí pregunta.
function elegidoEnPagina(){
  if (esCliente()) return '';
  const tp = leer('tt_tipo_pedido') || (window._entregaCarrito && window._entregaCarrito.tipoPedido) || '';
  return tp === 'domicilio' || tp === 'pickup' ? tp : '';
}
const preguntaServicio = () => elegidoEnPagina() === 'pickup' ? '¿Es para comer aquí o para llevar?' : '¿Es para comer aquí, para llevar o a domicilio?';
function ponerServicio(k){
  M.serv = k; if (M.pide === 'servicio') M.pide = '';
  if (k !== 'domicilio'){ M.ubic = null; M.dir = ''; M.ubicando = false; if (M.pide === 'dir' || M.pide === 'tel') M.pide = ''; }
}
// Una ubicación que la página ya tiene (la del paso de entrega o la que compartió al entrar). El GPS de hace más
// de media hora puede ya no ser donde está el cliente: ese se vuelve a tomar. Una dirección escrita no caduca.
function ubicacionGuardada(){
  let u = window._entregaCarrito && window._entregaCarrito.ubicacion && window._entregaCarrito.ubicacion.lat ? window._entregaCarrito.ubicacion : null;
  if (!u){ try { const j = JSON.parse(leer('tt_cliente_ubicacion') || 'null'); if (j && j.lat) u = j; } catch (e) {} }
  if (!u) return null;
  const t = Date.parse(u.compartidaEn || '');
  return u.tipo === 'direccion' || (t && Date.now() - t < 30 * 60000) ? u : null;
}
const nombreDeLaOrden = () => { const c = cuenta(); return c.nombre && !/^Cuenta \d+$/.test(c.nombre) ? c.nombre : esCliente() ? (window._clienteActivo.nombre || '') : ''; };
function ponerNombre(n){ try { if (window.guardarNombreCuenta) return window.guardarNombreCuenta(n); } catch (e) {} cuenta().nombre = n; pintarCarrito(); }
const telefonoDeLaOrden = () => cuenta().telefono || (esCliente() ? (window._clienteActivo.telefono || '') : '');
// A quien ordena con su sesión de cliente la página le exige un teléfono de 10 dígitos para enviar, sea cual sea
// el servicio. NOVA lo pide antes, para que la orden no se quede atorada en el último paso.
const telCompleto = () => String(telefonoDeLaOrden()).replace(/\D/g, '').length >= 10;
// El total como lo cobra la página (con impuesto y ajustes), para decirlo igual que saldrá en el ticket.
function totalFinal(){
  try { if (window.calcularTotales){ const c = cuenta(), aj = (window._ajustesDinero && window._ajustesDinero[c.id]) || {};
    return window.calcularTotales(c.items, {descuento:aj.descuento, descuentoTipo:aj.descuentoTipo, propina:aj.propina, propinaTipo:aj.propinaTipo}).total; } } catch (e) {}
  return total();
}
// La orden en renglones juntos: «2 Original triple, sin cebolla».
function resumen(){
  const g = new Map();
  for (const i of cuenta().items){ const k = [i.id, i.variante || '', (i.modificaciones || []).join(',')].join('|'), x = g.get(k) || {n:0, i}; x.n++; g.set(k, x); }
  const suelto = i => i.variante && (SUELTOS[i.id] || /^(?:bottle|sides?)\b/i.test(sinNumero(i.nombre)));
  return [...g.values()].map(({n, i}) => n + ' ' + (suelto(i) ? sinPrecio(i.variante) : i.variante && (i.variantesDisp || []).length !== 1 ? conOpcion(sinNumero(i.nombre), i.variante) : sinNumero(i.nombre)) + ((i.modificaciones || []).length ? ', ' + i.modificaciones.join(', ') : ''));
}
// El cierre. Cada llamada hace una sola pregunta; al contestarla se vuelve a llamar y sigue con lo que falte.
function cerrar(antes){
  antes = antes || '';
  const items = cuenta().items;
  M.pide = '';
  if (pendientes.length) return decirNova('Antes de cerrar me falta un dato. ' + preguntaOpcion() + ' Si ya no la quieres, di «ninguna».');
  if (!items.length) return decirNova('Todavía no llevas nada en el carrito. Dime qué te preparo.');
  if (!ofrecio && !items.some(i => PREPARADAS.includes(i.id) || String(i.categoria || '').toLowerCase() === 'botanas')){
    ofrecio = ofreciendo = true; return decirNova('Antes de cerrar, ¿te agrego una Miche Tortuga o una botana?');
  }
  ofreciendo = false;
  if (!nombreDeLaOrden() && !M.sinNombre){ M.pide = 'nombre'; return decirNova(antes + '¿A nombre de quién pongo la orden?'); }
  if (!M.serv && elegidoEnPagina() === 'domicilio') M.serv = 'domicilio';
  if (!M.serv){ M.pide = 'servicio'; return decirNova(antes + preguntaServicio()); }
  if (M.serv === 'domicilio'){
    if (!M.ubic && !M.dir && !M.otraDir){ const u = ubicacionGuardada(); if (u){ M.ubic = u; M.dir = u.direccion || ''; } }
    if (!M.ubic && !M.dir) return pedirDestino(antes);
  }
  if (esCliente() ? !telCompleto() : (M.serv === 'domicilio' && !telefonoDeLaOrden() && !M.sinTel)){ M.pide = 'tel'; return decirNova(antes + '¿Y un teléfono de contacto, por favor?'); }
  M.pide = 'confirma';
  const aNombre = nombreDeLaOrden() ? ' A nombre de ' + nombreDeLaOrden() + '.' : '';
  const donde = M.serv === 'domicilio' ? 'A domicilio' + (M.dir ? ', en ' + M.dir : ', a tu ubicación') + '.' : M.serv === 'aqui' ? 'Para comer aquí.' : 'Para llevar.';
  decirNova(antes + 'Te repito tu orden: ' + resumen().join('; ') + '. ' + donde + aNombre + ' Son ' + money(totalFinal()) + (totalFinal() !== total() ? ' con impuesto' : '') + '. ¿Es correcto? Con tu «sí» la mando a cocina.');
}
// A dónde se lleva (solo a domicilio).
const GPS_PRECISO = 150; // metros
function pedirDestino(antes){
  if (M.ubicando) return;
  if (hayStaff() || !navigator.geolocation || M.gpsFallo){ M.pide = 'dir'; return decirNova((antes || '') + '¿A qué dirección la llevamos?'); }
  M.ubicando = true; const turno = ++M.turno, m = M;
  const sigo_ = () => M === m && M.ubicando && M.turno === turno && M.serv === 'domicilio';
  const sinGps = frase => { M.ubicando = false; M.gpsFallo = true; M.pide = 'dir'; decirNova(frase + 'Dime la dirección con número y calle, por favor.'); };
  decirNova((antes || '') + 'Para llevártela voy a tomar tu ubicación. Si tu teléfono pide permiso, toca «Permitir».');
  // Si el permiso se queda sin contestar, el navegador no avisa nunca: a los 20 segundos se pide la dirección.
  setTimeout(() => { if (sigo_()) sinGps('No pude tomar tu ubicación. '); }, 20000);
  navigator.geolocation.getCurrentPosition(async pos => {
    if (!sigo_()) return;
    const lat = pos.coords.latitude, lng = pos.coords.longitude, precision = Math.round(pos.coords.accuracy || 0);
    if (precision > GPS_PRECISO) return sinGps('Tu ubicación no salió exacta. ');
    const calle = await calleDe(lat, lng);
    if (!sigo_()) return;
    M.ubicando = false; M.ubic = {lat, lng, precision, compartidaEn:new Date().toISOString(), ...(calle ? {direccion:calle} : {})}; M.dir = calle;
    cerrar(calle ? 'Listo, te ubiqué en ' + calle + '. ' : 'Listo, ya tengo tu ubicación. ');
  }, err => { if (sigo_()) sinGps(err && err.code === 1 ? 'No tengo permiso para ver tu ubicación. ' : 'No pude tomar tu ubicación. '); },
  {enableHighAccuracy:true, timeout:12000, maximumAge:60000});
}
// Una dirección dictada o escrita: se busca en el mapa (el mismo servicio que usa la app) para darle su punto al repartidor.
async function conDireccion(d){
  M.pide = ''; M.dir = d; const m = M;
  let punto = null;
  try {
    const q = /san antonio|\btx\b|texas|\b78\d{3}\b/i.test(d) ? d : d + ', San Antonio, TX';
    const c = new AbortController(), t = setTimeout(() => c.abort(), 5000);
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=' + encodeURIComponent(q), {signal:c.signal});
    clearTimeout(t);
    const j = await r.json(), lat = j[0] && parseFloat(j[0].lat), lng = j[0] && parseFloat(j[0].lon);
    if (lat > 28.6 && lat < 30.3 && lng > -99.4 && lng < -97.6) punto = {lat, lng};
  } catch (e) {}
  if (M !== m || M.serv !== 'domicilio') return;
  M.ubic = {...(punto || {}), direccion:d, tipo:'direccion', compartidaEn:new Date().toISOString()};
  cerrar('Anotado. ');
}
async function calleDe(lat, lng){
  try {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 5000);
    const r = await fetch('https://nominatim.openstreetmap.org/reverse?format=json&zoom=18&addressdetails=1&lat=' + lat + '&lon=' + lng, {signal:c.signal, headers:{'Accept-Language':'es'}});
    clearTimeout(t);
    const a = (await r.json()).address || {};
    return [((a.house_number ? a.house_number + ' ' : '') + (a.road || a.pedestrian || '')).trim(), a.neighbourhood || a.suburb || '', a.city || a.town || a.village || ''].filter(Boolean).join(', ').replace(/[<>]/g, ' ').slice(0, 120);
  } catch (e) { return ''; }
}
// «Quita la coca», «ya no quiero la michelada»: se quita del carrito. Lo que siga a «y agrega…» se toma como pedido.
const QUITA = /^(?:(?:no|mejor|ya)\s+)*(?:quita(?:me|le)?|quitar|elimina|borra|saca|cancela|ya\s+no\s+quiero|sin)\s+(.+)$/;
function quitarDicho(texto, CAT){
  const m = limpio(texto).match(QUITA); if (!m) return null;
  const corte = m[1].search(/\s(?:y\s+)?(?:pero\s+)?(?:agrega(?:me)?|pon(?:me|le)?|dame|quiero|mejor|cambia(?:la|lo)?\s+por|en\s+su\s+lugar)\b/);
  const quitar = corte < 0 ? m[1] : m[1].slice(0, corte), resto = corte < 0 ? '' : m[1].slice(corte).replace(/^\s*(?:y\s+)?(?:pero\s+)?/, '');
  const del = [...new Set(quitar.split(/\s+y\s+/).map(seg => CAT.find(p => p.kw.test(seg))).filter(Boolean))];
  if (!del.length) return null;
  const c = cuenta(), hechos = [], noHay = [];
  for (const p of del){
    const mios = c.items.filter(i => p.suelto ? i.variante === p.v[0].label : (i.id === p.id || norm(sinNumero(i.nombre)) === norm(p.n)));
    if (!mios.length){ noHay.push(p.n); continue; }
    const fuera = /\b(?:todas?|todos?|l[ao]s\s+(?:dos|tres|cuatro|cinco))\b/.test(quitar) ? mios : [mios[mios.length - 1]];
    for (const i of fuera) c.items.splice(c.items.indexOf(i), 1);
    hechos.push(fuera.length + ' ' + p.n);
  }
  pintarCarrito();
  return {dicho:(hechos.length ? 'Listo, quité ' + lista(hechos) + '. ' : '') + (noHay.length ? 'No llevas ' + lista(noHay) + ' en tu orden. ' : ''), resto};
}
// Con el «sí», NOVA manda la orden con el mismo envío de la página (mismas reglas, mismo ticket). Si hay varias
// cuentas con productos no la manda sola: abre el carrito para que la persona decida qué enviar.
async function enviar(){
  if (M.enviando) return;
  if (!cuenta().items.length || pendientes.length) return cerrar('');
  M.pide = ''; envolver();
  const CS = window._cuentasSys, conCosas = CS ? CS.cuentas.filter(c => c.items.length) : [];
  if (typeof window.enviarTodasLasCuentas !== 'function' || conCosas.length !== 1) return abrirCarrito();
  M.enviando = true; soltarMicrofono();
  const m = M;
  decirNova('Perfecto, la mando a cocina.');
  // Sin señal, el envío se queda esperando: a los 12 segundos NOVA lo dice, para que nadie crea que ya salió.
  const lento = setTimeout(() => { if (M === m && M.enviando) decirNova('Está tardando: parece que no hay buena señal. No cierres esta pantalla; en cuanto haya conexión sale tu orden y te aviso.'); }, 12000);
  try { await window.enviarTodasLasCuentas(); } catch (e) {}
  clearTimeout(lento);
  if (M !== m) return pintar(); // ya salió: el aviso de la página reinició el cierre
  M.enviando = false;
  // Si la orden sigue en el carrito, la página no la aceptó (le falta un dato o no hay conexión) y ya lo avisó.
  if (cuenta().items.length){ decirNova('La orden no salió todavía. Tu orden sigue completa en el carrito: revisa lo que pide la pantalla y toca «Enviar».'); try { if (window.abrirCarrito) window.abrirCarrito(); } catch (e) {} }
  pintar();
}
// El envío de la página, con lo que NOVA sabe de la entrega pegado justo en ese momento (y quitado después), para
// que una orden posterior hecha sin NOVA nunca herede el servicio ni la ubicación de la anterior.
function envolver(){
  const f = window.enviarTodasLasCuentas;
  if (typeof f !== 'function' || f._nova) return;
  const g = async function(){
    const c = cuenta(), mia = M.serv && c.items.some(i => i.porNova);
    M.total = c.items.length ? totalFinal() : 0; // lo que NOVA dirá al confirmar: el total tal como sale en este envío
    if (mia) c.novaEntrega = {servicio:SERVICIO[M.serv], ubicacion:M.serv === 'domicilio' ? M.ubic : null, direccion:M.serv === 'domicilio' ? M.dir : ''};
    try { return await f.apply(this, arguments); }
    finally { try { delete c.novaEntrega; if (window.guardarCarritoLocal && cuenta().items.length) window.guardarCarritoLocal(); } catch (e) {} }
  };
  g._nova = true; window.enviarTodasLasCuentas = g;
}
function abrirCarrito(){
  continua = false; clearTimeout(espera); if (escuchando) try { rec.stop(); } catch (e) {}
  decirNova('Listo. Son ' + money(totalFinal()) + '. Te abro el carrito para que revises tu orden y la envíes.');
  setTimeout(() => { mostrar(false); try { if (window.abrirCarrito) window.abrirCarrito(); else document.getElementById('cart-modal').classList.add('active'); } catch (e) {} }, 900);
}

// ───────── Seguimiento en vivo ─────────
// Al enviarse la orden, la página avisa (evento tt:pedido-enviado) y NOVA se queda escuchando ESE pedido en la base
// de datos, por su id. Cada vez que cocina o el repartidor cambian el estado, la pantalla avanza y NOVA lo dice.
const PASOS = {NUEVO:'Recibida', EN_COCINA:'En preparación', LISTO:'Lista', EN_CAMINO:'En camino', ENTREGADO:'Entregada'};
const claveDe = e => { const t = String(e || '').toLowerCase(); return t.includes('cancel') ? 'CANCELADO' : t.includes('entreg') ? 'ENTREGADO' : t.includes('camino') ? 'EN_CAMINO' : t.includes('listo') || t.includes('lista') ? 'LISTO' : (t.includes('prepar') || t.includes('cocina')) ? 'EN_COCINA' : 'NUEVO'; };
const terminado = k => k === 'ENTREGADO' || k === 'CANCELADO';
let sigo = null; // {id, ticket, serv, estado, pagada, repartidor, fallo, fin}
function fraseDe(o){
  const dom = o.serv === 'domicilio';
  return ({NUEVO:'Recibimos tu orden.', EN_COCINA:'Tu orden se está preparando.', LISTO:dom ? 'Tu orden está lista y espera a su repartidor.' : o.serv === 'aqui' ? 'Tu orden está lista.' : 'Tu orden está lista. Pasa por ella.',
    EN_CAMINO:'Tu orden va en camino' + (o.repartidor ? ' con ' + o.repartidor : '') + '.', ENTREGADO:'Orden entregada. ¡Buen provecho!', CANCELADO:'Esta orden se canceló.'})[o.estado];
}
function seguir(o){
  dejarDeSeguir();
  const yo = sigo = {...o, estado:'NUEVO', pagada:false, repartidor:'', fallo:false, fin:null};
  abierta = true;
  decirNova('Listo. Tu orden número ' + (parseInt(o.ticket, 10) || o.ticket) + ' ya está en cocina.' + (o.total ? ' Son ' + money(o.total) + ' y se paga al recibirla.' : '') + ' Aquí mismo te aviso cómo va.');
  Promise.all([import(new URL('firebase-config.js', AQUI).href), import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js')]).then(([c, F]) => {
    if (sigo !== yo) return;
    yo.fin = F.onSnapshot(F.doc(c.db, 'pedidos', o.id), snap => {
      if (sigo !== yo || !snap.exists()) return;
      const p = snap.data(), estado = claveDe(p.estado), pagada = p.estadoPago === 'Pagado', repartidor = String(p.repartidorNombre || '').replace(/[<>&"']/g, ' ').slice(0, 40) || yo.repartidor;
      const cambio = estado !== yo.estado; yo.fallo = false;
      if (!cambio && pagada === yo.pagada && repartidor === yo.repartidor) return;
      Object.assign(yo, {estado, pagada, repartidor});
      if (terminado(estado) && yo.fin){ yo.fin(); yo.fin = null; }
      if (cambio){ abierta = true; decirNova('Orden número ' + (parseInt(yo.ticket, 10) || yo.ticket) + '. ' + fraseDe(yo)); } else pintar();
    }, () => { if (sigo === yo){ yo.fallo = true; pintar(); } });
  }).catch(() => { if (sigo === yo){ yo.fallo = true; pintar(); } });
}
function dejarDeSeguir(){ if (sigo && sigo.fin) try { sigo.fin(); } catch (e) {} sigo = null; }
window.addEventListener('tt:pedido-enviado', e => {
  const d = (e && e.detail) || {}, serv = M.serv || (d.tipo === 'domicilio' ? 'domicilio' : d.tipoServicio === 'Comer aquí' ? 'aqui' : 'llevar'), tot = M.total;
  M = nuevoM(); ofrecio = ofreciendo = pideNota = false; pendientes = []; ultimos = []; ofrecida = null;
  if (d.id) seguir({id:String(d.id), ticket:String(d.ticket || '').replace(/^#+/, ''), serv, total:tot});
});
// Si algo falla por dentro, NOVA no se queda muda: se disculpa y sigue escuchando.
function procesar(texto){
  try { return procesar_(texto); }
  catch (e) { try { console.error('NOVA:', e); } catch (e2) {} decirNova('Disculpa, se me fue. ¿Me lo repites, por favor?'); }
}
const A_NOMBRE = /\b(?:(?:pon(?:la|le|lo)?|va|es|esta|que\s+sea)\s+)?a\s+nombre\s+de\s+(.+)$/i;
const ACEPTA = /^(?:si+|sip|simon|claro(?:\s+que\s+si)?|ok|okay|va|sale|bueno|por\s+favor|es[ae]|un[ao]?|dos|tres|cuatro|cinco|\d+|dame|quiero|anota(?:me|la)?|pon(?:me|la)?|yes|sure)\b/;
const RELLENO = /\b(?:si+|sip|simon|claro|que|ok|okay|va|sale|bueno|por|favor|porfa|gracias|es[ae]|un[ao]?|dos|tres|cuatro|cinco|seis|\d+|dame|quiero|anota(?:me|la)?|pon(?:me|la)?|me|la|lo|las|los|de|mas|yes|sure|please|one|two)\b/g;
function procesar_(texto){
  texto = String(texto || '').trim(); if (!texto) return;
  chat.push({q:'yo', t:texto}); silencios = 0;
  if (M.enviando) return pintar();
  envolver();
  const enCierre = M.pide === 'confirma', of = ofrecida; ofrecida = null;
  // Una orden nueva después de una ya entregada o cancelada: el aviso de la anterior se quita.
  if (sigo && terminado(sigo.estado)) dejarDeSeguir();
  const CAT = catalogo(); let tn = norm(texto);
  // ── El cierre: lo que NOVA preguntó y el cliente contesta ──
  // «Mejor para llevar»: si NOVA estaba con lo de la entrega a domicilio, el cambio se respeta.
  if (M.ubicando || M.pide === 'dir' || M.pide === 'tel'){
    const k = servicioDicho(limpio(texto));
    if (k && k !== 'domicilio'){ ponerServicio(k); return cerrar('Claro. '); }
  }
  if (M.ubicando){
    const d = direccionDicha(texto);
    if (/\d/.test(d) && d.split(/\s+/).length >= 2){ M.ubicando = false; decirNova('Un momento, busco esa dirección.'); return conDireccion(d); }
    return decirNova('Dame un momento, estoy tomando tu ubicación.');
  }
  if (M.pide === 'nombre'){
    M.pide = '';
    const n = SIN_NOMBRE.test(texto) ? '' : nombreDicho(texto);
    if (n) ponerNombre(n); else M.sinNombre = true;
    return cerrar(n ? 'Gracias, ' + n + '. ' : 'Va sin nombre. ');
  }
  if (M.pide === 'servicio'){
    const k = servicioDicho(limpio(texto));
    if (k){ ponerServicio(k); return cerrar(''); }
    const duda = charla(texto, CAT);
    if (duda) return decirNova(duda.replace(/ ¿Algo más, o es todo\?$/, '') + ' ' + preguntaServicio());
    if (!CAT.some(p => p.kw.test(tn)) && !notaDicha(texto).nota) return decirNova('Disculpa, no alcancé. ' + preguntaServicio());
    M.pide = '';
  }
  if (M.pide === 'dir'){
    const d = direccionDicha(texto);
    if (d.length < 5 && !M.dirVez){ M.dirVez = 1; return decirNova('No alcancé la dirección. Dímela con número y calle, por favor.'); }
    return conDireccion(d || texto.trim().slice(0, 120));
  }
  if (M.pide === 'tel'){
    const tel = telefonoDicho(texto);
    if (esCliente()){
      // Aquí el teléfono es obligatorio y de 10 dígitos: sin él la página no deja enviar.
      if (tel.length === 10){
        M.pide = ''; cuenta().telefono = tel;
        // Se recuerda en la sesión del cliente (igual que hace la página al enviar), para no pedirlo en cada orden.
        if (!window._clienteActivo.telefono){ window._clienteActivo.telefono = tel; try { sessionStorage.setItem('tt_cliente_telefono', tel); localStorage.setItem('tt_cliente_telefono', tel); } catch (e) {} }
        return cerrar('Gracias. ');
      }
      if (++M.telVez < 3) return decirNova((tel ? 'Me faltan números: son 10 dígitos. ' : 'Para mandar tu orden necesito un teléfono de 10 dígitos. ') + 'Dímelo número por número, por favor.');
      M.pide = ''; M.telVez = 0; soltarMicrofono();
      decirNova('No alcancé el número. Te abro el carrito para que lo escribas ahí y envíes tu orden.');
      return setTimeout(() => { try { if (window.abrirCarrito) window.abrirCarrito(); } catch (e) {} }, 900);
    }
    if (!tel && !/\b(?:no|sin)\b/i.test(texto) && !M.telVez){ M.telVez = 1; return decirNova('No alcancé el número. Dímelo otra vez, o di «sin teléfono».'); }
    M.pide = ''; if (tel) cuenta().telefono = tel; else M.sinTel = true;
    return cerrar(tel ? 'Gracias. ' : 'Va sin teléfono. ');
  }
  // NOVA repitió la orden y preguntó si es correcta: «sí» la manda a cocina; «no», o cualquier cambio, regresa a la orden.
  if (M.pide === 'confirma'){
    const t2 = limpio(texto);
    if (ES_SI.test(t2) || (CIERRA.test(texto) && t2.split(' ').length <= 4)) return enviar();
    M.pide = '';
    const sinNo = t2.replace(/^(?:no+|nop|nel)\b\s*/, '');
    if (ES_NO.test(t2) && (!sinNo || sinNo === t2 || /^(?:es correcto|esta bien|esta correcto|gracias|asi no)$/.test(sinNo))) return decirNova('Claro. Dime qué te cambio, o corrígelo en el carrito.');
    if (sinNo !== t2 && (/^\s*no+\s*[,.;:!]/i.test(texto) || /^(?:quita|agrega|pon|falta|cambia|mejor|tambien|dame|quiero|sin|con|a domicilio|para)\b/.test(sinNo))){ texto = texto.replace(/^\s*(?:no+|nop|nel)\b[\s,.;:!]*/i, ''); tn = norm(texto); }
  }
  // «A nombre de María», dicho en cualquier momento: cambia de quién es la orden (también al repasarla).
  { const mn = !pendientes.length && texto.match(A_NOMBRE), n = mn ? nombreDicho(mn[1]) : '';
    if (n){ ponerNombre(n); M.sinNombre = false; return enCierre ? cerrar('Listo, a nombre de ' + n + '. ') : decirNova('Listo, a nombre de ' + n + '.' + sigue()); } }
  // «Es a otra dirección», «la dirección es…»: cambia a dónde se lleva (y ya no se usa la ubicación del aparato).
  if (M.serv === 'domicilio' && OTRA_DIR.test(limpio(texto))){
    M.ubic = null; M.dir = ''; M.gpsFallo = M.otraDir = true; M.ubicando = false;
    const d = direccionDicha(texto.replace(/^.*?direcci[oó]n\s*(?:es\s+|:\s*)?/i, ''));
    if (/\d/.test(d) && d.split(/\s+/).length >= 2){ decirNova('Un momento, busco esa dirección.'); return conDireccion(d); }
    M.pide = 'dir'; return decirNova('Claro. ¿A qué dirección la llevamos?');
  }
  // «Para llevar», «a domicilio» o «para comer aquí», dicho a media orden: se anota desde ya.
  { const dom = A_DOMICILIO.test(tn), llev = !dom && A_LLEVAR.test(tn), aqui = !dom && !llev && PARA_AQUI.test(tn);
    if (dom || llev || aqui){
      ponerServicio(dom ? 'domicilio' : llev ? 'llevar' : 'aqui');
      const resto = tn.replace(new RegExp(A_DOMICILIO.source, 'g'), ' ').replace(new RegExp(A_LLEVAR.source, 'g'), ' ').replace(new RegExp(PARA_AQUI.source, 'g'), ' ').replace(/\b(?:la|lo|las|los|es|seria|quiero|por favor|va|que sea|mejor|y)\b/g, ' ').replace(/[\s,.]+/g, ' ').trim();
      if (!resto || !CAT.some(p => p.kw.test(resto))) return decirNova((dom ? 'Claro, a domicilio. Al cerrar veo a dónde te la llevamos.' : llev ? 'Claro, para llevar.' : 'Claro, para comer aquí.') + sigue());
    } }
  // 1) NOVA preguntó la opción de un producto («¿triple, doble o sencilla?»).
  if (pendientes.length){
    const x = pendientes[0], vi = opcion(x.p, tn);
    if (/^(?:ninguna?|quita(?:la|lo)?|olvida(?:la|lo)?|ya no|cancela(?:la|lo)?|mejor no)\b/.test(tn)){ pendientes.shift(); return decirNova('Va, quité ' + x.p.n + '.' + (pendientes.length ? ' ' + preguntaOpcion() : sigue())); }
    if (vi != null && !CAT.some(p => p !== x.p && p.kw.test(tn.replace(x.p.v[vi].re, ' ')))){
      pendientes.shift(); ultimos = agregar(x.p, vi, x.qty); if (x.nota) ponerNota(ultimos, x.nota);
      return decirNova('Agregué ' + x.qty + ' ' + conOpcion(x.p.n, x.p.v[vi].label) + '. ' + despues(x.nota));
    }
  }
  // 2) NOVA ofreció una bebida o botana antes de cerrar.
  if (ofreciendo){
    ofreciendo = false;
    if (NO_QUIERE.test(texto)) return cerrar('');
    if (SI_SOLO.test(texto)) return decirNova('Claro. ¿Cuál te agrego? ' + lista(CAT.filter(p => PREPARADAS.includes(p.id) || p.c === 'Botanas').map(p => p.n).slice(0, 6), 'o') + '.');
  }
  // 2b) NOVA explicó un producto y preguntó «¿Te anoto una?»: «sí», «dos», «sí, triple sin cebolla»…
  if (of && !pendientes.length){
    const n0 = notaDicha(texto), t0 = limpio(n0.nota ? n0.resto : texto);
    if (!CAT.some(p => p.kw.test(t0))){
      if (NO_QUIERE.test(texto) || /^(?:no+|nop|nel)\b/.test(t0)) return decirNova('Claro.' + sigue());
      // Solo cuenta como «sí» si la frase no trae otra cosa («quiero una hamburguesa» no es un sí).
      const vi = of.v.length > 1 ? opcion(of, t0) : 0;
      let sobra = t0.replace(RELLENO, ' '); if (of.v.length > 1 && vi != null && of.v[vi].re) sobra = sobra.replace(of.v[vi].re, ' ');
      if (t0 && !/[a-z0-9]{3,}/.test(sobra) && (ACEPTA.test(t0) || (of.v.length > 1 && vi != null))){
        let qty = 1; for (const w of t0.split(' ')){ if (w !== 'a' && NUMS[w]){ qty = NUMS[w]; break; } if (/^\d+$/.test(w)){ qty = Math.min(+w, 20) || 1; break; } }
        pideNota = false;
        return anotar([{p:of, qty, vi}], n0.nota, '');
      }
    }
  }
  // 3) Notas para cocina.
  const nd = notaDicha(texto), esperaba = pideNota; let notaPend = '';
  pideNota = false;
  if (esperaba && !nd.nota && COMO_VIENE.test(tn)) return decirNova('Anotado: con todo.' + sigue());
  if (nd.nota){
    const traeProducto = CAT.some(p => p.kw.test(nd.resto)), cierra = CIERRA.test(nd.resto);
    if (!traeProducto){
      // La nota va a las tortas recién agregadas; si no hay, a la última torta del carrito.
      const destino = ultimos.filter(i => esTorta(i) && cuenta().items.includes(i)); const torta = destino.length ? destino : [[...cuenta().items].reverse().find(esTorta)].filter(Boolean);
      if (!torta.length) return decirNova('Con gusto. Primero dime qué torta quieres y le pongo esa nota.');
      ponerNota(torta, nd.nota);
      if (cierra) return cerrar();
      return decirNova('Anotado: ' + nd.nota + '.' + sigue());
    }
    notaPend = nd.nota; texto = nd.resto;
  }
  // 4) Saludos, dudas del menú y del negocio.
  const platica = charla(texto, CAT);
  if (platica){ saludado = true; if (esperaba) pideNota = true; return decirNova(esperaba ? platica.replace(/ ¿Algo más, o es todo\?$/, ' ¿La quieres con todo, o le quitamos algo?') : platica); }
  // 5) «Es todo».
  if (CIERRA.test(texto) && texto.split(/\s+/).length <= 6) return cerrar();
  // 5b) «Quita la coca».
  let quitado = '';
  { const q = pendientes.length ? null : quitarDicho(texto, CAT);
    if (q && !q.resto) return decirNova(q.dicho + (cuenta().items.length ? 'Van ' + money(total()) + '. ¿Algo más, o es todo?' : 'Tu carrito quedó vacío. ¿Qué te preparo?'));
    if (q){ quitado = q.dicho; texto = q.resto; } }
  // 6) El pedido.
  const todo = interpretar(texto, CAT), pedido = todo.filter(x => x.p), faltan = todo.filter(x => x.falta).map(x => '«' + x.falta + '»');
  const noHay = faltan.length ? 'No encontré ' + lista(faltan) + ' en el menú. ' : '';
  if (!pedido.length && faltan.length) return decirNova(noHay + (pendientes.length ? preguntaOpcion() : '¿Me lo dices de otra forma?'));
  if (!pedido.length) return decirNova(pendientes.length ? 'No alcancé a entender. ' + preguntaOpcion() : 'Disculpa, no alcancé a entender eso. Dime el nombre de la torta o la bebida, por ejemplo: una original triple.');
  const hola = ES_SALUDO.test(norm(texto)) && !saludado ? '¡' + buenas() + '! ' : ''; saludado = true;
  anotar(pedido, notaPend, hola + quitado, noHay);
}
// Mete al carrito lo pedido (o lo deja pendiente si falta decir la opción) y contesta.
function anotar(pedido, notaPend, antes, noHay){
  const hechos = []; ultimos = [];
  for (const x of pedido){
    if (x.vi == null){ pendientes.push({p:x.p, qty:x.qty, nota:notaPend}); continue; }
    const nuevos = agregar(x.p, x.vi, x.qty); ultimos.push(...nuevos);
    if (notaPend && esTorta(nuevos[0])) ponerNota(nuevos, notaPend);
    hechos.push(x.qty + ' ' + (x.p.v.length > 1 ? conOpcion(x.p.n, x.p.v[x.vi].label) : x.p.n));
  }
  const conNota = notaPend && ultimos.some(esTorta) && notaPend !== 'con todo' ? ' con la nota «' + notaPend + '»' : '';
  decirNova((antes || '') + (hechos.length ? 'Agregué ' + lista(hechos) + conNota + '. ' : 'Anotado. ') + (noHay || '') + despues(notaPend));
}
// Lo que NOVA pregunta después de anotar: la opción que falta, cómo quiere la torta, o si es todo.
function despues(notaYa){
  if (pendientes.length) return preguntaOpcion();
  const van = 'Van ' + money(total()) + '.';
  if (!notaYa && ultimos.some(i => esTorta(i) && !(i.modificaciones || []).length)){ pideNota = true; return van + ' ¿Cómo la quieres, con todo o le quitamos algo?'; }
  return van + ' ¿Algo más, o es todo?';
}

// ───────── Voz ─────────
let voz = true, continua = false, escuchando = false, rec = null, silencios = 0, oyo = false, espera = null, hablaHasta = 0, aviso = '';
let turnoVoz = 0, vigia = null, diciendo = [], saludoDicho = false;
// Una frase larga dicha de un jalón se corta sola en Chrome a los ~15 segundos y el navegador nunca avisa que
// terminó; por eso NOVA la dice en frases cortas, una tras otra.
function trozos(t){
  const out = []; let a = '';
  for (const f of t.match(/[^.?!;]+[.?!;]*\s*/g) || [t]){ if (a && (a + f).length > 150){ out.push(a.trim()); a = ''; } a += f; }
  if (a.trim()) out.push(a.trim());
  return out.length ? out : [t];
}
// NOVA habla y, al terminar, vuelve a escuchar. Volver a escuchar NO depende solo de que el navegador avise que la
// voz terminó (a veces no avisa y la plática se quedaba cortada): un vigía revisa cada cuarto de segundo.
function hablar(t){
  clearInterval(vigia);
  const turno = ++turnoVoz;
  if (!voz || !window.speechSynthesis){ hablaHasta = 0; return seguirEscuchando(600); }
  let fin = false;
  const acabar = () => { if (fin || turno !== turnoVoz) return; fin = true; clearInterval(vigia); hablaHasta = 0; diciendo = []; seguirEscuchando(); };
  try {
    speechSynthesis.cancel();
    const v = mejorVoz(), partes = trozos(paraVoz(t)), t0 = Date.now();
    let arranco = false, vista = false, callada = 0;
    // Se guardan en una variable de fuera: si el navegador las recoge antes de tiempo, no avisa que terminaron.
    diciendo = partes.map((p, i) => {
      const u = new SpeechSynthesisUtterance(p);
      u.lang = 'es-US'; u.rate = 1.2; u.pitch = 1.08; if (v) u.voice = v;
      u.onstart = () => { arranco = true; };
      if (i === partes.length - 1) u.onend = acabar;
      u.onerror = e => { if (i === partes.length - 1 || /interrupt|cancel/i.test((e && e.error) || '')) acabar(); };
      return u;
    });
    const calculo = 1500 + t.length * 85; // lo que tarda en decirlo, más o menos
    hablaHasta = t0 + 4000 + t.length * 95;
    for (const u of diciendo) speechSynthesis.speak(u);
    vigia = setInterval(() => {
      if (turno !== turnoVoz || fin) return clearInterval(vigia);
      const s = speechSynthesis.speaking || speechSynthesis.pending, van = Date.now() - t0;
      if (s){ vista = true; callada = 0; } else callada++;
      // Ya terminó (dos revisiones seguidas en silencio), nunca arrancó, o se pasó del tiempo que debía tardar.
      if ((vista && callada >= 2) || (!vista && !arranco && van > 4000) || (!vista && van > calculo) || Date.now() > hablaHasta) acabar();
    }, 250);
  } catch (e) { acabar(); }
}
// Suelta el micrófono (deja de escuchar en continuo) sin callar a NOVA.
function soltarMicrofono(){ continua = false; clearTimeout(espera); if (escuchando) try { rec.stop(); } catch (e) {} }
function decirNova(t){ chat.push({q:'nova', t}); pintar(); hablar(t); }
const vigiaViva = () => hablaHasta > Date.now();
function seguirEscuchando(ms){
  clearTimeout(espera);
  if (!continua || escuchando || !abierta || M.ubicando || M.enviando) return;
  espera = setTimeout(() => {
    if (!continua || escuchando || !abierta || M.ubicando || M.enviando) return;
    if (window.speechSynthesis && speechSynthesis.speaking){ if (Date.now() < hablaHasta) return seguirEscuchando(500); speechSynthesis.cancel(); }
    escuchar();
  }, ms || 250);
}
function microfono(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR){ aviso = 'La voz no está disponible en este navegador. Escribe tu orden.'; return pintar(); }
  if (escuchando || continua){ continua = false; clearTimeout(espera); if (window.speechSynthesis) speechSynthesis.cancel(); if (escuchando) try { rec.stop(); } catch (e) {} aviso = ''; return pintar(); }
  continua = true; silencios = 0; if (window.speechSynthesis) speechSynthesis.cancel();
  // La primera vez, NOVA saluda en voz y luego escucha.
  if (!saludoDicho && voz && window.speechSynthesis && chat.length === 1 && chat[0].q === 'nova'){ saludoDicho = true; pintar(); return hablar(chat[0].t); }
  saludoDicho = true;
  escuchar();
}
function escuchar(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR || escuchando) return;
  rec = new SR(); rec.lang = 'es-US'; rec.interimResults = false; oyo = false;
  rec.onstart = () => { escuchando = true; aviso = 'Te escucho… (toca el micrófono para terminar)'; pintar(); };
  rec.onresult = e => { oyo = true; aviso = ''; procesar(e.results[0][0].transcript); };
  rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'audio-capture' || e.error === 'service-not-allowed'){ continua = false; aviso = 'No hay acceso al micrófono aquí. Escribe tu orden.'; } };
  rec.onend = () => {
    escuchando = false; if (aviso.startsWith('Te escucho')) aviso = '';
    // Silencio: al tercero NOVA pregunta si sigues ahí; al quinto suelta el micrófono. El carrito NO se toca.
    if (continua && oyo && !(window.speechSynthesis && (speechSynthesis.speaking || speechSynthesis.pending)) && !vigiaViva()) seguirEscuchando(400);
    if (continua && !oyo){
      silencios++;
      if (silencios === 3) decirNova(cuenta().items.length ? '¿Deseas continuar con tu orden?' : '¿Sigues ahí? Dime qué te preparo.');
      else if (silencios >= 5){ continua = false; aviso = 'Dejé de escuchar. Tu orden sigue en el carrito. Toca el micrófono para seguir.'; }
      else seguirEscuchando(300);
    }
    pintar();
  };
  try { rec.start(); } catch (e) { continua = false; aviso = 'No se pudo iniciar el micrófono. Escribe tu orden.'; pintar(); }
}

// ───────── Pantalla ─────────
let abierta = false, raiz = null, entrada = null;
// El botón de entrada va primero en la barra de categorías: ahí se ve al abrir la página, baja pegado con ella
// y no tapa los botones de los productos (antes flotaba sobre «+» y «−» en teléfonos comunes). Sin esa barra, flota.
function ponerEntrada(){
  if (!entrada) entrada = el('button', {type:'button', class:'nvo-sello', 'aria-label':'Ordenar con NOVA, hablando o escribiendo', 'aria-expanded':'false', onclick:() => mostrar(!abierta)}, el('span', {class:'nvo-mic', 'aria-hidden':'true'}, '🎙'), 'NOVA');
  if (!entrada.isConnected){
    const barra = document.getElementById('menu-tabs-bar');
    entrada.classList.toggle('nvo-flota', !barra);
    if (barra) barra.prepend(entrada); else document.body.append(entrada);
  }
  entrada.setAttribute('aria-expanded', String(abierta));
}
const el = (tag, attrs, ...hijos) => { const e = document.createElement(tag); for (const k in attrs || {}){ const v = attrs[k]; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); } for (const h of hijos.flat()) if (h != null && h !== false) e.append(h.nodeType ? h : document.createTextNode(h)); return e; };
// El panel se acomoda entre la barra de perfil (arriba) y la barra del personal (abajo): en un teléfono, con el alto
// fijo de antes, su título y su botón de cerrar quedaban escondidos detrás de la barra de perfil.
function medirHueco(){
  if (!raiz) return;
  const pb = document.getElementById('perfil-barra'), nav = document.getElementById('tt-navbar');
  const arriba = pb ? Math.max(0, Math.round(pb.getBoundingClientRect().bottom)) : 0;
  const abajo = nav && nav.offsetHeight ? Math.max(0, Math.round(window.innerHeight - nav.getBoundingClientRect().top)) : 0;
  raiz.style.setProperty('--nvo-abajo', (abajo + 12) + 'px');
  raiz.style.setProperty('--nvo-alto', Math.max(140, window.innerHeight - abajo - 12 - arriba - 8) + 'px');
}
function mostrar(si){
  abierta = si;
  if (si) medirHueco();
  if (!si){ continua = false; M.ubicando = false; clearTimeout(espera); if (escuchando) try { rec.stop(); } catch (e) {} if (window.speechSynthesis) speechSynthesis.cancel(); }
  else if (!chat.length) chat.push({q:'nova', t:APERTURAS[Math.floor(Math.random() * APERTURAS.length)](buenas())});
  pintar();
  if (si) setTimeout(() => { const c = raiz.querySelector('.nvo-chat'); if (c) c.scrollTop = c.scrollHeight; }, 0);
}
const ETIQUETA = {aqui:'Comer aquí', llevar:'Para llevar', domicilio:'A domicilio'};
// El avance del pedido: los pasos en orden, con el de ahora resaltado. A domicilio hay uno más («En camino»).
function vivoEl(){
  const o = sigo, dom = o.serv === 'domicilio', orden = dom ? ['NUEVO','EN_COCINA','LISTO','EN_CAMINO','ENTREGADO'] : ['NUEVO','EN_COCINA','LISTO','ENTREGADO'];
  let k = orden.indexOf(o.estado); if (k < 0) k = o.estado === 'EN_CAMINO' ? 2 : 0;
  const fin = o.estado === 'ENTREGADO';
  return el('div', {class:'nvo-vivo', role:'status', 'aria-live':'polite'},
    el('div', {class:'nvo-vivo-t'}, el('b', {}, 'Orden #' + o.ticket), el('span', {}, o.estado === 'CANCELADO' ? '' : o.pagada ? 'Pagada' : 'Por pagar')),
    el('div', {class:'nvo-vivo-f'}, fraseDe(o)),
    o.estado !== 'CANCELADO' && el('ol', {class:'nvo-ruta'}, orden.map((p, i) => el('li', {class:fin || i < k ? 'hecho' : i === k ? 'ahora' : ''}, dom && p === 'LISTO' ? 'Lista para salir' : PASOS[p]))),
    !terminado(o.estado) && el('div', {class:'nvo-vivo-n'}, o.fallo ? 'No pude conectarme para avisarte en vivo. Tu orden sí quedó registrada.' : 'No tienes que hacer nada: esta pantalla avanza sola.'));
}
// El mismo avance, dentro del aviso «Tu pedido fue registrado» que la página muestra al enviar.
function pintarEnAviso(){
  const btn = document.getElementById('btn-cerrar-confirmacion'), fila = btn && btn.parentElement, caja = fila && fila.parentElement;
  let hueco = document.getElementById('nvo-vivo-aviso');
  if (!caja || !sigo){ if (hueco) hueco.remove(); return; }
  if (!hueco || hueco.parentElement !== caja){ if (hueco) hueco.remove(); hueco = el('div', {id:'nvo-vivo-aviso'}); caja.insertBefore(hueco, fila); }
  hueco.replaceChildren(vivoEl());
}
function pintar(){
  if (!raiz) return;
  const viva = escuchando || continua;
  // Con NOVA abierta, la ayuda flotante de la página («¿Cómo pedir?») se quita de encima para no tapar sus botones.
  document.body.classList.toggle('nvo-abierta', abierta);
  pintarEnAviso();
  ponerEntrada();
  if (!abierta) return raiz.replaceChildren();
  raiz.replaceChildren(
    el('section', {class:'nvo-panel', role:'dialog', 'aria-label':'NOVA toma tu orden'},
      el('div', {class:'nvo-cab'}, el('b', {}, 'NOVA ', el('small', {}, 'toma tu orden')), el('button', {type:'button', class:'nvo-x', 'aria-label':'Cerrar NOVA', onclick:() => mostrar(false)}, '✕')),
      sigo && vivoEl(),
      el('div', {class:'nvo-chat', 'aria-live':'polite'}, chat.slice(-30).map(m => el('div', {class:'nvo-b ' + (m.q === 'yo' ? 'yo' : 'nova')}, m.t))),
      aviso && el('p', {class:'nvo-aviso', role:'status'}, aviso),
      M.pide === 'servicio' && el('div', {class:'nvo-preg', role:'group', 'aria-label':'Cómo va a ser tu orden'},
        (elegidoEnPagina() === 'pickup' ? ['aqui', 'llevar'] : ['aqui', 'llevar', 'domicilio']).map(k => el('button', {type:'button', class:'nvo-op', onclick:() => { chat.push({q:'yo', t:ETIQUETA[k]}); ponerServicio(k); cerrar(''); }}, ETIQUETA[k]))),
      M.ubicando && el('div', {class:'nvo-preg', role:'status'}, el('span', {class:'nvo-nota'}, 'Tomando tu ubicación… Solo se usa para llevarte esta orden.'),
        el('button', {type:'button', class:'nvo-op', onclick:() => { M.ubicando = false; M.gpsFallo = true; M.pide = 'dir'; decirNova('¿A qué dirección la llevamos?'); }}, 'Mejor digo la dirección')),
      M.pide === 'confirma' && el('div', {class:'nvo-preg', role:'group', 'aria-label':'Confirma tu orden'},
        el('button', {type:'button', class:'nvo-op nvo-si', onclick:() => { chat.push({q:'yo', t:'Sí, es correcto'}); enviar(); }}, 'Sí, mandar a cocina'),
        el('button', {type:'button', class:'nvo-op', onclick:() => { M.pide = ''; decirNova('Claro. Dime qué te cambio, o corrígelo en el carrito.'); }}, 'Cambiar algo')),
      el('form', {class:'nvo-fila', onsubmit:e => { e.preventDefault(); const i = e.target.querySelector('input'); const t = i.value; i.value = ''; procesar(t); }},
        el('button', {type:'button', class:'nvo-hablar' + (viva ? ' viva' : ''), 'aria-label':viva ? 'Dejar de escuchar' : 'Hablar con NOVA', onclick:microfono}, viva ? '⏸' : '🎙'),
        el('input', {type:'text', placeholder:'O escribe tu orden', 'aria-label':'Escribe tu orden', autocomplete:'off'}),
        el('button', {type:'submit', class:'nvo-enviar'}, 'Enviar')),
      el('div', {class:'nvo-pie'},
        el('button', {type:'button', class:'nvo-chip', 'aria-pressed':String(voz), onclick:() => { voz = !voz; if (!voz && window.speechSynthesis) speechSynthesis.cancel(); pintar(); }}, voz ? 'Voz: sí' : 'Voz: no'),
        el('button', {type:'button', class:'nvo-chip', onclick:() => { try { if (window.abrirCarrito) window.abrirCarrito(); } catch (e) {} }}, 'Ver carrito · ' + money(total())))));
  const c = raiz.querySelector('.nvo-chat'); if (c) c.scrollTop = c.scrollHeight;
}
const ESTILO = `
#nova-ordenar{font-family:inherit}
#nova-ordenar *{box-sizing:border-box}
#nova-ordenar button,#nova-ordenar input{font-family:inherit;margin:0;min-height:0;width:auto;text-transform:none;letter-spacing:normal}
#nova-ordenar p{margin:0}
button.nvo-sello{flex-shrink:0;display:inline-flex;align-items:center;gap:.35rem;width:auto;min-height:0;margin:0;padding:.5rem 1rem;border:1.5px solid #FF5A00;border-radius:20px;background:linear-gradient(135deg,#FF5A00,#FF8C00);color:#fff;font-family:inherit;font-size:.82rem;font-weight:800;line-height:normal;letter-spacing:normal;text-transform:none;white-space:nowrap;cursor:pointer}
button.nvo-sello[aria-expanded="true"]{background:#2A2A2A;border-color:rgba(255,90,0,.6);color:#FF7A33}
button.nvo-sello:focus-visible{outline:2px solid #fff;outline-offset:2px}
button.nvo-sello.nvo-flota{position:fixed;right:14px;bottom:88px;z-index:160;padding:.7rem 1rem;border-radius:999px;font-size:.95rem;box-shadow:0 8px 24px rgba(0,0,0,.45)}
#nova-ordenar .nvo-panel{position:fixed;right:10px;bottom:var(--nvo-abajo,84px);z-index:160;width:min(370px,calc(100vw - 20px));max-height:min(var(--nvo-alto,72vh),560px);display:flex;flex-direction:column;background:#1C1C1C;border:1px solid rgba(255,90,0,.45);border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.6);color:#fff;overflow:hidden}
#nova-ordenar .nvo-cab{display:flex;flex-shrink:0;align-items:center;justify-content:space-between;padding:.65rem .9rem;background:#141414;border-bottom:1px solid rgba(255,255,255,.08)}
#nova-ordenar .nvo-cab b{color:#FF7A33;font-size:1rem}#nova-ordenar .nvo-cab small{color:#aaa;font-weight:600}
#nova-ordenar .nvo-x{background:none;border:none;color:#bbb;font-size:1.1rem;cursor:pointer;padding:.25rem .5rem}
#nova-ordenar .nvo-chat{flex:1;min-height:120px;overflow-y:auto;overscroll-behavior:contain;padding:.75rem;display:flex;flex-direction:column;gap:.45rem}
#nova-ordenar .nvo-b{max-width:88%;padding:.55rem .75rem;border-radius:14px;font-size:.92rem;line-height:1.4;white-space:pre-wrap}
#nova-ordenar .nvo-b.nova{align-self:flex-start;background:#2A2A2A}
#nova-ordenar .nvo-b.yo{align-self:flex-end;background:rgba(255,90,0,.22);border:1px solid rgba(255,90,0,.5)}
#nova-ordenar .nvo-aviso{padding:.35rem .9rem;color:#FBB724;font-size:.8rem}
#nova-ordenar .nvo-fila{display:flex;gap:.45rem;padding:.6rem .75rem;border-top:1px solid rgba(255,255,255,.08)}
#nova-ordenar .nvo-fila input{flex:1;min-width:0;background:#111;border:1px solid rgba(255,255,255,.15);border-radius:10px;color:#fff;padding:.6rem .7rem;font:inherit;font-size:.92rem}
#nova-ordenar .nvo-hablar{width:46px;height:46px;flex-shrink:0;border-radius:50%;border:none;background:#FF5A00;color:#fff;font-size:1.2rem;cursor:pointer}
#nova-ordenar .nvo-hablar.viva{background:#e53935;animation:nvo-pulso 1.2s infinite}
#nova-ordenar .nvo-enviar{border:none;border-radius:10px;background:#2A2A2A;color:#fff;font-weight:700;padding:0 .9rem;cursor:pointer}
#nova-ordenar .nvo-pie{display:flex;gap:.45rem;padding:0 .75rem .7rem;flex-wrap:wrap}
#nova-ordenar .nvo-chip{background:none;border:1px solid rgba(255,255,255,.18);border-radius:999px;color:#ddd;font-size:.8rem;padding:.35rem .75rem;cursor:pointer}
body.nvo-abierta #guia-cliente{display:none!important}
#nova-ordenar .nvo-preg{display:flex;flex-wrap:wrap;gap:.4rem;padding:.5rem .75rem 0;align-items:center}
#nova-ordenar .nvo-op{flex:1 1 auto;background:#2A2A2A;border:1px solid rgba(255,255,255,.18);border-radius:10px;color:#fff;font-weight:700;font-size:.86rem;padding:.6rem .6rem;cursor:pointer}
#nova-ordenar .nvo-op.nvo-si{background:#FF5A00;border-color:#FF5A00}
#nova-ordenar .nvo-nota{flex:1 1 100%;color:#FBB724;font-size:.8rem}
.nvo-vivo{flex-shrink:0;box-sizing:border-box;background:#141414;border:1px solid rgba(255,90,0,.35);border-radius:12px;padding:.7rem .8rem;margin:.6rem .75rem 0;color:#fff;text-align:left;font-size:.88rem;line-height:1.35}
#nvo-vivo-aviso .nvo-vivo{margin:0 0 1rem}
.nvo-vivo-t{display:flex;justify-content:space-between;align-items:baseline;gap:.5rem}
.nvo-vivo-t b{color:#FF7A33;font-size:.95rem}
.nvo-vivo-t span{color:#aaa;font-size:.76rem;font-weight:700}
.nvo-vivo-f{padding:.3rem 0 .5rem;font-weight:700}
.nvo-vivo .nvo-ruta{list-style:none;margin:0;padding:0;display:grid;gap:.35rem}
.nvo-vivo .nvo-ruta li{display:flex;align-items:center;gap:.5rem;margin:0;padding:0;color:#8a8a8a;font-weight:600}
.nvo-vivo .nvo-ruta li::before{content:"";flex:none;width:11px;height:11px;border-radius:50%;border:2px solid #444;box-sizing:border-box}
.nvo-vivo .nvo-ruta li.hecho{color:#ddd}
.nvo-vivo .nvo-ruta li.hecho::before{background:#25D366;border-color:#25D366}
.nvo-vivo .nvo-ruta li.ahora{color:#fff;font-weight:800}
.nvo-vivo .nvo-ruta li.ahora::before{background:#FF5A00;border-color:#FF5A00;box-shadow:0 0 0 3px rgba(255,90,0,.25)}
.nvo-vivo-n{padding-top:.5rem;color:#999;font-size:.76rem}
@keyframes nvo-pulso{0%{box-shadow:0 0 0 0 rgba(229,57,53,.6)}100%{box-shadow:0 0 0 14px rgba(229,57,53,0)}}
@media (prefers-reduced-motion:reduce){#nova-ordenar .nvo-hablar.viva{animation:none}}
@media (max-height:520px){#nova-ordenar .nvo-chat{min-height:0}#nova-ordenar .nvo-pie{display:none}#nova-ordenar .nvo-vivo .nvo-ruta,#nova-ordenar .nvo-vivo-n{display:none}#nova-ordenar .nvo-cab{padding:.35rem .9rem}#nova-ordenar .nvo-fila{padding:.4rem .75rem}}
`;
function iniciar(){
  if (document.getElementById('nova-ordenar')) return;
  document.head.append(el('style', {}, ESTILO));
  raiz = el('div', {id:'nova-ordenar'});
  document.body.append(raiz);
  pintar();
  // El envío de la página lo define otro archivo: se espera a que exista para pegarle lo que NOVA sabe de la entrega.
  // La barra de perfil sube y baja con la página: al desplazar o girar el teléfono se vuelve a medir el hueco del panel.
  let medir = 0; const remedir = () => { if (abierta && !medir) medir = requestAnimationFrame(() => { medir = 0; medirHueco(); }); };
  window.addEventListener('resize', remedir); window.addEventListener('scroll', remedir, {passive:true});
  let n = 0; const t = setInterval(() => { envolver(); if (++n > 40 || (window.enviarTodasLasCuentas && window.enviarTodasLasCuentas._nova)) clearInterval(t); }, 250);
}
// Para pruebas: permite manejar a NOVA desde la consola o desde una página de prueba.
window._novaOrdenar = {decir:procesar, abrir:() => mostrar(true), chat:() => chat.slice(), cierre:() => ({...M}), siguiendo:() => sigo && {...sigo, fin:!!sigo.fin}};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
