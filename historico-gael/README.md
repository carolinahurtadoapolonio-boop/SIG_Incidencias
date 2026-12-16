# Histórico GAEL · Merced 2000

Carga a la app Incidencias Urbanas los 2,177 registros del levantamiento GAEL de Merced 2000 (brigadas A Gerardo, B César y C Alexis; 27/11, 30/11 y 01/12/2026) como **histórico cerrado**.

| Paso | Comando (desde la raíz del repositorio) |
|---|---|
| 1. Convertir | `python3 -I historico-gael/gael_a_app.py` → `gael_historico.json` |
| 2. Respaldo del servidor | `python3 -I historico-gael/subir_gael.py --respaldo` |
| 3. Prueba | `python3 -I historico-gael/subir_gael.py --prueba 3` |
| 4. Carga completa | `python3 -I historico-gael/subir_gael.py --todo` |

- **Requisito:** publicar antes la app **m5**. Trae el catálogo nuevo y el motivo de cierre "Registro histórico".
- **Cómo quedan los registros:**
  - 1,180 *Existente* se guardan como inventario.
  - 997 con daño se guardan como cerrados con el motivo `historico`.
  - Ninguno entra a la cola del Área de control.
- **Folio fijo:** `HIS-<alcaldía>-<fecha>-<brigada><id>`. Volver a correr la carga no duplica nada, y `subidos.json` permite continuar si se corta.
- **Fotos:** se toman de `~/Desktop/incidencias-v2/data/merced-2000/fotos/`, que no está en el repositorio, y se reducen a 1280 px.
- **Hora:** el nombre de cada foto trae la hora en UTC; el script la convierte a la hora de la CDMX.
- **Descripción:** guarda el diagnóstico tal como lo capturó la brigada ("Capturado como: …") y los motivos de revisión.
