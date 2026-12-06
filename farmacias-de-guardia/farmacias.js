// Farmacias de guardia de Sevilla capital, ahora mismo (6-dic-2026). Lo mismo
// que la pantalla /farmacias-guardia de la app: las abiertas en esta franja,
// la más cercana arriba si se sabe dónde estás, con llamar y cómo llegar.
//
// Lee la tabla `farmacias_guardia` (lectura pública), que rellena cada día
// el workflow «Farmacias de guardia» del repo de la app desde el PDF del
// Colegio Oficial de Farmacéuticos. La regla de franjas y el corte de la
// dirección están en guardias.js, con los mismos casos que la app.
//
// La ubicación solo se pide al tocar el botón; si ya estaba concedida, se
// usa sin preguntar.
(function () {
  'use strict';

  const SUPABASE_URL = 'https://kdqiwhvtovafugpcrumf.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';
  const COLEGIO = 'https://www.farmaceuticosdesevilla.es/ciudadanos/utilidades/localizador-de-farmacias/';
  const G = window.SeviGuardias;

  const estado = document.getElementById('estado');
  const subtitulo = document.getElementById('subtitulo');
  const lista = document.getElementById('lista');
  const caja = document.getElementById('caja-ubicacion');
  const boton = document.getElementById('btn-ubicacion');

  let abiertas = [];
  let posicion = null;

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  function distancia(m) {
    if (m < 1000) return 'a ' + Math.max(10, Math.round(m / 10) * 10) + ' m';
    return 'a ' + (m / 1000).toFixed(1).replace('.', ',') + ' km';
  }

  function alMapa(f) {
    const ua = navigator.userAgent;
    const nombre = encodeURIComponent('Farmacia, ' + G.calle(f.direccion));
    if (f.lat == null || f.lon == null) {
      return 'https://www.google.com/maps/search/?api=1&query=' +
        encodeURIComponent(G.calle(f.direccion) + ', Sevilla');
    }
    if (/Android/i.test(ua)) return 'geo:' + f.lat + ',' + f.lon + '?q=' + f.lat + ',' + f.lon + '(' + nombre + ')';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'https://maps.apple.com/?q=' + nombre + '&ll=' + f.lat + ',' + f.lon;
    return 'https://www.google.com/maps/search/?api=1&query=' + f.lat + ',' + f.lon;
  }

  function fila(f, i) {
    const li = el('li', 'fg-item');
    const cercana = posicion && i === 0 && f.lat != null;
    if (cercana) li.classList.add('fg-cercana');

    if (cercana) li.appendChild(el('span', 'fg-marca', 'La más cercana'));
    li.appendChild(el('h2', 'fg-calle', G.calle(f.direccion)));
    const ind = G.indicaciones(f.direccion);
    if (ind) li.appendChild(el('p', 'fg-indicaciones', ind));

    const meta = [];
    if (f.zona) meta.push(f.zona);
    if (f.nota) meta.push(f.nota);
    if (posicion && f.lat != null) meta.push(distancia(G.metros(posicion.lat, posicion.lon, f.lat, f.lon)));
    if (meta.length) li.appendChild(el('p', 'fg-meta', meta.join(' · ')));

    const acciones = el('div', 'fg-acciones');
    if (f.telefono) {
      const tel = el('a', 'fg-accion', 'Llamar · ' + G.telefonoLegible(f.telefono));
      tel.href = 'tel:' + f.telefono;
      acciones.appendChild(tel);
    }
    const ir = el('a', 'fg-accion', 'Cómo llegar');
    ir.href = alMapa(f);
    ir.rel = 'noopener';
    if (/^https:/.test(ir.href)) ir.target = '_blank';
    acciones.appendChild(ir);
    li.appendChild(acciones);
    return li;
  }

  function pintar() {
    lista.textContent = '';
    const ordenadas = G.ordenar(abiertas, posicion && posicion.lat, posicion && posicion.lon);
    const ul = el('ul', 'fg-lista');
    ordenadas.forEach(function (f, i) { ul.appendChild(fila(f, i)); });
    lista.appendChild(ul);
  }

  function sinDatos(texto) {
    estado.hidden = false;
    estado.textContent = texto + ' ';
    const a = el('a', null, 'Ver el calendario del Colegio');
    a.href = COLEGIO; a.rel = 'noopener'; a.target = '_blank';
    estado.appendChild(a);
    caja.hidden = true;
  }

  function cargar() {
    const momento = G.momentoGuardia(new Date());
    subtitulo.textContent = G.textoFranja(momento);
    const semanas = G.semanasAPedir(momento).join(',');
    fetch(SUPABASE_URL + '/rest/v1/farmacias_guardia?select=semana,franja,zona,dias,direccion,telefono,nota,lat,lon,orden' +
      '&semana=in.(' + semanas + ')&order=orden', {
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY },
    })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (filas) {
        abiertas = G.deGuardiaEn(filas, momento);
        if (abiertas.length === 0) {
          sinDatos('Todavía no tenemos la guardia de esta semana.');
          return;
        }
        estado.hidden = true;
        caja.hidden = !!posicion;
        pintar();
      })
      .catch(function () {
        sinDatos('No se han podido cargar las farmacias. Prueba otra vez en un momento o mira el calendario del Colegio.');
      });
  }

  function ubicar() {
    if (!navigator.geolocation) return;
    boton.disabled = true;
    boton.textContent = 'Buscando tu ubicación…';
    navigator.geolocation.getCurrentPosition(
      function (p) {
        posicion = { lat: p.coords.latitude, lon: p.coords.longitude };
        caja.hidden = true;
        if (abiertas.length) pintar();
      },
      function () {
        boton.disabled = false;
        boton.textContent = 'Ver la más cercana';
        const aviso = document.getElementById('aviso-ubicacion');
        aviso.hidden = false;
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  boton.addEventListener('click', ubicar);
  if (navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: 'geolocation' })
      .then(function (p) { if (p.state === 'granted') ubicar(); })
      .catch(function () {});
  }

  cargar();
  // Quien deja la página abierta pasa de una franja a otra (a las 22:00 o
  // a las 9:30): al volver a ella se pide otra vez.
  let ultima = Date.now();
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && Date.now() - ultima > 5 * 60000) {
      ultima = Date.now();
      cargar();
    }
  });
})();
