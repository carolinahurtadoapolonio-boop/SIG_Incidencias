"""Diagnóstico Urbano m41, sobre m40 (23/12/2026):
- WhatsApp: el reporte se comparte como una tarjeta-imagen (1080×1350) con encabezado de Geomática, barra de prioridad,
  la foto de la incidencia, diagnóstico, elemento, ubicación, proyecto, folio y fecha; el texto queda corto con los enlaces.
  También para «Incidencia atendida» (verde, foto de la atención y quién atendió) y el recordatorio de canalización vencida.
Uso: python3 -I parchar_m41.py <carpeta_m40> <carpeta_salida>"""
import os, shutil, sys, json
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m40.js', '-m41.js') for f in os.listdir(A0) if f.endswith('-m40.js')}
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
M = 'index-BBcNN96M-m40.js'; s = T[M]
ini, fin = 'iu16Css=(()=>{', '},ls=`#C8156E`'
if s.count(ini) != 1 or s.count(fin) != 1: sys.exit('ABORTADO: no encontré el Área de control de m40')
i, j = s.index(ini), s.index(fin)
capas = leer(os.path.join(HERE, 'iu_m16_capas.js')).strip().replace('__N_CEGREP__', str(n['CEGREP'])).replace('__N_V52__', str(n['V52']))
nuevo = '\n'.join([capas] + [leer(os.path.join(HERE, f)).strip() for f in ['iu_m34_perfil.js', 'iu_m40_proyectos.js', 'iu_m31_wa.js', 'iu_m29_cerca.js', 'iu_m28_v52.js', 'iu_m25_prioridad.js', 'iu_m24_atender.js', 'iu_m20_panel.js', 'iu_m19_carpeta.js', 'iu_m12_import.js', 'iu_m10_extra.js', 'iu_m6_control.js']])
P = json.load(open(os.path.join(HERE, 'prioridades_catalogo.json'), encoding='utf-8'))
nuevo = nuevo.replace('__PRIO__', json.dumps(P['prioridad'])).replace('__LEGADO__', json.dumps(P['legado']))
s = s[:i] + nuevo[:-1] + s[j:]; print('✓ Área de control m41 (tarjeta-imagen para WhatsApp)')
T[M] = s
T['iu-mejoras-m40.js'] = aplicar(T['iu-mejoras-m40.js'], [('Módulo: versión', "version: 'm40',", "version: 'm41',"), ('Módulo: versión en el aviso', "'Diagnóstico Urbano · versión m40',", "'Diagnóstico Urbano · versión m41',")])
html = aplicar(html, [('index', 'mejoras-m40 (proyectos 23/12/2026)', 'mejoras-m41 (tarjeta WhatsApp 23/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v41-m40', 'sobse-incidencias-v42-m41')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
