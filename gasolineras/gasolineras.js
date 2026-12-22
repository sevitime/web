// La página /gasolineras/: lo mismo que la pantalla de la app. Con tu
// ubicación, las de alrededor de la más barata a la más cara; sin ella, las
// de tu pueblo (la misma elección que en farmacias y tiendas). Lee la tabla
// `gasolineras` (lectura pública), que rellena cada hora la Edge Function
// `precios-carburantes` con los datos del Ministerio.
//
// Sin mapa, a diferencia de la app: aquí se llega desde Google con prisa, y
// la librería del mapa pesaría más que toda la página.
(function () {
  'use strict';

  const SUPABASE_URL = 'https://kdqiwhvtovafugpcrumf.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';
  const CLAVE_PUEBLO = 'sevitime_pueblo';
  const CLAVE_COMBUSTIBLE = 'sevitime_combustible';
  const G = window.SeviGasolineras;

  const estado = document.getElementById('estado');
  const lista = document.getElementById('lista');
  const caja = document.getElementById('caja-ubicacion');
  const boton = document.getElementById('btn-ubicacion');
  const aviso = document.getElementById('aviso-ubicacion');
  const cajaPueblo = document.getElementById('caja-pueblo');
  const select = document.getElementById('pueblo');
  const combustibles = document.getElementById('combustibles');
  const radios = document.getElementById('radios');
  const pie = document.getElementById('actualizado');

  let todas = [];
  let posicion = null;
  let radio = G.RADIOS[0];

  const leer = (k) => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } };
  let combustible = G.COMBUSTIBLES.some((c) => c.clave === leer(CLAVE_COMBUSTIBLE)) ? leer(CLAVE_COMBUSTIBLE) : 'g95';

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  function alMapa(g) {
    const ua = navigator.userAgent;
    const nombre = encodeURIComponent(G.rotuloLegible(g.rotulo));
    if (/Android/i.test(ua)) return 'geo:' + g.lat + ',' + g.lon + '?q=' + g.lat + ',' + g.lon + '(' + nombre + ')';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'https://maps.apple.com/?q=' + nombre + '&ll=' + g.lat + ',' + g.lon;
    return 'https://www.google.com/maps/dir/?api=1&destination=' + g.lat + ',' + g.lon;
  }

  // Botones de pastilla con aria-pressed: el combustible y el radio.
  function pastillas(contenedor, opciones, activa, alElegir) {
    contenedor.replaceChildren();
    for (const o of opciones) {
      const b = el('button', 'gs-pastilla', o.texto);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(o.valor === activa));
      b.addEventListener('click', () => alElegir(o.valor));
      contenedor.appendChild(b);
    }
  }

  function pintar() {
    pastillas(combustibles, G.COMBUSTIBLES.map((c) => ({ valor: c.clave, texto: c.corto })), combustible, (v) => {
      combustible = v; guardar(CLAVE_COMBUSTIBLE, v); pintar();
    });
    const pueblo = select.value;
    radios.hidden = !posicion;
    if (posicion) {
      pastillas(radios, G.RADIOS.map((r) => ({ valor: r, texto: r + ' km' })), radio, (v) => { radio = v; pintar(); });
    }
    lista.replaceChildren();
    if (!posicion && !pueblo) {
      estado.textContent = 'Elige tu municipio o deja que veamos dónde estás.';
      return;
    }
    const r = G.ordenadas(todas, combustible, posicion
      ? { origen: posicion, radioKm: radio }
      : { municipio: pueblo });
    const nombre = G.COMBUSTIBLES.find((c) => c.clave === combustible).largo;
    if (!r.lista.length) {
      estado.textContent = posicion
        ? 'No hay ninguna que venda ' + nombre + ' a menos de ' + r.radioKm + ' km.'
        : 'En ' + pueblo + ' no hay ninguna que venda ' + nombre + '.';
      return;
    }
    estado.textContent = (posicion ? 'A menos de ' + r.radioKm + ' km' : 'En ' + pueblo) +
      ', ' + r.lista.length + (r.lista.length === 1 ? ' gasolinera' : ' gasolineras') +
      ' con ' + nombre + (posicion && r.radioKm !== radio ? ' (a ' + radio + ' km había menos de tres)' : '') + '.';
    const { dia, minuto } = G.ahoraEnSevilla(new Date());
    const ol = el('ol', 'gs-lista');
    r.lista.forEach((x, i) => {
      const g = x.g;
      const li = el('li', 'gs-item' + (i === 0 ? ' gs-barata' : ''));
      const cab = el('div', 'gs-cab');
      const izq = el('div');
      izq.appendChild(el('p', 'gs-nombre', G.rotuloLegible(g.rotulo)));
      izq.appendChild(el('p', 'gs-dir', g.direccion + ' · ' + g.municipio));
      cab.appendChild(izq);
      const der = el('div', 'gs-precio-caja');
      der.appendChild(el('p', 'gs-precio', G.precioTexto(x.precio)));
      if (i === 0) der.appendChild(el('span', 'gs-marca', 'La más barata'));
      cab.appendChild(der);
      li.appendChild(cab);
      const abierta = G.abiertaEn(g.horario, dia, minuto);
      const meta = [
        x.metros != null ? G.distanciaTexto(x.metros) : null,
        G.abiertaSiempre(g.horario) ? 'Abierta 24 horas'
          : abierta === true ? 'Abierta ahora' : abierta === false ? 'Cerrada ahora' : null,
        g.horario && !G.abiertaSiempre(g.horario) ? 'Horario: ' + g.horario : null,
      ].filter(Boolean);
      if (meta.length) li.appendChild(el('p', 'gs-meta', meta.join(' · ')));
      const a = el('a', 'gs-accion', 'Cómo llegar');
      a.href = alMapa(g);
      a.rel = 'noopener';
      li.appendChild(a);
      ol.appendChild(li);
    });
    lista.appendChild(ol);
  }

  function cargar() {
    const url = SUPABASE_URL + '/rest/v1/gasolineras?select=id,rotulo,direccion,municipio,lat,lon,horario,g95,g98,diesel,diesel_premium,glp,precios_de&limit=2000';
    return fetch(url, { headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY } })
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  }

  const avisoPermiso = aviso.textContent;

  function pedirUbicacion() {
    if (!navigator.geolocation) return;
    boton.disabled = true;
    navigator.geolocation.getCurrentPosition((p) => {
      const lat = p.coords.latitude;
      const lon = p.coords.longitude;
      // En un PC sin GPS, el navegador estima la ubicación por red y puede
      // mandar Madrid o el nodo del operador. Buscar en 25 km alrededor de
      // allí no encontraba nada y parecía que la página estaba rota: se
      // dice qué pasa y se deja el municipio a mano. No se usa esa posición.
      if (!G.enLaProvincia(lat, lon)) {
        posicion = null;
        boton.disabled = false;
        const lejos = G.distanciaTexto(
          G.metrosEntre(lat, lon, G.SEVILLA.lat, G.SEVILLA.lon));
        aviso.textContent = 'Tu navegador te sitúa fuera de la provincia de ' +
          'Sevilla (' + lejos + ' de Sevilla). En un ordenador la ubicación ' +
          'por red no suele ser fiable: elige tu municipio arriba.';
        aviso.hidden = false;
        pintar();
        return;
      }
      // Dentro de la provincia también puede fallar en kilómetros.
      if (!(p.coords.accuracy <= 500)) {
        posicion = null;
        boton.disabled = false;
        aviso.textContent = 'Tu navegador no sabe bien dónde estás. Es normal en un ordenador, ' +
          'que no tiene GPS: elige tu municipio arriba.';
        aviso.hidden = false;
        pintar();
        return;
      }
      posicion = { lat, lon };
      caja.hidden = true;
      aviso.hidden = true;
      pintar();
    }, () => {
      boton.disabled = false;
      aviso.textContent = avisoPermiso;
      aviso.hidden = false;
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 300000 });
  }

  cargar().then((filas) => {
    todas = filas;
    const pueblos = [...new Set(filas.map((g) => g.municipio))].sort((a, b) => a.localeCompare(b, 'es'));
    for (const m of pueblos) {
      const op = el('option', null, m === 'Sevilla' ? 'Sevilla capital' : m);
      op.value = m;
      select.appendChild(op);
    }
    const guardado = leer(CLAVE_PUEBLO);
    if (pueblos.includes(guardado)) select.value = guardado;
    cajaPueblo.hidden = false;
    select.addEventListener('change', () => {
      guardar(CLAVE_PUEBLO, select.value);
      posicion = null;
      caja.hidden = false;
      boton.disabled = false;
      aviso.hidden = true;
      pintar();
    });
    const ultima = filas.reduce((a, g) => (g.precios_de > a ? g.precios_de : a), '');
    if (ultima) {
      pie.textContent = ', de las ' + new Date(ultima).toLocaleTimeString('es-ES',
        { timeZone: 'Europe/Madrid', hour: 'numeric', minute: '2-digit' });
    }
    pintar();
    // Si el permiso ya estaba dado, sin preguntar.
    if (navigator.permissions) {
      navigator.permissions.query({ name: 'geolocation' })
        .then((p) => { if (p.state === 'granted') pedirUbicacion(); })
        .catch(() => {});
    }
  }).catch(() => {
    estado.textContent = 'No hemos podido traer los precios. Mira la conexión y recarga la página.';
  });

  boton.addEventListener('click', pedirUbicacion);
})();
