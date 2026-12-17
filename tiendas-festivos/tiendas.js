// La respuesta de hoy en /tiendas-festivos/, el pueblo elegido y el día de
// hoy marcado en la lista. La lista va escrita en el HTML
// (tool/generar_tiendas.mjs).
(function () {
  'use strict';
  const C = window.SeviComercio;
  const CLAVE = 'sevitime_pueblo';
  const select = document.getElementById('tf-pueblo');

  function leer() {
    try { return localStorage.getItem(CLAVE) || ''; } catch (e) { return ''; }
  }
  function guardar(m) {
    try { if (m) localStorage.setItem(CLAVE, m); else localStorage.removeItem(CLAVE); } catch (e) { /* sin almacenamiento */ }
  }

  C.MUNICIPIOS.forEach(function (m) {
    const op = document.createElement('option');
    op.value = m;
    op.textContent = C.nombreDeLugar(m);
    select.appendChild(op);
  });
  const guardado = leer();
  if (C.MUNICIPIOS.indexOf(guardado) >= 0) select.value = guardado;
  document.getElementById('tf-pueblo-caja').hidden = false;

  function pintar() {
    const pueblo = select.value;
    const ahora = new Date();
    const r = pueblo ? C.respuesta(ahora, pueblo) : C.respuestaProvincia(ahora);
    document.getElementById('tf-titulo').textContent = r.titulo;
    document.getElementById('tf-texto').textContent = r.texto;
    document.getElementById('tf-hoy').hidden = false;

    const hoy = C.hoyEnSevilla(ahora);
    document.querySelectorAll('.tf-lista li').forEach(function (li) {
      const f = li.dataset.fecha;
      li.classList.toggle('tf-pasado', f < hoy);
      li.classList.toggle('tf-es-hoy', f === hoy);
    });
    document.querySelectorAll('.tf-tabla tr[data-pueblo]').forEach(function (tr) {
      tr.classList.toggle('tf-mio', tr.dataset.pueblo === pueblo);
    });
  }

  select.addEventListener('change', function () {
    guardar(select.value);
    pintar();
  });
  pintar();
  // Lo de Supabase llega después: si trae algo más nuevo, se vuelve a pintar.
  C.cargarRemoto().then(function (cambio) { if (cambio) pintar(); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') pintar();
  });
})();
