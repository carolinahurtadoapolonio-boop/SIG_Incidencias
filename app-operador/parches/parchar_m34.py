"""Diagnóstico Urbano m34, sobre m33 (23/12/2026):
- La app se llama «Diagnóstico Urbano» en todo lo visible (título, inicio, ícono instalado, PDF, Excel). La dirección /INCIDENCIAS_URB/ no cambia.
- Perfil por reporte: «Diagnóstico Urbano» (predeterminado) o «Incidencias Urbanas · Emilio Banda». En campo se elige en «Mi perfil»;
  en el Área de control hay filtro «Perfil» y se puede corregir en «Editar información». El PDF y el WhatsApp salen con el nombre del perfil.
Uso: python3 -I parchar_m34.py <carpeta_m33> <carpeta_salida>"""
import os, shutil, sys, json
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m33.js', '-m34.js') for f in os.listdir(A0) if f.endswith('-m33.js')}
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
M = 'index-BBcNN96M-m33.js'; s = T[M]
ini, fin = 'iu16Css=(()=>{', '},ls=`#C8156E`'
if s.count(ini) != 1 or s.count(fin) != 1: sys.exit('ABORTADO: no encontré el Área de control de m33')
i, j = s.index(ini), s.index(fin)
capas = leer(os.path.join(HERE, 'iu_m16_capas.js')).strip().replace('__N_CEGREP__', str(n['CEGREP'])).replace('__N_V52__', str(n['V52']))
nuevo = '\n'.join([capas] + [leer(os.path.join(HERE, f)).strip() for f in ['iu_m34_perfil.js', 'iu_m31_wa.js', 'iu_m29_cerca.js', 'iu_m28_v52.js', 'iu_m25_prioridad.js', 'iu_m24_atender.js', 'iu_m20_panel.js', 'iu_m19_carpeta.js', 'iu_m12_import.js', 'iu_m10_extra.js', 'iu_m6_control.js']])
P = json.load(open(os.path.join(HERE, 'prioridades_catalogo.json'), encoding='utf-8'))
nuevo = nuevo.replace('__PRIO__', json.dumps(P['prioridad'])).replace('__LEGADO__', json.dumps(P['legado']))
s = s[:i] + nuevo[:-1] + s[j:]; print('✓ Área de control m34 (perfiles y nombre Diagnóstico Urbano)')
s = aplicar(s, [
    ('Campo: guardar perfil', 'let{funcionario:t,cargo:n,area:r}=e;localStorage.setItem(ro,JSON.stringify({funcionario:t.trim(),cargo:n.trim(),area:r}))', 'let{funcionario:t,cargo:n,area:r}=e;localStorage.setItem(ro,JSON.stringify({funcionario:t.trim(),cargo:n.trim(),area:r,perfil:iuPerfilDe(e)}))'),
    ('Campo: perfil en cada reporte', 'area:e.area||`smiu`,programa:', 'area:e.area||`smiu`,perfil:iuPerfilDe(e),programa:'),
    ('Campo: elegir perfil en Mi perfil', '(0,H.jsxs)(`label`,{className:`block space-y-1.5`,children:[(0,H.jsxs)(`span`,{className:Yr,children:[(0,H.jsxs)(`span`,{className:`flex items-center gap-1.5`,children:[(0,H.jsx)(Kt,', '(0,H.jsx)(iuPerfilElegir,{valor:e.perfil,onChange:e=>t({perfil:e})}),(0,H.jsxs)(`label`,{className:`block space-y-1.5`,children:[(0,H.jsxs)(`span`,{className:Yr,children:[(0,H.jsxs)(`span`,{className:`flex items-center gap-1.5`,children:[(0,H.jsx)(Kt,'),
    ('PDF: título por perfil', 'children:`Reporte de incidencia urbana`}', 'children:iuPerfiles[iuPerfilDe(e)].pdf}'),
    ('PDF: continuación por perfil', 'children:`Incidencia urbana · continuación`}', 'children:iuPerfiles[iuPerfilDe(e)].cont}'),
    ('Inicio: nombre', 'children:`Incidencias urbanas`}', 'children:`Diagnóstico Urbano`}'),
    ('Instalar: nombre', 'children:`Instala Incidencias Urbanas`}', 'children:`Instala Diagnóstico Urbano`}'),
])


T[M] = s
T['iu-mejoras-m33.js'] = aplicar(T['iu-mejoras-m33.js'], [('Módulo: versión', "version: 'm33',", "version: 'm34',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m33',", "'Diagnóstico Urbano · versión m34',")])
html = aplicar(html, [('index', 'mejoras-m33 (WhatsApp conciso 23/12/2026)', 'mejoras-m34 (Diagnóstico Urbano y perfiles 23/12/2026)'),
    ('título', '<title>Incidencias Urbanas · Secretaría de Obras y Servicios · Ciudad de México</title>', '<title>Diagnóstico Urbano · Secretaría de Obras y Servicios · Ciudad de México</title>'),
    ('og:title', 'og:title" content="Incidencias Urbanas · Secretaría', 'og:title" content="Diagnóstico Urbano · Secretaría'),
    ('título iPhone', 'apple-mobile-web-app-title" content="Incidencias"', 'apple-mobile-web-app-title" content="Diagnóstico"')])
html = html.replace('seguimiento de incidencias urbanas de la', 'seguimiento del diagnóstico urbano de la')
man = leer(os.path.join(ORIG, 'manifest.webmanifest'))
man = aplicar(man, [('manifest nombre', '"name": "Incidencias Urbanas · SOBSE"', '"name": "Diagnóstico Urbano · SOBSE"'), ('manifest corto', '"short_name": "Incidencias"', '"short_name": "Diagnóstico"'), ('manifest descripción', 'seguimiento de incidencias urbanas de la', 'seguimiento del diagnóstico urbano de la')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v34-m33', 'sobse-incidencias-v35-m34')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
open(os.path.join(D, 'manifest.webmanifest'), 'w', encoding='utf-8').write(man)
print('Listo:', D)
