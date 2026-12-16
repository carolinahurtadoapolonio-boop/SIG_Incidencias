"""Convierte el Excel 'CATALOGO DE ELEMENTOS DIAGNOSTICO URBANO INTEGRAL.xlsx' al catálogo de la app.
Uso: python catalogo_excel_a_app.py <excel> <app.json (catálogo actual x,S,C)> <salida.json>
Conserva el id interno de cada elemento/diagnóstico que ya existía (los reportes viejos no se pierden)
y manda a 'legado' los diagnósticos que salen del formulario."""
import json, re, sys, unicodedata, openpyxl
XL, APP, OUT = sys.argv[1:4]

def n(t): return re.sub(r'\s+', ' ', unicodedata.normalize('NFKD', str(t)).encode('ascii', 'ignore').decode().upper()).strip(' •.\t/')
def lista(v):
    out = []
    for x in re.split(r'[\n/•]|\s{3,}', str(v or '')):
        x = re.sub(r'\s+', ' ', x).strip(' •.\t')
        if x and x != '-' and n(x) not in [n(y) for y in out]: out.append(x)
    return out
def slug(t): return re.sub(r'[^a-z0-9]+', '_', n(t).lower()).strip('_')

ACENTOS = {'ELECTRICA':'eléctrica','ESTETICO':'estético','FISICO':'físico','OPTICA':'óptica','DANO':'daño','DANADA':'dañada','DANADO':'dañado',
 'LAMINA':'lámina','PELICULA':'película','GALIBO':'gálibo','CILINDRICA':'cilíndrica','INFORMACION':'información','IDENTIFICACION':'identificación',
 'DESVIO':'desvío','MULTIPLE':'múltiple','TURISTICA':'turística','PUBLICO':'público','PUBLICA':'pública','MENSULA':'ménsula','MENSULAS':'ménsulas',
 'ALINEACION':'alineación','SEMAFORO':'semáforo','TELEFONIA':'telefonía','TENSION':'tensión','SENALIZACION':'señalización','RETEN':'retén','MULTIFUNCION':'multifunción',
 'TELECOMUNICACION':'telecomunicación','TRANSITO':'tránsito','PARQUIMETRO':'parquímetro','MODULO':'módulo','AUTOBUS':'autobús','TELEFONO':'teléfono','BUZON':'buzón',
 'PLASTICO':'plástico','REGULACION':'regulación','DEPOSITO':'depósito','COMUNICACION':'comunicación','CONTENCION':'contención','DELIMITACION':'delimitación',
 'PROTECCION':'protección','RESTRICCION':'restricción','MAMPOSTERIA':'mampostería','GAVION':'gavión','CAMELLON':'camellón','AREA':'área','AREAS':'áreas','CONTAMINACION':'contaminación',
 'INVASION':'invasión','DEFORMACION':'deformación','PERDIDA':'pérdida','SOCAVON':'socavón','HIDRAULICO':'hidráulico','ASFALTICA':'asfáltica','CANALIZACION':'canalización',
 'LINEA':'línea','ORIENTACION':'orientación','PREVENCION':'prevención','ADVERTENCIA':'advertencia','OBSTACULOS':'obstáculos','ENERGIA':'energía','ANTIDESLUMBRAMIENTO':'antideslumbramiento',
 'CONFIBICIS':'confibicis','VIGILACIA':'vigilancia','VIGILANCIA':'vigilancia','ADOQUIN':'adoquín','GUARNICION':'guarnición','POTENCIAL':'potencial'}
def etiqueta(t, conocidas):
    k = n(t)
    if k in conocidas: return conocidas[k]
    pal = [ACENTOS.get(w, w.lower()) for w in k.split(' ')]
    s = ' '.join(pal)
    s = re.sub(r'\b(cdmx|c5|dgoiv|dgsus|cfe|telmex|sepomex|segiagua|secgob|dgpest|u\.s\.m|led)\b', lambda m: m.group(0).upper(), s)
    s = s.replace('(autobus)', '(autobús)')
    return s[0].upper() + s[1:]

CORRIGE = {'DGOV': 'DGOIV', 'VIGILACIA': 'VIGILANCIA'}
SINONIMO = {'RODERA': 'AHUELLAMIENTO', 'AGRIETAMIENTO POR FATIGA': 'ACOCODRILAMIENTO', 'TAPA DESNIVELADA': 'DESNIVELADO'}
INVENTARIO = {'EXISTENTE', 'NO APLICA'}
ELEM_ID = {'SUPERFICIE DE RODADURA': 'grupo_a__carpeta_asfaltica'}
GRUPO = {'A': 'grupo_a', 'B': 'grupo_c', 'C': 'grupo_b'}

A = json.load(open(APP))
viejoS = {s['name']: s for s in A['S']}
porOrig = {(s['grupo'], n(s['original'])): s for s in A['S']}
conocidas = {}
for s in A['S']:
    for c in ['clasificaciones', 'subclasificaciones', 'materiales', 'formas', 'funciones']:
        for v in s[c]: conocidas[n(v)] = v
for c in A['C']: conocidas[n(c['label'])] = c['label']
for s in A['S']: conocidas[n(s['label'])] = s['label']

ws = openpyxl.load_workbook(XL, data_only=True).active
filas, grupo, el = [], None, None
for r in ws.iter_rows(values_only=True):
    r = list(r) + [None] * 15
    if str(r[1]).strip() == 'GRUPO': continue
    if r[1]: grupo = str(r[1]).strip()
    if r[2]:
        el = dict(grupo=grupo, nombre=str(r[2]).strip(), diag=[], clas=lista(r[5]), mat=lista(r[6]), forma=lista(r[7]), estr=lista(r[8]),
                  fun=lista(r[9]), atiende=lista(r[10]), uni=[u.strip() for u in str(r[11] or '').split(',') if u.strip() not in ('', '-')], med=str(r[12] or ''))
        filas.append(el)
    if el is None: continue
    if r[3]: el['diag'].append((str(r[3]).strip(), lista(r[10]) if (r[10] and not r[2]) else None))
    elif r[5] and not r[2]: el['clas'] += lista(r[5])

MED = [('largo', 'largo_m', 'Largo (m)'), ('ancho', 'ancho_m', 'Ancho (m)'), ('alt', 'alto_m', 'Alto (m)'), ('profundidad', 'profundidad_m', 'Profundidad (m)'), ('diametro', 'diametro_m', 'Diámetro (m)')]
nuevoS, nuevoC, usados, reporte = [], [], set(), []
for e in filas:
    g = GRUPO[e['grupo']]
    viejo = viejoS.get(ELEM_ID.get(n(e['nombre']), '')) or porOrig.get((g, n(e['nombre'])))
    sid = viejo['name'] if viejo else f"{g}__{slug(e['nombre'])}"
    fix = lambda l: [CORRIGE.get(n(x), x) for x in l]
    at = [etiqueta(x, conocidas) for x in fix(e['atiende'])]
    m = e['med'].lower()
    medidas = [{'campo': c, 'label': ('Altura (m)' if c == 'alto_m' and 'altura' in m else lb)} for k, c, lb in MED if k in n(m).lower()]
    if 'pza' in e['uni'] or 'pza' in m: medidas.append({'campo': 'piezas', 'label': 'Número de piezas'})
    s = {'name': sid, 'label': etiqueta(e['nombre'], {}), 'grupo': g, 'textoLibre': False, 'original': e['nombre'].upper(), 'estados': [],
         'clasificaciones': [etiqueta(x, conocidas) for x in e['clas']], 'subclasificaciones': [],
         'materiales': [etiqueta(x, conocidas) for x in e['mat']], 'formas': [etiqueta(x, conocidas) for x in e['forma']],
         'estructuras': [etiqueta(x, conocidas) for x in e['estr']], 'funciones': [etiqueta(x, conocidas) for x in fix(e['fun'])],
         'atiende': at, 'unidades': e['uni'], 'medidas': medidas, 'notas': ''}
    if viejo and viejo['label'] and n(viejo['label']) == n(e['nombre']): s['label'] = viejo['label']
    nuevoS.append(s)
    viejosC = {n(c['original']): c for c in A['C'] if c['elemento'] == sid}
    viejosC.update({n(c['label']): c for c in A['C'] if c['elemento'] == sid})
    for d, can in e['diag']:
        k = n(d); vc = viejosC.get(k) or viejosC.get(SINONIMO.get(k, '#'))
        cid = vc['name'] if vc else f"{sid}__{slug(d)}"
        if cid in usados: continue
        usados.add(cid)
        atd = [etiqueta(x, conocidas) for x in fix(can)] if can else at
        nuevoC.append({'name': cid, 'label': etiqueta(d, conocidas if not vc or n(vc['label']) == k else {}), 'elemento': sid, 'original': d.upper(),
                       'atiende': atd, 'inventario': k in INVENTARIO})
        reporte.append(f"{s['label']:26} {('=' if vc and n(vc['label'])==k else '~' if vc else '+')} {nuevoC[-1]['label']}  → {', '.join(atd)}")
D = [s for s in A['S'] if s['grupo'] == 'grupo_d']
idsNuevos = {s['name'] for s in nuevoS}
legado = [c for c in A['C'] if c['elemento'] in idsNuevos and c['name'] not in usados]
json.dump({'S': nuevoS + D, 'C': nuevoC + [c for c in A['C'] if c['elemento'].startswith('grupo_d')], 'legado': legado}, open(OUT, 'w'), ensure_ascii=False, indent=1)
print('\n'.join(reporte)); print('\nSALEN DEL FORMULARIO (los reportes viejos los siguen mostrando):')
for c in legado: print('  ', viejoS[c['elemento']]['label'] if c['elemento'] in viejoS else c['elemento'], '·', c['label'])
print('\nELEMENTOS:'); [print('  ', s['label'], '|', s['name'], '| medidas', [m['campo'] for m in s['medidas']], '| estructura', s['estructuras']) for s in nuevoS]
