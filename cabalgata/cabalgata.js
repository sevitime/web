// La página de la Cabalgata: el mapa del recorrido y, si se da la
// ubicación, la calle más cercana con su hora. Como la pantalla de la app
// (lib/screens/cabalgata_screen.dart). La lista ya viene escrita en el HTML.
(function () {
  'use strict';
  const C = window.SeviCabalgata;
  const $ = (id) => document.getElementById(id);

  const pasada = C.yaPaso(new Date());
  if (pasada) {
    const aviso = $('cb-ya-paso');
    const h2 = document.createElement('h2');
    h2.textContent = 'La Cabalgata de este año ya ha pasado';
    const p = document.createElement('p');
    p.textContent = 'Aquí pondremos la del año que viene en cuanto el Ateneo y el Ayuntamiento publiquen su recorrido.';
    aviso.append(h2, p);
    aviso.hidden = false;
  }
  if (pasada || (window.SeviIOS && window.SeviIOS.es)) $('cb-app').hidden = true;

  // --- Mapa ---
  let map = null;
  let yoMarca = null;
  const coords = C.linea.map(([lat, lon]) => [lon, lat]);
  const limites = () => coords.reduce(
    (b, c) => b.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0]));

  function montarMapa() {
    if (typeof maplibregl === 'undefined' || !coords.length) return;
    usarProtocoloTeselas();
    const oscuro = window.matchMedia('(prefers-color-scheme: dark)');
    map = new maplibregl.Map({
      container: 'map',
      style: sevitimeEstiloMapa(oscuro.matches),
      bounds: limites(),
      fitBoundsOptions: { padding: 28 },
      maxBounds: SEVITIME_PROVINCIA_BOUNDS,
      attributionControl: true,
      // Quieto para la rueda: está en una página que se desplaza.
      scrollZoom: false,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    vigilarTeselas(map);
    // Con «style.load» y no «load»: «load» espera a las teselas, y si no
    // llegan (mala conexión) el recorrido no salía nunca. La línea vale sola.
    const capas = () => {
      if (map.getSource('cabalgata')) return;
      map.addSource('cabalgata', {
        type: 'geojson',
        data: { type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: {} },
      });
      map.addLayer({
        id: 'cabalgata-borde', type: 'line', source: 'cabalgata',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 7 },
      });
      map.addLayer({
        id: 'cabalgata-linea', type: 'line', source: 'cabalgata',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#00897B', 'line-width': 4 },
      });
    };
    map.on('style.load', capas);
    oscuro.addEventListener('change', (e) => map.setStyle(sevitimeEstiloMapa(e.matches)));

    const salida = document.createElement('div');
    salida.setAttribute('aria-hidden', 'true');
    salida.style.cssText = 'width:22px;height:22px;border-radius:50%;background:#00897B;border:2px solid #fff;' +
      'display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px';
    salida.textContent = '▶';
    new maplibregl.Marker({ element: salida }).setLngLat(coords[0]).addTo(map);

    $('cb-mapa-ayuda').hidden = false;
    map.on('click', (e) => marcar(e.lngLat.lat, e.lngLat.lng));
  }

  // --- La calle más cercana ---
  // Si ya se sabe por dónde pasa cerca, el mensaje para compartir lo dice.
  let calleCerca = null;

  // Lo que comparten la ubicación y el punto tocado en el mapa.
  function señalar(lat, lon) {
    const { tramo, distancia } = C.masCercano(lat, lon);
    const hora = C.horaTexto(tramo.h);
    const cerca = distancia <= C.CERCA;
    calleCerca = cerca ? { calle: tramo.n, hora } : null;

    const i = C.DATOS.tramos.indexOf(tramo);
    document.querySelectorAll('#cb-lista li').forEach((li) => {
      li.classList.toggle('cb-mia', cerca && Number(li.dataset.i) === i);
    });

    if (map) {
      if (!yoMarca) {
        const punto = document.createElement('div');
        punto.setAttribute('aria-hidden', 'true');
        punto.style.cssText = 'width:16px;height:16px;border-radius:50%;background:#1E88E5;border:2px solid #fff';
        yoMarca = new maplibregl.Marker({ element: punto });
      }
      yoMarca.setLngLat([lon, lat]).addTo(map);
    }
    return { tramo, distancia, hora, cerca };
  }

  function enseñar(lat, lon) {
    const { tramo, distancia, hora, cerca } = señalar(lat, lon);
    $('cb-cerca-titulo').textContent = cerca
      ? 'Pasa cerca de ti hacia las ' + hora
      : 'Estás ' + C.textoDistancia(distancia) + ' del recorrido';
    $('cb-cerca-texto').textContent = cerca
      ? 'Por ' + tramo.n + ', ' + C.textoDistancia(distancia) + ' de donde estás.'
      : 'Lo más cerca es ' + tramo.n + ', hacia las ' + hora + '.';
    $('cb-cerca').hidden = false;
    if (map && cerca) map.fitBounds(limites().extend([lon, lat]), { padding: 28 });
  }

  // El punto tocado en el mapa. Se contesta junto al mapa, que es donde se
  // está mirando, y se quita la tarjeta de arriba para que no digan dos cosas.
  function marcar(lat, lon) {
    const { tramo, distancia, hora, cerca } = señalar(lat, lon);
    $('cb-mapa-ayuda').textContent = cerca
      ? 'Pasa hacia las ' + hora + ' por ' + tramo.n + ', ' + C.textoDistancia(distancia) + ' de ese punto.'
      : 'Ese punto está ' + C.textoDistancia(distancia) + ' del recorrido. Lo más cerca es ' +
        tramo.n + ', hacia las ' + hora + '.';
    $('cb-mapa-ayuda').classList.add('cb-respuesta');
    $('cb-cerca').hidden = true;
    $('aviso-ubicacion').hidden = true;
  }

  function sinUbicacion(texto) {
    boton.disabled = false;
    boton.textContent = '¿Cuándo pasa cerca de mí?';
    $('aviso-ubicacion').textContent = texto;
    $('aviso-ubicacion').hidden = false;
  }

  const boton = $('btn-ubicacion');
  const avisoPermiso = $('aviso-ubicacion').textContent;
  boton.addEventListener('click', () => {
    if (!navigator.geolocation) { $('aviso-ubicacion').hidden = false; return; }
    boton.disabled = true;
    boton.textContent = 'Buscando dónde estás…';
    navigator.geolocation.getCurrentPosition((pos) => {
      const { latitude, longitude, accuracy } = pos.coords;
      if (!C.ubicacionFiable(accuracy, C.masCercano(latitude, longitude).distancia)) {
        sinUbicacion('Tu navegador no sabe bien dónde estás. Es normal en un ordenador, que no tiene GPS. ' +
          'Toca en el mapa dónde la vas a ver, o busca tu calle en la lista.');
        return;
      }
      $('aviso-ubicacion').hidden = true;
      $('caja-ubicacion').hidden = true;
      enseñar(latitude, longitude);
    }, () => {
      sinUbicacion(avisoPermiso);
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 300000 });
  });

  // --- Compartir ---
  // Esta página se reparte por los grupos de la familia: en el móvil, la
  // hoja del sistema; en escritorio no existe, así que se copia.
  const ENLACE = 'https://sevitime.com/cabalgata/';
  function mensaje() {
    return (calleCerca
      ? 'La Cabalgata de Reyes pasa por ' + calleCerca.calle + ' hacia las ' + calleCerca.hora + ' el martes 5 de enero.'
      : 'Cabalgata de Reyes en Sevilla, martes 5 de enero desde las 16:00.') +
      ' Mira a qué hora pasa por tu calle: ' + ENLACE;
  }
  $('btn-compartir').addEventListener('click', async () => {
    const aviso = $('aviso-compartir');
    aviso.textContent = '';
    const texto = mensaje();
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Cabalgata de Reyes en Sevilla', text: texto });
        return;
      } catch (e) {
        // Cerrar la hoja no es un fallo: no se copia nada a escondidas.
        if (e && e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(texto);
      aviso.textContent = 'Copiado. Pégalo en el grupo que quieras.';
    } catch (_) {
      aviso.textContent = 'Copia este enlace: ' + ENLACE;
    }
  });

  montarMapa();
})();
