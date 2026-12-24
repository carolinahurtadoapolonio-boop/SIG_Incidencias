// m28: «Diagnóstico 52 vialidades» como Origen, conectado a los filtros. Requiere lista.json.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const L = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.filter(r => r.dispositivo !== 'DEMO');
const U = process.argv[2], z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }); const m = crearMock(JSON.parse(JSON.stringify(L))); const err = [];
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true }); await ctx.route(/srv1574556/, m.manejar); const pg = await ctx.newPage(); pg.on('pageerror', e => err.push(e.message));
  await pg.goto(U + '#/despacho'); await z(6000); const F = pg.locator('.iu6-filtros'); const todas = async () => { await z(800); return Number((await pg.getByRole('tab', { name: /^Todas/ }).innerText()).replace(/\D/g, '')); };
  ver('Ya no hay sección «Capas»', !(await pg.locator('.iu16-capas').count())); const base = await todas();
  ver('Origen ofrece «Diagnóstico 52 vialidades»', (await F.getByLabel(/^Origen/).locator('option').allInnerTexts()).includes('Diagnóstico 52 vialidades'));
  const t0 = Date.now(); await F.getByLabel(/^Origen/).selectOption('capa:v52'); await pg.getByRole('tab', { name: /^Todas/ }).click(); await pg.waitForFunction(() => /14,508/.test(document.querySelector('[role=tablist]')?.innerText || ''), null, { timeout: 30000 });
  ver('Carga los 14,508 puntos', await todas() === 14508, `${(Date.now() - t0) / 1000} s`); await pg.screenshot({ path: __dirname + '/m28_1.png' });
  await F.getByLabel(/^Elemento/).selectOption({ index: (await F.getByLabel(/^Elemento/).locator('option').allInnerTexts()).findIndex(o => o.startsWith('Superficie de rodadura')) }); ver('Elemento: Superficie de rodadura (Carpeta asfáltica)', await todas() === 2958);
  await F.getByLabel(/^Diagnóstico/).selectOption({ index: (await F.getByLabel(/^Diagnóstico/).locator('option').allInnerTexts()).findIndex(o => o.startsWith('Bache')) }); ver('Diagnóstico: Bache', await todas() === 730);
  await pg.getByRole('button', { name: /^Limpiar/ }).click(); await z(500); await F.getByLabel(/^Origen/).selectOption('capa:v52'); await pg.getByRole('tab', { name: /^Todas/ }).click();
  await F.getByLabel(/^Prioridad/).selectOption('inminente'); ver('Prioridad P1 del catálogo (bache + tapa dañada + banqueta daño estructural)', await todas() === 730 + 318 + 547, String(await todas()));
  await F.getByLabel(/^Prioridad/).selectOption(''); await F.getByLabel(/^Alcaldía/).selectOption('Coyoacán'); ver('Alcaldía: Coyoacán', await todas() === 2099); await F.getByLabel(/^Alcaldía/).selectOption('');
  await pg.getByLabel('Buscar').fill('V52-1'); await z(800); await pg.locator('aside[aria-label="Lista de reportes"] button[type=button]').first().click(); await z(1500); const tp = await pg.locator('[role=dialog]').innerText();
  ver('Panel de solo consulta: sin «Completar o corregir» ni botones de atención', !/Completar o corregir/.test(tp) && !/Canalizar a un área/.test(tp) && /Diagnóstico 52 vialidades/.test(tp), tp.slice(0, 140).replace(/\n/g, ' | ')); await pg.screenshot({ path: __dirname + '/m28_2.png' });
  await pg.locator('[role=dialog]').getByRole('button', { name: /^Volver/ }).click(); await pg.getByLabel('Buscar').fill(''); await F.getByLabel(/^Origen/).selectOption(''); ver('Sin elegir el origen no se mezclan', await todas() === base, `${await todas()} vs ${base}`);
  ver('No se envió nada al servidor', m.st.puts.length === 0 && !m.st.log.some(l => /lote/.test(l)));
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
