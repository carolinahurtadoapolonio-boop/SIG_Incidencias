"""Incidencias Urbanas m16, sobre m15: capas en el Área de control.
- «Puentes y Gasas CEGREP» (1,581) y «Diagnóstico 52 vialidades» (14,508) como capas del mapa, con filtros propios
  (opciones con conteo que se ajustan a los demás filtros), datos y foto al tocar un punto, CSV de lo filtrado y
  «Ver solo las capas». Se cargan al activarlas (data/capas/*.json); no se descargan en los celulares de campo.
Código: iu_m16_capas.js + iu_m12_import.js + iu_m10_extra.js + iu_m6_control.js; datos con capas_a_app.py.
Uso: python3 -I parchar_m16.py <carpeta_m15> <carpeta_salida>"""
import os, shutil, subprocess, sys, json
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m15.js', '-m16.js') for f in os.listdir(A0) if f.endswith('-m15.js')}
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
TMP = os.path.join(D + '_capas'); shutil.rmtree(TMP, ignore_errors=True)
subprocess.run([sys.executable, '-I', os.path.join(HERE, 'capas_a_app.py'), os.path.join(HERE, 'capas'), TMP], check=True)
n = {k: len(json.load(open(os.path.join(TMP, f)))['filas']) for k, f in [('CEGREP', 'puentes_cegrep.json'), ('V52', 'vialidades52.json')]}
M = 'index-BBcNN96M-m15.js'; s = T[M]
ini, fin = 'iu12Css=(()=>{', '},ls=`#C8156E`'
if s.count(ini) != 1 or s.count(fin) != 1: sys.exit('ABORTADO: no encontré el Área de control de m15')
i, j = s.index(ini), s.index(fin)
capas = leer(os.path.join(HERE, 'iu_m16_capas.js')).strip().replace('__N_CEGREP__', str(n['CEGREP'])).replace('__N_V52__', str(n['V52']))
nuevo = '\n'.join([capas] + [leer(os.path.join(HERE, f)).strip() for f in ['iu_m12_import.js', 'iu_m10_extra.js', 'iu_m6_control.js']])
s = s[:i] + nuevo[:-1] + s[j:]; print('✓ Área de control m16 (capas CEGREP y 52 vialidades)', n)
s = aplicar(s, [
 ('Mapa: avisa cuando está listo (para las capas)', 'selectOffsetX:iuSX=0,selectZoom:iuSZ})=>{', 'selectOffsetX:iuSX=0,selectZoom:iuSZ,iuOnMapa:iuOM})=>{'),
 ('Mapa: entrega el mapa', 's.current=nr.default.layerGroup().addTo(e),o.current=e;', 's.current=nr.default.layerGroup().addTo(e),o.current=e,iuOM&&iuOM(e);'),
 ('Mapa: lo retira al cerrar', 'o.current=null,d.current=``,l.current=!1,c.current=!1}},[]),', 'iuOM&&iuOM(null),o.current=null,d.current=``,l.current=!1,c.current=!1}},[]),'),
])
T[M] = s
T['iu-mejoras-m15.js'] = aplicar(T['iu-mejoras-m15.js'], [('Módulo: versión', "version: 'm15',", "version: 'm16',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m15',", "'Incidencias Urbanas · versión m16',")])
html = aplicar(html, [('index', 'mejoras-m15 (zoom al punto elegido 16/12/2026)', 'mejoras-m16 (capas CEGREP y 52 vialidades 16/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v16-m15', 'sobse-incidencias-v17-m16')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
shutil.copytree(TMP, os.path.join(D, 'data', 'capas')); shutil.rmtree(TMP); print('✓ data/capas')
print('Listo:', D)
