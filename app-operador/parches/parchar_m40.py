"""Diagnóstico Urbano m40, sobre m39 (23/12/2026) · Proyectos según «PROYECTOS SDU.pdf»:
- App de campo: al levantar la primera incidencia del día pregunta «¿En qué proyecto trabajas hoy?»
  (Continuar en el último o elegir Proyecto → Subproyecto). Se guarda en cada reporte (proyecto, subproyecto).
  En «Mi perfil» se ve el proyecto de hoy y se puede cambiar.
- Área de control: la fila de origen pasa a Proyecto (Vialidades primarias, Infraestructura vial, Predios estratégicos,
  Sin proyecto), filtro Subproyecto y pestañas Proyecto/Subproyecto en la simbología.
- Datos existentes: 52 vialidades → Vialidades primarias; CEGREP → Infraestructura vial (según su clasificación);
  predios cargados → Predios estratégicos; los que traen proyecto/subproyecto (p. ej. PRI Comité) se respetan.
Uso: python3 -I parchar_m40.py <carpeta_m39> <carpeta_salida>"""
import os, shutil, sys, json
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m39.js', '-m40.js') for f in os.listdir(A0) if f.endswith('-m39.js')}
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
M = 'index-BBcNN96M-m39.js'; s = T[M]
ini, fin = 'iu16Css=(()=>{', '},ls=`#C8156E`'
if s.count(ini) != 1 or s.count(fin) != 1: sys.exit('ABORTADO: no encontré el Área de control de m39')
i, j = s.index(ini), s.index(fin)
capas = leer(os.path.join(HERE, 'iu_m16_capas.js')).strip().replace('__N_CEGREP__', str(n['CEGREP'])).replace('__N_V52__', str(n['V52']))
nuevo = '\n'.join([capas] + [leer(os.path.join(HERE, f)).strip() for f in ['iu_m34_perfil.js', 'iu_m40_proyectos.js', 'iu_m31_wa.js', 'iu_m29_cerca.js', 'iu_m28_v52.js', 'iu_m25_prioridad.js', 'iu_m24_atender.js', 'iu_m20_panel.js', 'iu_m19_carpeta.js', 'iu_m12_import.js', 'iu_m10_extra.js', 'iu_m6_control.js']])
P = json.load(open(os.path.join(HERE, 'prioridades_catalogo.json'), encoding='utf-8'))
nuevo = nuevo.replace('__PRIO__', json.dumps(P['prioridad'])).replace('__LEGADO__', json.dumps(P['legado']))
s = s[:i] + nuevo[:-1] + s[j:]; print('✓ Área de control m40 (proyectos)')
s = aplicar(s, [
    ('Campo: guardar proyecto en el perfil', 'area:r,perfil:iuPerfilDe(e)}))}catch{}}', 'area:r,perfil:iuPerfilDe(e),proyecto:e.proyecto||io().proyecto||``,subproyecto:e.proyecto?e.subproyecto||``:io().subproyecto||``,proyFecha:e.proyecto?cr():io().proyFecha||``}))}catch{}}'),
    ('Campo: proyecto del día en cada reporte', 'area:iuAreaDe(e).name,perfil:iuPerfilDe(e),programa:``', 'area:iuAreaDe(e).name,perfil:iuPerfilDe(e),proyecto:e.proyFecha===t&&e.proyecto||``,subproyecto:e.proyFecha===t&&e.subproyecto||``,programa:``'),
    ('Campo: preguntar proyecto antes de ubicar', "S=()=>{let e=oo();b(e),e.funcionario.trim()?t(`step2`):(r(`step2`),t(`perfil`))}", "S=()=>{let e=oo(),n=e.proyecto?`step2`:`proyecto`;b(e),e.funcionario.trim()?t(n):(r(n),t(`perfil`))}"),
    ('Campo: pantalla de proyecto', 'case`step2`:return(0,H.jsx)(oi,{', 'case`proyecto`:return(0,H.jsx)(iuProyPaso,{previo:io(),onBack:()=>t(`map`),onListo:(e,n)=>{iuProyGuardar(e,n),x({proyecto:e,subproyecto:n}),t(`step2`)}});case`step2`:return(0,H.jsx)(oi,{'),
    ('Mi perfil: primera vez también si sigue el proyecto', 'primeraVez:n===`step2`,', 'primeraVez:n===`step2`||n===`proyecto`,'),
    ('Mi perfil: proyecto de hoy', '(0,H.jsx)(iuPerfilElegir,{valor:e.perfil,onChange:e=>t({perfil:e})}),', '(0,H.jsx)(iuPerfilElegir,{valor:e.perfil,onChange:e=>t({perfil:e})}),(0,H.jsx)(iuProyPerfil,{form:e,onCambiar:()=>{iuProyGuardar(``,``),t({proyecto:``,subproyecto:``})}}),'),
])
T[M] = s
T['iu-mejoras-m39.js'] = aplicar(T['iu-mejoras-m39.js'], [('Módulo: versión', "version: 'm39',", "version: 'm40',"), ('Módulo: versión en el aviso', "'Diagnóstico Urbano · versión m39',", "'Diagnóstico Urbano · versión m40',")])
html = aplicar(html, [('index', 'mejoras-m39 (Todos = todo prendido 23/12/2026)', 'mejoras-m40 (proyectos 23/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v40-m39', 'sobse-incidencias-v41-m40')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
