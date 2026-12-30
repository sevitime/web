// El Pasaporte en la web: los sellos que llevas y los que te faltan.
//
// La gemela de `PassportScreen`. Lee `passport_stamps`, la misma tabla que
// sincroniza la app, así que un sello conseguido en el móvil sale aquí y al
// revés. El catálogo (nombres, colores, pistas y los trazados de los iconos)
// está en `sellos.js`, que se **genera** desde el repo de la app con
// `node tool/actualizar_sellos.mjs`: no hay dos listas que mantener.
//
// Los iconos son los mismos dibujos que el móvil, sacados de la fuente
// Material Icons del SDK de Flutter, y no emoji. En Rutas la web sí usa
// emoji, pero allí son doce y aquí son cincuenta en una rejilla: una
// rejilla de emoji al lado de unos candados no se lee como un pasaporte.
//
// Sellar también se hace desde la web desde el 5-nov-2026, en la ficha del
// sitio (`lugar/sellar.js`): estando allí y a pie, las reglas de la
// app (`reglas.js`). Esta página solo enseña la colección.
(function () {
  'use strict';

  const sb = () => window.SEVI && window.SEVI.sb;
  const $ = (id) => document.getElementById(id);
  const SELLOS = window.sevitimeSellos || [];
  const prefiereOscuro = window.matchMedia('(prefers-color-scheme: dark)');
  let map = null;
  let libreriasMapa = null;
  let marcadores = [];
  let popupAbierto = null;
  let conseguidosActual = null;

  // El de monumentos, para un sello que llegue sin trazado (ver el script
  // que genera `sellos.js`). Mismo criterio que `iconoDeSello` en la app.
  const ICONO_POR_DEFECTO = SELLOS.find((s) => s.id === 'casa_pilatos');

  const CANDADO = 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0' +
    ' 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zM9 6c0-1.66 1.34-3 3-3s3 1.34' +
    ' 3 3v2H9V6zm9 14H6V10h12v10zm-6-3c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2z';

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  function svg(d, tam) {
    const n = tam || 26;
    return '<svg width="' + n + '" height="' + n + '" viewBox="0 0 24 24" fill="currentColor" ' +
      'aria-hidden="true"><path d="' + d + '"/></svg>';
  }

  function cuando(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  // A la puerta, si el centro del sitio no lo es.
  function comoLlegar(sello) {
    const p = sello.puerta || sello;
    const a = el('a', 'pas-llegar', 'Cómo llegar');
    a.href = 'https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=' + p.lat + ',' + p.lon;
    a.target = '_blank';
    a.rel = 'noopener';
    a.setAttribute('aria-label', 'Cómo llegar a ' + sello.label);
    return a;
  }

  function tarjeta(sello, fecha) {
    const li = el('li', 'pas-sello' + (fecha ? '' : ' falta'));

    const ico = el('div', 'pas-ico');
    if (fecha) {
      ico.style.background = sello.color;
      ico.innerHTML = svg(sello.d || (ICONO_POR_DEFECTO && ICONO_POR_DEFECTO.d) || '');
    } else {
      // Un candado dice «te falta» sin tener que leer nada.
      ico.innerHTML = svg(CANDADO);
    }
    li.appendChild(ico);

    li.appendChild(el('span', 'pas-nombre', sello.label));
    if (fecha) {
      li.appendChild(el('span', 'pas-cuando', 'Sellado el ' + cuando(fecha)));
    } else if (sello.hint) {
      li.appendChild(el('span', 'pas-pista', sello.hint));
    }
    if (!fecha && sello.lat != null) li.appendChild(comoLlegar(sello));
    return li;
  }

  // Los mismos grupos que `GrupoSellos` en la app. Las primeras veces valen en
  // cualquier sitio de la provincia, y por eso no son de la capital.
  const GRUPOS = [['primeras', 'Primeras veces'], ['sevilla', 'En Sevilla'], ['provincia', 'Por la provincia']];
  const grupoDe = (s) => (s.lat == null ? 'primeras' : s.provincia ? 'provincia' : 'sevilla');

  function pintar(conseguidos, user) {
    const rejilla = $('rejilla');
    const faltan = $('faltan');
    const aviso = $('aviso');
    rejilla.textContent = '';
    conseguidosActual = conseguidos;

    const total = SELLOS.length;
    const cuantos = conseguidos ? Object.keys(conseguidos).length : 0;

    if (!user) {
      faltan.textContent = total + ' sellos por conseguir';
      $('relleno').style.width = '0';
    } else if (conseguidos === null) {
      faltan.textContent = 'No se han podido leer tus sellos ahora mismo';
      $('relleno').style.width = '0';
    } else if (SELLOS.every((s) => conseguidos[s.id])) {
      faltan.textContent = '🎉 ¡Colección completa!';
      faltan.classList.add('completo');
      $('relleno').style.width = '100%';
    } else if (SELLOS.every((s) => grupoDe(s) !== 'sevilla' || conseguidos[s.id])) {
      faltan.textContent = '¡Sevilla completa! Te quedan ' + (total - cuantos);
      $('relleno').style.width = Math.round((cuantos / total) * 100) + '%';
    } else {
      faltan.textContent = (total - cuantos) + ' sellos por conseguir';
      $('relleno').style.width = Math.round((cuantos / total) * 100) + '%';
    }

    // Cada grupo con su cuenta: se puede completar uno sin los otros. Dentro,
    // los conseguidos primero y los que faltan después, como en la app: lo
    // tuyo delante y lo que te queda detrás, que es lo que invita a seguir.
    for (const [cual, nombre] of GRUPOS) {
      const grupo = SELLOS.filter((s) => grupoDe(s) === cual);
      const hechos = grupo.filter((s) => conseguidos && conseguidos[s.id]);
      const pendientes = grupo.filter((s) => !conseguidos || !conseguidos[s.id]);
      const titulo = el('h2', 'pas-grupo', nombre);
      titulo.appendChild(el('span', null, conseguidos
        ? 'Llevas ' + hechos.length + ' de ' + grupo.length
        : grupo.length + ' sellos'));
      const lista = el('ul', 'pas-rejilla');
      hechos.forEach((s) => lista.appendChild(tarjeta(s, conseguidos[s.id])));
      pendientes.forEach((s) => lista.appendChild(tarjeta(s, null)));
      rejilla.append(titulo, lista);
    }

    aviso.hidden = false;
    aviso.textContent = '';
    if (!user) {
      aviso.appendChild(el('strong', null, 'Entra con Google para ver tus sellos. '));
      aviso.appendChild(document.createTextNode(
        'Son los mismos que los del móvil: la cuenta es la misma.'));
    } else {
      aviso.appendChild(el('strong', null, 'Los sellos se consiguen yendo. '));
      aviso.appendChild(document.createTextNode(
        'Abre la ficha de uno de estos sitios estando allí y pulsa «Sellar». ' +
        'Vale desde aquí o desde la app: es el mismo pasaporte.'));
    }
    if (map && map.loaded && map.loaded()) pintarMarcadores();
  }

  // --- Mapa de sellos -----------------------------------------------------

  function cargarLibreriasMapa() {
    if (!libreriasMapa) {
      const hoja = document.createElement('link');
      hoja.rel = 'stylesheet';
      hoja.href = '/libs/maplibre-gl.css';
      document.head.appendChild(hoja);
      libreriasMapa = ['/libs/maplibre-gl.js', '/libs/pmtiles.js', '/mapa/estilo-mapa.js']
        .reduce(function (antes, src) {
          return antes.then(function () {
            return new Promise(function (bien, mal) {
              const s = document.createElement('script');
              s.src = src;
              s.onload = bien;
              s.onerror = mal;
              document.head.appendChild(s);
            });
          });
        }, Promise.resolve());
      libreriasMapa.catch(function () { libreriasMapa = null; });
    }
    return libreriasMapa;
  }

  function crearMapa() {
    if (map || !window.maplibregl || !window.sevitimeEstiloMapa) return;
    usarProtocoloTeselas();
    const S = (window.sevitimeLugares && window.sevitimeLugares.SEVILLA) || { lat: 37.3891, lon: -5.9845 };
    map = new maplibregl.Map({
      container: 'mapa-sellos',
      style: sevitimeEstiloMapa(prefiereOscuro.matches),
      center: [S.lon, S.lat],
      zoom: 13,
      minZoom: 8,
      maxBounds: SEVITIME_PROVINCIA_BOUNDS,
      attributionControl: true,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    vigilarTeselas(map);
    map.on('load', function () {
      const cargando = $('mapa-cargando');
      if (cargando) cargando.hidden = true;
      pintarMarcadores();
    });
    map.on('zoomend', pintarMarcadores);
    map.on('moveend', pintarMarcadores);
    prefiereOscuro.addEventListener('change', function (e) {
      if (map) map.setStyle(sevitimeEstiloMapa(e.matches));
    });
  }

  function pedirMapa() {
    cargarLibreriasMapa().then(crearMapa).catch(function () {
      const c = $('mapa-cargando');
      if (c) c.textContent = 'No se ha podido cargar el mapa. Los sellos siguen en la lista de abajo.';
    });
  }

  function crearMarcadorSuelto(s, lat, lon, punto) {
    const hecho = !!(conseguidosActual && conseguidosActual[s.id]);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pas-marcador' + (hecho ? ' hecho' : '');
    b.style.setProperty('--color', s.color || '#00897B');
    b.setAttribute('aria-label', s.label + (hecho ? ', sellado' : ', por conseguir'));
    b.title = s.label + (hecho ? ' · sellado' : ' · por conseguir');
    const d = s.d || (ICONO_POR_DEFECTO && ICONO_POR_DEFECTO.d) || '';
    const circulo = document.createElement('span');
    circulo.className = 'pas-marcador-circulo';
    circulo.innerHTML = svg(d, 17);
    b.appendChild(circulo);
    b.addEventListener('click', function (ev) {
      ev.stopPropagation();
      abrirPopupMapa(s, hecho, hecho ? conseguidosActual[s.id] : null);
    });
    marcadores.push(new maplibregl.Marker({ element: b, anchor: 'center' })
      .setLngLat([lon, lat]).addTo(map));
  }

  function crearMarcadorGrupo(grupo, lat, lon) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pas-marcador pas-marcador-grupo';
    const cuantos = grupo.length;
    const todos = grupo.every(function (s) {
      return !!(conseguidosActual && conseguidosActual[s.id]);
    });
    if (todos) b.classList.add('hecho');
    b.setAttribute('aria-label', cuantos + ' sellos juntos: ' +
      grupo.map(function (s) { return s.label; }).join(', ') + '. Acercar');
    b.title = cuantos + ' sellos aquí · pulsa para acercar';
    const circulo = document.createElement('span');
    circulo.className = 'pas-marcador-circulo';
    circulo.textContent = String(cuantos);
    b.appendChild(circulo);
    b.addEventListener('click', function (ev) {
      ev.stopPropagation();
      const destino = Math.min(18, Math.max(map.getZoom() + 2, 16));
      map.easeTo({ center: [lon, lat], zoom: destino });
    });
    marcadores.push(new maplibregl.Marker({ element: b, anchor: 'center' })
      .setLngLat([lon, lat]).addTo(map));
  }

  // Los monumentos del centro están a pocos metros y sus botones se pisaban
  // (Lighthouse: target-size). A este zoom se agrupan por cercanía en píxeles
  // y el grupo se abre al acercarse; el que está solo enseña su icono.
  function pintarMarcadores() {
    if (!map || !window.maplibregl) return;
    marcadores.forEach(function (m) { m.remove(); });
    marcadores = [];
    const sellos = SELLOS.filter(function (s) { return s.lat != null && s.lon != null; });
    const grupos = [];
    sellos.forEach(function (s) {
      const p = map.project([s.lon, s.lat]);
      let mejor = null;
      let mejorD = 64;
      for (const g of grupos) {
        const d = Math.hypot(g.px.x - p.x, g.px.y - p.y);
        if (d < mejorD) { mejor = g; mejorD = d; }
      }
      if (mejor) {
        mejor.items.push(s);
        mejor.px = { x: (mejor.px.x * (mejor.items.length - 1) + p.x) / mejor.items.length,
          y: (mejor.px.y * (mejor.items.length - 1) + p.y) / mejor.items.length };
      } else {
        grupos.push({ items: [s], px: { x: p.x, y: p.y } });
      }
    });
    grupos.forEach(function (g) {
      const centro = map.unproject([g.px.x, g.px.y]);
      if (g.items.length === 1) {
        crearMarcadorSuelto(g.items[0], centro.lat, centro.lng, g.px);
      } else {
        crearMarcadorGrupo(g.items, centro.lat, centro.lng);
      }
    });
  }

  function abrirPopupMapa(s, hecho, fecha) {
    if (!map) return;
    if (popupAbierto) { popupAbierto.remove(); popupAbierto = null; }
    const caja = document.createElement('div');
    caja.className = 'pas-popup';
    caja.appendChild(el('strong', null, s.label));
    const estado = el('div', 'pas-popup-estado ' + (hecho ? 'hecho' : 'falta'),
      hecho ? 'Sellado el ' + cuando(fecha) : 'Por conseguir');
    caja.appendChild(estado);
    if (s.hint) caja.appendChild(el('p', 'pas-popup-pista', s.hint));
    caja.appendChild(comoLlegar(s));
    popupAbierto = new maplibregl.Popup({ offset: 18, closeButton: true, maxWidth: '260px' })
      .setLngLat([s.lon, s.lat])
      .setDOMContent(caja)
      .addTo(map);
    popupAbierto.on('close', function () { popupAbierto = null; });
  }

  async function cargar(user) {
    try {
      const { data, error } = await sb()
        .from('passport_stamps')
        .select('stamp_id, collected_at')
        .eq('user_id', user.id);
      if (error) throw error;
      const mapa = {};
      (data || []).forEach((f) => { mapa[f.stamp_id] = f.collected_at; });
      return mapa;
    } catch (_) {
      return null;   // null = no se ha podido leer, distinto de «ninguno»
    }
  }

  // El «¿cómo funciona?» del carné, que en la app es una hoja. Aquí se
  // despliega en el sitio: son tres frases, no hace falta tapar la pantalla.
  const boton = $('como');
  boton.addEventListener('click', function () {
    const pasos = $('pasos');
    const abierto = !pasos.hidden;
    pasos.hidden = abierto;
    boton.setAttribute('aria-expanded', String(!abierto));
  });

  async function cambioDeSesion(user) {
    if (!user) { pintar(null, null); return; }
    pintar(await cargar(user), user);
  }

  window.SEVI.onAuth.push(cambioDeSesion);
  const cliente = sb();
  if (cliente) {
    cliente.auth.getSession()
      .then((r) => cambioDeSesion(r && r.data && r.data.session ? r.data.session.user : null))
      .catch(() => cambioDeSesion(null));
  } else if (!haySesionGuardada()) {
    cambioDeSesion(null);
  }

  if (document.readyState === 'complete') setTimeout(pedirMapa, 0);
  else window.addEventListener('load', function () { setTimeout(pedirMapa, 0); });

  function haySesionGuardada() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const clave = localStorage.key(i);
        if (clave && clave.indexOf('sb-') === 0 && clave.indexOf('-auth-token') !== -1) {
          return true;
        }
      }
    } catch (_) { /* almacenamiento bloqueado */ }
    return false;
  }
})();
