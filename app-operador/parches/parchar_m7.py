"""Incidencias Urbanas m7, sobre m6: filtro "Personal" (quien reporta) en lugar de Mesa, y prioridad solo con prioridad real
(histórico GAEL e inventario van en "Sin prioridad"). Vuelve a insertar iu_m6_control.js en el lugar del de m6.
Uso: python3 -I parchar_m7.py <carpeta_m6> <carpeta_salida>"""
import os, shutil, sys
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m6.js', '-m7.js') for f in os.listdir(A0) if f.endswith('-m6.js')}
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
M = 'index-BBcNN96M-m6.js'; s = T[M]
ini, fin = 'iuCss=(()=>{', '},ls=`#C8156E`'
if s.count(ini) != 1 or s.count(fin) != 1: sys.exit('ABORTADO: no encontré el Área de control de m6')
i, j = s.index(ini), s.index(fin)
nuevo = leer(os.path.join(HERE, 'iu_m6_control.js')).strip()
s = s[:i] + nuevo[:-1] + s[j:]; print('✓ Área de control m7 (Personal + prioridad real)')
T[M] = s
T['iu-mejoras-m6.js'] = aplicar(T['iu-mejoras-m6.js'], [('Módulo: versión', "version: 'm6',", "version: 'm7',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m6',", "'Incidencias Urbanas · versión m7',")])
html = aplicar(html, [('index', 'mejoras-m6 (nueva Área de control 16/12/2026)', 'mejoras-m7 (filtro de personal y prioridad 16/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v7-m6', 'sobse-incidencias-v8-m7')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
