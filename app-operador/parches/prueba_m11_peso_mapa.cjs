const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs'); const DATOS = [...JSON.parse(fs.readFileSync(process.env.HOME + '/Desktop/SIG_Incidencias/historico-gael/gael_historico.json')), ...JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes]; const z = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  for (const [n, u] of [['m10', 'http://127.0.0.1:8010/'], ['m11', 'http://127.0.0.1:8011/']]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const mk = crearMock(JSON.parse(JSON.stringify(DATOS))); await ctx.route(/srv1574556/, mk.manejar);
    await ctx.addInitScript(() => { try { localStorage.setItem('sobse_iu_ultimo_responsable', JSON.stringify({ funcionario: 'Prueba', cargo: '', area: 'smiu' })); } catch {} });
    const pg = await ctx.newPage(); let tiles = 0; pg.on('request', r => /tile\.openstreetmap/.test(r.url()) && tiles++);
    const err = []; pg.on('pageerror', e => err.push(e.message));
    const cdp = await ctx.newCDPSession(pg); await cdp.send('LayerTree.enable'); let capas = 0; cdp.on('LayerTree.layerTreeDidChange', e => { if (e.layers) capas = e.layers.length; });
    await pg.goto(u + '#/campo'); await z(14000);
    const t0 = tiles; const bx = await pg.locator('.leaflet-container').first().boundingBox();
    for (let i = 0; i < 3; i++) { await pg.locator('.leaflet-control-zoom-in').first().click(); await z(250); }
    for (let i = 0; i < 3; i++) { await pg.locator('.leaflet-control-zoom-out').first().click(); await z(250); }
    await z(2500);
    const info = await pg.evaluate(() => { const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]; const t = document.querySelector('img.leaflet-tile'); const cs = t && getComputedStyle(t);
      return { canvas: c ? `${c.width}x${c.height}` : '-', mpx: c ? +(c.width * c.height / 1e6).toFixed(1) : 0, filtro: cs?.filter, mezcla: cs?.mixBlendMode }; });
    console.log(n, JSON.stringify({ ...info, capas, cuadros_zoom_ida_vuelta: tiles - t0, errores: err.length }));
    await ctx.close();
  }
  await b.close();
})();
