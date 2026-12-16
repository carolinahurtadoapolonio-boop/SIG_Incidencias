// m10: Área de control — filtro Datos, editar, fotos, eliminar. Servidor simulado; requiere lista.json, t.jpg y playwright-core.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const TODO = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes; const LISTA = TODO.filter(r => r.dispositivo !== 'DEMO');
const GAEL = JSON.parse(fs.readFileSync(process.env.HOME + '/Desktop/SIG_Incidencias/historico-gael/gael_historico.json')).map(({ _foto_local, ...r }) => ({ ...r, foto_panoramica: _foto_local ? 'api/evidencias/x.jpg' : undefined }));
const U = process.argv[2] || 'http://127.0.0.1:8010/', S = __dirname + '/m10_'; const z = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
const foto = r => !!(r.foto_panoramica || r.foto_detalle || (r.fotos_adicionales || []).some(f => f && f.foto));
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  const m = crearMock(JSON.parse(JSON.stringify([...GAEL, ...TODO]))); await ctx.route(/srv1574556/, m.manejar);
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', e => err.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.goto(U + '#/despacho'); await z(6000);
  const cuenta = async et => Number((await pg.getByRole('tab', { name: new RegExp('^' + et) }).innerText()).replace(/\D/g, ''));
  const todos = [...GAEL, ...LISTA];
  await pg.getByRole('tab', { name: /^Todas/ }).click();
  await pg.getByLabel('Datos').selectOption('sinfoto'); await z(800);
  ver('Datos: sin foto', await cuenta('Todas') === todos.filter(r => !foto(r)).length, `${await cuenta('Todas')} vs ${todos.filter(r => !foto(r)).length}`);
  await pg.getByLabel('Datos').selectOption('sindx'); await z(800);
  ver('Datos: sin diagnóstico', await cuenta('Todas') === todos.filter(r => !r.dano && !r.tipo_otro).length, `${await cuenta('Todas')} vs ${todos.filter(r => !r.dano && !r.tipo_otro).length}`);
  await pg.getByLabel('Datos').selectOption('revisar'); await z(800);
  ver('Datos: por revisar', await cuenta('Todas') === todos.filter(r => /por revisar/i.test(r.descripcion || '')).length, String(await cuenta('Todas')));
  await pg.screenshot({ path: S + '1_filtro.png' });
  // editar un reporte sin atender de la app
  await pg.getByRole('button', { name: /^Limpiar/ }).click(); await pg.getByLabel('Origen').selectOption('app'); await pg.getByRole('tab', { name: /^Sin atender/ }).click(); await z(800);
  await pg.locator('aside[aria-label="Lista de reportes"] button[type=button]').first().click(); await z(1500);
  const panel = pg.locator('[role=dialog]'); const folio = ((await panel.innerText()).match(/IU-[A-Z]+-\d{8}-[A-Z0-9]+/) || [])[0];
  ver('Sección "Completar o corregir" en el reporte', await panel.getByText('Completar o corregir').count() === 1);
  await panel.getByRole('button', { name: 'Editar información' }).click(); await z(400);
  const dx = panel.locator('label:has-text("Diagnóstico") select'); const ops = await dx.locator('option').evaluateAll(o => o.map(x => [x.value, x.textContent]));
  const otro = ops.find(([v, l]) => v && !/existente|no aplica/i.test(l) && v !== m.st.reportes.find(r => r.folio === folio).dano);
  await dx.selectOption(otro[0]); await panel.locator('label:has-text("Descripción") textarea').fill('Corregido en el Área de control (prueba)');
  await pg.screenshot({ path: S + '2_editar.png' });
  await panel.getByRole('button', { name: 'Guardar cambios' }).click(); await z(2500);
  let put = m.st.puts.filter(r => r.folio === folio).at(-1);
  ver('Editar guarda diagnóstico y descripción', put?.dano === otro[0] && put.descripcion === 'Corregido en el Área de control (prueba)' && put.atencion.bitacora.at(-1).accion === 'Editó la información', `${folio} · ${put?.atencion?.bitacora.at(-1).detalle}`);
  // pasar a inventario
  await panel.getByRole('button', { name: 'Editar información' }).click(); await z(400);
  const inv = (await dx.locator('option').evaluateAll(o => o.map(x => [x.value, x.textContent]))).find(([v, l]) => /existente/i.test(l));
  if (inv) { await dx.selectOption(inv[0]); await panel.getByRole('button', { name: 'Guardar cambios' }).click(); await z(2500);
    put = m.st.puts.filter(r => r.folio === folio).at(-1); ver('Diagnóstico «Existente» pasa a inventario', put?.atencion?.estado === 'cerrado' && put.atencion.motivo_cierre === 'inventario'); }
  else console.log('  (el elemento no tiene diagnóstico Existente; se omite)');
  // subir foto
  const f0 = m.st.fotos; await pg.locator('[role=dialog]').getByRole('button', { name: 'Fotos y videos' }).click(); await z(400);
  await pg.locator('[role=dialog] input[type=file]').setInputFiles(__dirname + '/t.jpg'); await z(3500);
  put = m.st.puts.filter(r => r.folio === folio).at(-1);
  ver('Subir foto: llega al servidor y se agrega al reporte', m.st.fotos === f0 + 1 && (put.fotos_adicionales || []).some(f => /prueba-/.test(f.foto)) && /Agregó 1 archivo/.test(put.atencion.bitacora.at(-1).accion));
  await pg.screenshot({ path: S + '3_fotos.png' });
  // eliminar
  await pg.locator('[role=dialog]').getByRole('button', { name: 'Eliminar reporte' }).click(); await z(2500);
  put = m.st.puts.filter(r => r.folio === folio).at(-1);
  ver('Eliminar: queda oculto (DEMO) con su dispositivo original', put?.dispositivo === 'DEMO' && put.eliminado?.dispositivo_original === 'SOBSE-CAMPO' && !(await pg.locator('[role=dialog]').count()));
  await pg.getByRole('tab', { name: /^Todas/ }).click(); await pg.getByLabel('Buscar').fill(folio); await z(800);
  ver('Eliminado ya no aparece en la lista', await cuenta('Todas') === 0);
  // histórico GAEL sin diagnóstico: completar
  await pg.getByRole('button', { name: /^Limpiar/ }).click(); await pg.getByLabel('Datos').selectOption('sindx'); await pg.getByLabel('Origen').selectOption('his'); await z(1000);
  await pg.locator('aside[aria-label="Lista de reportes"] button[type=button]').first().click(); await z(1500);
  const hf = ((await pg.locator('[role=dialog]').innerText()).match(/HIS-[A-Z]+-\d{8}-[A-C]\d{4}/) || [])[0];
  await pg.locator('[role=dialog]').getByRole('button', { name: 'Editar información' }).click(); await z(400);
  const dx2 = pg.locator('[role=dialog] label:has-text("Diagnóstico") select'); const o2 = (await dx2.locator('option').evaluateAll(o => o.map(x => [x.value, x.textContent]))).find(([v, l]) => v && !/existente|no aplica/i.test(l));
  await dx2.selectOption(o2[0]); await pg.locator('[role=dialog]').getByRole('button', { name: 'Guardar cambios' }).click(); await z(2500);
  put = m.st.puts.filter(r => r.folio === hf).at(-1);
  ver('Histórico GAEL: completar diagnóstico lo deja cerrado como histórico', put?.dano === o2[0] && put.atencion.estado === 'cerrado' && put.atencion.motivo_cierre === 'historico', `${hf} ${put?.atencion?.motivo_cierre}`);
  ver('Sin errores JS', !err.length, JSON.stringify(err));
  console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
