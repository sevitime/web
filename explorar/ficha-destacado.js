// Qué ficha del catálogo es el lugar destacado del día (19-dic-2026).
//
// `lugar_destacado` guarda nombre y coordenadas puestas a mano, no la clave
// del sitio. Es COPIA de `fichaDelDestacado` en la app
// (`lib/utils/ficha_del_destacado.dart`), con los mismos casos de prueba en
// `tool/ficha_destacado.test.mjs`: tienen que coincidir todas las palabras
// con contenido, a menos de 400 m. Encuentra la mitad; el resto son calles o
// barrios, y ahí es mejor no ofrecer nada que abrir otro sitio.
(function () {
  'use strict';

  const RADIO_M = 400;
  const NO_SON_EL_SITIO = ['drinking_water', 'toilets', 'parking', 'artwork'];
  const RELLENO = ['', 'de', 'del', 'la', 'las', 'el', 'los', 'y', 'sevilla', 'real'];

  function palabras(nombre) {
    return new Set((nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ')
      .filter(function (p) { return RELLENO.indexOf(p) === -1; }));
  }

  function iguales(a, b) {
    return a.size === b.size && [...a].every(function (p) { return b.has(p); });
  }

  function buscar(destacado, sitios, metros) {
    const buscado = palabras(destacado.nombre);
    if (!buscado.size || destacado.lat == null || destacado.lon == null) return null;
    let mejor = null;
    let menos = Infinity;
    (sitios || []).forEach(function (p) {
      if (NO_SON_EL_SITIO.indexOf(p.tipo) !== -1) return;
      const nombres = [p.nombre].concat(p.otrosNombres || []);
      if (!nombres.some(function (n) { return iguales(palabras(n), buscado); })) return;
      const m = metros(destacado, p);
      if (m <= RADIO_M && m < menos) { mejor = p; menos = m; }
    });
    return mejor;
  }

  globalThis.SeviFichaDestacado = { buscar };
})();
