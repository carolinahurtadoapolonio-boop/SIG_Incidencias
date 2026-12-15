#!/usr/bin/env python3
"""Merced 2000: marca registros por revisar y genera el SQL para PostGIS.

Uso:  python3 merced_revision_postgis.py

1. Lee data/merced-2000/merced_2000.geojson del visor (salida de convert_merced.py).
2. Agrega REVISION ('POR REVISAR' o null) y REVISION_MOTIVO a cada registro
   y reescribe el GeoJSON y el CSV del visor.
3. Escribe merced_2000_postgis.sql junto a este script, listo para cargar en
   sig_sobse > esquema "DIAGNOSTICOS-INCIDENCIAS" > tabla INCIDENCIAS_merced_2000.

Se puede correr las veces que haga falta: recalcula las marcas desde cero.
"""
import csv, json, os

VISOR = os.path.expanduser('~/Desktop/incidencias-v2/data/merced-2000')
GEOJSON = os.path.join(VISOR, 'merced_2000.geojson')
CSV_OUT = os.path.join(VISOR, 'merced_2000.csv')
SQL_OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'merced_2000_postgis.sql')

ESQUEMA = 'DIAGNOSTICOS-INCIDENCIAS'
TABLA = 'INCIDENCIAS_merced_2000'

# Campos que llena la brigada; si todos vienen vacíos el registro es solo punto + foto.
CAMPOS_DATOS = ['DIAGNOSTICO_ORIG', 'CLASIFICACION', 'MATERIAL', 'FORMA', 'FUNCION',
                'RESPONSABLE', 'LARGO M', 'ANCHO M', 'ALTO M', 'PROFUNDIDAD M',
                'DIAMETRO M', 'PIEZAS', 'NOTAS']


def motivos(p):
    m = []
    if all(p.get(k) in (None, '') for k in CAMPOS_DATOS):
        m.append('Registro vacío: solo punto y foto, sin datos')
    elif p.get('DIAGNOSTICO') == 'SIN DIAGNOSTICO':
        m.append('Sin diagnóstico')
    if not p.get('FOTO'):
        m.append('Sin fotografía')
    prof = p.get('PROFUNDIDAD M') or 0
    if prof >= 3:
        m.append(f'Profundidad de {prof} m (¿{prof / 10:g} m?)')
    elif prof >= 1:
        m.append(f'Profundidad de {prof} m (confirmar)')
    largo = p.get('LARGO M') or 0
    if largo >= 100:
        m.append(f'Largo de {largo} m (confirmar)')
    piezas = p.get('PIEZAS') or 0
    if p.get('ELEMENTO') == 'SENALIZACION HORIZONTAL':
        if piezas >= 100:
            m.append(f'{piezas} piezas (¿son metros?)')
    elif piezas >= 30:
        m.append(f'{piezas} piezas (confirmar)')
    return m


# ── 1-2. Marcar y reescribir GeoJSON + CSV del visor ─────────────────────────
data = json.load(open(GEOJSON, encoding='utf-8'))
feats = data['features']
marcados = 0
for f in feats:
    p = f['properties']
    m = motivos(p)
    p['REVISION'] = 'POR REVISAR' if m else None
    p['REVISION_MOTIVO'] = '; '.join(m) if m else None
    marcados += bool(m)

with open(GEOJSON, 'w', encoding='utf-8') as fh:
    json.dump(data, fh, ensure_ascii=False)
with open(CSV_OUT, 'w', newline='', encoding='utf-8-sig') as fh:
    w = csv.DictWriter(fh, fieldnames=list(feats[0]['properties'].keys()))
    w.writeheader()
    for f in feats:
        w.writerow(f['properties'])

# ── 3. SQL para PostGIS ──────────────────────────────────────────────────────
def q(v):
    if v is None or v == '':
        return 'NULL'
    if isinstance(v, (int, float)):
        return repr(v)
    return "'" + str(v).replace("'", "''") + "'"


def fecha(v):  # 27/11/2026 -> '2026-11-27'
    if not v:
        return 'NULL'
    d, mo, y = v.split('/')
    return f"'{y}-{mo}-{d}'"


COLS = ('id, id_original, brigada, zona, elemento, diagnostico, diagnostico_capturado, '
        'clasificacion, material, forma, funcion, responsable, largo_m, ancho_m, alto_m, '
        'profundidad_m, m2, diametro_m, piezas, notas, alcaldia, cuadrante, demarcacion, '
        'fecha, hora, foto, latitud, longitud, revision, revision_motivo, geom')


def fila(p):
    vals = [p['ID'], p['ID_ORIG'], p['BRIGADA'], p['ZONA'], p['ELEMENTO'], p['DIAGNOSTICO'],
            p['DIAGNOSTICO_ORIG'], p['CLASIFICACION'], p['MATERIAL'], p['FORMA'], p['FUNCION'],
            p['RESPONSABLE'], p['LARGO M'], p['ANCHO M'], p['ALTO M'], p['PROFUNDIDAD M'],
            p['M2'], p['DIAMETRO M'], p['PIEZAS'], p['NOTAS'], p['ENTIDAD'], p['CUADRANTE'],
            p['DEMARCACIC']]
    out = [q(v) for v in vals]
    out += [fecha(p['FECHA']), q(p['HORA']), q(p['FOTO']), q(p['LATITUD']), q(p['LONGITUD']),
            q(p['REVISION'] or 'OK'), q(p['REVISION_MOTIVO']),
            f"ST_SetSRID(ST_MakePoint({p['LONGITUD']!r}, {p['LATITUD']!r}), 4326)"]
    return '(' + ', '.join(out) + ')'


ACTUALIZAR = ', '.join(
    f'{c} = EXCLUDED.{c}' for c in COLS.split(', ')
    if c not in ('id', 'revision'))

sql = [f"""-- Merced 2000 · levantamiento de campo (brigadas A, B y C, 27/11 - 01/12/2026)
-- Generado por merced_revision_postgis.py · {len(feats)} registros · {marcados} por revisar
--
-- Destino: base sig_sobse > esquema "{ESQUEMA}".
-- Para usar otro esquema, cambiar ESQUEMA en merced_revision_postgis.py.
-- PostGIS se busca solo, esté en el esquema que esté.
--
-- Se puede volver a cargar: actualiza los registros por ID sin borrar lo que el equipo
-- haya escrito en "observaciones" ni un "CORREGIDO" puesto a mano en "revision".

BEGIN;
-- Esquema destino primero; luego el esquema donde vive PostGIS y la ruta que ya tenía la sesión.
SELECT set_config('search_path',
  '"{ESQUEMA}", '
  || coalesce((SELECT quote_ident(n.nspname) FROM pg_extension e
               JOIN pg_namespace n ON n.oid = e.extnamespace
               WHERE e.extname = 'postgis'), 'public')
  || ', ' || current_setting('search_path'),
  true) AS ruta_de_busqueda;

CREATE TABLE IF NOT EXISTS "{TABLA}" (
  id                    text PRIMARY KEY,         -- brigada-ID, p. ej. A-361
  id_original           text,                     -- ID tal como viene en el CSV de GAEL
  brigada               text,
  zona                  text,
  elemento              text NOT NULL,
  diagnostico           text,                     -- homologado al catálogo del visor
  diagnostico_capturado text,                     -- como lo escribió la brigada
  clasificacion         text,
  material              text,
  forma                 text,
  funcion               text,
  responsable           text,                     -- columna ATENCION del CSV
  largo_m               numeric,
  ancho_m               numeric,
  alto_m                numeric,
  profundidad_m         numeric,
  m2                    numeric,
  diametro_m            numeric,
  piezas                numeric,
  notas                 text,
  alcaldia              text,
  cuadrante             text,
  demarcacion           text,
  fecha                 date,
  hora                  time,
  foto                  text,                     -- ruta relativa dentro del visor
  latitud               double precision,
  longitud              double precision,
  revision              text NOT NULL DEFAULT 'OK'
                        CHECK (revision IN ('OK', 'POR REVISAR', 'CORREGIDO')),
  revision_motivo       text,
  observaciones         text,                     -- libre, para el equipo de control
  actualizado_en        timestamptz NOT NULL DEFAULT now(),
  geom                  geometry(Point, 4326) NOT NULL
);

COMMENT ON TABLE "{TABLA}" IS
  'Merced 2000: levantamiento de campo GAEL, brigadas A (Gerardo), B (Cesar) y C (Alexis), 27/11 al 01/12/2026. Fuente: visor incidencias-v2.';
COMMENT ON COLUMN "{TABLA}".revision IS
  'OK = sin observaciones; POR REVISAR = dato vacío o dudoso (ver revision_motivo); CORREGIDO = la brigada ya lo confirmó o corrigió.';

CREATE INDEX IF NOT EXISTS "{TABLA}_geom_idx"     ON "{TABLA}" USING gist (geom);
CREATE INDEX IF NOT EXISTS "{TABLA}_elemento_idx" ON "{TABLA}" (elemento);
CREATE INDEX IF NOT EXISTS "{TABLA}_revision_idx" ON "{TABLA}" (revision);
"""]

for i in range(0, len(feats), 500):
    bloque = feats[i:i + 500]
    sql.append(f'INSERT INTO "{TABLA}" ({COLS}) VALUES\n'
               + ',\n'.join(fila(f['properties']) for f in bloque)
               + f'\nON CONFLICT (id) DO UPDATE SET {ACTUALIZAR},\n'
               f"  revision = CASE WHEN \"{TABLA}\".revision = 'CORREGIDO'"
               f" AND EXCLUDED.revision = 'POR REVISAR' THEN 'CORREGIDO' ELSE EXCLUDED.revision END,\n"
               '  actualizado_en = now();\n')

sql.append(f"""
-- Resumen después de cargar
SELECT revision, count(*) FROM "{TABLA}" GROUP BY revision ORDER BY revision;

COMMIT;
""")

with open(SQL_OUT, 'w', encoding='utf-8') as fh:
    fh.write('\n'.join(sql))

print(f'{len(feats)} registros · {marcados} por revisar')
for f in feats:
    p = f['properties']
    if p['REVISION']:
        print(f"  {p['ID']:8} {p['ELEMENTO']:25} {p['REVISION_MOTIVO']}")
print('GeoJSON y CSV actualizados en', VISOR)
print('SQL escrito en', SQL_OUT)
