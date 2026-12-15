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

