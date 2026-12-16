// m5: catálogo nuevo y campo Estructura (servidor falso). Uso: node prueba_m5.cjs <url_m5>
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const LISTA = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes;
const z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const check = (c, t) => { c ? ok++ : mal++; console.log((c ? '  ✅ ' : '  ❌ ') + t); };
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const { st, manejar } = crearMock(JSON.parse(JSON.stringify(LISTA)));
  await ctx.route(/srv1574556/, manejar); await ctx.route(/nominatim|openstreetmap|fonts\.g/, r => r.abort());
  await ctx.addInitScript(() => localStorage.setItem('sobse_iu_ultimo_responsable', JSON.stringify({ funcionario: 'Prueba', cargo: '', area: 'smiu' })));
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', e => err.push(e.message));
  const falta = async () => { const t = await pg.textContent('body'); const m = t.match(/Falta:\s*([^]*?)(Atrás|$)/); return m ? m[1].trim().slice(0, 140) : ''; };
  const radios = async n => pg.getByRole('radiogroup', { name: n }).getByRole('radio').allTextContents();
  await pg.goto(process.argv[2] + '#/campo'); await z(5000);
  await pg.getByText('Levantar incidencia').first().click(); await z(1200);
  await pg.getByRole('tab', { name: 'Coordenadas' }).click(); await pg.fill('input[placeholder="19.43260, -99.13320"]', '19.4517, -99.1905'); await pg.getByRole('button', { name: 'Fijar', exact: true }).click(); await z(1500);
  await pg.fill('input[placeholder="Ej. Polotitlán"]', 'Popotla'); await pg.fill('input[placeholder="Ej. Viaducto Tlalpan"]', 'Calzada Legaria');
  await pg.getByRole('button', { name: 'Continuar' }).last().click(); await z(1200);
  await pg.getByRole('radiogroup', { name: 'Grupo' }).getByRole('radio').first().click(); await z(500);
  const elA = await radios('Elemento'); console.log('   Grupo A:', elA.join(' · '));
  check(elA.join() === 'Superficie de rodadura,Señalización horizontal,Señalización vertical,Servicios subterráneos,Complementos viales', 'Grupo A trae los 5 elementos del Excel, en su orden');
  await pg.getByRole('radiogroup', { name: 'Elemento' }).getByRole('radio', { name: 'Superficie de rodadura' }).click(); await z(400);
  const dSR = await pg.getByRole('group', { name: 'Diagnóstico' }).getByRole('checkbox').allTextContents(); console.log('   Superficie de rodadura:', dSR.join(' · '));
  check(dSR.join() === 'Rodera,Bache,Pérdida de material,Deformación,Agrietamiento por fatiga,Encharcamiento,Socavón', 'Diagnósticos de Superficie de rodadura como el Excel');
  await pg.getByRole('radiogroup', { name: 'Elemento' }).getByRole('radio', { name: 'Complementos viales' }).click(); await z(400);
  const est = await radios('Estructura'); console.log('   Estructura:', est.join(' · '));
  check(est.join() === 'Modular,Posteada,Adosada,Anclada', 'Complementos viales pide Estructura con sus 4 opciones');
  await pg.getByRole('group', { name: 'Diagnóstico' }).getByRole('checkbox', { name: 'Existente' }).click(); await z(400);
  check(await pg.getByRole('radiogroup', { name: 'Prioridad' }).count() === 0, 'Con "Existente" no se pide prioridad');
  for (const g of ['Clasificación', 'Material', 'Forma', 'Estructura', 'Función']) { await pg.getByRole('radiogroup', { name: g }).getByRole('radio').first().click(); await z(200); }
  const f2 = await falta(); check(!f2, `Paso 2 completo (${f2 || 'nada falta'})`);
  await pg.screenshot({ path: __dirname + '/m5_form.png', fullPage: true });
  await pg.getByRole('button', { name: 'Continuar' }).last().click(); await z(1000);
  await pg.locator('input[type=file][accept^="image"]').first().setInputFiles(__dirname + '/foto_prueba.jpg'); await z(3500);
  await pg.getByRole('button', { name: 'Continuar' }).last().click(); await z(1200);
  check(/Estructura\s*Posteada|EstructuraModular|Estructura/.test(await pg.textContent('body')), 'El resumen muestra Estructura');
  console.log('   paso actual falta:', await falta()); await pg.screenshot({ path: __dirname + '/m5_paso.png' }); console.log('   botones:', (await pg.getByRole('button').allTextContents()).filter(Boolean).slice(-6).join(' | ')); await pg.getByRole('button', { name: /Enviar|Guardar en inventario/ }).last().click(); await z(5000);
  const put = st.puts.find(r => r.funcionario === 'Prueba');
  check(put && put.tipo === 'grupo_a__complementos_viales' && put.estructura === 'Modular' && put.catalogo === 'dx-2026-12-15', `Llega al servidor: tipo=${put?.tipo} · estructura=${put?.estructura} · catálogo=${put?.catalogo}`);
  // Un reporte viejo con un diagnóstico que salió del catálogo
  const viejo = LISTA.find(r => r.dano === 'grupo_c__banqueta__dano_fisico') || LISTA.find(r => /dano_fisico/.test(r.dano || ''));
  await pg.setViewportSize({ width: 1440, height: 900 }); await pg.goto(process.argv[2] + '#/despacho/' + encodeURIComponent(viejo.folio)); await z(5000);
  const tx = await pg.textContent('body'); check(/Daño físico/.test(tx), `Reporte viejo ${viejo.folio} se sigue viendo como "Daño físico"`);
  await pg.screenshot({ path: __dirname + '/m5_viejo.png' });
  console.log('   errores JS:', JSON.stringify(err)); console.log(`\nRESULTADO: ${ok} correctas, ${mal} fallidas`); await b.close();
})().catch(e => { console.error('FALLO', e.message.slice(0, 700)); process.exit(1); });
