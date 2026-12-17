"""Incidencias Urbanas m17, sobre m16: colores por categoría en las capas del Área de control.
- «Color por» en cada capa (52 vialidades por Elemento con la paleta del visor; CEGREP por Diagnóstico), leyenda con conteo
  (tocar un color filtra) y orden de dibujo mezclado para que la vista general refleje la proporción real.
Vuelve a insertar iu_m16_capas.js + iu_m12_import.js + iu_m10_extra.js + iu_m6_control.js. Uso: python3 -I parchar_m17.py <carpeta_m16> <carpeta_salida>"""
import os, shutil, sys, json
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m16.js', '-m17.js') for f in os.listdir(A0) if f.endswith('-m16.js')}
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
n = {k: len(json.load(open(os.path.join(ORIG, 'data', 'capas', f)))['filas']) for k, f in [('CEGREP', 'puentes_cegrep.json'), ('V52', 'vialidades52.json')]}
M = 'index-BBcNN96M-m16.js'; s = T[M]
ini, fin = 'iu16Css=(()=>{', '},ls=`#C8156E`'
if s.count(ini) != 1 or s.count(fin) != 1: sys.exit('ABORTADO: no encontré el Área de control de m16')
i, j = s.index(ini), s.index(fin)
capas = leer(os.path.join(HERE, 'iu_m16_capas.js')).strip().replace('__N_CEGREP__', str(n['CEGREP'])).replace('__N_V52__', str(n['V52']))
nuevo = '\n'.join([capas] + [leer(os.path.join(HERE, f)).strip() for f in ['iu_m12_import.js', 'iu_m10_extra.js', 'iu_m6_control.js']])
s = s[:i] + nuevo[:-1] + s[j:]; print('✓ Área de control m17 (colores por categoría en capas)')
T[M] = s
T['iu-mejoras-m16.js'] = aplicar(T['iu-mejoras-m16.js'], [('Módulo: versión', "version: 'm16',", "version: 'm17',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m16',", "'Incidencias Urbanas · versión m17',")])
html = aplicar(html, [('index', 'mejoras-m16 (capas CEGREP y 52 vialidades 16/12/2026)', 'mejoras-m17 (colores por categoría en capas 16/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v17-m16', 'sobse-incidencias-v18-m17')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
