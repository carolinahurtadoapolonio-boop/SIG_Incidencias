"""Convierte el levantamiento GAEL Merced 2000 (visor/data/merced-2000/merced_2000.geojson)
en reportes de la app Incidencias Urbanas, como HISTÓRICO CERRADO, con el catálogo m5.

Uso: python3 -I historico-gael/gael_a_app.py            (desde la raíz del repositorio)
Salida: historico-gael/gael_historico.json  (sin URLs de fotos; las pone subir_gael.py)

- Folio fijo por registro: HIS-<alcaldía>-<fecha>-<brigada><id>  → volver a cargar no duplica.
- "Existente" entra como inventario; lo demás como cerrado con motivo 'historico'.
- No entra a la cola del Área de control.
- El diagnóstico tal como lo capturó la brigada queda en la descripción."""
import json, os, re, unicodedata, datetime as dt

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEO = os.path.join(RAIZ, 'visor/data/merced-2000/merced_2000.geojson')
CAT = json.load(open(os.path.join(RAIZ, 'app-operador/parches/catalogo_m5.json'), encoding='utf-8'))
OUT = os.path.join(RAIZ, 'historico-gael/gael_historico.json')

def n(t): return re.sub(r'\s+', ' ', unicodedata.normalize('NFKD', str(t or '')).encode('ascii', 'ignore').decode().upper()).strip()
def slug(t): return re.sub(r'[^a-z0-9]+', '_', n(t).lower()).strip('_')

ELEMENTO = {'CARPETA ASFALTICA': 'grupo_a__carpeta_asfaltica', 'SENALIZACION HORIZONTAL': 'grupo_a__senalizacion_horizontal',
            'SENALIZACION VERTICAL': 'grupo_a__senalizacion_vertical', 'BROCAL O REGISTRO': 'grupo_a__brocal_o_registro',
            'BANQUETA': 'grupo_c__banqueta', 'GUARNICION': 'grupo_c__guarnicion', 'LUMINARIA': 'grupo_c__luminaria', 'POSTE': 'grupo_c__poste',
            'MOBILIARIO URBANO': 'grupo_c__mobiliario_urbano', 'ARBOLADO': 'grupo_b__arbolado', 'AREA VERDE': 'grupo_b__area_verde',
            'MURO': 'grupo_b__muro', 'PROBLEMATICA': 'grupo_b__problematica'}
# Diagnósticos del levantamiento que cambian de nombre en el catálogo nuevo
EQUIV = {('grupo_a__brocal_o_registro', 'TAPA DANADA O AUSENTE'): 'tapa_danada', ('grupo_c__luminaria', 'INOPERANTE'): 'dano_funcional',
         ('grupo_c__luminaria', 'MAL ESTADO FISICO'): 'dano_estructural', ('grupo_c__banqueta', 'DEFORMADA'): 'dano_funcional'}
ALCALDIA = {'VENUSTIANO CARRANZA': ('09017', 'VCA'), 'CUAUHTEMOC': ('09015', 'CUH')}
BRIGADA = {'A': 'Gerardo', 'B': 'César', 'C': 'Alexis'}

S = {s['name']: s for s in CAT['S']}
C = {c['name']: c for c in CAT['C'] + CAT['legado']}
etiquetas = {}
for s in CAT['S']:
    for k in ['clasificaciones', 'materiales', 'formas', 'funciones', 'atiende']:
        for v in s.get(k, []): etiquetas[n(v)] = v
def bonito(v):
    if v in (None, ''): return None
    return etiquetas.get(n(v), str(v).strip().capitalize())

feats = json.load(open(GEO, encoding='utf-8'))['features']
salida, sin_diag = [], 0
for f in feats:
    p = f['properties']
    tipo = ELEMENTO[p['ELEMENTO']]
    d = n(p['DIAGNOSTICO'])
    dano = None
    if d != 'SIN DIAGNOSTICO':
        dano = f"{tipo}__{EQUIV.get((tipo, d)) or slug(d)}"
        if dano not in C: raise SystemExit(f'Sin equivalencia: {p["ELEMENTO"]} · {d}')
    else: sin_diag += 1
    inventario = bool(dano and C[dano].get('inventario'))
    brig = p['BRIGADA'][0]
    cve, sig = ALCALDIA[p['ENTIDAD']]
    # El nombre de la foto trae la hora en UTC (las brigadas trabajaron de 10:00 a 18:00 en CDMX, UTC-6).
    # Si no hay foto, se usa el mediodía del primer día del levantamiento.
    m = re.search(r'(\d{14})\.jpg', p['FOTO'] or '')
    utc = dt.datetime.strptime(m.group(1), '%Y%m%d%H%M%S') if m else dt.datetime(2026, 11, 27, 18, 0)
    local = utc - dt.timedelta(hours=6)
    iso = utc.strftime('%Y-%m-%dT%H:%M:%S.000Z')
    folio = f"HIS-{sig}-{local:%Y%m%d}-{brig}{int(p['ID_ORIG']):04d}"
    funcionario = f"Brigada {brig} · {BRIGADA[brig]} (GAEL)"
    notas = [f"Histórico GAEL · Merced 2000 · registro {p['ID']}"]
    if p.get('DIAGNOSTICO_ORIG') and n(p['DIAGNOSTICO_ORIG']) != n(dano and C[dano]['label']): notas.append(f"Capturado como: {p['DIAGNOSTICO_ORIG']}")
    if not dano: notas.append('Sin diagnóstico en el levantamiento')
    if p.get('NOTAS'): notas.append(f"Notas de la brigada: {p['NOTAS']}")
    if p.get('REVISION') == 'POR REVISAR': notas.append(f"Por revisar: {p['REVISION_MOTIVO']}")
    lat, lon = p['LATITUD'], p['LONGITUD']
    r = {'folio': folio, 'inicio': iso, 'fin': iso, 'hoy': f'{local:%Y-%m-%d}', 'fecha_hora': f'{local:%Y-%m-%d %H:%M}',
         'dispositivo': 'GAEL-HISTORICO', 'usuario': 'gael.historico', 'funcionario': funcionario, 'cargo': 'Levantamiento GAEL',
         'brigada': brig, 'area': 'smiu', 'programa': 'merced_2000', 'origen': 'recorrido', 'estado': 'Ciudad de México',
         'colonia': cve, 'cve_col': cve, 'colonia_nombre': '', 'calle': 'Zona Merced 2000', 'cp': '',
         'ubicacion': {'latitud': round(lat, 6), 'longitud': round(lon, 6), 'precision_m': 0, 'liga_maps': f'https://www.google.com/maps?q={lat},{lon}', 'metodo': 'gps'},
         'categoria': S[tipo]['grupo'], 'tipo': tipo, 'dano': dano, 'nivel_riesgo': 'bajo', 'catalogo': 'dx-2026-12-15',
         'descripcion': ' · '.join(notas), 'clasificacion': bonito(p.get('CLASIFICACION')), 'material_elemento': bonito(p.get('MATERIAL')),
         'forma': bonito(p.get('FORMA')), 'funcion': bonito(p.get('FUNCION')), 'atiende': [bonito(p['RESPONSABLE'])] if p.get('RESPONSABLE') else None,
         'largo_m': p.get('LARGO M'), 'ancho_m': p.get('ANCHO M'), 'alto_m': p.get('ALTO M'), 'profundidad_m': p.get('PROFUNDIDAD M'),
         'diametro_m': p.get('DIAMETRO M'), 'piezas': p.get('PIEZAS'),
         'foto_panoramica': '', 'foto_detalle': '', 'fotos_adicionales': [], 'estatus': 'cerrado',
         'atencion': {'estado': 'cerrado', 'canalizaciones': [], 'cerrado_en': iso, 'motivo_cierre': 'inventario' if inventario else 'historico',
                      'verificacion': {'medio': 'no_aplica'},
                      'bitacora': [{'fecha': iso, 'rol': 'capturista', 'usuario': funcionario, 'accion': 'Levantado en campo (GAEL · Merced 2000)', 'detalle': folio},
                                   {'fecha': iso, 'rol': 'capturista', 'usuario': 'Carga histórica',
                                    'accion': 'Registrado como inventario: elemento existente, sin daño' if inventario else 'Cargado como registro histórico (levantamiento previo)'}]},
         '_foto_local': p['FOTO']}
    salida.append({k: v for k, v in r.items() if v not in (None, '') or k in ('foto_panoramica', 'colonia_nombre', 'cp')})
assert len({r['folio'] for r in salida}) == len(salida), 'folios repetidos'
json.dump(salida, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
inv = sum(r['atencion']['motivo_cierre'] == 'inventario' for r in salida)
print(f'{len(salida)} reportes · {inv} inventario · {len(salida) - inv} histórico cerrado · {sin_diag} sin diagnóstico · {sum(1 for r in salida if r.get("_foto_local"))} con foto')
print('tamaño', round(os.path.getsize(OUT) / 1e6, 2), 'MB →', OUT)
