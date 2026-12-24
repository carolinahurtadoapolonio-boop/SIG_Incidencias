"""Arma carpetas de prueba con el formato de SW Maps. Uso: python3 -I fixture_carpeta.py <destino> <foto.jpg> <gael.json>"""
import csv, json, os, shutil, sys, zipfile
D, FOTO, GAEL = sys.argv[1:4]
B = ['ID','Remarks','Time','Geometry','Latitude','Longitude','Elevation','Ortho Height','Instrument Ht','Fix ID','Horizontal Accuracy','Vertical Accuracy','PDOP','HDOP','VDOP','Satellites in View','Satellites in Use']
def fila(i, la, lo): return {**{k: 0 for k in B[6:]}, 'ID': i, 'Remarks': '', 'Time': '27:16.8', 'Geometry': f'POINTZ({lo} {la} 0.0)', 'Latitude': la, 'Longitude': lo}
def escribe(p, extra, filas):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, B + extra, restval=''); w.writeheader(); w.writerows(filas)
def foto(d, n): os.makedirs(f'{d}/Photos', exist_ok=True); shutil.copy(FOTO, f'{d}/Photos/{n}')
R = f'{D}/Atlampa'; A, BB = f'{R}/ATLAMPA A 151226 GERARDO  CSV', f'{R}/ATLAMPA B 151226 CESAR  CSV'
k = 0
def f(d, i, dx, n=None, pon=True, la=None, **x):
    global k; k += 1; n = n if n is not None else f'20261215{10 + k // 60:02d}{k % 60:02d}00.jpg'
    if n and pon: foto(d, n)
    return {**fila(i, la or round(19.4590 + k * 1e-4, 8), round(-99.1590 + k * 1e-4, 8)), 'DIAGNOSTICO': dx, 'FOTO': n, **x}
CARP = ['DIAGNOSTICO','CLASIFICACION','MATERIAL','ATENCION','LARGO M','ANCHO M','PROFUNDIDAD M','NOTAS','FOTO']
c = [f(A, i + 1, d + ' ', CLASIFICACION='VIALIDAD', MATERIAL='ASFALTO ', ATENCION='DGOIV', **{'LARGO M': 2, 'ANCHO M': 1.5, 'PROFUNDIDAD M': .1}) for i, d in enumerate(['BACHE','ACOCODRILAMIENTO','PERDIDA DE MATERIAL','DEFORMACION','ENCHARCAMIENTO','AHUELLAMIENTO',''])]
c += [f(A, 8, 'BACHE', n='20261215180000.jpg'), f(A, 9, 'BACHE', n='20261215190000.jpg', pon=False), f(A, 10, 'BACHE', n=''), f(A, 11, 'BACHE', la=20.5)]
escribe(f'{A}/CARPETA_ASFALTICA_.csv', CARP, c); shutil.copy(f'{A}/CARPETA_ASFALTICA_.csv', f'{A}/CARPETA_ASFALTICA_copia.csv')
escribe(f'{A}/BROCAL_O_REGISTRO_.csv', ['DIAGNOSTICO','CLASIFICACION','MATERIAL','FORMA','ATENCION','FUNCION','PIEZAS','NOTAS','FOTO'],
  [f(A, 20 + i, d, CLASIFICACION='COLADERA DE BANQUETA ', MATERIAL='HIERRO FUNDIDO', FORMA='CIRCULAR', ATENCION='SEGIAGUA', FUNCION='DRENAJE ', PIEZAS=1) for i, d in enumerate(['EXISTENTE ','DESNIVELADO','AZOLVADO','TAPA DANADA','COSA RARA'])])
escribe(f'{A}/SENALIZACION_VERTICAL_.csv', ['DIAGNOSTICO','NOTAS','FOTO'], [f(A, 30, 'DANO FISICO'), f(A, 31, 'DANO ESTETICO ')])
escribe(f'{BB}/LUMINARIA_.csv', ['DIAGNOSTICO','CLASIFICACION','ATENCION','PIEZAS','NOTAS','FOTO'], [f(BB, 1, '', CLASIFICACION='LED', NOTAS='EXISTENTE', PIEZAS=2, n='20261215180000.jpg'), f(BB, 2, '', NOTAS='DAÑADA')])
escribe(f'{BB}/BANQUETA_.csv', ['DIAGNOSTICO','ATENCION','LARGO','ANCHO M','NOTAS','FOTO'], [f(BB, 3, 'DANO FISICO ', LARGO=150, **{'ANCHO M': 5}), f(BB, 4, 'DEFORMACION')])
escribe(f'{BB}/PROBLEMATICA.csv', ['DIAGNOSTICO','NOTAS','FOTO'], [f(BB, 5, 'CONTAMINACION FISICO'), f(BB, 6, 'INVASION')])
escribe(f'{BB}/AREA_POTENCIAL_.csv', ['DIAGNOSTICO','FOTO'], [])
foto(BB, '20261215235900.jpg')                                                   # foto sin registro
open(f'{R}/resumen.csv', 'w').write('a,b\n1,2\n'); open(f'{R}/.DS_Store', 'w').write('x'); open(f'{R}/recorrido.kml', 'w').write('<kml/>')
# Excel con una hoja por elemento
def hoja(enc, filas):
    cel = lambda v: f'<c t="inlineStr"><is><t>{v}</t></is></c>' if isinstance(v, str) else f'<c><v>{v}</v></c>'
    return '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + ''.join('<row>' + ''.join(map(cel, r)) + '</row>' for r in [enc] + filas) + '</sheetData></worksheet>'
def xf(i, dx):
    r = f(BB, i, dx); return [r['ID'], r['Latitude'], r['Longitude'], r['DIAGNOSTICO'], r['FOTO']]
H = [('ARBOLADO', [xf(40, 'FALTA DE MANTENIMIENTO '), xf(41, 'EXISTENTE')]), ('POSTE', [xf(42, 'DANO ESTETICO')])]
with zipfile.ZipFile(f'{BB}/SW Maps export.xlsx', 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('xl/workbook.xml', '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + ''.join(f'<sheet name="{n}" sheetId="{i+1}" r:id="rId{i+1}"/>' for i, (n, _) in enumerate(H)) + '</sheets></workbook>')
    z.writestr('xl/_rels/workbook.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + ''.join(f'<Relationship Id="rId{i+1}" Type="x" Target="worksheets/sheet{i+1}.xml"/>' for i in range(len(H))) + '</Relationships>')
    for i, (_, r) in enumerate(H): z.writestr(f'xl/worksheets/sheet{i+1}.xml', hoja(['ID','Latitude','Longitude','DIAGNOSTICO','FOTO'], r))
# Merced 2000: registros que ya están en el servidor + 2 nuevos
M = f'{D}/MERCED 2000 A 271126 GERARDO  CSV'; G = [r for r in json.load(open(GAEL)) if r['tipo'] == 'grupo_a__carpeta_asfaltica' and r['brigada'] == 'A']
ya = []
for r in G:
    n = r['inicio'][:10].replace('-', '') + '120000.jpg'; foto(M, n)
    ya.append({**fila(int(r['folio'][-4:]), r['ubicacion']['latitud'] + 4e-7, r['ubicacion']['longitud']), 'DIAGNOSTICO': 'BACHE', 'FOTO': n})
escribe(f'{M}/CARPETA_ASFALTICA_.csv', CARP, ya + [f(M, 9001, 'BACHE'), f(M, 9002, 'BACHE')])
print(len(G), 'de Merced ya cargados')
