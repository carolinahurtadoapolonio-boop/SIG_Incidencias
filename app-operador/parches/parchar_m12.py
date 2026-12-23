"""Incidencias Urbanas m12, sobre m11: en el Área de control
- Importar incidencias desde Excel (.xlsx) o CSV: plantilla y catálogo descargables, revisión fila por fila
  (coordenadas en CDMX, elemento y diagnóstico del catálogo, prioridad P1-P3, fecha, folio de origen sin repetir)
  y alta como dispositivo SOBSE-IMPORTACION (las fotos se agregan después desde el reporte).
- Filtro Datos: Sin foto · Sin información (falta elemento, diagnóstico o vialidad) · Sin foto ni información.
- Origen: App de campo · Importadas · Merced 2000 (A, B y C) · Merced 2000 A/B/C.
Código: iu_m12_import.js + iu_m10_extra.js + iu_m6_control.js. Uso: python3 -I parchar_m12.py <carpeta_m11> <carpeta_salida>"""
import os, shutil, sys
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m11.js', '-m12.js') for f in os.listdir(A0) if f.endswith('-m11.js')}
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
M = 'index-BBcNN96M-m11.js'; s = T[M]
ini, fin = 'iu10Css=(()=>{', '},ls=`#C8156E`'
if s.count(ini) != 1 or s.count(fin) != 1: sys.exit('ABORTADO: no encontré el Área de control de m11')
i, j = s.index(ini), s.index(fin)
nuevo = '\n'.join(leer(os.path.join(HERE, f)).strip() for f in ['iu_m12_import.js', 'iu_m10_extra.js', 'iu_m6_control.js'])
s = s[:i] + nuevo[:-1] + s[j:]; print('✓ Área de control m12 (importar, Datos, Origen Merced)')
T[M] = s
T['iu-mejoras-m11.js'] = aplicar(T['iu-mejoras-m11.js'], [('Módulo: versión', "version: 'm11',", "version: 'm12',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m11',", "'Incidencias Urbanas · versión m12',")])
html = aplicar(html, [('index', 'mejoras-m11 (mapa más ligero para iPhone 16/12/2026)', 'mejoras-m12 (importar Excel/CSV, filtro Datos, Merced A/B/C 16/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v12-m11', 'sobse-incidencias-v13-m12')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
