"""Sube a la app los reportes de Puentes y Gasas CEGREP (salida de cegrep_a_app.py), en lotes, con respaldo previo.
Uso: python3 -I subir_cegrep.py <cegrep_reportes.json>
- Guarda el servidor completo en ~/Documents/gael-respaldos/ antes de subir.
- Solo sube los folios que no existen todavía (no pisa ediciones hechas después en el Área de control)."""
import json, os, sys, time, urllib.request
API = 'https://srv1574556.hstgr.cloud/incidencias-urbanas/api'
def pedir(ruta, datos=None):
    req = urllib.request.Request(API + ruta, data=None if datos is None else json.dumps(datos).encode(), method='GET' if datos is None else 'POST', headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r: return json.loads(r.read())
R = json.load(open(sys.argv[1], encoding='utf-8'))
antes = pedir('/reportes')['reportes']
resp = os.path.expanduser(f'~/Documents/gael-respaldos/servidor_antes_de_cegrep_{time.strftime("%Y%m%d_%H%M%S")}.json')
json.dump({'reportes': antes}, open(resp, 'w', encoding='utf-8'), ensure_ascii=False); print('respaldo', resp, len(antes))
ya = {r['folio'] for r in antes}; nuevos = [r for r in R if r['folio'] not in ya]; print('por subir', len(nuevos), 'de', len(R))
for i in range(0, len(nuevos), 200):
    pedir('/reportes/lote', {'reportes': nuevos[i:i + 200], 'reemplazarDemo': False}); print('  lote', i // 200 + 1, 'ok'); time.sleep(1)
despues = pedir('/reportes')['reportes']; f = {r['folio'] for r in despues}
print('servidor', len(antes), '→', len(despues), '· faltan', sum(r['folio'] not in f for r in R), '· perdidos', sum(r['folio'] not in f for r in antes))
