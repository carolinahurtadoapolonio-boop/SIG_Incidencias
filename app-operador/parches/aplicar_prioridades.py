"""Aplica prioridades_catalogo.json a los reportes que ya están en el servidor.
Uso: python3 -I aplicar_prioridades.py            → ensayo: solo cuenta, no cambia nada
     python3 -I aplicar_prioridades.py --aplicar  → respaldo en ~/Documents/gael-respaldos/ y sube los cambios en lotes
- Concepto anterior → actual (p. ej. Daño físico → Daño estructural). Prioridad del catálogo (varios diagnósticos: la mayor).
- Lo que no está en la tabla no se toca. No toca los DEMO. Cada reporte cambiado lleva una línea en su bitácora."""
import json, os, sys, time, collections, datetime as dt, urllib.request
API = 'https://srv1574556.hstgr.cloud/incidencias-urbanas/api'
P = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'prioridades_catalogo.json'), encoding='utf-8'))
PR, LEG, ORD = P['prioridad'], P['legado'], {'inminente': 3, 'alto': 2, 'medio': 1, 'bajo': 0}
CLAVE = {'inminente': 'P1', 'alto': 'P2', 'medio': 'P2', 'bajo': 'P3'}
def pedir(ruta, datos=None):
    req = urllib.request.Request(API + ruta, data=None if datos is None else json.dumps(datos).encode(), method='GET' if datos is None else 'POST', headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as r: return json.loads(r.read())
def etq(d): return (d or '—').split('__')[-1].replace('_', ' ')
antes = pedir('/reportes')['reportes']; cambios, resumen = [], collections.Counter()
for r in antes:
    if r.get('dispositivo') == 'DEMO': continue
    n, det = dict(r), []
    if r.get('dano') in LEG: n['dano'] = LEG[r['dano']]; det.append(f"{etq(r['dano'])} → {etq(n['dano'])}")
    if any(d in LEG for d in r.get('danos_adicionales') or []): n['danos_adicionales'] = list(dict.fromkeys(LEG.get(d, d) for d in r['danos_adicionales']))
    pr = None
    for d in [n.get('dano'), *(n.get('danos_adicionales') or [])]:
        p = PR.get(d)
        if p and (pr is None or ORD[p] > ORD[pr]): pr = p
    if pr and pr != (r.get('nivel_riesgo') or 'bajo'):
        n['nivel_riesgo'] = pr; det.append(f"{CLAVE.get(r.get('nivel_riesgo') or 'bajo', 'P3')} → {CLAVE[pr]}")
        abierto = (r.get('atencion') or {}).get('estado') not in ('cerrado',)
        resumen[(CLAVE.get(r.get('nivel_riesgo') or 'bajo', 'P3'), CLAVE[pr], 'abierto' if abierto else 'cerrado')] += 1
    if det or n.get('danos_adicionales') != r.get('danos_adicionales'):
        at = dict(n.get('atencion') or {}); at['bitacora'] = [*(at.get('bitacora') or []), {'fecha': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z'), 'rol': 'despachador', 'usuario': 'Área de control', 'accion': 'Concepto y prioridad según el catálogo de Diagnósticos Urbanos', 'detalle': ' · '.join(det) or 'Diagnósticos adicionales actualizados'}]
        if n.get('atencion'): n['atencion'] = at
        cambios.append(n)
print('reportes en el servidor', len(antes), '· a cambiar', len(cambios), '· conceptos migrados', sum(1 for r in antes if r.get('dano') in LEG and r.get('dispositivo') != 'DEMO'))
for (a, b, e), c in sorted(resumen.items()): print(f'  {a} → {b} ({e}): {c}')
if '--aplicar' not in sys.argv: print('ENSAYO: no se cambió nada. Para aplicar: --aplicar'); sys.exit()
resp = os.path.expanduser(f'~/Documents/gael-respaldos/servidor_antes_de_prioridades_{time.strftime("%Y%m%d_%H%M%S")}.json')
json.dump({'reportes': antes}, open(resp, 'w', encoding='utf-8'), ensure_ascii=False); print('respaldo', resp)
for i in range(0, len(cambios), 200): pedir('/reportes/lote', {'reportes': cambios[i:i + 200], 'reemplazarDemo': False}); print('  lote', i // 200 + 1, 'ok'); time.sleep(1)
desp = {r['folio']: r for r in pedir('/reportes')['reportes']}
print('servidor', len(antes), '→', len(desp), '· perdidos', sum(r['folio'] not in desp for r in antes), '· sin aplicar', sum(desp.get(c['folio'], {}).get('nivel_riesgo') != c.get('nivel_riesgo') or desp.get(c['folio'], {}).get('dano') != c.get('dano') for c in cambios))
