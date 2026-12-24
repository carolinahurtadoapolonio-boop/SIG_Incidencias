// m33: WhatsApp con estructura de Geomática + foto; vista previa del PDF; aviso de atendida. Requiere lista.json.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const L = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.filter(r => r.dispositivo !== 'DEMO');
const U = process.argv[2], z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
const base = L.find(r => r.foto_panoramica && !r.predio && r.dispositivo === 'SOBSE-CAMPO' && r.atencion);
const p1 = { ...JSON.parse(JSON.stringify(base)), folio: 'IU-MHI-20261223-PRUE1', nivel_riesgo: 'inminente', inicio: new Date().toISOString(), fin: new Date().toISOString() }; p1.atencion = { estado: 'nuevo', canalizaciones: [], bitacora: [] }; delete p1.estatus;
const at = { ...JSON.parse(JSON.stringify(p1)), folio: 'IU-MHI-20261223-ATEN1' }; at.atencion = { estado: 'cerrado', cerrado_en: '2026-12-23T17:00:00.000Z', motivo_cierre: 'atendido_instancia', canalizaciones: [], bitacora: [], atendio: { area: 'Puentes y Gasas', nombre: 'Ing. Prueba', comentario: 'Se colocó señalamiento', fotos: ['api/evidencias/aten-1.jpg'], fecha: '2026-12-23T17:00:00.000Z' } }; at.estatus = 'cerrado';
const INIT = () => { window.__abiertas = []; window.open = (u) => { window.__abiertas.push(u); return null; }; window.__comp = []; navigator.canShare = () => true; navigator.share = async d => { window.__comp.push({ text: d.text, files: (d.files || []).map(f => [f.name, f.type, f.size]) }); }; };
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }); const err = [];
  const m = crearMock(JSON.parse(JSON.stringify([p1, at, ...L])));
  // 1) Computadora: Área de control, P1
  const pc = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] }); await pc.route(/srv1574556/, m.manejar); await pc.addInitScript(INIT);
  const pg = await pc.newPage(); pg.on('pageerror', e => err.push(e.message)); await pg.goto(U + '#/despacho/' + p1.folio); await z(6000);
  const btn = pg.getByRole('button', { name: /Alerta P1 por WhatsApp/ }); await pg.waitForFunction(() => document.querySelector('[data-foto]')?.dataset.foto === 'lista', null, { timeout: 8000 }).catch(() => {});
  ver('Botón P1 con la foto lista', await btn.getAttribute('data-foto') === 'lista', await btn.getAttribute('data-foto'));
  await btn.click(); await z(300); console.log('TOAST300:', ((await pg.locator('body').innerText()).match(/.{0,60}(copiada|WhatsApp abierto).{0,60}/) || ['nada'])[0]); await z(900);
  const ab = await pg.evaluate(() => window.__abiertas); const txt = decodeURIComponent((ab[0] || '').replace('https://web.whatsapp.com/send?text=', ''));
  console.log('---- mensaje ----\n' + txt + '\n-----------------');
  ver('Abre WhatsApp Web con los emojis intactos', ab.length === 1 && ab[0].startsWith('https://web.whatsapp.com/send?text=') && /%F0%9F%9B%B0/.test(ab[0]) && !/%EF%BF%BD/.test(ab[0]));
  ver('Mensaje conciso: prioridad, diagnóstico, lugar escrito, folio, fecha', /^🛰️ \*DIRECCIÓN DE GEOMÁTICA\*\n🔎 \*DIAGNÓSTICOS URBANOS\*\n\n🔴 \*P1 · Riesgo inmediato\*\n🚧 \*Diagnóstico:\* .+\n🧱 \*Elemento:\* .+\n(📝 .+\n)?📍 \*Lugar:\* [^h\n].+\n🫆 \*Folio:\* IU-MHI-20261223-PRUE1\n📆 \*Fecha:\* \d\d\/\d\d\/\d{4}.+\n\n🗺️ Ver Google Maps: https:\/\/www\.google\.com\/maps\?q=[-\d.]+,[-\d.]+\n📋 Ver PDF: http.+#\/pdf\/IU-MHI-20261223-PRUE1\n🛠️ Atender: http.+#\/atender\/IU-MHI-20261223-PRUE1$/u.test(txt));
  const clip = await pg.evaluate(async () => { const it = await navigator.clipboard.read(); return it.flatMap(i => i.types); }).catch(e => 'error ' + e.message);
  ver('La foto quedó copiada (computadora)', Array.isArray(clip) && clip.includes('image/png'), JSON.stringify(clip));
  { const bt = await pg.locator('body').innerText(); ver('Aviso de pegar la foto', /La foto quedó copiada/.test(bt), (bt.match(/.{0,80}WhatsApp.{0,80}/g) || []).join(' || ')); }
  ver('Bitácora de la alerta', m.st.puts.some(r => r.folio === p1.folio && r.atencion.bitacora.some(e => e.accion === 'Alerta P1 compartida por WhatsApp')));
  // 2) Celular: comparte con foto
  const cel = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); await cel.route(/srv1574556/, m.manejar); await cel.addInitScript(INIT);
  const pm = await cel.newPage(); pm.on('pageerror', e => err.push(e.message)); await pm.goto(U + '#/despacho/' + p1.folio); await z(6000);
  await pm.waitForFunction(() => document.querySelector('[data-foto]')?.dataset.foto === 'lista', null, { timeout: 8000 }).catch(() => {});
  await pm.getByRole('button', { name: /Alerta P1 por WhatsApp/ }).click(); await z(1000);
  const comp = await pm.evaluate(() => window.__comp);
  ver('Celular: comparte texto + foto', comp.length === 1 && comp[0].files.length === 1 && /DIRECCIÓN DE GEOMÁTICA/.test(comp[0].text), JSON.stringify(comp[0]?.files));
  // 3) Vista previa del PDF en celular
  await pm.goto(U + '#/pdf/' + p1.folio); await pm.reload(); await z(7000);
  const hojas = await pm.locator('.iu31-hojas .reporte-hoja').count(); const modal = await pm.getByText('El PDF está listo').count();
  const caja = await pm.locator('.iu31-hojas').boundingBox();
  ver('PDF: vista previa con hojas, sin descargar solo', hojas >= 1 && modal === 0, `${hojas} hojas`);
  ver('PDF: la hoja cabe en la pantalla del celular', caja && caja.x >= 0 && caja.x + caja.width <= 392, JSON.stringify(caja));
  await pm.screenshot({ path: __dirname + '/m31_pdf.png' });
  await pm.getByRole('button', { name: 'Descargar PDF' }).click(); await pm.getByText('El PDF está listo').waitFor({ timeout: 30000 }).catch(() => {});
  ver('«Descargar PDF» genera el archivo', await pm.getByText('El PDF está listo').count() === 1); await pm.screenshot({ path: __dirname + '/m31_pdf_listo.png' });
  // 4) Atendida
  await pm.goto(U + '#/atender/' + at.folio); await pm.reload(); await z(6000);
  await pm.waitForFunction(() => document.querySelector('[data-foto]')?.dataset.foto === 'lista', null, { timeout: 8000 }).catch(() => {});
  await pm.getByRole('button', { name: /Avisar por WhatsApp que quedó atendida/ }).click(); await z(1000);
  const c2 = await pm.evaluate(() => window.__comp.slice(-1)[0]); console.log('---- atendida ----\n' + c2?.text + '\n-----------------');
  ver('Atendida: estructura + foto de la atención', c2 && c2.files.length === 1 && /✅ \*INCIDENCIA ATENDIDA\*\n🚧 \*Diagnóstico:\*/.test(c2.text) && /👷 \*Atendió:\* Ing\. Prueba · Puentes y Gasas/.test(c2.text) && /💬 Se colocó señalamiento/.test(c2.text));
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
