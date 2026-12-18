// «En vivo» en el mapa (18-dic-2026): lo que pasa ahora en la provincia,
// encima del mapa de siempre.
//
// Todo llega de una sola función del servidor (`en-vivo`, en el repo de la
// app), que junta las fuentes y las guarda su rato: Cercanías de Renfe, las
// incidencias de la DGT, los terremotos del IGN y los avisos de la AEMET.
// Aquí solo se pinta.
//
// Decisiones:
//  * **Se pregunta cada 30 s solo con la pestaña a la vista**, y se para si
//    nadie toca nada en 10 min: el mapa abierto en otra pestaña no gasta.
//  * **Las obras van aparte y apagadas**: son muchas y duran meses; lo urgente
//    (un accidente, un coche parado) no debe perderse entre ellas.
//  * **Tocar algo en vivo enseña su ficha** y no abre «Añadir un sitio».
(function () {
  'use strict';

  const URL_EN_VIVO = 'https://kdqiwhvtovafugpcrumf.supabase.co/functions/v1/en-vivo';
  const CADA_MS = 30000;
  const QUIETO_MS = 10 * 60000;
  const RENFE = '#E30613';

  const CLASES = {
    accidente: { color: '#E53935', nombre: 'Accidente' },
    vehiculo: { color: '#FB8C00', nombre: 'Vehículo parado' },
    retencion: { color: '#F9A825', nombre: 'Retención' },
    tiempo: { color: '#1E88E5', nombre: 'Tiempo adverso' },
    obstaculo: { color: '#FB8C00', nombre: 'Obstáculo' },
    otro: { color: '#8E24AA', nombre: 'Incidencia' },
    obras: { color: '#90A4AE', nombre: 'Obras' },
  };

  const CAPAS = [
    { id: 'trenes', nombre: 'Trenes', encendida: true },
    { id: 'incidencias', nombre: 'Tráfico', encendida: true },
    { id: 'obras', nombre: 'Obras', encendida: false },
    { id: 'terremotos', nombre: 'Terremotos', encendida: true },
  ];

  let map = null;
  let activo = false;
  let datos = null;
  let temporizador = null;
  let ultimoGesto = Date.now();
  let ultimaRespuesta = 0;
  let popup = null;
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

  function geojson(d) {
    const trenes = (d.trenes || []).map((t) => punto(t.lon, t.lat, {
      tipo: 'tren', linea: t.linea || 'Tren', retraso: t.retraso == null ? -1 : t.retraso,
      parado: !!t.parado, cancelado: !!t.cancelado,
    }));
    const trafico = (d.trafico || []).map((t) => punto(t.lon, t.lat, {
      tipo: 'trafico', clase: t.clase, titulo: t.titulo, detalle: t.detalle || '',
      carretera: t.carretera || '', km: t.km == null ? '' : String(t.km).replace('.', ','),
      municipio: t.municipio || '', desde: t.desde || '',
      color: (CLASES[t.clase] || CLASES.otro).color,
    }));
    const terremotos = dentro(d.terremotos || []).map((t) => punto(t.lon, t.lat, {
      tipo: 'terremoto', magnitud: t.magnitud || 0, zona: t.zona || '', cuando: t.cuando || '', km: t.km,
    }));
    return {
      trenes: coleccion(trenes),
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
    ['trenes', 'incidencias', 'obras', 'terremotos'].forEach((c) => {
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

  function quitar() {
    ['vivo-trenes-linea', 'vivo-trenes', 'vivo-incidencias-signo', 'vivo-incidencias', 'vivo-obras', 'vivo-terremotos']
      .forEach((id) => { if (map.getLayer(id)) map.removeLayer(id); });
    ['trenes', 'incidencias', 'obras', 'terremotos']
      .forEach((c) => { if (map.getSource('vivo-' + c)) map.removeSource('vivo-' + c); });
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
    ver('vivo-trenes', encendidas.trenes);
    ver('vivo-trenes-linea', encendidas.trenes);
    ver('vivo-incidencias', encendidas.incidencias);
    ver('vivo-incidencias-signo', encendidas.incidencias);
    ver('vivo-obras', encendidas.obras);
    ver('vivo-terremotos', encendidas.terremotos);
  }

  function pintar() {
    if (!datos || !map.getSource('vivo-trenes')) return;
    const g = geojson(datos);
    Object.keys(g).forEach((c) => map.getSource('vivo-' + c).setData(g[c]));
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
    if (!datos) return 0;
    if (id === 'trenes') return (datos.trenes || []).length;
    if (id === 'terremotos') return dentro(datos.terremotos || []).length;
    const t = datos.trafico || [];
    return id === 'obras' ? t.filter((x) => x.clase === 'obras').length : t.filter((x) => x.clase !== 'obras').length;
  }

  function haceCuanto(ms) {
    const s = Math.round((Date.now() - ms) / 1000);
    if (s < 60) return 'hace un momento';
    const m = Math.round(s / 60);
    return m === 1 ? 'hace 1 min' : 'hace ' + m + ' min';
  }

  function pintarPanel() {
    CAPAS.forEach((c) => {
      const b = botonesCapa[c.id];
      b.textContent = c.nombre + ' · ' + cuantos(c.id);
      b.setAttribute('aria-pressed', encendidas[c.id] ? 'true' : 'false');
    });
    if (!datos) return;
    frase.textContent = datos.frase;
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
    ];
    pie.append(document.createTextNode('Actualizado ' + haceCuanto(ultimaRespuesta) + '. Datos de '));
    fuentes.forEach((f, i) => {
      const a = el('a', null, f[0]);
      a.href = f[1];
      a.target = '_blank';
      a.rel = 'noopener';
      pie.append(a, document.createTextNode(i === fuentes.length - 1 ? '.' : i === fuentes.length - 2 ? ' y ' : ', '));
    });
  }

  // --- Ciclo --------------------------------------------------------------

  async function pedir() {
    clearTimeout(temporizador);
    if (!activo) return;
    const quieto = Date.now() - ultimoGesto > QUIETO_MS;
    if (document.visibilityState === 'visible' && !quieto) {
      try {
        const r = await fetch(URL_EN_VIVO, { cache: 'no-store' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        datos = await r.json();
        ultimaRespuesta = Date.now();
        pintar();
      } catch (_) {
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
    } else {
      caja.appendChild(el('strong', null, 'Terremoto de magnitud ' + String(p.magnitud).replace('.', ',')));
      caja.appendChild(el('span', null, p.zona + ' · a ' + p.km + ' km de Sevilla'));
      if (p.cuando) caja.appendChild(el('span', 'vivo-ficha-tenue', fecha(p.cuando + '+01:00')));
    }
    return caja;
  }

  const CAPAS_TOCABLES = ['vivo-trenes', 'vivo-incidencias', 'vivo-obras', 'vivo-terremotos'];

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
    popup = new maplibregl.Popup({ offset: 12, maxWidth: '260px' })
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
