// m38: orígenes múltiples + panel de simbología (prender/apagar categorías, colores en el mapa).
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const L = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.filter(r => r.dispositivo !== 'DEMO');
const U = process.argv[2], z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
const num = s => Number(String(s).replace(/\D/g, ''));
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }); const err = [];
  const m = crearMock(JSON.parse(JSON.stringify(L)));
  const pc = await b.newContext({ viewport: { width: 1440, height: 950 }, serviceWorkers: 'block' }); await pc.route(/srv1574556/, m.manejar); await pc.route(/tile|openstreetmap/, r => r.abort());
  const pg = await pc.newPage(); pg.on('pageerror', e => err.push(e.message)); await pg.goto(U + '#/despacho'); await z(7000);
  const todas = async () => { await pg.getByRole('tab', { name: /^Todas/ }).click(); await z(300); return num(await pg.getByRole('tab', { name: /^Todas/ }).innerText()); };
  const lista = async () => num(await pg.locator('aside[aria-label="Lista de reportes"]').locator('strong').first().innerText());
  const ori = pg.getByRole('group', { name: 'Proyecto' }), simb = pg.getByRole('region', { name: 'Simbología' });
  const reg = async () => num(await simb.locator('.iu38-res b').first().innerText());
  await todas();
  ver('Simbología visible con resumen (registros = lista)', await simb.count() === 1 && await reg() === await lista(), `${await reg()} / ${await lista()}`);
  // orígenes múltiples
  const chip = n => ori.getByRole('checkbox', typeof n === 'string' ? { name: n, exact: true } : { name: n });
  const app = num((await chip(/Sin proyecto/).innerText()).match(/\(([\d,]+)\)/)[1]); await todas();
  await chip('Ninguno').click(); await z(600); await chip(/Sin proyecto/).click(); await z(600); await chip(/Infraestructura vial/).click(); await z(800);
  const ceg = num((await chip(/Infraestructura vial/).innerText()).match(/\(([\d,]+)\)/)[1]);
  let n = await todas(); ver('Dos orígenes a la vez (App + CEGREP)', n === app + ceg && await chip(/Sin proyecto/).getAttribute('aria-checked') === 'true' && await chip(/Infraestructura vial/).getAttribute('aria-checked') === 'true', `${n} = ${app} + ${ceg}`);
  await chip(/Vialidades primarias/).click(); await z(6000); n = await todas();
  ver('Tres orígenes (App + CEGREP + 52 vialidades)', n === app + ceg + 14508, String(n));
  ver('Encabezado combina los nombres', /(Sin proyecto|Infraestructura vial|Vialidades primarias)( \+ (Sin proyecto|Infraestructura vial|Vialidades primarias)){2}/.test(await pg.locator('.iu37-tit').innerText()));
  // pestaña Origen
  await simb.getByRole('tab', { name: 'Proyecto', exact: true }).click(); await z(500);
  let filas = await simb.locator('.iu38-lista label').allInnerTexts(); console.log('   origen:', filas.map(f => f.replace(/\n/g, ' ')).join(' | '));
  ver('Pestaña Origen: 3 categorías con conteo', filas.length === 3 && filas.some(f => /Vialidades primarias\s+14,5\d\d/.test(f)));
  // Elemento: apagar una
  await simb.getByRole('tab', { name: 'Elemento' }).click(); await z(500);
  filas = await simb.locator('.iu38-lista label').allInnerTexts(); console.log('   elementos:', filas.slice(0, 6).map(f => f.replace(/\n/g, ' ')).join(' | '));
  const arb = simb.locator('.iu38-lista label', { hasText: /^Arbolado/ }); const nArb = num(await arb.locator('.iu38-n').innerText());
  const antes = await lista(); await arb.locator('input').uncheck(); await z(800);
  ver('Apagar «Arbolado» lo quita de la lista y el mapa', await lista() === antes - nArb && await reg() === antes - nArb, `${antes} - ${nArb} = ${await lista()}`);
  ver('La pestaña marca 1 categoría apagada', (await simb.getByRole('tab', { name: /Elemento/ }).innerText()).includes('1'));
  await simb.getByRole('button', { name: 'Apagar todo' }).click(); await z(800);
  ver('Apagar todo → 0 registros', await reg() === 0 && await lista() === 0);
  await simb.getByRole('button', { name: 'Encender todo' }).click(); await z(800);
  ver('Encender todo → regresan todos', await lista() === antes, String(await lista()));
  // Vialidad con buscador
  await simb.getByRole('tab', { name: 'Vialidad' }).click(); await z(500);
  await simb.getByLabel('Buscar en la simbología').fill('insurgentes'); await z(400);
  filas = await simb.locator('.iu38-lista label').allInnerTexts(); console.log('   vialidad «insurgentes»:', filas.map(f => f.replace(/\n/g, ' ')).join(' | '));
  ver('Buscador de vialidades', filas.length >= 1 && filas.every(f => /insurgentes/i.test(f)));
  await simb.getByRole('button', { name: 'Apagar todo' }).click(); await z(800);
  const sinIns = await lista(); ver('Apagar solo lo buscado (Insurgentes)', sinIns < antes && sinIns > 0, `${antes} → ${sinIns}`);
  await simb.getByLabel('Buscar en la simbología').fill(''); await z(300);
  await pg.screenshot({ path: __dirname + '/m38_vial.png' });
  await simb.getByRole('tab', { name: 'Elemento' }).click(); await z(500); await pg.screenshot({ path: __dirname + '/m38_elem.png' });
  await pg.getByRole('button', { name: /^Limpiar/ }).click(); await z(1200);
  ver('Limpiar enciende todo y regresa a Todos', (await simb.locator('.iu38-tabs i').count()) === 0 && await ori.getByRole('checkbox', { name: 'Todos' }).getAttribute('aria-checked') === 'true');
  // celular
  const cel = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); await cel.route(/srv1574556/, m.manejar); await cel.route(/tile|openstreetmap/, r => r.abort());
  const pm = await cel.newPage(); pm.on('pageerror', e => err.push(e.message)); await pm.goto(U + '#/despacho'); await z(6000);
  await pm.getByRole('button', { name: 'Mapa', exact: true }).click(); await z(800);
  const sm = pm.getByRole('region', { name: 'Simbología' });
  ver('Celular: simbología cerrada al inicio y se abre', await sm.locator('.iu38-res').count() === 0 && (await sm.getByRole('button', { name: /Simbología/ }).click(), await z(500), await sm.locator('.iu38-res').count()) === 1);
  await pm.screenshot({ path: __dirname + '/m38_cel.png' });
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
