// m29: aviso de reportes cercanos al fijar la ubicación en la app de campo.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const U = process.argv[2], z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
const P = { lat: 19.4517, lng: -99.1905 }, m2g = m => m / 111320;
let L = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.filter(r => { const u = r.ubicacion || {}; return !(Math.abs(u.latitud - P.lat) < 0.002 && Math.abs(u.longitud - P.lng) < 0.002); });
const base = L.find(r => r.foto_panoramica && r.atencion && !r.predio && r.dispositivo === 'SOBSE-CAMPO');
const dia = n => new Date(Date.now() - n * 864e5).toISOString();
const hacer = (folio, dm, dias, cerrado, extra = {}) => { const r = JSON.parse(JSON.stringify(base)); Object.assign(r, { folio, inicio: dia(dias), fin: dia(dias), ubicacion: { ...r.ubicacion, latitud: P.lat + m2g(dm), longitud: P.lng }, funcionario: 'Cuadrilla ' + folio, ...extra });
  r.atencion = cerrado ? { estado: 'cerrado', canalizaciones: [], cerrado_en: dia(dias), motivo_cierre: 'mitigado', bitacora: [] } : { estado: 'nuevo', canalizaciones: [], bitacora: [] }; delete r.estatus; return r; };
const extras = [hacer('T-A-ABIERTO', 10, 3, false), hacer('T-B-CERRADO-VIEJO', 5, 20, true), hacer('T-C-LEJOS', 60, 1, false), hacer('T-D-CERRADO-RECIENTE', 15, 2, true), hacer('T-E-DEMO', 5, 0, false, { dispositivo: 'DEMO' })];
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }); const m = crearMock([...extras, ...L]); const err = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, geolocation: { latitude: P.lat, longitude: P.lng, accuracy: 8 }, permissions: ['geolocation'], serviceWorkers: 'block' });
  await ctx.route(/srv1574556/, m.manejar); await ctx.route(/nominatim|tile/, r => r.abort());
  const pg = await ctx.newPage(); pg.on('pageerror', e => err.push(e.message)); await pg.goto(U + '#/campo'); await z(6000);
  const txt = () => pg.locator('body').innerText();
  const paso1 = async () => {
    await pg.getByText('Levantar incidencia').first().click(); await z(1000);
    if (await pg.locator('input[placeholder="Nombre completo"]').count()) { await pg.fill('input[placeholder="Nombre completo"]', 'Prueba Claude'); await pg.getByText('Guardar y continuar').click(); await z(1200); }
    if (await pg.getByText('¿En qué proyecto trabajas hoy?').count()) { await pg.getByRole('radio', { name: /Predios estratégicos/ }).click(); await pg.getByRole('radio', { name: 'PRI Comité' }).click(); await pg.locator('.iu40-pie button').click(); await z(800); }
    await pg.getByText('Usar la ubicación de este celular').click(); await z(2500);
    await pg.fill('input[placeholder="Ej. Polotitlán"]', 'Popotla'); await pg.fill('input[placeholder="Ej. Viaducto Tlalpan"]', 'Calzada Legaria'); await z(400);
    await pg.getByRole('button', { name: 'Continuar' }).last().click(); await z(1500);
  };
  await paso1(); let t = await txt(); await pg.screenshot({ path: __dirname + '/m29_cerca.png' });
  ver('Aparece el aviso con 2 reportes', /Ya hay 2 reportes en esta zona/.test(t), (t.match(/Ya hay.{0,30}/) || [''])[0]);
  ver('Incluye el abierto de hace 3 días (no visible en el mapa de campo)', t.includes('Cuadrilla T-A-ABIERTO') && /10 m ·/.test(t));
  ver('Incluye el cerrado hace 2 días', t.includes('Cuadrilla T-D-CERRADO-RECIENTE'));
  ver('Excluye cerrado viejo, lejano y DEMO', !/T-B-|T-C-|T-E-/.test(t));
  ver('El más cercano va primero', t.indexOf('T-A-ABIERTO') < t.indexOf('T-D-CERRADO'));
  await pg.locator('.iu29-item').first().click(); await z(1200); t = await txt();
  ver('«Ver reporte» abre el reporte', t.includes('T-A-ABIERTO')); await pg.screenshot({ path: __dirname + '/m29_detalle.png' });
  await pg.getByRole('button', { name: /Volver|Atrás|Regresar/ }).first().click(); await z(1000);
  ver('Regresa al aviso', /Ya hay 2 reportes/.test(await txt()));
  await pg.getByRole('button', { name: 'Es otro daño, continuar' }).click(); await z(1000);
  ver('«Es otro daño» sigue al paso de elemento', await pg.getByRole('radiogroup', { name: 'Grupo' }).count() === 1);
  await pg.getByRole('button', { name: /Atrás/ }).first().click(); await z(1000);
  await pg.getByRole('button', { name: 'Continuar' }).last().click(); await z(1200);
  ver('Vuelve a avisar al continuar de nuevo', /Ya hay 2 reportes/.test(await txt()));
  const antes = m.st.log.filter(l => /^(PUT|POST) \/reportes/.test(l)).length;
  await pg.getByRole('button', { name: 'Es el mismo, no reportar' }).click(); await z(2500); t = await txt();
  ver('«Es el mismo» vuelve al mapa sin guardar', /Levantar incidencia/.test(t) && !/Ya hay/.test(t) && m.st.log.filter(l => /^(PUT|POST) \/reportes/.test(l)).length === antes);
  await ctx.setGeolocation({ latitude: 19.3001, longitude: -99.0501, accuracy: 8 });
  const lejos = L.filter(r => { const u = r.ubicacion || {}; return Math.abs(u.latitud - 19.3001) < 0.001 && Math.abs(u.longitud + 99.0501) < 0.001; }).length;
  await paso1(); t = await txt();
  ver('Sin reportes cerca pasa directo al elemento', !/Ya hay/.test(t) && await pg.getByRole('radiogroup', { name: 'Grupo' }).count() === 1, `(reportes cerca del punto lejano: ${lejos})`);
  const rec = Number((t.match(/Reportes recientes \((\d+)\)/) || [])[1] ?? -1);
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
