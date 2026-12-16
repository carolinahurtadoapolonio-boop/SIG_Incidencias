"""Sube el histórico GAEL (gael_historico.json) al servidor de Incidencias Urbanas.

Uso (desde la raíz del repositorio):
  python3 -I historico-gael/subir_gael.py --respaldo           solo descarga un respaldo del servidor
  python3 -I historico-gael/subir_gael.py --prueba 3           sube 3 registros para revisar
  python3 -I historico-gael/subir_gael.py --todo               sube todo lo que falte

- Antes de subir guarda un respaldo completo de GET /reportes en ~/Documents/gael-respaldos/.
- Las fotos se reducen a 1280 px (JPEG 72) como en la app y se suben a /evidencias.
- Los reportes van en lotes a /reportes/lote; el folio es fijo, así que repetir la carga no duplica.
- historico-gael/subidos.json guarda lo ya subido: si se corta, se vuelve a correr y sigue donde iba."""
import argparse, json, os, subprocess, sys, tempfile, time, urllib.request, datetime as dt

API = os.environ.get('IU_API', 'https://srv1574556.hstgr.cloud/incidencias-urbanas/api')
AQUI = os.path.dirname(os.path.abspath(__file__))
FOTOS = os.path.expanduser('~/Desktop/incidencias-v2')          # el visor con data/merced-2000/fotos
LOG = os.path.join(AQUI, 'subidos.json')
RESP = os.path.expanduser('~/Documents/gael-respaldos')

def pedir(metodo, ruta, cuerpo=None, tipo='application/json', espera=120):
    req = urllib.request.Request(API + ruta, data=cuerpo, method=metodo, headers={'Content-Type': tipo} if cuerpo is not None else {})
    with urllib.request.urlopen(req, timeout=espera) as r:
        return json.loads(r.read() or b'{}')

def respaldo():
    os.makedirs(RESP, exist_ok=True)
    datos = pedir('GET', '/reportes')
    f = os.path.join(RESP, f'servidor_{dt.datetime.now():%Y%m%d_%H%M%S}.json')
    json.dump(datos, open(f, 'w', encoding='utf-8'), ensure_ascii=False)
    print(f'Respaldo: {len(datos["reportes"])} reportes · versión {datos["version"]} → {f}')
    return datos

def foto(local):
    ruta = os.path.join(FOTOS, local)
    if not os.path.exists(ruta): return ''
    with tempfile.TemporaryDirectory() as tmp:
        out = os.path.join(tmp, 'f.jpg')
        subprocess.run(['sips', '-Z', '1280', '-s', 'format', 'jpeg', '-s', 'formatOptions', '72', ruta, '--out', out], check=True, capture_output=True)
        return pedir('POST', '/evidencias', open(out, 'rb').read(), 'image/jpeg', 180)['url']

def main():
    a = argparse.ArgumentParser(); g = a.add_mutually_exclusive_group(required=True)
    g.add_argument('--respaldo', action='store_true'); g.add_argument('--prueba', type=int); g.add_argument('--todo', action='store_true')
    a.add_argument('--lote', type=int, default=150)
    o = a.parse_args()
    antes = respaldo()
    if o.respaldo: return
    R = json.load(open(os.path.join(AQUI, 'gael_historico.json'), encoding='utf-8'))
    hecho = json.load(open(LOG)) if os.path.exists(LOG) else {}
    pendientes = [r for r in R if r['folio'] not in hecho]
    if o.prueba: pendientes = pendientes[:o.prueba]
    print(f'Por subir: {len(pendientes)} de {len(R)} (ya subidos: {len(hecho)})')
    lote, t0 = [], time.time()
    def enviar():
        if not lote: return
        pedir('POST', '/reportes/lote', json.dumps({'reportes': [x for x, _ in lote], 'reemplazarDemo': False}, ensure_ascii=False).encode(), espera=120)
        for x, url in lote: hecho[x['folio']] = url
        json.dump(hecho, open(LOG, 'w'), indent=0)
        lote.clear()
    for i, r in enumerate(pendientes, 1):
        r = dict(r); local = r.pop('_foto_local', None)
        url = foto(local) if local else ''
        r['foto_panoramica'] = url
        lote.append((r, url))
        if len(lote) >= o.lote: enviar()
        if i % 25 == 0 or i == len(pendientes):
            print(f'  {i}/{len(pendientes)} · {time.time() - t0:.0f} s', flush=True)
    enviar()
    despues = pedir('GET', '/reportes')
    folios = {x['folio'] for x in despues['reportes']}
    faltan = [f for f in hecho if f not in folios]
    print(f'Servidor: {len(antes["reportes"])} → {len(despues["reportes"])} reportes · históricos en el servidor: {sum(f.startswith("HIS-") for f in folios)} · faltan: {len(faltan)}')
    if faltan: print('  NO aparecen:', faltan[:10]); sys.exit(1)

if __name__ == '__main__':
    main()
