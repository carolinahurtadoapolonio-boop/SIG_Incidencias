"""Incidencias Urbanas m8, sobre m7: ubicación más precisa en campo.
- Recuerda el último modo de ubicación (En el mapa / Mi ubicación) para el siguiente reporte.
- El selector "En el mapa" abre en el último punto fijado (si es de las últimas 3 h) a zoom 18 y se centra solo
  en la persona con el GPS mientras no haya tocado el mapa; botón para centrarse otra vez.
- GPS con precisión peor que ±15 m: no se acepta en silencio; abre el mapa en ese punto con un aviso para ajustarlo.
- Cada reporte guarda ubicacion.rastro: los últimos 6 movimientos del punto (modo, coordenadas, precisión, hora) para revisar casos.
- La tarjeta dice "Ubicación aproximada" y ofrece "Ajustar en el mapa" cuando el GPS es impreciso.
Uso: python3 -I parchar_m8.py <carpeta_m7> <carpeta_salida>"""
import os, shutil, sys
ORIG, D = sys.argv[1], sys.argv[2]
if os.path.exists(D): sys.exit(f'ABORTADO: {D} ya existe')
def leer(p): return open(p, encoding='utf-8').read()
A0 = os.path.join(ORIG, 'assets')
ren = {f: f.replace('-m7.js', '-m8.js') for f in os.listdir(A0) if f.endswith('-m7.js')}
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
CSS = ('.iu8-loc{position:absolute;top:.5rem;right:.5rem;z-index:600;width:2.75rem;height:2.75rem;border-radius:.75rem;'
       'background:#fff;border:1px solid var(--color-arena-300);color:var(--color-guinda);display:flex;align-items:center;'
       'justify-content:center;box-shadow:0 2px 6px #0000002e}'
       '.iu8-aviso{margin:.75rem .875rem 0;padding:.625rem .75rem;border-radius:.75rem;background:#FFF4E5;color:#9A3412;'
       'border:1px solid #FDBA74;font-size:.8125rem;font-weight:600;line-height:1.3}')
AYUDA = ("iuPrec=15,iuUlt={metodo(){try{return localStorage.getItem(`iu_ult_metodo`)||void 0}catch{}},"
         "punto(){try{let e=JSON.parse(localStorage.getItem(`iu_ult_punto`)||`null`);return e&&Date.now()-e.t<108e5?[e.lat,e.lng]:void 0}catch{}},"
         "guardar(e,t,n,r){try{(e===`mapa`||e===`gps`)&&localStorage.setItem(`iu_ult_metodo`,e),(e!==`gps`||r<=iuPrec)&&localStorage.setItem(`iu_ult_punto`,JSON.stringify({lat:t,lng:n,t:Date.now()}))}catch{}}},"
         "iu8Css=(()=>{try{let e=document.createElement(`style`);e.id=`iu-m8-css`,e.textContent=`" + CSS + "`,document.head.appendChild(e)}catch{}})(),"
         "iuGps=(e,t)=>{try{navigator.geolocation.getCurrentPosition(t=>e(t.coords),()=>{},{enableHighAccuracy:!0,timeout:8e3,maximumAge:t||0})}catch{}},")
M = 'index-BBcNN96M-m7.js'
T[M] = aplicar(T[M], [
 ('Ayudas de ubicación (último modo/punto, CSS)', 'ei=({lat:e,lng:t,onFijar:n})=>{', AYUDA + 'ei=({lat:e,lng:t,onFijar:n})=>{'),
 ('Mapa: abre en el último punto fijado',
  '[a,o]=(0,v.useState)(e&&t?[e,t]:$r),[s,c]=(0,v.useState)(!1);',
  '[a,o]=(0,v.useState)(()=>e&&t?[e,t]:iuUlt.punto()||$r),[s,c]=(0,v.useState)(!1);'),
 ('Mapa: zoom de calle', 'center:a,zoom:e&&t?17:14,', 'center:a,zoom:a!==$r?18:14,'),
 ('Mapa: se centra en la persona mientras no lo haya tocado',
  'return s.observe(r.current),i.current=n,()=>{',
  'if(!(e&&t)){let e=!1,t=()=>{e=!0};r.current.addEventListener(`pointerdown`,t),r.current.addEventListener(`wheel`,t),iuGps(t=>{!e&&i.current===n&&t.accuracy<=60&&n.setView([t.latitude,t.longitude],18)},3e4)}return s.observe(r.current),i.current=n,()=>{'),
 ('Mapa: botón para centrarse en mi ubicación',
  'children:[(0,H.jsx)(`div`,{ref:r,className:`absolute inset-0`}),',
  'children:[(0,H.jsx)(`div`,{ref:r,className:`absolute inset-0`}),(0,H.jsx)(`button`,{type:`button`,"aria-label":`Centrar el mapa en mi ubicación`,title:`Centrar en mi ubicación`,onClick:()=>iuGps(e=>i.current?.setView([e.latitude,e.longitude],18)),className:`iu8-loc`,children:(0,H.jsx)(Mn,{className:`w-5 h-5`})}),'),
 ('Ubicación: recordar el último modo', '[g,_]=(0,v.useState)(e.ubicacion.metodo||`gps`)',
  '[g,_]=(0,v.useState)(e.ubicacion.metodo||iuUlt.metodo()||`gps`),[iuAv,iuSAv]=(0,v.useState)(null)'),
 ('Ubicación: guardar modo y punto al fijar', 'let w=(n,r,i,o=`gps`)=>{globalThis.__iu.nuevoTurno(),t({ubicacion:',
  'let w=(n,r,i,o=`gps`)=>{globalThis.__iu.nuevoTurno(),iuUlt.guardar(o,n,r,i),o!==`gps`&&iuSAv(null),t({ubicacion:'),
 ('Rastro de ubicación en el reporte (últimos 6 movimientos del punto)',
  'liga_maps:`https://www.google.com/maps?q=${n},${r}`,metodo:o}}),',
  'liga_maps:`https://www.google.com/maps?q=${n},${r}`,metodo:o,rastro:[...(e.ubicacion.rastro||[]).slice(-5),{m:o,lat:+n.toFixed(6),lng:+r.toFixed(6),p:+i.toFixed(1),t:new Date().toISOString(),v:`m8`}]}}),'),
 ('GPS impreciso: abrir el mapa para ajustar',
  'k===globalThis.__iu.turnoUbic&&w(e.coords.latitude,e.coords.longitude,e.coords.accuracy)',
  'k===globalThis.__iu.turnoUbic&&(w(e.coords.latitude,e.coords.longitude,e.coords.accuracy),e.coords.accuracy>iuPrec&&(iuSAv(Math.round(e.coords.accuracy)),_(`mapa`),b(!0)))'),
 ('Ubicación: al cambiar de modo se quita el aviso', 'te=t=>{globalThis.__iu.nuevoTurno(),_(t),ee(!1),', 'te=t=>{globalThis.__iu.nuevoTurno(),iuSAv(null),_(t),ee(!1),'),
 ('Tarjeta: "Ubicación aproximada" si el GPS es impreciso',
  'className:`font-brand text-sm font-bold text-tinta`,children:`Ubicación fijada`',
  'className:`font-brand text-sm font-bold text-tinta`,children:e.ubicacion.metodo===`gps`&&e.ubicacion.precision_m>iuPrec?`Ubicación aproximada: ajústela en el mapa`:`Ubicación fijada`'),
 ('Tarjeta: botón Ajustar en el mapa', 'onClick:()=>g===`gps`?T():b(!0)',
  'onClick:()=>g===`gps`?e.ubicacion.precision_m>iuPrec?(_(`mapa`),b(!0)):T():b(!0)'),
 ('Tarjeta: texto del botón', 'g===`gps`?`Volver a fijar`:`Cambiar`',
  'g===`gps`?e.ubicacion.precision_m>iuPrec?`Ajustar en el mapa`:`Volver a fijar`:`Cambiar`'),
 ('Mapa: aviso de GPS impreciso',
  ':g===`mapa`?(0,H.jsx)(ei,{...E?{lat:m,lng:h}:{},onFijar:(e,t)=>w(e,t,0,`mapa`)})',
  ':g===`mapa`?(0,H.jsxs)(H.Fragment,{children:[iuAv&&(0,H.jsx)(`p`,{role:`alert`,className:`iu8-aviso`,children:`El GPS de este celular tiene poca precisión (±${iuAv} m). Mueva el mapa hasta dejar el pin sobre el elemento y toque «Fijar aquí».`}),(0,H.jsx)(ei,{...E?{lat:m,lng:h}:{},onFijar:(e,t)=>w(e,t,0,`mapa`)})]})'),
])
T['iu-mejoras-m7.js'] = aplicar(T['iu-mejoras-m7.js'], [('Módulo: versión', "version: 'm7',", "version: 'm8',"), ('Módulo: versión en el aviso', "'Incidencias Urbanas · versión m7',", "'Incidencias Urbanas · versión m8',")])
html = aplicar(html, [('index', 'mejoras-m7 (filtro de personal y prioridad 16/12/2026)', 'mejoras-m8 (ubicación precisa en campo 16/12/2026)')])
sw = aplicar(sw, [('sw', 'sobse-incidencias-v8-m7', 'sobse-incidencias-v9-m8')])
shutil.copytree(ORIG, D); A = os.path.join(D, 'assets')
for f, t in T.items():
    os.remove(os.path.join(A, f)); open(os.path.join(A, ren[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('Listo:', D)
