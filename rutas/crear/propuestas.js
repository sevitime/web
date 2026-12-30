// Lo que se propone al crear una ruta mientras no lo escriba la persona
// (30-dic-2026). La gemela de `lib/utils/propuesta_ruta.dart` en la app, con
// los mismos casos de prueba (tool/propuesta_ruta.test.mjs).
//
// Necesita rutas/km.js.
(function () {
  'use strict';

  // Por caracteres enteros: un emoji partido llega roto al servidor.
  function recortar(texto, maximo) {
    const c = Array.from(texto);
    return c.length <= maximo ? texto : c.slice(0, maximo - 1).join('').trimEnd() + '…';
  }

  function nombre(paradas) {
    if (!paradas.length) return '';
    const primera = paradas[0].nombre.trim();
    return recortar(paradas.length === 1
      ? primera
      : 'De ' + primera + ' a ' + paradas[paradas.length - 1].nombre.trim(), 60);
  }

  function descripcion(paradas) {
    if (!paradas.length) return '';
    if (paradas.length === 1) {
      const nota = (paradas[0].nota || '').trim();
      return recortar(nota.length >= 10
        ? nota
        : 'Un sitio que merece la pena: ' + paradas[0].nombre.trim() + '.', 200);
    }
    const n = paradas.map((p) => p.nombre.trim());
    return recortar(n.length + ' paradas: ' + n.slice(0, -1).join(', ') +
      ' y ' + n[n.length - 1] + '.', 200);
  }

  // Andando a paso de paseo, con un 30 % más por las calles, y veinte minutos
  // en cada sitio. De 15 en 15.
  function minutos(paradas) {
    const andando = window.sevitimeRutasKm.kmDeRuta(paradas) * 1.3 / 4 * 60;
    const total = Math.round((andando + 20 * paradas.length) / 15) * 15;
    return Math.min(360, Math.max(15, total));
  }

  // El de lo que más se repite. `categoriaDe`: de un tipo a su categoría.
  function icono(paradas, categoriaDe) {
    const cuenta = {};
    paradas.forEach((p) => {
      const ic = {
        hosteleria: p.tipo === 'cafe' ? 'cafe' : 'tapas',
        parques: 'parque', iglesias: 'iglesia', cultura: 'museo',
      }[categoriaDe(p.tipo)] || 'monumento';
      cuenta[ic] = (cuenta[ic] || 0) + 1;
    });
    let mejor = 'monumento';
    Object.keys(cuenta).forEach((ic) => { if (cuenta[ic] > (cuenta[mejor] || 0)) mejor = ic; });
    return mejor;
  }

  window.sevitimePropuestas = { nombre, descripcion, minutos, icono };
})();
