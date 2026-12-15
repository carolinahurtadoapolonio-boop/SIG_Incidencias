"""Incidencias Urbanas m2: ahorro de datos y diagnóstico de conexión, sobre la versión m1 publicada.
Uso: python3 -I parchar_m2.py <carpeta_m1> <carpeta_salida>
Cada reemplazo debe aparecer exactamente una vez; si no, aborta sin escribir nada."""
import os, shutil, sys

ORIG, D = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.exists(D):
    sys.exit(f'ABORTADO: {D} ya existe')

def leer(p): return open(p, encoding='utf-8').read()

A0 = os.path.join(ORIG, 'assets')
renombres = {f: f.replace('-m1.js', '-m2.js') for f in os.listdir(A0) if f.endswith('-m1.js')}
PRINCIPAL = 'index-BBcNN96M-m1.js'
assert PRINCIPAL in renombres and 'iu-mejoras-m1.js' in renombres, renombres

textos = {f: leer(os.path.join(A0, f)) for f in renombres}
html = leer(os.path.join(ORIG, 'index.html'))
sw = leer(os.path.join(ORIG, 'sw.js'))

# 1) Nombres nuevos en todas las referencias (evita mezclar m1 y m2 en el caché)
def renombrar(t):
    for v, n in renombres.items():
        t = t.replace('./' + v, './' + n).replace('assets/' + v, 'assets/' + n)
    return t
textos = {f: renombrar(t) for f, t in textos.items()}
html = renombrar(html)

# 2) Módulo principal
P = [
 ('API: anotar qué petición falló y el código HTTP',
  "if(!n.ok){let e=await n.json().catch(()=>({}));throw Error(e.error||`Error ${n.status}`)}return n.json()}finally{clearTimeout(i)}}",
  "if(!n.ok){let e=await n.json().catch(()=>({}));throw Object.assign(Error(e.error||`Error ${n.status}`),{__http:n.status})}return n.json()}catch(x){throw globalThis.__iu.marcarError(x,e,t.method,n)}finally{clearTimeout(i)}}"),
 ('Lista de reportes: 60 s para descargar (antes 15 s)',
  "bi=()=>vi(`${_i}/reportes`),",
  "bi=()=>vi(`${_i}/reportes`,{},6e4),"),
 ('Envío: un reporte rechazado ya no bloquea a los demás (1/2)',
  "for(let e of[...Ra]){let t=La.reportes.find(t=>t.folio===e),n=[];",
  "for(let e of[...Ra]){try{let t=La.reportes.find(t=>t.folio===e),n=[];"),
 ('Envío: un reporte rechazado ya no bloquea a los demás (2/2)',
  "Ra.delete(e),Ka(),Ga({}),n.length&&globalThis.__iu.limpiar(n)}Ga({estado:`sincronizado`})}catch{Ga({estado:`sin_conexion`})}finally{Ba=!1}}}",
  "Ra.delete(e),Ka(),Ga({}),n.length&&globalThis.__iu.limpiar(n)}catch(x){if(globalThis.__iu.error(`enviar`,x)!==`servidor`)throw x}}Ga({estado:Ra.size?`sin_conexion`:`sincronizado`})}catch{Ga({estado:`sin_conexion`})}finally{Ba=!1}}}"),
 ('Sincronización: sin descargas encimadas, lista cada 5 min en campo y aviso honesto',
  "Qa=async()=>{try{if(za<0)return await Ya();await Ja();let{version:e}=await yi();e!==za&&!Ba?await Ya():La.estado!==`enviando`&&Ga({estado:Ra.size?`sin_conexion`:`sincronizado`})}catch{Ga({estado:`sin_conexion`})}}",
  "Qa=async()=>{let u=globalThis.__iu;if(u.ocupado)return;u.ocupado=!0;try{if(za<0)return u.marcarLista(),await Ya();await Ja();let{version:e}=await yi();e!==za&&!Ba&&u.tocaLista()?(u.marcarLista(),await Ya()):La.estado!==`enviando`&&Ga({estado:Ra.size?`sin_conexion`:`sincronizado`})}catch(t){u.error(`sincronizar`,t),Ga({estado:Ra.size||za<0||navigator.onLine===!1?`sin_conexion`:`sincronizado`})}finally{u.ocupado=!1}}"),
 ('Fotos: registrar el error antes de guardarla en el teléfono',
  "catch(e){if(o)return globalThis.__iu.guardarFoto(n);",
  "catch(e){globalThis.__iu.error(`foto`,e);if(o)return globalThis.__iu.guardarFoto(n);"),
 ('Aviso flotante en campo: que se pueda tocar (antes los toques pasaban al mapa)',
  "z-[1200] shadow-md rounded-full bg-white pointer-events-none`,children:(0,H.jsx)(no,",
  "z-[1200] shadow-md rounded-full bg-white cursor-pointer`,children:(0,H.jsx)(no,"),
 ('Aviso de estado: texto según el tipo de falla y detalle al tocarlo',
  "`Sincronizado`;return(0,H.jsxs)(`span`,{role:`status`,title:r?`Los cambios se guardan en este dispositivo y se enviarán al recuperar la señal.`:void 0,",
  "`Sincronizado`;i=globalThis.__iu.etiqueta(e,t,i);return(0,H.jsxs)(`span`,{role:`status`,onClick:()=>globalThis.__iu.mostrarDiagnostico(e,t,i),title:r?globalThis.__iu.detalle()||`Los cambios se guardan en este dispositivo y se enviarán al recuperar la señal.`:void 0,"),
]
s = textos[PRINCIPAL]
for nombre, viejo, nvo in P:
    n = s.count(viejo)
    if n != 1:
        sys.exit(f'ABORTADO: "{nombre}" aparece {n} veces')
    s = s.replace(viejo, nvo)
    print('✓', nombre)
textos[PRINCIPAL] = s

# 3) Módulo de mejoras: funciones de sincronización y diagnóstico
m = textos['iu-mejoras-m1.js']
cab_v = "   Incidencias Urbanas · mejoras de campo (informe Geomática 04/12/2026)\n"
cab_n = cab_v + ("   m2 (07/12/2026): lista completa máx. cada 5 min en campo, 60 s para\n"
                 "   descargarla, aviso que distingue sin señal / señal débil / error del\n"
                 "   servidor, y registro de los últimos errores (tocar el aviso).\n")
aux_v = "  var iu = {\n"
aux_n = ("  var DIAG = 'sobse_iu_diagnostico';\n"
         "  var TIPOS = { sin_red: 'Teléfono sin red', red: 'No se pudo conectar con el servidor',\n"
         "               tiempo: 'Tiempo de espera agotado', servidor: 'El servidor rechazó la petición' };\n"
         "  function leerDiag() { try { return JSON.parse(localStorage.getItem(DIAG) || '[]'); } catch (_) { return []; } }\n"
         "  function hora(t) { return new Date(t).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }); }\n"
         "  function accion(r) {\n"
         "    var ruta = r.ruta || '', met = r.metodo || 'GET';\n"
         "    if (ruta === '/version') return 'consultar versión';\n"
         "    if (ruta === '/reportes' && met === 'GET') return 'descargar lista de reportes';\n"
         "    if (ruta.indexOf('/reportes/lote') === 0) return 'enviar lote';\n"
         "    if (ruta.indexOf('/reportes/') === 0) return 'enviar reporte ' + decodeURIComponent(ruta.slice(10));\n"
         "    if (ruta.indexOf('/evidencias') === 0) return 'subir foto o video';\n"
         "    return r.op || 'sincronizar';\n"
         "  }\n\n" + aux_v)
fin_v = "\n  };\n\n  iu.listo = iu.precargar();"
fin_n = "\n" + leer(os.path.join(HERE, 'iu_m2_sync.js')).rstrip('\n') + fin_v
for nombre, viejo, nvo in [('cabecera', cab_v, cab_n), ('auxiliares', aux_v, aux_n), ('funciones m2', fin_v, fin_n)]:
    if m.count(viejo) != 1:
        sys.exit(f'ABORTADO: {nombre} del módulo de mejoras')
    m = m.replace(viejo, nvo)
textos['iu-mejoras-m1.js'] = m

# 4) index.html y service worker
mv = '<meta name="iu-version" content="mejoras-m1 (informe Geomática 04/12/2026)" />'
if html.count(mv) != 1: sys.exit('ABORTADO: meta iu-version')
html = html.replace(mv, '<meta name="iu-version" content="mejoras-m2 (ahorro de datos y diagnóstico de conexión, 07/12/2026)" />')
v = "const CACHE_VERSION = 'sobse-incidencias-v2-m1';"
if sw.count(v) != 1: sys.exit('ABORTADO: CACHE_VERSION')
sw = sw.replace(v, "const CACHE_VERSION = 'sobse-incidencias-v3-m2';")

# Escribir: copia completa de m1 y reemplazo de los archivos cambiados
shutil.copytree(ORIG, D)
A = os.path.join(D, 'assets')
for f, t in textos.items():
    os.remove(os.path.join(A, f))
    open(os.path.join(A, renombres[f]), 'w', encoding='utf-8').write(t)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('\nListo en', D)
