"""Incidencias Urbanas m3: herramientas de dibujo y medición, sobre la versión m2.
Uso: python3 -I parchar_m3.py <carpeta_m2> <carpeta_salida>"""
import os, shutil, sys

ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D):
    sys.exit(f'ABORTADO: {D} ya existe')

def leer(p): return open(p, encoding='utf-8').read()

A0 = os.path.join(ORIG, 'assets')
renombres = {f: f.replace('-m2.js', '-m3.js') for f in os.listdir(A0) if f.endswith('-m2.js')}
assert 'index-BBcNN96M-m2.js' in renombres and 'iu-mejoras-m2.js' in renombres, renombres
textos = {f: leer(os.path.join(A0, f)) for f in renombres}
html = leer(os.path.join(ORIG, 'index.html'))
sw = leer(os.path.join(ORIG, 'sw.js'))

def renombrar(t):
    for v, n in renombres.items():
        t = t.replace('./' + v, './' + n).replace('assets/' + v, 'assets/' + n)
    return t
textos = {f: renombrar(t) for f, t in textos.items()}
html = renombrar(html)

ancla = '<script src="./assets/iu-mejoras-m3.js"></script>'
if html.count(ancla) != 1: sys.exit('ABORTADO: script de mejoras en index.html')
html = html.replace(ancla, ancla + '\n    <script src="./assets/iu-herramientas-m3.js"></script>')
mv = '<meta name="iu-version" content="mejoras-m2 (ahorro de datos y diagnóstico de conexión, 07/12/2026)" />'
if html.count(mv) != 1: sys.exit('ABORTADO: meta iu-version')
html = html.replace(mv, '<meta name="iu-version" content="mejoras-m3 (dibujo y medición en mapas, 09/12/2026)" />')
v = "const CACHE_VERSION = 'sobse-incidencias-v3-m2';"
if sw.count(v) != 1: sys.exit('ABORTADO: CACHE_VERSION')
sw = sw.replace(v, "const CACHE_VERSION = 'sobse-incidencias-v4-m3';")

shutil.copytree(ORIG, D)
A = os.path.join(D, 'assets')
for f, t in textos.items():
    os.remove(os.path.join(A, f))
    open(os.path.join(A, renombres[f]), 'w', encoding='utf-8').write(t)
shutil.copy(os.path.join(HERE, 'iu-herramientas.js'), os.path.join(A, 'iu-herramientas-m3.js'))
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo en', D)
