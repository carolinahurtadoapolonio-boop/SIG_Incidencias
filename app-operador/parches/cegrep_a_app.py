"""Convierte la capa Puentes y Gasas CEGREP (capas/Puentes_y_Gasas_CEGREP.geojson) en reportes de la app,
grupo D · Puentes y pasos a desnivel, canalizados a «Puentes y Gasas».

Uso: python3 -I cegrep_a_app.py <salida.json>
- Folio fijo por registro (IU-<alcaldía>-<fecha>-PG<ID>): volver a generarlo da los mismos folios.
- Fecha y hora: las del nombre de la foto; sin foto, 16/12/2026 12:00 (día en que se recibió la capa).
- DIAGNOSTICO → canalizado a Puentes y Gasas (En proceso). ATENDIDO → cerrado, «Atendida por otra área».
- «Junta de puente dañada» y «Ahuellamiento» no tienen diagnóstico en el grupo D del catálogo: entran sin diagnóstico
  y con lo capturado en la descripción (salen en «Sin información» para que se elija)."""
import json, os, re, sys, datetime as dt
AQUI = os.path.dirname(os.path.abspath(__file__))
G = json.load(open(os.path.join(AQUI, 'capas/Puentes_y_Gasas_CEGREP.geojson'), encoding='utf-8'))['features']
ALC = {'Azcapotzalco': '09002', 'Coyoacán': '09003', 'Cuajimalpa de Morelos': '09004', 'Gustavo A. Madero': '09005', 'Iztacalco': '09006',
       'Iztapalapa': '09007', 'La Magdalena Contreras': '09008', 'Milpa Alta': '09009', 'Álvaro Obregón': '09010', 'Tláhuac': '09011',
       'Tlalpan': '09012', 'Xochimilco': '09013', 'Benito Juárez': '09014', 'Cuauhtémoc': '09015', 'Miguel Hidalgo': '09016', 'Venustiano Carranza': '09017'}
SIG = {'09002': 'AZC', '09003': 'COY', '09004': 'CUJ', '09005': 'GAM', '09006': 'IZC', '09007': 'IZP', '09008': 'MCO', '09009': 'MIL', '09010': 'AOB',
       '09011': 'TLH', '09012': 'TLP', '09013': 'XOC', '09014': 'BJU', '09015': 'CUH', '09016': 'MHI', '09017': 'VCA'}
SUP, JUNTA = 'grupo_d__superficie_de_rodadura', 'grupo_d__junta_de_expansion'
DX = {'BACHE': (SUP, 'bache'), 'ACOCODRILAMIENTO': (SUP, 'acocodrilamiento'), 'PERDIDA DE MATERIAL': (SUP, 'perdida_de_material'),
      'DEFORMACION': (SUP, 'deformacion'), 'AHUELLAMIENTO': (SUP, None), 'JUNTA DE PUENTE DAÑADA': (JUNTA, None), 'JUNTA DE PUENTE DANADA': (JUNTA, None)}
ETQ = {'bache': 'Bache', 'acocodrilamiento': 'Acocodrilamiento', 'perdida_de_material': 'Pérdida de material', 'deformacion': 'Deformación'}
import unicodedata
def sin_acento(v): return unicodedata.normalize('NFKD', v).encode('ascii', 'ignore').decode().lower()
ALC = {sin_acento(k): v for k, v in ALC.items()}
def cap(v): return v.strip().capitalize() if v else None
QUIEN = 'Puentes y Gasas CEGREP'
out = []
for f in G:
    p = f['properties']; lon, lat = f['geometry']['coordinates'][:2]
    tipo, dx = DX[p['TIPO']]
    m = re.search(r'_(\d{14})\.jpg', p['FOTO'] or '')
    local = dt.datetime.strptime(m.group(1), '%Y%m%d%H%M%S') if m else dt.datetime(2026, 12, 16, 12, 0)
    iso = (local + dt.timedelta(hours=6)).strftime('%Y-%m-%dT%H:%M:%S.000Z')
    cve = ALC[sin_acento(p['ALCALDIA'])]; folio = f"IU-{SIG[cve]}-{local:%Y%m%d}-PG{int(p['ID']):04d}"
    notas = [f"Diagnóstico CEGREP · registro {p['ID']}"]
    if not dx: notas.append('Capturado como: ' + {'JUNTA DE PUENTE DANADA': 'Junta de puente dañada'}.get(p['TIPO'], cap(p['TIPO'])))
    if not m: notas.append('Sin fecha en el archivo')
    if p.get('OBSERVACIONES'): notas.append(f"Observaciones: {p['OBSERVACIONES']}")
    if p.get('CUADRANTE'): notas.append(f"Cuadrante {p['CUADRANTE']}")
    atendido = p['ESTATUS'] == 'ATENDIDO'
    bit = [{'fecha': iso, 'rol': 'capturista', 'usuario': QUIEN, 'accion': 'Diagnóstico de Puentes y Gasas (CEGREP)', 'detalle': folio},
           {'fecha': iso, 'rol': 'despachador', 'usuario': 'Área de control', 'accion': 'Canalizó a Puentes y Gasas', 'detalle': 'Capa CEGREP cargada como reportes'}]
    if atendido: bit.append({'fecha': iso, 'rol': 'despachador', 'usuario': 'Área de control', 'accion': 'Atendida por otra área', 'detalle': 'Estatus ATENDIDO en CEGREP'})
    med = {k: v for k, v in (('largo_m', p.get('LARGO M')), ('ancho_m', p.get('ANCHO M')), ('profundidad_m', p.get('PROFUNDIDAD M'))) if isinstance(v, (int, float))}
    r = {'folio': folio, 'inicio': iso, 'fin': iso, 'hoy': f'{local:%Y-%m-%d}', 'fecha_hora': f'{local:%Y-%m-%d %H:%M}',
         'dispositivo': 'SOBSE-IMPORTACION', 'usuario': 'area.control', 'funcionario': QUIEN, 'cargo': '', 'brigada': '', 'area': 'smiu',
         'origen': 'recorrido', 'estado': 'Ciudad de México', 'colonia': cve, 'cve_col': cve, 'colonia_nombre': '', 'cp': '',
         'calle': (p.get('VIALIDAD') or '').title() or f'Zona {QUIEN}', 'predio': QUIEN,
         'ubicacion': {'latitud': round(lat, 7), 'longitud': round(lon, 7), 'precision_m': 0, 'liga_maps': f'https://www.google.com/maps?q={lat},{lon}', 'metodo': 'coordenadas'},
         'categoria': 'grupo_d', 'tipo': tipo, 'dano': f'{tipo}__{dx}' if dx else None, 'nivel_riesgo': 'bajo', 'catalogo': 'dx-2026-12-15',
         'descripcion': ' · '.join(notas), 'clasificacion': cap(p.get('CLASIFICACION')), 'material_elemento': cap(p.get('MATERIAL')),
         'atiende': ['Puentes y Gasas'], **med,
         'foto_panoramica': p['FOTO'] if (p['FOTO'] or '').startswith('https://') else '', 'foto_detalle': '', 'fotos_adicionales': [],
         'estatus': 'cerrado' if atendido else 'seguimiento',
         'importacion': {'archivo': 'Puentes_y_Gasas_CEGREP.geojson', 'fila': p['ID'], 'id': p['ID'], 'fecha': '2026-12-17T00:00:00.000Z'},
         'atencion': {'estado': 'cerrado' if atendido else 'canalizado',
                      'canalizaciones': [{'instancia': 'Puentes y Gasas', 'estado': 'atendida' if atendido else 'enviada', 'enviada_en': iso, 'automatica': True}],
                      **({'cerrado_en': iso, 'motivo_cierre': 'atendido_instancia', 'verificacion': {'medio': 'no_aplica'}} if atendido else {}),
                      'bitacora': bit}}
    out.append({k: v for k, v in r.items() if v is not None})
assert len({r['folio'] for r in out}) == len(out), 'folios repetidos'
json.dump(out, open(sys.argv[1], 'w', encoding='utf-8'), ensure_ascii=False)
import collections as c
print(len(out), 'reportes ·', c.Counter(r['atencion']['estado'] for r in out), '· con foto', sum(bool(r['foto_panoramica']) for r in out))
print(c.Counter((r['tipo'].split('__')[1], (r.get('dano') or '—').split('__')[-1]) for r in out))
print('fechas', min(r['hoy'] for r in out), '→', max(r['hoy'] for r in out), '·', round(os.path.getsize(sys.argv[1]) / 1e6, 2), 'MB')
