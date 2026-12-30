// nova-ayuda.js — Lo que NOVA sabe de cómo funciona la app, para resolver dudas y problemas del cliente y del equipo.
// Son respuestas escritas: no cuesta nada y no inventa. Para enseñarle algo nuevo se agrega un renglón:
//   [para quién, palabras que lo identifican, respuesta]   para quién: 'c' cliente, 'e' equipo, 'g' solo gerente.
// Cuando un botón de la app cambie de nombre o de lugar, hay que corregirlo también aquí.
(function () {
  // Suena a duda o a problema (y no a un pedido de comida).
  var DUDA = /\b(?:como|donde|que\s+hago|que\s+pasa|que\s+significa|por\s?que|para\s+que|quien|cuando|puedo|se\s+puede|problemas?|error(?:es)?|falla|fallo|fallando|trab[oa]|atoro|ayuda|ayudame|explicame|ensename|en\s+cero|vaci[ao]|olvid\w+|equivoque|no\s+(?:(?:me|se|te|le|lo|la)\s+)*(?:deja|sale|salio|salen|puedo|aparecen?|funciona|jala|sirve|carga|abre|llega|llego|encuentro|veo|cuadra|cuadro|se|oye|escucha|suena|entra))\b/;
  var A = [
    // ── Equipo: caja ──
    ['e', /\b(?:abr\w+|inici\w+|empez\w+|asign\w+|pon\w+)\b.*\b(?:turno|fondo|caja)\b|\bfondo\s+inicial\b/, 'Toca «Mi caja», arriba en la barra. Luego «Asignar Fondo e Iniciar Turno», y escribe con cuánto efectivo abres.'],
    ['e', /\bno\b.*\bcuadr\w+|\b(?:sobra|falta)\w*\b.*\b(?:caja|efectivo|dinero|corte)\b/, 'Revisa tres cosas en «Mi caja»: que el fondo inicial sea el correcto, que hayas anotado los gastos, como hielo o gasolina, y que las órdenes en efectivo estén cobradas con tu número. Lo que cobró otra persona sale aparte y no se suma en tu caja.'],
    ['e', /\bgast(?:o|os|e|ar)\b/, 'En «Mi caja», baja a «Gastos de la caja». Toca Hielo, Gasolina u Otros, escribe cuánto fue y guarda. Se resta del efectivo y sale en el corte. Anótalo antes de hacer el corte.'],
    ['g', /\bcortes?\b.*\b(?:todos|otros?|empleados?|dias?|ayer|fecha|equipo)\b|\b(?:ver|veo)\b.*\bcorte\s+del?\s+(?:dia|ayer)\b/, 'Los cortes de todos están en Admin, «Corte de Caja». Escoge la fecha y toca Actualizar: sale cada empleado con lo que cobró, por método.'],
    ['e', /\b(?:mis\s+cortes|cortes?\s+(?:guardad\w+|anterior\w*|pasad\w+)|(?:ver|veo|encuentro|donde)\b.*\bcortes?)\b/, 'En «Mi caja» toca la pestaña «Mis cortes». Ahí están los tuyos por fecha; toca uno para ver el ticket completo.'],
    ['e', /\b(?:corte|cerrar\s+(?:la\s+caja|el\s+turno|turno|caja)|cierro\s+(?:la\s+caja|el\s+turno|turno|caja))\b/, 'Toca «Mi caja» y «Hacer Corte de Caja». Cuenta el efectivo, escríbelo y toca «Comparar»: te dice si cuadra, sobra o falta. Si se te olvidó contarlo, ábrelo después en «Mis cortes».'],
    // ── Equipo: cobros ──
    ['e', /\b(?:cancel\w+|devolver|devuelvo|devolucion|regres\w+\s+(?:el|su)\s+dinero|reembols\w+|anular|anulo)\b/, 'En «Mis Pedidos», en la tarjeta de la orden, toca «Cancelar orden». En Admin está en «Más». Pide el motivo y el número y PIN del gerente. Si ya estaba pagada, la app anota la devolución, pero el dinero lo regresas tú.'],
    ['e', /^(?=.*\b(?:cash\s?app|zelle|venmo|pag(?:o|os|aron)|dinero)\b)(?=.*\b(?:lleg\w+|confirm\w+|valid\w+|avis\w+|revis\w+)\b)/, 'Toca «Pagos». Ahí sale quién dice que ya pagó, cuánto buscar y con qué número de orden. Revisa tu Cash App, Zelle o Venmo. Si está el dinero, toca «Sí llegó»; si no, «No ha llegado» y al cliente se le avisa.'],
    ['e', /\bcomprobantes?\b|\brecibos?\b|\btickets?\b/, 'Sale solo cuando la orden queda pagada. Para mandarlo otra vez, en «Mis Pedidos» toca «Comprobante por WhatsApp» en la tarjeta de la orden. Hace falta el teléfono del cliente.'],
    ['e', /\bpropinas?\b/, 'NOVA se la ofrece al cliente antes de pagar: 10, 15 o 20 por ciento, o sin propina. En el corte sale aparte de la venta.'],
    ['e', /\bdescuentos?\b/, 'En el carrito toca «Descuento» antes de mandar la orden. El gerente también puede en Admin: en la orden, «Más» y «Aplicar descuento».'],
    ['e', /\b(?:cobr\w+|editar\s+(?:el\s+)?cobro|metodo\s+de\s+pago)\b/, 'En «Mis Pedidos» toca «Cobrar» en la tarjeta de la orden y escoge cómo pagó. Si es a domicilio, el repartidor también puede cobrar en «Entregas».'],
    // ── Equipo: cocina y entregas ──
    ['e', /\b(?:asign\w+|acept\w+|tom\w+)\b.*\b(?:repartidor|domicilio|entrega|envio)\b|\brepartidor(?:es)?\b/, 'Las órdenes a domicilio nuevas salen hasta arriba en «Entregas». El repartidor toca «Yo la llevo», o el gerente toca el nombre de quien la va a llevar. La orden pasa sola a la columna de esa persona.'],
    ['e', /\ben\s+camino\b|\b(?:llegar|direccion|mapa|navegar)\b/, 'En «Entregas», la tarjeta va por pasos. Primero toca «Cómo llegar»: abre el mapa y, si la orden ya está lista, al cliente le sale «En camino»; también lo avisas con «Voy en camino». Cuando llegues toca «Ya llegué», y sigue cobrar.'],
    ['e', /\bentreg\w+\b/, 'Si es a domicilio, en «Entregas» toca «Ya llegué», luego «Cobrar» y al final «Entregada». Las demás, en Cocina: primero «Lista» y después «Entregada». Si falta cobrarla, la app te avisa antes.'],
    ['e', /\b(?:list[ao]s?|preparar|preparacion|cocina)\b/, 'Las órdenes nuevas llegan solas a Cocina. Ahí tocas preparar y luego «Lista», y el cliente lo ve al momento en su teléfono. La tarjeta dice si ya está pagada.'],
    // ── Equipo: cuentas, menú y números ──
    ['g', /\b(?:alta|agreg\w+|registr\w+|nuevo|crear|creo)\b.*\bemplead\w+\b/, 'En Admin entra a Empleados y toca «Nuevo». Llena los datos y un PIN de 6 números. Falta un paso: su registro de permisos se agrega a mano en Firebase, en «staff». Sin eso no podrá ver órdenes.'],
    ['g', /\b(?:cambi\w+|sub\w+|baj\w+|editar|actualiz\w+)\b.*\b(?:precios?|menu|productos?)\b|\b(?:agotad\w+|se\s+acabo|quitar\s+(?:un|el)\s+producto|producto\s+nuevo|agreg\w+\s+(?:un\s+)?producto)\b/, 'En Admin toca «Productos». Ahí cambias precios, agregas productos o marcas uno como no disponible, y el menú cambia solo para todos.'],
    ['g', /\b(?:reportes?|ventas|dashboard|cuanto\s+(?:vendi\w*|se\s+vendio))\b/, 'En «Dashboard» escoges Hoy, Ayer, 7 días, 30 días, Todo o un rango de fechas, y ves las ventas de todos o solo las tuyas. Una orden cuenta como venta cuando ya está cobrada.'],
    ['g', /\b(?:resete\w*|olvid\w+|cambi\w+)\b.*\bpin\b|\bpin\b.*\b(?:olvid\w+|resete\w*)\b/, 'En «Empleados», abre el panel de administrar, toca al empleado y «Resetear PIN». Pones uno nuevo de 6 números y lo autorizas con tu PIN de gerente. El tuyo se cambia en tu perfil.'],
    ['e', /\b(?:pin|contrasena|clave|entrar|sesion|numero\s+de\s+empleado)\b/, 'Se entra en «Empleados» con tu número, como EMP-076, y tu PIN. La sesión se cierra sola a las 8 horas. Si olvidaste tu PIN o no te deja entrar, pídeselo al gerente. No le digas tu PIN a nadie, tampoco a mí.'],
    ['e', /\b(?:no\s+(?:me\s+|se\s+)*(?:salen?|aparecen?|veo|cargan?)|vaci[ao]|en\s+cero)\b.*\b(?:orden(?:es)?|pedidos?|ventas?|nada)?/, 'Primero cierra la app por completo y ábrela otra vez. Si sigue igual, toca «Salir» y vuelve a entrar con tu número y tu PIN. Ojo: «Mis Pedidos» solo enseña las que tomaste tú hoy. Si con otro teléfono tampoco sale, avísale al gerente.'],
    // ── Cliente ──
    ['c', /\b(?:cancel\w+|devolver|devolucion|reembols\w+)\b/, 'Pídeselo al personal, o llama al 210-867-8210 y da tu número de orden. El gerente la cancela. Si ya pagaste, ellos te regresan tu dinero.'],
    ['c', /\bpropinas?\b/, 'Es opcional. Antes de pagar te pregunto si quieres dejar 10, 15 o 20 por ciento, o nada. Es para el equipo, y si cambias de idea dime «quita la propina».'],
    ['c', /\b(?:va|sigo|seguir|rastre\w+|esta|cuanto\s+falta|estado)\b.*\b(?:mi\s+)?(?:orden|pedido)\b/, 'Aquí mismo la ves cambiar: recibida, en preparación, lista y entregada. Si cerraste la pantalla, toca «Órdenes tomadas».'],
    ['c', /\b(?:pago|pagar)\b.*\bcash\s?app\b|\bcash\s?app\b/, 'Al mandar tu orden escoge Cash App. Te doy la cuenta y el total exacto. Mándalo, pon tu número de orden en la nota y toca «Ya envié el pago». Queda pagada cuando el personal lo confirma.'],
    ['c', /\bvenmo\b/, 'Al mandar tu orden escoge Venmo. Te doy la cuenta y el total exacto. Mándalo y toca «Ya envié el pago». Queda pagada cuando el personal lo confirma.'],
    ['c', /\bzelle\b/, 'Al mandar tu orden escoge Zelle. Te doy el teléfono y el total exacto. Mándalo y toca «Ya envié el pago». Queda pagada cuando el personal lo confirma.'],
    ['c', /\b(?:comprobantes?|recibos?|tickets?)\b/, 'Sale aquí en cuanto el personal confirma tu pago, y lo puedes guardar o compartir. Si cerraste la pantalla, toca «Órdenes tomadas».'],
    ['c', /\b(?:instal\w+|descarg\w+|bajar)\b.*\bapp\b/, 'No hace falta descargarla. En el menú de tu navegador escoge «Agregar a la pantalla de inicio» y te queda como una app.'],
    // ── Para todos ──
    ['*', /\b(?:microfono|escuch\w+|oyes?|oye\s+la|voz|no\s+me\s+entiend\w+|hablar)\b/, 'Toca el micrófono naranja y espera a que diga «Te escucho». Si no te oigo, revisa que el navegador tenga permiso del micrófono y que no estés en una llamada, porque la llamada lo ocupa. También me puedes escribir.'],
    ['*', /\b(?:internet|conexion|senal|lent[ao]|trab\w+|atoro|no\s+carga|version\s+vieja|actualiz\w+\s+la\s+app)\b/, 'Revisa tu internet, cierra la app por completo y ábrela otra vez: así también carga la versión más nueva. Si una orden no se pudo guardar, sigue en el carrito.'],
    ['*', /\b(?:ubicacion|gps)\b/, 'En una orden a domicilio, el cliente toca «Mandar mi ubicación» y le da permiso a su navegador. También puede hacerlo después de mandar la orden. El repartidor la ve en su tarjeta con «Cómo llegar». Si no se puede, se dicta la dirección con número y calle.']
  ];
  var LISTA = { e: 'cobrar, confirmar pagos, cancelar una orden, los gastos, el corte de caja, las entregas o tu sesión', g: 'cobros, cancelaciones, cortes de todos, gastos, entregas, productos y precios, empleados o reportes', c: 'cómo ordenar, pagar, dejar propina, seguir tu orden, tu comprobante o cancelar' };
  function limpia(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!,.;:"«»]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  // quien: 'c', 'e' o 'g'. Devuelve la respuesta, o '' si no es una duda de la app o no la sabe.
  function responder(texto, quien) {
    var t = limpia(texto); if (!t || t.split(' ').length > 26) return '';
    if (quien !== 'c' && /\b(?:que\s+(?:mas\s+)?(?:sabes|puedes)\s*(?:hacer|resolver|contestar)?|en\s+que\s+(?:me\s+)?(?:puedes\s+)?ayud\w+|ayuda\s+con\s+(?:la\s+app|el\s+sistema)|(?:tengo|hay)\s+un\s+problema|como\s+(?:funciona|se\s+usa)\s+(?:la\s+app|el\s+sistema|esto))\b/.test(t)) return 'Te ayudo con ' + LISTA[quien] + '. Pregúntame, por ejemplo: «¿cómo hago el corte?»';
    if (!DUDA.test(t)) return '';
    var a = A.find(function (x) { return (x[0] === '*' || x[0] === quien || (quien === 'g' && x[0] === 'e')) && x[1].test(t); });
    return a ? a[2] : '';
  }
  // El equipo preguntó algo de la app que no está en la lista: se dice, en vez de adivinar.
  function noSabe(texto, quien) {
    var t = limpia(texto);
    return quien !== 'c' && DUDA.test(t) && /\b(?:app|sistema|pantalla|boton|panel|admin|empleados?|caja|programa|nova)\b/.test(t) ? 'Eso todavía no lo sé. Te ayudo con ' + LISTA[quien] + '. Si es una falla, avísale al gerente.' : '';
  }
  window.TTAyuda = { responder: responder, noSabe: noSabe };
})();
