"""Incidencias Urbanas m4: punto de ubicación fijo, menos datos y menos carga del teléfono (sobre m3).
Uso: python3 -I parchar_m4.py <carpeta_m3> <carpeta_salida>"""
import os, shutil, sys
ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m3.js', '-m4.js') for f in os.listdir(A0) if f.endswith('-m3.js')}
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
M = 'index-BBcNN96M-m3.js'
T[M] = aplicar(T[M], [
 ('Ubicación: turno nuevo al abrir el paso',
  "oi=({formData:e,updateForm:t,onBack:n,onNext:r})=>{let[i,a]=(0,v.useState)(e.ubicacion.latitud?`listo`:`idle`)",
  "oi=({formData:e,updateForm:t,onBack:n,onNext:r})=>{let[i,a]=(0,v.useState)(()=>(globalThis.__iu.nuevoTurno(),e.ubicacion.latitud?`listo`:`idle`))"),
 ('Ubicación: fijar cancela un GPS en camino',
  "let w=(n,r,i,o=`gps`)=>{t({ubicacion:", "let w=(n,r,i,o=`gps`)=>{globalThis.__iu.nuevoTurno(),t({ubicacion:"),
 ('Ubicación: ignorar respuesta tardía del GPS (1/2)',
  "T=()=>{a(`buscando`);let e=()=>{a(`sin_senal`),b(!0)};",
  "T=()=>{a(`buscando`);let k=globalThis.__iu.nuevoTurno(),e=()=>{k===globalThis.__iu.turnoUbic&&(a(`sin_senal`),b(!0))};"),
 ('Ubicación: ignorar respuesta tardía del GPS (2/2)',
  "navigator.geolocation.getCurrentPosition(e=>w(e.coords.latitude,e.coords.longitude,e.coords.accuracy),e,",
  "navigator.geolocation.getCurrentPosition(e=>{k===globalThis.__iu.turnoUbic&&w(e.coords.latitude,e.coords.longitude,e.coords.accuracy)},e,"),
 ('Ubicación: cambiar de modo cancela el GPS',
  "te=t=>{_(t),ee(!1),a(e=>e===`sin_senal`?`idle`:e),",
  "te=t=>{globalThis.__iu.nuevoTurno(),_(t),ee(!1),a(t=>t===`sin_senal`||t===`buscando`?m?`listo`:`idle`:t),"),
 ('Mapa del punto: el zoom conserva el centro',
  "nr.default.map(r.current,{center:a,zoom:e&&t?17:14,zoomControl:!1,",
  "nr.default.map(r.current,{center:a,zoom:e&&t?17:14,touchZoom:`center`,scrollWheelZoom:`center`,doubleClickZoom:`center`,zoomControl:!1,"),
 ('Mapa del punto: "Fijar aquí" toma el centro real',
  "onClick:()=>n(a[0],a[1]),", "onClick:()=>{let e=globalThis.__iu.centroFijo(i.current,a);o(e),n(e[0],e[1])},"),
 ('Datos: lista guardada en el teléfono',
  "bi=()=>vi(`${_i}/reportes`,{},6e4),", "bi=()=>globalThis.__iu.lista(()=>vi(`${_i}/reportes`,{},6e4)),"),
 ('Datos: agregar lo enviado a la lista guardada',
  "await xi(t)}Ra.delete(e)", "await xi(t),await globalThis.__iu.agregarLista(t)}Ra.delete(e)"),
 ('Batería: sondeo más espaciado en campo',
  "setInterval(Qa,8e3)", "setInterval(()=>globalThis.__iu.tocaRevisar(Ra.size)&&Qa(),8e3)"),
 ('Batería: la lista muestra los 100 más recientes',
  "(0,H.jsx)(`div`,{className:`space-y-2.5`,children:e.map((e,t)=>{let n=We(e),r=wt(e);",
  "e.length>100&&(0,H.jsx)(`p`,{className:`text-xs text-stone-600 px-1`,children:`Se muestran los 100 más recientes. Use Filtros o el mapa para ver los demás.`}),(0,H.jsx)(`div`,{className:`space-y-2.5`,children:e.slice(0,100).map((e,t)=>{let n=We(e),r=wt(e);"),
 ('Datos: fotos de 1280 px (antes 1600)', "wi=1600,", "wi=1280,"),
 ('Datos: calidad JPEG 0.72 (antes 0.78)', "i.toBlob(e,`image/jpeg`,.78)", "i.toBlob(e,`image/jpeg`,.72)"),
 ('Batería: puntos del mapa en un solo lienzo',
  "i.push([o,s]),nr.default.marker([o,s],{icon:",
  "i.push([o,s]),(d?nr.default.circleMarker([o,s],{renderer:n.__iuLienzo||(n.createPane(`iuPuntos`).style.zIndex=350,n.__iuLienzo=nr.default.canvas({pane:`iuPuntos`,padding:.3,tolerance:8})),pane:`iuPuntos`,radius:u?4:7,color:`#fff`,weight:2,fillColor:I(n_)===`cerrado`?Or:rr[ar(n_.nivel_riesgo)].color,fillOpacity:1}):nr.default.marker([o,s],{icon:"),
])
# En ese bucle el reporte también se llama "n" y tapa al mapa: se separan los nombres
T[M] = aplicar(T[M], [
 ('  (mapa y reporte con nombres distintos)',
  "a=Tr(e);e.forEach(n=>{let{latitud:o,longitud:s}=n.ubicacion;", "a=Tr(e),iuM=n;e.forEach(n=>{let{latitud:o,longitud:s}=n.ubicacion;"),
 ('  (lienzo del mapa)',
  "renderer:n.__iuLienzo||(n.createPane(`iuPuntos`).style.zIndex=350,n.__iuLienzo=", "renderer:iuM.__iuLienzo||(iuM.createPane(`iuPuntos`).style.zIndex=350,iuM.__iuLienzo="),
 ('  (color del punto)', "fillColor:I(n_)===`cerrado`?Or:rr[ar(n_.nivel_riesgo)].color", "fillColor:I(n)===`cerrado`?Or:rr[ar(n.nivel_riesgo)].color"),
 ('  (cierre del marcador)', "zIndexOffset:c?1e3:l?800:0}).on(`click`,", "zIndexOffset:c?1e3:l?800:0})).on(`click`,"),
])
J = 'iu-mejoras-m3.js'
fin = "\n  };\n\n  iu.listo = iu.precargar();"
T[J] = aplicar(T[J], [
 ('Módulo: auxiliares', "  var iu = {\n", leer(os.path.join(HERE, 'iu_m4_aux.js')) + "  var iu = {\n"),
 ('Módulo: funciones', fin, "\n" + leer(os.path.join(HERE, 'iu_m4_campo.js')).rstrip('\n') + fin),
 ('Módulo: intervalo', "intervaloCampo: 5 * 60 * 1000,", "intervaloCampo: 60 * 60 * 1000,"),
 ('Módulo: comentario', "    // una vez cada 5 minutos;", "    // una vez cada 60 minutos;"),
 ('Módulo: campo', "var campo = /^#\\/campo/.test(location.hash || '');", "var campo = enCampo();"),
 ('Módulo: versión', "version: 'm2',", "version: 'm4',"),
 ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m2',", "'Incidencias Urbanas · versión m4',"),
])
H = 'iu-herramientas-m3.js'
T[H] = aplicar(T[H], [('Dibujo: el lienzo de puntos deja pasar el toque',
  "'.iu-herr-dibujando .leaflet-marker-pane *,", "'.iu-herr-dibujando .leaflet-iuPuntos-pane *,.iu-herr-dibujando .leaflet-marker-pane *,")])
html = aplicar(html, [('index', 'mejoras-m3 (dibujo y medición en mapas, 09/12/2026)', 'mejoras-m4 (punto fijo, menos datos y batería, 14/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v4-m3', 'sobse-incidencias-v5-m4')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo en', D)
