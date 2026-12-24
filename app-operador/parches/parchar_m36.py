"""Diagnóstico Urbano m36, sobre m35 (23/12/2026):
- Área según el perfil: Diagnóstico Urbano → Dirección de Geomática (DG); Emilio Banda → Subdirección de Monitoreo de Incidencias Urbanas (SMIU).
  Aplica al PDF, tarjeta, detalle y Mi perfil (también a reportes anteriores). Folio nuevo: DU- (Geomática) / IU- (Emilio Banda).
- WhatsApp con emojis del plano básico (no se convierten en «�» en iPhone ni en WhatsApp Web/escritorio).
- P2 en amarillo (#EAB308) para distinguirla de P1.
- Filtro «Canalización» (sin atender, vencidas 4+ días, atendidas, sin canalizar) y aviso de vencida con «Reenviar recordatorio por WhatsApp».
Uso: python3 -I parchar_m36.py <carpeta_m35> <carpeta_salida>"""
import os, shutil, sys, json
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m35.js', '-m36.js') for f in os.listdir(A0) if f.endswith('-m35.js')}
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
M = 'index-BBcNN96M-m35.js'; s = T[M]
ini, fin = 'iu16Css=(()=>{', '},ls=`#C8156E`'
if s.count(ini) != 1 or s.count(fin) != 1: sys.exit('ABORTADO: no encontré el Área de control de m35')
i, j = s.index(ini), s.index(fin)
capas = leer(os.path.join(HERE, 'iu_m16_capas.js')).strip().replace('__N_CEGREP__', str(n['CEGREP'])).replace('__N_V52__', str(n['V52']))
nuevo = '\n'.join([capas] + [leer(os.path.join(HERE, f)).strip() for f in ['iu_m34_perfil.js', 'iu_m31_wa.js', 'iu_m29_cerca.js', 'iu_m28_v52.js', 'iu_m25_prioridad.js', 'iu_m24_atender.js', 'iu_m20_panel.js', 'iu_m19_carpeta.js', 'iu_m12_import.js', 'iu_m10_extra.js', 'iu_m6_control.js']])
P = json.load(open(os.path.join(HERE, 'prioridades_catalogo.json'), encoding='utf-8'))
nuevo = nuevo.replace('__PRIO__', json.dumps(P['prioridad'])).replace('__LEGADO__', json.dumps(P['legado']))
s = s[:i] + nuevo[:-1] + s[j:]; print('✓ Área de control m36 (canalizaciones, área por perfil, WhatsApp)')
s = aplicar(s, [
    ('Áreas: Geomática y SMIU', 'F=[{name:`smiu`,label:`Subdirección de Monitoreo de Incidencias Urbanas`,sigla:`SMIU`}]', 'F=[{name:`geomatica`,label:`Dirección de Geomática`,sigla:`DG`},{name:`smiu`,label:`Subdirección de Monitoreo de Incidencias Urbanas`,sigla:`SMIU`}]'),
    ('Mi perfil: área según perfil', 'o=F.length===1;return o&&e.area!==F[0].name&&t({area:F[0].name})', 'o=!0,iuA=iuAreaDe(e);return e.area!==iuA.name&&t({area:iuA.name})'),
    ('Mi perfil: muestra el área', 'children:[F[0].label,` (`,F[0].sigla,`)`]', 'children:[iuA.label,` (`,iuA.sigla,`)`]'),
    ('PDF/detalle: área según perfil', 'Ii=e=>{let t=F.find(t=>t.name===e.area);', 'Ii=e=>{let t=iuAreaDe(e);'),
    ('Tarjeta: sigla según perfil', 'Xi=e=>{let t=F.find(t=>t.name===e.area),', 'Xi=e=>{let t=iuAreaDe(e),'),
    ('Campo: área en cada reporte', 'area:e.area||`smiu`,perfil:iuPerfilDe(e),', 'area:iuAreaDe(e).name,perfil:iuPerfilDe(e),'),
    ('Campo: folio DU/IU', 'r=`IU-${Le(y.colonia)}-${e}-${n}`', 'r=`${iuPerfilDe(y)===`iu`?`IU`:`DU`}-${Le(y.colonia)}-${e}-${n}`'),
    ('P2 amarillo', 'alto:{bars:2,color:`#EA580C`,', 'alto:{bars:2,color:`#EAB308`,'),
])
T[M] = s
T['iu-mejoras-m35.js'] = aplicar(T['iu-mejoras-m35.js'], [('Módulo: versión', "version: 'm35',", "version: 'm36',"), ('Módulo: versión en el aviso', "'Diagnóstico Urbano · versión m35',", "'Diagnóstico Urbano · versión m36',")])
html = aplicar(html, [('index', 'mejoras-m35 (prioridad obligatoria en campo 23/12/2026)', 'mejoras-m36 (áreas por perfil, canalizaciones, P2 amarillo 23/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v36-m35', 'sobse-incidencias-v37-m36')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
