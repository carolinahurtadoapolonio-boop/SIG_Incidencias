"""Incidencias Urbanas m15, sobre m14: en el Área de control, al elegir un punto o una fila el mapa hace zoom de calle (17)
y deja el punto en el centro de la parte visible del mapa (antes quedaba centrado detrás del panel del reporte, sin zoom).
El mapa de campo no cambia (sin selectZoom sigue igual). Uso: python3 -I parchar_m15.py <carpeta_m14> <carpeta_salida>"""
import os, shutil, sys
ORIG, D = sys.argv[1], sys.argv[2]
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m14.js', '-m15.js') for f in os.listdir(A0) if f.endswith('-m14.js')}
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
M = 'index-BBcNN96M-m14.js'
T[M] = aplicar(T[M], [
 ('Mapa: acepta desplazamiento horizontal y zoom al elegir',
  'Mr=({reportes:e,selectedFolio:t,onSelect:n,selectOffsetY:r=140,className:i=`w-full h-full`})=>{',
  'Mr=({reportes:e,selectedFolio:t,onSelect:n,selectOffsetY:r=140,className:i=`w-full h-full`,selectOffsetX:iuSX=0,selectZoom:iuSZ})=>{'),
 ('Mapa: zoom al punto elegido, centrado en la parte visible',
  'let a=n.project([i.ubicacion.latitud,i.ubicacion.longitud]).add([0,r]);n._loaded&&n.panTo(n.unproject(a),{animate:!0,duration:.35})},[t]),',
  'let a=[i.ubicacion.latitud,i.ubicacion.longitud];if(iuSZ){let e=Math.max(n.getZoom(),iuSZ);n._loaded&&n.setView(n.unproject(n.project(a,e).add([iuSX,r]),e),e,{animate:!0,duration:.5});return}a=n.project(a).add([0,r]);n._loaded&&n.panTo(n.unproject(a),{animate:!0,duration:.35})},[t]),'),
 ('Área de control: zoom 17 y punto a la vista junto al panel',
  'onSelect:e=>e&&T(e.folio),selectOffsetY:0})',
  'onSelect:e=>e&&T(e.folio),selectOffsetY:0,selectZoom:17,selectOffsetX:u&&window.matchMedia(`(min-width: 1024px)`).matches?Math.min(720,window.innerWidth)/2:0})'),
])
T['iu-mejoras-m14.js'] = aplicar(T['iu-mejoras-m14.js'], [('Módulo: versión', "version: 'm14',", "version: 'm15',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m14',", "'Incidencias Urbanas · versión m15',")])
html = aplicar(html, [('index', 'mejoras-m14 (escritorio abre el Área de control 16/12/2026)', 'mejoras-m15 (zoom al punto elegido 16/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v15-m14', 'sobse-incidencias-v16-m15')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
