// m40: proyectos (campo elige Proyecto → Subproyecto; Área de control filtra por proyecto/subproyecto).
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const L = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.filter(r => r.dispositivo !== 'DEMO');
const U = process.argv[2], z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
const num = s => Number(String(s).replace(/\D/g, ''));
const base = L.find(r => r.foto_panoramica && !r.predio && r.dispositivo === 'SOBSE-CAMPO' && r.atencion);
const pri = Array.from({ length: 3 }, (_, i) => { const r = JSON.parse(JSON.stringify(base)); Object.assign(r, { folio: 'DU-MCO-20261222-PRI0' + i, proyecto: 'predios', subproyecto: 'PRI Comité' }); return r; });
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }); const err = [];
  const m = crearMock(JSON.parse(JSON.stringify([...pri, ...L])));
  const cel = await b.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); await cel.route(/srv1574556/, m.manejar); await cel.route(/nominatim|openstreetmap|tile/, r => r.abort());
  const abrir = async perfil => { const p = await cel.newPage(); p.on('pageerror', e => err.push(e.message)); await p.addInitScript(pf => { if (!sessionStorage.getItem('ini')) { sessionStorage.setItem('ini', 1); localStorage.setItem('sobse_iu_ultimo_responsable', JSON.stringify(pf)); } }, perfil); await p.goto(U + '#/campo'); await z(5000); return p; };
  const titulo = p => p.getByText('¿En qué proyecto trabajas hoy?');
  const terminar = async (p, calle) => {
    await p.getByRole('tab', { name: 'Coordenadas' }).click(); await p.fill('input[placeholder="19.43260, -99.13320"]', '19.3001, -99.0501'); await p.getByRole('button', { name: 'Fijar', exact: true }).click(); await z(1500);
    await p.fill('input[placeholder="Ej. Polotitlán"]', 'Prueba'); await p.fill('input[placeholder="Ej. Viaducto Tlalpan"]', calle); await p.getByRole('button', { name: 'Continuar' }).last().click(); await z(1200);
    if (await p.getByRole('button', { name: 'Es otro daño, continuar' }).count()) { await p.getByRole('button', { name: 'Es otro daño, continuar' }).click(); await z(800); }
    await p.getByRole('radiogroup', { name: 'Grupo' }).getByRole('radio').first().click(); await z(400);
    await p.getByRole('radiogroup', { name: 'Elemento' }).getByRole('radio', { name: 'Superficie de rodadura' }).click(); await z(400);
    await p.getByRole('group', { name: 'Diagnóstico' }).getByRole('checkbox', { name: 'Bache' }).click(); await z(300);
    for (const g of ['Estado del elemento', 'Clasificación', 'Sub-clasificación', 'Material', 'Forma', 'Estructura', 'Función']) { const r = p.getByRole('radiogroup', { name: g }); (await r.count()) && await r.getByRole('radio').first().click(); await z(120); }
    await p.getByRole('radiogroup', { name: 'Prioridad' }).getByRole('radio').nth(1).click(); await z(200);
    await p.getByRole('button', { name: 'Continuar' }).last().click(); await z(1000); await p.locator('input[type=file][accept^="image"]').first().setInputFiles(__dirname + '/t.jpg'); await z(3500);
    await p.getByRole('button', { name: 'Continuar' }).last().click(); await z(1200); await p.getByRole('button', { name: /Enviar|Guardar/ }).last().click({ timeout: 8000 }); await z(4000);
    return m.st.puts.find(r => r.calle === calle);
  };
  // 1) Primera vez del día, sin proyecto previo
  let p = await abrir({ funcionario: 'Prueba M40', cargo: '', area: 'geomatica', perfil: 'du' });
  await p.getByText('Levantar incidencia').first().click(); await z(1200);
  ver('Al levantar pregunta el proyecto', await titulo(p).count() === 1 && await p.getByText('Continuar en').count() === 0);
  const emp = p.locator('.iu40-pie button'); ver('No deja empezar sin subproyecto', await emp.isDisabled());
  await p.getByRole('radiogroup', { name: 'Proyecto' }).getByRole('radio', { name: /Vialidades primarias/ }).click(); await z(300);
  ver('Vialidades primarias ofrece las 52', await p.getByRole('radiogroup', { name: 'Subproyecto' }).getByRole('radio').count() === 52);
  await p.getByLabel('Buscar subproyecto').fill('insurg'); await z(200);
  await p.getByRole('radiogroup', { name: 'Subproyecto' }).getByRole('radio', { name: 'AV. INSURGENTES' }).click(); await z(200);
  await p.screenshot({ path: __dirname + '/m40_campo.png' });
  ver('Botón «Empezar en AV. INSURGENTES»', (await emp.innerText()) === 'Empezar en AV. INSURGENTES' && !(await emp.isDisabled()));
  await emp.click(); await z(1000);
  ver('Sigue a la ubicación', await p.getByRole('tab', { name: 'Coordenadas' }).count() === 1);
  let put = await terminar(p, 'Calle M40 Uno'); ver('El reporte guarda proyecto y subproyecto', put?.proyecto === 'vialidades' && put?.subproyecto === 'AV. INSURGENTES', `${put?.proyecto} / ${put?.subproyecto}`);
  await p.goto(U + '#/campo'); await p.reload(); await z(5000); await p.getByText('Levantar incidencia').first().click(); await z(1200);
  ver('El mismo día ya no vuelve a preguntar', await titulo(p).count() === 0 && await p.getByRole('tab', { name: 'Coordenadas' }).count() === 1);
  await p.close();
  // 2) Día siguiente: Continuar en el último
  p = await abrir({ funcionario: 'Prueba M40b', cargo: '', area: 'geomatica', perfil: 'du', proyecto: 'predios', subproyecto: 'PRI Comité', proyFecha: '2026-12-22' });
  await p.getByText('Levantar incidencia').first().click(); await z(1200);
  ver('Otro día: pregunta y ofrece «Continuar en PRI Comité»', await titulo(p).count() === 1 && /Continuar en\s*PRI Comité\s*Predios estratégicos/.test(await p.locator('.iu40-cont').innerText()));
  await p.locator('.iu40-cont').click(); await z(800);
  put = await terminar(p, 'Calle M40 Dos'); ver('Continuar guarda PRI Comité', put?.proyecto === 'predios' && put?.subproyecto === 'PRI Comité');
  const ls = await p.evaluate(() => JSON.parse(localStorage.getItem('sobse_iu_ultimo_responsable')));
  ver('Queda marcado para hoy', ls.proyFecha === hoy() && ls.subproyecto === 'PRI Comité', ls.proyFecha);
  await p.close();
  // 3) Mi perfil: cambiar proyecto
  p = await abrir({ funcionario: 'Prueba M40c', cargo: '', area: 'geomatica', perfil: 'du', proyecto: 'infra', subproyecto: 'Gaza Vial', proyFecha: hoy() });
  await p.goto(U + '#/campo'); await z(1500);
  const mp = p.getByRole('button', { name: /Mi perfil|Perfil/ }).first(); if (await mp.count()) { await mp.click(); await z(1000); }
  const pp = p.locator('.iu40-perfil'); ver('Mi perfil muestra el proyecto de hoy', (await pp.count()) === 1 && /Gaza Vial/.test(await pp.innerText()), (await pp.count()) ? '' : 'no encontré Mi perfil');
  if (await pp.count()) { await pp.getByRole('button', { name: 'Cambiar proyecto' }).click(); await z(300); await p.getByRole('button', { name: /Guardar/ }).last().click(); await z(1200);
    await p.goto(U + '#/campo'); await p.reload(); await z(5000); await p.getByText('Levantar incidencia').first().click(); await z(1200);
    ver('Tras «Cambiar proyecto» vuelve a preguntar (y ofrece continuar en Gaza Vial)', await titulo(p).count() === 1 && /Gaza Vial/.test(await p.locator('.iu40-cont').innerText())); }
  await p.close();
  // 4) Área de control
  const pc = await b.newContext({ viewport: { width: 1440, height: 950 }, serviceWorkers: 'block' }); await pc.route(/srv1574556/, m.manejar); await pc.route(/tile|openstreetmap/, r => r.abort());
  const pg = await pc.newPage(); pg.on('pageerror', e => err.push(e.message)); await pg.goto(U + '#/despacho'); await z(9000);
  const pr = pg.getByRole('group', { name: 'Proyecto' }); const chips = await pr.getByRole('checkbox').allInnerTexts(); console.log('   ', chips.join(' | '));
  ver('Proyectos: Vialidades primarias, Infraestructura vial, Predios estratégicos', chips.some(c => /Vialidades primarias \(1[\d,]+\)/.test(c)) && chips.some(c => /Infraestructura vial \(/.test(c)) && chips.some(c => /Predios estratégicos \(/.test(c)));
  await pr.getByRole('checkbox', { name: 'Ninguno' }).click(); await z(400); await pr.getByRole('checkbox', { name: /Infraestructura vial/ }).click(); await z(1000);
  let ops = await pg.locator('.iu6-filtros').getByLabel(/^Subproyecto/).locator('option').allInnerTexts(); console.log('    infra:', ops.join(' | '));
  ver('Infraestructura vial: Puente, Paso a desnivel, Gaza', ['Puente Vehicular', 'Paso a Desnivel Vehicular', 'Gaza Vial'].every(s => ops.some(o => o.startsWith(s + ' ('))));
  await pr.getByRole('checkbox', { name: /Infraestructura vial/ }).click(); await z(300); await pr.getByRole('checkbox', { name: /Predios estratégicos/ }).click(); await z(1000);
  ops = await pg.locator('.iu6-filtros').getByLabel(/^Subproyecto/).locator('option').allInnerTexts(); console.log('    predios:', ops.join(' | '));
  ver('Predios: Plaza Merced 2000, Atlampa, Mina, PRI Comité', ['Plaza Merced 2000', 'Ex Unidad de Protección Atlampa', 'Estacionamiento Mina', 'PRI Comité'].every(s => ops.some(o => o.startsWith(s + ' ('))));
  await pg.locator('.iu6-filtros').getByLabel(/^Subproyecto/).selectOption({ label: ops.find(o => o.startsWith('PRI Comité')) }); await z(600);
  await pg.getByRole('tab', { name: /^Todas/ }).click(); await z(300); ver('Filtrar PRI Comité', num(await pg.getByRole('tab', { name: /^Todas/ }).innerText()) === num(ops.find(o => o.startsWith('PRI Comité')).match(/\(([\d,]+)\)/)[1]));
  await pg.getByRole('button', { name: /^Limpiar/ }).click(); await z(1500);
  const simb = pg.getByRole('region', { name: 'Simbología' }); await simb.getByRole('tab', { name: 'Proyecto', exact: true }).click(); await z(500);
  const filas = await simb.locator('.iu38-lista label').allInnerTexts(); console.log('    simbología:', filas.map(f => f.replace(/\n/g, ' ')).join(' | '));
  ver('Simbología por Proyecto', filas.some(f => /^Vialidades primarias/.test(f)) && filas.some(f => /^Predios estratégicos/.test(f)) && filas.some(f => /^Infraestructura vial/.test(f)));
  await pg.screenshot({ path: __dirname + '/m40_control.png' });
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
