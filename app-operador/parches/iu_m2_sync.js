
    // ── m2 · Sincronización y diagnóstico de conexión ──────────────────────
    version: 'm2',

    // En la app de campo la lista completa (≈1.4 MB) se descarga como máximo
    // una vez cada 5 minutos; antes se bajaba cada vez que alguien guardaba.
    intervaloCampo: 5 * 60 * 1000,
    ocupado: false,
    _ultimaLista: 0,
    tocaLista: function () {
      var campo = /^#\/campo/.test(location.hash || '');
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
        'Incidencias Urbanas · versión m2',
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
