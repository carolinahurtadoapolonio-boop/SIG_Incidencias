/* =============================================================
   Incidencias Urbanas · m3 · Herramientas de dibujo y medición
   Agrega a cada mapa de la app (campo, Área de control y Centro de
   mando) un botón con: punto (coordenadas), línea (distancia) y
   polígono (área y perímetro). Los dibujos son solo de consulta:
   se quedan en el teléfono/navegador y no se envían al servidor.
   Se pueden descargar como GeoJSON.
   ============================================================= */
(function () {
  'use strict';
  var COLOR = '#C8156E';
  var instalado = false;

  // Leaflet viene dentro del módulo principal y se publica como window.L.
  // Se intercepta esa asignación para registrar el gancho antes de que
  // se cree cualquier mapa.
  function alLlegarL(fn) {
    if (window.L && window.L.Map) return fn(window.L);
    var actual = window.L;
    try {
      Object.defineProperty(window, 'L', {
        configurable: true, enumerable: true,
        get: function () { return actual; },
        set: function (v) {
          actual = v;
          if (v && v.Map && !instalado) {
            Object.defineProperty(window, 'L', { value: v, writable: true, configurable: true, enumerable: true });
            fn(v);
          }
        },
      });
    } catch (_) {
      var t = setInterval(function () { if (window.L && window.L.Map) { clearInterval(t); fn(window.L); } }, 50);
    }
  }

  // ── Medidas geodésicas ────────────────────────────────────────────
  var R = 6378137, RD = 6371008.8;   // área (como turf.area) · distancia (radio medio, como turf.distance)
  function rad(g) { return g * Math.PI / 180; }
  function distancia(a, b) {
    var dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * RD * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function largo(pts, cerrar) {
    var d = 0;
    for (var i = 1; i < pts.length; i++) d += distancia(pts[i - 1], pts[i]);
    if (cerrar && pts.length > 2) d += distancia(pts[pts.length - 1], pts[0]);
    return d;
  }
  function area(pts) {             // área esférica del anillo (m²)
    if (pts.length < 3) return 0;
    var s = 0;
    for (var i = 0; i < pts.length; i++) {
      var p1 = pts[i], p2 = pts[(i + 1) % pts.length];
      s += rad(p2.lng - p1.lng) * (2 + Math.sin(rad(p1.lat)) + Math.sin(rad(p2.lat)));
    }
    return Math.abs(s * R * R / 2);
  }
  function fmtLargo(m) { return m >= 1000 ? (m / 1000).toFixed(2) + ' km' : m.toFixed(1) + ' m'; }
  function fmtArea(m2) {
    return m2 >= 10000 ? (m2 / 10000).toFixed(2) + ' ha (' + Math.round(m2).toLocaleString('es-MX') + ' m²)'
                       : m2.toFixed(1) + ' m²';
  }
  function fmtCoord(ll) { return ll.lat.toFixed(6) + ', ' + ll.lng.toFixed(6); }

  // ── Estilos ───────────────────────────────────────────────────────
  function estilos() {
    if (document.getElementById('iu-herr-css')) return;
    var css = document.createElement('style');
    css.id = 'iu-herr-css';
    css.textContent = [
      '.iu-herr{display:flex;flex-direction:column;align-items:flex-end;gap:6px;font-family:Roboto,system-ui,sans-serif}',
      '.iu-herr button{font:inherit;cursor:pointer}',
      '.iu-herr-abrir{width:44px;height:44px;border-radius:12px;border:1px solid #f3c6dc;background:#fff;color:' + COLOR + ';display:flex;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(0,0,0,.12)}',
      '.iu-herr-abrir.activo{background:' + COLOR + ';color:#fff}',
      '.iu-herr-menu{display:none;flex-direction:column;background:#fff;border:1px solid #f3c6dc;border-radius:12px;box-shadow:0 2px 10px rgba(0,0,0,.15);overflow:hidden;min-width:170px}',
      '.iu-herr-menu.visible{display:flex}',
      '.iu-herr-menu button{border:0;background:#fff;text-align:left;padding:11px 14px;font-size:14px;color:#2b2b2b;display:flex;gap:10px;align-items:center}',
      '.iu-herr-menu button+button{border-top:1px solid #f4ece6}',
      '.iu-herr-menu button.sel{background:#fdf0f6;color:' + COLOR + ';font-weight:600}',
      '.iu-herr-menu button:disabled{color:#aaa;cursor:default}',
      '.iu-herr-barra{position:absolute;left:50%;transform:translateX(-50%);top:10px;z-index:1300;background:#fff;border:1px solid #f3c6dc;border-radius:14px;box-shadow:0 2px 10px rgba(0,0,0,.18);padding:8px 10px;display:flex;flex-direction:column;gap:6px;max-width:calc(100% - 24px);font-family:Roboto,system-ui,sans-serif}',
      '.iu-herr-barra .txt{font-size:13px;color:#555}',
      '.iu-herr-barra .val{font-size:16px;font-weight:700;color:#2b2b2b}',
      '.iu-herr-barra .bts{display:flex;gap:6px;flex-wrap:wrap}',
      '.iu-herr-barra .bts button{border:1px solid #e5d5cb;background:#fff;border-radius:9px;padding:6px 11px;font-size:13px;font-weight:600;color:#444;cursor:pointer}',
      '.iu-herr-barra .bts button.prim{background:' + COLOR + ';border-color:' + COLOR + ';color:#fff}',
      '.iu-herr-tip{background:#fff;border:1px solid ' + COLOR + ';color:#2b2b2b;font-weight:600;font-size:12px;border-radius:8px;padding:3px 7px;box-shadow:none}',
      '.iu-herr-tip:before{display:none}',
      '.iu-herr-dibujando{cursor:crosshair!important}',
      // Mientras se dibuja, los reportes y dibujos no atrapan el toque: va al mapa como vértice
      '.iu-herr-dibujando .leaflet-iuPuntos-pane *,.iu-herr-dibujando .leaflet-marker-pane *,.iu-herr-dibujando .leaflet-shadow-pane *,.iu-herr-dibujando .leaflet-overlay-pane *,.iu-herr-dibujando .leaflet-tooltip-pane *{pointer-events:none!important}',
      '.iu-herr-pop button{margin-top:6px;border:1px solid #e5d5cb;background:#fff;border-radius:8px;padding:4px 9px;font-size:12px;cursor:pointer;margin-right:4px}',
    ].join('\n');
    document.head.appendChild(css);
  }

  var IC = {
    regla: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.3 15.3 8.7 2.7a1 1 0 0 0-1.4 0L2.7 7.3a1 1 0 0 0 0 1.4l12.6 12.6a1 1 0 0 0 1.4 0l4.6-4.6a1 1 0 0 0 0-1.4Z"/><path d="m7.5 10.5 2 2M10.5 7.5l2 2M13.5 4.5l2 2M4.5 13.5l2 2"/></svg>',
    punto: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    linea: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/><path d="M6.5 17.5 17.5 6.5"/></svg>',
    poligono: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3 21 9.5 17.5 20h-11L3 9.5Z"/></svg>',
    bajar: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
    borrar: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
  };

  function instalar(L) {
    instalado = true;
    estilos();

    var Herramientas = L.Control.extend({
      options: { position: 'topright' },

      onAdd: function (map) {
        this._map = map;
        this._grupo = L.featureGroup().addTo(map);
        this._modo = null;
        var cont = L.DomUtil.create('div', 'iu-herr leaflet-control');
        L.DomEvent.disableClickPropagation(cont);
        L.DomEvent.disableScrollPropagation(cont);

        var abrir = L.DomUtil.create('button', 'iu-herr-abrir', cont);
        abrir.type = 'button';
        abrir.title = 'Dibujar y medir';
        abrir.setAttribute('aria-label', 'Dibujar y medir');
        abrir.innerHTML = IC.regla;

        var menu = L.DomUtil.create('div', 'iu-herr-menu', cont);
        menu.setAttribute('role', 'menu');
        var self = this;
        function opcion(clave, icono, texto, fn) {
          var b = L.DomUtil.create('button', '', menu);
          b.type = 'button'; b.setAttribute('role', 'menuitem'); b.dataset.herr = clave;
          b.innerHTML = icono + '<span>' + texto + '</span>';
          L.DomEvent.on(b, 'click', function (e) { L.DomEvent.stop(e); fn.call(self); });
          return b;
        }
        this._bPunto = opcion('punto', IC.punto, 'Punto', function () { this._empezar('punto'); });
        this._bLinea = opcion('linea', IC.linea, 'Línea (distancia)', function () { this._empezar('linea'); });
        this._bPoli = opcion('poligono', IC.poligono, 'Polígono (área)', function () { this._empezar('poligono'); });
        this._bBajar = opcion('geojson', IC.bajar, 'Descargar GeoJSON', this._descargar);
        this._bBorrar = opcion('borrar', IC.borrar, 'Borrar dibujos', function () {
          if (!this._grupo.getLayers().length || confirm('¿Borrar todos los dibujos de este mapa?')) { this._cancelar(); this._grupo.clearLayers(); this._actualizarMenu(); }
        });
        this._menu = menu; this._abrir = abrir;
        L.DomEvent.on(abrir, 'click', function (e) {
          L.DomEvent.stop(e);
          var vis = !menu.classList.contains('visible');
          menu.classList.toggle('visible', vis);
          abrir.classList.toggle('activo', vis || !!self._modo);
          self._actualizarMenu();
        });

        this._onClick = this._click.bind(this);
        this._onMove = this._mover.bind(this);
        this._onDbl = this._dobleClick.bind(this);
        this._actualizarMenu();
        return cont;
      },

      onRemove: function () { this._cancelar(); this._grupo.remove(); },

      _actualizarMenu: function () {
        var hay = this._grupo.getLayers().length > 0;
        this._bBajar.disabled = !hay; this._bBorrar.disabled = !hay;
        var m = this._modo;
        [this._bPunto, this._bLinea, this._bPoli].forEach(function (b) { b.classList.toggle('sel', b.dataset.herr === m); });
      },

      // ── Dibujo ──
      _empezar: function (modo) {
        this._cancelar();
        var map = this._map;
        this._modo = modo; this._pts = []; this._fantasma = null;
        this._menu.classList.remove('visible');
        this._abrir.classList.add('activo');
        L.DomUtil.addClass(map.getContainer(), 'iu-herr-dibujando');
        this._dobleZoom = map.doubleClickZoom && map.doubleClickZoom.enabled();
        if (this._dobleZoom) map.doubleClickZoom.disable();
        map.on('click', this._onClick);
        map.on('mousemove', this._onMove);
        map.on('dblclick', this._onDbl);
        this._barra(modo);
        this._actualizarMenu();
      },

      _barra: function (modo) {
        var self = this, map = this._map;
        var b = this._barraEl = L.DomUtil.create('div', 'iu-herr-barra', map.getContainer());
        L.DomEvent.disableClickPropagation(b);
        var instr = { punto: 'Toca el mapa para marcar un punto', linea: 'Toca el mapa para trazar la línea', poligono: 'Toca el mapa para trazar el polígono' }[modo];
        b.innerHTML = '<div class="txt">' + instr + '</div><div class="val">—</div><div class="bts"></div>';
        this._valEl = b.querySelector('.val');
        var bts = b.querySelector('.bts');
        function boton(texto, prim, fn) {
          var x = L.DomUtil.create('button', prim ? 'prim' : '', bts);
          x.type = 'button'; x.textContent = texto;
          L.DomEvent.on(x, 'click', function (e) { L.DomEvent.stop(e); fn.call(self); });
          return x;
        }
        if (modo !== 'punto') {
          this._bDeshacer = boton('Deshacer', false, this._deshacer);
          this._bTerminar = boton('Terminar', true, this._terminar);
        }
        boton(modo === 'punto' ? 'Listo' : 'Cancelar', modo === 'punto', this._cancelar);
        this._refrescar();
      },

      _click: function (e) {
        if (this._modo === 'punto') return this._agregarPunto(e.latlng);
        // En celular un doble toque llega como dos clics: ignorar el repetido
        var u = this._pts[this._pts.length - 1];
        if (u && this._map.latLngToContainerPoint(u).distanceTo(e.containerPoint) < 4) return;
        this._pts.push(e.latlng);
        this._dibujarTemporal();
      },
      _mover: function (e) { if (this._pts && this._pts.length) { this._fantasma = e.latlng; this._dibujarTemporal(); } },
      _dobleClick: function (e) { L.DomEvent.stop(e); if (this._modo !== 'punto') this._terminar(); },
      _deshacer: function () { if (this._pts.length) { this._pts.pop(); this._fantasma = null; this._dibujarTemporal(); } },

      _dibujarTemporal: function () {
        var map = this._map, pts = this._pts.slice();
        if (this._fantasma) pts.push(this._fantasma);
        if (this._temp) this._temp.remove();
        if (this._vert) this._vert.remove();
        this._vert = L.layerGroup(this._pts.map(function (p) {
          return L.circleMarker(p, { radius: 5, color: '#fff', weight: 2, fillColor: COLOR, fillOpacity: 1, interactive: false });
        })).addTo(map);
        if (pts.length >= 2) {
          this._temp = this._modo === 'poligono' && pts.length >= 3
            ? L.polygon(pts, { color: COLOR, weight: 3, dashArray: '6 5', fillOpacity: 0.12, interactive: false }).addTo(map)
            : L.polyline(pts, { color: COLOR, weight: 3, dashArray: '6 5', interactive: false }).addTo(map);
        } else this._temp = null;
        this._refrescar(pts);
      },

      _refrescar: function (pts) {
        pts = pts || this._pts || [];
        var v = '—';
        if (this._modo === 'linea' && pts.length >= 2) v = fmtLargo(largo(pts));
        if (this._modo === 'poligono') {
          if (pts.length >= 3) v = fmtArea(area(pts)) + ' · perímetro ' + fmtLargo(largo(pts, true));
          else if (pts.length === 2) v = fmtLargo(largo(pts));
        }
        if (this._modo === 'punto') v = this._ultimoPunto ? fmtCoord(this._ultimoPunto) : '—';
        if (this._valEl) this._valEl.textContent = v;
        var min = this._modo === 'poligono' ? 3 : 2;
        if (this._bTerminar) this._bTerminar.disabled = (this._pts || []).length < min;
        if (this._bDeshacer) this._bDeshacer.disabled = !(this._pts || []).length;
      },

      _agregarPunto: function (ll) {
        var m = L.circleMarker(ll, { radius: 7, color: '#fff', weight: 2, fillColor: COLOR, fillOpacity: 1 });
        m.feature = { type: 'Feature', properties: { tipo: 'punto', coordenadas: fmtCoord(ll) }, geometry: { type: 'Point', coordinates: [+ll.lng.toFixed(7), +ll.lat.toFixed(7)] } };
        this._guardar(m, fmtCoord(ll));
        this._ultimoPunto = ll;
        this._refrescar();
      },

      _terminar: function () {
        var pts = this._pts || [], modo = this._modo, capa, txt, props;
        if (modo === 'linea' && pts.length >= 2) {
          var d = largo(pts);
          txt = fmtLargo(d); props = { tipo: 'linea', longitud_m: +d.toFixed(2) };
          capa = L.polyline(pts, { color: COLOR, weight: 4 });
          capa.feature = { type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: pts.map(function (p) { return [+p.lng.toFixed(7), +p.lat.toFixed(7)]; }) } };
        } else if (modo === 'poligono' && pts.length >= 3) {
          var a = area(pts), per = largo(pts, true);
          txt = fmtArea(a); props = { tipo: 'poligono', area_m2: +a.toFixed(2), perimetro_m: +per.toFixed(2) };
          capa = L.polygon(pts, { color: COLOR, weight: 3, fillOpacity: 0.18 });
          var anillo = pts.map(function (p) { return [+p.lng.toFixed(7), +p.lat.toFixed(7)]; });
          anillo.push(anillo[0]);
          capa.feature = { type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: [anillo] } };
        }
        if (capa) this._guardar(capa, txt);
        this._cancelar();
      },

      _guardar: function (capa, txt) {
        var self = this;
        capa.bindTooltip(txt, { permanent: true, direction: 'top', className: 'iu-herr-tip', offset: [0, -6] });
        var p = capa.feature.properties, filas = [];
        if (p.tipo === 'punto') filas.push('<b>Punto</b><br>' + p.coordenadas);
        if (p.tipo === 'linea') filas.push('<b>Línea</b><br>Longitud: ' + fmtLargo(p.longitud_m));
        if (p.tipo === 'poligono') filas.push('<b>Polígono</b><br>Área: ' + fmtArea(p.area_m2) + '<br>Perímetro: ' + fmtLargo(p.perimetro_m));
        var div = document.createElement('div');
        div.className = 'iu-herr-pop';
        div.innerHTML = filas.join('') + '<br>';
        if (p.tipo === 'punto' && navigator.clipboard) {
          var cp = document.createElement('button'); cp.type = 'button'; cp.textContent = 'Copiar coordenadas';
          cp.onclick = function () { navigator.clipboard.writeText(p.coordenadas).then(function () { cp.textContent = 'Copiado ✓'; }); };
          div.appendChild(cp);
        }
        var del = document.createElement('button'); del.type = 'button'; del.textContent = 'Eliminar';
        del.onclick = function () { self._grupo.removeLayer(capa); self._actualizarMenu(); };
        div.appendChild(del);
        capa.bindPopup(div);
        this._grupo.addLayer(capa);
        this._actualizarMenu();
      },

      _cancelar: function () {
        var map = this._map;
        if (!map) return;
        map.off('click', this._onClick); map.off('mousemove', this._onMove); map.off('dblclick', this._onDbl);
        if (this._dobleZoom) { map.doubleClickZoom.enable(); this._dobleZoom = false; }
        L.DomUtil.removeClass(map.getContainer(), 'iu-herr-dibujando');
        if (this._temp) { this._temp.remove(); this._temp = null; }
        if (this._vert) { this._vert.remove(); this._vert = null; }
        if (this._barraEl) { this._barraEl.remove(); this._barraEl = null; this._valEl = null; this._bTerminar = this._bDeshacer = null; }
        this._modo = null; this._pts = []; this._fantasma = null; this._ultimoPunto = null;
        if (this._abrir) this._abrir.classList.toggle('activo', this._menu.classList.contains('visible'));
        this._actualizarMenu();
      },

      _descargar: function () {
        var fc = { type: 'FeatureCollection', features: this._grupo.getLayers().map(function (l) { return l.feature; }) };
        if (!fc.features.length) return;
        var blob = new Blob([JSON.stringify(fc, null, 1)], { type: 'application/geo+json' });
        var a = document.createElement('a');
        var d = new Date(), f = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
        a.href = URL.createObjectURL(blob); a.download = 'dibujos-' + f + '.geojson';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
        this._menu.classList.remove('visible');
      },
    });

    // Solo en mapas de consulta (no en mapas chicos de un formulario)
    L.Map.addInitHook(function () {
      var map = this;
      function intentar() {
        var c = map.getContainer();
        if (!c || map._iuHerr) return;
        // Mapa creado oculto (pestaña Lista, panel cerrado): esperar a que se muestre
        if (!c.clientHeight || !c.clientWidth) { map.once('resize', intentar); return; }
        if (c.clientHeight < 260 || c.clientWidth < 260) return;
        map._iuHerr = new Herramientas().addTo(map);
      }
      map.whenReady(function () { setTimeout(intentar, 0); });
    });
    window.__iuHerramientas = { distancia: largo, area: area };
  }

  alLlegarL(instalar);
})();
