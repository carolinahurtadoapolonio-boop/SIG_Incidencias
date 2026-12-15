// Prueba m1 vs m2 con servidor falso (nunca toca producción).
// Uso: node prueba_m2.cjs <url_m1> <url_m2>
const { chromium } = require('/Users/andreesparzamartinez/Downloads/acapulco-incidencias-vscode 2/node_modules/playwright-core');
const fs = require('fs');
const S = __dirname;
const { crearMock } = require(S + '/mock_api.cjs');
const [URL_M1, URL_M2] = process.argv.slice(2);
const REAL = JSON.parse(fs.readFileSync(S + '/reportes_hoy.json', 'utf8')).reportes;
const PLANTILLA = REAL.find(r => !String(r.folio).startsWith('DEMO'));
const dormir = ms => new Promise(r => setTimeout(r, ms));
const resultados = [];
const check = (cond, txt) => { resultados.push([cond, txt]); console.log((cond ? '  ✅ ' : '  ❌ ') + txt); };

function mock(inicial) {
  const m = crearMock(inicial);
  m.st.bytesLista = 0; m.st.getsLista = 0; m.st.retraso = 0; m.st.rechazar = new Set();
  const base = m.manejar;
  m.manejar = async route => {
    const req = route.request(), ruta = new URL(req.url()).pathname.replace(/^.*\/api/, '');
    if (ruta === '/reportes' && req.method() === 'GET') {
      m.st.getsLista++;
      m.st.bytesLista += Buffer.byteLength(JSON.stringify({ version: m.st.version, reportes: m.st.reportes, eliminados: [] }));
      if (m.st.retraso) await dormir(m.st.retraso);
    }
    if (ruta.startsWith('/reportes/') && req.method() === 'PUT' && m.st.rechazar.has(decodeURIComponent(ruta.slice(10)))) {
      m.st.log.push(`PUT ${ruta} → 400`);
      return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'Folio inválido' }), headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    return base(route);
  };
  return m;
}

async function abrir(b, url, inicial, preparar) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const m = mock(inicial);
  await ctx.route(/srv1574556\.hstgr\.cloud\/incidencias-urbanas\/api\//, m.manejar);
  await ctx.route(/nominatim\.openstreetmap\.org|tile\.openstreetmap\.org|fonts\.g/, r => r.abort());
  if (preparar) await ctx.addInitScript(preparar.fn, preparar.arg);
  const pg = await ctx.newPage();
  const errores = []; pg.on('pageerror', e => errores.push(e.message));
  await pg.goto(url + '#/campo');
  return { ctx, pg, st: m.st, errores, estado: () => pg.evaluate(() => [...document.querySelectorAll('[role=status]')].map(e => e.textContent).join(' | ')) };
}

(async () => {
  let b; try { b = await chromium.launch(); } catch { b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }); }

  // ── A) Otras cuadrillas guardan puntos cada 3 s durante 45 s ─────────────
  console.log('\nA) Descargas de la lista mientras otras cuadrillas guardan (45 s, lista real de 805 reportes)');
  const A = {};
  for (const [v, url] of [['m1', URL_M1], ['m2', URL_M2]]) {
    const t = await abrir(b, url, JSON.parse(JSON.stringify(REAL)));
    await dormir(4000);
    let n = 0;
    const tic = setInterval(() => { n++; t.st.reportes.unshift({ ...PLANTILLA, folio: `IU-OTRA-${n}`, fin: new Date().toISOString() }); t.st.version++; }, 3000);
    await dormir(45000); clearInterval(tic);
    A[v] = { gets: t.st.getsLista, mb: (t.st.bytesLista / 1048576).toFixed(1), err: t.errores };
    console.log(`   ${v}: ${t.st.getsLista} descargas de la lista · ${A[v].mb} MB`);
    await t.ctx.close();
  }
  check(A.m2.gets === 1, `m2 descarga la lista 1 vez (al abrir) en lugar de ${A.m1.gets} (m1)`);
  const porHoraM1 = (A.m1.mb / 45 * 3600 / 1024).toFixed(1);
  console.log(`   Proyección m1 a ese ritmo: ~${porHoraM1} GB por hora por teléfono · m2: ≤ 12 descargas por hora`);

  // ── B) Señal débil: la lista tarda 20 s en bajar, sin nada pendiente ────
  console.log('\nB) Señal débil: la lista tarda 20 s en descargarse y no hay nada pendiente');
  for (const [v, url] of [['m1', URL_M1], ['m2', URL_M2]]) {
    const t = await abrir(b, url, [{ ...PLANTILLA, folio: 'IU-SERVIDOR-1' }]);
    await dormir(4000);
    if (v === 'm2') await t.pg.evaluate(() => { window.__iu.intervaloCampo = 0; });   // forzar la descarga para probar los 60 s
    t.st.retraso = 20000; t.st.version++;
    const vistos = new Set();
    for (let i = 0; i < 32; i++) { vistos.add(await t.estado()); await dormir(1000); }
    const malos = [...vistos].filter(x => /Sin conexión|Señal débil|Sin señal|error/.test(x));
    console.log(`   ${v}: avisos vistos → ${JSON.stringify([...vistos])}`);
    if (v === 'm1') check(malos.length > 0, 'm1 muestra "Sin conexión" aunque no falte nada por enviar (reproduce la falla)');
    else check(malos.length === 0, 'm2 no muestra "Sin conexión": espera hasta 60 s y no hay pendientes');
    await t.ctx.close();
  }

  // ── C) Un reporte rechazado por el servidor no debe bloquear a los demás ─
  console.log('\nC) Dos reportes pendientes; el servidor rechaza el primero (error 400)');
  const ahora = new Date().toISOString();
  const locales = ['IU-PRUEBA-A', 'IU-PRUEBA-B'].map(f => ({ ...PLANTILLA, folio: f, funcionario: 'Prueba', inicio: ahora, fin: ahora }));
  const preparar = { fn: ({ locales }) => {
    if (sessionStorage.getItem('sembrado')) return;
    sessionStorage.setItem('sembrado', '1');
    localStorage.setItem('sobse_iu_incidencias', JSON.stringify(locales));
    localStorage.setItem('sobse_iu_pendientes', JSON.stringify(locales.map(r => r.folio)));
    localStorage.setItem('sobse_iu_demo_version', 'sobse-6');
  }, arg: { locales } };
  for (const [v, url] of [['m1', URL_M1], ['m2', URL_M2]]) {
    const t = await abrir(b, url, [{ ...PLANTILLA, folio: 'IU-SERVIDOR-1' }], preparar);
    t.st.rechazar.add('IU-PRUEBA-A');
    await dormir(20000);
    const llegoB = t.st.puts.some(r => r.folio === 'IU-PRUEBA-B');
    const est = await t.estado();
    console.log(`   ${v}: llegó B = ${llegoB} · aviso = "${est}"`);
    if (v === 'm1') check(!llegoB, 'm1: el reporte rechazado bloquea al siguiente (reproduce la falla)');
    else {
      check(llegoB, 'm2: el reporte B llega aunque A sea rechazado');
      check(/1 sin enviar · error del servidor/.test(est), `m2: el aviso dice qué pasa: "${est}"`);
      let dialogo = '';
      t.pg.once('dialog', d => { dialogo = d.message(); d.dismiss(); });
      await t.pg.locator('[role=status]').first().click(); await dormir(800);
      console.log('   --- detalle al tocar el aviso ---\n' + dialogo.split('\n').map(l => '   ' + l).join('\n'));
      check(/enviar reporte IU-PRUEBA-A/.test(dialogo) && /rechazó la petición \(400\)/.test(dialogo), 'm2: al tocar el aviso se ve qué reporte falló y por qué');
      await t.pg.screenshot({ path: S + '/m2_aviso_error.png' });
    }
    if (t.errores.length) console.log('   errores JS:', t.errores);
    await t.ctx.close();
  }

  const mal = resultados.filter(r => !r[0]).length;
  console.log(`\nRESULTADO: ${resultados.length - mal} correctas, ${mal} fallidas`);
  await b.close();
})().catch(e => { console.error('FALLO:', e); process.exit(1); });
