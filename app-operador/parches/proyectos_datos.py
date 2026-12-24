"""Aplica en el servidor lo pedido en «PROYECTOS SDU.pdf» (Geomática, 23/12/2026):
1) Metro San Joaquín: oculta (DEMO, borrado seguro) los registros de campo del 02-12-2026 al 15-12-2026 (zona Miguel Hidalgo).
2) PRI Comité: asigna proyecto «predios» / subproyecto «PRI Comité» a los registros de campo del 16-12-2026 a hoy en la zona del PRI.
La fecha se toma del folio (hora local del celular). Sin --aplicar solo muestra lo que haría.
Respaldo completo del servidor en ~/Documents/gael-respaldos/ antes de cambiar nada. Para deshacer: subir el respaldo con /reportes/lote.
Uso: python3 -I proyectos_datos.py [--aplicar]"""
import json, os, sys, time, collections, urllib.request, datetime as dt
API = 'https://srv1574556.hstgr.cloud/incidencias-urbanas/api'
def pedir(ruta, datos=None):
    req = urllib.request.Request(API + ruta, data=None if datos is None else json.dumps(datos).encode(), method='GET' if datos is None else 'POST', headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as r: return json.loads(r.read())
def partes(r):
    p = (r.get('folio') or '').split('-')
    return (p[1], p[2]) if len(p) >= 4 and p[2].isdigit() else ('', '')
def en_caja(r, la0, la1, lo0, lo1):
    u = r.get('ubicacion') or {}; la, lo = u.get('latitud'), u.get('longitud')
    return bool(la and lo) and la0 <= la <= la1 and lo0 <= lo <= lo1
campo = lambda r: r.get('dispositivo') == 'SOBSE-CAMPO' and not r.get('predio')
todos = pedir('/reportes')['reportes']; ahora = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
sj = [r for r in todos if campo(r) and partes(r)[0] == 'MHI' and '20261202' <= partes(r)[1] <= '20261215' and en_caja(r, 19.43, 19.46, -99.21, -99.17)]
pri = [r for r in todos if campo(r) and partes(r)[1] >= '20261216' and partes(r)[0] in ('MCO', 'TLP') and en_caja(r, 19.29, 19.33, -99.25, -99.20) and r.get('subproyecto') != 'PRI Comité']
fuera = [r for r in todos if campo(r) and partes(r)[1] >= '20261202' and r not in sj and r not in pri and r.get('subproyecto') != 'PRI Comité']
print('Metro San Joaquín a ocultar:', len(sj), dict(sorted(collections.Counter(partes(r)[1] for r in sj).items())))
print('PRI Comité a asignar:', len(pri), dict(sorted(collections.Counter(partes(r)[1] for r in pri).items())))
print('Campo desde 02-12 que NO se toca:', len(fuera), dict(collections.Counter((partes(r)[1], partes(r)[0], r.get('colonia_nombre')) for r in fuera)))
if '--aplicar' not in sys.argv: print('ENSAYO: no se cambió nada.'); sys.exit()
resp = os.path.expanduser(f'~/Documents/gael-respaldos/servidor_antes_de_proyectos_{time.strftime("%Y%m%d_%H%M%S")}.json')
os.makedirs(os.path.dirname(resp), exist_ok=True)
json.dump({'reportes': todos}, open(resp, 'w', encoding='utf-8'), ensure_ascii=False); print('respaldo', resp)
out = [{**r, 'dispositivo': 'DEMO', 'eliminado': {'fecha': ahora, 'por': 'Área de control (a petición de Geomática: piloto Metro San Joaquín 02-12 al 15-12-2026)', 'dispositivo_original': r.get('dispositivo'), 'predio': 'Metro San Joaquín'}} for r in sj]
out += [{**r, 'proyecto': 'predios', 'subproyecto': 'PRI Comité'} for r in pri]
for i in range(0, len(out), 200): pedir('/reportes/lote', {'reportes': out[i:i + 200], 'reemplazarDemo': False}); print('  lote', i // 200 + 1, 'ok'); time.sleep(1)
d = pedir('/reportes')['reportes']; F = {r['folio']: r for r in d}
print('servidor', len(todos), '→', len(d), '· perdidos', sum(r['folio'] not in F for r in todos))
print('San Joaquín ocultos', sum(1 for r in sj if F.get(r['folio'], {}).get('dispositivo') == 'DEMO'), 'de', len(sj))
print('PRI asignados', sum(1 for r in pri if F.get(r['folio'], {}).get('subproyecto') == 'PRI Comité'), 'de', len(pri))
