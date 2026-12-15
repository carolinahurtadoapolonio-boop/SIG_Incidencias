"""Aplica las mejoras del informe de Geomática a la copia compilada de Incidencias Urbanas.
Uso: python3 -I parchar_iu.py <carpeta_copia>
Cada reemplazo debe aparecer exactamente una vez; si no, aborta sin escribir nada."""
import os, sys

D = sys.argv[1]
A = os.path.join(D, 'assets')
SUF = '-m1'
JS = ['index-BBcNN96M.js', 'html2canvas-DV8-JWQl.js', 'html2canvas-pro.esm-BWazlMPK.js',
      'index.es-D5KRHBhN.js', 'jspdf.es.min-BbCAWVMN.js', 'purify.es-Dn3VvdGh.js']
nuevo = {f: f[:-3] + SUF + '.js' for f in JS}

def leer(p): return open(p, encoding='utf-8').read()

textos = {f: leer(os.path.join(A, f)) for f in JS}
html = leer(os.path.join(D, 'index.html'))
sw = leer(os.path.join(D, 'sw.js'))

# 1) Renombrar referencias entre archivos (evita que el caché mezcle versiones)
def renombrar(t):
    for v, n in nuevo.items():
        t = t.replace('./' + v, './' + n).replace('assets/' + v, 'assets/' + n)
    return t
textos = {f: renombrar(t) for f, t in textos.items()}
html = renombrar(html)

# 2) Cambios en el módulo principal
P = [
 ('Fotos y video: guardar en el teléfono si el servidor no responde',
  "Di=async e=>{let t=e.type.startsWith(`image/`),n=t?await Ei(e):e,r=n.type||e.type||`application/octet-stream`;try{return(await vi(`${_i}/evidencias`,{method:`POST`,headers:{\"Content-Type\":r},body:n},t?18e4:3e5)).url}catch(e){throw ",
  "Di=async e=>{let t=e.type.startsWith(`image/`),n=t?await Ei(e):e,r=n.type||e.type||`application/octet-stream`;let o=t||e.type.startsWith(`video/`);if(o&&navigator.onLine===!1)return globalThis.__iu.guardarFoto(n);try{return(await vi(`${_i}/evidencias`,{method:`POST`,headers:{\"Content-Type\":r},body:n},t?3e4:3e5)).url}catch(e){if(o)return globalThis.__iu.guardarFoto(n);throw "),
 ('Fotos: mostrar las guardadas en el teléfono',
  "Oi=e=>e?/^(https?:|data:|blob:)/.test(e)?e:",
  "Oi=e=>e?globalThis.__iu.esLocal(e)?globalThis.__iu.url(e):/^(https?:|data:|blob:)/.test(e)?e:"),
 ('Envío: subir fotos pendientes antes de mandar el reporte',
  "Ja=async()=>{if(!Ba&&Ra.size){Ba=!0,Ga({estado:`enviando`});try{for(let e of[...Ra]){let t=La.reportes.find(t=>t.folio===e);t&&await xi(t),Ra.delete(e),Ka(),Ga({})}Ga({estado:`sincronizado`})}catch{Ga({estado:`sin_conexion`})}finally{Ba=!1}}}",
  "Ja=async()=>{if(!Ba&&Ra.size){Ba=!0,Ga({estado:`enviando`});try{for(let e of[...Ra]){let t=La.reportes.find(t=>t.folio===e),n=[];if(t){let r=await globalThis.__iu.resolverReporte(t,e=>vi(`${_i}/evidencias`,{method:`POST`,headers:{\"Content-Type\":e.type||`image/jpeg`},body:e},e.type.startsWith(`video/`)?3e5:18e4).then(e=>e.url));t=r.reporte,n=r.refs,n.length&&(La={...La,reportes:La.reportes.map(n=>n.folio===e?t:n)},Ka()),await xi(t)}Ra.delete(e),Ka(),Ga({}),n.length&&globalThis.__iu.limpiar(n)}Ga({estado:`sincronizado`})}catch{Ga({estado:`sin_conexion`})}finally{Ba=!1}}}"),
 ('Respaldo de pendientes en IndexedDB',
  "Ka=()=>{Fa(ka,La.reportes),Fa(Ma,[...Ra])}",
  "Ka=()=>{Fa(ka,La.reportes),Fa(Ma,[...Ra]),globalThis.__iu.guardarPendientes(La.reportes.filter(e=>Ra.has(e.folio)))}"),
 ('Recuperar pendientes al abrir la app',
  "try{localStorage.setItem(ja,ur)}catch{}Qa(),setInterval(Qa,8e3)",
  "try{localStorage.setItem(ja,ur)}catch{}globalThis.__iu.leerPendientes().then(e=>{let t=new Set(La.reportes.map(e=>e.folio)),n=e.filter(e=>!t.has(e.folio));n.length&&(n.forEach(e=>Ra.add(e.folio)),Ga({reportes:[...n,...La.reportes]}),Ka(),Ja())}),globalThis.__iu.listo.then(()=>Ga({})),Qa(),setInterval(Qa,8e3)"),
 ('Demo: no volver a sembrar 340 reportes de demostración',
  "Za=async()=>{let e=La.reportes.filter(Er);",
  "Za=async()=>{return;let e=La.reportes.filter(Er);"),
 ('Demo: no generarlos en el teléfono',
  "Na=()=>[...Aa,...Sr()]",
  "Na=()=>[...Aa]"),
 ('Demo: no agregarlos al cargar',
  "[...e.filter(e=>!Er(e)),...Sr()]:Na()",
  "[...e.filter(e=>!Er(e))]:Na()"),
 ('Demo: ocultarlos de mapa, Área de control y Centro de mando',
  "Ga({reportes:qa(t),estado:Ra.size?`enviando`:`sincronizado`})",
  "Ga({reportes:qa(t.filter(e=>!Er(e))),estado:Ra.size?`enviando`:`sincronizado`})"),
 ('Demo: ocultarlos también tras una carga inicial',
  "za=e.version,Ga({reportes:qa(e.reportes),estado:`sincronizado`})",
  "za=e.version,Ga({reportes:qa(e.reportes.filter(e=>!Er(e))),estado:`sincronizado`})"),
 ('Varios diagnósticos: selección múltiple en el formulario',
  "children:[(0,H.jsx)(`span`,{children:`Diagnóstico`}),(0,H.jsx)(`span`,{className:ui,children:`Obligatorio`})]}),(0,H.jsx)(`div`,{className:`flex flex-wrap gap-2`,role:`radiogroup`,\"aria-label\":`Diagnóstico`,children:s.map(t=>(0,H.jsx)(`button`,{type:`button`,role:`radio`,\"aria-checked\":e.dano===t.name,onClick:()=>p(t),className:di(e.dano===t.name),children:t.label},t.name))})",
  "children:[(0,H.jsx)(`span`,{children:`Diagnóstico`}),(0,H.jsx)(`span`,{className:ui,children:`Obligatorio · puede elegir varios`})]}),(0,H.jsx)(`div`,{className:`flex flex-wrap gap-2`,role:`group`,\"aria-label\":`Diagnóstico`,children:s.map(n=>{let r=e.dano===n.name||(e.danos_adicionales||[]).includes(n.name);return(0,H.jsx)(`button`,{type:`button`,role:`checkbox`,\"aria-checked\":r,onClick:()=>globalThis.__iu.alternarDano(e,n,fe,s,p,t),className:di(r),children:n.label},n.name)})})"),
 ('Varios diagnósticos: limpiar al cambiar de elemento',
  "fi={dano:void 0,",
  "fi={dano:void 0,danos_adicionales:void 0,"),
 ('Varios diagnósticos: tarjetas y listas',
  "n=le(e.dano)?.label||e.tipo_otro;return n?`${t} · ${n}`:t}",
  "n=globalThis.__iu.etiquetasDano(e,le)||e.tipo_otro;return n?`${t} · ${n}`:t}"),
 ('Varios diagnósticos: exportación a Excel',
  "{titulo:`DIAGNOSTICO`,ancho:30,valor:e=>le(e.dano)?.label||e.tipo_otro}",
  "{titulo:`DIAGNOSTICO`,ancho:30,valor:e=>globalThis.__iu.etiquetasDano(e,le)||e.tipo_otro}"),
 ('Varios diagnósticos: ficha PDF',
  "o=e.dano&&le(e.dano)?.label||e.tipo_otro||a",
  "o=e.dano&&globalThis.__iu.etiquetasDano(e,le)||e.tipo_otro||a"),
]
principal = nuevo['index-BBcNN96M.js']
s = textos['index-BBcNN96M.js']
for nombre, viejo, nvo in P:
    n = s.count(viejo)
    if n != 1:
        sys.exit(f'ABORTADO: "{nombre}" aparece {n} veces')
    s = s.replace(viejo, nvo)
    print('✓', nombre)
textos['index-BBcNN96M.js'] = s

# 3) index.html: cargar el módulo de mejoras antes que la app
ancla = '<script type="module" crossorigin src="./assets/' + principal + '"></script>'
if html.count(ancla) != 1: sys.exit('ABORTADO: no encontré el script principal en index.html')
html = html.replace(ancla, '<script src="./assets/iu-mejoras-m1.js"></script>\n    ' + ancla)
html = html.replace('<meta charset="UTF-8" />', '<meta charset="UTF-8" />\n    <meta name="iu-version" content="mejoras-m1 (informe Geomática 04/12/2026)" />')

# 4) Service worker: versión de caché nueva para limpiar la anterior
v = "const CACHE_VERSION = 'sobse-incidencias-v1';"
if sw.count(v) != 1: sys.exit('ABORTADO: CACHE_VERSION no encontrada')
sw = sw.replace(v, "const CACHE_VERSION = 'sobse-incidencias-v2-m1';")

# Escribir
for f in JS:
    open(os.path.join(A, nuevo[f]), 'w', encoding='utf-8').write(textos[f])
    os.remove(os.path.join(A, f))
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('\nListo:', ', '.join(nuevo.values()))
