// m26: P1 rojo / P2 naranja; la app de campo solo ve ayer y hoy. Requiere lista.json.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const L = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.filter(r => r.dispositivo !== 'DEMO');
const U = process.argv[2], z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }); const m = crearMock(JSON.parse(JSON.stringify(L))); const err = [];
  const ay = new Date(); ay.setHours(0, 0, 0, 0); ay.setDate(ay.getDate() - 1);
  const foto = r => !!(r.foto_panoramica || r.foto_detalle || (r.fotos_adicionales || []).some(f => f && f.foto));
  const esperado = L.filter(r => foto(r) && !r.predio && new Date(r.fin || r.inicio) >= ay).length;
  const cel = await b.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); await cel.route(/srv1574556/, m.manejar);
  const pc = await cel.newPage(); pc.on('pageerror', e => err.push(e.message)); await pc.goto(U + '#/campo'); await z(6000); await pc.screenshot({ path: __dirname + '/m26_campo_mapa.png' });
  const visibles = await pc.evaluate(() => document.querySelectorAll('.leaflet-marker-icon, .leaflet-interactive').length);
  await pc.getByRole('tab', { name: /Lista/ }).click().catch(() => pc.getByText('Lista').first().click()); await z(1500); await pc.screenshot({ path: __dirname + '/m26_campo_lista.png' });
  const txt = await pc.locator('body').innerText(); const n = Number((txt.match(/(\d[\d,]*)\s+(incidencias|reportes)/i) || [])[1]?.replace(/,/g, '') ?? -1);
  console.log(`   en el servidor ${L.length}; de ayer y hoy con foto ${esperado}; puntos en el mapa ${visibles}; la lista dice: ${(txt.match(/.{0,30}(incidencias|reportes).{0,20}/i) || [''])[0]}`);
  const rec = Number((txt.match(/Reportes recientes \((\d+)\)/) || [])[1] ?? -1); ver('Campo: solo los de ayer y hoy', rec === esperado, `${rec} (esperado ${esperado})`);
  const esc = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' }); await esc.route(/srv1574556/, m.manejar); const pe = await esc.newPage(); pe.on('pageerror', e => err.push(e.message));
  await pe.goto(U + '#/despacho'); await z(6000); await pe.locator('.iu6-filtros').getByLabel(/^Prioridad/).selectOption('inminente'); await z(800);
  const p1 = await pe.locator('aside [style*="color"]').first().evaluate(e => getComputedStyle(e).color).catch(() => ''); await pe.screenshot({ path: __dirname + '/m26_p1.png' });
  await pe.locator('aside[aria-label="Lista de reportes"] button[type=button]').first().click(); await z(1200); const c1 = await pe.locator('[role=dialog] header span[style*="border-color"]').first().evaluate(e => getComputedStyle(e).color);
  ver('P1 en rojo', c1 === 'rgb(220, 38, 38)', c1); await pe.getByRole('button', { name: /^Volver/ }).click();
  await pe.locator('.iu6-filtros').getByLabel(/^Prioridad/).selectOption('alto'); await z(800); await pe.locator('aside[aria-label="Lista de reportes"] button[type=button]').first().click(); await z(1200);
  const c2 = await pe.locator('[role=dialog] header span[style*="border-color"]').first().evaluate(e => getComputedStyle(e).color); ver('P2 en naranja', c2 === 'rgb(234, 88, 12)', c2); await pe.screenshot({ path: __dirname + '/m26_p2.png' });
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
