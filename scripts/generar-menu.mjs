// Copia los productos y precios de pages/nova.html a netlify/lib/menu.mjs,
// para que el servidor calcule el total con sus propios precios y no confíe en el navegador.
// Uso: node scripts/generar-menu.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const html = readFileSync(new URL('../pages/nova.html', import.meta.url), 'utf8');
const a = html.indexOf('const ABC'), b = html.indexOf('const byId');
const MENU = new Function(html.slice(a, b) + '; return MENU;')();
const menu = Object.fromEntries(MENU.map(p => [p.id, { n: p.n, v: p.v.map(v => [v[0], v[1]]) }]));
writeFileSync(new URL('../netlify/lib/menu.mjs', import.meta.url),
  '// Generado por scripts/generar-menu.mjs. No editar a mano.\nexport default ' + JSON.stringify(menu, null, 1) + ';\n');
console.log('menu.mjs:', Object.keys(menu).length, 'productos');
