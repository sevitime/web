// La respuesta de hoy en /tiendas-festivos/ y el día de hoy marcado en la
// lista. La lista va escrita en el HTML (tool/generar_tiendas.mjs).
(function () {
  'use strict';
  const C = window.SeviComercio;

  function pintar() {
    const r = C.respuesta(new Date());
    document.getElementById('tf-titulo').textContent = r.titulo;
    document.getElementById('tf-texto').textContent = r.texto;
    document.getElementById('tf-hoy').hidden = false;

    const hoy = C.hoyEnSevilla(new Date());
    document.querySelectorAll('.tf-lista li').forEach(function (li) {
      const f = li.dataset.fecha;
      li.classList.toggle('tf-pasado', f < hoy);
      li.classList.toggle('tf-es-hoy', f === hoy);
    });
  }

  pintar();
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') pintar();
  });
})();
