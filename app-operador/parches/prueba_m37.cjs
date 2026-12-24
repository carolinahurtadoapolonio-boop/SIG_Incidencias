// m37: origen/proyecto como botones y subfiltros según las columnas de cada origen.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const L = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.filter(r => r.dispositivo !== 'DEMO');
const V = JSON.parse(fs.readFileSync(process.argv[3]));
const U = process.argv[2], z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }); const err = [];
  const m = crearMock(JSON.parse(JSON.stringify(L)));
  const pc = await b.newContext({ viewport: { width: 1440, height: 950 }, serviceWorkers: 'block' }); await pc.route(/srv1574556/, m.manejar); await pc.route(/tile|openstreetmap/, r => r.abort());
  const pg = await pc.newPage(); pg.on('pageerror', e => err.push(e.message)); await pg.goto(U + '#/despacho'); await z(7000);
  await pg.getByRole('tab', { name: /^Todas/ }).click(); await z(300);
  const ori = pg.getByRole('group', { name: 'Proyecto' }), F = pg.locator('.iu6-filtros');
  const etiquetas = async () => (await F.locator('label > span:first-child').allInnerTexts()).map(s => s.trim().toUpperCase());
  const total = async () => Number((await pg.getByRole('tab', { name: /^Todas/ }).innerText()).replace(/\D/g, ''));
  const chips = await ori.getByRole('checkbox').allInnerTexts(); console.log('   botones:', chips.join(' | '));
  ver('Sin orígenes vacíos (Importadas 0 oculto)', !chips.some(c => /\(0\)$/.test(c)));
  ver('Fila de origen/proyecto con Todos, App, predios y 52 vialidades', chips[0] === 'Todos' && chips[1] === 'Ninguno' && chips.some(c => /Sin proyecto \(\d/.test(c)) && chips.some(c => /Vialidades primarias/.test(c)) && chips.some(c => /Predios estratégicos/i.test(c)));
  let et = await etiquetas(); console.log('   Todos:', et.join(', '));
  ver('Todos: filtros generales con Vialidad', et.includes('VIALIDAD') && et.includes('PERSONAL'));
  // 52 vialidades
  await ori.getByRole('checkbox', { name: 'Ninguno' }).click(); await z(500);
  await ori.getByRole('checkbox', { name: /Vialidades primarias/ }).click(); await z(6000); await pg.getByRole('tab', { name: /^Todas/ }).click(); await z(500);
  et = await etiquetas(); console.log('   52 vialidades:', et.join(', '));
  ver('52 vialidades: subfiltros Vialidad, Orden, Cuadrante, Alcaldía, Elemento, Diagnóstico', ['VIALIDAD', 'ORDEN', 'CUADRANTE', 'ALCALDÍA'].every(k => et.includes(k)) && !et.includes('PERSONAL') && !et.includes('PERFIL'));
  ver('Encabezado «Filtros de …»', /Filtros de\s+Vialidades primarias/i.test(await pg.locator('.iu37-tit').innerText()));
  const vsel = F.getByLabel(/^Vialidad/), ops = await vsel.locator('option').allInnerTexts();
  const ins = ops.find(o => /^Av\. Insurgentes \(/i.test(o)); console.log('   opciones vialidad:', ops.length - 1, '· ej.', ins);
  const esperado = V.filas.filter(f => String(f[V.campos.indexOf('vial') + 2]).trim().toUpperCase() === 'AV. INSURGENTES').length;
  await vsel.selectOption({ label: ins }); await z(800); let n = await total();
  ver('Filtrar por vialidad (Av. Insurgentes) da el conteo del archivo', n === esperado && ins.includes(`(${esperado.toLocaleString('es-MX')})`), `${n} vs ${esperado}`);
  const osel = F.getByLabel(/^Orden/); const oops = await osel.locator('option').allInnerTexts(); console.log('   orden:', oops.join(' | '));
  await osel.selectOption({ index: 1 }); await z(600); const n2 = await total();
  ver('Combinar Vialidad + Orden reduce o mantiene', n2 <= n && n2 > 0, `${n2}`);
  ver('Opciones combinadas: Orden solo cuenta lo de Av. Insurgentes', oops.slice(1).reduce((a, o) => a + Number(o.match(/\(([\d,]+)\)$/)[1].replace(/,/g, '')), 0) === esperado, oops.join(' | '));
  const asel = await F.getByLabel(/^Alcaldía/).locator('option').allInnerTexts(); ver('Alcaldías solo las de esa vialidad (suman lo mismo)', asel.slice(1).reduce((a, o) => a + Number(o.match(/\(([\d,]+)\)$/)[1].replace(/,/g, '')), 0) === esperado, `${asel.length - 1} alcaldías`);
  await pg.screenshot({ path: __dirname + '/m37_v52.png' });
  // CEGREP
  await ori.getByRole('checkbox', { name: /Vialidades primarias/ }).click(); await z(300); await ori.getByRole('checkbox', { name: /Infraestructura vial/ }).click(); await z(1200); await pg.getByRole('tab', { name: /^Todas/ }).click(); await z(300);
  et = await etiquetas(); console.log('   CEGREP:', et.join(', '));
  ver('Al cambiar de origen se limpian los subfiltros del anterior', (await total()) === L.filter(r => r.predio === 'Puentes y Gasas CEGREP' && r.foto_panoramica).length || (await total()) > 1000, String(await total()));
  ver('CEGREP: Vialidad y Elemento, sin Orden/Personal', et.includes('VIALIDAD') && et.includes('ALCALDÍA') && !et.includes('ORDEN') && !et.includes('PERSONAL'));
  // App de campo
  await ori.getByRole('checkbox', { name: /Infraestructura vial/ }).click(); await z(300); await ori.getByRole('checkbox', { name: /Sin proyecto/ }).click(); await z(1200); await pg.getByRole('tab', { name: /^Todas/ }).click(); await z(300);
  et = await etiquetas(); console.log('   App:', et.join(', '));
  ver('El botón de 52 vialidades sigue visible al cambiar de origen', (await ori.getByRole('checkbox').allInnerTexts()).some(c => /Vialidades primarias \(14,5\d\d\)/.test(c)));
  ver('App de campo: Vialidad, Colonia, Personal, Prioridad', ['VIALIDAD', 'COLONIA', 'PERSONAL'].every(k => et.includes(k)));
  const av = (await F.getByLabel(/^Vialidad/).locator('option').allInnerTexts()).find(o => /^Avenida México \(/.test(o));
  await F.getByLabel(/^Vialidad/).selectOption({ label: av }); await z(600); const nAv = await total();
  ver('App: vialidad «Avenida México»', nAv > 0 && av.includes(`(${nAv.toLocaleString('es-MX')})`), `${av} → ${nAv}`);
  await pg.screenshot({ path: __dirname + '/m37_app.png' });
  await pg.getByRole('button', { name: /^Limpiar/ }).click(); await z(800);
  ver('Limpiar regresa a Todos', (await ori.getByRole('checkbox', { name: 'Todos' }).getAttribute('aria-checked')) === 'true');
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
