"""Incidencias Urbanas m6: nueva Área de control (mapa grande + lista + filtros con fecha) y sin Centro de mando, sobre m5.
Uso: python3 -I parchar_m6.py <carpeta_m5> <carpeta_salida>
- #/mando y #/tablero abren el Área de control; se quita la tarjeta y la pestaña del Centro de mando.
- Filtros: estado, fecha (Hoy / 7 / 30 días / rango), prioridad, grupo, alcaldía, origen (App / Histórico GAEL) y buscador.
- En el reporte solo quedan "Marcar como atendida" y "Canalizar a un área" (sin Tomar ni Reabrir).
El componente nuevo está en iu_m6_control.js (reemplaza a cs y usa los mismos datos y funciones)."""
import os, shutil, sys
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m5.js', '-m6.js') for f in os.listdir(A0) if f.endswith('-m5.js')}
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
M = 'index-BBcNN96M-m5.js'; s = T[M]
# 1) Componente del Área de control: se reemplaza completo
ini, fin = 'cs=({folioInicial:e})=>{', '},ls=`#C8156E`'
if s.count(ini) != 1 or s.count(fin) != 1: sys.exit('ABORTADO: no encontré el Área de control')
i, j = s.index(ini), s.index(fin)
nuevo = leer(os.path.join(HERE, 'iu_m6_control.js')).strip()
assert nuevo.rstrip().endswith('}'), 'iu_m6_control.js debe terminar en }'
s = s[:i] + nuevo[:-1] + s[j:]; print('✓ Área de control nueva (mapa + lista + filtros)')
s = aplicar(s, [
 ('Ruta: #/mando abre el Área de control', 'case`mando`:case`tablero`:return(0,H.jsx)(Zs,{})', 'case`mando`:case`tablero`:return(0,H.jsx)(cs,{})'),
 ('Inicio: sin tarjeta de Centro de mando',
  ',{href:`#/mando`,icon:Sn,title:`Centro de mando`,desc:`Analiza la operación completa: volumen, tiempos de atención y zonas críticas.`}]', ']'),
 ('Inicio: texto de la tarjeta del Área de control',
  'desc:`Atiende la cola de incidencias y da seguimiento hasta que quedan atendidas.`',
  'desc:`Consulta los reportes en el mapa, filtra por fecha, prioridad, grupo y alcaldía, y márcalos como atendidos o canalízalos.`'),
 ('Encabezado: sin pestañas de rol (escritorio)',
  'className:`hidden lg:flex bg-papel p-1 rounded-xl items-center border border-arena-200`,children:Do(e,`px-4`)', 'className:`hidden`,children:null'),
 ('Encabezado: sin pestañas de rol (celular)',
  'className:`lg:hidden col-span-3 row-start-3 bg-papel p-1 rounded-xl grid grid-cols-2 border border-arena-200`,children:Do(e,`justify-center px-2`)', 'className:`hidden`,children:null'),
 # 2) Ficha del reporte: solo Marcar como atendida y Canalizar
 ('Reporte: acción principal = Marcar como atendida',
  '_e=o===`nuevo`?{label:`Tomar incidencia`,icon:mn,onClick:()=>r(e=>st(e,t),`Incidencia en proceso.`)}:o===`en_atencion`?{label:`Marcar como atendida`,icon:En,onClick:()=>{T(!0),setTimeout(()=>ge(`cerrar`),0)}}:o===`canalizado`&&l?{label:`Registrar respuesta`,icon:kn,onClick:()=>ge(`canalizaciones`)}:o===`canalizado`?{label:`Marcar como atendida`,icon:En,onClick:()=>{T(!0),setTimeout(()=>ge(`cerrar`),0)}}:{label:`Reabrir`,icon:Rn,onClick:()=>r(e=>ut(e,t),`Incidencia reabierta.`)},N=_e.icon,',
  '_e=o===`cerrado`?null:{label:`Marcar como atendida`,icon:En,onClick:()=>{T(!0),setTimeout(()=>ge(`cerrar`),0)}},N=_e?.icon,'),
 ('Reporte: botón principal + Canalizar (y sello si ya está atendida)',
  'children:[(0,H.jsxs)(`button`,{type:`button`,onClick:_e.onClick,className:`h-12 px-6 rounded-xl font-brand font-bold flex items-center justify-center gap-2 transition-colors ${o===`cerrado`?`border-2 border-guinda text-guinda hover:bg-guinda-50`:`bg-guinda hover:bg-guinda-700 text-white`}`,children:[(0,H.jsx)(N,{className:`w-5 h-5`}),_e.label]}),',
  'children:[_e?(0,H.jsxs)(`button`,{type:`button`,onClick:_e.onClick,className:`h-12 px-6 rounded-xl font-brand font-bold flex items-center justify-center gap-2 transition-colors bg-guinda hover:bg-guinda-700 text-white`,children:[(0,H.jsx)(N,{className:`w-5 h-5`}),_e.label]}):(0,H.jsxs)(`span`,{className:`h-12 px-6 rounded-xl font-brand font-bold flex items-center justify-center gap-2 bg-verde-50 text-verde`,children:[(0,H.jsx)(En,{className:`w-5 h-5`}),We(e)?`Inventario`:`Atendida`]}),o!==`cerrado`&&(0,H.jsx)(iuCanal,{rep:e,mesa:t,onChange:r}),'),
 ('Reporte: cierre también desde Sin atender',
  'o!==`nuevo`&&o!==`cerrado`&&(0,H.jsx)(`section`,{id:`cerrar`', 'o!==`cerrado`&&(0,H.jsx)(`section`,{id:`cerrar`'),
 ('Reporte: botón para volver al mapa (también en escritorio)',
  'className:`lg:hidden -ml-2 mb-2 h-11 px-2 rounded-lg text-sm font-semibold text-guinda flex items-center gap-1.5 hover:bg-papel`,children:[(0,H.jsx)(Vt,{className:`w-5 h-5`}),` Volver a la cola`]',
  'className:`-ml-2 mb-2 h-11 px-2 rounded-lg text-sm font-semibold text-guinda flex items-center gap-1.5 hover:bg-papel`,children:[(0,H.jsx)(Vt,{className:`w-5 h-5`}),` Volver al mapa`]'),
 ('Reporte: Siguiente en la lista', 'Siguiente en la cola ', 'Siguiente en la lista '),
 ('Lista: canalizaciones como áreas', 'instancia${s>1?`s`:``} sin responder', 'área${s>1?`s`:``} sin responder'),
])
T[M] = s
T['iu-mejoras-m5.js'] = aplicar(T['iu-mejoras-m5.js'], [('Módulo: versión', "version: 'm5',", "version: 'm6',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m5',", "'Incidencias Urbanas · versión m6',")])
html = aplicar(html, [('index', 'mejoras-m5 (catálogo de elementos 15/12/2026)', 'mejoras-m6 (nueva Área de control 16/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v6-m5', 'sobse-incidencias-v7-m6')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
