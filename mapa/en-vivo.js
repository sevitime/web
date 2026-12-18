// «En vivo» en el mapa (18-dic-2026): lo que pasa ahora en la provincia,
// encima del mapa de siempre.
//
// Todo llega de una sola función del servidor (`en-vivo`, en el repo de la
// app), que junta las fuentes y las guarda su rato: Cercanías de Renfe, las
// incidencias de la DGT, los terremotos del IGN, los avisos de la AEMET y
// las estaciones de Sevici.
// Lo nuestro (farmacias de guardia, gasolineras abiertas y planes de hoy) se
// lee aquí de las mismas tablas y con la misma lógica que sus páginas
// (`SeviGuardias`, `SeviGasolineras`), para no tener dos reglas.
//
// Decisiones:
//  * **Se pregunta cada 30 s solo con la pestaña a la vista**, y se para si
//    nadie toca nada en 10 min: el mapa abierto en otra pestaña no gasta.
//  * **Las obras van aparte y apagadas**: son muchas y duran meses; lo urgente
//    (un accidente, un coche parado) no debe perderse entre ellas.
//  * **Tocar algo en vivo enseña su ficha** y no abre «Añadir un sitio».
//  * **Los trenes se deslizan** de la posición anterior a la nueva durante
//    el intervalo, en vez de saltar (sin animación con «reducir movimiento»).
//    Van, como mucho, 30 s por detrás de lo que dice Renfe.
(function () {
  'use strict';

  const URL_EN_VIVO = 'https://kdqiwhvtovafugpcrumf.supabase.co/functions/v1/en-vivo';
  const CADA_MS = 30000;
  const QUIETO_MS = 10 * 60000;
  const RENFE = '#E30613';
  const SUPABASE_URL = 'https://kdqiwhvtovafugpcrumf.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';
  const URL_EVENTOS = SUPABASE_URL + '/storage/v1/object/public/snapshots/eventos-sevilla.json';
  const PROPIOS_MS = 10 * 60000;
  const FARMACIA = '#2E7D32';
  const GASOLINERA = '#37474F';
  const PLAN = '#00897B';
  const SEVICI = '#1565C0';
  const VACIA = '#9E9E9E';
  const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  const CLASES = {
    accidente: { color: '#E53935', nombre: 'Accidente' },
    vehiculo: { color: '#FB8C00', nombre: 'Vehículo parado' },
    retencion: { color: '#F9A825', nombre: 'Retención' },
    tiempo: { color: '#1E88E5', nombre: 'Tiempo adverso' },
    obstaculo: { color: '#FB8C00', nombre: 'Obstáculo' },
    otro: { color: '#8E24AA', nombre: 'Incidencia' },
    obras: { color: '#90A4AE', nombre: 'Obras' },
  };

  // Cada botón lleva el mismo punto que su capa en el mapa (color y signo),
  // para saber qué es cada cosa sin leyenda aparte.
  const CAPAS = [
    { id: 'trenes', nombre: 'Trenes', encendida: true, color: RENFE },
    { id: 'incidencias', nombre: 'Tráfico', encendida: true, color: '#E53935', signo: '!' },
    { id: 'farmacias', nombre: 'Farmacias', encendida: true, color: FARMACIA, signo: '+' },
    { id: 'sevici', nombre: 'Sevici', encendida: true, color: SEVICI },
    { id: 'planes', nombre: 'Planes hoy', encendida: true, color: PLAN },
    { id: 'gasolineras', nombre: 'Gasolineras', encendida: false, color: GASOLINERA, signo: '€' },
    { id: 'obras', nombre: 'Obras', encendida: false, color: '#90A4AE' },
    { id: 'terremotos', nombre: 'Terremotos', encendida: true, color: '#8E24AA', aro: true },
  ];

  let map = null;
  let activo = false;
  let datos = null;
  let temporizador = null;
  let ultimoGesto = Date.now();
  let ultimaRespuesta = 0;
  let popup = null;
  // Lo nuestro: las filas tal cual y, aparte, lo que vale ahora.
  const propios = { farmacias: [], gasolineras: [], planes: [] };
  const ahora = { farmacias: [], gasolineras: [], planes: [] };
  let propiosCargados = 0;
  // Trenes: id → { de, a } para deslizarlos.
  const recorrido = {};
  let inicioTramo = 0;
  let animando = false;
  const encendidas = Object.fromEntries(CAPAS.map((c) => [c.id, c.encendida]));

  const oscuro = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  // --- Datos → GeoJSON ----------------------------------------------------

  function punto(lon, lat, props) {
    return { type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: props };
  }

  function coleccion(features) {
    return { type: 'FeatureCollection', features };
  }

  function trenesGeo(d) {
    const f = Math.min(1, (Date.now() - inicioTramo) / CADA_MS);
    return coleccion((d.trenes || []).map((t) => {
      const r = recorrido[t.id];
      const lon = r ? r.de[0] + (r.a[0] - r.de[0]) * f : t.lon;
      const lat = r ? r.de[1] + (r.a[1] - r.de[1]) * f : t.lat;
      return punto(lon, lat, {
        tipo: 'tren', linea: t.linea || 'Tren', retraso: t.retraso == null ? -1 : t.retraso,
        parado: !!t.parado, cancelado: !!t.cancelado,
      });
    }));
  }

  /// Cada tren sale de donde se le ve ahora y va hacia su nueva posición.
  function nuevoTramo(anteriores, nuevos) {
    const visto = {};
    const f = Math.min(1, (Date.now() - inicioTramo) / CADA_MS);
    (anteriores || []).forEach((t) => {
      const r = recorrido[t.id];
      visto[t.id] = r ? [r.de[0] + (r.a[0] - r.de[0]) * f, r.de[1] + (r.a[1] - r.de[1]) * f] : [t.lon, t.lat];
    });
    Object.keys(recorrido).forEach((k) => delete recorrido[k]);
    nuevos.forEach((t) => {
      const de = visto[t.id];
      // Más de 3 km de golpe no es un tren andando: es otro viaje o un dato
      // nuevo; se pone directamente.
      const lejos = de && Math.abs(de[0] - t.lon) + Math.abs(de[1] - t.lat) > 0.04;
      recorrido[t.id] = { de: de && !lejos && !sinMovimiento() ? de : [t.lon, t.lat], a: [t.lon, t.lat] };
    });
    inicioTramo = Date.now();
    if (!animando) animar();
  }

  let ultimoCuadro = 0;
  function animar() {
    if (!activo || !datos || Date.now() - inicioTramo >= CADA_MS || document.visibilityState !== 'visible') {
      animando = false;
      return;
    }
    animando = true;
    // Diez cuadros por segundo bastan: un tren no corre tanto.
    if (Date.now() - ultimoCuadro > 100 && map.getSource('vivo-trenes')) {
      ultimoCuadro = Date.now();
      map.getSource('vivo-trenes').setData(trenesGeo(datos));
    }
    requestAnimationFrame(animar);
  }

  function propiosGeo() {
    return {
      farmacias: coleccion(ahora.farmacias.map((f, i) => punto(f.lon, f.lat, { tipo: 'farmacia', i }))),
      gasolineras: coleccion(ahora.gasolineras.map((g, i) => punto(g.lon, g.lat, {
        tipo: 'gasolinera', i, precio: g.g95 == null ? '' : (+g.g95).toFixed(3).replace('.', ','),
      }))),
      planes: coleccion(ahora.planes.map((e, i) => punto(e.lon, e.lat, { tipo: 'plan', i, nombre: e.nombre }))),
    };
  }

  function geojson(d) {
    const trenes = trenesGeo(d);
    const trafico = (d.trafico || []).map((t) => punto(t.lon, t.lat, {
      tipo: 'trafico', clase: t.clase, titulo: t.titulo, detalle: t.detalle || '',
      carretera: t.carretera || '', km: t.km == null ? '' : String(t.km).replace('.', ','),
      municipio: t.municipio || '', desde: t.desde || '',
      color: (CLASES[t.clase] || CLASES.otro).color,
    }));
    const terremotos = dentro(d.terremotos || []).map((t) => punto(t.lon, t.lat, {
      tipo: 'terremoto', magnitud: t.magnitud || 0, zona: t.zona || '', cuando: t.cuando || '', km: t.km,
    }));
    const sevici = (d.sevici || []).map((e, i) => punto(e.lon, e.lat, {
      tipo: 'sevici', i, bicis: e.bicis, vacia: e.bicis === 0 || !e.presta,
    }));
    return {
      trenes,
      sevici: coleccion(sevici),
      incidencias: coleccion(trafico.filter((f) => f.properties.clase !== 'obras')),
      obras: coleccion(trafico.filter((f) => f.properties.clase === 'obras')),
      terremotos: coleccion(terremotos),
    };
  }

  // --- Capas del mapa -----------------------------------------------------

  function montar() {
    if (activo && map && map.getLayer('sitios')) verSitios(false);
    if (!activo || !map || !map.isStyleLoaded() || map.getSource('vivo-trenes')) return;
    const borde = oscuro() ? '#0F1C1A' : '#ffffff';
    const texto = oscuro() ? '#E8F0EF' : '#1f2a29';
    const vacio = coleccion([]);
    FUENTES.forEach((c) => {
      map.addSource('vivo-' + c, { type: 'geojson', data: vacio });
    });

    map.addLayer({
      id: 'vivo-terremotos', type: 'circle', source: 'vivo-terremotos',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['get', 'magnitud'], 1, 6, 3, 12, 5, 24],
        'circle-color': '#8E24AA', 'circle-opacity': 0.25,
        'circle-stroke-color': '#8E24AA', 'circle-stroke-width': 2,
      },
    });
    map.addLayer({
      id: 'vivo-obras', type: 'circle', source: 'vivo-obras',
      paint: {
        'circle-radius': 5, 'circle-color': CLASES.obras.color,
        'circle-stroke-color': borde, 'circle-stroke-width': 1.5,
      },
    });
    // Planes de hoy: verde agua, el de SeviTime; el nombre de cerca.
    map.addLayer({
      id: 'vivo-planes', type: 'circle', source: 'vivo-planes',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 4, 14, 7],
        'circle-color': PLAN, 'circle-stroke-color': borde, 'circle-stroke-width': 2,
      },
    });
    map.addLayer({
      id: 'vivo-planes-nombre', type: 'symbol', source: 'vivo-planes', minzoom: 14,
      layout: {
        'text-field': ['get', 'nombre'], 'text-font': ['OpenSansRegular'], 'text-size': 11,
        'text-anchor': 'top', 'text-offset': [0, 0.9], 'text-max-width': 10, 'text-optional': true,
      },
      paint: { 'text-color': texto, 'text-halo-color': borde, 'text-halo-width': 1.6 },
    });
    // Sevici: azul; gris si no hay bici que coger. De cerca, cuántas hay.
    map.addLayer({
      id: 'vivo-sevici', type: 'circle', source: 'vivo-sevici',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 3.5, 13, 6, 15, 10],
        'circle-color': ['case', ['get', 'vacia'], VACIA, SEVICI],
        'circle-stroke-color': borde, 'circle-stroke-width': 1.5,
      },
    });
    map.addLayer({
      id: 'vivo-sevici-num', type: 'symbol', source: 'vivo-sevici', minzoom: 14.5,
      layout: {
        'text-field': ['to-string', ['get', 'bicis']], 'text-font': ['OpenSansRegular'], 'text-size': 10,
        'text-allow-overlap': true, 'text-ignore-placement': true,
      },
      paint: { 'text-color': '#ffffff' },
    });
    // Gasolineras: gris pizarra con «€»; de cerca, el precio de la 95.
    map.addLayer({
      id: 'vivo-gasolineras', type: 'circle', source: 'vivo-gasolineras',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 5, 14, 9],
        'circle-color': oscuro() ? '#78909C' : GASOLINERA, 'circle-stroke-color': borde, 'circle-stroke-width': 1.5,
      },
    });
    map.addLayer({
      id: 'vivo-gasolineras-signo', type: 'symbol', source: 'vivo-gasolineras', minzoom: 11,
      layout: {
        'text-field': '€', 'text-font': ['OpenSansRegular'], 'text-size': 10,
        'text-allow-overlap': true, 'text-ignore-placement': true,
      },
      paint: { 'text-color': '#ffffff' },
    });
    map.addLayer({
      id: 'vivo-gasolineras-precio', type: 'symbol', source: 'vivo-gasolineras', minzoom: 13,
      layout: {
        'text-field': ['get', 'precio'], 'text-font': ['OpenSansRegular'], 'text-size': 11,
        'text-anchor': 'left', 'text-offset': [1, 0], 'text-optional': true,
      },
      paint: { 'text-color': texto, 'text-halo-color': borde, 'text-halo-width': 1.6 },
    });
    // Farmacias: la cruz verde de siempre.
    map.addLayer({
      id: 'vivo-farmacias', type: 'circle', source: 'vivo-farmacias',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 6, 14, 10],
        'circle-color': FARMACIA, 'circle-stroke-color': borde, 'circle-stroke-width': 2,
      },
    });
    map.addLayer({
      id: 'vivo-farmacias-cruz', type: 'symbol', source: 'vivo-farmacias',
      layout: {
        'text-field': '+', 'text-font': ['OpenSansRegular'], 'text-size': 15,
        'text-allow-overlap': true, 'text-ignore-placement': true,
      },
      paint: { 'text-color': '#ffffff' },
    });
    map.addLayer({
      id: 'vivo-incidencias', type: 'circle', source: 'vivo-incidencias',
      paint: {
        'circle-radius': 8, 'circle-color': ['get', 'color'],
        'circle-stroke-color': borde, 'circle-stroke-width': 2.5,
      },
    });
    // Un «!» dentro: el rojo de un accidente y el de Renfe se confundían.
    map.addLayer({
      id: 'vivo-incidencias-signo', type: 'symbol', source: 'vivo-incidencias',
      layout: {
        'text-field': '!', 'text-font': ['OpenSansRegular'], 'text-size': 12,
        'text-allow-overlap': true, 'text-ignore-placement': true,
      },
      paint: { 'text-color': '#ffffff' },
    });
    // El tren: rojo de Renfe; con retraso de 5 min o más, aro ámbar.
    map.addLayer({
      id: 'vivo-trenes', type: 'circle', source: 'vivo-trenes',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 6, 13, 11],
        'circle-color': ['case', ['get', 'cancelado'], '#757575', RENFE],
        'circle-stroke-color': ['case', ['>=', ['get', 'retraso'], 5], '#FFB300', borde],
        'circle-stroke-width': ['case', ['>=', ['get', 'retraso'], 5], 3.5, 2],
      },
    });
    map.addLayer({
      id: 'vivo-trenes-linea', type: 'symbol', source: 'vivo-trenes', minzoom: 9,
      layout: {
        'text-field': ['get', 'linea'], 'text-font': ['OpenSansRegular'],
        'text-size': 11, 'text-anchor': 'bottom', 'text-offset': [0, -1.1],
        'text-allow-overlap': true,
      },
      paint: { 'text-color': texto, 'text-halo-color': borde, 'text-halo-width': 1.6 },
    });
    aplicarVisibilidad();
    pintar();
  }

  const FUENTES = ['trenes', 'incidencias', 'farmacias', 'sevici', 'gasolineras', 'planes', 'obras', 'terremotos'];
  // Cada botón y sus capas.
  const CAPAS_DE = {
    trenes: ['vivo-trenes', 'vivo-trenes-linea'],
    incidencias: ['vivo-incidencias', 'vivo-incidencias-signo'],
    farmacias: ['vivo-farmacias', 'vivo-farmacias-cruz'],
    gasolineras: ['vivo-gasolineras', 'vivo-gasolineras-signo', 'vivo-gasolineras-precio'],
    planes: ['vivo-planes', 'vivo-planes-nombre'],
    sevici: ['vivo-sevici', 'vivo-sevici-num'],
    obras: ['vivo-obras'],
    terremotos: ['vivo-terremotos'],
  };

  function quitar() {
    Object.values(CAPAS_DE).flat()
      .forEach((id) => { if (map.getLayer(id)) map.removeLayer(id); });
    FUENTES.forEach((c) => { if (map.getSource('vivo-' + c)) map.removeSource('vivo-' + c); });
  }

  // Los sitios de SeviTime (para explorar y aportar) se apartan mientras
  // tanto: a escala de provincia sus grupos tapan los trenes.
  const SITIOS = ['sitios-clusters', 'sitios-cluster-count', 'sitios', 'sitios-label'];

  function verSitios(si) {
    SITIOS.forEach((id) => { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', si ? 'visible' : 'none'); });
  }

  function aplicarVisibilidad() {
    const ver = (id, si) => { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', si ? 'visible' : 'none'); };
    verSitios(!activo);
    Object.keys(CAPAS_DE).forEach((c) => CAPAS_DE[c].forEach((id) => ver(id, encendidas[c])));
  }

  function pintar() {
    if (!map.getSource('vivo-trenes')) return;
    const g = Object.assign(datos ? geojson(datos) : {}, propiosGeo());
    Object.keys(g).forEach((c) => map.getSource('vivo-' + c).setData(g[c]));
  }

  // --- Lo nuestro: farmacias, gasolineras y planes ------------------------

  function rest(ruta) {
    return fetch(SUPABASE_URL + '/rest/v1/' + ruta, {
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY },
    }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  }

  // La vista de guardias pasa del millar en tres semanas: por páginas.
  function farmaciasDe(semanas, desde) {
    return rest('farmacias_guardia_todas?select=semana,franja,dias,direccion,telefono,lat,lon,municipio,abre,cierra' +
      '&lat=not.is.null&semana=in.(' + semanas + ')&order=fuente,semana,orden&limit=1000&offset=' + desde)
      .then((filas) => (filas.length < 1000 ? filas : farmaciasDe(semanas, desde + 1000).then((m) => filas.concat(m))));
  }

  function cargarPropios() {
    propiosCargados = Date.now();
    const G = window.SeviGuardias;
    const tareas = [];
    if (G) {
      tareas.push(farmaciasDe(G.semanasAPedir(G.momentoGuardia(new Date())).join(','), 0)
        .then((f) => { propios.farmacias = f; }).catch(() => {}));
    }
    tareas.push(rest('gasolineras?select=rotulo,direccion,municipio,lat,lon,horario,g95,diesel,precios_de&limit=2000')
      .then((g) => { propios.gasolineras = g; }).catch(() => {}));
    tareas.push(fetch(URL_EVENTOS).then((r) => r.json())
      .then((d) => { propios.planes = (d.events || []).filter((e) => e.lat != null && e.lon != null); })
      .catch(() => {}));
    return Promise.all(tareas);
  }

  function fechaSevilla(d) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(d);
  }

  /// Lo que vale en este minuto: las de guardia, las abiertas y los planes
  /// que siguen hoy (los que ya acabaron, fuera).
  function calcularAhora() {
    const ya = new Date();
    const G = window.SeviGuardias;
    const S = window.SeviGasolineras;
    // Una misma farmacia puede venir de dos semanas: una vez.
    const vistas = new Set();
    ahora.farmacias = G ? propios.farmacias.filter((f) => {
      if (!G.abiertaEn(f, ya)) return false;
      const k = f.lat + ',' + f.lon;
      if (vistas.has(k)) return false;
      vistas.add(k);
      return true;
    }) : [];
    if (S) {
      const s = S.ahoraEnSevilla(ya);
      ahora.gasolineras = propios.gasolineras.filter((g) => S.abiertaEn(g.horario, s.dia, s.minuto) === true);
    }
    const hoy = fechaSevilla(ya);
    ahora.planes = propios.planes.filter((e) => {
      const inicio = new Date(e.inicio);
      // Sin fin, se da por acabado a las 3 h de empezar.
      const fin = e.fin ? new Date(e.fin) : new Date(inicio.getTime() + 3 * 3600e3);
      return fechaSevilla(inicio) <= hoy && fin > ya;
    });
  }

  // --- Panel --------------------------------------------------------------

  const boton = el('button', 'vivo-boton');
  boton.type = 'button';
  boton.setAttribute('aria-pressed', 'false');
  boton.append(el('span', 'vivo-punto'), el('span', null, 'En vivo'));

  const panel = el('section', 'vivo-panel');
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Lo que pasa ahora en la provincia');
  const cab = el('div', 'vivo-cab');
  const titulo = el('h2', 'vivo-titulo');
  titulo.append(el('span', 'vivo-punto'), document.createTextNode('Ahora en la provincia'));
  const cerrar = el('button', 'vivo-cerrar', '×');
  cerrar.type = 'button';
  cerrar.setAttribute('aria-label', 'Cerrar «En vivo»');
  cab.append(titulo, cerrar);
  const frase = el('p', 'vivo-frase', 'Cargando…');
  frase.setAttribute('aria-live', 'polite');
  const avisos = el('div', 'vivo-avisos');
  const chips = el('div', 'vivo-chips');
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', 'Qué enseñar');
  const pie = el('p', 'vivo-pie');
  panel.append(cab, frase, avisos, chips, pie);

  const botonesCapa = {};
  CAPAS.forEach((c) => {
    const b = el('button', 'vivo-chip');
    b.type = 'button';
    b.dataset.capa = c.id;
    const icono = el('span', 'vivo-chip-icono' + (c.aro ? ' vivo-chip-aro' : ''), c.signo || '');
    icono.setAttribute('aria-hidden', 'true');
    icono.style.setProperty('--c', c.color);
    b.append(icono, el('span', 'vivo-chip-texto'));
    b.addEventListener('click', () => {
      encendidas[c.id] = !encendidas[c.id];
      aplicarVisibilidad();
      pintarPanel();
    });
    botonesCapa[c.id] = b;
    chips.appendChild(b);
  });

  /// El mapa no deja salir de la provincia: lo que cae fuera (un terremoto
  /// en el golfo de Cádiz) no se cuenta en el botón, aunque la frase lo diga.
  function dentro(lista) {
    const b = map && map.getMaxBounds();
    if (!b) return lista;
    return lista.filter((t) => b.contains([t.lon, t.lat]));
  }

  function cuantos(id) {
    if (ahora[id] && id !== 'trenes') return ahora[id].length;
    if (!datos) return 0;
    if (id === 'trenes') return (datos.trenes || []).length;
    if (id === 'sevici') return (datos.sevici || []).reduce((n, e) => n + (e.presta ? e.bicis : 0), 0);
    if (id === 'terremotos') return dentro(datos.terremotos || []).length;
    if (ahora[id]) return ahora[id].length;
    const t = datos.trafico || [];
    return id === 'obras' ? t.filter((x) => x.clase === 'obras').length : t.filter((x) => x.clase !== 'obras').length;
  }

  // «2.370»: el formato español no pone punto con cuatro cifras.
  const miles = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  function haceCuanto(ms) {
    const s = Math.round((Date.now() - ms) / 1000);
    if (s < 60) return 'hace un momento';
    const m = Math.round(s / 60);
    return m === 1 ? 'hace 1 min' : 'hace ' + m + ' min';
  }

  function pintarPanel() {
    CAPAS.forEach((c) => {
      const b = botonesCapa[c.id];
      // Sevici cuenta bicis libres, no estaciones: es lo que se busca.
      b.querySelector('.vivo-chip-texto').textContent = c.nombre + ' · ' + miles(cuantos(c.id)) +
        (c.id === 'sevici' ? ' bicis' : '');
      b.setAttribute('aria-pressed', encendidas[c.id] ? 'true' : 'false');
    });
    if (!datos) return;
    // La frase del servidor y, detrás, lo que hay abierto ahora.
    const abiertas = [];
    if (ahora.farmacias.length) abiertas.push(ahora.farmacias.length + (ahora.farmacias.length === 1 ? ' farmacia de guardia' : ' farmacias de guardia'));
    if (ahora.gasolineras.length) abiertas.push(ahora.gasolineras.length + (ahora.gasolineras.length === 1 ? ' gasolinera' : ' gasolineras'));
    frase.textContent = datos.frase + (abiertas.length ? ' Abiertas ahora: ' + abiertas.join(' y ') + '.' : '');
    avisos.textContent = '';
    (datos.avisos || []).forEach((a) => {
      const p = el('p', 'vivo-aviso');
      p.append(el('strong', null, a.titulo), document.createTextNode(' ' + a.cuerpo));
      avisos.appendChild(p);
    });
    pie.textContent = '';
    const fuentes = [
      ['Renfe', 'https://data.renfe.com/'],
      ['DGT', 'https://nap.dgt.es/'],
      ['IGN', 'https://www.ign.es/'],
      ['AEMET', 'https://www.aemet.es/'],
      ['Sevici · JCDecaux', 'https://www.sevici.es/'],
      ['Colegios de Farmacéuticos', '/farmacias-de-guardia/'],
      ['MITECO', 'https://geoportalgasolineras.es/'],
    ];
    pie.append(document.createTextNode('Actualizado ' + haceCuanto(ultimaRespuesta) + '. Datos de '));
    fuentes.forEach((f, i) => {
      const a = el('a', null, f[0]);
      a.href = f[1];
      if (f[1][0] !== '/') {
        a.target = '_blank';
        a.rel = 'noopener';
      }
      pie.append(a, document.createTextNode(i === fuentes.length - 1 ? '.' : i === fuentes.length - 2 ? ' y ' : ', '));
    });
  }

  // --- Ciclo --------------------------------------------------------------

  async function pedir() {
    clearTimeout(temporizador);
    if (!activo) return;
    const quieto = Date.now() - ultimoGesto > QUIETO_MS;
    if (document.visibilityState === 'visible' && !quieto) {
      if (Date.now() - propiosCargados > PROPIOS_MS) await cargarPropios();
      calcularAhora();
      try {
        const r = await fetch(URL_EN_VIVO, { cache: 'no-store' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const anteriores = datos && datos.trenes;
        datos = await r.json();
        ultimaRespuesta = Date.now();
        nuevoTramo(anteriores, datos.trenes || []);
        pintar();
      } catch (_) {
        pintar();
        if (!datos) frase.textContent = 'No hemos podido cargar lo que pasa ahora. Lo volvemos a intentar.';
      }
      pintarPanel();
    }
    temporizador = setTimeout(pedir, CADA_MS);
  }

  function encender() {
    if (activo) return;
    activo = true;
    boton.setAttribute('aria-pressed', 'true');
    boton.hidden = true;
    panel.hidden = false;
    pintarPanel();
    montar();
    pedir();
    // Desde el barrio no se ven los trenes: se aleja lo justo para ver el
    // área de Cercanías, salvo que ya se estuviera mirando de lejos.
    if (map.getZoom() > 10.5) map.easeTo({ zoom: 10, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600 });
    const url = new URL(location.href);
    url.searchParams.set('vivo', '1');
    history.replaceState(null, '', url);
  }

  function apagar() {
    activo = false;
    clearTimeout(temporizador);
    if (popup) popup.remove();
    quitar();
    verSitios(true);
    panel.hidden = true;
    boton.hidden = false;
    boton.setAttribute('aria-pressed', 'false');
    boton.focus();
    const url = new URL(location.href);
    url.searchParams.delete('vivo');
    history.replaceState(null, '', url);
  }

  boton.addEventListener('click', encender);
  cerrar.addEventListener('click', apagar);

  ['pointerdown', 'keydown', 'wheel'].forEach((ev) =>
    window.addEventListener(ev, () => {
      const estabaQuieto = Date.now() - ultimoGesto > QUIETO_MS;
      ultimoGesto = Date.now();
      if (activo && estabaQuieto) pedir();
    }, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (activo && document.visibilityState === 'visible' && Date.now() - ultimaRespuesta > CADA_MS) pedir();
    else if (activo && document.visibilityState === 'visible' && !animando) animar();
  });

  // --- Fichas -------------------------------------------------------------

  function fecha(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleString('es-ES', {
      timeZone: 'Europe/Madrid', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    });
  }

  function ficha(p) {
    const caja = el('div', 'vivo-ficha');
    if (p.tipo === 'tren') {
      caja.appendChild(el('strong', null, 'Cercanías ' + p.linea));
      let estado;
      if (p.cancelado) estado = 'Cancelado';
      else if (p.retraso >= 1) estado = p.retraso + ' min tarde';
      else if (p.retraso === 0) estado = 'A su hora';
      else estado = 'Sin dato de puntualidad';
      caja.appendChild(el('span', null, estado + (p.parado ? ' · en una estación' : ' · en marcha')));
    } else if (p.tipo === 'trafico') {
      caja.appendChild(el('strong', null, p.titulo + (p.carretera ? ' en la ' + p.carretera : '')));
      const lugar = [p.km ? 'km ' + p.km : '', p.municipio].filter(Boolean).join(' · ');
      if (lugar) caja.appendChild(el('span', null, lugar));
      if (p.detalle) caja.appendChild(el('span', null, p.detalle[0].toUpperCase() + p.detalle.slice(1)));
      if (p.desde) caja.appendChild(el('span', 'vivo-ficha-tenue', 'Desde el ' + fecha(p.desde)));
    } else if (p.tipo === 'farmacia') {
      const f = ahora.farmacias[p.i];
      const G = window.SeviGuardias;
      caja.appendChild(el('strong', null, 'Farmacia de guardia'));
      caja.appendChild(el('span', null, G.calle(f.direccion) + (f.municipio ? ' · ' + G.nombreDePueblo(f.municipio) : '')));
      const ind = G.indicaciones(f.direccion);
      if (ind) caja.appendChild(el('span', 'vivo-ficha-tenue', ind));
      caja.appendChild(el('span', null, G.textoHastaDe(f, new Date())));
      if (f.telefono) {
        const a = el('a', 'vivo-ficha-enlace', 'Llamar: ' + G.telefonoLegible(f.telefono));
        a.href = 'tel:' + f.telefono;
        caja.appendChild(a);
      }
    } else if (p.tipo === 'sevici') {
      const e = (datos.sevici || [])[p.i];
      caja.appendChild(el('strong', null, 'Sevici · ' + e.nombre));
      caja.appendChild(el('span', null, !e.presta ? 'Ahora no presta bicis'
        : e.bicis === 1 ? '1 bici libre' : e.bicis + ' bicis libres'));
      caja.appendChild(el('span', null, !e.recoge ? 'Ahora no recoge bicis'
        : e.huecos === 1 ? '1 hueco para dejarla' : e.huecos + ' huecos para dejarla'));
      caja.appendChild(el('span', 'vivo-ficha-tenue', 'Datos de Sevici · JCDecaux, ' + haceCuanto(ultimaRespuesta)));
    } else if (p.tipo === 'gasolinera') {
      const g = ahora.gasolineras[p.i];
      const S = window.SeviGasolineras;
      caja.appendChild(el('strong', null, S.rotuloLegible(g.rotulo) || 'Gasolinera'));
      caja.appendChild(el('span', null, [g.direccion, g.municipio].filter(Boolean).join(' · ')));
      const precios = [];
      if (g.g95 != null) precios.push('Gasolina 95: ' + S.precioTexto(g.g95));
      if (g.diesel != null) precios.push('Diésel: ' + S.precioTexto(g.diesel));
      precios.forEach((t) => caja.appendChild(el('span', null, t)));
      caja.appendChild(el('span', 'vivo-ficha-tenue', S.abiertaSiempre(g.horario) ? 'Abierta las 24 horas' : 'Abierta ahora'));
      const a = el('a', 'vivo-ficha-enlace', 'Comparar precios');
      a.href = '/gasolineras/';
      caja.appendChild(a);
    } else if (p.tipo === 'plan') {
      const e = ahora.planes[p.i];
      caja.appendChild(el('strong', null, e.nombre));
      if (e.lugar) caja.appendChild(el('span', null, e.lugar));
      const empieza = new Date(e.inicio);
      caja.appendChild(el('span', 'vivo-ficha-tenue', empieza > new Date()
        ? 'Empieza a las ' + empieza.toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' })
        : 'Ahora' + (e.fin ? ', hasta el ' + fecha(e.fin) : '')));
      if (e.url) {
        const a = el('a', 'vivo-ficha-enlace', 'Más información');
        a.href = e.url;
        a.target = '_blank';
        a.rel = 'noopener';
        caja.appendChild(a);
      }
    } else {
      caja.appendChild(el('strong', null, 'Terremoto de magnitud ' + String(p.magnitud).replace('.', ',')));
      caja.appendChild(el('span', null, p.zona + ' · a ' + p.km + ' km de Sevilla'));
      if (p.cuando) caja.appendChild(el('span', 'vivo-ficha-tenue', fecha(p.cuando + '+01:00')));
    }
    return caja;
  }

  const CAPAS_TOCABLES = ['vivo-trenes', 'vivo-incidencias', 'vivo-farmacias', 'vivo-sevici', 'vivo-gasolineras',
    'vivo-planes', 'vivo-obras', 'vivo-terremotos'];

  /// Lo llama el clic del mapa antes que nada: si tocas algo en vivo, su
  /// ficha, y el clic no sigue (no abre «Añadir un sitio»).
  function alTocar(e) {
    if (!activo || !map) return false;
    const capas = CAPAS_TOCABLES.filter((id) => map.getLayer(id) &&
      map.getLayoutProperty(id, 'visibility') !== 'none');
    if (!capas.length) return false;
    const r = 10;
    const f = map.queryRenderedFeatures(
      [[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: capas })[0];
    if (!f) return false;
    if (popup) popup.remove();
    popup = new maplibregl.Popup({ offset: 12, maxWidth: '280px' })
      .setLngLat(f.geometry.coordinates)
      .setDOMContent(ficha(f.properties))
      .addTo(map);
    return true;
  }

  window.SeviVivo = { alTocar: alTocar };

  function enganchar() {
    map = window.SeviMapa;
    if (!map) return;
    document.body.append(boton, panel);
    map.on('styledata', montar);
    CAPAS_TOCABLES.forEach((id) => {
      map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; });
    });
    pintarPanel();
    if (new URLSearchParams(location.search).get('vivo') === '1') {
      map.once('load', encender);
      if (map.loaded()) encender();
    }
  }

  if (window.SeviMapa) enganchar();
  else document.addEventListener('sevi-mapa', enganchar, { once: true });
})();
