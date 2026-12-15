// Servidor falso para probar la app sin tocar producción.
// Intercepta https://srv1574556.hstgr.cloud/incidencias-urbanas/api/* dentro de Playwright.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

function crearMock(reportesIniciales = []) {
  const st = { version: 1, reportes: [...reportesIniciales], caido: false, log: [], fotos: 0, puts: [] };
  async function manejar(route) {
    const req = route.request();
    const url = new URL(req.url());
    const ruta = url.pathname.replace(/^.*\/api/, '');
    const m = req.method();
    if (st.caido) { st.log.push(`${m} ${ruta} → CAÍDO`); return route.abort('connectionrefused'); }
    st.log.push(`${m} ${ruta}`);
    const json = (o, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o), headers: { 'Access-Control-Allow-Origin': '*' } });
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,PUT', 'Access-Control-Allow-Headers': 'Content-Type' } });
    if (ruta === '/version') return json({ version: st.version });
    if (ruta === '/reportes' && m === 'GET') return json({ version: st.version, reportes: st.reportes, eliminados: [] });
    if (ruta.startsWith('/reportes/') && m === 'PUT') {
      const r = JSON.parse(req.postData() || '{}');
      st.puts.push(r);
      st.reportes = [r, ...st.reportes.filter(x => x.folio !== r.folio)];
      st.version++;
      return json({ ok: true });
    }
    if (ruta === '/reportes/lote' && m === 'POST') {
      const { reportes = [] } = JSON.parse(req.postData() || '{}');
      reportes.forEach(r => { st.reportes = [r, ...st.reportes.filter(x => x.folio !== r.folio)]; });
      st.version++;
      return json({ ok: true });
    }
    if (ruta === '/evidencias' && m === 'POST') { st.fotos++; return json({ url: `api/evidencias/prueba-${st.fotos}.jpg` }); }
    if (ruta.startsWith('/evidencias/') && m === 'GET') return route.fulfill({ status: 200, contentType: 'image/png', body: PNG });
    return json({ error: 'no existe en mock' }, 404);
  }
  return { st, manejar };
}
module.exports = { crearMock };
