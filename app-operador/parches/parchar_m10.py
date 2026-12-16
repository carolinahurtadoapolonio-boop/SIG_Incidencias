"""Incidencias Urbanas m10, sobre m9: en el Área de control
- Filtro "Datos": sin foto, sin diagnóstico, sin descripción, «Por revisar», falta cualquier dato, completos.
- En cada reporte, sección "Completar o corregir": editar información (catálogo, prioridad, medidas, vialidad,
  referencia, descripción), subir fotos/videos (el servidor no acepta PDF) y eliminar (queda oculto como DEMO,
  con eliminado.dispositivo_original, para que ningún celular lo vuelva a subir).
Código: iu_m10_extra.js + iu_m6_control.js. Uso: python3 -I parchar_m10.py <carpeta_m9> <carpeta_salida>"""
import os, shutil, sys
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m9.js', '-m10.js') for f in os.listdir(A0) if f.endswith('-m9.js')}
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
M = 'index-BBcNN96M-m9.js'; s = T[M]
ini, fin = 'iuCss=(()=>{', '},ls=`#C8156E`'
if s.count(ini) != 1 or s.count(fin) != 1: sys.exit('ABORTADO: no encontré el Área de control de m9')
i, j = s.index(ini), s.index(fin)
nuevo = leer(os.path.join(HERE, 'iu_m10_extra.js')).strip() + '\n' + leer(os.path.join(HERE, 'iu_m6_control.js')).strip()
s = s[:i] + nuevo[:-1] + s[j:]; print('✓ Área de control m10 (Datos, editar, archivos, eliminar)')
s = aplicar(s, [
 ('Reporte: acepta sección extra', 'ss=({rep:e,mesa:t,ahora:n,onChange:r,onSiguiente:i,onVolver:a})=>{', 'ss=({rep:e,mesa:t,ahora:n,onChange:r,onSiguiente:i,onVolver:a,extra:iuX})=>{'),
 ('Reporte: sección "Completar o corregir" bajo el encabezado', 'children:(0,H.jsx)(is,{rep:e,onIr:ge})})]}),', 'children:(0,H.jsx)(is,{rep:e,onIr:ge})})]}),iuX||null,'),
])
T[M] = s
T['iu-mejoras-m9.js'] = aplicar(T['iu-mejoras-m9.js'], [('Módulo: versión', "version: 'm9',", "version: 'm10',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m9',", "'Incidencias Urbanas · versión m10',")])
html = aplicar(html, [('index', 'mejoras-m9 (filtros: pasa a Todas si no hay resultados 16/12/2026)', 'mejoras-m10 (completar, editar, fotos y eliminar en el Área de control 16/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v10-m9', 'sobse-incidencias-v11-m10')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
