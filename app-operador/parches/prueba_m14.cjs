// m14: escritorio abre el Área de control; celular abre campo; #/inicio la portada; aviso Actualizar en escritorio.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const DIR = process.argv[2], U = process.argv[3]; const z = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
(async () => {
  const idx = fs.readFileSync(DIR + '/index.html', 'utf8'); const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const datos = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.slice(0, 200); const err = [];
  const abrir = async (opc, url) => { const ctx = await b.newContext(opc); const m = crearMock(JSON.parse(JSON.stringify(datos))); await ctx.route(/srv1574556/, m.manejar); const pg = await ctx.newPage(); pg.on('pageerror', e => err.push(e.message)); await pg.goto(url); await z(5000); return [ctx, pg]; };
  let [c1, p1] = await abrir({ viewport: { width: 1440, height: 900 } }, U);
  ver('Escritorio: abre el Área de control', (await p1.locator('h1').innerText().catch(() => '')).includes('Área de control') && await p1.getByLabel('Origen').count() === 1);
  await p1.screenshot({ path: __dirname + '/m14_escritorio.png' });
  await p1.locator('a[aria-label="Elegir rol"]').click(); await z(1000);
  ver('El logo lleva a la portada (#/inicio)', p1.url().endsWith('#/inicio') && (await p1.locator('body').innerText()).includes('Personal de campo'));
  fs.writeFileSync(DIR + '/index.html', idx.replace(/mejoras-m\d+ \([^)]*\)/, 'mejoras-m99 (prueba)'));
  await p1.goto(U + '#/despacho'); await z(3000); fs.writeFileSync(DIR + '/index.html', idx.replace(/mejoras-m\d+ \([^)]*\)/, 'mejoras-m99 (prueba)'));
  await p1.evaluate(() => window.__iuRevisarVersion()); await z(1500);
  ver('Escritorio: aparece el aviso Actualizar', await p1.locator('.iu13-aviso').isVisible());
  await p1.screenshot({ path: __dirname + '/m14_aviso_escritorio.png' });
  fs.writeFileSync(DIR + '/index.html', idx); await c1.close();
  let [c2, p2] = await abrir({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' }, U);
  ver('iPhone: sigue abriendo campo', (await p2.locator('body').innerText()).includes('Levantar incidencia')); await c2.close();
  let [c3, p3] = await abrir({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36' }, U);
  ver('Android: sigue abriendo campo', (await p3.locator('body').innerText()).includes('Levantar incidencia')); await c3.close();
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
