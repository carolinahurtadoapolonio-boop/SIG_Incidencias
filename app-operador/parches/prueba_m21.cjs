// m21: CEGREP como reportes del grupo D. Requiere lista.json y cegrep_reportes.json (cegrep_a_app.py).
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const L = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.filter(r => r.dispositivo !== 'DEMO'), C = JSON.parse(fs.readFileSync(__dirname + '/cegrep_reportes.json'));
const U = process.argv[2], z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  const m = crearMock(JSON.parse(JSON.stringify([...C, ...L]))); await ctx.route(/srv1574556/, m.manejar); const pg = await ctx.newPage(); const err = []; pg.on('pageerror', e => err.push(e.message));
  await pg.goto(U + '#/despacho'); await z(7000); await pg.getByRole('tab', { name: /^Todas/ }).click(); const n = async () => { await z(700); return Number((await pg.getByRole('tab', { name: /^Todas/ }).innerText()).replace(/\D/g, '')); };
  const ori = await pg.getByLabel(/^Origen/).locator('option').allInnerTexts(); ver('Origen: Puentes y Gasas CEGREP (1,258 con foto)', ori.includes('Puentes y Gasas CEGREP (1,258)'), ori.join(' | '));
  await pg.getByLabel(/^Origen/).selectOption('p:puentes y gasas cegrep'); ver('Se ven 1,258', await n() === 1258);
  ver('Están en En proceso (canalizadas)', Number((await pg.getByRole('tab', { name: /^En proceso/ }).innerText()).replace(/\D/g, '')) === 1257);
  await pg.getByRole('button', { name: /^Sin foto/ }).click(); ver('Las 323 sin foto aparecen en «Sin foto»', await n() === 323); await pg.getByRole('button', { name: /^Sin foto/ }).click();
  await pg.getByRole('button', { name: /^Limpiar/ }).click(); await pg.getByLabel(/^Grupo/).selectOption('grupo_d'); ver('Grupo D · Puentes y pasos a desnivel', await n() === 1258 + L.filter(r => r.categoria === 'grupo_d' && r.foto_panoramica).length);
  const el = await pg.getByLabel(/^Elemento/).locator('option').allInnerTexts(); ver('Elementos del grupo D', el.some(x => /^Junta de expansión/.test(x)) && el.some(x => /^Superficie de rodadura/.test(x)), el.join(' | '));
  if (await pg.locator('.iu16-capas').count()) { const capas = await pg.locator('.iu16-capas').innerText(); ver('La capa CEGREP ya no está en Capas', !/CEGREP/.test(capas), capas.replace(/\n/g, ' ')); } else ver('Sin sección de capas (desde m28): CEGREP no aparece como capa', true);
  await pg.getByRole('tab', { name: /^En proceso/ }).click(); await z(500); await pg.locator('aside[aria-label="Lista de reportes"] button[type=button]').first().click(); await z(2000);
  const tp = await pg.locator('[role=dialog]').innerText(); ver('Panel: canalizada a Puentes y Gasas, con foto', /Canalizada a: Puentes y Gasas/.test(tp) && await pg.locator('.iu20-foto img').count() === 1, tp.slice(0, 160).replace(/\n/g, ' | '));
  await pg.screenshot({ path: __dirname + '/m21_1.png' });
  const cel = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); await cel.route(/srv1574556/, m.manejar); const pc = await cel.newPage(); pc.on('pageerror', e => err.push(e.message));
  await pc.goto(U + '#/campo'); await z(6000); await pc.getByRole('button', { name: /lista/i }).first().click().catch(() => {}); await z(1500);
  const txt = await pc.locator('body').innerText(); ver('Campo no muestra los de CEGREP', !/PG\d{4}|CEGREP/.test(txt));
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
