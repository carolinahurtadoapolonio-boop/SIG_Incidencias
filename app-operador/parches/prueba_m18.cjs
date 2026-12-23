// m18: predio único + Brigada, Elemento/Diagnóstico, datos faltantes combinables, sin foto oculto. Requiere lista.json.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const LISTA0 = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes;
const GAEL = JSON.parse(fs.readFileSync(__dirname + '/gael.json')); // registros HIS- de GET /reportes
const U = process.argv[2] || 'http://127.0.0.1:8018/', z = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
(async () => {
  const TODO = JSON.parse(JSON.stringify([...GAEL, ...LISTA0])); const V = TODO.filter(r => r.dispositivo !== 'DEMO');
  const app = V.filter(r => !r.folio.startsWith('HIS-'));
  const quitar = r => { delete r.foto_panoramica; delete r.foto_detalle; delete r.fotos_adicionales; };
  V.slice(0, 5).forEach(quitar); app.slice(0, 7).forEach(quitar);                 // 12 sin foto
  app[0].calle = ''; app[10].calle = ''; app[11].calle = '';                       // 1 sin ambas
  app[20].predio = 'Plaza Prueba'; app[20].brigada = 'D';                          // otro predio
  const foto = r => !!(r.foto_panoramica || r.foto_detalle || (r.fotos_adicionales || []).some(f => f && f.foto));
  const info = r => !r.tipo || !(r.dano || r.tipo_otro) || !(r.calle || '').trim(); const n = f => V.filter(f).length;
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  const m = crearMock(TODO); await ctx.route(/srv1574556/, m.manejar);
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', e => err.push(e.message));
  await pg.goto(U + '#/despacho'); await z(6000); await pg.getByRole('tab', { name: /^Todas/ }).click();
  const c = async () => { await z(700); return Number((await pg.getByRole('tab', { name: /^Todas/ }).innerText()).replace(/\D/g, '')); };
  const es = async (t, e) => { const v = await c(); ver(t, v === e, `${v} (esperado ${e})`); };
  const num = s => Number(s.match(/\(([\d,]+)\)$/)[1].replace(/,/g, '')); const op = l => pg.getByLabel(new RegExp('^' + l)).locator('option').allInnerTexts();
  const limpiar = () => pg.getByRole('button', { name: /^Limpiar/ }).click();
  const bf = pg.getByRole('button', { name: /^Sin foto/ }), bi = pg.getByRole('button', { name: /^Sin información/ });
  await es('Sin foto no se cuentan', n(foto)); ver('El botón dice cuántos hay sin foto', num(await bf.innerText()) === n(r => !foto(r)), await bf.innerText());
  await pg.screenshot({ path: __dirname + '/m18_1.png' });
  await bf.click(); await es('Sin foto', n(r => !foto(r)));
  await bi.click(); await es('Sin foto + Sin información = falta una u otra', n(r => !foto(r) || info(r)));
  await bf.click(); await es('Sin información (con foto)', n(r => foto(r) && info(r))); await limpiar();
  const ori = await op('Origen'); ver('Origen: Merced 2000 una vez y el otro predio', ori.filter(o => /Merced/.test(o)).length === 1 && ori.some(o => /^Plaza Prueba/.test(o)), ori.join(' | '));
  const his = r => r.folio.startsWith('HIS-');
  await pg.getByLabel('Origen').selectOption('p:merced 2000'); await es('Merced 2000', n(r => his(r) && foto(r)));
  const br = await op('Brigada'); ver('Brigadas A, B, C', br.length === 4, br.join(' | '));
  await pg.getByLabel('Brigada').selectOption('a'); await es('Merced 2000 · A', n(r => his(r) && r.brigada === 'A' && foto(r)));
  ver('Personal ya no lista Merced 2000 A/B/C', !(await op('Personal')).some(o => /Merced/.test(o)));
  await limpiar();
  await pg.getByLabel('Origen').selectOption('app'); await es('App de campo', n(r => !his(r) && !r.predio && r.dispositivo !== 'SOBSE-IMPORTACION' && foto(r))); await limpiar();
  for (const l of ['Elemento', 'Diagnóstico']) { const o = await op(l); if (l === "Elemento") console.log("  ", o.join(" | ")); const i = o.findIndex(x => /^(Carpeta|Superficie|Bache)/.test(x)); await pg.getByLabel(new RegExp('^' + l)).selectOption({ index: i }); await es(`${l}: ${o[i]}`, num(o[i])); if (l === 'Elemento') { const d = await op('Diagnóstico'); const s = d.slice(1).reduce((a, x) => a + num(x), 0); ver('Diagnóstico se limita al elemento', d.length > 1 && s <= num(o[i]), d.join(' | ').slice(0, 160)); await pg.screenshot({ path: __dirname + '/m18_2.png' }); await limpiar(); } }
  const dxr = n(r => foto(r) && /__bache$/.test(r.dano || '')); await es('Bache coincide con los datos', dxr); await limpiar();
  await pg.getByLabel('Grupo').selectOption('grupo_b'); await z(400); const eb = await op('Elemento');
  ver('Elemento se limita al grupo', eb.slice(1).reduce((a, x) => a + num(x), 0) === n(r => r.categoria === 'grupo_b' && foto(r)), eb.join(' | ').slice(0, 160)); await limpiar();
  await bf.click(); await z(500); await pg.locator('aside[aria-label="Lista de reportes"] button[type=button]').first().click(); await z(1200); ver('Un reporte sin foto se puede abrir para completarlo', (await pg.locator('[role=dialog]').innerText()).includes('Completar o corregir'));
  ver('Nada se borra ni se modifica', m.st.puts.length === 0, `${m.st.puts.length} envíos`);
  for (const [w, h] of [[1280, 720], [1024, 768], [390, 844]]) { const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message)); await p.setViewportSize({ width: w, height: h }); await p.goto(U + '#/despacho'); await z(5000); if (w < 1000) { await p.getByRole('button', { name: /^Filtros/ }).click(); await z(400); } ver(`Sin desborde a ${w}px`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.screenshot({ path: `${__dirname}/m18_${w}.png` }); await p.close(); }
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
