// m36: área por perfil (PDF/folio), emojis seguros en WhatsApp, P2 amarillo, filtro y reenvío de canalizaciones vencidas.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const L = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.filter(r => r.dispositivo !== 'DEMO');
const U = process.argv[2], z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
const base = L.find(r => r.foto_panoramica && !r.predio && r.dispositivo === 'SOBSE-CAMPO' && r.atencion);
const hoy = new Date().toISOString(), hace = d => new Date(Date.now() - d * 864e5).toISOString();
const mk = (folio, extra, at) => { const r = JSON.parse(JSON.stringify(base)); delete r.perfil; delete r.estatus; Object.assign(r, { folio, inicio: hoy, fin: hoy, area: 'smiu', ...extra }); r.atencion = { canalizaciones: [], bitacora: [], ...at }; return r; };
const p1 = mk('IU-MHI-20261223-PRUE1', { nivel_riesgo: 'inminente' }, { estado: 'nuevo' });
const pe = mk('IU-MHI-20261223-PRUEIU', { perfil: 'iu' }, { estado: 'nuevo' });
const ve = mk('IU-MHI-20261223-PRUEV', {}, { estado: 'canalizado', canalizaciones: [{ instancia: 'DGOIV', estado: 'enviada', enviada_en: hace(6) }] });
const pn = mk('IU-MHI-20261223-PRUEP', {}, { estado: 'canalizado', canalizaciones: [{ instancia: 'DGSUS', estado: 'enviada', enviada_en: hace(1) }] });
const INIT = () => { window.__abiertas = []; window.open = (u) => { window.__abiertas.push(u); return null; }; };
const cuatro = t => [...t].filter(c => c.codePointAt(0) > 0xFFFF);
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }); const err = [];
  const m = crearMock(JSON.parse(JSON.stringify([p1, pe, ve, pn, ...L])));
  const pc = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] }); await pc.route(/srv1574556/, m.manejar); await pc.addInitScript(INIT);
  let pg = null; const abrir = async h => { if (pg) await pg.close(); pg = await pc.newPage(); pg.on('pageerror', e => err.push(e.message)); await pg.goto(U + h); };
  // WhatsApp P1
  await abrir('#/despacho/' + p1.folio); await z(6000);
  await pg.waitForFunction(() => document.querySelector('[data-foto]')?.dataset.foto === 'lista', null, { timeout: 8000 }).catch(() => {});
  await pg.getByRole('button', { name: /Alerta P1 por WhatsApp/ }).click(); await z(1200);
  let ab = await pg.evaluate(() => window.__abiertas), txt = decodeURIComponent((ab[0] || '').split('?text=')[1] || '');
  console.log('---- mensaje ----\n' + txt + '\n-----------------');
  ver('WhatsApp: sin emojis que se rompen (todos del plano básico)', txt && !cuatro(txt).length && !/%EF%BF%BD/.test(ab[0]), cuatro(txt).join(' '));
  ver('WhatsApp: encabezado Geomática y prioridad', /^⚙️ \*DIRECCIÓN DE GEOMÁTICA\*\n☑️ \*DIAGNÓSTICOS URBANOS\*\n\n⛔ \*P1 · Riesgo inmediato\*\n⚒️ \*Diagnóstico:\*/u.test(txt));
  // PDF: área por perfil
  await abrir('#/pdf/' + p1.folio); await z(5000); let t = await pg.locator('body').innerText();
  ver('PDF de reporte viejo (área smiu, sin perfil) dice Dirección de Geomática', /Dirección de Geomática/.test(t) && !/Subdirección de Monitoreo/.test(t));
  await pg.screenshot({ path: __dirname + '/m36_pdf.png' });
  await abrir('#/pdf/' + pe.folio); await z(5000); t = await pg.locator('body').innerText();
  ver('PDF de Emilio Banda dice Subdirección de Monitoreo de Incidencias Urbanas', /Subdirección de Monitoreo de Incidencias Urbanas/.test(t) && /incidencia urbana/i.test(t));
  // Canalización vencida
  await abrir('#/despacho/' + ve.folio); await z(6000); t = await pg.locator('body').innerText();
  ver('Vencida: aviso con días y área', /Canalización vencida\.\s*Lleva 6 días sin atenderse en DGOIV/.test(t), (t.match(/Canalizada a.{0,60}/) || [''])[0]);
  await pg.screenshot({ path: __dirname + '/m36_vencida.png' });
  await pg.evaluate(() => { window.__abiertas = []; });
  await pg.getByRole('button', { name: 'Reenviar recordatorio por WhatsApp' }).click(); await z(1500);
  ab = await pg.evaluate(() => window.__abiertas); txt = decodeURIComponent((ab[0] || '').split('?text=')[1] || '');
  ver('Recordatorio por WhatsApp', /RECORDATORIO · CANALIZACIÓN SIN ATENDER\*\n➡️ \*Canalizada a:\* DGOIV hace 6 días/.test(txt) && !cuatro(txt).length, txt.split('\n').slice(3, 5).join(' | '));
  const put = [...m.st.puts].reverse().find(r => r.folio === ve.folio), c = put?.atencion?.canalizaciones?.slice(-1)[0];
  ver('Reenvío registrado (fecha, contador y bitácora)', !!c?.reenviada_en && c.reenvios === 1 && put.atencion.bitacora.some(e => /Reenvió la canalización a DGOIV/.test(e.accion)));
  await z(500); t = await pg.locator('body').innerText();
  ver('Tras reenviar ya no aparece como vencida', !/Canalización vencida/.test(t) && /hace 0 días/.test(t));
  // Filtro
  await abrir('#/despacho'); await z(6000);
  await pg.getByLabel('Buscar').fill('PRUE'); await z(600); await pg.getByRole('tab', { name: /^Todas/ }).click(); await z(300);
  const fil = pg.locator('.iu6-filtros').getByLabel(/^Canalización/);
  const n = async () => Number((await pg.getByRole('tab', { name: /^Todas/ }).innerText()).replace(/\D/g, ''));
  const n0 = await n(); await fil.selectOption('pendiente'); await z(500); const nP = await n();
  await fil.selectOption('sin'); await z(500); const nS = await n();
  await fil.selectOption('atendida'); await z(500); const nA = await n();
  console.log('   PRUE: todas', n0, 'pendientes', nP, 'sin canalizar', nS, 'atendidas', nA);
  ver('Filtro Canalización: sin atender (2) / sin canalizar (2) / atendidas (0)', n0 === 4 && nP === 2 && nS === 2 && nA === 0);
  // Campo: folio y área por perfil, P2 amarillo
  const cel = await b.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); await cel.route(/srv1574556/, m.manejar); await cel.route(/nominatim|openstreetmap|tile/, r => r.abort());
  const levantar = async (perfil, calle) => {
    await cel.clearCookies(); const p = await cel.newPage(); p.on('pageerror', e => err.push(e.message));
    await p.addInitScript(pf => localStorage.setItem('sobse_iu_ultimo_responsable', JSON.stringify({ funcionario: 'Prueba M36', cargo: '', area: 'smiu', perfil: pf[0], proyecto: 'predios', subproyecto: 'PRI Comité', proyFecha: pf[1] })), [perfil, (()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`})()]);
    await p.goto(U + '#/campo'); await z(5000);
    await p.getByText('Levantar incidencia').first().click(); await z(1200);
    await p.getByRole('tab', { name: 'Coordenadas' }).click(); await p.fill('input[placeholder="19.43260, -99.13320"]', '19.3001, -99.0501'); await p.getByRole('button', { name: 'Fijar', exact: true }).click(); await z(1500);
    await p.fill('input[placeholder="Ej. Polotitlán"]', 'Prueba'); await p.fill('input[placeholder="Ej. Viaducto Tlalpan"]', calle); await p.getByRole('button', { name: 'Continuar' }).last().click(); await z(1200);
    if (await p.getByRole('button', { name: 'Es otro daño, continuar' }).count()) { await p.getByRole('button', { name: 'Es otro daño, continuar' }).click(); await z(800); }
    await p.getByRole('radiogroup', { name: 'Grupo' }).getByRole('radio').first().click(); await z(400);
    await p.getByRole('radiogroup', { name: 'Elemento' }).getByRole('radio', { name: 'Superficie de rodadura' }).click(); await z(400);
    await p.getByRole('group', { name: 'Diagnóstico' }).getByRole('checkbox', { name: 'Bache' }).click(); await z(300);
    for (const g of ['Estado del elemento', 'Clasificación', 'Sub-clasificación', 'Material', 'Forma', 'Estructura', 'Función']) { const r = p.getByRole('radiogroup', { name: g }); (await r.count()) && await r.getByRole('radio').first().click(); await z(120); }
    const pr = p.getByRole('radiogroup', { name: 'Prioridad' }); await pr.getByRole('radio').nth(1).click(); await z(200);
    const col = await pr.getByRole('radio').nth(1).evaluate(e => getComputedStyle(e).borderColor);
    await p.getByRole('button', { name: 'Continuar' }).last().click(); await z(1000); await p.locator('input[type=file][accept^="image"]').first().setInputFiles(__dirname + '/t.jpg'); await z(3500);
    await p.getByRole('button', { name: 'Continuar' }).last().click(); await z(1200); await p.getByRole('button', { name: /Enviar|Guardar/ }).last().click({ timeout: 8000 }); await z(4000);
    await p.close(); return { col, put: m.st.puts.find(r => r.calle === calle) };
  };
  let r = await levantar(undefined, 'Calle DU M36');
  ver('P2 en amarillo', r.col === 'rgb(234, 179, 8)', r.col);
  ver('Campo Diagnóstico Urbano: folio DU- y área Geomática', /^DU-/.test(r.put?.folio || '') && r.put?.area === 'geomatica' && r.put?.nivel_riesgo === 'alto', `${r.put?.folio} ${r.put?.area}`);
  r = await levantar('iu', 'Calle IU M36');
  ver('Campo Emilio Banda: folio IU- y área SMIU', /^IU-/.test(r.put?.folio || '') && r.put?.area === 'smiu' && r.put?.perfil === 'iu', `${r.put?.folio} ${r.put?.area}`);
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
