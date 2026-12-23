// m24: liga «Atender» (#/atender/<folio>). Requiere lista.json, t.jpg y t2.jpg.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const L = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.filter(r => r.dispositivo !== 'DEMO');
const U = process.argv[2], z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const m = crearMock(JSON.parse(JSON.stringify(L))); const p1 = L.find(r => r.nivel_riesgo === 'inminente' && r.atencion?.estado === 'nuevo' && r.foto_panoramica); const err = [];
  const cel = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); let caido = false;
  await cel.route(/srv1574556/, r => { m.st.caido = caido && /reportes\//.test(r.request().url()) && r.request().method() === 'PUT'; return m.manejar(r); });
  const pg = await cel.newPage(); pg.on('pageerror', e => err.push(e.message)); await pg.goto(U + '#/atender/' + p1.folio); await z(6000);
  const t0 = await pg.locator('body').innerText(); ver('Muestra la incidencia', t0.includes(p1.folio) && t0.includes('Registrar la atención') && t0.includes('Ver en Google Maps'));
  const env = pg.getByRole('button', { name: 'Enviar atención' }); ver('No deja enviar sin datos', await env.isDisabled());
  ver('Área prellenada con la que atiende', (await pg.getByLabel('Área que atendió').inputValue()).length > 0, await pg.getByLabel('Área que atendió').inputValue());
  await pg.getByLabel('Su nombre').fill('Ana Ruiz'); await pg.getByLabel('Comentario de la atención').fill('Se rellenó el bache con mezcla en frío.');
  await pg.locator('input[aria-label="Elegir fotos"]').setInputFiles([__dirname + '/t.jpg', __dirname + '/t2.jpg']); await z(500);
  ver('Muestra las 2 fotos y deja quitarlas', await pg.locator('.iu24-fotos img').count() === 2 && await pg.getByRole('button', { name: 'Quitar foto 2' }).count() === 1);
  await pg.screenshot({ path: __dirname + '/m24_1.png', fullPage: true });
  caido = true; await env.click(); await pg.getByRole('alert').waitFor({ timeout: 40000 }); ver('Sin señal: avisa y no se pierde lo capturado', /No se pudo enviar/.test(await pg.getByRole('alert').innerText()) && await pg.locator('.iu24-fotos img').count() === 2);
  caido = false; m.st.caido = false; await env.click(); await pg.getByText('Listo: la incidencia quedó atendida.').waitFor({ timeout: 30000 }); await pg.screenshot({ path: __dirname + '/m24_2.png', fullPage: true });
  const r = m.st.reportes.find(x => x.folio === p1.folio), a = r.atencion;
  ver('Queda atendida por el área', a.estado === 'cerrado' && a.motivo_cierre === 'atendido_instancia' && a.atendio?.nombre === 'Ana Ruiz' && /mezcla en frío/.test(a.nota_cierre), `${a.estado} ${a.motivo_cierre} ${a.nota_cierre}`);
  ver('Fotos de la atención en el reporte', /evidencias/.test(r.foto_despues) && r.fotos_adicionales.some(f => f.pie_foto === 'Atención') && r.foto_panoramica === p1.foto_panoramica);
  ver('Bitácora', a.bitacora.at(-1).accion.startsWith('Atendida por') && a.bitacora.at(-1).detalle.includes('mezcla'));
  ver('Botón para avisar por WhatsApp', await pg.getByRole('button', { name: /Avisar por WhatsApp/ }).count() === 1);
  const p2 = await cel.newPage(); await p2.goto(U + '#/atender/' + p1.folio); await z(5000); const t2 = await p2.locator('body').innerText();
  ver('Volver a abrir la liga: «ya fue atendida», sin formulario', t2.includes('Esta incidencia ya fue atendida') && !t2.includes('Enviar atención') && t2.includes('Ana Ruiz'));
  const esc = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' }); await esc.route(/srv1574556/, m.manejar); const pe = await esc.newPage(); pe.on('pageerror', e => err.push(e.message));
  await pe.goto(U + '#/despacho/' + p1.folio); await z(6000); const tp = await pe.locator('[role=dialog]').innerText();
  ver('Área de control: atendida, con nota y fotos', /Atendida por otra área/.test(tp) && /mezcla en frío/.test(tp) && await pe.locator('.iu20-mini img').count() >= 2, tp.match(/Cierre[^]*?Bitácora/)?.[0]?.replace(/\n/g, ' | ').slice(0, 200)); await pe.screenshot({ path: __dirname + '/m24_3.png' });
  // dos personas con la liga abierta a la vez
  const p0 = L.find(r => r.folio !== p1.folio && r.atencion?.estado === 'nuevo' && r.foto_panoramica);
  const pa = await cel.newPage(); await pa.goto(U + '#/atender/' + p0.folio); await z(5000);
  await pa.getByLabel('Su nombre').fill('Persona B'); await pa.getByLabel('Comentario de la atención').fill('Mi atención'); await pa.locator('input[aria-label="Elegir fotos"]').setInputFiles([__dirname + '/t.jpg']);
  const srv = m.st.reportes.find(x => x.folio === p0.folio); srv.atencion = { ...srv.atencion, estado: 'cerrado', motivo_cierre: 'atendido_instancia', cerrado_en: new Date().toISOString(), nota_cierre: 'DGOIV · Persona A: primero', atendio: { nombre: 'Persona A', area: 'DGOIV', comentario: 'primero', fotos: [] } };
  await pa.getByRole('button', { name: 'Enviar atención' }).click(); await pa.getByRole('alert').waitFor({ timeout: 30000 }); const ta = await pa.locator('body').innerText();
  ver('Si otra persona ya la atendió, no la sobrescribe', /Otra persona ya registró/.test(ta) && /Persona A/.test(ta) && m.st.reportes.find(x => x.folio === p0.folio).atencion.atendio.nombre === 'Persona A' && !m.st.puts.some(x => x.folio === p0.folio && x.atencion?.atendio?.nombre === 'Persona B'));
  const p3 = await cel.newPage(); await p3.goto(U + '#/atender/NO-EXISTE'); await z(5000); ver('Folio que no existe', (await p3.locator('body').innerText()).includes('No se encontró'));
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
