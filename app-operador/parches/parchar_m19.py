"""Incidencias Urbanas m19, sobre m18: subir la carpeta completa de un predio (Excel/CSV de SW Maps + fotos).
- Importar › «Elegir la carpeta del predio»: lee todas las subcarpetas, el elemento sale del nombre del archivo (o de la hoja),
  la foto de la columna FOTO y la fecha del nombre de la foto. Predio = nombre de la carpeta (editable); brigada = subcarpeta.
- Vista previa por archivo, avance, reintentos y «Continuar»; volver a subir la misma carpeta no duplica y completa fotos faltantes.
- Entran como histórico cerrado (igual que Merced 2000) o Sin atender, a elegir.
Uso: python3 -I parchar_m19.py <carpeta_m18> <carpeta_salida>"""
import os, shutil, sys, json
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m18.js', '-m19.js') for f in os.listdir(A0) if f.endswith('-m18.js')}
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
M = 'index-BBcNN96M-m18.js'; s = T[M]
ini, fin = 'iu16Css=(()=>{', '},ls=`#C8156E`'
if s.count(ini) != 1 or s.count(fin) != 1: sys.exit('ABORTADO: no encontré el Área de control de m18')
i, j = s.index(ini), s.index(fin)
capas = leer(os.path.join(HERE, 'iu_m16_capas.js')).strip().replace('__N_CEGREP__', str(n['CEGREP'])).replace('__N_V52__', str(n['V52']))
nuevo = '\n'.join([capas] + [leer(os.path.join(HERE, f)).strip() for f in ['iu_m19_carpeta.js', 'iu_m12_import.js', 'iu_m10_extra.js', 'iu_m6_control.js']])
s = s[:i] + nuevo[:-1] + s[j:]; print('✓ Área de control m19 (subir carpeta)')
T[M] = s
T['iu-mejoras-m18.js'] = aplicar(T['iu-mejoras-m18.js'], [('Módulo: versión', "version: 'm18',", "version: 'm19',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m18',", "'Incidencias Urbanas · versión m19',")])
html = aplicar(html, [('index', 'mejoras-m18 (filtros por predio, elemento y diagnóstico 17/12/2026)', 'mejoras-m19 (subir carpeta de predio con fotos 17/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v19-m18', 'sobse-incidencias-v20-m19')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
