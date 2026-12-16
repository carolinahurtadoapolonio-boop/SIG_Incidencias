"""Incidencias Urbanas m11, sobre m10: mapa más ligero para iPhone (mapa a cuadros/pixeleado, parpadeo, calentamiento).
- Sin filtro de color (sepia) ni mix-blend-mode plus-lighter en los cuadros del mapa: Safari dejaba de componer cada cuadro aparte.
- Capa de puntos (canvas) con margen 0.1 en vez de 0.3: ~45% menos memoria gráfica (en iPhone 3x pasa de ~30 MB a ~17 MB).
- Cuadros: no se descargan durante el zoom (updateWhenZooming false) y se guarda 1 fila fuera de pantalla (keepBuffer 1).
Uso: python3 -I parchar_m11.py <carpeta_m10> <carpeta_salida>"""
import os, shutil, sys
ORIG, D = sys.argv[1], sys.argv[2]
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m10.js', '-m11.js') for f in os.listdir(A0) if f.endswith('-m10.js')}
T = {f: leer(os.path.join(A0, f)) for f in ren}
html, sw = leer(os.path.join(ORIG, 'index.html')), leer(os.path.join(ORIG, 'sw.js'))
def r(t):
    for v, n in ren.items(): t = t.replace('./' + v, './' + n).replace('assets/' + v, 'assets/' + n)
    return t
T = {f: r(t) for f, t in T.items()}; html = r(html)
def aplicar(t, P):
    for nombre, a, b, *n in P:
        n = n[0] if n else 1
        if t.count(a) != n: sys.exit(f'ABORTADO: "{nombre}" aparece {t.count(a)} veces (esperaba {n})')
        t = t.replace(a, b); print('✓', nombre)
    return t
CSS = '.acapulco-map .leaflet-tile{filter:none!important}.leaflet-container img.leaflet-tile{mix-blend-mode:normal!important}'
OPC = 'updateWhenZooming:!1,keepBuffer:1,'
M = 'index-BBcNN96M-m10.js'
T[M] = aplicar(T[M], [
 ('CSS: cuadros sin filtro ni mezcla', 'iu10Css=(()=>{', "iu11Css=(()=>{try{let e=document.createElement(`style`);e.id=`iu-m11-css`,e.textContent=`" + CSS + "`,document.head.appendChild(e)}catch{}})(),iu10Css=(()=>{"),
 ('Cuadros (campo y selector): sin descargas durante el zoom', '{subdomains:`abc`,maxZoom:19,attribution:`© OpenStreetMap`}', '{subdomains:`abc`,maxZoom:19,' + OPC + 'attribution:`© OpenStreetMap`}', 2),
 ('Cuadros (mapa general): sin descargas durante el zoom', '{maxZoom:18,attribution:`© OpenStreetMap`}', '{maxZoom:18,' + OPC + 'attribution:`© OpenStreetMap`}'),
 ('Capa de puntos: margen 0.1', 'padding:.3,tolerance:8', 'padding:.1,tolerance:8'),
])
T['iu-mejoras-m10.js'] = aplicar(T['iu-mejoras-m10.js'], [('Módulo: versión', "version: 'm10',", "version: 'm11',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m10',", "'Incidencias Urbanas · versión m11',")])
html = aplicar(html, [('index', 'mejoras-m10 (completar, editar, fotos y eliminar en el Área de control 16/12/2026)', 'mejoras-m11 (mapa más ligero para iPhone 16/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v11-m10', 'sobse-incidencias-v12-m11')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
