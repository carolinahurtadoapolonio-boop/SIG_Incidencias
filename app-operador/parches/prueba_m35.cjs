// m35: en campo la prioridad no viene marcada y es obligatoria (salvo inventario).
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const L = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.filter(r => r.dispositivo !== 'DEMO');
const U = process.argv[2], z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const m = crearMock(JSON.parse(JSON.stringify(L))); const err = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); await ctx.route(/srv1574556/, m.manejar); await ctx.route(/nominatim|openstreetmap|fonts\.g|tile/, r => r.abort());
  await ctx.addInitScript(hoy => localStorage.setItem('sobse_iu_ultimo_responsable', JSON.stringify({ funcionario: 'Prueba M35', cargo: '', area: 'smiu', proyecto: 'predios', subproyecto: 'PRI Comité', proyFecha: hoy })), (()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`})());
  let pg = await ctx.newPage(); pg.on('pageerror', e => err.push(e.message)); await pg.goto(U + '#/campo'); await z(5000);
  const body = () => pg.textContent('body');
  const inicio = async (calle) => {
    await pg.getByText('Levantar incidencia').first().click(); await z(1200);
    await pg.getByRole('tab', { name: 'Coordenadas' }).click(); await pg.fill('input[placeholder="19.43260, -99.13320"]', '19.3001, -99.0501'); await pg.getByRole('button', { name: 'Fijar', exact: true }).click(); await z(1500);
    await pg.fill('input[placeholder="Ej. Polotitlán"]', 'Prueba'); await pg.fill('input[placeholder="Ej. Viaducto Tlalpan"]', calle); await pg.getByRole('button', { name: 'Continuar' }).last().click(); await z(1200);
    if (await pg.getByRole('button', { name: 'Es otro daño, continuar' }).count()) { await pg.getByRole('button', { name: 'Es otro daño, continuar' }).click(); await z(800); }
  };
  const resto = async () => { for (const g of ['Estado del elemento', 'Clasificación', 'Sub-clasificación', 'Material', 'Forma', 'Estructura', 'Función']) { const r = pg.getByRole('radiogroup', { name: g }); (await r.count()) && await r.getByRole('radio').first().click(); await z(150); } };
  const enviar = async () => {
    await pg.getByRole('button', { name: 'Continuar' }).last().click(); await z(1000); await pg.locator('input[type=file][accept^="image"]').first().setInputFiles(__dirname + '/t.jpg'); await z(3500);
    await pg.getByRole('button', { name: 'Continuar' }).last().click(); await z(1200); if (!(await pg.getByRole('button', { name: /Enviar|Guardar/ }).count())) console.log('   botones:', (await pg.getByRole('button').allInnerTexts()).join(' | ')); await pg.getByRole('button', { name: /Enviar|Guardar/ }).last().click({ timeout: 5000 }); await z(4000);
  };
  // 1) Bache
  await inicio('Calle Bache M35');
  await pg.getByRole('radiogroup', { name: 'Grupo' }).getByRole('radio').first().click(); await z(400);
  await pg.getByRole('radiogroup', { name: 'Elemento' }).getByRole('radio', { name: 'Superficie de rodadura' }).click(); await z(400);
  let pr = pg.getByRole('radiogroup', { name: 'Prioridad' });
  await pg.getByRole('group', { name: 'Diagnóstico' }).getByRole('checkbox', { name: 'Bache' }).click(); await z(300); await resto();
  ver('Ninguna prioridad viene marcada', await pr.getByRole('radio', { checked: true }).count() === 0);
  ver('Avisa «Falta: prioridad»', /Falta:[^A]*prioridad/.test(await body()), ((await body()).match(/Falta:.{0,80}/) || [''])[0]);
  ver('Continuar bloqueado sin prioridad', await pg.getByRole('button', { name: 'Continuar' }).last().isDisabled());
  await pg.screenshot({ path: __dirname + '/m35_sin_prio.png', fullPage: true });
  await pr.getByRole('radio').nth(0).click(); await z(300);
  ver('Al elegir P1 queda marcada', (await pr.getByRole('radio', { checked: true }).innerText()).startsWith('P1'));
  ver('Ya no falta prioridad', !/Falta:[^A]*prioridad/.test(await body()));
  await pr.getByRole('radio').nth(1).click(); await z(200); await pr.getByRole('radio').nth(0).click(); await z(200);
  ver('Se puede cambiar entre P1/P2/P3', (await pr.getByRole('radio', { checked: true }).innerText()).startsWith('P1'));
  await enviar();
  let put = m.st.puts.find(r => r.calle === 'Calle Bache M35'); ver('Se guarda con la prioridad elegida (P1)', put?.nivel_riesgo === 'inminente', `${put?.dano} ${put?.nivel_riesgo}`);
  // 2) Inventario
  await pg.close(); pg = await ctx.newPage(); pg.on('pageerror', e => err.push(e.message)); await pg.goto(U + '#/campo'); await z(5000);
  await inicio('Calle Inventario M35'); pr = pg.getByRole('radiogroup', { name: 'Prioridad' });
  await pg.getByRole('radiogroup', { name: 'Grupo' }).getByRole('radio', { name: /Grupo B/ }).click(); await z(400); console.log('   elementos C:', (await pg.getByRole('radiogroup', { name: 'Elemento' }).getByRole('radio').allInnerTexts()).join(' | '));
  await pg.getByRole('radiogroup', { name: 'Elemento' }).getByRole('radio', { name: /Poste/ }).first().click(); await z(400);
  await pg.getByRole('group', { name: 'Diagnóstico' }).getByRole('checkbox', { name: /Existente/i }).click(); await z(300); await resto();
  console.log('   falta inv:', ((await body()).match(/Falta:.{0,120}/)||[''])[0]); await pg.screenshot({ path: __dirname + '/m35_inv.png', fullPage: true }); { const c = pg.getByRole('group', { name: 'Canalización' }); (await c.count()) && await c.getByRole('checkbox').first().click(); await z(300); } ver('Inventario: no muestra ni pide prioridad', await pr.count() === 0 && !/Falta:[^A]*prioridad/.test(await body()));
  await enviar();
  put = m.st.puts.find(r => r.calle === 'Calle Inventario M35'); ver('Inventario se guarda (P3 interno, cerrado)', put?.nivel_riesgo === 'bajo' && put?.atencion?.estado === 'cerrado', `${put?.dano} ${put?.nivel_riesgo} ${put?.atencion?.estado}`);
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
