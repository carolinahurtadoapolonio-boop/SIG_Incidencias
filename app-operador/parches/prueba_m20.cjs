// m20: panel del reporte, alerta P1 por WhatsApp, Puentes y Gasas. Requiere lista.json e imp_puente.csv.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const L = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.filter(r => r.dispositivo !== 'DEMO');
const U = process.argv[2], z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' }); await ctx.addInitScript(() => { window.open = u => { window.__abierto = u; return null; }; });
  const m = crearMock(JSON.parse(JSON.stringify(L))); await ctx.route(/srv1574556/, m.manejar); const pg = await ctx.newPage(); const err = []; pg.on('pageerror', e => err.push(e.message));
  const p1 = L.find(r => r.nivel_riesgo === 'inminente' && r.atencion?.estado === 'nuevo' && r.foto_panoramica);
  await pg.goto(U + '#/despacho/' + p1.folio); await z(6000); const p = pg.locator('[role=dialog]');
  const caja = await p.boundingBox(); ver('Panel de alto completo', caja && caja.y === 0 && caja.height === 900, JSON.stringify(caja));
  const foto = await p.locator('.iu20-foto img').boundingBox(); ver('La foto se ve sin bajar', foto && foto.y < 600 && foto.height > 150, JSON.stringify(foto));
  const acc = await p.locator('.iu20-acciones').innerText(); ver('Acciones juntas: Atendida, Canalizar, WhatsApp', /Marcar como atendida/.test(acc) && /Canalizar a un área/.test(acc) && /WhatsApp/.test(acc), acc.replace(/\n/g, ' | '));
  await pg.screenshot({ path: __dirname + '/m20_1.png' });
  await p.getByRole('button', { name: /WhatsApp/ }).click(); await z(2500);
  const url = await pg.evaluate(() => window.__abierto || ''); const txt = decodeURIComponent(url.replace('https://wa.me/?text=', '')); console.log('   ' + txt.replace(/\n/g, '\n   '));
  ver('Mensaje: solo Maps y PDF', url.startsWith('https://wa.me/?text=') && txt === `Ubicación: https://www.google.com/maps?q=${p1.ubicacion.latitud},${p1.ubicacion.longitud}\nReporte PDF: ${U}#/pdf/${p1.folio}\nAtender: ${U}#/atender/${p1.folio}`, JSON.stringify(txt));
  const pp = await ctx.newPage(); await pp.goto(U + '#/pdf/' + p1.folio); await z(7000); const tpdf = await pp.locator('body').innerText(); await pp.screenshot({ path: __dirname + '/m23_pdf.png' });
  ver('La liga del PDF abre el reporte y genera el PDF', tpdf.includes(p1.folio) && (await pp.locator('#pdf-aviso').count()) === 1, tpdf.replace(/\n+/g, ' | ').slice(0, 200));
  const pn = await ctx.newPage(); await pn.goto(U + '#/pdf/NO-EXISTE'); await z(6000); ver('Folio inexistente: lo dice', (await pn.locator('body').innerText()).includes('No se encontró')); await pp.close(); await pn.close();
  const put = m.st.puts.filter(r => r.folio === p1.folio).at(-1); ver('Queda en la bitácora', put?.atencion?.bitacora?.at(-1)?.accion === 'Alerta P1 compartida por WhatsApp');
  ver('Muestra la última alerta', /Última alerta/.test(await p.innerText()));
  await p.getByRole('button', { name: /^Marcar como atendida$/ }).click(); await z(900); const yc = await p.locator('#cerrar').boundingBox(); ver('«Marcar como atendida» lleva al formulario', yc && yc.y < 900 && yc.y > 0, JSON.stringify(yc)); await pg.screenshot({ path: __dirname + '/m20_2.png' });
  await p.getByRole('button', { name: 'Canalizar a un área' }).click(); await z(300); const ops = await p.getByLabel('Área', { exact: true }).locator('option').allInnerTexts(); ver('Puentes y Gasas en la lista de áreas', ops.includes('Puentes y Gasas'));
  await p.getByRole('button', { name: 'Cancelar' }).first().click();
  const p3 = L.find(r => r.nivel_riesgo !== 'inminente' && r.atencion?.estado === 'nuevo'); await pg.getByLabel('Buscar').fill(p3.folio); await z(600); await pg.locator('aside[aria-label="Lista de reportes"] button[type=button]').first().click(); await z(1200);
  ver('Sin P1 no hay botón de WhatsApp', !(await p.getByRole('button', { name: /WhatsApp/ }).count())); await pg.getByLabel('Buscar').fill('');
  // reporte de puente
  await p.getByRole('button', { name: /^Volver/ }).click(); await z(500);
  ver('Mensaje sin renglones vacíos de más', !/\n\n\n|📏[^\n]*\n\n🕒/.test(txt));
  await pg.getByRole('button', { name: 'Importar', exact: true }).click(); const dlg = pg.locator('[aria-label="Importar incidencias"]');
  await dlg.locator('input[aria-label="Elegir archivo"]').setInputFiles(__dirname + '/imp_puente.csv'); await z(1500); await dlg.getByRole('button', { name: /^Subir 2/ }).click(); await z(5000);
  const pu = m.st.reportes.find(r => r.calle === 'Viaducto'), no = m.st.reportes.find(r => r.calle === 'Insurgentes');
  ver('Reporte de puente se canaliza solo a Puentes y Gasas', pu?.categoria === 'grupo_d' && pu.atencion.estado === 'canalizado' && pu.atencion.canalizaciones[0].instancia === 'Puentes y Gasas', `${pu?.categoria} ${pu?.atencion?.estado}`);
  ver('Los demás no se canalizan solos', no?.atencion?.estado === 'nuevo' && !no.atencion.canalizaciones.length);
  const js = fs.readFileSync(process.argv[3], 'utf8'); if (js.includes('id:`cegrep`')) ver('Capa CEGREP: «Canalizado a Puentes y Gasas»', js.includes('atiende:`Puentes y Gasas`')); // desde m21 ya no es capa
  const cel = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); await cel.route(/srv1574556/, m.manejar); const pc = await cel.newPage(); pc.on('pageerror', e => err.push(e.message));
  await pc.goto(U + '#/despacho/' + p1.folio); await z(5000); await pc.screenshot({ path: __dirname + '/m20_cel.png' }); ver('Celular: sin desborde', await pc.evaluate(() => { const d = document.querySelector('[role=dialog]'); return d && d.scrollWidth <= d.clientWidth; }));
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
