"""Devuelve a los reportes capturados en la app de campo (SOBSE-CAMPO) la prioridad que puso la cuadrilla,
tomándola del respaldo previo a aplicar_prioridades.py. El concepto homologado (p. ej. Daño físico → Daño estructural) se queda.
Uso: python3 -I restaurar_prioridad_campo.py <respaldo.json> [--aplicar]
- Solo toca los que aún tienen la prioridad que puso el catálogo (si alguien la cambió después a mano, se respeta).
- En la bitácora, la línea «Concepto y prioridad según el catálogo…» se quita, o se deja solo con el cambio de concepto."""
import json, os, re, sys, time, urllib.request
API = 'https://srv1574556.hstgr.cloud/incidencias-urbanas/api'
P = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'prioridades_catalogo.json'), encoding='utf-8'))
def pedir(ruta, datos=None):
    req = urllib.request.Request(API + ruta, data=None if datos is None else json.dumps(datos).encode(), method='GET' if datos is None else 'POST', headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as r: return json.loads(r.read())
ANT = {r['folio']: r for r in json.load(open(sys.argv[1], encoding='utf-8'))['reportes']}
ahora = pedir('/reportes')['reportes']; cambios, respetados = [], 0
ACC = 'Concepto y prioridad según el catálogo de Diagnósticos Urbanos'
for r in ahora:
    a = ANT.get(r['folio'])
    if not a or r.get('dispositivo') != 'SOBSE-CAMPO': continue
    p0, p1 = a.get('nivel_riesgo') or 'bajo', r.get('nivel_riesgo') or 'bajo'
    bit = (r.get('atencion') or {}).get('bitacora') or []
    mia = [i for i, b in enumerate(bit) if b.get('accion') == ACC]
    if p0 == p1 or not mia: continue
    if p1 != P['prioridad'].get(r.get('dano')) and not any(P['prioridad'].get(d) == p1 for d in r.get('danos_adicionales') or []): respetados += 1; continue
    n = dict(r); n['nivel_riesgo'] = p0; b2 = list(bit); i = mia[-1]
    concepto = [x for x in b2[i].get('detalle', '').split(' · ') if '→' in x and not re.fullmatch(r'P\d → P\d', x)]
    if concepto: b2[i] = {**b2[i], 'accion': 'Concepto según el catálogo de Diagnósticos Urbanos', 'detalle': ' · '.join(concepto)}
    else: b2.pop(i)
    n['atencion'] = {**r['atencion'], 'bitacora': b2}; cambios.append(n)
print('reportes de campo a restaurar', len(cambios), '· respetados (cambiados a mano después)', respetados)
if '--aplicar' not in sys.argv: print('ENSAYO: no se cambió nada.'); sys.exit()
resp = os.path.expanduser(f'~/Documents/gael-respaldos/servidor_antes_de_restaurar_campo_{time.strftime("%Y%m%d_%H%M%S")}.json')
json.dump({'reportes': ahora}, open(resp, 'w', encoding='utf-8'), ensure_ascii=False); print('respaldo', resp)
for i in range(0, len(cambios), 200): pedir('/reportes/lote', {'reportes': cambios[i:i + 200], 'reemplazarDemo': False}); print('  lote', i // 200 + 1, 'ok'); time.sleep(1)
d = {r['folio']: r for r in pedir('/reportes')['reportes']}
print('servidor', len(ahora), '→', len(d), '· perdidos', sum(r['folio'] not in d for r in ahora), '· con la prioridad de campo', sum(d[c['folio']].get('nivel_riesgo') == c['nivel_riesgo'] for c in cambios), 'de', len(cambios))
