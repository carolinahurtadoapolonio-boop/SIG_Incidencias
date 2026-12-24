"""Incidencias Urbanas m20, sobre m19: panel del reporte, alerta P1 por WhatsApp y Puentes y Gasas.
- El reporte se abre en un panel de alto completo: encabezado corto con Atendida / Canalizar / WhatsApp juntos;
  luego foto grande, avance, datos, «Completar o corregir», cierre, ubicación y bitácora (una sola columna).
- P1 abierto: botón «Alerta P1 por WhatsApp» (mensaje listo: elemento, dirección, Maps, foto, medidas, folio) que queda en la bitácora.
- «Puentes y Gasas» en Canalizar; los reportes de puente (grupo D) se canalizan solos ahí; la capa CEGREP lo indica en cada punto.
Uso: python3 -I parchar_m20.py <carpeta_m19> <carpeta_salida>"""
import os, shutil, sys, json
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m19.js', '-m20.js') for f in os.listdir(A0) if f.endswith('-m19.js')}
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
n = {k: len(json.load(open(os.path.join(ORIG, 'data', 'capas', f)))['filas']) for k, f in [('CEGREP', 'puentes_cegrep.json'), ('V52', 'vialidades52.json')]}
M = 'index-BBcNN96M-m19.js'; s = T[M]
ini, fin = 'iu16Css=(()=>{', '},ls=`#C8156E`'
if s.count(ini) != 1 or s.count(fin) != 1: sys.exit('ABORTADO: no encontré el Área de control de m19')
i, j = s.index(ini), s.index(fin)
capas = leer(os.path.join(HERE, 'iu_m16_capas.js')).strip().replace('__N_CEGREP__', str(n['CEGREP'])).replace('__N_V52__', str(n['V52']))
nuevo = '\n'.join([capas] + [leer(os.path.join(HERE, f)).strip() for f in ['iu_m20_panel.js', 'iu_m19_carpeta.js', 'iu_m12_import.js', 'iu_m10_extra.js', 'iu_m6_control.js']])
s = s[:i] + nuevo[:-1] + s[j:]; print('✓ Área de control m20 (panel, WhatsApp P1, Puentes y Gasas)')

# ── Panel del reporte (ss): encabezado corto con acciones juntas; foto primero; una sola columna ──
a0 = s.index('ss=({rep:e,mesa:t,ahora:n,onChange:r,onSiguiente:i,onVolver:a,extra:iuX})=>{'); a1 = s.index('},iu11Css=', a0)
f = s[a0:a1 + 1]
def corta(t, a, b):
    i = t.index(a); j = t.index(b, i + len(a)); return t[i:j]
h0 = f.index('(0,H.jsxs)(`header`'); h1 = f.index('iuX||null,') + len('iuX||null,')
cab = """(0,H.jsxs)(`header`,{className:`sticky top-0 z-[1100] bg-white border-b border-arena-200 px-4 sm:px-6 pt-2 pb-3 iu20-cab`,children:[(0,H.jsxs)(`div`,{className:`flex items-center justify-between gap-2`,children:[a?(0,H.jsxs)(`button`,{type:`button`,onClick:a,className:`-ml-2 h-9 px-2 rounded-lg text-sm font-semibold text-guinda flex items-center gap-1 hover:bg-papel`,children:[(0,H.jsx)(Vt,{className:`w-5 h-5`}),`Volver`,(0,H.jsx)(`span`,{className:`iu20-largo`,children:` al mapa`})]}):(0,H.jsx)(`span`,{}),(0,H.jsxs)(`div`,{className:`flex items-center gap-1`,children:[(0,H.jsxs)(`button`,{type:`button`,onClick:()=>Ta(e),title:`Exportar PDF`,className:`h-9 px-2 rounded-lg text-sm text-stone-600 hover:text-guinda hover:bg-papel flex items-center gap-1`,children:[(0,H.jsx)(ln,{className:`w-4 h-4`}),`PDF`]}),(0,H.jsx)(Zi,{rep:e,texto:`Tarjeta`,className:`h-9 px-2 rounded-lg text-sm text-stone-600 hover:text-guinda hover:bg-papel flex items-center gap-1`}),i&&(0,H.jsxs)(`button`,{type:`button`,onClick:i,className:`h-9 px-2 rounded-lg text-sm text-stone-600 hover:text-guinda hover:bg-papel flex items-center gap-1`,children:[`Siguiente`,(0,H.jsx)(Zt,{className:`w-4 h-4`})]})]})]}),(0,H.jsxs)(`p`,{className:`text-xs text-stone-500 tabular-nums tracking-wide [overflow-wrap:anywhere]`,children:[e.folio,` · `,U(e),Er(e)&&(0,H.jsx)(`span`,{className:`ml-2 px-1.5 py-0.5 rounded bg-arena-100 text-stone-600`,children:`Demo`})]}),(0,H.jsx)(`h2`,{className:`font-brand text-xl sm:text-2xl font-bold leading-tight text-tinta`,children:wt(e)}),(0,H.jsxs)(`p`,{className:`text-sm text-stone-600 flex items-start gap-1.5 mt-0.5`,children:[(0,H.jsx)(Dn,{className:`w-4 h-4 mt-0.5 shrink-0 text-ocre-700`}),e.calle,` · `,Dt(e)]}),(0,H.jsxs)(`div`,{className:`flex flex-wrap items-center gap-x-3 gap-y-1 mt-2`,children:[(0,H.jsx)(Nr,{risk:e.nivel_riesgo}),(0,H.jsxs)(`span`,{className:`text-sm flex items-center gap-1.5`,style:{color:ve?Yo:`#57534e`},children:[(0,H.jsx)(tn,{className:`w-4 h-4 shrink-0`}),P===null?`Recibido ${et(z(e),n)}`:`Esperando ${$e(P)} · objetivo ${$e(qe[e.nivel_riesgo])}`]})]}),(0,H.jsxs)(`div`,{className:`iu20-acciones mt-3`,children:[_e?(0,H.jsxs)(`button`,{type:`button`,onClick:_e.onClick,className:`rounded-xl font-brand font-bold flex items-center justify-center gap-2 transition-colors bg-guinda hover:bg-guinda-700 text-white`,children:[(0,H.jsx)(N,{className:`w-5 h-5`}),_e.label]}):(0,H.jsxs)(`span`,{className:`rounded-xl font-brand font-bold flex items-center justify-center gap-2 bg-verde-50 text-verde`,children:[(0,H.jsx)(En,{className:`w-5 h-5`}),We(e)?`Inventario`:`Atendida`]}),o!==`cerrado`&&(0,H.jsx)(iuCanal,{rep:e,mesa:t,onChange:r}),(0,H.jsx)(iuWa,{rep:e,mesa:t,onChange:r})]})]}),"""
f = f[:h0] + cab + f[h1:]
b0 = f.index('(0,H.jsxs)(`div`,{className:`px-4 sm:px-6 xl:px-8 py-4 sm:py-6 grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6`,children:[')
R = '(0,H.jsxs)(`div`,{className:`xl:col-span-5 xl:order-2 space-y-6`,children:[$o,$o,'
cerrar = corta(f, 'o!==`cerrado`&&(0,H.jsx)(`section`,{id:`cerrar`', ',o===`cerrado`&&(0,H.jsxs)(es,{titulo:`Cierre`')
cierre = corta(f, 'o===`cerrado`&&(0,H.jsxs)(es,{titulo:`Cierre`', ',(0,H.jsx)(es,{titulo:`Bitácora`')
L = ']}),(0,H.jsxs)(`div`,{className:`xl:col-span-7 xl:order-1 space-y-6`,children:['
bita = corta(f, '(0,H.jsx)(es,{titulo:`Bitácora`', L)
M0 = ',(0,H.jsxs)(`section`,{className:`bg-white rounded-2xl border border-arena-200 overflow-hidden`,children:[(0,H.jsx)(`div`,{className:`relative h-72`'
rep = corta(f, '(0,H.jsxs)(`section`,{className:`bg-white rounded-2xl border border-arena-200 overflow-hidden`,children:[(0,H.jsxs)(`button`', M0)
fin = ']})]})]})}'
assert f.endswith(fin) and f.count(R) == 1 and f.count(L) == 1 and f.count(M0) == 1
mapa = f[f.index(M0) + 1:len(f) - len(fin)]
ev = ',(0,H.jsxs)(`div`,{children:[(0,H.jsx)(`h4`,{className:`text-sm font-semibold mb-1.5`,children:`Evidencia`}),(0,H.jsx)(Pi,{rep:e,columnas:4})]})'
assert rep.count(ev) == 1; rep = rep.replace(ev, '')
assert cerrar.count('o!==`cerrado`&&(0,H.jsx)(`section`') == 1; cerrar = cerrar.replace('o!==`cerrado`&&(0,H.jsx)(`section`', 'o!==`cerrado`&&w&&(0,H.jsx)(`section`')
cuerpo = '(0,H.jsxs)(`div`,{className:`px-4 sm:px-6 py-4 space-y-4 iu20-cuerpo`,children:[(0,H.jsx)(iuFotos,{rep:e}),(0,H.jsx)(`section`,{className:`bg-white rounded-2xl border border-arena-200 px-2 py-3`,children:(0,H.jsx)(is,{rep:e,onIr:ge})}),' + ','.join([rep, 'iuX||null', cerrar, cierre, mapa, bita]) + ']})]})}'
f = f[:b0] + cuerpo
f = f.replace('setTimeout(()=>ge(`cerrar`),0)', 'setTimeout(()=>ge(`cerrar`),80)')
s = s[:a0] + f + s[a1 + 1:]; print('✓ Panel del reporte reorganizado')
s = aplicar(s, [('Puentes: canalización automática', 'ot=e=>{let t=e.atencion?e:at(e);', 'ot=e=>iuPuente(iuOt0(e)),iuOt0=e=>{let t=e.atencion?e:at(e);')])
T[M] = s
T['iu-mejoras-m19.js'] = aplicar(T['iu-mejoras-m19.js'], [('Módulo: versión', "version: 'm19',", "version: 'm20',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m19',", "'Incidencias Urbanas · versión m20',")])
html = aplicar(html, [('index', 'mejoras-m19 (subir carpeta de predio con fotos 17/12/2026)', 'mejoras-m20 (panel del reporte, WhatsApp P1, Puentes y Gasas 17/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v20-m19', 'sobse-incidencias-v21-m20')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
