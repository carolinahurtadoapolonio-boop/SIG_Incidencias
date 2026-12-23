// m8: ubicación en campo. GPS simulado con precisión controlable. Requiere lista.json y playwright-core.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const LISTA = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes;
const U = process.argv[2] || 'http://127.0.0.1:8008/'; const z = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const { manejar } = crearMock(LISTA); await ctx.route(/srv1574556/, manejar); await ctx.route(/nominatim|fonts\.g/, r => r.abort());
  await ctx.addInitScript(() => { try { localStorage.setItem('sobse_iu_ultimo_responsable', JSON.stringify({ funcionario: 'Prueba', cargo: '', area: 'smiu' })); } catch {}
    navigator.geolocation.getCurrentPosition = ok => setTimeout(() => ok({ coords: { latitude: window.__lat ?? 19.4, longitude: -99.1, accuracy: window.__acc ?? 25 } }), window.__delay ?? 300); });
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', e => err.push(e.message));
  const body = () => pg.textContent('body'); const tab = n => pg.getByRole('tab', { name: n });
  const nuevo = async () => { await pg.goto('about:blank'); await pg.goto(U + '#/campo'); await z(5000); await pg.getByText('Levantar incidencia').first().click(); await z(1500); };
  const centro = async () => { const m = (await body()).match(/Mueva el mapa hasta dejar el pin sobre el lugar\.(\d+\.\d+), (-\d+\.\d+)/); return m && [+m[1], +m[2]]; };
  const leerRastro = () => pg.evaluate(() => { const el = [...document.querySelectorAll('p')].find(p => p.textContent.startsWith('Ubicación fijada')); let f = el && el[Object.keys(el).find(k => k.startsWith('__reactFiber'))];
    while (f && !f.memoizedProps?.formData) f = f.return; return f?.memoizedProps.formData.ubicacion.rastro; });
  await nuevo();
  ver('Primer reporte abre en "Mi ubicación"', await tab('Mi ubicación').getAttribute('aria-selected') === 'true');
  await pg.evaluate(() => { window.__acc = 25; }); await pg.getByText('Usar la ubicación de este celular').click(); await z(1200);
  let t = await body();
  ver('GPS ±25 m: aviso y abre el mapa', t.includes('poca precisión (±25 m)') && await tab('En el mapa').getAttribute('aria-selected') === 'true' && await pg.getByRole('button', { name: 'Fijar aquí' }).count() === 1);
  await pg.screenshot({ path: __dirname + '/m8_1_aviso.png' });
  const c0 = await centro(); ver('El mapa abre en el punto del GPS', c0 && Math.abs(c0[0] - 19.4) < 1e-4, String(c0));
  await pg.evaluate(() => { window.__acc = 25; });
  await pg.getByRole('tab', { name: 'Mi ubicación' }).click(); await z(600); t = await body();
  ver('Tarjeta: "Ubicación aproximada" + Ajustar en el mapa', t.includes('Ubicación aproximada') && await pg.getByRole('button', { name: 'Ajustar en el mapa' }).count() === 1);
  await pg.screenshot({ path: __dirname + '/m8_2_aproximada.png' });
  await pg.getByRole('button', { name: 'Ajustar en el mapa' }).click(); await z(800);
  await pg.getByRole('button', { name: 'Fijar aquí' }).click(); await z(800); t = await body();
  ver('Fijar en el mapa: "Ubicación fijada · Marcada en el mapa"', t.includes('Ubicación fijada') && t.includes('Marcada en el mapa') && !t.includes('poca precisión'));
  const r1 = await leerRastro(); ver('Rastro: GPS ±25 y luego mapa', JSON.stringify(r1?.map(r => r.m + ' ±' + r.p)) === '["gps ±25","mapa ±0"]' && r1.every(r => r.t && r.lat && r.v === 'm8'), JSON.stringify(r1?.map(r => r.m + ' ±' + r.p)));
  ver('Guarda el modo "mapa"', await pg.evaluate(() => localStorage.getItem('iu_ult_metodo')) === 'mapa');
  // siguiente reporte
  await pg.evaluate(() => { window.__lat = 19.4005; window.__acc = 18; window.__delay = 1500; });
  await nuevo(); await pg.evaluate(() => { window.__lat = 19.4005; window.__acc = 18; window.__delay = 1500; });
  ver('Siguiente reporte abre directo en "En el mapa"', await tab('En el mapa').getAttribute('aria-selected') === 'true' && await pg.getByRole('button', { name: 'Fijar aquí' }).count() === 1);
  const c1 = await centro(); ver('Abre en el último punto fijado (no en toda la ciudad)', c1 && Math.abs(c1[0] - 19.4) < 1e-3, String(c1));
  // la prueba del centrado automático usa el GPS de la página nueva
  await pg.evaluate(() => { window.__lat = 19.4005; window.__acc = 18; window.__delay = 300; });
  await pg.getByRole('tab', { name: 'Mi ubicación' }).click(); await z(300); await pg.getByRole('tab', { name: 'En el mapa' }).click(); await z(1500);
  const c2 = await centro(); ver('Se centra solo en la persona', c2 && Math.abs(c2[0] - 19.4005) < 2e-5, String(c2));
  await pg.screenshot({ path: __dirname + '/m8_3_siguiente.png' });
  // si la persona mueve el mapa antes de que llegue el GPS, no se lo quita
  await pg.evaluate(() => { window.__lat = 19.41; window.__delay = 2000; });
  await pg.getByRole('tab', { name: 'Mi ubicación' }).click(); await z(300); await pg.getByRole('tab', { name: 'En el mapa' }).click(); await z(300);
  const bx = await pg.locator('.selector-punto').boundingBox(); await pg.mouse.move(bx.x + 200, bx.y + 120); await pg.mouse.down(); await pg.mouse.move(bx.x + 150, bx.y + 80, { steps: 5 }); await pg.mouse.up();
  await z(600); const c3 = await centro(); await z(2500); const c4 = await centro();
  ver('Si ya movió el mapa, el GPS no lo recentra', c3 && c4 && c3.join() === c4.join() && Math.abs(c4[0] - 19.41) > 1e-3, `${c3} → ${c4}`);
  await pg.getByRole('button', { name: 'Centrar el mapa en mi ubicación' }).click(); await z(2800);
  const c5 = await centro(); ver('Botón "centrar en mi ubicación"', c5 && Math.abs(c5[0] - 19.41) < 2e-5, String(c5));
  // GPS preciso se acepta directo
  await pg.evaluate(() => { window.__lat = 19.402; window.__acc = 8; window.__delay = 300; });
  await pg.getByRole('tab', { name: 'Mi ubicación' }).click(); await z(400);
  if (await pg.getByText('Usar la ubicación de este celular').count()) await pg.getByText('Usar la ubicación de este celular').click(); else await pg.getByRole('button', { name: /Volver a fijar|Ajustar en el mapa/ }).click();
  await z(1200); t = await body();
  ver('GPS ±8 m se acepta sin aviso', t.includes('Ubicación fijada') && t.includes('±8 m') && !t.includes('poca precisión'));
  ver('Sin errores JS', !err.length, JSON.stringify(err));
  console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
