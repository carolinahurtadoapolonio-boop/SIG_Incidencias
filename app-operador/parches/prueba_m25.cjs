// m25: prioridad según el catálogo de Diagnósticos Urbanos. Requiere lista.json, gael.json, foto_prueba.jpg, imp_prio.csv.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const L = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.filter(r => r.dispositivo !== 'DEMO'), G = JSON.parse(fs.readFileSync(__dirname + '/gael.json'));
const U = process.argv[2], z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const m = crearMock(JSON.parse(JSON.stringify([...G, ...L]))); const err = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); await ctx.route(/srv1574556/, m.manejar); await ctx.route(/nominatim|openstreetmap|fonts\.g/, r => r.abort());
  await ctx.addInitScript(() => localStorage.setItem('sobse_iu_ultimo_responsable', JSON.stringify({ funcionario: 'Prueba Prioridad', cargo: '', area: 'smiu' })));
  const pg = await ctx.newPage(); pg.on('pageerror', e => err.push(e.message)); await pg.goto(U + '#/campo'); await z(5000);
  await pg.getByText('Levantar incidencia').first().click(); await z(1200);
  await pg.getByRole('tab', { name: 'Coordenadas' }).click(); await pg.fill('input[placeholder="19.43260, -99.13320"]', '19.4517, -99.1905'); await pg.getByRole('button', { name: 'Fijar', exact: true }).click(); await z(1500);
  await pg.fill('input[placeholder="Ej. Polotitlán"]', 'Popotla'); await pg.fill('input[placeholder="Ej. Viaducto Tlalpan"]', 'Calzada Legaria'); await pg.getByRole('button', { name: 'Continuar' }).last().click(); await z(1200);
  await pg.getByRole('radiogroup', { name: 'Grupo' }).getByRole('radio').first().click(); await z(400);
  await pg.getByRole('radiogroup', { name: 'Elemento' }).getByRole('radio', { name: 'Superficie de rodadura' }).click(); await z(400);
  const dx = pg.getByRole('group', { name: 'Diagnóstico' }), pr = pg.getByRole('radiogroup', { name: 'Prioridad' }); const marcada = async () => (await pr.getByRole('radio', { checked: true }).innerText()).split('\n')[0];
  await dx.getByRole('checkbox', { name: 'Bache' }).click(); await z(300); await pr.getByRole('radio').nth(2).click(); await z(300);
  ver('Campo: la cuadrilla elige la prioridad (Bache → P3 a mano)', await marcada() === 'P3' && !/Según el catálogo/.test(await pg.textContent('body')), await marcada());
  await pg.screenshot({ path: __dirname + '/m27_campo.png', fullPage: true });
  for (const g of ['Clasificación', 'Material', 'Forma', 'Estructura', 'Función']) { const r = pg.getByRole('radiogroup', { name: g }); (await r.count()) && await r.getByRole('radio').first().click(); await z(150); }
  console.log('   falta:', (await pg.textContent('body')).match(/Falta:[^]*?(Atrás|$)/)?.[0]?.slice(0,200)); await pg.screenshot({ path: __dirname + '/m25_falta.png', fullPage: true });
  await pg.getByRole('button', { name: 'Continuar' }).last().click(); await z(1000); await pg.locator('input[type=file][accept^="image"]').first().setInputFiles(__dirname + '/foto_prueba.jpg'); await z(3500);
  await pg.getByRole('button', { name: 'Continuar' }).last().click(); await z(1200); await pg.getByRole('button', { name: /Enviar/ }).last().click(); await z(4000);
  const put = m.st.puts.find(r => r.funcionario === 'Prueba Prioridad'); ver('Bache de campo llega con la prioridad que eligió la cuadrilla (P3)', put?.dano?.endsWith('__bache') && put.nivel_riesgo === 'bajo', `${put?.dano} ${put?.nivel_riesgo}`);
  // importar con prioridad escrita distinta
  const esc = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' }); await esc.route(/srv1574556/, m.manejar); const pe = await esc.newPage(); pe.on('pageerror', e => err.push(e.message));
  await pe.goto(U + '#/despacho'); await z(6000); await pe.getByRole('button', { name: 'Importar', exact: true }).click(); const dlg = pe.locator('[aria-label="Importar incidencias"]');
  await dlg.locator('input[aria-label="Elegir archivo"]').setInputFiles(__dirname + '/imp_prio.csv'); await z(1500); await dlg.getByRole('button', { name: /^Subir 2/ }).click(); await z(4000);
  const b1 = m.st.reportes.find(r => r.calle === 'Calle Prueba Uno'), b2 = m.st.reportes.find(r => r.calle === 'Calle Prueba Dos');
  ver('Importado: Banqueta daño estructural → P1 aunque el Excel diga P3', b1?.nivel_riesgo === 'inminente', b1?.nivel_riesgo); ver('Importado sin regla en la tabla conserva lo escrito (Luminaria daño estructural P2)', b2?.nivel_riesgo === 'alto', b2?.nivel_riesgo);
  // editar el diagnóstico propone la prioridad
  await pe.getByLabel('Buscar').fill(b2.folio); await z(700); await pe.getByRole('tab', { name: /^Todas/ }).click(); await z(400); await pe.locator('aside[aria-label="Lista de reportes"] button[type=button]').first().click(); await z(1200);
  await pe.getByRole('button', { name: 'Editar información' }).click(); await z(400); await pe.locator('[role=dialog] select').nth(2).selectOption('grupo_c__luminaria__ausente'); await z(300);
  ver('Al editar el diagnóstico propone la del catálogo (Ausente → P2)', await pe.locator('[role=dialog] select').nth(3).inputValue() === 'alto');
  await pe.locator('[role=dialog] select').nth(2).selectOption('grupo_c__luminaria__dano_funcional'); await z(300); ver('Daño funcional → P2', await pe.locator('[role=dialog] select').nth(3).inputValue() === 'alto');
  await pe.reload(); await z(6000); await pe.getByLabel('Buscar').fill(''); await z(400);
  const op = await pe.locator('.iu6-filtros').getByLabel(/^Prioridad/).locator('option').allInnerTexts(); ver('Filtro: «Sin prioridad (inventario)»', op.includes('Sin prioridad (inventario)'), op.join(' | '));
  await pe.locator('.iu6-filtros').getByLabel(/^Origen/).selectOption('p:merced 2000'); await pe.getByRole('tab', { name: /^Todas/ }).click(); await pe.locator('.iu6-filtros').getByLabel(/^Prioridad/).selectOption('bajo'); await z(800); ver('El histórico ya cuenta en P1-P3', Number((await pe.getByRole('tab', { name: /^Todas/ }).innerText()).replace(/\D/g, '')) > 0);
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
