// Carga las piezas que no son lo primero que se ve (cronología, tu parada,
// atardecer, sugerir, aviso de fotos) cuando el plan del día ya está pintado.
//
// POR QUÉ. En /explorar/ había quince <script defer> y Lighthouse móvil daba
// la foto de 423 KB de sitios y esos quince scripts como bloqueantes del LCP:
// el plan del día es el elemento LCP y se esperaba a que se descargaran y
// evaluaran todos. Los que van marcados con `data-diferir` se piden después
// de `sevi:plan` (o a los 1,2 s si el tiempo no contesta), sin dejar de
// cargarse nunca. Para nuevas piezas: <script type="text/plain"
// data-diferir src="…"> y se añaden solas en el orden del HTML.
(function () {
  'use strict';

  function cargar() {
    var plantillas = document.querySelectorAll('script[data-diferir]');
    for (var i = 0; i < plantillas.length; i++) {
      var s = document.createElement('script');
      s.src = plantillas[i].getAttribute('src');
      // async=false: se ejecutan en el mismo orden en que están escritas
      // (paradas antes que tu-parada, común antes que tira…).
      s.async = false;
      document.head.appendChild(s);
    }
  }

  var hecho = false;
  function unaVez() {
    if (hecho) return;
    hecho = true;
    cargar();
  }

  document.addEventListener('sevi:plan', unaVez, { once: true });
  setTimeout(unaVez, 1200);
})();
