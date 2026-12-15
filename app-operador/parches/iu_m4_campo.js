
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
