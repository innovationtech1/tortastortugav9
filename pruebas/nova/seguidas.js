// Diez órdenes seguidas en la MISMA página, sin recargar: lo que pasa en un aparato de mostrador.
const { servidor, abrir, quieta, chromium } = require('./run.js');
const STAFF = process.argv.includes('--staff');
// En mostrador (empleado) NOVA pregunta el nombre en cada orden. En el teléfono de un cliente, desde la segunda orden
// ya sabe su nombre; pide el teléfono una sola vez (la página lo exige) y el nombre se puede corregir al repasar.
const ORD = STAFF ? [
  [['una original triple', 'con todo', 'es todo', 'no', 'Juan', 'para llevar', 'sí'], 'Juan'],
  [['dos kids', 'es todo', 'no gracias', 'María', 'para comer aquí', 'efectivo', 'sí'], 'María'],
  [['una torta de pavo doble sin cebolla', 'es todo', 'no', 'Pedro', 'para llevar', 'sí'], 'Pedro'],
  [['una vegana y una coca', 'con todo', 'es todo', 'no', 'Ana', 'para llevar', 'sí'], 'Ana'],
  [['una michelada sola', 'es todo', 'no', 'Luis', 'para comer aquí', 'efectivo', 'sí'], 'Luis'],
  [['una original sencilla partida a la mitad', 'es todo', 'no', 'Rosa', 'para llevar', 'sí'], 'Rosa'],
  [['tres originales doble', 'con todo', 'es todo', 'no', 'Beto', 'para llevar', 'sí'], 'Beto'],
  [['una torta de camarón sencilla', 'sin tomate', 'es todo', 'no', 'Lupe', 'para comer aquí', 'efectivo', 'sí'], 'Lupe'],
  [['una special double t', 'con todo', 'es todo', 'no', 'Memo', 'para llevar', 'sí'], 'Memo'],
  [['una kids y una botana japonesa grande', 'es todo', 'no', 'Sara', 'para llevar', 'sí'], 'Sara'],
] : [
  [['una original triple', 'con todo', 'es todo', 'no', 'Juan', 'para llevar', 'sí'], 'Juan'],
  [['dos kids', 'es todo', 'no gracias', 'para comer aquí', '210 555 1234', 'efectivo', 'sí'], 'Juan'],
  [['una torta de pavo doble sin cebolla', 'es todo', 'no', 'para llevar', 'no, a nombre de Pedro', 'sí'], 'Pedro'],
  [['una vegana y una coca', 'con todo', 'es todo', 'no', 'para llevar', 'sí'], 'Juan'],
  [['una michelada sola', 'es todo', 'no', 'para comer aquí', 'efectivo', 'sí'], 'Juan'],
  [['una original sencilla partida a la mitad', 'es todo', 'no', 'para llevar', 'sí'], 'Juan'],
  [['tres originales doble', 'con todo', 'es todo', 'no', 'para llevar', 'sí'], 'Juan'],
  [['una torta de camarón sencilla', 'sin tomate', 'es todo', 'no', 'para comer aquí', 'efectivo', 'sí'], 'Juan'],
  [['una special double t', 'con todo', 'es todo', 'no', 'para llevar', 'sí'], 'Juan'],
  [['una kids y una botana japonesa grande', 'es todo', 'no', 'para llevar', 'sí'], 'Juan'],
];
(async () => {
  const srv = await servidor(), base = 'http://127.0.0.1:' + srv.address().port, browser = await chromium.launch();
  const {ctx, page, errores} = await abrir(browser, base, {staff:STAFF});
  await page.evaluate(() => window._novaOrdenar.abrir());
  let bien = 0;
  for (let i = 0; i < ORD.length; i++){
    const antes = await page.evaluate(() => window._novaOrdenar.chat().length);
    // Entre un cliente y otro, la página muestra su aviso de «pedido registrado»: se cierra como lo haría la persona.
    await page.evaluate(() => { const b = document.getElementById('btn-cerrar-confirmacion'); if (b && b.offsetParent) b.click(); const o = document.getElementById('entrega-overlay'); if (o && getComputedStyle(o).display !== 'none' && window.eoElegirTipo) window.eoElegirTipo('pickup'); });
    await page.evaluate(() => { if (!document.querySelector('.nvo-panel')) window._novaOrdenar.abrir(); });
    await page.evaluate(d => { window.__voz.cola = d.slice(); window.__alertas = []; }, ORD[i][0]);
    try { await page.click('.nvo-hablar', {timeout:4000}); } catch (e) { console.log('   no se pudo tocar el micrófono: ' + e.message.split('\n').slice(0, 8).join(' / ')); }
    await quieta(page, 15000); await page.waitForTimeout(250);
    const r = await page.evaluate(() => ({chat:window._novaOrdenar.chat(), cola:window.__voz.cola.slice(), alertas:window.__alertas || [], ve:[...new Set(window.__voz.errores)],
      pedidos:[...globalThis.__FS.docs.entries()].filter(([k]) => k.startsWith('pedidos/')).map(([k, v]) => ({cliente:v.cliente, serv:v.tipoServicio, n:(v.itemsData || []).length, tel:v.telefono, folio:v.folio}))}));
    const p = r.pedidos[i], esp = ORD[i][1], prob = [];
    if (r.pedidos.length !== i + 1) prob.push('pedidos guardados ' + r.pedidos.length + ', debían ser ' + (i + 1));
    else { if (p.cliente !== esp) prob.push('cliente «' + p.cliente + '», debía ser «' + esp + '»'); if (p.folio !== i + 1) prob.push('folio ' + p.folio); }
    if (r.cola.length) prob.push('sin oír: ' + JSON.stringify(r.cola));
    if (r.alertas.length) prob.push('avisos: ' + r.alertas.join(' | '));
    if (r.ve.length) prob.push(r.ve.join('; '));
    if (prob.length){ console.log('✗ orden ' + (i + 1) + '\n    - ' + prob.join('\n    - ') + '\n' + r.chat.slice(antes).map(m => (m.q === 'yo' ? '   CLIENTE: ' : '   NOVA:    ') + m.t).join('\n')); break; }
    bien++; console.log('✓ orden ' + (i + 1) + ' · ' + p.cliente + ' · ' + p.serv + ' · ' + p.n + ' renglones');
  }
  if (errores.length) console.log('errores de la página:', errores);
  console.log(bien + ' de ' + ORD.length + ' órdenes seguidas.');
  await browser.close(); srv.close(); process.exit(bien === ORD.length && !errores.length ? 0 : 1);
})();
