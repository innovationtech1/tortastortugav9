const { servidor, abrir, quieta, chromium } = require('./run.js');
const VERBOSO = process.argv.includes('-v');
const SOLO = (process.argv.find(a => /^--solo=/.test(a)) || '').slice(7);

// Cada ciclo: lo que dice el cliente por voz (null = silencio) y lo que debe quedar en la orden guardada.
const CICLOS = [
  {n:'1 sencilla para llevar', dice:['hola buenas tardes', 'quiero una original triple', 'con todo', 'es todo', 'no gracias', 'Juan', 'para llevar', 'sí'],
    espera:{cliente:'Juan', tipoServicio:'Para llevar', items:[['Original', 'TRIPLE', []]]}},
  {n:'2 notas y refresco, comer aquí', dice:['dos originales doble sin cebolla y una coca', 'es todo', 'no', 'a nombre de María', 'para comer aquí', 'efectivo', 'sí es correcto'],
    espera:{cliente:'María', tipoServicio:'Comer aquí', items:[['Original', 'DOUBLE', ['sin cebolla']], ['Original', 'DOUBLE', ['sin cebolla']], ['Coke', '', []]]}},
  {n:'3 falta la opción y notas después', dice:['una torta de pavo', 'sencilla', 'sin tomate, partida a la mitad', 'una michelada', 'sola', 'es todo', 'no', 'Pedro', 'para llevar', 'sí'],
    espera:{cliente:'Pedro', tipoServicio:'Para llevar', items:[['Turkey', 'SINGLE', ['sin tomate, partida a la mitad']], ['Miche', 'Plain', []]]}},
  {n:'4 duda del menú y «sí, una»', dice:['qué lleva la original', 'sí', 'triple', 'así está bien', 'es todo', 'no', 'Ana', 'para llevar', 'sí'],
    espera:{cliente:'Ana', tipoServicio:'Para llevar', items:[['Original', 'TRIPLE', []]]}},
  {n:'5 a domicilio con dirección y teléfono', dice:['una kids y una original doble con todo', 'es todo', 'no gracias', 'Luis', 'a domicilio', '123 Main Street', '210 555 1234', 'sí'],
    espera:{cliente:'Luis', tipoServicio:'Domicilio', dir:true, items:[['Kids', '', []], ['Original', 'DOUBLE', []]]}},
  {n:'6 quita un producto', dice:['una original triple y una coca', 'con todo', 'quita la coca', 'es todo', 'no', 'Rosa', 'para llevar', 'sí'],
    espera:{cliente:'Rosa', tipoServicio:'Para llevar', items:[['Original', 'TRIPLE', []]]}},
  {n:'7 cambio al confirmar', dice:['una vegana', 'con todo', 'es todo', 'no', 'Beto', 'para llevar', 'no, agrega una soda', 'es todo', 'sí'],
    espera:{cliente:'Beto', tipoServicio:'Para llevar', items:[['Vegan', '', []], ['Soda', '', []]]}},
  {n:'8 silencios a media orden', dice:['una original sencilla', null, null, 'sin mayonesa', null, 'es todo', 'no', 'Lupe', 'para comer aquí', 'efectivo', 'sí'],
    espera:{cliente:'Lupe', tipoServicio:'Comer aquí', items:[['Original', 'SINGLE', ['sin mayonesa']]]}},
  {n:'9 producto que no existe y sigue', dice:['una hamburguesa', 'entonces una kids', 'es todo', 'una botana japonesa chica', 'es todo', 'Memo', 'para llevar', 'sí'],
    espera:{cliente:'Memo', tipoServicio:'Para llevar', items:[['Kids', '', []], ['Japonesa', 'SM', []]]}},
  {n:'10 camarón con nota y dos micheladas', dice:['buenas, una torta de camarón doble sin mayonesa', 'dos micheladas con tres camarones', 'es todo', 'no', 'sin nombre', 'para llevar', 'sí'],
    espera:{cliente:null, tipoServicio:'Para llevar', items:[['Shrimp', 'DOUBLE SHRIMP', ['sin mayonesa']], ['Miche', '3 shrimp', []], ['Miche', '3 shrimp', []]]}},
  {n:'11 duda, «no» y pide otra cosa', dice:['cuánto cuesta la michelada', 'no', 'una kids', 'es todo', 'no', 'Tere', 'para llevar', 'sí'],
    espera:{cliente:'Tere', tipoServicio:'Para llevar', items:[['Kids', '', []]]}},
  {n:'12 duda y luego algo que no hay', dice:['qué lleva la original', 'quiero una hamburguesa', 'una original doble', 'con todo', 'es todo', 'no', 'Paco', 'para llevar', 'sí'],
    espera:{cliente:'Paco', tipoServicio:'Para llevar', items:[['Original', 'DOUBLE', []]]}},
  {n:'13 corrige el nombre al repasar', dice:['una kids', 'es todo', 'no', 'Juan', 'para llevar', 'no, a nombre de María', 'sí'],
    espera:{cliente:'María', tipoServicio:'Para llevar', items:[['Kids', '', []]]}},
  {n:'14 «sí, dos, doble sin cebolla» tras la duda', dice:['qué trae la torta de puerco', 'sí, dos, doble sin cebolla', 'es todo', 'no', 'Chuy', 'para comer aquí', 'efectivo', 'sí'],
    espera:{cliente:'Chuy', tipoServicio:'Comer aquí', items:[['Pork', 'DOUBLE', ['sin cebolla']], ['Pork', 'DOUBLE', ['sin cebolla']]]}},
  {n:'15 empleado en mostrador', opc:{staff:true}, dice:['dos originales triple con todo y dos cocas', 'es todo', 'no', 'Mesa cuatro', 'para comer aquí', 'efectivo', 'sí'],
    espera:{pagada:'Efectivo', cliente:'Mesa Cuatro', tipoServicio:'Comer aquí', items:[['Original', 'TRIPLE', []], ['Original', 'TRIPLE', []], ['Coke', '', []], ['Coke', '', []]]}},
];

(async () => {
  const srv = await servidor(), base = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch();
  let bien = 0; const fallos = [];
  for (const c of CICLOS){
    if (SOLO && !SOLO.split(',').some(x => c.n.startsWith(x + ' '))) continue;
    const {ctx, page, errores} = await abrir(browser, base, c.opc);
    const problemas = [];
    try {
      await page.evaluate(() => window._novaOrdenar.abrir());
      await page.evaluate(d => { window.__voz.cola = d.slice(); }, c.dice);
      await page.click('.nvo-hablar');
      await quieta(page, 15000);
      // El aviso de la página puede tardar un instante.
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => ({
        chat:window._novaOrdenar.chat(), voz:{...window.__voz, cola:window.__voz.cola.slice()}, alertas:window.__alertas || [],
        pedidos:[...globalThis.__FS.docs.entries()].filter(([k]) => k.startsWith('pedidos/')).map(([k, v]) => v),
        sig:window._novaOrdenar.siguiendo(), carrito:window._cuentasSys.cuentas.map(x => x.items.length),
      }));
      if (VERBOSO || SOLO) console.log('\n── ' + c.n + '\n' + r.chat.map(m => (m.q === 'yo' ? '   CLIENTE: ' : '   NOVA:    ') + m.t).join('\n'));
      if (r.voz.cola.length) problemas.push('NOVA dejó de escuchar: quedaron sin oír ' + JSON.stringify(r.voz.cola));
      if (r.voz.errores.length) problemas.push(...new Set(r.voz.errores));
      if (r.alertas.length) problemas.push('avisos de la página: ' + r.alertas.join(' | '));
      if (errores.length) problemas.push(...errores);
      if (r.pedidos.length !== 1) problemas.push('pedidos guardados: ' + r.pedidos.length + ' (debía ser 1)');
      else {
        const p = r.pedidos[0], e = c.espera;
        if (e.cliente && p.cliente !== e.cliente) problemas.push('cliente «' + p.cliente + '», debía ser «' + e.cliente + '»');
        if (p.tipoServicio !== e.tipoServicio) problemas.push('servicio «' + p.tipoServicio + '», debía ser «' + e.tipoServicio + '»');
        if (e.dir && !(p.ubicacionCliente && p.ubicacionCliente.direccion)) problemas.push('a domicilio sin dirección');
        if (!e.dir && p.ubicacionCliente) problemas.push('guardó ubicación sin ser a domicilio');
        if ((e.pagada ? p.estadoPago !== 'Pagado' || p.metodoPagoReal !== e.pagada : p.estadoPago !== 'Por pagar')) problemas.push('estadoPago ' + p.estadoPago);
        const it = p.itemsData || [];
        if (it.length !== e.items.length) problemas.push('renglones ' + it.length + ', debían ser ' + e.items.length + ': ' + it.map(i => i.nombre).join(' / '));
        else e.items.forEach(([nom, vari, mods], k) => {
          const i = it[k];
          if (!i.nombre.includes(nom) || (vari && !i.nombre.includes(vari))) problemas.push('renglón ' + (k + 1) + ' «' + i.nombre + '», debía traer «' + nom + ' ' + vari + '»');
          if (JSON.stringify(i.modificaciones || []) !== JSON.stringify(mods)) problemas.push('notas del renglón ' + (k + 1) + ': ' + JSON.stringify(i.modificaciones) + ', debían ser ' + JSON.stringify(mods));
        });
        const suma = it.reduce((s, i) => s + i.precio, 0);
        if (!(p.totalNum >= suma)) problemas.push('total ' + p.totalNum + ' menor que la suma ' + suma);
        if (!r.sig || r.sig.id == null) problemas.push('NOVA no quedó siguiendo el pedido');
      }
      if (r.carrito.some(n => n)) problemas.push('el carrito no quedó limpio');
      const ultimo = r.chat.filter(m => m.q === 'nova').pop();
      if (!ultimo || !/ya está en cocina/.test(ultimo.t)) problemas.push('NOVA no confirmó el envío: «' + (ultimo && ultimo.t) + '»');
      if (problemas.length && !VERBOSO && !SOLO) console.log('\n── ' + c.n + '\n' + r.chat.map(m => (m.q === 'yo' ? '   CLIENTE: ' : '   NOVA:    ') + m.t).join('\n'));
    } catch (e) { problemas.push('excepción de la prueba: ' + e.message.split('\n')[0]); }
    if (problemas.length){ fallos.push(c.n); console.log('✗ ' + c.n + '\n    - ' + problemas.join('\n    - ')); } else { bien++; console.log('✓ ' + c.n); }
    await ctx.close();
  }
  console.log('\n' + bien + ' de ' + (bien + fallos.length) + ' ciclos completos.');
  await browser.close(); srv.close();
  process.exit(fallos.length ? 1 : 0);
})();
