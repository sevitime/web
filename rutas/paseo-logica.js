// Las cuentas del paseo de una ruta (30-dic-2026), sin tocar la página para
// poder probarlas (tool/paseo_ruta.test.mjs). La gemela de
// `lib/utils/paseo_ruta.dart` y `lib/data/entradas_de_sitios.dart` en la app:
// los mismos metros, el mismo tope de paradas y las mismas entradas.
(function () {
  'use strict';

  // Por dónde se entra a los sitios grandes, por la clave de su sitio. Una
  // parada lleva el centro, y el del Alcázar cae en mitad de sus jardines, a
  // 220 m de la puerta.
  const ENTRADAS = {
    // Real Alcázar: Puerta del León.
    '37.38325_-5.99025': { lat: 37.38450, lon: -5.99216 },
    // Itálica: la entrada de la avenida de Extremadura.
    '37.44172_-6.04562': { lat: 37.44414, lon: -6.04441 },
  };

  const METROS_PARA_LLEGAR = 40;
  // En un monumento con sello basta con estar donde se puede sellar: desde la
  // calle no se está nunca a 40 m del centro de la Catedral. Con este tope,
  // porque el Parque de María Luisa se sella desde 400.
  const METROS_MONUMENTO = 120;
  const HORAS_PARA_RETOMAR = 12;

  // Va detrás de pasaporte/reglas.js.
  const { metros, metrosQueFaltan, ERROR_MAXIMO_GPS, KMH_MAXIMOS } = window.sevitimeReglasSello;

  function puerta(parada) {
    return ENTRADAS[parada.place_key] || { lat: parada.lat, lon: parada.lon };
  }

  // A la puerta o al centro, lo que esté más cerca: quien ya está dentro no
  // tiene que volver a la puerta.
  function metrosAParada(parada, yo) {
    return Math.min(metros(yo, puerta(parada)), metros(yo, parada));
  }

  // `yo`: { lat, lon, error, kmh }. Con el GPS perdido no se da por llegado.
  function haLlegado(parada, yo) {
    if (!(yo.error <= ERROR_MAXIMO_GPS)) return false;
    if (metrosAParada(parada, yo) <= METROS_PARA_LLEGAR) return true;
    return (window.sevitimeSellos || []).some((s) => s.lat != null &&
      metros(parada, s) <= 15 && metros(yo, s) <= Math.min(s.sellar, METROS_MONUMENTO));
  }

  // Delante y a pie.
  function puedeSellar(parada, yo, sello) {
    return !!yo && yo.error <= ERROR_MAXIMO_GPS && (yo.kmh || 0) < KMH_MAXIMOS &&
      (metrosAParada(parada, yo) <= METROS_PARA_LLEGAR || metrosQueFaltan(sello, yo) === 0);
  }

  function texto(p) { return p.lat + ',' + p.lon; }

  function urlLlegar(parada) {
    return 'https://www.google.com/maps/dir/?' + new URLSearchParams({
      api: '1', destination: texto(puerta(parada)), travelmode: 'walking',
    });
  }

  // La ruta entera, andando. Un enlace de Google Maps admite nueve paradas
  // intermedias: si sobran, fuera las que menos cambian el recorrido.
  function urlRecorrido(paradas) {
    const p = paradas.map(puerta);
    const rodeo = (i) => metros(p[i - 1], p[i]) + metros(p[i], p[i + 1]) - metros(p[i - 1], p[i + 1]);
    while (p.length > 11) {
      let menos = 1;
      for (let i = 2; i < p.length - 1; i++) if (rodeo(i) < rodeo(menos)) menos = i;
      p.splice(menos, 1);
    }
    const q = { api: '1', origin: texto(p[0]), destination: texto(p[p.length - 1]) };
    if (p.length > 2) q.waypoints = p.slice(1, -1).map(texto).join('|');
    q.travelmode = 'walking';
    return 'https://www.google.com/maps/dir/?' + new URLSearchParams(q);
  }

  // Por dónde se iba: al volver de Google Maps el móvil puede haber cerrado
  // la página. Caduca a las doce horas.
  function guardarPaseo(rutaId, parada, ahora) {
    return JSON.stringify({ ruta: rutaId, parada: parada, hora: ahora });
  }
  function retomarPaseo(guardado, ruta, ahora) {
    try {
      const g = JSON.parse(guardado);
      const vale = g && g.ruta === ruta.id && Number.isInteger(g.parada) &&
        g.parada >= 0 && g.parada < ruta.paradas.length &&
        ahora - g.hora < HORAS_PARA_RETOMAR * 3600000;
      return vale ? g.parada : 0;
    } catch (e) { return 0; }
  }

  window.sevitimePaseoLogica = {
    puerta, metrosAParada, haLlegado, puedeSellar, urlLlegar, urlRecorrido,
    guardarPaseo, retomarPaseo, ERROR_MAXIMO_GPS,
  };
})();
