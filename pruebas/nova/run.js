// Prueba de ciclos completos de NOVA en la pantalla Ordenar, sin tocar la base real:
// Firebase va en memoria y el micrófono y la voz son simulados.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const REPO = process.env.REPO || path.join(__dirname, '..', '..');
const STUBS = path.join(__dirname, 'stubs');
const TIPOS = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.ico':'image/x-icon', '.jpg':'image/jpeg', '.svg':'image/svg+xml', '.webp':'image/webp'};

function servidor(){
  return new Promise(res => {
    const s = http.createServer((req, rsp) => {
      const p = decodeURIComponent(req.url.split('?')[0]);
      const f = path.join(REPO, p === '/' ? 'index.html' : p);
      if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ rsp.writeHead(404); return rsp.end('no'); }
      rsp.writeHead(200, {'content-type':TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control':'no-store'});
      fs.createReadStream(f).pipe(rsp);
    }).listen(0, '127.0.0.1', () => res(s));
  });
}

// Micrófono y voz simulados. window.__voz.cola: lo que «dice» el cliente; null = se queda callado.
const MOCK = (vozReal) => {
  const V = window.__voz = {cola:[], dichos:[], oidas:0, escuchando:false, hablando:false, sinFin:0, tHabla:60, tOye:80, errores:[]};
  class Rec {
    start(){
      if (V.escuchando) throw new Error('already started');
      V.escuchando = true; V.oidas++;
      setTimeout(() => { this.onstart && this.onstart(); }, 5);
      this._t = setTimeout(() => {
        if (V.hablando) V.errores.push('micrófono abierto mientras NOVA habla');
        // Tras oír algo, el cliente espera la respuesta de NOVA; «+frase» es que siguió hablando después de una pausa.
        const sigueHablando = typeof V.cola[0] === 'string' && V.cola[0][0] === '+', espera = V.yaDijo === V.dichos.length && !sigueHablando;
        let f = V.cola.length && !espera ? V.cola.shift() : null; if (sigueHablando) f = f.slice(1);
        if (typeof f === 'string') V.yaDijo = V.dichos.length;
        if (f == null){ this.onerror && this.onerror({error:'no-speech'}); }
        else if (typeof f === 'object' && f.error){ this.onerror && this.onerror({error:f.error}); }
        else { try { this.onresult && this.onresult({results:[[{transcript:f}]]}); } catch (e) { V.errores.push('onresult: ' + e.message); } }
        V.escuchando = false; this.onend && this.onend();
      }, V.tOye);
    }
    stop(){ clearTimeout(this._t); if (V.escuchando){ V.escuchando = false; setTimeout(() => this.onend && this.onend(), 5); } }
    abort(){ this.stop(); }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = Rec;
  window.SpeechSynthesisUtterance = function(t){ this.text = t; };
  let actual = null, tm = null;
  const synth = {
    speaking:false, pending:false,
    getVoices:() => [{name:'Google español de Estados Unidos', lang:'es-US'}],
    cancel(){ clearTimeout(tm); if (actual){ const u = actual; actual = null; synth.speaking = V.hablando = false; /* Chrome real: cancel dispara onerror('interrupted') */ setTimeout(() => u.onerror && u.onerror({error:'interrupted'}), 0); } },
    speak(u){ V.dichos.push(u.text); actual = u; synth.speaking = V.hablando = true;
      if (V.sinFin > 0){ V.sinFin--; /* el fallo conocido de Chrome: la voz termina y onend nunca llega */ tm = setTimeout(() => { synth.speaking = V.hablando = false; actual = null; }, V.tHabla); return; }
      tm = setTimeout(() => { synth.speaking = V.hablando = false; actual = null; u.onend && u.onend({}); }, V.tHabla); },
    addEventListener(){}, removeEventListener(){}, onvoiceschanged:null,
  };
  if (!vozReal){ Object.defineProperty(window, 'speechSynthesis', {value:synth, configurable:true}); } else { delete window.SpeechSynthesisUtterance; const sp = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = u => { V.dichos.push(u.text); return sp(u); }; }
  window.alert = m => { (window.__alertas = window.__alertas || []).push(String(m)); };
  window.confirm = () => true; window.prompt = () => null;
};

async function abrir(browser, base, {staff, falla, entrada, vozReal} = {}){
  const ctx = await browser.newContext({viewport:{width:412, height:880}, locale:'es-US', serviceWorkers:'block'});
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', e => errores.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errores.push('console: ' + m.text().slice(0, 200)); });
  await page.route('**/*', route => {
    const u = route.request().url();
    if (u.startsWith(base)) return route.continue();
    const m = u.match(/gstatic\.com\/firebasejs\/[\d.]+\/(firebase-[a-z]+\.js)/);
    if (m && fs.existsSync(path.join(STUBS, m[1]))) return route.fulfill({contentType:'text/javascript', body:fs.readFileSync(path.join(STUBS, m[1]), 'utf8')});
    if (/nominatim\.openstreetmap\.org\/search/.test(u)) return route.fulfill({contentType:'application/json', body:JSON.stringify([{lat:'29.4241', lon:'-98.4936'}])});
    if (/nominatim\.openstreetmap\.org\/reverse/.test(u)) return route.fulfill({contentType:'application/json', body:JSON.stringify({address:{house_number:'100', road:'Main St', city:'San Antonio'}})});
    return route.abort();
  });
  await page.addInitScript(MOCK, !!vozReal);
  // La pregunta de la propina se contesta sola: estos ciclos miden el resto del camino.
  await page.addInitScript(() => setInterval(() => { try { if (window._novaOrdenar.cierre().pide === 'propina') window._novaOrdenar.decir('sin propina'); } catch (e) {} }, 15));
  if (staff) await page.addInitScript(() => { try { sessionStorage.setItem('tt_emp_id', 'emp1'); sessionStorage.setItem('tt_emp_nombre', 'Prueba'); sessionStorage.setItem('tt_emp_rol', 'cajero'); sessionStorage.setItem('tt_emp_ts', String(Date.now())); } catch (e) {} });
  if (falla) await page.addInitScript(() => { globalThis.__FS_FALLA = false; });
  await page.goto(base + '/ordenar.html', {waitUntil:'load'});
  await page.waitForFunction(() => window._novaOrdenar && Array.isArray(window._menuProductos) && window._menuProductos.length > 0 && typeof window.enviarTodasLasCuentas === 'function', null, {timeout:15000});
  await page.waitForTimeout(400);
  // La pantalla de entrada («¿Cómo quieres tu pedido?»): el visitante elige Tortumóvil, como en el mostrador.
  await page.evaluate(t => { const o = document.getElementById('entrega-overlay'); if (o && getComputedStyle(o).display !== 'none' && window.eoElegirTipo) window.eoElegirTipo(t); }, entrada || 'pickup');
  await page.waitForTimeout(200);
  const tapa = await page.evaluate(() => { const o = document.getElementById('entrega-overlay'); return o && getComputedStyle(o).display !== 'none'; });
  if (tapa) errores.push('la pantalla de entrada sigue encima');
  return {ctx, page, errores};
}

// Espera a que la plática se quede quieta: nadie habla, la cola del cliente está vacía y el chat no cambia.
async function quieta(page, ms = 6000){
  const t0 = Date.now(); let antes = -1, quieto = 0;
  while (Date.now() - t0 < ms){
    const e = await page.evaluate(() => ({n:window._novaOrdenar.chat().length, cola:window.__voz.cola.length, h:window.__voz.hablando}));
    if (e.n === antes && !e.cola && !e.h){ if (++quieto >= 4) return; } else quieto = 0;
    antes = e.n; await page.waitForTimeout(60);
  }
}

module.exports = { servidor, abrir, quieta, chromium };
