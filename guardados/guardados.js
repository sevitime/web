// Tus guardados en la web: favoritos, «quiero ir» y «ya he ido».
//
// La gemela de `GuardadosScreen` en la app, con sus tres pestañas, sus
// palabras y sus mismos mensajes cuando no hay nada. Lee **las mismas tablas**
// que la app, así que esto y lo que ves tras el avatar en el móvil son la
// misma lista: con sesión, el `device_id` es tu `auth.uid()` en los dos.
//
// Aquí **hace falta sesión**, y en la app no. Es lo mismo que pasa al guardar
// (ver `lugar/guardar.js`): un guardado anónimo en un navegador se queda atado
// a ese navegador y nadie lo vuelve a ver.
//
// Lo que se pinta sale de `place_json`, que es la foto del sitio que se
// guardó. **No se vuelve a pedir la foto diaria**: son 360 KB para una lista
// de diez sitios, y el nombre que se guardó es el que la persona reconoce.
// Por eso un sitio que haya cambiado de nombre en OSM sale aquí con el de
// antes, igual que en la app.
(function () {
  'use strict';

  const sb = () => window.SEVI && window.SEVI.sb;

  const PESTANAS = [
    {
      id: 'favoritos',
      tabla: 'user_favorites',
      fecha: 'updated_at',
      etiqueta: 'Favoritos',
      emoji: '♥',
      vacioTitulo: 'Aún no tienes favoritos',
      vacioTexto: 'Pulsa el corazón en cualquier sitio para guardarlo aquí.',
    },
    {
      id: 'pendientes',
      tabla: 'user_pendientes',
      fecha: 'updated_at',
      etiqueta: 'Quiero ir',
      emoji: '🔖',
      vacioTitulo: 'Aún no tienes pendientes',
      vacioTexto: 'Marca sitios que quieres visitar pulsando «Quiero ir» en su ficha.',
    },
    {
      id: 'visitas',
      tabla: 'user_visitas',
      fecha: 'visited_at',
      etiqueta: 'Ya he ido',
      emoji: '✓',
      vacioTitulo: 'Aún no has visitado ningún sitio',
      vacioTexto: 'Pulsa «Ya he ido» en la ficha de cualquier lugar.',
    },
    {
      id: 'eventos',
      tabla: 'user_eventos',
      etiqueta: 'Eventos',
      emoji: '📅',
      vacioTitulo: 'No tienes eventos próximos guardados',
      vacioTexto: 'Pulsa «Guardar» en un evento para tenerlo aquí. Cuando termina, se quita solo.',
      ir: ['Ver los eventos', '/eventos/'],
    },
  ];

  const $ = (id) => document.getElementById(id);
  let usuario = null;
  let activa = PESTANAS[0].id;
  let orden = 'recientes';
  let punto = null;    // dónde está quien mira, si lo ha dicho
  let mapa = null;     // { map, marcas } cuando se ha abierto
  let mapaAbierto = false;
  const listas = {};   // id de pestaña -> filas, o null si no se ha pedido

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  function pestanaDe(id) {
    return PESTANAS.find(function (p) { return p.id === id; });
  }

  function entrar() {
    const ir = function () {
      sb().auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin + window.location.pathname },
      });
    };
    if (sb()) ir();
    else if (window.SEVI && window.SEVI.conSupabase) window.SEVI.conSupabase(ir);
  }

  // --- Datos ---------------------------------------------------------------

  async function cargar(p) {
    if (!usuario) return [];
    try {
      const { data, error } = await sb()
        .from(p.tabla)
        .select('place_key, place_name, place_json, ' + p.fecha)
        .eq('device_id', usuario.id)
        .order(p.fecha, { ascending: false });
      if (error) throw error;
      return data || [];
    } catch (_) {
      return null;   // null = no se ha podido leer, distinto de «no hay nada»
    }
  }

  // Los eventos se guardan por nombre, como en la app; el resto sale de la
  // agenda de hoy (22 KB), que se pide solo si hay alguno. Así, si cambian la
  // fecha se ve la nueva, y una obra con varias funciones enseña la próxima.
  const AGENDA = 'https://kdqiwhvtovafugpcrumf.supabase.co/storage/v1/object/public/snapshots/eventos-sevilla.json';

  // La gemela de `eventosGuardados` (eventos_guardados_provider.dart).
  function eventosGuardados(agenda, nombres, ahora) {
    const vistos = new Set();
    return agenda
      .filter(function (e) {
        return nombres.has(e.nombre.trim()) && !window.SeviSecciones.terminado(e, ahora);
      })
      .sort(function (a, b) { return new Date(a.inicio) - new Date(b.inicio); })
      .filter(function (e) {
        const n = e.nombre.trim();
        return !vistos.has(n) && vistos.add(n);
      });
  }

  async function cargarEventos() {
    if (!usuario) return [];
    try {
      const { data, error } = await sb().from('user_eventos').select('nombre');
      if (error) throw error;
      if (!data || !data.length) return [];
      const pedir = function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); };
      const [agenda, indice] = await Promise.all([
        pedir(AGENDA), pedir('/evento/indice.json').catch(function () { return {}; }),
      ]);
      const nombres = new Set(data.map(function (f) { return f.nombre; }));
      return eventosGuardados(agenda.events || [], nombres, Date.now()).map(function (e) {
        const clave = window.SeviClave.claveEvento(e);
        return {
          place_key: e.nombre.trim(), evento: e,
          enlace: indice[clave] ? '/evento/' + indice[clave] + '/' : '/eventos/?e=' + encodeURIComponent(clave),
        };
      });
    } catch (_) {
      return null;
    }
  }

  async function quitar(p, fila, tarjeta) {
    try {
      const { error } = p.id === 'eventos'
        ? await sb().from(p.tabla).delete().eq('user_id', usuario.id).eq('nombre', fila.place_key)
        : await sb().from(p.tabla).delete()
          .eq('device_id', usuario.id)
          .eq('place_key', fila.place_key);
      if (error) throw error;
      listas[p.id] = (listas[p.id] || []).filter(function (f) {
        return f.place_key !== fila.place_key;
      });
      pintar();
    } catch (_) {
      const aviso = tarjeta.querySelector('.g-aviso');
      if (aviso) aviso.textContent = 'No se ha podido quitar.';
    }
  }

  // --- Orden y mapa (19-dic-2026), como `GuardadosScreen` en la app ----------

  // Con menos no hay nada que ordenar.
  const MINIMO_PARA_ORDENAR = 4;

  const ORDENES = [
    { id: 'cerca', etiqueta: 'Más cerca' },
    { id: 'nombre', etiqueta: 'Por nombre' },
    { id: 'recientes', etiqueta: 'Recientes' },
  ];

  function coordenadas(fila) {
    const s = fila.place_json || {};
    let lat = Number(s.lat);
    let lon = Number(s.lon);
    if (s.lat == null || s.lon == null || !isFinite(lat) || !isFinite(lon)) {
      // Los guardados más viejos no las llevan dentro, pero la clave sí.
      const partes = String(fila.place_key || '').split('_').map(Number);
      lat = partes[0];
      lon = partes[1];
    }
    return isFinite(lat) && isFinite(lon) ? { lat: lat, lon: lon } : null;
  }

  function nombreDe(fila) {
    return (fila.place_json && fila.place_json.name) || fila.place_name || 'Un sitio';
  }

  function distancia(fila) {
    const c = coordenadas(fila);
    return punto && c && window.sevitimeLugares
      ? window.sevitimeLugares.metros(punto, c) : Infinity;
  }

  function ordenadas(filas) {
    if (orden === 'nombre') {
      return filas.slice().sort(function (a, b) {
        return nombreDe(a).localeCompare(nombreDe(b), 'es');
      });
    }
    if (orden === 'cerca' && punto) {
      return filas.slice().sort(function (a, b) {
        const x = distancia(a);
        const y = distancia(b);
        return x === y ? 0 : x - y;
      });
    }
    return filas;
  }

  // Un PC no tiene GPS: el navegador estima dónde está por la conexión y puede
  // fallar en kilómetros. Con más de estos metros de error, no se usa.
  const ERROR_MAXIMO = 500;

  function ubicar(alFallar) {
    if (!navigator.geolocation) { alFallar(); return; }
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        if (!(pos.coords.accuracy <= ERROR_MAXIMO)) { alFallar(true); return; }
        punto = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        orden = 'cerca';
        // La misma marca que Explorar: quien ya ha dicho que sí no tiene que
        // volver a pulsar.
        try { localStorage.setItem('sevi-ubicacion-ok', '1'); } catch (_) {}
        pintar();
      },
      alFallar,
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }

  function elegirOrden(id) {
    $('aviso').textContent = '';
    if (id === 'cerca' && !punto) {
      $('aviso').textContent = 'Buscando tu ubicación…';
      ubicar(function (imprecisa) {
        $('aviso').textContent = imprecisa === true
          ? 'Tu navegador no sabe bien dónde estás, así que no podemos ordenar por cercanía. ' +
            'Es normal en un ordenador, que no tiene GPS.'
          : 'Sin tu ubicación no podemos ordenar por cercanía.';
      });
      return;
    }
    orden = id;
    pintar();
  }

  function pintarHerramientas(filas) {
    const caja = $('herramientas');
    caja.textContent = '';
    if (!usuario || !filas || !filas.length) {
      caja.hidden = true;
      $('btn-mapa').hidden = true;
      $('mapa-guardados').hidden = true;
      return;
    }
    caja.hidden = filas.length < MINIMO_PARA_ORDENAR;
    if (filas.length >= MINIMO_PARA_ORDENAR) {
      ORDENES.forEach(function (o) {
        const b = el('button', 'chip' + (o.id === orden ? ' seleccionado' : ''), o.etiqueta);
        b.type = 'button';
        b.setAttribute('aria-pressed', o.id === orden ? 'true' : 'false');
        b.addEventListener('click', function () { elegirOrden(o.id); });
        caja.appendChild(b);
      });
    }
    const m = $('btn-mapa');
    m.hidden = false;
    m.textContent = mapaAbierto ? 'Ocultar el mapa' : 'Ver en el mapa';
    m.setAttribute('aria-expanded', mapaAbierto ? 'true' : 'false');
    $('mapa-guardados').hidden = !mapaAbierto;
    if (mapaAbierto) pintarMapa(filas);
  }

  // Las librerías del mapa pesan más que el resto de la página: se piden la
  // primera vez que se abre, no a todo el mundo.
  let librerias = null;
  function cargarLibrerias() {
    if (!librerias) {
      const hoja = document.createElement('link');
      hoja.rel = 'stylesheet';
      hoja.href = '/libs/maplibre-gl.css';
      document.head.appendChild(hoja);
      librerias = ['/libs/maplibre-gl.js', '/libs/pmtiles.js', '/mapa/estilo-mapa.js']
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
      librerias.catch(function () { librerias = null; });
    }
    return librerias;
  }

  async function pintarMapa(filas) {
    try {
      await cargarLibrerias();
    } catch (_) {
      $('aviso').textContent = 'No se ha podido cargar el mapa.';
      return;
    }
    if (!mapaAbierto) return;
    if (!mapa) {
      usarProtocoloTeselas();
      const oscuro = window.matchMedia('(prefers-color-scheme: dark)');
      const map = new maplibregl.Map({
        container: 'mapa-guardados',
        style: sevitimeEstiloMapa(oscuro.matches),
        center: [-5.9925, 37.3886],
        zoom: 12,
        maxBounds: SEVITIME_PROVINCIA_BOUNDS,
        attributionControl: true,
        // Quieto para la rueda: está en una página que se desplaza.
        scrollZoom: false,
      });
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      vigilarTeselas(map);
      oscuro.addEventListener('change', function (e) {
        map.setStyle(sevitimeEstiloMapa(e.matches));
      });
      mapa = { map: map, marcas: [], claves: '' };
    }
    mapa.map.resize();
    // Cambiar el orden de la lista no mueve el mapa; cambiar de lista, sí.
    const claves = filas.map(function (f) { return f.place_key; }).sort().join();
    if (claves === mapa.claves) return;
    mapa.claves = claves;
    mapa.marcas.forEach(function (m) { m.remove(); });
    const limites = new maplibregl.LngLatBounds();
    mapa.marcas = filas.map(function (fila) {
      const c = coordenadas(fila);
      if (!c) return null;
      limites.extend([c.lon, c.lat]);
      const info = infoDelTipo((fila.place_json || {}).tipo);
      const b = el('button', 'g-marca', info.emoji);
      b.type = 'button';
      b.style.background = info.color;
      const dentro = el('div', 'g-popup');
      dentro.appendChild(el('strong', null, nombreDe(fila)));
      const a = el('a', null, 'Ver su ficha');
      a.href = '/lugar/?k=' + encodeURIComponent(fila.place_key);
      dentro.appendChild(a);
      const marca = new maplibregl.Marker({ element: b })
        .setLngLat([c.lon, c.lat])
        .setPopup(new maplibregl.Popup({ offset: 20, maxWidth: '240px' }).setDOMContent(dentro))
        .addTo(mapa.map);
      // Después de ponerla: MapLibre le escribe «Map marker» a todas.
      b.setAttribute('aria-label', nombreDe(fila));
      return marca;
    }).filter(Boolean);
    if (!limites.isEmpty()) {
      mapa.map.fitBounds(limites, { padding: 48, maxZoom: 15, animate: false });
    }
  }

  // --- Pintado -------------------------------------------------------------

  // El emoji y la etiqueta del tipo salen de `lugares.js`, que es el mismo
  // catálogo generado desde la app: así un bar es un bar en los dos sitios.
  function infoDelTipo(tipo) {
    const L = window.sevitimeLugares;
    if (!L || !tipo) return { emoji: '📍', label: 'Sitio', color: '#00897B' };
    return { emoji: L.emojiFor(tipo), label: L.labelFor(tipo), color: L.colorFor(tipo) };
  }

  function cuando(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function tarjeta(p, fila) {
    const sitio = fila.place_json || {};
    const info = infoDelTipo(sitio.tipo);
    const li = el('li', 'g-sitio');

    const a = el('a', 'g-enlace');
    a.href = '/lugar/?k=' + encodeURIComponent(fila.place_key);
    const ico = el('span', 'g-ico', info.emoji);
    ico.setAttribute('aria-hidden', 'true');
    ico.style.background = info.color;
    ico.style.color = window.sevitimeLugares
      ? window.sevitimeLugares.textoSobre(info.color) : '#fff';
    a.appendChild(ico);

    const txt = el('span', 'g-txt');
    // El nombre guardado, no el de hoy: es el que la persona reconoce.
    txt.appendChild(el('span', 'g-nombre', sitio.name || fila.place_name || 'Un sitio'));
    const meta = el('span', 'g-meta');
    meta.appendChild(el('span', null, info.label));
    const fecha = cuando(fila[p.fecha]);
    const lejos = distancia(fila);
    if (isFinite(lejos)) {
      meta.appendChild(el('span', 'g-punto', '·'));
      meta.appendChild(el('span', null, window.sevitimeLugares.formatDist(lejos)));
    } else if (fecha) {
      meta.appendChild(el('span', 'g-punto', '·'));
      meta.appendChild(el('span', null, (p.id === 'visitas' ? 'Fuiste el ' : 'Guardado el ') + fecha));
    }
    // «Abierto» o «Cerrado» según el horario guardado, como en la app
    // (+182). Si el horario no toca hoy (o no se entiende), no se dice nada:
    // `estaAbierto` devuelve null. Es la misma función que la app.
    const abierto = window.sevitimeLugares &&
      window.sevitimeLugares.estaAbierto
      ? window.sevitimeLugares.estaAbierto(sitio.horario || '')
      : null;
    if (abierto !== null) {
      meta.appendChild(el('span', 'g-punto', '·'));
      meta.appendChild(el('span', null, abierto ? 'Abierto' : 'Cerrado'));
    }
    txt.appendChild(meta);
    if (sitio.direccion) txt.appendChild(el('span', 'g-dir', sitio.direccion));
    a.appendChild(txt);
    li.appendChild(a);

    const quitarBtn = el('button', 'g-quitar', '×');
    quitarBtn.type = 'button';
    quitarBtn.title = 'Quitar de la lista';
    quitarBtn.setAttribute('aria-label',
      'Quitar ' + (sitio.name || 'este sitio') + ' de ' + p.etiqueta);
    quitarBtn.addEventListener('click', function () { quitar(p, fila, li); });
    li.appendChild(quitarBtn);
    li.appendChild(el('span', 'g-aviso', ''));
    return li;
  }

  function tarjetaEvento(p, fila) {
    const e = fila.evento;
    const li = el('li', 'g-sitio');
    const a = el('a', 'g-enlace');
    a.href = fila.enlace;
    // La fecha en el hueco del icono: es lo que se busca en esta lista.
    const zona = { timeZone: 'Europe/Madrid' };
    const inicio = new Date(e.inicio);
    const enCurso = window.SeviSecciones.enCurso(e, Date.now());
    const ico = el('span', 'g-ico g-fecha');
    ico.setAttribute('aria-hidden', 'true');
    ico.appendChild(el('b', null, inicio.toLocaleDateString('es-ES', { day: 'numeric', ...zona })));
    ico.appendChild(el('small', null, inicio.toLocaleDateString('es-ES', { month: 'short', ...zona })));
    a.appendChild(ico);
    const txt = el('span', 'g-txt');
    txt.appendChild(el('span', 'g-nombre', e.nombre));
    const hora = inicio.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', ...zona });
    const dia = inicio.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', ...zona });
    txt.appendChild(el('span', 'g-meta', enCurso && e.fin
      ? 'Hasta el ' + window.SeviSecciones.ultimoDia(e).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', timeZone: 'UTC' })
      : dia.charAt(0).toUpperCase() + dia.slice(1) + (hora === '00:00' ? '' : ' · ' + hora)));
    if (e.lugar) txt.appendChild(el('span', 'g-dir', e.lugar));
    a.appendChild(txt);
    li.appendChild(a);
    const x = el('button', 'g-quitar', '×');
    x.type = 'button';
    x.title = 'Quitar de la lista';
    x.setAttribute('aria-label', 'Quitar ' + e.nombre + ' de ' + p.etiqueta);
    x.addEventListener('click', function () { quitar(p, fila, li); });
    li.appendChild(x);
    li.appendChild(el('span', 'g-aviso', ''));
    return li;
  }

  function pintarPestanas() {
    const caja = $('pestanas');
    caja.textContent = '';
    PESTANAS.forEach(function (p) {
      const b = el('button', 'chip' + (p.id === activa ? ' seleccionado' : ''));
      b.type = 'button';
      b.setAttribute('aria-pressed', p.id === activa ? 'true' : 'false');
      b.appendChild(el('span', null, p.emoji));
      const cuantos = listas[p.id] ? listas[p.id].length : null;
      b.appendChild(el('span', null, p.etiqueta + (cuantos ? ' (' + cuantos + ')' : '')));
      b.addEventListener('click', function () {
        activa = p.id;
        pintar();
      });
      caja.appendChild(b);
    });
  }

  function pintar() {
    pintarPestanas();
    const lista = $('lista');
    lista.textContent = '';
    lista.removeAttribute('aria-busy');
    $('aviso').textContent = '';
    // Los eventos van por fecha y no tienen ni otro orden ni mapa.
    pintarHerramientas(activa === 'eventos' ? [] : listas[activa]);
    $('pie-lista').textContent = activa === 'eventos'
      ? 'Son los mismos que en la app, si entras allí con tu cuenta y la tienes actualizada.'
      : 'Es la misma lista que la de la app: lo que guardes en una sale en la otra.';

    if (!usuario) {
      $('resumen').textContent = '';
      const caja = el('li', 'g-vacio');
      caja.appendChild(el('p', 'g-vacio-titulo', 'Entra para ver tus guardados'));
      caja.appendChild(el('p', 'g-vacio-texto',
        'Lo que guardes aquí sale también en la app, y al revés.'));
      const b = el('button', 'g-entrar', 'Entrar con Google');
      b.type = 'button';
      b.addEventListener('click', entrar);
      caja.appendChild(b);
      lista.appendChild(caja);
      return;
    }

    const p = pestanaDe(activa);
    const filas = listas[p.id];

    if (filas === null) {
      $('resumen').textContent = '';
      const caja = el('li', 'g-vacio');
      caja.appendChild(el('p', 'g-vacio-titulo', 'No hemos podido leer tus guardados'));
      caja.appendChild(el('p', 'g-vacio-texto', 'Comprueba la conexión y vuelve a intentarlo.'));
      lista.appendChild(caja);
      return;
    }

    const total = PESTANAS.reduce(function (n, x) {
      return n + ((x.id !== 'eventos' && listas[x.id] && listas[x.id].length) || 0);
    }, 0);
    const eventos = (listas.eventos || []).length;
    const partes = [];
    if (total || !eventos) partes.push(total === 1 ? '1 sitio' : total.toLocaleString('es-ES') + ' sitios');
    if (eventos) partes.push(eventos === 1 ? '1 evento' : eventos + ' eventos');
    $('resumen').textContent = partes.join(' y ') + (total + eventos === 1 ? ' guardado' : ' guardados');

    if (!filas.length) {
      const caja = el('li', 'g-vacio');
      caja.appendChild(el('p', 'g-vacio-titulo', p.vacioTitulo));
      caja.appendChild(el('p', 'g-vacio-texto', p.vacioTexto));
      const ir = el('a', 'g-entrar', p.ir ? p.ir[0] : 'Buscar sitios cerca');
      ir.href = p.ir ? p.ir[1] : '/explorar/';
      caja.appendChild(ir);
      lista.appendChild(caja);
      return;
    }

    if (p.id === 'eventos') filas.forEach(function (fila) { lista.appendChild(tarjetaEvento(p, fila)); });
    else ordenadas(filas).forEach(function (fila) { lista.appendChild(tarjeta(p, fila)); });
  }

  // --- Arranque ------------------------------------------------------------

  // La pestaña se puede elegir desde la dirección: `/guardados/?t=pendientes`
  // es lo que enlaza «Ver tus guardados» en la ficha de un sitio.
  const pedida = new URLSearchParams(location.search).get('t');
  if (pedida && pestanaDe(pedida)) activa = pedida;

  let ultimoId = false;
  async function cambioDeSesion(user) {
    const id = user ? user.id : null;
    if (id === ultimoId) return;
    ultimoId = id;
    usuario = user;
    if (!usuario) {
      PESTANAS.forEach(function (p) { listas[p.id] = []; });
      pintar();
      return;
    }
    const resultados = await Promise.all(PESTANAS.map(function (p) {
      return p.id === 'eventos' ? cargarEventos() : cargar(p);
    }));
    PESTANAS.forEach(function (p, i) { listas[p.id] = resultados[i]; });
    pintar();
    // Quien ya dio permiso en Explorar los ve por cercanía sin pulsar nada,
    // como en la app.
    let permiso = false;
    try { permiso = localStorage.getItem('sevi-ubicacion-ok') === '1'; } catch (_) {}
    if (permiso && !punto) ubicar(function () {});
  }

  $('btn-mapa').addEventListener('click', function () {
    mapaAbierto = !mapaAbierto;
    pintar();
  });

  window.SEVI.onAuth.push(cambioDeSesion);
  const cliente = sb();
  if (cliente) {
    cliente.auth.getSession()
      .then((r) => cambioDeSesion(r && r.data && r.data.session ? r.data.session.user : null))
      .catch(() => {});
  } else if (!haySesionGuardada()) {
    // Sin sesión guardada, `auth.js` ni carga Supabase ni avisa de nada: hay
    // que pintar el «entra» sin esperar un aviso que no va a llegar. Si sí la
    // hay, se espera, para no enseñar «entra» a quien ya está dentro.
    cambioDeSesion(null);
  }

  // La misma comprobación que hace `auth.js`: la clave de supabase-js es
  // `sb-<ref>-auth-token`, a veces troceada.
  function haySesionGuardada() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var clave = localStorage.key(i);
        if (clave && clave.indexOf('sb-') === 0 && clave.indexOf('-auth-token') !== -1) {
          return true;
        }
      }
    } catch (_) { /* almacenamiento bloqueado: trátalo como sin sesión */ }
    return false;
  }
})();
