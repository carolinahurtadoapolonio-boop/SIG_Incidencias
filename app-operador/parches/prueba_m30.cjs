// m30: «Canalizado a» en Editar información (Área de control). Requiere lista.json.
const { chromium } = require('playwright-core'); const fs = require('fs'); const { crearMock } = require('./mock_api.cjs');
const L = JSON.parse(fs.readFileSync(__dirname + '/lista.json')).reportes.filter(r => r.dispositivo !== 'DEMO');
const U = process.argv[2], z = ms => new Promise(r => setTimeout(r, ms)); let ok = 0, mal = 0; const ver = (n, c, d = '') => { c ? ok++ : mal++; console.log(c ? '✓' : '✗', n, d); };
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  const m = crearMock(JSON.parse(JSON.stringify(L))); await ctx.route(/srv1574556/, m.manejar);
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', e => err.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.goto(U + '#/despacho'); await z(6000);
  const panel = pg.locator('[role=dialog]');
  const canal = () => panel.locator('label', { hasText: /^Canalizado a/ }).locator('select');
  const ultimo = f => m.st.puts.filter(r => r.folio === f).slice(-1)[0];
  const editar = async (valor, otra) => { await panel.getByRole('button', { name: 'Editar información' }).click(); await z(500); await canal().selectOption(valor); if (otra) { await z(200); await panel.getByPlaceholder('Escriba el área').fill(otra); } await panel.getByRole('button', { name: 'Guardar cambios' }).click(); await z(2500); };
  // 1) Reporte sin atender y sin canalizar
  await pg.getByRole('radiogroup', { name: 'Origen o proyecto' }).getByRole('radio', { name: /^App de campo/ }).click(); await z(600); await pg.getByRole('tab', { name: /^Sin atender/ }).click(); await z(800);
  await pg.locator('aside[aria-label="Lista de reportes"] button[type=button]').first().click(); await z(1500);
  const f1 = ((await panel.innerText()).match(/IU-[A-Z]+-\d{8}-[A-Z0-9]+/) || [])[0];
  await panel.getByRole('button', { name: 'Editar información' }).click(); await z(500);
  ver('Campo «Canalizado a» en el formulario', await canal().count() === 1, `folio ${f1}`);
  ver('Empieza en «Sin canalizar»', await canal().inputValue() === '');
  const opc = await canal().locator('option').allTextContents(); ver('Ofrece las áreas y «Otra área…»', opc.includes('Puentes y Gasas') && opc.includes('DGOIV') && opc.includes('Otra área…'), opc.length + ' opciones');
  await pg.screenshot({ path: __dirname + '/m30_form.png' }); await panel.getByRole('button', { name: 'Cancelar' }).click(); await z(300);
  await editar('DGOIV'); let r = ultimo(f1);
  ver('Canaliza a DGOIV', r && r.atencion.canalizaciones.length === 1 && r.atencion.canalizaciones[0].instancia === 'DGOIV' && r.atencion.estado === 'canalizado', JSON.stringify(r?.atencion?.canalizaciones));
  ver('Bitácora «Canalizó a DGOIV»', r.atencion.bitacora.slice(-1)[0].accion === 'Canalizó a DGOIV');
  ver('No agrega «Editó la información» vacío', !r.atencion.bitacora.some(e => e.accion === 'Editó la información' && !e.detalle));
  ver('Se ve «Canalizada a: DGOIV» en el panel', /Canalizada a:\s*DGOIV/.test(await panel.innerText()));
  await editar('__otra', 'Dirección de Prueba'); r = ultimo(f1);
  ver('Cambia a otra área (corrige, no duplica)', r.atencion.canalizaciones.length === 1 && r.atencion.canalizaciones[0].instancia === 'Dirección de Prueba' && r.atencion.canalizaciones[0].corregida_de === 'DGOIV', JSON.stringify(r.atencion.canalizaciones));
  ver('Bitácora del cambio', r.atencion.bitacora.slice(-1)[0].accion === 'Cambió la canalización: DGOIV → Dirección de Prueba');
  await panel.getByRole('button', { name: 'Editar información' }).click(); await z(500);
  ver('Al reabrir muestra el área actual', await canal().inputValue() === 'Dirección de Prueba'); await panel.getByRole('button', { name: 'Cancelar' }).click(); await z(300);
  await editar(''); r = ultimo(f1);
  ver('Quitar la canalización regresa a Sin atender', r.atencion.canalizaciones.length === 0 && r.atencion.estado === 'nuevo', r.atencion.estado);
  // 2) editar solo la descripción no toca la canalización
  await editar('CFE'); const n0 = m.st.puts.length;
  await panel.getByRole('button', { name: 'Editar información' }).click(); await z(500); await panel.locator('textarea').fill('Prueba de descripción m30'); await panel.getByRole('button', { name: 'Guardar cambios' }).click(); await z(2500); r = ultimo(f1);
  ver('Editar otra cosa conserva la canalización', m.st.puts.length > n0 && r.descripcion === 'Prueba de descripción m30' && r.atencion.canalizaciones[0]?.instancia === 'CFE' && r.atencion.estado === 'canalizado');
  // 3) inventario (cerrado): se canaliza sin reabrir
  await panel.getByRole('button', { name: /^Volver/ }).click(); await z(500);
  await pg.getByRole('tab', { name: /^Todas/ }).click(); await pg.getByLabel(/^Diagnóstico/).first().selectOption({ label: await pg.getByLabel(/^Diagnóstico/).first().locator('option', { hasText: /Existente/ }).first().textContent() }).catch(() => {}); await z(800);
  const inv = L.find(x => x.atencion?.motivo_cierre === 'inventario' && x.foto_panoramica && !x.predio);
  await pg.goto(U + '#/despacho/' + encodeURIComponent(inv.folio)); await z(3000);
  await editar('DGSUS'); r = ultimo(inv.folio);
  ver('Inventario: queda cerrado con la canalización', r && r.atencion.estado === 'cerrado' && r.atencion.canalizaciones.slice(-1)[0].instancia === 'DGSUS', r?.atencion?.estado);
  ver('Sin errores JS', !err.length, JSON.stringify(err)); console.log(`\n${ok} bien, ${mal} mal`); await b.close();
})();
