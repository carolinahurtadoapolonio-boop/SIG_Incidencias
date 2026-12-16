"""Incidencias Urbanas m5: catálogo nuevo (Excel 'CATALOGO DE ELEMENTOS DIAGNOSTICO URBANO INTEGRAL') y campo Estructura, sobre m4.
Uso: python3 -I parchar_m5.py <carpeta_m4> <carpeta_salida> [catalogo_m5.json]
El JSON lo genera catalogo_excel_a_app.py. Los diagnósticos que salen del formulario pasan a la lista de
legado: los reportes viejos se siguen viendo con su nombre."""
import json, os, shutil, sys
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
CAT = json.load(open(sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, 'catalogo_m5.json'), encoding='utf-8'))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m4.js', '-m5.js') for f in os.listdir(A0) if f.endswith('-m4.js')}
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
def arreglo(t, inicio):
    """Devuelve (i, j) del arreglo JS que empieza en 'inicio' (debe aparecer una vez)."""
    if t.count(inicio) != 1: sys.exit(f'ABORTADO: {inicio!r} aparece {t.count(inicio)} veces')
    i = t.index(inicio) + inicio.index('['); d = 0; q = None
    for j in range(i, len(t)):
        c = t[j]
        if q:
            if c == '\\': continue
            if c == q: q = None
        elif c in '`"\'': q = c
        elif c == '[': d += 1
        elif c == ']':
            d -= 1
            if not d: return i, j + 1
M = 'index-BBcNN96M-m4.js'; s = T[M]
js = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
i, j = arreglo(s, '`,x=[{name:`grupo_a`'); i, j = arreglo(s, ',S=[{name:`grupo_a__'); s = s[:i] + js(CAT['S']) + s[j:]; print('✓ Elementos:', len(CAT['S']))
i, j = arreglo(s, ',C=[{name:`grupo_a__'); s = s[:i] + js(CAT['C']) + s[j:]; print('✓ Diagnósticos:', len(CAT['C']))
i, j = arreglo(s, ',ee=[{name:`grupo_c__mobiliario_urbano__inoperante`'); viejo = s[i + 1:j - 1]
s = s[:i] + '[' + viejo + ',' + js(CAT['legado'])[1:] + s[j:]; print('✓ Legado:', len(CAT['legado']), 'diagnósticos que solo se muestran')
s = aplicar(s, [
 ('Versión de catálogo', "b=`dx-61aae6bf`,x=[", "b=`dx-2026-12-15`,x=["),
 ('Motivo de cierre: registro histórico', "{name:`improcedente`,label:`No corresponde a SOBSE`}],He=`inventario`", "{name:`improcedente`,label:`No corresponde a SOBSE`},{name:`historico`,label:`Registro histórico (levantamiento previo)`}],He=`inventario`"),
 ('Formulario: campo Estructura', "valor:e.forma,onCambio:e=>t({forma:e})}),",
  "valor:e.forma,onCambio:e=>t({forma:e})}),(0,H.jsx)(mi,{nombre:`Estructura`,opciones:o.estructuras||[],valor:e.estructura,onCambio:e=>t({estructura:e})}),"),
 ('Formulario: limpiar Estructura al cambiar de elemento', "forma:void 0,funcion:void 0,atiende:void 0,largo_m", "forma:void 0,estructura:void 0,funcion:void 0,atiende:void 0,largo_m"),
 ('Formulario: Estructura obligatoria si el elemento la tiene', "[`forma`,t.formas,e.forma],", "[`forma`,t.formas,e.forma],[`estructura`,t.estructuras||[],e.estructura],"),
 ('Ficha y PDF: Estructura', "[`Forma`,e.forma],", "[`Forma`,e.forma],[`Estructura`,e.estructura],"),
 ('Excel: columna ESTRUCTURA', "{titulo:`FORMA`,ancho:14,valor:e=>e.forma},", "{titulo:`FORMA`,ancho:14,valor:e=>e.forma},{titulo:`ESTRUCTURA`,ancho:18,valor:e=>e.estructura},"),
])
T[M] = s
T['iu-mejoras-m4.js'] = aplicar(T['iu-mejoras-m4.js'], [('Módulo: versión', "version: 'm4',", "version: 'm5',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m4',", "'Incidencias Urbanas · versión m5',")])
html = aplicar(html, [('index', 'mejoras-m4 (punto fijo, menos datos y batería, 14/12/2026)', 'mejoras-m5 (catálogo de elementos 15/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v5-m4', 'sobse-incidencias-v6-m5')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo en', D)
