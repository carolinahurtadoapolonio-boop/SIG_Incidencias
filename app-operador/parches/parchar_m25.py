"""Incidencias Urbanas m25, sobre m24: prioridad y conceptos según el catálogo de Diagnósticos Urbanos (prioridades_catalogo.json).
- Al dar de alta (campo, Excel/CSV, carpeta) el diagnóstico anterior pasa al actual y la prioridad sale del catálogo (varios diagnósticos: la mayor).
- En campo la prioridad queda marcada por el catálogo; los diagnósticos sin prioridad en el catálogo se siguen eligiendo a mano.
- Editar el diagnóstico en el Área de control propone la prioridad del catálogo. Filtro Prioridad: el histórico ya cuenta con su P1-P3.
Uso: python3 -I parchar_m25.py <carpeta_m24> <carpeta_salida>"""
import os, shutil, sys, json
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m24.js', '-m25.js') for f in os.listdir(A0) if f.endswith('-m24.js')}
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
M = 'index-BBcNN96M-m24.js'; s = T[M]
ini, fin = 'iu16Css=(()=>{', '},ls=`#C8156E`'
if s.count(ini) != 1 or s.count(fin) != 1: sys.exit('ABORTADO: no encontré el Área de control de m24')
i, j = s.index(ini), s.index(fin)
capas = leer(os.path.join(HERE, 'iu_m16_capas.js')).strip().replace('__N_CEGREP__', str(n['CEGREP'])).replace('__N_V52__', str(n['V52']))
nuevo = '\n'.join([capas] + [leer(os.path.join(HERE, f)).strip() for f in ['iu_m25_prioridad.js', 'iu_m24_atender.js', 'iu_m20_panel.js', 'iu_m19_carpeta.js', 'iu_m12_import.js', 'iu_m10_extra.js', 'iu_m6_control.js']])
P = json.load(open(os.path.join(HERE, 'prioridades_catalogo.json'), encoding='utf-8'))
nuevo = nuevo.replace('__PRIO__', json.dumps(P['prioridad'])).replace('__LEGADO__', json.dumps(P['legado']))
s = s[:i] + nuevo[:-1] + s[j:]; print('✓ Área de control m25 (prioridad por catálogo)')

s = aplicar(s, [
    ('Campo: prioridad según catálogo (marcada)', 'xe.map(n=>{let r=ar(e.nivel_riesgo)===n.name,i=rr[n.name].color;', 'xe.map(n=>{let r=(iuPrioDe(e)||ar(e.nivel_riesgo))===n.name,i=rr[n.name].color;'),
    ('Campo: prioridad según catálogo (sin cambiar)', 'onClick:()=>t({nivel_riesgo:n.name}),className:`min-h-[4.5rem]', 'onClick:()=>iuPrioDe(e)||t({nivel_riesgo:n.name}),className:`min-h-[4.5rem]'),
    ('Campo: leyenda', '(0,H.jsx)(`span`,{children:`Prioridad`}),(0,H.jsx)(`span`,{className:ui,children:`Obligatorio`})', '(0,H.jsx)(`span`,{children:`Prioridad`}),(0,H.jsx)(`span`,{className:ui,children:iuPrioDe(e)?`Según el catálogo`:`Obligatorio`})'),
    ('Alta: concepto y prioridad del catálogo', 'ot=e=>iuPuente(iuOt0(e)),', 'ot=e=>iuPuente(iuOt0(iuCatalogar(e))),'),
])
T[M] = s
T['iu-mejoras-m24.js'] = aplicar(T['iu-mejoras-m24.js'], [('Módulo: versión', "version: 'm24',", "version: 'm25',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m24',", "'Incidencias Urbanas · versión m25',")])
html = aplicar(html, [('index', 'mejoras-m24 (liga Atender con fotos y comentario 17/12/2026)', 'mejoras-m25 (prioridad por catálogo de Diagnósticos Urbanos 17/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v25-m24', 'sobse-incidencias-v26-m25')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
