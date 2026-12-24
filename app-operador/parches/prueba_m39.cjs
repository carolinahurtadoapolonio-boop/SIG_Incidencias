// m39: «Todos» = todo prendido (incl. 52 vialidades); Ninguno; «Encender todo» prende todas las pestañas.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const L = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.filter(r => r.dispositivo !== 'DEMO');
const U = process.argv[2], z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
const num = s => Number(String(s).replace(/\D/g, ''));
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }); const err = [];
  const m = crearMock(JSON.parse(JSON.stringify(L)));
  const pc = await b.newContext({ viewport: { width: 1440, height: 950 }, serviceWorkers: 'block' }); await pc.route(/srv1574556/, m.manejar); await pc.route(/tile|openstreetmap/, r => r.abort());
  const pg = await pc.newPage(); pg.on('pageerror', e => err.push(e.message)); await pg.goto(U + '#/despacho'); await z(9000);
  const todas = async () => { await pg.getByRole('tab', { name: /^Todas/ }).click(); await z(300); return num(await pg.getByRole('tab', { name: /^Todas/ }).innerText()); };
  const ori = pg.getByRole('group', { name: 'Proyecto' }), simb = pg.getByRole('region', { name: 'Simbología' });
  const chips = async () => (await ori.getByRole('checkbox').evaluateAll(a => a.map(x => [x.innerText, x.getAttribute('aria-checked')])));
  let c = await chips(); console.log('   ', c.map(([t, v]) => (v === 'true' ? '■ ' : '□ ') + t).join(' | '));
  const datos = c.filter(([t]) => !/^(Todos|Ninguno)$/.test(t));
  const suma = datos.reduce((a, [t]) => a + num((t.match(/\(([\d,]+)\)/) || [0, '0'])[1]), 0);
  ver('Al abrir: Todos y cada origen prendidos (incluye 52 vialidades)', c[0][1] === 'true' && datos.every(([, v]) => v === 'true') && datos.some(([t]) => /Vialidades primarias \(14,5\d\d\)/.test(t)));
  let n = await todas(); ver('Todos muestra la suma de todos los orígenes', n === suma, `${n} vs ${suma}`);
  ver('Sin aviso de «Cargando…» al abrir', !/Cargando Diagnóstico 52/.test(await pg.locator('body').innerText()));
  await ori.getByRole('checkbox', { name: /Vialidades primarias/ }).click(); await z(800); c = await chips();
  ver('Apagar 52 vialidades: se apaga solo ese', c.find(([t]) => /Vialidades primarias/.test(t))[1] === 'false' && c[0][1] === 'false' && datos.length - 1 === c.filter(([t, v]) => !/^(Todos|Ninguno)$/.test(t) && v === 'true').length);
  n = await todas(); ver('Resta las 14,508', n === suma - 14508, String(n));
  await ori.getByRole('checkbox', { name: /Vialidades primarias/ }).click(); await z(800); c = await chips();
  ver('Volver a prender → todo prendido otra vez (Todos ✓)', c[0][1] === 'true' && (await todas()) === suma);
  await ori.getByRole('checkbox', { name: 'Ninguno' }).click(); await z(800); c = await chips();
  ver('Ninguno apaga todo (0 registros)', datos.length && c.filter(([t, v]) => !/^(Todos|Ninguno)$/.test(t) && v === 'true').length === 0 && (await todas()) === 0);
  await ori.getByRole('checkbox', { name: /Infraestructura vial/ }).click(); await z(800);
  n = await todas(); ver('Desde Ninguno, prender solo CEGREP', n === 1258, String(n));
  await ori.getByRole('checkbox', { name: 'Todos' }).click(); await z(800); ver('Todos prende todo', (await todas()) === suma);
  // Encender todo en todas las pestañas
  await simb.getByRole('tab', { name: 'Elemento' }).click(); await z(400); await simb.locator('.iu38-lista label', { hasText: /^Arbolado/ }).locator('input').uncheck(); await z(500);
  await simb.getByRole('tab', { name: 'Prioridad' }).click(); await z(400); await simb.locator('.iu38-lista label', { hasText: /P3/ }).locator('input').uncheck(); await z(500);
  const menos = await todas(); await simb.getByRole('button', { name: 'Encender todo' }).click(); await z(800);
  ver('«Encender todo» prende todas las pestañas', (await simb.locator('.iu38-tabs i').count()) === 0 && num(await simb.locator('.iu38-res b').first().innerText()) === suma, `${menos} → ${num(await simb.locator('.iu38-res b').first().innerText())}`);
  await pg.screenshot({ path: __dirname + '/m39.png' });
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
