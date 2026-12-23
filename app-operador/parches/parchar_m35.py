"""Diagnóstico Urbano m35, sobre m34 (23/12/2026):
- En la app de campo la prioridad ya no viene marcada (antes arrancaba en P3 y se guardaba sin que nadie la eligiera).
  La cuadrilla debe tocar P1, P2 o P3; sin eso «Continuar» queda bloqueado con «Falta: prioridad».
- Inventario (elemento sin daño) no lleva prioridad: se guarda como P3 por dentro, igual que antes.
- Históricos, Excel/CSV, carpeta y capas siguen con la prioridad automática del catálogo (sin cambios).
Uso: python3 -I parchar_m35.py <carpeta_m34> <carpeta_salida>"""
import os, shutil, sys
ORIG, D = sys.argv[1], sys.argv[2]
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m34.js', '-m35.js') for f in os.listdir(A0) if f.endswith('-m34.js')}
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
M = 'index-BBcNN96M-m34.js'
T[M] = aplicar(T[M], [
    ('Campo: plantilla sin prioridad', 'categoria:``,tipo:``,nivel_riesgo:`bajo`,descripcion:``,catalogo:b,', 'categoria:``,tipo:``,nivel_riesgo:``,descripcion:``,catalogo:b,'),
    ('Campo: ningún botón marcado de inicio', 'xe.map(n=>{let r=ar(e.nivel_riesgo)===n.name,i=rr[n.name].color;', 'xe.map(n=>{let r=e.nivel_riesgo===n.name,i=rr[n.name].color;'),
    ('Campo: prioridad obligatoria', 'o&&!e.dano&&`diagnóstico`,...ge(e)].filter(Boolean)', 'o&&!e.dano&&`diagnóstico`,!c&&e.dano&&!e.nivel_riesgo&&`prioridad`,...ge(e)].filter(Boolean)'),
    ('Guardar: inventario sin prioridad queda P3', 'ot=e=>iuPuente(iuOt0(iuCatalogar(e)))', 'ot=e=>iuPuente(iuOt0(iuCatalogar(e.nivel_riesgo?e:{...e,nivel_riesgo:`bajo`})))'),
])
T['iu-mejoras-m34.js'] = aplicar(T['iu-mejoras-m34.js'], [('Módulo: versión', "version: 'm34',", "version: 'm35',"), ('Módulo: versión en el aviso', "'Diagnóstico Urbano · versión m34',", "'Diagnóstico Urbano · versión m35',")])
html = aplicar(html, [('index', 'mejoras-m34 (Diagnóstico Urbano y perfiles 23/12/2026)', 'mejoras-m35 (prioridad obligatoria en campo 23/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v35-m34', 'sobse-incidencias-v36-m35')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
