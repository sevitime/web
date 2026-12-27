// Farmacias de guardia de la provincia de Sevilla, ahora mismo (6-dic-2026;
// los pueblos, desde el 8-dic). Lo mismo que la pantalla /farmacias-guardia
// de la app: con tu ubicación, las abiertas de toda la provincia, la más
// cercana arriba; sin ella, las de tu pueblo, que se elige una vez y se
// recuerda (la misma elección que en /tiendas-festivos/).
//
// Lee la vista `farmacias_guardia_todas` (lectura pública: la capital y los
// pueblos), que rellena cada día el workflow «Farmacias de guardia» del repo
// de la app desde los PDF del Colegio Oficial de Farmacéuticos. Cada pueblo
// trae su horario; la regla y el corte de la dirección están en guardias.js,
// con los mismos casos que la app.
//
// La ubicación solo se pide al tocar el botón; si ya estaba concedida, se
// usa sin preguntar.
(function () {
  'use strict';

  const SUPABASE_URL = 'https://kdqiwhvtovafugpcrumf.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';
  const COLEGIO = 'https://www.farmaceuticosdesevilla.es/ciudadanos/utilidades/localizador-de-farmacias/';
  const CLAVE_PUEBLO = 'sevitime_pueblo';
  // Con ubicación sale toda la provincia por cercanía: pasada la docena ya
  // están en otro pueblo.
  const PRIMERAS = 12;
  const POR_PAGINA = 1000;
  const G = window.SeviGuardias;

  const estado = document.getElementById('estado');
  const subtitulo = document.getElementById('subtitulo');
  const lista = document.getElementById('lista');
  const caja = document.getElementById('caja-ubicacion');
  const boton = document.getElementById('btn-ubicacion');
  const cajaPueblo = document.getElementById('caja-pueblo');
  const select = document.getElementById('pueblo');

  let todas = [];
  let posicion = null;

  // En la página de un pueblo (/farmacias-de-guardia/dos-hermanas/, que
  // escribe tool/generar_farmacias.mjs) solo cuenta ese pueblo: sin
  // desplegable, y con ubicación, sus farmacias por cercanía.
  const fijo = document.getElementById('contenido').dataset.pueblo || '';

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  function leerPueblo() {
    try { return localStorage.getItem(CLAVE_PUEBLO) || ''; } catch (e) { return ''; }
  }
  function guardarPueblo(m) {
    try { if (m) localStorage.setItem(CLAVE_PUEBLO, m); } catch (e) { /* sin almacenamiento */ }
  }

  function distancia(m) {
    if (m < 1000) return 'a ' + Math.max(10, Math.round(m / 10) * 10) + ' m';
    return 'a ' + (m / 1000).toFixed(1).replace('.', ',') + ' km';
  }

  function alMapa(f) {
    const ua = navigator.userAgent;
    const nombre = encodeURIComponent('Farmacia, ' + G.calle(f.direccion));
    if (f.lat == null || f.lon == null) {
      // Sin coordenadas, el mapa busca la calle en su pueblo.
      return 'https://www.google.com/maps/search/?api=1&query=' +
        encodeURIComponent(G.calle(f.direccion) + ', ' + (f.municipio || 'Sevilla'));
    }
    if (/Android/i.test(ua)) return 'geo:' + f.lat + ',' + f.lon + '?q=' + f.lat + ',' + f.lon + '(' + nombre + ')';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'https://maps.apple.com/?q=' + nombre + '&ll=' + f.lat + ',' + f.lon;
    return 'https://www.google.com/maps/search/?api=1&query=' + f.lat + ',' + f.lon;
  }

  function fila(f, i, ahora, conPueblo) {
    const li = el('li', 'fg-item');
    const cercana = posicion && i === 0 && f.lat != null;
    if (cercana) li.classList.add('fg-cercana');

    if (cercana) li.appendChild(el('span', 'fg-marca', 'La más cercana'));
    li.appendChild(el('h2', 'fg-calle', G.calle(f.direccion)));
    const ind = G.indicaciones(f.direccion);
    if (ind) li.appendChild(el('p', 'fg-indicaciones', ind));

    const meta = [];
    if (conPueblo && f.municipio && f.municipio !== 'Sevilla') meta.push(f.municipio);
    if (f.zona) meta.push(f.zona);
    if (f.nota) meta.push(f.nota.replace(/\.$/, ''));
    else meta.push(G.textoHastaDe(f, ahora));
    if (posicion && f.lat != null) meta.push(distancia(G.metros(posicion.lat, posicion.lon, f.lat, f.lon)));
    li.appendChild(el('p', 'fg-meta', meta.join(' · ')));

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

  function aviso(texto) {
    lista.appendChild(el('p', 'fg-estado', texto));
  }

  function pintar() {
    const ahora = new Date();
    lista.textContent = '';
    const abiertas = G.deGuardiaEn(todas, ahora);
    if (abiertas.length === 0) {
      sinDatos('Todavía no tenemos la guardia de esta semana.');
      return;
    }
    estado.hidden = true;

    let vistas;
    if (fijo) {
      cajaPueblo.hidden = true;
      caja.hidden = !!posicion;
      const delPueblo = abiertas.filter((f) => (f.municipio || 'Sevilla') === fijo);
      if (!delPueblo.length) {
        aviso('Ahora mismo no tenemos ninguna de guardia en ' + fijo +
          '. Puede que la de esta franja sea la de un pueblo vecino: mira las de toda la provincia o el calendario del Colegio.');
        return;
      }
      dibujar(posicion ? G.ordenar(delPueblo, posicion.lat, posicion.lon) : G.ordenar(delPueblo), ahora, false);
      return;
    }
    if (posicion) {
      // Con ubicación: toda la provincia, por cercanía.
      cajaPueblo.hidden = true;
      caja.hidden = true;
      const ordenadas = G.ordenar(abiertas, posicion.lat, posicion.lon);
      vistas = ordenadas.slice(0, PRIMERAS);
      if (ordenadas.length > PRIMERAS) {
        aviso('Son las ' + PRIMERAS + ' más cercanas de las ' + ordenadas.length +
          ' de guardia que hay ahora en la provincia.');
      }
      dibujar(vistas, ahora, true);
      return;
    }

    // Sin ubicación: las de tu pueblo. Sin pueblo, se pregunta, sin dar la
    // capital por hecha.
    cajaPueblo.hidden = false;
    caja.hidden = false;
    const pueblo = select.value;
    if (!pueblo) {
      aviso('¿Dónde estás? Elige tu municipio o usa tu ubicación. Lo recordamos para la próxima vez.');
      return;
    }
    vistas = G.ordenar(abiertas.filter((f) => (f.municipio || 'Sevilla') === pueblo));
    if (!vistas.length) {
      aviso('Ahora mismo no tenemos ninguna de guardia en ' + G.nombreDePueblo(pueblo) +
        '. Puede que la de esta franja sea la de un pueblo vecino: mira el calendario del Colegio.');
      return;
    }
    dibujar(vistas, ahora, false);
  }

  function dibujar(vistas, ahora, conPueblo) {
    const ul = el('ul', 'fg-lista');
    vistas.forEach(function (f, i) { ul.appendChild(fila(f, i, ahora, conPueblo)); });
    lista.appendChild(ul);
  }

  function sinDatos(texto) {
    lista.textContent = '';
    estado.hidden = false;
    estado.textContent = texto + ' ';
    const a = el('a', null, 'Ver el calendario del Colegio');
    a.href = COLEGIO; a.rel = 'noopener'; a.target = '_blank';
    estado.appendChild(a);
    caja.hidden = true;
    cajaPueblo.hidden = true;
  }

  function rellenarPueblos() {
    const actual = select.value || leerPueblo();
    while (select.options.length > 1) select.remove(1);
    G.pueblosDeGuardia(todas).forEach(function (m) {
      const op = document.createElement('option');
      op.value = m;
      op.textContent = G.nombreDePueblo(m);
      select.appendChild(op);
    });
    if (Array.prototype.some.call(select.options, (o) => o.value === actual)) select.value = actual;
  }

  // La vista pasa del millar en tres semanas: se pide por páginas.
  function pedir(semanas, desde) {
    const url = SUPABASE_URL + '/rest/v1/farmacias_guardia_todas' +
      '?select=semana,franja,zona,dias,direccion,telefono,nota,lat,lon,orden,municipio,abre,cierra' +
      '&semana=in.(' + semanas + ')&order=fuente,semana,orden' +
      '&limit=' + POR_PAGINA + '&offset=' + desde;
    return fetch(url, { headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (filas) {
        if (filas.length < POR_PAGINA) return filas;
        return pedir(semanas, desde + POR_PAGINA).then((mas) => filas.concat(mas));
      });
  }

  function cargar() {
    const momento = G.momentoGuardia(new Date());
    subtitulo.textContent = G.textoFranja(momento);
    pedir(G.semanasAPedir(momento).join(','), 0)
      .then(function (filas) {
        todas = filas;
        rellenarPueblos();
        pintar();
      })
      .catch(function () {
        sinDatos('No se han podido cargar las farmacias. Prueba otra vez en un momento o mira el calendario del Colegio.');
      })
      // Con lista o sin ella, ya puede salir lo de debajo.
      .then(function () { document.getElementById('contenido').classList.add('cargada'); });
  }

  // Un PC no tiene GPS: el navegador estima dónde está por la conexión y puede
  // fallar en kilómetros. Con más de estos metros de error, no se usa.
  const ERROR_MAXIMO = 500;

  const avisoUbicacion = document.getElementById('aviso-ubicacion');
  const avisoPermiso = avisoUbicacion.textContent;
  function sinUbicacion(texto) {
    boton.disabled = false;
    boton.textContent = 'Ver la más cercana';
    avisoUbicacion.textContent = texto;
    avisoUbicacion.hidden = false;
  }

  function ubicar() {
    if (!navigator.geolocation) return;
    boton.disabled = true;
    boton.textContent = 'Buscando tu ubicación…';
    navigator.geolocation.getCurrentPosition(
      function (p) {
        if (!(p.coords.accuracy <= ERROR_MAXIMO)) {
          // Mandaría a una farmacia que no es la más cercana.
          sinUbicacion('Tu navegador no sabe bien dónde estás. Es normal en un ordenador, que no tiene GPS. ' +
            (fijo ? 'Salen todas las de ' + fijo + ', sin ordenar por cercanía.' : 'Elige tu municipio y salen las suyas.'));
          return;
        }
        avisoUbicacion.hidden = true;
        posicion = { lat: p.coords.latitude, lon: p.coords.longitude };
        if (todas.length) pintar();
      },
      function () { sinUbicacion(avisoPermiso); },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  select.addEventListener('change', function () {
    guardarPueblo(select.value);
    pintar();
  });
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
