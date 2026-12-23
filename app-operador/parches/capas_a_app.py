"""Convierte las capas GeoJSON (Puentes y Gasas CEGREP, Diagnóstico 52 vialidades) a JSON compacto para el Área de control.
Uso: python3 -I capas_a_app.py <carpeta_capas_geojson> <carpeta_salida (build/data/capas)>"""
import json, os, re, sys
SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
ALC = {'ALVARO OBREGON':'Álvaro Obregón','AZCAPOTZALCO':'Azcapotzalco','BENITO JUAREZ':'Benito Juárez','COYOACAN':'Coyoacán','CUAJIMALPA DE MORELOS':'Cuajimalpa de Morelos','CUAJIMALPA':'Cuajimalpa de Morelos','CUAUHTEMOC':'Cuauhtémoc','GUSTAVO A. MADERO':'Gustavo A. Madero','IZTACALCO':'Iztacalco','IZTAPALAPA':'Iztapalapa','LA MAGDALENA CONTRERAS':'La Magdalena Contreras','MAGDALENA CONTRERAS':'La Magdalena Contreras','MIGUEL HIDALGO':'Miguel Hidalgo','MILPA ALTA':'Milpa Alta','TLAHUAC':'Tláhuac','TLALPAN':'Tlalpan','VENUSTIANO CARRANZA':'Venustiano Carranza','XOCHIMILCO':'Xochimilco'}
def alc(v):
    if v is None: return None
    k = re.sub(r'\s+', ' ', str(v)).strip().upper().replace('Á','A').replace('É','E').replace('Í','I').replace('Ó','O').replace('Ú','U')
    return ALC.get(k, str(v).strip().title())
def txt(v):
    if v is None or str(v).strip() == '': return None
    s = re.sub(r'\s+', ' ', str(v)).strip()
    return re.sub(r'\bDANAD([AO])\b', r'DAÑAD\1', re.sub(r'\bDANO\b', 'DAÑO', s))
def num(v):
    try: return None if v in (None, '') else (int(v) if float(v).is_integer() else round(float(v), 3))
    except Exception: return None
def dentro(la, lo): return la and lo and 19.0 < la < 19.65 and -99.4 < lo < -98.9
def escribir(nombre, campos, filas, malos, total):
    json.dump({'campos': campos, 'filas': filas}, open(os.path.join(OUT, nombre), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'{nombre}: {len(filas)} de {total} puntos · sin coordenadas válidas: {malos} · {os.path.getsize(os.path.join(OUT, nombre))/1e6:.2f} MB')
# Puentes y Gasas CEGREP
d = json.load(open(os.path.join(SRC, 'Puentes_y_Gasas_CEGREP.geojson'), encoding='utf-8'))
C = ['id','el','tipo','cla','mat','largo','ancho','prof','vial','alc','cuad','est','obs','foto']; F = []; malos = 0
for f in d['features']:
    p = f['properties']; lo, la = (f.get('geometry') or {}).get('coordinates') or (None, None)
    if not dentro(la, lo): malos += 1; continue
    F.append([round(la, 7), round(lo, 7), str(p['ID']), txt(p['ELEMENTO']), txt(p['TIPO']), txt(p['CLASIFICACION']), txt(p['MATERIAL']), num(p['LARGO M']), num(p['ANCHO M']), num(p['PROFUNDIDAD M']), txt(p['VIALIDAD']), alc(p['ALCALDIA']), txt(p['CUADRANTE']) and txt(p['CUADRANTE']).upper(), txt(p['ESTATUS']), txt(p['OBSERVACIONES']), p['FOTO'] if str(p.get('FOTO') or '').startswith('https://') else None])
escribir('puentes_cegrep.json', C, F, malos, len(d['features']))
# Diagnóstico 52 vialidades (las coordenadas vienen en LATITUD/LONGITUD; 20 no traen geometría)
d = json.load(open(os.path.join(SRC, 'Diagnostico_de_incidencias_52_vialidades.geojson'), encoding='utf-8'))
C = ['id','el','dx','largo','ancho','alto','m2','diam','piezas','vial','orden','alc','cuad','foto']; F = []; malos = 0
for f in d['features']:
    p = f['properties']; la, lo = p.get('LATITUD'), p.get('LONGITUD')
    if not dentro(la, lo):
        c = ((f.get('geometry') or {}).get('coordinates') or [[None, None]])
        lo, la = (c[0][:2] if c and c[0] else (None, None))
        if not dentro(la, lo): malos += 1; continue
    F.append([round(la, 7), round(lo, 7), str(p['ID']), txt(p['ELEMENTO']), txt(p['DIAGNOSTICO']), num(p['LARGO M']), num(p['ANCHO M']), num(p['ALTO M']), num(p['M2']), num(p['DIAMETRO M']), num(p['PIEZAS']), txt(p['VIALIDAD']), txt(p['TIPO']), alc(p['ENTIDAD']), txt(p['CUADRANTE']), os.path.basename(p['FOTO']) if p.get('FOTO') else None])
escribir('vialidades52.json', C, F, malos, len(d['features']))
