/* =============================================================
   SIG-DIAGNÓSTICOS – SOBSE
   Visor GIS estático – Leaflet puro, sin framework
   ============================================================= */

'use strict';

// ── Configuración ───────────────────────────────────────────────────────────
const INCIDENCIAS_URL = 'data/incidencias/vialidades_incidencias.geojson';
const BACHEO_URL      = 'data/vias-primarias/vialidades_bacheo.geojson';
const VIAS_DGOIV_URL  = 'data/vias-primarias/VIAS_PRIMARIAS_DGOIV.geojson';
const AREAS_URL       = 'data/areas-potenciales/areas_potenciales.geojson';
const PUENTES_URL     = 'data/bacheo/BACHES_12.geojson';
const CEGREP_URL      = 'data/bacheo/BACHES_CEGREP.geojson';
const DMIV_GUIDE_URL  = 'data/VIALIDADES DMIV FINAL.geojson';
const DPAV_GUIDE_URL  = 'data/VIALIDADES DPAV FINAL.geojson';
const ALCALDIAS_URL   = 'demarcacion_territorial.geojson';
const MERCED_URL      = 'data/merced-2000/merced_2000.geojson';
const MERCED_COLOR    = '#0EA5A4';
const REVISION_COLOR  = '#DC2626';   // contorno de registros marcados POR REVISAR
const AREAS_COLOR     = '#7c3aed';
const CDMX_CENTER     = [19.42, -99.13];
const CDMX_ZOOM       = 11;
const DATASET_STORAGE = {
  incidencias: { folder: 'data/incidencias', fileName: 'vialidades_incidencias.geojson' },
  bacheo:      { folder: 'data/vias-primarias', fileName: 'vialidades_bacheo.geojson' },
  areas:       { folder: 'data/areas-potenciales', fileName: 'areas_potenciales.geojson' },
};

const ELEMENTO_COLORS = {
  'ARBOLADO':          '#16a34a',
  'AREA VERDE':        '#22c55e',
  'BANQUETA':          '#f97316',
  'BROCAL O REGISTRO': '#38bdf8',
  'CARPETA ASFALTICA': '#1e40af',
  'GUARNICION':        '#0891b2',
  'LUMINARIA':         '#eab308',
  'MURO':              '#9f1239',
  'PROBLEMATICA':      '#dc2626',
  // Elementos del levantamiento de campo (Merced 2000)
  'POSTE':                   '#64748b',
  'SENALIZACION HORIZONTAL': '#ec4899',
  'SENALIZACION VERTICAL':   '#a855f7',
  'MOBILIARIO URBANO':       '#b45309',
};

const ELEMENTO_LABELS = {
  'ARBOLADO':          'Arbolado',
  'AREA VERDE':        'Área Verde',
  'BANQUETA':          'Banqueta',
  'BROCAL O REGISTRO': 'Brocal / Registro',
  'CARPETA ASFALTICA': 'Carpeta Asfáltica',
  'GUARNICION':        'Guarnición',
  'LUMINARIA':         'Luminaria',
  'MURO':              'Muro',
  'PROBLEMATICA':      'Problemática',
  'POSTE':                   'Poste',
  'SENALIZACION HORIZONTAL': 'Señalización Horizontal',
  'SENALIZACION VERTICAL':   'Señalización Vertical',
  'MOBILIARIO URBANO':       'Mobiliario Urbano',
};

const NIVEL_COLORS = {
  'Bajo':    { bg: '#dcfce7', txt: '#166534' },
  'Medio':   { bg: '#fef9c3', txt: '#854d0e' },
  'Alto':    { bg: '#ffedd5', txt: '#9a3412' },
  'Crítico': { bg: '#fee2e2', txt: '#991b1b' },
};

const compareElementoLabels = (a, b) => {
  const labelA = ELEMENTO_LABELS[a] || a;
  const labelB = ELEMENTO_LABELS[b] || b;
  return labelA.localeCompare(labelB, 'es', { sensitivity: 'base' });
};

const BASEMAP_TILES = {
  topografico: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attr: '© Esri', maxZoom: 19,
  },
  satelital: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attr: '© Esri', maxZoom: 19,
  },
  dark: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    ref: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    attr: '© Esri', maxZoom: 20, maxNativeZoom: 16,
  },
  osm: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attr: '© OpenStreetMap', maxZoom: 19,
  },
  minimalista: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    ref: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    attr: '© Esri', maxZoom: 20, maxNativeZoom: 16,
  },
};

// ── Estado global ───────────────────────────────────────────────────────────
let map;
let canvasRenderer;
let currentBasemap = 'minimalista';
let basemapLayer   = null;
let basemapRefLayer = null;
let geoJsonLayer   = null;
let allFeatures    = [];
let allMarkers     = [];
// Conjuntos de datos: 'base' = incidencias + bacheo; 'merced' = levantamiento Merced 2000.
// allFeatures apunta al conjunto activo (ver useDataset).
let baseFeatures   = [];
let mercedFeatures = [];
let activeDataset  = 'base';

// Modelo de filtros — independientes por pestaña (no se contaminan entre sí)
let elementFilters   = new Set(); // inicia vacío — todo apagado hasta que el usuario seleccione un modo
let vialidadFilters  = new Set(Object.keys(ELEMENTO_COLORS)); // activos dentro de la vialidad seleccionada
let currentTab       = 'elemento';
let selectedElemento = null;   // qué elemento muestra el resumen
let selectedVialidad = null;   // qué vialidad está en foco (zoom + stats + dim)
let selectedBacheoVialidad = null;

// Filtros globales (se aplican sobre cualquier pestaña)
let activeAlcaldia = '';
let activeSector   = '';

// Sub-filtro por diagnóstico (activo cuando hay un elemento seleccionado en tab Por Elemento)
let diagFilters = null; // null = sin sub-filtro; Set = diagnósticos visibles

// ── Categorías de Bacheo ─────────────────────────────────────────────────
// ACTUALIZAR prop/val cuando el usuario envíe los nombres de campo reales
const BACHEO_CATS = [
  { id: 'vias',    label: 'Vías Primarias',     responsable: 'Por asignar',       color: '#E8900A' },
  { id: 'puentes', label: 'Puentes y Glorietas', responsable: 'INCIDENCIAS URBANAS / CEGREP', color: '#7C3AED' },
];
let bacheoMasterActive = true;
let bacheoCatActive = new Set();
let bacheoPuentesRespActive = new Set();
let bacheoPuentesRespReady = false;
let viasRespActive = new Set(['DGOIV']);
let viasDgoivFeatures = [];
let viasDgoivLayer    = null;

// Modo activo: null | 'incidencias' | 'bacheo'
let currentMode = null; // inicia sin modo activo — todo apagado
let savedElementFilters  = null;
let bacheoEmpresaFilter  = null;
let bacheoFechaFilter    = null;

// Estilos de marcador reutilizados (evita asignar objetos nuevos en cada setStyle)
const STYLE_OFF = { radius: 0, fillOpacity: 0,    opacity: 0   };
const STYLE_ON  = { radius: 5, weight: 1.2, fillOpacity: 0.80, opacity: 1   };
const STYLE_HI  = { radius: 5, weight: 1.2, fillOpacity: 0.90, opacity: 1   };
const STYLE_DIM = { radius: 4, weight: 0.5, fillOpacity: 0.08, opacity: 0.6 };

// Datos precomputados
let globalStats    = {};
let elementoStats  = {};
let vialidadStats  = {};
let elementoCounts = {};
let vialidadCounts = {};

// Herramientas
let activeTool    = 'select';
let drawGroup;
let workGroup;
let drawing       = null;
let dblClickGuard = false;

// Panel overlay activo (herramientas / mas)
let openOverlay = null;

// ── Áreas Potenciales ────────────────────────────────────────────────────────
let areasFeatures = [];
let areasMarkers  = [];
let areasLayer    = null;
let areasVisible  = false;
let dmivGuideFeatures = [];
let dpavGuideFeatures = [];
let bacheoGuideLayer = null;

// ── Baches en Puentes ────────────────────────────────────────────────────────
let puentesFeatures = [];
let puentesLayer    = null;

// ── Baches CEGREP ────────────────────────────────────────────────────────────
let cegrepFeatures = [];
let cegrepLayer    = null;

// ── Historial de subidas ──────────────────────────────────────────────────────
let uploadLog = JSON.parse(localStorage.getItem('sig-upload-log') || '[]');

// ── Límite CDMX / Alcaldías ──────────────────────────────────────────────────
let alcaldiasLayer   = null;
let alcaldiasLabels  = L.layerGroup();
let alcaldiaFeatures = [];
let limiteVisible    = true;

// ── Init ────────────────────────────────────────────────────────────────────
(function init() {
  canvasRenderer = L.canvas({ padding: 0.5, tolerance: 12 });

  map = L.map('map', {
    center: CDMX_CENTER,
    zoom:   CDMX_ZOOM,
    zoomControl: false,
    doubleClickZoom: false,
    closePopupOnClick: false,
  });

  // Pane dedicado para los límites de alcaldías — z-index 350 queda entre el
  // tilePane (200) y el overlayPane donde viven los marcadores canvas (400)
  map.createPane('alcaldiasPane');
  map.getPane('alcaldiasPane').style.zIndex = 350;
  map.getPane('alcaldiasPane').style.pointerEvents = 'none';
  map.createPane('bacheoGuidePane');
  map.getPane('bacheoGuidePane').style.zIndex = 360;
  map.getPane('bacheoGuidePane').style.pointerEvents = 'none';

  L.control.zoom({ position: 'bottomright' }).addTo(map);
  applyBasemap('minimalista');

  drawGroup = L.layerGroup().addTo(map);
  workGroup = L.layerGroup().addTo(map);

  map.on('click',    onMapClick);
  map.on('dblclick', onMapDblClick);

  wireUI();
  document.getElementById('main')?.classList.add('mode-unselected', 'panel-collapsed');
  loadGeoJSON().then(loadMerced);
  loadPuentes();
  loadCegrep();
  loadViasDgoiv();
  loadBacheoGuideLayers();
  loadAlcaldias();
})();

// ── Límite CDMX y Alcaldías ─────────────────────────────────────────────────
async function loadAlcaldias() {
  try {
    const res = await fetch(ALCALDIAS_URL);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    alcaldiaFeatures = data.features || [];

    alcaldiasLayer = L.geoJSON(data, {
      style: {
        color:       '#1e3a5f',
        weight:      1.5,
        opacity:     0.9,
        fillOpacity: 0,
      },
      pane: 'alcaldiasPane',
    }).addTo(map);
  } catch (err) {
    console.error('[SIG] Error en loadAlcaldias:', err);
  }
}

function toggleLimite() {
  const btn = document.getElementById('btn-limite');
  if (limiteVisible) {
    if (alcaldiasLayer)  map.removeLayer(alcaldiasLayer);
    limiteVisible = false;
    if (btn) { btn.classList.remove('limite-on'); btn.title = 'Mostrar límite CDMX'; }
  } else {
    if (alcaldiasLayer)  alcaldiasLayer.addTo(map);
    limiteVisible = true;
    if (btn) { btn.classList.add('limite-on'); btn.title = 'Ocultar límite CDMX'; }
  }
}

// ── Carga de datos ──────────────────────────────────────────────────────────
async function loadGeoJSON() {
  showLoading(true);
  try {
    const [incRes, bacRes] = await Promise.all([
      fetch(INCIDENCIAS_URL),
      fetch(BACHEO_URL),
    ]);
    if (!incRes.ok) throw new Error('HTTP ' + incRes.status + ' al cargar incidencias');
    if (!bacRes.ok) throw new Error('HTTP ' + bacRes.status + ' al cargar bacheo');
    const [incData, bacData] = await Promise.all([incRes.json(), bacRes.json()]);
    baseFeatures = [
      ...((incData.features || []).filter(f => f && f.geometry)),
      ...((bacData.features || []).filter(f => f && f.geometry)),
    ];
    allFeatures   = baseFeatures;
    activeDataset = 'base';
    if (geoJsonLayer) { map.removeLayer(geoJsonLayer); geoJsonLayer = null; }
    resetStats();

    precompute();
    buildKpi();
    createGeoJsonLayer();
    updateLayerStyles(); // mapa inicia apagado — elementFilters vacío oculta todo
    populateFilterDropdowns();
    buildElementoList();
    buildLegend();
    buildVialidadList('');
    updateStatsPill();
    showModeBadge('inc');
    showModeBadge('bac');
    setTimeout(() => map.invalidateSize(), 100);
  } catch (err) {
    console.error('[SIG] Error en loadGeoJSON:', err);
    const pill = document.getElementById('stats-text');
    if (pill) pill.textContent = 'Error: ' + err.message;
  } finally {
    showLoading(false);
  }
}

// ── Levantamiento de campo Merced 2000 ───────────────────────────────────────
async function loadMerced() {
  try {
    const res = await fetch(MERCED_URL);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    mercedFeatures = (data.features || []).filter(f => f && f.geometry);
    buildKpi();
    showModeBadge('mer');
    // Si se recargó estando en el modo Merced, volver a mostrar sus datos
    if (currentMode === 'merced') {
      activeDataset = null; // forzar recarga: el modo pudo abrirse antes de que llegaran los datos
      useDataset('merced');
      zoomToMerced();
      elementFilters = new Set(Object.keys(elementoCounts).filter(k => elementoCounts[k] > 0));
      syncElementoUI();
      updateLayerStyles();
      updateStatsPill();
      buildLegend();
    }
  } catch (err) {
    console.error('[SIG] Error en loadMerced:', err);
  }
}

function resetStats() {
  globalStats    = {};
  elementoStats  = {};
  vialidadStats  = {};
  elementoCounts = {};
  vialidadCounts = {};
}

// Cambia el conjunto de datos que alimenta mapa, listas y estadísticas
function useDataset(name) {
  if (activeDataset === name && geoJsonLayer) return;
  activeDataset = name;
  allFeatures   = name === 'merced' ? mercedFeatures : baseFeatures;
  if (geoJsonLayer) { map.removeLayer(geoJsonLayer); geoJsonLayer = null; }
  allMarkers = [];
  resetStats();
  precompute();
  createGeoJsonLayer();
  buildElementoList();
  buildVialidadList('');
  buildKpi();
}

function zoomToMerced() {
  const pts = mercedFeatures.map(f => f.geometry?.coordinates?.[0]).filter(Boolean);
  if (!pts.length) return;
  map.fitBounds(L.latLngBounds(pts.map(c => [c[1], c[0]])), { padding: [30, 30] });
}

// ── Carga de Áreas Potenciales ───────────────────────────────────────────────
async function loadAreas() {
  try {
    const res = await fetch(AREAS_URL);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    areasFeatures = (data.features || []).filter(f => f && f.geometry);
    createAreasLayer();
    buildAreasList('');
    buildAreasKpi();
    const areEl = document.getElementById('hmt-count-are');
    if (areEl) areEl.textContent = fmt(areasFeatures.length) + ' zonas';
    const mobAre = document.getElementById('mob-count-are');
    if (mobAre) mobAre.textContent = fmt(areasFeatures.length) + ' zonas';
    showModeBadge('are');
  } catch (err) {
    console.error('[SIG] Error en loadAreas:', err);
  }
}

function createAreasLayer() {
  areasMarkers = [];
  areasLayer = L.geoJSON(
    { type: 'FeatureCollection', features: areasFeatures },
    {
      pointToLayer(feature, latlng) {
        const marker = L.circleMarker(latlng, {
          renderer:    canvasRenderer,
          radius:      7,
          fillColor:   AREAS_COLOR,
          color:       '#ffffff',
          weight:      1.8,
          fillOpacity: 0.85,
          opacity:     1,
          interactive: true,
        });
        marker._feature = feature;
        areasMarkers.push(marker);
        marker.on('click', e => {
          if (activeTool === 'select') {
            L.DomEvent.stopPropagation(e);
            showAreaDetalle(feature);
          }
        });
        return marker;
      },
    }
  );
  // La capa arranca oculta — solo se muestra en el tab Áreas Pot.
}

async function loadPuentes() {
  try {
    const res = await fetch(PUENTES_URL);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    puentesFeatures = (data.features || []).filter(f => f && f.geometry);
    bacheoPuentesRespReady = false;
    createPuentesLayer();
    if (currentMode === 'bacheo') buildBacheoView();
    else buildBacheoFilterCards();
  } catch (err) {
    console.error('[SIG] Error en loadPuentes:', err);
  }
}

async function loadBacheoGuideLayers() {
  try {
    const [dmivRes, dpavRes] = await Promise.all([
      fetch(DMIV_GUIDE_URL),
      fetch(DPAV_GUIDE_URL),
    ]);
    if (!dmivRes.ok) throw new Error('HTTP ' + dmivRes.status + ' al cargar DMIV');
    if (!dpavRes.ok) throw new Error('HTTP ' + dpavRes.status + ' al cargar DPAV');
    const [dmivData, dpavData] = await Promise.all([dmivRes.json(), dpavRes.json()]);
    dmivGuideFeatures = (dmivData.features || []).filter(f => f && f.geometry);
    dpavGuideFeatures = (dpavData.features || []).filter(f => f && f.geometry);
    createBacheoGuideLayer();
    syncBacheoGuideLayer();
  } catch (err) {
    console.error('[SIG] Error en loadBacheoGuideLayers:', err);
  }
}

function createPuentesLayer(features = puentesFeatures) {
  if (puentesLayer && map.hasLayer(puentesLayer)) map.removeLayer(puentesLayer);
  puentesLayer = L.geoJSON(
    { type: 'FeatureCollection', features },
    {
      pointToLayer(feature, latlng) {
        const p = feature.properties || {};
        const prioridad = (p.PRIORIDAD || '').toUpperCase();
        const color = prioridad.includes('EMERGENCIA') ? '#dc2626'
          : prioridad.includes('URGENTE INMEDIATO') ? '#ea580c'
          : prioridad.includes('URGENTE') ? '#d97706'
          : '#7C3AED';
        const marker = L.circleMarker(latlng, {
          renderer:    canvasRenderer,
          radius:      5,
          fillColor:   color,
          color:       '#ffffff',
          weight:      1.5,
          fillOpacity: 0.85,
          opacity:     1,
          interactive: true,
        });
        marker._feature = feature;
        marker.on('click', e => {
          if (activeTool === 'select') {
            L.DomEvent.stopPropagation(e);
            showPuenteDetalle(feature);
          }
        });
        return marker;
      },
    }
  );
  // La capa inicia oculta — solo se muestra en modo bacheo con 'puentes' activo
}

function syncPuentesLayer() {
  if (puentesLayer && map.hasLayer(puentesLayer)) map.removeLayer(puentesLayer);
  if (currentMode !== 'bacheo' || !bacheoMasterActive || !bacheoCatActive.has('puentes')) return;
  const features = getFilteredPuentesFeatures();
  if (!features.length) return;
  createPuentesLayer(features);
  puentesLayer.addTo(map);
}

function showPuenteDetalle(feature) {
  const p = feature.properties || {};
  const prioridad = (p.PRIORIDAD || 'N/A').toUpperCase();
  const prioColor = prioridad.includes('EMERGENCIA') ? '#dc2626'
    : prioridad.includes('URGENTE INMEDIATO') ? '#ea580c'
    : prioridad.includes('URGENTE') ? '#d97706'
    : '#7C3AED';

  let html = `
    <div class="ficha-header" style="background:${prioColor}12;border-bottom:3px solid ${prioColor}">
      <span class="ficha-tipo-dot" style="background:${prioColor}"></span>
      <div class="ficha-tipo-text">
        <span class="ficha-tipo">Bache en Puente</span>
        <span class="ficha-diag">${p.PRIORIDAD || 'Sin prioridad'}</span>
      </div>
    </div>`;

  if (p.VIALIDAD) {
    html += `<div class="ficha-via">
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
      ${p.VIALIDAD}
    </div>`;
  }

  const infoFields = [
    { key: 'FECHA',            label: 'Fecha'           },
    { key: 'ALCALDIA',         label: 'Alcaldía'        },
    { key: 'SENTIDO',          label: 'Sentido'         },
    { key: 'LUGAR FISICO',     label: 'Lugar físico'    },
    { key: 'REQUERIMIENTO',    label: 'Requerimiento'   },
    { key: 'AREA RESPONSABLE', label: 'Área responsable'},
    { key: 'MATERIAL',         label: 'Material'        },
    { key: 'SUPERVISOR',       label: 'Supervisor'      },
  ].filter(({ key }) => { const v = p[key]; return v != null && v !== '' && v !== '-'; });

  if (infoFields.length) {
    html += `<div class="ficha-section">
      <div class="ficha-section-title">INFORMACIÓN GENERAL</div>
      ${infoFields.map(({ key, label: lbl }) =>
        `<div class="ficha-field">
          <span class="ficha-field-lbl">${lbl}</span>
          <span class="ficha-field-val">${p[key]}</span>
        </div>`
      ).join('')}
    </div>`;
  }

  const dimFields = [
    { key: 'LARGO M',           label: 'Largo'      },
    { key: 'ANCHO  M',          label: 'Ancho'      },
    { key: 'PROFUNDIDAD M',     label: 'Profundidad'},
    { key: 'MEZCLA ASFÁLTICA KG', label: 'Mezcla asfáltica' },
  ].filter(({ key }) => { const v = p[key]; return v != null && Number(v) > 0; });

  if (dimFields.length) {
    html += `<div class="ficha-section">
      <div class="ficha-section-title">DIMENSIONES</div>
      ${dimFields.map(({ key, label: lbl }) =>
        `<div class="ficha-field">
          <span class="ficha-field-lbl">${lbl}</span>
          <span class="ficha-field-val">${p[key]}</span>
        </div>`
      ).join('')}
    </div>`;
  }

  if (p.DESCRIPCION && p.DESCRIPCION.trim()) {
    html += `<div class="ficha-section">
      <div class="ficha-section-title">DESCRIPCIÓN</div>
      <div class="ficha-field" style="display:block">
        <span class="ficha-field-val" style="white-space:pre-wrap">${p.DESCRIPCION.trim()}</span>
      </div>
    </div>`;
  }

  if (p['UBICACION/TRAMOS'] && p['UBICACION/TRAMOS'].trim()) {
    html += `<div class="ficha-section">
      <div class="ficha-section-title">UBICACIÓN / TRAMOS</div>
      <div class="ficha-field" style="display:block">
        <span class="ficha-field-val">${p['UBICACION/TRAMOS'].trim()}</span>
      </div>
    </div>`;
  }

  document.getElementById('detalle-body').innerHTML = html;
  showDetalleView();
}

// ── Vías Primarias DGOIV ──────────────────────────────────────────────────────
async function loadViasDgoiv() {
  try {
    const res = await fetch(VIAS_DGOIV_URL);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    viasDgoivFeatures = (data.features || []).filter(f => f && f.geometry);
    createViasDgoivLayer();
    buildBacheoFilterCards();
  } catch (err) {
    console.error('[SIG] Error en loadViasDgoiv:', err);
  }
}

function createViasDgoivLayer(features = viasDgoivFeatures) {
  if (viasDgoivLayer && map.hasLayer(viasDgoivLayer)) map.removeLayer(viasDgoivLayer);
  viasDgoivLayer = L.geoJSON(
    { type: 'FeatureCollection', features },
    {
      pointToLayer(feature, latlng) {
        const marker = L.circleMarker(latlng, {
          renderer:    canvasRenderer,
          radius:      5,
          fillColor:   '#E8900A',
          color:       '#ffffff',
          weight:      1.5,
          fillOpacity: 0.85,
          opacity:     1,
          interactive: true,
        });
        marker._feature = feature;
        marker.on('click', e => {
          if (activeTool === 'select') {
            L.DomEvent.stopPropagation(e);
            showDetallePanel(feature, 'vias-dgoiv');
          }
        });
        return marker;
      },
    }
  );
}

function syncViasDgoivLayer() {
  if (viasDgoivLayer && map.hasLayer(viasDgoivLayer)) map.removeLayer(viasDgoivLayer);
  if (currentMode !== 'bacheo' || !bacheoMasterActive || !bacheoCatActive.has('vias')) return;
  if (!viasRespActive.has('DGOIV')) return;
  if (!viasDgoivFeatures.length) return;
  createViasDgoivLayer(viasDgoivFeatures);
  viasDgoivLayer.addTo(map);
}

// ── CEGREP ────────────────────────────────────────────────────────────────────
async function loadCegrep() {
  try {
    const res = await fetch(CEGREP_URL);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    cegrepFeatures = (data.features || []).filter(f => f && f.geometry);
    createCegrepLayer();
    if (currentMode === 'bacheo') buildBacheoView();
    else buildBacheoFilterCards();
  } catch (err) {
    console.error('[SIG] Error en loadCegrep:', err);
  }
}

function createCegrepLayer(features = cegrepFeatures) {
  if (cegrepLayer && map.hasLayer(cegrepLayer)) map.removeLayer(cegrepLayer);
  cegrepLayer = L.geoJSON(
    { type: 'FeatureCollection', features },
    {
      pointToLayer(feature, latlng) {
        const marker = L.circleMarker(latlng, {
          renderer:    canvasRenderer,
          radius:      5,
          fillColor:   '#059669',
          color:       '#ffffff',
          weight:      1.5,
          fillOpacity: 0.85,
          opacity:     1,
          interactive: true,
        });
        marker._feature = feature;
        marker.on('click', e => {
          if (activeTool === 'select') {
            L.DomEvent.stopPropagation(e);
            showCegrepDetalle(feature);
          }
        });
        return marker;
      },
    }
  );
}

function syncCegrepLayer() {
  if (cegrepLayer && map.hasLayer(cegrepLayer)) map.removeLayer(cegrepLayer);
  if (currentMode !== 'bacheo' || !bacheoMasterActive || !bacheoCatActive.has('puentes')) return;
  if (!bacheoPuentesRespActive.has('CEGREP')) return;
  if (!cegrepFeatures.length) return;
  createCegrepLayer(cegrepFeatures);
  cegrepLayer.addTo(map);
}

function showCegrepDetalle(feature) {
  const p  = feature.properties || {};
  const color = '#059669';

  let html = `
    <div class="ficha-header" style="background:${color}12;border-bottom:3px solid ${color}">
      <span class="ficha-tipo-dot" style="background:${color}"></span>
      <div class="ficha-tipo-text">
        <span class="ficha-tipo">Bache CEGREP</span>
        <span class="ficha-diag">${p.DIAGNOSTICO || 'Sin diagnóstico'}</span>
      </div>
    </div>`;

  if (p.VIALIDAD) {
    html += `<div class="ficha-via">
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
      ${p.VIALIDAD}
    </div>`;
  }

  const infoFields = [
    { key: 'ENTIDAD',      label: 'Alcaldía'    },
    { key: 'DEMARCACIC',   label: 'Demarcación' },
    { key: 'CUADRANTE',    label: 'Cuadrante'   },
    { key: 'ELEMENTO',     label: 'Elemento'    },
    { key: 'TIPO',         label: 'Tipo'        },
    { key: 'RESPONSABLE',  label: 'Responsable' },
  ].filter(({ key }) => { const v = p[key]; return v != null && String(v).trim() !== '' && String(v).trim() !== '-'; });

  if (infoFields.length) {
    html += `<div class="ficha-section">
      <div class="ficha-section-title">INFORMACIÓN GENERAL</div>
      ${infoFields.map(({ key, label: lbl }) =>
        `<div class="ficha-field">
          <span class="ficha-field-lbl">${lbl}</span>
          <span class="ficha-field-val">${p[key]}</span>
        </div>`
      ).join('')}
    </div>`;
  }

  const dimFields = [
    { key: 'LARGO M',    label: 'Largo'      },
    { key: 'ANCHO M',    label: 'Ancho'      },
    { key: 'ALTO M',     label: 'Alto'       },
    { key: 'M2',         label: 'Superficie' },
    { key: 'DIAMETRO M', label: 'Diámetro'  },
    { key: 'PIEZAS',     label: 'Piezas'    },
  ].filter(({ key }) => { const v = p[key]; return v != null && Number(v) > 0; });

  if (dimFields.length) {
    html += `<div class="ficha-section">
      <div class="ficha-section-title">DIMENSIONES</div>
      ${dimFields.map(({ key, label: lbl }) =>
        `<div class="ficha-field">
          <span class="ficha-field-lbl">${lbl}</span>
          <span class="ficha-field-val">${p[key]}</span>
        </div>`
      ).join('')}
    </div>`;
  }

  document.getElementById('detalle-body').innerHTML = html;
  showDetalleView();
}

function buildAreasKpi() {
  const totalM2 = areasFeatures.reduce((s, f) => s + (f.properties?.M2 || 0), 0);
  const el = document.getElementById('areas-kpi');
  if (!el) return;
  el.innerHTML = `
    <div class="areas-kpi-row">
      <div class="areas-kpi-num">
        <span class="kpi-big" style="color:${AREAS_COLOR}">${areasFeatures.length}</span>
        <span class="kpi-lbl">áreas potenciales</span>
      </div>
      <div class="areas-kpi-num">
        <span class="kpi-big" style="color:${AREAS_COLOR};font-size:18px">${fmt(Math.round(totalM2))}</span>
        <span class="kpi-lbl">m² totales</span>
      </div>
    </div>
    <canvas id="areas-mini-heatmap" width="560" height="136"></canvas>`;
  requestAnimationFrame(() => {
    const cv = document.getElementById('areas-mini-heatmap');
    if (cv) drawAreasHeatmap(cv, areasFeatures);
  });
}

function buildAreasList(query) {
  const q = query.trim().toUpperCase();
  const container = document.getElementById('list-potenciales');
  container.innerHTML = '';

  const filtered = areasFeatures.filter(f => {
    if (!q) return true;
    const via = (f.properties?.VIALIDAD || '').toUpperCase();
    return via.includes(q);
  });

  if (!filtered.length) {
    container.innerHTML = '<p class="no-results">Sin resultados</p>';
    return;
  }

  filtered.forEach(f => {
    const p   = f.properties || {};
    const btn = document.createElement('button');
    btn.className = 'via-item';
    const m2Label = p.M2 ? Math.round(p.M2).toLocaleString('es-MX') + ' m²' : '—';
    btn.innerHTML = `
      <span class="via-name">${p.VIALIDAD || 'Área ' + (p.ID || '')}</span>
      <span class="via-count area-count">${m2Label}</span>
    `;
    btn.addEventListener('click', () => selectArea(f));
    container.appendChild(btn);
  });
}

function selectArea(feature) {
  const geom = feature.geometry;
  let lat, lng;
  if (geom?.type === 'MultiPoint' && geom.coordinates?.length) {
    [lng, lat] = geom.coordinates[0];
  } else if (geom?.type === 'Point' && geom.coordinates?.length) {
    [lng, lat] = geom.coordinates;
  }
  if (lat != null && lng != null) map.setView([lat, lng], 16, { animate: true });
  showAreaDetalle(feature);
}

function showAreaDetalle(feature) {
  const p = feature.properties || {};
  let html = `
    <div class="ficha-header" style="background:${AREAS_COLOR}12;border-bottom:3px solid ${AREAS_COLOR}">
      <span class="ficha-tipo-dot" style="background:${AREAS_COLOR}"></span>
      <div class="ficha-tipo-text">
        <span class="ficha-tipo">Área Potencial</span>
        <span class="ficha-diag">${p.DIAGNOSTICO || '—'}</span>
      </div>
    </div>`;

  if (p.VIALIDAD) {
    html += `<div class="ficha-via">
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
      ${p.VIALIDAD}
    </div>`;
  }

  const dimFields = [
    { key: 'LARGO M', label: 'Largo (m)' },
    { key: 'ANCHO M', label: 'Ancho (m)' },
    { key: 'M2',      label: 'Área (m²)' },
  ].filter(({ key }) => {
    const val = p[key];
    return val != null && val !== '' && Number(val) > 0;
  });

  if (dimFields.length) {
    html += `<div class="ficha-section">
      <div class="ficha-section-title">DIMENSIONES</div>
      ${dimFields.map(({ key, label: lbl }) => {
        const val = p[key];
        const display = typeof val === 'number' ? val.toLocaleString('es-MX') : val;
        return `<div class="ficha-field">
          <span class="ficha-field-lbl">${lbl}</span>
          <span class="ficha-field-val">${display}</span>
        </div>`;
      }).join('')}
    </div>`;
  }

  if (p.FOTO) {
    html += `<div class="ficha-photo-wrap">
      <div class="ficha-section-title">FOTOGRAFÍA</div>
      <img class="ficha-photo" src="${p.FOTO}" alt="Foto" data-lightbox="1"
           onerror="this.closest('.ficha-photo-wrap').style.display='none'" />
    </div>`;
  }

  document.getElementById('detalle-body').innerHTML = html;
  const areaFoto = document.querySelector('#detalle-body .ficha-photo[data-lightbox]');
  if (areaFoto) areaFoto.addEventListener('click', () => openLightbox(areaFoto.src));
  showDetalleView();
}

function toggleAreasVisibility() {
  const btn = document.getElementById('btn-areas-toggle');
  if (areasVisible) {
    if (areasLayer) map.removeLayer(areasLayer);
    areasVisible = false;
    if (btn) btn.textContent = 'Mostrar capa';
  } else {
    if (areasLayer) areasLayer.addTo(map);
    areasVisible = true;
    if (btn) btn.textContent = 'Ocultar capa';
  }
}

// ── Precomputación (O(n) una sola vez) ─────────────────────────────────────
function precompute() {
  const elAcc  = {};
  Object.keys(ELEMENTO_COLORS).forEach(k => {
    elAcc[k] = {
      count: 0,
      m2T: 0, m2N: 0, lgT: 0, lgN: 0,
      alT: 0, alN: 0, diT: 0, diN: 0, pzT: 0, pzN: 0,
      diags: {}, vias: {}, byDiag: {},
      n: -Infinity, s: Infinity, e: -Infinity, w: Infinity,
    };
  });

  const viaAcc  = {};
  const diagGlb = {};  // diagnóstico global para KPI

  allFeatures.forEach(f => {
    const p    = f.properties || {};
    const el   = p.ELEMENTO   ? String(p.ELEMENTO).trim()    : null;
    const via  = p.VIALIDAD   ? String(p.VIALIDAD).trim()    : null;
    const diag = p.DIAGNOSTICO ? String(p.DIAGNOSTICO).trim() : null;

    const geom = f.geometry;
    let lat = null, lng = null;
    if (geom?.type === 'MultiPoint' && geom.coordinates?.length) {
      lng = geom.coordinates[0][0]; lat = geom.coordinates[0][1];
    } else if (geom?.type === 'Point' && geom.coordinates?.length) {
      lng = geom.coordinates[0]; lat = geom.coordinates[1];
    }

    // Global diag
    if (diag) diagGlb[diag] = (diagGlb[diag] || 0) + 1;

    // Por elemento
    if (el && elAcc[el]) {
      const a  = elAcc[el];
      a.count++;
      const m2 = p.M2 != null          ? Number(p.M2)            : 0;
      const lg = p['LARGO M'] != null  ? Number(p['LARGO M'])    : 0;
      const al = p['ALTO M'] != null   ? Number(p['ALTO M'])     : 0;
      const di = p['DIAMETRO M'] != null ? Number(p['DIAMETRO M']) : 0;
      const pz = p.PIEZAS != null      ? Number(p.PIEZAS)        : 0;
      if (m2 > 0) { a.m2T += m2; a.m2N++; }
      if (lg > 0) { a.lgT += lg; a.lgN++; }
      if (al > 0) { a.alT += al; a.alN++; }
      if (di > 0) { a.diT += di; a.diN++; }
      if (pz > 0) { a.pzT += pz; a.pzN++; }
      if (diag) {
        a.diags[diag] = (a.diags[diag] || 0) + 1;
        if (!a.byDiag[diag]) a.byDiag[diag] = { m2T:0, m2N:0, alT:0, alN:0, diT:0, diN:0, pzT:0, pzN:0 };
        const dd = a.byDiag[diag];
        if (m2 > 0) { dd.m2T += m2; dd.m2N++; }
        if (al > 0) { dd.alT += al; dd.alN++; }
        if (di > 0) { dd.diT += di; dd.diN++; }
        if (pz > 0) { dd.pzT += pz; dd.pzN++; }
      }
      if (via)  a.vias[via]   = (a.vias[via]   || 0) + 1;
      if (lat != null) {
        if (lat > a.n) a.n = lat; if (lat < a.s) a.s = lat;
        if (lng > a.e) a.e = lng; if (lng < a.w) a.w = lng;
      }
    }

    // Por vialidad
    if (via) {
      if (!viaAcc[via]) viaAcc[via] = {
        count: 0, byEl: {}, diags: {},
        n: -Infinity, s: Infinity, e: -Infinity, w: Infinity,
      };
      const a = viaAcc[via];
      a.count++;
      if (el)   a.byEl[el]    = (a.byEl[el]    || 0) + 1;
      if (diag) a.diags[diag] = (a.diags[diag] || 0) + 1;
      if (lat != null) {
        if (lat > a.n) a.n = lat; if (lat < a.s) a.s = lat;
        if (lng > a.e) a.e = lng; if (lng < a.w) a.w = lng;
      }
    }
  });

  // Finalizar elemento stats
  Object.entries(elAcc).forEach(([key, a]) => {
    elementoCounts[key] = a.count;
    if (!a.count) return;
    elementoStats[key] = {
      count:       a.count,
      m2Total:     a.m2N > 0 ? a.m2T : null,
      largoTotal:  a.lgN > 0 ? a.lgT : null,
      avgAlto:     a.alN > 0 ? a.alT / a.alN : null,
      avgDiametro: a.diN > 0 ? a.diT / a.diN : null,
      piezasTotal: a.pzN > 0 ? a.pzT : null,
      topDiag:     topEntry(a.diags),
      topVia:      topEntry(a.vias),
      allDiags:    a.diags,
      allVias:     a.vias,
      diagMetrics: a.byDiag,
      bounds:      { n: a.n, s: a.s, e: a.e, w: a.w },
    };
  });

  // Finalizar vialidad stats
  Object.entries(viaAcc).forEach(([via, a]) => {
    vialidadCounts[via] = a.count;
    const topDiags = topEntries(a.diags, 3);
    const elPred   = topEntry(a.byEl);
    const prob     = (a.byEl['PROBLEMATICA'] || 0) + (a.byEl['BROCAL O REGISTRO'] || 0) * 0.5;
    const ratio    = a.count > 0 ? prob / a.count : 0;
    let nivelAtencion;
    if      (ratio >= 0.15 || a.count >= 400) nivelAtencion = 'Crítico';
    else if (ratio >= 0.08 || a.count >= 200) nivelAtencion = 'Alto';
    else if (ratio >= 0.03 || a.count >= 80)  nivelAtencion = 'Medio';
    else                                       nivelAtencion = 'Bajo';
    vialidadStats[via] = {
      total: a.count, byElemento: a.byEl, topDiags,
      elementoPred: elPred ? elPred.nombre : null,
      nivelAtencion,
      bounds: { n: a.n, s: a.s, e: a.e, w: a.w },
    };
  });

  // Bacheo meta — empresa y fecha breakdown para CARPETA ASFALTICA
  const bacheoMeta = { byEmpresaOb: {}, byFecha: {} };
  allFeatures.forEach(f => {
    if (f.properties?.ELEMENTO !== 'CARPETA ASFALTICA') return;
    const p = f.properties;
    const emp = p['EMPRESA OB'];
    if (emp && emp !== '-' && emp !== '') bacheoMeta.byEmpresaOb[emp] = (bacheoMeta.byEmpresaOb[emp] || 0) + 1;
    const fecha = p['FECHA'];
    if (fecha && fecha !== '-' && fecha !== '') bacheoMeta.byFecha[fecha] = (bacheoMeta.byFecha[fecha] || 0) + 1;
  });
  if (elementoStats['CARPETA ASFALTICA']) elementoStats['CARPETA ASFALTICA'].bacheoMeta = bacheoMeta;

  // Global stats para KPI
  const sortedEl = Object.entries(elementoCounts).sort((a, b) => b[1] - a[1]);
  globalStats = {
    total:     allFeatures.length,
    totalVias: Object.keys(vialidadCounts).length,
    elemPred:  sortedEl.length ? { nombre: sortedEl[0][0], count: sortedEl[0][1] } : null,
    topDiag:   topEntry(diagGlb),
  };
}

// ── KPI block ───────────────────────────────────────────────────────────────
function buildKpi() {
  const filtered = allFeatures.filter(f => {
    const p = f.properties || {};
    return passesGlobalFilter(p) && (!p.ELEMENTO || elementFilters.has(p.ELEMENTO));
  });
  const viaSet = new Set(filtered.map(f => f.properties?.VIALIDAD).filter(Boolean));
  const bacheoTotals = getBacheoRawTotals();
  document.getElementById('kpi-total').textContent = fmt(filtered.length);
  document.getElementById('kpi-vias').textContent  = fmt(viaSet.size);

  // Actualizar contadores en los mode tabs (header + barra móvil)
  const incEl = document.getElementById('hmt-count-inc');
  const bacEl = document.getElementById('hmt-count-bac');
  const incCount = baseFeatures.filter(f => (f.properties?.ELEMENTO || '').trim() !== 'CARPETA ASFALTICA').length;
  if (incEl) incEl.textContent = fmt(incCount) + ' reg.';
  if (bacEl) bacEl.textContent = fmt(bacheoTotals.total) + ' reg.';
  const mobInc = document.getElementById('mob-count-inc');
  const mobBac = document.getElementById('mob-count-bac');
  if (mobInc) mobInc.textContent = fmt(incCount) + ' reg.';
  if (mobBac) mobBac.textContent = fmt(bacheoTotals.total) + ' reg.';
  const merTxt = mercedFeatures.length ? fmt(mercedFeatures.length) + ' reg.' : '—';
  const merEl  = document.getElementById('hmt-count-mer');
  const mobMer = document.getElementById('mob-count-mer');
  if (merEl)  merEl.textContent  = merTxt;
  if (mobMer) mobMer.textContent = merTxt;
}

// ── Capa GeoJSON (creada una sola vez) ──────────────────────────────────────
function createGeoJsonLayer() {
  allMarkers = [];
  geoJsonLayer = L.geoJSON(
    { type: 'FeatureCollection', features: allFeatures },
    {
      pointToLayer(feature, latlng) {
        const color  = elColor(feature.properties?.ELEMENTO);
        const porRevisar = feature.properties?.REVISION === 'POR REVISAR';
        const marker = L.circleMarker(latlng, {
          renderer:    canvasRenderer,
          radius:      porRevisar ? 6.5 : 5,
          fillColor:   color,
          color:       porRevisar ? REVISION_COLOR : '#ffffff',
          weight:      porRevisar ? 2.2 : 1.2,
          fillOpacity: 0.80,
          opacity:     1,
          interactive: true,
        });
        if (porRevisar) {
          // Mantener el contorno rojo cuando los filtros vuelven a aplicar estilos
          const setBase = marker.setStyle.bind(marker);
          marker.setStyle = s => setBase(s && s.fillOpacity >= 0.5
            ? { ...s, color: REVISION_COLOR, weight: Math.max(s.weight || 0, 2.2), radius: Math.max(s.radius || 0, 6.5) } : s);
        }
        marker._feature = feature;
        allMarkers.push(marker);
        marker.on('click', function(e) {
          try {
            if (e && e.originalEvent) L.DomEvent.stop(e.originalEvent);
            const p = feature.properties || {};
            console.log('[SIG click]', p.VIALIDAD, p.ELEMENTO);
            try { this.closeTooltip(); } catch(_) {}
            showDetalle(feature);
          } catch(err) {
            console.error('[SIG click error]', err);
          }
        });
        marker.on('mouseover', function() {
          const p     = feature.properties || {};
          const label = ELEMENTO_LABELS[p.ELEMENTO] || p.ELEMENTO || '—';
          this.bindTooltip(
            `<strong>${p.ZONA ? (p.CLASIFICACION || label) : (p.VIALIDAD || '—')}</strong><br>${label}<br><em>${p.DIAGNOSTICO || '—'}</em>${p.REVISION === 'POR REVISAR' ? '<br><span style="color:' + REVISION_COLOR + ';font-weight:600">⚠ Por revisar</span>' : ''}`,
            { direction: 'top', offset: [0, -6], className: 'marker-tooltip' }
          ).openTooltip();
        });
        marker.on('mouseout', function() { this.closeTooltip(); this.unbindTooltip(); });
        return marker;
      },
    }
  ).addTo(map);
}

// ── Actualizar estilos (sin destruir/recrear marcadores) ─────────────────────
// El estado que gobierna el render depende de la pestaña activa:
//  - "elemento": usa elementFilters, ignora selectedVialidad/vialidadFilters
//  - "vialidad": usa selectedVialidad + vialidadFilters, ignora elementFilters
function passesGlobalFilter(p) {
  if (activeAlcaldia && p.ENTIDAD !== activeAlcaldia) return false;
  if (activeSector   && p.CUADRANTE !== activeSector)  return false;
  return true;
}

// Devuelve el id de categoría bacheo del feature, o null si no aplica
function getBacheoCatId() {
  return 'vias'; // Todos los baches del GeoJSON principal son Vías Primarias
}

function getBacheoTotals() {
  const vias       = bacheoCatActive.has('vias')    ? getFilteredBacheoViasFeatures().length : 0;
  const viasDgoiv  = bacheoCatActive.has('vias')    && viasRespActive.has('DGOIV') ? viasDgoivFeatures.length : 0;
  const puentes    = bacheoCatActive.has('puentes') ? getFilteredPuentesFeatures().length    : 0;
  const cegrep     = bacheoCatActive.has('puentes') && bacheoPuentesRespActive.has('CEGREP') ? cegrepFeatures.length : 0;
  return { vias, viasDgoiv, puentes, cegrep, total: vias + viasDgoiv + puentes + cegrep };
}

function getBacheoRawTotals() {
  const carpeta = activeDataset === 'base'
    ? (elementoCounts['CARPETA ASFALTICA'] || 0)
    : baseFeatures.filter(f => (f.properties?.ELEMENTO || '').trim() === 'CARPETA ASFALTICA').length;
  const vias    = carpeta + viasDgoivFeatures.length;
  const puentes = puentesFeatures.length + cegrepFeatures.length;
  return { vias, puentes, total: vias + puentes };
}

function getBacheoBaseFeatures() {
  return allFeatures.filter(f =>
    (f.properties?.ELEMENTO || '').trim() === 'CARPETA ASFALTICA' &&
    passesGlobalFilter(f.properties || {})
  );
}

function createBacheoGuideLayer() {
  if (bacheoGuideLayer && map.hasLayer(bacheoGuideLayer)) map.removeLayer(bacheoGuideLayer);

  const dmivLayer = L.geoJSON(
    { type: 'FeatureCollection', features: dmivGuideFeatures },
    {
      pane: 'bacheoGuidePane',
      interactive: false,
      style: {
        color: '#EAB308',
        weight: 4,
        opacity: 0.88,
        lineCap: 'round',
        lineJoin: 'round',
      },
    }
  );

  const dpavLayer = L.geoJSON(
    { type: 'FeatureCollection', features: dpavGuideFeatures },
    {
      pane: 'bacheoGuidePane',
      interactive: false,
      style: {
        color: '#F97316',
        weight: 4,
        opacity: 0.82,
        lineCap: 'round',
        lineJoin: 'round',
      },
    }
  );

  bacheoGuideLayer = L.layerGroup([dmivLayer, dpavLayer]);
}

function syncBacheoGuideLayer() {
  if (!bacheoGuideLayer) return;
  const showGuide = currentMode === 'bacheo' && bacheoMasterActive && bacheoCatActive.has('vias');
  if (showGuide) {
    if (!map.hasLayer(bacheoGuideLayer)) bacheoGuideLayer.addTo(map);
  } else if (map.hasLayer(bacheoGuideLayer)) {
    map.removeLayer(bacheoGuideLayer);
  }
}

function passesPuentesGlobalFilter(p) {
  if (activeAlcaldia && (p.ALCALDIA || '').trim() !== activeAlcaldia) return false;
  return true;
}

function getPuentesResponsables() {
  const values = [...new Set(
    puentesFeatures
      .map(f => (f.properties?.['RESPONSABLE'] || '').trim())
      .filter(Boolean)
  )].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  if (!values.length) return ['INCIDENCIAS URBANAS'];
  return values;
}

function ensurePuentesResponsablesDefault() {
  if (bacheoPuentesRespReady) return;
  bacheoPuentesRespActive = new Set([...getPuentesResponsables(), 'CEGREP']);
  bacheoPuentesRespReady = true;
}

function getFilteredPuentesFeatures() {
  ensurePuentesResponsablesDefault();
  return puentesFeatures.filter(f => {
    const p = f.properties || {};
    const responsable = (p['RESPONSABLE'] || '').trim();
    return passesPuentesGlobalFilter(p) &&
      bacheoPuentesRespActive.has(responsable);
  });
}

function getFilteredBacheoViasFeatures() {
  const _pDiag  = p => !diagFilters || diagFilters.has((p.DIAGNOSTICO || '').trim());
  const _pEmp   = p => !bacheoEmpresaFilter || !bacheoEmpresaFilter.size || bacheoEmpresaFilter.has((p['EMPRESA OB'] || '').trim());
  const _pFecha = p => !bacheoFechaFilter   || !bacheoFechaFilter.size   || bacheoFechaFilter.has((p.FECHA || '').trim());
  return getBacheoBaseFeatures().filter(f => {
    const p = f.properties || {};
    return _pDiag(p) && _pEmp(p) && _pFecha(p);
  });
}

function getLatLngFromFeature(feature) {
  const geom = feature?.geometry;
  if (geom?.type === 'MultiPoint' && geom.coordinates?.length) {
    return { lng: geom.coordinates[0][0], lat: geom.coordinates[0][1] };
  }
  if (geom?.type === 'Point' && geom.coordinates?.length) {
    return { lng: geom.coordinates[0], lat: geom.coordinates[1] };
  }
  return null;
}

function buildBoundsFromFeatures(features) {
  const acc = { n: -Infinity, s: Infinity, e: -Infinity, w: Infinity };
  let found = false;
  features.forEach(feature => {
    const point = getLatLngFromFeature(feature);
    if (!point || point.lat == null || point.lng == null) return;
    found = true;
    if (point.lat > acc.n) acc.n = point.lat;
    if (point.lat < acc.s) acc.s = point.lat;
    if (point.lng > acc.e) acc.e = point.lng;
    if (point.lng < acc.w) acc.w = point.lng;
  });
  return found ? acc : null;
}

function getActiveBacheoCount(viasCount) {
  if (!bacheoMasterActive) return 0;
  const totals = getBacheoTotals();
  let total = 0;
  if (bacheoCatActive.has('vias'))    total += viasCount + totals.viasDgoiv;
  if (bacheoCatActive.has('puentes')) total += totals.puentes + totals.cegrep;
  return total;
}

function getBacheoVialidadStats(vialidad) {
  const viasFeatures = getFilteredBacheoViasFeatures().filter(f => (f.properties?.VIALIDAD || '').trim() === vialidad);
  const puentesForVia = getFilteredPuentesFeatures().filter(f => (f.properties?.VIALIDAD || '').trim() === vialidad);
  const diagMap = {};
  const prioridadMap = {};
  const lugarMap = {};
  const empresas = {};
  const fechas = {};
  const responsables = {};
  let m2Total = 0;
  let m2Count = 0;

  viasFeatures.forEach(f => {
    const p = f.properties || {};
    const diag = (p.DIAGNOSTICO || '').trim();
    const empresa = (p['EMPRESA OB'] || '').trim();
    const fecha = (p.FECHA || '').trim();
    const m2 = Number(p.M2 || 0);
    if (diag) diagMap[diag] = (diagMap[diag] || 0) + 1;
    if (empresa && empresa !== '-') empresas[empresa] = (empresas[empresa] || 0) + 1;
    if (fecha && fecha !== '-') fechas[fecha] = (fechas[fecha] || 0) + 1;
    if (m2 > 0) { m2Total += m2; m2Count++; }
  });

  puentesForVia.forEach(f => {
    const p = f.properties || {};
    const prioridad = (p.PRIORIDAD || '').trim();
    const lugar = (p['LUGAR FISICO'] || '').trim();
    const responsable = (p['RESPONSABLE'] || '').trim();
    if (prioridad) prioridadMap[prioridad] = (prioridadMap[prioridad] || 0) + 1;
    if (lugar) lugarMap[lugar] = (lugarMap[lugar] || 0) + 1;
    if (responsable) responsables[responsable] = (responsables[responsable] || 0) + 1;
  });

  return {
    vialidad,
    viasCount: viasFeatures.length,
    puentesCount: puentesForVia.length,
    total: viasFeatures.length + puentesForVia.length,
    m2Total: m2Count > 0 ? m2Total : null,
    topDiag: topEntry(diagMap),
    topEmpresa: topEntry(empresas),
    topFecha: topEntry(fechas),
    topPrioridad: topEntry(prioridadMap),
    topLugar: topEntry(lugarMap),
    topResponsable: topEntry(responsables),
    diagMap,
    prioridadMap,
    lugarMap,
    bounds: buildBoundsFromFeatures([...viasFeatures, ...puentesForVia]),
  };
}

function updateLayerStyles() {
  if (!allMarkers.length) return;

  if (currentTab === 'vialidad') {
    const via = selectedVialidad;
    if (!via) {
      allMarkers.forEach(marker => {
        const p = marker._feature.properties || {};
        const ok = passesGlobalFilter(p);
        marker.options.interactive = ok;
        marker.setStyle(ok ? STYLE_ON : STYLE_OFF);
      });
      return;
    }
    allMarkers.forEach(marker => {
      const p = marker._feature.properties || {};
      if (!passesGlobalFilter(p)) { marker.options.interactive = false; marker.setStyle(STYLE_OFF); return; }
      if (p.VIALIDAD !== via) {
        marker.options.interactive = false;
        marker.setStyle(STYLE_DIM);
        return;
      }
      const elOn = !p.ELEMENTO || vialidadFilters.has(p.ELEMENTO);
      marker.options.interactive = elOn;
      marker.setStyle(elOn ? STYLE_HI : STYLE_OFF);
    });
    return;
  }

  // currentTab === 'elemento'
  allMarkers.forEach(marker => {
    const p  = marker._feature.properties || {};
    const elOk = passesGlobalFilter(p) && (!p.ELEMENTO || elementFilters.has(p.ELEMENTO));
    if (!elOk) { marker.options.interactive = false; marker.setStyle(STYLE_OFF); return; }
    let visible = true;
    if (diagFilters && selectedElemento && p.ELEMENTO === selectedElemento) {
      visible = !p.DIAGNOSTICO || diagFilters.has(p.DIAGNOSTICO);
    }
    if (visible && currentMode === 'bacheo' && bacheoEmpresaFilter && bacheoEmpresaFilter.size > 0) {
      visible = bacheoEmpresaFilter.has((p['EMPRESA OB'] || '').trim());
    }
    if (visible && currentMode === 'bacheo' && bacheoFechaFilter && bacheoFechaFilter.size > 0) {
      visible = bacheoFechaFilter.has((p['FECHA'] || '').trim());
    }
    // Filtro por categoría bacheo (maestro + Vías Primarias)
    if (currentMode === 'bacheo') {
      if (!bacheoMasterActive) visible = false;
      if (visible) {
        const catId = getBacheoCatId();
        if (!bacheoCatActive.has(catId)) visible = false;
      }
      // Responsable DGOIV para vías primarias (CARPETA ASFALTICA del geoJsonLayer base)
      if (visible && (p.ELEMENTO || '').trim() === 'CARPETA ASFALTICA') {
        if (!viasRespActive.has('DGOIV')) visible = false;
      }
    }
    marker.options.interactive = visible;
    marker.setStyle(visible ? (selectedElemento ? STYLE_HI : STYLE_ON) : STYLE_OFF);
  });

  if (currentMode === 'bacheo') { syncPuentesLayer(); syncCegrepLayer(); syncViasDgoivLayer(); }
  syncBacheoGuideLayer();
}

function populateFilterDropdowns() {
  const alcaldias = [...new Set(allFeatures.map(f => f.properties?.ENTIDAD).filter(Boolean))].sort();
  const sectores  = [...new Set(allFeatures.map(f => f.properties?.CUADRANTE).filter(Boolean))].sort();

  const selAlc = document.getElementById('filter-alcaldia');
  const selSec = document.getElementById('filter-sector');
  alcaldias.forEach(v => { const o = document.createElement('option'); o.value = v; o.textContent = v; selAlc.appendChild(o); });
  sectores.forEach(v  => { const o = document.createElement('option'); o.value = v; o.textContent = v; selSec.appendChild(o); });
}

// ── Filtros: capas por elemento ─────────────────────────────────────────────

// Sólo toggle de visibilidad (clic en el checkbox)
function toggleElementoVisibility(el) {
  if (elementFilters.has(el)) {
    elementFilters.delete(el);
  } else {
    elementFilters.add(el);
  }
  updateLayerStyles();
  syncElementoUI();
  updateStatsPill();
  buildKpi();
}

// Encender / apagar todos los elementos de golpe (pestaña Por Elemento)
function setAllElementFilters(on) {
  const keys = currentMode === 'incidencias'
    ? Object.keys(ELEMENTO_COLORS).filter(k => k !== 'CARPETA ASFALTICA')
    : Object.keys(ELEMENTO_COLORS);
  elementFilters = on ? new Set(keys) : new Set();
  updateLayerStyles();
  syncElementoUI();
  updateStatsPill();
  buildKpi();
}

// Seleccionar elemento (clic en el cuerpo de la card): muestra resumen + zoom; re-clic lo cierra
function selectElemento(el) {
  if (selectedElemento === el) {
    selectedElemento = null;
    diagFilters = null;
    hideElementoResumen();
    syncElementoUI();
    updateLayerStyles();
    return;
  }
  if (!elementFilters.has(el)) {
    elementFilters.add(el);
  }
  selectedElemento = el;
  const s = elementoStats[el];
  diagFilters = s ? new Set(Object.keys(s.allDiags || {})) : new Set();
  updateLayerStyles();
  showElementoResumen(el);
  syncElementoUI();
  if (elementoStats[el]?.bounds) zoomToBounds(elementoStats[el].bounds);
}

// Toggle de un diagnóstico dentro del resumen del elemento seleccionado
function toggleDiagFilter(diag) {
  if (!diagFilters) return;
  if (diagFilters.has(diag)) { diagFilters.delete(diag); } else { diagFilters.add(diag); }
  updateLayerStyles();
  updateStatsPill();
  if (selectedElemento) showElementoResumen(selectedElemento);
}

// Apagar / encender TODOS los diagnósticos del elemento seleccionado de golpe
function setAllDiagFilters(on) {
  if (!selectedElemento) return;
  const s = elementoStats[selectedElemento];
  diagFilters = on ? new Set(Object.keys(s.allDiags || {})) : new Set();
  updateLayerStyles();
  updateStatsPill();
  showElementoResumen(selectedElemento);
}

// Seleccionar vialidad: zoom + stats + dim del resto
function selectVialidad(via) {
  if (selectedVialidad === via) {
    // Toggle off
    selectedVialidad = null;
    updateLayerStyles();
    syncVialidadUI();
    updateStatsPill();
    hideVialidadResumen();
    return;
  }
  vialidadFilters  = new Set(Object.keys(ELEMENTO_COLORS)); // reinicia el sub-filtro al cambiar de vialidad
  selectedVialidad = via;
  updateLayerStyles();
  syncVialidadUI();
  updateStatsPill();
  showVialidadResumen(via);
  if (vialidadStats[via]?.bounds) zoomToBounds(vialidadStats[via].bounds);
}

function selectBacheoVialidad(vialidad) {
  if (!bacheoMasterActive) return;
  if (selectedBacheoVialidad === vialidad) {
    selectedBacheoVialidad = null;
    buildBacheoView();
    return;
  }
  selectedBacheoVialidad = vialidad;
  buildBacheoView();
  const stats = getBacheoVialidadStats(vialidad);
  if (stats.bounds) zoomToBounds(stats.bounds);
}

// Toggle de un elemento dentro del desglose de la vialidad seleccionada
function toggleVialidadElemento(el, vialidad) {
  if (vialidadFilters.has(el)) vialidadFilters.delete(el); else vialidadFilters.add(el);
  updateLayerStyles();
  updateStatsPill();
  showVialidadResumen(vialidad);
}

// Apagar / encender TODOS los elementos del desglose de la vialidad seleccionada
function setAllVialidadFilters(on) {
  if (!selectedVialidad) return;
  const s = vialidadStats[selectedVialidad];
  vialidadFilters = on ? new Set(Object.keys(s.byElemento)) : new Set();
  updateLayerStyles();
  updateStatsPill();
  showVialidadResumen(selectedVialidad);
}

// Limpiar todos los filtros
function clearAllFilters() {
  if (currentMode === 'bacheo') {
    const s = elementoStats['CARPETA ASFALTICA'];
    bacheoMasterActive = true;
    bacheoCatActive = new Set();
    bacheoEmpresaFilter = null;
    bacheoFechaFilter = null;
    selectedBacheoVialidad = null;
    bacheoPuentesRespActive = new Set([...getPuentesResponsables(), 'CEGREP']);
    bacheoPuentesRespReady = true;
    viasRespActive = new Set(['DGOIV']);
    diagFilters = new Set(Object.keys(s?.allDiags || {}));
    updateLayerStyles();
    updateStatsPill();
    buildBacheoView();
    return;
  }
  if (currentMode !== 'incidencias' && currentMode !== 'merced') return;
  const clearKeys = Object.keys(ELEMENTO_COLORS)
    .filter(k => currentMode === 'merced' || k !== 'CARPETA ASFALTICA');
  elementFilters   = new Set(clearKeys);
  vialidadFilters  = new Set(clearKeys);
  diagFilters      = null;
  selectedElemento = null;
  selectedVialidad = null;
  updateLayerStyles();
  syncElementoUI();
  syncVialidadUI();
  updateStatsPill();
  hideAllResumen();
}

// ── Sync de UI ──────────────────────────────────────────────────────────────
function syncElementoUI() {
  const counts = getFilteredElementoCounts();
  document.querySelectorAll('.el-card[data-el]').forEach(card => {
    const el = card.dataset.el;
    const on = elementFilters.has(el);
    card.classList.toggle('layer-on',  on);
    card.classList.toggle('layer-off', !on);
    card.classList.toggle('el-selected', selectedElemento === el);

    const cntSpan = card.querySelector('.el-count');
    if (cntSpan) {
      if (diagFilters && selectedElemento === el) {
        const s = elementoStats[el];
        const visible = s
          ? Array.from(diagFilters).reduce((sum, d) => sum + (s.allDiags[d] || 0), 0)
          : 0;
        cntSpan.textContent = fmt(visible);
      } else {
        cntSpan.textContent = fmt(counts[el] || 0);
      }
    }
  });
}

function syncVialidadUI() {
  document.querySelectorAll('.via-item').forEach(item => {
    item.classList.toggle('active', item.dataset.value === selectedVialidad);
  });
}

// ── Stats pill ───────────────────────────────────────────────────────────────
// El conteo y el criterio de "hay filtro activo" dependen de la pestaña actual.
// Elementos con registros en el conjunto activo (Incidencias excluye Carpeta Asfáltica)
function getElementosDisponibles() {
  return Object.keys(elementoCounts).filter(k => elementoCounts[k] > 0 &&
    (currentMode !== 'incidencias' || k !== 'CARPETA ASFALTICA'));
}

function updateStatsPill() {
  let txt, showClear;

  if (currentMode === 'bacheo') {
    const s = elementoStats['CARPETA ASFALTICA'];
    const totalDiags = Object.keys(s?.allDiags || {}).length;
    const allCatsOff = bacheoCatActive.size === 0;
    const allDiagsOn = diagFilters ? diagFilters.size === totalDiags : true;
    const hasExtraFilter = Boolean(
      !bacheoMasterActive ||
      !allCatsOff ||
      !allDiagsOn ||
      (bacheoEmpresaFilter && bacheoEmpresaFilter.size) ||
      (bacheoFechaFilter && bacheoFechaFilter.size) ||
      bacheoPuentesRespActive.size !== getPuentesResponsables().length + 1
    );

    const visibleVias = getFilteredBacheoViasFeatures().length;

    txt = fmt(getActiveBacheoCount(visibleVias)) + ' reg. visibles · Bacheo';
    showClear = hasExtraFilter;
    document.getElementById('stats-text').textContent = txt;
    document.getElementById('btn-clear-filter').classList.toggle('hidden', !showClear);
    return;
  }

  if (currentTab === 'vialidad') {
    if (selectedVialidad) {
      const vs     = vialidadStats[selectedVialidad];
      const viaCnt = vs
        ? Array.from(vialidadFilters).reduce((s, el) => s + (vs.byElemento[el] || 0), 0)
        : 0;
      txt       = fmt(viaCnt) + ' reg. · ' + selectedVialidad;
      showClear = true;
    } else {
      txt       = fmt(getElementosDisponibles().reduce((s, el) => s + (elementoCounts[el] || 0), 0)) + ' registros';
      showClear = false;
    }
  } else {
    const disponibles = getElementosDisponibles();
    const encendidos  = disponibles.filter(k => elementFilters.has(k));
    const allOn = encendidos.length === disponibles.length;
    if (diagFilters && selectedElemento) {
      const s = elementoStats[selectedElemento];
      const diagCnt = s ? Array.from(diagFilters).reduce((sum, d) => sum + (s.allDiags[d] || 0), 0) : 0;
      const allDiagOn = s ? diagFilters.size === Object.keys(s.allDiags || {}).length : true;
      txt = fmt(diagCnt) + ' reg. visibles · ' + (ELEMENTO_LABELS[selectedElemento] || selectedElemento);
      showClear = true;
    } else if (!allOn) {
      const visibleCnt = encendidos.reduce((sum, el) => sum + (elementoCounts[el] || 0), 0);
      txt = fmt(visibleCnt) + ' registros visibles (' + encendidos.length + ' de ' + disponibles.length + ' capas)';
      showClear = true;
    } else {
      txt = fmt(disponibles.reduce((s, el) => s + (elementoCounts[el] || 0), 0)) + ' registros';
      showClear = false;
    }
  }

  document.getElementById('stats-text').textContent = txt;
  document.getElementById('btn-clear-filter').classList.toggle('hidden', !showClear);
}

// ── Build listas ─────────────────────────────────────────────────────────────
function getFilteredElementoCounts() {
  if (!activeAlcaldia && !activeSector) return elementoCounts;
  const counts = {};
  allFeatures.forEach(f => {
    if (!passesGlobalFilter(f.properties || {})) return;
    const el = f.properties?.ELEMENTO || '';
    if (el) counts[el] = (counts[el] || 0) + 1;
  });
  return counts;
}

function getFilteredVialidadCounts() {
  if (!activeAlcaldia && !activeSector) return vialidadCounts;
  const counts = {};
  allFeatures.forEach(f => {
    if (!passesGlobalFilter(f.properties || {})) return;
    const via = f.properties?.VIALIDAD || '';
    if (via) counts[via] = (counts[via] || 0) + 1;
  });
  return counts;
}

function buildElementoList() {
  const counts = getFilteredElementoCounts();
  const sorted = Object.entries(counts)
    .filter(([el, c]) => c > 0 && (currentMode === 'bacheo' || currentMode === 'merced' || el !== 'CARPETA ASFALTICA'))
    .sort(([a], [b]) => compareElementoLabels(a, b));

  const container = document.getElementById('list-elemento');
  container.innerHTML = '';

  sorted.forEach(([elemento, count]) => {
    const color = elColor(elemento);
    const label = ELEMENTO_LABELS[elemento] || elemento;

    const card = document.createElement('div');
    const isOn = elementFilters.has(elemento);
    card.className  = `el-card ${isOn ? 'layer-on' : 'layer-off'}`;
    card.dataset.el = elemento;

    card.innerHTML = `
      <span class="el-chk" style="--el-c:${color}" title="Mostrar / ocultar en mapa"></span>
      <span class="el-dot" style="background:${color}"></span>
      <span class="el-name">${label}</span>
      <span class="el-count">${fmt(count)}</span>
    `;

    // Checkbox: sólo toggle visibilidad
    card.querySelector('.el-chk').addEventListener('click', e => {
      e.stopPropagation();
      toggleElementoVisibility(elemento);
    });

    // Resto de la card: selecciona y muestra resumen
    card.addEventListener('click', () => selectElemento(elemento));

    container.appendChild(card);
  });
}

function buildVialidadList(query) {
  const q      = query.trim().toUpperCase();
  const counts = getFilteredVialidadCounts();
  const sorted = Object.entries(counts)
    .filter(([name]) => !q || name.toUpperCase().includes(q))
    .sort((a, b) => b[1] - a[1]);

  const container = document.getElementById('list-vialidad');
  container.innerHTML = '';

  if (!sorted.length) {
    container.innerHTML = '<p class="no-results">Sin resultados</p>';
    return;
  }

  sorted.forEach(([vialidad, count]) => {
    const btn = document.createElement('button');
    btn.className     = 'via-item';
    btn.dataset.value = vialidad;
    btn.innerHTML = `
      <span class="via-name">${vialidad}</span>
      <span class="via-count">${fmt(count)}</span>
    `;
    btn.addEventListener('click', () => selectVialidad(vialidad));
    container.appendChild(btn);
  });

  syncVialidadUI();
}

// ── Panel resumen por elemento ───────────────────────────────────────────────
function showElementoResumen(elemento) {
  const s = elementoStats[elemento];
  if (!s) return;
  const color = elColor(elemento);
  const label = ELEMENTO_LABELS[elemento] || elemento;

  // REGISTROS y métricas secundarias: dinámicas según diagFilters activos
  const activeDiagKeys = diagFilters ? Array.from(diagFilters) : Object.keys(s.allDiags || {});
  const dm = activeDiagKeys.reduce((acc, d) => {
    const dd = s.diagMetrics?.[d];
    if (!dd) return acc;
    acc.m2T += dd.m2T; acc.m2N += dd.m2N;
    acc.alT += dd.alT; acc.alN += dd.alN;
    acc.diT += dd.diT; acc.diN += dd.diN;
    acc.pzT += dd.pzT; acc.pzN += dd.pzN;
    return acc;
  }, { m2T:0, m2N:0, alT:0, alN:0, diT:0, diN:0, pzT:0, pzN:0 });

  const visibleCount    = activeDiagKeys.reduce((sum, d) => sum + (s.allDiags[d] || 0), 0);
  const dyn_m2Total     = dm.m2N > 0 ? dm.m2T : null;
  const dyn_piezasTotal = dm.pzN > 0 ? dm.pzT : null;
  const dyn_avgAlto     = dm.alN > 0 ? dm.alT / dm.alN : null;
  const dyn_avgDiametro = dm.diN > 0 ? dm.diT / dm.diN : null;

  const metrics = [
    { lbl: 'Registros', val: fmt(visibleCount), unit: 'diagnósticos', main: true },
  ];

  if (elemento === 'ARBOLADO') {
    if (dyn_piezasTotal) metrics.push({ lbl: 'Total árboles',   val: fmt(dyn_piezasTotal),              unit: 'piezas' });
    if (dyn_avgAlto)     metrics.push({ lbl: 'Altura promedio', val: fmtDec(dyn_avgAlto, 1),            unit: 'm'      });
    if (dyn_avgDiametro) metrics.push({ lbl: 'Diámetro prom.',  val: fmtDec(dyn_avgDiametro * 100, 1), unit: 'cm'     });
  } else if (elemento === 'CARPETA ASFALTICA' || elemento === 'BANQUETA') {
    if (dyn_m2Total)    metrics.push({ lbl: 'Área total', val: fmt(Math.round(dyn_m2Total)), unit: 'm²' });
  } else if (elemento === 'LUMINARIA' || elemento === 'BROCAL O REGISTRO') {
    if (dyn_piezasTotal) metrics.push({ lbl: 'Total piezas', val: fmt(dyn_piezasTotal), unit: 'piezas' });
  } else if (elemento === 'MURO') {
    if (dyn_m2Total)  metrics.push({ lbl: 'Área total',      val: fmt(Math.round(dyn_m2Total)), unit: 'm²' });
    if (dyn_avgAlto)  metrics.push({ lbl: 'Altura promedio', val: fmtDec(dyn_avgAlto, 1),       unit: 'm'  });
  } else if (elemento === 'PROBLEMATICA') {
    if (dyn_m2Total)     metrics.push({ lbl: 'Área afectada', val: fmt(Math.round(dyn_m2Total)), unit: 'm²'    });
    if (dyn_piezasTotal) metrics.push({ lbl: 'Incidencias',   val: fmt(dyn_piezasTotal),         unit: 'total' });
  } else if (elemento === 'AREA VERDE') {
    if (dyn_m2Total) metrics.push({ lbl: 'Área total', val: fmt(Math.round(dyn_m2Total)), unit: 'm²' });
  }

  const metricsHTML = metrics.map(m => `
    <div class="rsm-metric${m.main ? ' rsm-metric--main' : ''}"
         ${m.main ? `style="border-color:${color}"` : ''}>
      <span class="rsm-metric__label">${m.lbl}</span>
      <span class="rsm-metric__value" ${m.main ? `style="color:${color}"` : ''}>${m.val}</span>
      <span class="rsm-metric__unit">${m.unit}</span>
    </div>`).join('');

  // ¿Están todos los diagnósticos activos?
  const totalDiags   = Object.keys(s.allDiags || {}).length;
  const activeDiags  = diagFilters ? diagFilters.size : totalDiags;
  const allDiagsOn   = activeDiags === totalDiags;

  let html = `
    <div class="rsm-panel" style="border-left-color:${color}">
      <div class="rsm-header">
        <span class="rsm-dot" style="background:${color}"></span>
        <span class="rsm-title">${label}</span>
        <button class="rsm-close-btn" title="Cerrar resumen">✕</button>
      </div>
      <div class="rsm-metrics">${metricsHTML}</div>`;

  // Todos los diagnósticos (con toggle para sub-filtrar en el mapa)
  const sortedDiags = Object.entries(s.allDiags || {}).sort((a, b) => b[1] - a[1]);
  if (sortedDiags.length) {
    const body = sortedDiags.map(([diag, cnt]) => {
      const pct = visibleCount > 0 && (diagFilters ? diagFilters.has(diag) : true)
        ? (cnt / s.count * 100).toFixed(1) : (cnt / s.count * 100).toFixed(1);
      const on  = diagFilters ? diagFilters.has(diag) : true;
      return `<div class="rsm-bar-row rsm-bar-row--toggle ${on ? 'layer-on' : 'layer-off'}" data-diag="${diag}" title="Mostrar / ocultar en el mapa">
        <span class="rsm-chk" style="--el-c:${color}"></span>
        <span class="rsm-bar-name" title="${diag}">${diag}</span>
        <div class="rsm-bar-track"><div class="rsm-bar-fill" style="width:${pct}%;background:${color}"></div></div>
        <span class="rsm-bar-cnt">${fmt(cnt)}</span>
      </div>`;
    }).join('');
    html += `
      <div class="rsm-section-header">
        <span class="rsm-section-title" style="margin:0">Diagnósticos (${sortedDiags.length})</span>
        <button class="rsm-diag-toggle-all" data-all-on="${allDiagsOn}" title="${allDiagsOn ? 'Apagar todos' : 'Encender todos'}">
          ${allDiagsOn ? 'Apagar todo' : 'Encender todo'}
        </button>
      </div>
      <div class="rsm-desglose rsm-desglose--el">${body}</div>`;
  }

  // Todas las vialidades
  const sortedVias = Object.entries(s.allVias || {}).sort((a, b) => b[1] - a[1]);
  if (sortedVias.length) {
    const body = sortedVias.map(([via, cnt]) => {
      const pct = s.count > 0 ? (cnt / s.count * 100).toFixed(1) : 0;
      return `<div class="rsm-bar-row">
        <span class="rsm-bar-dot" style="background:#94a3b8"></span>
        <span class="rsm-bar-name" title="${via}">${via}</span>
        <div class="rsm-bar-track"><div class="rsm-bar-fill" style="width:${pct}%;background:#94a3b8"></div></div>
        <span class="rsm-bar-cnt">${fmt(cnt)}</span>
      </div>`;
    }).join('');
    html += `<div class="rsm-section-title">Vialidades (${sortedVias.length})</div>
      <div class="rsm-desglose rsm-desglose--el">${body}</div>`;
  }

  html += `
      <div class="rsm-via-downloads">
        <span class="rsm-downloads-label">Exportar elemento</span>
        <button class="rsm-dl-btn rsm-dl-csv">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
          Descargar CSV
        </button>
        <button class="rsm-dl-btn rsm-dl-kml">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
          Descargar KMZ
        </button>
      </div>
    </div>`;

  const box = document.getElementById('elemento-resumen');
  box.innerHTML = html;
  box.classList.remove('hidden');
  box.querySelector('.rsm-close-btn').addEventListener('click', () => {
    selectedElemento = null;
    diagFilters = null;
    hideElementoResumen();
    syncElementoUI();
    updateLayerStyles();
  });
  box.querySelector('.rsm-dl-csv').addEventListener('click', () => downloadCSVElemento(elemento));
  box.querySelector('.rsm-dl-kml').addEventListener('click', () => downloadKMZElemento(elemento));
  box.querySelectorAll('.rsm-bar-row--toggle[data-diag]').forEach(row => {
    row.addEventListener('click', () => toggleDiagFilter(row.dataset.diag));
  });
  const toggleAllBtn = box.querySelector('.rsm-diag-toggle-all');
  if (toggleAllBtn) {
    toggleAllBtn.addEventListener('click', () => {
      const allOn = toggleAllBtn.dataset.allOn === 'true';
      setAllDiagFilters(!allOn);
    });
  }

  syncElementoUI();
}

// ── Panel resumen por vialidad ───────────────────────────────────────────────
function showVialidadResumen(vialidad) {
  const s = vialidadStats[vialidad];
  if (!s) return;

  const ns          = NIVEL_COLORS[s.nivelAtencion] || NIVEL_COLORS['Bajo'];
  const elPredColor = s.elementoPred ? elColor(s.elementoPred) : '#94a3b8';
  const elPredLabel = s.elementoPred ? (ELEMENTO_LABELS[s.elementoPred] || s.elementoPred) : '—';

  // Total dinámico: solo los elementos activos en vialidadFilters
  const visibleTotal = Array.from(vialidadFilters)
    .reduce((sum, el) => sum + (s.byElemento[el] || 0), 0);

  const totalViaEls  = Object.keys(s.byElemento).length;
  const activeViaEls = Object.keys(s.byElemento).filter(el => vialidadFilters.has(el)).length;
  const allViaOn     = activeViaEls === totalViaEls;

  const desgloseHTML = Object.entries(s.byElemento)
    .sort(([a], [b]) => compareElementoLabels(a, b))
    .map(([el, cnt]) => {
      const c   = elColor(el);
      const lbl = ELEMENTO_LABELS[el] || el;
      const pct = visibleTotal > 0 ? (cnt / visibleTotal * 100).toFixed(1) : 0;
      const on  = vialidadFilters.has(el);
      return `<div class="rsm-bar-row rsm-bar-row--toggle ${on ? 'layer-on' : 'layer-off'}" data-el="${el}" title="Mostrar / ocultar en el mapa">
        <span class="rsm-chk" style="--el-c:${c}"></span>
        <span class="rsm-bar-name" title="${lbl}">${lbl}</span>
        <div class="rsm-bar-track"><div class="rsm-bar-fill" style="width:${pct}%;background:${c}"></div></div>
        <span class="rsm-bar-cnt">${fmt(cnt)}</span>
      </div>`;
    }).join('');

  const html = `
    <div class="rsm-panel rsm-panel--via">
      <div class="rsm-via-header">
        <span class="rsm-via-name">${vialidad}</span>
        <span class="rsm-nivel" style="background:${ns.bg};color:${ns.txt}">${s.nivelAtencion}</span>
        <button class="rsm-via-close" title="Cerrar">✕</button>
      </div>
      <div class="rsm-via-totals">
        <div class="rsm-via-total-item">
          <span class="rsm-via-total-val">${fmt(visibleTotal)}</span>
          <span class="rsm-via-total-lbl">registros</span>
        </div>
        <div class="rsm-via-total-item">
          <span class="rsm-via-total-val" style="color:${elPredColor};font-size:12px">${elPredLabel}</span>
          <span class="rsm-via-total-lbl">elem. predominante</span>
        </div>
      </div>
      ${desgloseHTML ? `
      <div class="rsm-section-header">
        <span class="rsm-section-title" style="margin:0">Desglose</span>
        <button class="rsm-diag-toggle-all" data-all-on="${allViaOn}" title="${allViaOn ? 'Apagar todos' : 'Encender todos'}">
          ${allViaOn ? 'Apagar todo' : 'Encender todo'}
        </button>
      </div>
      <div class="rsm-desglose">${desgloseHTML}</div>` : ''}
      <div class="rsm-via-downloads">
        <span class="rsm-downloads-label">Exportar vialidad</span>
        <button class="rsm-dl-btn rsm-dl-csv">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
          Descargar CSV
        </button>
        <button class="rsm-dl-btn rsm-dl-kml">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
          Descargar KMZ
        </button>
      </div>
    </div>`;

  const box = document.getElementById('vialidad-resumen');
  box.innerHTML = html;
  box.classList.remove('hidden');
  box.querySelector('.rsm-via-close').addEventListener('click', () => selectVialidad(vialidad));
  box.querySelectorAll('.rsm-bar-row--toggle').forEach(row => {
    row.addEventListener('click', () => toggleVialidadElemento(row.dataset.el, vialidad));
  });
  const viaToggleAllBtn = box.querySelector('.rsm-diag-toggle-all');
  if (viaToggleAllBtn) {
    viaToggleAllBtn.addEventListener('click', () => {
      const allOn = viaToggleAllBtn.dataset.allOn === 'true';
      setAllVialidadFilters(!allOn);
    });
  }
  box.querySelector('.rsm-dl-csv').addEventListener('click', () => downloadCSV(vialidad));
  box.querySelector('.rsm-dl-kml').addEventListener('click', () => downloadKMZ(vialidad));
}

function renderBacheoVialidadResumenHTML(vialidad, { inline = false } = {}) {
  const stats = getBacheoVialidadStats(vialidad);
  const viasOn = bacheoMasterActive && bacheoCatActive.has('vias');
  const puentesOn = bacheoMasterActive && bacheoCatActive.has('puentes');
  const viasCount = viasOn ? stats.viasCount : 0;
  const puentesCount = puentesOn ? stats.puentesCount : 0;
  const totalCount = viasCount + puentesCount;
  const diagEntries = Object.entries(stats.diagMap).sort((a, b) => b[1] - a[1]);
  const prioridadEntries = Object.entries(stats.prioridadMap).sort((a, b) => b[1] - a[1]);

  const metrics = [
    { lbl: 'Total', val: fmt(totalCount), unit: 'registros', main: true, color: '#6C1839' },
    { lbl: 'Vías primarias', val: fmt(viasCount), unit: 'baches', color: '#E8900A' },
    { lbl: 'Puentes y glorietas', val: fmt(puentesCount), unit: 'baches', color: '#7C3AED' },
  ];
  if (viasOn && stats.m2Total) {
    metrics.push({ lbl: 'Área estimada', val: fmt(Math.round(stats.m2Total)), unit: 'm²', color: '#c2410c' });
  }

  const metricsHTML = metrics.map(item => `
    <div class="rsm-metric${item.main ? ' rsm-metric--main' : ''}"${item.main ? ` style="border-color:${item.color}"` : ''}>
      <span class="rsm-metric__label">${item.lbl}</span>
      <span class="rsm-metric__value"${item.main ? ` style="color:${item.color}"` : ''}>${item.val}</span>
      <span class="rsm-metric__unit">${item.unit}</span>
    </div>`).join('');

  const diagRows = diagEntries
    .map(([label, count]) => `<div class="rsm-bar-row">
      <span class="rsm-bar-dot" style="background:#E8900A"></span>
      <span class="rsm-bar-name" title="${label}">${label}</span>
      <div class="rsm-bar-track"><div class="rsm-bar-fill" style="width:${viasCount > 0 ? (count / viasCount * 100).toFixed(1) : 0}%;background:#E8900A"></div></div>
      <span class="rsm-bar-cnt">${fmt(count)}</span>
    </div>`).join('');

  const prioridadRows = prioridadEntries
    .map(([label, count]) => `<div class="rsm-bar-row">
      <span class="rsm-bar-dot" style="background:#7C3AED"></span>
      <span class="rsm-bar-name" title="${label}">${label}</span>
      <div class="rsm-bar-track"><div class="rsm-bar-fill" style="width:${puentesCount > 0 ? (count / puentesCount * 100).toFixed(1) : 0}%;background:#7C3AED"></div></div>
      <span class="rsm-bar-cnt">${fmt(count)}</span>
    </div>`).join('');

  const metaRows = [
    viasOn && stats.topDiag ? { label: 'Diagnóstico principal', value: stats.topDiag.nombre } : null,
    viasOn && stats.topEmpresa ? { label: 'Empresa obra', value: stats.topEmpresa.nombre } : null,
    viasOn && stats.topFecha ? { label: 'Fecha más frecuente', value: stats.topFecha.nombre } : null,
    puentesOn && stats.topPrioridad ? { label: 'Prioridad principal', value: stats.topPrioridad.nombre } : null,
    puentesOn && stats.topResponsable ? { label: 'Área responsable', value: stats.topResponsable.nombre } : null,
    puentesOn && stats.topLugar ? { label: 'Ubicación dominante', value: stats.topLugar.nombre } : null,
  ].filter(Boolean);

  return `
    <div class="rsm-panel rsm-panel--bacheo${inline ? ' rsm-panel--inline' : ''}">
      <div class="rsm-header">
        <span class="rsm-dot" style="background:#6C1839"></span>
        <span class="rsm-title rsm-title--bacheo" title="${vialidad}">${vialidad}</span>
        <div class="rsm-header-actions">
          <button class="rsm-pdf-btn" data-pdf-via="${vialidad}" title="Generar reporte PDF">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
            PDF
          </button>
          <button class="rsm-close-btn${inline ? ' bfc-via-close' : ''}" title="Cerrar">✕</button>
        </div>
      </div>
      <div class="rsm-metrics">${metricsHTML}</div>
      ${metaRows.length ? `
        <div class="rsm-desglose-meta rsm-desglose-meta--bacheo">
          ${metaRows.map(item => `
            <div class="ficha-field">
              <span class="ficha-field-lbl">${item.label}</span>
              <span class="ficha-field-val">${item.value}</span>
            </div>`).join('')}
        </div>` : ''}
      ${viasOn && diagRows ? `
        <div class="rsm-section-title">Diagnósticos de vías primarias (${diagEntries.length})</div>
        <div class="rsm-desglose rsm-desglose--el">${diagRows}</div>` : ''}
      ${puentesOn && prioridadRows ? `
        <div class="rsm-section-title">Puentes y glorietas (${prioridadEntries.length})</div>
        <div class="rsm-desglose rsm-desglose--el">${prioridadRows}</div>` : ''}
    </div>`;
}

function generateBacheoVialidadPDF(vialidad) {
  const viasOn    = bacheoMasterActive && bacheoCatActive.has('vias');
  const puentesOn = bacheoMasterActive && bacheoCatActive.has('puentes');

  const viasFeats          = viasOn    ? getFilteredBacheoViasFeatures().filter(f => (f.properties?.VIALIDAD || '').trim() === vialidad) : [];
  const dgoivFeats         = viasOn && viasRespActive.has('DGOIV') ? viasDgoivFeatures.filter(f => (f.properties?.VIALIDAD || '').trim() === vialidad) : [];
  const puentesFeatsForVia = puentesOn ? getFilteredPuentesFeatures().filter(f => (f.properties?.VIALIDAD || '').trim() === vialidad) : [];
  const cegrepFeatsForVia  = puentesOn && bacheoPuentesRespActive.has('CEGREP') ? cegrepFeatures.filter(f => (f.properties?.VIALIDAD || '').trim() === vialidad) : [];
  const allFeats = [...viasFeats, ...dgoivFeats, ...puentesFeatsForVia, ...cegrepFeatsForVia];

  if (!allFeats.length) { alert('No hay registros activos para esta vialidad.'); return; }

  const fmtN  = n => n != null && !isNaN(n) ? Number(n).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—';
  const fmtI  = n => n != null && !isNaN(n) ? Number(n).toLocaleString('es-MX') : '—';
  const today = new Date().toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });
  const folio = 'RPT-' + Date.now().toString(36).toUpperCase().slice(-6);

  // Column 1 aggregates
  const alcaldias   = [...new Set(allFeats.map(f => (f.properties?.ALCALDIA || f.properties?.ENTIDAD || '').trim()).filter(Boolean))];
  const responsables = [...new Set(allFeats.map(f => (f.properties?.RESPONSABLE || '').trim()).filter(Boolean))];
  const fechasRaw   = [...new Set(allFeats.map(f => (f.properties?.FECHA || '').trim()).filter(Boolean))];
  const fechasDias  = [...new Set(fechasRaw.map(s => s.split(' ')[0]).filter(Boolean))].sort();
  const supervisores = [...new Set(allFeats.map(f => (f.properties?.SUPERVISOR || '').trim()).filter(Boolean))];

  // Column 2: type/lugar distribution
  const lugarMap = {};
  const diagMap  = {};
  const reqMap   = {};
  allFeats.forEach(f => {
    const p = f.properties || {};
    const lugar = (p['LUGAR FISICO'] || '').trim();
    const diag  = (p.DIAGNOSTICO  || '').trim();
    const req   = (p.REQUERIMIENTO || '').trim();
    if (lugar) lugarMap[lugar] = (lugarMap[lugar] || 0) + 1;
    if (diag)  diagMap[diag]   = (diagMap[diag]   || 0) + 1;
    if (req)   reqMap[req]     = (reqMap[req]     || 0) + 1;
  });
  const lugarEntries = Object.entries(lugarMap).sort((a,b) => b[1]-a[1]);
  const diagEntries  = Object.entries(diagMap).sort((a,b) => b[1]-a[1]);

  // Formula rows: Largo × Ancho × Prof × 2.4 t/m³
  const calcRows = allFeats.map((f, i) => {
    const p    = f.properties || {};
    const resp = (p.RESPONSABLE || '').trim();
    const via  = (p.VIALIDAD    || '').trim();
    const ubic = (p['UBICACION/TRAMOS'] || p.CUADRANTE || p['LUGAR FISICO'] || '').trim();
    const largo  = parseFloat(p['LARGO M']       || p['LARGO M '] || 0) || 0;
    const ancho  = parseFloat(p['ANCHO  M']      || p['ANCHO M']  || 0) || 0;
    const prof   = parseFloat(p['PROFUNDIDAD M'] || 0) || 0.10;
    const m2pre  = parseFloat(p.M2 || 0) || 0;
    const sup    = m2pre > 0 ? m2pre : (largo > 0 && ancho > 0 ? largo * ancho : 0);
    const vol    = sup * prof;
    const ton    = vol * 2.4;
    const mezclaKg = parseFloat(p['MEZCLA ASFALTICA KG'] || 0) || 0;
    return { i: i+1, resp, ubic, largo, ancho, prof, sup, vol, ton, mezclaKg, prioridad: (p.PRIORIDAD || '').trim(), fecha: (p.FECHA || '').split(' ')[0] };
  }).filter(r => r.sup > 0 || r.mezclaKg > 0);

  const totalSup   = calcRows.reduce((s, r) => s + r.sup, 0);
  const totalVol   = calcRows.reduce((s, r) => s + r.vol, 0);
  const totalTon   = calcRows.reduce((s, r) => s + r.ton, 0);
  const totalMezclaKg = calcRows.reduce((s, r) => s + r.mezclaKg, 0);

  const prioCls = { 'EMERGENCIA':'prio-e','URGENTE INMEDIATO':'prio-ui','URGENTE':'prio-u','N/A':'prio-na' };
  const calcRowsHTML = calcRows.map(r => `
    <tr>
      <td style="text-align:center;font-weight:700;color:#6C1839;font-size:10px">${r.i}</td>
      <td style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${r.ubic}">${r.ubic||'—'}</td>
      <td><span class="${prioCls[r.prioridad]||'prio-na'}">${r.prioridad||'—'}</span></td>
      <td style="text-align:right;font-variant-numeric:tabular-nums">${r.largo>0?fmtN(r.largo):'—'}</td>
      <td style="text-align:right;font-variant-numeric:tabular-nums">${r.ancho>0?fmtN(r.ancho):'—'}</td>
      <td style="text-align:right;font-variant-numeric:tabular-nums">${fmtN(r.prof)}</td>
      <td style="text-align:right;font-weight:700;font-variant-numeric:tabular-nums">${r.sup>0?fmtN(r.sup):'—'}</td>
      <td style="text-align:right;font-weight:800;color:#6C1839;font-variant-numeric:tabular-nums">${r.sup>0?fmtN(r.ton):'—'}</td>
      ${totalMezclaKg>0?`<td style="text-align:right;font-variant-numeric:tabular-nums">${r.mezclaKg>0?fmtI(r.mezclaKg):'—'}</td>`:''}
    </tr>`).join('');

  const barRow = (label, count, total, color) => `
    <div style="display:flex;align-items:center;gap:10px;padding:5px 0;border-bottom:1px solid #f1f5f9">
      <div style="flex:1;font-size:10px;color:#334155;font-weight:500">${label}</div>
      <div style="width:90px;background:#f1f5f9;border-radius:4px;height:6px;overflow:hidden">
        <div style="height:100%;background:${color};border-radius:4px;width:${total>0?(count/total*100).toFixed(1):0}%;transition:width .3s"></div>
      </div>
      <div style="min-width:28px;text-align:right;font-size:11px;font-weight:800;color:${color}">${count}</div>
    </div>`;
  const lugarHTML = lugarEntries.map(([l,c]) => barRow(l,c,allFeats.length,'#6C1839')).join('');
  const diagHTML  = diagEntries.map(([d,c])  => barRow(d,c,allFeats.length,'#E8900A')).join('');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Reporte de Bacheo — ${vialidad}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #0f172a; background: #fff; }
  @media print {
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .no-print { display: none !important; }
    @page { margin: 10mm 10mm; size: A4; }
    .page-break { page-break-before: always; }
  }
  /* ── RESET & BASE ── */
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', system-ui, Arial, sans-serif; font-size: 11px; color: #0f172a; background: #fff; line-height: 1.5; }
  /* ── TOP STRIPE ── */
  .stripe { height: 4px; background: linear-gradient(90deg,#6C1839 0%,#9B2452 50%,#E8900A 100%); }
  /* ── HEADER ── */
  .hdr { display: flex; align-items: center; gap: 18px; padding: 16px 24px 14px; border-bottom: 1px solid #e2e8f0; }
  .hdr-seal { width: 52px; height: 52px; border-radius: 10px; background: #6C1839; display: flex; align-items: center; justify-content: center; flex-shrink: 0; box-shadow: 0 2px 8px rgba(108,24,57,.35); }
  .hdr-body { flex: 1; }
  .hdr-eyebrow { font-size: 8.5px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: #94a3b8; margin-bottom: 2px; }
  .hdr-title { font-size: 18px; font-weight: 900; color: #0f172a; letter-spacing: -.02em; line-height: 1.1; }
  .hdr-sub { font-size: 10px; color: #64748b; margin-top: 3px; }
  .hdr-meta { text-align: right; }
  .hdr-meta-folio { font-size: 8px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: #94a3b8; }
  .hdr-meta-val { font-size: 11px; font-weight: 700; color: #0f172a; }
  .hdr-meta-date { font-size: 9px; color: #64748b; margin-top: 3px; }
  /* ── VIA HERO ── */
  .via-hero { background: #6C1839; color: #fff; padding: 18px 24px; display: flex; align-items: center; justify-content: space-between; }
  .via-hero-left { }
  .via-hero-eyebrow { font-size: 8.5px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; opacity: .65; margin-bottom: 4px; }
  .via-hero-name { font-size: 22px; font-weight: 900; letter-spacing: -.02em; line-height: 1.1; }
  .via-hero-alcaldia { font-size: 10px; opacity: .75; margin-top: 4px; }
  .via-hero-right { text-align: right; }
  .via-hero-count { font-size: 42px; font-weight: 900; line-height: 1; }
  .via-hero-count-lbl { font-size: 9px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; opacity: .65; margin-top: 2px; }
  /* ── PRINT BTN ── */
  .print-bar { background: #f8fafc; border-bottom: 1px solid #e2e8f0; padding: 10px 24px; display: flex; justify-content: flex-end; gap: 8px; }
  .btn-pdf { background: #6C1839; color: #fff; border: none; border-radius: 6px; padding: 8px 18px; font-size: 11px; font-weight: 700; cursor: pointer; letter-spacing: .02em; }
  /* ── BODY ── */
  .body { padding: 16px 24px; }
  /* ── KPI STRIP ── */
  .kpi-strip { display: grid; grid-template-columns: repeat(4,1fr); gap: 10px; margin-bottom: 16px; }
  .kpi { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; position: relative; overflow: hidden; }
  .kpi::before { content:''; position:absolute; left:0; top:0; bottom:0; width:3px; background:var(--c,#6C1839); }
  .kpi-val { font-size: 24px; font-weight: 900; color: var(--c,#6C1839); line-height: 1; }
  .kpi-lbl { font-size: 8.5px; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; color: #94a3b8; margin-top: 4px; }
  /* ── 2-COL GRID ── */
  .cols2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 16px; }
  /* ── CARD ── */
  .card { border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; }
  .card-hd { padding: 8px 14px; font-size: 8.5px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; }
  .card-hd.maroon { background: #6C1839; color: #fff; }
  .card-hd.slate  { background: #1e293b; color: #fff; }
  .card-hd.amber  { background: #E8900A; color: #fff; }
  .card-bd { padding: 12px 14px; }
  /* ── INFO ROWS ── */
  .ir { display: flex; gap: 10px; padding: 5px 0; border-bottom: 1px solid #f1f5f9; align-items: flex-start; }
  .ir:last-child { border-bottom: none; }
  .ir-l { min-width: 88px; font-size: 8.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; color: #94a3b8; padding-top: 1px; flex-shrink: 0; }
  .ir-v { font-size: 11px; font-weight: 600; color: #0f172a; flex: 1; }
  /* ── BADGE ── */
  .bdg { display:inline-block; padding:2px 8px; border-radius:4px; font-size:9px; font-weight:700; margin:1px; }
  .bdg-m { background:#6C1839; color:#fff; }
  .bdg-o { background:#E8900A; color:#fff; }
  .bdg-p { background:#7C3AED; color:#fff; }
  /* ── FORMULA BLOCK ── */
  .formula-wrap { border: 1.5px solid #6C1839; border-radius: 10px; overflow: hidden; margin-bottom: 16px; }
  .formula-hd { background: #6C1839; color: #fff; padding: 8px 14px; font-size: 8.5px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; display: flex; align-items: center; gap: 8px; }
  .formula-body { padding: 14px; background: #fdf6f9; }
  .formula-eq-row { display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
  .feq-part { background: #fff; border: 1.5px solid #e2e8f0; border-radius: 8px; padding: 8px 14px; text-align: center; }
  .feq-part-val { font-size: 13px; font-weight: 900; color: #6C1839; font-family: 'Courier New', monospace; }
  .feq-part-lbl { font-size: 8px; font-weight: 600; color: #94a3b8; text-transform: uppercase; letter-spacing: .07em; margin-top: 2px; }
  .feq-op { font-size: 18px; font-weight: 900; color: #6C1839; }
  .feq-result { background: #6C1839; color: #fff; border: none; }
  .feq-result .feq-part-val { color: #fff; }
  .feq-result .feq-part-lbl { color: rgba(255,255,255,.7); }
  .formula-note { font-size: 9px; color: #64748b; display: flex; gap: 16px; flex-wrap: wrap; }
  .formula-note b { color: #6C1839; }
  /* ── TABLE ── */
  .tbl-wrap { overflow-x: auto; margin-bottom: 16px; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; }
  table { width: 100%; border-collapse: collapse; font-size: 10px; }
  thead tr { background: #1e293b; }
  thead th { padding: 7px 9px; text-align: left; font-size: 8.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #fff; white-space: nowrap; }
  tbody tr:nth-child(even) { background: #f8fafc; }
  tbody tr:hover { background: #fef9fb; }
  tbody td { padding: 5px 9px; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
  .tbl-foot td { background: #6C1839 !important; color: #fff; font-weight: 700; padding: 7px 9px; }
  /* ── GRAN TOTAL ── */
  .gran-total { background: #0f172a; border-radius: 12px; padding: 20px 24px; margin-bottom: 16px; display: grid; grid-template-columns: 1.6fr 1fr 1fr${totalMezclaKg > 0 ? ' 1fr' : ''}; gap: 0; }
  .gt-main { border-right: 1px solid rgba(255,255,255,.12); padding-right: 20px; }
  .gt-sub { padding: 0 16px; border-right: 1px solid rgba(255,255,255,.1); }
  .gt-sub:last-child { border-right: none; }
  .gt-eyebrow { font-size: 8px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: rgba(255,255,255,.45); margin-bottom: 6px; }
  .gt-val { font-size: 38px; font-weight: 900; color: #fff; line-height: 1; letter-spacing: -.02em; }
  .gt-val-sub { font-size: 16px; font-weight: 700; color: rgba(255,255,255,.55); }
  .gt-unit { font-size: 11px; font-weight: 600; color: rgba(255,255,255,.55); margin-top: 4px; }
  .gt-desc { font-size: 9px; color: rgba(255,255,255,.4); margin-top: 6px; line-height: 1.4; }
  .gt-acc { color: #fca5a5; }
  .gt-sub-val { font-size: 22px; font-weight: 900; color: rgba(255,255,255,.85); line-height: 1; }
  .gt-sub-unit { font-size: 10px; color: rgba(255,255,255,.4); margin-top: 2px; }
  /* ── RESUMEN OP ── */
  .op-summary { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 16px; margin-bottom: 16px; }
  .op-summary-title { font-size: 9px; font-weight: 800; color: #6C1839; text-transform: uppercase; letter-spacing: .1em; margin-bottom: 8px; }
  .op-summary-body { font-size: 11px; color: #334155; line-height: 1.7; }
  .op-summary-body b { color: #6C1839; }
  /* ── FOOTER ── */
  .ftr { border-top: 1px solid #e2e8f0; padding: 9px 24px; display: flex; justify-content: space-between; align-items: center; }
  .ftr-l { font-size: 8.5px; color: #94a3b8; }
  .ftr-r { font-size: 8.5px; color: #94a3b8; }
  /* ── SECTION TITLE ── */
  .stitle { font-size: 9.5px; font-weight: 800; color: #0f172a; text-transform: uppercase; letter-spacing: .09em; margin-bottom: 8px; padding-bottom: 5px; border-bottom: 2px solid #6C1839; display: flex; align-items: center; gap: 6px; }
  .stitle span { background: #6C1839; color: #fff; border-radius: 3px; padding: 1px 6px; font-size: 8.5px; }
  /* ── PRIO CHIPS ── */
  .prio-e  { background:#fef2f2; color:#dc2626; border:1px solid #fecaca; padding:1px 5px; border-radius:3px; font-size:8px; font-weight:700; white-space:nowrap; }
  .prio-ui { background:#fff7ed; color:#ea580c; border:1px solid #fed7aa; padding:1px 5px; border-radius:3px; font-size:8px; font-weight:700; white-space:nowrap; }
  .prio-u  { background:#fffbeb; color:#d97706; border:1px solid #fde68a; padding:1px 5px; border-radius:3px; font-size:8px; font-weight:700; white-space:nowrap; }
  .prio-na { background:#f8fafc; color:#64748b; border:1px solid #e2e8f0; padding:1px 5px; border-radius:3px; font-size:8px; font-weight:700; white-space:nowrap; }
</style>
</head>
<body>

<div class="stripe"></div>

<!-- HEADER -->
<div class="hdr">
  <div class="hdr-seal">
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
    </svg>
  </div>
  <div class="hdr-body">
    <div class="hdr-eyebrow">SIG-Diagnósticos · Bacheo Urbano · Ciudad de México</div>
    <div class="hdr-title">Reporte de Intervención de Bacheo</div>
    <div class="hdr-sub">Secretaría de Obras e Infraestructura &nbsp;·&nbsp; ${[viasOn?'Vías Primarias':'',puentesOn?'Puentes y Glorietas':''].filter(Boolean).join(' + ')||'Sin filtros'}</div>
  </div>
  <div class="hdr-meta">
    <div class="hdr-meta-folio">Folio</div>
    <div class="hdr-meta-val">${folio}</div>
    <div class="hdr-meta-date">${today}</div>
  </div>
</div>

<!-- VIA HERO -->
<div class="via-hero">
  <div class="via-hero-left">
    <div class="via-hero-eyebrow">Vialidad analizada</div>
    <div class="via-hero-name">${vialidad}</div>
    <div class="via-hero-alcaldia">${alcaldias.length ? alcaldias.join(' · ') : ''}</div>
  </div>
  <div class="via-hero-right">
    <div class="via-hero-count">${allFeats.length}</div>
    <div class="via-hero-count-lbl">Registros totales</div>
  </div>
</div>

<!-- PRINT BAR -->
<div class="print-bar no-print">
  <button class="btn-pdf" onclick="window.print()">⬇ Guardar como PDF</button>
</div>

<div class="body">

  <!-- KPI STRIP -->
  <div class="kpi-strip">
    <div class="kpi" style="--c:#6C1839">
      <div class="kpi-val">${allFeats.length}</div>
      <div class="kpi-lbl">Registros totales</div>
    </div>
    <div class="kpi" style="--c:#E8900A">
      <div class="kpi-val">${viasFeats.length + dgoivFeats.length}</div>
      <div class="kpi-lbl">Vías primarias</div>
    </div>
    <div class="kpi" style="--c:#7C3AED">
      <div class="kpi-val">${puentesFeatsForVia.length + cegrepFeatsForVia.length}</div>
      <div class="kpi-lbl">Puentes y glorietas</div>
    </div>
    <div class="kpi" style="--c:#0891B2">
      <div class="kpi-val">${calcRows.length}</div>
      <div class="kpi-lbl">Con dimensiones</div>
    </div>
  </div>

  <!-- 2 COLS: FICHA + DISTRIBUCIÓN -->
  <div class="cols2">
    <div class="card">
      <div class="card-hd maroon">Ficha de vialidad</div>
      <div class="card-bd">
        <div class="ir"><span class="ir-l">Vialidad</span><span class="ir-v" style="color:#6C1839;font-size:13px;font-weight:800">${vialidad}</span></div>
        <div class="ir"><span class="ir-l">Alcaldía(s)</span><span class="ir-v">${alcaldias.join(', ')||'—'}</span></div>
        <div class="ir"><span class="ir-l">Responsable</span><span class="ir-v">${responsables.map(r=>`<span class="bdg bdg-m">${r}</span>`).join(' ')||'—'}</span></div>
        <div class="ir"><span class="ir-l">Día(s)</span><span class="ir-v">${fechasDias.join(', ')||'—'}</span></div>
        ${supervisores.length?`<div class="ir"><span class="ir-l">Supervisor</span><span class="ir-v">${supervisores.join(', ')}</span></div>`:''}
        <div class="ir"><span class="ir-l">Total</span><span class="ir-v" style="font-size:15px;font-weight:900;color:#6C1839">${allFeats.length} registros</span></div>
      </div>
    </div>
    <div class="card">
      <div class="card-hd amber">Distribución por tipo</div>
      <div class="card-bd">
        ${lugarHTML?`<div class="stitle">Por lugar físico <span>${lugarEntries.length}</span></div>${lugarHTML}`:''}
        ${diagHTML ?`<div class="stitle" style="margin-top:10px;border-color:#E8900A">Por diagnóstico <span style="background:#E8900A">${diagEntries.length}</span></div>${diagHTML}`:''}
        ${!lugarHTML&&!diagHTML?'<div style="color:#94a3b8;font-size:10px;padding:10px 0">Sin clasificación disponible.</div>':''}
      </div>
    </div>
  </div>

  <!-- FORMULA -->
  <div class="formula-wrap">
    <div class="formula-hd">
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"><line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>
      Fórmula de cálculo — Mezcla Asfáltica para Intervención
    </div>
    <div class="formula-body">
      <div class="formula-eq-row">
        <div class="feq-part"><div class="feq-part-val">Largo</div><div class="feq-part-lbl">metros</div></div>
        <div class="feq-op">×</div>
        <div class="feq-part"><div class="feq-part-val">Ancho</div><div class="feq-part-lbl">metros</div></div>
        <div class="feq-op">×</div>
        <div class="feq-part"><div class="feq-part-val">Prof.</div><div class="feq-part-lbl">metros (ref. 0.10)</div></div>
        <div class="feq-op">×</div>
        <div class="feq-part"><div class="feq-part-val">2.4</div><div class="feq-part-lbl">t/m³ densidad</div></div>
        <div class="feq-op">=</div>
        <div class="feq-part feq-result"><div class="feq-part-val">Mezcla</div><div class="feq-part-lbl">toneladas</div></div>
      </div>
      <div class="formula-note">
        <span>▸ Densidad: <b>2.4 t/m³</b> asfalto caliente compactado</span>
        <span>▸ Profundidad por defecto: <b>0.10 m</b> cuando no está capturada</span>
        <span>▸ Superficie = Largo × Ancho (o campo M2 disponible)</span>
      </div>
    </div>
  </div>

  ${calcRows.length ? `
  <!-- TABLA DE CÁLCULO -->
  <div class="stitle">Cálculo por registro <span>${calcRows.length}</span></div>
  <div class="tbl-wrap">
    <table>
      <thead><tr>
        <th>#</th>
        <th>Ubicación / Tramo</th>
        <th>Prioridad</th>
        <th style="text-align:right">Largo m</th>
        <th style="text-align:right">Ancho m</th>
        <th style="text-align:right">Prof. m</th>
        <th style="text-align:right">Sup. m²</th>
        <th style="text-align:right">Mezcla ton</th>
        ${totalMezclaKg > 0 ? '<th style="text-align:right">Mezcla reg. kg</th>' : ''}
      </tr></thead>
      <tbody>
        ${calcRowsHTML}
        <tr class="tbl-foot">
          <td colspan="6" style="text-align:right;font-size:8.5px;letter-spacing:.08em;text-transform:uppercase">Gran total</td>
          <td style="text-align:right">${fmtN(totalSup)} m²</td>
          <td style="text-align:right">${fmtN(totalTon)} t</td>
          ${totalMezclaKg > 0 ? `<td style="text-align:right">${fmtI(totalMezclaKg)} kg</td>` : ''}
        </tr>
      </tbody>
    </table>
  </div>

  <!-- GRAN TOTAL HERO -->
  <div class="gran-total">
    <div class="gt-main">
      <div class="gt-eyebrow">Total mezcla asfáltica calculada</div>
      <div class="gt-val">${fmtN(totalTon)}<span class="gt-val-sub"> t</span></div>
      <div class="gt-unit">toneladas de mezcla asfáltica</div>
      <div class="gt-desc">Σ (Largo × Ancho × Profundidad × 2.4 t/m³) para <b class="gt-acc">${calcRows.length}</b> registros con dimensiones</div>
    </div>
    <div class="gt-sub" style="display:flex;flex-direction:column;justify-content:center;padding-left:20px">
      <div class="gt-eyebrow">Superficie total</div>
      <div class="gt-sub-val">${fmtN(totalSup)}</div>
      <div class="gt-sub-unit">m² intervenidos</div>
    </div>
    <div class="gt-sub" style="display:flex;flex-direction:column;justify-content:center;padding-left:20px">
      <div class="gt-eyebrow">Volumen total</div>
      <div class="gt-sub-val">${fmtN(totalVol)}</div>
      <div class="gt-sub-unit">m³ de material</div>
    </div>
    ${totalMezclaKg > 0 ? `<div class="gt-sub" style="display:flex;flex-direction:column;justify-content:center;padding-left:20px">
      <div class="gt-eyebrow">Mezcla registrada</div>
      <div class="gt-sub-val" style="color:#fbbf24">${fmtI(totalMezclaKg)}</div>
      <div class="gt-sub-unit">kg campo</div>
    </div>` : ''}
  </div>

  <!-- RESUMEN OPERATIVO -->
  <div class="op-summary">
    <div class="op-summary-title">Resumen de la operación</div>
    <div class="op-summary-body">
      La vialidad <b>${vialidad}</b> registra <b>${allFeats.length} intervenciones</b> de bacheo
      ${alcaldias.length ? `en ${alcaldias.length > 1 ? 'las alcaldías' : 'la alcaldía'} <b>${alcaldias.join(', ')}</b>` : ''},
      con responsable(s): <b>${responsables.join(', ')||'—'}</b>.
      De los registros totales, <b>${calcRows.length} cuentan con dimensiones capturadas</b>,
      acumulando una superficie de <b>${fmtN(totalSup)} m²</b> y un volumen de <b>${fmtN(totalVol)} m³</b>.
      La cantidad estimada de mezcla asfáltica necesaria para intervención es de <b>${fmtN(totalTon)} toneladas</b>
      (aplicando densidad de referencia 2.4 t/m³).
      ${totalMezclaKg > 0 ? `La mezcla asfáltica registrada en campo suma <b>${fmtI(totalMezclaKg)} kg</b>.` : ''}
    </div>
  </div>
  ` : `<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:24px;text-align:center;color:#94a3b8;margin-bottom:16px">
    <div style="font-size:32px;margin-bottom:8px">—</div>
    <div style="font-weight:700;margin-bottom:4px">Sin dimensiones capturadas</div>
    <div style="font-size:10px">No hay registros con Largo, Ancho o M2 para calcular mezcla asfáltica.</div>
  </div>`}

</div>

<!-- FOOTER -->
<div class="ftr">
  <div class="ftr-l">SIG-Diagnósticos &nbsp;·&nbsp; Secretaría de Obras e Infraestructura &nbsp;·&nbsp; Ciudad de México</div>
  <div class="ftr-r">Folio ${folio} &nbsp;·&nbsp; ${today}</div>
</div>

<div class="stripe"></div>

</body>
</html>`;

  const win = window.open('', '_blank');
  if (!win) { alert('Permite ventanas emergentes para generar el PDF.'); return; }
  win.document.write(html);
  win.document.close();
}

function showBacheoVialidadResumen(vialidad) {
  const box = document.getElementById('bacheo-vialidad-resumen');
  if (!box) return;
  box.innerHTML = renderBacheoVialidadResumenHTML(vialidad);
  box.classList.remove('hidden');
  box.querySelector('.rsm-close-btn')?.addEventListener('click', () => selectBacheoVialidad(vialidad));
  box.querySelector('.rsm-pdf-btn')?.addEventListener('click', () => generateBacheoVialidadPDF(vialidad));
}

function hideElementoResumen() {
  document.getElementById('elemento-resumen').classList.add('hidden');
}
function hideVialidadResumen() {
  document.getElementById('vialidad-resumen').classList.add('hidden');
}
function hideBacheoVialidadResumen() {
  document.getElementById('bacheo-vialidad-resumen')?.classList.add('hidden');
}
function hideAllResumen() {
  hideElementoResumen();
  hideVialidadResumen();
  hideBacheoVialidadResumen();
}

// ── Ficha de detalle (visual, no tabla) ─────────────────────────────────────
function showDetalle(feature) {
  const p     = feature.properties || {};
  const el    = p.ELEMENTO || 'SIN ELEMENTO';
  const color = elColor(el);
  const label = ELEMENTO_LABELS[el] || el;
  const diag  = p.DIAGNOSTICO || '—';

  let html = `
    <div class="ficha-header" style="background:${color}12;border-bottom:3px solid ${color}">
      <span class="ficha-tipo-dot" style="background:${color}"></span>
      <div class="ficha-tipo-text">
        <span class="ficha-tipo">${label}</span>
        <span class="ficha-diag">${diag}</span>
      </div>
    </div>`;

  if (p.REVISION === 'POR REVISAR') {
    html += `<div class="ficha-revision">
      <div class="ficha-revision-title">⚠ Por revisar con la brigada</div>
      <div class="ficha-revision-txt">${(p.REVISION_MOTIVO || '').split('; ').join('<br>')}</div>
    </div>`;
  }

  if (p.VIALIDAD) {
    html += `<div class="ficha-via">
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
      ${p.VIALIDAD}${p['OTRA VIALI'] && p['OTRA VIALI'] !== '-' ? ` <span style="opacity:.6;font-size:11px">· ${p['OTRA VIALI']}</span>` : ''}
    </div>`;
  }

  // Sección: info general
  const infoFields = [
    { key: 'ID_UNICO',   label: 'ID único'      },
    { key: 'ID',         label: 'Identificador' },
    { key: 'NOMENCLATU', label: 'Nomenclatura'  },
    { key: 'FECHA',      label: 'Fecha'         },
    { key: 'HORA',       label: 'Hora'          },
    { key: 'BRIGADA',    label: 'Brigada'       },
    { key: 'ENTIDAD',    label: 'Alcaldía'      },
    { key: 'COLONIA',    label: 'Colonia'       },
  ].filter(({ key }) => {
    const v = p[key];
    return v != null && v !== '' && v !== '-' && v !== 0;
  });

  if (infoFields.length) {
    html += `<div class="ficha-section">
      <div class="ficha-section-title">INFORMACIÓN GENERAL</div>
      ${infoFields.map(({ key, label: lbl }) =>
        `<div class="ficha-field">
          <span class="ficha-field-lbl">${lbl}</span>
          <span class="ficha-field-val">${p[key]}</span>
        </div>`
      ).join('')}
    </div>`;
  }

  // Sección: características (levantamiento de campo)
  const caracFields = [
    { key: 'CLASIFICACION', label: 'Clasificación' },
    { key: 'MATERIAL',      label: 'Material'      },
    { key: 'FORMA',         label: 'Forma'         },
    { key: 'FUNCION',       label: 'Función'       },
    { key: 'RESPONSABLE',   label: 'Atiende'       },
  ].filter(({ key }) => {
    const v = p[key];
    return v != null && v !== '' && v !== '-';
  });
  if (caracFields.length) {
    html += `<div class="ficha-section">
      <div class="ficha-section-title">CARACTERÍSTICAS</div>
      ${caracFields.map(({ key, label: lbl }) =>
        `<div class="ficha-field">
          <span class="ficha-field-lbl">${lbl}</span>
          <span class="ficha-field-val">${p[key]}</span>
        </div>`
      ).join('')}
    </div>`;
  }

  // Sección: dimensiones
  const m2Val  = (p.M2 != null && Number(p.M2) > 0) ? p.M2 : null;
  const dimFields = [
    { key: 'LARGO M',    label: 'Largo'         },
    { key: 'ANCHO M',    label: 'Ancho'         },
    { key: 'ALTO M',     label: 'Alto'          },
    { key: 'DIAMETRO M', label: 'Diámetro'      },
    { key: 'PROFUNDIDAD M', label: 'Profundidad' },
    { key: 'PIEZAS',     label: 'Piezas'        },
    { key: 'ACCESORIO',  label: 'Accesorio',    isText: true },
  ].filter(({ key, isText }) => {
    const val = p[key];
    if (val == null || val === '' || val === '-') return false;
    return isText ? true : Number(val) > 0;
  });

  const dimRows = dimFields.map(({ key, label: lbl }) => {
    const unit = key === 'LARGO M' || key === 'ANCHO M' || key === 'ALTO M' || key === 'DIAMETRO M' || key === 'PROFUNDIDAD M' ? ' m' : '';
    return `<div class="ficha-field">
      <span class="ficha-field-lbl">${lbl}</span>
      <span class="ficha-field-val">${p[key]}${unit}</span>
    </div>`;
  });

  if (m2Val) {
    const unidad = (p.UNIDAD && p.UNIDAD !== '-') ? p.UNIDAD : 'm²';
    dimRows.unshift(`<div class="ficha-field">
      <span class="ficha-field-lbl">Área</span>
      <span class="ficha-field-val">${Number(m2Val).toLocaleString('es-MX', {maximumFractionDigits:2})} ${unidad}</span>
    </div>`);
  }

  if (dimRows.length) {
    html += `<div class="ficha-section">
      <div class="ficha-section-title">DIMENSIONES</div>
      ${dimRows.join('')}
    </div>`;
  }

  // Sección: ejecución (campos nuevos de avance de obra)
  const execFields = [
    { key: 'EMPRESA OB',  label: 'Empresa obra' },
    { key: 'EMPRESA SUP', label: 'Supervisión'  },
  ].filter(({ key }) => {
    const v = p[key];
    return v != null && v !== '' && v !== '-';
  });

  if (execFields.length) {
    html += `<div class="ficha-section">
      <div class="ficha-section-title">EJECUCIÓN</div>
      ${execFields.map(({ key, label: lbl }) =>
        `<div class="ficha-field">
          <span class="ficha-field-lbl">${lbl}</span>
          <span class="ficha-field-val">${p[key]}</span>
        </div>`
      ).join('')}
    </div>`;
  }

  // Notas de campo y diagnóstico original capturado por la brigada
  const notas = [];
  if (p.NOTAS && p.NOTAS !== '-') notas.push(['Notas', p.NOTAS]);
  if (p.DIAGNOSTICO_ORIG && p.DIAGNOSTICO_ORIG !== p.DIAGNOSTICO) notas.push(['Capturado como', p.DIAGNOSTICO_ORIG]);
  if (notas.length) {
    html += `<div class="ficha-section">
      <div class="ficha-section-title">OBSERVACIONES</div>
      ${notas.map(([lbl, val]) =>
        `<div class="ficha-field">
          <span class="ficha-field-lbl">${lbl}</span>
          <span class="ficha-field-val">${val}</span>
        </div>`
      ).join('')}
    </div>`;
  }

  // Foto
  if (p.FOTO) {
    html += `<div class="ficha-photo-wrap">
      <div class="ficha-section-title">FOTOGRAFÍA</div>
      <img class="ficha-photo" src="${p.FOTO}" alt="Foto" data-lightbox="1"
           onerror="this.closest('.ficha-photo-wrap').style.display='none'" />
    </div>`;
  }

  const body = document.getElementById('detalle-body');
  body.innerHTML = html;
  body.scrollTop = 0;
  const fotoEl = body.querySelector('.ficha-photo[data-lightbox]');
  if (fotoEl) fotoEl.addEventListener('click', () => openLightbox(fotoEl.src));
  showDetalleView();
}

function showDetalleView() {
  const main = document.getElementById('main');
  const panel = document.getElementById('panel-datos');

  document.getElementById('datos-view').classList.add('hidden');
  document.getElementById('bacheo-view').classList.add('hidden');
  document.getElementById('detalle-view').classList.remove('hidden');
  if (main) main.classList.remove('panel-collapsed');
  if (panel) panel.classList.add('mobile-open');
  document.querySelectorAll('.panel-overlay').forEach(overlay => overlay.classList.add('hidden'));
  document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
  openOverlay = null;
  setTimeout(() => map.invalidateSize(), 280);
}

function closeMobilePanel() {
  document.getElementById('panel-datos').classList.remove('mobile-open');
}

function showDatosView() {
  document.getElementById('detalle-view').classList.add('hidden');
  document.getElementById('main')?.classList.remove('mode-unselected');
  if (currentMode === 'bacheo') {
    document.getElementById('datos-view').classList.add('hidden');
    document.getElementById('bacheo-view').classList.remove('hidden');
  } else {
    document.getElementById('datos-view').classList.remove('hidden');
    document.getElementById('bacheo-view').classList.add('hidden');
  }
}

// ── Modo global ──────────────────────────────────────────────────────────────
function setMode(mode) {
  if (mode === 'areas') return;
  if (mode === currentMode) {
    document.getElementById('main')?.classList.remove('mode-unselected', 'panel-collapsed');
    document.getElementById('btn-panel-toggle').title = 'Minimizar panel';
    showDatosView();
    return;
  }
  if (currentMode === 'incidencias') savedElementFilters = new Set(elementFilters);
  currentMode = mode;
  useDataset(mode === 'merced' ? 'merced' : 'base');
  document.getElementById('main')?.classList.remove('mode-unselected', 'panel-collapsed');
  document.getElementById('btn-panel-toggle').title = 'Minimizar panel';

  // Siempre cerrar la vista de detalle al cambiar de modo
  document.getElementById('detalle-view').classList.add('hidden');

  // Actualizar tabs del header y barra móvil
  document.querySelectorAll('.header-mode-tab, .mob-mode-btn').forEach(t =>
    t.classList.toggle('active', t.dataset.mode === mode));

  // Franja de color
  const stripColors = { incidencias: '#3D7CE6', bacheo: '#E8900A', merced: MERCED_COLOR };
  document.getElementById('panel-mode-strip').style.background = stripColors[mode];

  document.getElementById('panel-datos').classList.remove('mode--areas');

  // Limpiar badge del modo activo
  clearModeBadge({ incidencias: 'inc', bacheo: 'bac', merced: 'mer' }[mode]);

  // Reset estado compartido
  selectedVialidad    = null;
  selectedBacheoVialidad = null;
  selectedElemento    = null;
  diagFilters         = null;
  bacheoEmpresaFilter = null;
  bacheoFechaFilter   = null;
  hideElementoResumen();
  hideBacheoVialidadResumen();

  // Tab "Áreas Pot." oculto por el momento
  const areasTab = document.querySelector('.tab[data-tab="potenciales"]');
  if (areasTab) areasTab.classList.add('hidden');

  // Título dinámico de leyenda del mapa
  const legendTitleEl = document.getElementById('legend-title');
  if (legendTitleEl) {
    legendTitleEl.textContent =
      mode === 'bacheo' ? 'Tipo de bacheo' : 'Tipo de elemento';
  }

  if (mode === 'incidencias' || mode === 'merced') {
    if (mode === 'merced') {
      // Levantamiento de campo: todas las capas encendidas (incluye Carpeta Asfáltica)
      elementFilters  = new Set(Object.keys(elementoCounts).filter(k => elementoCounts[k] > 0));
      vialidadFilters = new Set(Object.keys(ELEMENTO_COLORS));
      zoomToMerced();
    } else {
      const incKeys = Object.keys(ELEMENTO_COLORS).filter(k => k !== 'CARPETA ASFALTICA');
      elementFilters = savedElementFilters
        ? new Set([...savedElementFilters].filter(k => k !== 'CARPETA ASFALTICA'))
        : new Set(incKeys);
    }
    if (puentesLayer && map.hasLayer(puentesLayer)) map.removeLayer(puentesLayer);
    if (cegrepLayer  && map.hasLayer(cegrepLayer))  map.removeLayer(cegrepLayer);
    syncBacheoGuideLayer();
    document.getElementById('datos-view').classList.remove('hidden');
    document.getElementById('bacheo-view').classList.add('hidden');
    switchTab(currentTab === 'potenciales' ? 'elemento' : currentTab);
    syncElementoUI();

  } else if (mode === 'bacheo') {
    elementFilters = new Set(['CARPETA ASFALTICA']);
    bacheoMasterActive = true;
    bacheoCatActive = new Set();
    bacheoPuentesRespActive = new Set([...getPuentesResponsables(), 'CEGREP']);
    bacheoPuentesRespReady = true;
    viasRespActive = new Set(['DGOIV']);
    if (areasVisible && areasLayer) { map.removeLayer(areasLayer); areasVisible = false; }
    const s = elementoStats['CARPETA ASFALTICA'];
    if (s) {
      selectedElemento = 'CARPETA ASFALTICA';
      diagFilters = new Set(Object.keys(s.allDiags || {}));
    }
    document.getElementById('datos-view').classList.add('hidden');
    document.getElementById('bacheo-view').classList.remove('hidden');
    buildBacheoView();
    syncBacheoGuideLayer();
    updateLayerStyles();
  }

  buildKpi();
  buildLegend(mode);
  updateUploadFooter(mode);
  updateStatsPill();

  // Animación de entrada de la vista
  const animEl = mode === 'bacheo'
    ? document.getElementById('bacheo-view')
    : document.getElementById('datos-view');
  if (animEl) {
    animEl.classList.remove('mode-in');
    void animEl.offsetWidth;
    animEl.classList.add('mode-in');
  }
}

// ── Merge de features por clave de coordenadas ───────────────────────────────
function getFeatureKey(feature) {
  const geom = feature.geometry;
  if (!geom?.coordinates?.length) return null;
  const coords = geom.type === 'MultiPoint' ? geom.coordinates[0] : geom.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  return `${coords[0].toFixed(5)}_${coords[1].toFixed(5)}`;
}

function mergeFeaturesets(existing, incoming) {
  const existingMap = new Map();
  existing.forEach((f, i) => {
    const key = getFeatureKey(f);
    if (key) existingMap.set(key, i);
  });

  const merged    = existing.slice();
  const addedKeys   = new Set();
  const updatedKeys = new Set();
  let added = 0, updated = 0, unchanged = 0;

  incoming.forEach(f => {
    const key = getFeatureKey(f);
    if (!key) { merged.push(f); added++; return; }

    if (!existingMap.has(key)) {
      merged.push(f);
      existingMap.set(key, merged.length - 1);
      addedKeys.add(key);
      added++;
    } else {
      const idx = existingMap.get(key);
      if (JSON.stringify(existing[idx].properties) !== JSON.stringify(f.properties)) {
        merged[idx] = f;
        updatedKeys.add(key);
        updated++;
      } else {
        unchanged++;
      }
    }
  });

  return { merged, added, updated, unchanged, total: merged.length, addedKeys, updatedKeys };
}

function flashUploadedMarkers(addedKeys, updatedKeys) {
  if (!addedKeys.size && !updatedKeys.size) return;
  const targets = [];
  allMarkers.forEach(m => {
    if (!m._feature) return;
    const key = getFeatureKey(m._feature);
    if (!key) return;
    if (addedKeys.has(key))   targets.push({ m, color: '#22c55e', r: 8 });
    else if (updatedKeys.has(key)) targets.push({ m, color: '#3b82f6', r: 7 });
  });
  if (!targets.length) return;
  targets.forEach(({ m, color, r }) =>
    m.setStyle({ fillColor: color, color: '#fff', weight: 2, fillOpacity: 0.95, radius: r }));
  setTimeout(() => updateLayerStyles(), 2200);
}

function saveUploadLog(entry) {
  uploadLog.unshift(entry);
  if (uploadLog.length > 100) uploadLog = uploadLog.slice(0, 100);
  try { localStorage.setItem('sig-upload-log', JSON.stringify(uploadLog)); } catch (e) {}
}

function updateUploadFooter(mode) {
  const footer = document.getElementById('panel-upload-footer');
  if (!footer) return;
  if (mode === 'merced') {
    footer.innerHTML = `
      <div class="upload-footer-title">Levantamiento de campo · Merced 2000</div>
      <div class="upload-footer-sub">Brigadas A, B y C · 27/11 – 01/12/2026 · ${fmt(mercedFeatures.length)} registros</div>
      ${(() => { const n = mercedFeatures.filter(f => f.properties?.REVISION === 'POR REVISAR').length;
        return n ? `<div class="upload-footer-sub" style="color:${REVISION_COLOR}">${fmt(n)} por revisar (contorno rojo)</div>` : ''; })()}`;
    return;
  }
  const items = [
    { mode: 'incidencias', label: 'Incidencias', hint: 'data/incidencias', icon: '#3D7CE6' },
    { mode: 'bacheo',      label: 'Bacheo',      hint: 'data/bacheo', icon: '#E8900A' },
  ];
  footer.innerHTML = `
    <div class="upload-footer-title">Subida de información</div>
    <div class="upload-footer-sub">Cada vista carga su propio archivo</div>
    <div class="upload-mode-list">
      ${items.map(item => `
        <button class="btn-upload-data${item.mode === mode ? ' is-active' : ''}" data-upload-mode="${item.mode}" style="--upload-accent:${item.icon}">
          <span class="btn-upload-dot"></span>
          <span class="btn-upload-copy">
            <span class="btn-upload-label">${item.label}</span>
            <span class="btn-upload-hint">${item.hint}</span>
          </span>
        </button>`).join('')}
    </div>
    <button class="btn-upload-history" id="btn-upload-history">Ver historial de subidas</button>`;
  footer.querySelectorAll('[data-upload-mode]').forEach(btn =>
    btn.addEventListener('click', () => {
      const input = document.getElementById('file-upload-input');
      input.dataset.uploadMode = btn.dataset.uploadMode;
      input.value = '';
      input.click();
    }));
  document.getElementById('btn-upload-history').addEventListener('click', showUploadHistory);
}

function getUploadElemento(feature) {
  return String(feature?.properties?.ELEMENTO || '').trim().toUpperCase();
}

function getStorageMeta(mode) {
  return DATASET_STORAGE[mode] || { folder: 'data', fileName: 'dataset.geojson' };
}

function isBacheoUploadFeature(feature) {
  return getUploadElemento(feature) === 'CARPETA ASFALTICA';
}

function getCurrentFeaturesForMode(mode) {
  if (mode === 'areas') return areasFeatures;
  if (mode === 'bacheo') return baseFeatures.filter(isBacheoUploadFeature);
  return baseFeatures.filter(f => !isBacheoUploadFeature(f));
}

function downloadCurrentDatasetForMode(mode) {
  const meta = getStorageMeta(mode);
  const collection = {
    type: 'FeatureCollection',
    features: getCurrentFeaturesForMode(mode),
  };
  triggerDownload(
    new Blob([JSON.stringify(collection, null, 2)], { type: 'application/geo+json;charset=utf-8' }),
    meta.fileName
  );
}

function validateUploadFeaturesByMode(incoming, mode) {
  if (!incoming.length) {
    throw new Error('El archivo no contiene registros válidos.');
  }

  if (mode === 'bacheo') {
    if (incoming.some(f => !isBacheoUploadFeature(f))) {
      throw new Error('El archivo de Bacheo solo debe contener registros con ELEMENTO "CARPETA ASFALTICA".');
    }
    return;
  }

  if (mode === 'incidencias') {
    if (incoming.some(f => isBacheoUploadFeature(f))) {
      throw new Error('El archivo de Incidencias no debe incluir registros de bacheo. Usa la subida de Bacheo.');
    }
    if (incoming.every(f => !getUploadElemento(f))) {
      throw new Error('El archivo de Incidencias no parece contener diagnósticos con campo ELEMENTO.');
    }
    return;
  }

  if (mode === 'areas') {
    if (incoming.some(f => getUploadElemento(f))) {
      throw new Error('El archivo de Áreas Potenciales no debe incluir registros con campo ELEMENTO.');
    }
  }
}

function mergeDiagnosticosByMode(incoming, mode) {
  const existingBacheo = baseFeatures.filter(isBacheoUploadFeature);
  const existingIncidencias = baseFeatures.filter(f => !isBacheoUploadFeature(f));

  if (mode === 'bacheo') {
    const result = mergeFeaturesets(existingBacheo, incoming);
    return { ...result, mergedAll: [...existingIncidencias, ...result.merged] };
  }

  const result = mergeFeaturesets(existingIncidencias, incoming);
  return { ...result, mergedAll: [...result.merged, ...existingBacheo] };
}

function openLightbox(src) {
  const overlay = document.createElement('div');
  overlay.className = 'lightbox-overlay';
  overlay.innerHTML = `
    <button class="lightbox-close" title="Cerrar (Esc)">✕</button>
    <img class="lightbox-img" src="${src}" alt="Fotografía" />`;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('lightbox-open'));
  const close = () => {
    overlay.classList.remove('lightbox-open');
    overlay.addEventListener('transitionend', () => overlay.remove(), { once: true });
  };
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  overlay.querySelector('.lightbox-close').addEventListener('click', close);
  const escHandler = e => {
    if (e.key === 'Escape') { close(); document.removeEventListener('keydown', escHandler); }
  };
  document.addEventListener('keydown', escHandler);
}

function handleFileUpload() {
  const mode = this.dataset.uploadMode;
  const file = this.files[0];
  if (!file) return;
  showUploadNameModal(file, mode);
}

function showUploadNameModal(file, mode) {
  const modeLabels = { incidencias: 'Incidencias', bacheo: 'Bacheo', areas: 'Áreas Potenciales' };
  const storageMeta = getStorageMeta(mode);
  const overlay = document.createElement('div');
  overlay.className = 'upload-modal-overlay';
  overlay.innerHTML = `
    <div class="upload-modal-card">
      <div class="upload-modal-head">
        <span>Registrar subida de datos</span>
        <button class="upload-modal-x" id="umod-x">✕</button>
      </div>
      <div class="upload-modal-body">
        <div class="upload-modal-meta">
          <div class="upload-modal-meta-row">
            <span class="upload-modal-meta-lbl">Modo</span>
            <span class="upload-modal-meta-val">${modeLabels[mode] || mode}</span>
          </div>
          <div class="upload-modal-meta-row">
            <span class="upload-modal-meta-lbl">Archivo</span>
            <span class="upload-modal-meta-val upload-modal-filename">${file.name}</span>
          </div>
          <div class="upload-modal-meta-row">
            <span class="upload-modal-meta-lbl">Carpeta</span>
            <span class="upload-modal-meta-val upload-modal-filename">${storageMeta.folder}/${storageMeta.fileName}</span>
          </div>
        </div>
        <label class="upload-modal-label">Nombre del responsable *</label>
        <input class="upload-modal-input" id="umod-person" type="text"
               placeholder="Escribe tu nombre completo…" autocomplete="name" />
        <p class="upload-modal-hint">Este nombre quedará registrado en el historial de subidas.</p>
      </div>
      <div class="upload-modal-foot">
        <button class="btn-modal-cancel" id="umod-cancel">Cancelar</button>
        <button class="btn-modal-confirm" id="umod-confirm">Procesar archivo</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const input = overlay.querySelector('#umod-person');
  input.focus();

  const close = () => overlay.remove();
  overlay.querySelector('#umod-x').addEventListener('click', close);
  overlay.querySelector('#umod-cancel').addEventListener('click', close);

  const proceed = () => {
    const person = input.value.trim();
    if (!person) { input.style.borderColor = '#dc2626'; input.focus(); return; }
    close();
    processUploadFile(file, mode, person);
  };
  overlay.querySelector('#umod-confirm').addEventListener('click', proceed);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') proceed(); });
}

async function processUploadFile(file, mode, person) {
  showLoading(true);
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    const incoming = (data.features || []).filter(f => f && f.geometry);
    validateUploadFeaturesByMode(incoming, mode);
    let result;
    let totalLabel;

    if (mode === 'areas') {
      result = mergeFeaturesets(areasFeatures, incoming);
      totalLabel = 'Total en Áreas Potenciales';
      if (areasLayer) { map.removeLayer(areasLayer); areasLayer = null; }
      areasMarkers = [];
      areasVisible = false;
      areasFeatures = result.merged;
      createAreasLayer();
      buildAreasList('');
      buildAreasKpi();
      const areEl = document.getElementById('hmt-count-are');
      if (areEl) areEl.textContent = fmt(areasFeatures.length) + ' zonas';
      const mobAre2 = document.getElementById('mob-count-are');
      if (mobAre2) mobAre2.textContent = fmt(areasFeatures.length) + ' zonas';
      if (currentMode === 'areas') { areasLayer.addTo(map); areasVisible = true; }
    } else {
      result = mergeDiagnosticosByMode(incoming, mode);
      totalLabel = mode === 'bacheo' ? 'Total en Bacheo' : 'Total en Incidencias';
      if (geoJsonLayer) { map.removeLayer(geoJsonLayer); geoJsonLayer = null; }
      allMarkers = [];
      baseFeatures  = result.mergedAll;
      allFeatures   = baseFeatures;
      activeDataset = 'base';
      resetStats();

      const selAlc = document.getElementById('filter-alcaldia');
      const selSec = document.getElementById('filter-sector');
      selAlc.options.length = 1;
      selSec.options.length = 1;
      activeAlcaldia = '';
      activeSector = '';

      precompute();
      buildKpi();
      createGeoJsonLayer();
      populateFilterDropdowns();
      buildElementoList();
      buildLegend();
      buildVialidadList('');
      flashUploadedMarkers(result.addedKeys, result.updatedKeys);

      if (currentMode === 'bacheo') {
        const s = elementoStats['CARPETA ASFALTICA'];
        if (s) {
          selectedElemento = 'CARPETA ASFALTICA';
          diagFilters = new Set(Object.keys(s.allDiags || {}));
        }
        bacheoEmpresaFilter = null;
        bacheoFechaFilter   = null;
        buildBacheoView();
      }
      updateStatsPill();
    }

    const entry = {
      ts:        new Date().toISOString(),
      person,
      mode,
      fileName:  file.name,
      added:     result.added,
      updated:   result.updated,
      unchanged: result.unchanged,
      total:     result.total,
      totalLabel,
      folderPath: getStorageMeta(mode).folder,
      targetFileName: getStorageMeta(mode).fileName,
    };
    saveUploadLog(entry);
    showUploadResult(entry);

  } catch (err) {
    alert('Error al leer el archivo: ' + err.message);
  } finally {
    showLoading(false);
  }
}

function showUploadResult(entry) {
  const modeLabels = { incidencias: 'Incidencias', bacheo: 'Bacheo', areas: 'Áreas Potenciales' };
  const dt = new Date(entry.ts).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
  const overlay = document.createElement('div');
  overlay.className = 'upload-modal-overlay';
  overlay.innerHTML = `
    <div class="upload-modal-card">
      <div class="upload-modal-head upload-modal-head--success">
        <span>✓ Actualización completada</span>
        <button class="upload-modal-x" id="ures-x">✕</button>
      </div>
      <div class="upload-modal-body">
        <div class="upload-result-meta">
          <span>${modeLabels[entry.mode]} · ${dt}</span>
          <span>${entry.person}</span>
        </div>
        <div class="upload-result-path">Guardar archivo base en <strong>${entry.folderPath}/${entry.targetFileName}</strong></div>
        <div class="upload-result-stats">
          <div class="upload-result-stat">
            <span class="upload-result-num upload-result-num--add">${entry.added}</span>
            <span class="upload-result-lbl">registros nuevos</span>
          </div>
          <div class="upload-result-stat">
            <span class="upload-result-num upload-result-num--upd">${entry.updated}</span>
            <span class="upload-result-lbl">actualizados</span>
          </div>
          <div class="upload-result-stat">
            <span class="upload-result-num upload-result-num--unc">${fmt(entry.unchanged)}</span>
            <span class="upload-result-lbl">sin cambios</span>
          </div>
        </div>
        <div class="upload-result-total">${entry.totalLabel || 'Total en base de datos'}: <strong>${fmt(entry.total)}</strong> registros</div>
      </div>
      <div class="upload-modal-foot">
        <button class="btn-modal-cancel" id="ures-download">Descargar JSON actualizado</button>
        <button class="btn-modal-confirm" id="ures-ok">Aceptar</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.querySelector('#ures-x').addEventListener('click', close);
  overlay.querySelector('#ures-download').addEventListener('click', () => downloadCurrentDatasetForMode(entry.mode));
  overlay.querySelector('#ures-ok').addEventListener('click', close);
}

function showUploadHistory() {
  const modeLabels = { incidencias: 'INC', bacheo: 'BCH', areas: 'ARE' };
  const tabLabels = { incidencias: 'Incidencias', bacheo: 'Bacheo' };
  const overlay = document.createElement('div');
  overlay.className = 'upload-modal-overlay';

  overlay.innerHTML = `
    <div class="upload-modal-card upload-modal-card--wide">
      <div class="upload-modal-head">
        <span>Historial de subidas</span>
        <button class="upload-modal-x" id="uhist-x">✕</button>
      </div>
      <div class="upload-modal-body">
        <div class="upload-hist-tabs">
          ${Object.entries(tabLabels).map(([mode, label]) => `
            <button class="upload-hist-tab${mode === (currentMode || 'incidencias') ? ' active' : ''}" data-hmode="${mode}">
              ${label}
              <span>${uploadLog.filter(e => e.mode === mode).length}</span>
            </button>`).join('')}
        </div>
        <div class="upload-hist-body" id="upload-hist-body"></div>
      </div>
      <div class="upload-modal-foot">
        <button class="btn-modal-confirm" id="uhist-ok">Cerrar</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const body = overlay.querySelector('#upload-hist-body');
  const renderHistoryRows = mode => {
    const rows = uploadLog.filter(e => e.mode === mode);
    body.innerHTML = rows.length
      ? rows.map(e => {
          const dt = new Date(e.ts).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
          return `<div class="upload-hist-row">
            <div class="upload-hist-row-head">
              <span class="upload-hist-badge upload-hist-badge--${e.mode}">${modeLabels[e.mode] || e.mode}</span>
              <span class="upload-hist-person">${e.person}</span>
              <span class="upload-hist-date">${dt}</span>
            </div>
            <div class="upload-hist-row-sub">
              <span class="upload-hist-file">${e.fileName}</span>
              <span class="upload-hist-nums">+${e.added} nuevos · ${e.updated} actualizados</span>
            </div>
            <div class="upload-hist-path">${e.folderPath || getStorageMeta(e.mode).folder}/${e.targetFileName || getStorageMeta(e.mode).fileName}</div>
          </div>`;
        }).join('')
      : '<p style="color:var(--text3);font-size:12px;padding:4px 0">Sin registros aún.</p>';
  };

  const initialMode = currentMode === 'bacheo' ? 'bacheo' : 'incidencias';
  renderHistoryRows(initialMode);
  overlay.querySelectorAll('.upload-hist-tab').forEach(tab =>
    tab.addEventListener('click', () => {
      overlay.querySelectorAll('.upload-hist-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      renderHistoryRows(tab.dataset.hmode);
    }));

  const close = () => overlay.remove();
  overlay.querySelector('#uhist-x').addEventListener('click', close);
  overlay.querySelector('#uhist-ok').addEventListener('click', close);
}

function buildBacheoView() {
  const s = elementoStats['CARPETA ASFALTICA'];
  const container = document.getElementById('bacheo-view');
  if (!s) {
    container.innerHTML = '<p style="padding:16px;color:var(--text3)">Sin datos de bacheo</p>';
    return;
  }
  const selectedBacheoStats = selectedBacheoVialidad ? getBacheoVialidadStats(selectedBacheoVialidad) : null;
  const selectedStillVisible = bacheoMasterActive && selectedBacheoStats && (
    (bacheoCatActive.has('vias') && selectedBacheoStats.viasCount > 0) ||
    (bacheoCatActive.has('puentes') && selectedBacheoStats.puentesCount > 0)
  );
  if (selectedBacheoVialidad && !selectedStillVisible) selectedBacheoVialidad = null;

  container.innerHTML = `
    <div id="bacheo-filter-cards"></div>`;

  buildBacheoFilterCards();
}

function toggleBacheoDiag(diag) {
  const s = elementoStats['CARPETA ASFALTICA'];
  if (!diagFilters) diagFilters = new Set(Object.keys(s?.allDiags || {}));
  if (diagFilters.has(diag)) diagFilters.delete(diag); else diagFilters.add(diag);
  updateLayerStyles();
  updateStatsPill();
  buildBacheoView();
}

function setAllBacheoDiags(on) {
  const s = elementoStats['CARPETA ASFALTICA'];
  diagFilters = on ? new Set(Object.keys(s?.allDiags || {})) : new Set();
  updateLayerStyles();
  updateStatsPill();
  buildBacheoView();
}

function toggleBacheoEmpresa(empresa) {
  if (!bacheoEmpresaFilter) {
    bacheoEmpresaFilter = new Set([empresa]);
  } else if (bacheoEmpresaFilter.has(empresa)) {
    bacheoEmpresaFilter.delete(empresa);
    if (bacheoEmpresaFilter.size === 0) bacheoEmpresaFilter = null;
  } else {
    bacheoEmpresaFilter.add(empresa);
  }
  updateLayerStyles();
  updateStatsPill();
  buildBacheoView();
}

function toggleBacheoFecha(fecha) {
  if (!bacheoFechaFilter) {
    bacheoFechaFilter = new Set([fecha]);
  } else if (bacheoFechaFilter.has(fecha)) {
    bacheoFechaFilter.delete(fecha);
    if (bacheoFechaFilter.size === 0) bacheoFechaFilter = null;
  } else {
    bacheoFechaFilter.add(fecha);
  }
  updateLayerStyles();
  updateStatsPill();
  buildBacheoView();
}

// ── Paneles overlay (herramientas / mas) ─────────────────────────────────────
function showOverlay(id) {
  const panel = document.getElementById('panel-' + id);
  if (!panel) return;

  if (openOverlay === id) {
    panel.classList.add('hidden');
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    openOverlay = null;
    return;
  }

  if (openOverlay) {
    document.getElementById('panel-' + openOverlay)?.classList.add('hidden');
  }

  panel.classList.remove('hidden');
  openOverlay = id;
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.panel === id);
  });
}

function closeAllOverlays() {
  ['herramientas', 'mas'].forEach(id => {
    document.getElementById('panel-' + id)?.classList.add('hidden');
  });
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  openOverlay = null;
}

// ── Mapa base ────────────────────────────────────────────────────────────────
function applyBasemap(name) {
  if (!BASEMAP_TILES[name]) return;
  if (basemapLayer) { map.removeLayer(basemapLayer); basemapLayer = null; }
  if (basemapRefLayer) { map.removeLayer(basemapRefLayer); basemapRefLayer = null; }
  const cfg = BASEMAP_TILES[name];
  const opts = { maxZoom: cfg.maxZoom, maxNativeZoom: cfg.maxNativeZoom || cfg.maxZoom };
  basemapLayer = L.tileLayer(cfg.url, { ...opts, attribution: cfg.attr });
  basemapLayer.addTo(map);
  basemapLayer.bringToBack();
  // Capa de etiquetas (nombres de calles/colonias) encima del fondo
  if (cfg.ref) basemapRefLayer = L.tileLayer(cfg.ref, opts).addTo(map);
  if (geoJsonLayer) geoJsonLayer.bringToFront();
  currentBasemap = name;
  document.querySelectorAll('.basemap-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.bm === name);
  });
}

// ── Herramientas ─────────────────────────────────────────────────────────────
function setTool(name) {
  cancelDrawing();
  activeTool = name;
  document.querySelectorAll('.tool-card').forEach(c => c.classList.toggle('active', c.dataset.tool === name));
  map.getContainer().style.cursor = name !== 'select' ? 'crosshair' : '';
  const isMulti = ['medirdistancia', 'medirarea', 'linea', 'poligono'].includes(name);
  updateMeasureBar(name, isMulti);
}

function updateMeasureBar(tool, show) {
  const bar = document.getElementById('measure-info');
  if (!show) { bar.classList.add('hidden'); return; }
  bar.classList.remove('hidden');
  const hints = {
    medirdistancia: 'Haz clic para trazar puntos. Doble clic para finalizar.',
    medirarea:      'Haz clic para trazar polígono. Doble clic para cerrar.',
    linea:          'Haz clic para trazar línea. Doble clic para finalizar.',
    poligono:       'Haz clic para trazar polígono. Doble clic para cerrar.',
  };
  document.getElementById('measure-value').textContent = hints[tool] || '';
}

function cancelDrawing() {
  if (drawing) { if (drawing.shape) workGroup.removeLayer(drawing.shape); drawing = null; }
  workGroup.clearLayers();
}

function finishDrawing() {
  if (!drawing) return;
  const { type, latlngs, shape } = drawing;

  if (['medirdistancia', 'linea'].includes(type) && latlngs.length >= 2) {
    if (type === 'medirdistancia') {
      let dist = 0;
      for (let i = 1; i < latlngs.length; i++) dist += latlngs[i - 1].distanceTo(latlngs[i]);
      const txt = dist >= 1000 ? `${(dist / 1000).toFixed(3)} km` : `${Math.round(dist)} m`;
      shape.bindTooltip(txt, { permanent: true, className: 'measure-tip' });
      document.getElementById('measure-value').textContent = '↔ ' + txt;
    }
    workGroup.removeLayer(shape); drawGroup.addLayer(shape);
  } else if (['medirarea', 'poligono'].includes(type) && latlngs.length >= 3) {
    if (type === 'medirarea') {
      const area = sphericalArea(latlngs);
      const txt  = area >= 10000 ? `${(area / 10000).toFixed(2)} ha` : `${Math.round(area)} m²`;
      shape.bindTooltip(txt, { permanent: true, className: 'measure-tip' });
      document.getElementById('measure-value').textContent = '▣ ' + txt;
    }
    workGroup.removeLayer(shape); drawGroup.addLayer(shape);
  }

  drawing = null;
  if (activeTool === 'medirdistancia' || activeTool === 'medirarea') setTool('select');
}

// ── Eventos del mapa ─────────────────────────────────────────────────────────
function onMapClick(e) {
  if (dblClickGuard) { dblClickGuard = false; return; }
  if (activeTool === 'select') {
    selectNearestVisibleFeature(e);
    return;
  }
  const latlng = e.latlng;

  if (activeTool === 'punto') {
    L.circleMarker(latlng, { radius: 8, fillColor: '#dc143c', color: '#fff', weight: 2, fillOpacity: 1 })
      .bindTooltip('Marcador', { className: 'measure-tip' }).addTo(drawGroup);
    return;
  }

  const multiTools = ['medirdistancia', 'medirarea', 'linea', 'poligono'];
  if (!multiTools.includes(activeTool)) return;

  if (!drawing) {
    const isPoly = activeTool === 'medirarea' || activeTool === 'poligono';
    const opts   = isPoly
      ? { color: '#dc143c', weight: 2, fillColor: '#dc143c', fillOpacity: 0.10, dashArray: '6 4' }
      : { color: '#dc143c', weight: 2, dashArray: '6 4' };
    const shape  = isPoly
      ? L.polygon([latlng], opts).addTo(workGroup)
      : L.polyline([latlng], opts).addTo(workGroup);
    drawing = { type: activeTool, latlngs: [latlng], shape };
  } else {
    drawing.latlngs.push(latlng);
    drawing.shape.setLatLngs(drawing.latlngs);
    if (activeTool === 'medirdistancia' && drawing.latlngs.length >= 2) {
      let dist = 0;
      const ll = drawing.latlngs;
      for (let i = 1; i < ll.length; i++) dist += ll[i - 1].distanceTo(ll[i]);
      const txt = dist >= 1000 ? `${(dist / 1000).toFixed(3)} km` : `${Math.round(dist)} m`;
      document.getElementById('measure-value').textContent = '↔ ' + txt;
    }
  }
}

function selectNearestVisibleFeature(e) {
  if (!e || !e.latlng || !allMarkers.length) return false;

  const clickPoint = e.layerPoint || map.latLngToLayerPoint(e.latlng);
  const maxDistance = window.innerWidth <= 768 ? 24 : 18;
  let nearest = null;
  let nearestDistance = Infinity;

  allMarkers.forEach(marker => {
    if (!marker || !marker._feature || !map.hasLayer(marker)) return;
    if (marker.options.interactive === false) return;
    if ((marker.options.radius || 0) <= 0) return;

    const p = marker._feature.properties || {};
    if (!passesGlobalFilter(p)) return;
    if (currentTab === 'elemento' && p.ELEMENTO && !elementFilters.has(p.ELEMENTO)) return;
    if (currentTab === 'vialidad') {
      if (!selectedVialidad || p.VIALIDAD !== selectedVialidad) return;
      if (p.ELEMENTO && !vialidadFilters.has(p.ELEMENTO)) return;
    }

    const markerPoint = map.latLngToLayerPoint(marker.getLatLng());
    const distance = clickPoint.distanceTo(markerPoint);
    if (distance < nearestDistance) {
      nearest = marker;
      nearestDistance = distance;
    }
  });

  if (!nearest || nearestDistance > maxDistance) return false;
  showDetalle(nearest._feature);
  return true;
}

function onMapDblClick(e) {
  const multiTools = ['medirdistancia', 'medirarea', 'linea', 'poligono'];
  if (!multiTools.includes(activeTool)) {
    map.setZoom(map.getZoom() + 1, { animate: true });
    return;
  }
  dblClickGuard = true;
  L.DomEvent.stopPropagation(e);
  finishDrawing();
}

// ── Área esférica ────────────────────────────────────────────────────────────
function sphericalArea(latlngs) {
  const R = 6371000; const n = latlngs.length; let area = 0;
  for (let i = 0; i < n; i++) {
    const j  = (i + 1) % n;
    const xi = (latlngs[i].lng * Math.PI) / 180; const xj = (latlngs[j].lng * Math.PI) / 180;
    const yi = (latlngs[i].lat * Math.PI) / 180; const yj = (latlngs[j].lat * Math.PI) / 180;
    area += (xj - xi) * (2 + Math.sin(yi) + Math.sin(yj));
  }
  return Math.abs((area * R * R) / 2);
}

// ── Zoom a bounds precomputados ──────────────────────────────────────────────
function zoomToBounds(bounds) {
  if (!bounds || bounds.s === Infinity) return;
  try {
    map.fitBounds([[bounds.s, bounds.w], [bounds.n, bounds.e]],
      { padding: [40, 40], maxZoom: 16, animate: true });
  } catch (_) {}
}

// ── Búsqueda en header ───────────────────────────────────────────────────────
function onSearchInput(q) {
  const dd = document.getElementById('search-dropdown');
  if (!q || q.length < 2) { dd.classList.add('hidden'); return; }

  const upper = q.toUpperCase();
  const matches = [];

  Object.entries(vialidadCounts).forEach(([name, count]) => {
    if (name.toUpperCase().includes(upper)) matches.push({ type: 'vialidad', label: name, key: name, count });
  });
  Object.entries(ELEMENTO_LABELS).forEach(([key, label]) => {
    if (key.includes(upper) || label.toUpperCase().includes(upper))
      matches.push({ type: 'elemento', label, key, count: elementoCounts[key] || 0 });
  });

  matches.sort((a, b) => b.count - a.count);
  const top = matches.slice(0, 8);
  if (!top.length) { dd.classList.add('hidden'); return; }

  dd.innerHTML = top.map(m => `
    <div class="search-item" data-type="${m.type}" data-value="${m.key}">
      <span>${m.label}</span>
      <span class="search-item-type">${m.type === 'elemento' ? 'Elemento' : 'Vialidad'} · ${fmt(m.count)}</span>
    </div>`).join('');

  dd.querySelectorAll('.search-item').forEach(item => {
    item.addEventListener('click', () => {
      document.getElementById('search-input').value = '';
      dd.classList.add('hidden');
      if (item.dataset.type === 'elemento') {
        selectElemento(item.dataset.value);
        switchTab('elemento');
      } else {
        selectVialidad(item.dataset.value);
        switchTab('vialidad');
      }
    });
  });

  dd.classList.remove('hidden');
}

// ── Tabs ─────────────────────────────────────────────────────────────────────
// Cambiar de pestaña cambia qué set de filtros gobierna el mapa (ver updateLayerStyles)
function switchTab(id) {
  if (id === 'potenciales') {
    currentTab = 'elemento';
    id = 'elemento';
  }
  const prev = currentTab;
  currentTab = id;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === id));
  document.querySelectorAll('.tab-body').forEach(b => b.classList.toggle('hidden', b.id !== 'tab-' + id));

  if (areasVisible && areasLayer) { map.removeLayer(areasLayer); areasVisible = false; }
  updateLayerStyles();
  updateStatsPill();
}

// ── UI wiring ────────────────────────────────────────────────────────────────
function wireUI() {
  // Botón "Datos" — mobile: toggle panel / desktop: volver si detalle está activo
  document.getElementById('btn-nav-datos').addEventListener('click', () => {
    const detalleView = document.getElementById('detalle-view');
    if (!detalleView.classList.contains('hidden')) {
      showDatosView();
      return;
    }
    if (window.innerWidth <= 768) {
      document.getElementById('panel-datos').classList.toggle('mobile-open');
    }
  });

  // Cerrar panel datos en móvil
  document.getElementById('btn-close-datos').addEventListener('click', closeMobilePanel);

  // Backdrop: tap fuera del panel en móvil lo cierra
  const mobileBackdrop = document.createElement('div');
  mobileBackdrop.id = 'mobile-backdrop';
  document.getElementById('main').appendChild(mobileBackdrop);
  mobileBackdrop.addEventListener('click', closeMobilePanel);

  // Abrir/cerrar panel en móvil actualiza el backdrop
  const panelEl = document.getElementById('panel-datos');
  new MutationObserver(() => {
    mobileBackdrop.classList.toggle('active', panelEl.classList.contains('mobile-open'));
  }).observe(panelEl, { attributes: true, attributeFilter: ['class'] });

  // Minimizar / expandir panel datos (desktop)
  document.getElementById('btn-panel-toggle').addEventListener('click', () => {
    const main = document.getElementById('main');
    main.classList.toggle('panel-collapsed');
    const collapsed = main.classList.contains('panel-collapsed');
    document.getElementById('btn-panel-toggle').title = collapsed ? 'Expandir panel' : 'Minimizar panel';
    setTimeout(() => map.invalidateSize(), 280);
  });

  // Volver desde detalle
  document.getElementById('btn-volver').addEventListener('click', showDatosView);

  // Nav buttons de overlay
  document.querySelectorAll('.nav-btn:not(#btn-nav-datos)').forEach(btn => {
    btn.addEventListener('click', () => showOverlay(btn.dataset.panel));
  });

  // Cerrar overlays
  document.querySelectorAll('.btn-close[data-close]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('panel-' + btn.dataset.close)?.classList.add('hidden');
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      openOverlay = null;
    });
  });

  // Mode tabs (header + barra móvil inferior)
  document.querySelectorAll('.header-mode-tab').forEach(tab => {
    tab.addEventListener('click', () => setMode(tab.dataset.mode));
  });
  document.querySelectorAll('.mob-mode-btn').forEach(tab => {
    tab.addEventListener('click', () => {
      setMode(tab.dataset.mode);
      // Abrir el panel al cambiar modo desde la barra inferior
      document.getElementById('panel-datos').classList.add('mobile-open');
    });
  });

  // Tabs (sidebar)
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  });

  // Encender todo / Apagar todo (pestaña Por Elemento)
  document.getElementById('btn-el-all-on').addEventListener('click', () => setAllElementFilters(true));
  document.getElementById('btn-el-all-off').addEventListener('click', () => setAllElementFilters(false));

  // Búsqueda de vialidad dentro del panel
  document.getElementById('vialidad-search').addEventListener('input', e => {
    buildVialidadList(e.target.value);
  });

  // Filtros globales Alcaldía / Sector
  document.getElementById('filter-alcaldia').addEventListener('change', e => {
    activeAlcaldia = e.target.value;
    selectedVialidad = null;
    selectedBacheoVialidad = null;
    updateLayerStyles();
    buildKpi();
    updateStatsPill();
    if (currentMode === 'bacheo') {
      buildBacheoView();
    } else {
      buildElementoList();
      buildVialidadList(document.getElementById('vialidad-search').value);
    }
    zoomToAlcaldia(activeAlcaldia);
  });
  document.getElementById('filter-sector').addEventListener('change', e => {
    activeSector = e.target.value;
    selectedVialidad = null;
    selectedBacheoVialidad = null;
    updateLayerStyles();
    buildKpi();
    updateStatsPill();
    if (currentMode === 'bacheo') {
      buildBacheoView();
    } else {
      buildElementoList();
      buildVialidadList(document.getElementById('vialidad-search').value);
    }
  });

  // Exportar todo
  document.getElementById('btn-export-all-csv').addEventListener('click', downloadCSVAll);
  document.getElementById('btn-export-all-kmz').addEventListener('click', downloadKMZAll);

  // Límite CDMX
  document.getElementById('btn-limite').addEventListener('click', toggleLimite);

  // Búsqueda en header
  const si = document.getElementById('search-input');
  si.addEventListener('input', e => onSearchInput(e.target.value.trim()));
  si.addEventListener('blur', () => {
    setTimeout(() => document.getElementById('search-dropdown').classList.add('hidden'), 150);
  });
  si.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      document.getElementById('search-dropdown').classList.add('hidden');
      si.value = '';
    }
  });

  // Herramientas
  document.querySelectorAll('.tool-card').forEach(card => {
    card.addEventListener('click', () => setTool(card.dataset.tool));
  });
  document.getElementById('btn-measure-finish').addEventListener('click', finishDrawing);
  document.getElementById('btn-measure-cancel').addEventListener('click', () => {
    cancelDrawing(); setTool('select');
    document.getElementById('measure-info').classList.add('hidden');
  });
  document.getElementById('btn-clear-drawings').addEventListener('click', () => {
    drawGroup.clearLayers(); workGroup.clearLayers(); drawing = null;
    document.getElementById('measure-info').classList.add('hidden');
  });

  // Limpiar filtros
  document.getElementById('btn-clear-filter').addEventListener('click', clearAllFilters);

  // Upload de archivo por modo
  document.getElementById('file-upload-input').addEventListener('change', handleFileUpload);
  updateUploadFooter('incidencias');

  // Basemaps
  document.querySelectorAll('.basemap-btn').forEach(btn => {
    btn.addEventListener('click', () => applyBasemap(btn.dataset.bm));
  });

  // ── Swipe horizontal en barra inferior para cambiar de modo ────
  const modeBarEl = document.getElementById('mobile-mode-bar');
  if (modeBarEl) {
    let _swX = null;
    modeBarEl.addEventListener('touchstart', e => { _swX = e.touches[0].clientX; }, { passive: true });
    modeBarEl.addEventListener('touchend', e => {
      if (_swX === null) return;
      const dx = e.changedTouches[0].clientX - _swX;
      _swX = null;
      if (Math.abs(dx) < 50) return;
      const modes = ['incidencias', 'bacheo'];
      const idx = modes.indexOf(currentMode);
      if (dx < 0 && idx < modes.length - 1) { setMode(modes[idx + 1]); document.getElementById('panel-datos').classList.add('mobile-open'); }
      if (dx > 0 && idx > 0) { setMode(modes[idx - 1]); document.getElementById('panel-datos').classList.add('mobile-open'); }
    }, { passive: true });
  }

  // ── Inicializar funcionalidades avanzadas ────────────────────
  initDarkMode();
  initGPS();
  initPullToRefresh();

  // Clic fuera → cerrar dropdown
  document.addEventListener('click', e => {
    if (!e.target.closest('.header-search-wrap'))
      document.getElementById('search-dropdown').classList.add('hidden');
    if (!e.target.closest('#panel-herramientas') && !e.target.closest('.nav-btn[data-panel="herramientas"]') &&
        openOverlay === 'herramientas')
      closeAllOverlays();
    if (!e.target.closest('#panel-mas') && !e.target.closest('.nav-btn[data-panel="mas"]') &&
        openOverlay === 'mas')
      closeAllOverlays();
  });
}

// ── Leyenda del mapa ─────────────────────────────────────────────────────────
function buildLegend(mode) {
  const legend = document.getElementById('map-legend');
  const container = document.getElementById('map-legend-items');
  if (!legend || !container) return;
  const m = mode !== undefined ? mode : currentMode;
  if (!m) {
    legend.classList.add('hidden');
    container.innerHTML = '';
    return;
  }
  legend.classList.remove('hidden');

  if (m === 'bacheo') {
    const showGuide = bacheoMasterActive && bacheoCatActive.has('vias');
    container.innerHTML = `
      <div class="map-legend-item">
        <span class="map-legend-dot" style="background:${ELEMENTO_COLORS['CARPETA ASFALTICA']}"></span>
        <span>${ELEMENTO_LABELS['CARPETA ASFALTICA']}</span>
      </div>
      ${showGuide ? `
      <div class="map-legend-item">
        <span class="map-legend-dot" style="background:#EAB308"></span>
        <span>Guía DMIV</span>
      </div>
      <div class="map-legend-item">
        <span class="map-legend-dot" style="background:#F97316"></span>
        <span>Guía DPAV</span>
      </div>` : ''}`;
  } else if (m === 'areas') {
    container.innerHTML = `
      <div class="map-legend-item">
        <span class="map-legend-dot" style="background:${AREAS_COLOR}"></span>
        <span>Área Potencial</span>
      </div>`;
  } else {
    container.innerHTML = Object.entries(ELEMENTO_LABELS)
      .filter(([k]) => (elementoCounts[k] || 0) > 0 && (m === 'merced' || k !== 'CARPETA ASFALTICA'))
      .map(([key, label]) => `
        <div class="map-legend-item">
          <span class="map-legend-dot" style="background:${ELEMENTO_COLORS[key] || '#94a3b8'}"></span>
          <span>${label}</span>
        </div>`)
      .join('');
    if (m === 'merced' && mercedFeatures.some(f => f.properties?.REVISION === 'POR REVISAR')) {
      container.innerHTML += `
        <div class="map-legend-item">
          <span class="map-legend-dot" style="background:#fff;box-shadow:inset 0 0 0 2px ${REVISION_COLOR}"></span>
          <span>Por revisar</span>
        </div>`;
    }
  }
}

// ── Zoom automático a alcaldía ───────────────────────────────────────────────
function zoomToAlcaldia(nombre) {
  if (!nombre) {
    map.flyTo(CDMX_CENTER, CDMX_ZOOM, { animate: true });
    return;
  }
  const norm = s => s.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const upper = norm(nombre);
  const feat = alcaldiaFeatures.find(f => {
    const p = f.properties || {};
    return norm(p.ENTIDAD || '') === upper || norm(p.NAME || '') === upper;
  });
  if (!feat) return;
  try {
    map.fitBounds(L.geoJSON(feat).getBounds(), { padding: [30, 30], maxZoom: 14, animate: true });
  } catch (_) {}
}

// ── Exportar todo (respeta filtros globales activos) ─────────────────────────
function downloadCSVAll() {
  const features = allFeatures.filter(f => passesGlobalFilter(f.properties || {}));
  const headers  = ['ENTIDAD','CUADRANTE','COLONIA','VIALIDAD','OTRA VIALI','ELEMENTO','DIAGNOSTICO','TIPO','ID','ID_UNICO','NOMENCLATU','FECHA','M2','LARGO M','ANCHO M','ALTO M','DIAMETRO M','PIEZAS','ACCESORIO','EMPRESA OB','EMPRESA SUP','LATITUD','LONGITUD'];
  const rows = features.map(f => {
    const p    = f.properties || {};
    const geom = f.geometry;
    let lat = '', lng = '';
    if (geom?.type === 'MultiPoint' && geom.coordinates?.length) [lng, lat] = geom.coordinates[0];
    else if (geom?.type === 'Point' && geom.coordinates?.length)  [lng, lat] = geom.coordinates;
    return [
      csvEsc(p.ENTIDAD), csvEsc(p.CUADRANTE), csvEsc(p.COLONIA),
      csvEsc(p.VIALIDAD), csvEsc(p['OTRA VIALI']),
      csvEsc(p.ELEMENTO), csvEsc(p.DIAGNOSTICO), csvEsc(p.TIPO),
      csvEsc(p.ID), csvEsc(p.ID_UNICO), csvEsc(p.NOMENCLATU), csvEsc(p.FECHA),
      p.M2 ?? '', p['LARGO M'] ?? '', p['ANCHO M'] ?? '',
      p['ALTO M'] ?? '', p['DIAMETRO M'] ?? '', p.PIEZAS ?? '',
      csvEsc(p.ACCESORIO), csvEsc(p['EMPRESA OB']), csvEsc(p['EMPRESA SUP']),
      lat, lng,
    ].join(',');
  });
  const content = [headers.join(','), ...rows].join('\r\n');
  const tag = activeAlcaldia ? safeFilename(activeAlcaldia)
            : activeSector   ? safeFilename(activeSector)
            : 'todos';
  triggerDownload(
    new Blob(['﻿' + content], { type: 'text/csv;charset=utf-8;' }),
    `diagnosticos_${tag}.csv`
  );
}

function downloadKMZAll() {
  const features = allFeatures.filter(f => passesGlobalFilter(f.properties || {}));
  const FIELDS   = ['ENTIDAD','CUADRANTE','ELEMENTO','VIALIDAD','DIAGNOSTICO','TIPO','ID','M2','LARGO M','ANCHO M','ALTO M','DIAMETRO M','PIEZAS'];
  const styleId  = el => 'sty_' + el.replace(/[^A-Za-z0-9]/g, '_');

  const styles = Object.entries(ELEMENTO_COLORS).map(([el, hex]) => {
    const r = hex.slice(1,3), g = hex.slice(3,5), b = hex.slice(5,7);
    return `  <Style id="${styleId(el)}">
    <IconStyle><color>ff${b}${g}${r}</color><scale>0.9</scale>
      <Icon><href>http://maps.google.com/mapfiles/kml/shapes/shaded_dot.png</href></Icon>
    </IconStyle>
    <LabelStyle><scale>0</scale></LabelStyle>
  </Style>`;
  }).join('\n');

  const byEl = {};
  features.forEach(f => {
    const el = f.properties?.ELEMENTO || 'SIN ELEMENTO';
    (byEl[el] = byEl[el] || []).push(f);
  });

  const folders = Object.entries(byEl)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([el, feats]) => {
      const label = ELEMENTO_LABELS[el] || el;
      const pms = feats.map(f => {
        const p    = f.properties || {};
        const geom = f.geometry;
        let lat = 0, lng = 0;
        if (geom?.type === 'MultiPoint' && geom.coordinates?.length) [lng, lat] = geom.coordinates[0];
        else if (geom?.type === 'Point'  && geom.coordinates?.length) [lng, lat] = geom.coordinates;
        const extData = FIELDS.filter(k => p[k] != null && p[k] !== '')
          .map(k => `        <Data name="${xmlEsc(k)}"><value>${xmlEsc(String(p[k]))}</value></Data>`)
          .join('\n');
        return `    <Placemark>
      <name>${xmlEsc(p.DIAGNOSTICO || el)}</name>
      <styleUrl>#${styleId(el)}</styleUrl>
      <ExtendedData>\n${extData}\n      </ExtendedData>
      <Point><coordinates>${lng},${lat},0</coordinates></Point>
    </Placemark>`;
      }).join('\n');
      return `  <Folder><name>${xmlEsc(label)} (${feats.length})</name>\n${pms}\n  </Folder>`;
    }).join('\n');

  const docName = activeAlcaldia || activeSector || 'Todos los registros';
  const tag = activeAlcaldia ? safeFilename(activeAlcaldia)
            : activeSector   ? safeFilename(activeSector)
            : 'todos';

  const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>${xmlEsc(docName)}</name>
  <description>Diagnósticos SIG-SOBSE</description>
${styles}
${folders}
</Document>
</kml>`;

  triggerDownload(
    new Blob([zipStore('doc.kml', kml)], { type: 'application/vnd.google-earth.kmz' }),
    `diagnosticos_${tag}.kmz`
  );
}

// ── Descargas por vialidad ───────────────────────────────────────────────────
function downloadCSVElemento(elemento) {
  const features = allFeatures.filter(f => (f.properties?.ELEMENTO || '') === elemento && passesGlobalFilter(f.properties || {}));
  const headers  = ['ELEMENTO','VIALIDAD','DIAGNOSTICO','TIPO','ID','M2','LARGO M','ANCHO M','ALTO M','DIAMETRO M','PIEZAS','LATITUD','LONGITUD'];

  const rows = features.map(f => {
    const p = f.properties || {};
    const geom = f.geometry;
    let lat = '', lng = '';
    if (geom?.type === 'MultiPoint' && geom.coordinates?.length) [lng, lat] = geom.coordinates[0];
    else if (geom?.type === 'Point' && geom.coordinates?.length)  [lng, lat] = geom.coordinates;
    return [
      csvEsc(p.ELEMENTO), csvEsc(p.VIALIDAD), csvEsc(p.DIAGNOSTICO),
      csvEsc(p.TIPO), csvEsc(p.ID),
      p.M2 ?? '', p['LARGO M'] ?? '', p['ANCHO M'] ?? '',
      p['ALTO M'] ?? '', p['DIAMETRO M'] ?? '', p.PIEZAS ?? '',
      lat, lng,
    ].join(',');
  });

  const content = [headers.join(','), ...rows].join('\r\n');
  triggerDownload(
    new Blob(['﻿' + content], { type: 'text/csv;charset=utf-8;' }),
    `${safeFilename(elemento)}.csv`
  );
}

function downloadKMZElemento(elemento) {
  const features = allFeatures.filter(f => (f.properties?.ELEMENTO || '') === elemento && passesGlobalFilter(f.properties || {}));
  const FIELDS   = ['ELEMENTO','VIALIDAD','DIAGNOSTICO','TIPO','ID','M2','LARGO M','ANCHO M','ALTO M','DIAMETRO M','PIEZAS'];
  const color    = ELEMENTO_COLORS[elemento] || '#888888';
  const r = color.slice(1,3), g = color.slice(3,5), b = color.slice(5,7);
  const kmlCol = `ff${b}${g}${r}`;
  const label  = ELEMENTO_LABELS[elemento] || elemento;

  const styleBlock = `  <Style id="sty_el">
    <IconStyle><color>${kmlCol}</color><scale>0.9</scale>
      <Icon><href>http://maps.google.com/mapfiles/kml/shapes/shaded_dot.png</href></Icon>
    </IconStyle>
    <LabelStyle><scale>0</scale></LabelStyle>
  </Style>`;

  // Agrupar por vialidad
  const byVia = {};
  features.forEach(f => {
    const via = f.properties?.VIALIDAD || 'SIN VIALIDAD';
    (byVia[via] = byVia[via] || []).push(f);
  });

  const folders = Object.entries(byVia).sort((a,b) => a[0].localeCompare(b[0])).map(([via, feats]) => {
    const pms = feats.map(f => {
      const p = f.properties || {};
      const geom = f.geometry;
      let lat = 0, lng = 0;
      if (geom?.type === 'MultiPoint' && geom.coordinates?.length) [lng, lat] = geom.coordinates[0];
      else if (geom?.type === 'Point'  && geom.coordinates?.length) [lng, lat] = geom.coordinates;
      const extData = FIELDS
        .filter(k => p[k] != null && p[k] !== '')
        .map(k => `        <Data name="${xmlEsc(k)}"><value>${xmlEsc(String(p[k]))}</value></Data>`)
        .join('\n');
      return `    <Placemark>
      <name>${xmlEsc(p.DIAGNOSTICO || elemento)}</name>
      <styleUrl>#sty_el</styleUrl>
      <ExtendedData>\n${extData}\n      </ExtendedData>
      <Point><coordinates>${lng},${lat},0</coordinates></Point>
    </Placemark>`;
    }).join('\n');
    return `  <Folder><name>${xmlEsc(via)} (${feats.length})</name>\n${pms}\n  </Folder>`;
  }).join('\n');

  const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>${xmlEsc(label)}</name>
  <description>Diagnósticos SIG-SOBSE — ${xmlEsc(label)}</description>
${styleBlock}
${folders}
</Document>
</kml>`;

  triggerDownload(
    new Blob([zipStore('doc.kml', kml)], { type: 'application/vnd.google-earth.kmz' }),
    `${safeFilename(elemento)}.kmz`
  );
}

function downloadCSV(vialidad) {
  const features = allFeatures.filter(f => (f.properties?.VIALIDAD || '') === vialidad && passesGlobalFilter(f.properties || {}));
  const headers  = ['VIALIDAD','ELEMENTO','DIAGNOSTICO','TIPO','ID','M2','LARGO M','ANCHO M','ALTO M','DIAMETRO M','PIEZAS','LATITUD','LONGITUD'];

  const rows = features.map(f => {
    const p    = f.properties || {};
    const geom = f.geometry;
    let lat = '', lng = '';
    if (geom?.type === 'MultiPoint' && geom.coordinates?.length) {
      [lng, lat] = geom.coordinates[0];
    } else if (geom?.type === 'Point' && geom.coordinates?.length) {
      [lng, lat] = geom.coordinates;
    }
    return [
      csvEsc(p.VIALIDAD), csvEsc(p.ELEMENTO), csvEsc(p.DIAGNOSTICO),
      csvEsc(p.TIPO), csvEsc(p.ID),
      p.M2 ?? '', p['LARGO M'] ?? '', p['ANCHO M'] ?? '',
      p['ALTO M'] ?? '', p['DIAMETRO M'] ?? '', p.PIEZAS ?? '',
      lat, lng,
    ].join(',');
  });

  const content = [headers.join(','), ...rows].join('\r\n');
  triggerDownload(
    new Blob(['﻿' + content], { type: 'text/csv;charset=utf-8;' }),
    `${safeFilename(vialidad)}.csv`
  );
}

function downloadKMZ(vialidad) {
  const features = allFeatures.filter(f => (f.properties?.VIALIDAD || '') === vialidad && passesGlobalFilter(f.properties || {}));
  const FIELDS   = ['ELEMENTO','VIALIDAD','DIAGNOSTICO','TIPO','ID','M2','LARGO M','ANCHO M','ALTO M','DIAMETRO M','PIEZAS'];
  const styleId  = el => 'sty_' + el.replace(/[^A-Za-z0-9]/g, '_');

  // Estilos KML: un color por tipo de elemento (formato KML: AABBGGRR)
  const styles = Object.entries(ELEMENTO_COLORS).map(([el, hex]) => {
    const r = hex.slice(1,3), g = hex.slice(3,5), b = hex.slice(5,7);
    const kmlCol = `ff${b}${g}${r}`;
    return `  <Style id="${styleId(el)}">
    <IconStyle><color>${kmlCol}</color><scale>0.9</scale>
      <Icon><href>http://maps.google.com/mapfiles/kml/shapes/shaded_dot.png</href></Icon>
    </IconStyle>
    <LabelStyle><scale>0</scale></LabelStyle>
  </Style>`;
  }).join('\n');

  // Agrupar por elemento para crear carpetas
  const byEl = {};
  features.forEach(f => {
    const el = f.properties?.ELEMENTO || 'SIN ELEMENTO';
    (byEl[el] = byEl[el] || []).push(f);
  });

  const folders = Object.entries(byEl).map(([el, feats]) => {
    const label = ELEMENTO_LABELS[el] || el;
    const pms = feats.map(f => {
      const p = f.properties || {};
      const geom = f.geometry;
      let lat = 0, lng = 0;
      if (geom?.type === 'MultiPoint' && geom.coordinates?.length) [lng, lat] = geom.coordinates[0];
      else if (geom?.type === 'Point'      && geom.coordinates?.length) [lng, lat] = geom.coordinates;
      const extData = FIELDS
        .filter(k => p[k] != null && p[k] !== '')
        .map(k => `        <Data name="${xmlEsc(k)}"><value>${xmlEsc(String(p[k]))}</value></Data>`)
        .join('\n');
      return `    <Placemark>
      <name>${xmlEsc(p.DIAGNOSTICO || el)}</name>
      <styleUrl>#${styleId(el)}</styleUrl>
      <ExtendedData>\n${extData}\n      </ExtendedData>
      <Point><coordinates>${lng},${lat},0</coordinates></Point>
    </Placemark>`;
    }).join('\n');
    return `  <Folder><name>${xmlEsc(label)} (${feats.length})</name>\n${pms}\n  </Folder>`;
  }).join('\n');

  const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>${xmlEsc(vialidad)}</name>
  <description>Diagnósticos SIG-SOBSE — ${xmlEsc(vialidad)}</description>
${styles}
${folders}
</Document>
</kml>`;

  triggerDownload(
    new Blob([zipStore('doc.kml', kml)], { type: 'application/vnd.google-earth.kmz' }),
    `${safeFilename(vialidad)}.kmz`
  );
}

// ── ZIP STORE (sin compresión) para empaquetar el KMZ ────────────────────────
const _CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c;
  }
  return t;
})();

function _crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (const b of bytes) c = _CRC32_TABLE[(c ^ b) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function zipStore(filename, content) {
  const enc      = new TextEncoder();
  const fileData = enc.encode(content);
  const nameData = enc.encode(filename);
  const crc      = _crc32(fileData);
  const sz       = fileData.length;
  const nl       = nameData.length;

  const now = new Date();
  const dt  = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const tm  = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >>> 1);

  // Local file header (30 + nl)
  const lh = new Uint8Array(30 + nl);
  const lv = new DataView(lh.buffer);
  lv.setUint32(0,  0x04034b50, true); lv.setUint16(4,  20,  true);
  lv.setUint16(6,  0,          true); lv.setUint16(8,  0,   true);
  lv.setUint16(10, tm,         true); lv.setUint16(12, dt,  true);
  lv.setUint32(14, crc,        true); lv.setUint32(18, sz,  true);
  lv.setUint32(22, sz,         true); lv.setUint16(26, nl,  true);
  lv.setUint16(28, 0,          true); lh.set(nameData, 30);

  const cdOffset = lh.length + sz;

  // Central directory (46 + nl)
  const cd = new Uint8Array(46 + nl);
  const cv = new DataView(cd.buffer);
  cv.setUint32(0,  0x02014b50, true); cv.setUint16(4,  20,  true);
  cv.setUint16(6,  20,         true); cv.setUint16(8,  0,   true);
  cv.setUint16(10, 0,          true); cv.setUint16(12, tm,  true);
  cv.setUint16(14, dt,         true); cv.setUint32(16, crc, true);
  cv.setUint32(20, sz,         true); cv.setUint32(24, sz,  true);
  cv.setUint16(28, nl,         true); cv.setUint16(30, 0,   true);
  cv.setUint16(32, 0,          true); cv.setUint16(34, 0,   true);
  cv.setUint16(36, 0,          true); cv.setUint32(38, 0,   true);
  cv.setUint32(42, 0,          true); cd.set(nameData, 46);

  // End of central directory
  const eo = new Uint8Array(22);
  const ev = new DataView(eo.buffer);
  ev.setUint32(0,  0x06054b50,   true); ev.setUint16(4,  0,           true);
  ev.setUint16(6,  0,            true); ev.setUint16(8,  1,           true);
  ev.setUint16(10, 1,            true); ev.setUint32(12, cd.length,   true);
  ev.setUint32(16, cdOffset,     true); ev.setUint16(20, 0,           true);

  const out = new Uint8Array(lh.length + sz + cd.length + eo.length);
  let off = 0;
  out.set(lh, off); off += lh.length;
  out.set(fileData, off); off += sz;
  out.set(cd, off); off += cd.length;
  out.set(eo, off);
  return out;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a   = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function csvEsc(v) {
  if (v == null) return '';
  const s = String(v);
  return (s.includes(',') || s.includes('"') || s.includes('\n'))
    ? '"' + s.replace(/"/g, '""') + '"'
    : s;
}
function xmlEsc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
function safeFilename(s) {
  return String(s).replace(/[^a-zA-Z0-9À-ɏ_-]/g, '_').slice(0, 80);
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function elColor(elemento) {
  if (!elemento) return '#94a3b8';
  return ELEMENTO_COLORS[String(elemento).toUpperCase().trim()] || '#94a3b8';
}
function fmt(n) {
  return Number.isFinite(n) ? n.toLocaleString('es-MX') : String(n);
}
function fmtDec(n, decimals = 1) {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('es-MX', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
function topEntry(obj) {
  const e = Object.entries(obj);
  if (!e.length) return null;
  e.sort((a, b) => b[1] - a[1]);
  return { nombre: e[0][0], count: e[0][1] };
}
function topEntries(obj, n = 3) {
  return Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n)
    .map(([nombre, count]) => ({ nombre, count }));
}
function showLoading(show) {
  document.getElementById('loading').style.display = show ? '' : 'none';
}

// ── Badges de nuevo contenido ─────────────────────────────────────────────────
function showModeBadge(modeId) {
  const badges = { inc: 'incidencias', bac: 'bacheo', are: 'areas', mer: 'merced' };
  if (badges[modeId] === currentMode) return;
  const el = document.getElementById('mob-badge-' + modeId);
  if (el) el.classList.remove('hidden');
}
function clearModeBadge(modeId) {
  const el = document.getElementById('mob-badge-' + modeId);
  if (el) el.classList.add('hidden');
}

// ── Modo oscuro ───────────────────────────────────────────────────────────────
function initDarkMode() {
  const btn = document.getElementById('btn-dark-mode');
  if (!btn) return;
  if (localStorage.getItem('sig-dark') === '1') {
    document.body.classList.add('dark-mode');
  }
  btn.addEventListener('click', () => {
    const isDark = document.body.classList.toggle('dark-mode');
    localStorage.setItem('sig-dark', isDark ? '1' : '0');
    if (map) setTimeout(() => map.invalidateSize(), 80);
    // Redibujar heatmap con nuevo tema
    const cv = document.getElementById('areas-mini-heatmap');
    if (cv) drawAreasHeatmap(cv, areasFeatures);
  });
}

// ── GPS del operador ──────────────────────────────────────────────────────────
let gpsMarker = null;
let gpsWatchId = null;
let gpsActive = false;

function initGPS() {
  const btn = document.getElementById('btn-gps');
  if (!btn) return;
  btn.addEventListener('click', () => {
    if (!navigator.geolocation) {
      alert('Tu dispositivo no soporta geolocalización.');
      return;
    }
    if (gpsActive) {
      if (gpsWatchId) navigator.geolocation.clearWatch(gpsWatchId);
      if (gpsMarker)  { map.removeLayer(gpsMarker); gpsMarker = null; }
      gpsActive  = false;
      gpsWatchId = null;
      btn.classList.remove('gps-active');
      return;
    }
    gpsActive = true;
    btn.classList.add('gps-active');
    gpsWatchId = navigator.geolocation.watchPosition(
      pos => {
        const { latitude: lat, longitude: lng } = pos.coords;
        if (!gpsMarker) {
          gpsMarker = L.marker([lat, lng], {
            icon: L.divIcon({
              className: 'gps-marker-wrap',
              iconSize: [24, 24],
              iconAnchor: [12, 12],
              html: '<div class="gps-marker"><div class="gps-ring"></div><div class="gps-dot"></div></div>',
            }),
            zIndexOffset: 1000,
          }).addTo(map);
          map.setView([lat, lng], 15, { animate: true });
        } else {
          gpsMarker.setLatLng([lat, lng]);
        }
      },
      err => {
        console.warn('[GPS]', err.message);
        gpsActive = false;
        btn.classList.remove('gps-active');
        if (gpsWatchId) navigator.geolocation.clearWatch(gpsWatchId);
        gpsWatchId = null;
        if (err.code === 1) alert('Permiso de ubicación denegado. Actívalo en la configuración del navegador.');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 4000 }
    );
  });
}

// ── Pull-to-refresh ───────────────────────────────────────────────────────────
function initPullToRefresh() {
  const panel     = document.getElementById('panel-datos');
  const indicator = document.getElementById('pull-indicator');
  if (!panel || !indicator) return;

  const THRESHOLD = 70;
  let touchY0 = null;

  panel.addEventListener('touchstart', e => {
    const scrollable = panel.querySelector('.tab-body:not(.hidden), #bacheo-view:not(.hidden), .detalle-scroll');
    if (scrollable && scrollable.scrollTop === 0) {
      touchY0 = e.touches[0].clientY;
    }
  }, { passive: true });

  panel.addEventListener('touchmove', e => {
    if (touchY0 === null) return;
    const dy = e.touches[0].clientY - touchY0;
    if (dy <= 0) { touchY0 = null; return; }
    indicator.classList.remove('hidden');
    indicator.style.maxHeight = Math.min(dy * 0.45, 44) + 'px';
    const txt = document.getElementById('pull-text');
    if (txt) txt.textContent = dy >= THRESHOLD ? '↑ Suelta para actualizar' : '↓ Desliza para actualizar';
  }, { passive: true });

  panel.addEventListener('touchend', e => {
    if (touchY0 === null) return;
    const dy = e.changedTouches[0].clientY - touchY0;
    touchY0 = null;
    if (dy >= THRESHOLD) {
      const txt = document.getElementById('pull-text');
      if (txt) txt.textContent = 'Actualizando…';
      const icon = indicator.querySelector('.pull-icon');
      if (icon) icon.classList.add('pull-spinning');
      loadGeoJSON().then(loadMerced).finally(() => {
        setTimeout(() => {
          indicator.classList.add('hidden');
          indicator.style.maxHeight = '';
          if (icon) icon.classList.remove('pull-spinning');
        }, 900);
      });
    } else {
      indicator.classList.add('hidden');
      indicator.style.maxHeight = '';
    }
  }, { passive: true });
}

// ── Mini heatmap de áreas ─────────────────────────────────────────────────────
function getAreaCenter(feature) {
  const geom = feature.geometry;
  if (geom?.type === 'MultiPoint' && geom.coordinates?.length) return geom.coordinates[0];
  if (geom?.type === 'Point'      && geom.coordinates?.length) return geom.coordinates;
  return null;
}

function drawAreasHeatmap(canvas, features) {
  const ctx = canvas.getContext('2d');
  const w   = canvas.width;
  const h   = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const pts = features.map(getAreaCenter).filter(Boolean);
  if (!pts.length) return;

  let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
  pts.forEach(([lng, lat]) => {
    if (lng < minLng) minLng = lng; if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat; if (lat > maxLat) maxLat = lat;
  });

  const isDark = document.body.classList.contains('dark-mode');
  const pad    = 12;
  const rngX   = maxLng - minLng || 1;
  const rngY   = maxLat - minLat || 1;
  const scaleX = (w - pad * 2) / rngX;
  const scaleY = (h - pad * 2) / rngY;

  // Fondo
  ctx.fillStyle = isDark ? 'rgba(26,171,109,0.04)' : 'rgba(26,171,109,0.03)';
  ctx.fillRect(0, 0, w, h);

  pts.forEach(([lng, lat]) => {
    const x = pad + (lng - minLng) * scaleX;
    const y = h - pad - (lat - minLat) * scaleY;

    // Halo
    const g = ctx.createRadialGradient(x, y, 0, x, y, 16);
    g.addColorStop(0, 'rgba(26,171,109,.30)');
    g.addColorStop(1, 'rgba(26,171,109,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();

    // Punto central
    ctx.fillStyle = isDark ? '#22c55e' : '#1AAB6D';
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

// ── Tarjetas de filtro Bacheo ─────────────────────────────────────────────
function buildBacheoFilterCards() {
  const container = document.getElementById('bacheo-filter-cards');
  if (!container) return;
  const totals = getBacheoTotals();
  const responsables = getPuentesResponsables();
  const puentesBaseGlobal = puentesFeatures.filter(f => passesPuentesGlobalFilter(f.properties || {}));

  // ── Tarjetas de categoría ──────────────────────────────────────────────────
  let html = `
    <div class="bfc-card ${bacheoMasterActive ? 'active' : ''}" data-cat="total">
      <div class="bfc-card-top">
        <div class="bfc-checkbox">
          <svg class="bfc-check-icon" viewBox="0 0 24 24" width="11" height="11" fill="none"
               stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </div>
        <span class="bfc-label">Bacheo</span>
      </div>
      <div class="bfc-divider"></div>
      <div class="bfc-bottom">
        <div class="bfc-resp-block">
          <div class="bfc-responsable-lbl">Incluye</div>
          <div class="bfc-responsable-name">Vías Primarias · Puentes y Glorietas</div>
        </div>
        <div class="bfc-count-block">
          <div class="bfc-count-val">${fmt(totals.total)}</div>
          <div class="bfc-count-lbl">baches</div>
        </div>
      </div>
    </div>`;

  html += BACHEO_CATS.map(cat => {
    const active = bacheoMasterActive && bacheoCatActive.has(cat.id);
    const count = cat.id === 'puentes' ? totals.puentes + totals.cegrep : totals.vias + totals.viasDgoiv;
    const allResponsables = cat.id === 'puentes'
      ? [...responsables, 'CEGREP']
      : ['DGOIV'];
    const viasRespHtml = cat.id === 'vias' && active ? `
      <div class="bfc-card-extra">
        <div class="bfc-inline-title">Responsables</div>
        <div class="bfc-inline-filters">
          <button type="button" class="bfc-inline-filter${viasRespActive.has('DGOIV') ? ' active' : ''}" data-vias-resp="DGOIV">
            <span class="bfc-inline-check">
              <svg class="bfc-inline-check-icon" viewBox="0 0 24 24" width="10" height="10" fill="none"
                   stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </span>
            <span class="bfc-inline-name">DGOIV</span>
            <span class="bfc-inline-cnt">${fmt((getBacheoBaseFeatures().length) + viasDgoivFeatures.length)}</span>
          </button>
        </div>
      </div>` : '';
    const puentesRespHtml = cat.id === 'puentes' && active ? `
      <div class="bfc-card-extra">
        <div class="bfc-inline-title">Responsables</div>
        <div class="bfc-inline-filters">
          ${allResponsables.map(resp => {
            const respActive = bacheoPuentesRespActive.has(resp);
            const respCount = resp === 'CEGREP'
              ? cegrepFeatures.length
              : puentesBaseGlobal.filter(f => (f.properties?.['RESPONSABLE'] || '').trim() === resp).length;
            return `<button type="button" class="bfc-inline-filter${respActive ? ' active' : ''}" data-puente-resp="${resp}">
              <span class="bfc-inline-check">
                <svg class="bfc-inline-check-icon" viewBox="0 0 24 24" width="10" height="10" fill="none"
                     stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </span>
              <span class="bfc-inline-name">${resp}</span>
              <span class="bfc-inline-cnt">${fmt(respCount)}</span>
            </button>`;
          }).join('')}
        </div>
      </div>` : '';

    return `
      <div class="bfc-card ${active ? 'active' : ''}" data-cat="${cat.id}">
        <div class="bfc-card-top">
          <div class="bfc-checkbox">
            <svg class="bfc-check-icon" viewBox="0 0 24 24" width="11" height="11" fill="none"
                 stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </div>
          <span class="bfc-label">${cat.label}</span>
        </div>
        <div class="bfc-divider"></div>
        <div class="bfc-bottom">
          <div class="bfc-resp-block">
            <div class="bfc-responsable-lbl">Responsable</div>
            <div class="bfc-responsable-name">${cat.responsable}</div>
          </div>
          <div class="bfc-count-block">
            <div class="bfc-count-val">${fmt(count)}</div>
            <div class="bfc-count-lbl">baches</div>
          </div>
        </div>
        ${viasRespHtml}
        ${puentesRespHtml}
      </div>`;
  }).join('');

  // ── Lista de vialidades — dos grupos: BACHEO y VÍAS PRIMARIAS ─────────────
  function viaListItem(via, cnt) {
    return `
      <div class="bfc-via-item${selectedBacheoVialidad === via ? ' active' : ''}">
        <button class="bfc-via-row${selectedBacheoVialidad === via ? ' active' : ''}" data-via="${via}">
          <span class="bfc-via-name">${via}</span>
          <span class="bfc-via-cnt">${fmt(cnt)}</span>
        </button>
        ${selectedBacheoVialidad === via ? `<div class="bfc-via-detail">${renderBacheoVialidadResumenHTML(via, { inline: true })}</div>` : ''}
      </div>`;
  }

  // ── Grupo BACHEO (Puentes y Glorietas) ────────────────────────────────────
  if (bacheoMasterActive && bacheoCatActive.has('puentes')) {
    const RESP_META = [
      { key: 'INCIDENCIAS URBANAS', label: 'Incidencias Urbanas', color: '#7C3AED' },
      { key: 'CEGREP',              label: 'CEGREP',              color: '#0891B2' },
    ];

    let respSectionsHTML = '';
    RESP_META.forEach(({ key, label, color }) => {
      if (!bacheoPuentesRespActive.has(key)) return;
      const viaMap = {};
      if (key === 'CEGREP') {
        cegrepFeatures.forEach(f => {
          const v = (f.properties?.VIALIDAD || '').trim();
          if (v) viaMap[v] = (viaMap[v] || 0) + 1;
        });
      } else {
        puentesFeatures
          .filter(f => (f.properties?.['RESPONSABLE'] || '').trim() === key)
          .forEach(f => {
            const v = (f.properties?.VIALIDAD || '').trim();
            if (v) viaMap[v] = (viaMap[v] || 0) + 1;
          });
      }
      const vias = Object.entries(viaMap).sort((a, b) => a[0].localeCompare(b[0], 'es', { sensitivity: 'base' }));
      if (!vias.length) return;
      respSectionsHTML += `
        <div class="bfc-via-section" style="--cat-color:${color}">
          <div class="bfc-via-header">
            <span class="bfc-via-dot"></span>
            <span class="bfc-via-title">${label}</span>
            <span class="bfc-via-total">${vias.length} vialidades</span>
          </div>
          <div class="bfc-via-list">${vias.map(([v, c]) => viaListItem(v, c)).join('')}</div>
        </div>`;
    });

    if (respSectionsHTML) {
      html += `
        <div class="bfc-group">
          <div class="bfc-group-header" style="--group-color:#7C3AED">
            <span class="bfc-group-label">Bacheo</span>
            <span class="bfc-group-sub">Puentes y Glorietas</span>
          </div>
          ${respSectionsHTML}
        </div>`;
    }
  }

  // ── Grupo VÍAS PRIMARIAS ──────────────────────────────────────────────────
  if (bacheoMasterActive && bacheoCatActive.has('vias') && viasRespActive.has('DGOIV')) {
    const viaMap = {};
    getBacheoBaseFeatures().forEach(f => {
      const v = (f.properties?.VIALIDAD || '').trim();
      if (v) viaMap[v] = (viaMap[v] || 0) + 1;
    });
    viasDgoivFeatures.forEach(f => {
      const v = (f.properties?.VIALIDAD || '').trim();
      if (v) viaMap[v] = (viaMap[v] || 0) + 1;
    });
    const vias = Object.entries(viaMap).sort((a, b) => a[0].localeCompare(b[0], 'es', { sensitivity: 'base' }));
    if (vias.length) {
      html += `
        <div class="bfc-group">
          <div class="bfc-group-header" style="--group-color:#E8900A">
            <span class="bfc-group-label">Vías Primarias</span>
            <span class="bfc-group-sub">DGOIV · ${vias.length} vialidades</span>
          </div>
          <div class="bfc-via-section" style="--cat-color:#E8900A">
            <div class="bfc-via-list">${vias.map(([v, c]) => viaListItem(v, c)).join('')}</div>
          </div>
        </div>`;
    }
  }

  container.innerHTML = html;

  container.querySelectorAll('.bfc-card').forEach(card =>
    card.addEventListener('click', () => {
      if (card.dataset.cat === 'total') toggleBacheoMaster();
      else toggleBacheoCat(card.dataset.cat);
    }));
  container.querySelectorAll('.bfc-inline-filter[data-vias-resp]').forEach(btn =>
    btn.addEventListener('click', e => {
      e.stopPropagation();
      toggleViasResponsable(btn.dataset.viasResp);
    }));
  container.querySelectorAll('.bfc-inline-filter[data-puente-resp]').forEach(btn =>
    btn.addEventListener('click', e => {
      e.stopPropagation();
      toggleBacheoPuenteResponsable(btn.dataset.puenteResp);
    }));
  container.querySelectorAll('.bfc-via-close').forEach(btn =>
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const item = btn.closest('.bfc-via-item');
      const row = item?.querySelector('.bfc-via-row[data-via]');
      if (row) selectBacheoVialidad(row.dataset.via);
    }));
  container.querySelectorAll('.rsm-pdf-btn[data-pdf-via]').forEach(btn =>
    btn.addEventListener('click', e => {
      e.stopPropagation();
      generateBacheoVialidadPDF(btn.dataset.pdfVia);
    }));
  container.querySelectorAll('.bfc-via-row[data-via]').forEach(row =>
    row.addEventListener('click', () => selectBacheoVialidad(row.dataset.via)));
}

function toggleBacheoMaster() {
  bacheoMasterActive = !bacheoMasterActive;
  if (!bacheoMasterActive) selectedBacheoVialidad = null;
  updateLayerStyles();
  buildLegend('bacheo');
  updateStatsPill();
  buildBacheoView();
}

function toggleBacheoCat(catId) {
  if (!bacheoMasterActive) bacheoMasterActive = true;
  if (bacheoCatActive.has(catId)) {
    bacheoCatActive.delete(catId);
  } else {
    bacheoCatActive.add(catId);
  }

  updateLayerStyles();
  buildLegend('bacheo');
  updateStatsPill();
  buildBacheoView();
}

function toggleBacheoPuenteResponsable(resp) {
  if (!bacheoPuentesRespActive.size) ensurePuentesResponsablesDefault();
  if (bacheoPuentesRespActive.has(resp)) {
    bacheoPuentesRespActive.delete(resp);
  } else {
    bacheoPuentesRespActive.add(resp);
  }
  selectedBacheoVialidad = null;
  updateLayerStyles();
  updateStatsPill();
  buildBacheoView();
}

function toggleViasResponsable(resp) {
  if (viasRespActive.has(resp)) {
    viasRespActive.delete(resp);
  } else {
    viasRespActive.add(resp);
  }
  selectedBacheoVialidad = null;
  updateLayerStyles();
  updateStatsPill();
  buildBacheoView();
}
