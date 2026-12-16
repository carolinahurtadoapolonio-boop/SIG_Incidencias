/* =============================================================
   Incidencias Urbanas · mejoras de campo (informe Geomática 04/12/2026)
   m2 (07/12/2026): lista completa máx. cada 5 min en campo, 60 s para
   descargarla, aviso que distingue sin señal / señal débil / error del
   servidor, y registro de los últimos errores (tocar el aviso).
   - Fotos sin conexión: si el servidor no responde, la foto se guarda
     en el teléfono (IndexedDB) y se envía sola al recuperar la señal.
   - Respaldo de reportes pendientes en IndexedDB (no depende del
     límite de ~5 MB de localStorage).
   - Varios diagnósticos por elemento (principal + adicionales).
   Se carga antes del módulo principal y expone window.__iu.
   ============================================================= */
(function () {
  'use strict';
  var DB = 'iu_mejoras', VERSION = 1, PREF = 'local:';
  var urls = new Map();       // id → objectURL para mostrar fotos locales
  var dbp = null;

  function abrir() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      var r = indexedDB.open(DB, VERSION);
      r.onupgradeneeded = function () {
        var db = r.result;
        if (!db.objectStoreNames.contains('fotos')) db.createObjectStore('fotos');
        if (!db.objectStoreNames.contains('pendientes')) db.createObjectStore('pendientes');
      };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { dbp = null; rej(r.error); };
    });
    return dbp;
  }

  function tx(store, modo, fn) {
    return abrir().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(store, modo), st = t.objectStore(store), req = fn(st);
        t.oncomplete = function () { res(req && 'result' in req ? req.result : undefined); };
        t.onerror = function () { rej(t.error); };
        t.onabort = function () { rej(t.error); };
      });
    });
  }

  function nuevoId() {
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function refsDe(obj) {
    var m = JSON.stringify(obj).match(/"local:[a-z0-9-]+"/g) || [];
    return Array.from(new Set(m.map(function (s) { return JSON.parse(s); })));
  }

  var DIAG = 'sobse_iu_diagnostico';
  var TIPOS = { sin_red: 'Teléfono sin red', red: 'No se pudo conectar con el servidor',
               tiempo: 'Tiempo de espera agotado', servidor: 'El servidor rechazó la petición' };
  function leerDiag() { try { return JSON.parse(localStorage.getItem(DIAG) || '[]'); } catch (_) { return []; } }
  function hora(t) { return new Date(t).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }); }
  function accion(r) {
    var ruta = r.ruta || '', met = r.metodo || 'GET';
    if (ruta === '/version') return 'consultar versión';
    if (ruta === '/reportes' && met === 'GET') return 'descargar lista de reportes';
    if (ruta.indexOf('/reportes/lote') === 0) return 'enviar lote';
    if (ruta.indexOf('/reportes/') === 0) return 'enviar reporte ' + decodeURIComponent(ruta.slice(10));
    if (ruta.indexOf('/evidencias') === 0) return 'subir foto o video';
    return r.op || 'sincronizar';
  }

  function enCampo() {
    var h = location.hash || '';
    if (/^#\/campo/.test(h)) return true;
    // En celular la app abre directo en campo aunque la dirección no lo diga
    return !/^#\/(despacho|mando|tablero)/.test(h) && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  }
  var dbl = null;
  function abrirLista() {
    if (dbl) return dbl;
    dbl = new Promise(function (res, rej) {
      var r = indexedDB.open('iu_lista', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('lista'); r.result.createObjectStore('extra'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { dbl = null; rej(r.error); };
    });
    return dbl;
  }
  function txLista(store, modo, fn) {
    return abrirLista().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(store, modo), req = fn(t.objectStore(store));
        t.oncomplete = function () { res(req && req.result); };
        t.onerror = t.onabort = function () { rej(t.error); };
      });
    });
  }
  function leerLista() {
    return Promise.all([
      txLista('lista', 'readonly', function (st) { return st.get('l'); }),
      txLista('extra', 'readonly', function (st) { return st.getAll(); }),
    ]).then(function (a) {
      var g = a[0];
      if (!g) return null;
      var ya = new Set(g.reportes.map(function (r) { return r.folio; }));
      var extra = a[1].filter(function (r) { return !ya.has(r.folio); });
      return { t: g.t, datos: { version: g.version, reportes: extra.concat(g.reportes), eliminados: [] } };
    }).catch(function () { return null; });
  }
  function guardarLista(d) {
    if (!d || !d.reportes || !d.reportes.length) return Promise.resolve();
    var reportes = d.reportes.filter(function (r) { return r.dispositivo !== 'DEMO'; });
    if (!reportes.length) return Promise.resolve();
    return txLista('lista', 'readwrite', function (st) {
      return st.put({ t: Date.now(), version: d.version, reportes: reportes }, 'l');
    }).then(function () {
      return txLista('extra', 'readwrite', function (st) {
        reportes.forEach(function (r) { st.delete(r.folio); });
        (d.eliminados || []).forEach(function (f) { st.delete(f); });
      });
    }).catch(function () {});
  }

  var iu = {
    esLocal: function (v) { return typeof v === 'string' && v.indexOf(PREF) === 0; },

    // Guarda una foto en el teléfono y devuelve la referencia "local:<id>"
    guardarFoto: function (blob) {
      var id = nuevoId();
      return tx('fotos', 'readwrite', function (st) { return st.put(blob, id); }).then(function () {
        urls.set(id, URL.createObjectURL(blob));
        return PREF + id;
      });
    },

    // URL para <img> de una referencia local (null mientras carga)
    url: function (ref) { return urls.get(ref.slice(PREF.length)) || null; },

    // Carga en memoria las fotos locales que siguen pendientes de subir
    precargar: function () {
      return abrir().then(function (db) {
        return new Promise(function (res) {
          var t = db.transaction('fotos', 'readonly'), cur = t.objectStore('fotos').openCursor();
          cur.onsuccess = function () {
            var c = cur.result;
            if (!c) return;
            if (!urls.has(c.key)) urls.set(c.key, URL.createObjectURL(c.value));
            c.continue();
          };
          t.oncomplete = function () { res(); };
          t.onerror = function () { res(); };
        });
      }).catch(function () {});
    },

    // Sube las fotos locales de un reporte y devuelve el reporte con URLs del servidor
    resolverReporte: function (reporte, subir) {
      var refs = refsDe(reporte);
      if (!refs.length) return Promise.resolve({ reporte: reporte, refs: [] });
      var texto = JSON.stringify(reporte);
      return refs.reduce(function (p, ref) {
        return p.then(function () {
          return tx('fotos', 'readonly', function (st) { return st.get(ref.slice(PREF.length)); })
            .then(function (blob) {
              if (!blob) return '';            // la foto ya no existe en el teléfono
              return subir(blob);
            })
            .then(function (url) {
              texto = texto.split(JSON.stringify(ref)).join(JSON.stringify(url || ''));
            });
        });
      }, Promise.resolve()).then(function () {
        return { reporte: JSON.parse(texto), refs: refs };
      });
    },

    // Borra del teléfono las fotos que ya llegaron al servidor
    limpiar: function (refs) {
      refs.forEach(function (ref) {
        var id = ref.slice(PREF.length);
        tx('fotos', 'readwrite', function (st) { return st.delete(id); }).catch(function () {});
        var u = urls.get(id);
        if (u) setTimeout(function () { URL.revokeObjectURL(u); urls.delete(id); }, 60000);
      });
    },

    // Respaldo de los reportes pendientes de enviar
    guardarPendientes: function (lista) {
      tx('pendientes', 'readwrite', function (st) {
        st.clear();
        lista.forEach(function (r) { if (r && r.folio) st.put(r, r.folio); });
      }).catch(function () {});
    },
    leerPendientes: function () {
      return tx('pendientes', 'readonly', function (st) { return st.getAll(); })
        .then(function (l) { return l || []; })
        .catch(function () { return []; });
    },

    // Texto de diagnósticos: principal + adicionales ("Daño físico, Desnivelado")
    etiquetasDano: function (r, buscar) {
      var ids = [r.dano].concat(Array.isArray(r.danos_adicionales) ? r.danos_adicionales : [])
        .filter(Boolean);
      if (!ids.length) return '';
      return ids.map(function (id) { var d = buscar(id); return (d && d.label) || id; }).join(', ');
    },

    // Selección múltiple de diagnósticos. "Existente" (inventario) es exclusivo.
    //  f: formulario · d: diagnóstico tocado · esInv(nombre) · lista: diagnósticos del elemento
    //  fijar(d): fija el principal (y su canalización) · upd(cambios): actualiza el formulario
    alternarDano: function (f, d, esInv, lista, fijar, upd) {
      var extra = Array.isArray(f.danos_adicionales) ? f.danos_adicionales : [];
      var sel = [f.dano].concat(extra).filter(Boolean);
      if (esInv(d.name)) { fijar(d); upd({ danos_adicionales: [] }); return; }
      if (sel.indexOf(d.name) >= 0) {
        if (f.dano === d.name) {
          var sig = extra.length ? lista.find(function (x) { return x.name === extra[0]; }) : null;
          if (sig) { fijar(sig); upd({ danos_adicionales: extra.slice(1) }); }
          else upd({ dano: undefined, atiende: undefined, danos_adicionales: [] });
        } else {
          upd({ danos_adicionales: extra.filter(function (x) { return x !== d.name; }) });
        }
        return;
      }
      if (!f.dano || esInv(f.dano)) { fijar(d); upd({ danos_adicionales: [] }); return; }
      upd({ danos_adicionales: extra.concat([d.name]) });
    },

    // ── m2 · Sincronización y diagnóstico de conexión ──────────────────────
    version: 'm14',

    // En la app de campo la lista completa (≈1.4 MB) se descarga como máximo
    // una vez cada 60 minutos; antes se bajaba cada vez que alguien guardaba.
    intervaloCampo: 60 * 60 * 1000,
    ocupado: false,
    _ultimaLista: 0,
    tocaLista: function () {
      var campo = enCampo();
      return !campo || Date.now() - iu._ultimaLista >= iu.intervaloCampo;
    },
    marcarLista: function () { iu._ultimaLista = Date.now(); },

    // Anota en el error qué petición falló (lo llama el cliente de la API)
    marcarError: function (x, url, metodo, limite) {
      try {
        if (x && typeof x === 'object') {
          x.__ruta = String(url || '').replace(/^.*\/api(?=\/)/, '');
          x.__metodo = metodo || 'GET';
          x.__limite = limite || 0;
        }
      } catch (_) {}
      return x;
    },

    tipoError: function (x) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'sin_red';
      if (x && x.__http) return 'servidor';
      if (x && x.name === 'AbortError') return 'tiempo';
      if (x instanceof TypeError) return 'red';
      return 'servidor';
    },

    // Guarda los últimos 20 errores en el teléfono y devuelve el tipo
    error: function (op, x) {
      var tipo = iu.tipoError(x);
      var reg = {
        t: new Date().toISOString(), op: op, tipo: tipo,
        ruta: (x && x.__ruta) || '', metodo: (x && x.__metodo) || '',
        limite: (x && x.__limite) || 0, http: (x && x.__http) || 0,
        msg: String((x && (x.message || x.name)) || x).slice(0, 160),
      };
      var l = leerDiag();
      l.push(reg);
      while (l.length > 20) l.shift();
      try { localStorage.setItem(DIAG, JSON.stringify(l)); } catch (_) {}
      return tipo;
    },
    errores: function () { return leerDiag(); },
    ultimoError: function () {
      var l = leerDiag(), u = l[l.length - 1];
      return u && Date.now() - Date.parse(u.t) < 15 * 60 * 1000 ? u : null;
    },

    // Texto del aviso de estado: distingue sin red, señal débil y error del servidor
    etiqueta: function (estado, pend, def) {
      if (estado !== 'sin_conexion') return def;
      var u = iu.ultimoError();
      var tipo = navigator.onLine === false ? 'sin_red' : (u && u.tipo);
      if (tipo === 'sin_red') return pend ? 'Sin señal · ' + pend + ' por enviar' : 'Sin señal';
      if (tipo === 'tiempo') return pend ? 'Señal débil · ' + pend + ' por enviar' : 'Señal débil';
      if (tipo === 'servidor') return pend ? pend + ' sin enviar · error del servidor' : 'Error del servidor';
      return def;
    },
    detalle: function () {
      var u = iu.ultimoError();
      if (!u) return '';
      return 'Último error ' + hora(u.t) + ': ' + TIPOS[u.tipo] + ' (' + accion(u) + '). Toca para ver el detalle.';
    },
    mostrarDiagnostico: function (estado, pend, texto) {
      var l = leerDiag();
      if (!l.length && !pend) return;
      var lineas = [
        'Incidencias Urbanas · versión m14',
        'Estado: ' + texto,
        'Por enviar: ' + (pend || 0),
        'Red del teléfono: ' + (navigator.onLine === false ? 'sin red' : 'con red'),
        '',
        'Últimos errores:',
      ];
      l.slice(-5).reverse().forEach(function (r) {
        lineas.push(hora(r.t) + ' · ' + accion(r) + ' · ' + TIPOS[r.tipo] +
          (r.http ? ' (' + r.http + ')' : '') +
          (r.tipo === 'tiempo' && r.limite ? ' (' + Math.round(r.limite / 1000) + ' s)' : ''));
      });
      if (!l.length) lineas.push('(ninguno)');
      lineas.push('', 'Toma captura de esta pantalla y envíala a soporte.');
      alert(lineas.join('\n'));
    },

    // ── m4 · Ubicación, datos y batería ────────────────────────────────────
    // Turno de ubicación: si el usuario fija el punto a mano o cambia de modo,
    // una respuesta tardía del GPS ya no puede moverlo.
    turnoUbic: 0,
    nuevoTurno: function () { return ++iu.turnoUbic; },

    // Centro real del mapa en este instante (detiene el deslizamiento)
    centroFijo: function (mapa, previo) {
      if (!mapa) return previo;
      mapa.stop();
      var c = mapa.getCenter();
      return [c.lat, c.lng];
    },

    // Sondeo de /version: 8 s en escritorio o con envíos pendientes; 30 s en campo; nada en segundo plano
    _ultimaRevision: 0,
    tocaRevisar: function (pendientes) {
      if (document.visibilityState === 'hidden' && !pendientes) return false;
      if (enCampo() && !pendientes && Date.now() - iu._ultimaRevision < 29000) return false;
      iu._ultimaRevision = Date.now();
      return true;
    },

    // En campo la lista completa se guarda en el teléfono y se reutiliza al
    // reabrir la app; se vuelve a descargar cuando tiene más de 60 minutos.
    lista: function (bajar) {
      if (!enCampo()) return bajar();
      return leerLista().then(function (g) {
        if (g && Date.now() - g.t < iu.intervaloCampo && g.t <= Date.now()) return g.datos;
        return bajar().then(function (d) {
          return guardarLista(d).then(function () { return d; });
        }, function (x) {
          if (!g) throw x;
          iu.error('lista', x);       // sin señal: seguir con la última lista guardada
          return g.datos;
        });
      });
    },
    // Un reporte recién enviado se agrega a la lista guardada
    agregarLista: function (r) {
      if (!enCampo()) return Promise.resolve();
      return txLista('extra', 'readwrite', function (st) { return st.put(r, r.folio); }).catch(function () {});
    },
  };

  iu.listo = iu.precargar();
  window.__iu = iu;
})();
