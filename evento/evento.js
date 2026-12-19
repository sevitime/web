// Página propia de un evento (`/evento/<nombre>/`).
//
// El HTML ya trae escrito el título, la fecha, el lugar, la descripción y el
// cartel (para Google y para la vista previa al compartir). Este script le
// pone encima lo vivo: «Voy», «Avísame antes», entradas, comentarios y el
// botón de compartir, con las mismas funciones que la ventana de /eventos/
// (`eventos/comunidad.js`).
(function () {
  'use strict';

  const nodo = document.getElementById('evento-datos');
  if (!nodo) return;
  let evento;
  try { evento = JSON.parse(nodo.textContent); } catch (_) { return; }

  const compartir = document.getElementById('evento-compartir');
  if (compartir) {
    compartir.addEventListener('click', function () {
      if (window.SeviComunidad) window.SeviComunidad.compartir(evento);
    });
  }

  if (window.SeviComunidad) window.SeviComunidad.montarEnPagina(evento);
}());
