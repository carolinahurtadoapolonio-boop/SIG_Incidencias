// m12: importar Excel/CSV, filtro Datos y Origen Merced. Servidor simulado; requiere lista.json e imp_*.csv/xlsx.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const TODO = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes; const LISTA = TODO.filter(r => r.dispositivo !== 'DEMO');
const GAEL = JSON.parse(fs.readFileSync(process.env.HOME + '/Desktop/SIG_Incidencias/historico-gael/gael_historico.json')).map(({ _foto_local, ...r }) => ({ ...r, foto_panoramica: _foto_local ? 'api/evidencias/x.jpg' : undefined }));
const U = process.argv[2] || 'http://127.0.0.1:8012/'; const z = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
  const m = crearMock(JSON.parse(JSON.stringify([...GAEL, ...TODO]))); await ctx.route(/srv1574556/, m.manejar);
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', e => err.push(e.message));
  await pg.goto(U + '#/despacho'); await z(6000);
  const cuenta = async et => Number((await pg.getByRole('tab', { name: new RegExp('^' + et) }).innerText()).replace(/\D/g, ''));
  await pg.getByRole('tab', { name: /^Todas/ }).click();
  const datos = await pg.getByLabel('Datos').locator('option').allInnerTexts();
  ver('Datos: Sin foto / Sin información / Sin foto ni información', JSON.stringify(datos) === JSON.stringify(['Todos', 'Sin foto', 'Sin información', 'Sin foto ni información']), datos.join(' | '));
  await pg.getByLabel('Datos').selectOption('sininfo'); await z(700); const si = await cuenta('Todas');
  ver('Sin información = falta elemento, diagnóstico o vialidad', si === [...GAEL, ...LISTA].filter(r => !r.tipo || !(r.dano || r.tipo_otro) || !(r.calle || '').trim()).length, String(si));
  await pg.getByLabel('Datos').selectOption('');
  const ori = await pg.getByLabel('Origen').locator('option').allInnerTexts(); ver('Origen con Merced 2000 A/B/C', ori.includes('Merced 2000 A') && !ori.some(o => /GAEL/.test(o)), ori.join(' | '));
  for (const [v, n] of [['hisA', 877], ['hisB', 609], ['hisC', 691], ['his', 2177]]) { await pg.getByLabel('Origen').selectOption(v); await z(600); ver(`Origen ${v}`, await cuenta('Todas') === n, String(await cuenta('Todas'))); }
  await pg.getByLabel('Origen').selectOption('');
  // importar
  await pg.getByRole('button', { name: 'Importar', exact: true }).click(); await z(500);
  const dl = pg.waitForEvent('download'); await pg.getByRole('button', { name: 'plantilla' }).click(); const d1 = await dl;
  const plant = fs.readFileSync(await d1.path(), 'utf8'); ver('Descarga la plantilla', d1.suggestedFilename() === 'plantilla_incidencias.csv' && plant.includes('LATITUD,LONGITUD,ELEMENTO'));
  const dl2 = pg.waitForEvent('download'); await pg.getByRole('button', { name: /catálogo de elementos/ }).click(); const d2 = await dl2;
  ver('Descarga el catálogo', fs.readFileSync(await d2.path(), 'utf8').split('\n').length > 100);
  const dlg = pg.locator('[aria-label="Importar incidencias"]');
  await dlg.locator('input[type=file]').setInputFiles(__dirname + '/imp_prueba.csv'); await z(1500);
  const txt = await dlg.innerText();
  ver('CSV: 4 listas y 4 con errores', /4 listas para subir/.test(txt) && /4 con errores/.test(txt), (txt.match(/\d+ listas? para subir[^\n]*/) || [''])[0]);
  ver('Errores claros', ['fuera de la Ciudad de México', 'no está en el catálogo', 'prioridad «Urgentísimo» no válida', 'fecha «31/02/2026» no válida'].every(e => txt.includes(e)) && txt.includes('folio OF-1 repetido'), '');
  await pg.screenshot({ path: __dirname + '/m12_1_importar.png' });
  const p0 = m.st.puts.length;
  await dlg.getByRole('button', { name: /^Subir 4 incidencias$/ }).click(); await z(6000);
  const nuevos = m.st.reportes.filter(r => r.dispositivo === 'SOBSE-IMPORTACION');
  ver('Se envían al servidor', nuevos.length === 4, `${nuevos.length} (envíos ${m.st.puts.length - p0})`);
  const r1 = nuevos.find(r => r.folio_origen === 'OF-1');
  ver('Fila 1 completa', r1 && r1.tipo === 'grupo_a__carpeta_asfaltica' && r1.dano === 'grupo_a__carpeta_asfaltica__bache' && r1.nivel_riesgo === 'alto' && r1.colonia === '09015' && /^IU-CUH-20261215-/.test(r1.folio) && r1.largo_m === 1 && r1.material_elemento === 'Mezcla asfáltica' && r1.funcionario === 'Ana López' && r1.origen === 'oficio' && r1.atencion.estado === 'nuevo', r1 && `${r1.folio} ${r1.colonia} ${r1.inicio}`);
  const r3 = nuevos.find(r => r.folio_origen === 'OF-3'); ver('«Existente» entra como inventario', r3?.atencion?.motivo_cierre === 'inventario');
  ver('Sin diagnóstico entra con aviso', nuevos.some(r => !r.folio_origen && !r.dano));
  ver('Pasa a Origen Importadas y se ven', (await pg.getByLabel('Origen').inputValue()) === 'imp' && await cuenta('Todas') === 4);
  await pg.screenshot({ path: __dirname + '/m12_2_importadas.png' });
  // reimportar el mismo archivo
  await pg.getByRole('button', { name: 'Importar', exact: true }).click(); await z(400);
  await dlg.locator('input[type=file]').setInputFiles(__dirname + '/imp_prueba.csv'); await z(1500);
  ver('Reimportar: detecta los ya importados', (await dlg.innerText()).includes('ya se importó (folio OF-1)'));
  await dlg.locator('input[type=file]').setInputFiles(__dirname + '/imp_win.csv'); await z(1200);
  const tw = await dlg.innerText(); ver('CSV con ";" y acentos de Windows', /1 lista para subir/.test(tw) && tw.includes('Banqueta'), (tw.match(/\d+ listas?[^\n]*/) || [''])[0]);
  await dlg.locator('input[type=file]').setInputFiles(__dirname + '/imp_prueba.xlsx'); await z(1500);
  const tx = await dlg.innerText(); ver('Excel .xlsx (fecha como número de Excel)', /2 listas para subir/.test(tx) && tx.includes('15/12/26, 12:00 p.m.'), (tx.match(/\d+ listas?[^\n]*/) || [''])[0]);
  await pg.screenshot({ path: __dirname + '/m12_3_xlsx.png' });
  await dlg.getByRole('button', { name: 'Cancelar' }).click();
  ver('Sin errores JS', !err.length, JSON.stringify(err));
  console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
