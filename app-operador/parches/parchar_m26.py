"""Incidencias Urbanas m26, sobre m25: P1 en rojo (#DC2626) y P2 en naranja (#EA580C) en mapa, etiquetas, lista y PDF;
la app de campo solo muestra los reportes de ayer y de hoy (antes: todos los abiertos + cerrados de 7 días).
Uso: python3 -I parchar_m26.py <carpeta_m25> <carpeta_salida>"""
import os, shutil, sys, json
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m25.js', '-m26.js') for f in os.listdir(A0) if f.endswith('-m25.js')}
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
n = {k: len(json.load(open(os.path.join(ORIG, 'data', 'capas', f)))['filas']) for k, f in [('CEGREP', 'puentes_cegrep.json'), ('V52', 'vialidades52.json')]}  # CEGREP ya no se usa como capa
M = 'index-BBcNN96M-m25.js'; s = T[M]
ini, fin = 'iu16Css=(()=>{', '},ls=`#C8156E`'
if s.count(ini) != 1 or s.count(fin) != 1: sys.exit('ABORTADO: no encontré el Área de control de m25')
i, j = s.index(ini), s.index(fin)
capas = leer(os.path.join(HERE, 'iu_m16_capas.js')).strip().replace('__N_CEGREP__', str(n['CEGREP'])).replace('__N_V52__', str(n['V52']))
nuevo = '\n'.join([capas] + [leer(os.path.join(HERE, f)).strip() for f in ['iu_m25_prioridad.js', 'iu_m24_atender.js', 'iu_m20_panel.js', 'iu_m19_carpeta.js', 'iu_m12_import.js', 'iu_m10_extra.js', 'iu_m6_control.js']])
P = json.load(open(os.path.join(HERE, 'prioridades_catalogo.json'), encoding='utf-8'))
nuevo = nuevo.replace('__PRIO__', json.dumps(P['prioridad'])).replace('__LEGADO__', json.dumps(P['legado']))
s = s[:i] + nuevo[:-1] + s[j:]; print('✓ Área de control m26 (colores P1/P2, campo ayer y hoy)')

s = aplicar(s, [
    ('Colores: P1 rojo, P2 naranja', 'alto:{bars:2,color:`#C2410C`,clave:`P2`', 'alto:{bars:2,color:`#EA580C`,clave:`P2`'),
    ('Colores: P1 rojo', 'inminente:{bars:3,color:`#B91C1C`,clave:`P1`', 'inminente:{bars:3,color:`#DC2626`,clave:`P1`'),
    ('Campo: solo ayer y hoy', 'let e=Date.now()-6048e5;return f.filter(t=>iuTieneFoto(t)&&!t.predio&&(I(t)!==`cerrado`||z(t).getTime()>=e))', 'let e=iuAyer();return f.filter(t=>iuTieneFoto(t)&&!t.predio&&z(t).getTime()>=e)'),
])
T[M] = s
T['iu-mejoras-m25.js'] = aplicar(T['iu-mejoras-m25.js'], [('Módulo: versión', "version: 'm25',", "version: 'm26',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m25',", "'Incidencias Urbanas · versión m26',")])
html = aplicar(html, [('index', 'mejoras-m25 (prioridad por catálogo de Diagnósticos Urbanos 17/12/2026)', 'mejoras-m26 (P1 rojo, P2 naranja; campo ve ayer y hoy 17/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v26-m25', 'sobse-incidencias-v27-m26')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
