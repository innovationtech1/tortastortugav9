const { servidor, abrir, quieta, chromium } = require('./run.js');
const estado = page => page.evaluate(() => ({chat:window._novaOrdenar.chat(), v:{...window.__voz, cola:window.__voz.cola.slice()}, pedidos:[...globalThis.__FS.docs.keys()].filter(k => k.startsWith('pedidos/')).length, alertas:window.__alertas || [], aviso:(document.querySelector('.nvo-aviso') || {}).textContent || '', viva:!!document.querySelector('.nvo-hablar.viva')}));
const ver = r => r.chat.map(m => (m.q === 'yo' ? '   CLIENTE: ' : '   NOVA:    ') + m.t).join('\n');
const PRUEBAS = {
  // La voz termina pero el navegador nunca avisa (fallo conocido de Chrome): NOVA debe volver a escuchar sola.
  async 'V1 la voz no avisa que terminó'(page){
    await page.evaluate(() => { window.__voz.sinFin = 99; window.__voz.cola = ['una kids', 'es todo', 'no', 'Juan', 'para llevar', 'sí']; });
    await page.click('.nvo-hablar'); await quieta(page, 60000);
    const r = await estado(page);
    return r.pedidos === 1 ? '' : 'NOVA se quedó sin escuchar. Sin oír: ' + JSON.stringify(r.v.cola) + '\n' + ver(r);
  },
  async 'V2 el reconocimiento falla a media orden (red, cortado)'(page){
    await page.evaluate(() => { window.__voz.cola = ['una kids', {error:'network'}, {error:'aborted'}, 'es todo', 'no', 'Juan', 'para llevar', 'sí']; });
    await page.click('.nvo-hablar'); await quieta(page, 20000);
    const r = await estado(page);
    return r.pedidos === 1 ? '' : 'no se recuperó. Sin oír: ' + JSON.stringify(r.v.cola) + '\n' + ver(r);
  },
  async 'V3 NOVA saluda en voz al tocar el micrófono'(page){
    await page.evaluate(() => { window.__voz.cola = []; });
    await page.click('.nvo-hablar'); await page.waitForTimeout(500);
    const r = await estado(page);
    return r.v.dichos.length && /NOVA/.test(r.v.dichos[0]) ? '' : 'no dijo el saludo en voz: ' + JSON.stringify(r.v.dichos.slice(0, 2));
  },
  async 'V4 silencio largo: pregunta, avisa y suelta el micrófono sin borrar el carrito'(page){
    await page.evaluate(() => { window.__voz.cola = ['una kids']; });
    await page.click('.nvo-hablar'); await quieta(page, 20000); await page.waitForFunction(() => !document.querySelector('.nvo-hablar.viva'), null, {timeout:8000}).catch(() => {});
    const r = await estado(page), n = await page.evaluate(() => window._cuentasSys.cuentas[0].items.length);
    const preg = r.chat.some(m => m.q === 'nova' && /continuar con tu orden/.test(m.t));
    return (preg ? '' : 'no preguntó si continúa. ') + (r.viva ? 'el micrófono sigue encendido. ' : '') + (/Dejé de escuchar/.test(r.aviso) ? '' : 'sin aviso en pantalla: «' + r.aviso + '». ') + (n === 1 ? '' : 'carrito con ' + n);
  },
  async 'V5 un error dentro de NOVA no la deja muda'(page){
    await page.evaluate(() => { const o = window.renderCartItems; let n = 0; window.renderCartItems = function(){ if (++n === 2) throw new Error('falla de prueba'); return o && o.apply(this, arguments); };
      const f = window.calcularTotales; let k = 0; window.calcularTotales = function(){ return f.apply(this, arguments); };
      window.__voz.cola = ['una kids', 'una soda', 'es todo', 'no', 'Juan', 'para llevar', 'sí']; });
    await page.click('.nvo-hablar'); await quieta(page, 20000);
    const r = await estado(page);
    return r.pedidos === 1 ? '' : 'se quedó muda. Sin oír: ' + JSON.stringify(r.v.cola) + '\n' + ver(r);
  },
  async 'V6 la base de datos falla al enviar y al reintentar sí sale'(page){
    await page.evaluate(() => { globalThis.__FS_FALLA = true; window.__voz.cola = ['una kids', 'es todo', 'no', 'Juan', 'para llevar', 'sí']; });
    await page.click('.nvo-hablar'); await quieta(page, 20000);
    let r = await estado(page);
    const aviso1 = r.chat.filter(m => m.q === 'nova').pop().t, n1 = await page.evaluate(() => window._cuentasSys.cuentas[0].items.length);
    await page.evaluate(() => { globalThis.__FS_FALLA = false; window.__alertas = []; });
    const abierto = await page.evaluate(() => document.getElementById('cart-modal').classList.contains('active'));
    await page.evaluate(() => document.querySelector('[onclick*="enviarTodasLasCuentas"]').click());
    await quieta(page, 20000); await page.waitForTimeout(300);
    r = await estado(page);
    return (n1 === 1 ? '' : 'el carrito se perdió al fallar (' + n1 + '). ') + (/no salió/.test(aviso1) ? '' : 'no avisó del fallo: «' + aviso1 + '». ') + (abierto ? '' : 'no abrió el carrito. ') + (r.pedidos === 1 ? '' : 'al reintentar con Enviar no salió.\n' + ver(r)) + (/ya está en cocina/.test(r.chat.filter(m => m.q === 'nova').pop().t) ? '' : ' NOVA no confirmó tras el reintento.');
  },
  async 'V7 sin señal al enviar: avisa que está tardando y, al volver la señal, sale'(page){
    await page.evaluate(() => { globalThis.__FS_CUELGA = true; window.__voz.cola = ['una kids', 'es todo', 'no', 'Juan', 'para llevar', 'sí']; });
    await page.click('.nvo-hablar'); await page.waitForTimeout(16000);
    let r = await estado(page);
    const avisa = r.chat.some(m => m.q === 'nova' && /Está tardando/.test(m.t)), n1 = r.pedidos;
    await page.evaluate(() => { globalThis.__FS_CUELGA = false; }); await page.waitForTimeout(1200);
    r = await estado(page);
    return (avisa ? '' : 'no avisó que tarda. ') + (n1 === 0 ? '' : 'guardó antes de tiempo. ') + (r.pedidos === 1 && /ya está en cocina/.test(r.chat.filter(m => m.q === 'nova').pop().t) ? '' : 'no salió al volver la señal.\n' + ver(r));
  },
  // Con la voz REAL del navegador de pruebas (que no tiene voces instaladas y a veces ni arranca): la plática no se debe cortar.
  async 'V8 voz real del navegador'(page){
    await page.evaluate(() => { window.__voz.cola = ['una kids', 'es todo', 'no', 'Juan', 'para llevar', 'sí']; });
    await page.click('.nvo-hablar'); await quieta(page, 150000);
    const r = await estado(page);
    return r.pedidos === 1 ? '' : 'se cortó. Sin oír: ' + JSON.stringify(r.v.cola) + '\n' + ver(r);
  },
};
(async () => {
  const srv = await servidor(), base = 'http://127.0.0.1:' + srv.address().port, browser = await chromium.launch();
  let mal = 0;
  for (const [n, f] of Object.entries(PRUEBAS)){
    if (process.argv[2] && !n.startsWith(process.argv[2])) continue;
    const {ctx, page, errores} = await abrir(browser, base, {vozReal:n.startsWith('V8')});
    await page.evaluate(() => window._novaOrdenar.abrir());
    let p = ''; try { p = await f(page); } catch (e) { p = 'excepción: ' + e.message.split('\n')[0]; }
    const v = await page.evaluate(() => [...new Set(window.__voz.errores)]);
    if (v.length) p += ' | ' + v.join('; ');
    if (p){ mal++; console.log('✗ ' + n + '\n    ' + p); } else console.log('✓ ' + n);
    await ctx.close();
  }
  await browser.close(); srv.close(); process.exit(mal ? 1 : 0);
})();
