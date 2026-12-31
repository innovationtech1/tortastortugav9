// NOVA dentro de la pantalla Ordenar de Tortas Tortuga: un mesero virtual.
// NOVA escucha (o lee) la orden y la mete en el carrito REAL de esta página, con sus notas («sin cebolla»).
// Al decir «es todo» pregunta cómo va la orden (comer aquí, para llevar o a domicilio), consigue a dónde se lleva
// SOLO si es a domicilio, repite la orden y, con el «sí», la manda a cocina con el mismo envío de la página.
// Después se queda escuchando ese pedido en la base de datos y avisa en pantalla y en voz cómo va.
// También guía el pago con tarjeta paso a paso (liga de pago de Stripe; el personal confirma el cobro) y, cuando la
// orden queda pagada, entrega el comprobante en imagen (PNG) con su código de validación.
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

// ───────── Pago con tarjeta (liga de pago de Stripe, sin servidor) ─────────
// NOVA guía el pago: abre la liga, el cliente paga en la página de Stripe y el personal confirma el cobro en su
// panel (Caja). Con esa confirmación NOVA entrega el comprobante en imagen. El aparato del cliente NUNCA marca una
// orden como pagada.
// HOY la liga es de PRUEBA: no mueve dinero real y cobra un monto fijo (PAGO.fijo), no el total de la orden. Por eso
// la guía solo sale en los aparatos donde se enciende abriendo Ordenar con ?pago=prueba (se recuerda en ese
// aparato; ?pago=0 la apaga). Para cobrar de verdad hace falta una liga real del tipo «el cliente elige cuánto
// pagar»: se pone aquí con prueba:false y fijo:0, y entonces la guía sale para todos y el total viaja ya escrito.
const PAGO = {liga:'https://buy.stripe.com/test_cNicN54Gs2Hyd9B3r96Ri00', prueba:true, fijo:1};
const CLAVE_PAGO = 'tt_nova_pago';
let pagoAqui = false;
try {
  const q = new URLSearchParams(location.search).get('pago');
  let v = q === 'prueba' || q === '0' ? q : null;
  try { if (v) localStorage.setItem(CLAVE_PAGO, v); else v = localStorage.getItem(CLAVE_PAGO); } catch (e) {}
  pagoAqui = !!PAGO.liga && (PAGO.prueba ? v === 'prueba' : v !== '0');
} catch (e) {}

const ABC = [/triple/, /dobl|double/, /sencill|single|simple/];
const MENU = [
  {id:'hangover', c:'Bebidas', n:'The Hangover Monster', kw:/hangover/, v:[['w/ 3 shrimps',13,/camaron|shrimp/],['Plain',11,/sol[ao]|plain|natural/]]},
  {id:'miche', c:'Bebidas', n:'Miche Tortuga', kw:/\bmi(?:che|cha|tche|she)\w*|\bmecha (?:de )?(?:la )?tortuga/, v:[['w/ 6 shrimp',15,/(6|seis|six) (camaron|shrimp)/],['w/ 3 shrimp',13,/(3|tres|three) (camaron|shrimp)/],['w/ japanese nuts & red onions',12,/cebolla|onion/],['w/ cucumber & japanese nuts',11,/pepino|cucumber/],['Plain',10,/sol[ao]|plain|natural|sencill/],['Cup, Ice and Michelada Mix',8,/mix|vaso/]]},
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
const NUMS = {un:1,una:1,uno:1,one:1,a:1,dos:2,two:2,tres:3,three:3,cuatro:4,four:4,cinco:5,five:5,seis:6,six:6,siete:7,ocho:8,nueve:9,diez:10,once:11,doce:12,trece:13,catorce:14,quince:15,dieciseis:16,diecisiete:17,dieciocho:18,diecinueve:19,veinte:20,treinta:30,cuarenta:40,cincuenta:50,cien:100,ten:10,twelve:12,twenty:20};
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9,.; ]/g,' ').replace(/\s+/g,' ').trim();


const ING = '(?:tomate|jitomate|cebolla|aguacate|jalapenos?|chiles?|picante|lechuga|mayonesa|mayo|mostaza|queso(?!\\s+de\\s+puerco)|frijol(?:es)?|crema|repollo|pepinillos?|salsa|catsup|ketchup|sal|pina|hielo|chamoy|tajin|limon|onions?|tomato|avocado|lettuce|cheese|beans|ice)';
const NOTAS = [
  new RegExp('\\b(?:sin|con poc[oa]|poc[oa]|con much[oa]|much[oa]|con extra|extra|no|without|light|extra)\\s+' + ING + '(?:\\s*(?:,|y|ni|o|and|or)?\\s*(?:sin\\s+|ni\\s+)?' + ING + ')*', 'g'),
  /\bcon todo\b|\bwith everything\b/g,
  /\b(?:partid[ao]s?|cortad[ao]s?)\s+(?:a la mitad|por la mitad|en (?:dos|tres|cuatro|2|3|4)(?: partes| pedazos)?)|\b(?:a|por) la mitad\b|\bcut in half\b/g,
  /\b(?:bien|poco|muy)\s+(?:dorad[ao]s?|tostad[ao]s?|calient(?:it)?[ae]s?)\b|\bsin tostar\b/g,
  new RegExp('\\b(?:(?:la|el|los|las)\\s+)?' + ING + '\\s+aparte\\b', 'g'),
];
const COMO_VIENE = /^(?:si|no|nada|asi|asi nomas|asi esta bien|normal|completa|como viene|como venga|todo|con todo|no gracias|yes|normal)$/;
// «Quítale la cebolla» es lo mismo que «sin cebolla».
// {nota, resto}: lo que es nota y lo que queda de la frase sin ella.
const conSin = texto => (' ' + norm(texto) + ' ').replace(new RegExp('\\bquita(?:le|me|r)?\\s+(?:(?:la|el|los|las)\\s+)?(?=' + ING + '\\b)', 'g'), 'sin ');
function notaDicha(texto){
  let t = conSin(texto); const partes = [];
  for (const re of NOTAS) t = t.replace(re, m => { partes.push(m.trim().replace(/^no\s+/, 'sin ').replace(/^without\s+/, 'sin ')); return ' , '; });
  const resto = t.replace(/\b(?:la quiero|lo quiero|las quiero|que sea|que venga|por favor|porfa|please)\b/g, ' ').replace(/(?:\s*[,.;]\s*|\s+(?:y|and|pero)\s+)+/g, ' , ').replace(/^[\s,]+|[\s,]+$/g, '').replace(/\s+/g, ' ');
  const ACENTOS = {jalapeno:'jalapeño', jalapenos:'jalapeños', pina:'piña', limon:'limón', tajin:'tajín'};
  const limpio = resto.replace(/,\s*(?:y|and|pero)\s+/g, ', ').replace(/^(?:y|and|pero)\s+/, '');
  const u_ = [...new Set(partes)], sin_ = u_.filter(n => n !== 'con todo');
  return {nota:(sin_.length ? sin_ : u_).join(', ').replace(/\b(?:jalapenos?|pina|limon|tajin)\b/g, m => ACENTOS[m]).slice(0, 80), resto:/^(?:y|pero|and|la|el|una?)?$/.test(limpio) ? '' : limpio};
}


const NEGOCIO = {
  horario:'Abrimos de lunes a sábado, de 10 de la mañana a 6 de la tarde.',
  telefono:'Nuestro teléfono es 210-TORTA-10, o sea 210-867-8210.',
  zona:'Por el momento no tenemos una sucursal física. Solamente damos servicio a domicilio de tortas en el área de San Antonio: nuestros carritos son móviles y van a donde nos llamen. Todas las tortas se preparan al momento.',
  frescas:'Sí, todas las tortas se preparan al momento, cuando las pides.',
  facebook:'Sí, estamos en Facebook como Tortas Tortuga. Toca el botón para abrir nuestra página.',
  catering:'Sí, hacemos catering en el área de San Antonio. Para pedidos de 10 tortas o más, llámanos con anticipación al 210-867-8210 para programarlo.',
  envio:'Sí, entregamos a domicilio en el área de San Antonio. Para órdenes agendadas el mínimo es de 30 dólares con 5 de envío, y el envío es gratis desde 60 dólares.',
  combos:'Sí. Todos los combos de torta incluyen soda en lata y chips, y La Special Double T trae 2 sodas. La torta sola, sin combo, cuesta un dólar menos.',
  extras:'De extras hay: pan de torta $3.50, 6 camarones $5.00, 1 camarón $1.00, una rebanada extra de carne $1.00, chips $2.00 y salsa o jalapeño extra $0.50. Por ahora los extras los agrega y cobra el personal en mostrador.',
  promos:'Por ahora no tengo promociones registradas; eso te lo confirma el personal. Lo que sí: la torta sola, sin combo, cuesta un dólar menos.',
  pagos:'Puedes pagar con efectivo, tarjeta, Cash App, Zelle o Venmo. Escoges cómo en cuanto mandas tu orden.',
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
  [/\b(?:donde\s+(?:estan|esta(?:\s+el)?\s+(?:carrito|tortumovil)|quedan|andan|se\s+ubican|los\s+encuentro|es)|(?:su|la)\s+ubicacion|(?:tienen|hay|cual\s+es)\s+(?:(?:un|una|algun|alguna|su|la)\s+)?(?:local|sucursal(?:es)?|restaurante|direccion)|(?:pueden|podrian)\s+venir|(?:vienen|van|llegan)\s+(?:a|hasta)\s+(?:mi|la|el)\b|carritos?\s+(?:son|es)\s+movil(?:es)?|que\s+(?:es|son)\s+(?:un|el|los)?\s*(?:tortumovil(?:es)?|carritos?)|where\s+are\s+you)\b/, () => NEGOCIO.zona],
  [/\b(?:recien\s+hech[ao]s?|fresc[ao]s?|(?:hacen|preparan|hechas?)\s+al\s+momento)\b(?!.*\bqueso\b)/, () => NEGOCIO.frescas],
  [/\b(?:facebook|feisbuk|face\s?book|redes\s+sociales|instagram|tiktok)\b/, () => { M.fb = true; return NEGOCIO.facebook; }],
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
  if (i >= 0) return i;
  // «Grande», «mediana» o «chica» de algo que se vende triple, doble o sencilla (o dicho «LG», «grand»): por orden de precio.
  const t = /\b(?:grand\w*|gran|large|lg|big)\b/.test(txt) && !/aguacate grande/.test(txt) ? 'g' : /\b(?:median\w*|medium|md)\b/.test(txt) ? 'm' : /\b(?:chic\w*|small|sm|pequen\w*)\b/.test(txt) ? 's' : '';
  if (!t || !p.v.every(v => /TRIPLE|DOUBLE|SINGLE|\b(?:LG|MD|SM)\b|LARGE|MEDIUM|SMALL/i.test(v.label))) return null;
  const o = p.v.map((v, k) => k).sort((a, b) => p.v[b].precio - p.v[a].precio);
  return t === 'g' ? o[0] : t === 's' ? o[o.length - 1] : o.length === 3 ? o[1] : null;
}
// Lo que se pidió en una frase: [{p, qty, vi, nota}] (vi = null si falta decir la opción). Se lee la frase completa y
// cada tamaño y cada nota se queda con su torta: «una original y una de pavo, todas sencillas, solamente la de pavo sin
// cebolla». «previos» son las que ya estaban esperando su tamaño: «todas sencillas» también las contesta.
// Si dijo cuántas tortas son («van a ser tres tortas»), viene en «anuncia».
const NUM_P_ = '(?:una?|uno|one|dos|two|tres|three|cuatro|four|cinco|five|seis|six|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|diec\\w+|veinti?\\w*|treinta|cuarenta|cincuenta|cien|ten|twelve|twenty|\\d+)';
const TODAS_ = new RegExp('\\b(?:tod[ao]s|ambas|cada\\s+una|l[ao]s\\s+' + NUM_P_ + ')\\b');
const SALVO_ = /\b(?:menos|excepto|salvo)\b/, SOLO_ = /\b(?:solamente|solo|nomas|unicamente)\b/, ARTICULO_ = /\b(?:l[ao]s?|el)\b/;
const PLURAL_ = /\b(?:sencillas|dobles|triples|grandes|medianas|chicas)\b/, TAMANO_ = /^(?:sencill|dobl|tripl|singl|doubl|grand|median|chic|large|small)/;
const CABEZA_ = new RegExp('\\b(' + NUM_P_ + ')\\s+(?:tortas?|combos?)\\b');
// «una triple», «dos sencillas», «otra doble»: solo el tamaño, repartiendo las que acaba de pedir.
const REPARTE_ = new RegExp('^(?:(?:la|el|y)\\s+)*(' + NUM_P_ + '|otr[ao]s?)\\s+(?:de\\s+)?(?:sencill|dobl|tripl|singl|doubl|grand|median|chic)\\w*');
const cuantasDice = t => { for (const w of t.trim().split(' ').reverse()){ if (NUMS[w]) return NUMS[w]; if (/^veint/.test(w)) return 20; if (/^\d+$/.test(w)) return Math.min(+w, 500); } return 0; };
const mismoP = (a, b) => a.id === b.id && a.n === b.n;
const juntaNotas = l => { const u = [...new Set(l.filter(Boolean))], x = u.filter(n => n !== 'con todo'); return (x.length ? x : u).join(', ').slice(0, 80); };
function interpretar(texto, CAT, previos){
  const out = [], prev = previos || [], notas = [], producto = t => { for (const p of CAT){ const m = t.match(p.kw); if (m) return {p, m}; } return null; };
  let t = conSin(texto).replace(/\b(?:una\s+)?media\s+docena(?:\s+de)?\b/g, '6').replace(/\b(?:una\s+)?docenas?(?:\s+de)?\b/g, '12');
  for (const re of NOTAS) t = t.replace(re, m => { notas.push(notaDicha(m).nota); return ' , zq' + (notas.length - 1) + ' , '; });
  // Sin comas (así escribe el micrófono): «una original doble una de pavo triple» se parte en cada «una…», «todas…», «solamente…».
  const corta = new RegExp('\\b(?:(' + NUM_P_ + '|otr[ao]s?)|tod[ao]s|ambas|l[ao]s\\s+' + NUM_P_ + '|solamente|solo|nomas|unicamente|menos|excepto|salvo|pero)\\b', 'g');
  const segs = t.split(/\s*(?:[,.;]| y | and | tambien | mas )\s*/).map(x => x.trim()).filter(Boolean).flatMap(seg => {
    const l = []; let ini = 0, m; corta.lastIndex = 0;
    while ((m = corta.exec(seg))){
      const izq = seg.slice(ini, m.index), der = seg.slice(m.index);
      const pz = producto(izq), reparte = REPARTE_.test(der) && !producto(der.split(' ').slice(0, 4).join(' ')) && (REPARTE_.test(izq) && !pz || !!pz && cuantasDice(izq.slice(0, pz.m.index)) > 1 && opcion(pz.p, izq) == null);
      if (reparte){ l.push(izq.trim()); ini = m.index; continue; }
      if (!izq.trim() || !(pz || /\btortas?\b/.test(izq) || TODAS_.test(izq) || REPARTE_.test(izq))) continue;
      if (m[1] && (/\b(?:con|w|with|de|en|of|las|los|por)\s*$/.test(izq) || (!/^una?$/.test(m[1]) && /^\S+\s+(?:camaron|shrimp|rebanad|slice)/.test(der)) || !(producto(der) || CABEZA_.test(der)))) continue;
      l.push(izq.trim()); ini = m.index;
    }
    return [...l, seg.slice(ini).trim()];
  });
  let con = [], todas = false, suelta = 0, luego = [], anuncia = 0, tam = '', deTodas = [];
  const hay = () => [...prev, ...out.filter(x => x.p)], ultimo = () => { const l = hay(); return l[l.length - 1]; };
  const esT = x => x.p.c === 'Tortas', pon = (x, n) => { (x.notas = x.notas || (x.nota ? [x.nota] : [])).push(n); };
  const separa = (x, n) => { if (x.qty <= n) return x; x.qty -= n; const y = {...x, qty:n, notas:[...(x.notas || [])]}; const l = out.includes(x) ? out : prev; l.splice(l.indexOf(x) + 1, 0, y); return y; };
  segs.forEach((seg, k) => {
    const zq = seg.match(/^zq(\d+)$/);
    if (zq){
      const n = notas[+zq[1]]; if (!n) return;
      const sig = segs.slice(k + 1).find(x => !/^zq/.test(x)), sigP = sig && producto(sig) && !cuantasDice(sig.slice(0, producto(sig).m.index));
      if (suelta && sigP) return luego.push(n);                                   // «una sin cebolla de pavo»
      if (suelta && ultimo()){ const x = separa(ultimo(), suelta); con = [x]; suelta = 0; return pon(x, n); } // «dos originales, una sin cebolla»
      if (todas || (!hay().length && anuncia > 1)){ deTodas.push(n); return hay().filter(esT).forEach(x => pon(x, n)); }
      if (!con.length) return luego.push(n);
      return con.forEach(x => pon(!esT(x) && !/hielo|limon|chamoy|tajin|pepino/.test(n) && [...out].reverse().find(y => y.p && esT(y)) || x, n));
    }
    const d = producto(seg);
    if (d){
      const {p, m} = d, antes = seg.slice(0, m.index), dice = cuantasDice(antes), suyas = hay().filter(x => mismoP(x.p, p));
      const vi = opcion(p, seg.slice(m.index + m[0].length)) ?? opcion(p, antes.split(' ').filter(w => TAMANO_.test(w)).join(' '));
      // «Solamente la de pavo…», «menos la de pavo»: habla de una que ya pidió, no pide otra.
      if (suyas.length && ((!dice && ARTICULO_.test(antes)) || SOLO_.test(antes) || SALVO_.test(antes))){
        con = dice && dice < suyas[suyas.length - 1].qty ? [separa(suyas[suyas.length - 1], dice)] : suyas; todas = false; suelta = 0;
        if (vi != null && p.v.length > 1) con.forEach(x => { x.vi = vi; });
        if (SALVO_.test(antes)) con.forEach(x => { x.notas = (x.notas || []).filter(n => !deTodas.includes(n)); x.sinTodas = true; });
        return;
      }
      const x = {p, qty:dice || suelta || 1, vi, notas:luego, deEsa:!dice && !suelta && ARTICULO_.test(antes)}; luego = []; suelta = 0; todas = false; out.push(x); con = [x]; return;
    }
    const cab = seg.match(CABEZA_);
    if (cab && !TODAS_.test(seg)){ const n = cuantasDice(cab[1]); tam = tam || seg; if (n > 1) anuncia += n; else suelta = 1; return; }
    if (TODAS_.test(seg)){ todas = true; suelta = 0; tam = seg; hay().forEach(x => { if (x.vi == null) x.vi = opcion(x.p, seg); }); return; }
    // «Una de pavo, por favor, doble»: la opción dicha aparte es de la última; «sencillas», de todas las que falten.
    const faltan = hay().filter(x => x.vi == null), rep = seg.match(REPARTE_);
    if (rep && seg.split(' ').length <= 4){
      const n = cuantasDice(rep[1]) || 1, x = [...faltan].reverse().find(x => x.qty > n && opcion(x.p, seg) != null);
      if (x){ const y = separa(x, n); y.vi = opcion(y.p, seg); con = [y]; suelta = 0; todas = false; return; }
      const z = [...faltan].reverse().find(x => opcion(x.p, seg) != null);
      if (z){ z.vi = opcion(z.p, seg); con = [z]; return; }
    }
    if (faltan.length && seg.split(' ').length <= 3){
      const para = (PLURAL_.test(seg) ? faltan : [ultimo()]).filter(x => x.vi == null && opcion(x.p, seg) != null);
      if (para.length) return para.forEach(x => { x.vi = opcion(x.p, seg); });
    }
    if (new RegExp('^(?:(?:la|el|y|quiero|dame)\\s+)*(?:' + NUM_P_ + '|otr[ao]s?)$').test(seg)){ suelta = cuantasDice(seg) || 1; if (!out.length && !prev.length && segs.length === 1) out.push({falta:seg.replace(/^(?:quiero|dame)\s+/, '')}); return; }
    if (new RegExp('^(?:quiero |dame |me das |ponme |agrega )?(?:un|una|unos|unas|uno|dos|tres|cuatro|cinco|seis|\\d+)\\b').test(seg)) out.push({falta:seg.replace(/^(?:quiero|dame|me das|ponme|agrega)\s+/, '')});
  });
  out.forEach(x => { if (!x.p) return; if (x.vi == null && tam) x.vi = opcion(x.p, tam); if (esT(x) && !x.sinTodas) deTodas.forEach(n => pon(x, n)); });
  hay().forEach(x => { if (x.notas){ x.nota = juntaNotas(x.notas); delete x.notas; } });
  out.anuncia = anuncia;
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
const CARRITO_VACIO = 'No tienes nada en el carrito. Agrega un producto del menú, o dime qué te preparo.';
const tortasVan = () => cuenta().items.filter(esTorta).length;
// Dijo «van a ser tres tortas» y lleva dos: NOVA pregunta por la que falta, no si ya es todo.
const faltaTortas = () => { const n = M.meta && !pendientes.length ? M.meta - tortasVan() : 0; return n > 0 && tortasVan() ? ' Llevo ' + tortasVan() + ' de ' + M.meta + ' tortas. ' + (n > 1 ? '¿De qué van a ser las que faltan?' : '¿De qué va a ser la que falta?') : ''; };
const sigue = () => faltaTortas() || (cuenta().items.length ? ' ¿Algo más, o es todo?' : ' ¿Qué te preparo?');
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
const QUE_LLEVO = /\bque\s+(?:llevo|llevamos|traigo|pedi|he\s+pedido|ordene|he\s+ordenado)\b|\bque\s+(?:tengo|hay|va|llevo)\s+en\s+(?:mi|la|el)\s+(?:orden|carrito|cuenta|pedido)\b|\b(?:cual\s+es|como\s+va|como\s+quedo|que\s+es)\s+mi\s+(?:orden|pedido)\b|\b(?:repite|repiteme|dime|dame|leeme|lee|recuerdame)\s+(?:mi|la)\s+(?:orden|pedido)\b|\bmi\s+orden\s+hasta\s+ahora\b/;
const EL_TOTAL = /\b(?:el|mi|un)\s+total\b|\btotal\s+de\s+(?:mi|la)\s+(?:orden|cuenta)\b|\bcuanto\s+(?:llevo|voy|debo|te\s+debo|va\s+a\s+ser|seria\s+(?:todo|en\s+total)|es\s+(?:todo|en\s+total|el\s+total))\b|\bcuanto\s+(?:es|va|seria)\s+de\s+(?:mi|la)\s+(?:orden|cuenta)\b/;
function charla(texto, CAT){
  const t = norm(texto).replace(/[.,;]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t || t.split(' ').length > 14) return null;
  const info = INFO.find(([re]) => re.test(t));
  const esProductoPromo = info && info[1]() === NEGOCIO.promos && CAT.some(p => /\bpromo/.test(norm(p.n)) && p.kw.test(t));
  if (info && !esProductoPromo) return info[1]() + (/[?»]$/.test(info[1]()) ? '' : sigue());
  // «¿Sabes cuál es mi orden?», «¿qué llevo?»: NOVA dice lo que hay en el carrito en este momento. Con el carrito
  // vacío y una orden ya enviada, dice cómo va esa.
  if (QUE_LLEVO.test(t)){
    if (cuenta().items.length) return 'Llevas ' + loQueLleva() + '. Van ' + money(total()) + '.' + sigue();
    if (sigo && !terminado(sigo.estado)) return 'Tu orden número ' + numero(sigo) + ' ya salió a cocina. ' + fraseDe(sigo) + (sigo.pagada ? ' Ya está pagada.' : '');
    return CARRITO_VACIO;
  }
  if (EL_TOTAL.test(t) && !CAT.some(p => p.kw.test(t))){
    if (cuenta().items.length) return 'Tu orden va en ' + money(total()) + (totalFinal() !== total() ? '; con impuesto son ' + money(totalFinal()) : '') + '.' + sigue();
    if (sigo && sigo.doc && Number(sigo.doc.totalNum) > 0) return 'Tu orden número ' + numero(sigo) + ' fue de ' + money(Number(sigo.doc.totalNum)) + (sigo.pagada ? ', y ya está pagada.' : '.');
    return 'Todavía no llevas nada, así que van $0.00.' + sigue();
  }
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
// Las cuentas del negocio solo se ofrecen a quien ya ve el Dashboard en el menú (la misma regla que perfil-barra.js).
const hayGerente = () => /gerente|supervisor|admin|dueñ/i.test(leer('tt_emp_rol') || leer('tt_cajero_rol') || '');
const esCliente = () => !!window._clienteActivo && !window._cajeroActivo; // la misma regla que usa la página al enviar
const SERVICIO = {aqui:'Comer aquí', llevar:'Para llevar', domicilio:'Domicilio'};
const A_DOMICILIO = /\b(?:a\s+domicilio|entrega\s+a\s+domicilio|para\s+entrega|que\s+(?:me\s+)?l[ao]s?\s+(?:lleven|traigan|manden|envien)|me\s+l[ao]s?\s+(?:llevan|traen|mandan|envian)|delivery)\b/;
const A_LLEVAR = /\b(?:para\s+recoger|paso\s+por\s+(?:ella|el|ellas|ellos)|yo\s+l[ao]s?\s+recojo|pick\s?up|para\s+llevar|aqui\s+l[ao]s?\s+(?:espero|recojo))\b/;
const PARA_AQUI = /\b(?:(?:para\s+)?(?:comer|comerl[ao]s?|consumir|comerm[eo]sl[ao]s?|comerme(?:l[ao]s?)?)\s+(?:aqui|aca)|para\s+(?:aqui|aca)|aqui\s+(?:mismo|me\s+l[ao]s?\s+como)|me\s+l[ao]s?\s+como\s+aqui|en\s+(?:el\s+local|la\s+mesa|el\s+restaurante)|(?:for|eat(?:ing)?)\s+here|dine\s?in)\b/;
const limpio = t => norm(t).replace(/[,.;]+/g, ' ').replace(/\s+/g, ' ').trim();
function servicioDicho(tn){
  tn = tn.replace(/\b(?:por favor|porfa|gracias|please|mejor|pues|yo creo que|creo que)\b/g, ' ').replace(/\bno\s+(?:es\s+|seria\s+)?(?:a\s+domicilio|para\s+(?:domicilio|llevar|comer\s+aqui))\b/g, ' ').replace(/\s+/g, ' ').trim();
  if (A_DOMICILIO.test(tn) || /^(?:(?:es\s+)?(?:a|al|en|para)\s+)?(?:domicilio|mi\s+casa|la\s+casa|casa|mi\s+trabajo|la\s+oficina)$/.test(tn)) return 'domicilio';
  if (A_LLEVAR.test(tn) || /^(?:(?:es\s+)?para\s+)?(?:llevar|recoger|to\s+go|take\s?out)$/.test(tn)) return 'llevar';
  if (PARA_AQUI.test(tn) || /^(?:(?:es\s+)?para\s+)?(?:aqui|aca|comer|here)(?:\s+mismo)?$/.test(tn)) return 'aqui';
  // Dicho de otra forma: «sería para domicilio», «tráemela a la obra», «yo la recojo», «aquí nos la comemos».
  if (/\d/.test(tn) || tn.split(' ').length > 9) return '';
  const t = tn;
  if (/\b(?:a?domicilios?|delivery|envio|entrega(?:rl[ao]s?|nmel[ao]s?)?|tra(?:e|igan?|emel[ao]s?|iganmel[ao]s?|iganosl[ao]s?)|mand(?:amel[ao]s?|enmel[ao]s?|en)|envi(?:amel[ao]s?|enmel[ao]s?)|(?:a|en|hasta)\s+(?:mi|la|el)\s+(?:casa|trabajo|obra|oficina|construccion)|al\s+trabajo)\b/.test(t)) return 'domicilio';
  if (/\b(?:llevar(?:mel[ao]s?)?|recog(?:er(?:l[ao]s?)?|emos)|recojo|paso\s+por)\b/.test(t)) return 'llevar';
  if (/\b(?:aqui|aca)\b/.test(t) && /\b(?:com\w+|mismo|quedo|quedamos|para)\b/.test(t)) return 'aqui';
  return '';
}
const ES_SI = /^(?:(?:oh|ay|(?:es|esta|todo)\s+correct[ao]|correct[ao](?:\s+(?:la|mi)\s+orden)?|(?:esta\s+)?bien\s+(?:la|mi)\s+orden|la\s+orden|si+|sip|simon|claro que si|claro|(?:es|esta) correct[ao]|correct[ao]|esta bien|todo bien|todo correcto|asi es|asi esta bien|exacto|perfecto|okay|ok|va|sale|de acuerdo|adelante|confirmo|confirmado|mandala|enviala|yes|yep|yeah|correct|right)(?:\s+|$))+(?:(?:gracias|por favor)\s*)?$/;
// «Es correcto, manda a la cocina», «mándala», «no, es todo, manda mi orden»: maneras naturales de dar el sí al repaso,
// y también lo que la gente dice cuando la orden ya salió y no se dio cuenta.
const SI_P = '(?:si+|sip|simon|claro que si|claro|(?:es|esta) correct[ao]|correct[ao]|esta bien|todo bien|todo correcto|asi es|asi esta bien|exacto|perfecto|okay|ok|va|sale|de acuerdo|adelante|confirmo|confirmado|yes|yep|yeah|correct|right)';
const TODO_P = '(?:(?:ya\\s+)?(?:eso\\s+)?(?:es|seria)\\s+todo|nada\\s+mas|solo\\s+eso)';
const MANDA_P = '(?:(?:ya|pues|entonces|ahora|nova|por favor)\\s+)*(?:(?:me\\s+)?(?:puedes|podrias|puede|podria)\\s+|(?:quiero|quisiera|necesito)\\s+)?(?:manda(?:rl[ao]|r|l[ao]|mel[ao]|me)?|mande(?:l[ao])?|envia(?:rl[ao]|r|l[ao]|mel[ao])?|envie(?:l[ao])?|pasa(?:rl[ao]|l[ao])|que\\s+(?:salga|se\\s+vaya))(?:\\s+(?:ya|ahora|de\\s+una\\s+vez))?(?:\\s+(?:mi|la|el|esa|esta|ese|este)\\s+(?:orden|pedido))?(?:\\s+(?:a|para|con)\\s+(?:la\\s+)?cocina)?';
const COLA_P = '(?:\\s+(?:por favor|porfa|gracias|nova))*';
// «Ok, sería todo», «no, es todo por ahora, gracias», «ya terminé mi orden»: terminó de pedir. Toda la frase tiene que
// ser eso; si trae un producto («una vegana y sería todo»), sigue el camino de siempre.
const TERMINE = new RegExp('^(?:(?:' + SI_P + '|no+|bueno|listo|pues|entonces|ya|y|yo|creo que|gracias)\\s+)*(?:(?:(?:con\\s+)?eso\\s+)?(?:es|seria|sera|son|serian)\\s+(?:todo|todos|todas)(?:\\s+lo\\s+que\\s+(?:quiero|queria|necesito|pido|ordeno|(?:voy|vamos)\\s+a\\s+(?:ordenar|pedir|querer|llevar)))?|nada\\s+mas(?:\\s+eso)?|(?:solo|nomas|solamente)\\s+eso|con\\s+eso(?:\\s+(?:esta\\s+bien|es\\s+suficiente|basta|ya))?|(?:ya\\s+)?termine(?:\\s+(?:(?:con\\s+)?(?:mi|la)\\s+(?:orden|pedido)|de\\s+(?:ordenar|pedir)))?|that\\s+(?:s|is|will\\s+be|would\\s+be)\\s+(?:all|it))(?:\\s+(?:por favor|porfa|muchas gracias|gracias|nova|por (?:el momento|ahora|hoy)))*$');
// Lo que el teléfono escribe cuando oye mal «es todo». Solo vale si NOVA no está preguntando otra cosa
// («¿la quieres con todo?» → «todo» es la respuesta, no el cierre).
const MAL_OIDO = /^(?:(?:hola|ok|no|pues|bueno|y|he|eh|a|este|esta|ese|ya|todo|vamos a)\s+)*(?:estodo|esto\s+(?:do|todo)|esta\s+todo|es\s+to(?:dos?)?|s\s+todo|todo|ya\s+esta|ya\s+estuvo)(?:\s+(?:es\s+todo|por favor|porfa|gracias|nova))*$/;
// El micrófono da varias versiones de lo que oyó: si la primera no trae un producto y otra es «es todo», es esa.
function mejorOida(r){
  const v = Array.from(r).map(a => a.transcript || ''), cierra = t => TERMINE.test(limpio(t));
  if (M.pide || pideNota || pendientes.length || !cuenta().items.length || cierra(v[0]) || CAT_DICE(limpio(v[0]))) return v[0];
  return v.slice(1).find(cierra) || v[0];
}
// Un «no» al principio solo cuenta como «nada más» si sigue «es todo» («no, es todo, mándala»). «No mande», «no la
// mandes», «todavía no» son lo contrario: la orden NO sale.
const SI_MANDA = new RegExp('^(?:no\\s+(?=' + TODO_P + '\\s))?(?:(?:' + SI_P + '|' + TODO_P + ')\\s+)*' + MANDA_P + COLA_P + '$');
const NO_MANDES = /(?:^|\s)no\s+(?:(?:(?:la|lo|las|los|me|se|te)\s+){1,2}(?:mand|envi)[a-z]*|(?:mandes|mande|mandar|mandarl[ao]s?|envies|envie|enviar|enviarl[ao]s?))\b|^(?:(?:espera|pero|ay|oh|no)\s+)*(?:todavia|aun)\s+no\b/;
const YA_SALIO = new RegExp('^(?:(?:' + SI_P + '|' + TODO_P + ')\\s+)*(?:' + MANDA_P + '|' + TODO_P + ')' + COLA_P + '$');
const ES_NO = /^(?:no+|nop|nel|incorrecto|esta mal|falta algo|me falto algo|espera|wait)\b/;
const OTRA_DIR = /\b(?:otra\s+direccion|cambia(?:r|me|le)?\s+(?:la|de)\s+direccion|(?:la|mi)\s+direccion\s+(?:es|esta\s+mal|no\s+es)|no\s+es\s+(?:esa|mi|la)\s+direccion|esa\s+no\s+es\s+(?:mi|la)\s+(?:direccion|calle)|(?:la\s+calle|la\s+direccion)\s+(?:esta|quedo|es)\s+(?:mal|incorrecta|equivocada)|no\s+estoy\s+ahi)\b/;
const SIN_NOMBRE = /^\s*(?:no|nop|nel|sin nombre|as[ií]( nom[aá]s)?( est[aá] bien)?|no gracias|ninguno|nadie|no importa|no name|none|skip)\s*[.!]*\s*$/i;
function nombreDicho(t){
  const n = t.replace(/[.,;:!¡?¿]+/g, ' ').replace(/^\s*(?:(?:est[aá]\s+)?a\s+nombre\s+de|pon(?:la|le|lo)?\s+a\s+nombre\s+de|mi\s+nombre\s+es|me\s+llamo|yo\s+soy|soy|es\s+para|para|(?:el\s+client[ea]\s+)?se\s+llama|ser[ií]a|es|my\s+name\s+is|it'?s\s+for|i\s+am|i'?m)\s+/i, '').replace(/[<>&"']/g, ' ').replace(/\s+/g, ' ').trim();
  return n.split(' ').slice(0, 4).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ').slice(0, 40);
}
const DIGITOS = {cero:0, uno:1, una:1, dos:2, tres:3, cuatro:4, cinco:5, seis:6, siete:7, ocho:8, nueve:9, zero:0, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9};
function telefonoDicho(t){
  const d = norm(t).replace(/\b(?:cero|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|zero|one|two|three|four|five|six|seven|eight|nine)\b/g, m => DIGITOS[m]).replace(/\D/g, '').slice(0, 11);
  if (d.length < 7) return '';
  return d.length === 11 && d[0] === '1' ? d.slice(1) : d;
}
// De «te confirmo, la dirección es 9019 Vía Hermosa, código postal 78245, por favor» solo queda «9019 Vía Hermosa, 78245».
function direccionDicha(t){
  t = String(t).trim().replace(/^.*\bdirecci[oó]n(?:\s+(?:nuevamente|otra\s+vez|de\s+nuevo|correcta|completa|de\s+entrega|del\s+cliente))*\s*(?:es|ser[ií]a|:|,)?\s+(?=(?:en\s+|el\s+|la\s+)?\S*\d)/i, '');
  // Lo que se dice antes del número y no es parte de la dirección.
  t = t.replace(/^(?:(?:s[ií]|no|ok|okay|bueno|pues|mira|oye|perd[oó]n|disculpa|es|ser[ií]a|que|te|le|lo|la|mi|su|confirmo|repito|digo|direcci[oó]n|n[uú]mero|calle|nuevamente|otra|vez|correcto|est[aá]|bien|a|al|en|el|vivo|anota|nova)[\s,.:;]+)+(?=\d+\s*[a-záéíóúñ])/i, '');
  t = t.replace(/^(?:es\s+|a\s+|en\s+)?(?:mi\s+direcci[oó]n\s+es|la\s+direcci[oó]n\s+es|es\s+en|vivo\s+en|a\s+la|en\s+la|en\s+el|al?)\s+/i, '');
  t = t.replace(/[\s,.]*(?:(?:con|el|y)\s+)*(?:c[oó]digo\s+postal|zip(?:\s+code)?)(?:\s+(?:es|el))*[\s:]*(?=\d{5})/gi, ', ').replace(/[\s,.]*\b(?:por\s+favor|porfa|gracias|nova)\b[\s,.]*$/i, '');
  return t.replace(/[<>]/g, ' ').replace(/\s+/g, ' ').replace(/[.,\s]+$/, '').slice(0, 120);
}
// Lo que NOVA lleva anotado del cierre de ESTA orden. Vive solo en la memoria de la página y se limpia al enviar.
const nuevoM = () => ({serv:'', ubic:null, dir:'', pide:'', ubicando:false, gpsFallo:false, otraDir:false, turno:0, sinNombre:false, sinTel:false, dirVez:0, telVez:0, enviando:false, total:0, prop:false, propVez:0, pago:'', cobrado:0, soloNombre:false, foto:'', fotoVista:false, otroTel:false, todoVez:0, dirProp:null, dirNo:''});
let M = nuevoM();
// Lo que la página ya sabe de la entrega: el empleado o el visitante lo eligió en la pantalla de inicio («Ordenar en
// Tortumóvil» o «Domicilio»). Para el cliente con sesión la página solo SUPONE domicilio, así que NOVA sí pregunta.
// NOVA al frente («ordenar.html?con=nova»): la primera pantalla del cliente. Abre sola y atrás la página va cambiando.
const FRENTE = /[?&]con=nova(?:&|$)/.test(location.search) && !hayStaff();
const invitado = () => esCliente() && !!window._clienteActivo.invitado; // sin registro: el teléfono solo se pide a domicilio
// A quién le toca cada teléfono, según las órdenes hechas en ESTE aparato. No se consulta en la base: así nadie puede
// escribir un teléfono ajeno y enterarse de cómo se llama su dueño.
const CONOCIDOS = 'tt_nova_conocidos';
const conocidos = () => { try { const x = JSON.parse(localStorage.getItem(CONOCIDOS) || '[]'); return Array.isArray(x) ? x.filter(c => c && /^\d{10}$/.test(c.tel) && typeof c.nombre === 'string' && c.nombre) : []; } catch (e) { return []; } };
function conocer(tel, nombre){
  tel = String(tel || '').replace(/\D/g, '').slice(-10); if (tel.length !== 10 || !nombre) return;
  try { localStorage.setItem(CONOCIDOS, JSON.stringify([{tel, nombre:String(nombre).slice(0, 40)}, ...conocidos().filter(c => c.tel !== tel)].slice(0, 20))); } catch (e) {}
}
function elegidoEnPagina(){
  if (esCliente()) return '';
  const tp = leer('tt_tipo_pedido') || (window._entregaCarrito && window._entregaCarrito.tipoPedido) || '';
  return tp === 'domicilio' || tp === 'pickup' ? tp : '';
}
// «Para llevar» ya no se ofrece (casi no se usa); si alguien lo dice, se respeta.
const preguntaServicio = () => '¿Es para comer aquí o a domicilio?';
function ponerServicio(k){
  const ya = M.pagoYa; M.pagoYa = '';
  M.serv = k; if (M.pide === 'servicio') M.pide = '';
  if (k !== 'aqui' && !(invitado() && k === 'llevar')){ M.pago = ''; if (M.pide === 'pago') M.pide = ''; }
  if (k !== 'domicilio'){ M.ubic = null; M.dir = ''; M.ubicando = false; if (M.pide === 'dir' || M.pide === 'tel') M.pide = ''; }
  if (ya) M.pago = ya; // dijo cómo paga antes de decir para dónde es
  try { if (window.actualizarDesglose) window.actualizarDesglose(); } catch (e) {}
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
const envioDe = () => M.serv === 'domicilio' && cuenta().items.length ? Number(window.TT_ENVIO) || 5 : 0;
const totalFinal = () => Math.round((totalSinEnvio() + envioDe()) * 100) / 100;
function totalSinEnvio(){
  try { if (window.calcularTotales){ const c = cuenta(), aj = (window._ajustesDinero && window._ajustesDinero[c.id]) || {};
    return window.calcularTotales(c.items, {descuento:aj.descuento, descuentoTipo:aj.descuentoTipo, propina:aj.propina, propinaTipo:aj.propinaTipo}).total; } } catch (e) {}
  return total();
}
// ── Propina: una sola pregunta, antes de escoger cómo se paga. En el mostrador no se pregunta. ──
const ajustesDe = id => ((window._ajustesDinero = window._ajustesDinero || {})[id] = {descuento:0, descuentoTipo:'porcentaje', descuentoMotivo:'', propina:0, propinaTipo:'porcentaje', ...window._ajustesDinero[id]});
const ajustes = () => (window._ajustesDinero && window._ajustesDinero[cuenta().id]) || {};
function cuantaPropina(pct){
  try { const aj = ajustes(); return window.calcularTotales(cuenta().items, {descuento:aj.descuento, descuentoTipo:aj.descuentoTipo, propina:pct == null ? aj.propina : pct, propinaTipo:pct == null ? aj.propinaTipo : 'porcentaje'}).propina; } catch (e) { return 0; }
}
function ponerPropina(v, tipo){
  Object.assign(ajustesDe(cuenta().id), {propina:v || 0, propinaTipo:tipo || 'porcentaje'}); M.prop = true;
  try { if (window.actualizarDesglose) window.actualizarDesglose(); } catch (e) {}
}
const PROPINAS = [10, 15, 20], NUM_P = {diez:10, quince:15, dieciocho:18, veinte:20, veinticinco:25, uno:1, un:1, dos:2, tres:3, cuatro:4, cinco:5, seis:6, siete:7, ocho:8, nueve:9, ten:10, fifteen:15, twenty:20};
// «Quince», «10 por ciento», «ponle 5 dólares», «sin propina». null: no se habló de cuánto.
function propinaDicha(texto){
  const t = String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!,;]+/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^(?:no+|nop|nel|nada|cero|ninguna|asi)(?:\s+(?:gracias|por ahora|esta bien|quiero|deseo))*$/.test(t) || /\b(?:sin|no|nada|cero|ninguna|quita\w*|borra\w*|cancela\w*)\b.*\bpropina\b/.test(t)) return {v:0};
  const m = t.match(/\d+(?:\.\d{1,2})?/), p = t.split(' ').find(w => NUM_P[w]), n = m ? Number(m[0]) : p ? NUM_P[p] : 0;
  if (!n) return null;
  if (/%|por\s?ciento|percent/.test(t)) return n <= 100 ? {v:n, tipo:'porcentaje'} : null;
  if (/\$|dolar|dollar|peso|buck/.test(t)) return n <= 200 ? {v:n, tipo:'fijo'} : null;
  // Un número solo: 10, 15, 18, 20 y 25 son por ciento; uno más chico son dólares.
  return !/^(?:(?:si|ok|pues|el|la|un|ponle|pon|dale|deja|dejo|de|propina|con|agrega\w*|mejor|cambia\w*|a|por favor|gracias)\s+)*(?:[\d.]+|[a-z]+)(?:\s+(?:de|propina|por favor|gracias|esta bien))*$/.test(t) ? null : [10, 15, 18, 20, 25].includes(n) ? {v:n, tipo:'porcentaje'} : n < 10 ? {v:n, tipo:'fijo'} : null;
}
const preguntaPropina = () => 'Son ' + money(totalFinal()) + '. ¿Quieres dejar propina para el equipo?';
const faltaPropina = () => !M.prop && !enMostrador() && !(Number(ajustes().propina) > 0);
// La orden en renglones juntos: «2 Original triple, sin cebolla».
function resumen(){
  const g = new Map();
  for (const i of cuenta().items){ const k = [i.id, i.variante || '', (i.modificaciones || []).join(',')].join('|'), x = g.get(k) || {n:0, i}; x.n++; g.set(k, x); }
  const suelto = i => i.variante && (SUELTOS[i.id] || /^(?:bottle|sides?)\b/i.test(sinNumero(i.nombre)));
  return [...g.values()].map(({n, i}) => n + ' ' + (suelto(i) ? sinPrecio(i.variante) : i.variante && (i.variantesDisp || []).length !== 1 ? conOpcion(sinNumero(i.nombre), i.variante) : sinNumero(i.nombre)) + ((i.modificaciones || []).length ? ', ' + i.modificaciones.join(', ') : ''));
}
// Antes de cerrar NOVA ofrece UN producto al azar del menú vivo, con su precio: bebida si no lleva, botana si no lleva.
// Recuerda en el aparato los últimos que ofreció, para no repetir. Si la orden es solo para niños, no ofrece alcohol.
const CLAVE_SUG = 'tt_nova_sugerencias', ALCOHOL = /monster|caguama|cerveza|modelo|michel|miche|hangover|squirt|beer|mix\b/;
function sugerir(items){
  const esTipo = (i, c) => CATEGORIA(i.categoria) === c;
  const falta = ['Bebidas', 'Botanas'].filter(c => !items.some(i => esTipo(i, c)));
  const tortas = items.filter(i => esTipo(i, 'Tortas')), ninos = tortas.length > 0 && tortas.every(i => /kids|nin[oa]/.test(norm(i.nombre)));
  const pool = catalogo().filter(p => falta.includes(p.c) && p.id !== 'sides' && p.id !== 'chips' && p.v.some(v => v.precio > 0) && !(ninos && ALCOHOL.test(norm(p.n + ' ' + p.v.map(v => v.label).join(' ')))));
  if (!pool.length) return null;
  let vistos = []; try { const x = JSON.parse(localStorage.getItem(CLAVE_SUG) || '[]'); if (Array.isArray(x)) vistos = x.filter(n => typeof n === 'string'); } catch (e) {}
  // Se quitan los ofrecidos hace poco; siempre queda por lo menos la mitad de donde escoger.
  const nuevos = pool.filter(p => !vistos.slice(0, Math.floor(pool.length / 2)).includes(p.n)), de = nuevos.length ? nuevos : pool;
  const p = de[Math.floor(Math.random() * de.length)];
  try { localStorage.setItem(CLAVE_SUG, JSON.stringify([p.n, ...vistos.filter(n => n !== p.n)].slice(0, 10))); } catch (e) {}
  const una = p.v.length === 1, l = una && !p.suelto ? sinPrecio(p.v[0].label).replace(/\s+/g, ' ') : '';
  const que = p.n + (l && !/^(?:bottle|can|bag|combo|precio base)\b/i.test(l) ? ', ' + l + ',' : '') + (una ? ' por ' : ' desde ') + corta$(Math.min(...p.v.map(v => v.precio)));
  const frases = ['¿te agrego ', '¿se te antoja ', '¿le sumamos '];
  return {p, t:'Antes de cerrar, ' + frases[Math.floor(Math.random() * frases.length)] + que + '?'};
}
const corta$ = n => money(n).replace(/\.00$/, '');
// El cierre. Cada llamada hace una sola pregunta; al contestarla se vuelve a llamar y sigue con lo que falte.
// Cómo se paga (solo en «comer aquí»). En el mostrador, el empleado cobra y con eso sale la orden, ya pagada. En el
// teléfono del cliente solo se anota con qué va a pagar: marcarla pagada es cosa del personal.
const METODOS = ['Efectivo', 'Tarjeta', 'Cash App', 'Zelle', 'Venmo'], DESPUES = 'Después', AL_RECOGER = 'Al recibir';
const YA_COBRE = /\b(?:ya\s+(?:lo\s+|la\s+)?(?:cobre|pago|pagaron|pague|esta\s+(?:cobrad[ao]|pagad[ao]))|cobrad[ao]|pagad[ao])\b/;
const pagoDichoEn = t => /\b(?:cobr\w*|pag\w*)\s+(?:despues|luego|al\s+final|mas\s+tarde)\b|^(?:despues|luego|al\s+final)$/.test(t) ? DESPUES
  : /\bcash\s*app\b/.test(t) ? 'Cash App' : /\bz(?:elle|ell?|eli)\b/.test(t) ? 'Zelle' : /\b[vb]e[nm]+o\b/.test(t) ? 'Venmo' : /\b(?:tarjeta|card|credito|debito)\b/.test(t) ? 'Tarjeta' : /\b(?:efectivo|cash)\b/.test(t) ? 'Efectivo' : '';
const enMostrador = () => hayStaff() && !esCliente();
const preguntaPago = () => (enMostrador() ? '¿Cómo te va a pagar' : '¿Cómo vas a pagar') + ': efectivo, tarjeta, Cash App, Zelle o Venmo?';
const porCobrarYa = () => M.serv === 'aqui' && enMostrador() && !!M.pago && M.pago !== DESPUES && !(M.pago === 'Tarjeta' && cargoAqui());
function cerrar(antes){
  M.meta = 0;
  antes = antes || ''; M.cobrado = 0;
  const items = cuenta().items;
  M.pide = '';
  if (pendientes.length) return decirNova('Antes de cerrar me falta un dato. ' + preguntaOpcion() + ' Si ya no la quieres, di «ninguna».');
  if (!items.length) return decirNova(CARRITO_VACIO);
  if (window.ttPedidoGrande && window.ttPedidoGrande()) return esGrande('');
  if (!ofrecio){ const g = sugerir(items); ofrecio = true; if (g){ ofreciendo = true; decirNova(g.t); ofrecida = g.p; return; } }
  ofreciendo = false;
  if (invitado()) return cerrarInvitado(antes);
  // Quien entró con su cuenta, o el personal.
  if (!nombreDeLaOrden() && !M.sinNombre){ M.pide = 'nombre'; return decirNova(antes + '¿A nombre de quién pongo la orden?'); }
  if (!M.serv && elegidoEnPagina() === 'domicilio') M.serv = 'domicilio';
  if (!M.serv){ M.pide = 'servicio'; return decirNova(antes + preguntaServicio()); }
  if (M.serv === 'domicilio'){
    if (!M.ubic && !M.dir && !M.otraDir){ const u = ubicacionGuardada(); if (u){ M.ubic = u; M.dir = u.direccion || ''; } }
    if (!M.ubic && !M.dir) return pedirDestino(antes);
  }
  if (esCliente() ? !telCompleto() : (M.serv === 'domicilio' && !telefonoDeLaOrden() && !M.sinTel)){ M.pide = 'tel'; return decirNova(antes + '¿Y un teléfono de contacto, por favor?'); }
  if (faltaPropina()){ M.pide = 'propina'; return decirNova(antes + preguntaPropina()); }
  if ((M.serv === 'aqui' || M.quierePagar && M.serv === 'llevar') && !M.pago){ M.pide = 'pago'; return decirNova(antes + preguntaPago()); }
  M.pide = 'confirma';
  // La orden completa se ve en pantalla (repasoEl); NOVA solo dice cuánto es y pregunta si está bien.
  decirNova(antes + 'Son ' + money(totalFinal()) + (envioDe() ? ' con el envío incluido' : '') + (M.pago && M.pago !== DESPUES ? (envioDe() ? ', con ' : ' con ') + M.pago : '') + '. ' + (porCobrarYa() ? '¿Ya cobraste?' : '¿Está correcta la orden que ves en pantalla?'));
}
// Cliente sin registro: lo menos posible. Cómo la quiere, cómo paga, y sus datos en un solo paso que ya la manda.
// Si ya ordenó en este aparato, NOVA usa su nombre y su teléfono y se salta los datos.
function cerrarInvitado(antes){
  if (!M.serv){ M.pide = 'servicio'; return decirNova(antes + preguntaServicio()); }
  const dom = M.serv === 'domicilio';
  if (dom){
    if (!M.ubic && !M.dir && !M.otraDir){ const u = ubicacionGuardada(); if (u){ M.ubic = u; M.dir = u.direccion || ''; } }
    if (!M.ubic && !M.dir) return pedirDestino(antes);
  }
  if (faltaPropina()){ M.pide = 'propina'; return decirNova(antes + preguntaPropina()); }
  if (!dom && !M.pago){ M.pide = 'pago'; return decirNova(antes + preguntaPago()); }
  const c = !M.otroTel && !telCompleto() && !M.sinTel && !nombreDeLaOrden() && conocidos()[0];
  if (c){ cuenta().telefono = c.tel; ponerNombre(c.nombre); antes += 'Qué gusto verte otra vez, ' + c.nombre + '. Si es para otra persona, dime su nombre. '; }
  const faltaTel = !telCompleto() && (dom || !M.sinTel), faltaNom = !nombreDeLaOrden() && !M.sinNombre;
  if (faltaTel && faltaNom){ M.pide = 'datos'; return decirNova(antes + (dom ? '¿Me das tu nombre y tu teléfono, por favor?' : 'Por último, tu nombre y tu teléfono, para avisarte y mandarte tu comprobante.')); }
  if (faltaTel){ M.pide = 'tel'; return decirNova(antes + (dom ? '¿Y un teléfono de contacto, por favor?' : '¿Y tu teléfono, para mandarte tu comprobante?')); }
  if (faltaNom){ M.pide = 'nombre'; return decirNova(antes + '¿A nombre de quién pongo la orden?'); }
  M.pide = 'confirma';
  decirNova(antes + 'Son ' + money(totalFinal()) + (dom ? ' con el envío incluido' : '') + (M.pago ? (dom ? ', con ' : ' con ') + M.pago : '') + '. ¿Está correcta la orden que ves en pantalla?');
}
// «Beto, 210 555 1234», «2105551234 a nombre de Beto»: los dos datos de una vez.
function datosDichos(texto){
  const tel = telefonoDicho(texto);
  let t = String(texto).replace(/\b(?:y\s+)?(?:(?:mi|el)\s+)?(?:n[uú]mero\s+de\s+)?(?:tel[eé]fono|celular|cel|n[uú]mero)(?:\s+(?:es|de\s+tel[eé]fono|telef[oó]nico))*(?:\s+(?:el|al))?(?=[\s:,]|$)/gi, ' ');
  if (tel) t = t.replace(/[+()\d-]+/g, ' ').replace(/(^|\s)(?:cero|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)(?=\s|$)/gi, ' ').replace(/(^|\s)(?:cero|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)(?=\s|$)/gi, ' ');
  t = t.replace(/^[\s,.;:]+|[\s,.;:]+$/g, '').replace(/^(?:y|al)\s+|\s+(?:y|al|el|y el|y mi)$/gi, '');
  const m = t.match(/a\s+nombre\s+de\s+(.+)$/i);
  return {tel, nombre:t.length < 2 ? '' : nombreDicho(m ? m[1] : t)};
}
// El paso de los datos, escrito: manda la orden de una vez, porque ya está completa a la vista.
function datosEl(){
  const dom = M.serv === 'domicilio', campo = (c, t, mas) => el('label', {}, el('span', {}, t), el('input', {name:c, type:c === 'tel' ? 'tel' : 'text', 'data-foco':c, maxlength:40, value:M.f && M.f[c] || '', oninput:e => { M.f = {...M.f, [c]:e.target.value}; }, onfocus:() => { if (continua || escuchando) soltarMicrofono(); }, ...mas}));
  return el('form', {class:'nvo-datos', novalidate:'', onsubmit:e => {
      e.preventDefault(); if (M.enviando) return;
      const f = e.target, nombre = f.nombre.value.trim(), tel = f.tel.value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
      if ((tel || dom) && tel.length !== 10) return decirNova(tel ? 'A ese teléfono le faltan o le sobran números: son 10.' : 'Para llevártela necesito tu teléfono, de 10 números.');
      chat.push({q:'yo', t:[nombre, tel && 'teléfono terminado en ' + tel.slice(-4)].filter(Boolean).join(', ') || 'Sin nombre ni teléfono'});
      if (tel) cuenta().telefono = tel; else M.sinTel = true;
      if (nombre) ponerNombre(nombreDicho(nombre)); else M.sinNombre = true;
      enviar();
    }},
    campo('nombre', 'Nombre (opcional)', {autocomplete:'given-name'}), campo('tel', dom ? 'Teléfono' : 'Teléfono (opcional)', {autocomplete:'tel-national', inputmode:'tel'}),
    dom && el('button', {type:'button', class:'nvo-op nvo-foto-datos', onclick:() => conCamara(ponerFoto)}, M.foto ? 'Foto lista. Cambiarla' : 'Agregar foto de tu entrada (opcional)'),
    el('button', {type:'submit', class:'nvo-op nvo-si'}, 'Mandar mi orden'));
}
// A dónde se lleva (solo a domicilio).
const GPS_PRECISO = 150; // metros
const puedeGps = () => !hayStaff() && !!navigator.geolocation;
function pedirDestino(antes){
  if (M.ubicando) return;
  M.pide = 'dir';
  decirNova((antes || '') + (puedeGps() ? '¿A dónde te la llevamos? El envío cuesta ' + money(Number(window.TT_ENVIO) || 5).replace('.00', '') + '. Toca «Mandar mi ubicación» para que el repartidor llegue directo, o dime la dirección.' : '¿A qué dirección la llevamos?'));
}
// El punto del GPS. El primero después de prender el GPS suele salir lejos: si no es exacto se vuelve a tomar.
const unPunto = nuevo => new Promise((ok, mal) => navigator.geolocation.getCurrentPosition(ok, mal, {enableHighAccuracy:true, timeout:12000, maximumAge:nuevo ? 0 : 15000}));
async function tomarGps(sigue_){
  let mejor = null;
  for (let n = 0; n < 3 && sigue_(); n++){
    let p; try { p = await unPunto(n > 0); } catch (e) { if (mejor) break; throw e; }
    if (!mejor || p.coords.accuracy < mejor.coords.accuracy) mejor = p;
    if (mejor.coords.accuracy <= GPS_PRECISO) break;
  }
  return mejor && {lat:mejor.coords.latitude, lng:mejor.coords.longitude, precision:Math.round(mejor.coords.accuracy || 0)};
}
const PORQUE_GPS = e => e && e.code === 1 ? 'Tu teléfono no me deja ver tu ubicación. Actívala en los permisos del navegador y vuelve a tocar el botón' : 'No pude tomar tu ubicación. Revisa que el GPS esté prendido y vuelve a tocar el botón';
// «Mandar mi ubicación», tocado o dicho.
async function usarGps(){
  if (M.ubicando || !puedeGps()) return;
  M.pide = ''; M.ubicando = true; const turno = ++M.turno, m = M;
  const sigo_ = () => M === m && M.ubicando && M.turno === turno && M.serv === 'domicilio';
  const sinGps = frase => { M.ubicando = false; M.gpsFallo = true; M.pide = 'dir'; decirNova(frase + ', o dime la dirección con número y calle.'); };
  decirNova('Tomando tu ubicación. Si tu teléfono pide permiso, toca «Permitir».');
  // Si el permiso se queda sin contestar, el navegador no avisa nunca: a los 20 segundos se pide la dirección.
  setTimeout(() => { if (sigo_()) sinGps(PORQUE_GPS()); }, 20000);
  let u; try { u = await tomarGps(sigo_); } catch (e) { if (sigo_()) sinGps(PORQUE_GPS(e)); return; }
  if (!sigo_()) return;
  if (!u || u.precision > GPS_PRECISO) return sinGps('Tu ubicación no salió exacta. Acércate a una ventana o sal un momento y vuelve a tocar el botón');
  const calle = await calleDe(u.lat, u.lng);
  if (!sigo_()) return;
  M.ubicando = false; M.ubic = {...u, compartidaEn:new Date().toISOString(), ...(calle ? {direccion:calle} : {})}; M.dir = calle;
  cerrar(calle ? 'Listo, te ubiqué en ' + calle + '. ' : 'Listo, ya tengo tu ubicación. ');
}
// Con la orden ya mandada: el cliente manda su punto (o lo actualiza) y le llega al repartidor en su tarjeta.
const conGps = o => { const u = (o.doc || {}).ubicacionCliente || {}; return !!(u.lat && u.lng && u.tipo !== 'direccion' && !u.aprox); };
const puedeUbicTarde = o => o.serv === 'domicilio' && deCliente(o) && puedeGps() && !!o.doc && !terminado(o.estado);
async function ubicTarde(o){
  if (o.ubicando) return;
  o.ubicando = true; pintar();
  const fin = t => { o.ubicando = false; if (sigo === o) decirNova(t); };
  let u; try { u = await tomarGps(() => sigo === o); } catch (e) { return fin(PORQUE_GPS(e) + '.'); }
  if (!u || u.precision > GPS_PRECISO) return fin('Tu ubicación no salió exacta. Acércate a una ventana o sal un momento, y vuelve a intentarlo.');
  // Lo que ya había dictado (número, departamento) se conserva junto al punto.
  const antes = (o.doc.ubicacionCliente || {}).direccion, calle = antes && !conGps(o) ? antes : await calleDe(u.lat, u.lng) || antes || '';
  try { const {db, F} = await conBase(); await F.updateDoc(F.doc(db, 'pedidos', o.id), {ubicacionCliente:{...u, compartidaEn:new Date().toISOString(), ...(calle ? {direccion:calle} : {})}}); }
  catch (e) { return fin('No pude mandar tu ubicación. Revisa tu conexión e intenta otra vez.'); }
  fin('Listo, el repartidor ya tiene tu ubicación exacta.');
}
// Una dirección dictada o escrita: se busca en el mapa (el mismo servicio que usa la app) para darle su punto al repartidor.
const parecido = (a, b) => { // 0 = iguales, 1 = nada que ver
  a = norm(a).replace(/[^a-z0-9]/g, ''); b = norm(b).replace(/[^a-z0-9]/g, ''); if (!a || !b) return 1;
  let p = Array.from({length:b.length + 1}, (_, k) => k);
  for (let i = 1; i <= a.length; i++){ const q = [i]; for (let k = 1; k <= b.length; k++) q[k] = Math.min(p[k] + 1, q[k - 1] + 1, p[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)); p = q; }
  return p[b.length] / Math.max(a.length, b.length);
};
// Busca la dirección dictada en los mapas libres. Regresa {punto} si está; {propone} si esa casa existe en una calle que
// suena casi igual («9019 Villahermosa» → «9019 Via Hermosa»); o el punto aproximado de la calle.
async function buscarDireccion(d){
  const pide = async u => { const c = new AbortController(), t = setTimeout(() => c.abort(), 5000); try { return await (await fetch(u, {signal:c.signal})).json(); } catch (e) { return null; } finally { clearTimeout(t); } };
  const cerca = (lat, lng) => lat > 28.6 && lat < 30.3 && lng > -99.4 && lng < -97.6;
  const [, num = '', resto = d] = d.match(/^\s*(\d+)[a-z]?\s+(.+)$/i) || [], zip = (resto.match(/\b78\d{3}\b/) || [''])[0], calle = resto.replace(/,.*$/, '').replace(/\s+(?:apt|apto|departamento|depa|unit|suite|unidad)\b.*$/i, '').replace(/\b78\d{3}\b/, '').trim();
  const nomi = q => pide('https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&countrycodes=us&q=' + encodeURIComponent(/san antonio|\btx\b|texas|\b78\d{3}\b/i.test(q) ? q : q + ', San Antonio, TX'));
  const foton = async q => (((await pide('https://photon.komoot.io/api?limit=5&lat=29.42&lon=-98.49&bbox=-99.4,28.6,-97.6,30.3&q=' + encodeURIComponent(q))) || {}).features || []).map(f => ({...(f.properties || {}), lng:f.geometry.coordinates[0], lat:f.geometry.coordinates[1]})).filter(f => cerca(f.lat, f.lng));
  let punto = null, contesto = false;
  const mira = async q => {
    const j = await nomi(q); if (Array.isArray(j)) contesto = true;
    const x = j && j[0], lat = x && parseFloat(x.lat), lng = x && parseFloat(x.lon);
    return cerca(lat, lng) ? {lat, lng, a:x.address} : null;
  };
  const x = await mira(num && calle ? num + ' ' + calle + (zip ? ', ' + zip : '') : d);
  if (x && (!x.a || (x.a.house_number === num && parecido(x.a.road, calle) < .5))) return {contesto:true, punto:{lat:x.lat, lng:x.lng}, zip:x.a && x.a.postcode};
  if (x) punto = {lat:x.lat, lng:x.lng, aprox:true};
  if (num && calle){
    const casa = l => l.filter(f => f.housenumber === num && f.street && parecido(f.street, calle) <= .4).sort((a, b) => (b.postcode === zip) - (a.postcode === zip) || parecido(a.street, calle) - parecido(b.street, calle))[0];
    let c = casa(await foton(num + ' ' + calle + (zip ? ' ' + zip : '')));
    if (!c){ // la calle se oyó pegada: primero se buscan las que suenan igual y luego el número en cada una
      const calles = [...new Set((await foton(calle)).map(f => f.street || f.name).filter(n => n && parecido(n, calle) <= .4))].slice(0, 3);
      for (const n of calles){ c = casa(await foton(num + ' ' + n)); if (c) break; }
      if (!punto && calles.length){ const f = (await foton(calles[0]))[0]; if (f) punto = {lat:f.lat, lng:f.lng, aprox:true}; }
    }
    if (c) return {contesto:true, propone:{lat:c.lat, lng:c.lng, calle:c.street, texto:num + ' ' + c.street + (c.postcode ? ', ' + c.postcode : '')}, punto};
    if (!punto){ const y = await mira(calle); if (y) punto = {lat:y.lat, lng:y.lng, aprox:true}; }
  }
  return {contesto, punto};
}
function ponerDireccion(d, punto){
  M.pide = ''; M.dir = d; M.ubic = {...(punto || {}), direccion:d, tipo:'direccion', compartidaEn:new Date().toISOString()};
  cerrar('Anotado. ');
}
async function conDireccion(d){
  M.pide = ''; M.dir = d; const m = M, b = await buscarDireccion(d);
  if (M !== m || M.serv !== 'domicilio') return;
  if (b.propone && parecido(b.propone.calle, d.replace(/^\s*\d+\s+/, '').replace(/,.*$/, '')) === 0) return ponerDireccion(b.propone.texto, {lat:b.propone.lat, lng:b.propone.lng});
  if (b.propone && M.dirNo !== norm(d)){
    M.dirProp = {dijo:norm(d), ...b.propone, texto:b.propone.texto + (d.match(/[\s,]+((?:apt|apto|departamento|depa|unit|suite|unidad)\b.*)$/i) ? ', ' + RegExp.$1 : '')};
    M.pide = 'dirsi'; M.dir = ''; return decirNova('¿Es ' + M.dirProp.texto + '?');
  }
  if (!b.punto && b.contesto && !M.dirRepite){ M.dirRepite = true; M.pide = 'dir'; M.dir = ''; return decirNova('No encontré esa dirección en el mapa. ¿Me la repites, con número y calle?'); }
  ponerDireccion(d + (b.zip && !/\b78\d{3}\b/.test(d) ? ', ' + b.zip : ''), b.punto);
}
function direccionSi(){ const p = M.dirProp; if (p) ponerDireccion(p.texto, {lat:p.lat, lng:p.lng}); }
function direccionNo(){ M.dirNo = (M.dirProp || {}).dijo; M.dirProp = null; M.pide = 'dir'; decirNova('Va. Dímela otra vez, con número y calle.'); }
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
// La gente no dice «quita la coca» a secas: dice «oh, perdón, ¿me puedes quitar…?», «ya no quiero…», «quítame una».
// El arranque de cortesía se tolera; lo que sigue al verbo dice qué quitar.
const ARRANQUE = '(?:(?:oh|ay|oye|perdon|perdona|disculpa|disculpame|nova|por favor|porfa|no|mejor|ya|pues|entonces|y|si)\\s+)*';
const QUITA_V = '(?:quita(?:rmel[ao]s?|mel[ao]s?|rl[ao]s?|l[ao]s?|rme|rle|me|le|r|s)?|quites|elimina(?:l[ao]s?|me|r|s)?|borra(?:l[ao]s?|me|r|s)?|saca(?:l[ao]s?|me|r|s)?|cancela(?:l[ao]s?|me|r|s)?|retira(?:l[ao]s?|me|r|s)?|ya\\s+no\\s+quiero)';
const PIDE_P = '(?:(?:me\\s+)?(?:puedes|podrias|puede|podria)\\s+|(?:quiero|quisiera|necesito)\\s+|me\\s+)?';
const QUITA = new RegExp('^' + ARRANQUE + PIDE_P + '(?:' + QUITA_V + '|sin)(?:\\s+(.+))?$');
// Un «quita…» de verdad (no el «sin» de «sin nombre» o «sin cebolla»).
const QUITA_CLARO = new RegExp('^' + ARRANQUE + PIDE_P + QUITA_V + '(?:\\s|$)');
// «¿Puedes enviar mi orden?», «manda mi orden a la cocina», dicho a media orden: es pedir el cierre.
const PIDE_MANDAR = new RegExp('^' + ARRANQUE + '(?:(?:' + SI_P + '|' + TODO_P + ')\\s+)*' + MANDA_P + COLA_P + '$');
// Cuántas pide quitar: el número que diga («dos», «una de las…»); sin número, «las/todas» son todas y si no, una.
const cuantas = (seg, hay) => { for (const w of seg.split(' ')){ if (w !== 'a' && NUMS[w]) return NUMS[w]; if (/^\d+$/.test(w)) return Math.min(+w, 20) || 1; } return /\b(?:tod[ao]s?|l[ao]s)\b/.test(seg) ? hay : 1; };
// Regresa null si la frase no pide quitar nada; {duda:true} si lo pide pero no se alcanza qué; o lo que hizo.
function quitarDicho(texto, CAT){
  const m = limpio(texto).match(QUITA); if (!m) return null;
  const todo = (m[1] || '').replace(/\b(?:por favor|porfa|gracias|nova)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const corte = todo.search(/\s(?:y\s+)?(?:pero\s+)?(?:agrega(?:me)?|pon(?:me|le)?|dame|quiero|mejor|cambia(?:la|lo)?\s+por|en\s+su\s+lugar)\b/);
  const quitar = corte < 0 ? todo : todo.slice(0, corte), resto = corte < 0 ? '' : todo.slice(corte).replace(/^\s*(?:y\s+)?(?:pero\s+)?/, '');
  const c = cuenta(), hechos = [], noHay = []; let entendio = false;
  const saca = (de, n) => { const fuera = de.slice(-n); for (const i of fuera) c.items.splice(c.items.indexOf(i), 1); return fuera.length; };
  const nombreDe = i => sinNumero(i.nombre);
  for (const seg of (quitar || 'eso').split(/\s+y\s+/).filter(Boolean)){
    const p = CAT.find(x => x.kw.test(seg));
    if (p){
      entendio = true;
      let mios = c.items.filter(i => p.suelto ? i.variante === p.v[0].label : (i.id === p.id || norm(nombreDe(i)) === norm(p.n)));
      if (!mios.length){ noHay.push(p.n); continue; }
      // «La original doble»: si dijo la opción y lleva de esa, se quita esa y no otra.
      const vi = p.v.length > 1 ? opcion(p, seg.replace(p.kw, ' ')) : null;
      if (vi != null){ const deEsa = mios.filter(i => i.variante === p.v[vi].label); if (deEsa.length) mios = deEsa; }
      hechos.push(saca(mios, cuantas(seg, mios.length)) + ' ' + p.n);
    } else if (/^(?:(?:la|el|las|una?|uno|dos|tres|cuatro)\s+)*(?:sencill|dobl|tripl)\w*$/.test(seg)){
      // «La sencilla»: la que lleva de ese tamaño.
      entendio = true; const mios = c.items.filter(i => { const x = esTorta(i) && CAT.find(p => p.id === i.id || norm(nombreDe(i)) === norm(p.n)), v = x && x.v.length > 1 ? opcion(x, seg) : null; return v != null && x.v[v].label === i.variante; });
      if (!mios.length){ noHay.push('una ' + seg.replace(/^(?:(?:la|el|las|una?|uno)\s+)+/, '')); continue; }
      const nom = nombreDe(mios[mios.length - 1]), k = saca(mios, cuantas(seg, mios.length)); hechos.push(k + ' ' + nom);
    } else if (/\btortas?\b/.test(seg)){
      entendio = true; const mios = c.items.filter(esTorta);
      if (!mios.length){ noHay.push('tortas'); continue; }
      const k = saca(mios, cuantas(seg, mios.length)); hechos.push(k + (k === 1 ? ' torta' : ' tortas'));
    } else if (/^(?:(?:l[ao]s?|el)\s+)?(?:ultim[ao]s?|eso|es[ae]|est[ae]|anterior)\b|^lo\s+que\s+(?:acabo|acabas|te\s+acabo)\b/.test(seg)){
      entendio = true;
      if (!c.items.length){ noHay.push(''); continue; }
      hechos.push('1 ' + nombreDe(c.items.pop()));
    } else if (/^(?:(?:l[ao]s?|el|un[ao]?|unos|unas|dos|tres|cuatro|cinco|\d+)\s*)+$/.test(seg) && new Set(c.items.map(i => i.id + '|' + nombreDe(i))).size === 1){
      // «Quítame una»: si en la orden solo hay una clase de producto, es de ese.
      entendio = true; const nom = nombreDe(c.items[0]); hechos.push(saca(c.items.slice(), cuantas(seg, c.items.length)) + ' ' + nom);
    }
  }
  if (!entendio) return {duda:true, dicho:'', resto:''};
  pintarCarrito();
  return {dicho:(hechos.length ? 'Listo, quité ' + lista(hechos) + '. ' : '') + (noHay.length ? (noHay[0] ? 'No llevas ' + lista(noHay) + ' en tu orden. ' : 'Tu carrito ya está vacío. ') : ''), resto};
}
// Lo que lleva la orden en este momento, para decirlo: «2 Original Torta Tortuga triple, sin cebolla y 1 Mexican Coke».
const loQueLleva = () => lista(resumen());
// Con el «sí», NOVA manda la orden con el mismo envío de la página (mismas reglas, mismo ticket). Si hay varias
// cuentas con productos no la manda sola: abre el carrito para que la persona decida qué enviar.
async function enviar(cobrada){
  if (M.enviando) return;
  M.cobrado = cobrada && porCobrarYa() ? totalFinal() : 0;
  if (!cuenta().items.length || pendientes.length) return cerrar('');
  M.pide = ''; envolver();
  const CS = window._cuentasSys, conCosas = CS ? CS.cuentas.filter(c => c.items.length) : [];
  if (typeof window.enviarTodasLasCuentas !== 'function' || conCosas.length !== 1) return abrirCarrito();
  M.enviando = true; soltarMicrofono();
  const m = M;
  if (!M.cobrado && enMostrador()) M.pago = M.pago && DESPUES;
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
    const c = cuenta(), mia = M.serv && (M.enviando || c.items.some(i => i.porNova));
    M.total = c.items.length ? totalFinal() : 0; // lo que NOVA dirá al confirmar: el total tal como sale en este envío
    if (mia) c.novaEntrega = {platica:chat.slice(-60).map(m => (m.q === 'yo' ? 'Cliente: ' : 'NOVA: ') + m.t).join('\n'), servicio:SERVICIO[M.serv], ubicacion:M.serv === 'domicilio' ? M.ubic : null, direccion:M.serv === 'domicilio' ? M.dir : '', foto:M.serv === 'domicilio' ? M.foto : '',
      // Si el total cambió después de cobrar, ya no se da por cobrada.
      pago:M.pago && M.pago !== DESPUES ? {metodo:M.pago, cobrado:M.cobrado > 0 && M.cobrado === totalFinal(), cobradoPor:leer('tt_cajero_nombre') || leer('tt_emp_nombre') || ''} : null};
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
// Cuando el personal registra el cobro, NOVA avisa «Pago confirmado» y arma el comprobante en imagen.
const PASOS = {NUEVO:'Recibida', EN_COCINA:'En preparación', LISTO:'Lista', EN_CAMINO:'En camino', ENTREGADO:'Entregada'};
const claveDe = e => { const t = String(e || '').toLowerCase(); return t.includes('cancel') ? 'CANCELADO' : t.includes('entreg') ? 'ENTREGADO' : t.includes('camino') ? 'EN_CAMINO' : t.includes('listo') || t.includes('lista') ? 'LISTO' : (t.includes('prepar') || t.includes('cocina')) ? 'EN_COCINA' : 'NUEVO'; };
const terminado = k => k === 'ENTREGADO' || k === 'CANCELADO';
// Ya no hay nada que esperar de la orden: se canceló, o está entregada y cobrada. Una entregada sin cobrar se sigue
// escuchando, para dar el comprobante cuando el repartidor registre el cobro.
const cerrada = o => o.estado === 'CANCELADO' || (o.estado === 'ENTREGADO' && o.pagada);
const numero = o => parseInt(o.ticket, 10) || o.ticket;
let sigo = null; // {id, ticket, serv, estado, pagada, repartidor, fallo, fin, doc, tarjeta, ref, abrio, usoPrueba, pregunta, regreso, firma, comp, t, callada, chica, conNova}
let visor = false, visorDesde = ''; // el comprobante abierto en grande, y desde dónde se abrió (para devolver el foco)
function fraseDe(o){
  const dom = o.serv === 'domicilio';
  return ({NUEVO:'Recibimos tu orden.', EN_COCINA:'Tu orden se está preparando.', LISTO:dom ? 'Tu orden está lista y espera a su repartidor.' : o.serv === 'aqui' ? 'Tu orden está lista.' : 'Tu orden está lista. Pasa por ella.',
    EN_CAMINO:'Tu orden va en camino' + (o.repartidor ? ' con ' + o.repartidor : '') + '.', ENTREGADO:'Orden entregada. ¡Buen provecho!', CANCELADO:'Esta orden se canceló.'})[o.estado];
}
// La misma conexión a la base que ya abrió la página (no se inicia otra).
let base = null;
const conBase = () => base || (base = Promise.all([import(new URL('firebase-config.js', AQUI).href), import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js')]).then(([c, F]) => ({db:c.db, F})).catch(e => { base = null; throw e; }));
// La orden que NOVA sigue se anota en el aparato por 6 horas: si la página se recarga —pasa al ir a pagar en otra
// pestaña— NOVA la retoma donde iba. Solo se guarda el id del pedido, su número y en qué paso del pago va.
const CLAVE_SIGO = 'tt_nova_pedido', HORAS_SIGO = 6;
function recordar(){
  try {
    if (!sigo || sigo.estado === 'CANCELADO') return localStorage.removeItem(CLAVE_SIGO);
    localStorage.setItem(CLAVE_SIGO, JSON.stringify({id:sigo.id, ticket:sigo.ticket, serv:sigo.serv, deCliente:!!sigo.deCliente, tarjeta:sigo.tarjeta, forma:sigo.forma, tipoT:sigo.tipoT || '', envio:!!sigo.envio, ref:sigo.ref, abrio:sigo.abrio, usoPrueba:sigo.usoPrueba, chica:!!sigo.chica, t:sigo.t}));
  } catch (e) {}
}
// «retoma» trae lo guardado en el aparato: en ese caso NOVA no saluda ni abre el panel (salvo a medio pago).
function seguir(o, retoma){
  dejarDeSeguir();
  const yo = sigo = {...o, estado:'NUEVO', pagada:!!o.cobrada, repartidor:'', fallo:false, fin:null, doc:null, tarjeta:'', forma:o.metodo || '', envio:false, copiado:false, ref:'', abrio:false, usoPrueba:false, pregunta:false, regreso:0, firma:'', comp:null, chica:false, t:Date.now(), ...(retoma || {}), callada:!!retoma};
  recordar();
  if (retoma){ if (pagoAqui && (yo.tarjeta === 'abierto' || yo.tarjeta === 'espera')) abierta = true; pintar(); }
  else {
    // Si ya se acordó cómo se paga, no se vuelve a preguntar; con tarjeta se pasa directo a la guía.
    const guia = pagoAqui && o.metodo === 'Tarjeta' && !o.cobrada, ofrece = (pagoAqui || !enMostrador()) && !o.metodo && !o.cobrada;
    if (pagoAqui && o.metodo && !guia) yo.tarjeta = 'no';
    abierta = true; yo.pregunta = ofrece;
    // Se dice cuánto es, y al cliente se le pregunta cómo la quiere pagar (todas las formas por igual).
    const son = o.total ? ' Son ' + money(o.total) + (o.cobrada ? ' y ya quedó pagada con ' + o.metodo + '.' : o.metodo ? ', se paga con ' + o.metodo + '.' : ofrece ? '.' : ' y se paga al recibirla.') : '';
    decirNova('Listo. Tu orden número ' + numero(yo) + ' ya está en cocina.' + son + ' Aquí mismo te aviso cómo va.' + (ofrece ? ' ' + PREGUNTA_FORMA : ''));
  }
  if (!retoma && pagoAqui && o.metodo === 'Tarjeta' && !o.cobrada) elegirTarjeta();
  conBase().then(({db, F}) => {
    if (sigo !== yo) return;
    yo.fin = F.onSnapshot(F.doc(db, 'pedidos', yo.id), snap => {
      if (sigo !== yo) return;
      // Un pedido retomado que ya no existe (se borró o se archivó) se olvida. Pero solo si lo dice el servidor: sin
      // conexión, el aparato contesta de memoria «no lo tengo», y eso no quiere decir que el pedido ya no exista.
      if (!snap.exists()){ if (yo.callada && !(snap.metadata && snap.metadata.fromCache)){ dejarDeSeguir(); pintar(); } return; }
      const p = snap.data(), estado = claveDe(p.estado), pagada = p.estadoPago === 'Pagado', repartidor = String(p.repartidorNombre || '').replace(/[<>&"']/g, ' ').slice(0, 40) || yo.repartidor;
      // Lo que cambia el comprobante: si el personal corrige el cobro, la imagen se vuelve a armar (o se retira).
      const firma = pagada ? JSON.stringify([p.metodoPagoReal, p.total, p.items, p.cobradoEn, p.cliente, !!(p.pagoTarjeta && p.pagoTarjeta.prueba)]) : '';
      const primera = !yo.doc, callada = yo.callada, cambio = estado !== yo.estado, pago = pagada && !yo.pagada;
      yo.fallo = false; yo.callada = false; yo.doc = p;
      // El personal revisó y el pago no aparece: vuelven los datos para pagar.
      if (p.pagoNoLlego && !p.pagoAvisado && !pagada && (yo.envio || yo.tarjeta === 'espera')){
        yo.envio = false; if (yo.tarjeta === 'espera') yo.tarjeta = 'abierto'; recordar(); abierta = true;
        decirNova('El personal todavía no ve tu pago' + (yo.forma ? ' con ' + yo.forma : '') + '. Revisa que se haya enviado y vuelve a avisar, o cambia la forma de pago.');
      }
      if (!primera && !cambio && pagada === yo.pagada && repartidor === yo.repartidor && firma === yo.firma) return;
      Object.assign(yo, {estado, pagada, repartidor});
      if (estado === 'CANCELADO'){ recordar(); if (callada){ dejarDeSeguir(); return pintar(); } }
      if (firma !== yo.firma){ yo.firma = firma; soltarComprobante(yo); if (pagada) prepararComprobante(yo); }
      if (pagada) yo.pregunta = false;
      if (!yo.comp) visor = false;
      if (cerrada(yo) && yo.fin){ yo.fin(); yo.fin = null; }
      const dice = [], aMedioPago = yo.tarjeta === 'abierto' || yo.tarjeta === 'espera';
      if (cambio && !callada) dice.push('Orden número ' + numero(yo) + '. ' + fraseDe(yo));
      if (pago && (!callada || aMedioPago)) dice.push('Pago confirmado. Aquí tienes tu comprobante: guárdalo o compártelo.');
      if (dice.length){ abierta = true; decirNova(dice.join(' ')); } else pintar();
      // Entregada y pagada: ya no hay nada pendiente. El panel se quita solo y la orden queda en «Órdenes tomadas».
      if (estado === 'ENTREGADO' && pagada && !yo.aProposito){
        const espera_ = window.__cierreRapido || 5000, quita = () => { if (sigo !== yo) return; if (visor) return void setTimeout(quita, espera_); dejarDeSeguir(); const b = document.getElementById('btn-cerrar-confirmacion'); if (b) b.click(); pintar(); };
        if (callada) quita(); else setTimeout(quita, espera_);
      }
    }, () => { if (sigo === yo){ yo.fallo = true; pintar(); } });
  }).catch(() => { if (sigo === yo){ yo.fallo = true; pintar(); } });
}
function dejarDeSeguir(){ if (sigo){ if (sigo.fin) try { sigo.fin(); } catch (e) {} soltarComprobante(sigo); } sigo = null; visor = false; recordar(); }
// Al abrir la página: si el aparato tiene anotada una orden reciente, NOVA la retoma. Lo guardado se revisa antes de
// usarse (es texto que cualquiera con el aparato pudo cambiar): un id que no parezca de pedido se descarta.
function retomar(){
  let g = null; try { g = JSON.parse(localStorage.getItem(CLAVE_SIGO) || 'null'); } catch (e) {}
  const edad = g ? Date.now() - Number(g.t) : NaN;
  if (!g || typeof g.id !== 'string' || !/^[A-Za-z0-9_-]{3,40}$/.test(g.id) || !(edad >= 0 && edad < HORAS_SIGO * 3600e3)){ try { localStorage.removeItem(CLAVE_SIGO); } catch (e) {} return; }
  seguir({id:g.id, ticket:String(g.ticket || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12), serv:['aqui', 'llevar', 'domicilio'].includes(g.serv) ? g.serv : 'llevar'},
    {tarjeta:['guia', 'abierto', 'espera', 'no'].includes(g.tarjeta) ? g.tarjeta : '', forma:[...METODOS, AL_RECOGER].includes(g.forma) ? g.forma : '', tipoT:['credito', 'debito'].includes(g.tipoT) ? g.tipoT : '', envio:g.envio === true, deCliente:g.deCliente === true, ref:String(g.ref || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60), abrio:g.abrio === true, usoPrueba:g.usoPrueba === true, chica:g.chica === true, t:Number(g.t)});
}
window.addEventListener('tt:pedido-enviado', e => {
  const d = (e && e.detail) || {}, serv = M.serv || (d.tipo === 'domicilio' ? 'domicilio' : d.tipoServicio === 'Comer aquí' ? 'aqui' : 'llevar'), tot = M.total, metodo = M.pago === DESPUES ? '' : M.pago, cobrada = M.cobrado > 0 && M.cobrado === M.total;
  const conNova = !!M.enviando; // la mandó NOVA (y no el botón «Enviar» del carrito)
  if (FRENTE && d.id && window._clienteActivo && !hayStaff()) conocer(window._clienteActivo.telefono, window._clienteActivo.nombre);
  window._ajustesDinero = {}; // la propina y el descuento eran de la orden que ya salió
  M = nuevoM(); ofrecio = ofreciendo = pideNota = false; pendientes = []; ultimos = []; ofrecida = null;
  if (d.id) guardarTomada(String(d.id));
  if (d.id) seguir({id:String(d.id), ticket:String(d.ticket || '').replace(/^#+/, ''), serv, total:tot, conNova, metodo, cobrada, deCliente:FRENTE || esCliente()});
});

// ───────── «Órdenes tomadas» ─────────
// El cliente ve solo las que se hicieron en su aparato (se anota el número del pedido, no sus datos). El personal ve
// todas las que NOVA tomó hoy, de cualquier teléfono. El estado y el pago salen en vivo de la base.
const CLAVE_TOMADAS = 'tt_nova_tomadas', HORAS_TOMADAS = 24;
let verTomadas = false, tomadas = null, tomadaAbierta = '', sueltaTomadas = [];
function misTomadas(){ try { const x = JSON.parse(localStorage.getItem(CLAVE_TOMADAS) || '[]'); return Array.isArray(x) ? x.filter(o => o && /^[A-Za-z0-9_-]{3,40}$/.test(o.id) && Date.now() - o.t < HORAS_TOMADAS * 3600e3) : []; } catch (e) { return []; } }
function guardarTomada(id){ try { localStorage.setItem(CLAVE_TOMADAS, JSON.stringify([{id, t:Date.now()}, ...misTomadas().filter(o => o.id !== id)].slice(0, 15))); } catch (e) {} }
function cerrarTomadas(){ verTomadas = false; sueltaTomadas.forEach(f => { try { f(); } catch (e) {} }); sueltaTomadas = []; tomadas = null; tomadaAbierta = ''; pintar(); }
function abrirTomadas(){
  sueltaTomadas.forEach(f => { try { f(); } catch (e) {} }); sueltaTomadas = [];
  verTomadas = true; abierta = true; tomadas = null; soltarMicrofono(); pintar();
  const mapa = new Map(), pinta = () => { tomadas = [...mapa.values()].sort((a, b) => String(b.tomadaEn || '').localeCompare(String(a.tomadaEn || ''))); if (verTomadas) pintar(); };
  conBase().then(({db, F}) => {
    if (!verTomadas) return;
    const mias = () => { const l = misTomadas(); if (!l.length) return pinta(); for (const o of l) sueltaTomadas.push(F.onSnapshot(F.doc(db, 'pedidos', o.id), s => { if (s.exists()) mapa.set(o.id, {...s.data(), id:o.id}); else mapa.delete(o.id); pinta(); }, pinta)); };
    if (FRENTE || !hayStaff()) return mias();
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    sueltaTomadas.push(F.onSnapshot(F.query(F.collection(db, 'pedidos'), F.orderBy('creado', 'desc'), F.limit(150)), q => { mapa.clear(); q.docs.forEach(s => { const p = s.data(); if (p.tomadaPor === 'NOVA' && Date.parse(p.tomadaEn || '') >= hoy.getTime()) mapa.set(s.id, {...p, id:s.id}); }); pinta(); }, () => mias()));
  }).catch(pinta);
}
function tomadasEl(){
  const l = tomadas, C = window.TTCobros, cobrada = p => p.estadoPago === 'Pagado', txt = v => String(v == null ? '' : v), hora = p => { const d = new Date(p.tomadaEn || ''); return isNaN(d) ? '' : d.toLocaleTimeString('es-US', {hour:'numeric', minute:'2-digit'}); };
  return el('div', {class:'nvo-ordenes', role:'region', 'aria-label':'Órdenes tomadas'},
    el('div', {class:'nvo-ot-t'}, el('b', {}, 'Órdenes tomadas'), el('button', {type:'button', class:'nvo-op nvo-volver', onclick:cerrarTomadas}, 'Volver')),
    !l ? el('p', {class:'nvo-ot-n'}, 'Buscando tus órdenes…') : !l.length ? el('p', {class:'nvo-ot-n'}, 'Todavía no hay órdenes. Aquí van a aparecer las que tome NOVA.')
      : el('p', {class:'nvo-ot-n'}, l.length + (l.length === 1 ? ' orden' : ' órdenes') + ', ' + l.filter(p => !cobrada(p) && claveDe(p.estado) !== 'CANCELADO').length + ' por pagar'),
    (l || []).map(p => {
      const k = claveDe(p.estado), abierta_ = tomadaAbierta === p.id, folio = C ? C.folio(p) : '#' + txt(p.folioStr);
      return el('div', {class:'nvo-ot-c'},
        el('button', {type:'button', class:'nvo-ot', 'aria-expanded':String(abierta_), onclick:() => { tomadaAbierta = abierta_ ? '' : p.id; pintar(); }},
          el('span', {}, el('b', {}, folio.replace(/^#T-/, '#') + ' ' + txt(p.cliente).slice(0, 40)), el('small', {}, [hora(p), txt(p.tipoServicio)].filter(Boolean).join(', '))),
          el('span', {class:'nvo-ot-d'}, el('b', {}, txt(p.total)), el('small', {class:k === 'CANCELADO' ? 'mal' : ''}, k === 'CANCELADO' ? 'Cancelada' : PASOS[k] || txt(p.estado)), k !== 'CANCELADO' && el('small', {class:cobrada(p) ? 'bien' : 'falta'}, cobrada(p) ? 'Pagada' + (p.metodoPagoReal ? ' con ' + txt(p.metodoPagoReal) : '') : 'Por pagar'))),
        abierta_ && el('div', {class:'nvo-ot-x'},
          (Array.isArray(p.itemsData) ? p.itemsData : []).map(i => el('div', {}, txt(i.nombre).replace(/^\s*\d+\.\s*/, '') + ((i.modificaciones || []).length ? ', ' + i.modificaciones.join(', ') : ''))),
          p.platicaNova && el('div', {class:'nvo-ot-p'}, txt(p.platicaNova).split('\n').map(r => el('div', {class:/^Cliente:/.test(r) ? 'c' : ''}, r))),
          (FRENTE || !hayStaff()) && el('button', {type:'button', class:'nvo-op nvo-si nvo-ot-ver', onclick:() => { const serv = p.tipoServicio === 'Domicilio' ? 'domicilio' : p.tipoServicio === 'Comer aquí' ? 'aqui' : 'llevar'; cerrarTomadas(); seguir({id:p.id, ticket:folio.replace(/^#/, '').replace(/^T-/, ''), serv}, {deCliente:true, aProposito:true, forma:METODOS.includes(p.metodoPago) ? p.metodoPago : ''}); }}, cobrada(p) ? 'Ver comprobante' : 'Ver y pagar'),
          !FRENTE && hayStaff() && el('a', {class:'nvo-op nvo-ot-ir', href:'pages/mis-pedidos.html'}, 'Abrir Mis pedidos')));
    }));
}
// ───────── «Nueva orden» ─────────
// El botón deja la plática en limpio. Si hay productos sin mandar, primero pregunta: borrarlos no tiene regreso.
function botonNueva(){
  if (verTomadas) cerrarTomadas();
  if (M.enviando) return;
  if (cuenta().items.length || pendientes.length){ M.pide = 'borrar'; abierta = true; return decirNova('¿Borro lo que llevas y empezamos otra?'); }
  enLimpio();
}
function enLimpio(){
  cuenta().items.length = 0; if (window._ajustesDinero) delete window._ajustesDinero[cuenta().id]; pintarCarrito();
  M = nuevoM(); ofrecio = ofreciendo = pideNota = false; pendientes = []; ultimos = []; ofrecida = null; tropiezos = 0; siguenOCierran = dudaQuita = false; chat = [];
  nuevaOrden(true);
}
// ───────── La siguiente venta ─────────
// La orden que NOVA sigue no debe estorbar la siguiente: su tarjeta se encoge a un renglón (número, estado y pago)
// que se abre con un toque. Pasa con «Nueva orden» (el botón del aviso de la página, o dicho a NOVA) y sola, al
// agregar el primer producto de otra orden. NOVA la sigue escuchando y avisando igual.
const NUEVA_ORDEN = /^(?:(?:oye|nova|por favor|porfa|ok|okay|bueno|ahora|y)\s+)*(?:(?:quiero|quisiera|voy a|vamos a|puedo|puedes|me puedes)\s+)?(?:(?:hacer|pedir|ordenar|tomar|tomarme|empezar|iniciar|abrir)\s+)?(?:(?:una|otra)\s+)?(?:nueva\s+(?:orden|venta|cuenta)|otra\s+(?:orden|venta)|(?:orden|venta)\s+nueva)(?:\s+(?:por favor|porfa|nova))*$/;
function encoger(si, foco){
  if (!sigo) return;
  sigo.chica = !!si; if (si) sigo.pregunta = false;
  recordar(); pintar();
  if (foco && raiz){ const b = raiz.querySelector(si ? '.nvo-vivo-abre' : '.nvo-vivo-encoge'); if (b) b.focus(); }
}
function nuevaOrden(dicho){
  if (sigo){ sigo.chica = true; sigo.pregunta = false; recordar(); }
  // La orden anterior se mandó a mano desde el carrito: el panel de NOVA se quita de encima del menú.
  if (!dicho && sigo && !sigo.conNova) return mostrar(false);
  if (!dicho && !abierta) return pintar();
  decirNova('Claro. ¿Qué te preparo?');
}
window.addEventListener('tt:nueva-orden', () => nuevaOrden(false));

// ───────── Cómo se paga la orden que ya salió ─────────
// Al cliente se le muestran todas las formas por igual. Cash App, Zelle y Venmo se envían desde su propia app: aquí se le dan
// los datos y el total, y él avisa que ya lo envió. Avisar NO la marca pagada: eso lo confirma el personal, en Caja,
// cuando ve llegar el dinero. Son los mismos datos de «infoContent» en app.js: si cambian, se cambian en los dos.
const PREGUNTA_FORMA = '¿Cómo quieres pagarla: efectivo, tarjeta, Cash App, Zelle o Venmo?';
const CUENTAS = {
  'Cash App':{dato:'$danielgomez1983', copia:'$danielgomez1983', liga:n => 'https://cash.app/$danielgomez1983/' + n.toFixed(2)},
  Zelle:{dato:'210-771-3679', copia:'2107713679', dueno:'Daniel Mata'},
  Venmo:{dato:'@danielgomez1983', copia:'@danielgomez1983', liga:(n, o) => 'https://venmo.com/danielgomez1983?txn=pay&amount=' + n.toFixed(2) + '&note=' + encodeURIComponent('orden ' + o.ticket)},
};
const FORMA_SUB = {Efectivo:'Al recibir', Tarjeta:'', 'Cash App':'En tu app', Zelle:'En tu banco', Venmo:'En tu app'};
const puedePagar = o => porPagar(o) && !o.fallo && (pagoAqui || !enMostrador());
// A domicilio el envío se suma cuando un repartidor toma la orden: antes de eso el total todavía no es el final.
const faltaEnvio = o => o.serv === 'domicilio' && !!o.doc && !o.doc.repartidorId && !(Number(o.doc.cargoServicio) > 0); // las órdenes nuevas ya lo traen
const anotarPago = (o, datos) => conBase().then(({db, F}) => F.updateDoc(F.doc(db, 'pedidos', o.id), datos)).catch(() => {});
function elegirForma(m){
  const o = sigo; if (!puedePagar(o)) return;
  o.envio = o.copiado = o.abrioApp = false; o.forma = m; o.tipoT = '';
  if (m === 'Tarjeta' && cargoAqui()) return preguntaTipo(o);
  if (m === 'Tarjeta' && pagoAqui) return elegirTarjeta();
  o.pregunta = false; o.tarjeta = 'no'; recordar(); abierta = true;
  anotarPago(o, {metodoPago:m, pagoAvisado:null});
  const t = totalDe(o), son = t ? money(t) : 'el total';
  decirNova(!CUENTAS[m] ? 'Va, ' + (m === 'Efectivo' ? 'en efectivo' : 'con tarjeta') + '. Pagas ' + son + ' al recibir tu orden.'
    : faltaEnvio(o) ? 'Va, con ' + m + '. Falta sumar el envío: en cuanto un repartidor tome tu orden, aquí te salen el total y los datos.'
    : 'Va, con ' + m + '. Aquí están los datos: envía ' + son + ' y luego toca «Ya envié el pago».');
}
function cambiarForma(){
  const o = sigo; if (!puedePagar(o)) return;
  o.forma = o.tarjeta = ''; o.envio = o.copiado = o.abrioApp = false; o.pregunta = true; recordar(); abierta = true;
  decirNova('Claro. ' + PREGUNTA_FORMA);
}
function yaEnvie(){
  const o = sigo; if (!puedePagar(o) || !CUENTAS[o.forma] || faltaEnvio(o)) return;
  o.pregunta = false; o.envio = true; recordar(); abierta = true;
  anotarPago(o, {metodoPago:o.forma + ' (avisó que ya envió)', pagoAvisado:new Date().toISOString(), pagoNoLlego:null});
  decirNova('Gracias. En cuanto el personal confirme tu pago, aquí mismo aparece tu comprobante.');
}
function copiarDato(texto){
  const o = sigo, listo = () => { if (sigo !== o) return; o.copiado = true; pintar(); setTimeout(() => { if (sigo === o){ o.copiado = false; pintar(); } }, 2500); };
  const aMano = () => { const a = el('textarea', {style:'position:fixed;opacity:0'}); a.value = texto; document.body.append(a); a.select(); try { if (document.execCommand('copy')) listo(); } catch (e) {} a.remove(); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(listo, aMano); else aMano();
}
// ───────── Pago con tarjeta: la guía paso a paso ─────────
// Paso 1: abrir la liga de Stripe (tiene que ser un toque de la persona: el navegador no deja abrir pestañas por voz).
// Paso 2: pagar en la página de Stripe. Paso 3: el personal confirma el cobro y sale el comprobante.
const porPagar = o => !!o && !o.pagada && o.estado !== 'CANCELADO';
const puedeTarjeta = o => pagoAqui && porPagar(o) && !o.fallo;
const guiando = o => puedeTarjeta(o) && (o.tarjeta === 'guia' || o.tarjeta === 'abierto' || o.tarjeta === 'espera');
// El total de la orden; con tarjeta de crédito, más su cargo (la cuenta es la de cobros.js). Ya pagada, el total lo trae.
const C$ = () => window.TTCobros, cargoAqui = () => !!(C$() && C$().cargoActivo());
const baseDe = o => { const n = Number(o.doc && o.doc.totalNum); return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0; };
const totalDe = o => { const n = baseDe(o); return n && !o.pagada && o.forma === 'Tarjeta' && o.tipoT === 'credito' && C$() ? Math.round((n + C$().cargoDe(n)) * 100) / 100 : n; };
const faltaTipo = o => cargoAqui() && o.forma === 'Tarjeta' && !o.tipoT && porPagar(o);
function preguntaTipo(o){
  o.forma = 'Tarjeta'; o.tipoT = ''; o.tarjeta = 'no'; o.pregunta = true; o.envio = false; recordar(); abierta = true;
  const n = baseDe(o);
  decirNova('¿Tu tarjeta es de crédito o de débito? Con crédito se suma un cargo de ' + C$().CARGO.pct + ' por ciento' + (n ? ', ' + money(C$().cargoDe(n)) : '') + '. Con débito no hay cargo.');
}
function ponerTipo(o, k){
  o.tipoT = k; o.pregunta = false; recordar();
  anotarPago(o, {metodoPago:'Tarjeta de ' + (k === 'credito' ? 'crédito' : 'débito'), pagoAvisado:null});
  if (pagoAqui) return elegirTarjeta();
  decirNova('Va, con tarjeta de ' + (k === 'credito' ? 'crédito' : 'débito') + '. Pagas ' + money(totalDe(o)) + ' al recibir tu orden.');
}
// La referencia con la que el pago queda etiquetado en Stripe: fecha y número de la orden. No lleva datos del
// cliente ni el id del pedido (ese id es la llave para leerlo; no se manda a ningún lado).
function refDe(o){
  const d = new Date(Date.parse((o.doc && o.doc.tomadaEn) || '') || o.t || Date.now());
  return ('TT-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + String(o.ticket || '').replace(/[^A-Za-z0-9]/g, '')).slice(0, 60);
}
function ligaDe(o){
  const u = new URL(PAGO.liga);
  u.searchParams.set('client_reference_id', o.ref);
  u.searchParams.set('locale', 'es-419');
  // Con una liga del tipo «el cliente elige cuánto pagar», el total llega ya escrito (en centavos). En una de monto fijo no aplica.
  if (!PAGO.fijo && totalDe(o)) u.searchParams.set('prefilled_amount', String(Math.round(totalDe(o) * 100)));
  return u.href;
}
function elegirTarjeta(){
  const o = sigo; if (!puedeTarjeta(o)) return;
  if (cargoAqui() && !o.tipoT) return preguntaTipo(o);
  o.pregunta = false; if (!o.ref) o.ref = refDe(o);
  o.tarjeta = 'guia'; o.forma = 'Tarjeta'; recordar(); abierta = true;
  const t = totalDe(o);
  decirNova('Perfecto, con tarjeta.' + (t ? ' Son ' + money(t) + '.' : '') + ' Paso 1: toca «Abrir pago seguro».' + (PAGO.prueba ? ' Es modo de prueba: no se cobra dinero real.' : ''));
}
// La persona tocó la liga: el paso cambia en ese instante (la página se va al fondo al abrirse la otra pestaña) y lo
// demás se hace enseguida, ya fuera del toque.
function abrioPago(){
  const o = sigo; if (!puedeTarjeta(o) || !o.ref) return;
  const primera = o.tarjeta !== 'abierto' && o.tarjeta !== 'espera';
  o.pregunta = false; o.tarjeta = 'abierto'; o.abrio = true; o.usoPrueba = !!PAGO.prueba; recordar();
  setTimeout(() => {
    if (sigo !== o) return;
    if (!primera) return pintar();
    // Para el personal: en su panel el pedido dice «Pide: Tarjeta». Es solo un aviso; cobrar sigue siendo cosa suya.
    conBase().then(({db, F}) => F.updateDoc(F.doc(db, 'pedidos', o.id), {metodoPago:'Tarjeta' + (o.tipoT ? ' de ' + (o.tipoT === 'credito' ? 'crédito' : 'débito') : '') + (PAGO.prueba ? ' (prueba)' : ''), pagoTarjeta:{ref:o.ref, prueba:!!PAGO.prueba, abiertoEn:new Date().toISOString()}})).catch(() => {});
    decirNova('Paso 2: en la página de Stripe escribe tu correo y tu tarjeta, y toca «Pagar». Al terminar regresas aquí. Si no regresa sola, vuelve a esta pantalla y toca «Ya pagué».');
  }, 60);
}
function yaPague(){
  const o = sigo; if (!puedeTarjeta(o)) return;
  o.pregunta = false; if (!o.ref) o.ref = refDe(o);
  o.tarjeta = 'espera'; recordar(); abierta = true;
  anotarPago(o, {pagoAvisado:new Date().toISOString(), pagoNoLlego:null});
  decirNova('Gracias. Paso 3: en cuanto el personal confirme tu pago, aquí mismo aparece tu comprobante.');
}
function pagoAlRecibir(){
  const o = sigo; if (!puedePagar(o)) return;
  o.pregunta = o.envio = false; o.tarjeta = 'no'; o.forma = AL_RECOGER; recordar();
  // Si ya había abierto la liga, el aviso que quedó para el personal («Pide: Tarjeta») se corrige.
  anotarPago(o, {metodoPago:AL_RECOGER});
  decirNova('Va, pagas al recibir tu orden.');
}
// Al volver de la pestaña de Stripe, NOVA retoma: pregunta (una sola vez) si ya quedó el pago.
document.addEventListener('visibilitychange', () => {
  const o = sigo; if (!o || o.tarjeta !== 'abierto' || !puedeTarjeta(o)) return;
  if (document.visibilityState === 'hidden'){ if (!o.regreso) o.regreso = 1; return; }
  if (o.regreso !== 1) return;
  o.regreso = 2; abierta = true; decirNova('¿Ya quedó tu pago? Toca «Ya pagué», o dímelo.');
});
// Lo que la persona dice sobre el pago de la orden que NOVA sigue. Regresa true si era eso (y ya se atendió).
const CON_TARJETA = /^(?:(?:si|ok|va|mejor|quiero|voy a|la|lo|pues|entonces|ahora|ya)\s+)*(?:(?:pagar?(?:la|lo)?|pago|cobra(?:me|r)?(?:la|lo)?)\s+)?(?:con\s+)?(?:la\s+|mi\s+|una\s+)?tarjeta(?:\s+de\s+(?:credito|debito))?(?:\s+(?:por favor|porfa|gracias))?$/;
const CON_FORMA = /^(?:(?:si|ok|va|mejor|quiero|voy a|la|lo|pues|entonces|ahora|ya)\s+)*(?:(?:pagar?(?:la|lo)?|pago|cobra(?:me|r)?(?:la|lo)?)\s+)?(?:(?:con|en|por)\s+)?(?:el\s+|mi\s+)?(?:efectivo|cash|cash\s*app|zell?e?|[vb]e[nm]+o|tarjeta)(?:\s+(?:por favor|porfa|gracias))?$/;
const YA_PAGUE = /\b(?:ya\s+(?:pague|page|l[ao]\s+pague|quedo(?:\s+el\s+pago)?|hice\s+el\s+pago|(?:l[ao]\s+)?(?:envie|mande)(?:\s+el\s+(?:pago|dinero))?|esta\s+pagad[ao])|pago\s+(?:hecho|listo|realizado)|listo\s+el\s+pago|i\s+paid|already\s+paid)\b/;
const AL_RECIBIR = /^(?:(?:no|mejor|pues|prefiero|yo|la|lo)\s+)*(?:(?:pago|pagar|pagare)\s+)?(?:al\s+recibir(?:l[ao])?|al\s+recoger(?:l[ao])?|en\s+efectivo|efectivo|cash|alla|ahi|en\s+caja|al\s+repartidor|cuando\s+(?:llegue|me\s+l[ao]\s+entreguen)|despues|luego)(?:\s+(?:por favor|porfa|gracias))?$/;
const MI_COMPROBANTE = /\b(?:comprobante|recibo|ticket|receipt)\b/;
// ───────── Comprobante por WhatsApp ─────────
// Al cliente se le pregunta si lo quiere (después de mandar la orden, para no alargar el pedido) y se anota en su
// pedido; quien se lo manda es el personal, desde el WhatsApp del negocio, al cobrar. Ver comprobante-wa.js.
const WA = () => window.TTComprobante;
const telDe = o => WA() && o.doc ? WA().telefono(o.doc) : '';
const puedePedirWA = o => !!((!hayStaff() || deCliente(o)) && o.estado !== 'CANCELADO' && !o.pagada && telDe(o));
function quiereWA(si){
  const o = sigo; if (!o) return;
  conBase().then(({db, F}) => F.updateDoc(F.doc(db, 'pedidos', o.id), {quiereWA:si})).then(() => decirNova(si ? 'Listo. Cuando pagues, te mandamos tu comprobante por WhatsApp.' : 'Va, sin WhatsApp. Tu comprobante sale aquí mismo.'), () => decirNova('No pude anotarlo: revisa la conexión y dímelo otra vez.'));
}
// El botón para el personal, cuando la orden ya está pagada. El mismo enlace va en la tarjeta y, fijo, en el aviso.
function waManda(o, id, clase){
  const p = o.doc && {...o.doc, id:o.id}; if (!p || !hayStaff() || deCliente(o) || !o.pagada || !WA() || !WA().sePuede(p)) return null;
  const anota = () => { conBase().then(({db, F}) => F.updateDoc(F.doc(db, 'pedidos', o.id), WA().marca(leer('tt_cajero_nombre') || leer('tt_emp_nombre')))).catch(() => {}); };
  return el('button', {type:'button', id, class:clase, onclick:() => WA().ofrecer(p, anota, true)}, p.comprobanteWA ? 'Volver a mandar por WhatsApp' : 'Enviar por WhatsApp');
}
// La pidió un cliente en este aparato: aunque luego alguien entre como empleado en el mismo navegador, esa pantalla
// sigue siendo la del cliente. Mandar el comprobante es cosa del personal, desde Caja, Mis pedidos o Mi ruta.
const deCliente = o => FRENTE || !!o.deCliente;
function waEl(o){
  const v = o.doc && o.doc.quiereWA;
  if (hayStaff() && !deCliente(o)){
    const b = waManda(o, null, 'nvo-op nvo-wa-manda'); return b && el('div', {class:'nvo-wa'}, b);
  }
  // Una pregunta a la vez: mientras se decide el pago con tarjeta, esta espera.
  if (!puedePedirWA(o) || o.pregunta || guiando(o) || v === false) return null;
  return v === true ? el('div', {class:'nvo-wa'}, el('span', {}, 'Tu comprobante irá por WhatsApp al número que termina en ' + telDe(o).slice(-4) + '.'))
    : el('div', {class:'nvo-wa'}, el('span', {}, '¿Quieres tu comprobante por WhatsApp?'), el('button', {type:'button', class:'nvo-op nvo-si', onclick:() => quiereWA(true)}, 'Sí, por WhatsApp'), el('button', {type:'button', class:'nvo-op', onclick:() => quiereWA(false)}, 'No, gracias'));
}
function pagoDicho(texto){
  const o = sigo; if (!o) return false;
  const t = limpio(texto), preguntaba = o.pregunta; o.pregunta = false;
  if (MI_COMPROBANTE.test(t) && !catalogo().some(p => p.kw.test(t))){
    abierta = true; o.chica = false; // si estaba encogida se abre: ahí está el comprobante
    if (/\bwh?ats/.test(t) && puedePedirWA(o)){ quiereWA(!/\b(?:no|sin)\b/.test(t)); return true; }
    decirNova(o.pagada ? 'Aquí tienes tu comprobante de la orden número ' + numero(o) + ': guárdalo o compártelo.' : o.estado === 'CANCELADO' ? 'Esta orden se canceló, así que no tiene comprobante.' : 'Tu comprobante sale en cuanto el personal registre tu pago.');
    return true;
  }
  // La orden ya salió y la persona pide mandarla (o dice «es todo») sin haber empezado otra: NOVA le confirma que ya
  // está en cocina. Si venía de la pregunta de la tarjeta y empezó con «no», además queda en pagar al recibir.
  if (!terminado(o.estado) && !cuenta().items.length && !pendientes.length){
    const sinNo = t.replace(/^(?:no+|nop|nel)\s+/, '');
    if (YA_SALIO.test(sinNo)){
      let antes = '';
      if (preguntaba && sinNo !== t && puedePagar(o)){ o.tarjeta = 'no'; o.forma = AL_RECOGER; recordar(); antes = 'Va, pagas al recibir tu orden. '; }
      abierta = true;
      decirNova(antes + 'Tu orden número ' + numero(o) + ' ya está en cocina: no hace falta mandarla otra vez. ' + fraseDe(o));
      return true;
    }
  }
  // NOVA ofreció la tarjeta pero no logró conectarse para seguir el pedido: sin eso no puede confirmar ningún pago.
  if (pagoAqui && o.fallo && porPagar(o) && (CON_TARJETA.test(t) || YA_PAGUE.test(t) || (preguntaba && ES_SI.test(t)))){ decirNova('No pude conectarme para seguir tu pago desde aquí. Paga al recibir tu orden, con el personal.'); return true; }
  if (!puedePagar(o)) return false;
  // Con otra orden a medio armar, «efectivo» o «con zelle» contestan a esa, no a la que ya salió.
  // «De crédito», «con débito»: contesta qué tarjeta es (o la cambia).
  if (cargoAqui() && (faltaTipo(o) || guiando(o) || preguntaba)){ const k = /\bcredito\b/.test(t) ? 'credito' : /\bdebito\b/.test(t) ? 'debito' : ''; if (k && t.split(' ').length <= 9 && !/\bno\b/.test(t)){ o.forma = 'Tarjeta'; o.chica = false; ponerTipo(o, k); return true; } }
  const deEsta = preguntaba || guiando(o) || (!cuenta().items.length && !M.pide);
  // Lo que sigue trata del pago de esa orden: si su tarjeta estaba encogida se abre, porque ahí están los pasos.
  if (YA_PAGUE.test(t) && CUENTAS[o.forma] && !guiando(o) && deEsta){
    o.chica = false; if (faltaEnvio(o)) decirNova('Todavía falta sumar el envío: espera el total antes de enviar.'); else yaEnvie(); return true;
  }
  if (YA_PAGUE.test(t) && pagoAqui && (preguntaba || guiando(o))){ o.chica = false; yaPague(); return true; }
  if (pagoAqui && CON_TARJETA.test(t) && (deEsta || !M.pide)){ o.chica = false; elegirTarjeta(); return true; }
  if (deEsta && (CON_FORMA.test(t) || (preguntaba && t.split(' ').length <= 6 && METODOS.includes(pagoDichoEn(t))))){ o.chica = false; elegirForma(pagoDichoEn(t)); return true; }
  if (preguntaba && ES_SI.test(t)){ o.pregunta = true; decirNova('¿Con cuál: efectivo, tarjeta, Cash App, Zelle o Venmo?'); return true; }
  if ((preguntaba || guiando(o)) && (AL_RECIBIR.test(t) || (preguntaba && ES_NO.test(t) && t.split(' ').length <= 3))){ o.chica = false; pagoAlRecibir(); return true; }
  return false;
}

// ───────── Comprobante en imagen ─────────
// El comprobante se dibuja en el aparato del cliente (un lienzo que se guarda como PNG) con lo que dice el pedido en
// la base de datos, y solo cuando el personal ya registró el cobro. Trae un código de validación: las últimas 4
// letras del id del pedido, que es el código con el que el personal encuentra esa orden en su panel.
// El dibujo vive en comprobante-img.js: es el mismo que manda el personal al cobrar.
const IMG = () => window.TTComprobanteImg;
function soltarComprobante(o){ if (o.comp && o.comp.url) try { URL.revokeObjectURL(o.comp.url); } catch (e) {} o.comp = null; }
function prepararComprobante(yo){
  const d = IMG().datos(yo), firma = yo.firma;
  IMG().dibujar(d).then(img => {
    if (sigo !== yo || yo.firma !== firma || !yo.pagada){ try { URL.revokeObjectURL(img.url); } catch (e) {} return; }
    yo.comp = {...img, alt:IMG().texto(d), nombre:'comprobante-tortas-tortuga-' + (d.orden || d.codigo) + '.png', titulo:'Comprobante de pago, orden ' + d.orden + ' de ' + d.negocio};
    pintar();
  }).catch(() => { if (sigo === yo && yo.firma === firma){ yo.comp = {falla:true}; pintar(); } });
}
function archivoComp(){ const c = sigo && sigo.comp; try { return c && c.blob && typeof File === 'function' ? new File([c.blob], c.nombre, {type:'image/png'}) : null; } catch (e) { return null; } }
function puedeCompartir(){ try { const a = archivoComp(); return !!(a && navigator.share && navigator.canShare && navigator.canShare({files:[a]})); } catch (e) { return false; } }
async function compartir(){ const a = archivoComp(), c = sigo && sigo.comp; if (!a) return; try { await navigator.share({files:[a], title:c.titulo, text:c.titulo}); } catch (e) {} }
function abrirVisor(e){
  if (!sigo || !sigo.comp || !sigo.comp.url) return;
  visor = true; visorDesde = e && e.currentTarget && e.currentTarget.closest && e.currentTarget.closest('#nvo-vivo-aviso') ? '#nvo-vivo-aviso' : '#nova-ordenar';
  pintar();
}
function cerrarVisor(){
  if (!visor) return;
  visor = false; pintar();
  const b = document.querySelector(visorDesde + ' .nvo-comp-ver') || document.querySelector('.nvo-comp-ver'); if (b) b.focus();
}
document.addEventListener('keydown', e => {
  if (!visor || !raiz) return;
  if (e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); return cerrarVisor(); }
  // El tabulador se queda dentro del comprobante mientras está abierto.
  if (e.key === 'Tab'){ const v = raiz.querySelector('.nvo-visor'), f = v ? [...v.querySelectorAll('button, a[href]')] : []; if (!f.length) return;
    const i = f.indexOf(document.activeElement), sig = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i < 0 || i === f.length - 1 ? 0 : i + 1); e.preventDefault(); f[sig].focus(); }
}, true);
// Si algo falla por dentro, NOVA no se queda muda: se disculpa y sigue escuchando.
function procesar(texto){
  const habia = cuenta().items.length;
  try { const r = procesar_(texto); ponerFondo(texto, habia); return r; }
  catch (e) { try { console.error('NOVA:', e); } catch (e2) {} decirNova('Disculpa, se me fue. ¿Me lo repites, por favor?'); }
}
// «Cambia el nombre (del cliente) a María», «ponle el nombre de Lupe», «el nombre del cliente sería Chuy», «el cliente
// se llama Chuy». Si lo dice dos veces en la misma frase, vale lo último. «Chuy, no Luis» es Chuy.
const CAMBIA_NOMBRE = /\b(?:c[aá]mbi\w*|corr[ií][gj]\w*|modif[ií]\w*|actualiza\w*|pon(?:le|me|er|erle)?)\s+(?:(?:el|su|mi|otro)\s+)?nombre\b(.*)$/i;
const NOMBRE_ES = /^.*\b(?:(?:el|su|mi)\s+nombre(?:\s+(?:del\s+cliente|de\s+(?:el|la)\s+client[ea]|de\s+la\s+orden|correcto))?\s+(?:es|sea|ser[ií]a|ser[aá]|va\s+a\s+ser|debe\s+(?:de\s+)?ser|se\s+llama)|(?:el|la)\s+client[ea]\s+(?:se\s+llama|es)|me\s+llamo)\b(.*)$/i;
const NO_ES_NOMBRE = /^(?:que|el|la|los|las|un|una|nombre|cliente|orden|pedido|ese|esa|eso|asi|así|correcto|incorrecto|otro|otra|diferente|mal|bien)$/i;
function soloNombre(t){
  t = ' ' + t.trim().replace(/^(?:(?:s[oó]lo|solamente|nom[aá]s|nada\s+m[aá]s|pues|es|a|ser[ií]a|que\s+sea)\s+)+/i, '') + ' ';
  t = t.replace(/\s(?:y\s+)?(?:no|en\s+vez\s+de|en\s+lugar\s+de|ya\s+no)\s.*$/i, ' ').replace(/\s(?:y\s+)?(?:(?:mi|el|su)\s+)?(?:tel[eé]fono|celular|n[uú]mero)\s.*$/i, ' ').trim();
  return NO_ES_NOMBRE.test(t.split(' ')[0]) ? '' : nombreDicho(t);
}
function nombreNuevo(texto){ // null: no pide cambiarlo; '': lo pide sin decir cuál
  if (M.pide === 'datos' && telefonoDicho(texto)) return null; // viene con el teléfono: lo lee ese paso
  const t = String(texto).replace(/[¿?¡!.,;:]+/g, ' ').replace(/\b(?:por\s+favor|porfa|gracias|nova)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  const e = t.match(NOMBRE_ES); if (e) return soloNombre(e[1]);
  const m = t.match(CAMBIA_NOMBRE); if (!m) return null;
  const r = ' ' + (m[1] || '').trim(), a = r.match(/\s(?:a|por|es|que\s+sea)\s+(?!(?:el\s+|la\s+)?(?:cliente|orden)\b|nombre\b)(?:nombre\s+de\s+)?(.+)$/i) || r.match(/^\s+(?:al\s+cliente|del\s+cliente|de\s+la\s+orden)?\s*(?:por|a)\s+(.+)$/i);
  return soloNombre((a ? a[1] : r.replace(/^\s+(?:(?:al|del|a|de)\s+(?:la\s+)?(?:cliente|orden|pedido|cuenta)|de)\b/i, '')).trim());
}
function cambiarNombre(n){
  // Sin otra orden empezada, el nombre que se corrige es el de la que ya está en cocina.
  if (sigo && !terminado(sigo.estado) && !cuenta().items.length && !pendientes.length){
    const o = sigo;
    return conBase().then(({db, F}) => F.updateDoc(F.doc(db, 'pedidos', o.id), {cliente:n})).then(() => decirNova('Listo, la orden número ' + numero(o) + ' quedó a nombre de ' + n + '.'), () => decirNova('No pude cambiar el nombre: revisa la conexión y dímelo otra vez.'));
  }
  ponerNombre(n); M.sinNombre = false;
  const l = 'Listo, a nombre de ' + n + '. ';
  if (M.pide && !M.soloNombre) return cerrar(l);
  M.pide = ''; M.soloNombre = false;
  return decirNova(l + (pendientes.length ? preguntaOpcion() : sigue().trim()));
}
const A_NOMBRE = /\b(?:(?:pon(?:la|le|lo)?|va|es|esta|que\s+sea)\s+)?a\s+nombre\s+de\s+(.+)$/i;
// Cuando no entiende: una frase corta con una salida, distinta cada vez. Al segundo tropiezo con orden en el carrito
// pregunta si siguen o cierran; al tercero manda al menú.
let tropiezos = 0, siguenOCierran = false, dudaQuita = false;
function guion(n){
  tropiezos = n; const hay = cuenta().items.length > 0;
  if (n % 3 === 0) return 'Mejor toca lo que quieras en el menú, o escríbemelo aquí.';
  if (!hay) return n % 3 === 1 ? '¿Me lo repites? Por ejemplo: una original doble.' : '¿Qué se te antoja: torta, bebida o botana?';
  if (n % 3 === 1) return '¿Me lo repites? Si ya terminaste, di «es todo».';
  siguenOCierran = true; return '¿Seguimos ordenando o cerramos la orden?';
}
const QUE_SIGA = /^(?:(?:si+|ok|okay|claro|va|pues|quiero|quisiera|vamos a)\s+)*(?:segu\w*|sigo|sigue|sigamos|continu\w*|agrega\w*|si+|claro|otra cosa|algo mas)(?:\s+(?:ordenando|con|la|mi|orden|pidiendo|por favor|gracias|mas|algo))*$/;
const QUE_CIERRE = /^(?:(?:no+|si+|ok|okay|ya|pues|mejor)\s+)*(?:cierr\w*|cerr\w*|termin\w*|no+)(?:\s+(?:la|mi|orden|pedido|por favor|gracias|ya))*$/;
const NO_QUIERO = /^(?:(?:ok|ay|oh|yo|pero|es que|mm+)\s+)*(?:no|ya no)\s+(?:quiero|queria|deseo)\s+(.+?)(?:\s+ya)?(?:\s+((?:mejor|pero|quiero|dame|agrega|pon)\b.+))?$/;
const NO_OFERTA = /^(?:(?:mm+|yo|ok|okay|bueno|pues|va|si|ay|oh|eh|ahorita|ahora|por|mejor|ya|gracias|disculpa)\s+)*(?:no+|nop|nel|nada|ningun[ao]?)(?:\s+(?:no|gracias|muchas|ok|okay|asi|nada|mas|ya|ahorita|ahora|por|favor|el|momento|esta|estoy|bien|solo|eso|es|seria|todo|la|lo|quiero|deseo|necesito|ningun[ao]?|bebida|botana|gusta|con|agregues|pongas|me|le))*$/;
const ACEPTA = /^(?:si+|sip|simon|claro(?:\s+que\s+si)?|ok|okay|va|sale|bueno|por\s+favor|es[ae]|un[ao]?|dos|tres|cuatro|cinco|\d+|dame|quiero|anota(?:me|la)?|pon(?:me|la|mela|le)?|agrega(?:me|la|mela|le)?|suma(?:me|la|mela|le)?|echa(?:me|la|mela|le)?|pues|andale|orale|yes|sure)\b/;
const RELLENO = /\b(?:si+|sip|simon|claro|que|ok|okay|va|sale|bueno|por|favor|porfa|gracias|es[ae]|un[ao]?|dos|tres|cuatro|cinco|seis|\d+|dame|quiero|anota(?:me|la)?|pon(?:me|la|mela|le)?|agrega(?:me|la|mela|le)?|suma(?:me|la|mela|le)?|echa(?:me|la|mela|le)?|pues|andale|orale|me|la|lo|las|los|de|mas|yes|sure|please|one|two)\b/g;
const YA_NO_LA = /^(?:(?:ok|pero|y|oye|perdon|no|ay)\s+)*(.+?)\s+(?:ya\s+)?no\s+(?:l[ao]s?\s+)(?:quiero|queria|necesito|voy a querer)(?:\s+(?:ya|gracias|por favor))*$/;
const CAT_DICE = t => catalogo().some(p => p.kw.test(t)) || /\btortas?\b/.test(t);
const FOTO_SI = /^(?!.*\b(?:sin|no)\b)(?=.*\b(?:foto|fotografia|imagen)\b).*\b(?:quiero|agreg\w*|mand\w*|envi\w*|pon\w*|tom\w*|sub\w*|si)\b/;
// «La dos triple», «una número tres»: el número con el que viene en el menú. («La una» no: es «la una sin cebolla».)
function porNumero(texto){
  const N = '(uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|[1-9])';
  const de = (todo, w) => { const n = String(NUMS[w.toLowerCase()] || w), p = catalogo().find(p => p.c === 'Tortas' && p.vivo && new RegExp('^\\s*' + n + '\\.').test(p.vivo.nombre)); return p ? p.n : null; };
  return texto.replace(new RegExp('\\b(?:(una?|la|el)\\s+)?(?:de\\s+la\\s+)?n[uú]mero\\s+' + N + '(?![\\w-])', 'gi'), (x, a, w) => { const n = de(x, w); return n ? (/^un/i.test(a || '') ? a + ' ' : '') + n : x; })
    .replace(new RegExp('\\b(?:la|el)\\s+' + N + '(?=\\s*(?:$|[,.]|\\s(?:sencill|dobl|tripl|con|sin|y|por|de carne)))', 'gi'), (x, w) => de(x, w) || x);
}
// La nota que es para una parte de lo que lleva: «con todo, pero la doble sin mayonesa», «la doble sin cebolla y la
// sencilla sin tomate», «una de pavo sin aguacate» (lleva dos). Regresa lo que anotó, o null si no era eso.
function notasSueltas(texto, CAT, esperaba){
  const l = limpio(conSin(texto)), T = '(?:sencill|dobl|tripl)', it = cuenta().items.filter(esTorta), hechas = [];
  if (it.length < 2 || /\b(?:agreg\w*|dame|quiero\s+(?:una?|dos|tres|otr[ao])|otr[ao]s?|pon(?:me)?|anot\w*|sum\w*|quita(?:me)?\s+(?:la|una)\s+(?:de|sencill|dobl|tripl|origin))\b/.test(l)) return null;
  const nombre = i => sinNumero(i.nombre), prod = i => CAT.find(p => p.id === i.id || norm(nombre(i)) === norm(p.n));
  // Por tamaño: cada «la doble…» con lo que sigue, hasta la siguiente.
  const trozos_ = l.split(new RegExp('\\s*(?:\\b(?:pero|y)\\s+)?(?=\\b(?:a\\s+)?l[ao]s?\\s+' + T + ')')), dela = trozos_.filter(t => new RegExp('^(?:a\\s+)?l[ao]s?\\s+' + T).test(t));
  if (dela.length && !CAT.some(p => p.kw.test(l))){
    for (const t of dela){
      const n = notaDicha(t).nota, tam = t.match(new RegExp(T + '\\w*'))[0]; if (!n) return null;
      const mias = it.filter(i => { const p = prod(i), v = p && p.v.length > 1 ? opcion(p, tam) : null; return v != null && p.v[v].label === i.variante; });
      if (!mias.length) return null;
      hechas.push([mias, n, 'la ' + tam + ' ' + n]);
    }
    const otra = trozos_[0] !== dela[0] ? notaDicha(trozos_[0]).nota : '', ya = hechas.flatMap(h => h[0]);
    if (otra && otra !== 'con todo') hechas.unshift([it.filter(i => !ya.includes(i)), otra, 'las demás ' + otra]);
  } else if (esperaba){
    // «Una de pavo sin aguacate», «una sin cebolla», contestando cómo las quiere: es una de las que ya lleva.
    const m = l.match(new RegExp('^(?:(?:pero|solo|solamente|nomas|y)\\s+)*(' + NUM_P_ + ')\\b')), k = m && cuantasDice(m[1]), p = CAT.find(p => p.kw.test(l)), n = notaDicha(l).nota;
    if (!k || /[,;]| y (?:una?|dos|otr[ao]) /.test(l)) return null;
    const de = p ? it.filter(i => prod(i) === p) : it;
    if (!n || n === 'con todo' || de.length <= k || p && p.v.length > 1 && opcion(p, l.replace(p.kw, ' ')) != null) return null;
    hechas.push([de.slice(-k), n, (k > 1 ? k : 'una') + ' ' + (p ? p.n + ' ' : '') + n]);
  } else return null;
  hechas.forEach(h => ponerNota(h[0], h[1]));
  return hechas.map(h => h[2]);
}
// «Mejor que sean dos», «que sean tres», «mejor nada más una»: cuántas de la última que pidió.
const QUE_SEAN = new RegExp('^(?:(?:no|mejor|perdon|disculpa|ay|oye|si|bueno)\\s+)*(?:que\\s+(?:sean|sea|fueran)|son|(?:nada\\s+mas|nomas|solo|solamente))\\s+(' + NUM_P_ + ')(?:\\s+(?:por favor|porfa|mejor|gracias))*$');
function cambiarCuantas(n){
  const c = cuenta().items, x = c[c.length - 1], k = i => i.nombre + '|' + i.variante + '|' + (i.modificaciones || []).join('+');
  const iguales = c.filter(i => k(i) === k(x)); if (!n || tortasVan() - iguales.length + n >= GRANDE()) return false;
  while (iguales.length > n) c.splice(c.indexOf(iguales.pop()), 1);
  for (let i = iguales.length; i < n; i++) c.push({...x, modificaciones:[...(x.modificaciones || [])]});
  pintarCarrito(); decirNova('Listo, ' + n + ' ' + sinNumero(x.nombre) + '. Van ' + money(total()) + '. ¿Algo más, o es todo?'); return true;
}
const QUIERE_ORDENAR = /^(?:(?:hola|buen[ao]s|dias|tardes|noches|si|oye|oiga|nova|por favor)\s+)*(?:(?:me\s+)?(?:puedo|puedes|podria|quiero|quisiera|voy\s+a|vengo\s+a|para)\s+)+(?:hacer\s+(?:una?|mi)\s+(?:orden|pedido)|orden(?:ar)?|pedir|tomar(?:me)?\s+(?:la|mi)\s+orden)(?:\s+(?:algo|comida|por favor|gracias))*$/;
function procesar_(texto){
  texto = String(texto || '').trim(); if (!texto) return;
  chat.push({q:'yo', t:texto}); silencios = 0; M.grande = M.fb = false;
  if (M.enviando) return pintar();
  envolver();
  if (!M.pide && !telefonoDicho(texto)) texto = porNumero(texto);
  { const m = limpio(texto).match(YA_NO_LA); if (m && CAT_DICE(m[1])) texto = 'quita ' + m[1]; }
  { const l = limpio(texto); if (!M.pide && cuenta().items.length && /\bconfirma\w*\b.*\b(?:orden|pedido)\b/.test(l) && !CAT_DICE(l)){ if (!pendientes.length) return cerrar(''); return decirNova('Llevas ' + loQueLleva() + '. Falta un dato: ' + preguntaOpcion()); } }
  // La foto de la entrada se puede agregar aunque antes haya dicho que no, mientras la orden no salga.
  if (FOTO_SI.test(limpio(texto))){
    if (M.serv === 'domicilio' && FRENTE && cuenta().items.length){ M.fotoVista = false; M.pide = 'foto'; return decirNova('Claro. Toca «Tomar foto» o «Elegir foto».'); }
    if (sigo && faltaFoto(sigo)){ sigo.chica = false; return decirNova('Claro. Toca «Agregar foto de tu entrada», en tu orden.'); }
  }
  // «Agregué dos doble T» o «confírmame la orden»: habla de lo que ya puso en el carrito. Se le confirma, no se agrega otra vez.
  if (!M.pide || M.pide === 'confirma'){
    const l = limpio(texto), dice = yaPuso(texto), vacio = !cuenta().items.length;
    if (vacio && !pendientes.length && (dice || PIDE_CONFIRMAR.test(l) && !CAT_DICE(l)) && !(sigo && !terminado(sigo.estado) && !dice)){ saludado = true; return decirNova(CARRITO_VACIO); }
    if (dice && !vacio && !pendientes.length) return confirmarPuestas(texto);
  }
  const enCierre = M.pide === 'confirma', of = ofrecida; ofrecida = null;
  // «Nueva orden», con el carrito vacío: la orden anterior se hace a un lado y NOVA pregunta qué se prepara.
  if (!M.pide && !pendientes.length && !cuenta().items.length && NUEVA_ORDEN.test(limpio(texto))) return nuevaOrden(true);
  if (M.pide === 'borrar'){ M.pide = ''; return ES_SI.test(limpio(texto)) || /\bborra/.test(limpio(texto)) ? enLimpio() : decirNova('Va, seguimos con tu orden.' + sigue()); }
  if (NUEVA_ORDEN.test(limpio(texto))) return botonNueva();
  if (/^(?:(?:quiero|puedo|dejame|a|ver|muestrame|ensename|mis|las|abre)\s+)*ordenes(?:\s+(?:tomadas|de hoy|anteriores|pasadas))?$/.test(limpio(texto))) return abrirTomadas();
  { const n = M.enviando || M.ubicando ? null : nombreNuevo(texto);
    if (n) return cambiarNombre(n);
    if (n === ''){ M.soloNombre = !M.pide; M.pide = 'nombre'; return decirNova('Claro. ¿A nombre de quién la pongo?'); } }
  // Lo que se diga del pago de la orden que NOVA sigue («con tarjeta», «ya pagué», «mi comprobante») va primero.
  if (pagoDicho(texto)) return;
  // Una orden nueva después de una ya entregada o cancelada: el aviso de la anterior se quita.
  if (sigo && terminado(sigo.estado)) dejarDeSeguir();
  // Dudas y problemas de la app («¿cómo hago el corte?», «no me sale mi comprobante»): NOVA contesta y la orden sigue
  // donde iba. Mientras pide un nombre o una dirección no, porque ahí todo es la respuesta.
  if (window.TTAyuda && !M.ubicando && !['nombre', 'dir', 'dirsi', 'tel'].includes(M.pide)){
    const quien = !enMostrador() ? 'c' : hayGerente() ? 'g' : 'e', deProducto = catalogo().some(p => p.kw.test(limpio(texto)));
    const a = deProducto ? '' : window.TTAyuda.responder(texto, quien) || window.TTAyuda.noSabe(texto, quien);
    if (a){ tropiezos = 0; return decirNova(a); }
  }
  // «Quita la propina», «ponle 15 de propina», «cambia la propina»: en cualquier momento antes de mandarla.
  if (M.pide !== 'propina' && !M.ubicando && cuenta().items.length && !pendientes.length && /\bpropina\b/.test(limpio(texto))){
    const d = propinaDicha(texto);
    if (!d){ M.pide = 'propina'; return decirNova('Claro. ¿Cuánto quieres dejar: 10, 15 o 20 por ciento?'); }
    ponerPropina(d.v, d.tipo); const l = d.v ? 'Gracias. Quedan ' + money(cuantaPropina()) + ' de propina. ' : 'Listo, sin propina. ';
    return M.pide && !M.soloNombre ? cerrar(l) : decirNova(l + sigue().trim());
  }
  if (M.pide === 'propina' && TERMINE.test(limpio(texto))){ ponerPropina(0); return cerrar(''); }
  // «Es todo» a media pregunta (teléfono, nombre, servicio…): se repite la pregunta; no es un nombre ni un «sí».
  if (M.pide && M.pide !== 'dir' && !M.soloNombre && TERMINE.test(limpio(texto))){
    // Ya vio su orden completa: «sí, es todo», o «es todo» por segunda vez, es que está bien.
    if (M.pide === 'confirma' && !porCobrarYa()){ if (/^(?:ok|okay|si+|sip|simon|claro|esta bien|perfecto|correcto|asi es)\b/.test(limpio(texto)) || M.todoVez) return enviar(); M.todoVez = 1; }
    return cerrar('');
  }
  // Contestó «está bien», «nada» o «es todo» a «¿qué te quito?»: no se quita nada.
  { const dudaba = dudaQuita; dudaQuita = false;
    if (dudaba && !M.pide && !pendientes.length && (ES_SI.test(limpio(texto)) || NO_OFERTA.test(limpio(texto)) || TERMINE.test(limpio(texto)) || /^(?:(?:ok|si+|no|asi)\s+)*(?:asi\s+)?(?:dejal[ao]|dejalo asi|me l[ao] llevo|me l[ao]s llevo)(?:\s+asi)?$/.test(limpio(texto)))) return decirNova('Va, no quito nada.' + sigue()); }
  const tropiezo = tropiezos + 1, duda2 = siguenOCierran; tropiezos = 0; siguenOCierran = false;
  if (duda2 && !M.pide && cuenta().items.length){
    if (QUE_CIERRE.test(limpio(texto))) return cerrar('');
    if (QUE_SIGA.test(limpio(texto))) return decirNova('Claro. ¿Qué más te agrego?');
  }
  if (!M.pide && (TERMINE.test(limpio(texto)) || (!pideNota && !pendientes.length && cuenta().items.length && MAL_OIDO.test(limpio(texto))))) texto = 'es todo';
  const CAT = catalogo(); let tn = norm(texto);
  // ── El cierre: lo que NOVA preguntó y el cliente contesta ──
  // «Mejor para llevar»: si NOVA estaba con lo de la entrega a domicilio, el cambio se respeta.
  if (M.ubicando || M.pide === 'dir' || M.pide === 'dirsi' || M.pide === 'tel' || M.pide === 'datos'){
    const k = servicioDicho(limpio(texto));
    if (k && (k !== 'domicilio' || M.pide === 'datos')){ ponerServicio(k); return cerrar('Claro. '); }
  }
  if (M.ubicando){
    const d = direccionDicha(texto);
    if (/\d/.test(d) && d.split(/\s+/).length >= 2){ M.ubicando = false; decirNova('Un momento, busco esa dirección.'); return conDireccion(d); }
    return decirNova('Dame un momento, estoy tomando tu ubicación.');
  }
  // Un «quita…» dicho a media pregunta del cierre (nombre, servicio, dirección, teléfono) no es la respuesta a esa
  // pregunta: se atiende como cambio a la orden, y la pregunta se vuelve a hacer al cerrar.
  if (M.pide && M.pide !== 'confirma' && QUITA_CLARO.test(limpio(texto))) M.pide = '';
  // Contestó algo que NOVA iba a preguntar después: se anota y se vuelve a la pregunta.
  if (['nombre', 'servicio', 'pago', 'datos'].includes(M.pide) && !M.soloNombre && !CAT.some(p => p.kw.test(tn))){
    const t = limpio(texto), era = M.pide, tel = telefonoDicho(texto), k = servicioDicho(t), dir = direccionDicha(texto);
    if (era === 'nombre' && k){ ponerServicio(k); return cerrar('Claro. '); }
    if ((era === 'nombre' || era === 'datos') && SI_SOLO.test(texto.replace(/\bsim[oó]n\b/i, 'x')) || /^(?:correct[ao]|(?:si )?esta (?:bien|correct[ao])|perfecto|exacto|asi es)$/.test(t) && era !== 'servicio') return cerrar('');
    // Una dirección («9019 Via Hermosa»): si NOVA preguntaba aquí o a domicilio, es a domicilio.
    if (!tel && /^\d{1,5}\s+(?:[a-záéíóúñ.]+\s+)*[a-záéíóúñ]{3,}/i.test(dir) && !/por\s*ciento|percent|d[oó]lar|peso|propina|minuto|hora/i.test(texto) && (era === 'servicio' || M.serv === 'domicilio')){
      if (M.serv !== 'domicilio') ponerServicio('domicilio');
      decirNova('Un momento, busco esa dirección.'); return conDireccion(dir);
    }
    if ((era === 'servicio' || era === 'pago') && tel.length === 10){
      const d = datosDichos(texto), n = d.nombre || (conocidos().find(c => c.tel === tel) || {}).nombre;
      cuenta().telefono = tel; if (n) ponerNombre(n);
      return cerrar(n ? 'Gracias, ' + n + '. ' : 'Gracias. ');
    }
    if (era !== 'nombre' && !enMostrador() && /%|por\s*ciento|percent/i.test(texto)){ const d = propinaDicha(texto); if (d){ ponerPropina(d.v, d.tipo); return cerrar('Gracias. '); } }
    if (era === 'servicio'){ const p = pagoDichoEn(t); if (p && p !== DESPUES && !k){ M.pagoYa = p; return cerrar('Va, con ' + p + '. '); } }
  }
  if (M.pide === 'nombre'){
    const n = SIN_NOMBRE.test(texto) ? '' : nombreDicho(texto);
    if (n && M.soloNombre) return cambiarNombre(n);
    M.pide = ''; M.soloNombre = false;
    if (n) ponerNombre(n); else M.sinNombre = true;
    return cerrar(n ? 'Gracias, ' + n + '. ' : 'Va sin nombre. ');
  }
  if (M.pide === 'propina'){
    const t = limpio(texto), k = servicioDicho(t), p = pagoDichoEn(t);
    if (k && k !== M.serv){ ponerServicio(k); return cerrar('Claro. '); }
    // Contestó otra cosa que NOVA iba a preguntar después (cómo paga, sus datos): se entiende que no deja propina.
    if (p && p !== DESPUES){ ponerPropina(0); M.pago = M.serv === 'domicilio' ? '' : p; return cerrar(''); }
    if (telefonoDicho(texto).length === 10 && M.serv){ ponerPropina(0); M.pide = 'datos'; }
    else {
      const d = propinaDicha(texto);
      if (d){ ponerPropina(d.v, d.tipo); return cerrar(d.v ? 'Gracias. ' : ''); }
      if (CAT.some(q => q.kw.test(tn)) || notaDicha(texto).nota) M.pide = '';
      else if (ES_SI.test(t) || !M.propVez){ M.propVez = 1; return decirNova('¿Cuánto quieres dejar: 10, 15 o 20 por ciento? Si no, di «sin propina».'); }
      else { ponerPropina(0); return cerrar('Va sin propina. '); }
    }
  }
  if (M.pide === 'datos'){
    const t = limpio(texto), p = pagoDichoEn(t);
    // Un producto pedido aquí («agrega una coca») o un cambio de pago no son un nombre.
    if (/^(?:(?:y|tambien|ah|oye|no)\s+)*(?:agrega\w*|dame|quiero|pon(?:me|le)|sum\w+|falt\w+|me das)\b/.test(t) && CAT.some(q => q.kw.test(tn))) M.pide = '';
    else if (p && p !== DESPUES && M.serv !== 'domicilio' && t.split(' ').length <= 5){ M.pago = p; return cerrar('Claro. '); }
    else {
      const d = SIN_NOMBRE.test(texto) || /^(?:sin|no|prefiero no)\b.*\b(?:telefono|nombre|datos|darl\w+)\b/.test(t) ? null : datosDichos(texto);
      M.pide = '';
      if (!d){ M.sinTel = M.sinNombre = true; return cerrar(''); }
      if (d.tel.length === 10){ cuenta().telefono = d.tel; const c = !d.nombre && conocidos().find(c => c.tel === d.tel); if (c) d.nombre = c.nombre; }
      if (d.nombre) ponerNombre(d.nombre);
      return cerrar(d.tel && d.tel.length !== 10 ? 'Al teléfono le faltan números: son 10. ' : d.nombre ? 'Gracias, ' + d.nombre + '. ' : 'Gracias. ');
    }
  }
  if (M.pide === 'foto'){
    const t = limpio(texto);
    if (/\b(?:sin|no|asi|despues|luego|omitir|saltar)\b/.test(t)){ M.fotoVista = true; return cerrar(''); }
    return decirNova(ES_SI.test(t) ? 'Toca «Tomar foto» o «Elegir foto».' : 'Toca «Tomar foto», o di «sin foto» para seguir.');
  }
  if (M.pide === 'pago'){
    const p = pagoDichoEn(limpio(texto));
    if (p){ M.pago = p; return cerrar(''); }
    const k = servicioDicho(limpio(texto)); if (k && k !== M.serv){ ponerServicio(k); return cerrar('Claro. '); }
    if (!QUITA_CLARO.test(limpio(texto)) && !CAT.some(p => p.kw.test(tn)) && !notaDicha(texto).nota) return decirNova('Disculpa, no alcancé. ' + preguntaPago());
    M.pide = '';
  }
  if (M.pide === 'servicio'){
    const k = servicioDicho(limpio(texto));
    if (k){ ponerServicio(k); return cerrar(''); }
    const duda = charla(texto, CAT);
    if (duda) return decirNova(duda.replace(/ ¿Algo más, o es todo\?$/, '') + ' ' + preguntaServicio());
    if (!CAT.some(p => p.kw.test(tn)) && !notaDicha(texto).nota) return decirNova('Disculpa, no alcancé. ' + preguntaServicio());
    M.pide = '';
  }
  // NOVA propuso la dirección que sí existe: «sí», «no», o la dicta otra vez.
  if (M.pide === 'dirsi'){
    const t = limpio(texto), d = direccionDicha(texto);
    if (/\d/.test(d) && /[a-z]{3}/i.test(d)){ if (norm(d) === M.dirProp.dijo) M.dirNo = M.dirProp.dijo; else if (parecido(d, M.dirProp.texto) < .12) return direccionSi(); decirNova('Un momento, busco esa dirección.'); return conDireccion(d); }
    if (ES_SI.test(t) || /\b(?:esa|correct[ao]|exacto|si)\b/.test(t) && !/\bno\b/.test(t)) return direccionSi();
    if (ES_NO.test(t)) return direccionNo();
    return decirNova('¿Es ' + M.dirProp.texto + '? Di «sí», o dime la dirección otra vez.');
  }
  if (M.pide === 'dir'){
    if (puedeGps() && !/\d/.test(texto) && (ES_SI.test(limpio(texto)) || /\b(?:gps|(?:mi|la|tu)\s+(?:ubicacion|localizacion)|aqui\s+(?:mismo|estoy|donde\s+estoy)|donde\s+estoy)\b/.test(limpio(texto)))) return usarGps();
    const d = direccionDicha(texto);
    if (d.length < 5 && !M.dirVez){ M.dirVez = 1; return decirNova('No alcancé la dirección. Dímela con número y calle, por favor.'); }
    return conDireccion(d || texto.trim().slice(0, 120));
  }
  // «Ese no es mi teléfono», «cambia el teléfono».
  if (invitado() && M.pide !== 'tel' && !pendientes.length && /\b(?:cambia\w*|corrige\w*|no\s+es|otro)\b.*\b(?:telefono|numero)\b/.test(limpio(texto))){
    cuenta().telefono = ''; window._clienteActivo.telefono = ''; cuenta().nombre = ''; window._clienteActivo.nombre = ''; M.sinTel = false; M.otroTel = true; M.pide = 'tel'; return decirNova('Claro. ¿Cuál es tu teléfono?');
  }
  if (M.pide === 'tel'){
    const tel = telefonoDicho(texto);
    if (invitado() && tel.length !== 10 && M.serv !== 'domicilio' && (!tel || M.telVez >= 1) && (/\b(?:no|sin|prefiero|despues)\b/.test(limpio(texto)) || M.telVez >= 1)){ M.pide = ''; M.sinTel = true; return cerrar('Va, sin teléfono. '); }
    if (esCliente()){
      // Aquí el teléfono es obligatorio y de 10 dígitos: sin él la página no deja enviar.
      if (tel.length === 10){
        M.pide = ''; cuenta().telefono = tel;
        if (invitado()){ const c = conocidos().find(c => c.tel === tel); if (c && !nombreDeLaOrden()){ ponerNombre(c.nombre); return cerrar('Hola de nuevo, ' + c.nombre + '. '); } return cerrar('Gracias. '); }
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
    // «No la mandes», «todavía no»: se respeta antes que cualquier otra lectura, y la orden no sale.
    if (NO_MANDES.test(t2)){ M.pide = ''; return decirNova('Claro, todavía no la mando. Dime qué te cambio, o corrígelo en el carrito.'); }
    if (M.serv === 'aqui'){
      const p = pagoDichoEn(t2);
      if (p === DESPUES && enMostrador()){ M.pago = p; return enviar(false); }
      if (p && p !== DESPUES && p !== M.pago && t2.split(' ').length <= 6){ M.pago = p; return cerrar('Claro. '); }
      if (porCobrarYa()){
        if (YA_COBRE.test(t2) && !/\b(?:no|todavia|aun)\b/.test(t2)) return enviar(true);
        // «Mándala» no dice si ya se cobró: se pregunta, para no dar por pagada una orden que no lo está.
        if (!ES_SI.test(t2) && SI_MANDA.test(t2) || /^(?:mandala|enviala)\b/.test(t2)) return decirNova('¿Ya cobraste los ' + money(totalFinal()) + '? Di «ya cobré», o «cobro después» para mandarla por pagar.');
        if (ES_SI.test(t2)) return enviar(true);
      }
    }
    // Para llevar y a domicilio NOVA no pregunta el pago, pero si lo dicen aquí («en efectivo») se anota y se sigue confirmando.
    if (M.serv !== 'aqui'){ const p = pagoDichoEn(t2); if (p && p !== DESPUES && p !== M.pago && t2.split(' ').length <= 6 && !/\bno\b/.test(t2)){ M.pago = p; return cerrar('Claro. '); } }
    if (ES_SI.test(t2) || SI_MANDA.test(t2) || (CIERRA.test(texto) && t2.split(' ').length <= 4)) return enviar();
    { const q = enRepaso(texto, t2, CAT); if (q) return q(); }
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
  // «No quiero la botana de camarones (, quiero la japonesa)»: suelta la que estaba en pregunta o la quita del carrito.
  { const m = limpio(texto).match(NO_QUIERO); 
    if (m && CAT.some(p => p.kw.test(m[1]))){
      const resto = (m[2] || '').trim(), x = pendientes[0];
      if (x && x.p.kw.test(m[1])){ pendientes.shift();
        if (!resto) return x.oferta ? cerrar('Va. ') : decirNova('Va, quité ' + x.p.n + '.' + (pendientes.length ? ' ' + preguntaOpcion() : sigue()));
        texto = resto; tn = norm(texto); }
      else { texto = 'quita ' + m[1] + (resto ? ' y ' + resto : ''); tn = norm(texto); }
    } }
  // 1) NOVA preguntó la opción de un producto («¿triple, doble o sencilla?»).
  const paraTodas = pendientes.length > 1 && (TODAS_.test(limpio(texto)) || PLURAL_.test(limpio(texto))) && pendientes.some(x => opcion(x.p, limpio(texto)) != null);
  if (pendientes.length){
    const x = pendientes[0], vi = paraTodas ? null : opcion(x.p, tn);
    { const tl = limpio(texto), tq = tl.replace(new RegExp('^' + ARRANQUE), ''), mq = QUITA_CLARO.test(tl) ? tl.match(QUITA) : null, obj = mq ? (mq[1] || '').replace(/\b(?:por favor|porfa|gracias|nova)\b/g, ' ').trim() : null;
      const NINGUNA = /^(?:ninguna?|olvida(?:la|lo)?|ya no|mejor no)\b/;
      // «Quita la coca» con otra pregunta pendiente: se quita la coca del carrito y la pregunta sigue en pie.
      if (obj && !x.p.kw.test(obj) && CAT.some(p => p.id !== x.p.id && p.kw.test(obj))){ const q = quitarDicho(texto, CAT); if (q && !q.duda) return decirNova(q.dicho + preguntaOpcion()); }
      // «Quítala», «mejor no», «quita la original»: se suelta la que estaba en pregunta. («Quítale la cebolla» es una nota, no esto.)
      const esDeEsta = obj != null && (!obj || /^(?:(?:l[ao]s?|el|es[ae]|eso|est[ae])(?:\s+tortas?)?|tortas?)$/.test(obj) || x.p.kw.test(obj));
      // Lo que NOVA había ofrecido y ya no quiere: se suelta y se sigue cerrando, sin volver a ofrecer.
      if (x.oferta && (esDeEsta || NINGUNA.test(tl) || NO_OFERTA.test(tl) || TERMINE.test(tl))){ pendientes.shift(); return cerrar('Va. '); }
      if (esDeEsta || NINGUNA.test(tl) || NINGUNA.test(tq) || NO_OFERTA.test(tl)){ pendientes = pendientes.filter(q => q.p.id !== x.p.id || q.p.n !== x.p.n); return decirNova('Va, quité ' + x.p.n + '.' + (pendientes.length ? ' ' + preguntaOpcion() : sigue())); } }
    if (vi != null && !CAT.some(p => (p.id !== x.p.id || p.n !== x.p.n) && p.kw.test(x.p.v[vi].re ? tn.replace(x.p.v[vi].re, ' ') : tn))){
      pendientes.shift(); x.nota = juntaNotas([x.nota, notaDicha(texto).nota]); ultimos = agregar(x.p, vi, x.qty); if (x.nota) ponerNota(ultimos, x.nota);
      return decirNova('Agregué ' + x.qty + ' ' + conOpcion(x.p.n, x.p.v[vi].label) + '. ' + despues(x.nota));
    }
  }
  // 2) NOVA ofreció una bebida o botana antes de cerrar.
  const deCierre = ofreciendo;
  if (ofreciendo){
    ofreciendo = false;
    if (NO_QUIERE.test(texto) || NO_OFERTA.test(limpio(texto))) return cerrar('');
    { const k = servicioDicho(limpio(texto)); if (k){ ponerServicio(k); return cerrar('Claro. '); } } // «para llevar»: no quiso y contestó lo que sigue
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
        return anotar([{p:of, qty, vi, oferta:deCierre}], n0.nota, '');
      }
    }
  }
  { const t = limpio(texto), m = t.match(QUE_SEAN);
    if (m && !pendientes.length && cuenta().items.length && cambiarCuantas(cuantasDice(m[1]))) return;
    if (!pendientes.length && QUIERE_ORDENAR.test(t)){ const h = saludado ? '' : '¡' + buenas() + '! '; saludado = true; return decirNova(h + (cuenta().items.length ? 'Claro. ¿Qué más te agrego?' : 'Claro. ¿Qué te preparo?')); }
    // «No, gracias» a «¿Algo más, o es todo?».
    if (!pendientes.length && !pideNota && !dudaQuita && cuenta().items.length && NO_OFERTA.test(t) && /\bgracias\b/.test(t)) return cerrar('');
    // La dirección, si ya dijo que es a domicilio.
    if (M.serv === 'domicilio' && !M.dir && !M.ubic && !pendientes.length && !telefonoDicho(texto) && /^\d{2,5}\s+[a-záéíóúñ]/i.test(direccionDicha(texto)) && !CAT.some(p => p.kw.test(tn))){ decirNova('Un momento, busco esa dirección.'); return conDireccion(direccionDicha(texto)); } }
  // 3) Notas para cocina.
  const nd = notaDicha(texto), esperaba = pideNota, completa = texto;
  pideNota = false;
  if (esperaba && !nd.nota && COMO_VIENE.test(tn)) return decirNova('Anotado: con todo.' + sigue());
  if (nd.nota && !paraTodas && !pendientes.length){
    const suyas = notasSueltas(texto, CAT, esperaba);
    if (suyas) return decirNova('Anotado: ' + lista(suyas) + '.' + sigue());
  }
  if (nd.nota && !paraTodas){
    const traeProducto = CAT.some(p => p.kw.test(nd.resto)), cierra = CIERRA.test(nd.resto);
    if (!traeProducto){
      // La nota va a las tortas recién agregadas; si no hay, a la última torta del carrito.
      const destino = ultimos.filter(i => esTorta(i) && cuenta().items.includes(i)); const torta = TODAS_.test(limpio(texto)) ? cuenta().items.filter(esTorta) : destino.length ? destino : [[...cuenta().items].reverse().find(esTorta)].filter(Boolean);
      if (!torta.length) return decirNova('Con gusto. Primero dime qué torta quieres y le pongo esa nota.');
      ponerNota(torta, nd.nota);
      if (cierra) return cerrar();
      return decirNova('Anotado: ' + nd.nota + '.' + sigue());
    }
    texto = nd.resto;
  }
  // 4) Saludos, dudas del menú y del negocio.
  const platica = charla(texto, CAT);
  if (platica){ saludado = true; if (esperaba) pideNota = true; return decirNova(esperaba ? platica.replace(/ ¿Algo más, o es todo\?$/, ' ¿La quieres con todo, o le quitamos algo?') : platica); }
  // 5) «Es todo».
  if ((CIERRA.test(texto) && texto.split(/\s+/).length <= 6) || (PIDE_MANDAR.test(limpio(texto)) && !NO_MANDES.test(limpio(texto)))){
    const p = pagoDichoEn(limpio(texto)); if (p && p !== DESPUES){ if (M.serv) M.pago = p; else M.pagoYa = p; } // «voy a pagar con Zelle»
    return cerrar();
  }
  // 5b) «Quita la coca».
  let quitado = '';
  { const q = pendientes.length ? null : quitarDicho(texto, CAT);
    // Pidió quitar algo pero no se alcanzó qué: NOVA pregunta (diciendo lo que lleva) y NO lo toma como pedido.
    if (q && q.duda) dudaQuita = cuenta().items.length > 0;
    if (q && q.duda) return decirNova(cuenta().items.length ? '¿Qué te quito? Llevas ' + loQueLleva() + '.' : 'Tu carrito está vacío, no hay nada que quitar. ¿Qué te preparo?');
    if (q && !q.resto) return decirNova(q.dicho + (cuenta().items.length ? 'Van ' + money(total()) + '. ¿Algo más, o es todo?' : 'Tu carrito quedó vacío. ¿Qué te preparo?'));
    if (q){ quitado = q.dicho; texto = q.resto; M.meta = 0; } }
  // 6) El pedido. «…y es todo» al final de la frase: se anota lo pedido y se cierra.
  const FIN_ = /[\s,.;]+(?:y\s+)?(?:(?:eso|ya|con eso)\s+)?(?:es|seria|son)\s+todo[\s.]*$/, dicho = norm(quitado ? texto : completa), fin = FIN_.test(dicho);
  const van = tortasVan() + pendientes.filter(x => x.p.c === 'Tortas').reduce((n, x) => n + x.qty, 0);
  const todo = interpretar(dicho.replace(FIN_, ''), CAT, pendientes), faltan = todo.filter(x => x.falta).map(x => '«' + x.falta + '»');
  { const pide = todo.filter(x => x.p && x.p.c === 'Tortas' && !(x.deEsa && x.nota)).reduce((n, x) => n + x.qty, 0);
    if ((pide || todo.anuncia) && van + Math.max(pide, todo.anuncia) >= GRANDE()){ pendientes = pendientes.filter(x => x.vi == null); return esGrande(quitado); } }
  const listas = pendientes.filter(x => x.vi != null); pendientes = pendientes.filter(x => x.vi == null);
  let pedido = [...listas, ...todo.filter(x => x.p)]; if (quitado && nd.nota) pedido.forEach(x => { x.nota = x.nota || nd.nota; });
  if (todo.anuncia > 1 && !quitado) M.meta = van + todo.anuncia;
  // «La de pavo sin cebolla» cuando ya lleva una de pavo: es una nota para esa, no otra torta.
  let puestas = [];
  if (!/\b(?:dame|quiero|quisiera|agreg\w*|pon(?:me)?|otr[ao]s?|anot\w*|sum\w*)\b/.test(dicho)) pedido = pedido.filter(x => {
    const suyas = x.deEsa && x.nota && x.vi == null && x.p.v.length > 1 ? cuenta().items.filter(i => esTorta(i) && (i.id === x.p.id || norm(sinNumero(i.nombre)) === norm(x.p.n))) : [];
    if (!suyas.length) return true;
    ponerNota(suyas, x.nota); puestas.push(x.p.n + ' ' + x.nota); return false;
  });
  const noHay = faltan.length ? 'No encontré ' + lista(faltan) + ' en el menú. ' : '';
  if (puestas.length && !pedido.length) return decirNova('Anotado: ' + lista(puestas) + '.' + (pendientes.length ? ' ' + preguntaOpcion() : sigue()));
  if (!pedido.length && todo.anuncia > 1 && !faltan.length){ saludado = true; return decirNova('Claro, ' + todo.anuncia + ' tortas. ¿De cuáles?'); }
  if (!pedido.length && !pendientes.length && cuenta().items.length){
    const t = limpio(texto), k = servicioDicho(t), p = pagoDichoEn(t);
    if (k){ ponerServicio(k); return decirNova('Claro, ' + {aqui:'para comer aquí', llevar:'para llevar', domicilio:'a domicilio'}[k] + '.' + sigue()); }
    if (p && p !== DESPUES && t.split(' ').length <= 7 && !/\bno\b/.test(t)){ if (M.serv) M.pago = p; else M.pagoYa = p; return deCierre ? cerrar('Va, con ' + p + '. ') : decirNova('Va, con ' + p + '.' + sigue()); }
  }
  if (!pedido.length && faltan.length) return decirNova(noHay + (pendientes.length ? preguntaOpcion() : '¿Me lo dices de otra forma?'));
  if (!pedido.length) return decirNova(pendientes.length ? 'No te entendí. ' + preguntaOpcion() : SI_SOLO.test(texto) && cuenta().items.length ? 'Claro. ¿Qué más te agrego?' : guion(tropiezo));
  const hola = ES_SALUDO.test(norm(texto)) && !saludado ? '¡' + buenas() + '! ' : ''; saludado = true;
  anotar(pedido, '', hola + quitado + (puestas.length ? 'Anotado: ' + lista(puestas) + '. ' : ''), noHay, fin);
}
// Con la orden a la vista y NOVA preguntando si está bien, repetirla no es pedir más, y lo que no se entiende no la
// saca de la pregunta. Devuelve qué hacer, o null si de veras pide un cambio.
const AGREGA_MAS = /\b(?:agreg\w*|anad\w*|sum\w*|anot\w*|otr[ao]s?|tambien|ademas|dame|deme|quiero|quisiera|pon(?:me|le|er|gan?)?|falt\w*|mas|extra|cambi\w*|en vez|en lugar|mejor|traeme|me das|add|another)\b/;
const PIDE_CAMBIO = /\b(?:agreg\w*|quit\w*|cambi\w*|corrig\w*|corrij\w*|elimin\w*|borr\w*|falt\w*|sobr\w*|otr[ao]s?|mejor|direccion|telefono|numero|nombre|domicilio|llevar|aqui|aca|propina|foto|cupon|descuento|sin|con)\b/;
const ESPERA_ = /\b(?:permiteme|permitame|dejame|deja|un momento|momentito|un segundo|a ver|reviso|revisar|checar|verificar|checo|verifico|espera\w*)\b/;
function enRepaso(texto, t2, CAT){
  const nota = notaDicha(texto), todo = interpretar(texto, CAT), dichos = todo.filter(x => x.p), conSi = t2.split(/\s+/).join(' ').match(/\b(?:si|ok|okay|correct[ao]|esta bien|todo bien|perfecto|asi es|es todo|seria todo|mandala|enviala)(?:\s+(?:por favor|gracias|nova|es todo|seria todo|esta bien|correct[ao]))*$/) && !/\bno\b/.test(t2);
  if (todo.length > dichos.length) return null; // pidió algo que no está en el menú
  if (dichos.length){
    if (AGREGA_MAS.test(t2) || QUITA_CLARO.test(t2) || /\bno\b/.test(t2)) return null;
    const items = cuenta().items, deEste = x => items.filter(i => x.p.suelto ? i.variante === x.p.v[0].label : i.id === x.p.id || norm(sinNumero(i.nombre)) === norm(x.p.n)), igual_ = x => deEste(x).filter(i => x.vi == null || i.variante === x.p.v[x.vi].label);
    if (!dichos.every(x => deEste(x).length)) return dichos.some(x => deEste(x).length) ? () => cerrar('Eso no lo tengo igual en tu orden. Si quieres algo más, di «agrega» y qué es. ') : null;
    if (!dichos.every(x => igual_(x).length >= x.qty)) return () => cerrar('En tu orden llevas ' + loQueLleva() + '. Si quieres otra, di «agrega otra»; si quieres cambiarla, dime qué le cambio. ');
    // Dijo una nota que a su torta le falta: se le pone. No se agrega otra.
    const nuevas = dichos.filter(x => x.nota && x.nota !== 'con todo' && igual_(x).some(esTorta) && !igual_(x).some(i => (i.modificaciones || []).join(', ').includes(x.nota)));
    if (nuevas.length){ nuevas.forEach(x => ponerNota(igual_(x).filter(esTorta).slice(0, x.qty), x.nota)); return () => cerrar('Le puse ' + lista(nuevas.map(x => '«' + x.nota + '»')) + '. '); }
    return conSi && !porCobrarYa() ? () => enviar() : () => cerrar('Sí, eso es lo que llevas. ');
  }
  if (nota.nota || PIDE_CAMBIO.test(t2) || ES_NO.test(t2) && !ESPERA_.test(t2) || pagoDichoEn(t2) || SI_SOLO.test(texto)) return null;
  if (conSi && !porCobrarYa()) return () => enviar();
  if (ESPERA_.test(t2)) return () => decirNova('Claro, revísala con calma. Cuando esté bien, di «sí» y la mando.');
  const p = charla(texto, CAT);
  return () => cerrar(p ? p.replace(/ ¿Algo más, o es todo\?$/, '') + ' ' : 'No te entendí. Di «sí» para mandarla, o dime qué le cambio. ');
}
// Pedidos grandes: NOVA no los toma, los programa el equipo por teléfono (la misma regla del carrito, en app.js).
const GRANDE = () => window.TT_GRANDE || 10;
function esGrande(antes){
  M.meta = 0; M.grande = true; saludado = true;
  const n = tortasVan();
  decirNova((antes || '') + 'Para pedidos grandes, de 10 tortas o más, llámanos por favor con anticipación al 210-867-8210 para programar tu pedido.' + (n ? ' Por aquí ' + (n < GRANDE() ? 'llevas ' + n + (n > 1 ? ' tortas. ¿Las dejamos así?' : ' torta. ¿La dejamos así?') : 'puedo tomarte hasta ' + (GRANDE() - 1) + '.') : ' Gracias.'));
}
const PIDE_CONFIRMAR = /\b(?:confirm\w*|revis\w*|verific\w*|checa\w*)\b.*\b(?:orden|pedido|carrito|cuenta)\b/;
const YA_PUSO = /(?:^|\s)(?:ya\s+(?:(?:te|le|l[ao]s?)\s+)*(?:agregue|agregamos|puse|pusimos|meti|anadi|escogi|seleccione|marque|toque|pedi|ordene)|(?:acabo|acabamos)\s+de\s+(?:agregar|poner|pedir|escoger|seleccionar|meter)|puse|pusimos|meti|anadi|escogi|agregamos|(?:ya\s+)?(?:tengo|hay)\b.*\ben\s+(?:el|mi)\s+carrito)(?=\s|$)/;
// «Agregué» (ya lo hizo) y «agregue» (hágalo usted) solo se distinguen por el acento; si el micrófono no lo puso, cuenta
// como hecho cuando lo último fue tocar justo eso en el menú.
function yaPuso(texto){
  const l = limpio(texto), con = String(texto).toLowerCase().normalize('NFC');
  if (/\b(?:no|quiero|quisiera|dame|ponme|agrega|agregame|agregale|otr[ao]s?|falta\w*|quita\w*)\b/.test(l)) return false;
  return YA_PUSO.test(l) || /agregué|añadí|seleccioné|escogí/.test(con) || (/(?:^|\s)agregue\s/.test(l) && M.delMenu && cuenta().items.length > 0);
}
function confirmarPuestas(texto){
  const items = cuenta().items, todo = interpretar(texto, catalogo()), dichos = todo.filter(x => x.p);
  const suyas = x => items.filter(i => x.p.suelto ? i.variante === x.p.v[0].label : i.id === x.p.id || norm(sinNumero(i.nombre)) === norm(x.p.n));
  const cuadra = dichos.every(x => suyas(x).length >= x.qty) && !todo.some(x => x.falta) && todo.anuncia <= tortasVan();
  saludado = true;
  if (!cuadra){ const t = 'En tu carrito llevas ' + loQueLleva() + '. Si falta algo, di «agrega» y qué es. '; return M.pide ? cerrar(t) : decirNova(t.trim()); }
  dichos.forEach(x => { if (x.nota) ponerNota(suyas(x).filter(esTorta).slice(0, x.qty), x.nota); });
  if (M.pide) return cerrar('Sí, eso es lo que llevas. ');
  if (PIDE_CONFIRMAR.test(limpio(texto))) return cerrar('Sí, llevas ' + loQueLleva() + '. ');
  ultimos = items.filter(esTorta); const conNota = ultimos.some(i => (i.modificaciones || []).length);
  decirNova('Sí, llevas ' + loQueLleva() + '. ' + despues(conNota));
}
// Mete al carrito lo pedido (o lo deja pendiente si falta decir la opción) y contesta.
function anotar(pedido, nota, antes, noHay, fin){
  if (pedido.some(x => x.p.c === 'Tortas') && tortasVan() + [...pendientes, ...pedido].filter(x => x.p.c === 'Tortas').reduce((n, x) => n + x.qty, 0) >= GRANDE()) return esGrande(antes);
  M.delMenu = false;
  const hechos = [], vacio = !cuenta().items.length, varias = pedido.length > 1; let conNota = '', algunaNota = false; ultimos = [];
  const antesPend = pendientes.slice();
  for (const x of pedido){
    x.nota = x.nota || nota || '';
    // Ya se estaba preguntando la opción de ese mismo producto: no se duplica; si ahora sí la dijo, queda contestada.
    const ya = antesPend.find(q => q.p.id === x.p.id && q.p.n === x.p.n && pendientes.includes(q));
    if (ya && x.vi == null){ ya.nota = juntaNotas([ya.nota, x.nota]); continue; }
    if (ya){ pendientes.splice(pendientes.indexOf(ya), 1); if (x.qty === 1) x.qty = ya.qty; x.nota = x.nota || ya.nota || ''; }
    if (x.nota) algunaNota = true;
    if (x.vi == null){ pendientes.push({p:x.p, qty:x.qty, vi:null, nota:x.nota, oferta:x.oferta}); continue; }
    const nuevos = agregar(x.p, x.vi, x.qty), seVe = x.nota && x.nota !== 'con todo' && esTorta(nuevos[0]); ultimos.push(...nuevos);
    if (x.nota && esTorta(nuevos[0])) ponerNota(nuevos, x.nota);
    hechos.push(x.qty + ' ' + (x.p.v.length > 1 ? conOpcion(x.p.n, x.p.v[x.vi].label) : x.p.n) + (seVe && varias ? ' ' + x.nota : ''));
    if (seVe && !varias) conNota = ' con la nota «' + x.nota + '»';
  }
  // Es el primer producto de otra orden mientras NOVA sigue la anterior: esa tarjeta se encoge sola.
  if (vacio && cuenta().items.length && sigo && !sigo.chica){ sigo.chica = true; sigo.pregunta = false; recordar(); }
  const dicho = (antes || '') + (hechos.length ? 'Agregué ' + lista(hechos) + conNota + '. ' : 'Anotado. ') + (noHay || '');
  if (fin && !pendientes.length) return cerrar(dicho);
  decirNova(dicho + despues(algunaNota));
}
// Lo que la persona tocó en el menú: ya está en el carrito, y NOVA lo cuenta como si se lo hubieran dicho.
function delMenu(items){
  if (apagada || !items || !items.length || M.enviando) return;
  M.delMenu = true;
  const i = items[0], n = sinNumero(i.nombre), que = items.length + ' ' + (i.variante && (i.variantesDisp || []).length > 1 ? conOpcion(n, i.variante) : n);
  // Si justo estaba preguntando la opción de ese producto, ya quedó contestada.
  if (pendientes.length && pendientes[0].p.kw.test(norm(n))) pendientes.shift();
  if (cuenta().items.length === items.length && sigo && !sigo.chica){ sigo.chica = true; sigo.pregunta = false; recordar(); }
  chat.push({q:'yo', t:'Toqué en el menú: ' + que}); ultimos = items.slice(); ofrecida = null; pideNota = false; tropiezos = silencios = 0;
  const dicho = 'Agregué ' + que + '. ';
  if (M.pide === 'borrar') M.pide = '';
  // NOVA cerrada: no habla ni se abre; lo anota para cuando vuelvan. A media confirmación, repite su pregunta.
  if (!abierta){ if (!M.pide || M.soloNombre) chat.push({q:'nova', t:dicho + despues()}); else porRepetir = dicho; return; }
  if (M.pide && !M.soloNombre) return cerrar(dicho);
  decirNova(dicho + despues());
}
let porRepetir = '';
// Botón «Pagar»: directo a cerrar la orden a toques, sin sugerencias, y preguntando cómo paga.
function pagarYa(){
  if (M.enviando) return;
  chat.push({q:'yo', t:enMostrador() ? 'Cobrar' : 'Pagar'}); ofrecio = true; ofreciendo = false; ofrecida = null; pideNota = false; silencios = 0;
  pendientes = pendientes.filter(x => !x.oferta); M.quierePagar = true; cerrar('');
}
window.addEventListener('tt:del-menu', e => { try { delMenu(e.detail && e.detail.items); } catch (x) {} });
// Una línea siempre a la vista con lo que lleva la orden; al tocarla se abre el carrito.
function llevaEl(){
  if (!cuenta().items.length || document.getElementById('nvo-fondo') || M.pide === 'confirma') return null;
  return el('div', {class:'nvo-lleva'},
    el('button', {type:'button', class:'nvo-lleva-o', 'aria-label':'Ver tu orden: ' + loQueLleva() + ', ' + money(total()), onclick:() => { try { if (window.abrirCarrito) window.abrirCarrito(); } catch (e) {} }},
      el('span', {class:'nvo-lleva-q'}, el('small', {}, 'Tu orden, ', el('u', {}, 'ver')), el('span', {}, loQueLleva())), el('b', {}, money(total()))),
    el('button', {type:'button', class:'nvo-pagar', onclick:pagarYa}, enMostrador() ? 'Cobrar' : 'Pagar'));
}
window.addEventListener('tt:carrito', () => {
  const c = raiz && raiz.querySelector('.nvo-panel .nvo-cab'); if (!c) return;
  const v = raiz.querySelector('.nvo-lleva'), n = verTomadas ? null : llevaEl(); if (v) v.remove(); if (n) c.after(n);
});
// Lo que NOVA pregunta después de anotar: la opción que falta, cómo quiere la torta, o si es todo.
function despues(notaYa){
  if (pendientes.length) return preguntaOpcion();
  const van = 'Van ' + money(total()) + '.';
  if (!notaYa && ultimos.some(i => esTorta(i) && !(i.modificaciones || []).length)){ pideNota = true; return van + (ultimos.filter(esTorta).length > 1 ? ' ¿Cómo las quieres, con todo o les quitamos algo?' : ' ¿Cómo la quieres, con todo o le quitamos algo?'); }
  return van + sigue();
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
function soltarMicrofono(){ continua = false; oido = []; clearTimeout(finOido); clearTimeout(espera); if (escuchando) try { rec.stop(); } catch (e) {} }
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
  if (oido.length){ continua = false; return soltarOido(); } // lo tocó para decir «ya terminé»
  if (escuchando || continua){ continua = false; clearTimeout(espera); if (window.speechSynthesis) speechSynthesis.cancel(); if (escuchando) try { rec.stop(); } catch (e) {} aviso = ''; return pintar(); }
  continua = true; silencios = 0; if (window.speechSynthesis) speechSynthesis.cancel();
  // La primera vez, NOVA saluda en voz y luego escucha.
  if (!saludoDicho && voz && window.speechSynthesis && chat.length === 1 && chat[0].q === 'nova'){ saludoDicho = true; pintar(); return hablar(chat[0].t); }
  saludoDicho = true;
  escuchar();
}
// NOVA no contesta a la primera pausa: mientras el cliente dicta su orden junta lo que va diciendo y espera a que
// termine. Si dijo cuántas tortas son y todavía faltan, o se quedó en «y una de…», espera más.
let oido = [], finOido = null;
const SIGO_OYENDO = () => 'Te sigo escuchando: «' + oido.join(', ') + '»';
function esperaMas(t){
  const l = limpio(t), ult = limpio(oido[oido.length - 1] || '');
  if (M.pide || TERMINE.test(ult) || /\b(?:es|seria) todo$/.test(l) || QUITA_CLARO.test(l) || QUE_LLEVA.test(l) || CUANTO.test(l)) return 0;
  const colgada = /\b(?:y|con|sin|de|del|una?|dos|tres|otra|la|las|pero|tambien|solamente|van a ser|quiero|voy a (?:ordenar|pedir)|este|eh)$/.test(l);
  if (!CAT_DICE(l)) return colgada && oido.length ? 3500 : 0;
  const x = interpretar(t, catalogo()), n = x.filter(y => y.p && y.p.c === 'Tortas').reduce((s, y) => s + y.qty, 0);
  if (Math.max(n, x.anuncia) >= GRANDE()) return 0; // pedido grande: se le dice de una vez que llame
  return colgada || x.anuncia > n ? 3500 : 1500;
}
function recibir(t){
  oido.push(t);
  if (!esperaMas(oido.join(', '))) return soltarOido();
  aviso = SIGO_OYENDO(); pintar();
}
function soltarOido(){
  clearTimeout(finOido); const t = oido.join(', '); oido = []; if (!t) return;
  if (escuchando && rec && !oyo){ rec.dejada = true; escuchando = false; try { rec.stop(); } catch (e) {} }
  aviso = ''; procesar(t);
}
function escuchar(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR || escuchando) return;
  rec = new SR(); rec.lang = 'es-US'; rec.interimResults = false; rec.maxAlternatives = 4; oyo = false;
  rec.onstart = () => { escuchando = true; aviso = oido.length ? SIGO_OYENDO() : 'Te escucho… (toca el micrófono para terminar)'; pintar(); };
  const este = rec;
  rec.onspeechstart = () => { if (oido.length && !este.dejada){ clearTimeout(finOido); finOido = setTimeout(soltarOido, 15000); } };
  rec.onresult = e => { if (este.dejada) return; oyo = true; aviso = ''; recibir(mejorOida(e.results[0])); };
  rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'audio-capture' || e.error === 'service-not-allowed'){ continua = false; aviso = 'No hay acceso al micrófono aquí. Escribe tu orden.'; } };
  rec.onend = () => {
    if (este.dejada) return; // esa ya se soltó
    escuchando = false; if (/^Te (?:sigo )?escuch/.test(aviso)) aviso = '';
    // Está a media orden: se vuelve a abrir el micrófono enseguida. Si ya no dijo nada más, NOVA contesta.
    if (oido.length){
      clearTimeout(finOido);
      if (!oyo || !continua) return soltarOido();
      escuchar(); finOido = setTimeout(soltarOido, esperaMas(oido.join(', ')) || 1500); return;
    }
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
  if (!entrada) entrada = el('button', {type:'button', class:'nvo-sello', 'aria-label':'Ordenar con NOVA, hablando o escribiendo', 'aria-expanded':'false', onclick:() => mostrar(!abierta, true)}, el('span', {class:'nvo-mic', 'aria-hidden':'true'}, '🎙'), 'NOVA', el('span', {class:'nvo-sello-o'}));
  if (!entrada.isConnected){
    const barra = document.getElementById('menu-tabs-bar');
    entrada.classList.toggle('nvo-flota', !barra);
    if (barra) barra.prepend(entrada); else document.body.append(entrada);
  }
  entrada.setAttribute('aria-expanded', String(abierta));
  // Con el panel cerrado, el botón dice qué orden lleva NOVA (así se sabe dónde ver cómo va, también tras recargar).
  const lleva = sigo && !abierta ? '#' + sigo.ticket : '';
  entrada.querySelector('.nvo-sello-o').textContent = lleva;
  entrada.setAttribute('aria-label', lleva ? 'NOVA lleva tu orden ' + lleva + '. Toca para ver cómo va' : 'Ordenar con NOVA, hablando o escribiendo');
}
const el = (tag, attrs, ...hijos) => { const e = document.createElement(tag); for (const k in attrs || {}){ const v = attrs[k]; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); } for (const h of hijos.flat()) if (h != null && h !== false) e.append(h.nodeType ? h : document.createTextNode(h)); return e; };
// El panel se acomoda entre la barra de perfil (arriba) y la barra del personal (abajo): en un teléfono, con el alto
// fijo de antes, su título y su botón de cerrar quedaban escondidos detrás de la barra de perfil.
function medirHueco(){
  if (!raiz) return;
  const pb = document.getElementById('perfil-barra'), nav = document.getElementById('tt-navbar');
  // En un teléfono chico cada renglón cuenta: el panel tapa la barra de perfil (que se va con la página) y gana su lugar.
  const arriba = pb && !(window.innerHeight < 620 && getComputedStyle(pb).position === 'static') ? Math.max(0, Math.round(pb.getBoundingClientRect().bottom)) : 0;
  const abajo = nav && nav.offsetHeight ? Math.max(0, Math.round(window.innerHeight - nav.getBoundingClientRect().top)) : 0;
  raiz.style.setProperty('--nvo-abajo', (abajo + 12) + 'px');
  raiz.style.setProperty('--nvo-alto', Math.max(140, window.innerHeight - abajo - 12 - arriba - 8) + 'px');
}
// «toque»: la abrió la persona con su dedo. Solo entonces NOVA saluda en voz (el navegador no deja hablar a una
// página que nadie ha tocado, y NOVA tampoco debe hablar sola cuando se abre por un aviso del pedido).
function mostrar(si, toque){
  abierta = si;
  if (si) medirHueco();
  if (!si){ continua = false; M.ubicando = false; clearTimeout(espera); if (escuchando) try { rec.stop(); } catch (e) {} if (window.speechSynthesis) speechSynthesis.cancel(); }
  else if (porRepetir){ const d = porRepetir; porRepetir = ''; cerrar(d); }
  else if (!chat.length) chat.push({q:'nova', t:APERTURAS[Math.floor(Math.random() * APERTURAS.length)](buenas())});
  pintar();
  if (si && toque && !saludoDicho && voz && window.speechSynthesis && chat.length === 1 && chat[0].q === 'nova'){ saludoDicho = true; hablar(chat[0].t); }
  if (si) setTimeout(() => { const c = raiz.querySelector('.nvo-chat'); if (c) c.scrollTop = c.scrollHeight; }, 0);
}
const ETIQUETA = {aqui:'Comer aquí', llevar:'Para llevar', domicilio:'A domicilio'};
const FORMA_ICONO = {Efectivo:'💵', Tarjeta:'💳', 'Cash App':'$', Zelle:'Z', Venmo:'V'}, FORMA_CLASE = {Efectivo:'fe', Tarjeta:'ft', 'Cash App':'fc', Zelle:'fz', Venmo:'fv'};
// Ya escogió: qué sigue. Con Cash App, Zelle y Venmo, a dónde enviar y cuánto.
function formaEl(o, yo){
  const c = CUENTAS[o.forma], t = totalDe(o), cambiar = el('button', {type:'button', class:'nvo-liga', onclick:yo('Cambiar forma de pago', cambiarForma)}, 'Cambiar forma de pago');
  if (!c) return el('div', {class:'nvo-pago'}, el('span', {class:'nvo-pago-d'}, o.forma === AL_RECOGER ? 'Pagas al recibir tu orden.' : 'Pagas' + (t ? ' ' + money(t) : '') + (o.forma === 'Efectivo' ? ' en efectivo' : ' con tarjeta') + ' al recibir tu orden.'), cambiar);
  const titulo = el('div', {class:'nvo-pago-t'}, el('b', {}, 'Pago con ' + o.forma), t && !faltaEnvio(o) ? el('span', {class:'nvo-pago-m'}, money(t)) : null);
  if (o.envio) return el('div', {class:'nvo-pago'}, titulo, el('span', {class:'nvo-pago-d'}, 'Avisaste que ya enviaste tu pago. En cuanto el personal lo confirme, aquí sale tu comprobante.'), cambiar);
  if (faltaEnvio(o)) return el('div', {class:'nvo-pago'}, titulo, el('span', {class:'nvo-pago-d'}, 'Todavía no envíes nada: falta sumar el envío. En cuanto un repartidor tome tu orden, aquí salen el total y los datos.'), cambiar);
  return el('div', {class:'nvo-pago'}, titulo,
    el('div', {class:'nvo-dato'}, el('span', {}, el('b', {}, c.dato), c.dueno && el('small', {}, 'A nombre de ' + c.dueno)), el('button', {type:'button', class:'nvo-op', onclick:() => copiarDato(c.copia)}, o.copiado ? 'Copiado' : 'Copiar')),
    el('span', {class:'nvo-pago-d nvo-pago-n'}, 'Envía ' + (t ? money(t) : 'el total') + ' y pon en la nota: orden #' + o.ticket + '.'),
    // Al abrir la app, la cuenta queda copiada: a veces Cash App abre en su inicio, sin decir a quién pagar.
    c.liga && t ? el('a', {class:'nvo-op', href:c.liga(t, o), target:'_blank', rel:'noopener noreferrer', onclick:() => { o.abrioApp = true; copiarDato(c.copia); }}, 'Abrir ' + o.forma) : null,
    c.liga && t && o.abrioApp ? el('div', {class:'nvo-pago-d nvo-sin-datos'}, el('b', {}, '¿No te salió a quién pagar?'), el('ol', {}, el('li', {}, 'En ' + o.forma + ' escribe ' + money(t) + ' y toca «Pay» o «Pagar».'), el('li', {}, 'En «To» o «Para» pega ' + c.dato + ' (ya está copiado).'), el('li', {}, 'Revisa el nombre y envía.'))) : null,
    el('button', {type:'button', class:'nvo-op nvo-si', onclick:yo('Ya envié el pago', yaEnvie)}, 'Ya envié el pago'), cambiar);
}
// El pago dentro del aviso del pedido: las formas de pago, los datos para enviarlo o la guía de la tarjeta.
function pagoEl(o){
  if (!puedePagar(o) || !o.doc) return null;
  const yo = (t, f) => () => { chat.push({q:'yo', t}); f(); };
  if (faltaTipo(o)){ const n = baseDe(o), c = C$().cargoDe(n);
    return el('div', {class:'nvo-pago', role:'group', 'aria-label':'Crédito o débito'}, el('div', {class:'nvo-pago-t'}, el('b', {}, '¿Crédito o débito?')), el('span', {class:'nvo-pago-d'}, 'Con crédito se suma un cargo de ' + C$().CARGO.pct + ' %' + (n ? ' (' + money(c) + ')' : '') + '. Con débito no hay cargo.'),
      el('div', {class:'nvo-formas'}, [['debito', 'Débito', n], ['credito', 'Crédito', n + c]].map(x => el('button', {type:'button', class:'nvo-forma', onclick:yo(x[1], () => ponerTipo(o, x[0]))}, el('span', {}, el('b', {}, x[1]), n ? el('small', {}, money(x[2])) : null)))),
      el('button', {type:'button', class:'nvo-liga', onclick:yo('Cambiar forma de pago', cambiarForma)}, 'Cambiar forma de pago')); }
  if (!guiando(o)) return o.forma ? formaEl(o, yo) : el('div', {class:'nvo-pago', role:'group', 'aria-label':'Cómo quieres pagar tu orden'},
    el('div', {class:'nvo-pago-t'}, el('b', {}, '¿Cómo quieres pagar?'), totalDe(o) ? el('span', {class:'nvo-pago-m'}, money(totalDe(o))) : null),
    el('div', {class:'nvo-formas'}, METODOS.map(m => el('button', {type:'button', class:'nvo-forma', onclick:yo(m, () => elegirForma(m))},
      el('span', {class:'nvo-forma-i ' + FORMA_CLASE[m], 'aria-hidden':'true'}, FORMA_ICONO[m]), el('span', {}, el('b', {}, m), el('small', {}, FORMA_SUB[m] || (pagoAqui ? 'En línea' : 'Al recibir')))))));
  const k = o.tarjeta === 'guia' ? 0 : o.tarjeta === 'abierto' ? 1 : 2, t = totalDe(o);
  // La liga es un enlace de verdad (no un botón que abre ventanas): así el navegador no lo bloquea.
  const liga = (texto, fuerte) => el('a', {class:'nvo-op nvo-abrir-pago' + (fuerte ? ' nvo-si' : ''), href:ligaDe(o), target:'_blank', rel:'noopener noreferrer', onclick:abrioPago}, texto);
  const paso = (i, titulo, ...cuerpo) => el('li', {class:i < k ? 'hecho' : i === k ? 'ahora' : '', 'aria-current':i === k ? 'step' : null}, el('span', {class:'nvo-paso-t'}, titulo), i === k && el('div', {class:'nvo-paso-c'}, cuerpo));
  return el('div', {class:'nvo-pago'},
    el('div', {class:'nvo-pago-t'}, el('b', {}, 'Pago con tarjeta'), PAGO.prueba && el('span', {class:'nvo-prueba'}, 'Modo de prueba'), t ? el('span', {class:'nvo-pago-m'}, money(t)) : null),
    PAGO.prueba && el('p', {class:'nvo-prueba-n'}, 'No se cobra dinero real. Tarjeta de prueba: 4242 4242 4242 4242, con cualquier fecha futura y cualquier CVC.' + (PAGO.fijo && t ? ' La página de prueba cobra ' + money(PAGO.fijo) + ' fijo, no los ' + money(t) + ' de tu orden.' : '')),
    el('ol', {class:'nvo-pasos', 'aria-label':'Pasos para pagar con tarjeta'},
      paso(0, 'Abre el pago seguro', el('span', {class:'nvo-paso-d'}, 'Se abre la página de Stripe en otra pestaña.'), liga('Abrir pago seguro', true)),
      paso(1, 'Paga en la página de Stripe', el('span', {class:'nvo-paso-d'}, 'Escribe tu correo y tu tarjeta, y toca «Pagar».' + (!PAGO.fijo && t ? ' Revisa que el monto diga ' + money(t) + '.' : '')),
        el('button', {type:'button', class:'nvo-op nvo-si', onclick:yo('Ya pagué', yaPague)}, 'Ya pagué'), liga('Abrir Stripe otra vez')),
      // En el paso 3 no se ofrece pagar de nuevo: solo una liga chica por si el pago no pasó. En modo de prueba se
      // dice además dónde se confirma el cobro, porque quien prueba hace también de personal.
      paso(2, 'Recibe tu comprobante', el('span', {class:'nvo-paso-d'}, 'Confirmando tu pago con el personal. Esta pantalla avanza sola.'),
        PAGO.prueba && el('span', {class:'nvo-prueba-n'}, 'Para probar: en el panel Admin, toca Cobrar en esta orden y elige «Pagado con Tarjeta».'),
        el('a', {class:'nvo-liga nvo-abrir-pago', href:ligaDe(o), target:'_blank', rel:'noopener noreferrer', onclick:abrioPago}, '¿No pasó tu pago? Abrir Stripe otra vez'))),
    el('button', {type:'button', class:'nvo-liga', onclick:yo('Cambiar forma de pago', cambiarForma)}, 'Cambiar forma de pago'));
}
// La orden ya cobrada: una miniatura del comprobante con sus botones.
function compEl(o){
  if (!o.pagada) return null;
  const c = o.comp, metodo = String((o.doc && o.doc.metodoPagoReal) || '').replace(/\s+/g, ' ').trim().slice(0, 30);
  return el('div', {class:'nvo-comp'},
    c && c.url && el('img', {class:'nvo-comp-mini', src:c.url, alt:c.alt, width:c.w, height:c.h}),
    el('div', {class:'nvo-comp-d'}, el('b', {}, 'Pago confirmado'), metodo && el('span', {}, metodo),
      c && c.url ? el('div', {class:'nvo-comp-b'}, el('button', {type:'button', class:'nvo-op nvo-si nvo-comp-ver', onclick:abrirVisor}, 'Ver comprobante'), el('a', {class:'nvo-op nvo-comp-guardar', href:c.url, download:c.nombre, 'aria-label':'Guardar la imagen del comprobante'}, 'Guardar'))
        : el('span', {class:'nvo-nota'}, c && c.falla ? 'No pude armar la imagen del comprobante en este aparato.' : 'Preparando tu comprobante…'),
      // Ya pagada no hay nada pendiente aquí: se puede quitar de la pantalla. El pedido sigue guardado.
      el('button', {type:'button', class:'nvo-liga nvo-quitar', onclick:() => { dejarDeSeguir(); pintar(); }}, 'Quitar de aquí')));
}
// El comprobante en grande, encima de todo, con guardar y compartir.
function visorEl(){
  const c = sigo && sigo.comp; if (!visor || !c || !c.url) return null;
  return el('div', {class:'nvo-visor', role:'dialog', 'aria-modal':'true', 'aria-label':'Tu comprobante de pago', onclick:e => { if (e.target === e.currentTarget) cerrarVisor(); }},
    el('div', {class:'nvo-visor-c'},
      el('div', {class:'nvo-visor-cab'}, el('b', {}, 'Tu comprobante'), el('button', {type:'button', class:'nvo-visor-x', 'aria-label':'Cerrar el comprobante', onclick:cerrarVisor}, '✕')),
      el('div', {class:'nvo-visor-img'}, el('img', {class:'nvo-comp-img', src:c.url, alt:c.alt, width:c.w, height:c.h})),
      el('p', {class:'nvo-visor-n'}, 'Es tu constancia de que la orden está pagada. Para dejarla en tus fotos, mantén presionada la imagen.'),
      el('div', {class:'nvo-visor-b'}, el('a', {class:'nvo-op nvo-si nvo-comp-guardar', href:c.url, download:c.nombre}, 'Guardar imagen'),
        puedeCompartir() && el('button', {type:'button', class:'nvo-op nvo-comp-compartir', onclick:compartir}, 'Compartir'))));
}
// El avance del pedido: los pasos en orden, con el de ahora resaltado. A domicilio hay uno más («En camino»).
// Mientras NOVA guía el pago con tarjeta, la lista del avance se guarda para dejarle el lugar a los pasos del pago.
// «enAviso»: la copia que va dentro del aviso de la página; esa siempre sale completa y sin flecha para encoger.
function vivoEl(enAviso){
  const o = sigo, dom = o.serv === 'domicilio', orden = dom ? ['NUEVO','EN_COCINA','LISTO','EN_CAMINO','ENTREGADO'] : ['NUEVO','EN_COCINA','LISTO','ENTREGADO'];
  let k = orden.indexOf(o.estado); if (k < 0) k = o.estado === 'EN_CAMINO' ? 2 : 0;
  const cobro = o.estado === 'CANCELADO' ? '' : o.pagada ? 'Pagada' : 'Por pagar';
  // Encogida: un renglón con el número, cómo va y si está pagada. Con un toque se abre.
  if (o.chica && !enAviso) return el('div', {class:'nvo-vivo nvo-chica', role:'status', 'aria-live':'polite'},
    el('button', {type:'button', class:'nvo-vivo-abre', 'aria-expanded':'false', title:'Ver el avance de esta orden', onclick:() => encoger(false, true)},
      el('b', {}, el('span', {class:'nvo-chica-o'}, 'Orden '), '#' + o.ticket),
      el('span', {class:'nvo-chica-e'}, o.estado === 'CANCELADO' ? 'Cancelada' : dom && o.estado === 'LISTO' ? 'Lista para salir' : PASOS[o.estado] || ''),
      cobro && el('span', {class:'nvo-chica-p'}, cobro), el('span', {class:'nvo-chica-f', 'aria-hidden':'true'}, '▾')));
  const fin = o.estado === 'ENTREGADO', guia = guiando(o), pago = pagoEl(o);
  return el('div', {class:'nvo-vivo', role:'status', 'aria-live':'polite'},
    el('div', {class:'nvo-vivo-t'}, el('b', {}, 'Orden #' + o.ticket), el('span', {}, cobro),
      !enAviso && el('button', {type:'button', class:'nvo-vivo-encoge', 'aria-expanded':'true', 'aria-label':'Encoger el avance de la orden', title:'Encoger', onclick:() => encoger(true, true)}, '▴')),
    el('div', {class:'nvo-vivo-f'}, fraseDe(o)),
    puedeUbicTarde(o) && el('button', {type:'button', class:'nvo-op nvo-gps nvo-gps-tarde' + (conGps(o) ? '' : ' nvo-si'), disabled:o.ubicando ? '' : false, onclick:() => ubicTarde(o)}, o.ubicando ? 'Tomando tu ubicación…' : conGps(o) ? 'Actualizar mi ubicación' : 'Mandar mi ubicación'),
    faltaFoto(o) && el('button', {type:'button', class:'nvo-op nvo-foto-tarde', onclick:() => conCamara(f => fotoTarde(o, f))}, 'Agregar foto de tu entrada'),
    pago, compEl(o), (enAviso && hayStaff() && !deCliente(o)) ? null : waEl(o), // en el aviso, el personal ya lo tiene en la franja fija
    o.estado !== 'CANCELADO' && !guia && el('ol', {class:'nvo-ruta'}, orden.map((p, i) => el('li', {class:fin || i < k ? 'hecho' : i === k ? 'ahora' : ''}, dom && p === 'LISTO' ? 'Lista para salir' : PASOS[p]))),
    !terminado(o.estado) && !pago && !o.pagada && el('div', {class:'nvo-vivo-n'}, o.fallo ? 'No pude conectarme para avisarte en vivo. Tu orden sí quedó registrada.' : 'No tienes que hacer nada: esta pantalla avanza sola.'));
}
// El mismo avance, dentro del aviso «Tu pedido fue registrado» que la página muestra al enviar.
let vistoEnAviso = '';
function pintarEnAviso(){
  const btn = document.getElementById('btn-cerrar-confirmacion'), fila = btn && btn.parentElement, caja = fila && fila.parentElement;
  let hueco = document.getElementById('nvo-vivo-aviso');
  if (!caja || !sigo){ if (hueco) hueco.remove(); return; }
  if (!hueco || hueco.parentElement !== caja){ if (hueco) hueco.remove(); hueco = el('div', {id:'nvo-vivo-aviso'}); caja.insertBefore(hueco, fila); }
  hueco.replaceChildren(vivoEl(true));
  // «Enviar por WhatsApp» va además en la franja fija de abajo: se ve sin bajar, junto a «Nueva orden».
  { const v = document.getElementById('tt-aviso-wa'); if (v) v.remove(); const b = waManda(sigo, 'tt-aviso-wa', 'nvo-aviso-wa'); if (b){ fila.style.flexWrap = 'wrap'; fila.prepend(b); } }
  // Ese aviso se desplaza por dentro. Cuando el pago cambia de paso (y solo entonces, para no pelear con el dedo de
  // la persona) se recorre lo justo para que lo que toca —el paso actual o el comprobante— quede a la vista.
  const clave = sigo.id + '|' + sigo.tarjeta + sigo.forma + sigo.envio + (sigo.doc ? 1 : 0) + '|' + (sigo.pagada && sigo.comp ? 'pagada' : '');
  if (clave !== vistoEnAviso){
    const antes = vistoEnAviso; vistoEnAviso = clave;
    const toca = hueco.querySelector('.nvo-pasos li.ahora, .nvo-comp, .nvo-pago');
    // La franja fija de botones tapa la parte de abajo: se descuenta su alto para que nada quede detrás.
    if (toca && antes.split('|')[0] === sigo.id) try { toca.style.scrollMarginBottom = (fila.offsetHeight + 8) + 'px'; toca.scrollIntoView({block:'nearest'}); } catch (e) {}
  }
}
// Lo que se ve atrás de NOVA: la categoría de lo que se está pidiendo, y al cerrar, la orden con su total.
const SECCION = {Tortas:'tortas', Bebidas:'drinks', Botanas:'botanas'};
function ponerFondo(texto, habia){
  if (!FRENTE || !abierta) return;
  const its = cuenta().items, t = norm(texto || '');
  const nuevo = its.length > habia ? its[its.length - 1] : null, pend = !nuevo && pendientes[0] && pendientes[0].p;
  const tab = nuevo || pend ? SECCION[CATEGORIA((nuevo || pend).categoria)] : ofreciendo || /\b(?:bebidas?|tomar|refrescos?|micheladas?|drinks?)\b/.test(t) ? 'drinks' : /\b(?:botanas?|snacks?|papas)\b/.test(t) ? 'botanas' : /\btortas?\b/.test(t) ? 'tortas' : '';
  if (!tab) return;
  try {
    if (window._menuTabActivo !== tab) window.switchMenuTab(tab, document.querySelector('.menu-tab[data-tab="' + tab + '"]'));
    const n = (nuevo || pend || {}).nombre, c = n && [...document.querySelectorAll('#tab-' + tab + ' .prod-card')].find(x => norm(x.textContent).includes(norm(n)));
    if (c) c.scrollIntoView({block:'start', behavior:'smooth'}); // queda arriba, donde el panel no la tapa
  } catch (e) {}
}
// La orden como va a salir: productos con sus notas, para dónde, a nombre de quién, cómo se paga y el total (arriba,
// para que se vea aunque la orden sea larga).
function repasoEl(){
  const g = new Map();
  for (const i of cuenta().items){ const mods = (i.modificaciones || []).join(', '), k = [i.id, i.variante, i.nombre, mods].join('|'), x = g.get(k) || {n:0, m:0, i, mods}; x.n++; x.m += Number(i.precio) || 0; g.set(k, x); }
  const sub = total(), fin = totalFinal(), prop = cuantaPropina(), env = envioDe(), fila = (a, b, c) => el('div', {class:'nvf-fila' + (c || '')}, el('span', {}, a), el('span', {}, b));
  const tel = String(telefonoDeLaOrden() || '').replace(/\D/g, '');
  const datos = [M.serv && [M.serv === 'domicilio' ? 'A domicilio' : ETIQUETA[M.serv], M.serv === 'domicilio' ? M.dir || 'Tu ubicación' : ''], nombreDeLaOrden() && ['A nombre de', nombreDeLaOrden()], tel.length >= 10 && ['Teléfono', 'termina en ' + tel.slice(-4)], M.pago && ['Pago', M.pago === DESPUES ? 'Cobrar después' : M.pago]].filter(Boolean);
  return el('div', {class:'nvf'}, el('div', {class:'nvf-t'}, el('h2', {}, 'Tu orden'), el('b', {}, money(fin))),
    [...g.values()].map(({n, m, i, mods}) => { const suelto = i.variante && (SUELTOS[i.id] || /^(?:bottle|sides?)\b/i.test(sinNumero(i.nombre))), nom = suelto ? sinPrecio(i.variante) : i.variante && (i.variantesDisp || []).length !== 1 ? conOpcion(sinNumero(i.nombre), i.variante) : sinNumero(i.nombre);
      return el('div', {class:'nvf-fila'}, el('span', {}, el('span', {}, n + ' × ' + nom), mods && el('small', {}, mods)), el('span', {}, money(m))); }),
    Math.abs(fin - sub - prop - env) > .004 && fila('Impuesto y ajustes', money(fin - sub - prop - env), ' nvf-gris'), env > 0 && fila('Envío a domicilio', money(env), ' nvf-gris'), prop > 0 && fila('Propina', money(prop), ' nvf-gris'), datos.map(([a, b]) => fila(a, b, ' nvf-gris')));
}
function pintarFondo(){
  const ver = FRENTE && abierta && !sigo_enAviso() && (M.ubicando || (M.pide && !M.soloNombre)) && cuenta().items.length;
  let f = document.getElementById('nvo-fondo');
  if (!ver){ if (f) f.remove(); return; }
  if (!f){ f = el('div', {id:'nvo-fondo', role:'region', 'aria-label':'Tu orden'}); document.body.append(f); }
  f.replaceChildren(repasoEl());
}
const sigo_enAviso = () => !!document.getElementById('btn-cerrar-confirmacion');
// La foto se achica antes de guardarla (800 px): viaja dentro del pedido y así pesa poco.
function achicar(archivo){
  return new Promise((bien, mal) => {
    const u = URL.createObjectURL(archivo), img = new Image();
    img.onerror = () => { URL.revokeObjectURL(u); mal(new Error('foto')); };
    img.onload = () => { try {
      const k = Math.min(1, 800 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      let d = c.toDataURL('image/jpeg', .6); if (d.length > 700000) d = c.toDataURL('image/jpeg', .35);
      if (d.length > 700000) mal(new Error('grande')); else bien(d);
    } catch (e) { mal(e); } };
    img.src = u;
  });
}
// La cámara se ve dentro de la app (js/camara.js); ahí mismo se puede escoger una foto guardada.
function conCamara(sigue_){
  soltarMicrofono(); try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {}
  window.TTCamara.abrir({titulo:'Foto de tu entrada'}).then(f => { if (f) sigue_(f); });
}
function ponerFoto(archivo){
  if (!archivo) return; const m = M;
  achicar(archivo).then(d => { if (M !== m) return; M.foto = d; M.fotoVista = true; chat.push({q:'yo', t:'Foto agregada'}); cerrar('Gracias, ya tengo tu foto. '); },
    () => { if (M === m) decirNova('No pude abrir esa foto. Prueba con otra, o sigue sin foto.'); });
}
// La orden ya salió sin foto: quien la hizo todavía la puede agregar, mientras no se la entreguen.
const faltaFoto = o => o.serv === 'domicilio' && deCliente(o) && !!o.doc && !o.doc.fotoReferencia && !o.fotoLista && !terminado(o.estado);
function fotoTarde(o, archivo){
  if (!archivo) return;
  achicar(archivo).then(d => conBase().then(({db, F}) => F.updateDoc(F.doc(db, 'pedidos', o.id), {fotoReferencia:d}))).then(
    () => { o.fotoLista = true; decirNova('Listo, tu foto ya le aparece al repartidor.'); }, () => decirNova('No pude mandar la foto. Revisa tu conexión o prueba con otra.'));
}
function pintar(){
  if (!raiz) return;
  document.body.classList.toggle('nvo-frente', FRENTE && abierta); pintarFondo();
  const viva = escuchando || continua;
  // Con NOVA abierta, la ayuda flotante de la página («¿Cómo pedir?») se quita de encima para no tapar sus botones.
  document.body.classList.toggle('nvo-abierta', abierta);
  pintarEnAviso();
  ponerEntrada();
  const grande = visorEl(); if (!grande) visor = false;
  if (!abierta){ raiz.replaceChildren(...(grande ? [grande] : [])); return enfocarVisor(); }
  // Si alguien está escribiendo sus datos, repintar no le quita el campo.
  const act = raiz.contains(document.activeElement) ? document.activeElement : null, foco = act && act.dataset ? act.dataset.foco : '', cursor = foco && act.type === 'text' ? act.selectionStart : null;
  raiz.replaceChildren(
    el('section', {class:'nvo-panel' + (sigo && !sigo.chica && (puedePagar(sigo) || sigo.pagada) ? ' nvo-guiando' : ''), role:'dialog', 'aria-label':'NOVA toma tu orden'},
      el('div', {class:'nvo-cab'}, el('b', {}, 'NOVA ', el('small', {}, 'toma tu orden')), el('button', {type:'button', class:'nvo-x', 'aria-label':'Cerrar NOVA', onclick:() => mostrar(false)}, FRENTE ? 'Ver menú' : '✕')),
      verTomadas ? tomadasEl() : null,
      !verTomadas && llevaEl(),
      !verTomadas && sigo && vivoEl(),
      !verTomadas && el('div', {class:'nvo-chat', 'aria-live':'polite'}, chat.slice(-30).map(m => el('div', {class:'nvo-b ' + (m.q === 'yo' ? 'yo' : 'nova')}, m.t))),
      aviso && el('p', {class:'nvo-aviso', role:'status'}, aviso),
      M.pide === 'tel' && (invitado() ? M.serv !== 'domicilio' : !esCliente()) && el('div', {class:'nvo-preg'}, el('button', {type:'button', class:'nvo-op', onclick:() => { chat.push({q:'yo', t:'Sin teléfono'}); M.pide = ''; M.sinTel = true; cerrar('Va sin teléfono. '); }}, 'Sin teléfono')),
      M.pide === 'nombre' && !M.soloNombre && el('div', {class:'nvo-preg'}, el('button', {type:'button', class:'nvo-op', onclick:() => { chat.push({q:'yo', t:'Sin nombre'}); M.pide = ''; M.sinNombre = true; cerrar('Va sin nombre. '); }}, 'Sin nombre')),
      !M.pide && pendientes.length > 0 && el('div', {class:'nvo-preg nvo-opciones', role:'group', 'aria-label':'Escoge una opción de ' + pendientes[0].p.n},
        pendientes[0].p.v.map((v, i) => el('button', {type:'button', class:'nvo-op', onclick:() => { const x = pendientes.shift(); if (!x) return; chat.push({q:'yo', t:corto(v.label)}); ultimos = agregar(x.p, i, x.qty); if (x.nota) ponerNota(ultimos, x.nota); decirNova('Agregué ' + x.qty + ' ' + conOpcion(x.p.n, v.label) + '. ' + despues(x.nota)); }}, corto(v.label) + ' ', el('b', {}, corta$(v.precio)))),
        el('button', {type:'button', class:'nvo-op', onclick:() => procesar('ya no')}, 'Ya no la quiero')),
      M.grande && el('div', {class:'nvo-preg'}, el('a', {class:'nvo-op nvo-si nvo-llamar', href:'tel:+12108678210', style:'text-align:center;text-decoration:none'}, 'Llamar al 210-867-8210')),
      M.fb && el('div', {class:'nvo-preg'}, el('a', {class:'nvo-op nvo-si nvo-fb', href:'https://www.facebook.com/TortasTortugaDelivery/', target:'_blank', rel:'noopener noreferrer', style:'text-align:center;text-decoration:none'}, 'Abrir Facebook')),
      M.pide === 'datos' && datosEl(),
      M.pide === 'servicio' && el('div', {class:'nvo-preg', role:'group', 'aria-label':'Cómo va a ser tu orden'},
        ['aqui', 'domicilio'].map(k => el('button', {type:'button', class:'nvo-op', onclick:() => { chat.push({q:'yo', t:ETIQUETA[k]}); ponerServicio(k); cerrar(''); }}, ETIQUETA[k]))),
      M.pide === 'dirsi' && el('div', {class:'nvo-preg', role:'group', 'aria-label':'Confirma la dirección'}, el('button', {type:'button', class:'nvo-op nvo-si', onclick:() => { chat.push({q:'yo', t:'Sí, es esa'}); direccionSi(); }}, 'Sí, es esa'), el('button', {type:'button', class:'nvo-op', onclick:() => { chat.push({q:'yo', t:'Es otra'}); direccionNo(); }}, 'Es otra')),
      M.pide === 'dir' && puedeGps() && el('div', {class:'nvo-preg'}, el('button', {type:'button', class:'nvo-op nvo-si nvo-gps', onclick:() => { chat.push({q:'yo', t:'Mandar mi ubicación'}); usarGps(); }}, 'Mandar mi ubicación')),
      M.ubicando && el('div', {class:'nvo-preg', role:'status'}, el('span', {class:'nvo-nota'}, 'Tomando tu ubicación… Solo se usa para llevarte esta orden.'),
        el('button', {type:'button', class:'nvo-op', onclick:() => { M.ubicando = false; M.gpsFallo = true; M.pide = 'dir'; decirNova('¿A qué dirección la llevamos?'); }}, 'Mejor digo la dirección')),
      FRENTE && !cuenta().items.length && !pendientes.length && !sigo && el('div', {class:'nvo-preg', role:'group', 'aria-label':'Ideas para empezar'},
        ['¿Qué tortas tienes?', '¿Qué bebidas tienes?', '¿Qué botanas tienes?'].map(t => el('button', {type:'button', class:'nvo-op', onclick:() => procesar(t)}, t.slice(1, -1)))),
      M.pide === 'foto' && el('div', {class:'nvo-preg', role:'group', 'aria-label':'Foto de tu entrada'},
        el('button', {type:'button', class:'nvo-op nvo-si', onclick:() => conCamara(ponerFoto)}, 'Tomar foto'),
        el('label', {class:'nvo-op nvo-foto'}, 'Elegir foto', el('input', {type:'file', accept:'image/*', 'aria-label':'Elegir foto', onchange:e => ponerFoto(e.target.files[0])})),
        el('button', {type:'button', class:'nvo-op', onclick:() => { chat.push({q:'yo', t:'Sin foto'}); M.fotoVista = true; cerrar(''); }}, 'Sin foto')),
      M.pide === 'propina' && el('div', {class:'nvo-preg nvo-prop', role:'group', 'aria-label':'Propina'},
        el('button', {type:'button', class:'nvo-op', onclick:() => { chat.push({q:'yo', t:'Sin propina'}); ponerPropina(0); cerrar(''); }}, 'Sin propina'),
        PROPINAS.map(n => el('button', {type:'button', class:'nvo-op', onclick:() => { chat.push({q:'yo', t:n + '% de propina'}); ponerPropina(n); cerrar('Gracias. '); }}, n + '%, ' + money(cuantaPropina(n))))),
      M.pide === 'pago' && el('div', {class:'nvo-preg', role:'group', 'aria-label':'Cómo se paga'},
        [...METODOS, ...(enMostrador() ? [DESPUES] : [])].map(k => { const t = k === DESPUES ? 'Cobrar después' : k; return el('button', {type:'button', class:'nvo-op', onclick:() => { chat.push({q:'yo', t}); M.pago = k; cerrar(''); }}, t); })),
      M.pide === 'confirma' && !FRENTE && el('div', {class:'nvo-repaso', role:'region', 'aria-label':'Tu orden'}, repasoEl()),
      M.pide === 'confirma' && el('div', {class:'nvo-preg', role:'group', 'aria-label':'Confirma tu orden'},
        porCobrarYa() ? [el('button', {type:'button', class:'nvo-op nvo-si', onclick:() => { chat.push({q:'yo', t:'Ya cobré'}); enviar(true); }}, 'Ya cobré, mandar a cocina'),
          el('button', {type:'button', class:'nvo-op', onclick:() => { chat.push({q:'yo', t:'Cobro después'}); M.pago = DESPUES; enviar(); }}, 'Mandar y cobrar después')]
        : el('button', {type:'button', class:'nvo-op nvo-si', onclick:() => { chat.push({q:'yo', t:'Sí, es correcto'}); enviar(); }}, 'Sí, mandar a cocina'),
        FRENTE && M.serv === 'domicilio' && !M.foto && el('button', {type:'button', class:'nvo-op', onclick:() => { chat.push({q:'yo', t:'Agregar foto'}); M.fotoVista = false; M.pide = 'foto'; decirNova('Toca «Tomar foto» o «Elegir foto».'); }}, 'Agregar foto'),
        el('button', {type:'button', class:'nvo-op', onclick:() => { M.pide = ''; decirNova('Claro. Dime qué te cambio, o corrígelo en el carrito.'); }}, 'Cambiar algo')),
      el('form', {class:'nvo-fila', onsubmit:e => { e.preventDefault(); const i = e.target.querySelector('input'); const t = i.value; i.value = ''; procesar(t); }},
        el('button', {type:'button', class:'nvo-hablar' + (viva ? ' viva' : ''), 'aria-label':viva ? 'Dejar de escuchar' : 'Hablar con NOVA', onclick:microfono}, viva ? '⏸' : '🎙'),
        el('input', {type:'text', placeholder:{tel:'Tu teléfono', nombre:'Tu nombre', dir:'Tu dirección'}[M.pide] || 'O escribe tu orden', inputmode:M.pide === 'tel' ? 'tel' : 'text', 'aria-label':{tel:'Escribe tu teléfono', nombre:'Escribe tu nombre', dir:'Escribe tu dirección'}[M.pide] || 'Escribe tu orden', autocomplete:'off'}),
        el('button', {type:'submit', class:'nvo-enviar'}, 'Enviar')),
      M.pide === 'borrar' && el('div', {class:'nvo-preg', role:'group', 'aria-label':'Empezar otra orden'}, el('button', {type:'button', class:'nvo-op nvo-si', onclick:() => { M.pide = ''; enLimpio(); }}, 'Sí, borrar'), el('button', {type:'button', class:'nvo-op', onclick:() => procesar('no')}, 'No, seguir')),
      el('div', {class:'nvo-pie nvo-pie2'},
        el('button', {type:'button', class:'nvo-chip nvo-nueva', onclick:botonNueva}, 'Nueva orden'),
        el('button', {type:'button', class:'nvo-chip nvo-tomadas', 'aria-pressed':String(verTomadas), onclick:() => verTomadas ? cerrarTomadas() : abrirTomadas()}, 'Órdenes tomadas')),
      el('div', {class:'nvo-pie'},
        el('button', {type:'button', class:'nvo-chip', 'aria-pressed':String(voz), onclick:() => { voz = !voz; if (!voz && window.speechSynthesis) speechSynthesis.cancel(); pintar(); }}, voz ? 'Voz: sí' : 'Voz: no'),
        el('button', {type:'button', class:'nvo-chip', onclick:() => { try { if (window.abrirCarrito) window.abrirCarrito(); } catch (e) {} }}, 'Ver carrito · ' + money(total())),
        hayGerente() && el('a', {class:'nvo-chip nvo-cobradas', href:'pages/dashboard.html?ver=cobradas'}, 'Cobradas'),
        FRENTE && el('a', {class:'nvo-chip nvo-empleados', href:'pages/empleados.html'}, 'Empleados'))),
    ...(grande ? [grande] : []));
  if (foco){ const i = raiz.querySelector('[data-foco="' + foco + '"]'); if (i){ i.focus({preventScroll:true}); if (cursor != null) try { i.setSelectionRange(cursor, cursor); } catch (e) {} } }
  const c = raiz.querySelector('.nvo-chat'); if (c) c.scrollTop = c.scrollHeight;
  // En un teléfono chico el aviso del pedido se desplaza por dentro: se recorre lo justo para que el paso del pago
  // que toca (con su botón) quede completo a la vista.
  const tarjeta = raiz.querySelector('.nvo-panel .nvo-vivo'), ahora = tarjeta && tarjeta.querySelector('.nvo-pasos li.ahora');
  if (ahora && tarjeta.scrollHeight > tarjeta.clientHeight + 1){
    const t = tarjeta.getBoundingClientRect(), a = ahora.getBoundingClientRect();
    if (a.bottom > t.bottom - 8) tarjeta.scrollTop += Math.min(a.bottom - t.bottom + 10, a.top - t.top - 6);
  }
  enfocarVisor();
}
// Con el comprobante abierto en grande, el foco se queda en él aunque la pantalla se vuelva a pintar.
function enfocarVisor(){
  const d = visor && raiz.querySelector('.nvo-visor');
  if (d && !d.contains(document.activeElement)){ const x = d.querySelector('.nvo-visor-x'); if (x) x.focus(); }
}
const ESTILO = `
body.nvo-frente .app-header,body.nvo-frente #perfil-barra,body.nvo-frente #tt-hueco,body.nvo-frente #barra-orden,body.nvo-frente button.nvo-sello{display:none!important}
body.nvo-frente #menu-tabs-bar{top:0!important}
body.nvo-frente .menu-tab-content{scroll-margin-top:62px}
body.nvo-frente{padding-bottom:60dvh!important}
body.nvo-frente #nova-ordenar .nvo-panel{left:0;right:0;bottom:0;width:auto;height:56dvh;max-height:none;border-width:1px 0 0;border-radius:22px 22px 0 0;padding-bottom:env(safe-area-inset-bottom)}
body.nvo-frente #nova-ordenar .nvo-x{min-height:40px;padding:.4rem .8rem;border:1px solid rgba(255,255,255,.2);border-radius:20px;color:#fff;font-size:.82rem;font-weight:700}
body.nvo-frente #nova-ordenar .nvo-chat{min-height:60px}
#nova-ordenar .nvo-foto{position:relative;overflow:hidden;cursor:pointer}
#nova-ordenar .nvo-foto input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}
#nova-ordenar .nvo-foto:focus-within{outline:2px solid #fff;outline-offset:2px}
@media (max-width:899px) and (max-height:620px){body.nvo-frente #nova-ordenar .nvo-panel{height:66dvh}body.nvo-frente #nova-ordenar .nvo-cab{padding:.35rem .9rem}body.nvo-frente #nova-ordenar .nvo-pie{padding-bottom:.4rem}}
#nvo-fondo{position:fixed;inset:0 0 54dvh;z-index:150;overflow-y:auto;background:#121212;color:#fff;padding:1rem 1.1rem 2rem;scrollbar-width:thin}
#nvo-fondo .nvf{max-width:520px;margin:0 auto}.nvf-t{display:flex;align-items:baseline;justify-content:space-between;gap:1rem;margin-bottom:.3rem}.nvf-t h2{margin:0;color:#FF7A33;font-size:1.15rem}.nvf-t b{font-size:1.3rem;color:#fff}
.nvo-repaso{flex:0 1 auto;min-height:104px;max-height:34dvh;overflow-y:auto;background:#121212;color:#fff;padding:.6rem .9rem;border-top:1px solid rgba(255,255,255,.1);scrollbar-width:thin}
.nvf-fila{display:flex;justify-content:space-between;gap:1rem;padding:.45rem 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:.95rem}
.nvf-fila>span:last-child{flex-shrink:0;max-width:65%;text-align:right}.nvf-fila small{display:block;color:#FFB37A;font-size:.85rem}.nvf-gris{color:#aaa}
@media (max-width:899px) and (max-height:620px){#nvo-fondo{bottom:64dvh}}
@media (min-width:900px){body.nvo-frente{padding:0 452px 0 0!important}body.nvo-frente #nova-ordenar .nvo-panel{left:auto;right:16px;top:16px;bottom:16px;width:420px;height:auto;border-width:1px;border-radius:18px}#nvo-fondo{inset:0 452px 0 0;padding-top:3rem}}
#nova-ordenar{font-family:inherit}
#nova-ordenar *{box-sizing:border-box}
#nova-ordenar button,#nova-ordenar input{font-family:inherit;margin:0;min-height:0;width:auto;text-transform:none;letter-spacing:normal}
#nova-ordenar p{margin:0}
button.nvo-sello{flex-shrink:0;display:inline-flex;align-items:center;gap:.35rem;width:auto;min-height:0;margin:0;padding:.5rem 1rem;border:1.5px solid #FF5A00;border-radius:20px;background:linear-gradient(135deg,#FF5A00,#FF8C00);color:#fff;font-family:inherit;font-size:.82rem;font-weight:800;line-height:normal;letter-spacing:normal;text-transform:none;white-space:nowrap;cursor:pointer}
button.nvo-sello[aria-expanded="true"]{background:#2A2A2A;border-color:rgba(255,90,0,.6);color:#FF7A33}
button.nvo-sello:focus-visible{outline:2px solid #fff;outline-offset:2px}
button.nvo-sello.nvo-flota{position:fixed;right:14px;bottom:88px;z-index:160;padding:.7rem 1rem;border-radius:999px;font-size:.95rem;box-shadow:0 8px 24px rgba(0,0,0,.45)}
#nova-ordenar .nvo-panel{position:fixed;right:10px;bottom:var(--nvo-abajo,84px);z-index:160;width:min(370px,calc(100vw - 20px));max-height:min(var(--nvo-alto,72vh),560px);display:flex;flex-direction:column;background:#1C1C1C;border:1px solid rgba(255,90,0,.45);border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.6);color:#fff;overflow:hidden}
#nova-ordenar .nvo-lleva{display:flex;flex-shrink:0;align-items:stretch;gap:.6rem;padding:.35rem .75rem .35rem .9rem;border-bottom:1px solid rgba(255,255,255,.08);background:#1F1A17}
#nova-ordenar .nvo-lleva-o{display:flex;flex:1 1 auto;min-width:0;min-height:44px;align-items:center;gap:.6rem;padding:0;border:none;background:none;color:#fff;text-align:left;cursor:pointer;font:inherit}
.nvo-lleva-q{flex:1 1 auto;min-width:0}.nvo-lleva-q small{display:block;color:#bbb;font-size:.72rem;line-height:1.2}.nvo-lleva-q>span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.88rem;line-height:1.3}
.nvo-lleva b{color:#FF7A33;font-size:1rem}
#nova-ordenar .nvo-opciones .nvo-op b{color:#FF7A33}
.nvo-vivo .nvo-foto-tarde{display:block;flex:1 1 100%;text-align:center;margin:.4rem 0}
#nova-ordenar .nvo-datos{display:grid;grid-template-columns:1fr 1fr;gap:.5rem .6rem;flex-shrink:0;padding:.5rem .9rem}
.nvo-datos label{min-width:0}.nvo-datos label span{display:block;margin-bottom:.2rem;color:#ccc;font-size:.78rem}
#nova-ordenar .nvo-datos input{width:100%;min-width:0;min-height:44px;padding:.4rem .7rem;border:1px solid rgba(255,255,255,.3);border-radius:10px;background:#111;color:#fff;font:inherit;font-size:16px}
#nova-ordenar .nvo-datos .nvo-foto-datos{grid-column:1/-1;text-align:center}
.nvo-datos .nvo-foto-datos input{position:absolute;opacity:0;width:1px;min-height:0;height:1px;padding:0}
#nova-ordenar .nvo-datos button{grid-column:1/-1;min-height:46px}
#nova-ordenar .nvo-pagar{flex-shrink:0;min-height:44px;padding:0 1.1rem;border:none;border-radius:10px;background:#FF5A00;color:#fff;font:inherit;font-weight:800;cursor:pointer}
#nova-ordenar .nvo-lleva button:focus-visible{outline:2px solid #fff;outline-offset:2px}
#nova-ordenar .nvo-cab{display:flex;flex-shrink:0;align-items:center;justify-content:space-between;padding:.65rem .9rem;background:#141414;border-bottom:1px solid rgba(255,255,255,.08)}
#nova-ordenar .nvo-cab b{color:#FF7A33;font-size:1rem}#nova-ordenar .nvo-cab small{color:#aaa;font-weight:600}
#nova-ordenar .nvo-x{background:none;border:none;color:#bbb;font-size:1.1rem;cursor:pointer;padding:.25rem .5rem}
#nova-ordenar .nvo-chat{flex:1 1000 0%;min-height:120px;overflow-y:auto;overscroll-behavior:contain;padding:.75rem;display:flex;flex-direction:column;gap:.45rem}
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
#nova-ordenar .nvo-chip{text-decoration:none;background:none;border:1px solid rgba(255,255,255,.18);border-radius:999px;color:#ddd;font-size:.8rem;padding:.35rem .75rem;cursor:pointer}
body.nvo-abierta #guia-cliente{display:none!important}
#nova-ordenar .nvo-prop .nvo-op{min-height:44px;flex:1 1 40%}
.nvo-op.nvo-gps{min-height:48px!important;flex:1 1 100%!important}
#nova-ordenar .nvo-preg{display:flex;flex-wrap:wrap;gap:.4rem;padding:.5rem .75rem 0;align-items:center}
#nova-ordenar .nvo-op{flex:1 1 auto;background:#2A2A2A;border:1px solid rgba(255,255,255,.18);border-radius:10px;color:#fff;font-weight:700;font-size:.86rem;padding:.6rem .6rem;cursor:pointer}
#nova-ordenar .nvo-op.nvo-si{background:#FF5A00;border-color:#FF5A00}
#nova-ordenar .nvo-nota{flex:1 1 100%;color:#FBB724;font-size:.8rem}
.nvo-vivo{flex:0 1 auto;min-height:3.4rem;overflow-y:auto;overscroll-behavior:contain;box-sizing:border-box;background:#141414;border:1px solid rgba(255,90,0,.35);border-radius:12px;padding:.7rem .8rem;margin:.6rem .75rem 0;color:#fff;text-align:left;font-size:.88rem;line-height:1.35}
#nova-ordenar .nvo-chat,.nvo-vivo,#nova-ordenar .nvo-visor-img{scrollbar-width:thin;scrollbar-color:rgba(255,90,0,.4) transparent}
#nvo-vivo-aviso .nvo-vivo{margin:0 0 1rem}
.nvo-vivo-t{display:flex;justify-content:space-between;align-items:baseline;gap:.5rem}
.nvo-vivo-t b{color:#FF7A33;font-size:.95rem;margin-right:auto}
#nova-ordenar .nvo-vivo-encoge{background:none;border:none;color:#bbb;font-size:.85rem;line-height:1;padding:.85rem .9rem;margin:-.85rem -.7rem -.85rem -.2rem;cursor:pointer}
.nvo-vivo.nvo-chica{padding:0;min-height:0;overflow:hidden}
#nova-ordenar .nvo-vivo-abre{display:flex;align-items:center;gap:.5rem;width:100%;min-height:44px;box-sizing:border-box;padding:.45rem .8rem;background:none;border:none;color:#fff;font-size:inherit;text-align:left;cursor:pointer}
.nvo-vivo-abre b{color:#FF7A33;font-size:.9rem;white-space:nowrap}
.nvo-chica-e{flex:1 1 auto;min-width:0;font-size:.85rem;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nvo-chica-p,.nvo-chica-f{flex:0 0 auto;color:#aaa;font-size:.74rem;font-weight:700;white-space:nowrap}
.nvo-vivo-abre:focus-visible,.nvo-vivo-encoge:focus-visible{outline:2px solid #fff;outline-offset:-2px}
@media (max-width:359px){.nvo-chica-o{display:none}}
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
button.nvo-sello .nvo-sello-o:not(:empty){margin-left:.1rem;padding:.08rem .4rem;border-radius:999px;background:rgba(0,0,0,.3);font-size:.72rem}
#nova-ordenar .nvo-panel.nvo-guiando .nvo-chat{min-height:64px}
.nvo-vivo button,.nvo-vivo a,.nvo-visor button,.nvo-visor a{font-family:inherit;margin:0;min-height:0;width:auto;text-transform:none;letter-spacing:normal}
.nvo-vivo .nvo-op,.nvo-visor .nvo-op{flex:1 1 auto;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;background:#2A2A2A;border:1px solid rgba(255,255,255,.18);border-radius:10px;color:#fff;font-weight:700;font-size:.86rem;line-height:1.2;padding:.6rem;text-align:center;text-decoration:none;cursor:pointer}
.nvo-vivo .nvo-op.nvo-si,.nvo-visor .nvo-op.nvo-si{background:#FF5A00;border-color:#FF5A00}
.nvo-vivo .nvo-op:focus-visible,.nvo-visor .nvo-op:focus-visible,.nvo-liga:focus-visible,.nvo-visor-x:focus-visible{outline:2px solid #fff;outline-offset:2px}
.nvo-pago{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;margin:.1rem 0 .6rem;padding:.6rem 0;border-top:1px solid rgba(255,255,255,.1);border-bottom:1px solid rgba(255,255,255,.1)}
.nvo-pago:last-child,.nvo-comp:last-child{margin-bottom:0;padding-bottom:0;border-bottom:0}
.nvo-pago-d{flex:1 1 9rem;color:#ccc}
.nvo-pago-n{flex-basis:100%}
.nvo-pago>.nvo-op{min-height:44px;flex:1 1 40%}
.nvo-formas{flex:1 1 100%;display:grid;grid-template-columns:1fr 1fr;gap:.45rem}
.nvo-pago .nvo-forma{display:flex;align-items:center;gap:.5rem;min-width:0;min-height:54px;padding:.4rem .5rem;background:#2A2A2A;border:1px solid rgba(255,255,255,.18);border-radius:12px;color:#fff;font-family:inherit;text-align:left;cursor:pointer}
.nvo-forma:active{border-color:#FF5A00}
.nvo-forma:focus-visible{outline:2px solid #fff;outline-offset:2px}
.nvo-forma b,.nvo-dato b{display:block;font-size:.9rem;line-height:1.2;color:#fff}
.nvo-forma small,.nvo-dato small{display:block;font-size:.74rem;color:#bbb;line-height:1.25}
.nvo-forma-i{flex:none;width:32px;height:32px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:1.05rem;font-weight:900}
.fe{background:#14532D}.ft{background:#1E3A8A}.fc{background:#00D64F;color:#05230F}.fz{background:#6D1ED4;color:#fff}.fv{background:#008CFF;color:#fff}
@media (max-width:360px){.nvo-pago .nvo-forma{gap:.35rem;padding:.35rem}.nvo-forma-i{width:26px;height:26px;border-radius:7px;font-size:.9rem}.nvo-forma b{font-size:.82rem}.nvo-forma small{font-size:.7rem}}
.nvo-dato{flex:1 1 100%;display:flex;align-items:center;justify-content:space-between;gap:.6rem;padding:.5rem .5rem .5rem .75rem;background:#111;border-radius:10px}
.nvo-pago .nvo-sin-datos{flex:1 1 100%}.nvo-sin-datos b{color:#fff}.nvo-sin-datos ol{margin:.3rem 0 0;padding-left:1.2rem}
.nvo-dato b{font-size:1.1rem;overflow-wrap:anywhere;user-select:all}
.nvo-pago .nvo-dato .nvo-op{flex:none;min-height:44px;min-width:84px}
.nvo-pago-t{flex:1 1 100%;display:flex;flex-wrap:wrap;align-items:baseline;gap:.2rem .5rem}
.nvo-pago-t b{color:#fff;font-size:.92rem;white-space:nowrap}
.nvo-pago-m{margin-left:auto;color:#FF7A33;font-weight:800;font-size:.95rem}
.nvo-prueba{border:1px solid #FBB724;border-radius:999px;color:#FBB724;font-size:.68rem;font-weight:700;padding:.05rem .45rem;white-space:nowrap}
.nvo-prueba-n{flex:1 1 100%;margin:0;color:#FBB724;font-size:.76rem;line-height:1.35}
.nvo-pasos{flex:1 1 100%;list-style:none;margin:0;padding:0;display:grid;gap:.5rem;counter-reset:nvo-paso}
.nvo-pasos li{counter-increment:nvo-paso;display:grid;grid-template-columns:1.5rem minmax(0,1fr);column-gap:.5rem;row-gap:.3rem;align-items:start;margin:0;padding:0;color:#8a8a8a;font-weight:600}
.nvo-pasos li::before{content:counter(nvo-paso);width:1.5rem;height:1.5rem;border-radius:50%;border:2px solid #444;box-sizing:border-box;display:grid;place-items:center;font-size:.74rem;font-weight:800;line-height:1}
.nvo-pasos li.hecho{color:#ddd}
.nvo-pasos li.hecho::before{background:#25D366;border-color:#25D366;color:#0b2e17}
.nvo-pasos li.ahora{color:#fff;font-weight:800}
.nvo-pasos li.ahora::before{background:#FF5A00;border-color:#FF5A00;color:#fff}
.nvo-paso-t{align-self:center}
.nvo-paso-c{grid-column:2;display:flex;flex-wrap:wrap;gap:.4rem;align-items:center}
.nvo-paso-d{flex:1 1 100%;color:#ccc;font-weight:400;font-size:.82rem;line-height:1.35}
.nvo-vivo .nvo-liga{flex:1 1 100%;display:block;background:none;border:none;color:#aaa;font-size:.78rem;font-weight:400;text-decoration:underline;text-align:left;padding:.2rem 0;cursor:pointer}
.nvo-comp{display:flex;gap:.7rem;align-items:flex-start;margin:.1rem 0 .6rem;padding:.6rem 0;border-top:1px solid rgba(255,255,255,.1);border-bottom:1px solid rgba(255,255,255,.1)}
.nvo-comp .nvo-comp-mini{flex:none;width:58px;height:78px;object-fit:cover;object-position:top;border-radius:6px;background:#fff}
.nvo-aviso-wa{flex:1 1 100%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;min-height:46px;border-radius:10px;background:#25D366;color:#06210f;font-weight:800;font-size:.95rem;text-decoration:none}
.nvo-pie.nvo-pie2{padding-bottom:.45rem!important}#nova-ordenar .nvo-pie2 .nvo-chip{flex:1;min-height:38px;border-radius:10px!important;border-color:rgba(255,122,51,.55)!important;color:#fff!important;font-weight:700}
.nvo-ordenes{flex:1 1 auto;min-height:0;overflow-y:auto;padding:.7rem .9rem;color:#fff}
.nvo-ot-t{display:flex;align-items:center;justify-content:space-between;gap:.6rem}.nvo-ot-t .nvo-op{flex:none!important;min-height:40px}
.nvo-ot-n{margin:.3rem 0 .6rem;color:#aaa;font-size:.86rem}
.nvo-ot-c{background:#222;border-radius:12px;margin-bottom:.5rem;overflow:hidden}
#nova-ordenar .nvo-ot{display:flex;width:100%;justify-content:space-between;gap:.7rem;padding:.65rem .75rem;background:none;border:0;color:#fff;font-family:inherit;text-align:left;cursor:pointer}
.nvo-ot b{display:block;font-size:.95rem}.nvo-ot small{display:block;color:#bbb;font-size:.8rem;line-height:1.35}.nvo-ot-d{flex-shrink:0;text-align:right}
.nvo-ot small.bien{color:#4ADE80;font-weight:700}.nvo-ot small.falta{color:#FBB724;font-weight:700}.nvo-ot small.mal{color:#F87171}
.nvo-ot-x{padding:0 .75rem .75rem;font-size:.86rem;color:#ddd;line-height:1.45}.nvo-ot-x .nvo-op{display:flex;align-items:center;justify-content:center;margin-top:.6rem;min-height:44px;text-decoration:none}
.nvo-ot-p{margin-top:.5rem;padding:.5rem .6rem;background:#161616;border-radius:8px;max-height:9.5rem;overflow-y:auto;font-size:.8rem;color:#aaa}.nvo-ot-p .c{color:#fff}
.nvo-wa{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;margin:.1rem 0 .6rem;font-size:.86rem;color:#ddd}
.nvo-wa>span{flex:1 1 100%}
.nvo-wa .nvo-op{text-decoration:none}
.nvo-comp-d{flex:1;min-width:0;display:flex;flex-wrap:wrap;gap:.15rem .5rem;align-items:baseline}
.nvo-comp-d b{color:#25D366;font-size:.9rem}
.nvo-comp-d>span{color:#aaa;font-size:.78rem;font-weight:700}
.nvo-comp-b{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:.4rem;margin-top:.4rem}
.nvo-comp-b .nvo-op{white-space:nowrap}
.nvo-comp-b .nvo-comp-guardar{flex:0 1 auto}
.nvo-comp .nvo-nota{flex:1 1 100%;color:#FBB724;font-size:.8rem;font-weight:400}
#nova-ordenar .nvo-visor{position:fixed;inset:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;padding:max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));background:rgba(0,0,0,.82)}
#nova-ordenar .nvo-visor-c{display:flex;flex-direction:column;width:min(430px,100%);max-height:100%;background:#1C1C1C;border:1px solid rgba(255,90,0,.45);border-radius:16px;overflow:hidden;color:#fff}
#nova-ordenar .nvo-visor-cab{display:flex;flex-shrink:0;align-items:center;justify-content:space-between;padding:.45rem .45rem .45rem .9rem;border-bottom:1px solid rgba(255,255,255,.08)}
#nova-ordenar .nvo-visor-cab b{font-size:1rem}
#nova-ordenar .nvo-visor-x{background:none;border:none;color:#ddd;font-size:1.15rem;line-height:1;padding:.55rem .7rem;cursor:pointer}
#nova-ordenar .nvo-visor-img{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:.75rem;background:#111}
#nova-ordenar .nvo-visor .nvo-comp-img{display:block;width:100%;height:auto;border-radius:6px}
#nova-ordenar .nvo-visor-n{flex-shrink:0;padding:.5rem .9rem 0;color:#aaa;font-size:.78rem;line-height:1.35}
#nova-ordenar .nvo-visor-b{display:flex;flex-shrink:0;gap:.5rem;padding:.6rem .75rem .75rem}
@keyframes nvo-pulso{0%{box-shadow:0 0 0 0 rgba(229,57,53,.6)}100%{box-shadow:0 0 0 14px rgba(229,57,53,0)}}
@media (prefers-reduced-motion:reduce){#nova-ordenar .nvo-hablar.viva{animation:none}}
@media (max-width:360px){#nova-ordenar .nvo-pie{gap:.3rem;padding-left:.6rem;padding-right:.6rem}#nova-ordenar .nvo-pie .nvo-chip{font-size:.75rem;padding:.35rem .5rem;white-space:nowrap}}
@media (max-height:520px){#nova-ordenar .nvo-chat{min-height:0}#nova-ordenar .nvo-pie:not(.nvo-pie2){display:none}#nova-ordenar .nvo-vivo .nvo-ruta,#nova-ordenar .nvo-vivo-n{display:none}#nova-ordenar .nvo-cab{padding:.35rem .9rem}#nova-ordenar .nvo-fila{padding:.4rem .75rem}}
`;
function iniciar(){
  if (document.getElementById('nova-ordenar')) return;
  document.head.append(el('style', {}, ESTILO));
  raiz = el('div', {id:'nova-ordenar'});
  document.body.append(raiz);
  pintar();
  retomar();
  // Stripe la manda aquí al terminar (?pago=listo). Es como tocar «Ya pagué»: el personal lo confirma antes de darla por pagada.
  if (/[?&]pago=listo(?:&|$)/.test(location.search)){
    try { const u = new URL(location.href); u.searchParams.delete('pago'); history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (e) {}
    if (sigo && sigo.abrio && sigo.tarjeta === 'abierto') yaPague();
  }
  if (FRENTE) mostrar(true);
  // El envío de la página lo define otro archivo: se espera a que exista para pegarle lo que NOVA sabe de la entrega.
  // La barra de perfil sube y baja con la página: al desplazar o girar el teléfono se vuelve a medir el hueco del panel.
  let medir = 0; const remedir = () => { if (abierta && !medir) medir = requestAnimationFrame(() => { medir = 0; medirHueco(); }); };
  window.addEventListener('resize', remedir); window.addEventListener('scroll', remedir, {passive:true});
  let n = 0; const t = setInterval(() => { envolver(); if (++n > 40 || (window.enviarTodasLasCuentas && window.enviarTodasLasCuentas._nova)) clearInterval(t); }, 250);
}
// Para pruebas: permite manejar a NOVA desde la consola o desde una página de prueba.
window._novaOrdenar = {decir:procesar, abrir:() => mostrar(true), chat:() => chat.slice(), cierre:() => ({...M}), servicio:() => M.serv, siguiendo:() => sigo && {...sigo, fin:!!sigo.fin, doc:!!sigo.doc, comp:!!(sigo.comp && sigo.comp.url)}, comprobante:() => sigo && sigo.doc ? IMG().datos(sigo) : null};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
