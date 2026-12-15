// Compara m3 y m4 con servidor falso. Requiere lista.json (GET /reportes) y playwright-core.
const { chromium } = require('playwright-core'); const fs = require('fs');
const { crearMock } = require('./mock_api.cjs');
const LISTA = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes;
const z = ms => new Promise(r => setTimeout(r, ms)); let mal = 0, bien = 0;
const check = (v, c, t) => { if (v === 'm4') { c ? bien++ : mal++; } console.log(`  ${v} ${c ? '✅' : '❌'} ${t}`); };
(async () => {
  let b; try { b = await chromium.launch(); } catch { b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }); }
  for (const [v, url] of [['m3', process.argv[2]], ['m4', process.argv[3]]]) {
    console.log('\n' + v);
    const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const { st, manejar } = crearMock(JSON.parse(JSON.stringify(LISTA))); let gets = 0, vers = 0;
    await ctx.route(/srv1574556/, r => { const q = r.request(); if (/\/reportes$/.test(q.url()) && q.method() === 'GET') { if (st.caido !== true) gets++; } if (/version$/.test(q.url())) vers++; return manejar(r); });
    await ctx.route(/nominatim|openstreetmap|fonts\.g/, r => r.abort());
    await ctx.addInitScript(() => { localStorage.setItem('sobse_iu_ultimo_responsable', JSON.stringify({ funcionario: 'Prueba', cargo: '', area: 'smiu' }));
      navigator.geolocation.getCurrentPosition = ok => setTimeout(() => ok({ coords: { latitude: 19.40, longitude: -99.10, accuracy: 60 } }), 4000); });
    const pg = await ctx.newPage(); const err = []; pg.on('pageerror', e => err.push(e.message));
    const cdp = await ctx.newCDPSession(pg); await cdp.send('Performance.enable');
    const met = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
    await pg.goto(url + '#/campo'); await z(6000);
    const m0 = await met(); console.log('   elementos en pantalla (DOM):', await pg.evaluate(() => document.querySelectorAll('*').length), '· memoria JS MB:', (m0.JSHeapUsedSize / 1048576).toFixed(0));
    // Mapa: tocar un punto abre su ficha
    await pg.evaluate(() => 0);
    const abre = async () => { const bx = await pg.locator('.leaflet-container:visible').first().boundingBox();
      for (let y = .3; y < .75; y += .03) for (let x = .2; x < .8; x += .06) { await pg.touchscreen.tap(bx.x + bx.width * x, bx.y + bx.height * y); await z(60); if (await pg.locator('[aria-label="Reporte seleccionado"]').count()) return true; } return false; };
    check(v, await abre(), 'Tocar un punto del mapa abre su ficha');
    await pg.screenshot({ path: `${__dirname}/${v}_mapa.png` });
    await pg.reload(); await z(5000);
    // Formulario
    await pg.getByText('Levantar incidencia').first().click(); await z(1500);
    const coord = async () => { const t = await pg.textContent('body'); const m = t.match(/Ubicación fijada(\d+\.\d+), (-\d+\.\d+)/); return m ? [+m[1], +m[2]] : null; };
    // 1) GPS tardío
    await pg.getByText('Usar la ubicación de este celular').click(); await z(500);
    await pg.getByRole('tab', { name: 'En el mapa' }).click(); await z(900);
    await pg.getByRole('button', { name: 'Fijar aquí' }).click(); await z(500);
    const a = await coord(); await z(5000); const d = await coord();
    check(v, a && d && a.join() === d.join(), `GPS tardío: fijado ${a} → después ${d}`);
    // 2) Fijar mientras el mapa se desliza
    if (!await pg.getByRole('button', { name: 'Fijar aquí' }).count()) { await pg.getByRole('tab', { name: 'En el mapa' }).click(); await z(400); if (!await pg.getByRole('button', { name: 'Fijar aquí' }).count()) await pg.getByRole('button', { name: /^(Cambiar|Volver a fijar)$/ }).click(); }
    await z(800);
    const r = await pg.evaluate(async () => {
      const L0 = window.L, P0 = L0.Map.prototype; const btn = [...document.querySelectorAll('button')].find(x => /Fijar aquí/.test(x.textContent));
      const el = document.querySelector('.selector-punto .leaflet-container'); let mapa; const inv = P0.getSize; P0.getSize = function () { if (this._container === el) mapa = this; return inv.call(this); };
      window.dispatchEvent(new Event('resize')); el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 200, clientY: 300 })); await new Promise(r => setTimeout(r, 500));
      if (!mapa) return { sin: 1 };
      P0.getSize = inv; mapa.panBy([0, 160], { duration: 2, animate: true }); await new Promise(r => setTimeout(r, 700));
      const c = mapa.getCenter(), zc = mapa.options.touchZoom; btn.click(); return { c: [c.lat, c.lng], zc };
    });
    await z(700); const f = await coord(); const dist = r.c && f ? Math.hypot((r.c[0] - f[0]) * 111195, (r.c[1] - f[1]) * 104900) : NaN;
    check(v, dist < 5, `Fijar con el mapa en movimiento: error de ${dist.toFixed(0)} m`); check(v, r.zc === 'center', `Zoom con los dedos conserva el centro: ${r.zc}`);
    // 3) Carga del teléfono al escribir (CPU 6x más lento)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 }); const p0 = await met();
    await pg.locator('input[placeholder="Ej. Viaducto Tlalpan"]').pressSequentially('Calzada Legaria 12345', { delay: 60 }); await z(500);
    const p1 = await met(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    console.log(`   procesador al escribir 21 letras: ${((p1.TaskDuration - p0.TaskDuration) * 1000 / 21).toFixed(0)} ms por letra`);
    // 4) Reabrir 4 veces
    const g0 = gets; for (let i = 0; i < 4; i++) { await pg.goto('about:blank'); await pg.goto(url + '#/campo'); await z(3500); }
    check(v, gets - g0 === 0, `Reabrir la app 4 veces: ${gets - g0} descargas de la lista`);
    const v0 = vers; await z(40000); console.log(`   consultas de versión en 40 s: ${vers - v0}`);
    // 5) Un reporte enviado sigue visible al reabrir y no se reenvía
    const n = { ...LISTA.find(r => r.dispositivo !== 'DEMO'), folio: 'IU-PRUEBA-X', inicio: new Date().toISOString(), fin: new Date().toISOString() };
    await pg.evaluate(n => { const k = 'sobse_iu_incidencias', l = JSON.parse(localStorage.getItem(k) || '[]'); localStorage.setItem(k, JSON.stringify([n, ...l])); localStorage.setItem('sobse_iu_pendientes', '["IU-PRUEBA-X"]'); }, n);
    await pg.goto('about:blank'); await pg.goto(url + '#/campo'); await z(6000); const p = st.puts.length;
    await pg.goto('about:blank'); await pg.goto(url + '#/campo'); await z(6000);
    const ve = await pg.evaluate(() => document.body.textContent.includes('IU-PRUEBA-X'));
    check(v, p === 1 && st.puts.length === 1 && ve, `Reporte enviado: ${st.puts.length} envío(s), visible al reabrir: ${ve}`);
    // 6) Dibujo encima de puntos
    await pg.locator('.iu-herr-abrir:visible').first().click(); await pg.locator('[data-herr=linea]').click(); const bx = await pg.locator('.leaflet-container:visible').first().boundingBox();
    for (const [x, y] of [[.35, .45], [.5, .5], [.6, .55]]) { await pg.touchscreen.tap(bx.x + bx.width * x, bx.y + bx.height * y); await z(350); }
    check(v, /m$/.test(await pg.textContent('.iu-herr-barra .val')) && !await pg.locator('[aria-label="Reporte seleccionado"]').count(), 'Dibujar sobre los puntos no abre reportes');
    console.log('   errores JS:', JSON.stringify(err)); await ctx.close();
  }
  console.log(`\nm4: ${bien} correctas, ${mal} fallidas`); await b.close();
})().catch(e => { console.error('FALLO', e.message.slice(0, 900)); process.exit(1); });
