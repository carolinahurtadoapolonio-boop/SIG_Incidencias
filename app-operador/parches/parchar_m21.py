"""Incidencias Urbanas m21, sobre m20: Puentes y Gasas CEGREP pasa de capa a reportes (grupo D, canalizados a Puentes y Gasas).
- Se quita la capa CEGREP del mapa (sus 1,581 puntos se cargan al servidor con cegrep_a_app.py; no deben verse dos veces).
- La app de campo no dibuja los reportes que vienen de un predio o capa importada (campo `predio`), para no cargar los celulares.
Uso: python3 -I parchar_m21.py <carpeta_m20> <carpeta_salida>"""
import os, shutil, sys, json
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m20.js', '-m21.js') for f in os.listdir(A0) if f.endswith('-m20.js')}
T = {f: leer(os.path.join(A0, f)) for f in ren}
html, sw = leer(os.path.join(ORIG, 'index.html')), leer(os.path.join(ORIG, 'sw.js'))
def r(t):
    for v, n in ren.items(): t = t.replace('./' + v, './' + n).replace('assets/' + v, 'assets/' + n)
    return t
T = {f: r(t) for f, t in T.items()}; html = r(html)
def aplicar(t, P):
    for nombre, a, b in P:
        if t.count(a) != 1: sys.exit(f'ABORTADO: "{nombre}" aparece {t.count(a)} veces')
        t = t.replace(a, b); print('✓', nombre)
    return t
n = {k: len(json.load(open(os.path.join(ORIG, 'data', 'capas', f)))['filas']) for k, f in [('CEGREP', 'puentes_cegrep.json'), ('V52', 'vialidades52.json')]}  # CEGREP ya no se usa como capa
M = 'index-BBcNN96M-m20.js'; s = T[M]
ini, fin = 'iu16Css=(()=>{', '},ls=`#C8156E`'
if s.count(ini) != 1 or s.count(fin) != 1: sys.exit('ABORTADO: no encontré el Área de control de m20')
i, j = s.index(ini), s.index(fin)
capas = leer(os.path.join(HERE, 'iu_m16_capas.js')).strip().replace('__N_CEGREP__', str(n['CEGREP'])).replace('__N_V52__', str(n['V52']))
nuevo = '\n'.join([capas] + [leer(os.path.join(HERE, f)).strip() for f in ['iu_m20_panel.js', 'iu_m19_carpeta.js', 'iu_m12_import.js', 'iu_m10_extra.js', 'iu_m6_control.js']])
s = s[:i] + nuevo[:-1] + s[j:]; print('✓ Área de control m21 (CEGREP como reportes)')

s = aplicar(s, [('Campo: sin capas importadas', 'return f.filter(t=>iuTieneFoto(t)&&(', 'return f.filter(t=>iuTieneFoto(t)&&!t.predio&&(')])
T[M] = s
T['iu-mejoras-m20.js'] = aplicar(T['iu-mejoras-m20.js'], [('Módulo: versión', "version: 'm20',", "version: 'm21',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m20',", "'Incidencias Urbanas · versión m21',")])
html = aplicar(html, [('index', 'mejoras-m20 (panel del reporte, WhatsApp P1, Puentes y Gasas 17/12/2026)', 'mejoras-m21 (Puentes y Gasas CEGREP como reportes 17/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v21-m20', 'sobse-incidencias-v22-m21')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
