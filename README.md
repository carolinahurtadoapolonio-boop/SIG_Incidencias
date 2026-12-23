# SIG Incidencias · SOBSE

Este repositorio reúne los tres componentes del sistema de diagnóstico urbano:

| Carpeta | Qué es | Dónde se publica |
|---|---|---|
| `visor/` | Visor web SIG-Diagnósticos (Leaflet): incidencias, bacheo y el levantamiento Merced 2000 | Hosting del visor (sitio estático) |
| `app-operador/` | App "Incidencias Urbanas" para cuadrillas y Área de control | `plataformasobse.info/INCIDENCIAS_URB/` |
| `merced-2000-postgis/` | Script que marca los registros por revisar y genera el SQL para PostGIS | Base `sig_sobse`, esquema `DIAGNOSTICOS-INCIDENCIAS` |

> **El repositorio debe ser privado.** El código de la app incluye la dirección de su API, y esa API todavía no pide contraseña.

---

## 1. Visor (`visor/`)

Es un sitio estático: `index.html`, `app.js`, `style.css` y `data/`.

- **Para probarlo en local:** `cd visor && python3 -m http.server 8000` y abrir http://127.0.0.1:8000
- **Las fotos no están en el repositorio** porque pesan 1.6 GB. Se entregan aparte y van en:
  - `visor/data/merced-2000/fotos/` (A, B, C) · 1.3 GB
  - `visor/data/areas-fotos/` · 273 MB

  Sin esas carpetas el visor funciona igual, pero las fichas aparecen sin fotografía.
- Cuando se cambie `app.js` o `style.css`, hay que subir el número `?v=` en `index.html` para que los navegadores no usen la versión anterior.

## 2. App del operador (`app-operador/`)

La app viene **compilada**: no tenemos su código fuente. Las mejoras se aplican con scripts que reemplazan textos exactos dentro del archivo compilado. Si un reemplazo no se encuentra exactamente una vez, el script se detiene y no escribe nada.

```
original/  →  m1  →  m2  →  m3  →  m4  →  m5  →  m6  →  m7  →  m8  →  m9  →  m10  →  m11  →  m12  →  m13  →  m14  →  m15  →  m16  →  m17 (= build/)
```

| Versión | Script | Qué agrega |
|---|---|---|
| m1 | `parches/parchar_iu.py` | Varios diagnósticos, Prioridad no obligatoria con "Existente", guardado sin señal (IndexedDB) |
| m2 | `parches/parchar_m2.py` | Menos descargas, aviso que distingue sin señal / señal débil / error del servidor, registro de errores |
| m3 | `parches/parchar_m3.py` | Herramienta de dibujo y medición (punto, línea, polígono, GeoJSON) |
| m4 | `parches/parchar_m4.py` | Punto de ubicación que no se mueve, lista guardada en el teléfono (cada 60 min), fotos 1280 px, mapa más ligero |
| m5 | `parches/parchar_m5.py` | Catálogo nuevo del Excel (`catalogo/`) y campo **Estructura**; los diagnósticos que salen del catálogo se siguen mostrando en los reportes viejos |
| m6 | `parches/parchar_m6.py` + `parches/iu_m6_control.js` | Nueva **Área de control**: filtros arriba (estado, fecha, prioridad, grupo, alcaldía, origen App/Histórico GAEL, buscador), lista + mapa grande y el reporte en un panel. Solo **Marcar como atendida** y **Canalizar a un área**. Se quita el Centro de mando (`#/mando` abre el Área de control) |
| m7 | `parches/parchar_m7.py` | Filtro **Personal** (quién reportó) en lugar de Mesa; P1/P2/P3 solo con prioridad real y opción *Sin prioridad* (histórico e inventario) |
| m8 | `parches/parchar_m8.py` | Ubicación precisa en campo: recuerda el último modo (*En el mapa*), el mapa abre en el último punto y se centra en la persona, botón para centrarse; un GPS peor que ±15 m no se acepta en silencio: abre el mapa con aviso para ajustar el punto. Cada reporte guarda `ubicacion.rastro` (últimos 6 movimientos del punto) para revisar casos |
| m9 | `parches/parchar_m9.py` | Área de control: si al filtrar la pestaña de estado queda en 0 pero hay resultados en otras, pasa sola a *Todas* y lo avisa (p. ej. brigadas GAEL, todas cerradas) |
| m10 | `parches/parchar_m10.py` + `parches/iu_m10_extra.js` | Área de control: filtro **Datos** (sin diagnóstico, sin descripción, «Por revisar», incompletos, completos) y en cada reporte **Completar o corregir**: editar información con el catálogo, subir fotos/videos (el servidor no acepta PDF) y eliminar (se oculta como DEMO con `eliminado.dispositivo_original`; no usar *quitar-demo*, o los celulares los vuelven a subir) |
| m11 | `parches/parchar_m11.py` | Mapa más ligero para iPhone (mapa a cuadros, parpadeo, calentamiento): cuadros sin filtro sepia ni `mix-blend-mode: plus-lighter`, capa de puntos con margen 0.1 (−45% de memoria gráfica), sin descargar cuadros durante el zoom y 1 fila de cuadros fuera de pantalla. Medición: `prueba_m11_peso_mapa.cjs` |
| m12 | `parches/parchar_m12.py` + `parches/iu_m12_import.js` | Área de control: **Importar** incidencias desde Excel (.xlsx) o CSV con plantilla y catálogo descargables, revisión fila por fila y alta como `SOBSE-IMPORTACION`; filtro **Datos** = Sin foto · Sin información (falta elemento, diagnóstico o vialidad) · Sin foto ni información; **Origen** = App de campo · Importadas · Merced 2000 (A, B y C) · Merced 2000 A/B/C. Prueba: `prueba_m12.cjs` con `parches/datos_prueba/` |
| m13 | `parches/parchar_m13.py` + `parches/iu_m13_actualizar.js` | Actualizar sin reinstalar: aviso «Hay una versión nueva · Actualizar» (compara `iu-version` al abrir, al volver y cada 10 min; borra caché y service worker y recarga, sin tocar reportes guardados; no hace nada sin señal); link `#/actualizar`; `sw.js` revalida `index.html`; `.htaccess` con `Cache-Control: no-cache` para `index.html`, `sw.js` y el manifiesto (antes 7 días). Al publicar hay que subir también el `.htaccess` (archivo oculto) |
| m14 | `parches/parchar_m14.py` | En escritorio la app abre directo el **Área de control** (en celular sigue abriendo campo); la portada de elegir rol queda en `#/inicio`. Nota: la CDN de Hostinger ignora el `.htaccess` para `sw.js` (le deja `max-age` de 7 días); el aviso Actualizar no depende de ese archivo |
| m15 | `parches/parchar_m15.py` | Área de control: al elegir un punto o fila, el mapa hace zoom 17 y deja el punto al centro de la parte visible junto al panel (antes quedaba detrás del panel, sin zoom). El mapa de campo no cambia |
| m16 | `parches/parchar_m16.py` + `parches/iu_m16_capas.js` | **Capas** en el Área de control: «Puentes y Gasas CEGREP» (1,581) y «Diagnóstico 52 vialidades» (14,508), con filtros propios plegables (opciones con conteo), datos y foto al tocar un punto, CSV de lo filtrado y «Ver solo las capas». Se cargan al activarlas desde `build/data/capas/` (las genera `capas_a_app.py` desde `parches/capas/*.geojson`); no se descargan en los celulares de campo. Se dibujan en el mismo lienzo que los reportes para que ambos respondan al tocar |
| m17 | `parches/parchar_m17.py` | Capas: **Color por** (52 vialidades por Elemento con la paleta del visor anterior; CEGREP por Diagnóstico; también Clasificación, Orden vial, Cuadrante), leyenda con conteo que filtra al tocarla, y orden de dibujo mezclado para que la vista general refleje la proporción real |

- **`build/`** es la versión m17 lista para publicar (la publicada en Hostinger al 16/12/2026 es la m16).
- **Para crear una versión nueva:** copiar el script de la última versión, aplicarlo sobre la carpeta de esa versión, por ejemplo `python3 -I parches/parchar_m4.py <carpeta_m3> <carpeta_salida>`, y renombrar los archivos con el sufijo nuevo (`-m6`). Esto último evita que los teléfonos mezclen archivos viejos del caché.
- **Pruebas** (Node + `npm install playwright-core`, con Chrome instalado): `prueba_offline.cjs`, `prueba_m2.cjs`, `prueba_m4.cjs`, `prueba_m5.cjs`, `prueba_m9.cjs` (Área de control m6–m9), `prueba_m10.cjs` (editar, fotos, eliminar) y `prueba_m8.cjs` (ubicación en campo). Usan un servidor simulado (`mock_api.cjs`) y nunca escriben en producción. `prueba_m4.cjs` y `prueba_m5.cjs` necesitan un `lista.json`, que es la respuesta de `GET /reportes`, en la misma carpeta.

### Cómo publicar en Hostinger

1. Respaldar la carpeta `INCIDENCIAS_URB`.
2. Subir el contenido de `build/` dentro de esa carpeta. **No borrar** los archivos de la versión anterior (`-m3`, `-m4`): los teléfonos que todavía tengan la app abierta los siguen usando.
3. hPanel → CDN → **Purgar caché**.
4. Comprobar la versión servida: el `index.html` publicado debe decir `mejoras-m17` en `<meta name="iu-version">`.

### Pendientes del lado del servidor

- Activar la compresión en Apache para la API: `AddOutputFilterByType DEFLATE application/json`. La lista de reportes bajaría de ~3.9 MB a ~0.25 MB.
- Borrar los 340 reportes de demostración: respaldar `GET /reportes` y luego `POST /reportes/quitar-demo`.
- Ponerle autenticación a la API.

### Catálogo de elementos (`catalogo/`)

El Excel `CATALOGO DE ELEMENTOS DIAGNOSTICO URBANO INTEGRAL.xlsx` es la fuente del catálogo de la app. Cuando Geomática mande una versión nueva:

1. `python parches/catalogo_excel_a_app.py catalogo/<excel>.xlsx <catalogo_actual.json> parches/catalogo_m5.json`. Requiere `openpyxl`. El catálogo actual se extrae del bundle publicado.
2. El script conserva el id interno de cada elemento o diagnóstico que ya existía, así que los reportes viejos no se pierden. Lo que sale del catálogo pasa a la lista de "legado": ya no se captura, pero se sigue mostrando.
3. Volver a construir con `parchar_m5.py` (o el script de la versión nueva) y probar con `prueba_m5.cjs`.

## 3. Merced 2000 → PostGIS (`merced-2000-postgis/`)

- `merced_revision_postgis.py` lee `visor/data/merced-2000/merced_2000.geojson` y hace dos cosas:
  - marca los registros dudosos (`REVISION`, `REVISION_MOTIVO`) y reescribe el GeoJSON y el CSV del visor;
  - genera `merced_2000_postgis.sql`.
- La ruta del visor está fija en el script (`~/Desktop/incidencias-v2`). Si el repositorio está en otro lugar, hay que ajustarla.
- La tabla ya está cargada en `sig_sobse` › `DIAGNOSTICOS-INCIDENCIAS` › `INCIDENCIAS_merced_2000`. El SQL se puede volver a cargar sin perder lo marcado como `CORREGIDO` ni las `observaciones`.

## Cómo trabajamos con ramas

- `main` = lo que está aprobado. No se trabaja directo en `main`.
- Cada cambio va en su rama: `git switch -c nombre-del-cambio`, luego `git push -u origin nombre-del-cambio`, y se abre un *Pull Request* en GitHub para que la otra persona lo revise antes de unirlo a `main`.
- Antes de empezar algo nuevo: `git switch main && git pull`.

## Lo que **no** debe subirse

- Contraseñas o cadenas de conexión a la base. La conexión se toma del `.env` de cada equipo, que nunca se sube.
- Las fotos (ver la sección 1).
- Descargas de `GET /reportes` (`lista.json`, `reportes*.json`), porque contienen nombres del personal.
