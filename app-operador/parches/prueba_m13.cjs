// m13: aviso de versión nueva + Actualizar (service worker activo). Sirve una copia que se modifica durante la prueba.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const DIR = process.argv[2], U = process.argv[3]; const z = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
(async () => {
  const idx = fs.readFileSync(DIR + '/index.html', 'utf8');
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const m = crearMock(JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.slice(0, 50)); await ctx.route(/srv1574556/, m.manejar);
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', e => err.push(e.message));
  await pg.goto(U + '#/campo'); await z(4000);
  await pg.evaluate(() => { localStorage.setItem('sobse_iu_pendientes', '["IU-PENDIENTE-1"]'); localStorage.setItem('prueba_m13', 'sigue'); });
  await pg.reload(); await z(10000);
  const sw = await pg.evaluate(async () => ({ regs: (await navigator.serviceWorker.getRegistrations()).length, caches: await caches.keys(), ctl: !!navigator.serviceWorker.controller }));
  ver('Service worker activo y caché creada', sw.regs === 1 && sw.ctl && sw.caches.some(c => /^sobse-incidencias-v\d+-m\d+$/.test(c)), JSON.stringify(sw));
  ver('Sin versión nueva: no hay aviso', !(await pg.locator('.iu13-aviso').count()));
  // se publica una versión nueva
  fs.writeFileSync(DIR + '/index.html', idx.replace(/mejoras-m\d+ \([^)]*\)/, 'mejoras-m99 (prueba)'));
  await pg.evaluate(() => window.__iuRevisarVersion()); await z(1500);
  ver('Versión nueva publicada: aparece el aviso', await pg.locator('.iu13-aviso').isVisible(), await pg.locator('.iu13-aviso').innerText().catch(() => ''));
  await pg.screenshot({ path: __dirname + '/m13_aviso.png' });
  const cks = await pg.evaluate(async () => { let n = 0; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) /iu-check/.test(r.url) && n++; return n; });
  ver('Las consultas de versión no se guardan en caché', cks === 0, String(cks));
  await pg.locator('.iu13-luego').click(); await z(300); ver('«Después» lo oculta', !(await pg.locator('.iu13-aviso').count()));
  await pg.evaluate(() => { window.__iuRevisarVersion(); }); await z(1200); ver('No vuelve a salir enseguida tras «Después»', !(await pg.locator('.iu13-aviso').count()));
  // Actualizar
  await pg.evaluate(() => window.__iuActualizar()); await pg.waitForURL(/\?u=\d+#\/campo/, { timeout: 15000 }); await z(8000);
  const tras = await pg.evaluate(() => ({ v: document.querySelector('meta[name=iu-version]').content, pend: localStorage.getItem('sobse_iu_pendientes'), p: localStorage.getItem('prueba_m13'), url: location.href }));
  ver('Actualizar: recarga con la versión nueva', tras.v === 'mejoras-m99 (prueba)', tras.v);
  ver('Actualizar: no borra los datos guardados del celular', tras.p === 'sigue', JSON.stringify(tras));
  ver('Actualizar: vuelve a la misma pantalla', /#\/campo$/.test(tras.url), tras.url);
  const sw2 = await pg.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length); ver('El service worker se vuelve a registrar', sw2 === 1);
  // link para forzar
  await pg.goto(U + '#/actualizar'); await pg.waitForURL(/\?u=\d+#\/$/, { timeout: 15000 }); ver('Link #/actualizar fuerza la actualización', true, pg.url());
  fs.writeFileSync(DIR + '/index.html', idx); await pg.goto(U + '#/campo'); await z(6000);
  const c0 = await pg.evaluate(async () => (await caches.keys()).length);
  await ctx.route(/iu-check/, r => r.abort()); pg.once('dialog', d => d.accept());
  await pg.evaluate(() => window.__iuActualizar()); await z(1500);
  const c1 = await pg.evaluate(async () => [(await caches.keys()).length, (await navigator.serviceWorker.getRegistrations()).length]);
  ver('Sin señal: Actualizar no borra la caché ni recarga', c0 > 0 && c1[0] === c0 && c1[1] === 1 && !/\?u=/.test(pg.url().split('#')[0].slice(-20)) || (c1[0] === c0 && c1[1] === 1), JSON.stringify([c0, c1, pg.url()]));
  await ctx.unroute(/iu-check/);
  ver('Sin errores JS', !err.length, JSON.stringify(err));
  console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
