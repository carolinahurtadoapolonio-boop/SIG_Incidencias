// Prueba de punta a punta de las mejoras (servidor falso, nunca toca producción).
const { chromium } = require('/Users/andreesparzamartinez/Downloads/acapulco-incidencias-vscode 2/node_modules/playwright-core');
const { crearMock } = require('./mock_api.cjs');
const OUT = process.argv[2], BASE = process.argv[3] || 'http://127.0.0.1:8002/';
const FOTO = OUT + '/foto_prueba.jpg';
const ok = [], mal = [];
const check = (cond, txt) => { (cond ? ok : mal).push(txt); console.log((cond ? '  ✅ ' : '  ❌ ') + txt); };

(async () => {
  let b; try { b = await chromium.launch(); } catch { b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }); }
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    geolocation: { latitude: 19.4517, longitude: -99.1905, accuracy: 8 }, permissions: ['geolocation'], serviceWorkers: 'block' });
  const { st, manejar } = crearMock();
  await ctx.route(/srv1574556\.hstgr\.cloud\/incidencias-urbanas\/api\//, manejar);
  await ctx.route(/nominatim\.openstreetmap\.org/, r => r.abort());
  const pg = await ctx.newPage();
  const errores = []; pg.on('pageerror', e => errores.push(e.message));
  const estado = () => pg.evaluate(() => [...document.querySelectorAll('[role=status]')].map(e => e.textContent).join(' | '));
  const falta = async () => { const t = await pg.textContent('body'); const m = t.match(/Falta:\s*([^]*?)(Atrás|$)/); return m ? m[1].trim().slice(0, 120) : ''; };
  const idb = () => pg.evaluate(() => new Promise(res => { const r = indexedDB.open('iu_mejoras'); r.onsuccess = () => { const db = r.result, t = db.transaction(['fotos', 'pendientes']); const a = t.objectStore('fotos').count(), p = t.objectStore('pendientes').getAll(); t.oncomplete = () => res({ fotos: a.result, pendientes: p.result.map(x => x.folio) }); }; r.onerror = () => res(null); }));

  console.log('\n1) App abierta con servidor funcionando');
  await pg.goto(BASE + '#/campo'); await pg.waitForTimeout(3500);
  check(/Reportes recientes \(0\)/.test(await pg.textContent('body')), 'Sin reportes de demostración en el teléfono');

  console.log('\n2) Se cae el servidor (como a las 15:00) y el cuadrillero captura');
  st.caido = true;
  await pg.getByText('Levantar incidencia').first().click(); await pg.waitForTimeout(1000);
  await pg.fill('input[placeholder="Nombre completo"]', 'Prueba Claude');
  await pg.getByText('Guardar y continuar').click(); await pg.waitForTimeout(1500);
  // Paso 1 · Ubicación
  await pg.getByText('Usar la ubicación de este celular').click(); await pg.waitForTimeout(2500);
  await pg.fill('input[placeholder="Ej. Polotitlán"]', 'Popotla');
  await pg.fill('input[placeholder="Ej. Viaducto Tlalpan"]', 'Calzada Legaria');
  await pg.waitForTimeout(500);
  console.log('   paso 1 falta:', await falta());
  await pg.getByRole('button', { name: 'Continuar' }).last().click(); await pg.waitForTimeout(1500);
  // Paso 2 · Grupo, elemento, diagnóstico
  await pg.getByRole('radiogroup', { name: 'Grupo' }).getByRole('radio').first().click(); await pg.waitForTimeout(600);
  const elems = pg.getByRole('radiogroup', { name: 'Elemento' }).getByRole('radio');
  const nombres = await elems.allTextContents();
  const diag = pg.getByRole('group', { name: 'Diagnóstico' }).getByRole('checkbox');
  let dn = [], elegido = '';
  for (let i = 0; i < nombres.length; i++) {
    await elems.nth(i).click(); await pg.waitForTimeout(500);
    dn = await diag.allTextContents(); elegido = nombres[i];
    if (dn.some(t => /Existente/.test(t)) && dn.length >= 3) break;
  }
  console.log('   elementos del grupo:', nombres.join(', '));
  console.log('   elegido:', elegido, '| diagnósticos:', dn.join(', '));
  const iEx = dn.findIndex(t => /Existente/i.test(t));
  const danos = dn.map((t, i) => i).filter(i => i !== iEx);
  // Dos daños a la vez
  await diag.nth(danos[0]).click(); await diag.nth(danos[1]).click(); await pg.waitForTimeout(400);
  let marcados = await diag.evaluateAll(bs => bs.filter(b => b.getAttribute('aria-checked') === 'true').map(b => b.textContent));
  check(marcados.length === 2, `Se pueden marcar dos diagnósticos: ${marcados.join(' + ')}`);
  check(await pg.getByRole('radiogroup', { name: 'Prioridad' }).count() === 1, 'Con daños se pide Prioridad');
  if (iEx >= 0) {
    await diag.nth(iEx).click(); await pg.waitForTimeout(400);
    marcados = await diag.evaluateAll(bs => bs.filter(b => b.getAttribute('aria-checked') === 'true').map(b => b.textContent));
    check(marcados.length === 1 && /Existente/.test(marcados[0]), '"Existente" es exclusivo: desmarca los daños');
    check(await pg.getByRole('radiogroup', { name: 'Prioridad' }).count() === 0, 'Con "Existente" NO se pide Prioridad');
    await pg.screenshot({ path: `${OUT}/t_existente.png` });
    await diag.nth(danos[0]).click(); await diag.nth(danos[1]).click(); await pg.waitForTimeout(400);
  }
  await pg.screenshot({ path: `${OUT}/t_diagnosticos.png` });
  // Llenar los demás obligatorios del elemento (primera opción de cada grupo sin elegir)
  for (let k = 0; k < 8; k++) {
    const f = await falta(); if (!f) break;
    const grupos = pg.getByRole('radiogroup');
    const n = await grupos.count(); let hizo = false;
    for (let g = 0; g < n; g++) {
      const gr = grupos.nth(g); const nom = await gr.getAttribute('aria-label');
      if (['Grupo', 'Elemento', 'Prioridad'].includes(nom)) continue;
      if (await gr.locator('[aria-checked=true]').count()) continue;
      await gr.getByRole('radio').first().click(); hizo = true; await pg.waitForTimeout(300); break;
    }
    if (!hizo) { const cb = pg.locator('button[role=checkbox][aria-checked=false]').filter({ hasNotText: /Existente/ }); if (await cb.count() && /canaliza/i.test(f)) { await cb.first().click(); await pg.waitForTimeout(300); } else break; }
  }
  console.log('   paso 2 falta:', await falta() || '(nada)');
  await pg.getByRole('button', { name: 'Continuar' }).last().click(); await pg.waitForTimeout(1500);
  // Paso 3 · Foto "Antes" con el servidor caído
  const inputs = pg.locator('input[type=file][accept^="image"]');
  await inputs.first().setInputFiles(FOTO); await pg.waitForTimeout(4000);
  const textoFotos = await pg.textContent('body');
  check(!/Sin conexión\. Reintente|No hay conexión con el servidor|tardó demasiado/.test(textoFotos), 'La foto NO marca error aunque el servidor esté caído');
  check(/1 de \d+ obligatoria/.test(textoFotos), 'La foto obligatoria cuenta como tomada');
  const img = await pg.evaluate(() => { const i = [...document.querySelectorAll('img')].find(i => i.src.startsWith('blob:')); return i ? i.naturalWidth : 0; });
  check(img > 0, 'La foto se ve en pantalla (guardada en el teléfono)');
  await pg.screenshot({ path: `${OUT}/t_foto_offline.png` });
  console.log('   paso 3 falta:', await falta() || '(nada)');
  await pg.getByRole('button', { name: 'Continuar' }).last().click(); await pg.waitForTimeout(1500);
  // Paso 4 · Revisión y envío
  await pg.screenshot({ path: `${OUT}/t_revision.png`, fullPage: true });
  const enviar = pg.getByRole('button', { name: /Enviar|Guardar|Registrar|Levantar/ }).last();
  console.log('   botón final:', await enviar.textContent());
  await enviar.click(); await pg.waitForTimeout(2500);
  await pg.screenshot({ path: `${OUT}/t_confirmacion.png` });
  let s = await idb();
  check(s && s.fotos === 1, `Foto guardada en el teléfono (IndexedDB: ${s && s.fotos})`);
  check(s && s.pendientes.length === 1, `Reporte respaldado como pendiente (${s && s.pendientes.join(',')})`);
  const folio = s && s.pendientes[0];

  console.log('\n3) Cierran y vuelven a abrir la app (servidor sigue caído)');
  await pg.goto(BASE + '#/campo'); await pg.waitForTimeout(4000);
  const est1 = await estado();
  check(/Sin conexión · 1 por enviar/.test(est1), `Aviso visible: "${est1}"`);
  await pg.screenshot({ path: `${OUT}/t_pendiente.png` });

  console.log('\n4) Se pierde la memoria normal del navegador (localStorage)');
  await pg.evaluate(() => { localStorage.removeItem('sobse_iu_incidencias'); localStorage.removeItem('sobse_iu_pendientes'); });
  await pg.goto(BASE + '#/campo'); await pg.waitForTimeout(4000);
  const est2 = await estado();
  check(/1 por enviar/.test(est2), `El reporte se recupera del respaldo: "${est2}"`);

  console.log('\n5) Regresa el servidor');
  st.caido = false; await pg.waitForTimeout(12000);
  const put = st.puts.find(r => r.folio === folio);
  check(!!put, 'El reporte llegó al servidor');
  if (put) {
    const txt = JSON.stringify(put);
    check(!txt.includes('local:'), 'No viaja ninguna referencia local al servidor');
    check(/^api\/evidencias\//.test(put.foto_panoramica || ''), `La foto se subió primero: foto_panoramica = ${put.foto_panoramica}`);
    check(Array.isArray(put.danos_adicionales) && put.danos_adicionales.length === 1, `Llegan los dos diagnósticos: principal=${put.dano} · adicionales=${JSON.stringify(put.danos_adicionales)}`);
  }
  const est3 = await estado();
  check(!/Sin conexión/.test(est3), `Sin aviso de "Sin conexión" al final ("${est3}")`);
  s = await idb();
  check(s && s.fotos === 0 && s.pendientes.length === 0, `El teléfono se limpia tras enviar (fotos ${s && s.fotos}, pendientes ${s && s.pendientes.length})`);
  await pg.screenshot({ path: `${OUT}/t_sincronizado.png` });

  console.log('\n6) Área de control muestra los dos diagnósticos');
  await pg.goto(BASE + '#/despacho'); await pg.waitForTimeout(3500);
  const cuerpo = await pg.textContent('body');
  const etiquetas = await pg.evaluate(() => [...document.querySelectorAll('button, li, a, div')].map(e => e.textContent).filter(t => t && t.length < 140 && /·/.test(t) && /,/.test(t)).slice(0, 3));
  check(etiquetas.length > 0, `Tarjeta con los dos diagnósticos: "${(etiquetas[0] || '').trim()}"`);
  await pg.screenshot({ path: `${OUT}/t_despacho.png` });

  console.log('\nLlamadas al servidor falso:', st.log.length, '· sin tocar producción');
  console.log('Errores JS:', JSON.stringify(errores));
  console.log(`\nRESULTADO: ${ok.length} correctas, ${mal.length} fallidas`);
  await b.close();
})().catch(e => { console.error('FALLO:', e.message); process.exit(1); });
