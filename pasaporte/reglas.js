// Desde dónde se puede conseguir un sello del Pasaporte (30-dic-2026). La
// gemela de `PassportService.metrosQueFaltan` en la app; los metros de cada
// monumento vienen de allí, en `sellos.js`. La usan la ficha de un sitio
// (`lugar/sellar.js`) y el paseo de una ruta (`rutas/paseo-logica.js`).
(function () {
  'use strict';

  const METROS_GENERICO = 30;
  const METROS_PUERTA = 40;
  const ERROR_MAXIMO_GPS = 60;
  const KMH_MAXIMOS = 20;

  function metros(a, b) {
    const p = 0.017453292519943295;
    const x = 0.5 - Math.cos((b.lat - a.lat) * p) / 2 +
      Math.cos(a.lat * p) * Math.cos(b.lat * p) * (1 - Math.cos((b.lon - a.lon) * p)) / 2;
    return 12742000 * Math.asin(Math.sqrt(x));
  }

  // Lo que falta por andar para poder sellarlo; cero si ya se puede. `sitio`
  // es la ficha desde la que se sella: estar en su puerta también vale.
  function metrosQueFaltan(sello, yo, sitio) {
    let faltan = Infinity;
    const mirar = function (p, radio) { faltan = Math.min(faltan, Math.max(0, metros(yo, p) - radio)); };
    if (sitio) mirar(sitio, METROS_GENERICO);
    if (sello.lat != null) {
      mirar(sello, sello.sellar || sello.radio);
      if (sello.puerta) mirar(sello.puerta, METROS_PUERTA);
    }
    return faltan;
  }

  window.sevitimeReglasSello = { metros, metrosQueFaltan, ERROR_MAXIMO_GPS, KMH_MAXIMOS };
})();
