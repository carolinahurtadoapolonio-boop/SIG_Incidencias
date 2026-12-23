"""Incidencias Urbanas m14, sobre m13: en escritorio la app abre directo el Área de control (en celular sigue abriendo campo).
La portada de elegir rol queda en #/inicio. El aviso "Hay una versión nueva · Actualizar" (m13) funciona igual en escritorio.
Uso: python3 -I parchar_m14.py <carpeta_m13> <carpeta_salida>"""
import os, shutil, sys
ORIG, D = sys.argv[1], sys.argv[2]
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m13.js', '-m14.js') for f in os.listdir(A0) if f.endswith('-m13.js')}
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
M = 'index-BBcNN96M-m13.js'
T[M] = aplicar(T[M], [
 ('Inicio: escritorio abre el Área de control; portada en #/inicio', 'default:return ec()?(0,H.jsx)(so,{}):(0,H.jsx)(lo,{})', 'case`inicio`:return(0,H.jsx)(lo,{});default:return ec()?(0,H.jsx)(so,{}):(0,H.jsx)(cs,{})'),
 ('Encabezado: el logo lleva a la portada', 'href:`#/`,"aria-label":`Elegir rol`', 'href:`#/inicio`,"aria-label":`Elegir rol`'),
])
T['iu-mejoras-m13.js'] = aplicar(T['iu-mejoras-m13.js'], [('Módulo: versión', "version: 'm13',", "version: 'm14',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m13',", "'Incidencias Urbanas · versión m14',")])
html = aplicar(html, [('index', 'mejoras-m13 (botón Actualizar sin reinstalar 16/12/2026)', 'mejoras-m14 (escritorio abre el Área de control 16/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v14-m13', 'sobse-incidencias-v15-m14')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
