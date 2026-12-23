"""Incidencias Urbanas m27, sobre m26: la prioridad del catálogo solo se aplica a lo cargado a mano (Excel/CSV, carpeta);
en la app de campo la cuadrilla vuelve a elegir la prioridad y se respeta (también al editar en el Área de control).
Uso: python3 -I parchar_m27.py <carpeta_m26> <carpeta_salida>"""
import os, shutil, sys, json
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m26.js', '-m27.js') for f in os.listdir(A0) if f.endswith('-m26.js')}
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
M = 'index-BBcNN96M-m26.js'; s = T[M]
ini, fin = 'iu16Css=(()=>{', '},ls=`#C8156E`'
if s.count(ini) != 1 or s.count(fin) != 1: sys.exit('ABORTADO: no encontré el Área de control de m26')
i, j = s.index(ini), s.index(fin)
capas = leer(os.path.join(HERE, 'iu_m16_capas.js')).strip().replace('__N_CEGREP__', str(n['CEGREP'])).replace('__N_V52__', str(n['V52']))
nuevo = '\n'.join([capas] + [leer(os.path.join(HERE, f)).strip() for f in ['iu_m25_prioridad.js', 'iu_m24_atender.js', 'iu_m20_panel.js', 'iu_m19_carpeta.js', 'iu_m12_import.js', 'iu_m10_extra.js', 'iu_m6_control.js']])
P = json.load(open(os.path.join(HERE, 'prioridades_catalogo.json'), encoding='utf-8'))
nuevo = nuevo.replace('__PRIO__', json.dumps(P['prioridad'])).replace('__LEGADO__', json.dumps(P['legado']))
s = s[:i] + nuevo[:-1] + s[j:]; print('✓ Área de control m27 (prioridad de campo la pone la cuadrilla)')

s = aplicar(s, [
    ('Campo: la cuadrilla elige la prioridad (marcada)', 'xe.map(n=>{let r=(iuPrioDe(e)||ar(e.nivel_riesgo))===n.name,i=rr[n.name].color;', 'xe.map(n=>{let r=ar(e.nivel_riesgo)===n.name,i=rr[n.name].color;'),
    ('Campo: la cuadrilla elige la prioridad (botón)', 'onClick:()=>iuPrioDe(e)||t({nivel_riesgo:n.name}),className:`min-h-[4.5rem]', 'onClick:()=>t({nivel_riesgo:n.name}),className:`min-h-[4.5rem]'),
    ('Campo: leyenda', '(0,H.jsx)(`span`,{className:ui,children:iuPrioDe(e)?`Según el catálogo`:`Obligatorio`})', '(0,H.jsx)(`span`,{className:ui,children:`Obligatorio`})'),
])
T[M] = s
T['iu-mejoras-m26.js'] = aplicar(T['iu-mejoras-m26.js'], [('Módulo: versión', "version: 'm26',", "version: 'm27',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m26',", "'Incidencias Urbanas · versión m27',")])
html = aplicar(html, [('index', 'mejoras-m26 (P1 rojo, P2 naranja; campo ve ayer y hoy 17/12/2026)', 'mejoras-m27 (prioridad del catálogo solo para cargas manuales 17/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v27-m26', 'sobse-incidencias-v28-m27')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
