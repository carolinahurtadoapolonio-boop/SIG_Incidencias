"""Incidencias Urbanas m13, sobre m12: actualizar la app sin reinstalarla.
- Aviso "Hay una versión nueva · Actualizar" (compara la meta iu-version del servidor al abrir, al volver a la app y cada 10 min).
  Actualizar borra la caché de la app y el service worker y recarga; no toca reportes guardados ni pendientes.
- Link para forzar: .../INCIDENCIAS_URB/#/actualizar
- sw.js: la navegación siempre revalida index.html (cache no-cache) y no guarda las consultas ?iu-check.
- .htaccess: index.html, sw.js y manifiesto con Cache-Control no-cache (antes sw.js tenía 7 días).
Uso: python3 -I parchar_m13.py <carpeta_m12> <carpeta_salida>"""
import os, shutil, sys
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m12.js', '-m13.js') for f in os.listdir(A0) if f.endswith('-m12.js')}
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
M = 'index-BBcNN96M-m12.js'
T[M] = aplicar(T[M], [('Aviso de versión nueva y botón Actualizar', 'iu12Css=(()=>{', leer(os.path.join(HERE, 'iu_m13_actualizar.js')).strip() + 'iu12Css=(()=>{')])
T['iu-mejoras-m12.js'] = aplicar(T['iu-mejoras-m12.js'], [('Módulo: versión', "version: 'm12',", "version: 'm13',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m12',", "'Incidencias Urbanas · versión m13',")])
html = aplicar(html, [('index', 'mejoras-m12 (importar Excel/CSV, filtro Datos, Merced A/B/C 16/12/2026)', 'mejoras-m13 (botón Actualizar sin reinstalar 16/12/2026)')])
sw = aplicar(sw, [
 ('sw: versión', 'sobse-incidencias-v13-m12', 'sobse-incidencias-v14-m13'),
 ('sw: no guardar consultas de versión', "  if (url.pathname.startsWith(`${BASE}api/`)) return;", "  if (url.pathname.startsWith(`${BASE}api/`)) return;\n  // Consultas de versión del aviso \"Actualizar\": siempre a la red, sin guardarlas.\n  if (url.searchParams.has('iu-check')) return;"),
 ('sw: index.html siempre revalidado', '      fetch(request)\n', "      fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' })\n"),
])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
shutil.copy(os.path.join(HERE, 'htaccess_app.txt'), os.path.join(D, '.htaccess')); print('✓ .htaccess')
print('Listo:', D)
