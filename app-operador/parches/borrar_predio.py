"""Borra (oculta) todos los registros de uno o varios predios para poder subir de nuevo su carpeta completa.
Uso: python3 -I borrar_predio.py "Merced 2000" "Estacionamiento mina" [--aplicar]
- Respaldo completo del servidor en ~/Documents/gael-respaldos/ antes de cambiar nada.
- No hay DELETE en la API: se marcan DEMO (la app los oculta y los celulares no los reenvían) y se guarda `eliminado`.
- Se cambia importacion.id a «eliminado-…» para que «Subir carpeta» no los tome como «ya cargadas».
- Para deshacer: volver a subir el respaldo con /reportes/lote."""
import json, os, sys, time, unicodedata, urllib.request, datetime as dt
API = 'https://srv1574556.hstgr.cloud/incidencias-urbanas/api'
def pedir(ruta, datos=None):
    req = urllib.request.Request(API + ruta, data=None if datos is None else json.dumps(datos).encode(), method='GET' if datos is None else 'POST', headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as r: return json.loads(r.read())
n = lambda s: ' '.join(unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().lower().split())
his = lambda r: r['folio'].startswith('HIS-') or r.get('dispositivo') == 'GAEL-HISTORICO'
predio = lambda r: r.get('predio') or ('Merced 2000' if his(r) else '')
nombres = {n(x) for x in sys.argv[1:] if not x.startswith('--')}
todos = pedir('/reportes')['reportes']; ahora = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
sel = [r for r in todos if n(predio(r)) in nombres and r.get('dispositivo') != 'DEMO']
import collections; print('a borrar', len(sel), dict(collections.Counter(predio(r) for r in sel)))
if '--aplicar' not in sys.argv: print('ENSAYO: no se cambió nada.'); sys.exit()
resp = os.path.expanduser(f'~/Documents/gael-respaldos/servidor_antes_de_borrar_predios_{time.strftime("%Y%m%d_%H%M%S")}.json')
json.dump({'reportes': todos}, open(resp, 'w', encoding='utf-8'), ensure_ascii=False); print('respaldo', resp)
out = []
for r in sel:
    imp = r.get('importacion') or {}
    idv = imp.get('id') or r['folio'][-4:]
    out.append({**r, 'dispositivo': 'DEMO', 'eliminado': {'fecha': ahora, 'por': 'Área de control (a petición de Diagnósticos Urbanos, para volver a subir la carpeta completa)', 'dispositivo_original': r.get('dispositivo'), 'predio': predio(r)},
                'importacion': {**imp, 'id': f'eliminado-{idv}', 'id_original': imp.get('id')}})
for i in range(0, len(out), 200): pedir('/reportes/lote', {'reportes': out[i:i + 200], 'reemplazarDemo': False}); print('  lote', i // 200 + 1, 'ok'); time.sleep(1)
d = pedir('/reportes')['reportes']; F = {r['folio']: r for r in d}
print('servidor', len(todos), '→', len(d), '· perdidos', sum(r['folio'] not in F for r in todos), '· siguen visibles de esos predios', sum(1 for r in d if n(predio(r)) in nombres and r.get('dispositivo') != 'DEMO'))
