// m41: WhatsApp con tarjeta-imagen (P1, atendida, recordatorio).
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const L = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.filter(r => r.dispositivo !== 'DEMO');
const U = process.argv[2], z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
const base = L.find(r => r.foto_panoramica && !r.predio && r.dispositivo === 'SOBSE-CAMPO' && r.atencion);
const hoy = new Date().toISOString(), hace = d => new Date(Date.now() - d * 864e5).toISOString();
const mk = (folio, extra, at) => { const r = JSON.parse(JSON.stringify(base)); delete r.estatus; Object.assign(r, { folio, inicio: hoy, fin: hoy, proyecto: 'predios', subproyecto: 'PRI Comité', ...extra }); r.atencion = { canalizaciones: [], bitacora: [], ...at }; return r; };
const p1 = mk('DU-MCO-20261223-TARJ1', { nivel_riesgo: 'inminente' }, { estado: 'nuevo' });
const at = mk('DU-MCO-20261223-TARJA', { nivel_riesgo: 'alto' }, { estado: 'cerrado', cerrado_en: hoy, motivo_cierre: 'atendido_instancia', atendio: { area: 'DGOIV', nombre: 'Ing. Prueba', comentario: 'Se rellenó el bache y se compactó', fotos: [base.foto_panoramica], fecha: hoy } });
const ve = mk('DU-MCO-20261223-TARJV', { nivel_riesgo: 'alto' }, { estado: 'canalizado', canalizaciones: [{ instancia: 'DGOIV', estado: 'enviada', enviada_en: hace(6) }] });
const INIT = () => { window.__abiertas = []; window.open = u => { window.__abiertas.push(u); return null; }; window.__comp = []; navigator.canShare = () => true; navigator.share = async d => { const f = (d.files || [])[0]; const url = f ? await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); }) : null; window.__comp.push({ text: d.text, name: f?.name, type: f?.type, size: f?.size, url }); }; };
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }); const err = [];
  const m = crearMock(JSON.parse(JSON.stringify([p1, at, ve, ...L])));
  const cel = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); await cel.route(/srv1574556/, m.manejar); await cel.route(/tile|openstreetmap/, r => r.abort()); await cel.addInitScript(INIT);
  const compartir = async (folio, boton, nombre) => {
    const p = await cel.newPage(); p.on('pageerror', e => err.push(e.message)); await p.goto(U + '#/despacho/' + folio); await z(6000);
    if (boton === 'atendida') { await p.goto(U + '#/atender/' + folio); await p.reload(); await z(5000); }
    const btn = p.locator('[data-tarjeta]').first();
    await p.waitForFunction(() => document.querySelector('[data-tarjeta]')?.dataset.tarjeta === 'si', null, { timeout: 15000 }).catch(() => {});
    const lista = await btn.getAttribute('data-tarjeta'); await btn.click(); await z(1500);
    const c = (await p.evaluate(() => window.__comp))[0] || {};
    if (c.url) fs.writeFileSync(__dirname + `/m41_${nombre}.jpg`, Buffer.from(c.url.split(',')[1], 'base64'));
    await p.close(); return { lista, ...c };
  };
  let c = await compartir(p1.folio, 'p1', 'p1');
  console.log('---- texto P1 ----\n' + c.text + '\n------------------');
  ver('P1: comparte una imagen (tarjeta JPG)', c.lista === 'si' && c.type === 'image/jpeg' && /reporte-DU-MCO-20261223-TARJ1\.jpg/.test(c.name) && c.size > 50000, `${c.name} ${c.size}`);
  ver('P1: texto corto con prioridad, folio y enlaces', /^⛔ \*P1 · Riesgo inmediato\* · .+\n#️⃣ DU-MCO-20261223-TARJ1\n\n▶️ Ver Google Maps: .+\n▶️ Ver PDF: .+\n▶️ Atender: .+$/u.test(c.text || ''));
  c = await compartir(ve.folio, 'rec', 'recordatorio');
  ver('Recordatorio: tarjeta-imagen + texto corto', c.type === 'image/jpeg' && /Recordatorio · canalización sin atender/.test(c.text || ''), c.text?.split('\n')[0]);
  c = await compartir(at.folio, 'atendida', 'atendida');
  ver('Atendida: tarjeta-imagen + texto corto', c.type === 'image/jpeg' && /^✅ \*Incidencia atendida\*/.test(c.text || ''), c.text?.split('\n')[0]);
  // computadora: la imagen va al portapapeles
  const pc = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] }); await pc.route(/srv1574556/, m.manejar); await pc.route(/tile|openstreetmap/, r => r.abort());
  await pc.addInitScript(() => { window.__abiertas = []; window.open = u => { window.__abiertas.push(u); return null; }; });
  const pg = await pc.newPage(); pg.on('pageerror', e => err.push(e.message)); await pg.goto(U + '#/despacho/' + p1.folio); await z(6000);
  await pg.waitForFunction(() => document.querySelector('[data-tarjeta]')?.dataset.tarjeta === 'si', null, { timeout: 15000 }).catch(() => {});
  await pg.locator('[data-tarjeta]').first().click(); await z(1200);
  const tipos = await pg.evaluate(async () => { const it = await navigator.clipboard.read(); const b = await it[0].getType('image/png'); const im = await createImageBitmap(b); return [it.flatMap(i => i.types), im.width, im.height]; }).catch(e => 'error ' + e.message);
  const ab = await pg.evaluate(() => window.__abiertas); const txt = decodeURIComponent((ab[0] || '').split('?text=')[1] || '');
  ver('Computadora: tarjeta 1080×1350 copiada y WhatsApp Web con el texto corto', Array.isArray(tipos) && tipos[1] === 1080 && tipos[2] === 1350 && /^⛔ \*P1/.test(txt), JSON.stringify(tipos));
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
